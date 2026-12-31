/* The black hole in the middle of the galaxy: one piece of shader that follows each ray of light as the hole's pull
   bends it, used twice.
   - on the star map (milky.js), as before, and
   - as a place you fly to (HOLE in worlds.js): drawn at full size behind the ship (post.js), so the ship is a speck in
     front of it.
   Lengths here are in radii of the hole (its edge of no return is 1). A ray is stepped with the pull that light truly
   feels round a hole that does not spin, so everything comes out by itself: the black shadow two and a half times
   wider than the hole, the far side of the disc lifted up over the top and folded under the bottom, the thin bright
   ring of light that went round once before leaving, and the sky behind wrapped into arcs.
   The disc: thin, hottest at its inner edge at 3 radii, the side turning towards you brighter and bluer and the other
   dimmer and redder, streams falling in from the inner edge, a haze above and below it, and two hot spots circling
   close in (such flares are seen round the real one).
   Shown far brighter than life: the real one is dim. */
import * as THREE from 'three';
import { V3, MOBILE, eye, state } from '../engine/world.js';
import * as Bend from './bendtable.js';

export const BRS = 0.07; /* the hole's radius in the place's own units: the place is as wide as the hole's surroundings out to 14 radii */
const f1 = x => x.toFixed(2);

/** the shader text. steps: how many steps a ray may take; reach: beyond this many radii a ray runs straight */
export const trace = (steps, reach) => `
float bhH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float bhN(vec2 x, float per){
  vec2 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  vec2 a=vec2(mod(i.x,per),i.y), b=vec2(mod(i.x+1.0,per),i.y);
  return mix(mix(bhH(a),bhH(b),f.x),mix(bhH(a+vec2(0,1)),bhH(b+vec2(0,1)),f.x),f.y);
}
/* the glowing gas, drawn into streaks as the inner parts lap the outer ones. Two copies take turns, or it would wind up without end */
float bhGas(float r, float a){
  float s=0.0;
  for(int k=0;k<2;k++){
    float ph=fract(uT*0.045+float(k)*0.5), w=1.0-abs(2.0*ph-1.0), A=(a+(ph-0.5)*108.9/pow(r,1.5))/6.2831853+float(k)*0.37;
  float n=0.46*bhN(vec2(A*9.0,r*2.6+float(k)*7.0),9.0)+0.27*bhN(vec2(A*22.0,r*6.0),22.0)+0.15*bhN(vec2(A*48.0,r*13.0),48.0)+0.12*bhN(vec2(A*110.0,r*27.0),110.0);
  s+=w*n;
  }
  return s;
  }
vec3 bhHeat(float h){
  vec3 k=mix(vec3(0.85,0.13,0.02),vec3(1.0,0.46,0.13),smoothstep(0.12,0.50,h));
  k=mix(k,vec3(1.0,0.84,0.58),smoothstep(0.45,0.95,h));
  return mix(k,vec3(0.76,0.87,1.0),smoothstep(1.0,1.9,h));
}
/* the disc where a ray goes through it. c: the place, R: how far out, v: the way the ray runs there */
void bhDisc(vec3 c, float R, vec3 v, inout vec3 col, inout float T){ float an=atan(dot(c,uAy),dot(c,uAx)), g=bhGas(R,an);
          float den=smoothstep(2.65,3.12,R)*(1.0-smoothstep(5.5,11.0,R+(g-0.5)*4.0)), plunge=smoothstep(1.6,2.0,R)*(1.0-smoothstep(2.6,3.1,R))*0.25*smoothstep(0.42,0.75,g);
          vec3 w=normalize(cross(uAz,c))*sqrt(0.5/max(R-1.0,0.6));
          float dop=sqrt(max(1.0-1.0/R,0.02))*sqrt(max(1.0-dot(w,w),0.05))/(1.0+dot(w,v)); /* the side that comes towards you is brighter and bluer */
          float spot=0.0;
          for(int k=0;k<2;k++){
            float R0=k==0 ? 3.9 : 5.7, a0=uT*4.9/pow(R0,1.5)+float(k)*2.4, da=atan(sin(an-a0),cos(an-a0));
            spot+=exp(-da*da*R0*R0/(k==0 ? 0.22 : 0.5)-(R-R0)*(R-R0)/(k==0 ? 0.16 : 0.3));
          }
          float heat=pow(3.0/R,0.75)*dop*(1.0+0.9*spot), rim=1.0+1.5*exp(-(R-3.05)*(R-3.05)*7.0);
          float al=clamp((den*(0.15+1.3*smoothstep(0.15,0.72,g))+plunge)*0.95+spot*0.5,0.0,1.0);
          col+=T*al*bhHeat(heat)*(0.20+1.0*g+2.2*spot)*pow(heat,2.4)*rim*3.4;
          T*=1.0-al;
          }
${
  Bend.OLD
    ? `/* o: where the eye is, rd: the way it looks. col: light gathered on the way, T: how much from behind still gets through, d: the way the ray leaves, dead: it fell in */
void holeTrace(vec3 o, vec3 rd, out vec3 col, out float T, out vec3 d, out float dead){ col=vec3(0.0); T=1.0; dead=0.0; d=rd; vec3 p=o, v=rd;
  { float b=dot(p,v), q=dot(p,p)-${f1(reach * reach)}; if(q>0.0){ float h=b*b-q; if(h<0.0 || b>0.0) return; p+=v*(-b-sqrt(h)); } }
  vec3 L=cross(p,v); float h2=dot(L,L), done=0.0;
  for(int i=0;i<${steps};i++){ if(done<0.5){ float r=length(p); if(r<1.015 && dot(p,v)<0.0){ dead=1.0; done=1.0; } else if(r>${f1(reach + 0.5)} && dot(p,v)>0.0) done=1.0; else {
      float dl=clamp(0.10*(r-0.72),0.025,1.2), y0=dot(p,uAz); v+=-1.5*h2*p/pow(r,5.0)*dl*0.5; vec3 pn=p+v*dl; float rn=length(pn); v+=-1.5*h2*pn/pow(rn,5.0)*dl*0.5; float y1=dot(pn,uAz);
      { float R=length(p-uAz*y0), hg=0.045*R+0.03; col+=T*vec3(1.0,0.52,0.20)*exp(-abs(y0)/hg)*smoothstep(2.3,3.2,R)*(1.0-smoothstep(6.0,11.0,R))*dl*0.030*pow(3.0/max(R,1.0),1.5); } /* the haze over and under the disc */
      if(y0*y1<0.0){ vec3 c=mix(p,pn,y0/(y0-y1)); float R=length(c); if(R>1.6 && R<11.0){ bhDisc(c,R,normalize(v),col,T); } }
      p=pn; } } }
  d=normalize(v); }`
    : Bend.GLSL
}`;

/* the sky in the middle of the galaxy, for the place: old golden stars on every side, a few young blue ones, torn
   dust, the glow of the plane */
const SKY = `float bhH3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float bhV3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(bhH3(i),bhH3(i+vec3(1,0,0)),f.x),mix(bhH3(i+vec3(0,1,0)),bhH3(i+vec3(1,1,0)),f.x),f.y),mix(mix(bhH3(i+vec3(0,0,1)),bhH3(i+vec3(1,0,1)),f.x),mix(bhH3(i+vec3(0,1,1)),bhH3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float bhF(vec3 p){ return 0.5*bhV3(p)+0.3*bhV3(p*2.1+7.0)+0.2*bhV3(p*4.3+3.0); }
vec3 bhSky(vec3 d){
  vec3 c=vec3(0.0);
  for(int k=0;k<4;k++){
    float s=k==0 ? 24.0 : k==1 ? 55.0 : k==2 ? 118.0 : 235.0;
    vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
    float r=bhH3(i);
    if(r>0.76){
      vec3 o=f-(vec3(bhH3(i+3.0),bhH3(i+5.0),bhH3(i+8.0))-0.5)*0.6;
      float b=pow(bhH3(i+7.0),5.0), hue=bhH3(i+11.0);
      c+=(hue<0.58 ? vec3(1.0,0.64,0.36) : hue<0.84 ? vec3(1.0,0.90,0.74) : vec3(0.60,0.77,1.0))*exp(-dot(o,o)*(k==0 ? 760.0 : k==1 ? 280.0 : k==2 ? 115.0 : 46.0))*(0.22+10.0*b);
      }
      }
  float n=bhF(d*2.4), n2=bhF(d*6.0+3.0), band=exp(-d.z*d.z*5.0), dust=smoothstep(0.42,0.66,n*0.6+n2*0.4+0.12*band);
  c*=1.0-0.82*dust;
  c+=vec3(0.50,0.29,0.16)*(0.07+0.50*band)*(0.3+1.4*n*n)*(1.0-0.75*dust);
  c+=vec3(0.50,0.16,0.14)*smoothstep(0.58,0.85,bhF(d*3.3+9.0))*0.03*band;
  return c;
  }`;

export const U = {
  uO: { value: new V3() },
  uX: { value: new V3() },
  uY: { value: new V3() },
  uZ: { value: new V3() },
  uAx: { value: new V3(1, 0, 0) },
  uAy: { value: new V3(0, 1, 0) },
  uAz: { value: new V3(0.26, 0.1, 0.96).normalize() },
  uT: { value: 0 },
  tBends: Bend.T,
  uFall: { value: 0 } /* how far the ship has fallen in, 0 to 1: light coming down after it is blue and bright (plunge.js) */,
};

{
  const z = U.uAz.value,
    x = new V3(1, 0, 0).addScaledVector(z, -z.x).normalize();
  U.uAx.value.copy(x);
  U.uAy.value.crossVectors(z, x);
} /* the disc is tipped a little out of the galaxy's plane */

/** the whole picture behind the ship at the place: no blending, it is the sky there */
export const FS =
  `uniform vec3 uO, uX, uY, uZ, uAx, uAy, uAz; uniform float uT, uFall; varying vec2 vUv;` +
  SKY +
  trace(MOBILE ? 100 : 160, 14.5) +
  `
void main(){ vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), col, d; float T, dead;
  {
    float r=length(uO), c=dot(rd,uO/r);
    rd=normalize(rd+uO/r*c*(mix(1.0,sqrt(max(1.0-1.0/r,0.0)),smoothstep(5.0,2.5,r))-1.0));
  }
  /* what someone hanging there would see: the closer to the edge, the more the light from outside crowds together overhead, until all the sky is a point (exact for a hole that does not spin) */
  holeTrace(uO,rd,col,T,d,dead); vec3 sky=dead>0.5 ? vec3(0.0) : bhSky(d);
  vec3 c=col*0.50+T*sky*0.9;
  c=mix(c,(c*vec3(0.75,1.05,1.75)+dot(c,vec3(0.4))*vec3(0.10,0.25,0.75))*(1.0+0.7*uFall),uFall);
  gl_FragColor=vec4(min(c,vec3(5.0)),1.0);
  }`;

/** set up the drawing: the camera, and where the eye is, counted in radii of the hole */
export function aim(camera, at) {
  Bend.need();
  const e = camera.matrixWorld.elements,
    t = Math.tan((camera.fov * Math.PI) / 360);
  U.uX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
  U.uY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
  U.uZ.value.set(-e[8], -e[9], -e[10]);
  U.uT.value = state.t % 4000;
  U.uO.value
    .copy(eye)
    .sub(at.C)
    .divideScalar(at.R * BRS);
}

/** how thick the disc's gas is where the ship is (0 to 1): it drags and heats the hull. p: from the middle, in the
    place's own units */
export function gasAt(p) {
  const q = p.clone().divideScalar(BRS),
    z = q.dot(U.uAz.value),
    R = Math.sqrt(Math.max(0, q.lengthSq() - z * z));
  return (
    THREE.MathUtils.smoothstep(R, 2.6, 3.2) *
    (1 - THREE.MathUtils.smoothstep(R, 6, 10.5)) *
    Math.exp(-Math.abs(z) / (0.05 * R + 0.04)) *
    0.9
  );
}
