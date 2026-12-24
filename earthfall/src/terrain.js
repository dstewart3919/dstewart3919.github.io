// The ground of a world (makeTerrain; worlds.js makes the Earth and the Moon from it): a cube-sphere quadtree of terrain patches that refines as the camera gets closer.
// Heights come from a NASA elevation map plus fractal detail; colour from NASA Blue Marble imagery,
// with close-up ground materials made in the parallax texture tool.
import * as THREE from 'three';
import { ROCK_GLSL, GROUND_POM_GLSL, tRock } from './pom.js';
import { W, WEATHER_GLSL } from './weather.js';
import { LAVA_GLSL } from './lava.js';
import { SEA_GLSL } from './sea.js';
import { LIGHT_GLSL } from './light.js';
import { JAG_GLSL } from './jag.js';
import { WAVE_GLSL, WAVE_V } from './waves.js';
import { makeHeight, patchIndex, FACES } from './height.js';
import { makeJobs } from './groundjobs.js';
import { squash } from './squash.js';
import { NOISE_GLSL, tNz } from './noise.js';
import { CUT_GLSL, cutUniforms } from './slice.js';
import { GAS_GLSL, GAS_SWIRL, gasUniforms, makeGas } from './gasfx.js';
import { Lamp, LAMP_GLSL } from './skyfall.js';
import { U as STORM, STORM_GLSL, BOLT_GLSL } from './storms.js';
import { R, HEIGHT_EXAG, MOBILE, V3, sunDir, clamp, loadImage, imagePixels, flat, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from './world.js';

/** towards the Moon, from the Earth (clock.js moves it) */
export const MOONWARD = new V3(0.87462, -0.48481, 0);
export function makeTerrain(B, cfg) {
const TURN = new THREE.Matrix3(); // from the world's own frame to everyone's: only the Moon turns
const NT = 12; // holes through the planet at once
const { eye: worldEye, state, Deform, Fire } = B, eye = new V3(); /* the eye as the ground sees it. The same, except on a world cut in two: then it is told from the half you are over */ const fireTex = Fire.tex;

const MAX_LEVEL = 15; // finest patches are about 300 m wide (10 m cells)
const SPLIT = MOBILE ? 1.6 : 2.0; // split a patch when closer than this many patch widths
/* ---------- height field: height.js, shared with the worker ---------- */
const H = makeHeight({ airless: cfg.airless, s: B.s, relief: cfg.relief }, Deform), { elevAt, sampleGround, isSea, heightAt, vnoise } = H, Jobs = makeJobs(B);
let E = null; // the height map, once it is loaded
function setMap(e, w, h) { E = e; H.setMap(e, w, h); Jobs.map({ airless: cfg.airless, s: B.s, relief: cfg.relief }, H.map); }
const _g = new V3();
let surface = null; // set while live map tiles are showing: the ground comes from them instead
function setSurface(fn) { surface = fn; }
function groundAt(dir) { return surface ? surface(dir) : heightAt(dir.x, dir.y, dir.z, 0.008) + (B.Gas && B.Gas.busy ? B.Gas.heightAt(dir.x, dir.y, dir.z) : 0); }
/** height of point p (world) above the terrain */
function altitude(p) { const r = p.length(), wall = r < R + 60 ? Deform.inTunnel(p) : -1; if (wall >= 0) return wall; _g.copy(p).divideScalar(r); return r - R - groundAt(_g); }

/* ---------- material ---------- */
const NCR = 12;
const scar = document.createElement('canvas'); scar.width = 1024; scar.height = 512;
const scarCtx = scar.getContext('2d');
const U = { tNz, ...(cfg.gas ? gasUniforms() : {}), ...cutUniforms(), ...Lamp.U, ...STORM, uFireOn: { value: 0 },
  tDay: { value: null }, ...B.Waves.U, ...B.Lava.U, ...B.Sea.U, tNight: { value: null }, tRing: { value: null }, tWater: { value: null }, tCloudMap: { value: null }, ...W, tGround: { value: null }, tRock,
  tScar: { value: new THREE.CanvasTexture(scar) }, tCity: { value: null },
  // New York inset (NASA HLS, 30 m): centre longitude, half width (radians), centre and half height in Mercator y
  // the hottest craters, for glow and firelight: xyz = centre direction, w = angular radius | x = heat
  tFire: { value: fireTex },
  // the planned break-up: first-level fracture sites, and the sites each of those pieces will break along (w = which piece)
  uS1: { value: Array.from({ length: 20 }, () => new V3()) }, uS2: { value: Array.from({ length: 100 }, () => new THREE.Vector4()) }, uKid: { value: new Int32Array(40) }, uN1: { value: 0 },
  uTun: { value: Array.from({ length: NT }, () => new THREE.Vector4()) }, // through-holes and drilled shafts: axis, radius (km)
  uTunO: { value: Array.from({ length: NT }, () => new THREE.Vector4(0, 0, 0, 1e9)) }, // a point on the axis, how far along it the hole reaches
  uCr: { value: Array.from({ length: NCR }, () => new THREE.Vector4()) }, uCrH: { value: Array.from({ length: NCR }, () => new THREE.Vector4()) },
  uCity: { value: new THREE.Vector4(-1.2908448330057671, 0.008436894333371027, 0.7792622402459056, 0.007669903939428124) },
  uSun: { value: B.sun }, ...B.light, uMoon: { value: MOONWARD }, uTurn: { value: TURN }, uTe: { value: new THREE.Vector4(-1e4, 0, 0, 0) }, uOff: { value: new V3() }, uEyeUp: { value: new V3() }, uTime: { value: 0 }, uCrack: { value: 0 }, uHeave: { value: 0 }, uFlat: { value: 0 }, uBurnt: { value: new THREE.Vector4() }, uCold: { value: 0 }, uBo: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uBoT: { value: new Float32Array(10) }, uBoN: { value: 0 }
};
// places where the city lights have gone out: middle, how far (km), and for how long. They go area by area, flickering, the near ones first
let boAt = 0; function blackout(dir, r) { if (!dir) { U.uBoN.value = boAt = 0; return; } const L = U.uBo.value, T = U.uBoT.value, n = U.uBoN.value; for (let i = 0; i < n; i++) { const d = Math.hypot(L[i].x - dir.x, L[i].y - dir.y, L[i].z - dir.z) * R; if (d < L[i].w * 0.4) { if (r > L[i].w) { T[i] = Math.min(T[i], 0.8); L[i].w = r; } else L[i].w = Math.min(4200, L[i].w * 1.004); return; } } const i = n < 10 ? n : boAt++ % 10; L[i].set(dir.x, dir.y, dir.z, r); T[i] = 0; U.uBoN.value = Math.min(10, n + 1); }
const lamps = dt => { const T = U.uBoT.value; for (let i = 0; i < U.uBoN.value; i++) T[i] += dt; };
const VERT = LOG_PARS_V + `
attribute float aH, aCut, aBurn; varying vec2 vUv; varying vec3 vN, vP, vDir; varying float vH, vDist, vCut, vBurn; uniform vec3 uEyeUp; uniform float uHeave, uTime, uFlat;
${SEA_GLSL}
${WAVE_V}
${cfg.gas ? GAS_GLSL : ''}
void main(){ vUv=uv; vec3 position=position; ${cfg.gas ? 'if(uGsN>0){ vec3 u=normalize(position+uEyeUp); float g=gasH(u); position+=u*g; }' : ''} if(uWvN>0) position+=normalize(position+uEyeUp)*waveLift(normalize(position+uEyeUp))*clamp(length((modelViewMatrix*vec4(position,1.0)).xyz)*${(1 / B.s).toFixed(6)}/2500.0,0.0,1.0);   // the swell of a shockwave, not under your nose
  if(uFlat>0.0){ vec3 a_=position+uEyeUp; position=vec3(a_.xy*(1.0+0.27*uFlat),a_.z*(1.0-0.33*uFlat))-uEyeUp; }   // spun so fast that it flattens
  if(uHeave!=0.0){ vec3 u=normalize(position+uEyeUp); float t=uTime*1.7, w=0.55*sin(dot(u,vec3(2.1,1.3,-1.7))*1.6+t)+0.45*sin(dot(u,vec3(-1.4,2.3,1.1))*2.3-t*1.31)+0.30*sin(dot(u,vec3(1.1,-0.7,2.6))*4.1+t*1.9); position+=u*uHeave*w*clamp(length((modelViewMatrix*vec4(position,1.0)).xyz)*${(1 / B.s).toFixed(6)}/3500.0-0.03,0.0,1.0); }   // a dying world heaves
  if(uSeaOn>0.5 && aH<0.003 && aH>-0.5 && aCut<0.02) position+=normalize(position+uEyeUp)*texture2D(tSea,uv).r*6.0;   // big waves lift the sea itself
  vN=normal; vP=position; vH=aH; vCut=aCut; vBurn=aBurn; vec4 mv=modelViewMatrix*vec4(position,1.0); vDist=length(mv.xyz)*${(1 / B.s).toFixed(6)};
  vDir=normalize(((modelMatrix*vec4(position,1.0)).xyz-cameraPosition)*mat3(modelMatrix)); gl_Position=projectionMatrix*mv; ` + LOG_V + `}`;
const GROUND_GLSL = (cfg.airless ? '#define AIRLESS\n' : '') + (cfg.dusty ? '#define DUSTY\n' : '') + (cfg.hazy ? '#define HAZY\n' : '') + `#define TONE ${(cfg.tone || 1).toFixed(3)}\n#define FILL ${cfg.small ? 'vec3(0.34,0.42,0.48)' : 'vec3(0.010,0.012,0.016)'}\n` + (cfg.gas ? '#define GAS\n' : '') + (cfg.rings ? `#define RINGS\nuniform sampler2D tRing;\n#define RING0 ${cfg.rings.r0.toFixed(4)}\n#define RING1 ${cfg.rings.r1.toFixed(4)}\n` : '') + `
uniform sampler2D tDay, tNight, tWater, tScar, tCity, tFire; uniform vec4 uCity; uniform vec4 uCr[${NCR}], uCrH[${NCR}]; uniform highp sampler2DArray tGround;
${ROCK_GLSL}
${GROUND_POM_GLSL}
${WEATHER_GLSL}
${SEA_GLSL}
uniform vec3 uSun, uOff; uniform vec4 uBurnt, uBo[10]; uniform float uBoT[10]; uniform int uBoN;
float vno(vec3 p);
float lampsOn(vec3 u){ float on=1.0; for(int i=0;i<10;i++){ if(i>=uBoN) break; float d=length(u-uBo[i].xyz)*6371.0/uBo[i].w; if(d<1.15){ float h=clamp((vno(u*95.0)*0.6+vno(u*260.0)*0.4-0.25)*2.0,0.0,1.0), a=uBoT[i]-d*1.9-h*1.6; float o=a<0.0 ? 1.0 : a<0.45 ? step(0.45,fract(a*8.0+h*7.0)) : 0.0; on=min(on,mix(o,1.0,smoothstep(0.72,0.98,d+(h-0.5)*0.30))); } } return on; }
uniform float uTime, uCrack, uCold; uniform float uFireOn; // uFireOn: something has burned here since the world was whole
uniform vec3 uMoon; uniform mat3 uTurn; uniform vec4 uTe; // uTe: made over by the player (terra.js): sea level, ice, life, air

#define MOONDIR uMoon
${LIGHT_GLSL}
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// random numbers for the Moon's pits. No sine in the hash, so it is the same on every graphics chip and never lines up into stripes. The smooth noise is noise.js
vec4 h4(vec3 i){ vec3 p=fract(i*vec3(0.1031,0.1030,0.0973)), q=fract((i+1.0)*vec3(0.1031,0.1030,0.0973)); vec4 x=vec4(p.x,q.x,p.x,q.x), y=vec4(p.y,p.y,q.y,q.y), z=vec4(p.z); vec4 d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33); x+=d; y+=d; z+=d; return fract((x+y)*z); }
${NOISE_GLSL}
#ifdef AIRLESS
// craters too small for the mesh, as a tilt of the ground: each octave has at most one bowl in a cell
vec3 pits(vec3 p){ vec3 i=floor(p), f=p-i; vec4 r=h4(i); if(r.x<0.35) return vec3(0.0); float rr=0.14+0.2*r.y; vec3 c=vec3(0.5)+(vec3(r.z,r.w,fract(r.y*7.3))-0.5)*(1.0-2.5*rr), d=f-c; float t=length(d)/rr; if(t>1.25) return vec3(0.0);
  return d/(t*rr+1e-4)*(t<1.0 ? 0.62*t*smoothstep(1.0,0.8,t) : -0.5*smoothstep(1.25,1.05,t)*smoothstep(1.0,1.05,t))*(0.4+0.6*r.w); }
#endif
uniform vec4 uTun[${NT}], uTunO[${NT}];
// is this point (km, planet-centred) inside a hole through the ground? Drilled ones have a ragged lip
bool bored(vec3 P){ for(int i=0;i<${NT};i++){ vec4 t=uTun[i], o=uTunO[i]; if(t.w<=0.0) break; vec3 q=P-o.xyz; float k=dot(q,t.xyz); if(k>o.w) continue; float d=length(q-t.xyz*k); if(d<t.w && (o.w>1e8 || d<t.w*(0.76+0.24*vno(P/t.w*2.6)))) return true; } return false; }
vec4 tri(float layer, vec3 p, vec3 w){ return texture(tGround,vec3(p.yz,layer))*w.x+texture(tGround,vec3(p.zx,layer))*w.y+texture(tGround,vec3(p.xy,layer))*w.z; }
// glowing cracks: one float (uCrack) dissolves the crust along a cell pattern
float crackLine(vec3 d){ vec3 p=d*9.0; vec3 i=floor(p), f=fract(p); float d1=9.0, d2=9.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 g=vec3(float(x),float(y),float(z)); vec3 o=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453);
    float dd=length(g+o-f); if(dd<d1){ d2=d1; d1=dd; } else if(dd<d2) d2=dd; }
  return d2-d1; }
uniform vec3 uS1[20]; uniform vec4 uS2[100]; uniform ivec2 uKid[20]; uniform int uN1; // uKid: where each first piece's own sites start and end in uS2
// distance-like measure to the nearest planned break line: x for the first break-up, y for the pieces' own breaks
${JAG_GLSL}
vec2 crackPlan(vec3 p){ float d1=9.0, d2=9.0; int best=0; vec3 a=vec3(0.0), b=vec3(9.0);
  for(int i=0;i<20;i++){ if(i>=uN1) break; float d=distance(p,uS1[i]); if(d<d1){ d2=d1; b=a; d1=d; a=uS1[i]; best=i; } else if(d<d2){ d2=d; b=uS1[i]; } }
  float e1=9.0, e2=9.0; vec3 f=vec3(0.0), g=vec3(9.0);
  for(int j=uKid[best].x;j<uKid[best].y;j++){ float d=distance(p,uS2[j].xyz); if(d<e1){ e2=e1; g=f; e1=d; f=uS2[j].xyz; } else if(d<e2){ e2=d; g=uS2[j].xyz; } }
  // true distance to the plane between the two nearest sites, so cracks are as thin where the sites crowd together as anywhere else
  return vec2((d2*d2-d1*d1)/max(distance(a,b),0.02), e2>8.0 ? 9.0 : (e2*e2-e1*e1)/max(distance(f,g),0.02)); }
${WAVE_GLSL}
#ifdef DUSTY
#define PITS 0.22
#else
#define PITS 0.55
#endif
${LAVA_GLSL}
${LAMP_GLSL}
#if defined(DUSTY) && !defined(HAZY)
${STORM_GLSL}
#endif
#ifdef GAS
${BOLT_GLSL}
${GAS_GLSL}
${GAS_SWIRL}
#endif
float gShade=1.0;                    // shadow of other pieces of the planet, set by the pieces' own shader
// Each layer of the fire is turned its own way, so the square grid the noise is made on never shows
const mat3 FA=mat3(0.36,0.48,-0.80, -0.80,0.60,0.00, 0.48,0.64,0.60), FB=mat3(0.60,0.00,0.80, 0.64,0.60,-0.48, -0.48,0.80,0.36);
float flameI(vec3 fp){ vec3 a=FA*fp, b=FB*fp, warp=vno4(a*0.5+vec3(uTime*0.12,-uTime*0.10,uTime*0.09)).xyz-0.5;
  float roll=vno(a+warp*2.4+vec3(0.0,0.0,uTime*0.35)), lick=vno(b*2.6-warp*2.0+vec3(uTime*0.5,0.0,0.0)), vein=1.0-abs(vno(FA*b*3.1+warp*3.0+vec3(0.0,uTime*0.4,0.0))*2.0-1.0), grain=vno(FB*a*8.5+vec3(uTime*0.9,0.0,0.0));
  float dark=vno(b*0.27+warp*0.9+11.0)*0.62+vno(a*0.71-warp*1.1+4.0)*0.38;
  return (0.25+1.5*roll*roll)*(0.45+0.65*lick+0.45*vein*vein*vein)*(0.78+0.44*grain)*mix(0.32,1.0,smoothstep(0.30,0.56,dark)); }   // dark blotches of smoke and spent ground
vec3 shadeGround(vec2 uv, vec3 N, vec3 up, vec3 localP, float h, float dist, vec3 V, float cut, float burn){
#ifdef GAS
  // bands sliding past each other: the map is carried along by winds that change with latitude, two copies half a cycle apart fading into each other, with curls where the winds shear
  vec3 sat; { float la=up.z, jet=(sin(la*31.0)*0.6+sin(la*17.0+1.3)*0.4)*0.020*(1.0-la*la), f0=fract(uTime/70.0), f1=fract(uTime/70.0+0.5); vec3 cu=vno4(up*vec3(9.0,9.0,26.0)).xyz-0.5, cv=vno4(up*vec3(38.0,38.0,90.0)+cu*2.0).xyz-0.5; vec2 cur=(cu.xy*0.006+cv.xy*0.0024)*vec2(1.0,0.45);
    vec2 u0=uv+vec2(jet*(f0-0.5),0.0)+cur*(f0-0.5)*2.0, u1=uv+vec2(jet*(f1-0.5),0.0)+cur*(f1-0.5)*2.0; sat=mix(texture(tDay,u0).rgb,texture(tDay,u1).rgb,abs(f0*2.0-1.0));
    if(uGsN>0){ float st, kp; vec3 u2=gasTurn(up,uTime,st,kp); if(kp>0.003){ vec2 du=vec2((atan(u2.y,u2.x)-atan(up.y,up.x))/6.2831853,(asin(clamp(u2.z,-1.0,1.0))-asin(clamp(up.z,-1.0,1.0)))/3.14159265); du.x-=floor(du.x+0.5); vec3 tw=mix(texture(tDay,u0+du).rgb,texture(tDay,u1+du).rgb,abs(f0*2.0-1.0)); sat=mix(sat,tw,min(kp*1.3,1.0)); sat*=mix(vec3(1.0),vec3(0.30,0.20,0.15),st*0.88); }
      float e=0.004; vec3 g1=normalize(cross(up,abs(up.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), g2=cross(up,g1); float h0=gasH(up), hx=(gasH(normalize(up+g1*e))-h0)/(e*${R}.0), hy=(gasH(normalize(up+g2*e))-h0)/(e*${R}.0); N=normalize(N-g1*hx*4.5-g2*hy*4.5); sat*=clamp(1.0+h0*0.0026,0.72,1.35); cut=max(cut,-h0-105.0); }
    sat=pow(sat,vec3(2.2));
    float cl=1.0-smoothstep(1500.0,9000.0,dist); if(cl>0.0){ vec3 q=up*vec3(1.0,1.0,2.6); float a=vno(q*420.0+cv*3.0), b=vno(q*1500.0+a*2.0), c=1.0-abs(vno(q*160.0+cu*4.0)*2.0-1.0); sat*=mix(vec3(1.0),mix(vec3(0.46,0.36,0.28),vec3(1.16,1.12,1.08),smoothstep(0.25,0.95,0.42*a+0.24*b+0.42*c*c)),cl*0.8); } float nr=1.0-smoothstep(20.0,400.0,dist); if(nr>0.0){ vec3 q=(localP+uOff); float a=vno(q*0.25+uTime*0.01), b=vno(q*0.9+a*2.0); sat*=mix(vec3(1.0),mix(vec3(0.62,0.54,0.46),vec3(1.12),smoothstep(0.25,0.75,a*0.65+b*0.35)),nr); } }
  float water=0.0;
#else
  vec3 sat=texture(tDay,uv).rgb; sat=pow(sat,vec3(2.2)); float water=texture(tWater,uv).r;
#endif
  float seaMask=water, wet=step(1.5,burn); burn=min(burn,1.0)*(1.0-wet); if(wet>0.5) cut=0.0;    // wet: a hole in the sea bed that the sea has run back into (deform.js)
  water*=step(h,0.004)*max(step(cut,0.02),wet);
  // a sharper satellite picture where one is bundled
  float city=0.0; vec2 cu=vec2((atan(up.y,up.x)-uCity.x)/uCity.y,(log(tan(0.78539816+0.5*asin(clamp(up.z,-1.0,1.0))))-uCity.z)/uCity.w)*0.5+0.5;
#ifdef HAZY
  sat*=vec3(0.92,0.70,0.52);
#endif
  sat*=TONE;
#ifndef AIRLESS
  if(cu.x>0.0 && cu.x<1.0 && cu.y>0.0 && cu.y<1.0){ city=smoothstep(0.0,0.05,min(min(cu.x,1.0-cu.x),min(cu.y,1.0-cu.y)));
    sat=mix(sat,pow(texture(tCity,cu).rgb,vec3(2.2))*1.15,city); water*=1.0-city; }
#endif
#ifndef GAS
  float iceK=0.0, newSea=0.0, deep=0.0; vec3 iceC=vec3(0.0);
  if(uTe.x>-9000.0 || uTe.y>0.001 || uTe.z>0.001){ float g1=vno(up*9.0), g2=vno(up*41.0), g3=vno(up*230.0); deep=uTe.x-h; newSea=uTe.x>-9000.0 && cut<200.0 ? smoothstep(-0.0015,0.0015,deep) : 0.0;
#ifndef AIRLESS
    newSea*=step(0.0035,h); if(newSea>0.5) water=1.0;
#endif
    float edge=mix(1.20,-0.30,uTe.y), land=max(h-max(uTe.x,-12.0),0.0); iceK=smoothstep(edge-0.03,edge+0.05,abs(up.z)+(g1-0.5)*0.22+(g2-0.5)*0.10+(g3-0.5)*0.05+min(land*0.028,0.30)-max(newSea,water)*0.05)*step(0.001,uTe.y);
    if(iceK>0.0){ float d5=dist, c1=abs(vno(up*70.0+g2*2.0)*2.0-1.0), c2=abs(vno(up*420.0+g3*2.0)*2.0-1.0), wetK=max(water,newSea), crk=wetK*max(smoothstep(0.10,0.02,c1),0.7*smoothstep(0.12,0.03,c2)*(1.0-smoothstep(1500.0,9000.0,d5))); vec3 wp=localP+uOff; float nr=1.0-smoothstep(4.0,60.0,d5), c3=nr>0.0 ? abs(vno(wp*0.9+g3)*2.0-1.0) : 1.0; crk=max(crk,wetK*nr*0.8*smoothstep(0.10,0.02,c3));
      iceC=mix(mix(vec3(0.70,0.77,0.84),vec3(0.86,0.89,0.92),0.5*g2+0.5*g3),vec3(0.10,0.26,0.36),clamp(crk,0.0,1.0)*0.85); iceC*=0.90+0.16*vno(up*2600.0); if(iceK>0.5){ water=0.0; newSea=0.0; } }
    if(uTe.z>0.001 && water<0.5 && newSea<0.5){ // life: from the shores up, thick where it is low and warm, thin and dry further in
      float la=abs(up.z), damp=smoothstep(0.30,0.72,g1*0.55+g2*0.45+0.10-land*0.045), warm=1.0-smoothstep(0.62,0.95,la+(g1-0.5)*0.3), hi=1.0-smoothstep(5.0,13.0,land+g2*4.0), k=smoothstep(0.0,1.0,uTe.z*1.9-land*0.10-g3*0.25-(1.0-damp)*0.55)*warm*hi; vec3 grass=mix(vec3(0.115,0.120,0.040),vec3(0.028,0.062,0.018),damp), dry=mix(sat,vec3(0.21,0.165,0.085),0.55); float keep=0.65+0.5*clamp(dot(sat,vec3(0.4))*2.2,0.0,1.4);
      vec3 gr=mix(dry,grass*(0.8+0.5*g3)*keep,smoothstep(0.15,0.55,damp+k*0.25)); sat=mix(sat,gr,k*0.96); } }
#else
  const float iceK=0.0, newSea=0.0; const vec3 iceC=vec3(0.0);
#endif
  vec3 alb=sat; vec3 n=N;
  float near=1.0-smoothstep(4.0,60.0,dist);
#ifdef GAS
  near=0.0;
#endif
  if(near>0.0 && water<0.5 && newSea<0.5){
    // close up: ground materials from the parallax tool, tinted by the satellite colour
    vec3 wp=localP+uOff; vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z;
    float slope=1.0-clamp(dot(N,up),0.0,1.0), lum=dot(sat,vec3(0.3,0.6,0.1));
    float bump=(vno(wp*3.0)*0.5+vno(wp*11.0)*0.3)*(1.0-smoothstep(1.0,7.0,dist));
    float rock=smoothstep(0.10,0.28,slope+bump*0.1);
    float snow=smoothstep(0.0,0.6,h-(5.2-abs(up.z)*3.4)*${HEIGHT_EXAG.toFixed(1)}+bump*0.8-slope*2.0)+smoothstep(0.6,0.85,lum)*smoothstep(0.75,0.95,min(sat.r,min(sat.g,sat.b))/max(lum,0.01));
    float sand=smoothstep(0.03,0.12,sat.r-sat.b)*smoothstep(0.12,0.25,lum)*(1.0-smoothstep(0.02,0.08,sat.g-sat.r));
    rock*=1.0-city; snow*=1.0-city; sand*=1.0-city;
#ifdef AIRLESS
    snow=iceK; sand=1.0-0.75*uTe.z; rock=smoothstep(0.30,0.55,slope+bump*0.1)*0.7;
#ifdef DUSTY
    rock=smoothstep(0.16,0.36,slope+bump*0.16)*0.9;
#endif
    // regolith everywhere, bare rock on the steep walls
#endif
    float fine=1.0-smoothstep(0.5,5.0,dist);
    vec4 g=tri(0.0,wp*mix(2.0,11.0,fine),w), rk=tri(1.0,wp*mix(0.75,6.0,fine),w), sn=tri(2.0,wp*1.2,w), 
#ifdef AIRLESS
#ifdef DUSTY
      sd=tri(3.0,wp*mix(0.6,3.2,fine),w);   // drifted dust
#else
      sd=tri(4.0,wp*mix(0.5,2.2,fine),w)*vec4(vec3(0.95),0.6);
#endif
#else
      sd=tri(3.0,wp*mix(0.8,5.0,fine),w);
#endif

    g.rgb=pow(g.rgb,vec3(2.2)); rk.rgb=pow(rk.rgb,vec3(2.2)); sn.rgb=pow(sn.rgb,vec3(2.2)); sd.rgb=pow(sd.rgb,vec3(2.2));
#ifdef AIRLESS
    sd.rgb=vec3(dot(sd.rgb,vec3(0.3,0.5,0.2))); rk.rgb=vec3(dot(rk.rgb,vec3(0.3,0.5,0.2)));
#endif
    // the satellite colour stays in charge; the materials add grain, and rock and snow bring their own colour
    float gl=dot(g.rgb,vec3(0.333))/0.045, sl=dot(sd.rgb,vec3(0.333))/0.19, rl=dot(rk.rgb,vec3(0.333))/0.027;
    sat=mix(sat,iceC,iceK); vec3 det=sat*mix(mix(0.72+0.28*gl,0.7+0.3*sl,sand),1.0,0.3);
    det=mix(det, mix(vec3(0.16,0.14,0.13),sat,
#ifdef AIRLESS
      0.85
#else
      0.35
#endif
      )*(0.45+0.55*rl), rock*0.85);
    det=mix(det, sn.rgb*1.05, clamp(snow,0.0,1.0)*(1.0-rock*0.5));
    det*=0.8+0.4*vno(wp*0.6);
    alb=mix(sat,det,near*0.9*(1.0-0.92*city));
    float hd=mix(mix(g.a,rk.a,rock),sn.a,clamp(snow,0.0,1.0));
    vec3 dpx=dFdx(localP), dpy=dFdy(localP), r1=cross(dpy,N), r2=cross(N,dpx); float dj=dot(dpx,r1);
    n=normalize(abs(dj)*N-0.006*near*sign(dj)*(dFdx(hd)*r1+dFdy(hd)*r2));
    // and within a few kilometres, real relief: the leading material is marched for parallax, with its own shadows
    float pk=(1.0-smoothstep(1.2,5.0,dist))*(1.0-city);
#ifdef DUSTY
    pk*=mix(0.38,1.0,rock);
#endif
    if(pk>0.01){ float gLay=snow>0.5 ? 2.0 : rock>0.45 ? 1.0 : sand>0.5 ? 
#if defined(AIRLESS) && !defined(DUSTY)
      4.0
#else
      3.0
#endif
      : 0.0; Rk gp=gndMat(wp,N,V,uSun,gLay,gLay>0.5 && gLay<1.5 ? 4.0 : 7.0,0.075);
      float gk=pk*(gLay<0.5 ? 0.4 : 1.0); n=normalize(mix(n,gp.n,gk*0.85)); alb*=mix(1.0,(0.45+0.55*gp.sh)*(0.55+0.85*gp.h),gk); }   // strong on rock and sand, gentle on grass
  }
#if defined(AIRLESS) && !defined(GAS)
  { float w0=max(dist*0.05,0.004), k=log2(w0), a=fract(k), s0=exp2(floor(k)); vec3 q=up*${R}.0; vec3 b=vec3(0.0); // three sizes that follow the distance and fade into each other; close up the ground's own position keeps them exact
    vec3 q1=dist<60.0 ? localP+uOff : q;
    b+=pits(q1/s0+3.1)*(1.0-a)+pits(q1/(s0*2.0)+3.1)+pits(q1/(s0*4.0)+3.1)*a; b-=up*dot(b,up); n=normalize(n+b*PITS*(1.0-smoothstep(3000.0,14000.0,dist))); alb*=1.0+0.10*dot(b,b); }
#endif
  if(iceK>0.0 && near<1.0) alb=mix(alb,iceC,iceK*(1.0-near*0.8)*(1.0-0.55*smoothstep(0.25,0.6,1.0-dot(n,up))));
  // deformed ground: broken rock in layers, scoria and lava textures up close, a molten band and the stone core far down
  float rag=smoothstep(60.0,900.0,dist), molten=0.0, cutK=mix(smoothstep(0.004,0.06,cut),smoothstep(1.0,5.0,cut-9.0*vno(up*55.0)-5.0*vno(up*190.0)),rag), // seen from high up, the edge of open ground is broken by noise
     rkHot=0.0, farHot=0.0; vec3 rkSpec=vec3(0.0);
  if(cutK>0.0 || burn>0.01){
    float depth=cut/${R}.0, band=0.5+0.5*sin(cut*2.6+vno(up*900.0)*4.0);
    vec3 rock=mix(vec3(0.20,0.15,0.11),vec3(0.075,0.062,0.058),band)*(0.75+0.5*vno(up*2600.0));
    if(near>0.0){ vec3 wp=localP+uOff; vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z; float fineK=1.0-smoothstep(0.5,5.0,dist);
      // rock-smasher materials with parallax (pom.js): floors pool into plates of magma crust, walls are basalt, with breccia near the rim
      float flat_=smoothstep(0.75,0.95,dot(N,up)), lay=flat_>0.5 ? 0.0 : (cut<1.2+vno(wp*0.8)*1.5 ? 6.0 : 5.0);
      Rk rk=rkMat(wp,N,V,uSun,lay,mix(0.35,2.4,fineK),0.08);
      rock=mix(rock,rk.alb*(0.35+0.65*rk.sh)*mix(1.0,0.75,flat_),near*cutK); n=normalize(mix(n,rk.n,near*cutK));
      rkHot=rk.hot*near*cutK; vec3 Hh=normalize(uSun+V); rkSpec=vec3(1.0,0.95,0.9)*step(0.93,rk.spark)*pow(max(dot(normalize(rk.n+0.4*(vec3(fract(rk.spark*17.3),fract(rk.spark*71.9),fract(rk.spark*33.7))-0.5)),Hh),0.0),300.0)*14.0*rk.sh*near*cutK*(1.0-rk.hot); }
    // from high up and from orbit: the same layers of rock-smasher material as on the broken pieces, at planet scale
    float farK=(1.0-near)*cutK; if(farK>0.01){ float nz=vno(up*22.0); float lay=depth>0.30+0.08*nz ? 1.0 : depth>0.045+0.05*nz ? 0.0 : 5.0;
      Rk rk=rkMat(up*(1.0-depth),N,V,uSun,lay,mix(26.0,9.0,smoothstep(800.0,5000.0,dist)),0.07);
      float lumR=dot(rk.alb,vec3(0.33)), quiet=smoothstep(400.0,2500.0,dist)*(1.0-rk.hot); rk.alb*=mix(1.0,min(1.0,0.055/max(lumR,1e-3)),quiet); rk.n=normalize(mix(rk.n,N,quiet*0.55)); // pale grains smaller than a pixel would show as white specks
      rock=mix(rock,rk.alb*(lay<0.5 ? 1.0-0.8*rk.hot : 1.0)*(0.35+0.65*rk.sh)*mix(vec3(1.7),vec3(2.6,2.1,1.7)*(0.6+0.8*vno(up*48.0)),step(4.5,lay)),farK); n=normalize(mix(n,rk.n,farK*0.9)); rkHot=max(rkHot,rk.hot*farK*smoothstep(0.02,0.16,depth)); farHot=farK*clamp(0.25+depth*2.2,0.0,1.0); }
    float coreK=smoothstep(0.455,0.475,depth); molten=smoothstep(0.40,0.44,depth);
    rock=mix(rock,vec3(0.055,0.022,0.014),max(coreK,molten*0.8)); n=normalize(mix(n,N,molten*0.8)); // this deep it is all melt, like the core itself
#ifdef GAS
    { float lay=smoothstep(0.0,0.10,depth), rl=vno(up*70.0+uTime*0.03)*0.6+vno(up*260.0-uTime*0.05)*0.4; rock=mix(sat*vec3(0.55,0.42,0.33),vec3(0.05,0.022,0.012),lay)*(0.5+0.9*rl); n=N; rkSpec=vec3(0.0); rkHot=0.0; farHot=smoothstep(0.05,0.30,depth)*smoothstep(0.35,0.75,rl); }   // torn-open cloud: darker decks below, then the heat of the deep
#endif
    alb=mix(alb,alb*0.16,clamp(burn,0.0,1.0)*0.88*(0.55+0.45*vno(up*1500.0)));   // scorched ground around the hole
    alb=mix(alb,rock,cutK);
    if(seaMask>0.5 && cut>0.05){ float fall=1.0-smoothstep(14.0,70.0,cut+18.0*(vno(up*60.0)-0.5)), run=vno(up*90.0+vec3(0.0,uTime*0.2,cut*0.06-uTime*0.8))*0.6+vno(up*420.0+vec3(uTime*0.3,0.0,cut*0.1-uTime*1.1))*0.4; vec3 pour=mix(vec3(0.008,0.035,0.080),vec3(0.36,0.45,0.52),smoothstep(0.40,0.85,run)*smoothstep(2.0,45.0,cut)); alb=mix(alb,pour,fall); n=normalize(mix(n,N,fall)); rkHot*=1.0-fall; farHot*=1.0-fall; } }   // the sea pours over the rim
  float farHotK=smoothstep(0.0,0.3,farHot);                         // open rock does not go black with char
  float ndl=dot(n,uSun), day=smoothstep(-0.12,0.22,ndl); vec3 sL=sunAt(up*(${R}.0+h),uSun); float sA=dot(sL,vec3(0.3334)); day*=min(sA,1.3);   // sL: the sunlight that gets here (light.js)
#ifdef AIRLESS
  float cs=gShade;
#ifndef GAS
  if(uTe.w>0.3 && uCov>0.03){ vec3 sp=normalize(up+uSun*0.0012); cs*=1.0-0.55*(uTe.w-0.3)/0.7*smoothstep(0.32,0.75,cloudCover(sp,wind(sp),wxAt(sp))); }
#endif
#ifdef RINGS
  { float t=-up.z/(abs(uSun.z)<1e-3 ? 1e-3 : uSun.z); if(t>0.0){ float r=length(up+uSun*t); if(r>RING0 && r<RING1) cs*=1.0-0.86*texture(tRing,vec2((r-RING0)/(RING1-RING0),0.5)).a; } }   // the rings' shadow
#endif
#ifdef GAS
  vec3 sunCol=vec3(1.0,0.97,0.93)*sL; float wr=max(dot(normalize(mix(n,up,uGsN>0 ? 0.12 : 0.35)),uSun)*0.86+0.14,0.0);
  vec3 col=alb*(sunCol*wr*1.25*cs*smoothstep(-0.10,0.10,dot(up,uSun))+vec3(0.055,0.06,0.07)*day);
#elif defined(HAZY)
  vec3 sunCol=vec3(1.0,0.74,0.48)*sL; float hz=smoothstep(-0.15,0.35,dot(up,uSun));
  vec3 col=alb*(sunCol*(0.35+0.65*max(dot(n,normalize(uSun+up)),0.0))*hz*0.60+vec3(0.05,0.028,0.012)*hz*sA);   // light that has come through the clouds: from everywhere at once, and orange
#elif defined(DUSTY)
  vec3 sunCol=mix(vec3(0.95,0.72,0.55),vec3(1.0,0.93,0.84),smoothstep(0.0,0.4,dot(up,uSun)))*sL; sunCol=mix(sunCol,mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun)))*sL,uTe.w);
  vec3 col=alb*(sunCol*max(ndl,0.0)*1.85*cs*smoothstep(-0.02,0.06,dot(up,uSun))+mix(vec3(0.21,0.135,0.085),vec3(0.10,0.14,0.22),uTe.w)*day);   // the dusty sky lights the shadows
#else
  vec3 sunCol=mix(vec3(1.0,0.98,0.95),mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun))),uTe.w)*sL;
  vec3 col=alb*(sunCol*max(ndl,0.0)*2.3*cs*smoothstep(-0.02,0.03,dot(up,uSun))*(1.0-0.17*uTe.w)+FILL+vec3(0.10,0.14,0.22)*day*uTe.w); // no air: hard light, black shadows, a trace of earthshine (at the comet, the light of its own bright gas)
#endif
#else
  // cloud shadow
  vec3 sp=normalize(up+uSun*0.0012); Wx wx=wxAt(sp); float cs=1.0-0.55*smoothstep(0.32,0.75,cloudCover(sp,wind(sp),wx)); cs*=gShade;
  vec3 sunCol=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun)))*sL;
  vec3 col=alb*(sunCol*max(ndl,0.0)*1.9*cs*smoothstep(-0.02,0.1,dot(up,uSun))+vec3(0.10,0.14,0.22)*day);
#endif
#if defined(AIRLESS) && !defined(GAS)
  { float nightT=1.0-day; col+=alb*vec3(0.62,0.76,1.0)*0.010*uTe.w*nightT; }
  if(newSea>0.5){ // a sea the player has made: how deep it is here is known, so shallows are real shallows
    vec3 sp=localP+uOff; float w1=1.0-smoothstep(1.0,14.0,dist), w3=smoothstep(30.0,300.0,dist), w2=smoothstep(0.5,6.0,dist)*(1.0-smoothstep(40.0,220.0,dist)); vec3 wv=vec3(0.0);
    if(w1>0.0){ float ph=vno(sp*4.0)*5.0+vno(sp*13.0+uTime*0.1)*2.5; const vec3 D1=vec3(0.71,0.55,0.44), D2=vec3(-0.42,0.80,-0.43), D3=vec3(0.35,-0.52,0.78), D4=vec3(0.86,-0.32,-0.40); vec4 k4=vec4(52.0,90.0,141.0,224.0), f4=1.0-smoothstep(vec4(350.0),vec4(900.0),k4*dist);
      wv+=D1*cos(dot(sp,D1)*k4.x+uTime*0.7+ph)*0.055*f4.x+D2*cos(dot(sp,D2)*k4.y+uTime*0.95+ph*1.3)*0.05*f4.y+D3*cos(dot(sp,D3)*k4.z+uTime*1.2-ph)*0.045*f4.z+D4*cos(dot(sp,D4)*k4.w+uTime*1.5+ph*1.7)*0.04*f4.w; }
    if(w2>0.0) wv+=w2*0.09*(vno4(sp*5.0+vec3(uTime*0.12,uTime*0.1,0.0)).xyz-0.5); wv+=w3*0.05*(vno4(up*900.0+vec3(uTime*0.03,0.0,-uTime*0.03)).xyz-0.5);
    vec3 wn=normalize(up+wv), hv=normalize(uSun+V); float fr=0.02+0.98*pow(1.0-max(dot(wn,V),0.0),5.0), sunUp=max(dot(up,uSun),0.0), sh=exp(-deep*1.7), foam=smoothstep(0.05,0.0,deep-0.02*vno(up*3000.0+uTime*0.3))*(1.0-smoothstep(20.0,120.0,dist));
    vec3 body=mix(vec3(0.004,0.022,0.055)*(0.75+0.6*vno(up*7.0)),vec3(0.03,0.15,0.17),sh); body=mix(body,sat*0.45+vec3(0.0,0.04,0.045),exp(-deep*14.0)*0.7); body=mix(body,vec3(0.7,0.75,0.78),max(foam*0.6,w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.4));
    col=body*(sunCol*sunUp*1.9*cs+vec3(0.10,0.15,0.24)*day); vec3 skyC=mix(vec3(0.02),mix(vec3(0.30,0.48,0.75),vec3(0.75,0.45,0.30),1.0-smoothstep(0.0,0.35,dot(up,uSun))),uTe.w)*day; col=mix(col,skyC*0.7,fr*mix(0.9,0.5,w3)); float gl=pow(max(dot(wn,hv),0.0),mix(900.0,70.0,w3)); col+=sunCol*gl*mix(7.0,0.22,w3)*cs*step(0.0,dot(up,uSun)); }
#endif
#ifndef AIRLESS
  if(water>0.5){ // the sea: deep blue, lighter over shelves, with waves at three sizes and the sun broken up by them
    vec3 sp=localP+uOff; float w1=1.0-smoothstep(1.0,14.0,dist), w2=smoothstep(0.5,6.0,dist)*(1.0-smoothstep(40.0,220.0,dist)), w3=smoothstep(30.0,300.0,dist);
    vec3 wv=vec3(0.0); if(w1>0.0){ float ph=vno(sp*4.0)*5.0+vno(sp*13.0+uTime*0.1)*2.5;                                                       // trains of waves from five directions, 17 to 120 m long, their crests bent by noise
      const vec3 D1=vec3(0.71,0.55,0.44), D2=vec3(-0.42,0.80,-0.43), D3=vec3(0.35,-0.52,0.78), D4=vec3(0.86,-0.32,-0.40), D5=vec3(-0.61,-0.33,0.72); vec4 k4=vec4(52.0,90.0,141.0,224.0), f4=1.0-smoothstep(vec4(350.0),vec4(900.0),k4*dist);
      wv+=D1*cos(dot(sp,D1)*k4.x+uTime*0.7+ph)*0.055*f4.x+D2*cos(dot(sp,D2)*k4.y+uTime*0.95+ph*1.3)*0.05*f4.y+D3*cos(dot(sp,D3)*k4.z+uTime*1.2-ph)*0.045*f4.z+D4*cos(dot(sp,D4)*k4.w+uTime*1.5+ph*1.7)*0.04*f4.w
        +D5*cos(dot(sp,D5)*370.0+uTime*2.0+ph*2.1)*0.035*(1.0-smoothstep(350.0,900.0,370.0*dist)); }
    if(w2>0.0) wv+=w2*0.09*(vno4(sp*5.0+vec3(uTime*0.12,uTime*0.1,0.0)).xyz-0.5);
    wv+=w3*0.05*(vno4(up*900.0+vec3(uTime*0.03,0.0,-uTime*0.03)).xyz-0.5);
    float tsF=0.0, tsH=0.0; if(uSeaOn>0.5){ const vec2 tx=vec2(1.0/512.0,1.0/256.0); vec4 S0=texture(tSea,uv); float cl=max(length(up.xy),0.05), gx=(texture(tSea,uv+vec2(tx.x,0.0)).r-texture(tSea,uv-vec2(tx.x,0.0)).r)/cl, gy=texture(tSea,uv+vec2(0.0,tx.y)).r-texture(tSea,uv-vec2(0.0,tx.y)).r; vec3 E=vec3(-up.y,up.x,0.0)/cl, Nn=cross(up,E); wv-=(E*gx+Nn*gy)*1.6; tsH=S0.r; float web=vno(up*150.0+uTime*0.12)*0.55+vno(up*560.0-uTime*0.2)*0.45, w5=1.0-smoothstep(20.0,160.0,dist); if(w5>0.0) web=mix(web,abs(vno(sp*vec3(1.1)+uTime*0.15)*2.0-1.0)*0.6+abs(vno(sp*4.7-uTime*0.3)*2.0-1.0)*0.4,w5*0.8); tsF=clamp(S0.b*1.2,0.0,1.0)*smoothstep(0.75-0.6*S0.b,1.05-0.6*S0.b,web+0.25); /* foam in a web, thinning as it dies */ }   // tsunamis (sea.js)
    vec3 wn=normalize(up+wv), hv=normalize(uSun+V); float fr=0.02+0.98*pow(1.0-max(dot(wn,V),0.0),5.0), sunUp=max(dot(up,uSun),0.0);
    float coast=0.0; for(int i=0;i<4;i++){ float a=float(i)*1.5708+0.4; vec2 q=vec2(cos(a)/max(0.25,length(up.xy)),sin(a)*2.0); coast+=1.0-texture(tWater,uv+q*0.0018).r; } float shelf=clamp(coast/2.4,0.0,1.0)*(0.75+0.5*vno(up*160.0)); if(newSea>0.0) shelf=mix(shelf,exp(-deep*1.6)*0.8,newSea); /* the map has no depths, so shallows are where land is near */  vec3 body=mix(vec3(0.004,0.020,0.055)*(0.75+0.6*vno(up*7.0)),vec3(0.03,0.16,0.19),shelf*(1.0-wet));
    float churn=wet*0.4*smoothstep(0.4,0.8,vno(up*90.0+uTime*0.12)*0.7+vno(up*230.0-uTime*0.1)*0.4); body=mix(body,vec3(0.5,0.6,0.62),churn);            // where the sea has just closed over a hole it stays white for a while
    body=mix(body,vec3(0.03,0.21,0.23),clamp(tsH*1.35,0.0,0.65)); body=mix(body,vec3(0.72,0.78,0.80),clamp(tsF,0.0,0.85));   // a crest is green and see-through, then breaks
    body*=1.0-clamp(-tsH*1.6,0.0,0.6);   // troughs are dark
    float cap=w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.5; body=mix(body,vec3(0.7,0.75,0.78),cap); // whitecaps
    col=body*(sunCol*sunUp*1.9*cs+vec3(0.10,0.15,0.24)*day);
    vec3 skyC=mix(vec3(0.30,0.48,0.75),vec3(0.75,0.45,0.30),1.0-smoothstep(0.0,0.35,dot(up,uSun)))*day; col=mix(col,skyC*0.7,fr*mix(0.9,0.5,w3));
    float gl=pow(max(dot(wn,hv),0.0),mix(900.0,70.0,w3)); col+=sunCol*gl*mix(7.0,0.22,w3)*cs*step(0.0,dot(up,uSun));
    float spk=w1*step(0.985,vno(sp*240.0+uTime*3.0))*pow(max(dot(up,hv),0.0),24.0); col+=sunCol*spk*14.0*cs; }
  if(uSeaOn>0.5 && water<0.5 && cut<0.02){ float hi=texture(tSea,uv).a; if(hi>0.01){ float lim=hi*0.55, k=(1.0-smoothstep(lim*0.55,lim,h+0.05*vno(up*400.0)))*smoothstep(0.01,0.06,hi); // the wave runs over low land: brown water, white at its edge
    float fr=smoothstep(lim*0.35,lim*0.8,h)*0.7+0.5*smoothstep(0.55,0.8,vno(up*300.0+uTime*0.2)); vec3 mud=mix(vec3(0.085,0.075,0.055),vec3(0.55,0.56,0.54),clamp(fr,0.0,1.0)); col=mix(col,mud*(sunCol*max(dot(up,uSun),0.0)*1.9*cs+vec3(0.08,0.11,0.16)*day),k*0.92); } }
  col+=mix(alb,vec3(0.02,0.03,0.05),water)*(vec3(0.62,0.76,1.0)*max(dot(n,MOONDIR),0.0)*0.040+vec3(0.004,0.005,0.008))*(1.0-day);   // moonlight and starlight
  if(water>0.5) col+=vec3(0.62,0.76,1.0)*pow(max(dot(n,normalize(MOONDIR+V)),0.0),60.0)*0.05*(1.0-day)*step(0.0,dot(up,MOONDIR));
  // city lights on the night side
  float night=max(1.0-smoothstep(-0.15,0.05,dot(up,uSun)),1.0-smoothstep(0.04,0.30,sA));
  { float nl=pow(max(texture(tNight,uv).r-0.20,0.0)*1.25,1.25)*1.3*night*(1.0-iceK); if(nl>0.003 && uBoN>0) nl*=lampsOn(up); nl*=1.0-smoothstep(0.02,0.35,uCrack); float cl=1.0-smoothstep(40.0,400.0,dist); if(cl>0.0 && nl>0.003){ vec3 q=localP+uOff; float d1=vno(q*7.0), d2=vno(q*23.0+3.0), st=max(1.0-abs(vno(q*2.3)*2.0-1.0)*9.0,0.0)*0.35; nl=mix(nl,nl*(0.012+0.75*pow(d2,7.0)*(1.0-smoothstep(2.0,40.0,dist))+0.22*pow(d1,4.0)+0.10*st),cl)*step(water,0.5); } col+=vec3(1.0,0.72,0.38)*nl*1.6; }   // close up they break into streets and windows
#endif
  if(uLpC[0].b>0.0 || uLpC[1].b>0.0 || uLpC[2].b>0.0) col+=mix(alb,vec3(0.05,0.07,0.09),water)*lamps(uTurn*(-V*dist*${B.s.toFixed(6)}),uTurn*n);   // the ship's engines and burning meteors light the land
#if defined(DUSTY) && !defined(HAZY)
  { float far=smoothstep(60.0,700.0,dist); if(far>0.0){ vec3 q=up*vec3(9.0,9.0,12.0); float a=vno(q+vec3(uTime*0.02,0.0,0.0)), b=vno(q*4.3+a*2.5-vec3(0.0,uTime*0.05,0.0)), e=vno(q*17.0+b*2.0+uTime*0.04); float s=stormAt(up,(a-0.5)*0.75+(b-0.5)*0.35)*(1.0-uTe.w); if(s>0.0){ float puff=0.45+0.55*b+0.35*(e-0.5); col=mix(col,vec3(0.62,0.40,0.235)*(sunCol*max(dot(up,uSun)+0.10*(b-e),0.0)*1.15+vec3(0.02))*(0.30+1.05*puff),clamp(s*(0.62+0.9*puff),0.0,0.97)*far); } } }   // a dust storm from above
#endif
#ifdef GAS
  if(cut>60.0){ float dp=cut/${R}.0, a=vno(up*19.0+vec3(0.0,uTime*0.05,uTime*0.03)), b=1.0-abs(vno(up*52.0+a*4.0-uTime*0.06)*2.0-1.0), k=smoothstep(0.035,0.30,dp)*(0.10+1.25*a*a*b); emit(col,mix(vec3(0.75,0.10,0.012),vec3(2.1,0.80,0.15),min(k*1.3,1.0))*k*1.5); }   // the heat of the deep, shining up through the pit
  for(int i=0;i<2;i++) if(uBolt[i].w>0.004){ float d=length(up-uBolt[i].xyz); col+=vec3(0.75,0.80,1.0)*uBolt[i].w*(exp(-d*d*1500.0)*1.8+exp(-d*d*130.0)*0.4)*(0.4+1.2*vno(up*90.0))*(1.0-0.85*day); }
#endif
  if(molten>0.0){ float m1=vno(up*26.0+vec3(0.0,uTime*0.05,0.0)), m2=1.0-abs(vno(up*60.0+m1*3.0-uTime*0.08)*2.0-1.0), mh=clamp(0.25+0.55*m1+0.55*m2*m2-0.2*vno(up*170.0),0.0,1.2); emit(col,mix(vec3(0.55,0.05,0.005),vec3(2.6,0.95,0.13),mh*mh)*molten); }
  // heat: fresh craters glow with slowly flowing lava and throw firelight on the ground around them
  float hot=0.0, fireLight=0.0;
  for(int i=0;i<${NCR};i++){ float heat=uCrH[i].x; if(heat<0.004) continue; vec4 c=uCr[i];
    float t=length(up-c.xyz)/c.w; if(t>4.0) continue;
    float flow=vno(up*(3.0/c.w)+vec3(0.0,uTime*0.05,uTime*0.11))*vno(up*(11.0/c.w)-vec3(uTime*0.17,0.0,uTime*0.07));
    float floorK=smoothstep(1.0,0.45,t), wallK=smoothstep(1.2,0.85,t)*(1.0-floorK);
    float vein=smoothstep(0.10,0.26,flow);                                  // lava runs in channels across dark crust
    hot+=heat*(floorK*(0.10+1.1*vein)+wallK*0.35*vein)*(0.2+0.8*cutK);
    fireLight+=heat*exp(-t*t*0.6)*(0.75+0.25*sin(uTime*6.0+t*5.0)); }
  hot=min(hot,1.4)*(1.0-0.93*wet); fireLight*=1.0-0.6*wet; float crK=max(clamp(hot,0.0,1.0),farHot); hot*=1.0-0.65*rag*cutK; // from orbit the glow comes from the cracks between the plates, not a flat fill
  emit(col,mix(vec3(1.5,0.3,0.03),vec3(5.0,2.6,0.6),rkHot*crK)*rkHot*(0.12+1.1*crK)); col+=rkSpec*max(dot(n,uSun),0.0); // molten cracks between the plates, and glints
  emit(col,mix(vec3(1.3,0.22,0.03),vec3(2.2,1.0,0.25),clamp(hot,0.0,1.0))*hot*0.4);
  col+=alb*vec3(1.0,0.38,0.1)*min(fireLight,1.5)*0.3;                       // firelight on the ground around
  if(uWvN>0) wavesOver(col,up,water,cs);
  if(uFireOn>0.5){ // spreading fire and the char it leaves (the simulation is a coarse grid; noise bends the lookup so fronts are ragged, never square)
    vec3 wd=normalize(up+(vno4(up*40.0).xyz-0.5)*0.035+(vno4(up*600.0).xyz-0.5)*0.0035+(dist<4000.0 ? (vno4(up*9000.0).xyz-0.5)*0.0003 : vec3(0.0))); // the last is 2 km of wander: less than a pixel from further out
    vec2 fuv=vec2(atan(wd.y,wd.x)/6.2831853+0.5,asin(clamp(wd.z,-1.0,1.0))/3.14159265+0.5); const vec2 fh=vec2(0.5/256.0,0.5/128.0);
    vec2 fs=0.25*(texture(tFire,fuv+fh).rg+texture(tFire,fuv-fh).rg+texture(tFire,fuv+vec2(fh.x,-fh.y)).rg+texture(tFire,fuv+vec2(-fh.x,fh.y)).rg);
    if(fs.r+fs.g>0.004){
      // flame detail follows the camera in three fixed sizes that fade into each other (a size that changed smoothly with distance would smear into streaks)
      float fl=smoothstep(30.0,1200.0,dist)*2.0, k0=min(floor(fl),2.0), kf=smoothstep(0.2,0.8,fl-k0), fq=1000.0*pow(0.216,k0);
      float en=vno(up*300.0+3.0), cutF=0.1+0.06*en;
      float fire=clamp((fs.r-cutF)*1.25*(0.6+0.9*en),0.0,1.0), chr=clamp((fs.g-cutF*0.7)*1.15,0.0,1.0);
      col=mix(col,col*0.07,chr*0.92*(1.0-0.75*farHotK)*(1.0-0.45*water*(1.0-uCrack))*(0.7+0.3*vno(up*300.0)));
      if(fire>0.0){ vec3 fq3=up*(1.0-cut/${R}.0)*fq; float I=fire*flameI(fq3); if(kf>0.001) I=mix(I,fire*flameI(fq3*0.216),kf); // by position, so flames do not stretch down the walls of a hole
        vec3 fc=mix(vec3(0.9,0.09,0.01),vec3(1.0,0.42,0.05),smoothstep(0.12,0.5,I)); fc=mix(fc,vec3(1.0,0.82,0.3),smoothstep(0.6,1.1,I));
        col=mix(col,col*0.25,fire*0.6); col+=fc*I*(1.0-water*0.2*(1.0-uCrack)); col+=alb*vec3(1.0,0.4,0.1)*fire*0.25; } } }
  if(uBurnt.w>0.0){ float kb=smoothstep(0.05,0.45,uBurnt.w-acos(clamp(dot(up,uBurnt.xyz),-1.0,1.0))+0.25*(vno(up*9.0)-0.5)), lb=dot(col,vec3(0.3,0.5,0.2)); col=mix(col,mix(vec3(0.95,0.64,0.46)*lb*(0.45+0.9*vno(up*46.0)*vno(up*170.0)*2.0),col*vec3(0.62,0.58,0.60),water),kb*0.95); }   // where the sky has burned off: no green left, a dull sea
  // damage: scorched, glowing scars, and the cracks that open before the end
  vec4 sc=texture(tScar,uv);
  col=mix(col,col*0.12,clamp(sc.g*1.2,0.0,1.0)*(1.0-0.75*farHotK)*(1.0-water*(1.0-uCrack)));
  if(sc.b>0.01 && uCrack<0.5){ float melt=sc.b*max(smoothstep(45.0,125.0,cut),smoothstep(0.15,0.75,sc.b)*0.85*step(cut,20.0))*(0.45+0.9*vno(up*260.0+uTime*0.12)); emit(col,mix(vec3(1.6,0.22,0.02),vec3(4.2,1.7,0.3),melt)*melt*1.5); }   // the floor of a fissure
  float lava=(1.0-water)*sc.r*(0.6+0.8*vno(up*220.0+uTime*0.2))*smoothstep(150.0,900.0,dist); // the orbit-scale glow; up close the craters light themselves
  emit(col,vec3(3.2,0.8,0.12)*lava*lava*(0.03+0.3*smoothstep(0.5,0.78,vno(up*70.0+uTime*0.03)))); // from orbit: veins of lava in a dark hole, not a white disc
  if(uLvN>0) lavaOver(col,up,N,V,dist,uTime,cs);
  if(uCrack>0.001){
    // the cracks are the real break lines (see planFracture): main ones open first, the finer ones follow
    vec2 c=uN1>0 ? crackPlan(jagPlan(up)) : vec2(crackLine(up),9.0);
    float rough=0.6+0.8*vno(up*60.0), w1=(0.0035+0.013*uCrack*uCrack)*rough, w2=(0.002+0.0065*uCrack)*rough;
    float open=smoothstep(w1,w1*0.25,c.x), fine=smoothstep(w2,w2*0.25,c.y)*smoothstep(0.35,0.8,uCrack);
    float halo=smoothstep(w1*4.0,w1,c.x)*0.1;
    if(uCold>0.5){ col*=1.0-0.93*clamp(open+fine*0.8+halo*3.0,0.0,1.0); emit(col,vec3(1.1,0.16,0.02)*open*open*smoothstep(0.80,1.0,uCrack)*(0.25+0.9*vno(up*40.0+uTime*0.05))*0.55); /* a cold world opens into the dark; only right at the end does a dull red show far down */ } else col=mix(col,col*0.3,uCrack*0.6); if(uCold<0.5) emit(col,vec3(3.0,0.8,0.12)*(open+fine*0.75+halo)*uCrack*(1.2+sin(uTime*9.0+up.x*30.0)*0.3)); }
  if(!(dot(col,vec3(1.0))<1.0e4)){ col=vec3(0.0); gEm=0.0; }   // a pixel that came out as not-a-number would bloom into a star
  return col;
}`;
const FRAG = LOG_PARS_F + GROUND_GLSL + CUT_GLSL + `
varying vec2 vUv; varying vec3 vN, vP, vDir; varying float vH, vDist, vCut, vBurn; uniform vec3 uEyeUp; 
void main(){ vec3 Pp=vP+uEyeUp; if(bored(Pp) || cutOff(Pp/${R}.0)) discard; // open ground over a hole, or the other half (slice.js)
` + LOG_F + `
  vec3 N=normalize(vN); vec3 up=normalize(vP+uEyeUp);
  gl_FragColor=vec4(shadeGround(vUv,N,up,vP,vH,vDist,-normalize(vDir),vCut,vBurn),1.0); gl_FragColor.a=1.0+gEm; if(uCutG>0.0) gl_FragColor.rgb+=cutGlow(Pp/${R}.0); }`;
// uEyeUp is reused per patch as "patch centre from planet centre" so `up` is exact (set in onBeforeRender)
const material = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG });
const quick = flat(material); quick.fragmentShader = quick.fragmentShader.replace(/if\(bored\(Pp\)[^;]*;/, ''); // for patches not right under you, while the world has no holes through it: hidden ground is then not shaded at all (world.js: FLAT_V)

/* ---------- patches ---------- */
const group = new THREE.Group(); group.scale.setScalar(B.s);
const _a = new V3(), index = new THREE.BufferAttribute(patchIndex(), 1); // every patch has the same triangles, so they share one list
const P = 64; // detail textures repeat every 64 km / integer scales
class Node {
  constructor(face, level, a, b, parent) {
    this.face = face; this.level = level; this.a = a; this.b = b; this.size = 2 / (1 << level); this.parent = parent;
    this.children = null; this.mesh = null; this.queued = false; this.job = 0; // job: the number of the work under way for it in the worker
    this.dir = this.point(a + this.size / 2, b + this.size / 2, new V3());
    this.width = (R * Math.PI / 2) / (1 << level); // approximate edge length in km
    this.center = this.dir.clone().multiplyScalar(R + (E ? (cfg.gas ? heightAt(this.dir.x, this.dir.y, this.dir.z, 0.008) : groundAt(this.dir)) : 0));
  }
  point(a, b, out) { const [n, u, v] = FACES[this.face]; return out.set(n[0] + a * u[0] + b * v[0], n[1] + a * u[1] + b * v[1], n[2] + a * u[2] + b * v[2]).normalize(); }
  get order() { return { face: this.face, a: this.a, b: this.b, size: this.size, width: this.width, C: this.center.toArray(), dir: this.dir.toArray() }; }
  /** make it here and now */
  build() { this.job = 0; this.dirty = false; this.take(H.patch(this.order)); }
  /** have the worker make it. Until it comes the old ground, or the coarser patch above it, stays in view */
  ask() { const job = this.job = ++asked; this.dirty = false;
    Jobs.run('patch', this.order, p => { if (this.job === job) done.push([this, p, job]); }, () => { if (this.job === job) { this.job = 0; this.dirty = !!this.mesh; if (this.mesh && !this.queued) { this.queued = true; queue.push(this); } } }); }
  drop() { const g = this.mesh.geometry; g.setIndex(null); g.dispose(); } // the shared list must outlive it
  take(p) {
    const C = this.center, geo = new THREE.BufferGeometry(), put = (k, a, n) => geo.setAttribute(k, new THREE.BufferAttribute(a, n)); put('position', p.pos, 3); put('normal', p.nor, 3); put('uv', p.uv, 2); put('aH', p.aH, 1); put('aCut', p.aCut, 1); put('aBurn', p.aBurn, 1);
    geo.setIndex(index); geo.boundingSphere = new THREE.Sphere(new V3(), p.far + (cfg.gas ? 2400 : 0)); // a giant's clouds heave (gasfx.js)
    if (this.mesh) { this.drop(); this.mesh.geometry = geo; return; } // rebuilt after the ground changed
    const m = this.mesh = new THREE.Mesh(geo, material); m.matrixAutoUpdate = false; m.visible = false;
    const off = new V3(((C.x % P) + P) % P, ((C.y % P) + P) % P, ((C.z % P) + P) % P), up = C.clone();
    m.onBeforeRender = () => { U.uOff.value.copy(off); U.uEyeUp.value.copy(up); m.material.uniformsNeedUpdate = true; };
    group.add(m);
  }
  dispose() { this.gone = true; this.job = 0; if (this.children) { this.children.forEach(c => c.dispose()); this.children = null; } if (this.mesh) { group.remove(this.mesh); this.drop(); this.mesh = null; } }
  hide() { if (this.mesh) this.mesh.visible = false; if (this.children) this.children.forEach(c => c.hide()); }
}
let roots = [], queue = [], asked = 0, sync = false; const done = [], AHEAD = 30; // done: patches back from the worker. AHEAD: how many it is given at a time
const stats = { patches: 0, building: 0 };

const lodEye = new V3(); let whole = true;
function visit(n, eyeLen, eyeDirV) {
  const d = _a.subVectors(n.center, lodEye).length();
  // behind the horizon? (angle between patch and camera vs how far the camera can see)
  const ang = Math.acos(clamp(n.dir.dot(eyeDirV), -1, 1)), horizon = Math.acos(clamp((R - Deform.maxCut) / (eyeLen + 2), 0, 1)) + (Deform.maxCut > 1 ? Math.acos(1 - Deform.maxCut / R) : 0) + (B.cut ? 0.6 : 0.035) + (n.width * 0.8) / R;
  const hidden = n.level > 1 && ang > horizon + 0.05;
  let near = d; if (zoomed > 1.3 && d > 1e-6) { const a = Math.acos(clamp(_a.subVectors(n.center, eye).dot(_fw) / d, -1, 1)); if (a < 0.95 / zoomed + n.width * 0.8 / d) near = d / zoomed; } /* in the telescope: finer, but only what it is pointed at */
  const want = !hidden && n.level < MAX_LEVEL && near < n.width * (n.children ? SPLIT * 1.15 : SPLIT);
  if (want) {
    if (!n.children) { const h = n.size / 2; n.children = [new Node(n.face, n.level + 1, n.a, n.b, n), new Node(n.face, n.level + 1, n.a + h, n.b, n), new Node(n.face, n.level + 1, n.a, n.b + h, n), new Node(n.face, n.level + 1, n.a + h, n.b + h, n)]; }
    let ready = true;
    for (const c of n.children) if (!c.mesh) { ready = false; if (!c.queued && (sync || !c.job)) { c.queued = true; queue.push(c); } c.prio = _a.subVectors(c.center, eye).length() / c.width; }
    if (ready) { if (n.mesh) n.mesh.visible = false; for (const c of n.children) visit(c, eyeLen, eyeDirV); return; }
    for (const c of n.children) c.hide();
  } else if (n.children) { n.children.forEach(c => c.dispose()); n.children = null; }
  if (n.mesh) { n.mesh.visible = !hidden; n.mesh.material = whole && d > n.width * 1.3 ? quick : material; n.mesh.position.subVectors(n.center, eye); n.mesh.updateMatrix(); n.mesh.matrixWorldNeedsUpdate = true; if (!hidden) stats.patches++; }
}
if (cfg.gas) B.Gas = makeGas(U);
let zoomed = 1; const _fw = new V3(), _ed = new V3(), _mt = new THREE.Matrix4();
/** is the ground in view as fine as it should be? */
const ready = () => !queue.length && !Jobs.busy;
function update(budgetMs = 5) {
  U.uTime.value = state.t; U.uCrack.value = state.crack; if (!B.first) TURN.setFromMatrix4(_mt.makeRotationFromQuaternion(B.Q)); U.uFireOn.value = Fire.any ? 1 : 0;
  if (surface) return; // live tiles are drawing the ground
  group.visible = state.phase !== 'gone';
  eye.copy(worldEye); if (B.cut && B.cut.on) B.cut.seen(eye);
  if (!group.visible) return;
  stats.patches = 0; whole = !Deform.tunnels.length && !B.cut; let came = 0;
  { const t0 = performance.now(); while (done.length && (sync || came < 2 || performance.now() - t0 < 2.5)) { const [n, p, job] = done.shift(); if (n.gone || n.job !== job) continue; n.job = 0; n.take(p); came++; } } // back from the worker: in before the walk, so the next level down is asked for straight away
  lodEye.copy(eye); if (B.Gas && B.Gas.busy) { _ed.copy(eye).normalize(); lodEye.addScaledVector(_ed, -B.Gas.heightAt(_ed.x, _ed.y, _ed.z)); } /* down in a pit, the clouds under you are as near as ever */
  const el = lodEye.length(); _ed.copy(eye).divideScalar(el); zoomed = state.zoom; if (zoomed > 1.3) B.inw(state.look, _fw);
  for (const r of roots) visit(r, el, _ed);
  // the most urgent missing patches first: from the worker if there is one, or here, within the time budget
  queue = queue.filter(n => !n.gone && (!n.parent || (n.parent.children && n.parent.children.includes(n))) && (!n.mesh || n.dirty));
  queue.sort((p, q) => p.prio - q.prio);
  const t0 = performance.now(); let built = 0;
  if (Jobs.on && !sync) {
    for (let i = 0; i < queue.length && flying() < AHEAD;) { const n = queue[i]; if (n.job) { i++; continue; } queue.splice(i, 1); n.queued = false; n.ask(); fly.add(n); } // one already on its way is asked for again once it is back
  } else { while (queue.length && (performance.now() - t0 < budgetMs || built < 1)) { const n = queue.shift(); n.queued = false; n.build(); built++; } }
  stats.building = queue.length + flying();
  return built + came;
}
const fly = new Set(), flying = () => { for (const n of fly) if (!n.job) fly.delete(n); return fly.size; };
/** build everything needed for the current view right now (used at start and by tests) */
function settle(maxPasses = 300) { sync = true; for (const n of fly) if (n.job && n.mesh && !n.gone && !n.queued) { n.dirty = true; n.queued = true; queue.push(n); } try { for (let i = 0; i < maxPasses; i++) if (!update(1e9)) break; } finally { sync = false; } }

/** the ground changed within `ang` radians of `dir` (a new crater): rebuild the patches that cover it */
function invalidate(dir, ang) {
  const walk = n => {
    if (Math.acos(clamp(n.dir.dot(dir), -1, 1)) > ang + (n.level ? (n.width * 0.75) / R : 1.0)) return;
    if (n.mesh && !n.dirty) { n.dirty = true; n.prio = _a.subVectors(n.center, eye).length() / n.width; if (!n.queued) { n.queued = true; queue.push(n); } }
    if (n.children) n.children.forEach(walk);
  };
  roots.forEach(walk);
}
/* a hole clean through the planet: the terrain is opened at both ends (see uTun) and a tube of rock joins them */
const tubes = new THREE.Group(); group.add(tubes);
const tubeMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSun: U.uSun, uTime: U.uTime, uHeat: { value: 1 }, uPurple: { value: 0 }, uReach: { value: 1e9 }, uAx: { value: new V3() }, tGround: { value: null }, tNz },
  vertexShader: LOG_PARS_V + `varying vec3 vPl, vN; void main(){ vPl=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `uniform vec3 uSun; uniform vec3 uAx; uniform float uTime, uHeat, uPurple, uReach; uniform highp sampler2DArray tGround; varying vec3 vPl, vN;
` + NOISE_GLSL + `
void main(){ float ahead=uReach-dot(vPl,uAx); if(ahead<0.0) discard; ` + LOG_F + ` float depth=1.0-length(vPl)/${R}.0; vec3 n=-normalize(vN)*(gl_FrontFacing?-1.0:1.0);
  vec3 w=pow(abs(normalize(vN)),vec3(4.0)); w/=w.x+w.y+w.z; vec3 q=vPl/900.0; float tx=texture(tGround,vec3(q.yz,4.0)).a*w.x+texture(tGround,vec3(q.zx,4.0)).a*w.y+texture(tGround,vec3(q.xy,4.0)).a*w.z;
  float wob=vno(vPl*0.0016)*9.0+vno(vPl*0.005)*4.0, band=0.5+0.5*sin(depth*${R}.0*0.006+wob+tx*4.0); vec3 rock=mix(vec3(0.20,0.15,0.11),vec3(0.075,0.062,0.058),band)*(0.5+1.1*tx);
  float molten=smoothstep(0.36,0.46,depth); rock=mix(rock,vec3(0.055,0.022,0.014),molten); // past the crust the walls are melt
  vec3 col=rock*(max(dot(n,uSun),0.0)*1.6+0.2); { float m1=vno(vPl*0.0022+uTime*0.12), m2=1.0-abs(vno(vPl*0.006+m1*3.0-uTime*0.1)*2.0-1.0), mh=clamp(0.2+0.6*m1+0.6*m2*m2-0.3*tx,0.0,1.2); col+=mix(vec3(0.55,0.05,0.005),vec3(2.8,1.0,0.14),mh*mh)*molten; }
  col+=vec3(2.6,0.5,5.2)*uPurple*(exp(-ahead/500.0)*step(uReach,1e8)*2.0+0.35*smoothstep(0.35,0.75,vno(vPl*0.008+uTime*0.4)));   // the drill's own glow, brightest where it is cutting
  col+=mix(vec3(1.6,0.42,0.06),vec3(1.1,0.22,1.7),clamp(uPurple*1.5,0.0,1.0))*uHeat*(0.05+0.6*smoothstep(0.45,0.8,vno(vPl*0.006+vec3(0.0,0.0,uTime*0.15))))*(0.3+0.7*tx);   // fresh walls glow, in flowing streaks
  gl_FragColor=vec4(col,1.0); }` });
/* the tube's own shape: a rough, broken wall, from ground to ground (or to the core), built round the line it was cut along */
const AROUND = 56, ALONG = 44, _q0 = new V3(), _p0 = new V3();
function shape(m) {
  const c = m.userData.c, ax = new V3(c.x, c.y, c.z), o = new V3(c.ox || 0, c.oy || 0, c.oz || 0), e1 = new V3(ax.y, -ax.x, 0.1).cross(ax).normalize(), e2 = new V3().crossVectors(ax, e1), pos = m.geometry.attributes.position.array, core = c.core || 0;
  /* where the wall meets the ground: walk in along it from outside until the point is under the surface, then close in on the spot */
  const under = (q, s) => { _p0.copy(q).addScaledVector(ax, s); const l = _p0.length(); _p0.divideScalar(l); return l <= R + clamp(heightAt(_p0.x, _p0.y, _p0.z, c.rho * 0.1), -R * 0.97, 80); };
  const end = (q, sign) => { const top = Math.sqrt(Math.max(1, (R + 60) ** 2 - q.lengthSq())), ST = 26; let a = top, b = 0; for (let i = 1; i <= ST; i++) { const s = top * (1 - i / ST); if (under(q, sign * s)) { b = s; break; } a = s; } for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (under(q, sign * m)) b = m; else a = m; } return sign * Math.max(1, b - (c.drill ? 0 : c.rho * 0.05)); };
  for (let a = 0; a <= AROUND; a++) { const th = a / AROUND * Math.PI * 2, C = Math.cos(th), S = Math.sin(th); _q0.copy(o).addScaledVector(e1, C * c.rho).addScaledVector(e2, S * c.rho); const s0 = end(_q0, -1), s1 = core ? -Math.sqrt(Math.max(0, core * core - _q0.lengthSq())) + 30 : end(_q0, 1);
    for (let b = 0; b <= ALONG; b++) { const s = s0 + (s1 - s0) * b / ALONG, f = 2.1 / c.rho; _p0.copy(_q0).addScaledVector(ax, s); const n = vnoise(_p0.x * f + 5, _p0.y * f, _p0.z * f) * 0.7 + vnoise(_p0.x * f * 2.7, _p0.y * f * 2.7 + 9, _p0.z * f * 2.7) * 0.3, g = c.rho * 0.42 * n; _p0.addScaledVector(e1, C * g).addScaledVector(e2, S * g); const k = (a * (ALONG + 1) + b) * 3; pos[k] = _p0.x; pos[k + 1] = _p0.y; pos[k + 2] = _p0.z; } }
  m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); c.ver = Deform.version;
}
let nextTun = 0, checkT = 0; const slots = new Array(NT).fill(null);
function addTunnel(c) {
  const i = nextTun++ % NT; if (slots[i]) { const old = slots[i]; Deform.tunnels = Deform.tunnels.filter(q => q !== old.userData.c); [old, old.userData.cap].forEach(q => { if (q) { tubes.remove(q); q.geometry.dispose(); } }); } // the oldest hole closes to make room
  const idx = []; for (let a = 0; a < AROUND; a++) for (let b = 0; b < ALONG; b++) { const p = a * (ALONG + 1) + b, q = p + ALONG + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((AROUND + 1) * (ALONG + 1) * 3), 3)); g.setIndex(idx);
  const mat = tubeMat.clone(); Object.assign(mat.uniforms, { uSun: U.uSun, uTime: U.uTime, tGround: U.tGround, tNz }); mat.uniforms.uAx.value.set(c.x, c.y, c.z);
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.c = c; slots[i] = m; tubes.add(m); shape(m);
  U.uTun.value[i].set(c.x, c.y, c.z, c.rho); U.uTunO.value[i].set(c.ox || 0, c.oy || 0, c.oz || 0, c.drill ? c.s1 : 1e9); c.slot = i;
  if (c.drill) return m;
  const d = new V3(c.x, c.y, c.z); Deform.add(d.clone().negate(), c.rho * 1.5, c.rho * 0.5, c.t0); // the far mouth breaks out in a crater
  invalidate(d, (c.r * 2.7) / R); invalidate(d.negate(), (c.rho * 4) / R); return m;
}
/** a patch of the core, seen at the bottom of a shaft that stops there. mat: the core's own material (core.js) */
function capTunnel(m, mat) {
  const c = m.userData.c, ax = new V3(c.x, c.y, c.z), o = new V3(c.ox, c.oy, c.oz), e1 = new V3(ax.y, -ax.x, 0.1).cross(ax).normalize(), e2 = new V3().crossVectors(ax, e1), pos = [], idx = [], K = 14, A = 40;
  for (let r = 0; r <= K; r++) for (let a = 0; a <= A; a++) { const w = r / K * c.rho * 1.6, th = a / A * 6.2832; _q0.copy(o).addScaledVector(e1, Math.cos(th) * w).addScaledVector(e2, Math.sin(th) * w); const l = _q0.length(); if (l > c.core * 0.999) _q0.multiplyScalar(c.core * 0.999 / l); _q0.addScaledVector(ax, -Math.sqrt(Math.max(0, c.core * c.core - _q0.lengthSq()))); pos.push(_q0.x / c.core, _q0.y / c.core, _q0.z / c.core); }
  for (let r = 0; r < K; r++) for (let a = 0; a < A; a++) { const p = r * (A + 1) + a, q = p + A + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.slice(), 3)); g.setIndex(idx); const cap = new THREE.Mesh(g, mat); cap.scale.setScalar(c.core); cap.frustumCulled = false; m.userData.cap = cap; tubes.add(cap);
}
/** how far along its line a shaft has got so far (while it is being drilled) */
function reachTunnel(m, s) { const c = m.userData.c; if (slots[c.slot] !== m) return; U.uTunO.value[c.slot].w = s; m.material.uniforms.uReach.value = s; if (m.userData.cap) m.userData.cap.visible = s >= c.s1; }
/** set which craters glow (called every frame by the game) */
function setHeat(craters, now) {
  tubes.position.copy(eye).negate(); for (const m of slots) if (m) { const c = m.userData.c, u = m.material.uniforms; u.uHeat.value = Math.max(0.2, Deform.heat(c, now), state.phase === 'alive' ? 0 : 1.8); u.uPurple.value = c.drill ? Math.exp(-(now - c.t0) / 5) : 0; }
  if (now - checkT > 0.12 || now < checkT) { checkT = now; const m = slots.find(m => m && m.userData.c.ver !== Deform.version); if (m) shape(m); } // the ground at a mouth has moved: the tube follows it
  const hot = craters.map(c => ({ c, h: Deform.heat(c, now) })).filter(o => o.h > 0.004).sort((p, q) => q.h * q.c.r - p.h * p.c.r).slice(0, NCR);
  for (let i = 0; i < NCR; i++) { const o = hot[i]; if (o) { U.uCr.value[i].set(o.c.x, o.c.y, o.c.z, o.c.a); U.uCrH.value[i].x = o.h; } else U.uCrH.value[i].x = 0; }
}
/** put the planet back as it was */
/** let a shaft close behind the drill */
function closeTunnel(m) { const c = m.userData.c; if (slots[c.slot] !== m) return; slots[c.slot] = null; Deform.tunnels = Deform.tunnels.filter(q => q !== c); for (const q of [m, m.userData.cap]) if (q) { tubes.remove(q); q.geometry.dispose(); } U.uTun.value[c.slot].set(0, 0, 0, 0); U.uTunO.value[c.slot].set(0, 0, 0, 1e9); }
function restore() { if (B.Gas) B.Gas.clear(); Fire.reset(); B.Waves.clear(); B.Lava.clear(); B.Sea.clear(); Deform.clear(); tubes.children.forEach(m => m.geometry.dispose()); tubes.clear(); slots.fill(null); nextTun = 0; U.uTun.value.forEach(v => v.set(0, 0, 0, 0)); U.uTunO.value.forEach(v => v.set(0, 0, 0, 1e9)); resetScars(); roots.forEach(r => r.dispose()); queue = []; roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null)); roots.forEach(r => r.build()); setHeat([], 0); }

/* ---------- damage ---------- */
/** molten (blue channel): this is a fissure, open to the melt below */
function scarAt(dir, radiusKm, heat = 1, scorch = 1, molten = 0) { if (cfg.gas && state.phase !== 'cracking') return; // cloud does not char
  const u = (Math.atan2(dir.y, dir.x) / (2 * Math.PI) + 0.5) * scar.width, v = (0.5 - Math.asin(clamp(dir.z, -1, 1)) / Math.PI) * scar.height;
  const ry = (radiusKm / (Math.PI * R)) * scar.height, rx = ry / Math.max(0.15, Math.sqrt(1 - dir.z * dir.z));
  scarCtx.globalCompositeOperation = 'lighter';
  for (const dx of [-scar.width, 0, scar.width]) {
    scarCtx.save(); scarCtx.translate(u + dx, v); scarCtx.scale(rx / ry, 1);
    const g = scarCtx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, `rgba(${255 * heat | 0},${255 * scorch | 0},${255 * molten | 0},1)`); g.addColorStop(0.6, `rgba(${200 * heat | 0},${220 * scorch | 0},${190 * molten | 0},0.6)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    scarCtx.fillStyle = g; scarCtx.beginPath(); scarCtx.arc(0, 0, ry, 0, 7); scarCtx.fill(); scarCtx.restore();
  }
  U.tScar.value.needsUpdate = true;
}
let coolAcc = 0;
function coolScars(dt) { // heat (red) fades, scorch (green) stays
  coolAcc += dt; if (coolAcc < 0.5) return; coolAcc = 0;
  scarCtx.globalCompositeOperation = 'multiply'; scarCtx.fillStyle = 'rgb(232,255,246)'; scarCtx.fillRect(0, 0, scar.width, scar.height); U.tScar.value.needsUpdate = true;
}
function resetScars() { scarCtx.globalCompositeOperation = 'source-over'; scarCtx.fillStyle = '#000'; scarCtx.fillRect(0, 0, scar.width, scar.height); U.tScar.value.needsUpdate = true; }

/** the maps of a world without seas (cfg.maps; the Moon's if there are none given); the ground and rock atlases are the Earth's (cfg.share) */
async function initMoon(onProgress, renderer) {
  if (cfg.gas) { let t = null; if (!cfg.maps.painted) { t = await new THREE.TextureLoader().loadAsync(cfg.maps.color); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; } const black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true; U.tDay.value = t ? squash(renderer, t, cfg.maps.key) : B.paint(renderer).day; U.tNight.value = U.tWater.value = U.tCity.value = U.tCloudMap.value = black; U.tGround.value = cfg.share().U.tGround.value; setMap(new Uint8Array(2), 1, 1); if (cfg.rings) await makeRings(); resetScars(); Fire.init(() => true); roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null)); roots.forEach(r => r.build()); onProgress(); return; }
  const M = cfg.maps || { color: 'assets/moon_color.webp', elev: 'assets/moon_elev.png', key: 'moon' };
  const L = new THREE.TextureLoader(), P = M.painted ? B.paint(renderer) : null, [day, im] = P ? [P.day, null] : await Promise.all([L.loadAsync(M.color), loadImage(M.elev)]); day.wrapS = THREE.RepeatWrapping; day.anisotropy = 8;
  const black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true; U.tDay.value = P ? day : squash(renderer, day, M.key); U.tNight.value = U.tWater.value = U.tCity.value = black; U.tCloudMap.value = cfg.share().U.tCloudMap.value; U.tGround.value = cfg.share().U.tGround.value; if (cfg.air && cfg.air.shell) { const c = await L.loadAsync(cfg.air.shell.map); c.wrapS = THREE.RepeatWrapping; cfg.air.shell.tex = c; }
  if (P) setMap(P.elev, P.w, P.h); else { const px = imagePixels(im), e = new Uint16Array(im.naturalWidth * im.naturalHeight); for (let i = 0; i < e.length; i++) e[i] = px[i * 4] * 256 + px[i * 4 + 1]; setMap(e, im.naturalWidth, im.naturalHeight); }
  resetScars(); Fire.init(() => true); roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null)); roots.forEach(r => r.build()); onProgress();
}
/* rings: a flat sheet round the equator, lit through and through, dark where the planet's shadow falls. Close up it breaks into grains */
let extra = null;
async function makeRings() { const r = cfg.rings, t = await new THREE.TextureLoader().loadAsync(r.map); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.tRing.value = t; const g = new THREE.RingGeometry(r.r0 * R, r.r1 * R, 180, 12);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { tRing: U.tRing, uSun: U.uSun, uEyeL: { value: worldEye }, tNz, uLpP: Lamp.U.uLpP, uLpC: Lamp.U.uLpC }, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: LOG_PARS_V + `varying vec3 vP, vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; ` + LOG_V + `}`,
    fragmentShader: LOG_PARS_F + NOISE_GLSL + `uniform sampler2D tRing; uniform vec3 uSun, uEyeL; uniform vec4 uLpP[3]; uniform vec3 uLpC[3]; varying vec3 vP, vW; void main(){ ` + LOG_F + ` float r=length(vP.xy)/${R}.0, x=(r-${r.r0.toFixed(4)})/${(r.r1 - r.r0).toFixed(4)}; vec4 c=texture2D(tRing,vec2(x,0.5)); float d=length(vP-uEyeL); c.a*=smoothstep(1.2,9.0,d); float fine=1.0-smoothstep(300.0,6000.0,d); if(fine>0.0) c.a*=mix(1.0,0.45+1.1*vno(vec3(r*9000.0,0.0,0.0))*(0.88+0.24*vno(vec3(vP.xy*0.09,2.0))),fine);
      vec3 p=vP/${R}.0; float b=dot(p,uSun), sh=b<0.0 ? smoothstep(0.985,1.01,length(p-uSun*b)) : 1.0; float same=step(0.0,uEyeL.z*uSun.z), mu=dot(normalize(vP-uEyeL),uSun); vec3 k=pow(c.rgb*1.5,vec3(1.6)); gl_FragColor=vec4(k*(same>0.5 ? 1.15 : 0.55+0.5*(1.0-c.a))*(1.0+0.9*pow(max(mu,0.0),8.0))*(sh*0.985+0.015),clamp(c.a,0.0,1.0)*(1.0-0.0*sh)); if(uLpC[2].b>0.0){ vec3 q=uLpP[2].xyz-vW; vec3 F=uLpC[2]/(dot(q,q)+uLpP[2].w); gl_FragColor.rgb+=k*F/max(1.0,max(F.r,F.b)/1.6)*0.9; } }` }));
  m.frustumCulled = false; m.renderOrder = 4; extra = new THREE.Group(); extra.add(m); m.onBeforeRender = () => {}; extra.userData.place = () => { m.position.copy(worldEye).negate(); }; }
async function init(onProgress, renderer) {
  if (cfg.airless) return initMoon(onProgress, renderer);
  const L = new THREE.TextureLoader(), tex = async (url, srgb) => { const t = await L.loadAsync(url); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; onProgress(); return t; };
  tex('assets/nyc.jpg').then(t => { t.wrapS = THREE.ClampToEdgeWrapping; U.tCity.value = squash(renderer, t, 'city'); });
  const [day, night, water, cloud, elevIm, groundIm] = await Promise.all([tex('assets/earth_day.jpg'), tex('assets/earth_night.webp'), tex('assets/earth_water.webp'), tex('assets/earth_clouds.webp'),
    loadImage('assets/earth_elev.png').then(i => (onProgress(), i)), loadImage('assets/ground.webp').then(i => (onProgress(), i))]);
  cloud.generateMipmaps = false; cloud.minFilter = THREE.LinearFilter;
  const sky = squash(renderer, cloud, 'clouds'); U.tDay.value = squash(renderer, day, 'day'); U.tNight.value = squash(renderer, night, 'night'); U.tWater.value = squash(renderer, water, 'water'); U.tCloudMap.value = sky;
  { const px = imagePixels(elevIm), e = new Uint8Array(elevIm.naturalWidth * elevIm.naturalHeight); for (let i = 0; i < e.length; i++) e[i] = px[i * 4]; setMap(e, elevIm.naturalWidth, elevIm.naturalHeight); }
  const gp = imagePixels(groundIm), layers = groundIm.naturalHeight / groundIm.naturalWidth, gs = groundIm.naturalWidth;
  const ga = new THREE.DataArrayTexture(new Uint8Array(gp.buffer), gs, gs, layers); ga.format = THREE.RGBAFormat; ga.wrapS = ga.wrapT = THREE.RepeatWrapping;
  ga.minFilter = THREE.LinearMipmapLinearFilter; ga.magFilter = THREE.LinearFilter; ga.generateMipmaps = true; ga.anisotropy = 4; ga.needsUpdate = true; U.tGround.value = ga;
  resetScars(); Fire.init((x, y, z) => elevAt(x, y, z) > 0.003);
  roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null)); roots.forEach(r => r.build());
  return { cloud: sky };
}
/** water over the ground, up to this height (own units): every patch is remade, the nearest first */
let seaAt = -1e4; function setSea(v) { seaAt = v; H.setSea(v); Jobs.sea(v); invalidate(worldEye.clone().normalize(), 4); }
/** new maps for the same body (exo.js). Rebuild it afterwards */
function remake(renderer) { const P = B.paint(renderer); U.tDay.value = P.day; if (!cfg.gas) { setMap(P.elev, P.w, P.h); api.levels = null; } }
const api = { remake, setSea, get sea() { return seaAt; }, natural: H.natural, init, ready, get extra() { return extra; }, Jobs, bed: H.bed, sampleGround, isSea, heightAt, setSurface, groundAt, altitude, U, quick, GROUND_GLSL, group, stats, update, settle, invalidate, addTunnel, capTunnel, reachTunnel, closeTunnel, setHeat, blackout, lamps, restore, scarAt, coolScars, resetScars }; return api;
}
