import * as THREE from 'three';
import {terrainHeight,creekDistance,creekWidth} from './terrain.js';

export const seasons=['verano','otono','invierno','primavera'];
export const names={verano:'Summer',otono:'Autumn',invierno:'Winter',primavera:'Spring'};
export const grade=n=>n>=880?'S':n>=720?'A':n>=520?'B':n>=300?'C':'D';
const details={
  verano:['Rippling creek','Cattails','Sunflowers'],
  otono:['Mushroom patch','Fallen timber'],
  invierno:['Northern lights','Hare tracks','Blue ice','Winter berries'],
  primavera:['Butterfly','Lupines','Blossoms','Wildflowers'],
};

// Two different frames tell the story in either order. A single image
// containing both is classified by its main subject, never counted twice.
export function fieldPair(tags,season,previous,duplicate){
  const detail=tags.find(t=>details[season]?.includes(t.label));
  const portrait=tags.some(t=>t.label==='Wildlife portrait');
  const role=portrait?'portrait':detail?'detail':null;
  const paired=!!(role&&!duplicate&&previous?.season===season&&previous.role&&previous.role!==role);
  if(paired)tags.push({label:'Season pair',pts:160});
  return {role,paired,detail:detail?.label};
}

export function score(tags,seen,duplicate){
  let pts=0;
  // Reward a deliberate subject more than a wide shot packed with distant tags.
  const backgrounds=tags.filter(t=>['Mist','Treeline','Mixed woods','Understory'].includes(t.label)||t.label.endsWith(' grove'));
  for(const t of backgrounds)t.pts=Math.round(t.pts/Math.max(1,backgrounds.length));
  for(const t of tags){
    t.seen=!['Composition','Season pair'].includes(t.label) && seen.has(t.label);
    t.pts=Math.round(t.pts*(t.seen ? .4 : 1)*(duplicate ? .55 : 1));
    pts+=t.pts;
  }
  pts=Math.min(1000,pts);
  const discoveries=tags.filter(t=>!['Composition','Season pair'].includes(t.label)).sort((a,b)=>b.pts-a.pts);
  const caption=discoveries[0]?.label||'Forest study';
  const fresh=discoveries.find(t=>!t.seen)?.label;
  return {ok:pts>0,pts,grade:grade(pts),tags,caption,fresh,duplicate};
}

// Clip each trunk to the actual vertical field of view. Projecting just the
// midpoint loses close trunks, especially when looking up with a long lens.
export function meter({camera,world,templates,sunDir,woodland,renderDistance},seen,album,season){
  const eye=camera.position,dir=camera.getWorldDirection(new THREE.Vector3());
  const view=camera.matrixWorldInverse;
  const tan=Math.tan(camera.fov*Math.PI/360),wide=tan*camera.aspect;
  const pitch=Math.asin(dir.y)*180/Math.PI;
  const near=world.getNearbyTrees(eye.x,eye.z,renderDistance);
  const trees=[],bushes=[],obstacles=[];
  const lo=new THREE.Vector3(),hi=lo.clone(),v=lo.clone();
  for(const t of near){
    const tpl=templates[t.templateIdx],h=tpl.height*t.scale;
    const d=Math.hypot(eye.x-t.x,eye.z-t.z);
    if(d>renderDistance*.94||d<.1)continue;
    const radius=tpl.trunkRadius*t.scale;
    const ground=t.groundY??terrainHeight(t.x,t.z);
    lo.set(t.x,ground,t.z).applyMatrix4(view);
    hi.set(t.x,ground+h,t.z).applyMatrix4(view);
    if(Math.min(lo.z,hi.z)>-.05)continue;
    if(lo.z>-.05)lo.lerp(hi,(-.05-lo.z)/(hi.z-lo.z));
    if(hi.z>-.05)hi.lerp(lo,(-.05-hi.z)/(lo.z-hi.z));
    const minY=lo.y/(-lo.z*tan),maxY=hi.y/(-hi.z*tan);
    if(maxY<-.96||minY>.96)continue;
    const point=v.copy(lo).lerp(hi,THREE.MathUtils.clamp(-lo.y/Math.max(.00001,hi.y-lo.y),0,1));
    const x=point.x/(-point.z*wide),width=radius/(-point.z*wide);
    if(Math.abs(x)>1+width)continue;
    const tree={t,d,x,width,minY,maxY,span:(maxY-minY)/2,species:tpl.id.split('-')[0]};
    if(tpl.category==='tree')obstacles.push(tree);
    if(Math.abs(x)>.88+width)continue;
    if(tpl.category==='tree')trees.push(tree);
    if(tpl.category==='bush')bushes.push(tree);
  }
  const blocked=(d,x,y)=>obstacles.some(o=>o.d<d-.45 && Math.abs(x-o.x)<o.width*.88 && y>o.minY && y<o.maxY);
  const clear=trees.filter(p=>!blocked(p.d,p.x,THREE.MathUtils.clamp(0,p.minY,p.maxY)));
  const tags=[];
  const add=(label,pts)=>tags.push({label,pts});
  let hero=null, best=0;
  for(const p of clear){
    const x=Math.abs(p.x);
    const coverage=Math.min(1,p.span/.32)*Math.min(1,2.1/p.span);
    const fit=.68+.32*(1-Math.min(1,Math.min(x,Math.abs(x-1/3))*2.7));
    const rating=coverage*fit*Math.max(0,1-Math.max(0,x-.55)*1.7);
    if(rating>best){hero=p;best=rating;}
  }
  const focal=clear.find(p=>p.d<3 && Math.abs(p.x)<p.width+.16);
  if(focal){hero=focal;best=Math.max(.69,best);}
  let mainX=hero?.x, wildlife=null;
  const inShot=(p,y)=>{
    v.copy(p).setY(p.y+y).project(camera);
    return v.z<=1&&v.z>=-1&&Math.abs(v.x)<.89&&Math.abs(v.y)<.87;
  };
  const check=(obj,limit)=>{
    const p=obj.position,d=eye.distanceTo(p);
    if(d>limit||!inShot(p,obj.height)||blocked(d,v.x,v.y))return false;
    // Check that the terrain does not hide a small subject below a ridge.
    for(let i=.2;i<1;i+=.2){
      if(terrainHeight(eye.x+(p.x-eye.x)*i,eye.z+(p.z-eye.z)*i)>eye.y+(p.y+obj.height-eye.y)*i)return false;
    }
    return true;
  };
  if(woodland){
    const animal=woodland.subject;
    const limit=Math.min(renderDistance*.81,24);
    // Sample the moving poll and rump in addition to the body. A badly
    // cropped animal can still be found, but not awarded a portrait.
    const visible=anchor=>check({position:anchor,height:0},limit);
    if(animal && animal.active!==false && check(animal,limit)){
      const x=v.x,y=v.y;
      const face=!animal.head||visible(animal.head);
      const faceX=face?v.x:x, faceY=face?v.y:y;
      const full=!animal.rump||visible(animal.rump);
      const frameHeight=eye.distanceTo(animal.position)*tan;
      const size=animal.height/frameHeight;
      const centred=Math.abs(x)<.56&&Math.abs(y)<.55;
      const fit=face&&full&&centred&&Math.abs(faceX)<.8&&Math.abs(faceY)<.77;
      if(face&&size>.085){
        mainX=x;
        const quality=(fit ? .99:.68)-Math.abs(y)*.28-Math.max(0,.31-size)*.85;
        best=quality;
        const portrait=fit&&size>=.26;
        const action=fit?animal.action:null;
        wildlife={position:animal.position.clone(),action,portrait,label:animal.label||'Stag',size};
        add(wildlife.label,Math.round(115+70*Math.min(1,size/.32)));
        if(action)add(action,action==='In stride'?65:action==='Alert'?95:190);
        if(portrait)add('Wildlife portrait',145);
      }
    }
    if(woodland.butterflies?.some(b=>b.active && check(b,1.8/tan)&&Math.abs(v.x)<.49&&Math.abs(v.y)<.47)){
      mainX=v.x;best=Math.max(.86,best);add('Butterfly',285);
    }
    // Prefer an intentional foreground detail to a closer one at the edge.
    let closest=null,weight=0;
    for(const p of woodland.targets){
      if(!check(p,3.6/tan))continue;
      const fit=1-1.9*(v.x*v.x+v.y*v.y);
      if(fit<(wildlife ? .9:.53)||fit<=weight)continue;
      weight=fit;
      closest={x:v.x,label:p.label};
    }
    if(closest){
      add(closest.label||'Wildflowers',Math.round(220*weight));
      if(tags.length===1)mainX=closest.x;
      best=Math.max(best,.78);
    }
  }
  if(hero&&hero.span>1.05&&hero.d<7)add('Close-up',140);
  // The creek sits at y=.12. A shore barely visible along the bottom of
  // the shot should not count, nor should a stream behind a trunk or hill.
  if((season==='verano'||season==='invierno')&&dir.y<-.08){
    const d=(.12-eye.y)/dir.y;
    const p=dir.clone().multiplyScalar(d).add(eye);
    if(d>0 && (!wildlife || d<eye.distanceTo(wildlife.position)-.92) && creekDistance(p.x,p.z)<creekWidth(p.x) && check({position:p,height:0},renderDistance*.72)){
      add(season==='verano'?'Rippling creek':'Blue ice',180);
      best=Math.max(best,.7);
    }
  }
  if(season==='invierno'&&pitch>24&&dir.z<0){
    const p=dir.x/(.38+dir.y),q=dir.z/(.38+dir.y);
    if(q> -1.14&&q<-.26&&Math.abs(p)<1.48&&!blocked(Infinity,0,0))add('Northern lights',235);
  }
  if(focal&&Math.abs(pitch)<24)add('Bark',130);
  if(pitch>32 && clear.some(p=>p.span>.7))
    add(season==='invierno'?'Winter crowns':season==='primavera'?'Blossom canopy':'Canopy',200);
  else if(pitch>45)add('Open sky',135);
  if(pitch< -22&&(bushes.length||tags.length))add('Undergrowth',120);
  if(eye.y-terrainHeight(eye.x,eye.z)<1.1&&(hero||tags.length))add('Ground level',110);
  const sun=sunDir.clone().multiplyScalar(120).add(eye).project(camera);
  if(sun.z<1&&sun.z>0&&Math.abs(sun.x)<.53&&Math.abs(sun.y)<.47&&!blocked(Infinity,sun.x,sun.y))add(season==='invierno'?'Moonlight':'Into the sun',210);
  else if(dir.dot(sunDir)>.87&&pitch>4&&clear.length)add('Backlight',140);
  if(clear.length>=6&&hero?.span<.65)add('Treeline',145);
  if(clear.filter(p=>p.d>renderDistance*.6).length>=2&&hero?.span<1.2)add('Mist',90);
  const counts={};
  for(const p of clear)counts[p.species]=(counts[p.species]||0)+1;
  const grove=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
  if(counts[grove]>=3)add(grove[0].toUpperCase()+grove.slice(1)+' grove',140);
  if(Object.keys(counts).length>=3)add('Mixed woods',100);
  if(clear.some(p=>p.t.giant&&Math.abs(p.x)<.48&&p.d<renderDistance*.66))add('Ancient tree',235);
  if(bushes.length>=2&&hero?.d<12)add('Understory',75);
  if(!hero&&!tags.length&&!bushes.length)return {ok:false};
  if(pitch> -12&&season!=='verano')add({otono:'Falling leaves',invierno:'Snowfall',primavera:'Petals'}[season],80);
  if(mainX!=null){
    const x=Math.abs(mainX);
    if(Math.abs(x-1/3)<.075)add('Rule of thirds',95);
    else if(x<.075)add('Dead centre',60);
  }
  if(best>0||bushes.length)add('Composition',Math.round(310*(best||.42)));
  const pose={x:eye.x,y:eye.y,z:eye.z,fov:camera.fov,dir,wildlife};
  const duplicate=album.some(a=>{
    if(a.season&&a.season!==season)return false;
    const previous=a.pose.wildlife;
    if(wildlife&&(!previous||previous.position.distanceTo(wildlife.position)>1.6||
        (wildlife.action&&wildlife.action!==previous.action)))return false;
    return a.pose.dir.dot(dir)>.992&&Math.abs(a.pose.fov-camera.fov)<5&&
      Math.hypot(a.pose.x-eye.x,a.pose.z-eye.z,a.pose.y-eye.y)<.92;
  });
  // A close-up of the animal should not harvest the ground under it.
  if(wildlife?.portrait){
    for(let i=tags.length-1;i>=0;i--)if(details[season].includes(tags[i].label))tags.splice(i,1);
  }
  const pair=fieldPair(tags,season,album.at(-1),duplicate);
  // Cap incidental tags as a group so a centred landscape doesn't score
  // full marks simply because the generator packed the horizon with trees.
  const incidental=tags.filter(t=>['Mixed woods','Treeline','Mist','Understory','Falling leaves',
    'Snowfall','Petals','Backlight','Undergrowth','Ground level','Dead centre'].includes(t.label)
    || t.label.endsWith(' grove'));
  const budget=incidental.reduce((sum,t)=>sum+t.pts,0);
  for(const t of incidental)t.pts=Math.round(t.pts*Math.min(1,210/budget));
  const result=score(tags,seen,duplicate);
  if(pair.role==='detail')result.caption=pair.detail;
  else if(wildlife)result.caption=wildlife.label;
  return {...result,...pair,pose};
}
