/* Living weather, shared by the clouds and air (post.js) and the cloud shadows on the ground (terrain.js).

   The clouds start from the satellite cloud map, but the map is carried along by a wind field (swirls and
   jet streams), so systems drift, shear and curl. Two copies half a cycle apart are cross-faded, which lets the
   flow go on for ever without the map smearing out.

   Every hit adds a disturbance. A shock ring runs outwards over the planet with cloud condensing on it, clouds
   are shoved away from the hit and pile up in a wall round the gap, the air domes up over it and rings, and then
   the weather slowly curls back in. A black hole does the opposite: it drags the clouds in. */
import { R, eye, clamp, noiseVolume, V4 } from '../engine/world.js';

const N = 16,
  arr = () => Array.from({ length: N }, () => V4());

export const W = {
  tNoise: { value: noiseVolume(32) },
  uWx: { value: arr() },
  uWy: { value: arr() },
  uWz: { value: arr() },
  uWn: { value: 0 },
  uWt: { value: 0 },
  uWmax: { value: 0 },
  uCov: { value: 1 },
}; // uCov: how cloudy, 1 as the Earth is (terra.js)

/** what changes slowly from place to place, over hundreds of km: the wind, and how much weather there is at all. The
    ground works these out at the corners of its mesh and not at every pixel (terrain_shader.js: cloudSlow) */
const SLOW = `vec3 wind(vec3 n){
  vec3 g=vec3(texture(tNoise,n*0.085+vec3(0.1,0.0,uWt*0.0004)).r,texture(tNoise,n*0.085+vec3(0.37,0.2,0.6)).r,texture(tNoise,n*0.085+vec3(0.7,0.55,0.15)).r)-0.5;
  return cross(n,g)*2.4+cross(vec3(0.0,0.0,1.0),n)*0.35*cos(n.z*7.0); }
float cloudBig(vec3 n){ return texture(tNoise,n*0.33+vec3(uWt*0.0035,0.0,uWt*0.0024)).r; }
vec4 cloudSlow(vec3 n){ return vec4(wind(n),cloudBig(n)); }
`;

export const SLOW_GLSL = `uniform highp sampler3D tNoise; uniform float uWt;
${SLOW}`;

export const WEATHER_GLSL = `
uniform highp sampler3D tNoise; uniform vec4 uWx[${N}], uWy[${N}], uWz[${N}]; uniform int uWn; uniform float uWt, uWmax, uCov;
struct Wx { vec3 off; float clear; float pile; float lift; };
// what the disturbances do at a spot (n: unit direction): where its cloud came from, gap, piled-up cloud, height the air is raised (km)
Wx wxAt(vec3 n){ Wx w; w.off=vec3(0.0); w.clear=0.0; w.pile=0.0; w.lift=0.0; if(uWn==0) return w;
  float rag=texture(tNoise,n*0.5).r+texture(tNoise,n*1.7+0.3).r-1.0;
  for(int i=0;i<${N};i++){ if(i>=uWn) break; vec4 x=uWx[i], y=uWy[i], z=uWz[i]; vec3 dv=n-x.xyz; float d=length(dv), a=x.w;
    if(d>max(y.x+a*1.5,y.z*4.0)) continue;
    float e=d*(1.0+rag*0.5), rc=max(y.z,1e-4), wr=min(a*0.32,0.11)+y.x*0.10, /* a huge hit used to make a ring as wide as the world: half the planet went white */ ring=exp(-pow((d-y.x)/wr,2.0))*y.y;
    float near=exp(-pow(d/(rc*1.9),2.0)); vec3 out_=dv/max(d,1e-5);
    w.off+=out_*rc*0.75*near*y.w*z.w+cross(x.xyz,out_)*rc*z.z*near;                // shoved outwards (or dragged in), and curling
    w.clear=max(w.clear,(1.0-smoothstep(rc*0.62,rc*1.05,e))*y.w*step(0.0,z.w));
    w.pile+=ring*0.5+exp(-pow((e-rc*1.22)/(rc*0.24),2.0))*y.w*(z.w>0.0 ? 0.55 : 0.0)+(z.w<0.0 ? (0.5+0.5*sin(atan(dot(dv,normalize(cross(x.xyz,vec3(0.13,0.31,0.94)))),dot(dv,cross(x.xyz,normalize(cross(x.xyz,vec3(0.13,0.31,0.94))))))*3.0+log(d/rc+0.05)*5.0+uWt*1.1))*near*y.w*0.8*smoothstep(0.12,0.4,d/rc) : 0.0); // a black hole winds the cloud into spiral arms
    w.lift+=z.x*exp(-pow(d/(a*1.5),2.0))+z.y*ring; }
  w.pile=min(w.pile,0.8); return w; }
${SLOW}uniform sampler2D tCloudMap;
float cloudTex(vec3 n){
  return texture(tCloudMap,vec2((atan(n.y,n.x)+uWt*0.0042)/6.2831853+0.5,asin(clamp(n.z/length(n),-1.0,1.0))/3.14159265+0.5)).r;
}
// how much cloud there is over a spot. v = wind(n), w = wxAt(n): both change slowly, so they can be worked out once per ray
// cloudPre is the part that hardly changes along a ray (x: how built-up the system is, y: piled-up cloud), cloudQuick the rest
vec2 cloudPreB(vec3 n, Wx w, float big){
  return vec2((0.45+1.25*big)*(0.72+0.56*texture(tNoise,(n-w.off)*1.6+vec3(0.0,uWt*0.004,0.0)).r)*1.35*(1.0-w.clear),
  w.pile>0.01 ? w.pile*(0.45+0.5*texture(tNoise,n*2.3+uWt*0.004).r) : 0.0); }
vec2 cloudPre(vec3 n, Wx w){ return cloudPreB(n,w,cloudBig(n)); }
float cloudQuick(vec3 n, vec3 v, Wx w, vec2 k){ float f0=fract(uWt/48.0), f1=fract(uWt/48.0+0.5); vec3 q=n-w.off;
  return clamp(pow(mix(cloudTex(q-v*0.8*(f0-0.5)),cloudTex(q-v*0.8*(f1-0.5)),abs(f0*2.0-1.0)),0.72)*k.x*uCov+k.y+max(uCov-1.0,0.0)*0.9,0.0,1.0);
  }
float cloudCover(vec3 n, vec3 v, Wx w){ return cloudQuick(n,v,w,cloudPre(n,w)); }
// how much sunlight the clouds let through to a spot. slow: cloudSlow near by. On meshes with corners closer than CLOUDS_AT km
// it is worked out at the corners: the cloud map has nothing finer than some 20 km
#define CLOUDS_AT 2.0
float cloudShade(vec3 up, vec3 sun, vec4 slow){
  vec3 sp=normalize(up+sun*0.0012);
  Wx wx=wxAt(sp);
  return 1.0-0.55*smoothstep(0.32,0.75,cloudQuick(sp,slow.xyz,wx,cloudPreB(sp,wx,slow.w)));
}
`;

const list = [];
let clock = 0;

export const Weather = {
  list,
  /** something hit, or is burning, here. sign -1 drags the clouds in instead of pushing them out. hold: it is still
      going on */
  hit(dir, radiusKm, sign = 1, hold = false) {
    const a = clamp((radiusKm / R) * 1.35, 0.004, 0.32);
    for (const e of list)
      if (
        e.sign === sign &&
        Math.hypot(e.x - dir.x, e.y - dir.y, e.z - dir.z) < e.a * (hold ? 0.8 : 0.35) &&
        e.a > a * 0.6 &&
        e.a < a * 1.7
      ) {
        if (hold) {
          e.held = 0.4;
          return e;
        }
        e.t = 0;
        e.k0 = e.k;
        e.rc0 = e.rc;
        e.a = Math.max(e.a, a);
        return e;
      }
    const e = { x: dir.x, y: dir.y, z: dir.z, a, t: 0, sign, k: 0, k0: 0, rc: 0, rc0: 0, held: hold ? 0.4 : 0, still: hold };
    if (list.length >= N) {
      let w = 0;
      list.forEach((q, i) => {
        if (q.a * q.k * (q.t > 1 ? 1 : 9) < list[w].a * list[w].k * (list[w].t > 1 ? 1 : 9)) w = i;
      });
      list.splice(w, 1);
    } // the faintest one makes room
    list.push(e);
    return e;
  },
  clear() {
    list.length = 0;
  },
  /** time has been sped up: the weather goes with it, but never faster than the eye can follow */
  hurry(days, dt) {
    clock += Math.min(Math.abs(days) * 55, dt * 9);
  },
  update(dt) {
    // seen from orbit the weather runs fast, so it can be seen to move; near the ground it slows to a drift
    const alt = eye.length() - R,
      f = clamp((alt - 20) / 900, 0, 1);
    clock += dt * (0.04 + 2.4 * f * f * (3 - 2 * f));
    W.uWt.value = clock;
    let max = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      e.held -= dt;
      if (e.held > 0) e.t = Math.min(e.t + dt, 5);
      else e.t += dt;
      const t = e.t,
        a = e.a,
        fade = Math.exp(-Math.max(0, t - 10) / 38);
      e.k = Math.max(e.k0 * Math.exp(-t), Math.min(1, t * 3) * fade);
      e.rc = Math.max(e.rc0 * Math.exp(-t * 0.5), a * 1.75 * (1 - Math.exp(-t * 1.6)) * (0.45 + 0.55 * fade));
      if (t > 20 && e.k < 0.03) {
        list.splice(i, 1);
        continue;
      }
      const dome =
          Math.min(430, 2100 * a) *
          (e.still ? 0.3 : 1) *
          e.sign *
          Math.min(1, t * 3.5) *
          Math.exp(-t / 4.2) *
          (0.62 + 0.38 * Math.cos(t * 2.3)),
        rs = e.still ? 0 : Math.exp(-t / (1.6 + a * 26)) * Math.min(1, t * 5);
      e.dome = dome;
      max = Math.max(max, dome, Math.min(150, 760 * a) * rs);
    }
    // slots follow the list after any removal
    for (let i = 0; i < list.length; i++) {
      const e = list[i],
        rs = e.still ? 0 : Math.exp(-e.t / (1.6 + e.a * 26)) * Math.min(1, e.t * 5);
      W.uWx.value[i].set(e.x, e.y, e.z, e.a);
      W.uWy.value[i].set(e.a * 0.4 + e.t * (0.07 + e.a * 0.9), rs, e.rc, e.k);
      W.uWz.value[i].set(
        Math.max(0, e.dome),
        Math.min(150, 760 * e.a) * rs,
        0.55 * e.k * (1 - Math.exp(-e.t / 6)) * (e.sign < 0 ? 2.2 : 1),
        e.sign,
      );
    }
    W.uWn.value = list.length;
    W.uWmax.value = max;
  },
};
