/* The shaders of the picture's passes (post.js runs them): the edges smoothed, the air, the glow, the sun's rays, light
   shafts, heat haze, and the last pass that puts it all together. */
import { WEATHER_GLSL } from '../air/weather.js';
import { LOOK_OLD, CLIMB_OLD, AIR_STEPS_OLD } from '../engine/settings.js';
import { LIGHT_GLSL } from '../engine/light.js';
import { FOLD_GLSL } from '../jump/rift.js';
import { CRUSH_GLSL } from '../sun/crush.js';
import { WARP_GLSL, PULSE_GLSL } from '../destroy/waves.js';
import { CLOUD_UP } from '../air/clouds.js';
import { BOLT_GLSL } from '../air/storms.js';
import * as Heat from '../destroy/heatwave.js';
import { LOCAL } from './local.js';
import * as Air from '../air/airtable.js';
import * as Sky from '../air/skytable.js';
import { R, ATMO_TOP, MOBILE } from '../engine/world.js';

/* Edge smoothing (after Timothy Lottes' FXAA): the finished picture carries its brightness in alpha; where brightness
   steps, the pixel is blended along the edge. */
export const FXAA_FS = `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
void main(){
  vec4 m=texture2D(t,vUv);
  float nw=texture2D(t,vUv+px*vec2(-1,-1)).a, ne=texture2D(t,vUv+px*vec2(1,-1)).a, sw=texture2D(t,vUv+px*vec2(-1,1)).a, se=texture2D(t,vUv+px*vec2(1,1)).a;
  float lo=min(m.a,min(min(nw,ne),min(sw,se))), hi=max(m.a,max(max(nw,ne),max(sw,se)));
  if(hi-lo<max(0.035,hi*0.10)){
    gl_FragColor=vec4(m.rgb,1.0);
    return;
  }
  vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
  float r=max((nw+ne+sw+se)*0.03125,0.0078);
  d=clamp(d/(min(abs(d.x),abs(d.y))+r),vec2(-8.0),vec2(8.0))*px;
  vec3 a=0.5*(texture2D(t,vUv-d/6.0).rgb+texture2D(t,vUv+d/6.0).rgb);
  vec4 b1=texture2D(t,vUv-d*0.5), b2=texture2D(t,vUv+d*0.5);
  vec3 b=a*0.5+0.25*(b1.rgb+b2.rgb);
  float l=dot(b,vec3(0.299,0.587,0.114));
  gl_FragColor=vec4(l<lo || l>hi ? a : b,1.0); }`;

export const NS = MOBILE ? 8 : 12,
  NL = MOBILE ? 3 : 4,
  NC = MOBILE ? 14 : 22;
export const AIR_TABLE = Air.choose(NL);

const AIR_WAY = `
vec2 rsi(vec3 o, vec3 d, float r){
  float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c;
  if(h<0.0) return vec2(1e9,-1e9);
  h=sqrt(h);
  return vec2(-b-h,-b+h);
}
const vec3 OZ=vec3(0.65e-3,1.88e-3,0.085e-3)*0.95;
// the sunlight that the air between t0 and t1 along rd sends to the eye (sR, sM: once scattered; sS: over and over), and how much air that is
void airWay(vec3 rd, float t0, float t1, float Hr, float Hm, float thinA, float RAx, out vec3 sR, out vec3 sM, out vec3 sS, out vec3 oZ){
  sR=sM=sS=vec3(0.0);
  float eR=length(uEye);
  // short steps near the eye, where the air is thick, long ones far off
  float L=t1-t0, pw=mix(1.0,2.1,(1.0-smoothstep(20.0,90.0,eR-R))*smoothstep(60.0,400.0,L));
  float oR=0.0, oM=0.0, oO=0.0;
  /* v85: a short way through air that hardly changes along it needs two or three steps, not all of them. half_: how much of a step's own air stands before it; it makes a few long steps dim the light exactly as many short ones did */
  float ns_=${Air.OLD ? `float(${NS})` : `clamp(ceil(max(L/18.0,abs(length(uEye+rd*t0)-length(uEye+rd*t1))/${(30 / NS).toFixed(1)})),2.0,float(${NS}))`}, half_=0.5+0.5*ns_/float(${NS});
  float xb=0.0;
  for(int i=0;i<${NS};i++){
    if(float(i)>=ns_) break;
    float xa=xb; // where one step ends the next begins: worked out once
    xb=float(i+1)/ns_;
    if(pw!=1.0) xb=pow(xb,pw);
    float dt=(xb-xa)*L;
    vec3 p=uEye+rd*(t0+0.5*(xa+xb)*L);
    float h=max(length(p)-R,uBase-0.5);
    float air=step(uBase,length(p)-R);                     // no air inside the planet: pits and through-holes are seen clearly
    float dR=exp(-h/Hr)*dt*air*thinA, dM=exp(-h/Hm)*dt*air*thinA; float dO=max(0.0,1.0-abs(h-25.0)/15.0)*dt*uOz;
    float lR=0.0, lM=0.0, lO=0.0, bq=-dot(p,uSun), dusk=bq>0.0 ? smoothstep(R-6.0,R+14.0,sqrt(max(dot(p,p)-bq*bq,0.0))) : 1.0; // dusk: 0 where the planet stands before the sun. There no light has to be followed
    if(${AIR_TABLE ? 'thinA==1.0' : 'false'}){
      vec3 l=airToSun(p);
      lR=l.x;
      lM=l.y;
      lO=l.z*uOz;
    }
    /* looked up, not added up again (airtable.js) */ else if(dusk>0.0) {
      vec2 l=rsi(p,uSun,RAx);
      float ldt=l.y/float(${NL});
    for(int j=0;j<${NL};j++){
      vec3 q=p+uSun*(float(j)+0.5)*ldt;
      float hq=max(length(q)-R,-30.0);
      lR+=exp(-hq/Hr)*ldt*thinA;
      lM+=exp(-hq/Hm)*ldt*thinA;
      lO+=max(0.0,1.0-abs(hq-25.0)/15.0)*ldt*uOz;
    }
    }
    ${
      AIR_STEPS_OLD
        ? 'vec3 seen=exp(-(uBR*(oR+dR*half_)+uBM*1.1*(oM+dM*half_)+OZ*(oO+dO*half_)));'
        : `/* what is left of the light of this whole step at the eye, exactly: the mean of exp(-x) along it. Up to v121 a step was
       dimmed as if all of it stood at its far end. In 8 steps that made the sky over the horizon up to 45 % too dark and
       the ground below it 20 %: a band. This comes to within 1 or 2 % of 200 steps */
    vec3 dX=uBR*dR+uBM*1.1*dM+OZ*dO;
    vec3 seen=exp(-(uBR*oR+uBM*1.1*oM+OZ*oO))*mix((1.0-exp(-dX))/max(dX,vec3(1e-4)),1.0-0.5*dX,step(dX,vec3(1e-2)));`
    }
    oR+=dR;
    oM+=dM;
    oO+=dO;
    vec3 att=seen*exp(-(uBR*lR+uBM*1.1*lM+OZ*lO));
    att*=dusk;
    vec3 sL=sunAt(p,uSun);
    att*=sL;   // no sunlight through the planet itself
    sS+=(uBR*dR+uBM*dM)*seen*sL*smoothstep(-0.16,0.30,dot(normalize(p),uSun)); sR+=dR*att; sM+=dM*att; }
  oZ=vec3(oR,oM,oO);
}
`;

/* The air. Built in four sizes (AIRS in post.js), as the last pass is:
     CLOUDS  the world has weather of its own (the Earth). With MARCH too: the clouds are followed here, from high up;
             without, they come from their own picture (clouds.js)
     LID     a shell of cloud all round (Venus)          none of these: plain air */
export const ATMO_FS = `
precision highp float; precision highp sampler3D;
uniform sampler2D tColor, tDepth, tFire;
${WEATHER_GLSL}
uniform vec3 uEye, uSun, uCamX, uCamY, uCamZ;
uniform float uLogFar, uTime, uAtmoK, uGone, uClouds, uWs, uBase;
uniform vec3 uBR, uBM, uMc, uMs, uShell;
uniform float uOz, uFired;
uniform sampler2D tShell;
uniform vec2 uHs;
varying vec2 vUv;
${CLOUD_UP}
${LIGHT_GLSL}
const float R=${R}.0, RA=${R + ATMO_TOP}.0, RC0=${R + 2.5}, RC1=${R + 9.5};
${Air.GLSL}
${AIR_WAY}
${Sky.GLSL}
// the air of the world in view (worlds.js): uBR gas, uBM dust or mist, uMc its colour, uHs how high each reaches; uWs: the world's scale
// Venus: a lid of cloud (uShell: height, how solid, on). Seen from above it is a bright planet; from below, a glowing orange ceiling
${BOLT_GLSL}
vec3 lit_(vec3 n, vec3 c, bool up_){
  vec3 s=vec3(0.0);
  for(int i=0;i<2;i++) if(uBolt[i].w>0.004){
    float d=length(n-uBolt[i].xyz);
    s+=vec3(0.95,0.80,1.0)*uBolt[i].w*(exp(-d*d*(up_ ? 60000.0 : 1600.0))*2.4+exp(-d*d*(up_ ? 6000.0 : 160.0))*(up_ ? 0.22 : 0.6))*(0.3+c.r);
  }
  return s;
}
#ifdef LID
vec3 lid(vec3 p, bool under){
  vec3 n=normalize(p);
  float mu=dot(n,uSun);
  vec3 c=pow(texture(tShell,vec2(atan(n.y,n.x)/6.2831853+0.5+uTime*0.0006,asin(clamp(n.z,-1.0,1.0))/3.14159265+0.5)).rgb,vec3(2.2));
  if(under) return uLit*vec3(1.0,0.52,0.20)*(0.12+0.75*c.r)*smoothstep(-0.2,0.6,mu)*0.34+lit_(n,c,true)*1.6;
  return uLit*c*(max(mu,0.0)*0.9+0.1*smoothstep(-0.2,0.2,mu))*2.0+lit_(n,c,false)*(1.0-0.8*smoothstep(-0.1,0.2,mu));
}
#endif
Wx wx0(vec3 n){ if(uClouds>0.5) return wxAt(n); Wx w; w.off=vec3(0.0); w.clear=w.pile=w.lift=0.0; return w; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// c0, c1: bottom and top of the cloud layer where this ray meets it (the layer is raised over a hit)
float density(vec3 p, float c, float c0, float c1){
  float h=(length(p)-c0)/(c1-c0);
  float prof=smoothstep(0.0,0.25,h)*smoothstep(1.0,0.45,h);
  float n=texture(tNoise,p*0.013+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.6+texture(tNoise,p*0.071+vec3(0.0,uWt*0.05,0.0)).r*0.4;   // the billows themselves churn
  float far=smoothstep(60.0,900.0,length(uEye)-R);
  return clamp((c*1.15+prof*0.2-mix(0.42,0.27,far)-n*mix(0.62,0.5,far))*mix(3.4,1.5,far),0.0,1.0)*prof;
  }
  // softer, thinner edges from high up
void main(){
  vec4 src=texture(tColor,vUv); vec3 col=src.rgb; float em=max(src.a-1.0,0.0); float dz=texture(tDepth,vUv).r;
  vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
  float tScene=dz>=0.99999?1e9:(pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ))/uWs;
  if(tScene>4e5) em*=smoothstep(0.12,0.3,acos(clamp(dot(rd,uSun),-1.0,1.0)));      // the sun has rays of its own
  float solid=tScene>1e8 ? 0.5 : 1.0-0.5*smoothstep(150.0,600.0,length(uEye)-R); // how far the last pass may lift what is dark here (local.js): not the sky, nor the globe from orbit
  if(uAtmoK<0.001){ gl_FragColor=vec4(col,max(solid,step(0.001,em))+em); return; }
  float eR0=length(uEye);
#ifndef LID
  /* v99: a ray that never meets the air has nothing to add up. (Over a hit the air stands higher: then all is worked out) */
  if(uWmax<=1.0 && eR0>RA+1.0 && rsi(uEye,rd,RA+1.0).y<0.0){
    if(uOz>0.5) col+=vec3(0.0010,0.0019,0.0030)*exp(-(eR0-R)/60.0)*uAtmoK*(0.6+1.4*exp(-max(dot(rd,uEye)/eR0,0.0)*5.0));
    gl_FragColor=vec4(col,max(solid,step(0.001,em))+em);
    return;
  }
#endif
  
#ifdef MARCH
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
#endif

  // ---- clouds: a shell of weather between 2.5 and 9.5 km, marched where the ray crosses it
  float eR=length(uEye), tca=-dot(uEye,rd);
  float cAlpha=0.0, tCloudHit=tScene; vec3 cCol=vec3(0.0);
  vec2 g0=rsi(uEye,rd,RC1);
  vec3 hp=normalize(uEye+rd*(g0.x>0.0 && g0.x<1e8 ? g0.x : g0.y>0.0 && g0.y<1e8 ? min(g0.y,tScene) : max(tca,0.0)));
#ifdef CLOUDS
  Wx w=wx0(hp);
  if(w.lift>3.0 && eR>RC1+w.lift){
    g0=rsi(uEye,rd,RC1+w.lift);
    if(g0.x>0.0 && g0.x<1e8){
      hp=normalize(uEye+rd*g0.x);
      w=wx0(hp);
    }
  }
  // meet the raised layer where it really is
  float c0=RC0+w.lift*0.8, c1=RC1+w.lift+w.pile*w.pile*min(26.0,uWmax*0.2);                                                              // piled-up cloud towers
  vec2 o=rsi(uEye,rd,c1), in_=rsi(uEye,rd,c0);
#endif
  vec2 ff=vec2(0.0);
  if(uFired>0.5) ff=texture(tFire,vec2(atan(hp.y,hp.x)/6.2831853+0.5,asin(clamp(hp.z,-1.0,1.0))/3.14159265+0.5)).rg; /* only once something has burned here */
  float burnt=clamp(ff.r*1.3,0.0,1.0), ash=clamp(ff.g,0.0,1.0);
#ifdef CLOUDS
  vec2 gd=rsi(uEye,rd,R);
  float thin=(1.0-0.8*burnt)*(gd.x>0.0 && tScene<1e8 && tScene>gd.x+70.0 ? 0.25 : 1.0);                         // fire burns the cloud off, and none hangs over a deep hole
  float tA=max(o.x,0.0), tB=o.y; if(in_.x>0.0) tB=min(tB,in_.x); else if(in_.y>0.0 && in_.x<=0.0 && in_.y<1e8) tA=max(tA,in_.y);
  tB=min(min(tB,tScene),tA+max(320.0,(c1-c0)*5.0));
#ifndef MARCH
  {
    if(${Air.OLD ? 'true' : 'tB>tA && o.y>0.0'}) /* v85: only where some of the cloud layer lies between the eye and what is behind it */ {
      float hit;
      vec4 c=cloudAt(tScene,hit);
      cAlpha=c.a*uAtmoK;
      tCloudHit=hit;
      col=col*(1.0-cAlpha)+c.rgb*uAtmoK;
    }
  }
  // low down: from the clouds' own picture (clouds.js)
#else
  if(tB>tA && o.y>0.0){
    vec3 wv=wind(hp);
    // from high up a cloud is too thin to shade itself in the march, so its sunny and shaded sides come from the slope of the cover
    float farC=smoothstep(60.0,900.0,eR-R), soft=mix(1.3,0.75,farC), relief=1.0, here=0.0;
    bool high=farC>0.99;
    vec2 pre=cloudPre(hp,w);     // from orbit the layer is a skin: its cover is read once, and a few steps are enough
    if(farC>0.01){
      vec3 st=uSun-hp*dot(uSun,hp);
      st/=max(length(st),0.2);
      here=cloudQuick(hp,wv,w,pre);
      if(!high || here>0.1) relief=mix(1.0,clamp(1.0-(cloudQuick(normalize(hp+st*0.012),wv,w,pre)-here)*1.3-(cloudQuick(normalize(hp+st*0.035),wv,w,pre)-here)*0.6-here*0.12,0.42,1.25),farC);
    }
    float thick=(c1-c0)/7.0, ns=high ? 6.0 : float(${NC}), dt=(tB-tA)/ns; float T=1.0; float tw=0.0, ws=0.0;
    for(int i=0;i<${NC};i++){
      if(float(i)>=ns || (high && here*thin<0.1)) break;
      float t=tA+(float(i)+jit)*dt;
      vec3 p=uEye+rd*t;
      float c=(high ? here : cloudQuick(normalize(p),wv,w,pre))*thin;
      if(c<0.1) continue;
      float d=density(p,c,c0,c1); if(d<0.01) continue;
      vec3 up=normalize(p); float mu=dot(up,uSun);
      float sh=high ? 0.62 : exp(-1.6*(density(p+uSun*1.0*thick,c,c0,c1)+density(p+uSun*2.6*thick,c,c0,c1)));
      vec3 day=smoothstep(-0.1,0.12,mu)*sunAt(p,uSun); vec3 sun=mix(vec3(1.0,0.4,0.16),vec3(1.0,0.97,0.93),smoothstep(-0.02,0.3,mu));
      vec3 lit=sun*(0.2+sh*1.1)*1.5*day+vec3(0.22,0.3,0.42)*0.6*day+vec3(0.004,0.006,0.012);
      lit=mix(lit,lit*vec3(0.34,0.29,0.26),ash*0.75)+vec3(0.9,0.28,0.05)*burnt*0.25;
      lit*=relief;
      float a=1.0-exp(-d*dt*soft/thick);
      cCol+=T*a*lit;
      tw+=T*a*t;
      ws+=T*a;
      T*=1.0-a;
      if(T<0.03) break;
      }
    cAlpha=(1.0-T)*uAtmoK; if(ws>0.0) tCloudHit=tw/ws; col=col*(1.0-cAlpha)+cCol*uAtmoK; }
#endif
#endif
  // behind a cloud that lets some light through the way goes on to where the air ends, not to infinity: up to v121 a cloud
  // against the sky had steps for an edge
  float tFar=min(tScene,uWmax>1.0 ? R*0.5+eR : max(rsi(uEye,rd,RA).y,0.0));
  float tEnd=cAlpha>0.0 ? mix(tFar,min(tCloudHit,tFar),cAlpha) : tScene, inLid=0.0; vec3 lidC=vec3(0.0);
#ifdef LID
  if(uShell.z>0.5){
    vec2 q=rsi(uEye,rd,R+uShell.x);
    if(eR>R+uShell.x){
      if(q.x>0.0 && q.x<tScene){
        col=mix(col,lid(uEye+rd*q.x,false),uShell.y);
        tEnd=q.x;
      }
    } else if(q.y>0.0 && q.y<tScene){
      col=lid(uEye+rd*q.y,true);
      em=0.0;
      tEnd=q.y;
    }
    inLid=1.0-smoothstep(0.0,7.0,abs(eR-R-uShell.x));
    lidC=lid(uEye,true)*1.6;
  }
#endif
  // ---- atmosphere: single scattering (Rayleigh + Mie) along the view ray, lit through the air toward the sun
  // over a hit the air is thrown up: it is stretched by s, so its glow domes out past the limb, and rings as it settles
  float s=1.0;
#ifdef CLOUDS
  if(uWmax>1.0){
    vec2 gg=rsi(uEye,rd,R+30.0);
    vec3 pc=normalize(uEye+rd*(gg.x>0.0 && gg.x<1e8 ? gg.x : max(tca,0.0)));
    s=1.0+wxAt(pc).lift/11.0;
  }
#endif
  float Hr=uHs.x*s, Hm=uHs.y*s, thinA=pow(s,-0.72), RAx=min(R+(RA-R)*s,R+1100.0);
  vec2 a=rsi(uEye,rd,RAx); float t0=max(a.x,0.0), t1=min(a.y,tEnd);
  vec2 gr=rsi(uEye,rd,R+uBase);
  bool land=gr.x>0.0 && gr.x<1e8;      // this way the ground is met. (A way that misses it gives 1e9, which up to v121 passed for ground: a line across the sky)
  if(land) t1=min(t1,gr.x);
  else if(gr.y>0.0 && gr.y<1e8) t0=max(t0,gr.y);     // the air stops at the old surface, so a deep pit is not sampled as if it were full of haze
  if(t1>t0){
    vec3 sR=vec3(0.0), sM=vec3(0.0), sS=vec3(0.0), oZ=vec3(0.0);
    float mu=dot(rd,uSun), g=0.76;
    float pR=0.0596831*(1.0+mu*mu);
    if(uSky.w>0.5) skyAt(rd,mu,t1,sS,sM,oZ);
    else {
      airWay(rd,t0,t1,Hr,Hm,thinA,RAx,sR,sM,sS,oZ);
      sS=sS*uMs*0.42+sR*uBR*pR;
      sM*=uBM;
    }
    float oR=oZ.x, oM=oZ.y, oO=oZ.z;
    float pM=0.1193662*((1.0-g*g)*(1.0+mu*mu))/((2.0+g*g)*pow(1.0+g*g-2.0*g*mu,1.5));
    vec3 trans=exp(-(uBR*oR+uBM*1.1*oM+OZ*oO));
    if(tScene>1e8) trans=mix(vec3(dot(trans,vec3(0.15,0.6,0.25))),trans,smoothstep(-0.25,-0.02,dot(uEye/eR,uSun)));   // by night the stars fade towards the horizon, they do not turn orange
    ${
      CLIMB_OLD || LOOK_OLD
        ? `float veil=mix(${LOOK_OLD ? '1.0' : 'mix(1.0,mix(0.26,1.0,smoothstep(70.0,620.0,t1-t0)),smoothstep(0.3,9.0,length(uEye)-R))'},0.10,smoothstep(40.0,600.0,length(uEye)-R));`
        : `/* how much of the air's own light lies over the ground. Near the ground it goes by distance. Higher up by how much air the
       way goes through (oR, as km of air at sea level: some 8 straight down, 280 at the horizon), which is the same from 30 km as from
       orbit: so the land keeps its colours on the way up. Up to v120 it went by height, and the land was blue until 600 km. */
    float hi_=smoothstep(3.0,30.0,length(uEye)-R);
    float veil=mix(mix(1.0,mix(0.26,1.0,smoothstep(70.0,620.0,t1-t0)),smoothstep(0.3,9.0,length(uEye)-R)),mix(0.11,1.0,smoothstep(12.0,210.0,oR)),hi_);
`
    }
    float Isun=15.0*(land || tScene<a.y ? veil*(1.0-0.85*ash)*(tScene>gr.x+25.0 ? 0.3 : 1.0) : 1.0);     // looking down from orbit: less haze over the ground, so burnt land reads dark; the limb keeps its glow
    col=mix(col,col*trans+Isun*(sS+sM*(uClouds>0.5 ? vec3(pM) : mix(uMc,vec3(0.50,0.66,0.98),0.8*smoothstep(0.86,0.995,mu))*(0.040+0.030*mu*mu+0.10*smoothstep(0.80,1.0,mu)))),uAtmoK);
  }
  if(inLid>0.0) col=mix(col,lidC,inLid);
  if(uOz>0.5) col+=vec3(0.0010,0.0019,0.0030)*exp(-max(eR-R,0.0)/60.0)*uAtmoK*(0.6+1.4*exp(-max(dot(rd,uEye)/eR,0.0)*5.0));   // the night sky is not quite black
  gl_FragColor=vec4(col,max(solid,step(0.001,em))+em);
}`;

/** the table of the sky (skytable.js): the same sum as above, for a few thousand directions and distances */
export const SKY_FS = Sky.table(`
${LIGHT_GLSL}
const float R=${R}.0, RA=${R + ATMO_TOP}.0;
${Air.GLSL}
${AIR_WAY}`);

export const DOWN_FS = `uniform sampler2D t; uniform vec2 px; uniform float thr, one; varying vec2 vUv;
void main(){
  /* v99: the middle of four pixels: the card's own blending gives their mean in one lookup (it was four lookups, one on each). one: the size halves evenly, so that holds */
  vec3 c=one>0.5 ? texture2D(t,vUv).rgb : 0.25*(texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb);
  if(!(c.r+c.g+c.b<1e6)) c=vec3(0.0);
  if(thr>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(thr,thr*2.5,l); c=min(c,vec3(10.0)); } gl_FragColor=vec4(c,1.0); }`;

export const UP_FS = `uniform sampler2D t, tAdd; uniform vec2 px; varying vec2 vUv;
void main(){
  vec3 c=texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb;
  gl_FragColor=vec4(c*0.25+texture2D(tAdd,vUv).rgb,1.0); }`;

// volumetric light from the sun: its glow, cut out by whatever stands in front (the worlds by their depth, the ship by
// its own shape, drawn black over it), then smeared away from the sun, so shafts stream past every edge.
// The glow is worked out, not taken from the picture, so stars and haze cannot get into it as specks
export const GLOW_FS = `
uniform highp sampler2D tDepth;
uniform vec2 uSunUv;
uniform float uAspect, uLogFar, uNear;
varying vec2 vUv;
float sky(vec2 p){
  float dz=texture2D(tDepth,p).r;
  return dz>0.99999 || pow(uLogFar+1.0,dz)-1.0>uNear ? 1.0 : 0.0;
}
void main(){
  float d=length((vUv-uSunUv)*vec2(uAspect,1.0));
  vec2 s=vec2(0.012/uAspect,0.012);
  float seen=0.25*(sky(uSunUv+s)+sky(uSunUv-s)+sky(uSunUv+vec2(s.x,-s.y))+sky(uSunUv+vec2(-s.x,s.y)));
  gl_FragColor=vec4((1.6*exp(-d*11.0)+0.10*exp(-d*4.0))*sky(vUv)*seen,0.0,0.0,1.0);
}`;

export const RAYS_FS = `uniform sampler2D t, tGlow; uniform vec2 uSunUv; uniform float uAspect, uK, uV, uDirt; varying vec2 vUv;
// uV: the shafts. uDirt: for a while after debris has hit the ship, everything bright near the sun smears too, stars and haze, through coarse grain
void main(){
  const int N=${MOBILE ? 18 : 28};
  vec2 d=(uSunUv-vUv);
  float len=length(d*vec2(uAspect,1.0));
  vec2 st=d/float(N)*min(1.0,0.9/max(len,0.001));
  vec3 acc=vec3(0.0);
  float v=0.0, w=1.0;
  vec2 p=vUv;
  float n=mix(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))),fract(sin(dot(vUv,vec2(12.9898,78.233)))*43758.5453),uDirt);
  p+=st*n;
  for(int i=0;i<N;i++){
    v+=texture2D(tGlow,p).r*w;
    if(uDirt>0.003) acc+=w*uDirt*texture2D(t,p).rgb*smoothstep(0.62,0.06,length((uSunUv-p)*vec2(uAspect,1.0)));
    w*=${MOBILE ? '0.931' : '0.955'};
    p+=st;
  }
  gl_FragColor=vec4(acc*uK*${((0.011 * 28) / 18).toFixed(4)}+mix(vec3(1.0,0.56,0.26),vec3(1.0,0.86,0.62),exp(-len*4.0))*v*exp(-len*4.4)*uV*${MOBILE ? '0.024' : '0.0155'},1.0);
  }`;

/* Light shafts from anything that glows, after fx-lab's Volumetric Light (Codevember 2022 #1; the pass is index.html's
   'rays', GPU Gems 3 ch.13). There, only the bare glowing colours are smeared outwards from the middle of the light,
   and whatever stands in front of them cuts the shafts. Here the glowing colours come from the picture itself: every
   molten material writes how much light it gives off (pom.js, gEm; flames, blasts and sparks do not), so shafts follow
   the emission on their own. Molten cracks throw long ones, and as the lava cools they shorten, redden and go out. */
export const EMIT_FS = `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
vec3 e(vec2 p){
  vec4 c=texture2D(t,p);
  float l=max(c.r,max(c.g,c.b)), k=max(c.a-1.0,0.0);
  return min(c.rgb*min(1.0,k/max(l,1e-3))*smoothstep(0.35,1.8,min(l,k))*vec3(1.0,0.80,0.9),vec3(3.2));
}
void main(){ gl_FragColor=vec4((e(vUv+px*vec2(-1,-1))+e(vUv+px*vec2(1,-1))+e(vUv+px*vec2(-1,1))+e(vUv+px*vec2(1,1)))*0.25,1.0); }`;

export const SHAFT_FS = `uniform sampler2D t; uniform vec2 uLight; uniform float uDensity, uDecay, uK, uN, uAspect, uBal; varying vec2 vUv;
void main(){
  vec2 uv=vUv, d=(uv-uLight)*uDensity;
  d*=min(1.0,0.45/max(length(d*vec2(uAspect,1.0)),1e-4));      // never marched further than 0.45 of the screen, so the steps stay close together
  vec2 dl=d/uN;
  float il=1.0, sum=0.0;
  vec3 acc=vec3(0.0);
  uv+=dl*(0.5-fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))));
  for(int i=0;i<32;i++){ if(float(i)>=uN) break; uv-=dl; acc+=texture2D(t,uv).rgb*il; sum+=il; il*=uDecay; }
  float k=uK;
  if(uBal>0.0){
    float g=0.0;
    for(int i=0;i<16;i++){
      vec3 c=texture2D(t,vec2(float(i-(i/4)*4)+0.5,float(i/4)+0.5)*0.25).rgb;
      g+=min(c.r,1.0);
    }
    k/=1.0+uBal*g/16.0;
  }
  // the more of the picture glows already, the weaker the shafts: they never wash it out
  gl_FragColor=vec4(acc/max(sum,1.0)*k,1.0); }`;

// the shimmer of heat, worked out on a picture a quarter of the size: it is all soft shapes, and the last pass then
// only has to look it up
export const BEND_FS = `uniform sampler2D tHot, tNoise; uniform float uHaze, uAspect, uTime; varying vec2 vUv;
// heat haze: hot air bends the light over anything glowing, and a little way past its edge. The mask is the blurred bright picture, orange parts only,
// so it follows fire, lava and the core by itself and dies away as they cool
vec2 haze(vec2 uv){
  vec3 b=texture2D(tHot,uv).rgb;
  float h=smoothstep(0.03,0.45,b.r-b.b*1.25)*uHaze;
  if(h<0.004) return vec2(0.0);
  vec2 p=uv*vec2(uAspect,1.0);
  vec2 n=(texture2D(tNoise,p*0.95+vec2(0.0,-uTime*0.085)).rg-0.5)*1.0+(texture2D(tNoise,p*2.4+vec2(0.37+uTime*0.02,-uTime*0.24)).gr-0.5)*0.62;
  vec2 e=min(uv,1.0-uv);
  return n*vec2(0.75,1.0)*0.090*h*smoothstep(0.0,0.04,min(e.x,e.y));
  }
${Heat.GLSL}void main(){ vec2 o=haze(vUv); if(uHwN>0) o+=heatwave(vUv,uAspect,uTime); gl_FragColor=vec4(o,0.0,1.0); }`;

/* The last pass. Most of what it can do is asleep most of the time, and a sleeping branch still costs (registers on a
   phone, all of its sums on some machines), so it is built in several sizes (FINALS in post.js) and the smallest that
   will do is used:
     BENT   something bends the picture: a shockwave, heat, the sound barrier, a fold, a collapsing star
     RAYS   the sun's rays, light shafts or the heat of re-entry are there to add
     FLARE  the sun is in sight          HOT   close to a star          DIRTY  debris on the glass */
export const FINAL_FS = `
uniform sampler2D tShafts;
uniform sampler2D tColor, tBloom, tRays, tBright, tGlint;
uniform vec2 uSunUv;
uniform vec2 uPx;
uniform float uAspect, uSunVis, uTime, uHeat, uHot, uExposure, uDirt, uHotBack;
uniform vec2 uHotP;
varying vec2 vUv;
${LOCAL}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
float ring(vec2 p, float r, float w){ return smoothstep(w,0.0,abs(length(p)-r)); }
#ifdef BENT
${WARP_GLSL}
${PULSE_GLSL}
${FOLD_GLSL}
uniform sampler2D tBend; uniform float uBend;
vec2 mir(vec2 p){ return 1.0-abs(1.0-abs(p)); }   // past the edge of the picture: mirrored, not smeared
${CRUSH_GLSL}
#endif
uniform sampler2D tNoise;
void main(){
  vec2 q=vUv; vec3 c; float crest=0.0, edge=0.0;
#ifdef BENT
  if(uWvN>0 || uPuN>0 || uBend>0.0 || uFold.w>0.0){
    vec2 o=vec2(0.0);
    if(uFold.w>0.0) o+=fold(vUv,uAspect);
    if(uBend>0.0){
      o=texture2D(tBend,vUv).rg;
      if(uBend>1.0){
        o*=1.0-smoothstep(0.02,0.35,max(texture2D(tBend,vUv+o).b,texture2D(tBend,vUv+o*0.55).b));
        /* bent a little less it may still land on the ship: then not at all, or bits of wing hang in the air */
        if(max(texture2D(tBend,vUv+o*1.06).b,texture2D(tBend,vUv+o*0.9).b)>0.02) o=vec2(0.0);
      }
    }
    if(uPuN>0) o+=pulse(vUv,uAspect,crest,edge);
    if(uWvN>0){
      float cr;
      o+=warp(vUv,cr);
      crest+=cr;
    }
    q=mir(vUv+o);
    c=vec3(texture2D(tColor,mir(vUv+o*0.94)).r,texture2D(tColor,q).g,texture2D(tColor,mir(vUv+o*1.06)).b)*max(1.0+0.16*crest,0.55)+vec3(0.075,0.095,0.12)*edge;
  }
  // a shockwave bends the light: the colours part a little along its front
  else c=texture2D(tColor,vUv).rgb;
  if(uCrush.w>0.0 || uBandK>0.0) c=crush(vUv,uAspect,c,q);   /* a star falling in on itself (crush.js) */
#else
  c=texture2D(tColor,vUv).rgb;
#endif
  c+=texture2D(tBloom,q).rgb*0.3;
#ifdef RAYS
  c+=texture2D(tShafts,q).rgb;
#endif
#ifdef RAYS
  {
    vec2 o=uPx*2.0*(1.0-uDirt);
    c+=0.25*(texture2D(tRays,vUv+vec2(o.x,o.y)*0.75).rgb+texture2D(tRays,vUv+vec2(-o.x,o.y)*0.75).rgb+texture2D(tRays,vUv+vec2(o.x,-o.y)*0.75).rgb+texture2D(tRays,vUv-o*0.75).rgb);
  }
#endif
  // the grain of the march is smoothed away, unless the lens is dirty
  // sparkles: only the very brightest points (glints off metal and volcanic glass, white-hot rock) throw a small four-point star
  // (tGlint: the same light at a sixteenth of the size. Where it holds none, nothing within reach is bright enough, and twenty lookups are saved)
  vec3 sp=vec3(0.0), any_=texture2D(tGlint,vUv).rgb;
  if(any_.r+any_.g+any_.b>0.001) for(int i=1;i<=5;i++){ float k=float(i), w=exp(-k*0.5); vec2 o=uPx*k*1.7;
    sp+=w*(max(texture2D(tBright,vUv+vec2(o.x,0.0)).rgb-2.0,0.0)+max(texture2D(tBright,vUv-vec2(o.x,0.0)).rgb-2.0,0.0)+max(texture2D(tBright,vUv+vec2(0.0,o.y)).rgb-2.0,0.0)+max(texture2D(tBright,vUv-vec2(0.0,o.y)).rgb-2.0,0.0));
    }
  c+=sp*0.2*mix(1.0/(1.0+0.22*max(sp.r,max(sp.g,sp.b))),1.0,uDirt);   // a hull full of sun must not turn into one white sheet
  // lens flare: only as bright as the sun is visible (measured from the bright buffer around it)
#ifdef FLARE
  if(uSunVis>0.001){
    vec2 asp=vec2(uAspect,1.0), p=(vUv-uSunUv)*asp, ax=(vec2(0.5)-uSunUv)*asp; float v=uSunVis;
    float ang=atan(p.y,p.x), d=length(p);
    float star=pow(max(0.0,0.5+0.5*sin(ang*6.0+0.6)),8.0)*0.35+pow(max(0.0,0.5+0.5*sin(ang*14.0+uTime*0.15)),20.0)*0.25;
    // the glare fades out across the picture, or it would lie over everything as fog
    vec3 f=vec3(1.0,0.85,0.6)*(0.05/(d*16.0+0.3))*(0.5+star)*mix(exp(-d*2.4),1.0,uDirt*0.6)*v;                       // glare and star points
    f+=vec3(1.0,0.75,0.45)*exp(-abs(p.y)*90.0)*exp(-abs(p.x)*1.6)*0.35*v;                  // anamorphic streak
    f+=vec3(0.5,0.7,1.0)*ring(p-ax*0.0,0.42,0.02)*0.05*v*smoothstep(0.2,1.0,v);            // halo
    for(int i=0;i<5;i++){ float k=float(i); float s=0.35+k*0.38; vec2 q=p-ax*s; float r=0.035+0.02*mod(k*2.3,3.0);
      vec3 tint=0.5+0.5*cos(6.28318*(vec3(0.0,0.33,0.67)+k*0.21));
      f+=tint*smoothstep(r,r*0.55,length(q))*0.05*v + tint*ring(q,r,0.006)*0.05*v; }         // ghosts along the axis
    c+=f*1.2;
  }
#endif
  // what debris leaves on the glass: chips, dust and scratches that catch the light, most of all towards the sun. They go one by one as it clears
#ifdef DIRTY
  if(uDirt>0.003){ vec2 a=vUv*vec2(uAspect,1.0); float grime=0.0, sd=length((vUv-uSunUv)*vec2(uAspect,1.0));
    vec2 wob=texture2D(tNoise,a*3.1).rg-0.5, wb2=texture2D(tNoise,a*9.7+0.4).rg-0.5;
    for(int k=0;k<4;k++){
      float sc=k==0 ? 4.0 : k==1 ? 11.0 : k==2 ? 31.0 : 74.0;
      vec2 g=a*sc+wob*(k==0 ? 0.35 : 0.5)+wb2*(k==0 ? 0.30 : 0.55)+float(k)*17.3, id=floor(g), h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453);
      float z=fract(h.x*17.0+h.y*5.0), on=smoothstep(h.y*0.9,h.y*0.9+0.15,uDirt)*step(k==0 ? 0.72 : 0.62,z);
      vec2 q=fract(g)-0.5-(h-0.5)*0.5;
      float an=h.x*6.2832;
      q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;
      q.y*=1.0+2.2*h.y;
      float r=0.03+0.17*h.x*h.x*h.x, l=length(q);
      grime+=on*smoothstep(r,r*0.15,l)*(k==0 ? 0.40 : 0.35+0.55*z)*(0.55+0.9*wb2.x+0.45);
    }
    // grit: ragged, of every size, most of it small
    for(int k=0;k<4;k++){
      float e=float(k);
      vec2 h=fract(sin(vec2(e*12.9+3.1,e*78.2+1.7))*43758.5453);
      float an=h.x*3.1416, ln=0.10+0.16*h.y;
      vec2 q=a-vec2(uAspect*fract(h.x*7.3),fract(h.y*9.1)), t=vec2(cos(an),sin(an));
      float u=dot(q,t), w=abs(dot(q,vec2(-t.y,t.x))+0.02*sin(u*9.0+e));
      grime+=smoothstep(0.0016,0.0,w)*smoothstep(ln,ln*0.4,abs(u))*smoothstep(0.35+0.12*e,0.55+0.12*e,uDirt)*0.9;
    }
    float smear=smoothstep(0.52,0.80,texture2D(tNoise,a*0.55+0.3).r*0.65+texture2D(tNoise,a*vec2(2.6,1.7)).g*0.35)*uDirt*0.30;
    vec3 on_=texture2D(tBloom,vUv).rgb;
    float lum=dot(on_,vec3(0.3,0.5,0.2));
    vec3 light=vec3(0.030,0.032,0.036)+on_*0.30/(1.0+lum)+vec3(1.0,0.86,0.64)*uSunVis*0.55*exp(-sd*2.6);
    float gr=min(grime,1.2);
    c=c*(1.0-0.30*min(gr,1.0))+(gr+smear)*light;
    }
#endif
#ifdef RAYS
  c+=vec3(1.0,0.35,0.1)*uHeat*pow(length((vUv-0.5)*vec2(1.0,1.2))*1.25,4.0)*0.5; // re-entry glow at the screen edge
#endif
#ifdef HOT
  if(uHot>0.002){ /* v81: it comes from where the star is. uHotP: the star's middle on the screen (it may be far off it); uHotBack: the star is behind you.
       The glare presses in from the star's side only, its streaks fan out from the star, the glass is darkest towards it, and a wash of light spreads from that side. Star dead ahead: all round, as before */
    vec2 e=(vUv-0.5)*vec2(1.0,1.08), toS=(vUv-uHotP)*vec2(uAspect,1.0), sd=uHotP-0.5;
    float el=length(e)*1.38, ds=length(toS), ea=atan(toS.y,toS.x), off=clamp(length(sd)*1.5,0.0,1.0), facing=dot(normalize(e+1e-5),normalize(sd+1e-5));
    float fan=mix(1.0,clamp(1.6/max(ds,0.4),0.5,3.0),off), tg=0.62+0.38*sin(ea*5.0*fan+uTime*1.1+1.4*sin(ea*9.0*fan-uTime*0.8)+0.7*sin(ea*17.0*fan+uTime*1.7));
    float w=mix(1.0,0.10+2.0*pow(max(facing,0.0),1.5),off); w=mix(w,0.45+0.4*w,uHotBack);
    c*=mix(vec3(1.0),vec3(0.74,0.57,0.42),uHot*(1.0-0.25*el)*mix(1.0,0.62+0.50*facing,off));
    c+=vec3(1.5,0.52,0.12)*pow(el,3.4)*tg*uHot*1.15*w;
    c+=vec3(1.25,0.55,0.16)*uHot*off*(1.0-0.6*uHotBack)*0.22*exp(-ds*1.5)*(0.7+0.3*tg);
    }
#endif
    // close to the sun: the glass darkens to amber, and the glare presses in from the sides
  c=aces(settle(c)*uExposure); c=pow(c,vec3(1.0/2.2));
  float vg=length(vUv-0.5); c*=1.0-0.28*vg*vg; c+=(fract(sin(dot(vUv+fract(uTime),vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  gl_FragColor=vec4(c,dot(c,vec3(0.299,0.587,0.114))); }`;
