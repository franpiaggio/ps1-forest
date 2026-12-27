import * as THREE from 'three';
import { terrainHeight } from './terrain.js';

// One instanced draw for each leg segment, shared by the four legs.
// The foot stays planted in world space during stance. During swing it
// advances to the next contact point. Solve the two joints in model space.
export function buildGait(root, fox, shadows){
  const legs=[];
  for(const front of [true,false])for(const side of [-1,1]){
    const hip=fox?(front?.26:-.267):(front?.48:-.47);
    legs.push({
      hip, front, z:(fox?.088:.17)*side,
      rest:hip+(front?.012:-.068)+(fox?.028:.055)*side,
      order:(side===1?0:.5)+(front?0:.25),
      foot:new THREE.Vector3(),from:new THREE.Vector3(),to:new THREE.Vector3(),swing:1,
    });
  }
  const skin=new THREE.MeshLambertMaterial({flatShading:true});
  const dark=fox?0x2e2020:0x573022;
  function batch(geometry,color){
    const mesh=new THREE.InstancedMesh(geometry,skin,4);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow=shadows;
    for(let i=0;i<4;i++)mesh.setColorAt(i,new THREE.Color(typeof color==='function'?color(i):color));
    root.add(mesh);
    return mesh;
  }
  const taper=new THREE.CylinderGeometry(.52,1,1,6,1);
  const ball=new THREE.IcosahedronGeometry(1);
  const upper=batch(taper,i=>fox?0xc84716:i<2?0x77472e:0xaa5d33);
  const lower=batch(taper,dark);
  const foot=batch(ball,0x291f24);
  const joint=batch(ball,fox?0x472523:0x784429);
  const m=new THREE.Object3D(),point=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
  const a=point.clone(),b=point.clone(),c=point.clone(),delta=point.clone(),pole=point.clone();
  function bone(batch,i,origin,tip,r){
    delta.subVectors(tip,origin);
    m.position.lerpVectors(origin,tip,.5);
    m.scale.set(r,delta.length()+.022,r);
    m.quaternion.setFromUnitVectors(axis,delta.normalize());
    m.updateMatrix();batch.setMatrixAt(i,m.matrix);
  }
  function oval(batch,i,center,w,h,d){
    m.position.copy(center);
    m.quaternion.identity();
    m.scale.set(w,h,d);m.updateMatrix();batch.setMatrixAt(i,m.matrix);
  }
  let phase=0;
  function reset(){
    phase=0;
    for(const leg of legs)leg.fresh=true;
  }
  reset();
  function step(dt,speed,turnRate,bob){
    const sc=root.scale.x,yaw=root.rotation.y,p=root.position;
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    const half=fox?.27:.48;
    const drive=(speed/sc+Math.abs(turnRate)*half);
    const cadence=Math.min(3.75,.58+drive/(fox?.84:1.33));
    const cycle=drive>.035?cadence*dt:0;
    phase+=cycle;
    const stride=Math.min(.36,drive*.25);
    for(let i=0;i<4;i++){
      const leg=legs[i];
      // A four-beat walk closes into a diagonal trot at speed.
      const offset=leg.order+(leg.front?0:.23*THREE.MathUtils.smoothstep(drive,1,2.6));
      const tick=Math.floor(phase+offset);
      const lead=leg.fresh?0:.47/cadence;
      const angle=yaw+turnRate*lead;
      const u=leg.rest*sc,v=leg.z*sc;
      const tx=p.x+u*Math.cos(angle)+v*Math.sin(angle)+cs*speed*lead;
      const tz=p.z-u*Math.sin(angle)+v*Math.cos(angle)-sn*speed*lead;
      point.set(tx,terrainHeight(tx,tz),tz);
      if(leg.fresh){
        leg.foot.copy(point);leg.swing=1;leg.fresh=false;
      }else if(leg.swing>=1 && (tick!==leg.tick || leg.foot.distanceTo(point)>(fox?.27:.46)*sc ||
        (!cycle&&leg.foot.distanceTo(point)>.09*sc))){
        leg.from.copy(leg.foot);leg.to.copy(point);
        leg.swing=0;
        leg.lift=(fox?.073:.126)*Math.min(1,.42+stride*3);
        leg.duration=.43/cadence;
      }
      leg.tick=tick;
      if(leg.swing<1){
        leg.swing=Math.min(1,leg.swing+dt/leg.duration);
        const k=leg.swing;
        leg.foot.lerpVectors(leg.from,leg.to,k*k*(3-2*k));
        leg.foot.y+=leg.lift*sc*4*k*(1-k);
      }
      const x=(leg.foot.x-p.x)/sc,z=(leg.foot.z-p.z)/sc;
      c.set(cs*x-sn*z,(leg.foot.y-p.y)/sc+(fox?.038:.049),sn*x+cs*z);
      oval(foot,i,c,fox?.069:.078,fox?.039:.057,fox?.043:.054);
      c.y+=fox?.021:.033;
      a.set(leg.hip,(fox?.448:.871)+bob,leg.z);
      delta.subVectors(c,a);
      const d=delta.length(),l=fox?.213:.432;
      // Project the preferred joint direction into the plane normal to
      // the hip-to-foot segment. Hind hocks fold back, fore knees forward.
      delta.normalize();
      pole.set(leg.front?1:-1,0,0);
      pole.addScaledVector(delta,-pole.dot(delta)).normalize();
      b.lerpVectors(a,c,.51).addScaledVector(pole,Math.sqrt(Math.max(.0003,l*l-.25*d*d)));
      bone(upper,i,a,b,fox?(leg.front?.081:.106):(leg.front?.109:.145));
      bone(lower,i,b,c,fox?.054:.056);
      const r=fox?.05:.064;
      oval(joint,i,b,r,r*1.12,r);
    }
    for(const mesh of [upper,lower,foot,joint])mesh.instanceMatrix.needsUpdate=true;
  }
  return {step,reset};
}
