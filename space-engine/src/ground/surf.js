/* The sea seen from near by: a surface of its own over the true sea floor (landform.js), drawn on the ground's own
   patches, so it is as fine as they are and never leaves a gap. From high up the ground's shader paints the sea, as it
   always has; between 150 and 95 km this fades in over it (v110; before, 20 and 12).
     open sea    waves from the Sea State Ocean app, as three layers of a looping film (swell.js); farther off seafar.js
     the shore   from the Shoreline Systems app: waves that slow down and bunch up over the shallows, break and run up
                 the sand, foam in lace, sand and light seen through shallow water
     close by    that app's own shallow-water solver, in a window round the ship: the water runs over the ground as it
                 is, round the bar, over the sand and into the holes the blasters have dug
   Where something is happening to the world that the painted sea knows about and this does not (freezing, boiling,
   breaking up), the painted one takes over again. localStorage space-engine-water = old: always the painted one. */
import { Budget } from '../engine/budget.js';
import * as THREE from 'three';
import { R, V3, MOBILE, clamp, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { NOISE_GLSL, tNz } from '../engine/noise.js';
import { LIGHT_GLSL } from '../engine/light.js';
import { WEATHER_GLSL } from '../air/weather.js';
import { SEA_GLSL } from './sea.js';
import { SEAFAR_GLSL } from './seafar.js';
import { LAMP_GLSL } from '../air/skyfall.js';
import { WATER_OLD, NIGHT_OLD } from '../engine/settings.js';
import { N, FRAMES, LAYERS } from './swell.js';
import { SEG } from './height.js';
import { Lens, LENS_GLSL, U as LU } from '../picture/lens.js';
import { makeWake, WAKE_GLSL, WAKE_F } from './wake.js';
import { makeSeaFx } from '../ship/seafx.js';

const LOW = 95,
  HIGH = 150, // km up: all of it, none of it
  NS = MOBILE ? 192 : 256, // the window: cells across
  CELL = 3, // m
  STEP = 1 / 20; // s

/* The waves of the shore, where the solver is not at work. x: metres out from the shore, dep: depth, m. Their time to
   the shore over a floor of this shape is a power of x, so they slow and shorten as they should. n: where along the
   shore, which bends the crests and sets some higher than others */
const SURF = `
#define SURF_T 10.5
float sfPh(float x, float n, float t){ return (t+0.958*pow(max(x,0.0),0.6667))/SURF_T+n; }
float sfSet(vec3 P, float t){ return 0.45+0.95*vno(P*1.1+vec3(0.0,t*0.012,0.0)); }
float sfAl(vec3 P){ return 1.1*vno(P*1.35)+0.30*vno(P*5.0+3.0); }
// height of the water, m. brk: how hard it is breaking
float sfH(float x, float dep, float ph, float set, out float brk){
  float a=ph*6.2831853, c=(exp(1.35*cos(a))-1.51)/2.35, gr=pow(12.0/max(dep,0.5),0.25), lim=0.40*max(dep,0.0)+0.06, e=1.25*set*gr*c*(1.0-smoothstep(9.0,17.0,dep));
  brk=smoothstep(0.62,1.2,1.25*set*gr*1.0/lim)*(1.0-smoothstep(6.0,10.0,dep));
  return lim*tanh(e/lim);
}
// how high the wash stands on the sand, m
float sfRun(float ph0, float set){ float q=fract(ph0); return -0.25+2.5*set*pow(max(sin(3.14159*pow(q,0.62)),0.0),1.15); }
`;

const WAVES = `
uniform highp sampler2DArray tWa, tWb;
uniform vec3 uWmove, uWtilt; uniform vec4 uWf[3]; // frame, next frame, how far between, 1 over the size (per km)
uniform highp sampler2D tSw; uniform vec4 uSw; // the window: middle and half width (km), and how much of it to show
vec4 wv(highp sampler2DArray t, int c, vec2 q){
  vec3 p=vec3(q*uWf[c].w,float(c)*${FRAMES}.0);
  return mix(texture(t,p+vec3(0.0,0.0,uWf[c].x)),texture(t,p+vec3(0.0,0.0,uWf[c].y)),uWf[c].z);
}
float inWin(vec2 q, out vec2 s){ s=(q-uSw.xy)/(2.0*uSw.z)+0.5; vec2 e=min(s,1.0-s); return uSw.w*smoothstep(0.02,0.13,min(e.x,e.y)); }
`;

const VERT =
  LOG_PARS_V +
  `
attribute float aH, aCut, aBurn, aS;
varying vec3 vP, vDir;
varying vec2 vQ;
#ifdef BELOW
varying float vSkirt;
#endif
varying float vH, vS, vCut, vBurn, vDist, vUp;
varying vec4 vSlow;
uniform vec3 uEyeUp, uOff, uSun, uTa, uTb;
uniform vec2 uBs, uSo;
uniform float uCell, uTime, uSeaNear, uLx;
${WEATHER_GLSL}
varying float vCs;
${SEA_GLSL}
${NOISE_GLSL}
${WAVES}
${WAKE_GLSL}
${SURF}
${SEAFAR_GLSL}
varying vec3 vCb, vCc;
void main(){
  vec3 up=normalize(position+uEyeUp), p=position;
  float dist=length((modelViewMatrix*vec4(position,1.0)).xyz)*uBs.y, dep=-aH*1000.0, x=-aS*1000.0, big=smoothstep(1.0,16.0,dep), e=0.0;
  vQ=uSo+vec2(dot(position,uTa),dot(position,uTb));
  vec3 m=vec3(0.0);
  float f0=(1.0-smoothstep(0.025,0.07,uCell))*big, f1=(1.0-smoothstep(0.007,0.014,uCell))*big;
  if(f0>0.0) m+=(wv(tWa,0,vQ).xyz*2.0-1.0039)*uWmove.x*f0;
  if(f1>0.0) m+=(wv(tWa,1,vQ).xyz*2.0-1.0039)*uWmove.y*f1;
  float sf=1.0-smoothstep(0.012,0.035,uCell);
  if(sf>0.0 && dep<17.0 && dep>-6.0){
    vec3 P=position+uOff;
    float set=sfSet(P,uTime), al=sfAl(P), brk;
    e=sfH(x,dep,sfPh(x,al,uTime),set,brk);
    float run=sfRun(sfPh(0.0,al,uTime),set), flat_=max(run*0.35,-0.2);
    e=dep>0.0 ? mix(max(e,flat_),e,smoothstep(0.0,2.2,dep)) : 0.0; // in the last of the shallows it rises and falls with the wash
    e=max(e,-dep*0.92);
    if(dep<=0.0) e=0.12;
    e*=sf;
  }
  vec2 s;
  float w=inWin(vQ,s);
  if(w>0.0){
    vec4 t=textureLod(tSw,s,0.0);
    float g=t.x-t.y;                                             // the ground there, with what has been dug out of it
    e=mix(e,max(t.x,g+0.05)-max(aH*1000.0,0.0),w);
    m*=1.0-w*(1.0-big);
  }
  { float wm=wkMask(vQ); if(wm>0.0 && uCell<0.03) e+=clamp(textureLod(tWk,vQ*uWk.z,0.0).x*wm*big,-dep*0.8,30.0); }
  e+=ringH(vQ)*big;
  if(uLx>0.5){
    float c=smoothstep(0.012,0.10,dist);
    m*=c;
    e*=c;
  }
  // flat where the eye goes through it, so that the line on the glass is where the water is
  m.y=max(m.y,-max(dep,0.0)*0.8);
  p+=(uTa*m.x+uTb*m.z)*0.001+up*(m.y+e+0.05)*0.001*uSeaNear;
  if(uSeaOn>0.5 && aH<0.003) p+=up*texture2D(tSea,uv).r*6.0;
  vUp=m.y+e;
#ifdef BELOW
  vSkirt=gl_VertexID>=${(SEG + 1) * (SEG + 1)} ? 1.0 : 0.0; // the edges that hang down between patches: from below they would be walls
#endif
  vP=p; vH=aH; vS=aS; vCut=aCut; vBurn=aBurn;
  vSlow=cloudSlow(normalize(position+uEyeUp+uSun*7.6));
  vCs=uCell<CLOUDS_AT ? cloudShade(up,uSun,vSlow) : -1.0;
  vCb=swellB(up);
  vCc=swellC(up,vCb);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vDist=length(mv.xyz)*uBs.y;
  vDir=normalize(((modelMatrix*vec4(p,1.0)).xyz-cameraPosition)*mat3(modelMatrix));
  gl_Position=projectionMatrix*mv; ` +
  LOG_V +
  `}`;

const FRAG =
  LOG_PARS_F +
  `
precision highp sampler2DArray;
varying vec3 vP, vDir;
varying vec2 vQ;
#ifdef BELOW
varying float vSkirt;
#endif
varying float vH, vS, vCut, vBurn, vDist, vUp;
varying vec4 vSlow;
varying float vCs;
varying vec3 vCb, vCc; // the currents (seafar.js)
uniform vec3 uEyeUp, uOff, uSun, uTa, uTb, uMoon;
uniform vec2 uBs;
uniform mat3 uTurn;
uniform float uTime, uSeaNear;
uniform vec3 uUwC; // what deep water sends back
uniform sampler2D tLace; // lace, bubbles, soft noise, net of light
${LIGHT_GLSL}
${NOISE_GLSL}
${WEATHER_GLSL}
${SEA_GLSL}
${LAMP_GLSL}
${WAVES}
${WAKE_GLSL}
${SURF}
${WAKE_F}
${SEAFAR_GLSL}
${LENS_GLSL}
void main(){
  if(vCut>0.02 && vBurn<1.5) discard;
  if(uLx>0.5){
    float a=lensAt(gl_FragCoord.xy*uLr);
#ifdef BELOW
    if(a>0.0) discard;
#else
    if(a<0.0) discard;
#endif
  }
  ${LOG_F}
  vec3 up=normalize(vP+uEyeUp), V=-normalize(vDir), P=vP+uOff;
  float gnd=vH*1000.0, dep=-gnd, x=-vS*1000.0, dist=vDist;
  // which way the land lies, from how the distance to it changes across the picture
  vec2 qx=dFdx(vQ), qy=dFdy(vQ), land;
  {
    float sx=dFdx(vS), sy=dFdy(vS), dt=qx.x*qy.y-qx.y*qy.x;
    land=vec2(sx*qy.y-sy*qx.y,sy*qx.x-sx*qy.x)/(abs(dt)>1e-20 ? dt : 1e-20);
    land/=max(length(land),1e-6);
  }
  // ---- the surface
  float big=smoothstep(1.0,16.0,dep), eta=0.0, foam=0.0, brk=0.0, foamW=0.0, set=0.7;
  vec2 sl=vec2(0.0), ripple=vec2(0.0);
  float var=0.0012;
  {
    float r1=1.0-smoothstep(6.0,30.0,dist), r2=1.0-smoothstep(1.5,9.0,dist), k=mix(0.25,1.0,big), gust=dist<90.0 ? mix(0.55+0.9*vno(P*0.55+vec3(0.0,uTime*0.01,0.0)),1.0,smoothstep(30.0,90.0,dist)) : 1.0;
    // each layer only as far as its waves are more than a shimmer; beyond that they are roughness alone
    float w0=1.0-smoothstep(70.0,120.0,dist), w1=1.0-smoothstep(22.0,40.0,dist), w2=1.0-smoothstep(5.0,12.0,dist);
    var+=0.0029*big*(1.0-w0)+0.0052*big*(1.0-w1)+0.0200*gust*gust*k*(1.0-w2);
    if(big>0.0 && w0>0.0){
      vec4 b0=wv(tWb,0,vQ);
      vec2 s0=(b0.xy*2.0-1.0039)*uWtilt.x;
      sl+=s0*big*w0;
      var+=max(b0.z*uWtilt.x*uWtilt.x-dot(s0,s0),0.0)*big*w0;
      foamW+=b0.w*0.9*r1;
    }
    if(big>0.0 && w1>0.0){
      vec4 b1=wv(tWb,1,vQ);
      vec2 s1=(b1.xy*2.0-1.0039)*uWtilt.y;
      sl+=s1*big*w1;
      var+=max(b1.z*uWtilt.y*uWtilt.y-dot(s1,s1),0.0)*big*w1;
      foamW+=b1.w*0.75*r1;
    }
    if(w2>0.0){
      vec4 b2=wv(tWb,2,vQ);
      ripple=(b2.xy*2.0-1.0039)*uWtilt.z;
      vec2 s2=ripple*gust;
      sl+=s2*k*w2;
      var+=max(b2.z*uWtilt.z*uWtilt.z*gust*gust-dot(s2,s2),0.0)*k*w2;
      foamW+=b2.w*0.45*r2;
    }
    foamW*=big*smoothstep(0.75,1.25,gust);
  }
  float surfK=1.0-smoothstep(25.0,60.0,dist), wash=0.0;
  if(dep<17.0 && dist<60.0){
    set=sfSet(P,uTime);
    float al=sfAl(P), ph=sfPh(x,al,uTime), b2;
    float e0=sfH(x,dep,ph,set,brk), e1=sfH(x+3.0,dep,sfPh(x+3.0,al,uTime),set,b2);
    eta=e0;
    sl-=land*(e1-e0)/3.0*surfK*step(0.0,dep);
    float q=fract(ph), trail=exp(-q*4.2)*(1.0-smoothstep(0.94,1.0,q))+0.42*exp(-q*1.5), ph0=sfPh(0.0,al,uTime), run=sfRun(ph0,set)+0.55*(texture(tLace,vQ*21.0).b-0.5);
    eta=mix(run,eta,smoothstep(0.0,2.4,dep));
    foam=brk*trail*1.35*(0.50+0.75*texture(tLace,vQ*3.1).b);
    float up_=1.0-smoothstep(0.30,0.52,fract(ph0));
    wash=(1.0-smoothstep(0.0,0.30+0.5*up_,eta-gnd))*(0.35+0.75*up_)*(1.0-smoothstep(0.3,1.6,dep));      // white along its edge, more while it climbs
    foam=max(foam,wash);
    foam=max(foam,(1.0-smoothstep(0.0,2.6,dep))*(1.0-smoothstep(40.0,130.0,x))*(0.30+0.34*exp(-fract(ph0)*2.0))*set);
    foam*=mix(0.55,1.0,surfK);
  }
  float rough_=0.0, torn=0.0; // torn: how much of the foam is what the ship and its weapons whipped up
  { // what the ship and its weapons have done to it (wake.js)
    float wm=wkMask(vQ)*big;
    if(wm>0.0){
      vec4 k=texture(tWk,vQ*uWk.z);
      sl+=k.yz*wm*min(1.0,1.6/max(length(k.yz),1e-3));
      foamW=max(foamW,k.w*wm*(0.62+0.7*texture(tLace,vQ*2.3).b));
      eta+=k.x*wm;
    }
    float fo=0.0;
    wkFine(vQ,P,dist,sl,fo,rough_);
    torn=max(fo*big,wm>0.0 ? texture(tWk,vQ*uWk.z).w*wm : 0.0);
    foamW=max(foamW,fo*big);
    var+=rough_*0.35;
  }
  float th=eta-gnd, w=0.0, wet=0.0; // th: water over the ground, m
  vec2 s;
  w=inWin(vQ,s);
  if(w>0.0){
    vec4 t=texture(tSw,s);
    const vec2 e=vec2(${(1 / NS).toFixed(8)},0.0);
    vec4 l=texture(tSw,s-e.xy), r=texture(tSw,s+e.xy), d=texture(tSw,s-e.yx), u=texture(tSw,s+e.yx);
    vec2 g=vec2(r.x-l.x,u.x-d.x)/${(2 * CELL).toFixed(1)};
    g*=smoothstep(0.03,0.2,min(min(l.y,r.y),min(d.y,u.y)))*min(1.0,0.9/max(length(g),1e-3));
    sl=mix(sl,g+ripple*mix(0.35,1.0,smoothstep(0.1,2.0,t.y)),w*(1.0-big));
    th=mix(th,t.y-0.03*(0.4+1.4*texture(tLace,vQ*60.0).b),w);
    foam=mix(foam,t.z,w*(1.0-big));
    wet=t.w*w;
  }
  if(th<=0.0) discard;
  float tsF=0.0;
  if(uSeaOn>0.5){
    vec2 uv=vec2(atan(up.y,up.x)/6.2831853+0.5,asin(clamp(up.z,-1.0,1.0))/3.14159265+0.5);
    tsF=clamp(texture(tSea,uv).b*1.2,0.0,1.0);
    foam=max(foam,tsF*0.9);
  }
  float L=length(sl);
  sl*=min(1.0,1.2/max(L,1e-3));
  Swell sw=swellOn(up,dist,uTime,smoothstep(5.0,40.0,dist)*big,vCb,vCc);
  var=mix(var,var*sw.rough,smoothstep(1.5,12.0,dist)*big);
  vec3 n=normalize(up-(uTa*sl.x+uTb*sl.y)+sw.tilt);
#ifdef BELOW
  if(vSkirt>0.001) discard;
  { // seen from under water: the whole sky squeezed into a round window overhead, and round it the dark deep mirrored
    vec3 I=-V;
    float cu=clamp(dot(I,n),0.0,1.0), s2=1.7769*(1.0-cu*cu), sh=dot(up,uSun), dy=smoothstep(-0.12,0.22,sh);
    vec3 sLb=sunAt(vP+uEyeUp,uSun), sC=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,sh))*sLb, deepS=uUwC*(sC*max(sh,0.0)*1.6+vec3(0.10,0.14,0.22)*dy), c=deepS*0.9;
    if(s2<1.0){
      float ct=sqrt(1.0-s2), F=0.02+0.98*pow(1.0-ct,5.0);
      vec3 T=normalize(I*1.333-n*(1.333*cu-ct));
      vec3 sk=skyOf(vec3(0.0,max(dot(T,up),0.0),0.0),sh,dot(T,uSun))*dy;
      sk+=sC*(pow(max(dot(T,uSun),0.0),900.0)*26.0+pow(max(dot(T,uSun),0.0),60.0)*1.4);
      c=mix(sk*0.95,deepS*0.9,F);
    }
    float fo=clamp(max(foam,foamW),0.0,1.0), pt=texture(tLace,vQ*23.0).r*0.6+texture(tLace,vQ*61.0+0.3).r*0.4, cv=smoothstep(1.0-fo,1.35-fo,pt+0.12)*smoothstep(0.0,0.1,fo);
    c=mix(c,(sC*max(sh,0.0)*0.55+vec3(0.10,0.14,0.22)*dy)*vec3(0.75,0.95,0.98),cv*0.85);
    if(!(dot(c,vec3(1.0))<1.0e4)) c=vec3(0.0);
    gl_FragColor=vec4(c,1.0);
    return;
  }
#endif
  float mu=dot(n,V);
  if(mu<0.04){ n=normalize(n+V*(0.04-mu)); mu=0.04; }
  // ---- light
  float sunH=dot(up,uSun), sunUp=max(sunH,0.0), day=smoothstep(-0.12,0.22,sunH);
  vec3 sL=sunAt(vP+uEyeUp,uSun);
  float sA=dot(sL,vec3(0.3334)), cs=1.0;
  day*=min(sA,1.3);
  if(sunH>-0.02) cs=vCs>=0.0 ? vCs : cloudShade(up,uSun,vSlow);
  vec3 sunCol=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,sunH))*sL, amb=vec3(0.10,0.14,0.22)*day, lit=sunCol*sunUp*1.9*cs+amb;
  // ---- down to the sand, along a bent ray
  float path=th*(1.0/max(sqrt(1.0-(1.0-mu*mu)*0.5625),0.35)+0.7), murk=0.0;
  float ny=0.0;
  if(abs(up.x-0.20965)<0.006 && abs(up.z-0.6525)<0.006){
    float e=length(up-normalize(vec3(0.20965,-0.72876,0.65237)));
    ny=(1.0-smoothstep(0.004,0.0056,e))*smoothstep(0.6506,0.6516,up.z);
  }
  // the harbour and the rivers of New York are not a tropical lagoon
  float warm=1.0-smoothstep(0.42,0.66,abs(up.z)), cold=smoothstep(0.80,0.90,abs(up.z));
  vec3 sand=mix(mix(vec3(0.40,0.32,0.21),vec3(0.60,0.52,0.40),warm),vec3(0.15,0.15,0.14),cold);
  sand=mix(sand,vec3(0.075,0.070,0.045),ny);
  vec3 ab=mix(mix(vec3(0.24,0.085,0.085),vec3(0.18,0.034,0.028),warm),vec3(0.20,0.13,0.20),ny), scat=mix(mix(vec3(0.012,0.050,0.056),vec3(0.008,0.090,0.105),warm),vec3(0.030,0.042,0.022),ny), deepC=mix(deepHue(sw.green),vec3(0.016,0.028,0.022),ny);
  vec3 water=mix(scat,deepC,1.0-exp(-max(dep,th)*0.045));
  vec3 bed=sand;
  if(th<26.0 && dist<14.0){
    vec2 q=vQ-(uTa_uTb_(V)/max(mu,0.35))*th*0.00075;
    float dk=1.0-smoothstep(3.0,14.0,dist);
    vec4 a=texture(tLace,q*7.0), c1=texture(tLace,q*31.0+uTime*vec2(0.017,0.011)+sl*0.03), c2=texture(tLace,q*39.0-uTime*vec2(0.013,0.019)+0.37);
    bed*=mix(1.0,(0.80+0.40*a.b)*(1.0-0.12*sin(dot(q,land)*1000.0/2.1+a.b*9.0)*smoothstep(0.6,2.0,th)*(1.0-smoothstep(0.5,2.0,dist))),dk);
    bed*=mix(vec3(1.0),vec3(0.20,0.24,0.20),smoothstep(0.55,0.75,texture(tLace,q*1.7+0.2).b)*smoothstep(2.0,6.0,th)*0.7);   // weed and rock lying on it
    float cau=min(c1.a,c2.a)*3.2+(c1.a+c2.a)*0.25;
    bed*=mix(1.0,0.86+cau*0.62,smoothstep(0.1,1.2,th)*(1.0-smoothstep(3.0,14.0,th))*dk*smoothstep(0.05,0.4,sunH)*cs);
  }
  vec3 tr=exp(-ab*path);
  float milk=clamp(foam*0.35+brk*0.10,0.0,0.45)*(1.0-smoothstep(6.0,16.0,dep));
  vec3 col=bed*lit*tr+water*lit*1.15*(1.0-exp(-path*0.17));
  col=mix(col,mix(sand,vec3(0.55,0.66,0.62),0.6)*lit*0.75,milk*(1.0-exp(-path*0.8)));   // stirred up
  // light through the thin top of a wave
  float back=pow(max(dot(-V,normalize(uSun-up*(sunH+0.12))),0.0),3.0);
  col+=vec3(0.016,0.125,0.105)*sunCol*cs*smoothstep(-0.03,0.12,sunH)*clamp(vUp,0.0,5.0)*(1.0-smoothstep(12.0,40.0,dist))*(0.10+0.55*back)*smoothstep(0.02,0.25,L)*mix(1.0,0.5,ny);
  // ---- the sky in it
  float rough=sqrt(var), fr=0.02+0.98*pow(1.0-mu,5.0);
  fr*=mix(1.0,0.62,smoothstep(0.02,0.16,rough))*smoothstep(0.0,0.12,th);
  vec3 r=reflect(-V,n);
  float ry=abs(dot(r,up))+rough*0.35;
  vec3 sky=skyOf(vec3(0.0,ry,0.0),sunH,dot(normalize(r),uSun))*day*mix(1.0,0.72,1.0-cs);
  col=mix(col,sky*0.86,clamp(fr,0.0,1.0));
  // the sun in it
  if(sunH>-0.02){
    col+=sunCol*cs*sunIn(n,V,uSun,mu,var)*smoothstep(-0.02,0.05,sunH)*smoothstep(0.02,0.3,th);
  }
  // moon and stars
  {
    vec3 mh=normalize(uMoon+V);
    float nt=1.0-day;
    ${NIGHT_OLD ? '' : 'col+=nt*vec3(0.62,0.76,1.0)*(0.0022+0.010*pow(1.0-max(dot(n,V),0.0),3.0));'} // the sky in it: enough to make out the waves (terrain_shader.js)
    col+=nt*(vec3(0.0012,0.0018,0.0030)+vec3(0.62,0.76,1.0)*step(0.0,dot(up,uMoon))*(pow(max(dot(n,mh),0.0),90.0)*0.07+foam*0.030));
  }
  // ---- foam, in lace that thins as it dies
  foam=clamp(max(foam,foamW),0.0,1.0);
  float cov=0.0;
  if(foam>0.01){
    vec2 dr=land*uTime*0.0004;
    vec4 l1=texture(tLace,vQ*11.0+dr), l2=texture(tLace,vQ*37.0+dr*2.0+0.3);
    float pat=mix(l1.r*0.62+l2.r*0.30+l1.g*0.12,0.5,smoothstep(4.0,16.0,dist)), d=foam*1.12;
    if(torn>0.02){ // whipped up: finer, streaked, and in no even net
      vec4 l3=texture(tLace,vQ*83.0+l1.b*0.4+dr*3.0);
      pat=mix(pat,l2.r*0.34+l3.r*0.30+l1.b*0.42+l3.g*0.10,min(torn*2.5,0.92));
    }
    cov=smoothstep(1.02-d,1.22-d+0.25*d,pat+0.10)*smoothstep(0.0,0.10,d);
    vec3 fc=vec3(0.76,0.79,0.80)*(sunCol*cs*(max(dot(n,uSun),0.0)*1.35+0.45*sunUp)+amb*1.6)*(0.80+0.22*l2.g+0.12*l1.r);
    col=mix(col,fc,cov*0.94);
  }
  if(uLpC[0].b>0.0 || uLpC[1].b>0.0 || uLpC[2].b>0.0) col+=vec3(0.05,0.07,0.09)*lamps(uTurn*(-V*dist*uBs.x),uTurn*n);
  if(!(dot(col,vec3(1.0))<1.0e4)) col=vec3(0.0);
  gl_FragColor=vec4(col,uSeaNear*max(smoothstep(0.0,0.45,th),cov)); }`;

/* ---- the solver. The state: water depth, flow both ways (m, m^2/s), how hard it is breaking. Beside it: foam, how wet
   the sand is. SOLVE is SH.swe of the Shoreline Systems app: second-order HLL fluxes over a bed of any shape */
const HEAD = `precision highp float; precision highp sampler2D; precision highp sampler3D;
#define G 9.81
#define NN ${NS}
#define DX ${CELL.toFixed(1)}
uniform highp sampler2D uB; // ground height (m), distance to the shore (km, + on land), -, -
uniform vec3 uP; uniform vec3 uTa, uTb; uniform float uTime;
${NOISE_GLSL}
${SURF}
// what the waves of the shore do at a cell: level (m), and how fast they push towards the land
float outer(ivec2 c, float dep, float x, out float vel){
  vec2 q=(vec2(c)+0.5-float(NN)*0.5)*DX*0.001;
  vec3 P=uP+uTa*q.x+uTb*q.y;
  float b, e=sfH(x,dep,sfPh(x,sfAl(P),uTime),sfSet(P,uTime),b);
  vel=e*sqrt(G/max(dep,0.5));
  return e;
}
vec2 toLand(ivec2 c){
  ivec2 a=clamp(c,ivec2(1),ivec2(NN-2));
  vec2 g=vec2(texelFetch(uB,a+ivec2(1,0),0).g-texelFetch(uB,a-ivec2(1,0),0).g,texelFetch(uB,a+ivec2(0,1),0).g-texelFetch(uB,a-ivec2(0,1),0).g);
  return g/max(length(g),1e-6);
}
`;

const START = `${HEAD}
uniform highp sampler2D uS; uniform sampler2D uF; uniform ivec2 uMove; uniform float uKeep;
layout(location=0) out vec4 o; layout(location=1) out vec4 f;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy), s=c+uMove;
  vec4 b=texelFetch(uB,c,0);
  if(uKeep>0.5 && all(greaterThanEqual(s,ivec2(0))) && all(lessThan(s,ivec2(NN)))){ o=texelFetch(uS,s,0); f=texelFetch(uF,s,0); return; }
  float v, dep=-b.r, e=dep>0.0 ? outer(c,dep,-b.g*1000.0,v) : 0.0, h=max(0.0,dep+e);
  if(dep<=0.0) v=0.0;
  o=vec4(h,toLand(c)*v*h,0.0);
  f=vec4(0.0,b.r<1.6 ? 1.0 : 0.0,0.0,0.0); }`;

const SOLVE = `${HEAD}
uniform highp sampler2D uS; uniform sampler2D uF;
layout(location=0) out vec4 o; layout(location=1) out vec4 fo;
struct P{ float e,u,v,h; };
P at(ivec2 c){
  c=clamp(c,ivec2(0),ivec2(NN-1));
  vec4 s=texelFetch(uS,c,0);
  float h=s.x, q=2.0*h/(h*h+max(h*h,1e-4)), b=texelFetch(uB,c,0).r;
  P p; p.h=h; p.u=clamp(s.y*q,-22.0,22.0); p.v=clamp(s.z*q,-22.0,22.0); p.e=h+b; return p;
}
float mm(float a, float b){ return a*b<=0.0 ? 0.0 : (abs(a)<abs(b) ? a : b); }
P sl(P a, P b, P c){
  P r;
  float k=b.h<0.05 ? 0.0 : 0.5;
  r.e=k*mm(b.e-a.e,c.e-b.e);
  r.u=k*mm(b.u-a.u,c.u-b.u);
  r.v=k*mm(b.v-a.v,c.v-b.v);
  r.h=k*mm(b.h-a.h,c.h-b.h);
  return r;
}
P ad(P a, P s, float k){ a.e+=s.e*k; a.u+=s.u*k; a.v+=s.v*k; a.h=max(0.0,a.h+s.h*k); return a; }
vec3 hll(P l, P r, out float hl, out float hr){
  float bl=l.e-l.h, br=r.e-r.h, b=max(bl,br);
  hl=max(0.0,l.e-b); hr=max(0.0,r.e-b);
  if(hl<1e-4 && hr<1e-4) return vec3(0.0);
  float cl=sqrt(G*hl), cr=sqrt(G*hr), a=min(l.u-cl,r.u-cr), z=max(l.u+cl,r.u+cr);
  if(hl<1e-4){ a=r.u-2.0*cr; z=r.u+cr; }
  if(hr<1e-4){ a=l.u-cl; z=l.u+2.0*cl; }
  vec3 ul=vec3(hl,hl*l.u,hl*l.v), ur=vec3(hr,hr*r.u,hr*r.v), fl=vec3(ul.y,ul.y*l.u+0.5*G*hl*hl,ul.y*l.v), fr=vec3(ur.y,ur.y*r.u+0.5*G*hr*hr,ur.y*r.v);
  if(a>=0.0) return fl;
  if(z<=0.0) return fr;
  return (z*fl-a*fr+a*z*(ur-ul))/(z-a);
}
P sw(P a){ float t=a.u; a.u=a.v; a.v=t; return a; }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  const float DT=${STEP.toFixed(5)}, r=DT/DX;
  vec4 s=texelFetch(uS,c,0), bd=texelFetch(uB,c,0);
  P m=at(c), z1=at(c+ivec2(0,-1)), z2=at(c+ivec2(0,1)), x1=at(c+ivec2(-1,0)), x2=at(c+ivec2(1,0));
  vec3 U=vec3(m.h,m.h*m.u,m.h*m.v), d=vec3(0.0);
  float hl, hr;
  if(m.h+z1.h+z2.h+x1.h+x2.h>1e-4){
    { P a=sl(z1,m,z2), b=sl(at(c+ivec2(0,-2)),z1,m), e=sl(m,z2,at(c+ivec2(0,2))), mL=ad(m,a,-1.0), mR=ad(m,a,1.0);
      vec3 f1=hll(sw(ad(z1,b,1.0)),sw(mL),hl,hr);
      d+=vec3(f1.x,f1.z,f1.y+0.5*G*(mL.h*mL.h-hr*hr));
      vec3 f2=hll(sw(mR),sw(ad(z2,e,-1.0)),hl,hr);
      d-=vec3(f2.x,f2.z,f2.y+0.5*G*(mR.h*mR.h-hl*hl));
      d.z+=G*0.5*(mL.h+mR.h)*((mL.e-mL.h)-(mR.e-mR.h)); }
    { P a=sl(x1,m,x2), b=sl(at(c+ivec2(-2,0)),x1,m), e=sl(m,x2,at(c+ivec2(2,0))), mL=ad(m,a,-1.0), mR=ad(m,a,1.0);
      vec3 f1=hll(ad(x1,b,1.0),mL,hl,hr);
      d+=vec3(f1.x,f1.y+0.5*G*(mL.h*mL.h-hr*hr),f1.z);
      vec3 f2=hll(mR,ad(x2,e,-1.0),hl,hr);
      d-=vec3(f2.x,f2.y+0.5*G*(mR.h*mR.h-hl*hl),f2.z);
      d.y+=G*0.5*(mL.h+mR.h)*((mL.e-mL.h)-(mR.e-mR.h)); }
    U+=r*d;
  }
  float h=max(U.x,0.0);
  vec2 v=h>0.01 ? U.yz/h : vec2(0.0);
  float sp=length(v);
  v/=1.0+DT*G*0.0009*sp/pow(max(h,0.05),1.3333);
  v*=min(1.0,16.0/max(sp,1e-3));
  float squeeze=-((z2.v-z1.v)+(x2.u-x1.u))/(2.0*DX), steep=length(vec2(x2.h>0.1 && x1.h>0.1 ? x2.e-x1.e : 0.0,z2.h>0.1 && z1.h>0.1 ? z2.e-z1.e : 0.0))/(2.0*DX);
  float k=smoothstep(0.16,0.55,squeeze)*smoothstep(0.08,0.5,h)+smoothstep(0.10,0.24,steep)*smoothstep(0.2,1.0,h);
  k=max(min(k,1.0),s.w*exp(-DT*1.6));
  h=max(0.0,h-DT*0.010*smoothstep(0.0,0.6,bd.r)*(1.0-smoothstep(0.05,0.25,h)));                // the sand drinks the last of it
  // round the edge, and out where it is deep, the sea outside has its say
  vec2 e2=vec2(min(c,NN-1-c));
  float edge=min(e2.x,e2.y), a=max(1.0-smoothstep(0.0,18.0,edge),smoothstep(5.5,9.0,-bd.r));
  if(a>0.0 && bd.r<-0.5){
    float vl, e=outer(c,-bd.r,-bd.g*1000.0,vl), w=1.0-exp(-DT*7.0*a*a);
    h=mix(h,max(0.0,e-bd.r),w);
    v=mix(v,toLand(c)*vl,w);
    k*=1.0-w;
  }
  if(!(h<60.0)){ h=max(0.0,-bd.r); v=vec2(0.0); k=0.0; }
  if(h<2e-3) v=vec2(0.0);
  o=vec4(h,v*h,k);
  // foam goes with the water; thin water leaves it on the sand. The sand dries slowly
  vec2 q=(gl_FragCoord.xy-v*DT/DX)/float(NN);
  vec4 f=texture(uF,q);
  float wh=smoothstep(0.02,0.10,h);
  f.r=max(f.r*exp(-DT*mix(0.30,0.16,smoothstep(1.0,0.2,h))),k*1.05*wh);
  f.r=max(f.r,wh*(1.0-smoothstep(0.10,0.35,h))*smoothstep(0.8,3.0,sp)*0.85);                     // the lip of a wash that is running
  f.r*=smoothstep(0.0,0.05,h);
  f.g=max(f.g*exp(-DT*0.035),smoothstep(0.0,0.04,h));
  fo=vec4(f.rg,0.0,1.0); }`;

/** what is drawn: the level, the depth, foam and wetness, between the last two states */
const SHOW = `${HEAD}
uniform highp sampler2D uS, uS0; uniform sampler2D uF, uF0; uniform float uMix; out vec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  float b=texelFetch(uB,c,0).r, h=mix(texelFetch(uS0,c,0).r,texelFetch(uS,c,0).r,uMix);
  vec2 f=mix(texelFetch(uF0,c,0).rg,texelFetch(uF,c,0).rg,uMix);
  if(h<0.02){ // dry: its level carries on from the water beside it, so that the edge is drawn straight and not in steps
    float s=0.0, n=0.0;
    for(int i=0;i<4;i++){
      ivec2 q=clamp(c+ivec2(i==0 ? 1 : i==1 ? -1 : 0,i==2 ? 1 : i==3 ? -1 : 0),ivec2(0),ivec2(NN-1));
      float z=texelFetch(uS,q,0).r;
      if(z>0.02){
        s+=z+texelFetch(uB,q,0).r;
        n+=1.0;
      }
    }
    if(n>0.0){ h=min(s/n-b,0.0); o=vec4(b+h,h,f); return; }
    h=-0.3;
  }
  o=vec4(b+h,h,f); }`;

/** lace, small bubbles, soft noise, and the net of light on a sea floor: SH.texA of the Shoreline Systems app */
const LACE = `precision highp float; out vec4 o;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec2 wor(vec2 p, float n, float s){
  vec2 i=floor(p), f=fract(p);
  float a=9.0, b=9.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y), q=mod(i+g,n);
    vec2 r=g+0.12+0.76*h22(q+s)-f;
    float d=dot(r,r);
    if(d<a){
      b=a;
      a=d;
    } else if(d<b) b=d;
  }
  return sqrt(vec2(a,b));
}
float pn(vec2 p, float n){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h12(mod(i,n)),h12(mod(i+vec2(1,0),n)),f.x),mix(h12(mod(i+vec2(0,1),n)),h12(mod(i+vec2(1,1),n)),f.x),f.y);
}
float fb(vec2 u, float n){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*pn(u*n,n); n*=2.0; a*=0.5; } return s/0.97; }
void main(){
  vec2 u=gl_FragCoord.xy/512.0, wp=u+0.035*(vec2(fb(u,4.0),fb(u+0.37,4.0))-0.5)*2.0, a=wor(wp*7.0,7.0,1.0), b=wor(wp*17.0,17.0,5.0), c=wor(u*46.0,46.0,9.0), d=wor(u*92.0,92.0,3.0);
  float w1=1.0-smoothstep(0.0,0.42,a.y-a.x), w2=1.0-smoothstep(0.0,0.40,b.y-b.x), n=fb(u,6.0), lace=max(w1*0.95,w2*0.72)*(0.62+0.6*n)+0.14*n;
  float bub=(1.0-smoothstep(0.12,0.5,c.x))*0.6+(1.0-smoothstep(0.1,0.45,d.x))*0.5;
  vec2 cw=u+0.05*(vec2(fb(u+0.11,5.0),fb(u+0.63,5.0))-0.5)*2.0, k=wor(cw*8.0,8.0,21.0);
  o=vec4(clamp(lace,0.0,1.0),clamp(bub,0.0,1.0),n,pow(1.0-smoothstep(0.0,0.55,k.y-k.x),2.4)); }`;

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  scene = new THREE.Scene(),
  cam = new THREE.Camera();
quad.frustumCulled = false;
scene.add(quad);

const pass = (fragmentShader, uniforms) =>
  new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader,
  });

const v = value => ({ value });

/** the sea near by of world B, or nothing for a world that has none to begin with */
export function makeSurf(B) {
  if (WATER_OLD || B.name !== 'earth') return null;
  const g = B.ground,
    GU = g.U,
    A = new V3(1, 0, 0), // the middle of the flat map that the waves are laid out on
    Ta = v(new V3(0, 1, 0)),
    Tb = v(new V3(0, 0, 1)),
    films = [],
    U = {
      ...B.Sea.U,
      ...LU,
      tNz,
      tNoise: GU.tNoise,
      tCloudMap: GU.tCloudMap,
      ...Object.fromEntries(
        [
          'uWx',
          'uWy',
          'uWz',
          'uWn',
          'uWt',
          'uWmax',
          'uCov',
          'uSun',
          'uMoon',
          'uTurn',
          'uOff',
          'uEyeUp',
          'uTime',
          'uBs',
          'uSeaNear',
          'uLpP',
          'uLpC',
          'uLit',
          'uRed',
          'uOcc',
        ].map(k => [k, GU[k]]),
      ),
      uTa: Ta,
      uTb: Tb,
      uSo: v(new THREE.Vector2()),
      uCell: v(1),
      tWa: v(null),
      tWb: v(null),
      uWmove: v(new V3()),
      uWtilt: v(new V3()),
      uWf: v(LAYERS.map(l => new THREE.Vector4(0, 1, 0, 1000 / l.L))),
      tLace: v(null),
      tSw: v(null),
      uUwC: v(new V3(0.012, 0.13, 0.2)),
      uSw: v(new THREE.Vector4(0, 0, 1, 0)),
    },
    material = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: VERT,
      fragmentShader: FRAG.replace('uTa_uTb_(V)', 'vec2(dot(V,uTa),dot(V,uTb))'),
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, // what is there keeps its own glow (the ground's shader puts that in alpha)
      blendDstAlpha: THREE.OneFactor,
    });
  const wake = makeWake();
  Object.assign(U, wake.U);
  /** the same from under water, where only its underside shows */
  const below = material.clone();
  below.uniforms = U;
  below.fragmentShader = '#define BELOW\n' + material.fragmentShader;
  below.vertexShader = '#define BELOW\n' + material.vertexShader;
  below.side = THREE.BackSide;
  let asked = false,
    sub = 0, // how deep the camera is, m
    idle = 0,
    near = 0,
    W = null, // the window
    broken = false;
  const small = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  small.needsUpdate = true;
  U.tSw.value = small;

  const lay = d => {
    A.copy(d);
    Ta.value.set(0, 0, 1).cross(A).normalize();
    Tb.value.crossVectors(A, Ta.value);
    if (W) W.on = false;
    wake.clear();
  };
  /** where a patch lies on that map: km, exact */
  const spot = (c, out) => out.set(c.dot(Ta.value), c.dot(Tb.value));

  let lace = null,
    sending = null, // the one on its way, and how many of its layers are over
    sent = 0,
    made = null; // the film's two pictures, while they are being put on the graphics chip
  /** one of them a frame, then the lace: all in one frame was a stutter the first time the sea came near */
  function pictures(r) {
    if (!made) {
      for (const f of films) {
        U.uWmove.value.setComponent(f.c, f.move);
        U.uWtilt.value.setComponent(f.c, f.tilt);
      }
      made = [];
      lace = new THREE.WebGLRenderTarget(512, 512, {
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: MOBILE ? 2 : 4,
      });
      lace.scissorTest = true;
      lace.done = 0;
      lace.by = pass(LACE, {});
      quad.material = lace.by;
      r.compile(scene, cam); // it is built while the film goes over
    }
    if (sending) {
      if (!Budget.take('sea')) return;
      // twelve of its pictures a frame: all of them are 6 MB (v115)
      for (let i = 0; i < 12 && sent < FRAMES * 3; i++) sending.addLayerUpdate(sent++);
      sending.needsUpdate = true;
      r.initTexture(sending);
      if (sent < FRAMES * 3) return;
      sending.image.data = null; // the graphics chip has it now
      made.push(sending);
      sending = null;
      return;
    }
    if (made.length < 2) {
      const k = made.length ? 'b' : 'a',
        d = new Uint8Array(N * N * 4 * FRAMES * 3);
      for (const f of films) d.set(f[k], f.c * f[k].length);
      const t = new THREE.DataArrayTexture(d, N, N, FRAMES * 3);
      t.format = THREE.RGBAFormat;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.anisotropy = MOBILE ? 1 : 4;
      t.generateMipmaps = true;
      sending = t;
      sent = 0;
      return;
    }
    // the lace, a strip a frame: it is a lot of arithmetic
    const was = r.getRenderTarget(),
      auto = r.autoClear;
    r.autoClear = false;
    lace.scissor.set(0, lace.done * 64, 512, 64);
    quad.material = lace.by;
    r.setRenderTarget(lace);
    r.render(scene, cam);
    r.setRenderTarget(was);
    r.autoClear = auto;
    if (++lace.done < 8) return;
    lace.scissorTest = false;
    lace.by.dispose();
    U.tLace.value = lace.texture;
    [U.tWa.value, U.tWb.value] = made; // from here on the sea is drawn
    made = lace = null;
    films.length = 0;
  }

  /* ---------- the window ---------- */
  function build() {
    const t = (type, filter, count = 1) =>
      new THREE.WebGLRenderTarget(NS, NS, {
        count,
        type,
        minFilter: filter,
        magFilter: filter,
        depthBuffer: false,
        generateMipmaps: false,
      });
    const state = () => {
      const q = t(THREE.FloatType, THREE.NearestFilter, 2);
      q.textures[1].type = THREE.HalfFloatType;
      q.textures[1].minFilter = q.textures[1].magFilter = THREE.LinearFilter;
      return q;
    };
    const bed = () => {
      const x = new THREE.DataTexture(new Float32Array(NS * NS * 4), NS, NS, THREE.RGBAFormat, THREE.FloatType);
      x.needsUpdate = true;
      return x;
    };
    const common = { uB: v(null), uP: v(new V3()), uTa: Ta, uTb: Tb, uTime: GU.uTime, tNz };
    W = {
      S: [state(), state()],
      cur: 0,
      out: t(THREE.HalfFloatType, THREE.LinearFilter),
      bed: bed(),
      c: new THREE.Vector2(1e9, 0), // its middle on the map, km
      common,
      start: pass(START, { ...common, uS: v(null), uF: v(null), uMove: v(new THREE.Vector2()), uKeep: v(0) }),
      solve: pass(SOLVE, { ...common, uS: v(null), uF: v(null) }),
      show: pass(SHOW, { ...common, uS: v(null), uS0: v(null), uF: v(null), uF0: v(null), uMix: v(0) }),
      on: false,
      job: 0,
      acc: 0,
      fade: 0,
      dug: -1,
      ver: -1,
    };
    U.tSw.value = W.out.texture;
  }
  const draw = (r, m, to) => {
    quad.material = m;
    r.setRenderTarget(to);
    r.render(scene, cam);
  };
  const _d = new V3(),
    _t = new THREE.Vector2(),
    _p = new THREE.Vector2();
  /** ask the worker for the ground of a window with its middle at q */
  function survey(q) {
    const id = ++W.job,
      half = (NS * CELL) / 2000,
      r = Math.sqrt(Math.max(1, R * R - q.lengthSq()));
    // the window lies on the flat map, straight under it on the ball
    const spec = {
      N: NS,
      half,
      c: _d.copy(A).multiplyScalar(r).addScaledVector(Ta.value, q.x).addScaledVector(Tb.value, q.y).toArray(),
      t: Ta.value.toArray(),
      b: Tb.value.toArray(),
      cell: 0.008,
      k: 1000,
      deep: 1,
      j0: 0,
      j1: NS,
    };
    W.asking = true;
    W.askVer = B.Deform.version;
    const got = data => {
      if (id !== W.job) return;
      W.asking = false;
      W.next = { data, c: q.clone(), spec };
    };
    if (g.Jobs.on) g.Jobs.run('bed', spec, got, () => (W.asking = false));
    else got(g.bed(spec, 0, NS, new Float32Array(NS * NS * 4)));
  }
  /** what small craft have dug, laid over the ground of the window */
  function dig(data, spec) {
    const F = g.Fields;
    if (!F || !F.list.length) return;
    const c = spec.c,
      s = spec.half / (NS / 2),
      x0 = -(NS - 1) / 2;
    for (const h of F.spots) {
      const m = [h.x * R - c[0], h.y * R - c[1], h.z * R - c[2]],
        dot = t => m[0] * t[0] + m[1] * t[1] + m[2] * t[2],
        u = dot(spec.t) / s - x0,
        w = dot(spec.b) / s - x0,
        rr = Math.ceil((h.r * 2.6) / s) + 2;
      for (let j = Math.max(0, Math.floor(w - rr)); j <= Math.min(NS - 1, w + rr); j++)
        for (let i = Math.max(0, Math.floor(u - rr)); i <= Math.min(NS - 1, u + rr); i++) {
          const k = (j * NS + i) * 4;
          if (data[k + 2] === 7) continue; // done for another hole already
          _d.set(
            c[0] + spec.t[0] * (i + x0) * s + spec.b[0] * (j + x0) * s,
            c[1] + spec.t[1] * (i + x0) * s + spec.b[1] * (j + x0) * s,
            c[2] + spec.t[2] * (i + x0) * s + spec.b[2] * (j + x0) * s,
          ).normalize();
          data[k] += F.moved(_d.x, _d.y, _d.z) * 1000;
          data[k + 2] = 7;
        }
    }
  }
  function window_(dt, r, p, alt, speed) {
    // it lies over the nearest stretch of shore, not right under the ship
    let want = near >= 1 && alt < 1.1 && speed < 0.16;
    const half = (NS * CELL) / 2000;
    if (want) {
      const at = (x, y) =>
          g.shoreAt(
            _d
              .copy(A)
              .multiplyScalar(Math.sqrt(R * R - x * x - y * y))
              .addScaledVector(Ta.value, x)
              .addScaledVector(Tb.value, y)
              .normalize(),
          ),
        d = at(p.x, p.y);
      if (Math.abs(d) > 0.95) want = false;
      else {
        const e = 0.06,
          gx = at(p.x + e, p.y) - at(p.x - e, p.y),
          gy = at(p.x, p.y + e) - at(p.x, p.y - e),
          l = Math.hypot(gx, gy) || 1,
          far = clamp(-d, -0.6, 0.6);
        p = _t.set(p.x + (gx / l) * far, p.y + (gy / l) * far);
      }
    }
    if (!want && !(W && W.fade > 0)) {
      if (W) W.on = false;
      return;
    }
    if (!W) {
      if (!r.extensions.has('EXT_color_buffer_float')) return void (broken = true);
      build();
    }
    if (want && !W.asking && !W.next) {
      const off = Math.max(Math.abs(p.x - W.c.x), Math.abs(p.y - W.c.y)),
        dug = g.Fields ? g.Fields.version : 0;
      if (!W.on || off > half * 0.3 || W.ver !== B.Deform.version) {
        const k = CELL / 1000;
        survey(_p.set(Math.round(p.x / k) * k, Math.round(p.y / k) * k));
      } else if (dug !== W.dug && (W.digT = (W.digT || 0) + dt) > 0.25) {
        W.digT = 0;
        W.next = { data: W.raw.slice(), c: W.c.clone(), spec: W.spec, same: true };
      }
    }
    const was = r.getRenderTarget(),
      auto = r.autoClear;
    r.autoClear = false;
    if (W.next) {
      const n = W.next,
        keep = W.on && W.c.distanceTo(n.c) < half * 1.6;
      W.next = null;
      if (!n.same) {
        W.raw = n.data;
        W.spec = n.spec;
      }
      W.dug = g.Fields ? g.Fields.version : 0;
      const data = n.same ? n.data : n.data.slice();
      dig(data, n.spec);
      let wet = 0;
      for (let k = 0; k < data.length; k += 4) if (data[k] < 0 && data[k + 1] > -0.4) wet++;
      W.any = wet > 60; // is there any shore here at all?
      const move = keep ? [Math.round(((n.c.x - W.c.x) * 1000) / CELL), Math.round(((n.c.y - W.c.y) * 1000) / CELL)] : [0, 0];
      W.bed.image.data.set(data);
      W.bed.needsUpdate = true;
      W.common.uB.value = W.bed;
      W.c.copy(n.c);
      W.common.uP.value.set(n.spec.c[0], n.spec.c[1], n.spec.c[2]);
      {
        const q = W.common.uP.value,
          l = R / q.length();
        q.multiplyScalar(l);
        q.set(((q.x % 64) + 64) % 64, ((q.y % 64) + 64) % 64, ((q.z % 64) + 64) % 64); // as the patches count (uOff)
      }
      if (!n.same && (!keep || move[0] || move[1])) {
        const from = W.S[W.cur],
          to = W.S[1 - W.cur],
          u = W.start.uniforms;
        u.uS.value = from.textures[0];
        u.uF.value = from.textures[1];
        u.uMove.value.set(move[0], move[1]);
        u.uKeep.value = keep ? 1 : 0;
        draw(r, W.start, to);
        W.cur = 1 - W.cur;
        if (!keep) W.fade = 0;
        W.once = true;
      }
      W.ver = W.askVer;
      W.on = true;
    }
    if (W.on && W.any) {
      W.acc = Math.min(W.acc + dt, STEP * 3);
      while (W.acc >= STEP) {
        W.acc -= STEP;
        const u = W.solve.uniforms,
          from = W.S[W.cur];
        u.uS.value = from.textures[0];
        u.uF.value = from.textures[1];
        draw(r, W.solve, W.S[1 - W.cur]);
        W.cur = 1 - W.cur;
        W.once = false;
      }
      const u = W.show.uniforms,
        a = W.S[W.cur],
        b = W.S[W.once ? W.cur : 1 - W.cur];
      u.uS.value = a.textures[0];
      u.uF.value = a.textures[1];
      u.uS0.value = b.textures[0];
      u.uF0.value = b.textures[1];
      u.uMix.value = W.acc / STEP;
      draw(r, W.show, W.out);
    }
    r.setRenderTarget(was);
    r.autoClear = auto;
    W.fade = Math.max(0, Math.min(1, W.fade + (want && W.on && W.any ? dt / 1.2 : -dt / 0.6)));
    U.uSw.value.set(W.c.x, W.c.y, half, W.fade);
  }

  let old = null;
  const _q = new THREE.Vector2();
  const api = {
    material,
    below,
    wake,
    U,
    fx: null,
    /** a place or a direction, own km, on the map the waves are laid out on */
    mapX: p => p.dot(Ta.value),
    mapY: p => p.dot(Tb.value),
    /** how deep the camera is under the sea, m. 0: it is not */
    get deep() {
      return sub;
    },
    /** the waterline is in the picture */
    get cross() {
      return Lens.at === 0;
    },
    both: [material, below],
    get near() {
      return near;
    },
    get window() {
      return W;
    },
    /** what only this patch needs: before it is drawn */
    patch(center, width) {
      spot(center, U.uSo.value);
      U.uCell.value = width;
    },
    /** the solver's shaders, made ahead of time */
    warm(r) {
      if (broken || !U.tWa.value) return;
      if (!W) {
        if (!r.extensions.has('EXT_color_buffer_float')) return void (broken = true);
        build();
      }
      wake.warm(r);
      const was = r.getRenderTarget();
      W.common.uB.value = W.bed;
      for (const m of [W.start, W.solve, W.show]) {
        const s = W.S[0],
          u = m.uniforms;
        u.uS.value = s.textures[0];
        u.uF.value = s.textures[1];
        if (u.uS0) {
          u.uS0.value = s.textures[0];
          u.uF0.value = s.textures[1];
        }
        draw(r, m, m === W.show ? W.out : W.S[1]);
      }
      r.setRenderTarget(was);
    },
    /** ask for the film of the waves, once the worker has nothing more pressing */
    prepare() {
      if (asked) return;
      asked = true;
      for (let c = 0; c < 3; c++) {
        const f = o => films.push(o);
        if (g.Jobs.on) g.Jobs.run('film', c, f, () => (asked = false));
        else import('./swell.js').then(m => f(m.film(c)));
      }
    },
    /** calm: nothing is going on that only the painted sea can show */
    update(dt, r, calm, Ship, sunIn) {
      const e = B.eye,
        l = e.length(),
        alt = l - R;
      if (films.length === 3) pictures(r);
      if (alt < 400 && !asked && ((idle += dt) > 6 || (idle > 1 && g.ready()))) api.prepare(); // the ground comes first
      sub = Lens.at < 0 ? Math.max(0.1, -alt * 1000) : 0;
      const k =
        U.tWa.value && GU.uLand.value && (calm || Lens.at < 1 || (Ship && Ship.sub)) ? 1 - THREE.MathUtils.smoothstep(alt, LOW, HIGH) : 0;
      near += Math.max(-dt * 1.4, Math.min(dt * 1.4, k - near));
      if (B.still) near = k; // tests, and arriving somewhere at once
      GU.uSeaNear.value = near < 0.001 ? 0 : near;
      if (near <= 0) {
        if (W) W.on = false;
        U.uSw.value.w = 0;
        if (alt > 1500) api.fx.clear();
        else if (api.fx.Spume.live || wake.live || wake.rings.length) {
          // a great hit has stirred the whole sea: its column goes on standing, its waves go on running
          api.fx.update(dt, null, sunIn);
          wake.roll(dt);
        }
        return;
      }
      _d.copy(e).divideScalar(l);
      if (_d.dot(A) < 0.9988 || U.uSo.value.x === 1e9) lay(_d); // more than about 300 km from its middle: a new map
      for (let c = 0; c < 3; c++) {
        const f = ((B.state.t / LAYERS[c].T) % 1) * FRAMES,
          i = Math.floor(f),
          w = U.uWf.value[c];
        w.x = i % FRAMES;
        w.y = (i + 1) % FRAMES;
        w.z = f - i;
      }
      _q.set(e.dot(Ta.value), e.dot(Tb.value));
      const sp = old && dt > 0 ? _q.distanceTo(old) / dt : 0;
      old = (old || new THREE.Vector2()).copy(_q);
      if (!broken) window_(dt, r, _q, alt, sp);
      api.fx.update(dt, Ship, sunIn);
      if (!broken) wake.update(dt, r, Ship ? _t.set(api.mapX(Ship.pos), api.mapY(Ship.pos)) : _q);
      {
        // deep water: blue in the warm seas, green in the cold ones
        const warm = 1 - THREE.MathUtils.smoothstep(Math.abs(_d.z), 0.42, 0.7);
        U.uUwC.value.set(0.01, 0.105 + 0.03 * warm, 0.12 + 0.1 * warm);
      }
    },
  };
  lay(A.clone());
  api.fx = makeSeaFx({
    ground: g,
    Surf: api,
    get River() {
      return B.River;
    },
    get eye() {
      return B.eye;
    },
    get sun() {
      return B.sun;
    },
  });
  return api;
}
