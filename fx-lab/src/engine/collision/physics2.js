/* Predator Engine · physics · from new_effects67.js (split by system in v99) */
/* collisions with plants: a tree's trunk is a hard cylinder (about 3% of its height, at least 22 cm); a bush is a soft disc that only slows the player.
   Kept in a 4 m grid, built with the plants, so a step checks a handful of nearby stems. */
/* v180: plants carry the shared object flags (core/pe_objects.js) as a kind: always static, collidable unless the setting Plants: collidable is Off */
function geColPlants() {
  return typeof ObjFlags === 'undefined' || ObjFlags.forced('plants', 'collide', ObjFlags.P) !== false;
}
Predator.part('physics', { fields: ["colCh", "colOn", "colStat"], methods: {
    /* Plants you can bump into are filed in the spatial index from the plant chunks (also after a cached load): layer 'trunk' (hard) and layer 'bush' (soft).
       One box per plant, as wide as its trunk or bush and as tall as the world: height is the caller's own test. Items are x, z, radius, height. */
    colBuild() {
      const ch = this.R.vegetation.veg && this.R.vegetation.veg.ch;
      if (!ch)
        return;
      let nt = 0, nb = 0, na = 0;
      for (const a of ch)
        for (let q = 0; q + 9 < a.length; q += 10) {
          const k = a[q + 8];
          na++;
          if (k < 2)
            nt++;
          else if (k < 3)
            nb++;
        }
      const on = this.colOn = geColPlants();
      this.colStat = { n: na, trees: nt, bushes: nb, collide: on ? nt + nb : 0 };
      if (!on) {
        nt = 0;
        nb = 0;
      } /* v180: the plants' collide flag (setting Plants: collidable) */
      const mk = n => ({ B: new Float32Array(Math.max(1, n) * 6), I: new Float32Array(Math.max(1, n) * 4), n: 0 }), T = mk(nt), U = mk(nb);
      for (const a of ch)
        for (let q = 0; q + 9 < a.length; q += 10) {
          const k = a[q + 8];
          if (k >= 3 || !on)
            continue;
          const x = a[q], z = a[q + 2], h = a[q + 6], r = k < 2 ? Math.max(.22, h * .03) : Math.max(.45, h * .42), L = k < 2 ? T : U, i = L.n++;
          L.B.set([x - r, -1e5, z - r, x + r, 1e5, z + r], i * 6);
          L.I.set([x, z, r, h], i * 4);
        }
      this.R.spatial.set('trunk', T.B, T.n, T.I);
      this.R.spatial.set('bush', U.B, U.n, U.I);
      this.colCh = ch;
    },
    /* every trunk (type 0) and bush (type 1) within reach of x, z: f(type, x, z, radius, height) */
    colNear(x, z, f, reach = 4) {
      if (this.R.vegetation.veg && this.R.vegetation.veg.ch && (this.colCh !== this.R.vegetation.veg.ch || this.colOn !== geColPlants()))
        this.G.colBuild();
      if (!this.colCh)
        return;
      const mn = [x - reach, -1, z - reach], mx = [x + reach, 1, z + reach];
      for (let t = 0; t < 2; t++) {
        const L = this.R.spatial.layer(t ? 'bush' : 'trunk');
        if (!L.n)
          continue;
        if (L.ids.length < L.n)
          L.ids = new Int32Array(L.n);
        const I = L.items, k = this.R.spatial.box(L.name, mn, mx, L.ids);
        for (let q = 0; q < k; q++) {
          const o = L.ids[q] * 4;
          f(t, I[o], I[o + 1], I[o + 2], I[o + 3]);
        }
      }
    },
    trunkCollide(p, C) {
      this.G.colNear(p[0], p[2], (t, x, z, r) => {
        if (t !== 0)
          return;
        const dx = p[0] - x, dz = p[2] - z, d = Math.hypot(dx, dz), R = r + GP_R;
        if (d < R && d > 1e-4) {
          const nx = dx / d, nz = dz / d;
          p[0] = x + nx * R;
          p[2] = z + nz * R;
          if (C)
            C.push({ normal: { x: nx, y: 0, z: nz }, friction: .3, restitution: 0 });
        }
      });
    },
    inBush(x, z) {
      let b = false;
      this.G.colNear(x, z, (t, bx, bz, r) => {
        if (t === 1 && !b && Math.hypot(x - bx, z - bz) < r + GP_R * .5)
          b = true;
      });
      return b;
    }
  } });
