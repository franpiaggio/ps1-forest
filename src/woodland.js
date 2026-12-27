import * as THREE from 'three';
import { terrainHeight } from './terrain.js';

// Assemble coloured facets once. A complete rock garden or flower patch is a
// single mesh, and all copies of the same patch share one instanced draw.
function sculpt() {
  const pos=[],rgb=[], color=new THREE.Color();
  const axis=new THREE.Vector3(0,1,0), q=new THREE.Quaternion(), v=new THREE.Vector3();
  function add(geom, tint, x,y,z, sx,sy,sz, rotation) {
    const a=geom.attributes.position, idx=geom.index;
    color.set(tint);
    for(let j=0;j<(idx?idx.count:a.count);j++){
      v.fromBufferAttribute(a,idx?idx.getX(j):j);
      v.set(v.x*sx,v.y*sy,v.z*sz);
      if(rotation)v.applyQuaternion(rotation);
      pos.push(v.x+x,v.y+y,v.z+z);rgb.push(color.r,color.g,color.b);
    }
    geom.dispose();
  }
  function oval(tint,x,y,z,w,h,d,angle=0,detail=0) {
    q.setFromAxisAngle(new THREE.Vector3(0,0,1),angle);
    add(new THREE.IcosahedronGeometry(1,detail),tint,x,y,z,w,h,d,q);
  }
  function stem(tint,a,b,r,end=r*.65,n=5){
    const [x,y,z]=a,[u,j,k]=b;
    v.set(u-x,j-y,k-z);
    const len=v.length();
    q.setFromUnitVectors(axis,v.normalize());
    add(new THREE.CylinderGeometry(end,r,len,n),tint,(x+u)/2,(y+j)/2,(z+k)/2,1,1,1,q);
  }
  function finish(){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    return geo;
  }
  return {oval,stem,finish};
}

function stag(material) {
  const root=new THREE.Group();
  const b=sculpt(), neck=sculpt();
  const fur=0xb76832, umber=0x75452c, warm=0xd58b43, cream=0xffe3af, black=0x271e20;
  b.oval(fur,0,1.05,0,.82,.375,.315,.04,1);
  b.oval(umber,.48,1.10,0,.38,.45,.31,.1,1);
  b.oval(warm,-.48,1.03,0,.38,.405,.32,0,1);
  b.oval(cream,-.75,1.09,0,.125,.21,.238);
  b.oval(fur,-.83,1.19,0,.08,.17,.09,-.5);
  b.oval(cream,0,.83,0,.51,.163,.23);
  for(const s of [-1,1]){
    const z=s*.17;
    for(const front of [true,false]){
      const x=front?.48:-.47;
      const knee=x+(front?.03:-.18)+s*.095, foot=knee+(front?-.04:.11)+.09*s;
      b.oval(front?umber:fur,x,.91,z,.195,.36,.14,front?.03:.32,1);
      b.stem(umber,[x,.87,z],[knee,.435,z],.105,.055);
      b.oval(umber,knee,.44,z,.065,.08,.066);
      b.stem(umber,[knee,.45,z],[foot,.08,z],.052,.034);
      b.oval(black,foot+.024,.053,z,.075,.065,.055);
    }
    neck.oval(umber,.37,.62,s*.153,.082,.165,.053,.76);
    neck.oval(cream,.385,.62,s*.167,.064,.105,.04,.76);
    neck.oval(black,.55,.51,s*.135,.03,.032,.026);
    neck.oval(cream,.563,.522,s*.153,.009,.01,.008);
    const a=[.435,.615,.082*s],c=[.31,.84,.235*s],d=[.105,1.017,.314*s];
    neck.stem(cream,a,c,.033,.023);
    neck.stem(cream,c,d,.025,.018);
    neck.stem(cream,d,[-.01,1.225,.365*s],.018,.004);
    neck.stem(cream,d,[.17,1.26,.3*s],.016,.003);
    neck.stem(cream,c,[.38,1.125,.23*s],.019,.004);
    neck.stem(cream,[.392,.74,.16*s],[.6,.98,.15*s],.021,.004);
  }
  neck.stem(umber,[0,0,0],[.422,.51,0],.275,.145,8);
  neck.oval(warm,.5,.49,0,.226,.18,.169,-.27,1);
  neck.stem(fur,[.54,.475,0],[.81,.37,0],.14,.081,7);
  neck.oval(black,.803,.384,0,.067,.055,.08);
  neck.oval(cream,.68,.326,0,.16,.05,.077,-.27);
  const body=new THREE.Mesh(b.finish(),material);
  const head=new THREE.Mesh(neck.finish(),material);
  head.position.set(.455,1.19,0);
  root.add(body,head);
  // A soft contact patch grounds the hooves even with shadow maps disabled.
  const contact=new THREE.Mesh(new THREE.CircleGeometry(1,14),new THREE.MeshBasicMaterial({
    color:0x1a1917,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide,
  }));
  contact.rotation.x=-Math.PI/2;contact.scale.set(.98,.41,1);contact.position.y=.035;
  root.add(contact);
  return {root,head,body};
}

function groundCover(kind) {
  const {oval,stem,finish}=sculpt();
  if(kind==='stone'){
    for(const [x,y,z,r] of [[0,.09,0,.73],[.54,0,.26,.45],[-.31,0,.59,.36]]){
      oval(0x78766a,x,y,z,r,r*.68,r*.84,.13);
      oval(0x667039,x,y+r*.32,z,r*.85,r*.42,r*.72,.13);
    }
  } else if(kind==='mushrooms'){
    for(const [x,z,h] of [[0,.02,.52],[.31,-.1,.32],[-.28,.21,.24],[-.35,-.18,.4]]){
      stem(0xf1dfb9,[x,0,z],[x+.04,h,z],h*.135,h*.084);
      oval(0xffdfab,x+.04,h-.016,z,h*.47,h*.11,h*.47);
      oval(0xe3441e,x+.04,h+.035,z,h*.5,h*.22,h*.5,.1,1);
      for(let j=0;j<5;j++)oval(0xffe6bc,x+.04+Math.cos(j*2.4)*h*.32,h*.22+h,z+Math.sin(j*2.4)*h*.32,.023,.015,.023);
    }
  } else {
    for(let j=0;j<11;j++){
      const x=Math.cos(j*2.4)*j*.065,z=Math.sin(j*2.4)*j*.065;
      const y=.4+Math.sin(j*.9)**2*.36;
      stem(0x76823b,[x,0,z],[x+.04,y,z],.015,.009,3);
      for(let a=0;a<5;a++)oval(j%3?0xfff5c5:0xf7a1ad,x+.04+Math.cos(a*1.257)*.055,y+.01,z+Math.sin(a*1.257)*.055,.043,.024,.045);
      oval(0xffad32,x+.04,y+.03,z,.035,.029,.036);
    }
  }
  return finish();
}

export function buildWoodland(scene, seed, distance, shadows){
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x251607});
  const deer=stag(mat);
  deer.head.castShadow=deer.body.castShadow=shadows;
  scene.add(deer.root);
  let season,oldX,oldZ,homeX,homeZ;
  const patches=['stone','mushrooms','wildflowers'].map(kind=>{
    const mesh=new THREE.InstancedMesh(groundCover(kind),mat,90);
    mesh.frustumCulled=false;
    scene.add(mesh);
    return {kind,mesh};
  });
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
    let n=Math.imul(x,1013904223)^Math.imul(z,374761393)^seed^k;
    n=Math.imul(n^(n>>>16),0x7feb352d);
    return ((n^(n>>>15))>>>0)/4294967296;
  }
  function scatter(cx,cz){
    oldX=cx;oldZ=cz;targets.length=butterflies.length=0;
    temp.rotation.set(0,0,0);
    for(const p of patches)p.mesh.count=0;
    for(let i=cx-4;i<=cx+4;i++)for(let j=cz-4;j<=cz+4;j++){
      const x=(i+.1+hash(i,j,13)*.8)*6, z=(j+.1+hash(i,j,43)*.8)*6;
      if(Math.hypot(x,z)<1.4 || Math.abs(x)<1.4 && z<0 && z>-10)continue;
      let type=hash(i,j,29);
      let index=season==='invierno'||type<.29?0:type<(season==='primavera'?.45:season==='otono'?.9:.64)?1:2;
      const {mesh,kind}=patches[index];
      const scale=.77+hash(i,j,79)*.57;
      if(index===2 && season!=='otono')butterflies.push({
        x,z,y:terrainHeight(x,z)+.82*scale,phase:hash(i,j,418)*23,
        position:new THREE.Vector3(),height:0,
      });
      temp.position.set(x,terrainHeight(x,z)-.03,z);
      temp.rotation.y=hash(i,j,58)*Math.PI*2;
      temp.scale.setScalar(scale);temp.updateMatrix();
      mesh.setMatrixAt(mesh.count++,temp.matrix);
      if(index)targets.push({kind,position:temp.position.clone(),height:scale*.5});
    }
    for(const p of patches){p.mesh.visible=!!p.mesh.count;p.mesh.instanceMatrix.needsUpdate=true;}
  }
  const subject={kind:'stag',position:deer.root.position,height:1.2};
  function update(camera,time,world){
    const {x,z}=camera.position;
    const cx=Math.floor(x/6),cz=Math.floor(z/6);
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
    // The first clearing contains one animal. Subsequent clearings are 56 m apart.
    const hx=Math.round(x/56)*56,hz=Math.round((z+9)/56)*56-9;
    if(hx!==homeX||hz!==homeZ){
      homeX=hx;homeZ=hz;
      let px=hx+(hash(hx,hz,42)-.5)*2.9,pz=hz;
      for(let i=0;i<12;i++){
        if(!world.getNearbyTrees(px,pz,3).some(t=>Math.hypot(t.x-px,t.z-pz)<1.35+t.colRadius))break;
        px=hx+Math.sin(i*2.4)*i*.45;pz=hz+Math.cos(i*2.4)*i*.45;
      }
      deer.root.position.set(px,terrainHeight(px,pz),pz);
      deer.root.rotation.y=(hash(hx,hz,237)>.5?0:Math.PI)+.18;
    }
    const d=deer.root.position.distanceTo(camera.position);
    deer.root.visible=d<Math.min(26,distance);
    if(!deer.root.visible)return;
    const alert=THREE.MathUtils.smoothstep(9-d,0,4);
    const graze=THREE.MathUtils.smoothstep(-Math.cos(time*.78),.15,.96)*(1-alert);
    subject.grazing=graze>.8;
    deer.head.rotation.z=-1.39*graze+.034*Math.sin(time*1.5);
    deer.head.rotation.y=-.24*Math.sin(time*.67)-alert*.55;
    deer.body.scale.y=1+.006*Math.sin(time*2.6);
  }
  return {
    update,targets,subject,butterflies,
    avoid(camera){
      // Keep the lens outside the animal on approach.
      const p=camera.position,a=subject.position;
      const dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz);
      if(d<1.65&&d>.001){
        const eye=p.y-terrainHeight(p.x,p.z);
        p.x=a.x+dx*1.65/d;p.z=a.z+dz*1.65/d;
        p.y=terrainHeight(p.x,p.z)+eye;
      }
    },
    setSeason(value){season=value;oldX=null;},
    reseed(value){seed=value;homeX=oldX=null;},
  };
}
