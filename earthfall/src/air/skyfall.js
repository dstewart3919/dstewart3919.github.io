/* Meteors as you see them from the ground. Shooting stars and now and then a fireball cross the sky, on worlds that
   have air: they burn up high, leave a glowing line, light the land as they pass, and the bang arrives late. Rocks
   fired by the player use the same light (Lamp).
   Lamp: two moving lights the ground's shader knows about: 0 the ship's engines, 1 whatever is burning brightest in
   the sky. */
import * as THREE from 'three';
import { V3, eye, rand, clamp, sunDir, V4 } from '../engine/world.js';
import { movers } from '../engine/world.js';
import { makeEntry } from '../ship/entry.js';
import * as Trails from './trails.js';

export const Lamp = {
  U: { uLpP: { value: [V4(), V4(), V4()] }, uLpC: { value: [new V3(), new V3(), new V3()] } },
  best: 0,
  best2: 0,
  /** light 2: a burning world far off (glare.js). It lights only what faces it */
  far(p, k, soft, col) {
    const L = k / (p.distanceToSquared(eye) + soft * soft);
    if (L < this.best2) return false;
    this.best2 = L;
    const U = this.U;
    U.uLpP.value[2].set(p.x - eye.x, p.y - eye.y, p.z - eye.z, soft * soft);
    U.uLpC.value[2].set(col[0] * k, col[1] * k, col[2] * k);
    return true;
  },
  /** light 1, for this frame: p in true km, how strong, how soft (km). The brightest one asked for wins */
  sky(p, k, soft, col = [1.0, 0.72, 0.42]) {
    const L = k / (p.distanceToSquared(eye) + soft * soft);
    if (L < this.best) return;
    this.best = L;
    const U = this.U;
    U.uLpP.value[1].set(p.x - eye.x, p.y - eye.y, p.z - eye.z, soft * soft);
    U.uLpC.value[1].set(col[0] * k, col[1] * k, col[2] * k);
  },
  ship(p, k) {
    const U = this.U;
    U.uLpP.value[0].set(p.x - eye.x, p.y - eye.y, p.z - eye.z, 0.0009);
    U.uLpC.value[0].set(0.62 * k, 0.34 * k, 1.0 * k);
  },
  begin() {
    this.best = this.best2 = 0;
    this.U.uLpC.value[2].set(0, 0, 0);
    this.U.uLpC.value[1].set(0, 0, 0);
  },
};

export const LAMP_GLSL = `uniform vec4 uLpP[3]; uniform vec3 uLpC[3];
// p: the point, true km from the camera
vec3 lamps(vec3 p, vec3 n){
  vec3 c=vec3(0.0);
  for(int i=0;i<2;i++){
    if(uLpC[i].b<=0.0) continue;
    vec3 d=uLpP[i].xyz-p;
    float r2=dot(d,d);
    c+=uLpC[i]*(0.15+0.85*max(dot(n,d/sqrt(max(r2,1e-9))),0.0))/(r2+uLpP[i].w);
  }
  {
    vec3 F=uLpC[2];
    if(F.b>0.0){
      vec3 d=uLpP[2].xyz-p;
      float r2=dot(d,d);
      F*=max(dot(n,d/sqrt(max(r2,1e-9))),0.0)/(r2+uLpP[2].w);
      c+=F/max(1.0,max(F.r,F.b)/1.5);
    }
  }
  return c;
}
`;

export const group = new THREE.Group();
const live = [];
let next = 6,
  bolide = 25;

const up = new V3(),
  a = new V3(),
  b = new V3(),
  p = new V3(),
  ez = new V3(0, 0, 1);

export const events = { bang: null, whoosh: null }; // set by the sound

/** one meteor. w: the world. big: a fireball */
export function fall(w, big = false, near = null) {
  up.copy(eye).sub(w.C).normalize();
  a.randomDirection().cross(up).normalize();
  b.crossVectors(up, a);
  const view = near || a; // across the sky, not straight down on you
  const dist = big ? rand(55, 130) : rand(60, 260),
    ang = near ? 0 : rand(-1.3, 1.3),
    out = view.clone().applyAxisAngle(up, ang).multiplyScalar(dist),
    run = new V3()
      .copy(b)
      .multiplyScalar(rand(-1, 1) < 0 ? -1 : 1)
      .applyAxisAngle(up, rand(-0.6, 0.6))
      .addScaledVector(up, big ? -0.32 : -rand(0.2, 0.6))
      .normalize();
  const v = big ? rand(26, 36) : rand(38, 70),
    T = big ? rand(2.8, 3.8) : rand(0.5, 1.3),
    mid = up
      .clone()
      .multiplyScalar(w.R + (big ? rand(30, 42) : rand(70, 95)))
      .add(out),
    from = mid
      .clone()
      .addScaledVector(run, -v * T * 0.6)
      .add(w.C),
    fire = makeEntry('ball');
  group.add(fire.mesh);
  live.push({
    w,
    big,
    from,
    run,
    v,
    T,
    t: 0,
    fire,
    k: big ? 1 : rand(0.35, 0.9),
    burst: false,
    trail: Trails.open(
      big ? { w: 0.1, grow: 0.035, life: 34, smoke: 1, step: T / 40 } : { w: 0.03, grow: 0.0, life: 1.4, smoke: 0.12, step: T / 30 },
    ),
  });
}

/** toward: which way the player looks, so some of it is in view */
export function update(dt, at, alt, look, flying) {
  if (at.air && (at.airK ?? 1) > 0.1 && at.state.phase === 'alive' && flying && alt < at.air.km * 0.6) {
    next -= dt;
    bolide -= dt;
    const flat = () => {
      up.copy(eye).sub(at.C).normalize();
      const f = look.clone().addScaledVector(up, -look.dot(up));
      return f.lengthSq() > 0.05 ? f.normalize().applyAxisAngle(up, rand(-0.5, 0.5)) : null;
    };
    if (next < 0) {
      const night = up.copy(eye).sub(at.C).normalize().dot(sunDir) < 0;
      next = night ? rand(2, 9) : rand(8, 20);
      fall(at, false, Math.random() < 0.6 ? flat() : null);
    }
    if (bolide < 0) {
      bolide = rand(50, 110);
      fall(at, true, flat());
    }
  }
  for (let i = live.length - 1; i >= 0; i--) {
    const m = live[i];
    m.t += dt;
    const q = m.t / m.T,
      s = Math.sin(Math.PI * clamp(q, 0, 1));
    p.copy(m.from).addScaledVector(m.run, m.v * m.t);
    const flare = m.big ? Math.exp(-Math.pow((q - 0.82) / 0.07, 2)) * 2.2 : 0,
      k = Math.pow(s, 0.6) * m.k + flare * 0.5;
    if (q >= 1) {
      m.trail.end();
      m.fire.free();
      live.splice(i, 1);
      if (m.big && events.bang) events.bang(p.distanceTo(eye));
      continue;
    }
    m.trail.add(p, k * (m.big ? 1.3 : 0.9));
    m.fire.set(clamp(k, 0, 1));
    m.fire.mesh.position.subVectors(p, eye);
    m.fire.mesh.quaternion.setFromUnitVectors(ez, m.run);
    m.fire.mesh.scale.setScalar(Math.max(m.big ? 0.16 : 0.03, m.fire.mesh.position.length() * (m.big ? 0.0042 : 0.0011)) * (0.6 + 0.6 * k));
    if (m.big) Lamp.sky(p, 2600 * (s * 0.7 + flare), 14);
  }
}

/* Hits on the ground, as they reach you: the light at once, the shock and the bang when they have had time to come. */
const due = [];

export function hit(w, dir, km) {
  const at = w.toWorld(p.copy(dir).multiplyScalar(6371 + w.ground.groundAt(dir)), new V3()),
    R = km * w.s,
    k = 130 * R * R + 60;
  due.push({ w, at, R, t: 0, k, went: false });
}

/** feel(strength, km): the shock has reached the camera */
export function hits(dt, feel, soon = false) {
  for (let i = due.length - 1; i >= 0; i--) {
    const h = due[i],
      d = Math.max(0.1, h.at.distanceTo(eye) - h.R);
    h.t += dt;
    const f = Math.exp(-h.t * 1.7);
    if (f > 0.01)
      Lamp.sky(a.copy(h.at).addScaledVector(b.copy(h.at).sub(h.w.C).normalize(), h.R * 0.7), h.k * f, h.R * 1.4, [1.0, 0.55, 0.22]);
    if (!h.went && (soon || h.t > Math.min(12, d / (2.2 + h.R * 1.4)))) {
      h.went = true;
      feel(clamp((h.R * 9) / (d + h.R * 2), 0, 1), h.R, d);
    }
    if (h.went && f <= 0.01) due.splice(i, 1);
  }
}

movers.push((from, by, q) => {
  for (const o of live) {
    o.from.sub(from).applyQuaternion(q).add(from).add(by);
    o.run.applyQuaternion(q);
  }
  for (const h of due) h.at.sub(from).applyQuaternion(q).add(from).add(by);
});
