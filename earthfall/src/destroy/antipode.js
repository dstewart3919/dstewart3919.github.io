/* What a really big hit does on the other side of the world. The shock runs through the planet and round it, and
   everywhere it goes it is heading for the same place: the point straight opposite. There it all arrives at once. The
   ground swells, splits, and is blown open from within. (Mercury and the Moon carry scars of this kind opposite their
   largest basins.)
     1. a front runs over the ground from the hit, thins out as it crosses the middle of the world, and grows strong
        again as it closes in on the far side
     2. the ground there domes up, and light shows through its cracks (uBulge in terrain.js)
     3. it bursts: a crater, long gashes running out from it, blocks of crust and a fountain of melt that goes on for a
        few seconds
   In strike view the camera swings round to see it, unless you turn it yourself. On a giant it is a column of hot gas
   that breaks through the cloud. One per world (destroy.js). */
import { R, MOBILE, V3, clamp, sstep, rand } from '../engine/world.js';

export const events = { coming() {}, burst() {} };
const RUN = 6.5; // seconds from the hit to the far side

export function makeAntipode(H) {
  const { B, items, state, orbit, Deform, Billow, Embers, Fire } = H,
    U = H.ground,
    a = new V3(),
    b = new V3(),
    v = new V3();
  let now = null;
  const gash = (T, dt) => {
    T.left -= dt * T.sp;
    T.turn += (Math.random() - 0.5) * 2.4 * dt;
    T.h
      .addScaledVector(T.p, -T.h.dot(T.p))
      .normalize()
      .applyAxisAngle(T.p, T.turn * dt * 3);
    T.p.addScaledVector(T.h, dt * T.sp).normalize();
    const k = clamp(T.left / T.all, 0, 1),
      r = (34 + 46 * k) * T.w;
    if (H.isSea(T.p)) H.scar(T.p, r * 1.5, 0, 0, 1);
    else {
      Deform.mold(T.p, r, (170 + 520 * k) * T.w, state.t);
      H.remake(T.p, (r * 2.4) / R);
      H.scar(T.p, r * 1.5, 0.3, 0.3, 1);
    }
    return T.left > 0;
  };
  return {
    get on() {
      return !!now;
    },
    /** dir: where it was hit. km: how big a hole that made */
    start(dir, km) {
      if (now || state.phase !== 'alive' || B.small) return;
      const d = dir.clone().normalize(),
        far = d.clone().negate(),
        k = clamp(km / 1100, 0.6, 1.25),
        S = (now = { t: 0, k, far, burst: false, tips: [], yaw: null, spit: 0 });
      U.uBulge.value.set(far.x, far.y, far.z, 0);
      B.Waves.converge(d, RUN, 0.55 + 0.35 * k);
      if (B.watched) events.coming(B);
      items.push({
        update(dt) {
          if (now !== S) return false;
          S.t += dt;
          const t = S.t,
            u = clamp(t / RUN, 0, 1),
            dead = state.phase === 'gone';
          if (B.watched && t < RUN + 1.5) {
            if (S.yaw !== null && Math.abs(orbit.yaw - S.yaw) + Math.abs(orbit.pitch - S.pitch) > 0.004) S.mine = true;
            if (!S.mine && t > 0.9) {
              const wy = Math.atan2(far.y, far.x),
                wp = clamp(Math.asin(clamp(far.z, -1, 1)) * 0.8, -1.1, 1.1);
              let q = (wy + 0.3 - orbit.yaw) % 6.2831853;
              if (q > Math.PI) q -= 6.2831853;
              if (q < -Math.PI) q += 6.2831853;
              const e = 1 - Math.exp(-dt * 1.15 * sstep(0.9, 3, t));
              orbit.yaw += q * e;
              orbit.pitch += (wp - orbit.pitch) * e;
            }
            S.yaw = orbit.yaw;
            S.pitch = orbit.pitch;
          } // round to the far side, while your hand is off the picture
          if (!S.burst) {
            const s = sstep(0.62, 1, u);
            U.uBulge.value.w = 260 * k * s * (1 + 0.1 * Math.sin(t * 27) * s);
            state.shake = Math.max(state.shake, 0.1 + 0.55 * s * s);
          }
          if (u >= 1 && !S.burst) {
            S.burst = true;
            if (dead) {
              now = null;
              U.uBulge.value.w = 0;
              return false;
            }
            events.burst(B);
            H.blow(far, 620 * k, 0.16 * k, 900 * k);
            state.shake = Math.max(state.shake, 1.4);
            if (!B.gas) {
              b.set(far.y, -far.x, 0.13).cross(far).normalize();
              const n = 6;
              for (let i = 0; i < n; i++) {
                const h = b.clone().applyAxisAngle(far, (i * 6.2832) / n + rand(-0.3, 0.3)),
                  L = rand(0.34, 0.72) * k;
                S.tips.push({
                  p: far.clone().addScaledVector(h, 0.06).normalize(),
                  h,
                  left: L,
                  all: L,
                  sp: rand(0.24, 0.38),
                  turn: 0,
                  w: rand(0.75, 1.1),
                });
              }
              const D = H.rubble();
              if (D)
                for (let i = 0; i < (MOBILE ? 24 : 46); i++) {
                  v.randomDirection().addScaledVector(far, 1.7).normalize();
                  D.spawn(
                    a
                      .copy(far)
                      .multiplyScalar(R + 40)
                      .addScaledVector(v, 420 * k * Math.random()),
                    b.copy(v).multiplyScalar(rand(260, 900)),
                    rand(60, 260) * k,
                    1,
                  );
                }
            }
          }
          if (S.burst) {
            U.uBulge.value.w *= Math.exp(-dt * 9);
            for (let i = S.tips.length - 1; i >= 0; i--) {
              const T = S.tips[i];
              T.acc = (T.acc || 0) + dt;
              if (T.acc < 0.03) continue;
              const g = gash(T, Math.min(T.acc, 0.12));
              T.acc = 0;
              if (!g) S.tips.splice(i, 1);
            }
            const f = t - RUN,
              pow = Math.exp(-f / 2.2) * (dead ? 0 : 1);
            S.spit += dt * (MOBILE ? 34 : 60) * pow;
            while (S.spit >= 1) {
              S.spit -= 1;
              v.randomDirection().multiplyScalar(0.42).addScaledVector(far, 1).normalize();
              a.copy(H.at(far))
                .addScaledVector(v, 120)
                .addScaledVector(b.randomDirection(), 260 * k);
              if (B.air || B.gas)
                Billow.add(
                  a,
                  b.copy(v).multiplyScalar(rand(700, 2300) * (0.5 + 0.5 * pow)),
                  130 * k,
                  rand(300, 640) * k,
                  rand(1.3, 2.9),
                  rand(0.95, 1.25),
                  Math.random() < 0.6 ? 2.0 : 0,
                  1.2,
                );
              for (let q = 0; q < 3; q++)
                Embers.add(
                  a,
                  b
                    .copy(v)
                    .addScaledVector(U.uBulge.value, 0.3)
                    .normalize()
                    .multiplyScalar(rand(500, 2100))
                    .addScaledVector(v.randomDirection(), 220),
                  rand(45, 120),
                  rand(2, 5),
                );
            } // the fountain
            if (f > 9 && !S.tips.length) {
              now = null;
              U.uBulge.value.w = 0;
              return false;
            }
          }
        },
      });
    },
    clear() {
      now = null;
      U.uBulge.value.w = 0;
    },
  };
  void Fire;
}
