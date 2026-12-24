// Rendering pipeline: scene -> atmosphere + clouds -> ship -> god rays + bloom -> lens flare + tone mapping.
import * as THREE from 'three';
import { W, WEATHER_GLSL } from './weather.js';
import { EARTH } from './worlds.js';
import { MOONWARD } from './terrain.js';
const arr3 = (u, a) => u.value.set(a[0], a[1], a[2]);
import * as Shadow from './shadow.js';
import { LIGHT_GLSL } from './light.js';
import { WARP_GLSL, PULSE_GLSL } from './waves.js';
import { noiseTex } from './billow.js';
import * as Neb from './nebula.js';
import { makeReader } from './gpuread.js';
import { Jump, HYPER_FS } from './jump.js';
import { CLOUD_FS, CLOUD_UP } from './clouds.js';
import { U as STORM, BOLT_GLSL, now as storm } from './storms.js';
import * as Heat from './heatwave.js';
import * as Sun from './sun.js';
import * as Mach from './mach.js';
import * as Fog from './wreckfog.js';
import { R, ATMO_TOP, MOBILE, V3, eye, sunDir, sunPos, state, clamp, LATE } from './world.js';

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const quad = new THREE.Mesh(tri, null); quad.frustumCulled = false;
const qScene = new THREE.Scene(); qScene.add(quad);
const qCam = new THREE.Camera();
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }';
const mat = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
let renderer;
function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(qScene, qCam); }
const rt = (w, h, depth) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: !!depth }); if (depth === 'tex') { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; } return t; };

/* Edge smoothing (after Timothy Lottes' FXAA): the finished picture carries its brightness in alpha; where brightness steps,
   the pixel is blended along the edge. */
const FXAA_FS = `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
void main(){ vec4 m=texture2D(t,vUv); float nw=texture2D(t,vUv+px*vec2(-1,-1)).a, ne=texture2D(t,vUv+px*vec2(1,-1)).a, sw=texture2D(t,vUv+px*vec2(-1,1)).a, se=texture2D(t,vUv+px*vec2(1,1)).a;
  float lo=min(m.a,min(min(nw,ne),min(sw,se))), hi=max(m.a,max(max(nw,ne),max(sw,se))); if(hi-lo<max(0.035,hi*0.10)){ gl_FragColor=vec4(m.rgb,1.0); return; }
  vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float r=max((nw+ne+sw+se)*0.03125,0.0078); d=clamp(d/(min(abs(d.x),abs(d.y))+r),vec2(-8.0),vec2(8.0))*px;
  vec3 a=0.5*(texture2D(t,vUv-d/6.0).rgb+texture2D(t,vUv+d/6.0).rgb); vec4 b1=texture2D(t,vUv-d*0.5), b2=texture2D(t,vUv+d*0.5); vec3 b=a*0.5+0.25*(b1.rgb+b2.rgb); float l=dot(b,vec3(0.299,0.587,0.114));
  gl_FragColor=vec4(l<lo || l>hi ? a : b,1.0); }`;
const NS = MOBILE ? 8 : 12, NL = MOBILE ? 3 : 4, NC = MOBILE ? 14 : 22;
const ATMO_FS = `
precision highp float; precision highp sampler3D;
uniform sampler2D tColor, tDepth, tFire;
${WEATHER_GLSL}
uniform vec3 uEye, uSun, uCamX, uCamY, uCamZ; uniform float uLogFar, uTime, uAtmoK, uGone, uClouds, uWs, uBase; uniform vec3 uBR, uBM, uMc, uMs, uShell; uniform float uOz; uniform sampler2D tShell; uniform vec2 uHs; varying vec2 vUv;
${CLOUD_UP}
${LIGHT_GLSL}
const float R=${R}.0, RA=${R + ATMO_TOP}.0, RC0=${R + 2.5}, RC1=${R + 9.5};
// the air of the world in view (worlds.js): uBR gas, uBM dust or mist, uMc its colour, uHs how high each reaches; uWs: the world's scale
// Venus: a lid of cloud (uShell: height, how solid, on). Seen from above it is a bright planet; from below, a glowing orange ceiling
${BOLT_GLSL}
vec3 lit_(vec3 n, vec3 c, bool up_){ vec3 s=vec3(0.0); for(int i=0;i<2;i++) if(uBolt[i].w>0.004){ float d=length(n-uBolt[i].xyz); s+=vec3(0.95,0.80,1.0)*uBolt[i].w*(exp(-d*d*(up_ ? 60000.0 : 1600.0))*2.4+exp(-d*d*(up_ ? 6000.0 : 160.0))*(up_ ? 0.22 : 0.6))*(0.3+c.r); } return s; }
vec3 lid(vec3 p, bool under){ vec3 n=normalize(p); float mu=dot(n,uSun); vec3 c=pow(texture(tShell,vec2(atan(n.y,n.x)/6.2831853+0.5+uTime*0.0006,asin(clamp(n.z,-1.0,1.0))/3.14159265+0.5)).rgb,vec3(2.2)); if(under) return uLit*vec3(1.0,0.52,0.20)*(0.12+0.75*c.r)*smoothstep(-0.2,0.6,mu)*0.34+lit_(n,c,true)*1.6; return uLit*c*(max(mu,0.0)*0.9+0.1*smoothstep(-0.2,0.2,mu))*2.0+lit_(n,c,false)*(1.0-0.8*smoothstep(-0.1,0.2,mu)); }
Wx wx0(vec3 n){ if(uClouds>0.5) return wxAt(n); Wx w; w.off=vec3(0.0); w.clear=w.pile=w.lift=0.0; return w; }
vec2 rsi(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c; if(h<0.0) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// c0, c1: bottom and top of the cloud layer where this ray meets it (the layer is raised over a hit)
float density(vec3 p, float c, float c0, float c1){ float h=(length(p)-c0)/(c1-c0); float prof=smoothstep(0.0,0.25,h)*smoothstep(1.0,0.45,h);
  float n=texture(tNoise,p*0.013+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.6+texture(tNoise,p*0.071+vec3(0.0,uWt*0.05,0.0)).r*0.4;   // the billows themselves churn
  float far=smoothstep(60.0,900.0,length(uEye)-R); return clamp((c*1.15+prof*0.2-mix(0.42,0.27,far)-n*mix(0.62,0.5,far))*mix(3.4,1.5,far),0.0,1.0)*prof; }   // softer, thinner edges from high up
void main(){
  vec4 src=texture(tColor,vUv); vec3 col=src.rgb; float em=max(src.a-1.0,0.0); float dz=texture(tDepth,vUv).r;
  vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
  float tScene=dz>=0.99999?1e9:(pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ))/uWs;
  if(tScene>4e5) em*=smoothstep(0.12,0.3,acos(clamp(dot(rd,uSun),-1.0,1.0)));      // the sun has rays of its own
  if(uAtmoK<0.001){ gl_FragColor=vec4(col,1.0+em); return; }
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))+fract(uTime*7.0)*0.0);
  // ---- clouds: a shell of weather between 2.5 and 9.5 km, marched where the ray crosses it
  float eR=length(uEye), tca=-dot(uEye,rd);
  vec2 g0=rsi(uEye,rd,RC1); vec3 hp=normalize(uEye+rd*(g0.x>0.0 && g0.x<1e8 ? g0.x : g0.y>0.0 && g0.y<1e8 ? min(g0.y,tScene) : max(tca,0.0))); Wx w=wx0(hp);
  if(w.lift>3.0 && eR>RC1+w.lift){ g0=rsi(uEye,rd,RC1+w.lift); if(g0.x>0.0 && g0.x<1e8){ hp=normalize(uEye+rd*g0.x); w=wx0(hp); } }                 // meet the raised layer where it really is
  float c0=RC0+w.lift*0.8, c1=RC1+w.lift+w.pile*w.pile*min(26.0,uWmax*0.2);                                                              // piled-up cloud towers
  vec3 wv=wind(hp); vec2 o=rsi(uEye,rd,c1), in_=rsi(uEye,rd,c0);
  vec2 fuv=vec2(atan(hp.y,hp.x)/6.2831853+0.5,asin(clamp(hp.z,-1.0,1.0))/3.14159265+0.5); vec2 ff=texture(tFire,fuv).rg; float burnt=clamp(ff.r*1.3,0.0,1.0), ash=clamp(ff.g,0.0,1.0);
  vec2 gd=rsi(uEye,rd,R); float thin=(1.0-0.8*burnt)*(gd.x>0.0 && tScene<1e8 && tScene>gd.x+70.0 ? 0.25 : 1.0);                         // fire burns the cloud off, and none hangs over a deep hole
  float tA=max(o.x,0.0), tB=o.y; if(in_.x>0.0) tB=min(tB,in_.x); else if(in_.y>0.0 && in_.x<=0.0 && in_.y<1e8) tA=max(tA,in_.y);
  tB=min(min(tB,tScene),tA+max(320.0,(c1-c0)*5.0));
  float cAlpha=0.0, tCloudHit=tScene; vec3 cCol=vec3(0.0);
  if(uHalf>0.5 && uClouds>0.5){ float hit; vec4 c=cloudAt(tScene,hit); cAlpha=c.a*uAtmoK; tCloudHit=hit; col=col*(1.0-cAlpha)+c.rgb*uAtmoK; }   // low down: from the clouds' own picture (clouds.js)
  else if(tB>tA && o.y>0.0 && uClouds>0.5){
    // from high up a cloud is too thin to shade itself in the march, so its sunny and shaded sides come from the slope of the cover
    float farC=smoothstep(60.0,900.0,eR-R), soft=mix(1.3,0.75,farC), relief=1.0, here=0.0; bool high=farC>0.99; vec2 pre=cloudPre(hp,w);     // from orbit the layer is a skin: its cover is read once, and a few steps are enough
    if(farC>0.01){ vec3 st=uSun-hp*dot(uSun,hp); st/=max(length(st),0.2); here=cloudQuick(hp,wv,w,pre); if(!high || here>0.1) relief=mix(1.0,clamp(1.0-(cloudQuick(normalize(hp+st*0.012),wv,w,pre)-here)*1.3-(cloudQuick(normalize(hp+st*0.035),wv,w,pre)-here)*0.6-here*0.12,0.42,1.25),farC); }
    float thick=(c1-c0)/7.0, ns=high ? 6.0 : float(${NC}), dt=(tB-tA)/ns; float T=1.0; float tw=0.0, ws=0.0;
    for(int i=0;i<${NC};i++){ if(float(i)>=ns || (high && here*thin<0.1)) break; float t=tA+(float(i)+jit)*dt; vec3 p=uEye+rd*t; float c=(high ? here : cloudQuick(normalize(p),wv,w,pre))*thin; if(c<0.1) continue;
      float d=density(p,c,c0,c1); if(d<0.01) continue;
      vec3 up=normalize(p); float mu=dot(up,uSun);
      float sh=high ? 0.62 : exp(-1.6*(density(p+uSun*1.0*thick,c,c0,c1)+density(p+uSun*2.6*thick,c,c0,c1)));
      vec3 day=smoothstep(-0.1,0.12,mu)*sunAt(p,uSun); vec3 sun=mix(vec3(1.0,0.4,0.16),vec3(1.0,0.97,0.93),smoothstep(-0.02,0.3,mu));
      vec3 lit=sun*(0.2+sh*1.1)*1.5*day+vec3(0.22,0.3,0.42)*0.6*day+vec3(0.004,0.006,0.012);
      lit=mix(lit,lit*vec3(0.34,0.29,0.26),ash*0.75)+vec3(0.9,0.28,0.05)*burnt*0.25; lit*=relief; float a=1.0-exp(-d*dt*soft/thick); cCol+=T*a*lit; tw+=T*a*t; ws+=T*a; T*=1.0-a; if(T<0.03) break; }
    cAlpha=(1.0-T)*uAtmoK; if(ws>0.0) tCloudHit=tw/ws; col=col*(1.0-cAlpha)+cCol*uAtmoK; }
  float tEnd=mix(tScene,min(tCloudHit,tScene),cAlpha), inLid=0.0; vec3 lidC=vec3(0.0);
  if(uShell.z>0.5){ vec2 q=rsi(uEye,rd,R+uShell.x); if(eR>R+uShell.x){ if(q.x>0.0 && q.x<tScene){ col=mix(col,lid(uEye+rd*q.x,false),uShell.y); tEnd=q.x; } } else if(q.y>0.0 && q.y<tScene){ col=lid(uEye+rd*q.y,true); em=0.0; tEnd=q.y; } inLid=1.0-smoothstep(0.0,7.0,abs(eR-R-uShell.x)); lidC=lid(uEye,true)*1.6; }
  // ---- atmosphere: single scattering (Rayleigh + Mie) along the view ray, lit through the air toward the sun
  // over a hit the air is thrown up: it is stretched by s, so its glow domes out past the limb, and rings as it settles
  float s=1.0; if(uWmax>1.0 && uClouds>0.5){ vec2 gg=rsi(uEye,rd,R+30.0); vec3 pc=normalize(uEye+rd*(gg.x>0.0 && gg.x<1e8 ? gg.x : max(tca,0.0))); s=1.0+wxAt(pc).lift/11.0; }
  float Hr=uHs.x*s, Hm=uHs.y*s, thinA=pow(s,-0.72), RAx=min(R+(RA-R)*s,R+1100.0);
  vec2 a=rsi(uEye,rd,RAx); float t0=max(a.x,0.0), t1=min(a.y,tEnd);
  vec2 gr=rsi(uEye,rd,R+uBase); if(gr.x>0.0) t1=min(t1,gr.x); else if(gr.y>0.0 && gr.y<1e8) t0=max(t0,gr.y);     // the air stops at the old surface, so a deep pit is not sampled as if it were full of haze
  if(t1>t0){
    // short steps near the eye, where the air is thick, long ones far off
    float L=t1-t0, pw=mix(1.0,2.1,(1.0-smoothstep(20.0,90.0,eR-R))*smoothstep(60.0,400.0,L)); vec3 sR=vec3(0.0), sM=vec3(0.0), sS=vec3(0.0); float oR=0.0, oM=0.0, oO=0.0; const vec3 OZ=vec3(0.65e-3,1.88e-3,0.085e-3)*1.35;
    for(int i=0;i<${NS};i++){ float xa=pow(float(i)/float(${NS}),pw), xb=pow(float(i+1)/float(${NS}),pw), dt=(xb-xa)*L; vec3 p=uEye+rd*(t0+0.5*(xa+xb)*L); float h=max(length(p)-R,uBase-0.5);
      float air=step(uBase,length(p)-R);                     // no air inside the planet: pits and through-holes are seen clearly
      float dR=exp(-h/Hr)*dt*air*thinA, dM=exp(-h/Hm)*dt*air*thinA; oR+=dR; oM+=dM; oO+=max(0.0,1.0-abs(h-25.0)/15.0)*dt*uOz;
      vec2 l=rsi(p,uSun,RAx); float ldt=l.y/float(${NL}), lR=0.0, lM=0.0, lO=0.0;
      for(int j=0;j<${NL};j++){ vec3 q=p+uSun*(float(j)+0.5)*ldt; float hq=max(length(q)-R,-30.0); lR+=exp(-hq/Hr)*ldt*thinA; lM+=exp(-hq/Hm)*ldt*thinA; lO+=max(0.0,1.0-abs(hq-25.0)/15.0)*ldt*uOz; }
      vec3 seen=exp(-(uBR*oR+uBM*1.1*oM+OZ*oO)), att=seen*exp(-(uBR*lR+uBM*1.1*lM+OZ*lO)); { float bq=-dot(p,uSun); if(bq>0.0) att*=smoothstep(R-6.0,R+14.0,sqrt(max(dot(p,p)-bq*bq,0.0))); } vec3 sL=sunAt(p,uSun); att*=sL;   // no sunlight through the planet itself
      sS+=(uBR*dR+uBM*dM)*seen*sL*smoothstep(-0.16,0.30,dot(normalize(p),uSun)); sR+=dR*att; sM+=dM*att; }
    float mu=dot(rd,uSun), g=0.76;
    float pR=0.0596831*(1.0+mu*mu), pM=0.1193662*((1.0-g*g)*(1.0+mu*mu))/((2.0+g*g)*pow(1.0+g*g-2.0*g*mu,1.5));
    vec3 trans=exp(-(uBR*oR+uBM*1.1*oM+OZ*oO)); if(tScene>1e8) trans=mix(vec3(dot(trans,vec3(0.15,0.6,0.25))),trans,smoothstep(-0.25,-0.02,dot(uEye/eR,uSun)));   // by night the stars fade towards the horizon, they do not turn orange
    float Isun=15.0*(gr.x>0.0 ? mix(1.0,0.10,smoothstep(40.0,600.0,length(uEye)-R))*(1.0-0.85*ash)*(tScene>gr.x+25.0 ? 0.3 : 1.0) : 1.0);     // looking down from orbit: less haze over the ground, so burnt land reads dark; the limb keeps its glow
    col=mix(col,col*trans+Isun*(sS*uMs*0.42+sR*uBR*pR+sM*uBM*(uClouds>0.5 ? vec3(pM) : mix(uMc,vec3(0.50,0.66,0.98),0.8*smoothstep(0.86,0.995,mu))*(0.040+0.030*mu*mu+0.10*smoothstep(0.80,1.0,mu)))),uAtmoK);
  }
  if(inLid>0.0) col=mix(col,lidC,inLid);
  if(uOz>0.5) col+=vec3(0.0010,0.0019,0.0030)*exp(-max(eR-R,0.0)/60.0)*uAtmoK*(0.6+1.4*exp(-max(dot(rd,uEye)/eR,0.0)*5.0));   // the night sky is not quite black
  gl_FragColor=vec4(col,1.0+em);
}`;
const DOWN_FS = `uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv;
void main(){ vec3 c=texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb; c*=0.25; if(!(c.r+c.g+c.b<1e6)) c=vec3(0.0);
  if(thr>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(thr,thr*2.5,l); c=min(c,vec3(10.0)); } gl_FragColor=vec4(c,1.0); }`;
const UP_FS = `uniform sampler2D t, tAdd; uniform vec2 px; varying vec2 vUv;
void main(){ vec3 c=texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb;
  gl_FragColor=vec4(c*0.25+texture2D(tAdd,vUv).rgb,1.0); }`;
// volumetric light from the sun: its glow, cut out by whatever stands in front (the worlds by their depth, the ship by its own shape, drawn black over it), then smeared away from the sun, so shafts stream past every edge.
// The glow is worked out, not taken from the picture, so stars and haze cannot get into it as specks
const GLOW_FS = `uniform highp sampler2D tDepth; uniform vec2 uSunUv; uniform float uAspect, uLogFar, uNear; varying vec2 vUv; float sky(vec2 p){ float dz=texture2D(tDepth,p).r; return dz>0.99999 || pow(uLogFar+1.0,dz)-1.0>uNear ? 1.0 : 0.0; }
void main(){ float d=length((vUv-uSunUv)*vec2(uAspect,1.0)); vec2 s=vec2(0.012/uAspect,0.012); float seen=0.25*(sky(uSunUv+s)+sky(uSunUv-s)+sky(uSunUv+vec2(s.x,-s.y))+sky(uSunUv+vec2(-s.x,s.y))); gl_FragColor=vec4((1.6*exp(-d*11.0)+0.10*exp(-d*4.0))*sky(vUv)*seen,0.0,0.0,1.0); }`;
const RAYS_FS = `uniform sampler2D t, tGlow; uniform vec2 uSunUv; uniform float uAspect, uK, uV, uDirt; varying vec2 vUv;
// uV: the shafts. uDirt: for a while after debris has hit the ship, everything bright near the sun smears too, stars and haze, through coarse grain
void main(){ const int N=${MOBILE ? 18 : 28}; vec2 d=(uSunUv-vUv); float len=length(d*vec2(uAspect,1.0)); vec2 st=d/float(N)*min(1.0,0.9/max(len,0.001));
  vec3 acc=vec3(0.0); float v=0.0, w=1.0; vec2 p=vUv; float n=mix(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))),fract(sin(dot(vUv,vec2(12.9898,78.233)))*43758.5453),uDirt); p+=st*n;
  for(int i=0;i<N;i++){ v+=texture2D(tGlow,p).r*w; if(uDirt>0.003) acc+=w*uDirt*texture2D(t,p).rgb*smoothstep(0.62,0.06,length((uSunUv-p)*vec2(uAspect,1.0))); w*=${MOBILE ? '0.931' : '0.955'}; p+=st; }
  gl_FragColor=vec4(acc*uK*${(0.011 * 28 / 18).toFixed(4)}+mix(vec3(1.0,0.56,0.26),vec3(1.0,0.86,0.62),exp(-len*4.0))*v*exp(-len*4.4)*uV*${MOBILE ? '0.024' : '0.0155'},1.0); }`;
/* Light shafts from anything that glows, after fx-lab's Volumetric Light (Codevember 2022 #1; the pass is index.html's
   'rays', GPU Gems 3 ch.13). There, only the bare glowing colours are smeared outwards from the middle of the light, and
   whatever stands in front of them cuts the shafts. Here the glowing colours come from the picture itself: every molten
   material writes how much light it gives off (pom.js, gEm; flames, blasts and sparks do not), so shafts follow the emission on their own. Molten cracks
   throw long ones, and as the lava cools they shorten, redden and go out. */
const EMIT_FS = `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
vec3 e(vec2 p){ vec4 c=texture2D(t,p); float l=max(c.r,max(c.g,c.b)), k=max(c.a-1.0,0.0); return min(c.rgb*min(1.0,k/max(l,1e-3))*smoothstep(0.35,1.8,min(l,k))*vec3(1.0,0.80,0.9),vec3(3.2)); }
void main(){ gl_FragColor=vec4((e(vUv+px*vec2(-1,-1))+e(vUv+px*vec2(1,-1))+e(vUv+px*vec2(-1,1))+e(vUv+px*vec2(1,1)))*0.25,1.0); }`;
const SHAFT_FS = `uniform sampler2D t; uniform vec2 uLight; uniform float uDensity, uDecay, uK, uN, uAspect, uBal; varying vec2 vUv;
void main(){ vec2 uv=vUv, d=(uv-uLight)*uDensity; d*=min(1.0,0.45/max(length(d*vec2(uAspect,1.0)),1e-4));      // never marched further than 0.45 of the screen, so the steps stay close together
  vec2 dl=d/uN; float il=1.0, sum=0.0; vec3 acc=vec3(0.0); uv+=dl*(0.5-fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))));
  for(int i=0;i<32;i++){ if(float(i)>=uN) break; uv-=dl; acc+=texture2D(t,uv).rgb*il; sum+=il; il*=uDecay; }
  float k=uK; if(uBal>0.0){ float g=0.0; for(int i=0;i<16;i++){ vec3 c=texture2D(t,vec2(float(i-(i/4)*4)+0.5,float(i/4)+0.5)*0.25).rgb; g+=min(c.r,1.0); } k/=1.0+uBal*g/16.0; }   // the more of the picture glows already, the weaker the shafts: they never wash it out
  gl_FragColor=vec4(acc/max(sum,1.0)*k,1.0); }`;
// the shimmer of heat, worked out on a picture a quarter of the size: it is all soft shapes, and the last pass then only has to look it up
const BEND_FS = `uniform sampler2D tHot, tNoise; uniform float uHaze, uAspect, uTime; varying vec2 vUv;
// heat haze: hot air bends the light over anything glowing, and a little way past its edge. The mask is the blurred bright picture, orange parts only,
// so it follows fire, lava and the core by itself and dies away as they cool
vec2 haze(vec2 uv){ vec3 b=texture2D(tHot,uv).rgb; float h=smoothstep(0.03,0.45,b.r-b.b*1.25)*uHaze; if(h<0.004) return vec2(0.0); vec2 p=uv*vec2(uAspect,1.0);
  vec2 n=(texture2D(tNoise,p*0.95+vec2(0.0,-uTime*0.085)).rg-0.5)*1.0+(texture2D(tNoise,p*2.4+vec2(0.37+uTime*0.02,-uTime*0.24)).gr-0.5)*0.62; vec2 e=min(uv,1.0-uv); return n*vec2(0.75,1.0)*0.090*h*smoothstep(0.0,0.04,min(e.x,e.y)); }
${Heat.GLSL}void main(){ vec2 o=haze(vUv); if(uHwN>0) o+=heatwave(vUv,uAspect,uTime); gl_FragColor=vec4(o,0.0,1.0); }`;
const FINAL_FS = `
uniform sampler2D tShafts;
uniform sampler2D tColor, tBloom, tRays, tBright; uniform vec2 uSunUv; uniform vec2 uPx; uniform float uAspect, uSunVis, uTime, uHeat, uHot, uExposure, uDirt; varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
${WARP_GLSL}
${PULSE_GLSL}
uniform sampler2D tBend, tNoise; uniform float uBend;
vec2 mir(vec2 p){ return 1.0-abs(1.0-abs(p)); }   // past the edge of the picture: mirrored, not smeared
float ring(vec2 p, float r, float w){ return smoothstep(w,0.0,abs(length(p)-r)); }
void main(){
  vec2 q=vUv; vec3 c; float crest=0.0, edge=0.0;
  if(uWvN>0 || uPuN>0 || uBend>0.0){ vec2 o=vec2(0.0); if(uBend>0.0){ o=texture2D(tBend,vUv).rg; if(uBend>1.0) o*=1.0-smoothstep(0.02,0.35,max(texture2D(tBend,vUv+o).b,texture2D(tBend,vUv+o*0.55).b)); } if(uPuN>0) o+=pulse(vUv,uAspect,crest,edge); if(uWvN>0){ float cr; o+=warp(vUv,cr); crest+=cr; } q=mir(vUv+o); c=vec3(texture2D(tColor,mir(vUv+o*0.94)).r,texture2D(tColor,q).g,texture2D(tColor,mir(vUv+o*1.06)).b)*max(1.0+0.16*crest,0.55)+vec3(0.075,0.095,0.12)*edge; }   // a shockwave bends the light: the colours part a little along its front
  else c=texture2D(tColor,vUv).rgb;
  c+=texture2D(tBloom,q).rgb*0.3+texture2D(tShafts,q).rgb;
  { vec2 o=uPx*2.0*(1.0-uDirt); c+=0.25*(texture2D(tRays,vUv+vec2(o.x,o.y)*0.75).rgb+texture2D(tRays,vUv+vec2(-o.x,o.y)*0.75).rgb+texture2D(tRays,vUv+vec2(o.x,-o.y)*0.75).rgb+texture2D(tRays,vUv-o*0.75).rgb); }   // the grain of the march is smoothed away, unless the lens is dirty
  // sparkles: only the very brightest points (glints off metal and volcanic glass, white-hot rock) throw a small four-point star
  vec3 sp=vec3(0.0);
  for(int i=1;i<=5;i++){ float k=float(i), w=exp(-k*0.5); vec2 o=uPx*k*1.7;
    sp+=w*(max(texture2D(tBright,vUv+vec2(o.x,0.0)).rgb-2.0,0.0)+max(texture2D(tBright,vUv-vec2(o.x,0.0)).rgb-2.0,0.0)+max(texture2D(tBright,vUv+vec2(0.0,o.y)).rgb-2.0,0.0)+max(texture2D(tBright,vUv-vec2(0.0,o.y)).rgb-2.0,0.0)); }
  c+=sp*0.2*mix(1.0/(1.0+0.22*max(sp.r,max(sp.g,sp.b))),1.0,uDirt);   // a hull full of sun must not turn into one white sheet
  // lens flare: only as bright as the sun is visible (measured from the bright buffer around it)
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
  // what debris leaves on the glass: chips, dust and scratches that catch the light, most of all towards the sun. They go one by one as it clears
  if(uDirt>0.003){ vec2 a=vUv*vec2(uAspect,1.0); float grime=0.0, sd=length((vUv-uSunUv)*vec2(uAspect,1.0));
    vec2 wob=texture2D(tNoise,a*3.1).rg-0.5, wb2=texture2D(tNoise,a*9.7+0.4).rg-0.5;
    for(int k=0;k<4;k++){ float sc=k==0 ? 4.0 : k==1 ? 11.0 : k==2 ? 31.0 : 74.0; vec2 g=a*sc+wob*(k==0 ? 0.35 : 0.5)+wb2*(k==0 ? 0.30 : 0.55)+float(k)*17.3, id=floor(g), h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453); float z=fract(h.x*17.0+h.y*5.0), on=smoothstep(h.y*0.9,h.y*0.9+0.15,uDirt)*step(k==0 ? 0.72 : 0.62,z); vec2 q=fract(g)-0.5-(h-0.5)*0.5; float an=h.x*6.2832; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; q.y*=1.0+2.2*h.y; float r=0.03+0.17*h.x*h.x*h.x, l=length(q); grime+=on*smoothstep(r,r*0.15,l)*(k==0 ? 0.40 : 0.35+0.55*z)*(0.55+0.9*wb2.x+0.45); }   // grit: ragged, of every size, most of it small
    for(int k=0;k<4;k++){ float e=float(k); vec2 h=fract(sin(vec2(e*12.9+3.1,e*78.2+1.7))*43758.5453); float an=h.x*3.1416, ln=0.10+0.16*h.y; vec2 q=a-vec2(uAspect*fract(h.x*7.3),fract(h.y*9.1)), t=vec2(cos(an),sin(an)); float u=dot(q,t), w=abs(dot(q,vec2(-t.y,t.x))+0.02*sin(u*9.0+e)); grime+=smoothstep(0.0016,0.0,w)*smoothstep(ln,ln*0.4,abs(u))*smoothstep(0.35+0.12*e,0.55+0.12*e,uDirt)*0.9; }
    float smear=smoothstep(0.52,0.80,texture2D(tNoise,a*0.55+0.3).r*0.65+texture2D(tNoise,a*vec2(2.6,1.7)).g*0.35)*uDirt*0.30; vec3 on_=texture2D(tBloom,vUv).rgb; float lum=dot(on_,vec3(0.3,0.5,0.2)); vec3 light=vec3(0.030,0.032,0.036)+on_*0.30/(1.0+lum)+vec3(1.0,0.86,0.64)*uSunVis*0.55*exp(-sd*2.6); float gr=min(grime,1.2); c=c*(1.0-0.30*min(gr,1.0))+(gr+smear)*light; }
  c+=vec3(1.0,0.35,0.1)*uHeat*pow(length((vUv-0.5)*vec2(1.0,1.2))*1.25,4.0)*0.5; // re-entry glow at the screen edge
  if(uHot>0.002){ vec2 e=(vUv-0.5)*vec2(1.0,1.08); float el=length(e)*1.38, ea=atan(e.y,e.x), tg=0.62+0.38*sin(ea*5.0+uTime*1.1+1.4*sin(ea*9.0-uTime*0.8)+0.7*sin(ea*17.0+uTime*1.7)); c*=mix(vec3(1.0),vec3(0.74,0.57,0.42),uHot*(1.0-0.25*el)); c+=vec3(1.5,0.52,0.12)*pow(el,3.4)*tg*uHot*1.15; }   // close to the sun: the glass darkens to amber, and the glare presses in from the sides
  c=aces(c*uExposure); c=pow(c,vec3(1.0/2.2));
  float vg=length(vUv-0.5); c*=1.0-0.28*vg*vg; c+=(fract(sin(dot(vUv+fract(uTime),vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  gl_FragColor=vec4(c,dot(c,vec3(0.299,0.587,0.114))); }`;

export const Post = {
  init(r, cloudTex) {
    renderer = r;
    this.uA = { tColor: { value: null }, tDepth: { value: null }, tCloudMap: { value: cloudTex }, tFire: { value: EARTH.Fire.tex }, ...W, uEye: { value: new V3() }, uSun: { value: EARTH.sun },
      uCamX: { value: new V3() }, uCamY: { value: new V3() }, uCamZ: { value: new V3() }, uLogFar: { value: 1 }, uTime: { value: 0 }, uAtmoK: { value: 1 }, uClouds: { value: 1 }, ...STORM, uMs: { value: new V3() }, uShell: { value: new V3() }, uOz: { value: 0 }, tShell: { value: null }, uWs: { value: 1 }, uBase: { value: -1.5 }, uBR: { value: new V3() }, uBM: { value: new V3() }, uMc: { value: new V3() }, uHs: { value: new THREE.Vector2() }, uGone: { value: 0 }, uUp: { value: 0 }, uLit: { value: null }, uOcc: { value: null }, uRed: { value: null }, uMoon: { value: MOONWARD } }; Object.assign(this.uA, { uLit: { value: EARTH.light.uLit.value }, uOcc: { value: EARTH.light.uOcc.value }, uRed: { value: EARTH.light.uRed.value } });
    this.uA.tCl0 = { value: null }; this.uA.tCl1 = { value: null }; this.uA.uHalf = { value: 0 };
    this.atmo = mat(ATMO_FS, this.uA); this.cloud = mat(CLOUD_FS, this.uA, { glslVersion: THREE.GLSL3 });
    this.down = mat(DOWN_FS, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });
    this.up = mat(UP_FS, { t: { value: null }, tAdd: { value: null }, px: { value: new THREE.Vector2() } });
    this.glow = mat(GLOW_FS, { tDepth: { value: null }, uSunUv: { value: null }, uAspect: { value: 1 }, uLogFar: { value: 1 }, uNear: { value: 1 } }); this.rays = mat(RAYS_FS, { tGlow: { value: null }, uV: { value: 0 }, uDirt: { value: 0 }, t: { value: null }, uSunUv: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uK: { value: 0 } });
    this.emit = mat(EMIT_FS, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.shaft = mat(SHAFT_FS, { t: { value: null }, uLight: { value: new THREE.Vector2() }, uDensity: { value: 1 }, uDecay: { value: 1 }, uK: { value: 1 }, uN: { value: 16 }, uBal: { value: 0 }, uAspect: { value: 1 } }); this.shaftK = 0;
    this.uF = { ...Heat.U, tBend: { value: null }, uBend: { value: 0 }, tShafts: { value: null }, tColor: { value: null }, tBloom: { value: null }, tRays: { value: null }, tBright: { value: null }, uPx: { value: new THREE.Vector2() }, uSunUv: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uSunVis: { value: 0 }, uTime: { value: 0 }, uHeat: { value: 0 }, uHot: { value: 0 }, uExposure: { value: 1 }, uDirt: { value: 0 }, uEye: { value: null }, uCamX: { value: new V3() }, uCamY: { value: new V3() }, uCamZ: { value: new V3() }, uWv: { value: null }, uWvP: { value: null }, uWvN: { value: 0 }, uPu: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uPuK: { value: [0, 0, 0, 0] }, uPuN: { value: 0 }, tHot: { value: null }, tNoise: { value: noiseTex() }, uHaze: { value: 0 } }; for (const k of ['uWv', 'uWvP', 'uWvN', 'uEye']) this.uF[k].value = k === 'uEye' ? EARTH.eye : EARTH.Waves.U[k].value;
    this.hyper = mat(HYPER_FS, Jump.U, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.final = mat(FINAL_FS, this.uF); this.bend = mat(BEND_FS, this.uF); this.fxaa = mat(FXAA_FS, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.vis = 0; this.sunRead = makeReader(4, 4, true); this.sunSeen = 0; this.probeRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, depthBuffer: false });
    this.probeMat = mat('uniform sampler2D t; uniform vec2 c; uniform vec2 s; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(t,c+(vUv-0.5)*s).rgb,1.0); }', { t: { value: null }, c: { value: new THREE.Vector2() }, s: { value: new THREE.Vector2() } });
  },
  /** build the jump's shader before it is needed */
  resize(w, h) {
    for (const k of ['scene', 'lit', 'raysRT', 'glowRT']) this[k]?.dispose(); (this.chain || []).forEach(t => t.dispose());
    this.w = w; this.h = h;
    if (this.cl) this.cl.dispose(); this.cl = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.cl.textures[1].type = THREE.FloatType;
    if (this.volRT) this.volRT.dispose(); this.volRT = rt(Math.max(2, Math.round(w / 2.6)), Math.max(2, Math.round(h / 2.6)));
    this.scene = rt(w, h, 'tex'); this.lit = rt(w, h, true);
    this.chain = []; let cw = w >> 1, ch = h >> 1;
    for (let i = 0; i < 6 && cw > 8 && ch > 8; i++, cw >>= 1, ch >>= 1) this.chain.push(rt(cw, ch), rt(cw, ch));
    if (this.bendRT) this.bendRT.dispose(); this.bendRT = rt(Math.max(2, w >> 2), Math.max(2, h >> 2));
    if (this.ldr) this.ldr.dispose(); this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    this.raysRT = rt(w >> 2, h >> 2); this.glowRT = rt(w >> 2, h >> 2); (this.sh || []).forEach(t => t.dispose()); this.sh = [0, 1, 2].map(() => rt(Math.max(8, w >> 2), Math.max(8, h >> 2)));
  },
  /** where the light comes from: from orbit (and once the planet is gone) its middle, so shafts stream outwards; from low down, the hottest hole in view */
  source(camera, at) {
    const { eye, state, Deform } = at; // the world in view, in its own units
    const put = p => { _w.copy(p).sub(eye).multiplyScalar(at.s).applyQuaternion(at.Q).applyMatrix4(camera.matrixWorldInverse); if (_w.z > -1) return null; _w.applyMatrix4(camera.projectionMatrix); const x = _w.x * 0.5 + 0.5, y = _w.y * 0.5 + 0.5, off = Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)); return { x, y, k: 1 - clamp((off - 0.55) / 0.75, 0, 1) }; };
    if (state.phase === 'gone' || eye.length() > R * 1.6) return put(_p.set(0, 0, 0));
    let best = null, score = 0.0004; for (const c of Deform.list) { if (c.r < 1.5) continue; _p.set(c.x, c.y, c.z).multiplyScalar(R - Math.min(c.depth, 400) * 0.6); const s = Deform.heat(c, state.t) * c.r / (_p.distanceTo(eye) + 1); if (s <= score) continue; const q = put(_p); if (q && q.k > 0) { best = q; score = s; } }
    return best;
  },
  /** blast ripples: where each hit is on screen now, and how far its ripple has got */
  ripples(camera, at) {
    const F = this.uF; let n = 0;
    for (const p of at.Waves.pulses) { if (p.t < 0 || n > 3) continue; _w.copy(p.p).sub(at.eye).multiplyScalar(at.s).applyQuaternion(at.Q).applyMatrix4(camera.matrixWorldInverse); const behind = _w.z > -1e-3; if (behind) _w.z = -Math.max(1e-3, Math.abs(_w.z)); _w.applyMatrix4(camera.projectionMatrix); // behind you: it comes in from that side
      const x = clamp(_w.x * 0.5 + 0.5, -0.6, 1.6), y = clamp(_w.y * 0.5 + 0.5, -0.6, 1.6), g = p.t / p.life, far = Math.hypot(Math.max(x, 1 - x) * camera.aspect, Math.max(y, 1 - y)) + p.w * 2.5; // out past the furthest corner
      F.uPu.value[n].set(x, y, far * (1 - Math.pow(1 - g, 1.7)), p.w * (0.55 + 0.75 * g)); F.uPuK.value[n] = Math.min(1.25, p.k) * Math.min(1, p.t * 12) * Math.pow(1 - g, 0.8) * (behind ? 0.5 : 1); n++; }
    if (this.ring && this.ring.k > 0.01 && n < 4) { const q = this.ring, d = q.at.distanceTo(eye); /* the blast of a star, still on its way: a ring in the sky that bends what is behind it (front.js) */ if (q.r < d * 0.985) { _w.copy(q.at).sub(eye).normalize().multiplyScalar(1e3).applyMatrix3(_n3.setFromMatrix4(camera.matrixWorldInverse)); if (_w.z < -120) { _w.applyMatrix4(camera.projectionMatrix); const a = Math.min(1.35, Math.asin(q.r / d)), s = Math.tan(a) / (2 * Math.tan(camera.fov * Math.PI / 360)); if (s > 0.012 && s < 3) { F.uPu.value[n].set(_w.x * 0.5 + 0.5, _w.y * 0.5 + 0.5, s, Math.min(0.13, 0.02 + s * 0.16)); F.uPuK.value[n++] = 0.95 * q.k * (1 - clamp((s - 1.4) / 1.4, 0, 1)); } } } }
    F.uPuN.value = n; },
  shafts(camera, fx, at) {
    const { state, Deform, Fire } = at;
    const hot = state.phase !== 'alive' || Deform.list.length || Fire.burning > 0, L = hot ? this.source(camera, at) : null, was = this.shaftOn; this.shaftOn = !!(L && L.k > 0);
    if (!this.shaftOn) { if (was !== false) { this.shaft.uniforms.uK.value = 0; this.shaft.uniforms.t.value = this.sh[0].texture; pass(this.shaft, this.sh[2]); } return; }
    const [A, B, C] = this.sh, E = this.emit.uniforms, S = this.shaft.uniforms; E.t.value = this.lit.texture; E.px.value.set(1 / this.lit.width, 1 / this.lit.height); pass(this.emit, A);
    S.uLight.value.set(L.x, L.y); S.uAspect.value = camera.aspect; const n = MOBILE ? 14 : 22;
    S.t.value = A.texture; S.uDensity.value = 0.92; S.uDecay.value = Math.pow(0.2, 1 / n); S.uN.value = n; S.uK.value = 1; S.uBal.value = 0; pass(this.shaft, C);          // long, coarse strides
    S.t.value = C.texture; S.uDensity.value = (0.92 / n) * 2.2; S.uDecay.value = 1; S.uN.value = 14; S.uK.value = L.k * SHAFTS * (state.mode === 'flight' ? 0.55 : 1); S.uBal.value = 5; pass(this.shaft, B); // then the gaps between them filled in
  },
  /** build what is only needed when something blows up, ahead of time */
  warm(target) { if (!this.vol) this.volumes(); for (const m of [this.hyper, this.bend, this.vol.rem, this.vol.put, this.shaft, this.emit]) { const u = m.uniforms.tBend; if (u) u.value = null; pass(m, target); } },
  volumes() { this.vol = { neb: mat(Neb.NEB_FS, Neb.U), rem: mat(Neb.REM_FS, Neb.U), fog: mat(Fog.FOG_FS, Fog.U), put: mat(Neb.PUT_FS, { t: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, uLogFar: { value: 1 }, uNear: { value: 1 } }, Neb.PUT) }; },
  /** draw one frame. world: scene with the sky, sun and Earth; front: scene with the ship (drawn over the atmosphere) */
  render(world, front, camera, fx, at) {
    const r = renderer, A = this.uA, deep = Jump.full; if (!deep) Shadow.draw(r, world, at); // inside the tunnel there is no world to draw
    if (!deep) {
    Sun.bake(r); r.setRenderTarget(this.scene); r.clear(); const C2 = at.cut && at.cut.on ? at.cut : null, g2 = C2 && at.ground.group; if (C2) C2.dress(0, g2); r.render(world, camera);
    if (C2) { C2.dress(1, g2); r.autoClear = false; r.render(g2, camera); r.autoClear = true; C2.undress(g2); } // a world cut in two: the ground once more, for its other half (slice.js)
    // atmosphere and clouds
    const t = Math.tan((camera.fov * Math.PI) / 360), e = camera.matrixWorld.elements;
    A.uCamX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect); A.uCamY.value.set(e[4], e[5], e[6]).multiplyScalar(t); A.uCamZ.value.set(-e[8], -e[9], -e[10]);
    A.tColor.value = this.scene.texture; A.tDepth.value = this.scene.depthTexture; A.uLogFar.value = camera.far; A.uTime.value = state.t;
    { const w = at.air ? at : EARTH, q = w.air; A.uEye.value.copy(w.eye); A.uSun.value = w.sun; A.uOcc.value = w.light.uOcc.value; A.uRed.value = w.light.uRed.value; if (!w.first) for (const k of CAMS) A[k].value.applyQuaternion(w.Qi); A.uWs.value = w.s; A.uAtmoK.value = w.state.atmoK * (w.airK ?? 1); A.uUp.value = q.lift || 0; arr3(A.uBR, q.R); arr3(A.uBM, q.M); if (storm.wind > 0.005 && w.name === 'mars') { A.uBM.value.multiplyScalar(1 + 75 * storm.wind * storm.wind); } arr3(A.uMc, q.Mc); A.uHs.value.set(q.H[0], q.H[1]); A.uClouds.value = q.clouds; A.uBase.value = q.base; arr3(A.uMs, q.ms); A.uOz.value = q.ozone ? 1 : 0; const sh = q.shell; if (sh && sh.tex) { A.uShell.value.set(sh.h, sh.k, 1); A.tShell.value = sh.tex; } else A.uShell.value.z = 0; A.tFire.value = w.Fire.tex; } // the air of the world you are at
    { const w = at.air ? at : EARTH, half = w.air.clouds > 0 && w.state.atmoK * (w.airK ?? 1) > 0.001 && w.eye.length() < R + 900; A.uHalf.value = half ? 1 : 0; if (half) pass(this.cloud, this.cl); A.tCl0.value = this.cl.textures[0]; A.tCl1.value = this.cl.textures[1]; }
    pass(this.atmo, this.lit); { const k = Neb.what(at) || (Fog.aim(camera, at) ? 'fog' : null); if (k) { if (!this.vol) this.volumes(); if (k === 'fog') Fog.U.tDepth.value = this.scene.depthTexture; else Neb.aim(k, camera, at); pass(this.vol[k], this.volRT); const P = this.vol.put.uniforms; P.t.value = this.volRT.texture; P.tDepth.value = this.scene.depthTexture; P.px.value.set(1 / this.volRT.width, 1 / this.volRT.height); P.uLogFar.value = camera.far; P.uNear.value = k === 'fog' ? 0 : k === 'neb' ? 1e9 : 5e8; r.autoClear = false; pass(this.vol.put, this.lit); r.autoClear = true; } } } else { r.setRenderTarget(this.lit); r.clear(); }
    // the ship and its effects, on top
    r.autoClear = false; r.setRenderTarget(this.lit); r.clearDepth();
    if (!deep) { const L = LATE.U, mask = camera.layers.mask; L.tSceneD.value = this.scene.depthTexture; L.uSceneP.value.set(1 / this.w, 1 / this.h, 1); camera.layers.set(LATE.LAYER); r.render(world, camera); camera.layers.mask = mask; L.uSceneP.value.z = 0; L.tSceneD.value = null; r.clearDepth(); } // beams
    if (Jump.on) { Jump.U.uAsp.value = camera.aspect; pass(this.hyper, this.lit); r.setRenderTarget(this.lit); r.clearDepth(); }
    r.render(front, camera); r.autoClear = true;
    // bright pass + bloom chain
    const C = this.chain, n = C.length / 2;
    for (let i = 0; i < n; i++) { const src = i ? C[(i - 1) * 2] : this.lit; this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height); this.down.uniforms.thr.value = i ? 0 : 1.15; pass(this.down, C[i * 2]); }
    for (let i = n - 2; i >= 0; i--) { // upsample, adding each level back in
      const src = i === n - 2 ? C[(n - 1) * 2] : C[(i + 1) * 2 + 1];
      this.up.uniforms.t.value = src.texture; this.up.uniforms.tAdd.value = C[i * 2].texture; this.up.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height); pass(this.up, C[i * 2 + 1]);
    }
    // where is the sun on screen, and how much of it can be seen?
    const sp = _v.copy(sunPos).sub(eye).applyMatrix4(camera.matrixWorldInverse), behind = sp.z > 0; sp.applyMatrix4(camera.projectionMatrix);
    const su = this.uF.uSunUv.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5), on = !behind && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.6;
    let target = 0; if (Jump.on) this.vis *= 0.8;
    if (on && !Jump.on && Math.abs(sp.x) < 1 && Math.abs(sp.y) < 1) {
      const ang = Math.atan(fx.sunAngR) / ((camera.fov * Math.PI) / 360) * 0.5; // sun radius as a share of screen height
      this.probeMat.uniforms.t.value = C[0].texture; this.probeMat.uniforms.c.value.copy(su); this.probeMat.uniforms.s.value.set((ang * 1.2) / camera.aspect, ang * 1.2);
      const got = this.sunRead.take(r); if (got) { let lit = 0; for (let i = 0; i < 16; i++) if (got[i * 4] > 0.5) lit++; this.sunSeen = lit / 16; } // the answer to an earlier frame's question: nothing waits for it
      if (!this.sunRead.busy) { pass(this.probeMat, this.probeRT); this.sunRead.ask(r, this.probeRT); } target = this.sunSeen;
    }
    { _w.copy(at.sun); const o = at.eye, b = o.dot(_w); if (!at.star && !at.far && at.state.phase !== 'gone' && b < 0 && b * b - (o.lengthSq() - (R - 3) * (R - 3)) > 0) target = 0; } // behind the world: whatever shines there is not the sun
    this.vis += (target - this.vis) * 0.25;
    const edge = on ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(sp.x), Math.abs(sp.y)) - 0.9) / 0.7) : 0;
    this.rays.uniforms.uDirt.value = this.uF.uDirt.value = fx.dirt || 0; this.rays.uniforms.t.value = C[0].texture; this.rays.uniforms.uSunUv.value.copy(su); this.rays.uniforms.uAspect.value = camera.aspect; this.rays.uniforms.uK.value = edge * fx.rays * clamp(this.vis * 4, 0, 1); // no sun in sight, no rays
    { const V = this.rays.uniforms, near = _v.copy(sunPos).sub(eye).length(), k = deep || !on ? 0 : edge * fx.rays * (fx.air ? 1 + (clamp(this.vis * 4, 0, 1) - 1) * Math.min(1, fx.air * 1.5) : 1) * (fx.dim ?? 1); V.uV.value = k; V.tGlow.value = this.glowRT.texture; // in the air clouds can hide the sun: there it goes by what is seen
      if (k > 0.004) { const G = this.glow.uniforms; G.tDepth.value = this.scene.depthTexture; G.uSunUv.value = su; G.uAspect.value = camera.aspect; G.uLogFar.value = camera.far; G.uNear.value = near * 0.4; pass(this.glow, this.glowRT); if (this.shadeShip && this.shadeShip(camera)) { r.autoClear = false; r.setRenderTarget(this.glowRT); r.render(Mach.shade, camera); r.autoClear = true; } } else V.uV.value = 0;
      if (V.uV.value > 0 || V.uDirt.value > 0.003) pass(this.rays, this.raysRT); else { r.setRenderTarget(this.raysRT); r.clear(); } }
    this.shafts(camera, fx, at);
    const F = this.uF; F.tShafts.value = this.sh[this.shaftOn ? 1 : 2].texture; F.tColor.value = this.lit.texture; F.tBloom.value = C[1].texture; F.tBright.value = C[0].texture; F.uPx.value.set(1 / C[0].width, 1 / C[0].height); F.tRays.value = this.raysRT.texture; F.uAspect.value = camera.aspect; F.uSunVis.value = this.vis * fx.flare; F.uTime.value = state.t; F.uHot.value = fx.hot || 0; F.uHeat.value = fx.heat; F.uExposure.value = fx.exposure; const lit = at.state.phase !== 'alive' || at.Fire.burning > 0 || at.Deform.list.length ? 1 : 0; const now = state.t, gone_ = Math.max(0, now - (this.hazeT ?? -100)); this.hazeT = now; this.hazeK = (this.hazeK || 0) + (lit - (this.hazeK || 0)) * (1 - Math.exp(-gone_ * 1.5)); F.uHaze.value = this.hazeK > 0.01 ? this.hazeK : 0; F.tHot.value = C[Math.min(n - 2, 2) * 2 + 1].texture; if (fx.noHeat) Heat.U.uHwN.value = 0; else Heat.update(camera, at); this.ripples(camera, at); F.uEye.value = at.eye; for (const k of ['uWv', 'uWvP', 'uWvN']) F[k].value = at.Waves.U[k].value;
    { const e = camera.matrixWorld.elements, t = Math.tan((camera.fov * Math.PI) / 360); F.uCamX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect); F.uCamY.value.set(e[4], e[5], e[6]).multiplyScalar(t); F.uCamZ.value.set(-e[8], -e[9], -e[10]); if (!at.first) for (const k of CAMS) F[k].value.applyQuaternion(at.Qi); } { const mach = Mach.Mach.on && !deep && this.bendShip, on = F.uHaze.value > 0 || F.uHwN.value > 0 || mach; F.uBend.value = mach ? 2 : on ? 1 : 0; if (on) { F.tBend.value = null; pass(this.bend, this.bendRT); if (mach) { this.bendShip(camera); r.autoClear = false; r.setRenderTarget(this.bendRT); r.render(Mach.bends, camera); r.autoClear = true; } F.tBend.value = this.bendRT.texture; } } pass(this.final, this.ldr); this.fxaa.uniforms.t.value = this.ldr.texture; this.fxaa.uniforms.px.value.set(1 / this.w, 1 / this.h); pass(this.fxaa, null);
  }
};
const CAMS = ['uCamX', 'uCamY', 'uCamZ'];
const _n3 = new THREE.Matrix3(), _v = new V3(), _w = new V3(), _p = new V3(), SHAFTS = 1.05; // SHAFTS: how strong the shafts are
