/* The sun, at its true size (695,700 km) and distance. Every pixel works out for itself where its line of sight meets
   the ball, so the edge and the ground are smooth from any height, from the Earth down to 600 km over the surface.
   What it shows, large to small:
     from afar   a mottled face of fine threads that follow the magnetic field, a bright network, sunspots with bright
                 ground round them
     low down    granules: the tops of boiling cells about 1,300 km across, with real depth (marched, not modelled),
                 forming and dissolving
     at the rim  a forest of fine jets (spicules), marched through as a volume, and the corona
     above it    magnetic loops and prominences: bundles of glowing threads rooted at the sunspots, and now and then a
                 flare
   Nothing scrolls: patterns dissolve from one placement to the next. The patterns are baked by tools/make_sun.py.
   Lengths in here are in thousands of km (Mm).
   Seen from far away it is drawn about nine times larger than life, like every world in the sky, easing to its true
   size as you near it (worlds.js: sunView). */
import { SUN_PLAIN } from '../engine/settings.js';
import * as THREE from 'three';
import {
  MOBILE,
  V3,
  eye,
  sunPos,
  sunDir,
  state,
  rand,
  clamp,
  sstep,
  llToDir,
  LOG_PARS_V,
  LOG_V,
  LOG_PARS_F,
  LOG_F,
  GLOW,
  SUN_KM,
  swap,
  V4,
} from '../engine/world.js';
import { sunView, SUN } from '../worlds/worlds.js';
import * as Lobes from './lobes.js';

const PLAIN = SUN_PLAIN; /* the close-up of the surface as it was up to v79 */

const RM = SUN_KM / 1000,
  SH = 13; // radius; how high the jets reach
export const group = new THREE.Group();

/* sunspots: pairs of opposite pole, and single ones. [latitude, longitude, size] */
const PAIRS = [
  [17, 20, 19],
  [-14, 62, 24],
  [22, 118, 17],
  [-19, -48, 22],
  [13, -112, 20],
  [-11, 172, 18],
];

const SPOTS = [];
for (const [la, lo, r] of PAIRS) SPOTS.push([la, lo, r], [la + (la > 0 ? 2.6 : -2.6), lo - 7.5, r * 0.72]);
for (const s of SPOTS) s[2] *= 1.45;

for (const q of [
  [-24, 8, 9],
  [9, 88, 10],
  [-8, -84, 11],
  [25, -150, 9],
])
  SPOTS.push(q);

const NS = SPOTS.length,
  spots = SPOTS.map(([la, lo, r]) => {
    const d = llToDir(la, lo).multiplyScalar(RM);
    return new THREE.Vector4(d.x, d.y, d.z, r);
  });

const flare = { v: new THREE.Vector4(0, 0, 1, 0), pair: 0, t: 0, next: 9, big: 1 };
const NW = 14; // dents and waves at once

const U = {
  tS: { value: null },
  uO: { value: new V3(0, 0, RM * 4) },
  uC: { value: 1 },
  uQ: { value: 1 },
  uFw: { value: new V3() },
  uFC: { value: 1 },
  uPx: { value: 0.001 },
  uT: { value: 0 },
  uPh: { value: 0 },
  uPg: { value: 0 },
  uGain: { value: 4.5 },
  uNear: { value: 0 },
  uSpot: { value: spots },
  uFl: { value: flare.v },
  uWd: { value: Array.from({ length: NW }, () => V4()) },
  uWe: { value: Array.from({ length: NW }, () => new THREE.Vector4(99, 0, 0, 0)) },
  uDef: { value: V4() },
  tH: { value: null },
  uBack: { value: new THREE.Vector4(0, 0, 1, -2) },
  uFade: { value: 1 },
  uStar: { value: new V3(1, 1, 1) },
  uOld: { value: 0 },
  uPale: { value: 0 },
  uCor: { value: 1 },
  uCalm: { value: 1 },
  ...Lobes.U,
}; // uWd: wounds, place and size; uWe: age, strength, how open. uOld: 1 a red giant, uPale: 1 falling in on itself (star.js)

const HEAD = `
${Lobes.HEAD} uniform sampler2D tS;
uniform vec3 uO, uFw;
uniform float uC, uQ, uFC, uPx, uT, uPh, uPg, uGain, uNear;
uniform vec4 uSpot[${NS}], uFl, uWd[${NW}], uWe[${NW}], uDef;
uniform vec3 uStar;
uniform float uOld, uPale, uCor, uCalm;
varying vec3 vD;
const float RM=${RM.toFixed(4)};
vec3 wts(vec3 n){ vec3 w=pow(abs(n),vec3(7.0)); return w/(w.x+w.y+w.z); }
vec3 tri(vec3 q, vec3 w, vec3 dx, vec3 dy){
  vec3 c=vec3(0.0);
  if(w.x>0.015) c+=textureGrad(tS,q.yz,dx.yz,dy.yz).rgb*w.x;
  if(w.y>0.015) c+=textureGrad(tS,q.zx+0.37,dx.zx,dy.zx).rgb*w.y;
  if(w.z>0.015) c+=textureGrad(tS,q.xy+0.71,dx.xy,dy.xy).rgb*w.z;
  return c;
}
/* v95: the same for things that hang in the air, where what one pixel covers is as wide as it is high. One plain sample, a little blurred; asked for as
   a stretch along both axes at once, as before, the card took up to eight samples in a slanting line */
vec3 triE(vec3 q, vec3 w, float g){
  float l=log2(max(g,1e-7)*float(textureSize(tS,0).x))-0.5;
  vec3 c=vec3(0.0);
  if(w.x>0.015) c+=textureLod(tS,q.yz,l).rgb*w.x;
  if(w.y>0.015) c+=textureLod(tS,q.zx+0.37,l).rgb*w.y;
  if(w.z>0.015) c+=textureLod(tS,q.xy+0.71,l).rgb*w.z;
  return c;
}
float zlog(float w){ return clamp(log2(1.0+max(w,1e-6))*uFC*0.5,0.0,1.0); }
vec3 fireC(float h){ vec3 c=mix(vec3(0.10,0.008,0.001),vec3(0.62,0.10,0.010),smoothstep(0.0,0.30,h)); c=mix(c,vec3(1.0,0.36,0.045),smoothstep(0.24,0.56,h)); c=mix(c,vec3(1.0,0.68,0.22),smoothstep(0.52,0.86,h)); return mix(c,vec3(1.0,0.93,0.72),smoothstep(0.84,1.35,h)); }\n`;

/* its shape. It is a thick fluid, so a blow leaves a pit with a raised lip that slowly fills, overshoots in a column
   and settles, and rings of real waves run out over the surface. uWe.w: how deep a pit is now (less than nothing: it
   stands up), uDef: how far anything reaches out (0: a plain ball), the true uO.uO-RM.RM, how unruly it is, how far
   in. heightAt() below is the same sum */
const SHAPE = `
float gW=0.0;
float hS(vec3 u){
  vec3 P=u*RM;
  float h=0.0;
  gW=0.0;
  for(int i=0;i<${NW};i++){
    vec4 e=uWe[i];
    if(e.x>40.0) break; // those at work come first (step)
    float d=length(P-uWd[i].xyz), r=uWd[i].w, k=d/r;
    if(e.w!=0.0 && k<3.0){
      vec3 q=P*(6.0/r);
      k*=1.0+0.07*sin(q.x+sin(q.y*1.3)*1.4)+0.05*sin(q.z*1.9+q.y);
      float k2=k*k;
      h+=e.w>0.0 ? e.w*(0.32*exp(-(k-1.22)*(k-1.22)*9.0)-exp(-k2*k2)) : -e.w*exp(-k2*1.7);
    }
  if(e.y>0.0 && e.x>0.0){
    float x=d-e.x*78.0-r*0.5;
    if(abs(x)<300.0) gW+=e.y*30.0*sin(x*0.062)*exp(-x*x/15000.0)*exp(-e.x*0.11)*min(e.x*1.4,1.0);
  }
  }
  if(uDef.z>0.0){
    vec3 a=u*5.0;
    h+=uDef.z*(sin(a.x+uT*0.61+sin(a.y*1.7+uT*0.43)*1.3)*sin(a.z*1.2-uT*0.52+a.y)+0.45*sin(a.y*2.9+uT*1.05)*sin(a.x*2.6-a.z*2.3+uT*0.83));
  }
  ${Lobes.GLSL}
  return max(h+gW,-uDef.w); }\n`;

/* Working that sum out for every step of every line of sight is far too much for a phone, so once a frame it is worked
   out once for each spot of the whole surface and kept in a picture (bake, below); the surface's shader only looks it
   up. The ball is unfolded on to a square as an octahedron; the rim of the picture carries what lies over the fold */
const HN = MOBILE ? 640 : 1024,
  PAD = 2,
  HK = ((HN - 2 * PAD) / HN).toFixed(6);
const LOOKUP = `uniform highp sampler2D tH; float gW=0.0; float hS(vec3 u){ vec3 a=abs(u); vec2 p=u.xy/(a.x+a.y+a.z); if(u.z<0.0) p=(1.0-abs(p.yx))*vec2(p.x>=0.0 ? 1.0 : -1.0,p.y>=0.0 ? 1.0 : -1.0); vec2 h=textureLod(tH,p*${((0.5 * (HN - 2 * PAD)) / HN).toFixed(6)}+0.5,0.0).rg; gW=h.g; return h.r; }\n`;

const DENTED = `
if(uDef.x>0.0){
  float Ro=RM+uDef.x, c0=uDef.y-(Ro*Ro-RM*RM), dd=b*b-c0;
  if(dd<0.0 || (c0>0.0 && b>0.0)) discard;
  float sq=sqrt(dd), t1=-b+sq, f=1.0;
  bool there=false;
  t=c0>0.0 ? c0/(-b+sq) : 0.0;
  for(int i=0;i<${MOBILE ? 32 : 44};i++){
    if(!there){
      vec3 q=uO+rd*t;
      float l=length(q);
      f=l-RM-hS(q/l);
      there=abs(f)<0.002+t*uPx*0.25 || t>=t1;
      if(!there) t=min(t+f*0.75,t1);
    }
  }
  if(t>=t1 && f>0.05) discard;
  p=uO+rd*t;
  vec3 u=normalize(p);
  w=wts(u);
  float e=max(${((4372 / 2 / HN) * 1.1).toFixed(2)},t*uPx*1.5)/RM;
  vec3 a=normalize(cross(u,abs(u.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), c=cross(u,a);
  float h0=hS(u), wv=gW, hx=(hS(normalize(u+a*e))-h0)/(e*RM), hy=(hS(normalize(u+c*e))-h0)/(e*RM);
  n=normalize(u-a*hx-c*hy);
  mu=max(dot(n,-rd),0.0);
  lift=h0-wv;
  steep=1.0-dot(n,u);
  p=mix(u*RM,p,0.6);
  } else if(disc<0.0 || b>0.0) discard;`;

const VERT = `varying vec3 vD; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vD=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

/** the surface. For two stars at once (pair.js) the ball is swapped for another shape: find works out where the line
    of sight meets it, more adds to the heat */
const skinOf = (uni, pre = '', find = '', more = '') =>
  new THREE.ShaderMaterial({
    uniforms: uni,
    side: THREE.BackSide,
    vertexShader: VERT,
    fragmentShader:
      HEAD +
      (find ? '' : LOOKUP) +
      pre +
      `
/* the way the plasma streams just here: slow wide swirls with smaller ones in them, always changing */
vec3 flow(vec3 u){
  float T=uT;
  vec3 a=vec3(cos(u.y*8.0+sin(u.z*6.0+T*0.09)*2.0),cos(u.z*9.0+sin(u.x*7.0-T*0.08)*2.0),cos(u.x*8.5+sin(u.y*6.5+T*0.10)*2.0)), b=vec3(cos(u.z*25.0+sin(u.x*19.0-T*0.21)*1.7),cos(u.x*27.0+sin(u.y*21.0+T*0.19)*1.7),cos(u.y*24.0+sin(u.z*20.0+T*0.23)*1.7));
  return cross(u,a)*0.75+cross(u,b)*0.65;
}
vec3 gFl=vec3(0.0);
/* a pattern carried along by it: two copies half a turn apart, each fading out before it is stretched too far and starting afresh somewhere else, so it never stands still, slides as one or repeats */
vec3 carried(vec3 p, float size, float cyc, float far_, float off, vec3 w, vec3 dx, vec3 dy){
  float x=uT/cyc+off, k=floor(x), f=x-k, y=x+0.5, k2=floor(y), f2=y-k2;
  float m=abs(f*2.0-1.0);
  m=smoothstep(0.08,0.92,m);
  vec3 a=vec3(0.0), b=vec3(0.0);
  if(m<1.0) a=tri((p-gFl*far_*(f-0.5))/size+vec3(0.31,0.57,0.83)*mod(k,16.0),w,dx/size,dy/size);
  if(m>0.0) b=tri((p-gFl*far_*(f2-0.5))/size+vec3(0.73,0.19,0.41)*mod(k2,16.0)+0.5,w,dx/size,dy/size);
  vec3 c=mix(a,b,m);
  return (c-0.5)/sqrt(m*m+(1.0-m)*(1.0-m))*0.96+0.5;
}
/* granules at a point: two placements of the pattern, one dissolving into the other, each cell in its own time */
float gran(vec3 p, vec3 w, vec3 dx, vec3 dy){
  float k=floor(uPg), f=uPg-k;
  float a=tri((p-gFl*3.2*f)/22.0+vec3(0.37,0.11,0.73)*mod(k,16.0),w,dx/22.0,dy/22.0).r, b=tri((p-gFl*3.2*(f-1.0))/22.0+vec3(0.37,0.11,0.73)*mod(k+1.0,16.0),w,dx/22.0,dy/22.0).r;
  float m=smoothstep(0.12,0.88,f+(b-a)*0.45*f*(1.0-f)*4.0*0.5);
  return max(a*(1.0-smoothstep(0.45,1.0,m)),b*smoothstep(0.0,0.55,m));
}
void main(){
  float lift=0.0, steep=0.0;
  ${find ? find : `vec3 rd=normalize(vD); float b=dot(uO,rd), disc=b*b-uC, t=uC/(-b+sqrt(max(disc,0.0))); vec3 p=uO+rd*t, n=normalize(p), w=wts(n); float mu=max(dot(n,-rd),0.0); ${DENTED} float pale=uPale; vec3 tint=uStar;`}
  float px=t*uPx;
  vec3 e1=normalize(cross(n,abs(n.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), e2=cross(n,e1), vt=-rd+n*dot(rd,n);
  float vl=length(vt);
  vec3 g1=vl>1e-3 ? vt/vl : e1, g2=cross(n,g1);
  vec3 dx=g1*px/max(mu,0.12), dy=g2*px;     // how much ground one pixel covers
  float low=1.0-smoothstep(0.10,0.75,px/max(mu,0.35));
  // the magnetic field: spots, and how disturbed the ground is
  float um=0.0, pen=0.0, act=0.0, fil=0.0;
  for(int i=0;i<${NS};i++){
    vec3 q=p-uSpot[i].xyz;
    float r=uSpot[i].w, d2=dot(q,q)/(r*r);
    act+=exp(-d2*0.10);
    if(d2<2.4){
      float d=sqrt(d2);
      vec3 s=uSpot[i].xyz/RM, a1=normalize(cross(s,vec3(0.0,0.0,1.0))), a2=cross(s,a1);
      float an=atan(dot(q,a2),dot(q,a1))/6.2831853+0.5, L=log2(1.0+px/max(mu,0.2)*1024.0*3.0/(6.28*r*max(d,0.25)));
      float bend=0.05*sin(d*5.0+an*12.566+uT*0.22), h1=textureLod(tS,vec2(an*9.0+bend,d*0.16+0.13*r),L).r, h2=textureLod(tS,vec2(an*5.0+bend*1.5,d*0.10-uT*0.007+0.31),L).g, fl=h1*0.45+h2*0.55, ed=d+(fl-0.5)*0.34;
      pen=max(pen,1.0-smoothstep(0.86,1.04,ed));
      um=max(um,1.0-smoothstep(0.36,0.52,ed+(fl-0.5)*0.22));
      fil=max(fil,fl*step(d,1.3));
      }
      }
  act=min(act,1.4);
  // threads and network
  vec3 u0=normalize(p); gFl=flow(u0); float slow=1.0-0.75*low, wander=0.5+0.5*sin(u0.x*5.0+u0.y*7.0)*sin(u0.z*6.0+1.0);
  vec3 A=carried(p,210.0,9.0,105.0*slow,wander*0.8,w,dx,dy), B=carried(p,58.0,5.5,42.0*slow,wander*1.3+0.3,w,dx,dy), C=tri((p-gFl*46.0*sin(uT*0.11+wander*3.0))/560.0+0.17,w,dx/560.0,dy/560.0);
  float boil=sin(6.2831853*(C.b*2.2+C.r*1.3)-uT*0.95)*0.55+sin(6.2831853*(C.g*2.7+wander)+uT*0.67)*0.45;   // whole regions well up bright and sink dark
  float pulse=0.5+0.5*sin(6.2831853*(A.b*2.0+B.b)-uT*1.6);
  float thr=(A.g-0.5)*0.55+(B.g-0.5)*0.50*(0.75+0.75*pulse), net=(A.b-0.5)*0.42+(C.b-0.5)*0.40+(B.b-0.5)*0.22;
  float dark=smoothstep(0.80,0.93,C.g*0.75+A.g*0.25)*(1.0-min(act,1.0)*0.6);                                                          // long dark filaments: cool gas held up over the surface
  float wide=smoothstep(0.4,3.0,px);
  float H=0.42+thr*(0.62+0.4*act)*(1.0-0.45*wide)+net*(0.80-0.38*wide)+act*(0.10+0.34*smoothstep(0.35,0.8,B.b))-dark*0.26+boil*(0.115+0.006*uDef.z)*(1.0-0.5*low);
  float heat=H, relief=0.0;
  if(low>0.004){ // down among the granules: march into them
    float amp=0.55*low*smoothstep(0.03,0.42,mu)+0.02, sunk=0.0;
    vec3 q=p;
    if(px<0.12 && mu>0.05){
      const int NSx=${MOBILE ? 7 : 11};
      vec3 st=(rd+n*mu)/max(mu,0.16)*amp/float(NSx);
      float ly=1.0, h=gran(q,w,dx,dy), pl=1.0;
      for(int i=0;i<NSx;i++){
        if(h>=ly) break;
        pl=ly;
        ly-=1.0/float(NSx);
        q+=st;
        h=gran(q,w,dx,dy);
      }
      if(ly<1.0){
        vec3 qa=q-st;
        float la=pl;
        for(int j=0;j<4;j++){
          vec3 qm=(qa+q)*0.5;
          float lm=(la+ly)*0.5;
          if(gran(qm,w,dx,dy)>=lm){
            q=qm;
            ly=lm;
          } else {
            qa=qm;
            la=lm;
          }
        }
      }
      sunk=1.0-ly;
    }
    float g=gran(q,w,dx,dy), e=max(px,0.03)*1.5;
    float gx=gran(q+e1*e,w,dx,dy)-g, gy=gran(q+e2*e,w,dx,dy)-g;
    vec3 nm=normalize(n-(e1*gx+e2*gy)*amp*0.55/e);
    float face=clamp(dot(nm,-rd),0.0,1.0)/max(mu,0.30);
    vec3 qm_=q-gFl*(1.1*sin(uT*0.45+wander*20.0));
    float fine=tri(qm_/3.1+0.5,w,dx/3.1,dy/3.1).g, fine2=tri(qm_/7.3,w,dx/7.3,dy/7.3).b, rise=tri((q-gFl*5.0*sin(uT*0.23+wander*9.0))/39.0+0.13,w,dx/39.0,dy/39.0).b;
    float G=0.10+0.92*g*g*(1.35-0.35*g)*(0.80+0.24*min(face,1.6))+(fine-0.5)*0.12*g+(fine2-0.5)*0.20*g+(rise-0.5)*0.30;
    G+=pow(1.0-g,6.0)*smoothstep(0.62,0.9,rise)*0.95;                                              // bright points deep in the lanes
    /* v80, right down on it (within a few thousand km): a granule is not a smooth dome. Its top is a mass of small cells that well up, spread and sink (about 50 km), drawn out into
       fine bright threads (a few km), with dark seams between and bright points where the field is bundled in the lanes. All of it moves with the flow, forming and dissolving. */
    float cl=low*(1.0-smoothstep(1.2,8.0,t));
    if(cl>0.004 && !${PLAIN}){
      vec3 m1=carried(q,0.86,2.4,0.34,wander*2.0,w,dx,dy), m2=carried(q+(m1-0.5)*0.10,0.205,1.5,0.11,wander*3.1+0.4,w,dx,dy);
      float m3=tri((q-gFl*0.05*sin(uT*0.8+wander*40.0))/0.052+0.4,w,dx/0.052,dy/0.052).b;
      float cell=smoothstep(0.20,0.78,m1.r), seam=1.0-smoothstep(0.08,0.36,m1.r), thr2=m2.g-0.5, top=smoothstep(0.25,0.85,g);
      G=mix(G,G*(0.54+0.58*cell)+thr2*0.34*(0.4+0.6*top)+(m3-0.5)*0.16-seam*0.12*top,cl*0.92);
      G+=cl*(pow(max(m2.b,0.0),5.0)*1.5*(1.0-top)*smoothstep(0.5,0.9,m1.b)+pow(cell,3.0)*smoothstep(0.62,0.95,m2.r)*0.22*top); /* points of light in the lanes; the hottest upwellings on the tops go near white */
      }
    heat=mix(H,G+(H-0.5)*0.35,low); relief=g; }
  heat=mix(heat,(0.10+0.72*pow(fil,1.5))*(0.75+0.25*low),pen*0.92);
  if(um>0.0) heat=mix(heat,0.06+low*(0.34*pow(tri(p/9.0,w,dx/9.0,dy/9.0).b,3.0)+0.20*pow(relief,2.0)*tri(p/31.0,w,dx/31.0,dy/31.0).b)+0.05*A.g,um);
  {
    vec3 q=p-uFl.xyz;
    float d=length(q), k=uFl.w;
    if(k>0.004 && d<90.0){
      float rib=exp(-pow((abs(dot(q,normalize(cross(uFl.xyz,vec3(0.0,0.0,1.0)))+(A.g-0.5)*0.0)+(A.g-0.5)*16.0+(B.g-0.5)*7.0)-9.0-7.0*(1.0-k))/3.2,2.0));
      heat+=k*(rib*1.8*exp(-d*d/1600.0)*(0.5+B.g)+0.35*exp(-d*d/900.0));
    }
  }
  // a flare: two bright ribbons that move apart
  float open=0.0;
  for(int i=0;i<${NW};i++){
    vec4 e=uWe[i];
    if(e.x>30.0 || e.x<0.0 || e.y<=0.0) continue;
    vec3 q=p-uWd[i].xyz;
    float d=length(q), r=uWd[i].w, x=d-e.x*78.0-r*0.5;
    heat+=e.y*0.40*sin(x*0.062+(C.b-0.5)*1.2)*exp(-x*x/15000.0)*exp(-e.x*0.11)*(0.45+1.2*A.g*B.b);           // the whole surface rings from the blow
    if(e.z>0.004 && d<r*2.0){
      float k=d/r+(B.g-0.5)*0.55+(A.g-0.5)*0.45;
      open=max(open,(1.0-smoothstep(0.30,0.86,k))*e.z);
      heat=mix(heat,heat*0.60,smoothstep(0.7,1.0,k)*(1.0-smoothstep(1.0,1.6,k))*min(e.z*1.4,1.0));
    }
    }
    // and is torn open: hotter below, with a dark, ragged lip
  if(uOld>0.001){
    vec3 g=tri(p/1900.0+vec3(0.3,0.1,uPh*0.02),w,dx/1900.0,dy/1900.0);
    heat=mix(heat,0.10+0.80*smoothstep(0.18,0.85,g.b*0.62+C.b*0.38)+0.30*(C.g-0.5)+0.16*(A.g-0.5),uOld*0.90);
  }
  // a giant boils in a few enormous cells
  ${find ? '' : `if(uDef.x>0.0){ heat*=1.0-0.62*smoothstep(0.02,0.55,steep); heat+=clamp(-lift/60.0,0.0,1.0)*0.38*(1.0-steep)-clamp(lift/30.0,0.0,1.0)*0.10; heat+=uDef.z*0.030*(C.b-0.5+1.3*(B.g-0.5)); }`}
  ${more}
  heat*=0.52+0.48*pow(mu,0.55);
  vec3 col=fireC(heat);
  float over=max(heat-1.0,0.0);
  col*=0.35+0.95*heat+over*2.2;
  col+=vec3(1.0,0.30,0.06)*pow(1.0-mu,3.5)*0.40*(0.4+0.6*(1.0-low));
  col*=mix(vec3(1.0),vec3(1.08,0.50,0.30),uOld*0.8);
  col=mix(col,mix(vec3(0.42,0.62,1.15),vec3(1.25,1.32,1.45),smoothstep(0.3,0.8,B.g*0.6+A.b*0.4))*1.25,open*${find ? '1.0' : '(uDef.x>0.0 ? 0.35+0.65*smoothstep(0.45,0.70,B.g*0.55+A.g*0.45) : 1.0)'});
  col=mix(col,vec3(0.62,0.80,1.30)*(${find ? '0.75+0.9*heat' : 'uDef.z>0.5 ? 0.16+1.25*heat*heat : 0.75+0.9*heat'}),pale);
  col=mix(col,vec3(1.0,0.94,0.84)*dot(col,vec3(0.55,0.35,0.10))*1.25,0.85*(1.0-uNear)*(1.0-uOld)*(1.0-pale)); /* from afar the eye sees it white */
  gl_FragColor=vec4(col*uGain*tint,1.0); gl_FragDepth=zlog(t*1000.0*uQ*dot(rd,uFw)); }`,
  });

const surface = skinOf(U);

export const surfaceLike = (uni, pre, find, more) => skinOf({ ...U, ...uni }, pre, find, more),
  skin = U.tS,
  colour = U.uStar,
  duo = { on: false, fade: 1, near: 0 }; // duo: a second star is there (pair.js); fade: of the corona and loops

let baker = null;

/** once a frame, before the picture is drawn, while anything on the surface is moving */
export function bake(r, anyway = false) {
  if (!anyway && !(U.uDef.value.x > 0)) return;
  if (!baker) {
    const rt = new THREE.WebGLRenderTarget(HN, HN, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      }),
      sc = new THREE.Scene(),
      g = new THREE.PlaneGeometry(2, 2);
    U.tH.value = null;
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: U,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }',
        fragmentShader:
          swap(HEAD, 'varying vec3 vD;', 'varying vec2 vU; uniform vec4 uBack;') +
          SHAPE +
          `
void main(){
  vec2 p=vU/${HK};
  if(abs(p.x)>1.0) p=vec2(sign(p.x)*2.0-p.x,-p.y);
  if(abs(p.y)>1.0) p=vec2(-p.x,sign(p.y)*2.0-p.y);
  vec3 u=vec3(p,1.0-abs(p.x)-abs(p.y));
  if(u.z<0.0) u.xy=(1.0-abs(u.yx))*vec2(u.x>=0.0 ? 1.0 : -1.0,u.y>=0.0 ? 1.0 : -1.0);
  u=normalize(u);
  if(dot(u,uBack.xyz)<uBack.w){ gl_FragColor=vec4(0.0,0.0,0.0,1.0); return; } // the side no line of sight can reach (bake)
  float h=hS(u);
  gl_FragColor=vec4(h,gW,0.0,1.0);
}`,
      }),
    );
    m.frustumCulled = false;
    sc.add(m);
    baker = { rt, sc, cam: new THREE.Camera(), m };
  }
  // how far round the star a line of sight can get: past the lowest ground on the rim, out to the highest behind it
  const D = U.uDef.value,
    d = _o.length(),
    lowest = Math.max(1, RM - D.w),
    highest = RM + D.x,
    far = !anyway && d > highest ? Math.acos(lowest / d) + Math.acos(lowest / highest) + 0.12 : 9;
  if (far < Math.PI) U.uBack.value.set(_o.x / d, _o.y / d, _o.z / d, Math.cos(far));
  else U.uBack.value.w = -2;
  const was = r.getRenderTarget(),
    t = U.tH.value;
  U.tH.value = null;
  r.setRenderTarget(baker.rt);
  r.render(baker.sc, baker.cam);
  r.setRenderTarget(was);
  U.tH.value = baker.rt.texture;
  void t;
}

/* everything thin above it: corona and jets, one line of sight at a time */
const halo = new THREE.ShaderMaterial({
  uniforms: U,
  side: THREE.BackSide,
  transparent: true,
  depthWrite: false,
  ...GLOW,
  vertexShader: VERT,
  fragmentShader:
    HEAD +
    LOOKUP +
    `
void main(){
  vec3 rd=normalize(vD);
  float b=dot(uO,rd), lo2=uC+RM*RM, disc=b*b-uC;
  bool hit=disc>0.0 && b<0.0 && uDef.x<=0.0;
  float tc=max(-b,0.0), ts=hit ? uC/(-b+sqrt(disc)) : 1e9;
  vec3 pc=uO+rd*tc;
  float r=length(pc)/RM;
  vec3 n=normalize(pc), col=vec3(0.0);
  if(uLk>0.0 && uDef.x>0.0) r=max(r-hS(n)/RM,0.0); /* it stands on the star as it is now, towers, hollows and all (lobes.js) */
  vec3 none=vec3(0.002);
  // corona: rays fan out from the surface, brighter over the spots
  if(!hit && r<4.2){
    vec3 w=wts(n);
    vec3 a=triE(n*0.55+vec3(sin(uT*0.05)*0.03,uT*0.0016,uPh*0.004),w,0.02), c=triE(n*(1.7-0.10*sin(uT*0.09))+vec3(uT*0.0035,0.0,0.0),w,0.012);
    float str=smoothstep(0.30,0.85,a.b*0.65+c.b*0.35), fine=c.b, act=0.0;
    for(int i=0;i<${NS};i++) act+=exp((dot(n,uSpot[i].xyz)/RM-1.0)*34.0)*uSpot[i].w*0.045;
    act=min(act,1.3);
    float x=max(r-1.0,0.0), fall=pow(max(0.0,1.0-x/3.2),3.5), near=exp(-x*2.6);
    col+=vec3(1.0,0.55,0.20)*(near*mix(0.9,0.05,uNear)+fall*(0.06+str*0.50)*mix(1.0,0.10+0.22*act,uNear)+exp(-x*11.0)*uNear*(0.05+0.24*act)*(0.4+fine))*smoothstep(4.2,3.0,r)*(r<1.0 ? mix(1.0,exp((r-1.0)*26.0),1.0-uCalm) : 1.0)*(1.0+uOld*exp(-x*3.0)*2.2)*mix(1.0,mix(0.16,0.85,smoothstep(10.0,420.0,uC/(length(uO)+RM)))*(b>0.0 ? 1.0-0.65*b/length(uO) : 1.0),uNear);
    }
  // jets: marched between the surface and their tops
  float Rs=RM+${SH.toFixed(1)}, cs=uC-(Rs*Rs-RM*RM), ds=b*b-cs;
  if(ds>0.0 && uNear>0.02 && uCalm>0.01){
    float sq=sqrt(ds), t0=max(-b-sq,0.0), t1=min(-b+sq,ts);
    if(t1>t0){
      const int N=${MOBILE ? 12 : 18};
      bool inside=cs<0.0;
      int NN=hit && !inside && sqrt(disc)>RM*0.42 ? 4 : inside ? 6 : N; /* looking steeply down through them a few steps are enough */
      float jit=0.25+0.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), sum=0.0, hot=0.0, base=0.0;
      float len=t1-t0;
      for(int i=0;i<N;i++){
        if(i>=NN) continue;
        float u=(float(i)+jit)/float(NN), t=inside ? t0+len*u*u : t0+len*u, dt=(inside ? 2.0*u : 1.0)*len/float(NN);
        vec3 p=uO+rd*t;
        float l=length(p), h=l-RM;
        if(h<0.0) continue;
        vec3 m=p/l, w=wts(m);
        float px=t*uPx;
        float g=px*0.7;
        if(h>=12.18){ base+=exp(-h/0.8)*dt; continue; } // no jet is as tall as that
        vec3 q=m*RM;
        vec3 Bq=triE(q/96.0+0.2,w,g/96.0);
        float top=3.0+7.5*Bq.b;
        float th=0.42+0.50*h/top;
        if(th>=1.0){ base+=exp(-h/0.8)*dt; continue; } // above the tallest jet here: nothing left to look up (v95)
        q+=(Bq.g-0.5)*h*1.6;
        vec3 S=triE(q/19.0+vec3(0.21)*floor(uPh*0.5),w,g/19.0);
        float hair;
        if(inside && !${PLAIN}) hair=S.b*0.62+S.g*0.38;
        else {
          hair=S.g*0.60+0.40;
          if(hair>th) hair=S.g*0.60+triE(q/5.2,w,g/5.2).g*0.40; // else nothing the finer picture says makes it a jet
        }
        float s=smoothstep(th,th+(inside && !${PLAIN} ? 0.36 : 0.16),hair)*exp(-h/top*1.3); /* v80: from among them the jets are soft glowing columns, not hairlines */
        sum+=s*dt;
        base+=exp(-h/0.8)*dt;
        hot+=s*dt*exp(-h/2.0);
        }
      float bright=mix(1.0,0.55,step(ts,1e8))*(inside ? (${PLAIN} ? 0.20 : 0.11) : 1.0);
      col+=(vec3(1.0,0.20,0.035)*sum*0.040+vec3(1.0,0.50,0.16)*hot*0.035+vec3(1.0,0.32,0.08)*base*0.010)*uNear*bright*uCalm;
      }
      }
  col=col/(1.0+max(col.r,0.0)*0.22*uNear);
  col=mix(col,vec3(0.50,0.68,1.25)*dot(col,vec3(0.6,0.3,0.1)),uPale);
  gl_FragColor=vec4(col*mix(1.0,1.15,uNear)*uStar*uCor,1.0);
  gl_FragDepth=zlog(min(tc,ts)*1000.0*uQ*max(dot(rd,uFw),0.05)*0.9);
  }`,
});

/* loops and prominences: bundles of threads, all in one draw. Each thread is a ribbon that always faces you */
const SEG = MOBILE ? 30 : 44,
  LG = new THREE.InstancedBufferGeometry();

{
  const P = [],
    I = [];
  for (let i = 0; i <= SEG; i++) P.push(i / SEG, -1, 0, i / SEG, 1, 0);
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  LG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  LG.setIndex(I);
}

const threads = [];

{
  const rnd = (() => {
      let s = 7;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })(),
    off = (d, r) => {
      const a = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
        .cross(d)
        .normalize()
        .multiplyScalar(r * RM * 0 + r);
      return d
        .clone()
        .multiplyScalar(RM)
        .add(a)
        .setLength(RM - 0.4);
    };
  PAIRS.forEach(([la, lo], i) => {
    const A = llToDir(la, lo),
      B = llToDir(la + (la > 0 ? 2.6 : -2.6), lo - 7.5),
      n = MOBILE ? 34 : 60;
    for (let k = 0; k < n; k++) {
      const q = k / n,
        sp = 8 + 30 * q * rnd();
      threads.push({ a: off(A, sp), b: off(B, sp), h: 22 + 105 * q * q + 14 * rnd(), k: 0, i, s: rnd(), w: 0.35 + 0.8 * rnd() });
    }
  });
  for (const [la, lo, la2, lo2, h, i] of [
    [34, 86, 20, 104, 92, 7],
    [-31, -100, -38, -76, 78, 8],
    [-26, 26, -40, 40, 70, 9],
    [41, -30, 33, -8, 85, 10],
    [36, 150, 30, 172, 80, 11],
  ]) {
    const A = llToDir(la, lo),
      B = llToDir(la2, lo2),
      n = MOBILE ? 38 : 66;
    for (let k = 0; k < n; k++) {
      const q = rnd();
      threads.push({
        a: off(A, 5 + 13 * rnd()),
        b: off(B, 5 + 13 * rnd()),
        h: h * (0.3 + 0.75 * Math.sqrt(q)),
        k: 1,
        i,
        s: rnd(),
        w: 0.6 + 1.5 * rnd(),
      });
    }
  }
}

{
  const n = threads.length,
    a = new Float32Array(n * 3),
    b = new Float32Array(n * 3),
    c = new Float32Array(n * 4),
    d = new Float32Array(n);
  threads.forEach((t, i) => {
    t.a.toArray(a, i * 3);
    t.b.toArray(b, i * 3);
    c.set([t.h, t.k, t.s, t.w], i * 4);
    d[i] = t.i;
  });
  LG.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 3));
  LG.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 3));
  LG.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 4));
  LG.setAttribute('aI', new THREE.InstancedBufferAttribute(d, 1));
  LG.instanceCount = n;
}

const loops = new THREE.Mesh(
  LG,
  new THREE.ShaderMaterial({
    uniforms: { ...U, uHit: { value: new THREE.Vector2(-1, 0) } },
    transparent: true,
    depthWrite: false,
    ...GLOW,
    side: THREE.DoubleSide,
    vertexShader:
      LOG_PARS_V +
      `
attribute vec3 aA, aB;
attribute vec4 aC;
attribute float aI;
uniform sampler2D tS;
uniform vec3 uO;
uniform float uPx, uT, uQ;
uniform vec2 uHit;
varying vec2 vC;
varying vec4 vK;
varying float vI;
vec3 at(float s){
  vec3 m=mix(aA,aB,s);
  float L=distance(aA,aB);
  vec3 up=normalize(m), al=normalize(aB-aA), sd=cross(up,al);
  float arch=pow(max(sin(3.14159265*s),0.0),aC.y>0.5 ? 0.62 : 0.80);
  float brt=1.0+0.05*sin(uT*0.6+aC.z*40.0);
  vec3 n1=textureLod(tS,vec2(s*0.45+aC.z*7.0,aI*0.13+uT*0.005),2.0).rgb-0.5, n2=textureLod(tS,vec2(s*1.6+aC.z*3.0,aI*0.29-uT*0.009),2.0).rgb-0.5;
  float wob=(aC.y>0.5 ? 13.0 : 3.0)*arch;
  return up*(${(RM - 0.4).toFixed(2)}+aC.x*arch*brt)+sd*((aC.z-0.5)*L*0.38*arch+n1.g*wob+n2.g*wob*0.45)+al*(n1.b*wob+(aC.z*7.3-floor(aC.z*7.3)-0.5)*L*0.16*arch)+up*n2.b*wob*0.6;
  }
void main(){
  float s=position.x;
  vec3 p=at(s), q=at(min(s+0.012,1.0)), p0=at(max(s-0.012,0.0)), v=p-uO;
  float d=length(v);
  vec3 side=normalize(cross(q-p0,v));
  float w=aC.w, least=d*uPx*0.9;
  float k=min(1.0,w/least)*min(1.0,0.05+14.0*least/w);
  w=max(w,least);
  vC=vec2(s,position.y);
  vI=aI;
  vK=vec4(aC.y,aC.z,k,length(p)-${RM.toFixed(2)});
  vec3 r=(p+side*position.y*w-uO)*1000.0*uQ;
  gl_Position=projectionMatrix*viewMatrix*vec4(r,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `
uniform sampler2D tS;
uniform vec3 uStar;
uniform float uT, uNear, uPh, uFade;
uniform vec4 uFl;
uniform vec2 uHit;
varying vec2 vC;
varying vec4 vK;
varying float vI;
void main(){` +
      LOG_F +
      `
 float x=1.0-vC.y*vC.y;
 float n=texture2D(tS,vec2(vC.x*0.9+vK.y*9.0,vK.y*31.0+uT*0.016)).g, m=texture2D(tS,vec2(abs(vC.x-0.5)*1.7-uT*0.05+vK.y*5.0,vK.y*17.0)).b;
 float live=0.5+0.5*sin(uT*(0.10+0.10*vK.y)+vK.y*50.0);
 float fl=abs(vI-uHit.x)<0.5 ? uHit.y : 0.0;
    float hot=0.30+0.9*m*m+0.35*n;
    float a=x*x*vK.z*(vK.x>0.5 ? (0.25+1.1*smoothstep(0.30,0.80,n*0.5+m*0.5))*0.95 : (0.20+0.80*live)*hot*1.15*(1.0-0.45*sin(3.14159*vC.x)))*(1.0+fl*3.5);
    vec3 c=vK.x>0.5 ? mix(vec3(1.0,0.13,0.03),vec3(1.0,0.46,0.16),m) : mix(vec3(1.0,0.42,0.12),vec3(1.0,0.80,0.46),clamp(hot*0.8+fl,0.0,1.0));
    gl_FragColor=vec4(c*a*uNear*uFade*uStar,1.0);
    }`,
  }),
);

const wounds = U.uWd.value.map(() => ({ t: 99, big: 0, k: 0, d: new V3(), r: 1, dep: 0, soft: false, burst: null }));
let restless = 0,
  fade = 1,
  rough = 0;

const spare = need => {
  let w = null,
    m = -1;
  for (const q of wounds) {
    const v = q.t > 40 ? 99 : q.t > 0 ? q.t - q.big * 3 - q.dep * 0.04 : -9;
    if (v > m) {
      m = v;
      w = q;
    }
  }
  return m > need ? w : null;
};

const set = (w, dir, r, dep, big, t, soft, burst) => {
  w.t = t;
  w.d.copy(dir).normalize();
  w.r = r;
  w.dep = dep;
  w.big = big;
  w.k = 0;
  w.soft = soft;
  w.burst = burst;
  w.wave = 0;
};

/** strike it: a pit opens, and waves run out. dir: where, size: thousands of km, power 0..1. soft: a beam being held,
    which goes on digging the same pit. The weaker it is, the harder it takes it */
export function wound(dir, size, power, soft = false) {
  const g = 1 + 0.5 * restless;
  if (soft) {
    const w = wounds.find(q => q.t < 3 && q.t >= 0 && q.soft && q.d.distanceTo(dir) < 0.045);
    if (w) {
      w.t = Math.min(w.t, OPEN);
      w.r = Math.min(size * 3.4 * g, w.r + size * 0.05);
      w.dep = Math.min(size * 6 * g, w.dep + size * 0.24);
      w.wave += 0.22;
      if (w.wave > 1.2) {
        w.wave = 0;
        ripple(dir, 0.35 + 0.3 * restless);
      }
      return;
    }
  }
  const w = spare(-99);
  if (w) set(w, dir, size * 1.7 * g, size * (soft ? 0.8 : 0.75 + 0.45 * power) * g, power, 0, soft, null);
}

/** only a ring of waves */
export function ripple(dir, power) {
  const w = spare(6);
  if (w) set(w, dir, 12, 0, power, 0.05, false, null);
}

/** it swells up in one place and bursts. then: called as it does */
export function blister(dir, size, then) {
  const w = spare(4);
  if (w) set(w, dir, size * 1.3, size * 0.8, 0.45, -1.7, false, then);
  return !!w;
}

const OPEN = 0.55;

/** how deep a pit is, by its age: it opens, then the fluid closes over it, stands up in a column and settles */
const deep = w => {
  if (w.t < 0) return -w.dep * 0.95 * sstep(-1.7, 0, w.t);
  const back = w.burst === 0 ? -0.95 * (1 - sstep(0, 0.35, w.t)) : 0,
    s = Math.max(0, w.t - OPEN),
    T = 2.1 + w.r * 0.012;
  return w.dep * (back + sstep(0, OPEN, w.t) * Math.exp(-s / (T * 1.25)) * Math.cos((s * Math.PI) / 2 / T));
};

const _h = new V3();

/** how far the surface stands out of (or into) the plain ball in a direction, in star radii: the same sum as hS in the
    shader */
export function heightAt(dir) {
  const D = U.uDef.value;
  if (!(D.x > 0)) return 0;
  const u = _h.copy(dir).normalize(),
    { sin, exp } = Math;
  let h = 0;
  const px = u.x * RM,
    py = u.y * RM,
    pz = u.z * RM;
  for (let i = 0; i < NW; i++) {
    const e = U.uWe.value[i],
      q = U.uWd.value[i];
    if (e.x > 40) continue;
    const d = Math.hypot(px - q.x, py - q.y, pz - q.z),
      r = q.w;
    let k = d / r;
    if (e.w !== 0 && k < 3) {
      const s = 6 / r;
      k *= 1 + 0.07 * sin(px * s + sin(py * s * 1.3) * 1.4) + 0.05 * sin(pz * s * 1.9 + py * s);
      h += e.w > 0 ? e.w * (0.32 * exp(-((k - 1.22) ** 2) * 9) - exp(-(k ** 4))) : -e.w * exp(-k * k * 1.7);
    }
    if (e.y > 0 && e.x > 0) {
      const x = d - e.x * 78 - r * 0.5;
      if (Math.abs(x) < 300) h += e.y * 30 * sin(x * 0.062) * exp((-x * x) / 15000) * exp(-e.x * 0.11) * Math.min(e.x * 1.4, 1);
    }
  }
  if (D.z > 0) {
    const T = U.uT.value,
      x = u.x * 5,
      y = u.y * 5,
      z = u.z * 5;
    h +=
      D.z *
      (sin(x + T * 0.61 + sin(y * 1.7 + T * 0.43) * 1.3) * sin(z * 1.2 - T * 0.52 + y) +
        0.45 * sin(y * 2.9 + T * 1.05) * sin(x * 2.6 - z * 2.3 + T * 0.83));
  }
  h += RM * Lobes.at(u.x, u.y, u.z);
  return Math.max(h, -D.w) / RM;
}

SUN.lift = dir => heightAt(dir);
let kept = 0;
/** go on seeing it as if from close by, though it is shrinking to nothing */
export const keep = v => {
  kept = v;
};

/** how it looks as it dies: a red giant, then falling in */
export function look(old, pale) {
  U.uOld.value = old;
  U.uPale.value = pale;
  fade = 1 - Math.min(1, old * 2.5);
}

/** the colour of another star (exo.js), or null for our own */
export function hue(c, T) {
  if (!c) {
    U.uStar.value.set(1, 1, 1);
    U.uPale.value = 0;
    U.uOld.value = 0;
    return;
  }
  const hot = T > 7000 ? Math.min(1, (T - 7000) / 6000) : 0,
    cool = T < 5000 ? Math.min(1, (5000 - T) / 2500) : 0;
  U.uPale.value = 0.85 * hot;
  U.uOld.value = 0;
  const k = Math.min(1, cool * 1.2);
  U.uStar.value.set(1 - 0.32 * hot, 1 - 0.55 * k - 0.16 * hot, 1 - 0.75 * k + 0.12 * hot);
}

export const isHot = () => U.uPale.value > 0.35;

export function heal() {
  rough = 0;
  for (const w of wounds) {
    w.k = 0;
    w.t = 99;
    w.dep = 0;
    w.big = 0;
    w.burst = null;
  }
}

/** 0 healthy .. 1 at its last: it grows restless */
export const tune = v => {
  restless = v;
};
let one = null;
export let setView = null;

export async function init(onProgress) {
  const im = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = 'assets/sun_skin.webp';
    }),
    N = im.width,
    cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N * 3;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const px = x.getImageData(0, 0, N, N * 3).data,
    out = new Uint8Array(N * N * 4); // three grey pictures into one
  for (let i = 0; i < N * N; i++) {
    out[i * 4] = px[i * 4];
    out[i * 4 + 1] = px[(i + N * N) * 4];
    out[i * 4 + 2] = px[(i + N * N * 2) * 4];
    out[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = MOBILE ? 4 : 8;
  t.needsUpdate = true;
  U.tS.value = t;
  onProgress();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.05, 48, 32), surface),
    out_ = new THREE.Mesh(new THREE.SphereGeometry(4.4, 40, 28), halo);
  ball.renderOrder = -1;
  one = ball;
  out_.renderOrder = 2;
  loops.renderOrder = 3;
  loops.matrixAutoUpdate = false;
  group.add(ball, out_, loops);
  ball.onBeforeRender = (r, s, cam) => {
    U.uFw.value.set(0, 0, -1).applyQuaternion(cam.quaternion);
    U.uFC.value = 2 / Math.log2(cam.far + 1);
  };
  for (const m of group.children) m.frustumCulled = false;
  setView = cam => {
    U.uFw.value.set(0, 0, -1).applyQuaternion(cam.quaternion);
    U.uFC.value = 2 / Math.log2(cam.far + 1);
  };
}

/** set off a flare over the sunspots nearest a direction (or somewhere in view) */
export function erupt(dir = null, big = 1) {
  let best = 0,
    bd = -9;
  const e = _d.copy(dir || _o).normalize();
  PAIRS.forEach((_, i) => {
    const s = spots[i * 2],
      k = (s.x * e.x + s.y * e.y + s.z * e.z) / RM + (dir ? 0 : rand(-0.7, 0.7));
    if (k > bd) {
      bd = k;
      best = i;
    }
  });
  const a = spots[best * 2],
    b = spots[best * 2 + 1];
  flare.pair = best;
  flare.t = 0;
  flare.on = true;
  flare.big = big;
  if (dir && bd < 0.985) {
    flare.v.set(e.x * RM, e.y * RM, e.z * RM, 0);
    flare.pair = -1;
  } else {
    _d.set(a.x + b.x, a.y + b.y, a.z + b.z).setLength(RM);
    flare.v.set(_d.x, _d.y, _d.z, 0);
  }
}

const _o = new V3(0, 0, 1),
  _d = new V3();
/** how near we are, 0 far to 1 close: the eye adapts, the flare of the lens goes, the stars go out (main.js) */
export let near = 0,
  size = 0.04;

export function update(dt, viewH) {
  const V = sunView,
    dE = V.dist / 1000,
    t = state.t;
  U.uO.value.copy(V.dir).multiplyScalar(-dE);
  _o.copy(U.uO.value);
  const alt = Math.max(0.05, V.dist / 1000 - RM);
  U.uC.value = alt * (dE + RM);
  U.uQ.value = V.scale;
  U.uT.value = t % 3600;
  U.uPh.value = (t / 11) % 16;
  U.uPg.value = (t / 5) % 16;
  U.uPx.value = (2 * Math.tan((29 * Math.PI) / 180)) / viewH / state.zoom;
  size = RM / dE;
  if (duo.on || kept) size = Math.max(size, 0.32 * sstep(0, 0.4, Math.max(kept, duo.on ? duo.near : 0)));
  near = Math.max(sstep(0.055, 0.3, size * state.zoom), duo.on ? duo.near : 0, kept);
  U.uNear.value = near;
  U.uGain.value = (4.5 + 11 * (1 - sstep(0.008, 0.05, size * state.zoom))) * (1 - near) + 1.18 * near;
  rough += (restless * restless * 22 + restless * 4 - rough) * Math.min(1, dt * 0.6);
  let top = rough * 1.45,
    low = rough * 1.45,
    busy = rough > 0.05,
    n = 0;
  for (let i = 0; i < NW; i++) {
    const w = wounds[i],
      was = w.t;
    w.t += dt;
    if (was < 0 && w.t >= 0) {
      const f = w.burst;
      w.burst = 0;
      if (f) f(w.d);
    }
    const D = w.t > 40 ? 0 : deep(w);
    w.k = w.t < 0 ? 0 : Math.max(0, Math.min(1, (D / Math.max(1, w.dep)) * 1.25));
    if (w.t > 40) continue;
    U.uWd.value[n].set(w.d.x * RM, w.d.y * RM, w.d.z * RM, w.r);
    U.uWe.value[n++].set(w.t, w.t < 0 ? 0 : w.big, w.k, Math.abs(D) < 0.02 ? 0 : D);
    if (w.t < 40) {
      busy = true;
      top += D > 0 ? D * 0.32 : -D;
      low += Math.max(0, D);
      if (w.t > 0) top += w.big * 30 * Math.exp(-w.t * 0.11);
    }
  }
  for (; n < NW; n++) U.uWe.value[n].set(99, 0, 0, 0);
  const lob = Lobes.reach(),
    wild = lob[0] > 0.001 || lob[1] < -0.001;
  if (wild) {
    busy = true;
    top += lob[0] * RM;
    low -= lob[1] * RM;
  } /* sectors of a dying star, out and in (lobes.js) */
  U.uDef.value.set(
    busy && size > 0.02 ? Math.min(top + 0.5, wild ? 290 : 260) : 0,
    (dE - RM) * (dE + RM),
    rough,
    Math.min(low + 20, wild ? 520 : 380),
  );
  U.uCalm.value += (clamp(1 - U.uDef.value.x / 24, 0, 1) - U.uCalm.value) * Math.min(1, dt * 3);
  if (one) one.scale.setScalar(busy ? 1.35 : 1);
  flare.next -= dt * (1 + 5 * restless);
  if (flare.next < 0) {
    flare.next = rand(16, 34);
    erupt(null, rand(0.5, 1) + restless * 0.6);
  }
  if (flare.on) {
    flare.t += dt;
    flare.v.w = flare.big * (flare.t < 1.6 ? sstep(0, 1.6, flare.t) : Math.exp(-(flare.t - 1.6) / 4.5));
    if (flare.t > 24) {
      flare.on = false;
      flare.v.w = 0;
    }
  }
  loops.material.uniforms.uHit.value.set(flare.pair, flare.v.w);
  group.position.copy(sunPos).sub(eye);
  group.scale.setScalar(SUN_KM * V.scale);
  group.updateMatrixWorld(true);
  loops.visible = near > 0.01 && fade * duo.fade > 0.02 && sunView.scale > 1e-5;
  group.visible = SUN.state.phase !== 'gone' && sunView.scale > 1e-5;
  U.uFade.value = fade * duo.fade;
  U.uCor.value = duo.fade;
  if (one) one.visible = !duo.on;
  loops.matrixWorld.identity();
  void clamp;
  void sunDir;
}
