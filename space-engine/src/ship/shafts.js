/* The ship inside a hole through a world. A part of Ship (ship.js): 'this' is the ship. */
import * as THREE from 'three';
import { R, V3 } from '../engine/world.js';

const _a = new V3(),
  _e = new V3(),
  _q = new THREE.Quaternion();

export const Shafts = {
  /* Holes through a world. Distance to the ground means nothing in there (the wall is always close), so a shaft has
     its own rules:
     a speed that suits its length, walls the ship slides along, and a light hand that keeps it on the middle line when
     the stick is let go.
     The rules begin a little way out from each mouth. Returns null, or where the ship is in the nearest shaft, in the
     world's own units. */
  sh: null,
  findShaft(w) {
    if (w.state.phase === 'gone' || !w.Deform.tunnels.length) return null;
    const p = new V3().copy(this.pos).sub(w.C).divideScalar(w.s),
      r = p.length(),
      x = r - R;
    if (x > 1500) return null;
    let best = null,
      bd = 1e9;
    for (const c of w.Deform.tunnels) {
      const ax = w.outw(new V3(c.x, c.y, c.z)),
        o = w.outw(new V3(c.ox || 0, c.oy || 0, c.oz || 0)),
        k = p.clone().sub(o).dot(ax),
        side = p.clone().sub(o).addScaledVector(ax, -k),
        d = side.length(),
        L = Math.sqrt(Math.max(0, R * R - o.lengthSq())),
        core = !!c.core,
        inside = Math.abs(k) < L && x < 0;
      const held = this.sh && this.sh.c === c && this.sh.inside;
      if (
        inside
          ? !(held || d < c.rho) || (core && k > c.s1 + c.rho)
          : d > c.rho * 0.9 + Math.max(0, x) * 0.4 || (core && k > 0) || k * k < L * L * 0.25
      )
        continue;
      const score = d - (held ? 1e6 : 0);
      if (score < bd) {
        bd = score;
        best = { c, ax, o, k, side, d, L, core, inside, x, len: core ? c.s1 + L : 2 * L };
      }
    }
    return best;
  },
  /** the way on: along the shaft, or to the middle of its mouth from outside */
  shaftWay(sh, out) {
    const go = Math.sign(this.f.dot(sh.ax)) || 1;
    if (sh.inside)
      return out
        .copy(sh.ax)
        .multiplyScalar(go)
        .addScaledVector(sh.side, -0.5 / sh.c.rho)
        .normalize();
    const m = Math.sign(sh.k),
      inward = -m;
    if (this.f.dot(sh.ax) * inward < 0) return null;
    return out
      .copy(sh.o)
      .addScaledVector(sh.ax, m * sh.L * 0.97)
      .sub(_e.copy(sh.o).addScaledVector(sh.ax, sh.k).add(sh.side))
      .normalize();
  },
  /** stay in the tube: slide along the wall, stop above the core */
  holdInShaft(sh, w) {
    const p = _e.copy(this.pos).sub(w.C).divideScalar(w.s),
      k = p.clone().sub(sh.o).dot(sh.ax),
      side = p.clone().sub(sh.o).addScaledVector(sh.ax, -k),
      d = side.length(),
      lim = sh.c.rho * 0.72;
    if (Math.abs(k) > sh.L) return;
    let kk = k,
      hit = false;
    if (d > lim) {
      side.multiplyScalar(lim / d);
      hit = true;
      const n = side.clone().normalize(),
        into = this.f.dot(n);
      if (into > 0) {
        _a.copy(this.f).addScaledVector(n, -into);
        if (_a.lengthSq() < 0.05) _a.copy(sh.ax);
        this.q.premultiply(_q.setFromUnitVectors(this.f, _a.normalize())).normalize();
        this.axes();
        this.speed *= 0.97;
      }
    }
    if (sh.core && k > sh.c.s1 - 170) {
      kk = sh.c.s1 - 170;
      hit = true;
      if (this.f.dot(sh.ax) > 0) this.speed = 0;
    }
    if (hit) this.pos.copy(sh.o).addScaledVector(sh.ax, kk).add(side).multiplyScalar(w.s).add(w.C);
  },
};
