/* The eye as a pane of glass that can stand half in the sea (v110). While it goes through the surface the waterline
   crosses the picture: below it is the picture from under water (undersea.js), above it the one from the air, and the
   two pictures of the surface itself (surf.js) are cut along the same line. Coming up, a sheet of water runs off the
   glass, then drops. One pass, and only while there is something to see. */
import * as THREE from 'three';
import { R, V3, clamp } from '../engine/world.js';

const G = 9; // m: how large the pane is, for a ship of this size

export const U = {
  uLx: { value: 0 }, // 1: the waterline is in the picture
  // how high its middle stands over the water, m; what a step across and up adds; the picture's shape
  uLn: { value: new THREE.Vector4(1e3, 0, 0, 1) },
  uLr: { value: new THREE.Vector2(1, 1) }, // one over the picture's size
  uLt: { value: 0 },
};

export const Lens = {
  /** -1: under, 0: half in, 1: in the air */
  at: 1,
  wet: 0, // water on the glass, 1: it has just come up
  age: 0,
  G,
};

export const LENS_GLSL = `
uniform float uLx, uLt; uniform vec4 uLn; uniform vec2 uLr;
// how high this point of the pane stands over the water, m
float lensAt(vec2 uv){
  vec2 q=uv*2.0-1.0;
  float s=q.x*uLn.w;
  return uLn.x+uLn.y*q.x+uLn.z*q.y-(sin(s*2.6+uLt*2.1)*0.55+sin(s*6.1-uLt*3.4+1.0)*0.24+sin(s*13.0+uLt*5.2)*0.10);
}`;

const _x = new V3(),
  _u = new V3();

/** once a frame. eye: from the world's middle, km. q: how the eye is turned. on: is there a sea it may go into */
export function update(dt, eye, q, camera, on) {
  Lens.age += dt;
  U.uLt.value += dt;
  const was = Lens.at,
    l = eye.length(),
    m = (l - R) * 1000;
  if (!on || Math.abs(m) > 40) Lens.at = on && m < 0 ? -1 : 1;
  else {
    _u.copy(eye).divideScalar(l);
    const ty = Math.tan((camera.fov * Math.PI) / 360),
      tx = ty * camera.aspect,
      x = _x.set(1, 0, 0).applyQuaternion(q).dot(_u) * tx * G,
      y = _x.set(0, 1, 0).applyQuaternion(q).dot(_u) * ty * G,
      z = _x.set(0, 0, -1).applyQuaternion(q).dot(_u) * G,
      reach = Math.abs(x) + Math.abs(y) + 1;
    U.uLn.value.set(m + z, x, y, camera.aspect);
    Lens.at = m + z > reach ? 1 : m + z < -reach ? -1 : 0;
  }
  U.uLx.value = Lens.at === 0 ? 1 : 0;
  if (Lens.at === -1) Lens.wet = 0;
  else if (Lens.at === 0) Lens.wet = 1;
  else if (was < 1 && on) Lens.wet = 1;
  else Lens.wet = Math.max(0, Lens.wet - dt / 4.2);
  if (!on && Lens.at === 1 && was < 1) Lens.wet = 0;
  return Lens.at;
}

/** spray on the glass. k: 0..1 */
Lens.spray = k => {
  if (Lens.at === 1) Lens.wet = Math.max(Lens.wet, clamp(k, 0, 0.55));
};

export const LENS_FS = `precision highp float; varying vec2 vUv;
uniform sampler2D t; uniform float uWet;
${LENS_GLSL}
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){
  vec2 i=floor(p), f=p-i;
  f=f*f*(3.0-2.0*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);
}
// how thick the water lies here: what is left of the sheet, drops that run, drops that stand
float film(vec2 p, float w){
  float a=smoothstep(0.55,1.0,w), s=0.0;
  if(a>0.0){ // the sheet: long folds that slide down and tear open
    float y=p.y+uLt*0.55, n=n2(vec2(p.x*5.0+n2(vec2(p.x*2.0,y*1.3))*2.0,y*1.7))*0.65+n2(vec2(p.x*13.0,y*3.6+uLt*0.4))*0.35;
    s=smoothstep(1.02-a*1.05,1.32-a*1.05,n)*a*1.3;
  }
  float c=p.x*9.0, id=floor(c), r=h1(vec2(id,3.0));
  if(r<w*1.15){ // runs: a head and its wet track
    float sp=0.16+0.30*h1(vec2(id,7.0)), y=p.y*1.0+uLt*sp+r*9.0+0.05*sin(uLt*3.0+r*40.0), k=floor(y/1.3), f=y-k*1.3, x=c-id-0.5+0.16*sin(p.y*9.0+r*30.0)+(h1(vec2(id,k))-0.5)*0.4;
    float hd=length(vec2(x/9.0,(f-0.12)*0.62)), tr=smoothstep(0.08,0.40,f)*smoothstep(0.95,0.35,f)*exp(-x*x*220.0)*(0.25+0.75*smoothstep(0.30,0.75,n2(vec2(id*7.0+x*9.0,p.y*40.0))));
    s=max(s,max(sqrt(max(1.0-hd*hd*2600.0,0.0)),tr*0.42)*smoothstep(0.0,0.25,w));
  }
  for(int i=0;i<2;i++){ // standing drops, drying up
    float g=i==0 ? 15.0 : 31.0;
    vec2 q=p*g+float(i)*7.3, o=floor(q), f=q-o-0.5;
    float z=h1(o+float(i)*17.0), rad=(0.10+0.28*h1(o+5.0))*smoothstep(z*0.9,z*0.9+0.25,w);
    f+=(vec2(h1(o+1.0),h1(o+2.0))-0.5)*0.22;
    f.y*=0.9;
    if(rad>0.02) s=max(s,sqrt(max(1.0-dot(f,f)/(rad*rad),0.0))*0.8);
  }
  return s;
}
void main(){
  vec2 uv=vUv, o=vec2(0.0);
  float dark=1.0, spark=0.0, soft=0.0;
  if(uLx>0.5){ // the waterline: the water climbs the glass, and its curved edge squeezes what is behind it
    float d=lensAt(uv)/max(length(vec2(uLn.y/uLn.w,uLn.z))*2.0,1e-3), up=uLn.z<0.0 ? -1.0 : 1.0;
    float e=d<0.0 ? exp(d*26.0) : exp(-d*46.0);
    o.y+=(d<0.0 ? -0.070 : 0.045)*e*e*up;
    dark*=1.0-0.62*exp(-pow((d+0.004)/0.0055,2.0));
    spark+=0.9*exp(-pow((d-0.0075)/0.0035,2.0))+0.16*exp(-pow((d+0.020)/0.008,2.0));
  }
  if(uWet>0.004){
    vec2 p=vec2(uv.x*uLn.w,uv.y);
    float air=uLx>0.5 ? smoothstep(0.0,2.5,lensAt(uv)) : 1.0;
    if(air>0.0){
      const float E=0.0016;
      float a=film(p,uWet), b=film(p+vec2(E,0.0),uWet), c=film(p+vec2(0.0,E),uWet);
      vec2 g=vec2(b-a,c-a)/E;
      g*=min(1.0,38.0/max(length(g),1e-3))*air;
      o-=g*0.0016;
      dark*=1.0-0.22*smoothstep(8.0,38.0,length(g))*air;
      spark+=0.10*smoothstep(14.0,36.0,dot(g,vec2(-0.5,-0.86)))*air;
      soft=smoothstep(0.6,1.0,uWet)*air*0.004;
    }
  }
  vec3 c=texture2D(t,clamp(uv+o,0.001,0.999)).rgb;
  if(soft>0.0) c=0.4*c+0.3*texture2D(t,clamp(uv+o+vec2(soft,soft*1.6),0.001,0.999)).rgb+0.3*texture2D(t,clamp(uv+o-vec2(soft,-soft*1.3),0.001,0.999)).rgb;
  float lum=dot(texture2D(t,vec2(uv.x,min(uv.y+0.18,0.98))).rgb,vec3(0.3,0.6,0.1));
  gl_FragColor=vec4(c*dark+spark*min(lum,1.2)*vec3(0.85,0.95,1.0),1.0);
}`;
