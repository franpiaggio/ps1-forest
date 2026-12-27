import * as THREE from 'three';
import {buildAnimal} from './wildlife.js';
import {buildRoamer} from './roam.js';
import {terrainHeight} from './terrain.js';

// Optional animation check at ?fauna. Same geometry, joint solver, flight
// response and terrain as the photo hunt, with an orbiting inspection camera.
export function wildlifeStudy(){
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(1.75,devicePixelRatio));
  document.body.innerHTML=`
    <style>
      .study{position:fixed;inset:0;background:#28423f;touch-action:none}
      .study canvas{display:block;width:100%;height:100%;cursor:grab}
      .study canvas:active{cursor:grabbing}
      .study header,.study footer{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px;white-space:nowrap}
      .study header{top:max(14px,env(safe-area-inset-top));background:#102321db;padding:4px}
      .study footer{bottom:max(20px,env(safe-area-inset-bottom))}
      .study button,.study a{background:#102321d9;font-size:clamp(11px,2.9vw,14px);color:#fff6de;min-height:40px;padding:9px clamp(6px,2.2vw,14px);border:0;display:inline-flex;align-items:center;text-decoration:none}
      .study [aria-pressed=true]{background:#ffca72;color:#102024}
      .study .orbit{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(20px,env(safe-area-inset-bottom)) + 53px);color:#ebf2dd;text-shadow:0 1px 4px #0008;font-size:12px;white-space:nowrap;pointer-events:none}
      @media(max-height:480px){.study header{top:6px}.study footer{bottom:8px}.study .orbit{display:none}}
    </style>
    <div class="study">
      <header><button>Ciervo</button><button>Zorro</button><button>Liebre</button><button>Cervatillo</button></header>
      <div class="orbit">Arrastrá para girar la cámara</div>
      <footer><button class="alert">Asustar</button><button class="slow">0.25×</button><button class="pause">Pausa</button><a href="?">Jugar ↗</a></footer>
    </div>`;
  const holder=document.querySelector('.study'), canvas=renderer.domElement;
  holder.append(canvas);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.01,70);
  const sun=new THREE.DirectionalLight(0xfff2d7,2.37);
  sun.position.set(4,6,3);
  scene.add(new THREE.HemisphereLight(0xeafaff,0xc2aa9b,1.76),sun);
  const material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x171516});
  const animals=['verano','otono','invierno','primavera'].map(k=>buildAnimal(k,material));
  const ground=new THREE.PlaneGeometry(12,12,36,36);
  ground.rotateX(-Math.PI/2);
  const floor=new THREE.Mesh(ground,new THREE.MeshLambertMaterial({flatShading:true}));
  scene.add(floor);
  const pos=ground.attributes.position;
  const empty={getNearbyTrees:()=>[]},props=[];
  const eye=new THREE.Vector3(0,2.3,0);
  const buttons=[...holder.querySelectorAll('header button')];
  const slow=holder.querySelector('.slow'),pause=holder.querySelector('.pause');
  let paused=false,slowed=false,drag=null,yaw=.21,pitch=.126,zoom=1;
  let index,item,roamer,clock=0,alert=0;
  let prevX,prevZ;
  const home=()=>eye.set(0,2.3,0);
  function select(i){
    index=i;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    if(item)scene.remove(item.root);
    item=animals[i];
    scene.add(item.root);
    const kind=['verano','otono','invierno','primavera'][i];
    roamer=buildRoamer(kind,item.root,(_x,_z,n)=>.5+.49*Math.sin(n*31.63));
    home();clock=alert=0;prevX=prevZ=Infinity;zoom=1;
    scene.background=new THREE.Color([0x77978a,0x89968b,0x879bb4,0x878f7a][i]);
    floor.material.color.copy(scene.background).multiplyScalar(.77);
    item.animate(0,roamer.advance(eye,0,empty,props));
    yaw=item.root.rotation.y+.21;
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  const toggle=()=>{paused=!paused;pause.textContent=paused?'Seguir':'Pausa';pause.setAttribute('aria-pressed',paused)};
  pause.onclick=toggle;
  slow.onclick=()=>{slowed=!slowed;slow.setAttribute('aria-pressed',slowed)};
  holder.querySelector('.alert').onclick=()=>{
    if(paused)toggle();
    const p=item.root.position;
    eye.set(p.x,p.y+1.7,p.z+.7);
    alert=.82;
  };
  canvas.onpointerdown=e=>{
    if(drag)return;
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    yaw-=(e.clientX-drag.x)*.009;
    pitch=Math.max(.015,Math.min(1.13,pitch+(e.clientY-drag.y)*.007));
    drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onwheel=e=>{zoom=Math.max(.6,Math.min(1.65,zoom*Math.exp(e.deltaY*.001)))};
  window.onkeydown=e=>{
    if(e.repeat)return;
    if(e.code==='Space'){e.preventDefault();toggle()}
    if(e.key>='1'&&e.key<='4'&&e.key.length===1)select(+e.key-1);
  };
  const resize=()=>{
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight,false);
  };
  window.addEventListener('resize',resize);resize();select(0);
  let last=performance.now();
  renderer.setAnimationLoop(()=>{
    const now=performance.now(),dt=Math.min(.06,(now-last)*.001)*(slowed ? .25:1);
    last=now;
    if(!paused){
      clock+=dt;
      if(alert>0&&(alert-=dt)<=0)home();
      item.animate(clock,roamer.advance(eye,clock,empty,props));
    }
    const p=item.root.position;
    if(Math.hypot(prevX-p.x,prevZ-p.z)>.12){
      prevX=p.x;prevZ=p.z;
      floor.position.set(p.x,0,p.z);
      for(let i=0;i<pos.count;i++)pos.setY(i,terrainHeight(p.x+pos.getX(i),p.z+pos.getZ(i)));
      pos.needsUpdate=true;
    }
    const height=[1.23,.61,.53,.697][index];
    const radius=Math.max([6.35,4.02,2.84,3.87][index],
      [5.71,5.45,2.37,3.52][index]/camera.aspect)*zoom;
    const y=p.y+height;
    camera.position.set(p.x+radius*Math.sin(yaw)*Math.cos(pitch),y+radius*Math.sin(pitch),
      p.z+radius*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(p.x,y,p.z);
    renderer.render(scene,camera);
  });
}
