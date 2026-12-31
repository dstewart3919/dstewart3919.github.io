/* Near the speed of light the sky itself changes: starlight comes in more and more from ahead, so the stars crowd
   together in front of the ship and thin out behind, blue and bright in front, red and dim at the back. k is the speed
   as a share of the speed of light, U.uRel = the way the ship goes (in the sky's own frame) and k.
   The jump drive pushes it up as well, so the stars gather ahead before the tunnel opens and spread out again as the
   ship brakes. */
import * as THREE from 'three';
import { state } from '../engine/world.js';
import { Jump } from './jump.js';

const C = 299792,
  q = new THREE.Quaternion(),
  v = new THREE.Vector3();
export const U = { uRel: { value: new THREE.Vector4(0, 0, -1, 0) } },
  now = { k: 0 };

/* seen: from the direction you look in to the one the light really comes from. sent: the other way round. shift: how
   much bluer (above 1) or redder */
export const REL_GLSL = `uniform vec4 uRel; float relShift(vec3 d){ return sqrt(1.0-uRel.w*uRel.w)/(1.0-uRel.w*dot(d,uRel.xyz)); }
vec3 relBend(vec3 d, float b){
  float c=dot(d,uRel.xyz);
  vec3 s=d-uRel.xyz*c;
  float l=length(s);
  if(l<1e-5) return d;
  float k=clamp((c+b)/(1.0+b*c),-1.0,1.0);
  return uRel.xyz*k+s*(sqrt(max(1.0-k*k,0.0))/l);
}
vec3 relTint(float D){
  float x=log2(D);
  return pow(D,1.1)*(x>0.0 ? mix(vec3(1.0),vec3(0.50,0.74,1.45),min(x*0.55,1.0)) : mix(vec3(1.0),vec3(1.35,0.50,0.26),min(-x*0.55,1.0)));
}
`;

export function update(dt, ship, sky) {
  const fl = state.mode === 'flight',
    j = Jump.near !== null ? 0.85 * Jump.rush : Jump.on ? 0.9 * Math.pow(Jump.push, 1.3) * (Jump.phase === 'tunnel' ? 0 : 1) : 0,
    want = fl ? Math.max(j, Math.min(0.92, ship.speed / C)) : 0;
  now.k += (want - now.k) * (1 - Math.exp(-dt * (Jump.on ? 14 : 2.5)));
  if (now.k < 0.004) now.k = 0;
  sky.getWorldQuaternion(q).invert();
  v.copy(ship.f).applyQuaternion(q);
  U.uRel.value.set(v.x, v.y, v.z, now.k);
}
