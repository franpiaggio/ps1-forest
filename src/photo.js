import { habitats } from './habitats.js';
import { meter, names, seasons, grade } from './scoring.js';
import { read, save } from './menu.js';

function download(url, name) {
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

// ── Sounds — synthesised, no samples ─────────────────────────────────────────
let actx = null;
function ctx() { return (actx = actx || new (window.AudioContext || window.webkitAudioContext)()); }
function shutterSound() {
  try {
    const a = ctx(), t0 = a.currentTime;
    const click = (t, f, dur, gain) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
    };
    click(t0, 1800, 0.03, 0.12);
    click(t0 + 0.045, 900, 0.05, 0.10);
  } catch (_) { /* no audio, no problem */ }
}
function sceneChime() {
  try {
    const a = ctx(), t0 = a.currentTime;
    const note = (t, f, dur) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
    };
    note(t0, 523.25, 0.5); note(t0 + 0.18, 783.99, 0.7);
  } catch (_) { /* silent */ }
}


const TOTAL=8;
const lenses=[1,1.6,2.5,3.5];
const nn=n=>String(n).padStart(2,'0');

export function buildPhotoHunt(options){
  const {camera,renderer,mobile,onSeason,onExit,startSeason,lock,unlock}=options;
  const album=[],seen=new Set();
  let season=startSeason,retakes=1,phase='aim',pending=null;
  let wantsCapture=false,zoom=0,crouch=false,grid=false;
  let time=0,last=0,nextMeter=0,nextHint=12,turned=false,tipUntil=6;
  let following=false,lastSighting=0,restoreFollow=false;
  const targetPoint=camera.position.clone();
  const pairs=()=>album.filter(frame=>frame.paired).length;
  const root=document.createElement('div');
  document.body.append(root);
  root.className='hunt';
  root.innerHTML=`
    <div class="hud">
      <div class="counter"><span class="film-icon"></span><strong></strong><div class="frames">${'<i></i>'.repeat(TOTAL)}</div></div>
      <span class="season"></span><span class="points"></span>
    </div>
    <div class="ph-vf"><i></i><i></i><i></i><i></i><div class="reticle"></div></div>
    <button class="reading" title="Follow wildlife (F)" aria-pressed="false"></button><div class="tip"></div>
    <div class="tools">
      <button id="zoom" title="Change lens (Z)"></button>
      <button id="low" title="Toggle crouch (C)">Low</button>
      <button id="grid" title="Rule of thirds (G)">Grid</button>
    </div>
    ${mobile?'<button class="shutter" aria-label="Shutter"></button>':''}
    <div class="flash screen"></div>
    <div class="review screen shade" hidden></div>
    <div class="turn screen" hidden></div>
    <div class="end screen shade" hidden></div>`;
  const $=s=>root.querySelector(s),tip=$('.tip'),review=$('.review'),turn=$('.turn'),end=$('.end'),reading=$('.reading');
  const total=()=>album.reduce((n,a)=>n+a.pts,0);
  function message(text,seconds=3){
    tip.textContent=text;tipUntil=time+seconds;
  }
  function paint(){
    $('.counter strong').textContent=nn(Math.min(album.length+1,TOTAL))+' / 08';
    $('.season').textContent=names[season];
    $('.points').textContent=total()+' pts';
    root.querySelectorAll('.frames i').forEach((el,i)=>el.className=i<album.length?'used':i===album.length?'current':'');
    $('#zoom').textContent=lenses[zoom]+'×';
    $('#grid').setAttribute('aria-pressed',grid);
    $('#low').setAttribute('aria-pressed',crouch);
    $('.ph-vf').classList.toggle('grid',grid);
  }
  paint();
  message(mobile?'Tap the animal name to follow · Drag to look':'WASD move · Space shoot · F follow · Z zoom · C crouch',5);
  // Pointer clicks on the tools should not leave Space bound to a button.
  for(const b of root.querySelectorAll('.tools button,.reading')){
    b.addEventListener('pointerdown',e=>e.preventDefault());
  }
  const lens=step=>{
    if(phase!=='aim')return;
    zoom=(zoom+step+lenses.length)%lenses.length;paint();
  };
  const stance=()=>{crouch=!crouch;paint();};
  const guide=()=>{grid=!grid;paint();};
  $('#zoom').onclick=()=>lens(1);$('#low').onclick=stance;$('#grid').onclick=guide;
  const inspect=()=>meter(options,seen,album,season);
  function follow(on){
    if(on && (phase!=='aim'||options.paused()))return;
    if(on && !inspect().pose?.wildlife){
      message('Frame the animal first',1.7);
      return;
    }
    following=on;
    reading.setAttribute('aria-pressed',on);
    $('.reticle').classList.toggle('tracking',on);
    nextMeter=0;
    lastSighting=time;
  }
  reading.onclick=()=>follow(!following);
  function track(dt){
    const a=options.woodland.subject;
    if(!a.active||time-lastSighting>.43){follow(false);return;}
    // Keep the body and head in frame. Use a damped angular correction,
    // never a teleport, and keep the touch controller's yaw in sync.
    targetPoint.copy(a.position);
    targetPoint.y+=a.height;
    targetPoint.lerp(a.head,.31).sub(camera.position);
    const yaw=Math.atan2(-targetPoint.x,-targetPoint.z)-camera.rotation.y;
    const pitch=Math.atan2(targetPoint.y,Math.hypot(targetPoint.x,targetPoint.z))-camera.rotation.x;
    const blend=1-Math.exp(-(camera.aspect<1?12:9)*dt);
    const nudge=n=>Math.max(-dt*1.9,Math.min(dt*1.9,n*blend));
    const dy=nudge(Math.atan2(Math.sin(yaw),Math.cos(yaw))), dx=nudge(pitch);
    if(options.nudge)options.nudge(dy,dx);
    else camera.rotation.set(camera.rotation.x+dx,camera.rotation.y+dy,0,'YXZ');
  }
  function shoot(){
    if(phase==='aim'&&!options.paused())wantsCapture=true;
  }
  if(mobile)$('.shutter').onclick=shoot;
  function capture(){
    wantsCapture=false;
    const result=inspect();
    if(!result.ok){message('No subject · No film used');return;}
    // Copy only the rendered buffer, without the HUD. Encoding is deferred
    // until an actual download, so the shutter never runs a PNG encoder.
    const photo=document.createElement('canvas');
    photo.width=renderer.domElement.width;photo.height=renderer.domElement.height;
    photo.className='photo';photo.getContext('2d').drawImage(renderer.domElement,0,0);
    pending={...result,photo,season};
    restoreFollow=following&&!!result.pose.wildlife;
    follow(false);phase='review';unlock();shutterSound();
    root.classList.add('covered');
    $('.flash').animate([{opacity:.55},{opacity:0}],{duration:180});
    review.hidden=false;
    review.innerHTML=`<div class="panel proof">
      <div class="print"></div>
      <div class="notes">
        <div class="meta">${names[season]} · Frame ${nn(album.length+1)}${result.paired?' · Pair complete':result.role?' · '+result.role:''}</div>
        <div class="result"><h2>${result.caption}</h2><b>${result.grade}</b></div>
        <div class="breakdown">${result.tags.map(t=>`<div class="${t.seen?'seen':''}"><span>${t.label}${t.seen?' ↻':''}</span> <b>+${t.pts}</b></div>`).join('')}</div>
        <div class="sum"><span>Frame score${result.pts===1000?' (max)':''}</span> <b>${result.pts} / 1000</b></div>
        <small>${result.duplicate?'Same framing · Try moving or zooming':result.tags.some(t=>t.seen)?'↻ Already on this roll · 40% value':'New discoveries earn full points'}</small>
        <div class="row">
          ${retakes?'<button class="retake">Retake (1)</button>':''}
          <button class="primary keep">${album.length===7?'Finish roll':'Keep'}</button>
        </div>
        ${mobile?'':'<small class="key-tip">Space to keep'+(retakes?' · R to retake':'')+'</small>'}
      </div></div>`;
    $('.print').append(photo);
    $('.keep').onclick=()=>decide(true);
    if(retakes)$('.retake').onclick=()=>decide(false);
  }
  function aim(){
    phase='aim';nextMeter=0;nextHint=time+19;tipUntil=0;
    root.classList.remove('covered');paint();
  }
  function decide(keep){
    if(phase!=='review'||!pending)return;
    if(keep){
      album.push(pending);
      pending.tags.forEach(t=>seen.add(t.label));
    } else retakes--;
    pending=null;review.hidden=true;review.replaceChildren();
    if(album.length===TOTAL){finish();return;}
    lock();
    if(keep&&album.length%2===0){
      restoreFollow=false;phase='turn';last=time;turned=false;
      const next=seasons[(seasons.indexOf(season)+1)%4];
      turn.dataset.site=next;
      turn.innerHTML=`<div class="meta">${habitats[next].title} · ${nn(album.length+1)} – ${nn(album.length+2)}</div><h2>${names[next]}</h2>`;
      turn.hidden=false;
    } else {
      aim();
      if(restoreFollow)follow(true);
      restoreFollow=false;
      if(keep){
        const site=habitats[season];
        const first=album.at(-1).role;
        message(first==='portrait'?site.detail:first==='detail'?'Pair it with a '+site.animal.toLowerCase()+' portrait':site.hint,4.2);
      }
    }
  }
  function finish(){
    phase='end';unlock();sceneChime();
    const sum=total(),best=+read('best',0);
    if(sum>best)save('best',sum);
    end.hidden=false;
    end.innerHTML=`<div class="panel sheet">
      <div class="meta">${sum>best?'New best roll':'End of roll'} · ${pairs()}/4 pairs · ${grade(sum/TOTAL)} grade</div>
      <div class="result"><h2>Contact sheet</h2><b>${sum} pts</b></div>
      <div class="photos"></div>
      <small>Select a frame to save it</small>
      <div class="row"><button class="menu">Menu</button><button class="save">Save album</button><button class="primary again">New roll</button></div>
    </div>`;
    album.forEach((a,i)=>{
      const b=document.createElement('button');
      b.innerHTML=`<small>${nn(i+1)} · ${names[a.season]}</small><div></div><small>${a.caption}</small><strong>${a.pts} · ${a.grade}</strong>`;
      b.querySelector('div').append(a.photo);
      b.onclick=()=>download(a.photo.toDataURL(),'infinite-forest-'+nn(i+1)+'.png');
      $('.photos').append(b);
    });
    $('.save').onclick=()=>saveSheet(album,sum);
    $('.menu').onclick=()=>onExit('menu');
    $('.again').onclick=()=>onExit('again');
  }
  function key(e){
    if(options.paused()||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(phase==='review'){
      if(e.code==='KeyR'&&retakes)decide(false);
      if((e.code==='Space'||e.code==='Enter')&&e.target===document.body){e.preventDefault();decide(true);}
      return;
    }
    if(phase!=='aim'||e.target.closest?.('.toolbar,.tools,.reading')&&e.code==='Space')return;
    if(e.code==='KeyF')follow(!following);
    if(following&&e.code.startsWith('Arrow'))follow(false);
    if(e.code==='Space'||e.code==='Enter'&&e.target===document.body){e.preventDefault();shoot();}
    if(e.code==='KeyZ')lens(1);
    if(e.code==='KeyC')stance();
    if(e.code==='KeyG')guide();
  }
  const controls=new AbortController();
  const bind={signal:controls.signal};
  window.addEventListener('keydown',key,bind);
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{
    if(!mobile && e.button===0 && document.pointerLockElement===canvas)shoot();
    if(!mobile && e.button===2)follow(true);
  },bind);
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),bind);
  window.addEventListener('pointerup',e=>{if(e.button===2&&following)follow(false);},bind);
  window.addEventListener('pointermove',e=>{
    if(!following||phase!=='aim')return;
    if(e.target.closest?.('.look')||(e.target===canvas&&(document.pointerLockElement||e.buttons===1))) {
      if(Math.hypot(e.movementX,e.movementY)>2)follow(false);
    }
  },bind);
  let wheelAt=-1;
  canvas.addEventListener('wheel',e=>{
    if(!options.paused()&&time-wheelAt>.16){
      const next=Math.max(0,Math.min(lenses.length-1,zoom-Math.sign(e.deltaY)));
      lens(next-zoom);wheelAt=time;
    }
  },bind);
  let height=0;
  function update(dt){
    time+=dt;
    if(phase==='turn'){
      const t=time-last;
      if(!turned&&t>.24){
        zoom=height=0;crouch=false;
        turned=true;season=seasons[(seasons.indexOf(season)+1)%4];onSeason(season);sceneChime();
      }
      if(t>1.25){turn.hidden=true;aim();message(habitats[season].hint,4.5);}
      return;
    }
    if(phase!=='aim')return;
    const blend=1-Math.exp(-13*dt);
    const target=Math.atan(Math.tan(Math.PI/5)/lenses[zoom])*360/Math.PI;
    if(Math.abs(camera.fov-target)>.001){
      camera.fov+=(target-camera.fov)*blend;
      if(Math.abs(camera.fov-target)<.02)camera.fov=target;
      camera.updateProjectionMatrix();
    }
    height+=((crouch ? .96 : 0)-height)*blend;
    if(Math.abs(height-(crouch ? .96 : 0))<.001)height=crouch ? .96 : 0;
    camera.position.y-=height;
    if(following)track(dt);
    if(time>=nextHint){
      nextHint=time+17;
      const suggestions=[
        !seen.has(habitats[season].behavior)&&habitats[season].hint,
        habitats[season].detail,
        !seen.has('Ground level')&&'Get low near the forest floor',
        'Place a subject on a third of the frame',
      ].filter(Boolean);
      message(suggestions[Math.floor(time/17-1)%suggestions.length]);
    }
    tip.hidden=time>tipUntil;
  }
  function preview(){
    if(phase!=='aim'||time<nextMeter)return;
    nextMeter=time+(following||zoom>=2 ? .075:.13);
    const result=inspect();
    const animal=result.pose?.wildlife;
    const alert=animal&&options.woodland.subject.warning;
    if(animal)lastSighting=time;
    const action=alert?(mobile?'Tap Low':'Crouch') : animal?.action || (animal?.portrait?'Portrait':'');
    const focus=result.role==='detail'&&!following&&!alert;
    const subject=focus?result.detail:animal?animal.label+(action?' · '+action:''):(result.detail||result.fresh||result.caption);
    const label=!result.ok?'Find a subject':result.duplicate?'Similar frame':
      result.paired?'✓ Pair +160 · '+(result.role==='portrait'?animal.label:result.detail):
      (following?'◎ ':result.fresh?'✦ ':'')+subject;
    if(label!==reading.textContent)reading.textContent=label;
    reading.disabled=!animal&&!following;
    reading.classList.toggle('gold',!!result.fresh&&!result.duplicate);
    reading.classList.toggle('alert',!!alert);
  }
  function dispose(){controls.abort();root.remove();}
  return {update,preview,capture,dispose,get wantsCapture(){return wantsCapture;},
    get frozen(){return phase==='end'||phase==='review';},get finished(){return phase==='end';},
    get aiming(){return phase==='aim';},get low(){return crouch;},get frames(){return album.length;}};
}

function saveSheet(album,sum){
  const c=document.createElement('canvas'),g=c.getContext('2d');
  const w=640,h=album.every(a=>a.photo.height>a.photo.width)?820:400;
  c.width=2*w+72;c.height=4*(h+70)+128;
  g.fillStyle='#102024';g.fillRect(0,0,c.width,c.height);
  g.imageSmoothingEnabled=false;g.font='bold 32px monospace';g.fillStyle='#ffca72';
  g.fillText('INFINITE FOREST',24,52);g.textAlign='right';
  g.fillText(sum+' PTS  /  '+grade(sum/TOTAL),c.width-24,52);
  album.forEach(({photo,caption,season,grade,pts},i)=>{
    const x=24+i%2*(w+24),y=86+Math.floor(i/2)*(h+70);
    g.fillStyle='#071315';g.fillRect(x,y,w,h);
    const k=Math.min(w/photo.width,h/photo.height),a=photo.width*k,b=photo.height*k;
    g.drawImage(photo,x+(w-a)/2,y+(h-b)/2,a,b);
    g.font='bold 21px monospace';g.textAlign='left';g.fillStyle='#fff4d2';
    g.fillText(nn(i+1)+'  '+names[season]+' / '+caption,x,y+h+33);
    g.fillStyle='#ffca72';g.textAlign='right';g.fillText(pts+' · '+grade,x+w,y+h+33);
  });
  download(c.toDataURL(),'infinite-forest-album.png');
}
