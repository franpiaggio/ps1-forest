import { buildGait } from './gait.js';
import * as THREE from 'three';
import { sculpt } from './sculpt.js';

function deer(fawn) {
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
    b.oval(umber,.48,.91,z,.18,.306,.136,.03,1);
    b.oval(fur,-.47,.91,z,.2,.32,.14,.32,1);
    neck.oval(umber,.37,.62,s*.153,.082,.165,.053,.76);
    neck.oval(cream,.385,.62,s*.167,.064,.105,.04,.76);
    neck.oval(black,.55,.51,s*.135,.03,.032,.026);
    neck.oval(cream,.563,.522,s*.153,.009,.01,.008);
    if(fawn){
      for(let i=0;i<10;i++){
        const x=(i%5-2)*.222+.065*Math.floor(i/5);
        const y=1.14+Math.floor(i/5)*.12;
        const z=.316*Math.sqrt(1-x*x/.68-(y-1.05)**2/.14);
        b.oval(cream,x,y,s*z,.048,.041,.052);
      }
      continue;
    }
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
  return {b,neck,pivot:[.455,1.19,0],scale:fawn?.68:1,shade:1};
}

function fox(){
  const b=sculpt(),neck=sculpt(),tail=sculpt();
  const coat=0xf16114, red=0xc44012, socks=0x2c2021, ivory=0xffefcb;
  b.oval(coat,0,.46,0,.46,.20,.155,0,1);
  b.oval(red,-.245,.45,0,.216,.215,.173,0,1);
  b.oval(ivory,.25,.43,0,.14,.18,.151);
  for(const side of [-1,1]){
    const z=side*.089;
    neck.stem(socks,[.13,.20,z],[.07,.39,side*.142],.082,.003,4);
    neck.stem(0xe89574,[.153,.218,z],[.099,.35,side*.135],.055,.001,4);
    neck.oval(ivory,.186,.102,side*.086,.129,.072,.056,.14);
    neck.oval(socks,.254,.18,side*.102,.027,.029,.019);
    neck.oval(0xffcc49,.262,.185,side*.113,.009,.011,.012);
  }
  neck.stem(coat,[0,0,0],[.165,.149,0],.156,.119,7);
  neck.oval(coat,.159,.16,0,.174,.144,.145,0,1);
  neck.oval(ivory,.125,-.007,0,.092,.159,.12,-.24);
  neck.stem(coat,[.21,.15,0],[.404,.108,0],.097,.038,6);
  neck.oval(ivory,.29,.079,0,.12,.044,.066,-.095);
  neck.oval(socks,.414,.119,0,.035,.029,.04);
  tail.stem(red,[0,0,0],[-.24,-.113,0],.055,.136,8);
  tail.stem(coat,[-.235,-.11,0],[-.52,-.177,0],.137,.114,8);
  tail.stem(ivory,[-.515,-.176,0],[-.75,-.109,0],.115,.009,8);
  return {b,neck,extra:tail,anchor:[-.36,.47,0],pivot:[.246,.516,0],scale:1.26,shade:.86};
}

function hare(){
  const b=sculpt(),neck=sculpt(),ears=sculpt(),feet=sculpt();
  const white=0xfff9df, grey=0xbebacc, black=0x231c28;
  b.oval(white,-.043,.192,0,.196,.178,.14,.41,1);
  b.oval(white,-.24,.179,0,.066,.071,.06);
  b.oval(white,.055,.257,0,.12,.156,.103,-.43,1);
  for(const s of [-1,1]){
    const z=s*.079;
    b.oval(grey,-.094,.125,z,.14,.128,.08,-.3,1);
    b.oval(white,-.085,.139,z,.129,.121,.088,-.3,1);
    feet.oval(white,-.029,.036,z,.132,.036,.049);
    feet.stem(white,[.089,.229,z*.75],[.148,.043,z],.045,.022);
    feet.oval(white,.159,.03,z,.063,.026,.033);
    neck.oval(black,.071,.064,s*.085,.021,.024,.017);
    neck.oval(white,.079,.073,s*.1,.007,.008,.006);
    const tip=[-.075+s*.039,.242,s*.087];
    ears.stem(white,[0,0,s*.027],tip,.025,.034);
    ears.stem(0xe49999,[.019,.042,s*.034],[tip[0]+.013,.237,s*.103],.012,.021);
    ears.stem(black,tip,[tip[0]-.024,.304,s*.093],.035,.006);
  }
  neck.oval(white,.033,.043,0,.122,.098,.098,.12,1);
  neck.oval(white,.12,.019,0,.069,.058,.071);
  neck.oval(0x724452,.185,.035,0,.015,.017,.019);
  return {b,neck,feet,extra:ears,anchor:[.002,.087,0],pivot:[.109,.351,0],scale:1.38,shade:.38};
}

export function buildAnimal(kind,material,shadows){
  const root=new THREE.Group();
  const {b,neck,feet,extra,anchor,pivot,scale,shade}=kind==='otono'?fox():kind==='invierno'?hare():deer(kind==='primavera');
  function mesh(model){
    const m=new THREE.Mesh(model.finish(),material);
    m.castShadow=shadows;
    return m;
  }
  const body=mesh(b),head=mesh(neck),part=extra&&mesh(extra);
  root.scale.setScalar(scale);
  head.position.set(...pivot);
  const torso=new THREE.Group();
  torso.add(body,head);root.add(torso);
  const paws=feet&&mesh(feet);
  if(paws)torso.add(paws);
  const gait=paws?null:buildGait(root,kind==='otono',shadows);
  if(part){
    part.position.set(...anchor);
    (kind==='invierno'?head:torso).add(part);
  }
  const contact=new THREE.Mesh(new THREE.CircleGeometry(1,14),new THREE.MeshBasicMaterial({
    color:0x141624,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide,
  }));
  contact.rotation.x=-Math.PI/2;
  contact.scale.set(shade,shade*.46,1);
  contact.position.y=.029;
  root.add(contact);
  function animate(t,m){
    if(m.fresh)gait?.reset();
    const stride=m.phase*(kind==='otono'?8.1:5.17);
    const walk=Math.min(1,m.speed/root.scale.x);
    const bob=(Math.sin(stride*2)*.027+.008)*walk;
    const chew=m.graze*m.graze*(3-2*m.graze);
    body.scale.y=1+.009*Math.sin(t*2.8);
    head.rotation.y=-.22*Math.sin(t*.72)-m.watch*.7;
    torso.position.y=bob;
    if(kind==='invierno'){
      torso.position.y=m.air*(m.fleeing?.29:.175);
      torso.rotation.z=.34*Math.sin(m.phase*Math.PI*2)*m.air;
      paws.position.y=.074*m.air;
      paws.rotation.z=-.32*m.air;
      part.rotation.z=(.95+.16*m.air)*(1-chew)+.084*Math.sin(t*5);
      head.rotation.z=.11*Math.sin(t*2.3)-.21*(1-chew);
    }else{
      gait.step(m.dt,m.speed,m.turn,bob);
      torso.rotation.z=.021*walk*Math.sin(stride);
      const nod=.051*walk*Math.sin(stride+.3)+.038*Math.sin(t*2.1)+m.watch*.23;
      if(kind==='otono'){
        part.rotation.y=.42*Math.sin(t*2.53)-m.turn*.095;
        part.rotation.z=.116*Math.sin(t*2.09)-.21*walk;
        head.rotation.z=-1.37*chew+nod;
      }else{
        head.rotation.z=-(kind==='primavera'?1.46:1.39)*chew+nod;
      }
    }
    return chew>.84;
  }
  return {root,animate};
}
