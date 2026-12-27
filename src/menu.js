import { titleArt } from './cover.js';
import { buildSettings } from './settings.js';
import { detectDefaultTier, getPreset } from './quality.js';
import { isMobile } from './device.js';
import { isRecordMode } from './recorder.js';

export const $ = id => document.getElementById(id);
export const mobile = isMobile();
export const help = mobile
  ? 'Drag to look · Left stick to move · Tap the shutter to shoot · Tap the lens to zoom · Tap an animal name to follow'
  : 'WASD move · Shift run · Mouse / arrows look · Space / click shoot · Z / wheel zoom · F follow · C crouch · G grid · Esc pause';
document.querySelector('.controls-help').textContent = help;
const art = titleArt();
const overlay=$('overlay'), loading=$('loading');
const recording = isRecordMode();
const params=new URLSearchParams(location.search);
export const debug=params.has('debug');
export function read(key, fallback) {
  try { return localStorage.getItem('forest.'+key) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem('forest.'+key, value); } catch { /* private browsing */ }
}
export const randomSeed=()=>Math.floor(Math.random()*2147483647);
const initial=params.get('seed');
let seed=initial && /^\d{1,10}$/.test(initial) ? Number(initial) & 0x7fffffff : randomSeed();
let season='verano', busy=false;
let tier=recording?'high':read('tier',detectDefaultTier());
const captions={low:'Smaller trees and no shadow map',medium:'Balanced detail and distance',high:'Longer views and denser foliage'};
function paintTier(){
  document.querySelectorAll('[data-tier]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tier===tier));
  $('tier-caption').textContent=captions[tier];
}
document.querySelectorAll('[data-tier]').forEach(b=>b.onclick=()=>{ tier=b.dataset.tier;save('tier',tier);paintTier(); });
paintTier();
const settings=buildSettings({seed,onReseed:s=>seed=s,onSeason:s=>season=s});
function record(){
  const best=Number(read('best',0));
  $('record').textContent=best?'Best roll  /  '+best.toLocaleString('en-US')+' pts':'';
}
record();
if(recording)$('mode-demo').textContent='Record demo';
for(const b of document.querySelectorAll('[data-open]')) b.onclick=()=>$(b.dataset.open).showModal();
function menu(){
  busy=false;overlay.hidden=false;loading.hidden=true;
  $('title-screen').hidden=false;art(true);record();
}
async function start(mode){
  if(busy)return;
  busy=true;
  document.querySelector('dialog[open]')?.close();
  document.activeElement?.blur();
  $('title-screen').hidden=true;loading.hidden=false;overlay.hidden=false;
  const failed=err=>{
    console.error(err);menu();$('record').textContent='Could not load the forest. Check WebGL and try again.';
  };
  try {
    const {boot,returnToMenu}=await import('./main.js');
    try {
      await boot(getPreset(tier),mode,{seed,season,
        reveal(){ overlay.hidden=true;art(false); },
        exit(again){
          menu();
          if(again){settings.setSeed(randomSeed());start('photo');}
        },
      });
    } catch(err){returnToMenu();failed(err);}
  }catch(err){failed(err);}
}
if(params.has('fauna')){
  busy=true;art(false);overlay.hidden=true;
  import('./study.js').then(({wildlifeStudy})=>wildlifeStudy()).catch(failed=>{
    console.error(failed);menu();
  });
}
for(const b of document.querySelectorAll('[data-mode]')) b.onclick=()=>start(b.dataset.mode);
window.addEventListener('keydown', e=>{
  if(busy||document.querySelector('dialog[open]')||e.repeat||e.target!==document.body)return;
  if(e.code==='Enter')start('photo');
  else if(e.code==='ArrowDown')$('mode-photo').focus();
});
