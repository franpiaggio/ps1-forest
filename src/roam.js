import { terrainHeight, creekDistance, creekWidth, creekZ } from './terrain.js';
import { habitats } from './habitats.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const styles={
  verano:    {pace:1.07,run:3.92,span:6.4,wait:3.1,turn:2.22,alert:5.35,radius:1.03},
  otono:     {pace:1.51,run:3.54,span:4.8,wait:2.25,turn:3.7,alert:4.25,radius:.66},
  invierno:  {pace:1.27,run:2.95,span:2.15,wait:2.34,turn:4.6,alert:2.56,radius:.4},
  primavera: {pace:1.31,run:3.18,span:4.32,wait:2.85,turn:2.95,alert:4.65,radius:.72},
};

// Short, collision-checked routes around a home range. A single animal is
// simulated at a time. Only change range when the old one is out of sight.
export function buildRoamer(kind,root,hash){
  const cfg=styles[kind],site=habitats[kind],hare=kind==='invierno';
  const p=root.position;
  let hx,hz,serial,lastTime,targetX,targetZ,speed,rest,flight,alert,hop,cooldown;
  const motion={};
  const random=()=>hash(hx,hz,++serial);
  function clear(x,z,trees,props){
    if(kind==='verano'&&creekDistance(x,z)<creekWidth(x)+.47)return false;
    for(const o of trees)if((x-o.x)**2+(z-o.z)**2<(o.colRadius+cfg.radius)**2)return false;
    for(const o of props)if((x-o.x)**2+(z-o.z)**2<(o.r+cfg.radius*.56)**2)return false;
    return true;
  }
  function choose(world,props,eye,first=false){
    const trees=world.getNearbyTrees(p.x,p.z,14);
    const away=Math.atan2(eye.z-p.z,p.x-eye.x);
    const angle=flight>0?away:first?Math.atan2(p.z-hz,hx-p.x):
      Math.hypot(hx-p.x,hz-p.z)>cfg.span*.81?Math.atan2(p.z-hz,hx-p.x):root.rotation.y+(random()-.5)*2.8;
    let best=-Infinity;
    const len=flight>0?cfg.run*2.15:cfg.span*(.73+.41*random());
    // Prefer long unobstructed paths with a gentle turn. Test the whole
    // segment so a goal on the other side of a tree can't be reached through it.
    for(let j=0;j<17;j++){
      const a=angle+(j%2?-1:1)*Math.ceil(j/2)*.384;
      let reach=0;
      for(let d=.25;d<=len;d+=.25){
        const x=p.x+Math.cos(a)*d,z=p.z-Math.sin(a)*d;
        if(!clear(x,z,trees,props))break;
        if(Math.hypot(x-eye.x,z-eye.z)<Math.min(cfg.alert+.1,Math.hypot(p.x-eye.x,p.z-eye.z)))break;
        reach=d;
      }
      if(reach<.5)continue;
      const tx=p.x+reach*Math.cos(a),tz=p.z-reach*Math.sin(a);
      const score=reach - j*.13 - (flight>0?0:Math.hypot(tx-hx,tz-hz)*.38) +
        Math.cos(a-angle)*(flight>0?5:first?4:.85) + random()*.37;
      if(score>best){targetX=tx;targetZ=tz;best=score;}
    }
    if(best===-Infinity){targetX=p.x;targetZ=p.z;rest=.64;}
  }
  function restart(x,z,world,props,eye,time){
    hx=x;hz=z;serial=177;lastTime=time;
    speed=rest=flight=alert=hop=cooldown=0;
    const trees=world.getNearbyTrees(x,z,13);
    const sign=random()<.5?-1:1;
    const start=sign*cfg.span*(.25+.24*random());
    for(let i=0;i<40;i++){
      const px=x+(i===0?start:Math.sin(i*2.4)*i*.18);
      let pz=z+(random()-.5)*(hare?.51:1.42);
      if(kind==='verano'&&Math.abs(z-creekZ(px))<7)pz=Math.min(pz,creekZ(px)-creekWidth(px)-.91);
      if(clear(px,pz,trees,props)){
        p.set(px,terrainHeight(px,pz),pz);
        break;
      }
      p.set(x,terrainHeight(x,z),z);
    }
    choose(world,props,eye,true);
    root.rotation.y=Math.atan2(p.z-targetZ,targetX-p.x);
    Object.assign(motion,{fresh:true,air:0,phase:0,graze:0,watch:0,dt:0,speed:0,turn:0,fleeing:false});
    return motion;
  }
  function advance(eye,time,world,props){
    const x=Math.round(eye.x/56)*56,z=Math.round((eye.z+site.distance)/56)*56-site.distance;
    if(hx==null||((x!==hx||z!==hz)&&p.distanceTo(eye)>26))return restart(x,z,world,props,eye,time);
    const dt=Math.min(.09,Math.max(time-lastTime,0));lastTime=time;
    const dist=Math.hypot(p.x-eye.x,p.z-eye.z);
    const low=eye.y-terrainHeight(eye.x,eye.z)<1.15;
    const threshold=cfg.alert*(low?.64:1);
    cooldown-=dt;
    if(dist<threshold&&cooldown<=0&&flight<=0&&alert<=0){
      alert=.39;
      rest=0;
    }
    if(alert>0){
      alert-=dt;
      if(alert<=0){
        flight=2.5;cooldown=4.4;rest=0;
        choose(world,props,eye);
      }
    }
    flight=Math.max(0,flight-dt);
    if(rest>0){
      rest=Math.max(0,rest-dt);
      if(rest===0)choose(world,props,eye);
    }
    const remaining=Math.hypot(targetX-p.x,targetZ-p.z);
    if(remaining<.1 && rest<=0 && alert<=0 && (!hare||!hop)){
      if(flight>.5 && dist<threshold*1.35)choose(world,props,eye);
      else{rest=cfg.wait*(.86+.37*random());flight=0;}
    }
    const pause=rest>0||alert>0||remaining<.1;
    const diff=wrap(Math.atan2(p.z-targetZ,targetX-p.x)-root.rotation.y);
    const rate=cfg.turn*(flight>0?1.7:1);
    const turn=pause?0:clamp(diff*7,-rate,rate);
    root.rotation.y=wrap(root.rotation.y+turn*dt);
    const desire=(flight>0?cfg.run:cfg.pace)*Math.max(0,Math.cos(diff)*4.0-3.0);
    speed+=clamp((pause?0:desire)-speed,-dt*10,dt*(flight>0?10:4.2));
    let move=Math.min(speed*dt,remaining);
    if(hare){
      // Swing in an arc, then compress on landing before the next hop.
      const freq=flight>0?3.15:2.03;
      if(hop||speed>.12)hop+=dt*freq;
      if(hop>=1)hop=0;
      const k=Math.min(1,hop/.8);
      motion.air=4*k*(1-k);
      motion.phase=k;
      move=Math.min(remaining,move*motion.air*1.97);
    }else motion.phase+=move/root.scale.x;
    if(move>0){
      const tx=p.x+move*Math.cos(root.rotation.y),tz=p.z-move*Math.sin(root.rotation.y);
      if(!clear(tx,tz,world.getNearbyTrees(tx,tz,3),props)){
        speed=move=0;
        choose(world,props,eye);
      }
    }
    if(move>0){
      p.x+=move*Math.cos(root.rotation.y);
      p.z-=move*Math.sin(root.rotation.y);
      p.y=terrainHeight(p.x,p.z);
    }
    motion.dt=dt;motion.turn=turn;motion.fresh=false;
    motion.speed=dt?move/dt:0;
    motion.watch+=((alert>0?1:0)-motion.watch)*Math.min(1,dt*10);
    const feed=rest>.61 && alert<=0 && speed<.12;
    motion.graze=clamp(motion.graze+dt*(feed?1.55:-2.05),0,1);
    motion.fleeing=flight>0&&speed>cfg.pace;
    return motion;
  }
  return {advance};
}
