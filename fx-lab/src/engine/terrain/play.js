/* Predator Engine · terrain · from new_effects67.js (split by system in v99) */
Predator.part('terrain', { fields: ["bk", "bkDirty"], methods: {
    /* ---------- buckets ---------- */
    bucketsBuild() {
      const N = GE_N, S = this.G.S, HW = this.G.HW, OC = this.G.OC, WD = this.R.water.WD, V = this.R.vegetation.veg, sea = this.R.water.seaBase, B = new Float32Array(256 * 6), wet = new Uint8Array(256), seaB = new Int16Array(1024).fill(-1); /* seaB: the sea's first and last cell in each block, across and down (water/pe_mirror_need.js) */
      for (let cz = 0; cz < 16; cz++)
        for (let cx = 0; cx < 16; cx++) {
          const c = cz * 16 + cx, i1 = Math.min(N - 1, cx * 16 + 16), j1 = Math.min(N - 1, cz * 16 + 16);
          let lo = 1e9, hi = -1e9, w = 0;
          for (let j = cz * 16; j <= j1; j++)
            for (let i = cx * 16; i <= i1; i++) {
              const k = j * N + i, h = HW[k];
              if (h < lo)
                lo = h;
              if (h > hi)
                hi = h;
              if (sea && OC[k]) {
                const q = c * 4;
                seaB[q] = seaB[q] < 0 ? i : Math.min(seaB[q], i);
                seaB[q + 1] = Math.max(seaB[q + 1], i);
                seaB[q + 2] = seaB[q + 2] < 0 ? j : Math.min(seaB[q + 2], j);
                seaB[q + 3] = Math.max(seaB[q + 3], j);
              }
              if (!w && ((sea && OC[k]) || (WD ? WD[k * 4] > .01 : true)))
                w = 1;
            }
          let x0 = ((cx * 16 + .5) / N - .5) * S, x1 = ((i1 + .5) / N - .5) * S, z0 = ((cz * 16 + .5) / N - .5) * S, z1 = ((j1 + .5) / N - .5) * S, y0 = lo - 1, y1 = hi + 3;
          if (sea)
            y1 = Math.max(y1, 3);
          const BR = this.R.planet.bendR || 0;
          if (cx === 0 || cx === 15 || cz === 0 || cz === 15) {
            w = 1;
            y0 = Math.min(y0, -2);
            y1 = Math.max(y1, 3);
            const far = BR ? S * 1.5 : 1e7;
            if (cx === 0)
              x0 = -far;
            if (cx === 15)
              x1 = far;
            if (cz === 0)
              z0 = -far;
            if (cz === 15)
              z1 = far;
          } /* the rim carries the skirt: to the horizon on a flat world; on the planet, three map widths out while the camera is under the sea */
          const vb = V && V.box && V.ch && V.ch[c] && V.ch[c].length ? V.box[c] : null;
          if (vb) {
            x0 = Math.min(x0, vb[0]);
            y0 = Math.min(y0, vb[1]);
            z0 = Math.min(z0, vb[2]);
            x1 = Math.max(x1, vb[3]);
            y1 = Math.max(y1, vb[4]);
            z1 = Math.max(z1, vb[5]);
          }
          if (BR) {
            const rm = Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1)));
            y0 -= rm * rm / (2 * BR) * 1.1 + .5;
          } /* on the planet the far corner of a bucket sits lower: its box reaches down to it */
          B.set([x0, y0, z0, x1, y1, z1], c * 6);
          wet[c] = w;
        }
      /* detail levels: for each bucket and each coarser spacing (2, 4, 8, 16 cells), the largest gap between the full grid's points and that coarser mesh (same diagonal) */
      const err = new Float32Array(256 * 5), lo = new Float32Array(256), hi = new Float32Array(256), Hc = (i, j) => HW[Math.min(j, N - 1) * N + Math.min(i, N - 1)];
      const RMk = this.R.roads.RM;
      for (let b = 0; b < 256; b++) {
        const bx = (b & 15) * 16, bz = (b >> 4) * 16;
        let l = 1e9, h = -1e9;
        for (let j = 0; j <= 16; j++)
          for (let i = 0; i <= 16; i++) {
            const v = Hc(bx + i, bz + j);
            if (v < l)
              l = v;
            if (v > h)
              h = v;
          }
        lo[b] = l;
        hi[b] = h;
        for (let L = 1; L < 5; L++) {
          const s = 1 << L;
          let e = 0;
          for (let j = 0; j <= 16; j++)
            for (let i = 0; i <= 16; i++) {
              const ci = Math.floor(i / s) * s, cj = Math.floor(j / s) * s;
              if (ci === i && cj === j)
                continue;
              const u = (i - ci) / s, v = (j - cj) / s, h00 = Hc(bx + ci, bz + cj), h11 = Hc(bx + ci + s, bz + cj + s);
              const m = u >= v ? h00 + (Hc(bx + ci + s, bz + cj) - h00) * u + (h11 - Hc(bx + ci + s, bz + cj)) * v : h00 + (h11 - Hc(bx + ci, bz + cj + s)) * u + (Hc(bx + ci, bz + cj + s) - h00) * v, hh = Hc(bx + i, bz + j), d = Math.abs(hh - m);
              if (d > e)
                e = d;
              if (RMk && m - hh > .06 && RMk[Math.min(bz + j, N - 1) * N + Math.min(bx + i, N - 1)])
                e = 1e6;
            } /* a coarser mesh that would stand 6 cm or more over a road's bed (the road is drawn 6 cm above its bed, and more with distance) is never used there: it would bury the road */
          err[b * 5 + L] = Math.max(e, err[b * 5 + L - 1]);
        }
      } /* never smaller than the finer level's: a coarser mesh cannot be closer */
      const o = this.bk || {};
      this.R.spatial.set('bucket', B, 256);
      this.bk = { B, wet, sea: seaB, lowest: lo.reduce((a, b) => Math.min(a, b), 1e9), ids: new Int32Array(256), vis: o.vis || new Uint8Array(256), visS: o.visS || new Uint8Array(256), visR: o.visR || new Uint8Array(256), nVis: 256, nWet: 0, tests: 0, draws: 0, err, lo, hi, lv: o.lv, lvU: o.lvU };
      this.bkDirty = false;
    },
    /* flags for the buckets a view can see. slot 0 = the camera (kept for plants and the read-out), 1 = scratch for shadow cascades, 2 = the sea mirror */
    bucketsVis(pl, slot) {
      if (!this.bk || this.bkDirty)
        this.G.bucketsBuild();
      const K = this.bk, out = slot === 0 ? K.vis : slot === 1 ? K.visS : K.visR;
      if (this.R.tiers.pf && this.R.tiers.pf.frustum === false) {
        out.fill(1);
        if (slot === 0) {
          K.nVis = 256;
          K.tests = 0;
        }
        return out;
      }
      out.fill(0);
      const n = this.R.spatial.frustum('bucket', pl, K.ids);
      for (let q = 0; q < n; q++)
        out[K.ids[q]] = 1;
      if (slot === 0) {
        K.nVis = n - (this.R.hidden ? this.R.hidden.blocks(out, K.B) : 0); /* the ones behind something are not drawn (renderer/pe_hidden.js) */
        K.tests = this.R.spatial.layer('bucket').tree.tests;
        K.draws = 0;
      }
      return out;
    },
    cellAt(x, z) {
      const N = GE_N;
      return clamp(Math.floor((z / this.G.S + .5) * N), 0, N - 1) * N + clamp(Math.floor((x / this.G.S + .5) * N), 0, N - 1);
    }
  } });
