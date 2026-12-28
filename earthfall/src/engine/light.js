/* How much sunlight reaches a place. One rule for everything that is lit by the sun: the ground, the sea, the clouds,
   the air and the ship.
   Light.col is the sun's own colour and strength (1,1,1 as it is today; orange when it has swollen into a giant;
   nothing at all once it is dead: star.js).
   Each world has uOcc: the body that can stand in the way (the Moon for the Earth, the Earth for the Moon), so an
   eclipse is the true shadow of a true ball, dark in the middle and soft at the edge, and moves over the ground as the
   worlds move (clock.js). */
import { V3, V4 } from './world.js';

export const Light = { col: new V3(1, 1, 1) };

/** a world's uniforms: uOcc = middle of the body in the way, in this world's units, and its radius (0: none); uRed =
    the light left in the middle of the shadow */
export const makeLight = () => ({
  uLit: { value: Light.col },
  uOcc: { value: V4() },
  uRed: { value: new V3(0.01, 0.011, 0.014) },
});

const SUN_ANG = 0.0047; // the sun's true radius in the sky, radians

export const LIGHT_GLSL = `uniform vec3 uLit, uRed; uniform vec4 uOcc;
// p: a point, seen from the world's middle, in its own units. s: towards the sun
vec3 sunAt(vec3 p, vec3 s){
  if(uOcc.w<=0.0) return uLit;
  vec3 v=uOcc.xyz-p;
  float l=length(v);
  v/=l;
  if(dot(v,s)<0.995) return uLit;
  float a=uOcc.w/l, d=length(v-s);
  return uLit*mix(uRed,vec3(1.0),smoothstep(a-${SUN_ANG},a+${SUN_ANG},d));
}
`;

const _v = new V3();

/** the same, for one point (km units of world w). Returns 0..1, how much of the sun is showing */
export function sunShare(w, p, sun) {
  const o = w.light.uOcc.value;
  if (o.w <= 0) return 1;
  _v.set(o.x, o.y, o.z).sub(p);
  const l = _v.length();
  _v.divideScalar(l);
  if (_v.dot(sun) < 0.99) return 1;
  const a = o.w / l,
    d = _v.sub(sun).length(),
    t = Math.max(0, Math.min(1, (d - a + SUN_ANG) / (2 * SUN_ANG)));
  return t * t * (3 - 2 * t);
}
