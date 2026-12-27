const dark=0x241b20, milk=0xffedcc, pearl=0xfff6ec, ash=0x46333a;
const half=Math.PI/2;
const sides=[-1,1];

function face(model,skull,side,x,y,z,r,fox) {
  const {pivot,oval}=model;
  const lid=pivot(skull,x,y,z*side);
  lid.rotation.y=side*.32;
  oval(lid,fox?0x782813:0x573332,0,.002,0,r*1.34,r*1.13,r*.63);
  oval(lid,0x140f19,.003,0,r*.32*side,r,r*.97,r*.65);
  oval(lid,pearl,r*.36,r*.32,r*.9*side,r*.22,r*.23,r*.15,6);
  return lid;
}

function rack({beam},skull,s) {
  const horn=[0x583526,0x97613b,0xd79f63,0xf0c387,0xffe7bb,milk];
  const tine=[0xb37f49,0xe4b877,milk];
  const line=(points,palette=tine)=>beam(skull,points.map(([x,y,z,r])=>[x,y,z*s,r]),palette);
  line([[.04,.085,.076,.047],[.018,.207,.128,.037],[-.061,.315,.209,.031],
        [-.182,.416,.31,.027],[-.23,.56,.362,.021],[-.209,.69,.355,.003]],horn);
  line([[.024,.18,.114,.027],[.103,.241,.119,.019],[.208,.357,.121,.003]]);
  line([[-.062,.316,.208,.024],[-.01,.394,.225,.017],[.046,.523,.24,.002]]);
  line([[-.183,.409,.309,.025],[-.133,.51,.315,.017],[-.093,.665,.324,.002]]);
  line([[-.22,.524,.347,.018],[-.306,.57,.394,.015],[-.369,.659,.385,.002]]);
}

function cervid(model,fawn) {
  const {pivot,loft,oval}=model;
  const body=pivot(), neck=pivot(body,fawn ? .408:.455,fawn?1.167:1.212);
  const skull=pivot(neck,fawn ? .77:.805);
  const tail=pivot(body,fawn?-.588:-.693,fawn?1.25:1.274);
  const ears=[],lids=[];
  const russet=fawn?0xe58a42:0xb8713a, saddle=fawn?0xa44a25:0x854227;
  const bib=fawn?0xffca84:0x793c26, mane=fawn?0xc2672f:0x512e22;
  // Hindquarters, tucked flank, deep rib cage and withers.
  const sections=fawn?
    [[-.655,1.18,.079,.068],[-.59,1.15,.192,.161],[-.456,1.145,.279,.238],
     [-.273,1.15,.244,.221],[-.086,1.146,.252,.228],[.133,1.12,.291,.24],
     [.324,1.127,.31,.228],[.479,1.124,.254,.2],[.577,1.14,.15,.132],[.615,1.143,.05,.052]]:
    [[-.777,1.17,.095,.116],[-.717,1.141,.221,.207],[-.57,1.137,.324,.288],
     [-.395,1.135,.325,.29],[-.204,1.137,.283,.269],[.024,1.093,.325,.294],
     [.25,1.088,.361,.294],[.427,1.119,.389,.279],[.57,1.132,.33,.246],
     [.679,1.14,.233,.18],[.733,1.15,.105,.097]];
  loft(sections.map(([x,y,h,w])=>[body,x,y,0,h,w]),(i,u)=>{
    if(i<2&&u<.45)return milk;
    if(u<-.77)return i>6?bib:0xffd798;
    return u>.84?saddle:i>6?bib:russet;
  },16);
  if(fawn){
    // Two broken lines of dots follow the actual flank curvature.
    for(const s of sides)for(let i=0;i<15;i++){
      const row=i>=8, x=-.537+(i%8)*.114+(row ? .053:0);
      const n=sections.findIndex(p=>p[0]>x),a=sections[n-1],b=sections[n];
      const interp=k=>a[k]+(b[k]-a[k])*(x-a[0])/(b[0]-a[0]);
      const u=(row ? .29:.656)+.085*Math.sin(4.8*i);
      const r=.022+.013*(.5+.5*Math.cos(i*3.2));
      oval(body,milk,x,interp(1)+u*interp(2),s*(interp(3)*Math.sqrt(1-u*u)-.003),r*1.12,r,.018,6);
    }
  }
  loft([[tail,.018,0,0,.045,.06],[tail,-.04,-.081,0,.053,.072],
        [tail,-.097,-.183,0,.04,.055],[tail,-.11,-.234,0,.005,.012]]
    .map(([n,x,y,z,h,w])=>[n,x,y,z,h,w,-2.05]),(i,u)=>u>.02?milk:russet,8);
  const m=fawn ? .79:1;
  loft([[neck,-.084,0,0,.18*m,.154*m],[neck,.066,-.012,0,.25*m,.223*m],
        [neck,.245,-.008,0,.222*m,.18*m],[neck,.442,.018,0,.179*m,.148*m],
        [neck,.628,.014,0,.139*m,.12*m],[neck,.778,.01,0,.108*m,.102*m]],
      (i,u)=>u<-.7&&i>2?0xffdc9f:u>.47?mane:bib);
  // Independent poll pivot. The jaw can tuck while the spine reaches down.
  const L=fawn ? .82:1;
  loft([[-.105,0,.066,.07],[-.04,.003,.14,.124],[.062,.007,.172,.145],
        [.16,.005,.152,.126],[.222,-.018,.121,.106],[.328,-.037,.079,.075],
        [.407,-.04,.074,.073],[.449,-.038,.056,.061]]
      .map(([x,y,h,w])=>[skull,x*L,y,0,h,w]),(i,u)=>{
        if(u<-.52)return milk;
        if(i>=6)return u<.1?0xe9b779:mane;
        if(i<3&&u>.8)return mane;
        return u>.28?russet:fawn?0xf4ac64:0xc48046;
      });
  oval(skull,dark,.443*L,-.025,0,.049*L,.047,.069);
  oval(skull,0x65454a,.471*L,-.007,0,.017,.012,.028);
  for(const s of sides){
    const ear=pivot(skull,.001,.09,s*.089);
    ears.push(ear);
    loft([[0,.026,.037],[.075,.044,.071],[.171,.038,.076],[.237,.024,.046],[.276,.004,.007]]
      .map(([h,d,w])=>[ear,-h*.19,h,0,d,w,half]),(i,u)=>i===4?mane:u<-.49?(i===2?0xc77f59:milk):russet,10);
    lids.push(face(model,skull,s,.171*L,.027,.12,fawn ? .044:.033,false));
    if(!fawn)rack(model,skull,s);
  }
  return {body,neck,skull,tail,ears,lids,scale:fawn ? .64:1,nose:[.478*L,-.044,0]};
}

function vulpine(model){
  const {pivot,loft}=model;
  const flame=0xf2671d,red=0xc03912,ginger=0xff8927;
  const body=pivot(), neck=pivot(body,.239,.466),skull=pivot(neck,.247);
  const tail=pivot(body,-.365,.497),brush=pivot(tail,-.331,-.129);
  const ears=[],lids=[];
  loft([[-.444,.468,.071,.081],[-.371,.457,.15,.134],[-.263,.455,.177,.153],
        [-.095,.467,.141,.131],[.098,.446,.167,.142],[.23,.443,.195,.15],
        [.326,.452,.149,.113],[.366,.461,.077,.076]]
    .map(([x,y,h,w])=>[body,x,y,0,h,w]),(i,u)=>u<-.6?milk:u>.6?red:flame);
  loft([[neck,-.051,0,0,.104,.103],[neck,.024,-.016,0,.171,.138],
        [neck,.115,-.016,0,.169,.147],[neck,.198,0,0,.125,.12],[neck,.263,0,0,.088,.083]],
        (i,u)=>u<-.34?milk:u>.4?red:flame);
  loft([[-.106,0,.07,.08],[-.044,.012,.112,.134],[.028,.012,.133,.153],
        [.102,.01,.112,.133],[.143,.001,.082,.096],[.192,-.015,.054,.061],
        [.261,-.021,.036,.038],[.28,-.018,.023,.029]]
        .map(([x,y,h,w])=>[skull,x,y,0,h,w]),(i,u)=>u<-.21?milk:i>3?ginger:flame);
  model.oval(skull,dark,.274,-.012,0,.032,.028,.04);
  for(const s of sides){
    const ear=pivot(skull,.012,.077,s*.082);
    ears.push(ear);
    loft([[0,.051,.062],[.054,.042,.073],[.098,.029,.053],[.171,.016,.022],[.199,.004,.004]]
      .map(([h,d,w])=>[ear,-.16*h,h,0,d,w,half]),(i,u)=>i>=3||u>.4?dark:u<-.55?0xeb9570:red,10);
    loft([[skull,-.105,-.035,s*.186,.007,.009],[skull,-.034,-.039,s*.124,.066,.047],
          [skull,.059,-.039,s*.104,.052,.053],[skull,.157,-.027,s*.064,.029,.035]],
          (i,u)=>u>.6?ginger:milk,8);
    lids.push(face(model,skull,s,.127,.025,.106,.025,true));
  }
  loft([[tail,.04,0,0,.043,.061,-2.7],[tail,-.086,-.044,0,.078,.077,-2.7],
        [tail,-.207,-.093,0,.108,.098,-2.8],[brush,0,0,0,.133,.12,-3],
        [brush,-.145,-.02,0,.123,.109,-3.1],[brush,-.252,-.014,0,.097,.081,3],
        [brush,-.338,.006,0,.067,.055,2.94],[brush,-.45,.062,0,.007,.006,2.7]],
        (i,u)=>i>=6||i===5&&u>.46?milk:u>.62?ginger:i<2?red:flame);
  return {body,neck,skull,tail,brush,ears,lids,scale:1.25,nose:[.298,-.026,0]};
}

function leporid(model){
  const {pivot,loft,oval}=model, snow=0xfffbef, gray=0xc2c6d8;
  const body=pivot(),neck=pivot(body,.046,.302),skull=pivot(neck,.115);
  const tail=pivot(body,-.188,.207),ears=[],lids=[];
  loft([[-.235,.17,.052,.053],[-.191,.194,.122,.099],[-.123,.211,.166,.129],
        [-.036,.232,.152,.119],[.042,.253,.129,.105],[.109,.278,.099,.087],[.15,.294,.054,.052]]
        .map(([x,y,h,w])=>[body,x,y,0,h,w]),(i,u)=>u<-.5?gray:snow);
  oval(tail,snow,-.042,.006,0,.062,.057,.049);
  loft([[neck,-.018,0,0,.099,.089],[neck,.079,0,0,.084,.072],[neck,.138,0,0,.064,.054]],snow);
  loft([[-.067,.008,.046,.051],[-.014,.007,.092,.089],[.054,.003,.102,.091],
        [.101,-.006,.081,.079],[.147,-.024,.052,.058],[.18,-.021,.029,.033]]
        .map(([x,y,h,w])=>[skull,x,y,0,h,w]),(i,u)=>u<-.45?gray:snow);
  oval(skull,ash,.179,-.009,0,.016,.013,.021);
  for(const s of sides){
    lids.push(face(model,skull,s,.078,.017,.084,.023,false));
    const ear=pivot(skull,-.008,.076,s*.031);
    ears.push(ear);
    loft([[0,.022,.025],[.068,.022,.033],[.154,.027,.046],[.225,.024,.044],
          [.259,.021,.033],[.289,.015,.024],[.309,.003,.006]]
       .map(([h,d,w])=>[ear,-h*.165,h,0,d,w,half]),(i,u)=>i>=5?ash:u<-.51&&i>0?0xdd8e90:snow,10);
  }
  return {body,neck,skull,tail,ears,lids,scale:1.39,nose:[.191,-.009,0]};
}

export function sculptSpecies(model,kind){
  if(kind==='invierno')return leporid(model);
  if(kind==='otono')return vulpine(model);
  return cervid(model,kind==='primavera');
}
