/* The Earth's core, left behind when the planet breaks up.
   It starts as a ball of liquid metal that sloshes as the pressure comes off, then cools: plates of crust
   grow outwards from cold spots, the gaps between them narrow to glowing cracks, the cracks go out, and
   what is left is a hard, slightly lumpy iron spheroid lit by the sun.

   The look is taken from two effects in fx-lab (src/engine/effects/orbfx_list.js):
   'Magma (cracked plates)' for the plates, the cracks that open into lava, each slab tilted its own way and
   the blackbody colour ramp; and 'Magma (lit crust, glowing cracks)' for the temperature field that decides
   where the crust has set. Everything is driven by two floats: uCool (0 liquid, 1 solid) and uPh, a clock
   that runs while the metal is liquid and stops as it sets, so the surface freezes where it is. */
// Relief is real parallax at two scales: the view ray is marched down into the cracks between the plates, so their
// walls
// hide and reveal the melt as the core turns, and the plates themselves are rock-smasher materials (pom.js), basalt
// while they are young and iron once they are hard, each with its own parallax.
import { NOISE_GLSL, tNz } from '../engine/noise.js';
import * as THREE from 'three';
import { R, MOBILE, sunDir, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { ROCK_GLSL, tRock } from '../ground/pom.js';
import { S as SHADE, SHADE_V, SHADE_F, LAYER } from '../engine/shadow.js';

const CORE_R = R * 0.5;
const COOL_START = 3,
  COOL_TIME = 55; // seconds after the break-up

const WOBBLE = `uniform float uPh, uAmp, uLump;
float slosh(vec3 d){
  return sin(dot(d,vec3(1.7,2.3,-1.1))+uPh*1.3)*0.45+sin(dot(d,vec3(-2.9,1.3,2.6))-uPh*1.9+1.7)*0.3+sin(dot(d,vec3(3.1,-4.2,3.7))+uPh*2.7)*0.25;
}
float lump(vec3 d){
  return sin(dot(d,vec3(2.1,-1.4,1.9))+0.6)*0.5+sin(dot(d,vec3(-3.3,2.8,1.2))+2.1)*0.3+sin(dot(d,vec3(1.3,4.6,-3.9)))*0.2;
}
vec3 shape(vec3 d){ return d*(1.0+uAmp*slosh(d)+uLump*lump(d)); }`;

const coreMat = new THREE.ShaderMaterial({
  uniforms: {
    tRock,
    tNz,
    ...SHADE,
    uSun: { value: sunDir },
    uCool: { value: 0 },
    uPh: { value: 0 },
    uAmp: { value: 0 },
    uLump: { value: 0.018 },
  },
  vertexShader:
    LOG_PARS_V +
    SHADE_V +
    WOBBLE +
    `uniform vec3 uSun; varying vec3 vP, vN, vV, vL;
void main(){ vec3 d=normalize(position), p=shape(d);
  vec3 t1=normalize(cross(d,abs(d.z)<0.9?vec3(0.0,0.0,1.0):vec3(1.0,0.0,0.0))), t2=cross(d,t1);
  vec3 n=normalize(cross(shape(normalize(d+t1*0.03))-p,shape(normalize(d+t2*0.03))-p));
  mat3 M=mat3(modelMatrix);
  vec4 w=modelMatrix*vec4(p,1.0);
  vSh=(uShM*w).xyz;
  vP=d;
  vN=n;
  vV=(cameraPosition-w.xyz)*M;
  vL=uSun*M; // all in the core's own space, so the relief turns with it
  gl_Position=projectionMatrix*viewMatrix*w; ` +
    LOG_V +
    `}`,
  fragmentShader:
    LOG_PARS_F +
    ROCK_GLSL +
    SHADE_F +
    `uniform float uCool, uPh; varying vec3 vP, vN, vV, vL;
float h31(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
` +
    NOISE_GLSL +
    `
#define vn vno
float fbm(vec3 p){ return vn(p)*0.5+vn(p*2.03+7.1)*0.3+vn(p*4.1+3.7)*0.2; }
// distance to the edge of the cell, and the cell's id (fx-lab's mpVor)
#define h33 rnd3
vec2 vor(vec3 x,out vec3 e){ vec3 i=floor(x), f=fract(x), r1=vec3(0.0), r2=vec3(1.0), at=vec3(0.0); float d1=8.0, d2=8.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int k=-1;k<=1;k++){
    vec3 g=vec3(float(k),float(y),float(z)), r=g+h33(i+g)-f;
    float d=dot(r,r);
    if(d<d1){ d2=d1; r2=r1; d1=d; r1=r; at=g; } else if(d<d2){ d2=d; r2=r; } }
  e=normalize(r2-r1+1e-5); return vec2(dot(0.5*(r1+r2),e),h31(i+at+5.1)); } // e: which way the nearest crack lies
// fx-lab's blackbody ramp
vec3 bb(float t){
  float x=clamp(t,0.0,1.38);
  vec3 c=mix(vec3(0.0),vec3(0.25,0.006,0.0),smoothstep(0.05,0.22,x));
  c=mix(c,vec3(1.3,0.11,0.0),smoothstep(0.2,0.46,x));
  c=mix(c,vec3(3.0,1.28,0.0),smoothstep(0.44,0.72,x));
  c=mix(c,vec3(7.0,3.8,0.18),smoothstep(0.66,0.96,x));
  return mix(c,vec3(16.0,11.0,2.6),smoothstep(0.96,1.32,x));
  }
// height of the plates at a spot: 0 is the floor of a crack, 1 the top of a plate, with rounded shoulders
float plateH(float d, float gap){ return smoothstep(gap*0.75,gap+0.05,d)*(0.86+0.14*smoothstep(gap,gap+0.3,d)); }
// rock on a ball: the flat material on the two faces the surface leans to most, blended where they meet, so no seam shows
Rk onBall(vec3 p, vec3 n, vec3 V, vec3 L, float layer, float tile, float depth){
  vec3 a=abs(n), s=sign(n); float m1=max(a.x,max(a.y,a.z)), m3=min(a.x,min(a.y,a.z)), m2=a.x+a.y+a.z-m1-m3;
  vec3 A1=a.x>=m1 ? vec3(s.x,0.0,0.0) : a.y>=m1 ? vec3(0.0,s.y,0.0) : vec3(0.0,0.0,s.z);
  Rk r=rkMat(p,A1,V,L,layer,tile,depth); r.n=normalize(n+r.n-A1); float w=0.5*smoothstep(0.68,1.0,m2/m1)*smoothstep(0.0,0.12,(m2-m3)/m1);
  if(w>0.004){ vec3 b=a*(1.0-abs(A1)), A2=b.x>=max(b.y,b.z) ? vec3(s.x,0.0,0.0) : b.y>=b.z ? vec3(0.0,s.y,0.0) : vec3(0.0,0.0,s.z);
    Rk q=rkMat(p,A2,V,L,layer,tile,depth);
    r.alb=mix(r.alb,q.alb,w);
    r.n=normalize(mix(r.n,n+q.n-A2,w));
    r.h=mix(r.h,q.h,w);
    r.sh=mix(r.sh,q.sh,w);
    r.hot=mix(r.hot,q.hot,w);
    }
  return r; }
void main(){ ` +
    LOG_F +
    `
  vec3 p=normalize(vP), n=normalize(vN), V=normalize(vV), L=normalize(vL); float c=uCool;
  vec3 ad=p+vec3(sin(uPh*0.9+p.y*2.1),sin(uPh*0.7+p.z*1.7),sin(uPh*1.1+p.x*1.9))*0.09, q=ad*3.4; // the liquid carries the plates
  vec3 jag=(vec3(fbm(q*1.3),fbm(q*1.3+4.1),fbm(q*1.3+8.7))-0.5)*0.4, e, x=q+jag;
  float T=fbm(ad*1.6+vec3(0.0,uPh*0.25,0.0)), set=smoothstep(0.0,1.0,c*1.4-(T-0.5)*0.7); // how far this spot has set: cold spots first
  float gap=mix(0.62,0.032,pow(set,0.55)); // plates grow from the middle of each cell until only cracks are left
  // parallax: walk the view ray down from the plate tops until it meets the plates or the floor
  float D=0.20*smoothstep(0.02,0.45,c), nv=max(dot(n,V),0.0), fade=smoothstep(0.04,0.22,nv), hs=1.0; vec2 v1=vor(x,e);
  if(D*fade>0.004){ vec3 dv=-(V-n*nv)/max(nv,0.3)*D*fade; float ds=1.0/${MOBILE ? '6.0' : '12.0'}, z=0.0, h=1.0-plateH(v1.x,gap), z0=0.0;
    for(int i=0;i<12;i++){ if(z>=h || z>=1.0) break; z0=z; z+=ds; v1=vor(x+dv*z,e); h=1.0-plateH(v1.x,gap); }
    if(z>0.0){
      float lo=z0, hi=z;
      for(int k=0;k<${MOBILE ? 2 : 3};k++){
        float m=(lo+hi)*0.5;
        v1=vor(x+dv*m,e);
        if(1.0-plateH(v1.x,gap)>m) lo=m;
        else hi=m;
      }
      z=hi;
      v1=vor(x+dv*z,e);
      x+=dv*z;
    }
    }
  float H=plateH(v1.x,gap); vec3 off=(x-q-jag)/3.4, ph=p+off; // where on the ball the ray really landed
  // and a short walk towards the sun: the plates throw shadows into the cracks
  float nl=dot(n,L);
  if(D>0.004 && nl>0.0 && H<0.9){
    vec3 dl=(L-n*nl)/max(nl,0.25)*D*(1.0-H), et;
    float s=0.0;
    for(int i=1;i<=2;i++){
      float k=float(i)*0.4;
      s=max(s,(plateH(vor(x+dl*k,et).x,gap)-mix(H,1.0,k))*(1.4-k));
    }
    hs=1.0-clamp(s*2.2,0.0,0.9);
  }
  hs*=sunShade();
  float hue=fbm((ad+off)*3.0+vec3(0.0,-uPh*0.5,uPh*0.2)), boil=smoothstep(0.28,0.70,hue);
  float liq=1.0-smoothstep(0.55,0.95,c), vein=1.0; // while it is liquid: a fine web of brighter streams folded through the boiling cells
  if(liq>0.01){
    float w1=fbm((ad+off)*7.0+hue*2.4+vec3(uPh*0.35,0.0,-uPh*0.3)), w2=fbm((ad+off)*15.0-hue*3.0+vec3(0.0,uPh*0.5,0.0));
    vein=mix(1.0,0.52+0.55*pow(1.0-abs(w1*2.0-1.0),3.0)+0.55*(w2-0.35),liq);
  }
  float crust=smoothstep(0.12,0.5,H), molten=1.0-crust;
  float skin=smoothstep(0.5,0.15,hue)*molten*smoothstep(0.05,0.5,c); // a dull skin on liquid that is cooling
  float tm=mix(0.98,0.42,smoothstep(0.0,0.7,c))*(0.5+0.62*boil-0.26*(1.0-smoothstep(0.0,0.16,v1.x))*(1.0-smoothstep(0.0,0.3,c)))*(1.0-skin*0.5)*(1.0-smoothstep(0.82,1.0,c)*0.75)*vein; // boiling cells with darker sinking edges
  vec3 em=bb(tm)*molten*0.17*mix(vec3(1.0),vec3(1.25,0.62,0.9),liq);
  em+=vec3(1.6,0.26,0.012)*(1.0-smoothstep(0.1,1.0,H))*crust*(1.0-c)*(1.0-c)*1.1; // the melt lights the walls of the cracks from below
  em+=bb(0.34*(1.0-set))*crust*0.2; // new crust is still red hot
  // plates: basalt slag at first; each turns to bare iron in its own time
  float metal=smoothstep(0.0,0.40,c-0.40-0.2*v1.y);
  vec3 tilt=normalize(vec3(h31(vec3(v1.y*91.7,1.0,2.0)),h31(vec3(v1.y*13.1,3.0,5.0)),h31(vec3(v1.y*47.3,7.0,1.0)))-0.5), et=e-n*dot(e,n);
  float slope=clamp((plateH(v1.x+0.02,gap)-plateH(v1.x-0.02,gap))/0.04*D,0.0,2.2);
  vec3 nn=normalize(n+(tilt-n*dot(tilt,n))*0.22*crust+et*slope); // the walls face the crack, and each slab is tilted its own way
  // both materials are lit and faded one into the other while a plate is turning; before and after that only one is worked out
  vec3 lit=vec3(0.0), wear=vec3((0.6+0.8*v1.y)*mix(0.45,1.0,H));
  if(metal<0.996){
    Rk rk=onBall(ph+tilt*0.7,n,V,L,5.0,2.1,0.075);
    rk.n=normalize(nn+(rk.n-n));
    rk.sh*=hs;
    rk.alb*=wear*0.9;
    lit+=rockLit(rk,V,L,5.0,0.0,0.07)*(1.0-metal);
  }
  if(metal>0.004){
    Rk rk=onBall(ph+tilt*0.7,n,V,L,2.0,2.1,0.075);
    rk.n=normalize(nn+(rk.n-n));
    rk.sh*=hs;
    rk.alb*=wear*0.42;
    lit+=rockLit(rk,V,L,2.0,0.0,0.07)*metal;
  }
  gl_FragColor=vec4(lit*crust+em,1.0+max(em.r,max(em.g,em.b))); }`,
});

export function makeCore(eye) {
  const mat = coreMat.clone();
  mat.uniforms.tRock = tRock;
  mat.uniforms.tNz = tNz;
  mat.uniforms.uSun.value = sunDir;
  Object.assign(mat.uniforms, SHADE);
  let mesh = null,
    ph = 0;
  function start(group) {
    stop(group);
    ph = Math.random() * 20;
    mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), mat);
    mesh.frustumCulled = false;
    mesh.layers.enable(LAYER);
    mesh.scale.set(CORE_R, CORE_R, CORE_R * 0.97);
    group.add(mesh);
    update(0, 0);
  }
  function stop(group) {
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
      mesh = null;
    }
  }
  /** 0 liquid, 1 solid iron */
  const coolAt = t => {
    const c = Math.min(1, Math.max(0, (t - COOL_START) / COOL_TIME));
    return c * c * (3 - 2 * c);
  };
  function update(t, dt) {
    if (!mesh) return;
    const c = coolAt(t),
      fluid = (1 - c) * (1 - c),
      U = mat.uniforms;
    ph += dt * (0.25 + 1.5 * fluid) * (c < 1 ? 1 : 0) * fluid; // the clock stops as it sets
    U.uPh.value = ph;
    U.uCool.value = c;
    U.uAmp.value = 0.1 * Math.exp(-t / 9) + 0.022 * fluid;
    const s = CORE_R * (1 + 0.07 * Math.exp(-t * 0.45) * Math.cos(t * 2.4)); // it rings as the pressure comes off
    mesh.scale.set(s, s, s * 0.97);
    mesh.rotation.z += dt * 0.04;
    mesh.position.copy(eye).negate();
  }
  /** the liquid core as it looks from the bottom of a shaft, before the planet has broken: same material, still molten */
  let seen = null;
  const view = () => {
    if (!seen) {
      seen = mat.clone();
      seen.uniforms.tRock = tRock;
      seen.uniforms.tNz = tNz;
      Object.assign(seen.uniforms, SHADE);
      seen.uniforms.uSun.value = sunDir;
      seen.uniforms.uCool.value = 0;
      seen.uniforms.uAmp.value = 0;
      seen.side = THREE.DoubleSide;
    }
    return seen;
  };
  const tick = dt => {
    if (seen) seen.uniforms.uPh.value += dt * 1.2;
  };
  return { CORE_R, start, stop, coolAt, update, view, tick };
}
