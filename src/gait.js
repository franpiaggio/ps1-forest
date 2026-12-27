import * as THREE from 'three';
import { terrainHeight } from './terrain.js';

const clamp=THREE.MathUtils.clamp;
const TAU=2*Math.PI;
const down=-Math.PI/2;

// In model space X points forward and Z points right. The same foot target
// drives the silhouette and the sole. Each limb is one tapered strip: there
// are no cylinders, joint caps or independently scaled limb pieces.
export function buildGait(root,kind,coat,body) {
  const fox=kind==='otono', hare=kind==='invierno', fawn=kind==='primavera';
  const {loft,pivot}=coat;
  const legs=[];
  const base=fox ? .432:fawn?1.131:1.102;
  const span=fox ? .244:fawn ? .367:.466;
  for(const front of [true,false])for(const side of [-1,1]){
    const socket=pivot(), elbow=pivot(), wrist=pivot(), ankle=pivot(), paw=pivot();
    const x=hare?(front ? .079:-.105):front?span:-span;
    const z=side*(hare?(front ? .052:.086):fox ? .081:fawn ? .129:.158);
    const y=hare?(front ? .263:.204):base+(front?0:fox ? .025:.05);
    const width=hare?(front ? .044:.098):fox?(front ? .073:.105):
      (front ? .144:.198)*(fawn ? .79:1);
    const h=hare?(front ? .023:.028):fox ? .027:.044;
    const shaft=hare?(front ? .028:.036):fox ? .028:fawn ? .035:.041;
    const toe=hare?(front ? .071:.157):fox ? .081:.099;
    const fur=hare?0xfdfaf2:fox?0xec591c:fawn?0xe28c4b:front?0x804228:0xb36b34;
    const cuff=hare?0xd1d5e0:fox?0x352327:fawn?0xa05b35:0x794028;
    const rows=[
      [socket,0,width*.78,0,width*.55,width*.47,down],
      [socket,0,0,0,width,width*.76,down],
      [socket,0,-width*.83,0,width*.91,width*.72,down],
      [elbow,0,width*.31,0,width*.76,width*.59,down],
      [elbow,0,0,0,width*.65,width*.51,down],
      [elbow,0,-width*.42,0,width*.52,width*.43,down],
      [wrist,0,shaft*.75,0,shaft*1.29,shaft*1.1,down],
      [wrist,0,0,0,shaft*1.22,shaft,down],
      [wrist,0,-shaft*1.17,0,shaft*.88,shaft*.79,down],
      [ankle,0,shaft*.72,0,shaft*.96,shaft*.9,down],
      [ankle,0,0,0,shaft*1.13,shaft,down],
      [paw,0,0,0,shaft*.79,shaft*.76,down],
    ];
    loft(hare?rows.filter((_,i)=>![2,3,5,6,8,9].includes(i)):rows,
      (i,u)=>i<(hare?3:fox?5:7)?fur:hare&&u>.2?fur:cuff,8);
    loft([[-.038,.57,.61],[0,1,1],[toe*.58,.83,1.05],[toe,.59,.78]]
      .map(([k,v,w])=>[paw,k,h*(v-1),0,h*v,shaft*w*1.26]),
      hare?0xfffbef:fox?0x251f23:0x382322,8);
    legs.push({front,side,x,y,z,socket,elbow,wrist,ankle,paw,h,
      home:x+(front ? .024:-.061)*(fox ? .56:1)+side*(fox ? .013:.034),
      foot:new THREE.Vector3(),start:new THREE.Vector3(),last:0});
  }

  const at=new THREE.Vector3(), local=new THREE.Vector3();
  let phase=0;
  function step(m) {
    const sc=root.scale.x, p=root.position, yaw=root.rotation.y;
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    const drive=m.speed/sc+Math.abs(m.turn)*span;
    const trot=THREE.MathUtils.smoothstep(drive,fox?1.17:1.45,fox?2.25:2.85);
    const cadence=(fox?1.28:.91)+drive*(fox ? .84:.54);
    const cycle=drive>.018?cadence:0;
    phase=m.fresh?0:phase+cycle*m.dt;
    const stride=clamp(drive/(fox?1.35:1),0,1);
    const lean=clamp(m.turn*.035,-.096,.096);
    const bob=hare?m.air*(m.fleeing ? .235:.148):
      stride*(.011+trot*.024)*(fox ? .48:1)*Math.sin(2*TAU*phase-.63);
    body.position.y=bob;
    body.rotation.x=lean*stride*.42;
    body.rotation.z=hare ? .24*Math.sin(TAU*m.phase)*m.air:stride*.012*Math.sin(TAU*phase);
    body.updateMatrix();
    for(const leg of legs){
      const {front,side,x,y,z,socket,elbow,wrist,ankle,paw,h}=leg;
      socket.position.set(x,y,z).applyMatrix4(body.matrix);
      const a=socket.position;
      if(hare){
        // Front paws reach to land first. Hind feet trail, then fold under
        // the haunches for the next push. Feet remain level while airborne.
        const k=m.air, push=Math.sin(TAU*m.phase)*k;
        const fx=front ? .138+.054*k-.043*push:-.144-.064*k-.139*push;
        const ground=(terrainHeight(p.x+sc*(cs*fx+sn*z),p.z+sc*(cs*z-sn*fx))-p.y)/sc;
        paw.position.set(fx,h+ground+bob+k*(front ? .043:.039)+(front ? .04:-.034)*push,z);
        paw.rotation.z=front?-.19*k:-.27*k-.11*push;
        ankle.position.copy(paw.position);ankle.position.y+=.018;
        elbow.position.set(a.x+(front?-.027:.091),a.y-(front ? .09:.091),z);
        wrist.position.lerpVectors(elbow.position,ankle.position,.66);
        wrist.position.x+=front ? .012:-.019;
        socket.rotation.z=front?-.21:.58;
        wrist.rotation.z=front ? .24:-1.05;
        elbow.rotation.z=front ? .16:-.59;
        ankle.rotation.z=front ? .16:-.65;
        continue;
      }

      // A four-beat walk becomes a diagonal trot. Store the stance target
      // in world space, including during turns. Replant one foot at a time.
      const offset=(side===1?0:.5)+(front?0:.25+.25*trot);
      const t=(phase+offset)%1, swing=.39+.115*trot;
      const heading=m.turn*leg.home;
      const half=(1-swing)*.5/cadence;
      const reach=clamp((m.speed/sc+m.turn*z)*half,fox?-.09:-.16,fox ? .19:.37);
      const across=clamp(-heading*half,-.064,.064);
      const lx=leg.home+(m.fresh?0:reach), lz=z+(m.fresh?0:across);
      const tx=p.x+sc*(cs*lx+sn*lz),tz=p.z+sc*(cs*lz-sn*lx);
      at.set(tx,terrainHeight(tx,tz),tz);
      if(m.fresh){leg.foot.copy(at);leg.progress=1;}
      const gap=leg.foot.distanceTo(at)/sc;
      const late=gap>(fox ? .295:.54);
      if(!m.fresh && leg.progress>=1 && ((cycle&&t<leg.last)||late||(!cycle&&gap>.069))){
        leg.start.copy(leg.foot);
        leg.progress=0;
        leg.duration=cycle?swing/cadence:.17;
        leg.lift=Math.min(1,gap/(fox ? .24:.4))*(fox ? .062:.104)*(1+trot*.42);
      }
      leg.last=t;
      if(leg.progress<1){
        const u=leg.progress=Math.min(1,leg.progress+m.dt/leg.duration);
        leg.foot.lerpVectors(leg.start,at,u*u*(3-2*u));
        leg.foot.y+=leg.lift*sc*Math.sin(Math.PI*u)**2;
      }
      local.subVectors(leg.foot,p).divideScalar(sc);
      // Keep the hooves on their own side in a sharp turn.
      const fx=clamp(cs*local.x-sn*local.z,a.x-(fox ? .216:.412),a.x+(fox ? .216:.412));
      const fz=z+clamp(sn*local.x+cs*local.z-z,-.064,.064);
      paw.position.set(fx,local.y+h,fz);
      paw.rotation.z=-Math.sin(leg.progress*Math.PI)*(front ? .32:.19);
      ankle.position.set(fx-(fox ? .018:.036),paw.position.y+(fox ? .049:.088),fz);
      const c=ankle.position, b=elbow.position, w=wrist.position;
      // Metacarpus / metatarsus, then a two-link solve to the wrist or hock.
      // Fore elbows fold back. The stifle of a hind leg points forward.
      const bend=(front ? .025:-.113)*(fox ? .49:1);
      const distal=fox?(front ? .127:.153):front ? .371:.405;
      const shift=clamp((a.x-c.x)*.28+bend,-distal*.69,distal*.69);
      w.set(c.x+shift,c.y+Math.sqrt(distal*distal-shift*shift),.69*fz+.31*z);
      const dx=w.x-a.x,dy=w.y-a.y, dist=Math.max(.001,Math.hypot(dx,dy));
      const length=fox?(front ? .127:.138):front ? .319:.344;
      // Soft limit near extension avoids knee pops when the leg straightens.
      const compression=length*length-.25*dist*dist;
      const epsilon=fox ? .0012:.007;
      const knee=(front?-1:1)*Math.min(length*(front ? .53:.58),
        Math.sqrt(.5*(compression+Math.hypot(compression,epsilon))));
      const reachX=(a.x+w.x)*.5-dy*knee/dist;
      const reachY=(a.y+w.y)*.5+dx*knee/dist;
      // Damp the elbow near full extension. The world-space foot stays put.
      const blend=m.fresh?1:1-Math.exp(-m.dt*(fox?34:28));
      b.x+=(reachX-b.x)*blend;
      b.y+=(reachY-b.y)*blend;
      b.z=(w.z+z)*.5;
      socket.rotation.z=Math.atan2(b.x-a.x,a.y-b.y);
      elbow.rotation.z=.5*(socket.rotation.z+Math.atan2(w.x-b.x,b.y-w.y));
      wrist.rotation.z=.5*(Math.atan2(w.x-b.x,b.y-w.y)+Math.atan2(c.x-w.x,w.y-c.y));
    }
    return stride*Math.sin(TAU*phase);
  }
  return {step,legs};
}
