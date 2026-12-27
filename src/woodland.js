import { buildRoamer } from './roam.js';
import * as THREE from 'three';
import { terrainHeight, creekDistance, creekZ, creekWidth } from './terrain.js';
import { habitats, hasWater } from './habitats.js';
import { buildAnimal } from './wildlife.js';
import { sculpt } from './sculpt.js';
import { cover, groundCover } from './undergrowth.js';

export function buildWoodland(scene, seed, distance){
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x191315});
  const animals=new Map(), patches=new Map();
  let site,season,animal,oldX,oldZ,roamer;
  const obstacles=[],prints=[];
  let jumping=false;
  const subject={position:new THREE.Vector3(),active:false};
  function setSeason(name){
    season=name;
    site=habitats[name];
    oldX=null;prints.length=0;jumping=false;
    if(animal)animal.root.visible=false;
    if(!animals.has(name)){
      const model=buildAnimal(name,mat);
      scene.add(model.root);
      animals.set(name,model);
    }
    animal=animals.get(name);
    roamer=buildRoamer(name,animal.root,hash);
    subject.active=false;
    subject.position=animal.root.position;
    subject.head=animal.head;
    subject.rump=animal.rump;
    subject.label=site.animal;
    subject.height={verano:1.19,otono:.57,invierno:.42,primavera:.81}[name];
    for(const p of patches.values())p.mesh.visible=false;
    for(const [kind,height,label] of cover[name]){
      if(patches.has(kind))continue;
      const mesh=new THREE.InstancedMesh(groundCover(kind),mat,128);
      mesh.frustumCulled=false;
      mesh.visible=false;
      scene.add(mesh);
      patches.set(kind,{mesh,height,label});
    }
  }
  const targets=[],butterflies=[];
  // Each flower patch has one visitor. Both wings share one instanced batch.
  const wing=sculpt();
  wing.oval(0x2c1915,.068,0,-.024,.075,.012,.068);
  wing.oval(0xffa321,.064,.006,-.022,.059,.012,.055);
  wing.oval(0xe85c21,.043,0,.046,.037,.009,.041);
  const wings=new THREE.InstancedMesh(wing.finish(),mat,162);
  wings.frustumCulled=false;
  scene.add(wings);
  const temp=new THREE.Object3D();
  function hash(x,z,k){
    let n=Math.imul(x,1013904223)^Math.imul(z,374761393)^seed^site.salt^Math.imul(k,0x45d9f3b);
    n=Math.imul(n^(n>>>16),0x7feb352d);
    return ((n^(n>>>15))>>>0)/4294967296;
  }
  function place(kind,x,z,scale,yaw){
    const {mesh,height,label}=patches.get(kind);
    if(mesh.count>=mesh.instanceMatrix.count)return;
    const low=kind==='tracks'||kind==='litter';
    temp.position.set(x,terrainHeight(x,z)+(low?.036:-.028),z);
    temp.rotation.set(0,yaw,0);
    temp.scale.setScalar(scale);
    temp.updateMatrix();
    mesh.setMatrixAt(mesh.count++,temp.matrix);
    const radius={stone:.74,log:1.14,berries:.45,drift:.77,blossom:.29}[kind];
    if(radius)obstacles.push({x,z,r:radius*scale});
    if(label)targets.push({kind,label,position:temp.position.clone(),height:height*scale});
    if(kind==='wildflowers'||kind==='lupines')butterflies.push({
      x,z,y:temp.position.y+.86*scale,phase:hash(Math.floor(x*11),Math.floor(z*11),418)*23,
      position:new THREE.Vector3(),height:0,
    });
  }

  function scatter(cx,cz){
    oldX=cx;oldZ=cz;targets.length=butterflies.length=obstacles.length=0;
    for(const p of patches.values())p.mesh.count=0;
    const hare=season==='invierno',summer=season==='verano',fall=season==='otono';
    const stride=hare?5:4;
    const radius=Math.min(5,Math.ceil(distance/stride));
    const px=cx*stride,pz=cz*stride;
    for(let i=cx-radius;i<=cx+radius;i++)for(let j=cz-radius;j<=cz+radius;j++){
      const x=(i+.11+hash(i,j,13)*.78)*stride,z=(j+.11+hash(i,j,43)*.78)*stride;
      if((x-px)**2+(z-pz)**2>(stride*radius)**2)continue;
      if(Math.hypot(x,z)<1.6 || (Math.abs(x)<1.9&&z<0&&z>-11))continue;
      const edge=creekDistance(x,z)-creekWidth(x);
      const scale=.72+hash(i,j,79)*.69,yaw=hash(i,j,58)*Math.PI*2;
      const r=hash(i,j,29);
      if(hasWater(site)&&edge<.42){
        if(summer&&edge>-.4)place('reeds',x,z,scale,yaw);
        continue;
      }
      if(summer){
        place(edge<1?'reeds':r<.29?'stone':r<.55?'sunflowers':'fern',x,z,scale,yaw);
      }else if(fall){
        const kind=r<.23?'log':r<.58?'mushrooms':'litter';
        place(kind,x,z,scale,yaw);
        if(kind!=='litter')place('litter',x,z,scale,yaw);
      }else if(hare){
        place(r<.71?'drift':'berries',x,z,scale,yaw);
      }else{
        place(r<.23?'blossom':r<.62?'lupines':r<.94?'wildflowers':'stone',x,z,scale,yaw);
      }
    }
    // Small foreground landmarks deliberately flank the open sightline.
    if(Math.hypot(px,pz)<28){
      if(summer){
        for(let i=-9;i<=9;i++){
          const x=i*1.83+hash(i,8,41)*.95;
          if(Math.abs(x)<1.5)continue;
          const z=creekZ(x)+(i%2?1:-1)*(creekWidth(x)+.13);
          place(i%3?'reeds':'stone',x,z,.72+hash(i,7,78)*.59,i);
        }
        place('sunflowers',-2.48,-4.65,1.09,.24);
        place('fern',1.82,-2.72,1.23,1);
      }else if(fall){
        place('log',-2.98,-5.7,1.07,.65);
        place('mushrooms',-1.85,-4.61,1.17,1.16);
        place('mushrooms',2.13,-3.05,.95,.71);
        place('litter',1.29,-4.58,1.32,.48);
        place('litter',-.48,-2.1,1.1,.12);
      }else if(hare){
        place('berries',-1.84,-3.48,1.18,.5);
        place('drift',2.55,-5.29,1.03,.75);
        for(let i=0;i<7;i++){
          const t=i/7;
          place('tracks',-1.27*(1-t)+.24*Math.sin(t*5),-.79-t*2.38,.79,.08-t*.66);
        }
      }else{
        place('blossom',-3.71,-5,1.54,.48);
        place('blossom',3.18,-8,1.75,1.81);
        for(let i=0;i<9;i++){
          place(i%3?'lupines':'wildflowers',(i%2?1:-1)*(1.04+hash(i,1,42)*1.06),
            -2.58-i*.91,.85+hash(i,21,13)*.46,i);
        }
      }
    }
    if(season==='invierno')refreshPrints();
    for(const p of patches.values()){
      const m=p.mesh;
      m.visible=!!m.count;
      if(m.visible){
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0,m.count*16);
        m.instanceMatrix.needsUpdate=true;
      }
    }
  }
  // Preserve the fixed approach tracks and replace only the mobile trail.
  function refreshPrints(){
    const mesh=patches.get('tracks').mesh;
    while(targets.at(-1)?.trail){targets.pop();mesh.count--;}
    for(const track of prints){
      place('tracks',track.x,track.z,.79,track.yaw);
      targets.at(-1).trail=true;
    }
    mesh.visible=mesh.count>0;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
    mesh.instanceMatrix.needsUpdate=true;
  }
  function update(camera,time,world){
    const {x,z}=camera.position;
    const cell=season==='invierno'?5:4;
    const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
    if(cx!==oldX||cz!==oldZ)scatter(cx,cz);
    wings.count=0;
    for(const b of butterflies){
      b.active=(b.x-x)**2+(b.z-z)**2<144;
      if(!b.active)continue;
      const t=time+b.phase;
      b.position.set(b.x+Math.sin(t*1.9)*.6,b.y+.18+.18*Math.sin(3*t),b.z+Math.cos(t*1.47)*.51);
      temp.position.copy(b.position);temp.scale.setScalar(1);
      for(const side of [-1,1]){
        temp.rotation.set(0,t*1.6+(side<0?Math.PI:0),.42+Math.sin(t*21)*.81,'YXZ');
        temp.updateMatrix();wings.setMatrixAt(wings.count++,temp.matrix);
      }
    }
    wings.visible=wings.count>0;
    if(wings.visible)wings.instanceMatrix.needsUpdate=true;
    const motion=roamer.advance(camera.position,time,world,obstacles);
    const d=subject.position.distanceTo(camera.position);
    const wasActive=subject.active;
    subject.active=animal.root.visible=d<Math.min(26,distance);
    subject.action=null;
    subject.speed=motion.speed;
    subject.fleeing=motion.fleeing;
    subject.warning=motion.warning;
    if(subject.active){
      if(!wasActive)motion.fresh=true;
      if(season==='invierno'){
        if(jumping&&!motion.air&&!motion.fresh){
          const {x,z}=subject.position;
          if(creekDistance(x,z)>creekWidth(x)+.12){
            const yaw=animal.root.rotation.y-Math.PI/2;
            prints.push({x,z,yaw});
            if(prints.length>18)prints.shift();
            refreshPrints();
          }
        }
        jumping=motion.air>0;
      }
      const feeding=animal.animate(time,motion);
      if(motion.warning)subject.action='Alert';
      else if(feeding)subject.action=site.behavior;
      else if(motion.fleeing)subject.action='On the run';
      else if(motion.air>.62)subject.action='Mid-hop';
      else if(motion.speed>.68)subject.action='In stride';
    }
  }
  return {
    update,targets,subject,butterflies,setSeason,
    avoid(camera){
      if(!subject.active)return;
      const p=camera.position,a=subject.position;
      const dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz);
      const limit=subject.height+.57;
      if(d<limit&&d>.001){
        const eye=p.y-terrainHeight(p.x,p.z);
        p.x=a.x+dx*limit/d;p.z=a.z+dz*limit/d;
        p.y=terrainHeight(p.x,p.z)+eye;
      }
    },
    reseed(value){seed=value;if(season)setSeason(season);},
  };
}
