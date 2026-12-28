/* The planet cracker blows out a huge ragged crater and splits the crust round it. The fissures are not decoration:
   the break-up is planned when the first cracker charges, and they run along the planned break lines (where the
   nearest two fracture sites are equally far), fork where three pieces meet, and send thinner cracks into the pieces
   along the lines where those will break again. So the planet comes apart along the cracks you watched open. Each
   further shot carries them on from where they stopped. */
import { R, V3, clamp, rand } from '../engine/world.js';
import * as Jag from './jag.js';

/** hub: the world and how a hit lands on it (destroy.js). What changes while the game runs (plan, iced) is read through
    it each time */
export function makeCrust(hub) {
  const { Earth, Deform, Fire, Cutter, state, items, shielded, shieldHit, impactAt, planFracture } = hub;
  const _a = new V3(),
    _b = new V3(),
    _c1 = new V3(),
    _c2 = new V3(),
    _hs = { cut: 0, rim: 0, burn: 0, r: 0 };

  const keyOf = (own, a, b) => own + ':' + Math.min(a, b) + ':' + Math.max(a, b);
  const setOf = own => (own < 0 ? hub.plan.sites : hub.plan.kidsOf[own]);
  function near2(S, p, out) {
    let a = -1,
      b = -1,
      da = 1e9,
      db = 1e9;
    for (let i = 0; i < S.length; i++) {
      const q = S[i],
        d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2;
      if (d < da) {
        b = a;
        db = da;
        a = i;
        da = d;
      } else if (d < db) {
        b = i;
        db = d;
      }
    }
    out.a = a;
    out.b = b;
    out.da = da;
    return out;
  }
  const _n1 = { a: 0, b: 0, da: 0 },
    _n2 = { a: 0, b: 0, da: 0 },
    _pn = new V3(),
    _pt = new V3(),
    _pj = new V3();
  /** a tip on the line between pieces a and b, heading roughly along h; null if that line is already open */
  function tipOn(own, a, b, p, h, left, w) {
    const k = keyOf(own, a, b);
    if (hub.plan.open.has(k)) return null;
    hub.plan.open.add(k);
    return { own, a, b, p: p.clone(), h: h.clone(), left, w, kid: [-1, -1] };
  }
  function follow(T, step) {
    // one step along the line, held on it
    const S = setOf(T.own),
      A = S[T.a],
      B = S[T.b];
    _pn.set(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
    const L = _pn.length() || 1e-6,
      c = (A[0] * A[0] + A[1] * A[1] + A[2] * A[2] - B[0] * B[0] - B[1] * B[1] - B[2] * B[2]) / (2 * L);
    _pn.divideScalar(L);
    _pt.crossVectors(T.p, _pn);
    if (_pt.lengthSq() < 1e-8) return false;
    _pt.normalize();
    if (_pt.dot(T.h) < 0) _pt.negate();
    T.h.copy(_pt);
    T.p.addScaledVector(_pt, step).normalize();
    for (let k = 0; k < 3; k++) {
      const e = T.p.dot(_pn) - c;
      _pj.copy(_pn).addScaledVector(T.p, -_pn.dot(T.p));
      const q = _pj.lengthSq();
      if (q < 1e-4) return false;
      T.p.addScaledVector(_pj, -e / q).normalize();
    }
    return true;
  }
  function crackCrust(dir) {
    if (shielded(dir)) {
      shieldHit(dir);
      return;
    }
    if (state.phase !== 'alive') return;
    impactAt(dir, 1400, 1.25, 2700, true);
    if (state.phase === 'gone' || hub.iced) return;
    if (!hub.plan) planFracture();
    const STEP = 0.0105,
      tips = [];
    let acc = 0,
      begun = false,
      waited = 0;
    const begin = () => {
      begun = true;
      const P = hub.plan;
      P.idle.splice(0).forEach(T => {
        T.left = T.own < 0 ? rand(0.5, 0.9) : rand(0.2, 0.45);
        tips.push(T);
      }); // the ones that had stopped run on
      const across = new V3(dir.y, -dir.x, 0.05).cross(dir).normalize(),
        turn0 = Math.random() * 6.28,
        n = 7;
      for (let i = 0; i < n; i++) {
        const h = across.clone().applyAxisAngle(dir, turn0 + (i * 6.283) / n),
          ax = _a.crossVectors(dir, h).normalize().clone(),
          p = new V3().fromArray(Jag.plan(dir.x, dir.y, dir.z, 1, []));
        near2(P.sites, p, _n1);
        let o = _n1.a,
          k = near2(P.kidsOf[o], p, _n2).a; // walk out until a line is crossed
        for (let s = 0; s < 90; s++) {
          p.applyAxisAngle(ax, STEP).normalize();
          const o2 = near2(P.sites, p, _n1).a;
          let hitOwn = -2,
            a,
            b;
          if (o2 !== o) {
            if (!P.open.has(keyOf(-1, o, o2))) {
              hitOwn = -1;
              a = o;
              b = o2;
            }
            o = o2;
            k = near2(P.kidsOf[o], p, _n2).a;
          } else if (k >= 0) {
            const k2 = near2(P.kidsOf[o], p, _n2).a;
            if (k2 !== k) {
              if (!P.open.has(keyOf(o, k, k2))) {
                hitOwn = o;
                a = k;
                b = k2;
              }
              k = k2;
            }
          }
          if (hitOwn < -1) continue;
          const S = setOf(hitOwn),
            t = _b
              .set(S[a][0] - S[b][0], S[a][1] - S[b][1], S[a][2] - S[b][2])
              .cross(p)
              .normalize()
              .clone(),
            left = hitOwn < 0 ? rand(0.55, 0.95) : rand(0.25, 0.5),
            w = hitOwn < 0 ? 1 : 0.6;
          const T = tipOn(hitOwn, a, b, p, t, left, w);
          if (T) {
            tips.push(T, { ...T, p: p.clone(), h: t.clone().negate(), kid: [-1, -1] });
          }
          break;
        }
      }
    };
    items.push({
      update(dt) {
        if (state.phase === 'gone' || !hub.plan) return false;
        if (!hub.plan.parts) {
          Cutter.tick();
          return (waited += dt) < 20;
        }
        if (!begun) begin();
        acc = Math.min(acc + dt * 0.5, STEP * 5); // radians a second
        while (acc >= STEP) {
          acc -= STEP;
          for (let i = tips.length - 1; i >= 0; i--) {
            const T = tips[i],
              S = setOf(T.own);
            if (!follow(T, STEP)) {
              tips.splice(i, 1);
              continue;
            }
            T.left -= STEP;
            const N = near2(S, T.p, _n1),
              third = N.a !== T.a && N.a !== T.b ? N.a : -1;
            let end = false;
            if (T.own >= 0 && near2(hub.plan.sites, T.p, _n2).a !== T.own)
              end = true; // ran out of its piece
            else if (third >= 0) {
              end = true;
              for (const [x, z] of [
                [T.a, T.b],
                [T.b, T.a],
              ]) {
                const q = S[z],
                  away = _b
                    .copy(T.p)
                    .multiplyScalar(q[0] * T.p.x + q[1] * T.p.y + q[2] * T.p.z)
                    .sub(_a.set(q[0], q[1], q[2]))
                    .normalize(); // two lines go on from where three pieces meet, each away from the piece it leaves behind
                const F = tipOn(T.own, x, third, T.p, away, T.left, T.w * (x === T.a ? 1 : 0.85));
                if (F) (F.left > 0.02 ? tips : hub.plan.idle).push(F);
              }
            }
            cut(T, STEP);
            if (T.own < 0 && !end)
              [T.a, T.b].forEach((o, s) => {
                const K = hub.plan.kidsOf[o];
                if (K.length < 2) return;
                const k = near2(K, T.p, _n2).a;
                if (T.kid[s] >= 0 && k !== T.kid[s]) {
                  const q = hub.plan.sites[o],
                    F = tipOn(
                      o,
                      T.kid[s],
                      k,
                      T.p,
                      _b
                        .set(q[0], q[1], q[2])
                        .sub(_a.copy(T.p).multiplyScalar(q[0] * T.p.x + q[1] * T.p.y + q[2] * T.p.z))
                        .normalize(),
                      rand(0.15, 0.45),
                      T.w * 0.55,
                    );
                  if (F) (T.left > 0.05 ? tips : hub.plan.idle).push(F);
                }
                T.kid[s] = k;
              }); // a line inside one of the two pieces starts here
            if (end) tips.splice(i, 1);
            else if (T.left <= 0) {
              tips.splice(i, 1);
              hub.plan.idle.push(T);
            }
          }
        }
        if (tips.length) state.shake = Math.max(state.shake, 0.35);
        return tips.length > 0;
      },
    });
  }
  /** open the ground at the tip of a crack: a molten trench on land, a glow through the water at sea */
  function cut(T, step) {
    const thin = T.w * Math.min(1, T.left * 4 + 0.25),
      r = 30 + 32 * thin,
      p = _c1.fromArray(Jag.real(T.p.x, T.p.y, T.p.z, 1, [])); // the line as it really runs over the ground, jags and all
    const off = _c2.copy(_pn).multiplyScalar((r * 1.3) / R),
      wet = Earth.isSea(p) || Earth.isSea(_b.copy(p).add(off).normalize()) || Earth.isSea(_b.copy(p).sub(off).normalize());
    if (wet) {
      Earth.scarAt(p, r * 1.45, 0, 0, 1);
      return;
    } // water holds no trench: the split sea bed glows up through it and fades
    Deform.mold(p, r, (120 + 450 * thin) * clamp(1 - Deform.sample(p.x, p.y, p.z, _hs).cut / 4200, 0.05, 1), state.t);
    Earth.invalidate(p, (r * 2.4) / R);
    Earth.scarAt(p, r * 1.5, 0.25, 0.3, 1);
    if (Math.random() < 0.05) Fire.ignite(p, 0.02, 0.6, state.t);
  }
  return crackCrust;
}
