/* The blast of a dying star, on its way. It takes time: about 14 seconds to the Earth, 20 to Mars, 50 to Jupiter, over
   three minutes to Neptune (really it would be days and months).
     before    you see it coming as a ring that bends the stars behind it (post.js draws it: ring)
     here      as it goes through you, if you are at a world, the picture ripples once, without a sound
     a world   its air is torn off and streams away behind it, the side that faces the star catches fire, clouds on a
               giant are blown into waves, and it loses a quarter of its strength
   Rebuilding the star gives the worlds their air back; the burns stay until they are rebuilt themselves. True km. */
import * as THREE from 'three';
import { V3, eye, state as game, SUN_AT, clamp, sstep, LATE, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { WORLDS, hereabouts } from '../worlds/worlds.js';
import * as Sun from './sun.js';

export const Front = { r: 0, on: false, k: 0, at: SUN_AT },
  events = { reach() {} };
export const group = new THREE.Group();
let struck = new Map(),
  passed = false;

const running = [],
  _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _m = new THREE.Matrix4();

const REACH = g => 1.5e8 * Math.pow(Math.max(0, g) / 14, 1.3);

const wakes = [0, 1].map(() => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      ...GLOW,
      uniforms: { ...LATE.U, tS: Sun.skin, uK: { value: 0 }, uT: { value: 0 }, uC: { value: new V3(1, 1, 1) }, uG: { value: 0 } },
      vertexShader:
        LOG_PARS_V +
        `varying vec2 q; void main(){ q=vec2(position.x+0.5,position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        `uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP, uC; uniform float uK, uT, uG; varying vec2 q; void main(){ ` +
        LOG_F +
        `
 if(uSceneP.z<0.5 || gl_FragDepth*0.9999>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float x=q.x, y=q.y, w=0.42+0.5*x, e=abs(y)/w;
 if(x>uG || e>1.0) discard;
 float n=texture2D(tS,vec2(x*0.55-uT*0.42,y*0.33+0.1)).g, m=texture2D(tS,vec2(x*1.3-uT*0.9,y*0.9+n*0.12)).b;
 float skin=exp(-pow((e-0.78+0.30*x)/0.17,2.0)), body=(1.0-smoothstep(0.55,1.0,e));
 float d=(skin*1.1+body*0.35)*(0.15+1.7*n*m+0.5*pow(n,3.0))*smoothstep(0.0,0.05,x)*pow(1.0-x,1.4)*(1.0-smoothstep(uG-0.18,uG,x));
 gl_FragColor=vec4(mix(uC,vec3(1.0,0.72,0.42),0.30*(1.0-x))*d*uK*0.95,1.0);
 }`,
    }),
  );
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 6;
  m.layers.set(LATE.LAYER);
  group.add(m);
  return { m, w: null, t: 0 };
});

function reach(w, here, quiet) {
  const d = w.sun.clone();
  if (w.state.phase !== 'alive') return;
  struck.set(w, true);
  w.state.integ = Math.max(0.06, w.state.integ - 0.25);
  if (w.gas) {
    w.Gas.hit(d, 4300, 620);
    w.Gas.ripple(d, 110);
  } else w.Fire.bleed(d, 0.04, 1.35, game.t, { fuel: 4, sea: true, tau: 3.2 });
  w.Weather.hit(d, 1400);
  if (quiet) {
    w.state.atmoK = 0.1;
    return;
  }
  w.Waves.hit(d, 0, 3.1, 1.5, [0.7, 0.8, 1.2], 1.0);
  let t = 0;
  running.push(dt => {
    t += dt;
    if (w.state.phase !== 'alive' || !struck.has(w)) return false;
    w.state.atmoK = Math.min(w.state.atmoK, 1 - 0.9 * sstep(0, 5, t));
    return t < 5.2;
  });
  if (!w.small) {
    const q = wakes.find(k => !k.w) || wakes[0];
    q.w = w;
    q.t = 0;
    q.m.material.uniforms.uC.value.set(...(w.air ? (w.name === 'earth' ? [0.28, 0.58, 1.25] : w.air.Mc) : [0.75, 0.62, 0.5]));
  }
  if (w === here) events.reach(w);
}

/** g: seconds since the star blew up, or -1. here: the world in view */
export function update(dt, g, here) {
  for (let i = running.length - 1; i >= 0; i--) if (running[i](dt) === false) running.splice(i, 1);
  if (g < 0) {
    if (Front.on) {
      Front.on = false;
      for (const w of struck.keys()) if (w.state.phase === 'alive') w.state.atmoK = 1;
      struck = new Map();
      running.length = 0;
      for (const k of wakes) {
        k.w = null;
        k.m.visible = false;
      }
    }
    Front.k = 0;
    return;
  }
  if (!Front.on) {
    Front.on = true;
    passed = false;
    Front.r = 0;
  }
  const was = Front.r;
  Front.r = REACH(g);
  Front.k = Math.min(1, g / 1.2) * (1 - sstep(3.5e9, 5.5e9, Front.r));
  for (const w of WORLDS) {
    if (w.star || w.far || !hereabouts(w) || struck.has(w) || !w.awake || w.state.phase !== 'alive') continue;
    const d = w.C.distanceTo(SUN_AT);
    if (Front.r >= d) reach(w, here, Front.r > d * 1.6 && was > d);
  }
  const d = eye.distanceTo(SUN_AT);
  if (!passed && Front.r >= d) {
    passed = true;
    if (was > 0 && Front.r < d * 1.5 && !here.far) {
      if (!here.star) {
        here.Waves.pulse(here.toLocal(SUN_AT, new V3()), 1.1);
        game.shake = Math.max(game.shake, 0.6);
      }
    } /* one silent ripple, and only if you are at a world. Watching the wreck itself, nothing more goes off once the star is gone (user) */
  } else if (passed && Front.r < d) passed = false;
  for (const k of wakes) {
    if (!k.w) continue;
    k.t += dt;
    const w = k.w,
      D = w.C.distanceTo(eye),
      U = k.m.material.uniforms;
    if (k.t > 16 || w.state.phase !== 'alive') {
      k.w = null;
      k.m.visible = false;
      continue;
    }
    k.m.visible = D < 3.8e8;
    _a.copy(w.C).sub(SUN_AT).normalize();
    _b.copy(w.C).sub(eye);
    _c.crossVectors(_a, _b).normalize();
    const L = w.R * 13;
    k.m.position.copy(_b).addScaledVector(_a, L * 0.5 - w.R * 0.35);
    k.m.quaternion.setFromRotationMatrix(_m.makeBasis(_a, _c, _b.crossVectors(_a, _c)));
    k.m.scale.set(L, w.R * 2.6, 1);
    U.uT.value = game.t % 500;
    U.uG.value = Math.min(1.2, k.t / 2.6);
    U.uK.value = sstep(0, 0.6, k.t) * (1 - sstep(6, 16, k.t)) * (w.air ? 1 : 0.4);
  }
  void clamp;
}
