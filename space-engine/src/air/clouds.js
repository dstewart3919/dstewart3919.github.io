/* The clouds up to about 900 km: a layer of real depth, marched in its own half-size picture and laid back over the
   scene by distance, so it can afford many more steps than when it was part of the air's shader. (From higher up the
   layer is a skin, and post.js draws it in full detail.)
   Same weather as everywhere else (weather.js): cover, wind, gaps over hits, and the shadows on the ground all agree.
   The light: each point asks how much cloud lies between it and the sun. Thick parts go grey underneath, thin edges
   glow when the sun is behind them. */
import { CLOUDS_MANY, SKIES_ALL } from '../engine/settings.js';
import * as Map_ from './cloudmap.js';
import { WEATHER_GLSL } from './weather.js';
import { R, MOBILE } from '../engine/world.js';
import { LIGHT_GLSL } from '../engine/light.js';

/* v86: the layer is 7 km thick. From well above it, 26 steps through it are finer than a pixel, so there half as many
   do, eased in between 40 and 160 km up. localStorage space-engine-clouds = many: always all of them */
const MANY = CLOUDS_MANY,
  FEW = 0.5;

const NC = SKIES_ALL ? (MOBILE ? 26 : 44) : MOBILE ? 21 : 36, // (v124: fewer, as they only lie where there is cloud)
  NS = MOBILE ? 3 : 4;

export const CLOUD_FS = `
precision highp float; precision highp sampler3D; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform sampler2D tDepth, tFire;
${WEATHER_GLSL}
uniform vec3 uEye, uSun, uCamX, uCamY, uCamZ; uniform float uLogFar; uniform vec3 uMoon; varying vec2 vUv;
${LIGHT_GLSL}
${Map_.GLSL}
const float R=${R}.0, RC0=${R + 2.5}, RC1=${R + 9.5};
vec2 rsi(vec3 o, vec3 d, float r){
  float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c;
  if(h<0.0) return vec2(1e9,-1e9);
  h=sqrt(h);
  return vec2(-b-h,-b+h);
}
float gFar;
// c: cover here. fine: how much small detail to eat into the edges
float dens(vec3 p, float c, float c0, float c1, float fine){ float h=(length(p)-c0)/(c1-c0); if(h<=0.0 || h>=1.0) return 0.0;
  float big=texture(tNoise,p*0.0052+vec3(uWt*0.008,0.3,uWt*0.005)).r*0.62+texture(tNoise,p*0.0135+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.38;             // towers and gaps, some 5 to 15 km across
  float crown=mix(0.20,1.0,smoothstep(0.41,0.63,big)*smoothstep(0.2,0.7,c));
  float prof=smoothstep(0.0,0.10,h)*(1.0-smoothstep(crown*0.45,crown,h));                     // flat bases, tops at every height
  prof=mix(prof,smoothstep(0.0,0.25,h)*smoothstep(1.0,0.45,h),gFar);
  if(prof<=0.0) return 0.0;
  float n=texture(tNoise,p*0.071+vec3(0.0,uWt*0.05,0.0)).r, nf=texture(tNoise,p*0.013+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.6+n*0.4;
  float near=clamp((c*1.25-0.04-(1.0-big)*0.95-n*0.30)*2.9*prof-(1.0-prof)*0.10,0.0,1.0), d=near;
  if(gFar>0.0) d=mix(near,clamp((c*1.15+prof*0.2-0.27-nf*0.5)*1.5,0.0,1.0)*prof,gFar);
  if(fine>0.0 && d>0.0){
    float e=texture(tNoise,p*0.23+vec3(uWt*0.06,0.0,0.0)).r*0.62+texture(tNoise,p*0.57-vec3(0.0,uWt*0.05,0.0)).r*0.38;
    d=clamp(d-(1.0-d)*mix(e,1.0-e,smoothstep(0.1,0.4,h))*0.75*fine,0.0,1.0)*1.12;
  }
  return d;
  }
  // wisps below, cauliflower on top
float hg(float m, float g){ return (1.0-g*g)/pow(1.0+g*g-2.0*g*m,1.5); }
void main(){
  float dz=texture(tDepth,vUv).r;
  vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
  float tScene=dz>=0.99999?1e9:(pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ));
  o0=vec4(0.0);
  o1=vec4(tScene,min(tScene,1e6),0.0,1.0);
  float eR=length(uEye), tca=-dot(uEye,rd);
  vec2 g0=rsi(uEye,rd,RC1);
  vec3 hp=normalize(uEye+rd*(g0.x>0.0 && g0.x<1e8 ? g0.x : g0.y>0.0 && g0.y<1e8 ? min(g0.y,tScene) : max(tca,0.0)));
  // cloudmap.js: from this ray's first cloud to its last, or nothing at all
  float cz=-tca/eR, sz=sqrt(max(1.0-cz*cz,1e-9)), cutA=0.0, cutB=1e9;
  bool map_=uCmOn>0.5;
  if(map_){
    vec2 in_=rsi(uEye,rd,RC0);
    float tA=max(g0.x,0.0), tB=g0.y;
    if(in_.x>0.0) tB=min(tB,in_.x);
    else if(in_.y>0.0 && in_.y<1e8) tA=max(tA,in_.y);
    tB=min(min(tB,tScene),tA+320.0);
    if(tB<=tA || g0.y<=0.0) return;
    gCx=atan(dot(rd,uCmY),dot(rd,uCmX))/uCmA.y+0.5;
    float aA=atan(tA*sz,eR+tA*cz), aB=atan(tB*sz,eR+tB*cz);
    vec2 k=textureLod(tCk,vec2(gCx,cmU(aA)),0.0).xy;
    if(k.x>cmU(aB) || k.y<0.0) return;
    float a1=uCmA.z+(uCmA.w-uCmA.z)*k.x*k.x, a2=uCmA.z+(uCmA.w-uCmA.z)*k.y*k.y, s1=sz*cos(a1)-cz*sin(a1), s2=sz*cos(a2)-cz*sin(a2);
    if(a1>aA && s1>0.0) cutA=eR*sin(a1)/s1;
    if(a2<aB && s2>0.0) cutB=eR*sin(a2)/s2;
  }
  Wx w=wxAt(hp);
  if(w.lift>3.0 && eR>RC1+w.lift){ g0=rsi(uEye,rd,RC1+w.lift); if(g0.x>0.0 && g0.x<1e8){ hp=normalize(uEye+rd*g0.x); w=wxAt(hp); } }
  float c0=RC0+w.lift*0.8, c1=RC1+w.lift+w.pile*w.pile*min(26.0,uWmax*0.2); vec3 wv=wind(hp); vec2 o=rsi(uEye,rd,c1), in_=rsi(uEye,rd,c0);
  vec2 fuv=vec2(atan(hp.y,hp.x)/6.2831853+0.5,asin(clamp(hp.z,-1.0,1.0))/3.14159265+0.5);
  vec2 ff=texture(tFire,fuv).rg;
  float burnt=clamp(ff.r*1.3,0.0,1.0), ash=clamp(ff.g,0.0,1.0);
  vec2 gd=rsi(uEye,rd,R); float thin=(1.0-0.8*burnt)*(gd.x>0.0 && tScene<1e8 && tScene>gd.x+70.0 ? 0.25 : 1.0);
  float tA=max(o.x,0.0), tB=o.y; if(in_.x>0.0) tB=min(tB,in_.x); else if(in_.y>0.0 && in_.x<=0.0 && in_.y<1e8) tA=max(tA,in_.y);
  tB=min(min(tB,tScene),tA+max(320.0,(c1-c0)*5.0)); if(!(tB>tA && o.y>0.0)) return;
  if(map_){
    tA=max(tA,cutA);
    tB=min(tB,cutB);
    if(tB<=tA) return;
  }
  gFar=smoothstep(60.0,900.0,eR-R); vec2 pre=cloudPre(hp,w); float relief=1.0;
  if(gFar>0.01){
    float here=cloudQuick(hp,wv,w,pre);
    vec3 st=uSun-hp*dot(uSun,hp);
    st/=max(length(st),0.2);
    relief=mix(1.0,clamp(1.0-(cloudQuick(normalize(hp+st*0.012),wv,w,pre)-here)*1.3-(cloudQuick(normalize(hp+st*0.035),wv,w,pre)-here)*0.6-here*0.12,0.42,1.25),gFar);
  }
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), thick=(c1-c0)/7.0, soft=mix(1.05,0.75,gFar), mu=dot(rd,uSun), pw=tB-tA>45.0 ? 1.75 : 1.0, ph=mix(mix(hg(mu,0.62),hg(mu,-0.18),0.55),1.0,0.45);
  float T=1.0, tw=0.0, ws=0.0, nc=${MANY ? NC + '.0' : `floor(mix(${NC}.0,${NC}.0*${FEW.toFixed(2)},smoothstep(40.0,160.0,eR-R)))`};
  vec3 cc=vec3(0.0);
  for(int i=0;i<${NC};i++){
    if(float(i)>=nc) break;
    float x=(float(i)+jit)/nc, t=tA+(tB-tA)*pow(x,pw), dt=(tB-tA)*pw*pow(max(x,0.02),pw-1.0)/nc;
    vec3 p=uEye+rd*t;
    float c=(map_ ? textureLod(tCm,vec2(gCx,cmU(atan(t*sz,eR+t*cz))),0.0).r : cloudQuick(normalize(p),wv,w,pre))*thin;
    if(c<0.1) continue;
    float fine=(1.0-smoothstep(25.0,110.0,t))*(1.0-gFar), d=dens(p,c,c0,c1,fine);
    if(d<0.008) continue;
    vec3 up=normalize(p);
    float sm=dot(up,uSun), h=clamp((length(p)-c0)/(c1-c0),0.0,1.0);
    float od=0.0;
    for(int j=0;j<${NS};j++){
      float s=thick*(0.30+0.75*float(j)*(1.0+0.35*float(j)));
      od+=dens(p+uSun*s,c,c0,c1,j==0 ? fine : 0.0)*(0.7+0.55*float(j));
    }
    float beam=exp(-1.9*od), deep=exp(-0.42*od), sh=mix(0.70*beam*ph+0.30*deep,0.62,gFar), pow_=mix(1.0,1.0-0.55*exp(-d*3.2-od*0.8),0.7*(1.0-gFar)*smoothstep(0.95,0.2,mu));   // edges facing you look darker than folds, unless the sun is behind them
    vec3 day=smoothstep(-0.1,0.12,sm)*sunAt(p,uSun); vec3 sun=mix(vec3(1.0,0.4,0.16),vec3(1.0,0.97,0.93),smoothstep(-0.02,0.3,sm));
    vec3 amb=mix(mix(vec3(0.085,0.112,0.165),vec3(0.20,0.265,0.37),h),vec3(0.13,0.18,0.25),gFar);
    vec3 lit=sun*(0.05+sh*1.25*pow_)*mix(1.12,1.5,gFar)*day+amb*day*mix(smoothstep(-0.10,0.25,sm)*day,vec3(1.0),smoothstep(0.1,0.3,sm))+vec3(0.62,0.76,1.0)*(0.004+0.022*max(dot(up,uMoon),0.0)*(0.3+0.7*h))*(1.0-day);
    lit=mix(lit,lit*vec3(0.34,0.29,0.26),ash*0.75)+vec3(0.9,0.28,0.05)*burnt*0.25;
    lit*=relief;
    float a=1.0-exp(-d*dt*soft/thick);
    cc+=T*a*lit;
    tw+=T*a*t;
    ws+=T*a;
    T*=1.0-a;
    if(T<0.02) break;
    }
  float A=1.0-T; if(T<0.02){ cc/=max(A,1e-3); A=1.0; } o0=vec4(cc,A); if(ws>0.0) o1.x=tw/ws; }`;

/** how the air's shader reads it back: four near pixels, those at the same distance as this one count most, so no
    cloud bleeds over a mountain's edge */
export const CLOUD_UP = `uniform sampler2D tCl0, tCl1; uniform float uHalf;
vec4 cloudAt(float tScene, out float hit){
  vec2 sz=vec2(textureSize(tCl0,0)), q=vUv*sz-0.5, f=fract(q);
  ivec2 b=ivec2(floor(q)), m=ivec2(sz)-1;
  vec4 s=vec4(0.0);
  float ws=0.0, hs_=0.0, ha=0.0, me=min(tScene,1e6), any_=0.0;
  vec4 C[16];
  for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec4 c=texelFetch(tCl0,clamp(b+ivec2(i-1,j-1),ivec2(0),m),0); C[j*4+i]=c; any_+=c.a; }
  if(any_<=0.0){ /* v99: clear sky all round: the second picture need not be read, nor any of it weighed */
    hit=tScene;
    return s;
  }
  for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){
    ivec2 k=clamp(b+ivec2(i,j),ivec2(0),m);
    vec2 d=abs(vec2(float(i),float(j))-f);
    float w=max(0.0,1.5-d.x)*max(0.0,1.5-d.y);
    if(w<=0.0) continue;
    vec4 z=texelFetch(tCl1,k,0), c=C[(j+1)*4+i+1];
    w*=1.0/(1.0+9.0*abs(z.y-me)/max(min(z.y,me),0.5));
    s+=c*w;
    ws+=w;
    hs_+=z.x*c.a*w;
    ha+=c.a*w;
  }
  hit=ha>1e-4 ? hs_/ha : tScene; return s/max(ws,1e-5); }
`;
