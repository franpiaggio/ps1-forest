// The title screen is a small indexed landscape. Paint the still layers only on resize.
const letters = {
  I:['111','010','010','010','010','010','111'],
  N:['10001','11001','11001','10101','10011','10011','10001'],
  F:['11111','10000','10000','11110','10000','10000','10000'],
  T:['11111','00100','00100','00100','00100','00100','00100'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  S:['01111','10000','10000','01110','00001','00001','11110'],
};
function logo() {
  const c = document.querySelector('#logotype').getContext('2d');
  for (const [off, color] of [[2,'#192824'],[1,'#c5814c'],[0,'#fff3c7']]) {
    c.fillStyle = color;
    for (const [line, word] of ['INFINITE','FOREST'].entries()) {
      let x=0;
      for (const letter of word) {
        const cells=letters[letter];
        cells.forEach((row,y)=>[...row].forEach((v,i)=>{
          if(v==='1') c.fillRect(x+i*3,off+line*17+y*(2+line),4,2+line);
        }));
        x+=cells[0].length*3+3+line*2;
      }
    }
  }
}

export function titleArt() {
  logo();
  const canvas=document.querySelector('#landscape');
  const backdrop=document.createElement('canvas');
  const g=backdrop.getContext('2d'), ctx=canvas.getContext('2d');
  let w,h,sx,sy,water,active=true,timer;
  function paint() {
    let state=98271;
    function rand(){ state=Math.imul(state,1664525)+1013904223|0;return (state>>>0)/4294967296; }
    h=canvas.height=backdrop.height=270;
    w=canvas.width=backdrop.width=Math.max(120,Math.round(h*innerWidth/innerHeight));
    const narrow=w<275;
    sx=Math.round(w*(narrow?.65:.696)); sy=narrow?86:85; water=narrow?128:157;
    function box(x,y,a,b,color) {
      g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b));
    }
    function pine(x,base,height,col) {
      box(x-height*.009,base-height,height*.024,height+1,col);
      for(let k=1;k<height*.83;k+=Math.max(1,height*.028)){
        let width=(.025*height+k*.186)*(.62+rand()*.56);
        for(const sign of [-1,1]){
          const n=width*(.56+rand()*.64);
          for(let j=0;j<n;j++){
            const droop=Math.floor(j*.48 + (j/n)**2*height*.018);
            box(x+j*sign,base-height+k+droop,1,1+rand()*height*.063,col);
          }
        }
      }
    }
    const grad=g.createLinearGradient(0,0,0,water);
    ['#284353','#966876','#e9895e','#ffbd6b','#ffdd91'].forEach((v,i)=>grad.addColorStop(i/4,v));
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    for(let i=0;i<w*1.6;i++) {
      const x=rand()*w,y=rand()*sy*1.2;
      box(x,y,2+rand()*26,1,rand()>.6?'#ffd09322':'#4a314515');
    }
    for(let i=0;i<24;i++) {
      const x=rand()*w, y=rand()*sy;
      for(let j=0;j<9;j++) box(x+rand()*52,y+rand()*6,rand()*33,1+rand()*2,'#fcad7860');
    }
    const radius=narrow?17:24;
    for(let y=-radius;y<=radius;y++) {
      let r=Math.round(Math.sqrt(radius*radius-y*y));
      box(sx-r,sy+y,r*2+1,1,'#fff4af');
    }
    for(let i=0;i<6;i++) box(sx-38+rand()*42,sy+6+rand()*16,rand()*57,1,'#ffa55888');
    for(let layer=0;layer<5;layer++){
      const color=['#bd7059','#925460','#624756','#3c3c4b','#25363c'][layer];
      const phase=rand()*8;
      for(let x=0;x<w;x++){
        const d=Math.abs(x-sx);
        const ridge=Math.sin(x*.045+phase)*9+Math.sin(x*.112+phase)*3+rand()*2;
        const y=water-(narrow?31:46)+layer*(narrow?6:10)+ridge-Math.min(60,d*.35)*(1-.11*layer);
        box(x,y,1,water-y+1,color);
        if (layer>=2&&rand()<.41) pine(x,y+3,5+rand()*(layer-1)*4,color);
      }
    }
    for(let y=water;y<h;y++){
      const d=y-water;
      g.drawImage(backdrop,0,Math.max(0,water-1-d),w,1,Math.round((rand()-.5)*6),y,w,1);
      box(0,y,w,1,'#793e427a');
      for(let j=0;j<6;j++)box(sx+(rand()-.5)*(31+d*.44),y,1+rand()*12,1,rand()>.65?'#ffda85':'#ed895b99');
      for(let j=0;j<w/15;j++)box(rand()*w,y,rand()*14,1,'#2f394655');
    }
    for(let side=0;side<2;side++){
      for(let x=0;x<w*(side?.20:.55);x++){
        const px=side?w-1-x:x;
        const y=water+19+x*.13+Math.sin(x/22)*5;
        box(px,y,1,h-y,'#192c32');
        if(rand()<.18)pine(px,y+1,(.4+rand())*Math.max(.06,1-x/(w*(side?.2:.55)))*85,'#192c32');
      }
    }
    const ledge=narrow?159:208;
    for(let x=0;x<w;x++){
      let y=ledge+Math.min(38,Math.abs(x-sx+9)*.32)+Math.sin(x*.09)*2+rand()*2;
      box(x,y,1,h-y,'#101e22');
      for(let i=0;i<3;i++)box(x+i-1,y-rand()*4,1,6,rand()>.92?'#af6740':'#101e22');
      if(rand()<.32) box(x,y+rand()*12,1,1,'#9e6043');
    }
    // A stag at the waterline, looking up across the valley.
    const ink='#142328';
    function stroke(x,y,xx,yy,s=1) {
      const n=Math.ceil(Math.hypot(xx-x,yy-y));
      for(let i=0;i<=n;i++)box(sx+x+(xx-x)*i/n,ledge+y+(yy-y)*i/n,s,s,ink);
    }
    for(let y=-6;y<=6;y++){
      let r=Math.sqrt(36-y*y)*1.97;box(sx-9-r,ledge-20+y,r*2+2,1,ink);
    }
    for(const x of [-19,-15,-4,0]){
      stroke(x,-19,x+(x===-19?-2:2),-10,2);stroke(x+(x===-19?-2:2),-10,x+(x===-19?-4:2),0);
    }
    stroke(-21,-21,-24,-24,2);
    stroke(-5,-24,1,-34,6);stroke(0,-35,8,-33,4);stroke(2,-35,-3,-38,2);
    stroke(0,-35,-6,-42,2);stroke(-6,-42,-7,-49);stroke(-4,-40,-2,-46);
    stroke(-6,-43,-11,-46);stroke(2,-35,5,-43);stroke(5,-43,4,-49);stroke(4,-41,9,-46);
    for(let j=0;j<20;j++) {
      const side=j%2,px=(side?w:0)+(side?-1:1)*rand()*w*(side?.145:.35);
      pine(px,275,narrow?42+rand()*140:46+rand()*217,'#0e1e22');
    }
    for(let i=0;i<6;i++)pine(rand()*w*(narrow?.08:.24),294,narrow?196:240+rand()*120,'#0c1b20');
    pine(w*.97,276,narrow?195:283,'#0c1b20');
  }
  function draw() {
    if(!active||document.hidden)return;
    const t=performance.now()/1000;
    ctx.drawImage(backdrop,0,0);
    ctx.fillStyle='#ffda91';
    for(let i=0;i<42;i++){
      const a=Math.sin(t*.82+i*8.13);
      ctx.globalAlpha=.55+.45*a;
      ctx.fillRect(Math.round((i*83.27%w)+8*Math.sin(i+t*.35)),Math.round(143+(i*17)%123+7*a),1,1);
    }
    ctx.globalAlpha=1;
    ctx.fillStyle='#493743';
    for(let i=0;i<5;i++){
      const x=Math.floor(sx-60+(t*3)%130+i*7),y=Math.floor(sy-24+Math.sin(t+i)+Math.abs(i-2)*3);
      const f=Math.sin(t*4+i)>.1?-1:1;
      ctx.fillRect(x,y,2,1);ctx.fillRect(x-2,y+f,2,1);ctx.fillRect(x+2,y+f,2,1);
    }
  }
  function resize(){if(active){paint();draw();}}
  window.addEventListener('resize',resize);
  const run=on=>{
    active=on;clearInterval(timer);resize();
    if(on&&!matchMedia('(prefers-reduced-motion: reduce)').matches) timer=setInterval(draw,90);
  };
  run(true);
  return run;
}
