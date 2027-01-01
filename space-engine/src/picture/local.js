/* Brightness settled area by area (v119, after Unreal Engine's Local Exposure): what lies in the dark is lifted until
   it can be read, a glaring stretch is held back, and neither touches the other. The picture is boiled down to a small
   one of how bright each area is, in stops. A guided filter keeps that map to the edges of things, so no halo stands
   round the ship or along the horizon, and the grain within an area keeps its full contrast. The sky is
   never lifted, or black space turns grey (v119 did that), nor is the night side seen from orbit.
   localStorage 'space-engine-exposure'='flat' is the picture of v118. */
import * as THREE from 'three';
import { EXPOSURE_FLAT } from '../engine/settings.js';

const LUM = 'float stops(vec3 c){ return log2(max(dot(c,vec3(0.25,0.60,0.15)),0.0)+0.0002); }\n';

const BOIL = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
${LUM}
void main(){
  vec2 s=vec2(0.0);
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){
    float l=stops(min(texture2D(t,vUv+(vec2(float(x),float(y))-1.5)*0.25*px).rgb,vec3(64.0)));
    s+=vec2(l,l*l);
  }
  gl_FragColor=vec4(s/16.0,0.0,1.0);
}`;

// nine taps between the points: a bell 17 points wide. FIT turns the mean and the mean square into the filter's two
// numbers
const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
void main(){
  vec2 s=texture2D(t,vUv).rg*0.14, w=vec2(0.0);
  s+=(texture2D(t,vUv+px*1.45).rg+texture2D(t,vUv-px*1.45).rg)*0.23;
  s+=(texture2D(t,vUv+px*3.40).rg+texture2D(t,vUv-px*3.40).rg)*0.14;
  s+=(texture2D(t,vUv+px*5.35).rg+texture2D(t,vUv-px*5.35).rg)*0.06;
#ifdef FIT
  float v=max(s.y-s.x*s.x,0.0), a=v/(v+1.6);
  s=vec2(a,s.x*(1.0-a));
#endif
  gl_FragColor=vec4(s,0.0,1.0);
}`;

/** for the last pass (post_shaders.js) */
export const LOCAL = EXPOSURE_FLAT
  ? 'vec3 settle(vec3 c){ return c; }\n'
  : `uniform sampler2D tLocal; uniform vec3 uLocal; // how far darks are lifted, how far brights are held; the picture's exposure in stops
${LUM}
vec3 settle(vec3 c){
  if(uLocal.x+uLocal.y<=0.0) return c;
  vec2 g=texture2D(tLocal,vUv).rg;
  float s=g.x*stops(c)+g.y+uLocal.z;
  float up=min(max(-3.6-s,0.0)*0.55,2.3)*smoothstep(-12.0,-9.0,s), down=min(max(s-0.3,0.0)*0.45,0.8);
  // alpha says how far a place may be lifted: 1 the ship and the ground near by, a half the sky and the globe from orbit (post_shaders.js)
  if(up>0.0) up*=clamp(2.0*texture2D(tColor,vUv).a-1.0,0.0,1.0);
  return c*exp2(up*uLocal.x-down*uLocal.y);
}
`;

export function makeLocal({ mat, pass, rt }, F) {
  if (EXPOSURE_FLAT) return null;
  const U = () => ({ t: { value: null }, px: { value: new THREE.Vector2() } }),
    boil = mat(BOIL, U()),
    blur = mat(BLUR, U()),
    fit = mat(BLUR, U(), { defines: { FIT: 1 } });
  let a = null,
    b = null;
  F.tLocal = { value: null };
  F.uLocal = { value: new THREE.Vector3() };
  const run = (m, from, x, y, to) => {
    m.uniforms.t.value = from.texture;
    m.uniforms.px.value.set(x, y);
    pass(m, to);
  };
  return {
    mats: [boil, blur, fit],
    size(W, H) {
      a?.dispose();
      b?.dispose();
      const w = Math.max(16, W >> 4),
        h = Math.max(16, H >> 4);
      a = rt(w, h);
      b = rt(w, h);
    },
    /** lit: the picture before bloom. up, down: how much of each, 0..1 */
    draw(lit, up, down) {
      F.uLocal.value.set(up, down, Math.log2(Math.max(F.uExposure.value, 0.01)));
      F.tLocal.value = null;
      if (up + down <= 0) return;
      const x = 1 / a.width,
        y = 1 / a.height;
      run(boil, lit, x, y, a);
      run(blur, a, x, 0, b);
      run(fit, b, 0, y, a);
      run(blur, a, x, 0, b);
      run(blur, b, 0, y, a);
      F.tLocal.value = a.texture;
    },
  };
}
