import * as THREE from 'three';

import { buildEnvironment }      from './environment.js';
import { buildTemplates }        from './tree-templates.js';
import { buildWorld }            from './world.js';
import { CONFIG, setForestConfig }       from './chunk.js';

import { buildPlayer }           from './player.js';
import { buildGrass }            from './grass.js';
import { buildFilm } from './film.js';
import { buildDust }             from './dust.js';
import { enableGyro, disableGyro }  from './gyro.js';
import { clearWind, updateWind, wind }            from './wind.js';


import { buildInspector }        from './inspector.js';
import { buildMobilePlayer } from './mobile-controls.js';

import { applySeasonToLeaf, setSeason, buildSeasonParticles } from './seasons.js';
import { habitats } from './habitats.js';
import { buildWoodland } from './woodland.js';
import { $, mobile as MOBILE, debug, help, randomSeed } from './menu.js';
import { applyVertexSnap, makeNearest, ps1Uniforms } from './ps1.js';
import { buildSunShafts } from './lightshafts.js';
import { buildPhotoHunt } from './photo.js';

// PS1 internal resolution — the scene renders into a small buffer that CSS
// upscales nearest-neighbour. Lower = chunkier; tasteful PS1 sits ~280–340.
let PS1_HEIGHT = 360;
let PS1_JITTER = 0.7;   // snap-grid scale: <1 = coarser grid = more wobble
function pixelSize() {
  const aspect = window.innerWidth / window.innerHeight;
  const h = Math.max(120, Math.round(PS1_HEIGHT * Math.min(1.52,1/Math.min(1,aspect))));
  return { w: Math.min(1280, Math.max(1, Math.round(h * aspect))), h };
}
function syncSnap(ps) { ps1Uniforms.uSnap.value.set(ps.w / 2 * PS1_JITTER, ps.h / 2 * PS1_JITTER); }
// Strip the modern effects PS1 never had (godrays / bloom / DoF / SMAA / chroma).
function ps1Preset(p) {
  return { ...p, godraysEnabled: false, bloomEnabled: false, dofEnabled: false, smaaEnabled: false, chromAbEnabled: false };
}
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'alphaMap', 'emissiveMap'];
function ps1ify(m, { snap = true } = {}) {
  if (!m) return;
  if (snap) applyVertexSnap(m);          // leaves opt out — snapping dense alpha
  for (const k of TEX_KEYS) if (m[k]) makeNearest(m[k]);   // foliage just titillates
}
import forestAudioUrl from './assets/forest.mp3';
import musicUrl from './assets/pine-drift.mp3';
import { isRecordMode, getRecordOpts, recordCanvasWithAudio } from './recorder.js';

// Record mode (URL hash `#record`) drives a demo capture for socials.
const RECORD = isRecordMode();
const REC = getRecordOpts();
let activeRecording = null;   // held so its AudioContext/dest nodes aren't GC'd


const ambient=new Audio(),music=new Audio();
for(const a of [ambient,music]){a.loop=true;a.preload='none';}
music.src=musicUrl;music.volume=.55;
ambient.src=forestAudioUrl;ambient.volume=.46;

let activeCleanups=[],leave=null;
export function returnToMenu(again=false){
  const exit=leave;
  leave=null;
  for(const fn of activeCleanups.splice(0).reverse()) {
    try{fn();}catch(err){console.warn(err);}
  }
  clearWind();disableGyro();ambient.pause();music.pause();
  document.body.classList.remove('ui-hidden','covered','paused','locked');
  if(document.pointerLockElement)document.exitPointerLock();
  exit?.(again===true);
}

export async function boot(preset,mode,session){
  leave=session.exit;
  const {seed:chosenSeed,season:chosenSeason}=session;
  const handles=new AbortController(),{signal}=handles;
  const bind=(el,name,fn)=>el.addEventListener(name,fn,{signal});
  activeCleanups.push(()=>handles.abort());
  const appEl=$('app');
  const PHOTO=mode==='photo',WALKS=PHOTO||mode==='free';
  const pipeline=debug?(await import('./postprocessing.js')).buildPipeline:buildFilm;
  const buildDebugGui=debug?(await import('./debug-gui.js')).buildDebugGui:null;
  const buildDemo=mode==='demo'?(await import('./demo.js')).buildDemo:null;
  preset=ps1Preset(preset);
  PS1_HEIGHT=preset.label==='Low'?288:360;PS1_JITTER=.85;
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
  // PS1: render into a small fixed buffer at devicePixelRatio 1; CSS upscales it
  // nearest-neighbour (the pixelation). uSnap = half the buffer so vertices land
  // on its pixel grid.
  renderer.setPixelRatio(1);
  { const ps = pixelSize(); renderer.setSize(ps.w, ps.h, false); syncSnap(ps); }
  renderer.domElement.style.cssText = 'width:100%;height:100%;image-rendering:pixelated;';
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // NOTE: do NOT set toneMapping here — buildPipeline sets NoToneMapping and
  // adds a ToneMappingEffect inside the composer, so bloom can act on real HDR.
  // Shadows are tier-driven now: Low turns them (and godrays) off entirely, which
  // removes the whole shadow-map render pass — the biggest low-end win.
  renderer.shadowMap.enabled = preset.shadowsEnabled !== false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  appEl.appendChild(renderer.domElement);

  // First teardown step: stop the loop and drop the WebGL context so repeated
  // menu round-trips don't leak contexts (browsers cap them at ~16).
  activeCleanups.push(() => {
    renderer.setAnimationLoop(null);
    try { renderer.dispose(); renderer.forceContextLoss(); } catch (_) { /* ignore */ }
    renderer.domElement.remove();
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    72, window.innerWidth / window.innerHeight, 0.05, 250
  );
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -1);

  // ── Inspector mode: one centred tree + orbit camera, no world/grass/post ──
  if (mode === 'inspect') {
    renderer.shadowMap.autoUpdate=true;
    const insp = buildInspector(renderer, scene, camera, preset, { onReturnToMenu: returnToMenu });
    if (insp?.dispose) activeCleanups.push(insp.dispose);
    requestAnimationFrame(()=>{if(!signal.aborted)session.reveal();});
    return;
  }

  const env       = buildEnvironment(scene, renderer, preset);
  // PS1-style sun shafts (flat additive billboards, not volumetric godrays).
  const shafts    = buildSunShafts(scene, env.sunDir);
  activeCleanups.push(() => shafts.dispose());
  const templates = buildTemplates({
    lowPoly: true,
    leavesCountMult: preset.leavesCountMult,
    includeIds: preset.treePresets,      // Low tier builds only a curated subset
    geomMult: preset.geomMult ?? 1.0,    // Low tier also cuts branch resolution
  });
  const world     = buildWorld(scene, templates, {
    worldSeed:      chosenSeed,
    viewChunks:     preset.viewChunks,
    treeCastShadow: preset.treeCastShadow,
    renderDistance: preset.renderDistance,
  });

  const grass = buildGrass(scene, {
    gridSide:      preset.grassGridSide,
    cellSize:      preset.grassCellSize,
    clumpHeight:   0.55,
    clumpWidth:    0.68,
    planes:        preset.grassPlanes,
    segments:      1,
    receiveShadow: preset.groundReceiveShadow,
    windAmp:       0.08,
    baseColor:     '#2f3f1e',
    tipColor1:     '#a6cf7e',
    tipColor2:     '#46662b',
    edgeFadeStart: preset.grassEdgeFade,
  });

  // Sun is required by the godrays pass; pass it to the pipeline.
  const post = pipeline(renderer, scene, camera, preset, env.sun);
  activeCleanups.push(()=>post.composer.dispose());
  const woodland=buildWoodland(scene,chosenSeed,preset.fogFar);
  const dust = preset.dustCount ? buildDust(scene, { count: preset.dustCount }) : null;

  // ── Seasons ────────────────────────────────────────────────────────────────
  // Patch the leaf materials (pines = evergreen) before compile, build the
  // falling-particle system, then apply the chosen season to everything.
  for (const t of templates) applySeasonToLeaf(t.leafMat, t.id.startsWith('pine'));
  const seasonFx = buildSeasonParticles(scene, { count: preset.dustCount > 0 ? 680 : 365 });
  // PS1: pull lights down so the LINEAR clamp doesn't blow highlights out. Called
  // after every setSeason (which resets intensities to the season's values).
  const PS1_SUN = 0.76, PS1_HEMI = 1.08;
  const ps1Exposure = () => { env.sun.intensity *= PS1_SUN; env.hemi.intensity *= PS1_HEMI; };
  let currentSeason=chosenSeason;
  function changeSeason(name){
    currentSeason=name;
    const site=habitats[name];
    const palette=setSeason(name,{grass,env,particles:seasonFx});
    shafts.setLight(palette.sunGlow,site.shafts);
    wind.strength.setScalar(site.breeze*5.2).setY(0);
    world.setHabitat(site);
    woodland.setSeason(name);ps1Exposure();
    renderer.shadowMap.needsUpdate=true;
  }
  changeSeason(chosenSeason);

  // ── PS1: vertex snap + nearest textures on the scene's surface materials ─────
  // (Trees, grass, ground. NOT the sky dome — snapping it would wobble the sky;
  // NOT the particles — they're point sprites.) Done before the first compile.
  for (const t of templates) {
    const isBush = t.id?.startsWith('bush');     // bushes: thin, close geometry → snapping them titillates hard
    ps1ify(t.branchMat, { snap: !isBush });
    ps1ify(t.leafMat, { snap: false });
  }
  ps1ify(grass.material);
  ps1ify(env.ground.material);
  seasonFx.setHeightPx(pixelSize().h);           // keep falling-particle size resolution-independent
  // Grass alpha/noise live in uniforms, not material.map — nearest them once in.
  Promise.resolve(grass.ready).then(() => {
    makeNearest(grass.uniforms?.uGrassAlpha?.value);
    makeNearest(grass.uniforms?.uNoiseTex?.value);
  }).catch(() => {});


  let gui = null;     // assigned below (desktop only); used to also randomize graphics
  const _rnd = (mn, mx, st) => mn + Math.floor(Math.random() * ((mx - mn) / st + 1)) * st;
  // A free walk can reroll the whole world without changing the next photo roll.
  const original=structuredClone(CONFIG);
  if(!PHOTO)activeCleanups.push(()=>setForestConfig(original));
  const SEASON_KEYS = ['otono', 'invierno', 'primavera', 'verano'];
  function randomizeForest() {
    setForestConfig({
      densityMin: _rnd(0, 20, 1), densityMax: _rnd(5, 40, 1), densityZone: _rnd(30, 250, 5),
      groveZone: _rnd(20, 200, 5), offSpecies: _rnd(0, 0.6, 0.01), bushChance: _rnd(0, 0.6, 0.01),
      giantChance: _rnd(0, 0.1, 0.005),
      speciesWeight: {
        oak: _rnd(0, 4, 0.1), ash: _rnd(0, 4, 0.1), aspen: _rnd(0, 4, 0.1), pine: _rnd(0, 4, 0.1),
      },
    });
    changeSeason(SEASON_KEYS[Math.floor(Math.random()*4)]);
    gui?.randomizeGraphics?.();
    const seed=randomSeed();
    woodland.reseed(seed);world.setSeed(seed);
  }

  const explorer=WALKS?(MOBILE?buildMobilePlayer(camera):buildPlayer(camera,renderer.domElement,scene))
    :buildDemo(camera,scene,env.sunDir);
  activeCleanups.push(()=>explorer.dispose());
  // The new site has a different trailhead. Only move while the card covers
  // the screen in photo mode. Clear held movement and stale zoom/crouch.
  function arrive(name){
    explorer.arrive?.({verano:-.086,otono:-.241,invierno:-.417,primavera:-.207}[name]);
    camera.fov=72;
    camera.updateProjectionMatrix();
  }
  if(WALKS)arrive(chosenSeason);
  function visit(name){changeSeason(name);arrive(name);}
  const canvas=renderer.domElement;
  let hunt=null,paused=false,ready=false,drag=null;
  function lock(){
    if(MOBILE||!WALKS||paused||signal.aborted)return;
    if(explorer.controls)explorer.controls.enabled=true;
    try{canvas.requestPointerLock?.()?.catch(()=>{});}catch{/* Drag and keyboard remain available. */}
  }
  function unlock(){
    if(explorer.controls)explorer.controls.enabled=false;
    explorer.reset?.();drag=null;
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  const toolbar=document.createElement('div');
  toolbar.className='toolbar';
  toolbar.innerHTML=`<button class="pause-btn" title="Pause (Esc)" aria-label="Pause"><span></span></button>
    ${PHOTO?'':'<button class="reroll">Random</button>'}`;
  const panel=document.createElement('dialog');
  panel.className='pause-panel';
  panel.innerHTML=`
    <div class="mark">Infinite Forest</div><h2>Paused</h2>
    <button class="primary resume">Resume</button>
    <div class="controls-help">${PHOTO?help:WALKS?(MOBILE?'Left stick to move · Drag to look':'WASD move · Shift run · Arrows look · R randomize'):'Hands-free flight · R randomize'}</div>
    <div class="row"><button class="ambient">Forest sound</button><button class="music">Music</button></div>
    ${MOBILE?'<button class="gyro">Gyroscope</button>':''}
    ${mode==='free'?'<button class="next-season">Next season</button>':''}
    <button class="exit">Main menu</button><small class="notice"></small>`;
  document.body.append(toolbar,panel);
  activeCleanups.push(()=>{toolbar.remove();panel.remove();});
  const select=s=>panel.querySelector(s);
  if(mode==='demo'){
    music.currentTime=0;ambient.play().catch(()=>{});music.play().catch(()=>{});
  }
  for(const [a,sel] of [[ambient,'.ambient'],[music,'.music']]){
    const button=select(sel);
    const paint=()=>button.setAttribute('aria-pressed',!a.paused);
    button.onclick=()=>{if(!a.paused)a.pause();else a.play().catch(()=>{select('.notice').textContent='Audio unavailable';});};
    bind(a,'play',paint);bind(a,'pause',paint);paint();
  }
  if(MOBILE){
    const gyro=select('.gyro');
    gyro.onclick=async()=>{
      const on=gyro.getAttribute('aria-pressed')!=='true';
      const ok=explorer.setGyro?await explorer.setGyro(on):on?await enableGyro():disableGyro();
      gyro.setAttribute('aria-pressed',!!ok);
      select('.notice').textContent=on&&!ok?'Motion sensor unavailable':'';
    };
  }
  function pause(){
    if(paused||!ready||hunt?.frozen)return;
    if(RECORD&&mode==='demo'){returnToMenu();return;}
    paused=true;explorer.setPaused?.(true);unlock();document.body.classList.remove('ui-hidden');
    document.body.classList.add('paused');panel.showModal();
  }
  function resume(){
    paused=false;explorer.setPaused?.(false);panel.close();document.body.classList.remove('paused');lock();
  }
  toolbar.querySelector('.pause-btn').onclick=pause;
  if(!PHOTO)toolbar.querySelector('.reroll').onclick=randomizeForest;
  select('.resume').onclick=resume;
  if(mode==='free'){
    const next=select('.next-season');
    const following=()=>SEASON_KEYS[(SEASON_KEYS.indexOf(currentSeason)+1)%4];
    next.onclick=()=>{visit(following());resume();};
    panel.addEventListener('beforetoggle',()=>{
      const names={verano:'Summer',otono:'Autumn',invierno:'Winter',primavera:'Spring'};
      next.textContent='Next season · '+names[following()];
    });
  }
  panel.oncancel=e=>{e.preventDefault();resume();};
  select('.exit').onclick=()=>{
    if(hunt?.frames && !select('.exit').dataset.warn){
      select('.exit').textContent='Discard roll and exit';select('.exit').dataset.warn='1';
    }else returnToMenu();
  };
  panel.onclose=()=>{select('.exit').textContent='Main menu';delete select('.exit').dataset.warn;};
  bind(window,'keydown',e=>{
    if(!ready||paused||hunt?.frozen||e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault();pause();
    }
    if(e.code==='KeyR'&&!PHOTO)randomizeForest();
    if(e.code==='KeyO'&&!MOBILE)document.body.classList.toggle('ui-hidden');
  });
  bind(document,'visibilitychange',()=>{if(document.hidden)pause();});
  if(WALKS&&!MOBILE){
    bind(canvas,'pointerdown',e=>{
      if(!ready||paused||hunt?.frozen||document.pointerLockElement||e.button!==0)return;
      drag={x:e.clientX,y:e.clientY};
    });
    bind(window,'pointerup',()=>{drag=null;});
    bind(window,'pointercancel',()=>{drag=null;});
    bind(canvas,'pointermove',e=>{
      if(!drag||document.pointerLockElement||paused)return;
      const angle=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');
      angle.y-=(e.clientX-drag.x)*.003*camera.fov/72;
      angle.x=THREE.MathUtils.clamp(angle.x-(e.clientY-drag.y)*.003*camera.fov/72,-1.53,1.53);
      camera.quaternion.setFromEuler(angle);
      drag={x:e.clientX,y:e.clientY};
    });
    bind(canvas,'click',()=>{if(ready&&!hunt?.frozen&&!document.pointerLockElement)lock();});
    let locked=false;
    bind(document,'pointerlockchange',()=>{
      const was=locked;locked=document.pointerLockElement===canvas;
      document.body.classList.toggle('locked',locked);
      if(was&&!locked&&!paused&&!hunt?.frozen&&!debug)pause();
    });
  }
  if(PHOTO){
    hunt=buildPhotoHunt({camera,renderer,world,templates,woodland,mobile:MOBILE,sunDir:env.sunDir,
      startSeason:chosenSeason,renderDistance:preset.fogFar,onSeason:visit,nudge:explorer.nudge,
      onExit:what=>returnToMenu(what==='again'),lock,unlock,paused:()=>paused||!ready});
    activeCleanups.push(()=>hunt.dispose());
  }
  function resize(){
    const ps=pixelSize();
    renderer.setSize(ps.w,ps.h,false);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    post.resize();syncSnap(ps);seasonFx.setHeightPx(ps.h);
  }
  bind(window,'resize',resize);
  if(debug&&!MOBILE){
    gui=buildDebugGui({post,env,grass,scene,world,preset,grControl:{},
      ps1:{get height(){return PS1_HEIGHT;},set height(v){PS1_HEIGHT=v;resize();},
        get jitter(){return PS1_JITTER;},set jitter(v){PS1_JITTER=v;syncSnap(pixelSize());},effect:post.effects.ps1},
      onReturnToMenu:returnToMenu});
    gui.domElement.classList.add('dbg-gui');activeCleanups.push(()=>gui.destroy());
  }
  let previous=performance.now(),t=0,nextShadow=0;
  let frames=0;
  await grass.ready;
  if(signal.aborted)return;
  renderer.setAnimationLoop(()=>{
    const now=performance.now(),dt=Math.max(0,Math.min(.065,(now-previous)/1000));
    previous=now;
    if(paused||hunt?.frozen||document.hidden)return;
    t+=dt;
    if(!hunt||hunt.aiming){
      explorer.update(dt,world,hunt?.low);
      if(WALKS)woodland.avoid(camera);
    }
    hunt?.update(dt);
    world.update(camera);
    woodland.update(camera,t,world);
    grass.update(camera);grass.setTime(t);dust?.update(camera,t);
    seasonFx.update(camera,t,world);shafts.update(camera,t);
    env.setTime(t);env.updateSun(camera.position);updateWind(t);
    if(renderer.shadowMap.enabled&&t>=nextShadow){
      renderer.shadowMap.needsUpdate=true;nextShadow=t+.28;
    }
    post.composer.render();
    if(hunt?.wantsCapture)hunt.capture();
    else hunt?.preview();
    if(++frames===2){ready=true;session.reveal();if(!debug)lock();}
  });
  // ── Automated capture (record mode) ───────────────────────────────────────
  if (RECORD && mode === 'demo') {
    const startRec = () => {
      if(signal.aborted)return;
      // Unless recording at native window resolution, lock the drawing buffer to
      // the target social size (CSS untouched, so the captured stream is exactly
      // REC.w × REC.h regardless of window size).
      if (!REC.native) {
        renderer.setSize(REC.w, REC.h, false);
        post.composer.setSize(REC.w, REC.h);
        camera.aspect = REC.w / REC.h;
        camera.updateProjectionMatrix();
      }
      document.body.classList.add('ui-hidden');        // clean, UI-free frame

      // Music: start from its 0:50 mark at video second 0 (clamped so the clip
      // doesn't run off the end of the track).
      ambient.muted = false;
      music.muted = false;
      const dur = Number.isFinite(music.duration) ? music.duration : null;
      const startAt = dur ? Math.min(REC.musicStart, Math.max(0, dur - REC.secs - 1)) : REC.musicStart;
      try { music.currentTime = startAt; } catch (_) { /* metadata not ready */ }
      music.play().catch(() => {});

      // R cuts: by default YOU press R to the beat (the R key works during the
      // capture). With ?auto=1 it fires on a timer, delayed by roffset so the cuts
      // sit on the beat (first at roffset+rint, then every rint).
      let rInterval = null, rStart = null;
      if (REC.auto) {
        rStart = setTimeout(() => { rInterval = setInterval(randomizeForest, REC.rint * 1000); }, REC.roffset * 1000);
      }

      // REC indicator + countdown. It's a DOM overlay, so it is NOT in the captured
      // canvas — it only helps you time the R presses and see when it ends.
      const recDot = document.createElement('div');
      recDot.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
        'font:600 14px ui-monospace,Menlo,Consolas,monospace;color:#fff;background:rgba(180,30,30,0.85);' +
        'padding:6px 12px;border-radius:8px;letter-spacing:0.06em;pointer-events:none;';
      document.body.appendChild(recDot);
      let remain = REC.secs;
      const paintDot = () => { recDot.textContent = `● REC  ${remain}s${REC.auto ? '' : '  ·  press R to the beat'}`; };
      paintDot();
      const dotTimer = setInterval(() => { remain = Math.max(0, remain - 1); paintDot(); }, 1000);

      activeCleanups.push(()=>{
        clearTimeout(rStart);clearInterval(rInterval);clearInterval(dotTimer);recDot.remove();
        activeRecording?.stop?.();
      });
      activeRecording = recordCanvasWithAudio({
        canvas: renderer.domElement,
        fps: REC.fps,
        mbps: REC.mbps,
        audioElements: [ambient, music],
        durationMs: REC.secs * 1000,
        onStop: () => {
          if (rStart) clearTimeout(rStart);
          if (rInterval) clearInterval(rInterval);
          clearInterval(dotTimer);
          recDot.remove();
          music.pause();
        },
      });
    };
    // Begin only once the scene is fully loaded (grass textures in) + 2 frames.
    Promise.resolve(grass.ready).catch(() => {})
      .then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      .then(startRec);
  }


}
