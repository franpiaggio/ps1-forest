import { habitats } from './habitats.js';
// Seasons. Recolours the canopy (per-leaf, luminance-preserving, with intra-tree
// variation), the grass, the ground tint, the sky/fog/sun palette, and swaps the
// falling particles (autumn leaves / winter snow / spring petals). Evergreens
// (pines) keep most of their colour through autumn and winter.

import * as THREE from 'three';
import { terrainHeight, TERRAIN_GLSL } from './terrain.js';

const LEAF_ATLAS_URL = new URL('./assets/leaves-atlas.png', import.meta.url).href;
const MAX_LEAF_ANCHORS = 16;     // how many nearby trees can shed leaves at once
const ATLAS_GRID = 4;   // 4×4 = 16 leaf variants

export const SEASONS = {
  verano: {
    label:'Summer', leafA:'#89bf37',leafB:'#176340',leafMix:.62,
    grass:{base:'#314e22',tip1:'#c8e85d',tip2:'#409d3a'},ground:'#fffbd7',
    horizon:'#a6d9d7',zenith:'#1773ae',sunGlow:'#ffe39a',
    sun:'#ffe7ae',sunInt:2.44,hemiSky:'#dcf8ff',hemiGround:'#4a381a',hemiInt:1.08,
    particle:'none',
  },
  otono: {
    label:'Autumn',leafA:'#ffbc16',leafB:'#c02111',leafMix:.98,
    grass:{base:'#722512',tip1:'#ffb533',tip2:'#b94814'},ground:'#ffffff',
    horizon:'#ffb365',zenith:'#7c486b',sunGlow:'#ffb647',
    sun:'#ffac55',sunInt:2.85,hemiSky:'#ffe4cc',hemiGround:'#9f573b',hemiInt:1.15,
    particle:'leaves',
  },
  invierno: {
    label:'Winter',leafA:'#effbff',leafB:'#85c2ed',leafMix:.95,
    grass:{base:'#7393ae',tip1:'#e9f8ff',tip2:'#bacde0'},ground:'#c4e9ff',snow:true,
    horizon:'#6282ac',zenith:'#131c4b',sunGlow:'#7b99cb',
    sun:'#c9ebff',sunInt:1.48,hemiSky:'#b6d2ff',hemiGround:'#889be5',hemiInt:1.31,
    particle:'snow',
  },
  primavera: {
    label:'Spring',leafA:'#fff4e8',leafB:'#ff76af',leafMix:.93,
    grass:{base:'#338955',tip1:'#daf887',tip2:'#4cbb74'},ground:'#e5ffdf',
    horizon:'#ffdbde',zenith:'#69b1dc',sunGlow:'#fff0db',
    sun:'#fff5dc',sunInt:2.0,hemiSky:'#ffefff',hemiGround:'#806796',hemiInt:1.28,
    particle:'petals',
  },
};

// Shared leaf uniforms — one set drives every leaf material at once.
export const seasonLeafUniforms = {
  uSite: { value: 0 },
  uSeasonLeafA: { value: new THREE.Color('#6f9a45') },
  uSeasonLeafB: { value: new THREE.Color('#557f36') },
  uSeasonMix:   { value: 0.30 },
};

// Patch a leaf material to tint toward the season colour, keeping the texture's
// luminance detail and varying per-instance (vSeasonVar). `evergreen` pines keep
// most of their original colour.
export function applySeasonToLeaf(mat, evergreen = false) {
  if (!mat || mat.userData?.__season) return;
  mat.userData = mat.userData || {};
  mat.userData.__season = true;
  mat.userData.uEvergreen = { value: evergreen ? 1.0 : 0.0 };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (typeof prev === 'function') prev(shader, renderer);
    Object.assign(shader.uniforms, {
      uSite: seasonLeafUniforms.uSite,
      uSeasonLeafA: seasonLeafUniforms.uSeasonLeafA,
      uSeasonLeafB: seasonLeafUniforms.uSeasonLeafB,
      uSeasonMix:   seasonLeafUniforms.uSeasonMix,
      uEvergreen:   mat.userData.uEvergreen,
    });
    shader.vertexShader = 'varying float vSeasonVar;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      'void main() {',
      'void main() {\n  vSeasonVar = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);'
    );
    shader.fragmentShader =
      'uniform float uSite; uniform vec3 uSeasonLeafA; uniform vec3 uSeasonLeafB; uniform float uSeasonMix; uniform float uEvergreen; varying float vSeasonVar;\n'
      + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      /* glsl */ `#include <map_fragment>
      {
        float _l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 _s = mix(uSeasonLeafA, uSeasonLeafB, vSeasonVar);
        float _m = uSeasonMix * (1.0 - uEvergreen * 0.78);
        if (uSite==4. && vSeasonVar<.30) _s=vec3(.23,.62,.09);
        if (uSite==3.) {
          // Patches of snow on the upper part of a conifer spray.
          float cap=smoothstep(.33,.5,vMapUv.y + .41*_l + .18*vSeasonVar);
          diffuseColor.rgb=mix(vec3(.012,.065,.086),vec3(.75,.89,1.)*(.69+_l),cap);
        } else {
          diffuseColor.rgb=mix(diffuseColor.rgb,_s*(.59+1.34*_l),_m);
        }
      }`
    );
    mat.userData.shader = shader;
  };
  mat.needsUpdate = true;
}

// Apply a season everywhere. env exposes setPalette; grass exposes uniforms.
export function setSeason(name, { grass, env, particles } = {}) {
  const s = SEASONS[name] || SEASONS.verano;
  const site=habitats[name]||habitats.verano;
  seasonLeafUniforms.uSite.value=site.ground;
  seasonLeafUniforms.uSeasonLeafA.value.set(s.leafA);
  seasonLeafUniforms.uSeasonLeafB.value.set(s.leafB);
  seasonLeafUniforms.uSeasonMix.value = s.leafMix;
  if (grass?.uniforms) {
    grass.uniforms.uMeadowHeight.value=site.height;
    grass.uniforms.uWindAmp.value=site.breeze;
    grass.uniforms.uSite.value=site.ground;
    grass.uniforms.uBaseColor.value.set(s.grass.base);
    grass.uniforms.uTipColor1.value.set(s.grass.tip1);
    grass.uniforms.uTipColor2.value.set(s.grass.tip2);
    if (grass.uniforms.uTintVar) grass.uniforms.uTintVar.value = s.snow ? 0.15 : 1.0;
  }
  if (env?.ground) env.ground.material.color.set(s.ground);
  if (env?.setPalette) env.setPalette(s,site);
  if (particles?.setType) particles.setType(s.particle);
  return s;
}

// ── Falling particles (leaves / snow / petals) — GPU-driven, follows camera ──
const PARTICLE_TYPES = {
  none:   { visible: false },
  snow:   { frac: 0.95, fall: 1.52, size: 1.04, sway: 0.6, opacity: 0.9,  tex: false, a: '#eef4f8', b: '#dfe8ef' },
  leaves: { frac: 0.18, fall: 1.83, size: 4.35, sway: 1.6, opacity: 1.0,  tex: true,  a: '#ffffff', b: '#ffffff' },
  petals: { frac: 0.62, fall: 1.15, size: 1.63, sway: 1.5, opacity: 0.85, tex: false, a: '#f1bcd2', b: '#e89ec0' },
};

const P_VERT = /* glsl */ `
  ${TERRAIN_GLSL}
  attribute vec3 aSeed;
  uniform float uTime, uFall, uSize, uSway, uBoxW, uBoxH;
  uniform float uHeightPx;   // render-buffer height, so point size is resolution-independent
  uniform vec3 uCamera;
  uniform float uUseTex;
  uniform int  uAnchorCount;                 // # of nearby trees shedding leaves
  uniform vec4 uAnchors[${MAX_LEAF_ANCHORS}]; // x,z = trunk; .z = terrain height; .w = canopy radius
  varying float vR;
  varying vec2 vCell;   // atlas cell (col,row)
  varying float vRot;   // tumble angle
  void main() {
    float ci = floor(aSeed.x * 16.0);
    vCell = vec2(mod(ci, 4.0), floor(ci / 4.0));
    vRot = aSeed.y * 6.2832 + uTime * (aSeed.z - 0.5) * 1.6;   // tumbling
    float ph = aSeed.x * 6.2832;
    float sway = uSway * sin(uTime * (0.7 + aSeed.z) + ph);
    vec3 wp;
    if (uUseTex > 0.5 && uAnchorCount > 0) {
      // LEAVES: shed from the canopy of a nearby tree (not the open sky). Each
      // particle is bound to one tree anchor and falls within its canopy disc.
      int idx = int(mod(floor(aSeed.x * 163.0 + aSeed.z * 269.0), float(uAnchorCount)));
      vec4 anc = uAnchors[idx];
      float ang = aSeed.y * 6.2832;
      float rad = sqrt(aSeed.z) * anc.w;            // uniform within the canopy disc
      float lx = anc.x + cos(ang) * rad;
      float lz = anc.y + sin(ang) * rad;
      float ground = terrainH(vec2(lx, lz));        // local terrain UNDER this leaf
      float canopyH = 4.0 + anc.w * 1.6;            // fall height: canopy top → ground
      float fall = mod(uTime * uFall + aSeed.y * canopyH, canopyH);
      wp.x = lx + sway;
      wp.z = lz + cos(uTime * 0.6 + ph) * uSway * 0.6;
      wp.y = ground + canopyH - fall;               // lands on the local ground, loops
    } else {
      // SNOW / PETALS: world-space positions that wrap around the camera so you
      // fall THROUGH them instead of dragging them along.
      float box = uBoxW * 2.0;
      float px = aSeed.x * box;
      float pz = aSeed.z * box;
      float fall = mod(uTime * uFall + aSeed.y * uBoxH, uBoxH);
      wp.x = px + box * floor((uCamera.x - px) / box + 0.5) + sway;
      wp.z = pz + box * floor((uCamera.z - pz) / box + 0.5) + cos(uTime * 0.6 + ph) * uSway * 0.6;
      wp.y = uCamera.y + uBoxH * 0.6 - fall;
    }
    vR = aSeed.x;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(13.+uUseTex*18.,uSize * (48.0 / max(-mv.z, 1.5)) * (uHeightPx / 1000.0));
  }
`;
const P_FRAG = /* glsl */ `
  uniform vec3 uColorA, uColorB;
  uniform float uOpacity, uUseTex, uAtlas;
  uniform sampler2D uTex;
  varying float vR;
  varying vec2 vCell;
  varying float vRot;
  void main() {
    vec2 pc = gl_PointCoord - 0.5;
    if (uUseTex > 0.5) {
      // rotate the sprite (tumbling leaf), then sample its atlas cell
      float c = cos(vRot), s = sin(vRot);
      pc = mat2(c, -s, s, c) * pc + 0.5;
      if (pc.x < 0.0 || pc.x > 1.0 || pc.y < 0.0 || pc.y > 1.0) discard;
      vec2 uv = (vCell + pc) / uAtlas;     // texture is flipY=false → top-down match
      vec4 tx = texture2D(uTex, uv);
      if (tx.a < 0.4) discard;
      gl_FragColor = vec4(mix(tx.rgb,vec3(1.,.15+.38*vR,.01),.52), tx.a * uOpacity);
    } else {
      if (uColorA.b > uColorA.g) {
        float c=cos(vRot),s=sin(vRot);
        pc=mat2(c,-s,s,c)*pc;
        pc.x*=1.32+.64*sin(vRot*3.);
      }
      if (length(pc) > 0.5) discard;
      float a = (1.0 - smoothstep(0.2, 0.5, length(pc))) * uOpacity;
      gl_FragColor = vec4(mix(uColorA, uColorB, vR), a);
    }
  }
`;

export function buildSeasonParticles(scene, { count = 500 } = {}) {
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) seeds[i] = Math.random();
  const geom = new THREE.BufferGeometry();
  // position attribute unused by the shader but required; reuse seeds buffer slot
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  // Load the leaf sheet only when autumn is actually visited.
  let atlas;
  function loadAtlas(){
    atlas = new THREE.TextureLoader().load(LEAF_ATLAS_URL);
  atlas.flipY = false;                 // so cell rows map top-down like gl_PointCoord
    atlas.colorSpace = THREE.SRGBColorSpace;
    mat.uniforms.uTex.value = atlas;
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader: P_VERT, fragmentShader: P_FRAG,
    uniforms: {
      uTime: { value: 0 }, uFall: { value: 3 }, uSize: { value: 2 }, uSway: { value: 1 },
      uHeightPx: { value: 1000 },
      uBoxW: { value: 18 }, uBoxH: { value: 22 }, uCamera: { value: new THREE.Vector3() },
      uColorA: { value: new THREE.Color('#ffffff') }, uColorB: { value: new THREE.Color('#ffffff') },
      uOpacity: { value: 0.9 },
      uTex: { value: null }, uUseTex: { value: 0 }, uAtlas: { value: ATLAS_GRID },
      uAnchorCount: { value: 0 },
      uAnchors: { value: new Float32Array(MAX_LEAF_ANCHORS * 4) },
    },
    transparent: true, depthWrite: false,
  });
  const anchorsFlat = mat.uniforms.uAnchors.value;

  const points = new THREE.Points(geom, mat);
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);

  let currentType = 'none';
  function setType(type) {
    currentType = type;
    nextCheck=0;
    if(type==='leaves'&&!atlas)loadAtlas();
    const t = PARTICLE_TYPES[type] || PARTICLE_TYPES.none;
    if (!t.visible && t.visible !== undefined && type === 'none') { points.visible = false; return; }
    if (type === 'none') { points.visible = false; return; }
    points.visible = true;
    mat.uniforms.uFall.value = t.fall;
    mat.uniforms.uSize.value = t.size;
    mat.uniforms.uSway.value = t.sway;
    mat.uniforms.uOpacity.value = t.opacity;
    mat.uniforms.uUseTex.value = t.tex ? 1 : 0;   // leaves use the atlas, snow/petals = dots
    mat.uniforms.uColorA.value.set(t.a);
    mat.uniforms.uColorB.value.set(t.b);
    geom.setDrawRange(0, Math.floor(count * t.frac));
  }

  let nextCheck=0;
  function update(camera, t, world) {
    mat.uniforms.uTime.value = t;
    mat.uniforms.uCamera.value.copy(camera.position);

    // Leaves only: bind them to the nearest trees so they shed from canopies, not
    // the open sky. Refresh the anchor list each frame (closest N real trees).
    if (currentType === 'leaves' && world?.getNearbyTrees && t>=nextCheck) {
      nextCheck=t+.35;
      const cx = camera.position.x, cz = camera.position.z;
      const near = world.getNearbyTrees(cx, cz, mat.uniforms.uBoxW.value)
        .filter((tr) => tr.colRadius > 0.28)          // real trees, not bushes
        .sort((a, b) => ((a.x - cx) ** 2 + (a.z - cz) ** 2) - ((b.x - cx) ** 2 + (b.z - cz) ** 2));
      const n = Math.min(MAX_LEAF_ANCHORS, near.length);
      for (let i = 0; i < n; i++) {
        const tr = near[i];
        anchorsFlat[i * 4]     = tr.x;
        anchorsFlat[i * 4 + 1] = tr.z;
        anchorsFlat[i * 4 + 2] = terrainHeight(tr.x, tr.z);
        anchorsFlat[i * 4 + 3] = 1.8 + 0.9 * tr.scale;    // canopy radius ~ tree size
      }
      mat.uniforms.uAnchorCount.value = n;
      mat.uniforms.uAnchors.needsUpdate = true;
    }
  }

  function setHeightPx(px) { mat.uniforms.uHeightPx.value = px; }

  return { update, setType, points, setHeightPx };
}
