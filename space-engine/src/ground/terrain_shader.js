/* What a world's ground looks like: the shader of every patch of it. Sea, ice, burning, cracks, lava, open ground,
   parallax and light are all in this one text, and the pieces of a broken world use the same (GROUND_GLSL,
   destroy.js), so nothing changes its look when it breaks. terrain.js feeds it.
   A world's own numbers never go into the text, only into uniforms: one shader then serves every world of a kind. */
import { ROCK_GLSL, GROUND_POM_GLSL } from './pom.js';
import { LOOK_GLSL } from './landlook.js';
import { WEATHER_GLSL } from '../air/weather.js';
import { LAVA_GLSL } from './lava.js';
import { SEA_GLSL } from './sea.js';
import { SEAFAR_GLSL } from './seafar.js';
import { GLSL as LAND_SHADE } from './landshade.js';
import { SEG } from './height.js';
import { GLSL as LAND_KEPT, TILE_GLSL } from './landcache.js';
import { WATER_OLD, NIGHT_OLD, SHADE_OFF, LANDCACHE_OFF, CONTACT_OFF, CAVES_OFF, PHOTO } from '../engine/settings.js';
import { LIGHT_GLSL } from '../engine/light.js';
import { JAG_GLSL } from '../destroy/jag.js';
import { WAVE_GLSL, WAVE_V } from '../destroy/waves.js';
import { NOISE_GLSL } from '../engine/noise.js';
import { CUT_GLSL } from '../destroy/slice.js';
import { GAS_GLSL, GAS_SWIRL } from './gasfx.js';
import { WN_V, WN_F } from './fields.js';
import { LAMP_GLSL } from '../air/skyfall.js';
import { STORM_GLSL, BOLT_GLSL } from '../air/storms.js';
import { R, HEIGHT_EXAG, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, state } from '../engine/world.js';

export const NCR = 12; // the hottest craters, handed to the shader one by one
export const NICE = 8; // patches of ice left by the cold beam
export const NT = 12; // holes through the planet at once

// from what was painted before, where there is some (landcache.js)
// (where the kept part ends the two run into each other, so that there is no line)
const KEPT = (beach, ao, live) =>
  LANDCACHE_OFF
    ? live
    : `{ vec3 ka=a_, kn=n_;
      float ko=1.0;
      if(gRk<1.0) ${live}
      if(gRk>0.0){
        rvLand(N,${beach},ka,kn,ko);
        a_=mix(a_,ka,gRk);
        n_=normalize(mix(n_,kn,gRk));
        ${ao}=mix(${ao},ko,gRk);
      }
    }`;

/** gas: a giant, which has cloud and no ground. The only thing about a world that is written into the text */
export function groundShaders(gas, seam = false) {
  const VERT =
    LOG_PARS_V +
    `
attribute float aH, aCut, aBurn;
uniform float uLand, uSeaNear;
varying vec2 vUv;
varying vec3 vN, vP, vDir;
varying float vH, vDist, vCut, vBurn;
uniform vec3 uEyeUp;
uniform vec4 uSk;
uniform vec3 uSu, uSv; // how far this patch has sunk at its four corners since it was made, and its two sides (terrain.js: sink)
uniform float uHeave, uTime, uFlat;
uniform vec4 uBulge;
uniform vec2 uBs;
${gas ? '' : 'varying vec4 vSlow; uniform vec3 uSun; uniform float uCell; varying float vCs; attribute float aMo; uniform float uMo; varying vec2 vGr;' + WEATHER_GLSL}
${SEA_GLSL}
${WAVE_V}
${gas ? GAS_GLSL : WN_V}
void main(){
  vUv=uv;
  vec3 position=position;
  float aH=aH, aCut=aCut;
  ${
    gas
      ? ''
      : `if(uMo>0.0) position+=normalize(position+uEyeUp)*aMo*uMo; // on its way to fewer triangles (terrain.js: thin)
  {
    int q=gl_VertexID, n=${SEG + 1};
    if(q<n*n) vGr=vec2(q%n,q/n);
    else {
      int e=(q-n*n)/n, t=(q-n*n)%n;
      vGr=e==0 ? vec2(t,0) : e==1 ? vec2(t,n-1) : e==2 ? vec2(0,t) : vec2(n-1,t);
    }
  } // where on the patch: its skirts go with its edges`
  }
#ifndef CLEAN
  if(uSk.x!=0.0 || uSk.y!=0.0 || uSk.z!=0.0 || uSk.w!=0.0){
    vec2 st=clamp(vec2(dot(position,uSu),dot(position,uSv))+0.5,0.0,1.0);
    float d=mix(mix(uSk.x,uSk.y,st.x),mix(uSk.z,uSk.w,st.x),st.y);
    position+=normalize(position+uEyeUp)*d;
    aH+=d;
    aCut=max(0.0,aCut-d);
  }
#endif
  ${gas ? 'if(uGsN>0){ vec3 u=normalize(position+uEyeUp); float g=gasH(u); position+=u*g; }' : ''} if(uWvN>0) position+=normalize(position+uEyeUp)*waveLift(normalize(position+uEyeUp))*clamp(length((modelViewMatrix*vec4(position,1.0)).xyz)*uBs.y/2500.0,0.0,1.0);   // the swell of a shockwave, not under your nose
  if(uFlat>0.0){
    vec3 a_=position+uEyeUp;
    position=vec3(a_.xy*(1.0+0.27*uFlat),a_.z*(1.0-0.33*uFlat))-uEyeUp;
  }
  // spun so fast that it flattens
  if(uBulge.w>0.5){
    vec3 u=normalize(position+uEyeUp);
    float d=length(u-uBulge.xyz);
    position+=u*uBulge.w*exp(-d*d*34.0);
  }
  // about to be blown open from within (antipode.js)
  if(uHeave!=0.0){
    vec3 u=normalize(position+uEyeUp);
    float t=uTime*1.7, w=0.55*sin(dot(u,vec3(2.1,1.3,-1.7))*1.6+t)+0.45*sin(dot(u,vec3(-1.4,2.3,1.1))*2.3-t*1.31)+0.30*sin(dot(u,vec3(1.1,-0.7,2.6))*4.1+t*1.9);
    position+=u*uHeave*w*clamp(length((modelViewMatrix*vec4(position,1.0)).xyz)*uBs.y/3500.0-0.03,0.0,1.0);
  }
  // a dying world heaves
  if(uSeaOn>0.5 && aH<0.003 && (aH>-0.5 || uLand>0.5) && aCut<0.02) position+=normalize(position+uEyeUp)*texture2D(tSea,uv).r*6.0;   // big waves lift the sea itself
  ${gas ? '' : 'if(uSeaNear>0.0 && aH<0.0 && aCut<0.02){ float d_=length((modelViewMatrix*vec4(position,1.0)).xyz)*uBs.y; position+=normalize(position+uEyeUp)*max(aH,-20.0*(1.0-smoothstep(20.0,120.0,d_))-d_*0.0004)*uSeaNear; }'} // where surf.js draws the sea, this is its floor. Far off it goes down by less than a pixel: up to v121 it sank below the horizon, and stars showed through the sea's edge
  ${gas ? '' : 'if(uWnN>0) position+=normalize(position+uEyeUp)*wnLift(position+uWp.xyz);'} // what small craft have dug (fields.js)
  ${gas ? '' : 'vSlow=cloudSlow(normalize(position+uEyeUp+uSun*7.6)); vCs=uCell<CLOUDS_AT ? cloudShade(normalize(position+uEyeUp),uSun,vSlow) : -1.0;'} // 7.6 km: 0.0012 of the radius
  vN=normal; vP=position; vH=aH; vCut=aCut; vBurn=aBurn; vec4 mv=modelViewMatrix*vec4(position,1.0); vDist=length(mv.xyz)*uBs.y;
  vDir=((modelMatrix*vec4(position,1.0)).xyz-cameraPosition)*mat3(modelMatrix)*uBs.y*uBs.y; gl_Position=projectionMatrix*mv; ` +
    LOG_V +
    `}`;
  const GROUND_GLSL =
    /* v75: what kind of world this is (no air, dusty, hazy, ringed) is a number the shader is handed (uKind, uFill,
       uRing), not a line of its text. So every world with ground shares ONE set of ground shaders, and every giant
       another: nothing has to be built for a world of a kind that is already on screen. Only GAS is still text. */
    'uniform vec4 uKind; uniform vec3 uFill;\n#define AIRLESS (uKind.x>0.5)\n#define DUSTY (uKind.y>0.5)\n#define HAZY (uKind.z>0.5)\n' +
    (gas ? '#define GAS\nuniform sampler2D tRing; uniform vec3 uRing;\n' : '') +
    // the comet's own stone: only its build has it, so no other world pays for it
    (seam ? 'uniform float uSeam;\n#define ROCK_SHADE false\n' : '#define uSeam 0.0\n') +
    `
uniform sampler2D tDay, tNight, tWater, tScar, ${PHOTO ? 'tCity, ' : ''}tFire, tSharp;
uniform vec4 uShC; /* sharper Earth (sharp.js): the window's corner and width on the Mercator map, and how much of it to show */
uniform vec4 uCity;
uniform float uLand, uSeaNear, uSub;
uniform vec4 uCr[${NCR}], uCrH[${NCR}];
uniform highp sampler2DArray tGround;
uniform vec4 uMl, uMm;
uniform vec3 uMp;   // which materials this world is made of (materials.js)
#define tRock tGround
${ROCK_GLSL}
${GROUND_POM_GLSL}
${WEATHER_GLSL}
${SEA_GLSL}
uniform vec3 uSun, uOff;
uniform vec3 uCityAt;
uniform float uScar;
uniform vec4 uIce[${NICE}];
uniform int uIceN;
uniform vec4 uBurnt, uFrost, uShat, uBulge, uBo[10];
uniform vec2 uVac, uBs;
uniform float uTone; // uBs: the world's scale and one over it, uTone: how dark its map is. Not written into the text: so worlds of one kind share one program, built once
// uFrost: where the cold came in, how far it has run (freeze.js). uShat: where it was struck, how far the cracks have run. uVac: vacuum.js. uBulge: antipode.js
 uniform float uBoT[10]; uniform int uBoN;
float vno(vec3 p);
float lampsOn(vec3 u){
  float on=1.0;
  for(int i=0;i<10;i++){
    if(i>=uBoN) break;
    float d=length(u-uBo[i].xyz)*6371.0/uBo[i].w;
    if(d<1.15){
      float h=clamp((vno(u*95.0)*0.6+vno(u*260.0)*0.4-0.25)*2.0,0.0,1.0), a=uBoT[i]-d*1.9-h*1.6;
      float o=a<0.0 ? 1.0 : a<0.45 ? step(0.45,fract(a*8.0+h*7.0)) : 0.0;
      on=min(on,mix(o,1.0,smoothstep(0.72,0.98,d+(h-0.5)*0.30)));
    }
  }
  return on;
}
uniform float uTime, uCrack, uCold; uniform float uFireOn; // uFireOn: something has burned here since the world was whole
uniform vec3 uMoon; uniform mat3 uTurn; uniform vec4 uTe; // uTe: made over by the player (terra.js): sea level, ice, life, air

#define MOONDIR uMoon
${LIGHT_GLSL}
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// random numbers for the Moon's pits. No sine in the hash, so it is the same on every graphics chip and never lines up into stripes. The smooth noise is noise.js
vec4 h4(vec3 i){
  vec3 p=fract(i*vec3(0.1031,0.1030,0.0973)), q=fract((i+1.0)*vec3(0.1031,0.1030,0.0973));
  vec4 x=vec4(p.x,q.x,p.x,q.x), y=vec4(p.y,p.y,q.y,q.y), z=vec4(p.z);
  vec4 d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33);
  x+=d;
  y+=d;
  z+=d;
  return fract((x+y)*z);
}
${NOISE_GLSL}

// craters too small for the mesh, as a tilt of the ground: each octave has at most one bowl in a cell
vec3 pits(vec3 p){
  vec3 i=floor(p), f=p-i;
  vec4 r=h4(i);
  if(r.x<0.35) return vec3(0.0);
  float rr=0.14+0.2*r.y;
  vec3 c=vec3(0.5)+(vec3(r.z,r.w,fract(r.y*7.3))-0.5)*(1.0-2.5*rr), d=f-c;
  float t=length(d)/rr;
  if(t>1.25) return vec3(0.0);
  return d/(t*rr+1e-4)*(t<1.0 ? 0.62*t*smoothstep(1.0,0.8,t) : -0.5*smoothstep(1.25,1.05,t)*smoothstep(1.0,1.05,t))*(0.4+0.6*r.w); }

uniform vec4 uTun[${NT}], uTunO[${NT}];
// is this point (km, planet-centred) inside a hole through the ground? Drilled ones have a ragged lip
bool bored(vec3 P){
  for(int i=0;i<${NT};i++){
    vec4 t=uTun[i], o=uTunO[i];
    if(t.w<=0.0) break;
    vec3 q=P-o.xyz;
    float k=dot(q,t.xyz);
    if(k>o.w) continue;
    float d=length(q-t.xyz*k);
    if(d<t.w && (o.w>1e8 || d<t.w*(0.76+0.24*vno(P/t.w*2.6)))) return true;
  }
  return false;
}
/* v85: the same three lookups, but only those that show: an axis that adds under half a percent is left out. p must be worked out before
   any if, so that neighbouring pixels all know it and the lookup picks the same level of detail as before (textureGrad gave a blurrier picture at low angles, and is slow on phones) */
vec4 triG(float layer, vec3 p, vec3 w){
  vec4 c=vec4(0.0);
  if(w.x>0.005) c+=texture(tGround,vec3(p.yz,layer))*w.x;
  if(w.y>0.005) c+=texture(tGround,vec3(p.zx,layer))*w.y;
  if(w.z>0.005) c+=texture(tGround,vec3(p.xy,layer))*w.z;
  return c;
}
// the same material twice, turned and at another size, in ragged turns: ice is flat and pale, and shows every repeat
vec4 triG2(float layer, vec3 p, vec3 w, float k){
  vec4 c=vec4(0.0);
  if(k<1.0) c=triG(layer,p,w)*(1.0-k);
  if(k>0.0) c+=triG(layer,vec3(0.6*p.x-0.8*p.y,0.8*p.x+0.6*p.y,p.z)*0.57+0.37,w)*k;
  return c;
}
vec4 tri(float layer, vec3 p, vec3 w){
  return texture(tGround,vec3(p.yz,layer))*w.x+texture(tGround,vec3(p.zx,layer))*w.y+texture(tGround,vec3(p.xy,layer))*w.z;
}
// glowing cracks: one float (uCrack) dissolves the crust along a cell pattern
float crackLine(vec3 d){ vec3 p=d*9.0; vec3 i=floor(p), f=fract(p); float d1=9.0, d2=9.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
    vec3 g=vec3(float(x),float(y),float(z));
    vec3 o=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453);
    float dd=length(g+o-f); if(dd<d1){ d2=d1; d1=dd; } else if(dd<d2) d2=dd; }
  return d2-d1; }
uniform vec3 uS1[20];
uniform vec4 uS2[100];
uniform ivec2 uKid[20];
uniform int uN1; // uKid: where each first piece's own sites start and end in uS2
// distance-like measure to the nearest planned break line: x for the first break-up, y for the pieces' own breaks
${JAG_GLSL}
vec2 crackPlan(vec3 p){ float d1=9.0, d2=9.0; int best=0; vec3 a=vec3(0.0), b=vec3(9.0);
  for(int i=0;i<20;i++){
    if(i>=uN1) break;
    float d=distance(p,uS1[i]);
    if(d<d1){
      d2=d1;
      b=a;
      d1=d;
      a=uS1[i];
      best=i;
    } else if(d<d2){
      d2=d;
      b=uS1[i];
    }
  }
  float e1=9.0, e2=9.0; vec3 f=vec3(0.0), g=vec3(9.0);
  for(int j=uKid[best].x;j<uKid[best].y;j++){
    float d=distance(p,uS2[j].xyz);
    if(d<e1){
      e2=e1;
      g=f;
      e1=d;
      f=uS2[j].xyz;
    } else if(d<e2){
      e2=d;
      g=uS2[j].xyz;
    }
  }
  // true distance to the plane between the two nearest sites, so cracks are as thin where the sites crowd together as anywhere else
  return vec2((d2*d2-d1*d1)/max(distance(a,b),0.02), e2>8.0 ? 9.0 : (e2*e2-e1*e1)/max(distance(f,g),0.02)); }
${WAVE_GLSL}
#define PITS (DUSTY ? 0.22 : 0.55)




${LAVA_GLSL}
${LAMP_GLSL}

${STORM_GLSL}

#ifdef GAS
${BOLT_GLSL}
${GAS_GLSL}
${GAS_SWIRL}
uniform float uPeel, uPeelIce; // how many layers have been blown off (peel.js), and whether it is one of the two ice giants
vec3 peeled(vec3 up, vec3 N, vec3 V, vec3 sun, float day){
  vec3 b=up*vec3(1.0,1.0,1.9);
  vec4 w0=vno4(b*3.1+vec3(uTime*0.006,0.0,0.0));
  vec3 wp=(w0.xyz-0.5);
  float a=vno(b*7.0+wp*2.6-vec3(0.0,uTime*0.012,0.0)), c=vno(b*19.0+wp*3.0+a*1.6+vec3(uTime*0.02,0.0,0.0)), e=vno(b*57.0+c*2.4), g=vno(b*170.0+e*2.0), nd=max(dot(N,uSun),0.0);
  vec3 col;
  if(uPeel<1.5){ // the deep decks: brown murk with towers of water cloud standing in it, and storms
    float tw=smoothstep(0.44,0.72,a*0.42+c*0.34+e*0.24), sh=clamp(1.0+(c-vno(b*19.0+wp*3.0+a*1.6+uSun*0.35))*2.2,0.45,1.5);
    vec3 lo=mix(vec3(0.10,0.045,0.022),vec3(0.26,0.14,0.07),c), hi=mix(vec3(0.46,0.52,0.58),vec3(0.86,0.88,0.90),e*0.7+g*0.3);
    lo=mix(lo,lo.bgr*vec3(0.7,1.1,1.0),uPeelIce);
    col=mix(lo,hi,tw)*(sun*nd*1.15*sh+vec3(0.03,0.032,0.038)*day);
    vec3 lp=up*15.0+wp*0.8, ci=floor(lp), cf=lp-ci;
    float hr=hash21(ci.xy+ci.z*7.0), ft=uTime*1.7+hr*40.0, fk=step(0.90,hash21(ci.xy+vec2(floor(ft),ci.z*3.0)))*(1.0-fract(ft));
    vec3 o=cf-0.5-(vec3(hr,fract(hr*17.0),fract(hr*41.0))-0.5)*0.35;
    float ld=dot(o,o);
    emit(col,vec3(0.55,0.68,1.0)*fk*(0.25+tw)*(0.3+1.3*e*e)*(exp(-ld*90.0)*2.4+exp(-ld*22.0)*0.45)*(1.0-0.8*day));
    }
  else if(uPeel<2.5){ // hydrogen no light has ever reached: it glows by its own heat, in slow cells
    float r=1.0-abs(c*2.0-1.0), r2=1.0-abs(e*2.0-1.0);
    col=mix(vec3(0.085,0.035,0.030),vec3(0.20,0.095,0.07),a)*(sun*nd*0.9+0.02);
    float h=pow(r,6.0)*0.50+pow(r2,7.0)*0.26+0.10*a*a;
    emit(col,mix(mix(vec3(0.55,0.05,0.012),vec3(1.9,0.55,0.09),h),mix(vec3(0.04,0.16,0.30),vec3(0.35,1.0,1.4),h),uPeelIce)*h*0.95);
    }
  else if(uPeel<3.5){ // liquid metal, a mirror with bright rivers in it
    vec3 nn=normalize(N+(vec3(c,e,a)-0.5)*0.55+(vec3(e,g,c)-0.5)*0.25), H=normalize(uSun+V);
    float r=1.0-abs(a*2.0-1.0), r2=1.0-abs(c*2.0-1.0), r3=1.0-abs(e*2.0-1.0), v=pow(r,13.0)*0.85+pow(r2,12.0)*0.45*smoothstep(0.35,0.7,a)+pow(r3,12.0)*0.16, fr=pow(1.0-max(dot(nn,V),0.0),3.0);
    vec3 met=mix(vec3(0.56,0.45,0.36),vec3(0.36,0.52,0.60),uPeelIce);
    {
      vec3 rf=reflect(-V,nn);
      float sk=0.5+0.5*dot(rf,uSun);
      met*=0.65+0.7*e;
      col=met*(sun*(max(dot(nn,uSun),0.0)*0.55+0.55*sk*sk*day)+vec3(0.030)+fr*0.22*day)+sun*met*pow(max(dot(nn,H),0.0),30.0)*1.8;
    }
    emit(col,mix(mix(vec3(0.75,0.10,0.012),vec3(3.2,1.45,0.34),min(v,1.0)),mix(vec3(0.05,0.30,0.55),vec3(1.0,2.0,2.4),min(v,1.0)),uPeelIce)*(v*0.62+0.028));
    }
  else { // the core: rock and metal, white-hot in the cracks between its plates
    Rk rk=rkMat(up,N,V,uSun,0.0,3.4,0.085);
    float hp=clamp(0.92+0.5*(a-0.5)+0.4*(c-0.5),0.0,1.0);
    col=rockLit(rk,V,uSun,0.0,hp,0.05);
    emit(col,vec3(2.1,0.62,0.10)*(0.10+0.9*pow(1.0-rk.h,2.0))*hp*0.95+vec3(3.4,2.3,1.2)*pow(clamp(1.0-rk.h,0.0,1.0),4.0)*1.5+vec3(1.6,0.75,0.25)*pow(1.0-max(dot(N,V),0.0),2.5)*0.7);
    }
  return col; }
#endif
float gShade=1.0;                    // shadow of other pieces of the planet, set by the pieces' own shader
#ifndef GAS
#ifndef CLEAN
${WN_F}
#endif
#endif
// Each layer of the fire is turned its own way, so the square grid the noise is made on never shows
const mat3 FA=mat3(0.36,0.48,-0.80, -0.80,0.60,0.00, 0.48,0.64,0.60), FB=mat3(0.60,0.00,0.80, 0.64,0.60,-0.48, -0.48,0.80,0.36);
float flameI(vec3 fp){ vec3 a=FA*fp, b=FB*fp, warp=vno4(a*0.5+vec3(uTime*0.12,-uTime*0.10,uTime*0.09)).xyz-0.5;
  float roll=vno(a+warp*2.4+vec3(0.0,0.0,uTime*0.35)), lick=vno(b*2.6-warp*2.0+vec3(uTime*0.5,0.0,0.0)), vein=1.0-abs(vno(FA*b*3.1+warp*3.0+vec3(0.0,uTime*0.4,0.0))*2.0-1.0), grain=vno(FB*a*8.5+vec3(uTime*0.9,0.0,0.0));
  float dark=vno(b*0.27+warp*0.9+11.0)*0.62+vno(a*0.71-warp*1.1+4.0)*0.38;
  return (0.25+1.5*roll*roll)*(0.45+0.65*lick+0.45*vein*vein*vein)*(0.78+0.44*grain)*mix(0.32,1.0,smoothstep(0.30,0.56,dark));
  }
  // dark blotches of smoke and spent ground
#ifdef CLEAN
// a world nothing has happened to yet: everything damage could do is a fixed nothing, so the compiler leaves its code out
float airNow(){ return uTe.w; }
#define uTe vec4(-10000.0,0.0,0.0,airNow())
#define uFrost vec4(0.0)
#define uBurnt vec4(0.0)
#define uBulge vec4(0.0)
#define uVac vec2(0.0)
#define uCrack 0.0
#define uFireOn 0.0
#define uScar 0.0
#define uSeaOn 0.0
#define uPeel 0.0
#define uIceN 0
#define uLvN 0
#define uWvN 0
#define uBoN 0
#define uGsN 0
#define uN1 0
#endif
// the cloud over a spot. slow: cloudSlow(there), from the corners of the mesh where there is one to carry it
float shadeOf(vec3 p, Wx w, vec4 slow){ return cloudQuick(p,slow.xyz,w,cloudPreB(p,w,slow.w)); }
#ifndef CLOUDS_HERE
#define CLOUDS_HERE -1.0
#endif
#ifndef SLOWAT
#define SLOWAT(p) cloudSlow(p)
#endif
// where this is on the whole world, in its own km. localP+uOff is finer, but starts again with each patch of ground: textures repeat
// across that unseen, noise does not (it left straight seams, up to v92). So: broad patterns from here, anything under 30 m from there
#define WIDE (up*${R}.0)
${gas ? '' : LOOK_GLSL + (LANDCACHE_OFF ? '' : LAND_KEPT)}
// light from the sky, and what the sunny ground throws back up: shade is not deep blue
${WATER_OLD ? '' : SEAFAR_GLSL}
vec3 skyLight(vec3 n, vec3 up, float sun){
  float u=dot(n,up);
  return vec3(0.180,0.215,0.268)*(0.62+0.38*u)+vec3(0.150,0.130,0.096)*max(sun,0.0)*(1.25-0.6*u);
}
// a colour as the eye has it in the dark: paler ground stands out less, and there is less colour in all of it
vec3 nightOf(vec3 c){ float l=dot(c,vec3(0.30,0.55,0.15)); return mix(c,vec3(l),0.45)/(1.0+3.2*l); }
vec3 shadeGround(vec2 uv, vec3 N, vec3 up, vec3 localP, float h, float dist, vec3 V, float cut, float burn){
#ifdef GAS
  // bands sliding past each other: the map is carried along by winds that change with latitude, two copies half a cycle apart fading into each other, with curls where the winds shear
  vec3 sat;
  {
    float la=up.z, jet=(sin(la*31.0)*0.6+sin(la*17.0+1.3)*0.4)*0.020*(1.0-la*la), f0=fract(uTime/70.0), f1=fract(uTime/70.0+0.5);
    vec3 cu=vno4(up*vec3(9.0,9.0,26.0)).xyz-0.5, cv=vno4(up*vec3(38.0,38.0,90.0)+cu*2.0).xyz-0.5;
    vec2 cur=(cu.xy*0.006+cv.xy*0.0024)*vec2(1.0,0.45);
    vec2 u0=uv+vec2(jet*(f0-0.5),0.0)+cur*(f0-0.5)*2.0, u1=uv+vec2(jet*(f1-0.5),0.0)+cur*(f1-0.5)*2.0;
    sat=mix(texture(tDay,u0).rgb,texture(tDay,u1).rgb,abs(f0*2.0-1.0));
    if(uGsN>0){
      float st, kp;
      vec3 u2=gasTurn(up,uTime,st,kp);
      if(kp>0.003){
        vec2 du=vec2((atan(u2.y,u2.x)-atan(up.y,up.x))/6.2831853,(asin(clamp(u2.z,-1.0,1.0))-asin(clamp(up.z,-1.0,1.0)))/3.14159265);
        du.x-=floor(du.x+0.5);
        vec3 tw=mix(texture(tDay,u0+du).rgb,texture(tDay,u1+du).rgb,abs(f0*2.0-1.0));
        sat=mix(sat,tw,min(kp*1.3,1.0));
        sat*=mix(vec3(1.0),vec3(0.30,0.20,0.15),st*0.88);
      }
      float e=0.004;
      vec3 g1=normalize(cross(up,abs(up.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), g2=cross(up,g1);
      float h0=gasH(up), hx=(gasH(normalize(up+g1*e))-h0)/(e*${R}.0), hy=(gasH(normalize(up+g2*e))-h0)/(e*${R}.0);
      N=normalize(N-g1*hx*4.5-g2*hy*4.5);
      sat*=clamp(1.0+h0*0.0026,0.72,1.35);
      cut=max(cut,-h0-105.0);
      }
    sat=pow(sat,vec3(2.2));
    float cl=1.0-smoothstep(1500.0,9000.0,dist);
    if(cl>0.0){
      vec3 q=up*vec3(1.0,1.0,2.6);
      float a=vno(q*420.0+cv*3.0), b=vno(q*1500.0+a*2.0), c=1.0-abs(vno(q*160.0+cu*4.0)*2.0-1.0);
      sat*=mix(vec3(1.0),mix(vec3(0.46,0.36,0.28),vec3(1.16,1.12,1.08),smoothstep(0.25,0.95,0.42*a+0.24*b+0.42*c*c)),cl*0.8);
    }
    float nr=1.0-smoothstep(20.0,400.0,dist);
    if(nr>0.0){
      vec3 q=WIDE;
      float a=vno(q*0.25+uTime*0.01), b=vno(q*0.9+a*2.0);
      sat*=mix(vec3(1.0),mix(vec3(0.62,0.54,0.46),vec3(1.12),smoothstep(0.25,0.75,a*0.65+b*0.35)),nr);
    }
    }
  float water=0.0;
#else
  vec3 sat=texture(tDay,uv).rgb; sat=pow(sat,vec3(2.2)); 
  // the map of the water counts from 150 km on (byMap, below); nearer the land's own height says what is sea (v124)
  float water=uLand>0.5 && !AIRLESS && dist<149.0 ? step(h,-0.0001) : texture(tWater,uv).r;
  if(uShC.w>0.0){
    if(abs(up.z)<0.99492){
      vec2 m=vec2(atan(up.y,up.x)/6.2831853+0.5,0.5-0.5*log((1.0+up.z)/(1.0-up.z))/6.2831853), q=m-uShC.xy;
      q.x-=floor(q.x);
      q/=uShC.z;
    if(q.x<1.0 && q.y>0.0 && q.y<1.0){
      vec4 t=textureLod(tSharp,q,0.0);
      vec2 e=min(q,1.0-q);
      float k=t.a*uShC.w*smoothstep(0.0,0.06,min(e.x,e.y))*(1.0-water);
      sat=mix(sat,pow(t.rgb,vec3(2.2)),k);
    }
    }
    }
    // land only: the sea is painted by the game, and the tiles' sea is a drawing of the sea floor

#endif
  float seaMask=water, wet=step(1.5,burn);
  float tinyK=smoothstep(1.03,1.2,burn)*(1.0-wet); // a small hole from the ship's blasters: it shows from any height
  burn=min(burn,1.0)*(1.0-wet);
  if(wet>0.5) cut=0.0;    // wet: a hole in the sea bed that the sea has run back into (deform.js)
  float bed=h, beach=0.0, damp=0.0; // bed: the ground's height, and below 0 the sea floor's (landform.js)
#ifndef GAS
  if(uLand>0.5 && !AIRLESS){
    if(cut<0.02) h=max(h,0.0);
    float byMap=smoothstep(150.0,600.0,dist);
    water=(cut<0.02 || wet>0.5) ? mix(step(bed,0.0),step(0.5,water),step(0.5,byMap>0.01 && byMap<0.99 ? byMap+0.6*(vno(up*900.0)-0.5) : byMap)) : 0.0;
    seaMask=water;
    if(uSeaNear>0.995 && bed<0.0 && (bed>-0.034 || uSub>0.5) && wet<0.5) water=0.0; // seen through the water that surf.js draws
  } else
#endif
  water*=step(h,0.004)*max(step(cut,0.02),wet);
  // a sharper satellite picture where one is bundled
  float city=0.0;
  if(HAZY)
  sat*=vec3(0.92,0.70,0.52);

  sat*=uTone;
#ifndef GAS
  if(uLook>1.5 && uWide>0.6) sat=mix(vec3(dot(sat,vec3(0.3,0.6,0.1))),sat,0.45); // grey worlds: their maps have more colour than they do
  if(uLand>0.5) sat*=1.0+0.5*smoothstep(60.0,1500.0,dist)*(1.0-smoothstep(0.25,0.7,sat.g)); // seen through less air, and by an eye used to the dark
#endif
${
  !PHOTO
    ? ''
    : `  if(!AIRLESS && dot(up,uCityAt)>0.9998){
  vec2 cu=vec2((atan(up.y,up.x)-uCity.x)/uCity.y,(0.5*log((1.0+up.z)/(1.0-up.z))-uCity.z)/uCity.w)*0.5+0.5;
  if(cu.x>0.0 && cu.x<1.0 && cu.y>0.0 && cu.y<1.0){ city=smoothstep(0.0,0.05,min(min(cu.x,1.0-cu.x),min(cu.y,1.0-cu.y)));
    sat=mix(sat,pow(texture(tCity,cu).rgb,vec3(2.2))*1.15,city); water*=1.0-city; }
  }
`
}#ifndef GAS
  if(uLand>0.5 && !AIRLESS && water<0.5 && cut<0.02 && dist<300.0 && bed<0.016){ // sand, from the sea floor to the feet of the dunes
    vec3 q=localP+uOff;
    float port=city*step(0.6508,up.z), a=vno(q*5.0), b=vno(q*31.0), st=1.0-clamp(dot(N,up),0.0,1.0);
    beach=(1.0-smoothstep(0.0075,0.0125,bed+0.006*(a-0.5)+0.003*(b-0.5)))*(1.0-smoothstep(0.05,0.16,st)*step(0.0,bed))*(1.0-smoothstep(25.0,90.0,dist));
    float warm=1.0-smoothstep(0.42,0.62,abs(up.z)), cold=smoothstep(0.80,0.90,abs(up.z));
    vec3 sandC=mix(mix(vec3(0.44,0.345,0.225),vec3(0.62,0.53,0.40),warm),vec3(0.17,0.16,0.15),cold);
    sandC=mix(sandC,vec3(0.075,0.070,0.045),port);
    if(port>0.0) beach*=step(bed,0.0);
    sat=mix(sat,sandC*(0.82+0.24*a+0.12*b),beach);
    city*=1.0-beach;
    damp=beach*step(0.0,bed)*(1.0-smoothstep(0.0016,0.0034,bed+0.0016*(a-0.5)+0.0012*(b-0.5)));
    sat*=mix(vec3(1.0),vec3(0.50,0.47,0.45),max(damp,beach*step(bed,0.0)*0.8));
  }
  float iceK=0.0, newSea=0.0, deep=0.0, flood=0.0;   // flood: frozen sea, not snow on land
  vec3 iceC=vec3(0.0);
  if(uTe.x>-9000.0 || uTe.y>0.001 || uTe.z>0.001){
    float g1=vno(up*9.0), g2=vno(up*41.0), g3=vno(up*230.0);
    deep=uTe.x-h;
    newSea=uTe.x>-9000.0 && cut<200.0 ? smoothstep(-0.0015,0.0015,deep) : 0.0;
    if(!AIRLESS){
    newSea*=step(0.0035,h); if(newSea>0.5) water=1.0;
    }
    float edge=mix(1.20,-0.30,uTe.y), land=max(h-max(uTe.x,-12.0),0.0);
    iceK=smoothstep(edge-0.03,edge+0.05,abs(up.z)+(g1-0.5)*0.22+(g2-0.5)*0.10+(g3-0.5)*0.05+min(land*0.028,0.30)-max(newSea,water)*0.05)*step(0.001,uTe.y);
    if(iceK>0.0){
      float d5=dist, c1=abs(vno(up*70.0+g2*2.0)*2.0-1.0), c2=abs(vno(up*420.0+g3*2.0)*2.0-1.0), wetK=max(water,newSea), crk=wetK*max(smoothstep(0.10,0.02,c1),0.7*smoothstep(0.12,0.03,c2)*(1.0-smoothstep(1500.0,9000.0,d5)));
      vec3 wp=localP+uOff;
      float nr=1.0-smoothstep(4.0,60.0,d5), c3=nr>0.0 ? abs(vno(WIDE*0.9+g3)*2.0-1.0) : 1.0;
      crk=max(crk,wetK*nr*0.8*smoothstep(0.10,0.02,c3));
      iceC=mix(mix(vec3(0.70,0.77,0.84),vec3(0.86,0.89,0.92),0.5*g2+0.5*g3),vec3(0.10,0.26,0.36),clamp(crk,0.0,1.0)*0.85);
      iceC*=0.90+0.16*vno(up*2600.0);
      if(iceK>0.5){
        flood=wetK;
        water=0.0;
        newSea=0.0;
      }
      }
    if(uTe.z>0.001 && water<0.5 && newSea<0.5){ // life: from the shores up, thick where it is low and warm, thin and dry further in
      float la=abs(up.z), damp=smoothstep(0.30,0.72,g1*0.55+g2*0.45+0.10-land*0.045), warm=1.0-smoothstep(0.62,0.95,la+(g1-0.5)*0.3), hi=1.0-smoothstep(5.0,13.0,land+g2*4.0), k=smoothstep(0.0,1.0,uTe.z*1.9-land*0.10-g3*0.25-(1.0-damp)*0.55)*warm*hi;
      vec3 grass=mix(vec3(0.115,0.120,0.040),vec3(0.028,0.062,0.018),damp), dry=mix(sat,vec3(0.21,0.165,0.085),0.55);
      float keep=0.65+0.5*clamp(dot(sat,vec3(0.4))*2.2,0.0,1.4);
      vec3 gr=mix(dry,grass*(0.8+0.5*g3)*keep,smoothstep(0.15,0.55,damp+k*0.25)); sat=mix(sat,gr,k*0.96); } }
#else
  const float iceK=0.0, newSea=0.0, flood=0.0; const vec3 iceC=vec3(0.0);
#endif
  vec3 alb=sat; vec3 n=N;
  float near=1.0-smoothstep(4.0,60.0,dist);
#ifdef GAS
  near=0.0;
#endif
  float seamA=1.0, skyK=1.0;
  vec3 seamE=vec3(0.0);
#ifndef GAS
  float far_=1.0-smoothstep(45.0,170.0,dist);
  bool look=uLook>0.5 && !AIRLESS && uSeam<=0.0 && city<0.99;
  if((look || uLook>1.5) && water<0.5 && uVoN>0.5) for(int i=0;i<4;i++){ // black ground round a volcano at work
    if(uVo[i].w<=0.0) break;
    float r=length(up-uVo[i].xyz)*6371.0, B=uVo[i].w;
    if(r>B*1.3) continue;
    float a=vno(up*1500.0), b=vno(up*5200.0), f=smoothstep(1.15,0.15,r/B+(a-0.5)*0.75+(b-0.5)*0.25);
    gAsh=max(gAsh,f);
    sat=mix(sat,mix(vec3(0.034,0.030,0.029),vec3(0.066,0.050,0.042),b)*(0.75+0.5*a)*(uLook>1.5 ? 1.7 : 1.0),f*0.93);
    alb=sat;
  }
${
  LANDCACHE_OFF || gas
    ? ''
    : `#ifdef PAINT
  { // being painted (landcache.js): the land alone, water or not
    vec3 a_=sat, n_=N;
    float ao=1.0;
    if(uLook<1.5) landLook(up,N,localP,localP+uOff,uGo+vec2(dot(localP,uGa),dot(localP,uGb)),h,sat,dist,0.0,a_,n_,ao);
    else dryLook(up,N,localP,localP+uOff,uGo+vec2(dot(localP,uGa),dot(localP,uGb)),h,sat,dist,a_,n_,ao);
    rvKeep(N,a_,n_,ao);
    return vec3(0.0);
  }
#endif`
}
  if(look && far_>0.0 && water<0.5 && newSea<0.5){
    vec3 a_=sat, n_=N;
    if(iceK>0.0) a_=mix(a_,iceC,iceK);
    ${KEPT('beach', 'skyK', 'landLook(up,N,localP,localP+uOff,uGo+vec2(dot(localP,uGa),dot(localP,uGb)),h,a_,dist,beach,a_,n_,skyK);')}
    alb=mix(sat,a_,far_*(1.0-city));
    n=normalize(mix(N,n_,far_*(1.0-city)*(1.0-smoothstep(14.0,55.0,dist))));
    skyK=mix(1.0,skyK,far_*(1.0-city));
  }
  if(look && beach<=0.0) near=0.0;
  if(uLook>1.5 && AIRLESS && uSeam<=0.0 && far_>0.0 && water<0.5 && newSea<0.5){
    vec3 a_=sat, n_=N;
    float ao=1.0;
    ${KEPT('0.0', 'ao', 'dryLook(up,N,localP,localP+uOff,uGo+vec2(dot(localP,uGa),dot(localP,uGb)),h,sat,dist,a_,n_,ao);')}
    alb=mix(sat,a_*mix(1.0,ao,0.6),far_*(1.0-0.9*iceK));
    n=normalize(mix(N,n_,far_*(1.0-smoothstep(14.0,55.0,dist))));
    if(iceK<0.01) near=0.0;
  }
  if(uWide>0.0 && uLook>1.5 && dist>40.0 && dist<3200.0 && cut<0.02){
    float k=uWide*smoothstep(40.0,170.0,dist)*(1.0-smoothstep(1300.0,3200.0,dist));
    if(k>0.0) wideLook(up,N,localP,dist,k,alb,n);
  }
#endif
  if(near>0.0 && water<0.5 && newSea<0.5 && uSeam<=0.0){
    // close up: ground materials from the parallax tool, tinted by the satellite colour
    vec3 wp=localP+uOff; vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z;
    float slope=1.0-clamp(dot(N,up),0.0,1.0), lum=dot(sat,vec3(0.3,0.6,0.1));
    float bump=dist<7.0 ? (vno(wp*3.0)*0.5+vno(wp*11.0)*0.3)*(1.0-smoothstep(1.0,7.0,dist)) : 0.0;
    float rock=smoothstep(0.10,0.28,slope+bump*0.1);
    float snow=smoothstep(0.0,0.6,h-(5.2-abs(up.z)*3.4)*${HEIGHT_EXAG.toFixed(1)}+bump*0.8-slope*2.0)+smoothstep(0.6,0.85,lum)*smoothstep(0.75,0.95,min(sat.r,min(sat.g,sat.b))/max(lum,0.01));
    float sand=smoothstep(0.03,0.12,sat.r-sat.b)*smoothstep(0.12,0.25,lum)*(1.0-smoothstep(0.02,0.08,sat.g-sat.r));
    rock*=1.0-city; snow*=1.0-city; sand*=1.0-city;
    if(AIRLESS){
    snow=iceK; sand=1.0-0.75*uTe.z; rock=smoothstep(0.30,0.55,slope+bump*0.1)*0.7;
    if(DUSTY)
    rock=smoothstep(0.16,0.36,slope+bump*0.16)*0.9;

    // regolith everywhere, bare rock on the steep walls
    }
    if(uMm.w>5.5) snow=max(snow,flood);   // a frozen sea is ice, not snow
    float fine=1.0-smoothstep(0.5,5.0,dist);
    vec3 sdm=beach>0.35 ? vec3(uMl.w,2.6,9.0) : AIRLESS ? (DUSTY ? vec3(uMl.w,0.6,3.2) : vec3(uMl.w,0.5,2.2)) : vec3(uMl.w,0.8,5.0);
    float snL=flood>0.5 ? uMm.w : uMl.z;
    float pat=uMp.x<0.0 || sand<=0.0 ? 0.0 : smoothstep(0.52,0.66,vno(WIDE*0.37)*0.62+vno(WIDE*1.9+7.0)*0.26+vno(WIDE*9.0)*0.12); /* where the second drift shows */  ${
      state.groundAll
        ? `vec4 g=tri(uMl.x,wp*mix(2.0,11.0,fine),w), rk=tri(uMl.y,wp*mix(0.75,6.0,fine),w), sn=tri(snL,wp*1.2,w), sd=tri(sdm.x,wp*mix(sdm.y,sdm.z,fine),w);`
        : `vec4 g=vec4(0.0), rk=vec4(0.0), sn=vec4(0.0), sd=vec4(0.0); { /* v85: each material is looked up only where some of it shows (it used to be all four everywhere, half the cost of the ground) */
      vec3 pg=wp*mix(2.0,11.0,fine), pr=wp*mix(0.75,6.0,fine), pn=wp*1.2, pd=wp*mix(sdm.y,sdm.z,fine); bool bare=snow<1.0 || rock>0.0;
      vec3 wt=w/max(dot(w,step(vec3(0.005),w)),1e-4); if(bare) g=triG(uMl.x,pg,wt); if(rock>0.0) rk=triG(uMl.y,pr,wt); if(snow>0.0) sn=flood>0.5 ? triG2(snL,pn*2.5,wt,smoothstep(0.42,0.58,vno(WIDE*1.7)*0.7+vno(WIDE*7.0)*0.3)) : triG(snL,pn,wt); if(sand>0.0 && bare){ if(pat<1.0) sd=triG(sdm.x,pd,wt); if(pat>0.0){ vec4 s2=triG(uMp.x,pd*0.83+0.31,wt); s2.rgb*=pow(uMm.z/uMp.y,0.4545); sd=mix(sd,s2,pat); } } }`
    } if(AIRLESS && !DUSTY) sd*=vec4(vec3(0.95),0.6);   // drifted dust, regolith or sand










    g.rgb=pow(g.rgb,vec3(2.2)); rk.rgb=pow(rk.rgb,vec3(2.2)); sn.rgb=pow(sn.rgb,vec3(2.2)); sd.rgb=pow(sd.rgb,vec3(2.2));
    if(flood>0.5 && uMm.w>5.5) sn.rgb=mix(iceC,sn.rgb*2.0,0.6);
    if(AIRLESS){
    sd.rgb=vec3(dot(sd.rgb,vec3(0.3,0.5,0.2))); rk.rgb=vec3(dot(rk.rgb,vec3(0.3,0.5,0.2)));
    }
    // the satellite colour stays in charge; the materials add grain, and rock and snow bring their own colour
    float gl=dot(g.rgb,vec3(0.333))/uMm.x, sl=dot(sd.rgb,vec3(0.333))/uMm.z, rl=dot(rk.rgb,vec3(0.333))/uMm.y;
    sat=mix(sat,iceC,iceK); vec3 det=sat*mix(mix(0.72+0.28*gl,0.7+0.3*sl,sand),1.0,0.3);
    det=mix(det, mix(vec3(0.16,0.14,0.13),sat,
      (AIRLESS ? 0.85 : 0.35)




      )*(0.45+0.55*rl), rock*0.85);
    det=mix(det, sn.rgb*1.05, clamp(snow,0.0,1.0)*(1.0-rock*0.5));
    det*=0.8+0.4*vno(WIDE*0.6);
    alb=mix(sat,det,near*0.9*(1.0-0.92*city));
    float hd=mix(mix(mix(0.6,g.a,uMp.z),rk.a,rock),sn.a,clamp(snow,0.0,1.0));
    vec3 dpx=dFdx(localP), dpy=dFdy(localP), r1=cross(dpy,N), r2=cross(N,dpx); float dj=dot(dpx,r1);
    n=normalize(abs(dj)*N-0.006*near*sign(dj)*(dFdx(hd)*r1+dFdy(hd)*r2));
    // the hidden walls between patches stand upright but are lit as the ground beside them: no tilt there
    float wall=smoothstep(0.35,0.12,abs(dj)/max(length(cross(dpx,dpy)),1e-20));
    n=normalize(mix(n,N,wall));
    // and within a few kilometres, real relief: the leading material is marched for parallax, with its own shadows
    float pk=(1.0-smoothstep(1.2,5.0,dist))*(1.0-city);
    if(DUSTY)
    pk*=mix(0.38,1.0,rock);

    if(pk>0.01){
      float gLay=snow>0.5 ? snL : rock>0.45 ? uMl.y : sand>0.5 ? (pat>0.5 ? uMp.x : uMl.w) : uMl.x;
      Rk gp=gndMat(wp,N,V,uSun,gLay,gLay==uMl.y ? 4.0 : beach>0.35 ? 13.0 : 7.0,beach>0.35 ? 0.05 : 0.075);
      float gk=pk*(1.0-0.68*beach)*(gLay==uMl.x ? 0.4*uMp.z : gLay==uMp.x ? 0.45 : 1.0);
      if(sand>0.5) gk*=mix(1.0,smoothstep(0.0,0.35,abs(pat-0.5)),step(0.001,pat)*step(rock,0.45)*step(snow,0.5));
      n=normalize(mix(n,gp.n,gk*0.85));
      alb*=mix(1.0,(0.45+0.55*gp.sh)*(0.55+0.85*gp.h),gk);
      }
      // strong on rock and sand, gentle on grass
  }
#ifndef GAS
  if(uSeam>0.0){
    /* the comet (v96). Its map gives the big blocks: how deep the gaps are, their light, how much sky they see. The stone itself is rock-smasher's, with
       parallax, in sizes that follow the distance: two at a time, fading into each other, so it is as sharp from the ground as from space */
    vec3 gm=texture(tNight,uv).rgb;
    vec2 tx=vec2(1.0/2048.0,1.0/1024.0);
    float cl=max(sqrt(1.0-up.z*up.z),0.05), rr=1.0+h/${R}.0, bf=smoothstep(60.0,900.0,dist);
    if(bf>0.0){
      float gx=texture(tNight,uv+vec2(tx.x,0.0)).g-texture(tNight,uv-vec2(tx.x,0.0)).g, gy=texture(tNight,uv+vec2(0.0,tx.y)).g-texture(tNight,uv-vec2(0.0,tx.y)).g;
      vec3 ea=normalize(vec3(-up.y,up.x,1e-5)), no=cross(up,ea);
      n=normalize(n-(ea*gx/(cl*2.0*6.2831853/2048.0)+no*gy/(2.0*3.14159265/1024.0))/(3.5*rr)*0.55*bf);
    }
    vec3 P=up*(${R}.0+h);
    float warm=0.0, lv=log2(max(dist,0.02)*0.16), k0=floor(lv), a=smoothstep(0.44,0.56,lv-k0), sh=0.0, hh=0.0;
    vec3 ra=vec3(0.0), rn=vec3(0.0);
    for(int i=0;i<2;i++){
      float wt=i==0 ? 1.0-a : a;
      if(wt<=0.004) continue;
      float tl=exp2(-(k0+float(i)));
      vec3 q=tl>0.0156 ? localP+uOff : P;
      float v1=vno(P*tl*0.31), v2=vno(P*tl*0.083+4.0), em=smoothstep(0.50,0.62,v2+0.25*(v1-0.5))*(1.0-smoothstep(300.0,1500.0,dist));
      Rk r=rkMat(q+float(i)*0.37,n,V,uSun,em>0.02 ? 0.0 : 5.0,tl,0.085); // near the ground some of it is crust that still glows in its cracks
      ra+=mix(r.alb,vec3(0.030),em>0.02 ? max(r.hot,0.35) : 0.0)*(0.45+0.75*v1+0.35*v2)*wt;
      warm+=r.hot*em*wt;
      rn+=r.n*wt;
      sh+=r.sh*wt;
      hh+=r.h*wt;
    }
    n=normalize(mix(n,rn,0.80));
    float g=dot(ra,vec3(0.333))/0.022;
    alb=sat*sat*(4.6/(0.30+dot(sat,vec3(4.6))))*(0.45+0.60*min(g,2.2))*(0.35+0.65*sh)*(0.6+0.6*hh);
    seamA=gm.b*(0.55+0.45*hh);
    float hot=pow(gm.r,1.6)*(0.75+0.5*vno(up*60.0+uTime*0.10));
    seamE=(vec3(1.0,0.34,0.05)*hot*4.5+vec3(1.0,0.66,0.22)*hot*hot*13.0)*(0.55+0.45*hh)*(1.0-smoothstep(0.05,0.5,uCrack));
    seamE+=(vec3(1.0,0.30,0.04)*warm*0.9+vec3(1.0,0.62,0.20)*warm*warm*2.2)*(1.0-smoothstep(0.05,0.5,uCrack));
    vec3 H=normalize(uSun+V);
    float sp=pow(max(dot(n,H),0.0),38.0)*max(dot(n,uSun),0.0)*sh*gm.b;
    seamE+=(vec3(0.30,0.42,0.70)*0.30+sat*2.0)*sp;
  }
  // craters by arithmetic, where the dust's own do not show (dryLook, wideLook)
  float pitK=uLook<1.5 ? 1.0 : uWide>0.0 ? smoothstep(900.0,1700.0,dist) : smoothstep(60.0,170.0,dist);
  if(AIRLESS && uSeam<=0.0 && pitK>0.0)
  {
    float w0=max(dist*0.05,0.004), k=log2(w0), a=fract(k), s0=exp2(floor(k));
    vec3 q=up*${R}.0;
    vec3 b=vec3(0.0); // three sizes that follow the distance and fade into each other; the smallest need the ground's own finer position
    vec3 q1=localP+uOff;
#define PIT(sz) pits(((sz)<0.03 ? q1 : q)/(sz)+3.1)
    b+=PIT(s0)*(1.0-a)+PIT(s0*2.0)+PIT(s0*4.0)*a;
    b-=up*dot(b,up);
    n=normalize(n+b*PITS*pitK*(1.0-smoothstep(3000.0,14000.0,dist)));
    alb*=1.0+0.10*pitK*dot(b,b);
    }
#endif
  if(iceK>0.0 && near<1.0) alb=mix(alb,iceC,iceK*(1.0-near*0.8)*(1.0-0.55*smoothstep(0.25,0.6,1.0-dot(n,up))));
  // deformed ground: broken rock in layers, scoria and lava textures up close, a molten band and the stone core far down
  float rag=smoothstep(60.0,900.0,dist), molten=0.0, cutK=mix(smoothstep(0.004,0.06,cut),cut>1.0 && rag>0.0 ? smoothstep(1.0,5.0,cut-9.0*vno(up*55.0)-5.0*vno(up*190.0)) : 0.0,rag), // seen from high up, the edge of open ground is broken by noise
     rkHot=0.0, farHot=0.0; vec3 rkSpec=vec3(0.0);
#ifndef CLEAN
  cutK=max(cutK,tinyK*smoothstep(0.004,0.06,cut));
  if(cutK>0.0 || burn>0.01){
    float nr=1.0-smoothstep(4.0,60.0,dist); // (near is 0 where landlook.js makes the ground, and with it holes had lost their rock from close by, v109 to v117)
    float depth=cut/${R}.0, band=0.5+0.5*sin(cut*2.6+vno(up*900.0)*4.0);
    vec3 rock=mix(vec3(0.20,0.15,0.11),vec3(0.075,0.062,0.058),band)*(0.75+0.5*vno(up*2600.0));
    if(nr>0.0){ vec3 wp=localP+uOff; vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z;
      // rock-smasher materials with parallax (pom.js): floors pool into plates of magma crust, walls are basalt, with breccia near the rim
      float flat_=smoothstep(0.75,0.95,dot(N,up)), lay=flat_>0.5 ? 0.0 : (cut<1.2+vno(WIDE*0.8)*1.5 ? 6.0 : 5.0);
      vec3 Ng=cross(dFdx(localP),dFdy(localP)); // the way the face itself points: where a wall folds over, the smoothed normal would draw its rock out in long streaks
      Ng=normalize(N+2.0*Ng/max(length(Ng),1e-20)*(dot(Ng,V)<0.0 ? -1.0 : 1.0));
      // three sizes, each fading into the next. (One size that followed the distance drew the rock out in rings round the eye, up to v117)
      float sz=clamp(log2(max(dist,0.01)/0.8)*0.62,0.0,2.0), s0=floor(min(sz,1.999)), sf=smoothstep(0.36,0.64,sz-s0);
      Rk rk;
      if(sf<1.0) rk=rkMat(wp,Ng,V,uSun,lay,2.4*exp2(-1.4*s0),0.08);
      if(sf>0.0){
        Rk r2=rkMat(wp,Ng,V,uSun,lay,2.4*exp2(-1.4*(s0+1.0)),0.08);
        if(sf>=1.0) rk=r2;
        else {
          rk.alb=mix(rk.alb,r2.alb,sf);
          rk.n=normalize(mix(rk.n,r2.n,sf));
          rk.sh=mix(rk.sh,r2.sh,sf);
          rk.hot=mix(rk.hot,r2.hot,sf);
          rk.h=mix(rk.h,r2.h,sf);
        }
      }
      rk.n=normalize(rk.n+0.6*(N-Ng));
      ${
        CAVES_OFF
          ? ''
          : `if(uSeam<=0.0){ // the beds a wall cuts through, pale and dark, warm and cold; molten rock stays as it is
        float bd=cut*(cut>6.0 ? 0.55 : 2.2)+vno(up*700.0)*3.0, b1=vno(vec3(bd,1.7,3.1)), b2=vno(vec3(bd*3.7,5.1,9.2));
        rk.alb*=mix(vec3(1.0),mix(vec3(2.6,2.75,3.0),vec3(6.6,5.0,3.6),smoothstep(0.35,0.65,b1))*(0.62+0.76*b2),(1.0-rk.hot)*mix(1.0,0.45,flat_));
      }`
      }
      rock=mix(rock,rk.alb*(0.35+0.65*rk.sh)*mix(1.0,0.75,flat_),nr*cutK); n=normalize(mix(n,rk.n,nr*cutK));
      rkHot=rk.hot*nr*cutK;
      vec3 Hh=normalize(uSun+V);
      rkSpec=vec3(1.0,0.95,0.9)*step(0.93,rk.spark)*pow(max(dot(normalize(rk.n+0.4*(vec3(fract(rk.spark*17.3),fract(rk.spark*71.9),fract(rk.spark*33.7))-0.5)),Hh),0.0),300.0)*14.0*rk.sh*nr*cutK*(1.0-rk.hot);
      }
    // from high up and from orbit: the same layers of rock-smasher material as on the broken pieces, at planet scale
    float farK=(1.0-nr)*cutK; if(farK>0.01){ float nz=vno(up*22.0); float lay=depth>0.30+0.08*nz ? 1.0 : depth>0.045+0.05*nz ? 0.0 : 5.0;
      Rk rk=rkMat(up*(1.0-depth),N,V,uSun,lay,mix(26.0,9.0,smoothstep(800.0,5000.0,dist)),0.07);
      float lumR=dot(rk.alb,vec3(0.33)), quiet=smoothstep(400.0,2500.0,dist)*(1.0-rk.hot);
      rk.alb*=mix(1.0,min(1.0,0.055/max(lumR,1e-3)),quiet);
      rk.n=normalize(mix(rk.n,N,quiet*0.55)); // pale grains smaller than a pixel would show as white specks
      rock=mix(rock,rk.alb*(lay<0.5 ? 1.0-0.8*rk.hot : 1.0)*(0.35+0.65*rk.sh)*mix(vec3(1.7),vec3(2.6,2.1,1.7)*(0.6+0.8*vno(up*48.0)),step(4.5,lay)),farK);
      n=normalize(mix(n,rk.n,farK*0.9));
      rkHot=max(rkHot,rk.hot*farK*smoothstep(0.02,0.16,depth));
      farHot=farK*clamp(0.25+depth*2.2,0.0,1.0);
      }
    float coreK=smoothstep(0.455,0.475,depth); molten=smoothstep(0.40,0.44,depth);
    if(uSeam>0.0){
      coreK=molten=0.0; // no heart and no melt in it, however deep the hole: dark rock with a little gold
      farHot*=0.12;
    }
    rock=mix(rock,vec3(0.055,0.022,0.014),max(coreK,molten*0.8));
    n=normalize(mix(n,N,molten*0.8)); // this deep it is all melt, like the core itself
#ifdef GAS
    {
      float lay=smoothstep(0.0,0.10,depth), rl=vno(up*70.0+uTime*0.03)*0.6+vno(up*260.0-uTime*0.05)*0.4;
      rock=mix(sat*vec3(0.55,0.42,0.33),vec3(0.05,0.022,0.012),lay)*(0.5+0.9*rl);
      n=N;
      rkSpec=vec3(0.0);
      rkHot=0.0;
      farHot=smoothstep(0.05,0.30,depth)*smoothstep(0.35,0.75,rl);
    }
    // torn-open cloud: darker decks below, then the heat of the deep
#endif
    alb=mix(alb,alb*0.16,clamp(burn,0.0,1.0)*0.88*(0.55+0.45*vno(up*1500.0)));   // scorched ground around the hole
    alb=mix(alb,rock,cutK);
    if(seaMask>0.5 && cut>0.05){
      float fall=1.0-smoothstep(14.0,70.0,cut+18.0*(vno(up*60.0)-0.5)), run=vno(up*90.0+vec3(0.0,uTime*0.2,cut*0.06-uTime*0.8))*0.6+vno(up*420.0+vec3(uTime*0.3,0.0,cut*0.1-uTime*1.1))*0.4;
      vec3 pour=mix(vec3(0.008,0.035,0.080),vec3(0.36,0.45,0.52),smoothstep(0.40,0.85,run)*smoothstep(2.0,45.0,cut));
      alb=mix(alb,pour,fall);
      n=normalize(mix(n,N,fall));
      rkHot*=1.0-fall;
      farHot*=1.0-fall;
    }
    }
    // the sea pours over the rim
#endif
#ifndef GAS
#ifndef CLEAN
  if(gWi>=0){ // dug by small craft: soil, clay, rubble and rock in columns (cells.js)
    float gone=wnEarth(N,up,alb,n);
    water*=1.0-gone;
  }
#endif
#endif
  float farHotK=smoothstep(0.0,0.3,farHot);                         // open rock does not go black with char
  float ndl=dot(n,uSun), day=smoothstep(-0.12,0.22,ndl);
  vec3 sL=sunAt(up*(${R}.0+h),uSun);
  float sA=dot(sL,vec3(0.3334));
  day*=min(sA,1.3);   // sL: the sunlight that gets here (light.js)
  float cs=gShade; vec3 sunCol, col;
#ifdef GAS




  if(uRing.z>0.5)
  {
    float t=-up.z/(abs(uSun.z)<1e-3 ? 1e-3 : uSun.z);
    if(t>0.0){
      float r=length(up+uSun*t);
      if(r>uRing.x && r<uRing.y) cs*=1.0-0.86*texture(tRing,vec2((r-uRing.x)/(uRing.y-uRing.x),0.5)).a;
    }
  }
  // the rings' shadow


  sunCol=vec3(1.0,0.97,0.93)*sL; float wr=max(dot(normalize(mix(n,up,uGsN>0 ? 0.12 : 0.35)),uSun)*0.86+0.14,0.0);
  col=alb*(sunCol*wr*1.25*cs*smoothstep(-0.10,0.10,dot(up,uSun))+vec3(0.055,0.06,0.07)*day);
#else
  if(AIRLESS){
  if(uTe.w>0.3 && uCov>0.03){
    vec3 sp=normalize(up+uSun*0.0012); vec4 slow=SLOWAT(sp);
    cs*=1.0-0.55*(uTe.w-0.3)/0.7*smoothstep(0.32,0.75,shadeOf(sp,wxAt(sp),slow));
  }
  if(HAZY){
  sunCol=vec3(1.0,0.74,0.48)*sL; float hz=smoothstep(-0.15,0.35,dot(up,uSun));
  col=alb*(sunCol*(0.35+0.65*max(dot(n,normalize(uSun+up)),0.0))*hz*0.60+vec3(0.05,0.028,0.012)*hz*sA);   // light that has come through the clouds: from everywhere at once, and orange
  } else if(DUSTY){
  sunCol=mix(vec3(0.95,0.72,0.55),vec3(1.0,0.93,0.84),smoothstep(0.0,0.4,dot(up,uSun)))*sL;
  sunCol=mix(sunCol,mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun)))*sL,uTe.w);
  col=alb*(sunCol*max(ndl,0.0)*1.85*cs*smoothstep(-0.02,0.06,dot(up,uSun))+mix(vec3(0.21,0.135,0.085),vec3(0.10,0.14,0.22),uTe.w)*day);   // the dusty sky lights the shadows
  } else {
  sunCol=mix(vec3(1.0,0.98,0.95),mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun))),uTe.w)*sL;
  col=alb*(sunCol*max(ndl,0.0)*2.3*cs*(uSeam>0.0 ? 1.0 : smoothstep(-0.02,0.03,dot(up,uSun)))*(1.0-0.17*uTe.w)*mix(1.0,seamA,0.7)+uFill*seamA*(uSeam>0.0 ? mix(vec3(17.0,12.0,9.0),vec3(1.0),smoothstep(-1.0,8.0,log2(max(dist,0.01)*0.1))) : vec3(1.0))+vec3(0.10,0.14,0.22)*day*uTe.w); // no air: hard light, black shadows, a trace of earthshine (at the comet, the light of its own bright gas)
  }
  } else {
  // cloud shadow
  if(dot(up,uSun)>-0.02 && (ndl>0.0 || water>0.0) || uLvN>0 || uWvN>0 || uIceN>0 || uFrost.w>0.0) /* v85: on the night side, and on slopes facing away, there is no sunlight for a cloud to take */ {
    if(CLOUDS_HERE>=0.0) cs*=CLOUDS_HERE;
    else cs*=cloudShade(up,uSun,SLOWAT(normalize(up+uSun*0.0012)));
  }
  sunCol=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun)))*sL;
  col=alb*(sunCol*max(ndl,0.0)*1.9*cs*smoothstep(-0.02,0.1,dot(up,uSun))+(uLook>0.5 && uLook<1.5 ? skyLight(n,up,dot(up,uSun))*skyK : vec3(0.10,0.14,0.22))*day);
  if(damp>0.0) col+=damp*(0.02+0.65*pow(1.0-clamp(dot(N,V),0.0,1.0),4.0))*vec3(0.42,0.56,0.74)*day; // wet sand shines
  }
#endif
${
  gas || SHADE_OFF
    ? ''
    : `{ // light thrown back by the lit ground round about: in shadow, on slopes that face away, and most of all inside a hole and under its overhanging walls
    float sunH=max(dot(up,uSun),0.0), un=1.0-clamp(max(ndl,0.0)*cs*1.3,0.0,1.0);
    col+=alb*sunCol*un*sunH*mix(0.07,1.15,smoothstep(0.02,0.4,cut)*(1.0-smoothstep(120.0,500.0,dist)))*(0.75-0.25*dot(n,up))*(AIRLESS ? 0.5 : 1.0);
  }`
}
#ifndef GAS
  if(AIRLESS){
  { float nightT=1.0-day; col+=alb*vec3(0.62,0.76,1.0)*0.010*uTe.w*nightT; }
  ${
    NIGHT_OLD
      ? ''
      : `{ // the same as further down, for worlds without air: by starlight
    float nk=(1.0-day)*(1.0-smoothstep(250.0,900.0,dist));
    if(nk>0.0){
      vec3 ml=normalize(up*0.75+normalize(cross(up,vec3(0.31,0.20,0.93)))*0.66);
      col+=(nightOf(alb)+0.03+0.05*smoothstep(0.0,0.6,cut))*vec3(0.70,0.80,1.0)*(max(dot(n,ml),0.0)*0.125+0.012)*nk;
    }
  }`
  }
  if(newSea>0.5){ // a sea the player has made: how deep it is here is known, so shallows are real shallows
    vec3 sp=localP+uOff;
    float w1=1.0-smoothstep(1.0,14.0,dist), w3=smoothstep(30.0,300.0,dist), w2=smoothstep(0.5,6.0,dist)*(1.0-smoothstep(40.0,220.0,dist));
    vec3 wv=vec3(0.0);
    if(w1>0.0){
      float ph=vno(sp*4.0)*5.0+vno(sp*13.0+uTime*0.1)*2.5;
      const vec3 D1=vec3(0.71,0.55,0.44), D2=vec3(-0.42,0.80,-0.43), D3=vec3(0.35,-0.52,0.78), D4=vec3(0.86,-0.32,-0.40);
      vec4 k4=vec4(52.0,90.0,141.0,224.0), f4=1.0-smoothstep(vec4(350.0),vec4(900.0),k4*dist);
      wv+=D1*cos(dot(sp,D1)*k4.x+uTime*0.7+ph)*0.055*f4.x+D2*cos(dot(sp,D2)*k4.y+uTime*0.95+ph*1.3)*0.05*f4.y+D3*cos(dot(sp,D3)*k4.z+uTime*1.2-ph)*0.045*f4.z+D4*cos(dot(sp,D4)*k4.w+uTime*1.5+ph*1.7)*0.04*f4.w;
      }
    if(w2>0.0) wv+=w2*0.09*(vno4(sp*5.0+vec3(uTime*0.12,uTime*0.1,0.0)).xyz-0.5);
    wv+=w3*0.05*(vno4(up*900.0+vec3(uTime*0.03,0.0,-uTime*0.03)).xyz-0.5);
    vec3 wn=normalize(up+wv), hv=normalize(uSun+V);
    float fr=0.02+0.98*pow(1.0-max(dot(wn,V),0.0),5.0), sunUp=max(dot(up,uSun),0.0), sh=exp(-deep*1.7), foam=smoothstep(0.05,0.0,deep-0.02*vno(up*3000.0+uTime*0.3))*(1.0-smoothstep(20.0,120.0,dist));
    vec3 body=mix(vec3(0.004,0.022,0.055)*(0.75+0.6*vno(up*7.0)),vec3(0.03,0.15,0.17),sh);
    body=mix(body,sat*0.45+vec3(0.0,0.04,0.045),exp(-deep*14.0)*0.7);
    body=mix(body,vec3(0.7,0.75,0.78),max(foam*0.6,w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.4));
    col=body*(sunCol*sunUp*1.9*cs+vec3(0.10,0.15,0.24)*day);
    vec3 skyC=mix(vec3(0.02),mix(vec3(0.30,0.48,0.75),vec3(0.75,0.45,0.30),1.0-smoothstep(0.0,0.35,dot(up,uSun))),uTe.w)*day;
    col=mix(col,skyC*0.7,fr*mix(0.9,0.5,w3));
    float gl=pow(max(dot(wn,hv),0.0),mix(900.0,70.0,w3));
    col+=sunCol*gl*mix(7.0,0.22,w3)*cs*step(0.0,dot(up,uSun));
    }
  }
#endif
#ifndef GAS
  if(!AIRLESS){
  if(water>0.5){ // the sea: deep blue, lighter over shelves, with waves at three sizes and the sun broken up by them
    vec3 sp=localP+uOff;
    float w1=1.0-smoothstep(1.0,14.0,dist), w2=smoothstep(0.5,6.0,dist)*(1.0-smoothstep(40.0,220.0,dist)), w3=smoothstep(30.0,300.0,dist);
    vec3 wv=vec3(0.0);
    if(w1>0.0){
      float ph=vno(sp*4.0)*5.0+vno(sp*13.0+uTime*0.1)*2.5;                                                       // trains of waves from five directions, 17 to 120 m long, their crests bent by noise
      const vec3 D1=vec3(0.71,0.55,0.44), D2=vec3(-0.42,0.80,-0.43), D3=vec3(0.35,-0.52,0.78), D4=vec3(0.86,-0.32,-0.40), D5=vec3(-0.61,-0.33,0.72);
      vec4 k4=vec4(52.0,90.0,141.0,224.0), f4=1.0-smoothstep(vec4(350.0),vec4(900.0),k4*dist);
      wv+=D1*cos(dot(sp,D1)*k4.x+uTime*0.7+ph)*0.055*f4.x+D2*cos(dot(sp,D2)*k4.y+uTime*0.95+ph*1.3)*0.05*f4.y+D3*cos(dot(sp,D3)*k4.z+uTime*1.2-ph)*0.045*f4.z+D4*cos(dot(sp,D4)*k4.w+uTime*1.5+ph*1.7)*0.04*f4.w
        +D5*cos(dot(sp,D5)*370.0+uTime*2.0+ph*2.1)*0.035*(1.0-smoothstep(350.0,900.0,370.0*dist)); }
    if(w2>0.0) wv+=w2*0.09*(vno4(sp*5.0+vec3(uTime*0.12,uTime*0.1,0.0)).xyz-0.5);
    ${WATER_OLD ? '' : '// '}if(w3>0.0) wv+=w3*0.05*(vno4(up*900.0+vec3(uTime*0.03,0.0,-uTime*0.03)).xyz-0.5);
    float tsF=0.0, tsH=0.0;
    if(uSeaOn>0.5){
      const vec2 tx=vec2(1.0/512.0,1.0/256.0);
      vec4 S0=0.125*(texture(tSea,uv+tx*0.5)+texture(tSea,uv-tx*0.5)+texture(tSea,uv+vec2(tx.x,-tx.y)*0.5)+texture(tSea,uv+vec2(-tx.x,tx.y)*0.5)+texture(tSea,uv+vec2(tx.x*1.5,0.0))+texture(tSea,uv-vec2(tx.x*1.5,0.0))+texture(tSea,uv+vec2(0.0,tx.y*1.5))+texture(tSea,uv-vec2(0.0,tx.y*1.5))); /* four cells round the spot: a hard hit leaves the grid ringing cell against cell, which showed as a chequered sea */
      float cl=max(length(up.xy),0.05), gx=(texture(tSea,uv+vec2(tx.x,0.0)).r-texture(tSea,uv-vec2(tx.x,0.0)).r)/cl, gy=texture(tSea,uv+vec2(0.0,tx.y)).r-texture(tSea,uv-vec2(0.0,tx.y)).r;
      vec3 E=vec3(-up.y,up.x,0.0)/cl, Nn=cross(up,E);
      wv-=(E*gx+Nn*gy)*1.6;
      tsH=S0.r;
      float web=vno(up*150.0+uTime*0.12)*0.55+vno(up*560.0-uTime*0.2)*0.45, w5=1.0-smoothstep(20.0,160.0,dist);
      if(w5>0.0) web=mix(web,abs(vno(sp*vec3(1.1)+uTime*0.15)*2.0-1.0)*0.6+abs(vno(sp*4.7-uTime*0.3)*2.0-1.0)*0.4,w5*0.8);
      tsF=clamp(S0.b*1.2,0.0,1.0)*smoothstep(0.75-0.36*S0.b,1.05-0.36*S0.b,web+0.25); /* never a solid sheet: even the thickest foam keeps its web, or the grid's cells show */
      /* foam in a web, thinning as it dies */
    }
${
  WATER_OLD
    ? `    // tsunamis (sea.js)
    vec3 wn=normalize(up+wv), hv=normalize(uSun+V); float fr=0.02+0.98*pow(1.0-max(dot(wn,V),0.0),5.0), sunUp=max(dot(up,uSun),0.0);
    float coast=0.0;
    if(textureLod(tWater,uv,5.0).r<0.998) /* open sea all round, as most of it is: no coast to look for */
    for(int i=0;i<4;i++){
      float a=float(i)*1.5708+0.4;
      vec2 q=vec2(cos(a)/max(0.25,length(up.xy)),sin(a)*2.0);
      coast+=1.0-texture(tWater,uv+q*0.0018).r;
    }
    float shelf=clamp(coast/2.4,0.0,1.0)*(0.75+0.5*vno(up*160.0));
    if(newSea>0.0) shelf=mix(shelf,exp(-deep*1.6)*0.8,newSea); /* the map has no depths, so shallows are where land is near */
    float lagoon=uLand>0.5 && cut<0.02 ? exp(max(bed,-1.0)*50.0)*(1.0-smoothstep(120.0,500.0,dist)) : 0.0; // the shallows, as surf.js has them from nearer by
    vec3 body=mix(vec3(0.004,0.020,0.055)*(0.75+0.6*vno(up*7.0)),vec3(0.03,0.16,0.19),shelf*(1.0-wet));
    body=mix(body,mix(vec3(0.04,0.15,0.16),vec3(0.05,0.32,0.33),1.0-smoothstep(0.42,0.66,abs(up.z))),lagoon);
    float churn=wet<=0.0 ? 0.0 : wet*0.4*smoothstep(0.4,0.8,vno(FA*up*90.0+uTime*0.12)*0.7+vno(FB*up*230.0-uTime*0.1)*0.4); /* turned two ways, so the noise's own grid does not show as squares */
    body=mix(body,vec3(0.5,0.6,0.62),churn);            // where the sea has just closed over a hole it stays white for a while
    body=mix(body,vec3(0.03,0.21,0.23),clamp(tsH*1.35,0.0,0.65));
    body=mix(body,vec3(0.72,0.78,0.80),clamp(tsF,0.0,0.85));   // a crest is green and see-through, then breaks
    body*=1.0-clamp(-tsH*1.6,0.0,0.6);   // troughs are dark
    float cap=w1<=0.0 ? 0.0 : w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.5;
    body=mix(body,vec3(0.7,0.75,0.78),cap); // whitecaps
    col=body*(sunCol*sunUp*1.9*cs+vec3(0.10,0.15,0.24)*day);
    vec3 skyC=mix(vec3(0.30,0.48,0.75),vec3(0.75,0.45,0.30),1.0-smoothstep(0.0,0.35,dot(up,uSun)))*day;
    col=mix(col,skyC*0.7,fr*mix(0.9,0.5,w3));
    float gl=pow(max(dot(wn,hv),0.0),mix(900.0,70.0,w3)); col+=sunCol*gl*mix(7.0,0.22,w3)*cs*step(0.0,dot(up,uSun));
    if(w1>0.0) col+=sunCol*(w1*step(0.985,vno(sp*240.0+uTime*3.0))*pow(max(dot(up,hv),0.0),24.0))*14.0*cs; `
    : `    // the same water as surf.js draws from nearer by (seafar.js)
    Swell sw=swellAt(up,dist,uTime,smoothstep(5.0,40.0,dist));
    float sunH=dot(up,uSun), sunUp=max(sunH,0.0), warmS=1.0-smoothstep(0.42,0.66,abs(up.z)), depS=newSea>0.5 ? deep*1000.0 : bed<0.0 ? -bed*1000.0 : 34.0;
    vec3 wn=normalize(up+wv+sw.tilt);
    float mu=dot(wn,V);
    if(mu<0.04){ wn=normalize(wn+V*(0.04-mu)); mu=0.04; }
    vec3 litS=sunCol*sunUp*1.9*cs+vec3(0.10,0.14,0.22)*day, sandS=mix(vec3(0.40,0.32,0.21),vec3(0.60,0.52,0.40),warmS), absS=mix(vec3(0.24,0.085,0.085),vec3(0.18,0.034,0.028),warmS);
    float pathS=depS*(1.0/max(sqrt(1.0-(1.0-mu*mu)*0.5625),0.35)+0.7), varS=0.030*mix(1.0,sw.rough,smoothstep(1.5,12.0,dist)), roughS=sqrt(varS);
    vec3 body=seaHue(depS,sw.green,warmS)*1.15*(1.0-exp(-pathS*0.17))+sandS*exp(-absS*pathS);
    float churn=wet<=0.0 ? 0.0 : wet*0.4*smoothstep(0.4,0.8,vno(FA*up*90.0+uTime*0.12)*0.7+vno(FB*up*230.0-uTime*0.1)*0.4);
    body=mix(body,vec3(0.5,0.6,0.62),churn);
    body=mix(body,vec3(0.03,0.21,0.23),clamp(tsH*1.35,0.0,0.65));
    body*=1.0-clamp(-tsH*1.6,0.0,0.6);
    col=body*litS;
    float frS=(0.02+0.98*pow(1.0-mu,5.0))*mix(1.0,0.62,smoothstep(0.02,0.16,roughS));
    vec3 rS=reflect(-V,wn);
    col=mix(col,skyOf(vec3(0.0,abs(dot(rS,up))+roughS*0.35,0.0),sunH,dot(normalize(rS),uSun))*day*mix(1.0,0.72,1.0-cs)*0.86,clamp(frS,0.0,1.0));
    if(sunH>-0.02) col+=sunCol*cs*sunIn(wn,V,uSun,mu,varS)*smoothstep(-0.02,0.05,sunH);
    float cap=w1<=0.0 ? 0.0 : w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.5;
    col=mix(col,vec3(0.72,0.78,0.80)*litS,max(cap,clamp(tsF,0.0,0.85)));
    `
} }
  if(uSeaOn>0.5 && water<0.5 && cut<0.02){
    float hi=texture(tSea,uv).a;
    if(hi>0.01){
      float lim=hi*0.55, k=(1.0-smoothstep(lim*0.55,lim,h+0.05*vno(up*400.0)))*smoothstep(0.01,0.06,hi); // the wave runs over low land: brown water, white at its edge
    float fr=smoothstep(lim*0.35,lim*0.8,h)*0.7+0.5*smoothstep(0.55,0.8,vno(up*300.0+uTime*0.2));
    vec3 mud=mix(vec3(0.085,0.075,0.055),vec3(0.55,0.56,0.54),clamp(fr,0.0,1.0));
    col=mix(col,mud*(sunCol*max(dot(up,uSun),0.0)*1.9*cs+vec3(0.08,0.11,0.16)*day),k*0.92);
    }
    }
  col+=mix(alb,vec3(0.02,0.03,0.05),water)*(vec3(0.62,0.76,1.0)*max(dot(n,MOONDIR),0.0)*0.040+vec3(0.004,0.005,0.008))*(1.0-day);   // moonlight and starlight
${
  NIGHT_OLD
    ? ''
    : `  {
    // low down the eye has got used to the dark: the ground and what is dug in it can be made out. With no moon up, the
    // light of the sky comes in at a slant, so that holes keep their shadows
    float nk=(1.0-day)*(1.0-smoothstep(250.0,900.0,dist));
    if(nk>0.0){
      vec3 side=normalize(up*0.75+normalize(cross(up,vec3(0.31,0.20,0.93)))*0.66), ml=normalize(mix(side,MOONDIR,smoothstep(0.05,0.35,dot(up,MOONDIR))));
      col+=mix(nightOf(alb)+0.045+0.06*smoothstep(0.0,0.6,cut),vec3(0.03,0.045,0.07),water)*(DUSTY ? vec3(1.30,1.10,1.05) : vec3(0.62,0.76,1.0))*(max(dot(n,ml),0.0)*0.155+0.018)*nk;
    }
  }
`
}  if(water>0.5) col+=vec3(0.62,0.76,1.0)*pow(max(dot(n,normalize(MOONDIR+V)),0.0),60.0)*0.05*(1.0-day)*step(0.0,dot(up,MOONDIR));
  // city lights on the night side
  float night=max(1.0-smoothstep(-0.15,0.05,dot(up,uSun)),1.0-smoothstep(0.04,0.30,sA));

  {
    float nl=night>0.0 ? pow(max(texture(tNight,uv).r-0.20,0.0)*1.25,1.25)*1.3*night*(1.0-iceK) : 0.0;
    if(nl>0.003 && uBoN>0) nl*=lampsOn(up);
    nl*=1.0-smoothstep(0.02,0.35,uCrack);
#ifndef GAS
    nl*=1.0-gAsh; // nobody lives on a volcano at work
#endif
    ${
      NIGHT_OLD
        ? ''
        : 'nl*=smoothstep(300.0,900.0,dist)*(1.0-smoothstep(0.02,0.4,cut)); // the map of the lights is made for space: a pixel of it is a town'
    }
    float cl=1.0-smoothstep(40.0,400.0,dist);
    if(cl>0.0 && nl>0.003){
      vec3 q=localP+uOff;
      float d1=vno(q*7.0), d2=vno(q*23.0+3.0), st=max(1.0-abs(vno(q*2.3)*2.0-1.0)*9.0,0.0)*0.35;
      nl=mix(nl,nl*(0.012+0.75*pow(d2,7.0)*(1.0-smoothstep(2.0,40.0,dist))+0.22*pow(d1,4.0)+0.10*st),cl)*step(water,0.5);
    }
    col+=vec3(1.0,0.72,0.38)*nl*1.6;
  }
  // close up they break into streets and windows
  }
#endif
  if(uSeam>0.0){
    col+=seamE*(1.0-smoothstep(0.0,0.05,cut));
  }
  // a world whose seams give their own light (the comet). Up to v74 this sat inside the part left out for worlds without air, so it never ran
  if(uLpC[0].b>0.0 || uLpC[1].b>0.0 || uLpC[2].b>0.0) col+=mix(alb,vec3(0.05,0.07,0.09),water)*lamps(uTurn*(-V*dist*uBs.x),uTurn*n);   // the ship's engines and burning meteors light the land
  if(DUSTY && !HAZY)
  {
    float far=smoothstep(60.0,700.0,dist), by=0.0;
    for(int i=0;i<3;i++) by=max(by,step(length(up-uSto[i].xyz),uSto[i].w*1.6)); // no storm reaches this far, however torn its edge
    if(far>0.0 && by>0.0){
      vec3 q=up*vec3(9.0,9.0,12.0);
      float a=vno(q+vec3(uTime*0.02,0.0,0.0)), b=vno(q*4.3+a*2.5-vec3(0.0,uTime*0.05,0.0)), e=vno(q*17.0+b*2.0+uTime*0.04);
      float s=stormAt(up,(a-0.5)*0.75+(b-0.5)*0.35)*(1.0-uTe.w);
      if(s>0.0){
        float puff=0.45+0.55*b+0.35*(e-0.5);
        col=mix(col,vec3(0.62,0.40,0.235)*(sunCol*max(dot(up,uSun)+0.10*(b-e),0.0)*1.15+vec3(0.02))*(0.30+1.05*puff),clamp(s*(0.62+0.9*puff),0.0,0.97)*far);
      }
    }
  }
  // a dust storm from above

#ifdef GAS
  if(cut>60.0){
    float dp=cut/${R}.0, a=vno(up*19.0+vec3(0.0,uTime*0.05,uTime*0.03)), b=1.0-abs(vno(up*52.0+a*4.0-uTime*0.06)*2.0-1.0), k=smoothstep(0.035,0.30,dp)*(0.10+1.25*a*a*b);
    emit(col,mix(vec3(0.75,0.10,0.012),vec3(2.1,0.80,0.15),min(k*1.3,1.0))*k*1.5);
  }
  // the heat of the deep, shining up through the pit
  for(int i=0;i<2;i++) if(uBolt[i].w>0.004){
    float d=length(up-uBolt[i].xyz);
    col+=vec3(0.75,0.80,1.0)*uBolt[i].w*(exp(-d*d*1500.0)*1.8+exp(-d*d*130.0)*0.4)*(0.4+1.2*vno(up*90.0))*(1.0-0.85*day);
  }
#endif
  if(molten>0.0){
    float m1=vno(up*26.0+vec3(0.0,uTime*0.05,0.0)), m2=1.0-abs(vno(up*60.0+m1*3.0-uTime*0.08)*2.0-1.0), mh=clamp(0.25+0.55*m1+0.55*m2*m2-0.2*vno(up*170.0),0.0,1.2);
    emit(col,mix(vec3(0.55,0.05,0.005),vec3(2.6,0.95,0.13),mh*mh)*molten);
  }
  // heat: fresh craters glow with slowly flowing lava and throw firelight on the ground around them
  float hot=0.0, fireLight=0.0;
#ifndef CLEAN
  for(int i=0;i<${NCR};i++){
    float heat=uCrH[i].x;
    if(heat<0.004) break; /* the hottest come first */
    vec4 c=uCr[i];
    float t=length(up-c.xyz)/c.w; if(t>4.0) continue;
    float flow=vno(up*(3.0/c.w)+vec3(0.0,uTime*0.05,uTime*0.11))*vno(up*(11.0/c.w)-vec3(uTime*0.17,0.0,uTime*0.07));
    float floorK=smoothstep(1.0,0.45,t), wallK=smoothstep(1.2,0.85,t)*(1.0-floorK);
    float vein=smoothstep(0.10,0.26,flow);                                  // lava runs in channels across dark crust
    hot+=heat*(floorK*(0.10+1.1*vein)+wallK*0.35*vein)*(0.2+0.8*cutK);
    fireLight+=heat*exp(-t*t*0.6)*(0.75+0.25*sin(uTime*6.0+t*5.0)); }
#endif
#ifndef GAS
#ifndef CLEAN
  if(gWi>=0){
    float gl=wnGlow();
    if(gl>0.0) emit(col,mix(vec3(1.7,0.26,0.03),vec3(3.6,1.35,0.26),clamp(gl,0.0,1.0))*gl*1.5);
  }
#endif
#endif
  hot=min(hot,1.4)*(1.0-0.93*wet)*(uSeam>0.0 ? 0.25 : 1.0);
  fireLight*=1.0-0.6*wet;
  float crK=max(clamp(hot,0.0,1.0),farHot);
  if(uSeam>0.0) rkHot*=0.3;
  hot*=1.0-0.65*rag*cutK; // from orbit the glow comes from the cracks between the plates, not a flat fill
  emit(col,mix(vec3(1.5,0.3,0.03),vec3(5.0,2.6,0.6),rkHot*crK)*rkHot*(0.12+1.1*crK));
  col+=rkSpec*max(dot(n,uSun),0.0); // molten cracks between the plates, and glints
  emit(col,mix(vec3(1.3,0.22,0.03),vec3(2.2,1.0,0.25),clamp(hot,0.0,1.0))*hot*0.4);
  col+=alb*vec3(1.0,0.38,0.1)*min(fireLight,1.5)*0.3;                       // firelight on the ground around
  if(uWvN>0) wavesOver(col,up,water,cs);
  if(uFireOn>0.5){
    // spreading fire and the char it leaves (the simulation is a coarse grid; noise bends the lookup so fronts are ragged, never square)
    vec3 wd=normalize(up+(vno4(up*40.0).xyz-0.5)*0.035+(vno4(up*600.0).xyz-0.5)*0.0035+(dist<4000.0 ? (vno4(up*9000.0).xyz-0.5)*0.0003 : vec3(0.0))); // the last is 2 km of wander: less than a pixel from further out
    vec2 fuv=vec2(atan(wd.y,wd.x)/6.2831853+0.5,asin(clamp(wd.z,-1.0,1.0))/3.14159265+0.5); const vec2 fh=vec2(0.5/256.0,0.5/128.0);
    vec2 fs=0.25*(texture(tFire,fuv+fh).rg+texture(tFire,fuv-fh).rg+texture(tFire,fuv+vec2(fh.x,-fh.y)).rg+texture(tFire,fuv+vec2(-fh.x,fh.y)).rg);
    if(uSeam>0.0) fs.r*=0.22; // bare rock in the cold: a hit glows and goes out, it does not burn
    if(fs.r+fs.g>0.004){
      // flame detail follows the camera in three fixed sizes that fade into each other (a size that changed smoothly with distance would smear into streaks)
      float fl=smoothstep(30.0,1200.0,dist)*2.0, k0=min(floor(fl),2.0), kf=smoothstep(0.2,0.8,fl-k0), fq=1000.0*pow(0.216,k0);
      float en=vno(up*300.0+3.0), cutF=0.1+0.06*en;
      float fire=clamp((fs.r-cutF)*1.25*(0.6+0.9*en),0.0,1.0), chr=clamp((fs.g-cutF*0.7)*1.15,0.0,1.0);
      col=mix(col,col*0.07,chr*0.92*(1.0-0.75*farHotK)*(1.0-0.45*water*(1.0-uCrack))*(0.7+0.3*vno(up*300.0)));
      if(fire>0.0){
        vec3 fq3=up*(1.0-cut/${R}.0)*fq;
        float I=fire*flameI(fq3);
        if(kf>0.001) I=mix(I,fire*flameI(fq3*0.216),kf); // by position, so flames do not stretch down the walls of a hole
        vec3 fc=mix(vec3(0.9,0.09,0.01),vec3(1.0,0.42,0.05),smoothstep(0.12,0.5,I)); fc=mix(fc,vec3(1.0,0.82,0.3),smoothstep(0.6,1.1,I));
        col=mix(col,col*0.25,fire*0.6); col+=fc*I*(1.0-water*0.2*(1.0-uCrack)); col+=alb*vec3(1.0,0.4,0.1)*fire*0.25; } } }
#ifdef GAS
  if(uPeel>0.5){
    gEm=0.0;
    vec3 pc=peeled(up,n,V,sunCol*cs,day);
    float st=0.0;
    for(int i=0;i<8;i++){
      if(i>=uGsN) break;
      float k=length(up-uGs[i].xyz)/uGs[i].w;
      st=max(st,uGe[i].w*smoothstep(1.3,0.2,k));
    }
    col=pc*(1.0-0.35*st);
    if(uPeel>1.5) emit(col,vec3(2.2,0.7,0.12)*st*0.5);
  }
  // what lies under the clouds
#endif
#ifndef GAS
  if(uVac.x+uVac.y>0.0){ // a sea without air: it boils, freezes over in plates, and the vapour comes down as snow
    float wk=max(water,newSea)*(1.0-iceK), sun1=max(dot(up,uSun),0.0), q1=vno(up*36.0+vec3(0.0,uTime*0.10,0.0)), q2=vno(up*165.0-vec3(uTime*0.22,0.0,0.0)), q3=vno(up*690.0+uTime*0.5), nr=1.0-smoothstep(6.0,90.0,dist);
    vec3 wp=localP+uOff;
    if(wk>0.0 && uVac.x>0.0){
      float c4=nr>0.0 ? 1.0-abs(vno(WIDE*2.6+vec3(0.0,0.0,uTime*0.9))*2.0-1.0) : q3;
      float b=smoothstep(0.55-0.35*uVac.x,0.95-0.25*uVac.x,q1*0.35+q2*0.35+mix(q3,c4,nr)*0.30+0.12);
      col=mix(col,vec3(0.74,0.81,0.86)*(sunCol*sun1*1.35+vec3(0.012,0.016,0.024)),b*uVac.x*0.92*wk);
    }
    if(uVac.y>0.0){
      float t=vno(up*11.0)*0.42+vno(up*47.0)*0.33+vno(up*210.0)*0.25, k=smoothstep(t-0.10,t+0.06,uVac.y*1.12), e=abs(vno(up*70.0+t*2.0)*2.0-1.0)+0.10*smoothstep(0.35,0.65,vno(up*52.0+4.0)), e2=1.0, dn=0.5;
      if(nr>0.0){
        vec3 b2=(vno4(WIDE*3.1).xyz-0.5)*0.22;
        float s1=9.0, s2=9.0;
        vec3 c0=floor(wp*1.3+b2), cf=fract(wp*1.3+b2);
        for(int i=0;i<27;i++){
          vec3 g=vec3(float(i%3),float((i/3)%3),float(i/9))-1.0;
          vec3 r=g+rnd3(c0+g)-cf;
          float dd=dot(r,r);
          if(dd<s1){
            s2=s1;
            s1=dd;
          } else if(dd<s2) s2=dd;
        }
        e2=sqrt(s2)-sqrt(s1);
        dn=vno(WIDE*0.7+vec3(0.0,3.0,0.0))*0.5+vno(WIDE*3.3)*0.3+vno(wp*17.0)*0.2;
      }
      float crk=wk*max(smoothstep(0.09,0.015,e)*(1.0-nr),nr*0.85*smoothstep(0.055,0.015,e2)*smoothstep(0.30,0.55,vno(WIDE*0.55+9.0)));
      float sl=clamp(dot(n,up),0.0,1.0);
      k*=mix(0.62+0.38*smoothstep(0.75,0.95,sl),1.0,wk);
      vec3 sn=mix(vec3(0.80,0.85,0.90),vec3(0.96,0.97,0.99),vno(up*900.0));
      sn*=mix(1.0,0.62+0.62*dn,nr);
      sn=mix(sn,vec3(0.10,0.26,0.36),crk*0.80);
      float gl=step(0.93,vno(wp*60.0+n*2.0))*nr;
      vec3 nn=normalize(mix(n,up,0.35*wk));
      col=mix(col,sn*(sunCol*max(dot(nn,uSun),0.0)*1.30*cs+vec3(0.006,0.009,0.015))+vec3(1.0)*gl*sun1*1.2,k*0.94);
      }
      }
#endif
  float frz=0.0;
  if(uFrost.w>0.0){
    // frozen by the cold bolt: ferns of frost at the front, then clear blue ice with the land showing dimly through
    float fa=acos(clamp(dot(up,uFrost.xyz),-1.0,1.0)), f1=vno(up*6.0), f2=vno(up*27.0+f1*2.0), f3=vno(up*118.0+f2*2.0), run=uFrost.w-fa+(f1-0.5)*0.34+(f2-0.5)*0.17+(f3-0.5)*0.06;
    frz=smoothstep(0.0,0.16,run);
    if(run>-0.10){
      float r1=1.0-abs(f2*2.0-1.0), r2=1.0-abs(vno(up*74.0+f3)*2.0-1.0), r3=1.0-abs(vno(up*380.0)*2.0-1.0), vein=pow(r1,9.0)*0.7+pow(r2,8.0)*0.5+pow(r3,7.0)*0.25*(1.0-smoothstep(2000.0,12000.0,dist)), lb=clamp(dot(alb,vec3(0.3,0.5,0.2))*2.6,0.0,1.0);
      vec3 in2=normalize(n+(vec3(f3,vno(up*121.0+9.0),f2)-0.5)*0.30), Hf=normalize(uSun+V);
      float sd=max(dot(in2,uSun),0.0)*step(0.0,dot(up,uSun)+0.05);
      vec3 ib=mix(vec3(0.07,0.20,0.30),vec3(0.50,0.70,0.82),clamp(0.25+0.75*f1*f1+0.35*lb+(f3-0.5)*0.4,0.0,1.0));
      ib=mix(ib,vec3(0.90,0.96,1.0),clamp(vein,0.0,1.0));
      vec3 ic=ib*(sunCol*sd*1.75*cs+vec3(0.012,0.020,0.034))+sunCol*pow(max(dot(in2,Hf),0.0),90.0)*1.5*cs*step(0.0,dot(up,uSun))+vec3(0.10,0.25,0.42)*pow(1.0-max(dot(N,V),0.0),3.0)*0.35*smoothstep(-0.2,0.3,dot(up,uSun));
      col=mix(col,ic,frz*0.97);
      gEm*=1.0-frz;
      float fr=exp(-pow(run/0.028,2.0))+0.35*exp(-abs(run)*22.0);
      col+=vec3(0.42,0.78,1.15)*fr*(0.35+1.1*r2*r2)*step(uFrost.w,3.5)*0.9;
      }
      }
  if(uBulge.w>1.0){
    float bd=length(up-uBulge.xyz), bk=min(uBulge.w/240.0,1.2)*exp(-bd*bd*26.0);
    if(bk>0.02){
      float cr=min(abs(vno(up*21.0+vno(up*60.0))*2.0-1.0),abs(vno(up*47.0+5.0)*2.0-1.0)*1.6);
      emit(col,vec3(3.4,0.95,0.14)*smoothstep(0.02+0.10*bk,0.0,cr)*bk*(0.8+0.4*sin(uTime*23.0+up.x*40.0))+vec3(0.9,0.16,0.02)*bk*bk*0.18);
    }
  }
  // the ground splits over what is coming up
  if(uBurnt.w>0.0){
    float kb=smoothstep(0.05,0.45,uBurnt.w-acos(clamp(dot(up,uBurnt.xyz),-1.0,1.0))+0.25*(vno(up*9.0)-0.5)), lb=dot(col,vec3(0.3,0.5,0.2));
    col=mix(col,mix(vec3(0.95,0.64,0.46)*lb*(0.45+0.9*vno(up*46.0)*vno(up*170.0)*2.0),col*vec3(0.62,0.58,0.60),water),kb*0.95);
  }
  // where the sky has burned off: no green left, a dull sea
  // damage: scorched, glowing scars, and the cracks that open before the end
  vec4 sc=uScar>0.5 ? texture(tScar,uv) : vec4(0.0); // nothing has struck here yet: the map is empty
  col=mix(col,col*0.12,clamp(sc.g*1.2,0.0,1.0)*(1.0-0.75*farHotK)*(1.0-water*(1.0-uCrack)));
  if(sc.b>0.01 && uCrack<0.5){
    float melt=sc.b*max(smoothstep(45.0,125.0,cut),smoothstep(0.15,0.75,sc.b)*0.85*step(cut,20.0))*(0.45+0.9*vno(up*260.0+uTime*0.12));
    emit(col,mix(vec3(1.6,0.22,0.02),vec3(4.2,1.7,0.3),melt)*melt*1.5);
  }
  // the floor of a fissure
  if(sc.r>0.0 && dist>150.0){
    float lava=(1.0-water)*sc.r*(0.6+0.8*vno(up*220.0+uTime*0.2))*smoothstep(150.0,900.0,dist); // the orbit-scale glow; up close the craters light themselves
    emit(col,vec3(3.2,0.8,0.12)*lava*lava*(0.03+0.3*smoothstep(0.5,0.78,vno(up*70.0+uTime*0.03)))); // from orbit: veins of lava in a dark hole, not a white disc
  }
  if(uLvN>0 ${CAVES_OFF ? '' : '&& (cut<0.02 || dot(N,up)>0.2)'}) lavaOver(col,up,N,V,dist,uTime,cs);
  if(uCrack>0.001 && uFrost.w>2.0){ // glass breaking: white lines that start where it was struck and race round
    vec2 c=uN1>0 ? crackPlan(jagPlan(up)) : vec2(9.0);
    float d=acos(clamp(dot(up,uShat.xyz),-1.0,1.0)), ran=smoothstep(0.0,0.10,uShat.w-d), ran2=smoothstep(0.25,0.7,uShat.w-d), r=0.6+0.8*vno(up*60.0), w1=(0.003+0.007*uCrack)*r, o1=smoothstep(w1,w1*0.2,c.x)*ran, o2=smoothstep(w1*0.6,w1*0.1,c.y)*ran2, star=0.0;
    {
      float an=vno(up*13.0+uShat.xyz*3.0), s2=abs(vno(up*150.0+an*3.0)*2.0-1.0);
      star=smoothstep(0.10,0.0,s2)*ran*exp(-d*3.2)*0.8;
    }
    float lt=0.10+0.90*smoothstep(-0.1,0.4,dot(up,uSun));
    vec3 deepb=vec3(0.01,0.05,0.09);
    float wide=smoothstep(0.55,1.0,uCrack);
    col=mix(col,mix(vec3(0.90,0.97,1.0)*1.25*lt,deepb,wide*smoothstep(0.5,1.0,o1)),clamp(o1+o2*0.8+star,0.0,1.0));
    col+=vec3(0.30,0.62,1.0)*(smoothstep(w1*7.0,w1,c.x)*ran*0.22+exp(-abs(uShat.w-d)*26.0)*0.45)*lt;
    }
  else if(uCrack>0.001){
    // the cracks are the real break lines (see planFracture): main ones open first, the finer ones follow
    vec2 c=uN1>0 ? crackPlan(jagPlan(up)) : vec2(crackLine(up),9.0);
    float rough=0.6+0.8*vno(up*60.0), w1=(0.0035+0.013*uCrack*uCrack)*rough, w2=(0.002+0.0065*uCrack)*rough;
    float open=smoothstep(w1,w1*0.25,c.x), fine=smoothstep(w2,w2*0.25,c.y)*smoothstep(0.35,0.8,uCrack);
    float halo=smoothstep(w1*4.0,w1,c.x)*0.1;
    if(uCold>0.5){
      col*=1.0-0.93*clamp(open+fine*0.8+halo*3.0,0.0,1.0);
      emit(col,vec3(1.1,0.16,0.02)*open*open*smoothstep(0.80,1.0,uCrack)*(0.25+0.9*vno(up*40.0+uTime*0.05))*0.55); /* a cold world opens into the dark; only right at the end does a dull red show far down */
    } else col=mix(col,col*0.3,uCrack*0.6);
    if(uCold<0.5) emit(col,vec3(3.0,0.8,0.12)*(open+fine*0.75+halo)*uCrack*(1.2+sin(uTime*9.0+up.x*30.0)*0.3));
    }
  if(uIceN>0){
    // the cold beam's track: rime over whatever is there, burning or not, with ferns at the edge and clear blue ice in the middle
    float ic=9.0;
    for(int i=0;i<${NICE};i++) if(i<uIceN) ic=min(ic,acos(clamp(dot(up,uIce[i].xyz),-1.0,1.0))/uIce[i].w);
    if(ic<1.5){
      float g1=vno(up*31.0), g2=vno(up*96.0+g1*2.0), g3=vno(up*370.0+g2), run=1.0-ic+(g1-0.5)*0.55+(g2-0.5)*0.30+(g3-0.5)*0.12, on=smoothstep(0.0,0.20,run);
      if(on>0.003){
        float fern=pow(1.0-abs(g2*2.0-1.0),6.0)*0.8+pow(1.0-abs(g3*2.0-1.0),7.0)*0.4;
        vec3 in3=normalize(n+(vec3(g3,g2,g1)-0.5)*0.35);
        float s3=max(dot(in3,uSun),0.0);
        vec3 ib=mix(vec3(0.20,0.46,0.62),vec3(0.86,0.94,1.0),clamp(0.30+fern+0.5*(1.0-smoothstep(0.05,0.45,run)),0.0,1.0));
        float inear=1.0-smoothstep(1.0,14.0,dist);
        if(inear>0.0 && uMm.w>5.5){ // close by: cracked blue ice with rime lying on it
          vec3 iw=pow(abs(N),vec3(4.0));
          vec4 ice=triG2(uMm.w,(localP+uOff)*3.0,iw/(iw.x+iw.y+iw.z),smoothstep(0.42,0.58,vno(WIDE*1.7)*0.7+vno(WIDE*7.0)*0.3));
          ib=mix(ib,pow(ice.rgb,vec3(1.6))*2.1*(0.6+0.7*ice.a),0.75*inear);
        }
        col=mix(col,ib*(sunCol*s3*1.25*cs+vec3(0.030,0.052,0.085))+sunCol*pow(max(dot(in3,normalize(uSun+V)),0.0),70.0)*1.2*cs,on*0.96);
        gEm*=1.0-on;
      }
    }
  }
  if(!(dot(col,vec3(1.0))<1.0e4)){ col=vec3(0.0); gEm=0.0; }   // a pixel that came out as not-a-number would bloom into a star
  return col;
}`;
  const FRAG =
    LOG_PARS_F +
    (gas ? '' : 'varying vec4 vSlow;\nvarying float vCs;\n#define SLOWAT(p) vSlow\n#define CLOUDS_HERE vCs\n') +
    GROUND_GLSL +
    CUT_GLSL +
    (gas || SHADE_OFF ? '' : LAND_SHADE) +
    `
varying vec2 vUv; varying vec3 vN, vP, vDir; varying float vH, vDist, vCut, vBurn; uniform vec3 uEyeUp; 
` +
    (gas || LANDCACHE_OFF ? '' : TILE_GLSL) +
    `
#ifdef CLEAN
#define bored(p) false
#define cutOff(p) false
#define uCutG 0.0
#define VCUT 0.0
#define VBURN 0.0
#else
#define VCUT vCut
#define VBURN vBurn
#endif
void main(){
  float gH=${gas || LANDCACHE_OFF ? 'vH' : 'groundH()'};
  vec3 Pp=vP+uEyeUp;
  if(bored(Pp) || cutOff(Pp/${R}.0)) discard; // open ground over a hole, or the other half (slice.js)
` +
    LOG_F +
    `
#if !defined(GAS) && !defined(PAINT)
  if(uSeaNear>0.995 && uSub<0.5 && gH<-0.003 && VCUT<0.02){
    gl_FragColor=vec4(0.004,0.02,0.05,1.0);
    return;
  }
  // under the sea that surf.js draws, where it cannot be seen through
#endif
  vec3 N=${gas || LANDCACHE_OFF ? 'normalize(vN)' : 'groundN()'}; vec3 up=normalize(vP+uEyeUp);
#ifndef GAS
#ifndef CLEAN
  if(uWnN>0) wnLook(vP+uWp.xyz,up,N);
#endif
#endif
${gas ? '' : '#ifndef PAINT\n' + (SHADE_OFF ? '' : '  if(dot(N,uSun)>0.0 || gH<0.001) gShade*=landShade(vDir,N); // landshade.js\n') + (LANDCACHE_OFF ? '' : '  if(gH>-0.0005){ vec2 s=vec2(dot(vDir,uGa),dot(vDir,uGb)); rvLook(s,dot(N,up)); ' + (CONTACT_OFF ? '' : 'if(gShade>0.05) gShade*=rvShade(s,N); ') + '} // landcache.js\n') + '#endif\n'}  gl_FragColor=vec4(shadeGround(vUv,N,up,vP,gH,vDist,-normalize(vDir),VCUT,VBURN),1.0);
  gl_FragColor.a=1.0+gEm;
${gas || LANDCACHE_OFF ? '' : '#ifdef PAINT\n  gl_FragColor=gRa;\n  oRelief=gRb;\n  return;\n#endif\n'}  if(uCutG>0.0) gl_FragColor.rgb+=cutGlow(Pp/${R}.0);
  }`;
  // uEyeUp is reused per patch as "patch centre from planet centre" so `up` is exact (set in onBeforeRender)
  return { VERT, GROUND_GLSL, FRAG };
}
