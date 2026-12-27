// One LDR target, one full-screen triangle. No unused bloom, HDR or AA passes.
import * as THREE from 'three';

export function buildFilm(renderer, scene, camera, preset) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      raw: { value: target.texture },
      levels: { value: preset.ps1Levels ?? 48 },
      dither: { value: preset.ps1Dither ?? 0.48 },
    },
    depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D raw;
      uniform float levels, dither;
      varying vec2 vUv;
      float bayer(vec2 p){ p = floor(p); return fract(p.x*0.5 + p.y*p.y*0.75); }
      void main() {
        vec3 c = texture2D(raw, vUv).rgb;
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(vec3(l), c, 1.11);
        vec2 q = vUv - 0.5;
        c *= 1.06 - 0.52*dot(q,q);
        // A cool shadow toe and warm sunlit mids retain bark detail in shade.
        c = max(vec3(0.), c) * vec3(1.07,1.02,.94) + vec3(.009,.014,.017);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        float grain = (bayer(gl_FragCoord.xy)+0.25*bayer(gl_FragCoord.xy*0.5)-0.46875)*dither;
        gl_FragColor.rgb = floor(gl_FragColor.rgb*levels+0.5+grain)/levels;
      }`,
  });
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  const ortho = new THREE.Camera();
  function resize() { renderer.getSize(size); target.setSize(size.x, size.y); }
  return { resize, composer: {
    render() {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(quad, ortho);
    },
    setSize: (w,h) => target.setSize(w,h),
    dispose() { material.dispose(); geometry.dispose(); target.dispose(); },
  } };
}
