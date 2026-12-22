/* Predator Engine · worldgen · erosion: rain droplets cut gullies and drop silt; the coast is finished; the fine erosion pass (moved here from terrain in v112) */
Object.assign(GameEngine, {
  /* rain erosion: droplets run downhill, cut gullies where they speed up and drop silt where they slow (after Hans Beyer / Sebastian Lague) */
  erode(E, size, seed, count) {
    const N = GE_N, cs = size / N;
    let rs = (seed * 9301 + 49297) >>> 0;
    const rnd = () => {
      rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0;
      return rs / 4294967296;
    };
    for (let d = 0; d < count; d++) {
      let x = 3 + rnd() * (N - 7), y = 3 + rnd() * (N - 7), dx = 0, dy = 0, sp = 1, wt = 1, sed = 0;
      for (let l = 0; l < 56; l++) {
        const xi = x | 0, yi = y | 0, c = yi * N + xi, fx = x - xi, fy = y - yi, a = E[c], b = E[c + 1], g = E[c + N], q = E[c + N + 1], h = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + g * (1 - fx) * fy + q * fx * fy;
        if (h < 3)
          break; /* rain stops cutting on the coastal flat */
        dx = dx * .15 - ((b - a) * (1 - fy) + (q - g) * fy) * .85;
        dy = dy * .15 - ((g - a) * (1 - fx) + (q - b) * fx) * .85;
        const ln = Math.hypot(dx, dy);
        if (ln < 1e-7)
          break;
        dx /= ln;
        dy /= ln;
        x += dx;
        y += dy;
        if (x < 3 || y < 3 || x > N - 4 || y > N - 4)
          break;
        const xj = x | 0, yj = y | 0, c2 = yj * N + xj, ux = x - xj, uy = y - yj, dh = (E[c2] * (1 - ux) * (1 - uy) + E[c2 + 1] * ux * (1 - uy) + E[c2 + N] * (1 - ux) * uy + E[c2 + N + 1] * ux * uy - h) / cs, cap = Math.max(-dh * sp * wt * 4, .01);
        let m;
        if (sed > cap || dh > 0) {
          m = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .25;
          sed -= m;
        }
        else {
          m = -Math.min((cap - sed) * .045, -dh);
          sed -= m;
        }
        m *= cs;
        E[c] += m * (1 - fx) * (1 - fy);
        E[c + 1] += m * fx * (1 - fy);
        E[c + N] += m * (1 - fx) * fy;
        E[c + N + 1] += m * fx * fy;
        sp = Math.sqrt(Math.max(sp * sp - dh * 4, .01));
        wt *= .985;
      }
    }
    for (let k = 0; k < 2; k++) {
      const B = new Float32Array(E);
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const c = j * N + i;
          E[c] = B[c] * .4 + (B[c - 1] + B[c + 1] + B[c - N] + B[c + N]) * .15;
        }
    }
    for (let k = 0; k < 8; k++) {
      const B = new Float32Array(E);
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const c = j * N + i, e = B[c];
          if (e > -4 && e < 11)
            E[c] = e + ((B[c - 1] + B[c + 1] + B[c - N] + B[c + N]) * .25 - e) * .8 * (1 - geSS(4.5, 11, e));
        }
    }
  },
  /* The waterline: after erosion, banks and road works, the ground within a few metres of sea level is relaxed into an even ramp (not the rock banks, which are meant to be steep,
     and not river mouths). On a 3.5 m grid any bump there shows as a sawtooth where the flat sea cuts it; a smooth ramp gives a smooth shoreline for the waves to run up. */
  coastFinish(P) {
    if (!P.baseWater || !this.H)
      return;
    const N = GE_N, D = P.oceanDepth, H = this.H, RC = this.RC, RD = this.RD;
    for (let it = 0, itN = Math.round(18 * (1 - .6 * (P.beachSteep || 0))); it < itN; it++) {
      const B = Float32Array.from(H);
      for (let j = 2; j < N - 2; j++)
        for (let i = 2; i < N - 2; i++) {
          const c = j * N + i, e = B[c] - D;
          if (e < -3.4 || e > 4.2 || (RC && RC[c] > .3) || (RD && RD[c] < 3) || (this.RM && this.RM[c]))
            continue;
          H[c] = B[c] + ((B[c - 1] + B[c + 1] + B[c - N] + B[c + N]) * .2 + (B[c - N - 1] + B[c - N + 1] + B[c + N - 1] + B[c + N + 1]) * .05 - B[c]) * .9 * (1 - geSS(2.2, 3.8, Math.abs(e - .4)));
        }
    }
  },
  /* ---------- erosion and fine relief ---------- */
  /* The land is worn on a grid four times finer than the one the engine simulates and draws (1024 against 256). The finer grid is rained on and its loose slopes slide (TER, after the
     order of work in Terrabanana); its average goes back to the 256 grid, and what the 256 grid cannot hold is kept as a relief map: the extra slope for the shading, shade in hollows,
     and where ground was worn, laid down or drained. E = heights in metres on the 256 grid (changed in place); old = drops for the old soft erosion when the new one is off. */
  /* v180: the generator's erosion step goes through the world cache (worldgen/world_cache.js): the same land and settings a second time get the stored result.
     erodeHi below stays the plain work (it is also the code sent to the worker) */
  erodeStep(P, E, seed, old, floor) {
    if (typeof WorldCache !== 'undefined')
      return WorldCache.erode(this, P, E, seed, old, floor);
    this.erodeHi(P, E, seed, old, floor);
  },
  erodeHi(P, E, seed, old, floor) {
    const N = GE_N;
    if (!(P.erosion > 0)) {
      if (old)
        this.erode(E, P.span, seed, old);
      return;
    }
    const t0 = performance.now(), n = +P.reliefRes || 1024;
    let h = Float32Array.from(E), m = N, wear = new Float32Array(N * N), dep = new Float32Array(N * N), drops = 0, lo = 1e30, top = -1e30;
    for (let c = 0; c < h.length; c++) {
      const e = h[c];
      if (e < lo)
        lo = e;
      if (e > top)
        top = e;
    }
    /* the same rain at each scale in turn, so the land drains the way real ground does: valleys on the 256 grid, gullies running into them on the 512, rills on the 1024 */
    for (let lv = N; lv <= n; lv *= 2) {
      if (lv > m) {
        const f = lv / m;
        h = TER.blur(TER.resize(h, m, lv), lv, f * .6);
        m = lv; /* a smooth finer copy: no creases for the rain to follow */
        const a1 = lv === n ? 2.2 : 1.2, a2 = lv === n ? .8 : 0;
        for (let j = 0; j < lv; j++)
          for (let i = 0; i < lv; i++) {
            const c = j * lv + i, e = h[c];
            if (e > floor) {
              const u = (i + .5) / lv * 2 - 1, v = (j + .5) / lv * 2 - 1, k = geSS(floor, floor + 14, e);
              h[c] = e + k * ((geFbm(u * lv / 44 + 3, v * lv / 44 + 7, seed + 31 + lv, 3) - .4375) * a1 + (a2 ? (geFbm(u * 61 + 1, v * 61 + 5, seed + 32, 2) - .375) * a2 : 0));
            }
          }
      } /* ground too fine for the coarser grid, for the rain to branch on */
      const d = Math.round(400000 * P.erosion * (lv / 1024) * (lv / 1024) * (lv === N ? 8 : lv === 2 * N ? 2.5 : 1)), /* most of the work goes into the coarse grid, where it becomes real valleys in the mesh */ maps = TER.rain(h, lv, { drops: d, seed: seed + lv, relief: top - lo, floor });
      drops += d;
      TER.talus(h, lv, Math.tan(P.talus * Math.PI / 180) * P.span / lv, Math.round(40 * P.thermal), maps.deposit, floor);
      if (lv === n) {
        wear = maps.wear;
        dep = maps.deposit;
      }
    } /* the maps come from the finest pass, so they are thin lines: rills and the fans at their feet */
    const low = n === N ? Float32Array.from(h) : TER.shrink(h, n, N);
    for (let c = 0; c < N * N; c++)
      if (E[c] > floor - 6 || low[c] > floor - 6)
        E[c] = low[c];
    for (let k = 0; k < 8; k++) {
      const B = new Float32Array(E);
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const c = j * N + i, e = B[c];
          if (e > -4 && e < 11)
            E[c] = e + ((B[c - 1] + B[c + 1] + B[c - N] + B[c + N]) * .25 - e) * .8 * (1 - geSS(4.5, 11, e));
        }
    } /* the strand and the shallows stay smooth: sand, not gullies */
    this.rel = { n, hi: h, low: Float32Array.from(low), wear, dep, drops, ms: performance.now() - t0 };
  },
  /* ---------- baked ground texture ---------- */
});
