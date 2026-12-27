import { sculpt } from './sculpt.js';

// Models are assembled lazily, then scattered in instanced batches.
// The optional second entry is the height of a photographic target.
export const cover = {
  verano: [['stone'],['reeds',.87,'Cattails'],['sunflowers',.81,'Sunflowers'],['fern',.46,'Ferns']],
  otono: [['litter'],['log',.31,'Fallen timber'],['mushrooms',.44,'Mushroom patch']],
  invierno: [['drift'],['berries',.72,'Winter berries'],['tracks',.05,'Hare tracks']],
  primavera: [['stone'],['lupines',.77,'Lupines'],['wildflowers',.57,'Wildflowers'],['blossom',1.95,'Blossoms']],
};

export function groundCover(kind) {
  const {oval,stem,finish}=sculpt();
  const circle=(i,r)=>[Math.cos(i*2.39996)*r,Math.sin(i*2.39996)*r];
  if(kind==='drift'||kind==='stone'){
    for(const [x,y,z,r] of [[0,.09,0,.73],[.54,0,.26,.45],[-.31,0,.59,.36]]){
      oval(kind==='drift'?0x43536c:0x78766a,x,y,z,r,r*.68,r*.84,.13);
      oval(kind==='drift'?0xeaf7ff:0x667039,x,y+r*.32,z,r*.91,r*.5,r*.78,.13);
    }
  } else if(kind==='tracks'){
    for(const s of [-1,1]){
      oval(0x58749a,.08*s,0,.014,.043,.018,.087);
      oval(0x6981a5,.045*s,0,.25+s*.05,.037,.018,.052);
    }
  } else if(kind==='berries'){
    for(let i=0;i<5;i++){
      const [x,z]=circle(i,.48),y=.45+.28*Math.sin(i*8.2)**2;
      stem(0x4d2332,[0,-.05,0],[x,y,z],.036,.014);
      stem(0x602939,[x*.55,y*.55,z*.55],[x*.52+.15,y+.12,z*.94],.021,.009);
      for(let k=0;k<6;k++){
        const [u,v]=circle(k,.075);
        oval(k%2?0xff1229:0xc61037,x+u,y+k*.028,z+v,.055,.06,.053);
      }
      oval(0xf7faff,x,y+.183,z,.119,.042,.112);
    }
  } else if(kind==='reeds'){
    for(let i=0;i<13;i++){
      const [x,z]=circle(i,.42*Math.sqrt(i/12)),h=.57+.43*Math.sin(i*4)**2;
      stem(0xabc155,[x,-.09,z],[x*1.2,h,z*1.2],.021,.011,3);
      stem(i%2?0x6e9d33:0x459450,[x,-.08,z],[x*1.8,h*.89,z*1.65],.067,.003,3);
      if(i%2===0)oval(0xa65116,x*1.2,h,z*1.2,.042,.146,.042,x*-.28);
    }
  } else if(kind==='fern'){
    for(let i=0;i<9;i++){
      const [x,z]=circle(i,.55+.25*Math.cos(i*2.6)),h=.48+.2*Math.sin(i*3.98);
      for(let j=0;j<4;j++){
        const k=j*.25,t=k+.25;
        stem(i%2?0x70bf36:0x279052,[x*k,Math.sin(k*2)*h,z*k],[x*t,Math.sin(t*2)*h,z*t],.059,.036,3);
        for(const side of [-1,1]){
          const a=side*.26*(1-k*.74);
          stem(i%3?0x7dbd39:0x3f9753,[x*t,Math.sin(t*2)*h,z*t],[x*(t+.16)+a*z,Math.sin(t*2)*h+.076,z*(t+.16)-a*x],.054,.005,3);
        }
      }
    }
  } else if(kind==='sunflowers'){
    for(let i=0;i<6;i++){
      const [x,z]=circle(i,i*.108),h=.72+.37*Math.sin(i*7.3)**2;
      stem(0x6a9634,[x,0,z],[x,h,z],.025,.014,4);
      for(const side of [-1,1])oval(0x608c32,x+side*.088,h*.57,z,.15,.042,.08,side*.55);
      for(let j=0;j<9;j++){
        const a=j*.698;
        oval(j%2?0xffca10:0xffed42,x+Math.cos(a)*.111,h+Math.sin(a)*.111,z,.075,.045,.03,a);
      }
      oval(0x7b3b0d,x,h,z,.087,.087,.052);
    }
  } else if(kind==='log'){
    stem(0x5b301e,[-1,.24,0],[1.13,.27,0],.32,.26,9);
    stem(0xab602d,[1.129,.27,0],[1.14,.27,0],.22,.224,9);
    stem(0x6f3924,[-.4,.27,0],[-.78,.93,.21],.124,.072);
    for(let i=0;i<10;i++){
      const x=i*.19-.85;
      oval(0x9b4819,x,.29+.07*Math.sin(i),.27,.116,.061,.09);
      oval(0xffb73a,x,.29+.07*Math.sin(i),.27,.134,.03,.105);
    }
  } else if(kind==='litter'){
    const colors=[0xbd4219,0xff9c1e,0xeab635,0xe15315,0x9c1e0b];
    for(let i=0;i<33;i++){
      const [x,z]=circle(i,Math.sqrt(i)*.247);
      oval(colors[i%5],x,.04+Math.sin(i*3.4)*.03,z,.175,.024,.101,.18*Math.sin(i));
    }
  } else if(kind==='blossom'){
    stem(0x5d414a,[0,-.15,0],[.08,1.39,.05],.106,.064);
    for(let j=0;j<7;j++){
      const [x,z]=circle(j,.67+.29*Math.sin(j*6.9)),y=1.6+.58*Math.sin(j*2.5)**2;
      stem(0x70424c,[.053,.85,.03],[x*.62,y-.41,z*.62],.063,.034);
      stem(0x61354a,[x*.62,y-.41,z*.62],[x,y,z],.036,.011);
      stem(0x784754,[x*.62,y-.41,z*.62],[x*.43,y+.18,z*.45],.032,.012);
      for(let k=0;k<15;k++){
        const [u,v]=circle(k,.34*Math.sqrt(k/14));
        const f=k%2?1:.51,cx=x*f+u,cz=z*f+v,cy=y+.135*Math.sin(k*4.57)+(1-f)*.35;
        const r=.14+.047*Math.sin(k*41+j*2);
        oval([0xff91ad,0xffbdce,0xffe7db,0xe25883][k%4],cx,cy,cz,r*1.23,r*.78,r,k*.18);
        oval(k%3?0xffdedb:0xff8aa2,cx+.063,cy+r*.59,cz+.042,r*.58,r*.42,r*.73,k);
      }
    }
  } else if(kind==='lupines'){
    for(let i=0;i<9;i++){
      const [x,z]=circle(i,i*.106),h=.6+.58*Math.sin(i*7.74)**2;
      stem(0x3a9858,[x,0,z],[x,h,z],.022,.014,3);
      for(let k=0;k<10;k++){
        const r=.027+k*.006;
        oval(k<2?0xffd6ff:[0x8061f4,0xbf61e0,0x5485ff][i%3],x+r*.37*Math.sin(k*4),h-k*.041,z+r*.36*Math.cos(k*4),r,.041,r,Math.sin(k)*.49);
      }
    }
  } else if(kind==='mushrooms'){
    for(const [x,z,h] of [[0,.02,.52],[.31,-.1,.32],[-.28,.21,.24],[-.35,-.18,.4]]){
      stem(0xf1dfb9,[x,0,z],[x+.04,h,z],h*.135,h*.084);
      oval(0xffdfab,x+.04,h-.016,z,h*.47,h*.11,h*.47);
      oval(0xe3441e,x+.04,h+.035,z,h*.5,h*.22,h*.5,.1,1);
      for(let j=0;j<5;j++)oval(0xffe6bc,x+.04+Math.cos(j*2.4)*h*.32,h*.22+h,z+Math.sin(j*2.4)*h*.32,.023,.015,.023);
    }
  } else {
    for(let j=0;j<9;j++){
      const x=Math.cos(j*2.4)*j*.065,z=Math.sin(j*2.4)*j*.065;
      const y=.4+Math.sin(j*.9)**2*.36;
      stem(0x76823b,[x,0,z],[x+.04,y,z],.015,.009,3);
      for(let a=0;a<5;a++)oval(j%3?0xfff5c5:0xf7a1ad,x+.04+Math.cos(a*1.257)*.055,y+.01,z+Math.sin(a*1.257)*.055,.043,.024,.045);
      oval(0xffad32,x+.04,y+.03,z,.035,.029,.036);
    }
  }
  return finish();
}
