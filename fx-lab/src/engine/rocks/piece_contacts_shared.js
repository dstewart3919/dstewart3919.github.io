/* =====================================================================
   Predator Engine · rocks · constants, shader text and helpers of piece_contacts.js that other systems use (rocks/piece_contacts_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before piece_contacts.js.
   ===================================================================== */
const GE_PIECE_HIT = {
  stat: { pairs: 0, hits: 0, kicks: 0 },
  on(P) {
    return (P || {}).rockPieceHit !== false;
  },
  rad(b, P) {
    const k = (P || {}).rockPieceSize ?? .45;
    return b.req + (b.rad - b.req) * k;
  },
  /* one sub-step, after every piece has been stepped against the ground */
  step(Rk, h, P) {
    if (!this.on(P))
      return;
    const L = Rk.pieces, n = L.length;
    if (!n)
      return;
    const S = this.stat, e = .12, mu = .5;
    const o = this.ord || (this.ord = []);
    o.length = 0;
    for (let i = 0; i < n; i++) {
      const b = L[i].body;
      b._r = this.rad(b, P);
      if (L[i].collide !== false)
        o.push(b);
    }
    o.sort((a, b) => (a.pos[0] - a._r) - (b.pos[0] - b._r));
    for (let i = 0; i < o.length; i++) {
      const A = o[i], ax = A.pos[0] + A._r;
      for (let j = i + 1; j < o.length; j++) {
        const B = o[j];
        if (B.pos[0] - B._r > ax)
          break;
        if (A.asleep && B.asleep)
          continue;
        S.pairs++;
        const dx = B.pos[0] - A.pos[0], dy = B.pos[1] - A.pos[1], dz = B.pos[2] - A.pos[2], rr = A._r + B._r, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= rr * rr)
          continue;
        const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, nz = dz / d, pen = rr - d;
        let vn = (B.vel[0] - A.vel[0]) * nx + (B.vel[1] - A.vel[1]) * ny + (B.vel[2] - A.vel[2]) * nz;
        if (vn < -.9)
          for (const X of [A, B])
            if (X.asleep) {
              X.asleep = false;
              X.still = 0;
              X.age = 0;
            } /* a real hit wakes a sleeper */
        const wa = A.asleep ? 0 : A.invM, wb = B.asleep ? 0 : B.invM, ws = wa + wb;
        if (!ws)
          continue;
        S.hits++;
        if (ny > .3)
          B.touched = true;
        else if (ny < -.3)
          A.touched = true;
        else
          A.touched = B.touched = true; /* the upper one rests on the lower */
        if (vn < 0) {
          const jn = -(1 + (vn < -1.5 ? e : 0)) * vn / ws;
          let tx = B.vel[0] - A.vel[0] - vn * nx, ty = B.vel[1] - A.vel[1] - vn * ny, tz = B.vel[2] - A.vel[2] - vn * nz;
          const tl = Math.hypot(tx, ty, tz), jt = tl > 1e-5 ? Math.min(mu * jn, tl / ws) / tl : 0;
          const Jx = nx * jn - tx * jt, Jy = ny * jn - ty * jt, Jz = nz * jn - tz * jt;
          A.vel[0] -= Jx * wa;
          A.vel[1] -= Jy * wa;
          A.vel[2] -= Jz * wa;
          B.vel[0] += Jx * wb;
          B.vel[1] += Jy * wb;
          B.vel[2] += Jz * wb;
        }
        const c = Math.max(0, pen - .006) * .5 / ws;
        if (c > 0) {
          A.pos[0] -= nx * c * wa;
          A.pos[1] -= ny * c * wa;
          A.pos[2] -= nz * c * wa;
          B.pos[0] += nx * c * wb;
          B.pos[1] += ny * c * wb;
          B.pos[2] += nz * c * wb;
        }
      }
    }
    this.player(Rk, o, P);
  },
  /* the pill kicks pieces: it is moved by the controller, so here only the pieces move (their share); Rocks.collideSphere moves the pill */
  player(Rk, o, P) {
    const Y = Rk.G.ply;
    if (!Y || !Y.on || !Y.pos || typeof GP_R === 'undefined')
      return;
    const wP = 1 / Math.max(1, (P || {}).rockPlayerMass ?? 80), V = Y.vel || [0, 0, 0], px = Y.pos[0], py = Y.pos[1], pz = Y.pos[2];
    for (const b of o) {
      const ex = b.pos[0] - px, ez = b.pos[2] - pz, R = b._r + GP_R;
      if (ex * ex + ez * ez > R * R || Math.abs(b.pos[1] - py) > R + GP_HALF)
        continue;
      for (let s = 0; s < 3; s++) {
        const cy = py + (s - 1) * GP_HALF, dy = b.pos[1] - cy, d2 = ex * ex + dy * dy + ez * ez;
        if (d2 >= R * R)
          continue;
        const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = dy / d, nz = ez / d, pen = R - d;
        const vn = (b.vel[0] - V[0]) * nx + (b.vel[1] - V[1]) * ny + (b.vel[2] - V[2]) * nz;
        if (b.asleep && vn < -.3) {
          b.asleep = false;
          b.still = 0;
          b.age = 0;
        }
        const wb = b.asleep ? 0 : b.invM;
        if (!wb)
          continue;
        this.stat.kicks++;
        if (vn < 0) {
          const j = -1.1 * vn / (wb + wP);
          b.vel[0] += nx * j * wb;
          b.vel[1] += Math.max(0, ny) * j * wb;
          b.vel[2] += nz * j * wb;
        }
        const c = pen * wb / (wb + wP);
        b.pos[0] += nx * c;
        b.pos[1] += Math.max(0, ny) * c;
        b.pos[2] += nz * c;
        break;
      }
    }
  },
  /* for Rocks.collideSphere: how deep a sphere is in the pieces, and the way out. The player's pill (radius GP_R) is pushed only by the piece's share of the
     two masses; anything else (shots) fully */
  sphere(Rk, x, y, z, rad, N) {
    const P = Rk.P || {};
    if (!this.on(P) || !Rk.pieces.length)
      return 0;
    const pl = typeof GP_R !== 'undefined' && rad === GP_R, wP = 1 / Math.max(1, P.rockPlayerMass ?? 80);
    let best = 0;
    for (const p of Rk.pieces) {
      if (p.collide === false)
        continue;
      const b = p.body, r = b._r || this.rad(b, P), dx = x - b.pos[0], dy = y - b.pos[1], dz = z - b.pos[2], R = r + rad, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= R * R)
        continue;
      const d = Math.sqrt(d2) || 1e-6, wb = b.asleep ? 0 : b.invM, pen = (R - d) * (pl ? wP / (wb + wP) : 1);
      if (pen <= best)
        continue;
      best = pen;
      N[0] = dx / d;
      N[1] = dy / d;
      N[2] = dz / d;
    }
    return best;
  },
  line() {
    const s = this.stat;
    return `${s.hits} piece contacts, ${s.kicks} kicks by the player`;
  }
};
