/* =====================================================================
   Predator Engine · worldgen · the chunk generator for world streaming (worldgen/stream_gen.js). v181.
   One function, GE_STREAM_GEN(d), builds one chunk of a world bigger than one map: its heights, where its trees and bushes stand and where its rocks lie.
   It is self-contained (no engine names inside), so the same source runs on a worker thread (job kind 'streamChunk', core/pe_workers.js) and on the main
   thread (when there are no workers, and for heights asked for before a chunk has loaded): the two give the same numbers bit for bit.
   The lattice: every chunk lies on the centre map's own grid, cell = S / N, global sample gi at x = ((gi + .5) / N - .5) * S. Chunk k along an axis runs
   from sample b(k) = k*N - 1 (k >= 1) or k*N (k <= 0) for N cells (the centre's row of chunks, k = 0, has the centre's N - 1 cells), so neighbouring chunks
   share their border samples and chunk 1 starts on the centre map's last sample. The heights are one continuous function of the global sample (seeded value
   noise in world metres, shaped per world type), so two chunks always agree on their shared border. Near the centre map the function eases from the centre's
   own border heights (passed in as its two outer rows on each side) to the open land over a band, so the centre map and its ring meet without a step.
   Output: H, the heights with a one-sample apron on every side ((nx+3) x (nz+3), world metres, sea level 0), so normals at the border match the neighbour's;
   T, trees and bushes (x, y, z, turn, size 0-1, set 0 conifer / 1 broadleaf / 2 bush, variant pick 0-1); K, rocks (x, y, z, turn, size 0-1, rule index,
   variant 0/1, sink 0-1); min and max height and the ms it took.
   GE_STREAM_GEN.F(d, gi, gj) gives one height on the lattice (the same function), for heights asked for outside the loaded chunks.
   ===================================================================== */
const GE_STREAM_GEN = function (d) {
  const N = d.N, S = d.S, s = d.seed | 0, st = d.st, D = st.D, cell = S / N, t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const hs = (i, j, k) => {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const vn = (x, z, k) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hs(i, j, k), b = hs(i + 1, j, k), c = hs(i, j + 1, k), e = hs(i + 1, j + 1, k);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
  const fbm = (x, z, k, o) => {
    let t = 0, a = .5, n = 0;
    for (let q = 0; q < o; q++) {
      t += a * vn(x, z, k + q * 31);
      n += a;
      x = x * 2.03 + 17.1;
      z = z * 2.03 + 5.3;
      a *= .5;
    }
    return t / n;
  };
  const ss = (a, b, x) => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  };
  const rid = (x, z, k, o) => 1 - Math.abs(2 * fbm(x, z, k, o) - 1);
  /* the open land as a function of world metres, by world type */
  const open = (x, z) => {
    const k = st.kind;
    if (k === 'blank')
      return st.water ? -D : 0;
    if (k === 'desert') {
      const ang = .5 + (s % 5) * .22, ca = Math.cos(ang), sa = Math.sin(ang), swell = 14 + 9 * (fbm(x / 700 + 2, z / 700 + 5, s, 4) - .5), wq = (x * ca + z * sa) / S * 2 + .18 * (fbm(x / 450 + 11, z / 450 + 3, s + 1, 3) - .5);
      const ph = wq * 9 + 2.5 * fbm(x / 820 + 7, z / 820 + 1, s + 2, 3), f = ph - Math.floor(ph);
      let dd = f < .78 ? f / .78 : (1 - f) / .22;
      dd = dd * dd * (3 - 2 * dd);
      const field = ss(.36, .62, fbm(x / 600 + 20, z / 600 + 9, s + 3, 4)), dune = dd * (4 + 5 * fbm(x / 180 + 1, z / 180 + 4, s + 4, 3)) * field, m = fbm(x / 430 + 7, z / 430 + 3, s + 11, 4) + .12 * fbm(x / 130 + 5, z / 130 + 2, s + 12, 2) - .06;
      const t1 = ss(.54, .565, m), t2 = ss(.62, .635, m), mesa = t1 * (26 + 10 * fbm(x / 300 + 4, z / 300 + 6, s + 13, 2)) + t2 * 13;
      return Math.max(0, swell + mesa + dune * (1 - t1) + (fbm(x / 32, z / 32, s + 9, 2) - .5) * .8);
    }
    if (k === 'valley') {
      const r = rid(x / 900 + 3, z / 900 + 8, s + 5, 4), hl = fbm(x / 650 + 1, z / 650 + 7, s + 2, 4);
      return Math.max(0, 6 + 40 * Math.max(hl - .38, 0) + 55 * r * r * ss(.45, .7, hl) + (fbm(x / 45, z / 45, s + 9, 3) - .5) * 3);
    }
    /* water worlds: deep sea with islands of their own (archipelago more, swamp low and flat, dead flesh lumpy) */
    const f = 1 / (S * 1.15), m = fbm(x * f + 11.3, z * f + 4.7, s + 101, 4) + .12 * (fbm(x / 260 + 3, z / 260 + 9, s + 102, 3) - .5), thr = k === 'arch' ? .5 : k === 'swamp' ? .47 : .56, t = (m - thr) / (1 - thr) * 2.4;
    const bed = (fbm(x / 90 + 2, z / 90 + 6, s + 103, 3) - .5) * 4;
    if (t <= 0)
      return -D * ss(0, .35, -t) + bed * ss(0, .2, -t);
    if (k === 'swamp')
      return Math.min(t * 20, 1) * (1.2 + 2.2 * fbm(x / 160 + 3, z / 160 + 8, s + 5, 4) + 5 * ss(.62, .8, fbm(x / 420 + 9, z / 420 + 4, s + 6, 4)));
    if (k === 'flesh') {
      const b = fbm(x / 120 + 5, z / 120 + 3, s + 7, 4), v1 = Math.pow(rid(x / 260 + 11, z / 260 + 7, s + 3, 4), 9);
      return Math.min(t * 12, 1) * (3 + 26 * b * b + 5 * v1) + t * 4;
    }
    const r = rid(x / 480 + 3, z / 480 + 1, s + 5, 5);
    return t * 11 + Math.pow(t, 1.3) * (14 + 55 * r * r) + (fbm(x / 40, z / 40, s + 9, 3) - .5) * 3 * Math.min(t * 4, 1);
  };
  /* the centre map's border heights: the outer two rows on each side (t = row 0, b = row N-1, l = column 0, r = column N-1; *1 = one in) */
  const E = d.E, cH = (gi, gj) => {
    if (!E)
      return st.water ? -D : 0;
    if (gj === 0)
      return E.t0[gi];
    if (gj === N - 1)
      return E.b0[gi];
    if (gi === 0)
      return E.l0[gj];
    if (gi === N - 1)
      return E.r0[gj];
    if (gj === 1)
      return E.t1[gi];
    if (gj === N - 2)
      return E.b1[gi];
    if (gi === 1)
      return E.l1[gj];
    return E.r1[gj];
  };
  const band = S * .3;
  const F = (gi, gj) => {
    if (gi >= 0 && gi < N && gj >= 0 && gj < N)
      return cH(gi, gj); /* inside the centre map (only the apron reaches it): its own heights */
    const x = ((gi + .5) / N - .5) * S, z = ((gj + .5) / N - .5) * S, ci = Math.min(Math.max(gi, 0), N - 1), cj = Math.min(Math.max(gj, 0), N - 1), ox = (gi - ci) * cell, oz = (gj - cj) * cell, dist = Math.hypot(ox, oz), w = ss(0, band, dist), o0 = open(x, z), o = st.water ? o0 : Math.max(0, o0);
    return w >= 1 ? o : cH(ci, cj) * (1 - w) + o * w;
  };
  if (d.one)
    return F(d.gi, d.gj);
  /* the work as a generator that pauses after every row: a worker runs it straight through, the main thread a few ms a frame */
  const job = function* () {
    const cx = d.cx, cz = d.cz, b = q => q >= 1 ? q * N - 1 : q * N, bx = b(cx), bz = b(cz), nx = cx === 0 ? N - 1 : N, nz = cz === 0 ? N - 1 : N, W = nx + 3, Hn = nz + 3, H = new Float32Array(W * Hn);
    let mn = 1e9, mx = -1e9;
    for (let j = 0; j < Hn; j++) {
      for (let i = 0; i < W; i++) {
        const h = F(bx - 1 + i, bz - 1 + j);
        H[j * W + i] = h;
        if (i > 0 && j > 0 && i < W - 1 && j < Hn - 1) {
          if (h < mn)
            mn = h;
          if (h > mx)
            mx = h;
        }
      }
      yield 0;
    }
    const x0 = ((bx + .5) / N - .5) * S, z0 = ((bz + .5) / N - .5) * S, x1 = x0 + nx * cell, z1 = z0 + nz * cell;
    /* height and slope on the chunk (bilinear, as the mesh and GameEngine.hAt read it) */
    const hAt = (x, z) => {
      const u = Math.min(Math.max((x - x0) / cell, 0), nx - 1e-4), v = Math.min(Math.max((z - z0) / cell, 0), nz - 1e-4), i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, o = (j + 1) * W + i + 1, a = H[o], bb = H[o + 1], c = H[o + W], e = H[o + W + 1];
      return a + (bb - a) * fx + (c - a) * fz + (a - bb - c + e) * fx * fz;
    };
    const slope = (x, z) => {
      const a = hAt(x + cell, z) - hAt(x - cell, z), c = hAt(x, z + cell) - hAt(x, z - cell);
      return 1 - 1 / Math.sqrt(1 + (a * a + c * c) / (4 * cell * cell));
    };
    /* trees and bushes: a jittered grid in world metres (a point belongs to the chunk its position falls in, so borders neither double nor miss) */
    const T = [], tk = st.tree * d.plants, sp = Math.max(5, 10 / Math.sqrt(Math.max(tk, .02)));
    if (tk > 0)
      for (let cj = Math.floor(z0 / sp); cj <= Math.floor(z1 / sp); cj++) {
        yield 0;
        for (let ci = Math.floor(x0 / sp); ci <= Math.floor(x1 / sp); ci++) {
          const x = (ci + hs(ci, cj, s + 201)) * sp, z = (cj + hs(ci, cj, s + 202)) * sp;
          if (x < x0 || x >= x1 || z < z0 || z >= z1)
            continue;
          const y = hAt(x, z);
          if (y < st.beachH + 1.2 || y > st.treeH)
            continue;
          const sl = slope(x, z);
          if (sl > .42)
            continue;
          const forest = ss(.36, .62, fbm(x / 350 + 4, z / 350 + 9, s + 7, 3)), p = Math.min(1, (.08 + .92 * forest) * Math.min(tk, 1.6) * (1 - sl * 1.6));
          if (hs(ci, cj, s + 203) > p)
            continue;
          const r = hs(ci, cj, s + 204), set = y > st.coniferH ? (r < .85 ? 0 : 2) : (r < st.broadK ? 1 : r < st.broadK + .12 ? 0 : 2);
          T.push(x, y, z, hs(ci, cj, s + 205) * 6.2832, hs(ci, cj, s + 206), set, hs(ci, cj, s + 207));
        }
      }
    /* rocks: the rock system's own rules (height above the sea as a share of the world's highest point, slope, how common, size) on its own jittered grid */
    const K = [], R = d.rules || [], ra = d.rocks, step = ra > 0 ? Math.max(4, S / (42 * Math.sqrt(Math.max(ra, .05)))) : 0, hmax = Math.max(d.hmax || 1, 1), rs = (d.rockSeed | 0) * 131;
    if (step && R.length)
      for (let gz = Math.floor(z0 / step); gz <= Math.floor(z1 / step); gz++) {
        yield 0;
        for (let gx = Math.floor(x0 / step); gx <= Math.floor(x1 / step); gx++) {
          const x = (gx + hs(gx, gz, rs + 1)) * step, z = (gz + hs(gx, gz, rs + 2)) * step;
          if (x < x0 || x >= x1 || z < z0 || z >= z1)
            continue;
          const y = hAt(x, z);
          if (y < .15)
            continue;
          const hf = y / hmax, sl = slope(x, z);
          let tw = 0;
          const ok = [];
          for (let q = 0; q < R.length; q++) {
            const u = R[q];
            if (hf >= u.h0 && hf <= u.h1 && sl >= u.s0 && sl <= u.s1) {
              tw += u.w * u.n;
              ok.push(q, tw);
            }
          }
          if (!ok.length)
            continue;
          const pk = hs(gx, gz, rs + 3) * tw;
          let q = ok[0];
          for (let m = 0; m < ok.length; m += 2)
            if (ok[m + 1] >= pk) {
              q = ok[m];
              break;
            }
          if (hs(gx, gz, rs + 4) > Math.min(1, .55 * R[q].w + .1))
            continue;
          K.push(x, y, z, hs(gx, gz, rs + 6) * 6.2832, hs(gx, gz, rs + 5), q, hs(gx, gz, rs + 8) < .5 ? 0 : 1, hs(gx, gz, rs + 7));
        }
      }
    return { cx, cz, nx, nz, x0, z0, H, T: new Float32Array(T), K: new Float32Array(K), mn, mx, ms: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0 };
  };
  if (d.iter)
    return job();
  const it = job();
  let r = it.next();
  while (!r.done)
    r = it.next();
  return r.value;
};
/* one height on the lattice, for a place no loaded chunk covers yet (the same function the chunks are built from) */
GE_STREAM_GEN.F = (d, gi, gj) => GE_STREAM_GEN({ ...d, one: true, gi, gj });
/* the world type's shape for the generator, from the settings */
function geStreamStyle(P) {
  const wi = GE_WORLDS.indexOf(P.world), kind = ['isl', 'valley', 'arch', 'blank', 'isl', 'desert', 'swamp', 'flesh'][wi < 0 ? 0 : wi] || 'isl', water = !!P.baseWater;
  const T = { isl: [1, .7, 45], valley: [1.1, .75, 60], arch: [1, .7, 40], blank: [0, .7, 40], desert: [.06, 0, 999], swamp: [.9, .8, 999], flesh: [.25, .3, 999] }[kind];
  return { kind, water, D: P.oceanDepth ?? 32, beachH: P.beachH ?? 4.5, tree: T[0], broadK: T[1], coniferH: T[2], treeH: Math.max(40, (P.snowH ?? 95) * .95) };
}
