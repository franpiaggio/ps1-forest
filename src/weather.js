// In the same ground pass as the hills. Ripples, submerged stones and
// fractures stay in world coordinates when the tile follows the player.
export const riverSurface = /* glsl */`
  float speckle(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  vec3 surface(vec3 land,vec2 p,vec3 eye){
    float jitter=speckle(floor(p*12.));
    if(uSite==2.){
      float litter=clamp(land.g*3.1,0.,1.);
      vec3 rust=mix(vec3(.25,.07,.022),vec3(.66,.31,.055),litter);
      return rust*(.69+.48*jitter);
    }
    if(uSite==4.)return land*vec3(.94,1.14,1.15);
    float edge=creekWidth(p.x)-creekDistance(p)+.1*(jitter-.5);
    if(edge<0.)return land;
    if(uSite==3.){
      // Distance to the two closest ice cells gives branching white seams.
      vec2 grid=p*vec2(.68,.95)+.014*jitter;
      vec2 pair=vec2(5.);
      for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
        vec2 cell=vec2(float(a),float(b)),ip=floor(grid)+cell;
        vec2 delta=cell+.15+.7*vec2(speckle(ip),speckle(ip+37.))-fract(grid);
        float d=dot(delta,delta);
        pair=vec2(min(d,pair.x),min(pair.y,max(d,pair.x)));
      }
      float line=1.-smoothstep(.008,.034,pair.y-pair.x);
      vec3 ice=mix(vec3(.094,.33,.52),vec3(.48,.82,.96),pair.x*.8+.25*jitter+line*.7);
      return mix(land,ice,smoothstep(.0,.29,edge));
    }
    vec2 q=floor(p*vec2(9.,30.))/vec2(9.,30.);
    q.y+=.036*sin(q.x*4.2+q.y*1.5-uFlow*1.6)+.016*sin(q.x*12.2+q.y*7.+uFlow);
    float wave=sin(q.x*2.6+q.y*15.-uFlow*2.8)+.55*sin(q.y*26.+q.x*5.+uFlow*2.2);
    float flash=sin(q.y*35.+sin(q.x*.84+uFlow)*2.6+uFlow*1.3);
    float sky=pow(1.-abs(eye.y),2.);
    float stripe=speckle(floor(vec2(q.x*1.7+q.y*.95,wave*.2+1.)));
    vec3 water=mix(vec3(.013,.22,.24),vec3(.08,.62,.59),.21+.12*wave+.34*stripe);
    water=mix(water,vec3(.48,.85,.9),sky*(.41+.34*flash));
    water=mix(water,vec3(.96,.87,.48),.7*(1.-smoothstep(.0,.58,edge)));
    float fleck=step(1.86,flash+wave)*step(.38,stripe);
    return mix(water,vec3(1.,1.,.79),fleck);
  }
`;

export const nightSky = /* glsl */`
  vec3 winterSky(vec3 col,vec3 vd,float s){
    vec2 p=vd.xz/(.38+max(vd.y,0.));
    vec2 tile=p*66.;
    vec2 star=fract(tile)-.5;
    float light=step(.961,hash21(floor(tile)))*(1.-smoothstep(.025,.16,length(star)));
    col+=vec3(.74,.93,1.)*light*smoothstep(.035,.35,vd.y);
    // Two curtains viewed from below. Vertical striations travel slowly.
    float t=uTime*.092;
    float bend=.10*sin(p.x*3.5+t)+.09*sin(6.*p.x+1.8*t);
    float a=p.y+.84+bend;
    float b=p.y+.53+.7*bend+.12*sin(p.x*3.-t);
    float rays=.26+.84*vnoise(vec2(p.x*52.+t*3.,t));
    float ribbon=smoothstep(-.035,.018,a)*exp(-abs(a)*8.);
    float veil=smoothstep(-.05,.018,b)*exp(-abs(b)*6.);
    col+=rays*smoothstep(.07,.42,vd.y)*(ribbon*vec3(.05,.74,.54)+veil*vec3(.20,.17,.52));
    return mix(col,vec3(.8,.94,1.),smoothstep(.9982,.9986,s));
  }
`;
