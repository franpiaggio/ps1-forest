import * as THREE from 'three';
import { pelt } from './pelt.js';
import { sculptSpecies } from './species.js';
import { buildGait } from './gait.js';
import { terrainHeight } from './terrain.js';

const {lerp,clamp}=THREE.MathUtils;
export function buildAnimal(kind,material){
  const fox=kind==='otono',hare=kind==='invierno',fawn=kind==='primavera';
  const root=new THREE.Group(),coat=pelt(material);
  const {body,neck,skull,tail,brush,ears,lids,scale,nose}=sculptSpecies(coat,kind);
  root.scale.setScalar(scale);
  const gait=buildGait(root,kind,coat,body);
  const {mesh,pose}=coat.finish();
  // The forest caches its shadow map for 280 ms. A moving shadow in that
  // map lags behind the animal, so its grounding pass runs independently.
  mesh.castShadow=false;
  root.add(mesh);
  const head=new THREE.Vector3(), rump=new THREE.Vector3(), muzzle=new THREE.Vector3();
  const localMuzzle=new THREE.Vector3(...nose);
  const width=hare ? .25:fox ? .523:.84;
  const disk=new THREE.CircleGeometry(1,20);
  const shade=new Float32Array(disk.attributes.position.count*4);
  for(let i=0;i<shade.length;i+=4)shade.set([1,1,1,i===0?1:0],i);
  disk.setAttribute('color',new THREE.Float32BufferAttribute(shade,4));
  const shadow=new THREE.Mesh(disk,new THREE.MeshBasicMaterial({
    vertexColors:true,
    color:0x191a29,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide,
  }));
  root.add(shadow);
  shadow.scale.set(width,width*.47,1);
  const up=new THREE.Vector3(),axis=new THREE.Vector3(0,0,1);
  let glance=0;
  function animate(t,m){
    const wave=gait.step(m);
    const eat=m.graze*m.graze*(3-2*m.graze);
    const p=root.position, sn=Math.sin(root.rotation.y),cs=Math.cos(root.rotation.y);
    const ground=(x,z)=>terrainHeight(p.x+scale*(cs*x+sn*z),p.z+scale*(cs*z-sn*x));
    up.set(ground(-.22,0)-ground(.22,0),.44*scale,ground(0,-.22)-ground(0,.22)).normalize();
    shadow.quaternion.setFromUnitVectors(axis,up);
    shadow.position.y=.018/scale;
    shadow.material.opacity=.55-.29*m.air;

    // Nose, eyes and ears stay fixed to a rigid skull. Neck elevation and
    // the angle at the poll have separate limits in all three behaviours.
    const idle=Math.sin(t*1.22)*.024+.017*Math.sin(t*2.41);
    const attention=m.watch||0;
    const gaze=(m.look||0)*attention+(1-attention)*(.19*Math.sin(.92*t)+.093*Math.sin(t*1.73));
    glance=lerp(glance,gaze,1-Math.exp(-9*m.dt));
    const lift=idle+.062*wave+attention*.175;
    let incline, pitch;
    if(hare){
      incline=.54+lift+.38*eat-.53*m.air;
      pitch=-.07+idle+.14*eat-.15*m.air;
    }else if(fox){
      incline=lerp(.505+lift,-.72+.05*Math.sin(8*t),eat);
      pitch=lerp(-.083+.64*lift,-.71+.051*Math.sin(9*t),eat);
    }else{
      incline=lerp((fawn?1.04:.994)+lift-(m.fleeing ? .19:0),fawn?-1.09:-.906,eat);
      pitch=lerp(-.207+lift*.67,-1.17+.042*Math.sin(4.6*t),eat);
    }
    neck.rotation.y=glance*.36*(1-.71*eat);
    skull.rotation.y=glance*.64*(1-.73*eat)+.066*eat*Math.sin(3*t);
    for(let i=0;i<2;i++){
      const side=i?1:-1, tick=Math.pow(Math.max(0,Math.sin(2.2*t+i*2.9)),13);
      const ear=ears[i];
      ear.rotation.x=side*((hare ? .177:fox ? .27:.676)-.13*attention+.09*tick);
      ear.rotation.y=side*(.48+.15*Math.sin(2*t+i)-.27*attention)+.15*tick;
      ear.rotation.z=hare ? .08+.91*(1-eat)*(1-attention)+.24*m.air+.095*tick:
        (fox ? .015:.18)+.23*tick+(m.fleeing ? .41:0)-.11*attention;
      lids[i].scale.y=.12+.88*clamp(Math.abs((t+scale)%4.31-2.15)*14,0,1);
    }
    tail.rotation.y=(fox ? .235:.125)*Math.sin(2.67*t)-clamp(.08*m.turn,-.3,.3);
    tail.rotation.z=fox ? .07+.083*Math.sin(2.8*t)-.22*attention:
      -.048*Math.sin(t*3)-.75*attention-(m.fleeing ? .54:0);
    if(brush){
      brush.rotation.y=.245*Math.sin(2.67*t-.87);
      brush.rotation.z=.11*Math.sin(t*2.67-1.3)-.026;
    }
    function setHead(){
      neck.rotation.z=incline;
      skull.rotation.z=pitch-incline;
      skull.updateWorldMatrix(true,false);
      muzzle.copy(localMuzzle).applyMatrix4(skull.matrixWorld);
    }
    setHead();
    if(eat>.5&&!hare){
      // Adapt a grazing pose to the bank under the nose, not the hooves.
      const clearance=muzzle.y-(ground(muzzle.x,muzzle.z)-p.y)/scale;
      const adjust=clamp(((fox ? .057:.096)-clearance)/(skull.position.x*Math.cos(incline)+.105),-.23,.37);
      incline+=adjust*eat*eat;
      setHead();
    }
    pose();
    root.updateMatrix();
    head.set(.071,0,0).applyMatrix4(skull.matrixWorld).applyMatrix4(root.matrix);
    rump.set(hare?-.14:fox?-.28:fawn?-.46:-.55,hare ? .21:fox ? .46:1.14,0)
      .applyMatrix4(body.matrixWorld).applyMatrix4(root.matrix);
    return eat>.84;
  }
  return {root,animate,head,rump,muzzle,legs:gait.legs};
}
