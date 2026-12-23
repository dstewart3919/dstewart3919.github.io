/* =====================================================================
   Predator Engine · core · generation and loading on background threads (core/pe_bg_jobs.js): class BgJobSystem (BgJobs). v187.
   The rule: every use of plant generation, rock generation, parallax / relief generation and loading runs on the worker pool (core/pe_workers.js), as
   core/pe_heavy_jobs.js did for nav, probe shapes, the horizon map, rock shapes and trees. This file moves what was still on the main thread. Each job has
   a setting in the group "Background jobs" (Worker thread / Main thread (as before)), falls back to the main thread's own code when there are no workers
   or the job fails, and gives the same numbers as the main-thread code (command bgcheck compares the arrays). The owners' methods are wrapped here; with a
   setting on Main thread the old code runs exactly as before. What the GPU does (shader bakes, uploads, mip chains) stays on the main thread.
   ground layers   the 25 ground texture layers: the Parallax Texture Generator's gen and post (height, colour, roughness, occlusion, normals) per layer.
           The flat-colour placeholder layers show until each lands; the upload stays in materials/render.js texStep (hook texPre).
   plants          DynamicPlants' grass, flower and sea-plant meshes (near and far) per variant; the grow queue takes each when it lands.
   bark            DynamicPlants' quick bark set (128 x 256 colour, normal, height arrays) per bark style and hue; a tree waits for its bark.
   relief          the relief bake's CPU part (slope, occlusion, wear, deposit and flow maps, 1024 squared); neutral relief shows until it lands. Done at
           once on the main thread when a rule needs its maps in the same build (Erosion ground above 0).
   detail          the detail mesh's height texture (erosion's fine height minus the 256 grid).
   cliff map       the cliff, overhang, foot and ridge maps. Done at once on the main thread when Cliff rock, Erosion ground or Rocks on cliffs read it.
   rock merge      the static rocks merged into one mesh with the triangles under the ground cut out; the old mesh draws until the new one lands.
           With holes in the ground the merge stays on the main thread (the holes clip the rocks there).
   nav (local)     a changed box of the nav grid above "local rebuild: cells" cells; smaller boxes cost less than sending them and stay.
   probe light     the light probes' light bake (sun shadow march over the land, the land's light, every probe's sum).
   light map       the lamps' light map (256 squared, with its shadow march).
   assets          packed models (base64 + deflate) and packed data: fetched, decoded and inflated in a thread, the bytes handed over without a copy.
   first world     the first world of a session: the land is shown at once without its fine erosion, the erosion runs on a worker and the finished world
           replaces it (the same land as before, byte for byte). As before: the first world is eroded on the main thread before the first frame.
   Also here: "When every thread is busy" (core/pe_heavy_jobs.js busy()): Queue by priority (default) instead of doing the job on the main thread.
   Commands: bgjobs (report), bgcheck [name|all]. GE.bgJobs(), GE.bgCheck(what). Report line: BgJobs.line().
   ===================================================================== */
/* ---- worker source: one ground texture layer (PTG is the library, made in the thread) ---- */
const GE_BG_TEX = function (d) {
  const M = PTG.gen(d.id, d.res, d.seed), R = PTG.post(M.h, d.res, d.depth);
  return { alb: M.alb, h: M.h, r: M.r, occ: R.occ, nrm: R.nrm };
};
/* ---- worker source: a grass, flower or sea-plant variant (VegetationSystem.vegGrow's else branch), or a quick bark set ---- */
const GE_BG_DP = function (d) {
  if (d.op === 'bark')
    return DP.texgen.barkArrays(d.style, d.hue, DP.texgen.BARK_QUICK);
  const M = { grass: DP.grass, aq: DP.aquatic, flower: DP.flower }[d.kind], PR = M.GRASS_PRESETS || M.AQUATIC_PRESETS || M.FLOWER_PRESETS, P0 = { ...(PR[d.name] || Object.values(PR)[0]), seed: d.seed }, Vs = (M.makeGrassVariants || M.makeAquaticVariants || M.makeVariants)(P0, d.V), bl = M.buildGrass || M.buildAquatic || M.buildFlower, l0 = Math.max(0, d.lod - 1);
  if (d.kind === 'grass') {
    for (const k of ['heightMin', 'heightMax'])
      if (P0[k])
        P0[k] *= d.gl[0];
    if (P0.width)
      P0.width *= d.gl[1];
    if (P0.blades)
      P0.blades = Math.round(P0.blades * 1.5);
  }
  const near = bl(P0, Vs[d.v], l0), far = l0 >= 2 ? null : bl(P0, Vs[d.v], l0 + 1);
  return { near, far };
};
/* ---- worker source: the detail mesh's height map (DetailMeshSystem.capture's loop) ---- */
const GE_BG_DETAIL = function (d) {
  const n = d.n, N = d.N, hi = d.hi, low = d.low, RD = d.RD, HW = d.HW, bw = d.bw, bh = d.bh, Mk = new Float32Array(N * N);
  for (let c = 0; c < N * N; c++)
    Mk[c] = (RD ? geSS(1.1, 2.6, RD[c]) : 1) * (bw && HW ? geSS(bh + 1.5, bh + 8, HW[c]) : 1);
  const D = new Float32Array(n * n), bil = (A, u, v) => {
    const i = clamp(Math.floor(u), 0, N - 2), j = clamp(Math.floor(v), 0, N - 2), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = A[j * N + i], b = A[j * N + i + 1], c = A[(j + 1) * N + i], e = A[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  let lo = 0, hm = 0;
  for (let y = 0; y < n; y++) {
    const v = (y + .5) / n * N - .5;
    for (let x = 0; x < n; x++) {
      const u = (x + .5) / n * N - .5, k = y * n + x, q = clamp((hi[k] - bil(low, u, v)) * bil(Mk, u, v), -6, 6);
      D[k] = q;
      if (q < lo)
        lo = q;
      if (q > hm)
        hm = q;
    }
  }
  return { D, lo, hm };
};
/* ---- worker source: the relief bake's maps (GameEngine.reliefBake between the cache look-up and the uploads) ---- */
const GE_BG_RELIEF = function (d) {
  const N = d.N, n = d.n, cell = d.span / n, cl = d.span / N, hi = d.hi, low = d.low, HW = d.HW, RD = d.RD, bw = d.bw, bh = d.bh, Bx = new Float32Array(N * N), Bz = new Float32Array(N * N), Mk = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = j * N + i, e = HW[c];
      Bx[c] = (low[j * N + Math.min(i + 1, N - 1)] - low[j * N + Math.max(i - 1, 0)]) / (2 * cl);
      Bz[c] = (low[Math.min(j + 1, N - 1) * N + i] - low[Math.max(j - 1, 0) * N + i]) / (2 * cl);
      Mk[c] = (RD ? geSS(1.1, 2.6, RD[c]) : 1) * (bw ? geSS(bh + 1.5, bh + 8, e) : 1);
    }
  const bx = TER.resize(Bx, N, n), bz = TER.resize(Bz, N, n), mk = TER.resize(TER.blur(Mk, N, 1.2), N, n), acc = TER.flow(TER.blur(hi, n, 1), n), ao = TER.occl(hi, n, cell), wb = TER.blur(d.wear, n, 1.5), db = TER.blur(d.dep, n, 1.5), kw = 1 / Math.max(TER.pct(wb, .995, 11), 1e-6), kd = 1 / Math.max(TER.pct(db, .995, 11), 1e-6), kf = 1 / Math.log(n * n * .02), G = new Float32Array(n * n * 4), M = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    const ym = Math.max(y - 1, 0), yp = Math.min(y + 1, n - 1);
    for (let x = 0; x < n; x++) {
      const c = y * n + x, xm = Math.max(x - 1, 0), xp = Math.min(x + 1, n - 1), m = mk[c];
      G[c * 4] = clamp(((hi[y * n + xp] - hi[y * n + xm]) / ((xp - xm) * cell) - bx[c]) * m, -4, 4);
      G[c * 4 + 1] = clamp(((hi[yp * n + x] - hi[ym * n + x]) / ((yp - ym) * cell) - bz[c]) * m, -4, 4);
      G[c * 4 + 2] = 1 - (1 - ao[c]) * m;
      G[c * 4 + 3] = 1;
      M[c * 4] = Math.min(wb[c] * kw, 1) * m * 255;
      M[c * 4 + 1] = Math.min(db[c] * kd, 1) * m * 255;
      M[c * 4 + 2] = clamp(Math.log(acc[c]) * kf, 0, 1) * m * 255;
      M[c * 4 + 3] = 255;
    }
  }
  const sm = (A, ch) => {
    const o = new Float32Array(N * N), f = n / N;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let b = 0; b < f; b++)
          for (let a = 0; a < f; a++)
            s += A[((j * f + b) * n + i * f + a) * 4 + ch];
        o[j * N + i] = s / (f * f * 255);
      }
    return o;
  };
  const mips = [];
  for (let w = n, D = G; w > 1;) {
    const h2 = w >> 1, D2 = new Float32Array(h2 * h2 * 4);
    for (let y = 0; y < h2; y++)
      for (let x = 0; x < h2; x++) {
        const a = (2 * y * w + 2 * x) * 4, b = a + w * 4, o = (y * h2 + x) * 4;
        for (let q = 0; q < 4; q++)
          D2[o + q] = (D[a + q] + D[a + 4 + q] + D[b + q] + D[b + 4 + q]) * .25;
      }
    mips.push(D2);
    D = D2;
    w = h2;
  } /* the slope map's smaller copies (reliefBake's own loop) */
  return { G, M, mips, relLow: { wear: sm(M, 0), dep: sm(M, 1), flow: sm(M, 2) } };
};
/* ---- worker source: the cliff map (WorldRulesSystem.buildCliff's loops) ---- */
const GE_BG_CLIFF = function (d) {
  const N = d.N, HW = d.HW, cell = d.S / N, thr = d.thr, n2 = N * N, cliff = new Float32Array(n2), over = new Float32Array(n2), foot = new Float32Array(n2), ridge = new Float32Array(n2), slope = new Float32Array(n2);
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
  for (let j = 2; j < N - 2; j++)
    for (let i = 2; i < N - 2; i++) {
      const c = j * N + i, h = HW[c];
      let sm = 0;
      for (const q of D) {
        const g = Math.abs(h - HW[c + q[1] * N + q[0]]) / (q[2] * cell);
        if (g > sm)
          sm = g;
      }
      slope[c] = sm;
      cliff[c] = geSS(thr * .75, thr * 1.25, sm);
      const L = h - (HW[c - 1] + HW[c + 1] + HW[c - N] + HW[c + N]) * .25;
      let a2 = 0;
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++)
          a2 += HW[c + b * N + a];
      const L2 = h - (a2 - h) / 24;
      over[c] = cliff[c] * geSS(.4, 2.2, L);
      ridge[c] = geSS(.6, 3, L2) * (1 - geSS(thr * .9, thr * 1.4, sm) * .5);
      foot[c] = geSS(.4, 2.2, -L) * geSS(thr * .4, thr, sm);
    }
  const R = 3;
  for (let j = R; j < N - R; j++)
    for (let i = R; i < N - R; i++) {
      const q = j * N + i, cq = cliff[q];
      if (cq < .3)
        continue;
      const hq = HW[q] - 1.5;
      for (let b = -R; b <= R; b++)
        for (let a = -R; a <= R; a++) {
          const c = q + b * N + a;
          if (cliff[c] > .6 || HW[c] > hq)
            continue;
          const e = Math.hypot(a, b);
          if (e > R + .5)
            continue;
          const v = cq * (1 - e / (R + 1.5));
          if (v > foot[c])
            foot[c] = v;
        }
    }
  for (let c = 0; c < n2; c++)
    foot[c] *= 1 - cliff[c];
  const T = new Uint8Array(n2 * 4);
  let nc = 0, no = 0, nf = 0;
  for (let c = 0; c < n2; c++) {
    T[c * 4] = cliff[c] * 255;
    T[c * 4 + 1] = over[c] * 255;
    T[c * 4 + 2] = foot[c] * 255;
    T[c * 4 + 3] = ridge[c] * 255;
    if (cliff[c] > .5)
      nc++;
    if (over[c] > .5)
      no++;
    if (foot[c] > .5)
      nf++;
  }
  return { cliff, over, foot, ridge, slope, T, nc, no, nf };
};
/* ---- worker source: static rocks merged into one mesh, the triangles wholly under the ground cut out (RockSystem.merge without holes) ---- */
const GE_BG_ROCK_MERGE = function (d) {
  const N = d.N, S = d.S, H = d.HW, buf = d.buf, cut = d.cut, out = [];
  const hAt = (x, z) => {
    const u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], e = H[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  for (const recs of d.groups) {
    let nv = 0, ni = 0;
    for (const r of recs) {
      const g = d.shapes[r.g];
      nv += g.position.length / 3;
      ni += g.index.length;
    }
    const pos = new Float64Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 4), idx = new Uint32Array(ni), un = new Uint8Array(nv);
    let vb = 0, k = 0, cin = 0, cout = 0;
    for (const r of recs) {
      const g = d.shapes[r.g], s = r.size, c = Math.cos(r.yaw), sn = Math.sin(r.yaw), base = vb, cc = r.col, P = g.position, Nm = g.normal, w = r.ki + (r.glow || 0);
      for (let v = 0; v < P.length; v += 3) {
        const lx = P[v] * s, ly = P[v + 1] * s, lz = P[v + 2] * s, nx = Nm[v], ny = Nm[v + 1], nz = Nm[v + 2], q = vb * 3, x = r.x + c * lx + sn * lz, y = r.ty + ly, z = r.z - sn * lx + c * lz;
        pos[q] = x;
        pos[q + 1] = y;
        pos[q + 2] = z;
        nor[q] = c * nx + sn * nz;
        nor[q + 1] = ny;
        nor[q + 2] = -sn * nx + c * nz;
        col[vb * 4] = cc[0];
        col[vb * 4 + 1] = cc[1];
        col[vb * 4 + 2] = cc[2];
        col[vb * 4 + 3] = w;
        un[vb] = cut && y < hAt(x, z) - buf ? 1 : 0;
        vb++;
      }
      const I = g.index;
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], e = I[t + 2];
        cin++;
        if (cut && un[base + a] && un[base + b] && un[base + e])
          continue;
        idx[k++] = base + a;
        idx[k++] = base + b;
        idx[k++] = base + e;
        cout++;
      }
    }
    out.push({ pos: new Float32Array(pos), nor, col, idx: idx.slice(0, k), cin, cout });
  }
  return out;
};
/* ---- worker source: a box of the nav grid, the ground loop of NavSystem.rebuildBox (cells i0..i1, j0..j1 already widened by the caller as rebuildBox does) ---- */
const GE_BG_NAV_BOX = function (d) {
  const n = d.n, N = d.N, S = d.S, cs = S / n, Hh = S / 2, HW = d.HW, ID = d.ID, WD = d.WD, OC = d.OC, RM = d.RM, sea = d.sea, same = n === N, i0 = d.i0, i1 = d.i1, j0 = d.j0, j1 = d.j1;
  const a0 = Math.max(0, i0 - 1), a1 = Math.min(n - 1, i1 + 1), b0 = Math.max(0, j0 - 1), b1 = Math.min(n - 1, j1 + 1), gw = a1 - a0 + 1, gh = b1 - b0 + 1, w = i1 - i0 + 1, h = j1 - j0 + 1, gnd = new Float32Array(gw * gh), type = new Uint8Array(w * h), cost = new Float32Array(w * h), hgt = new Float32Array(w * h);
  const hAt = (x, z) => {
    const u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = HW[j * N + i], b = HW[j * N + i + 1], c = HW[(j + 1) * N + i], e = HW[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  const cellAt = (x, z) => clamp(Math.floor((z / S + .5) * N), 0, N - 1) * N + clamp(Math.floor((x / S + .5) * N), 0, N - 1), G = (i, j) => gnd[(j - b0) * gw + i - a0]; /* a cell's slope reads one cell beyond it: inside the ring the job makes, as in rebuildBox */
  const maxS = Math.tan(d.maxSlope * Math.PI / 180), sW = d.slopeCost, road = d.road, swim = d.swim;
  for (let j = b0; j <= b1; j++)
    for (let i = a0; i <= a1; i++)
      gnd[(j - b0) * gw + i - a0] = same ? HW[j * N + i] : hAt((i + .5) * cs - Hh, (j + .5) * cs - Hh);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const c = (j - j0) * w + i - i0, x = (i + .5) * cs - Hh, z = (j + .5) * cs - Hh, hh = G(i, j);
      hgt[c] = hh;
      if (i === 0 || j === 0 || i === n - 1 || j === n - 1) {
        type[c] = 6;
        cost[c] = 1e9;
        continue;
      }
      const gx = (G(i + 1, j) - G(i - 1, j)) / (2 * cs), gz = (G(i, j + 1) - G(i, j - 1)) / (2 * cs), sl = Math.hypot(gx, gz), hc = same ? j * N + i : cellAt(x, z);
      let ws = sea && OC && OC[hc] ? 0 : WD && WD[hc * 4] > .05 ? HW[hc] + WD[hc * 4] : -1e9;
      if (sea && hh < 0)
        ws = Math.max(ws, 0);
      const dep = ws - hh;
      if (dep > 1.1) {
        type[c] = 3;
        cost[c] = swim ? 8 : 1e9;
        hgt[c] = ws;
        continue;
      }
      if (sl > maxS) {
        type[c] = 4;
        cost[c] = 1e9;
        continue;
      }
      const m = ID ? ID[hc] : 0, kk = sl / maxS;
      let co = 1 + sW * kk * kk, t = 0;
      if (dep > .05) {
        t = 2;
        co += 1.5 + dep * 2;
        hgt[c] = ws;
      }
      else if ((m >= 20 && m <= 23) || (RM && RM[hc])) {
        t = 1;
        co *= road;
      }
      type[c] = t;
      cost[c] = co;
    }
  return { type, cost, hgt, gnd, a0, b0, gw, gh };
};
/* ---- worker source: the light probes' light bake (LightProbeSystem.lighting, phases 1 and 2), over the shared shape ---- */
const GE_BG_PROBE_LIGHT = function (d, SH) {
  const A = SH.probeLit;
  if (!A || A.ver !== d.ver)
    throw new Error('the probe data on this thread is not the one asked for');
  const X = d.X, M = A.M, S = A.S, L = X.L, H = A.H, N = A.N, D = A.D, dirs = A.dirs, hit = A.hit, vis = A.vis, base = A.base, NX = A.NX, NP = A.NP, n = d.cN, Al = d.alb, hmax = d.hmax, sh = new Float32Array(M * M), Rd = new Float32Array(M * M * 3), out = new Float32Array(A.outN), SKY = 65535, SEA = 65534, BOX = 65533;
  const hAt = (x, z) => {
    let u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5;
    u = u < 0 ? 0 : u > N - 1.001 ? N - 1.001 : u;
    v = v < 0 ? 0 : v > N - 1.001 ? N - 1.001 : v;
    const i = u | 0, j = v | 0, fx = u - i, fy = v - j, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], e = H[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  const sky = (dx, dy, dz) => {
    const up = Math.pow(Math.max(dy, 0), 1.333), g = X.sunUp ? Math.pow(Math.max(dx * X.L[0] + dy * X.L[1] + dz * X.L[2], 0), 8) * .05 : 0, o = [0, 0, 0];
    for (let c = 0; c < 3; c++)
      o[c] = (X.skyH[c] + (X.skyT[c] - X.skyH[c]) * up) * 1.1 + .004 + X.sunC[c] * g;
    return o;
  };
  for (let q = 0; q < M * M; q++) {
    if (!X.sunUp || L[1] <= 0) {
      sh[q] = 0;
      continue;
    }
    const i = q % M, j = (q / M) | 0, x = ((i + .5) / M - .5) * S, z = ((j + .5) / M - .5) * S, y = hAt(x, z) + .5;
    let t = S / M * .7, s = 1;
    while (t < S) {
      const px = x + L[0] * t, py = y + L[1] * t, pz = z + L[2] * t;
      if (py > hmax || Math.abs(px) > S * .5 || Math.abs(pz) > S * .5)
        break;
      const e = hAt(px, pz) - py;
      if (e > 0) {
        s = 0;
        break;
      }
      s = Math.min(s, 1 + e / (t * .05 + .5));
      t += Math.max(S / M * .5, t * .08);
    }
    sh[q] = Math.max(0, s);
  }
  for (let q = 0; q < M * M; q++) {
    const nx = n[q * 3], ny = n[q * 3 + 1], nz = n[q * 3 + 2], nl = Math.max(nx * L[0] + ny * L[1] + nz * L[2], 0) * sh[q], k = ny * .5 + .5;
    for (let c = 0; c < 3; c++)
      Rd[q * 3 + c] = Al[q * 3 + c] * (X.sunC[c] * nl + X.ambG[c] + (X.ambS[c] - X.ambG[c]) * k);
  }
  const sk = new Float32Array(D * 3), se = new Float32Array(D * 3);
  for (let e = 0; e < D; e++) {
    const dx = dirs[e * 3], dy = dirs[e * 3 + 1], dz = dirs[e * 3 + 2], s = sky(dx, dy, dz), m = sky(dx, -dy, dz);
    for (let c = 0; c < 3; c++) {
      sk[e * 3 + c] = s[c];
      se[e * 3 + c] = m[c] * .1 + X.ambS[c] * .03;
    }
  }
  const bx = [0, 1, 2].map(c => .22 * (X.ambG[c] + (X.ambS[c] - X.ambG[c]) * .5 + X.sunC[c] * Math.max(L[1], 0) * .35)), gb = X.gb, W = 4 * NX;
  for (let p = 0; p < NP; p++) {
    let r0 = 0, g0 = 0, b0 = 0, rx = 0, gx = 0, bx_ = 0, ry = 0, gy = 0, by = 0, rz = 0, gz = 0, bz = 0;
    for (let e = 0; e < D; e++) {
      const h = hit[p * D + e];
      let r, g, b;
      if (h === SKY) {
        r = sk[e * 3];
        g = sk[e * 3 + 1];
        b = sk[e * 3 + 2];
      }
      else if (h === SEA) {
        r = se[e * 3] * gb;
        g = se[e * 3 + 1] * gb;
        b = se[e * 3 + 2] * gb;
      }
      else if (h === BOX) {
        r = bx[0] * gb;
        g = bx[1] * gb;
        b = bx[2] * gb;
      }
      else {
        r = Rd[h * 3] * gb;
        g = Rd[h * 3 + 1] * gb;
        b = Rd[h * 3 + 2] * gb;
      }
      const dx = dirs[e * 3], dy = dirs[e * 3 + 1], dz = dirs[e * 3 + 2];
      r0 += r;
      g0 += g;
      b0 += b;
      rx += r * dx;
      gx += g * dx;
      bx_ += b * dx;
      ry += r * dy;
      gy += g * dy;
      by += b * dy;
      rz += r * dz;
      gz += g * dz;
      bz += b * dz;
    }
    const i = p % NX, row = (p / NX) | 0, k0 = 1 / D, k1 = 2 / D, o = c => (row * W + c * NX + i) * 4, colI = p % (NX * NX);
    let q = o(0);
    out[q] = r0 * k0;
    out[q + 1] = g0 * k0;
    out[q + 2] = b0 * k0;
    out[q + 3] = vis[p];
    q = o(1);
    out[q] = rx * k1;
    out[q + 1] = gx * k1;
    out[q + 2] = bx_ * k1;
    out[q + 3] = base[colI];
    q = o(2);
    out[q] = ry * k1;
    out[q + 1] = gy * k1;
    out[q + 2] = by * k1;
    out[q + 3] = 0;
    q = o(3);
    out[q] = rz * k1;
    out[q + 1] = gz * k1;
    out[q + 2] = bz * k1;
    out[q + 3] = 0;
  }
  return { sh, rad: Rd, out };
};
/* ---- worker source: the lamps' light map (LightMapSystem.bake's loop over the lamps) ---- */
const GE_BG_LIGHTMAP = function (d) {
  const H = d.H, W = d.W, L = d.L, ts = W.size / 256, inv = 1 / ts, sh = d.sh, HW = d.HW, N = d.N, S = d.S, O = new Float32Array(256 * 256 * 4);
  for (let i = 0, k = 0; i < 65536; i++, k += 4) {
    O[k] = O[k + 1] = O[k + 2] = 0;
    O[k + 3] = H[i];
  }
  const hAt = (x, z) => {
    const u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = HW[j * N + i], b = HW[j * N + i + 1], c = HW[(j + 1) * N + i], e = HW[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  const hgt = (x, z) => {
    const u = (x - W.x0) * inv - .5, v = (z - W.z0) * inv - .5;
    if (u < 0 || v < 0 || u >= 255 || v >= 255)
      return hAt(x, z);
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * 256 + i;
    return (H[o] * (1 - fu) + H[o + 1] * fu) * (1 - fv) + (H[o + 256] * (1 - fu) + H[o + 257] * fu) * fv;
  };
  let nL = 0, tex = 0;
  for (const l of L) {
    const r = l.r, lx = l.p[0], ly = l.p[1], lz = l.p[2];
    const i0 = Math.max(1, Math.floor((lx - r - W.x0) * inv)), i1 = Math.min(254, Math.ceil((lx + r - W.x0) * inv)), j0 = Math.max(1, Math.floor((lz - r - W.z0) * inv)), j1 = Math.min(254, Math.ceil((lz + r - W.z0) * inv));
    if (i0 > i1 || j0 > j1)
      continue;
    nL++;
    const spot = l.type === 'spot' && l.d, dm = spot ? Math.hypot(l.d[0], l.d[1], l.d[2]) || 1 : 1, cone = l.cone ?? .9;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const o = j * 256 + i, gx = W.x0 + (i + .5) * ts, gz = W.z0 + (j + .5) * ts, gy = H[o], dx = lx - gx, dy = ly - gy, dz = lz - gz, dd = dx * dx + dy * dy + dz * dz;
        if (dd > r * r)
          continue;
        const dl = Math.sqrt(dd), Lx = dx / dl, Ly = dy / dl, Lz = dz / dl, hx = (H[o + 1] - H[o - 1]) / (2 * ts), hz = (H[o + 256] - H[o - 256]) / (2 * ts), nm = Math.hypot(hx, 1, hz), nl = (-hx * Lx + Ly - hz * Lz) / nm;
        if (nl <= 0)
          continue;
        let k = 1;
        if (spot) {
          const c = -(Lx * l.d[0] + Ly * l.d[1] + Lz * l.d[2]) / dm, e0 = cone, e1 = cone + (1 - cone) * .35, x = Math.min(1, Math.max(0, (c - e0) / (e1 - e0)));
          k = x * x * (3 - 2 * x);
          if (k <= 0)
            continue;
        }
        const f0 = r * .6, fx = Math.min(1, Math.max(0, (dl - f0) / (r - f0))), fall = 1 - fx * fx * (3 - 2 * fx);
        if (fall <= 0)
          continue;
        let vis = 1;
        if (sh) {
          const sy = gy + .3, ns = Math.min(8, Math.max(2, Math.ceil(dl / (2 * ts))));
          for (let s = 1; s <= ns; s++) {
            const t = s / (ns + 1), px = gx + dx * t, pz = gz + dz * t, py = sy + (ly - sy) * t, cl = py - hgt(px, pz);
            if (cl < .2) {
              const v = Math.max(0, (cl + .6) / .8);
              if (v < vis)
                vis = v;
              if (vis <= 0)
                break;
            }
          }
          if (vis <= 0)
            continue;
          vis = vis * vis * (3 - 2 * vis);
        }
        const w = nl * k * fall * vis / (dd + .3), q = o * 4;
        O[q] += l.c[0] * w;
        O[q + 1] += l.c[1] * w;
        O[q + 2] += l.c[2] * w;
        tex++;
      }
  }
  return { O, nL, tex };
};
/* ---- worker source: a packed asset fetched, base64-decoded and inflated in the thread (AssetSystem.fetchKind 'packed' and 'inflate') ---- */
const GE_BG_ASSET = function (d) {
  const b64ToBytes = s0 => {
    const s = atob(s0), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++)
      u[i] = s.charCodeAt(i);
    return u;
  };
  const inflate = (u, fmt) => new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream(fmt))).arrayBuffer();
  if (d.op === 'inflate')
    return inflate(b64ToBytes(d.b64), d.format || 'gzip').then(b => ({ buf: b }));
  return fetch(d.url).then(r => {
    if (!r.ok)
      throw new Error(d.url + ' ' + r.status);
    return r.text();
  }).then(txt => {
    const b64 = txt.slice(txt.indexOf('"') + 1, txt.lastIndexOf('"'));
    return inflate(b64ToBytes(b64), 'deflate').then(b => ({ buf: b, chars: txt.length }));
  });
};
function geBgTerSrc() {
  const fn = f => f.toString();
  return '{' + Object.entries(TER).map(([k, v]) => typeof v === 'function' ? (fn(v).startsWith(k + '(') ? fn(v) : k + ':' + fn(v)) : k + ':' + JSON.stringify(v)).join(',') + '}';
}
const GE_BG_FIRST = ['Placeholder land, erosion on a worker', 'As before (eroded on the main thread before the first frame)', 'Auto (placeholder land on devices with more than 2 cores)'];
/* the settings: key -> [job name in the report, label] */
const GE_BG_SET = { jobTexLayers: ['groundLayers', 'Ground texture layers (Parallax Texture Generator: gen and post per layer)'], jobPlants: ['plants', 'Grass, flowers and sea plants (DynamicPlants)'], jobBark: ['bark', 'Bark, the quick set (DynamicPlants bark arrays)'],
  jobRelief: ['relief', 'Relief bake: the CPU part (slope, occlusion, wear, deposit, flow)'], jobDetail: ['detail', 'Detail mesh: the height texture'], jobCliff: ['cliff', 'Cliff map'], jobRockMerge: ['rockMerge', 'Rocks: the merge with the ground cut'],
  jobNavLocal: ['navLocal', 'Nav grid: local rebuilds (boxes above the cell count below)'], jobProbeLight: ['probeLight', 'Light probes: the light bake'], jobLightMap: ['lightMap', 'Light map bake (lamps)'], jobAssets: ['assets', 'Assets: packed models and packed data (decode and inflate)'] };
class BgJobSystem extends PESystem {
  static key = 'bgJobs';
  static needs = ['workers', 'terrain', 'vegetation', 'frame'];
  static uses = ['worldCache', 'water', 'detailmesh', 'worldRules', 'rocks', 'holes', 'nav', 'probes', 'lightMap', 'assets', 'worldStream', 'clusters', 'commands', 'heavyJobs', 'roads']; /* asked for when they are there */
  constructor() {
    super('core.bgJobs', { label: 'Background jobs: ground layers, plants, bark, relief, detail, cliff map, rock merge, local nav, probe light, light map, assets, first world', file: 'core/pe_bg_jobs.js', groups: ['Background jobs'] });
    this.st = {};
    this.defd = new Set();
    this.tex = new Map();
    this.bark = {};
    this.plv = 0;
    this.plHash = '';
    this.checks = null;
    this.first = null;
    this.marks = {};
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    R.commands.on('bgjobs', () => this.report(), 'bgjobs: generation and loading moved to worker threads: where each runs, how many ran there or on the main thread, main-thread ms');
    R.commands.on('bgcheck', a => this.check(a || 'all'), 'bgcheck [tex|plants|bark|relief|detail|cliff|rocks|nav|probes|lightmap|assets|all]: run the worker and the main-thread code on the same input and compare the arrays');
    if (typeof GE !== 'undefined') {
      GE.bgJobs = () => this.report();
      GE.bgCheck = a => this.check(a || 'all');
    }
    if (this.R.workers && this.R.workers.ok()) {
      try {
        this.R.workers.start();
      }
      catch (e) { }
    } /* the threads are up before the first frame asks for them */
    this.hookEngine(G);
    this.holdFrames(G);
    /* while the first frames are built the main thread is too busy to hand the threads their jobs one at a time (a thread asks for its next job by a message
       the main thread only reads between frames): the jobs are posted ahead, as many as "posted ahead during load", so the threads work through those frames */
    if (this.R.workers) {
      const W = this.R.workers, bst = P => S.loadThreads(P) ? Math.max(0, Math.round(P.jobLoadAhead ?? 48)) : 0;
      W.boost = bst(this.P());
      W.ahead = Math.max(W.ahead, W.boost);
      this.boostN = 0;
      Predator.step('core.bgJobs', 'jobs posted ahead while the first frames are built', function (dt, t, P) {
        const f = S.first;
        if (!W.boost)
          return;
        if (R.terrain.H && (!f || f.done) && !R.terrain.genJob && ++S.boostN > 8) {
          W.boost = 0;
          return;
        }
        W.boost = bst(P);
      }, 14);
    }
  }
  /* a thread only starts running once the main thread is idle for a moment, and the first frame (shaders, the first world) is one long task: the engine's first
     frames are skipped (nothing built, nothing drawn) until the thread made early says hello, or 600 ms at most. The jobs the first frame posts then run
     through it, beside it, instead of after it */
  holdFrames(G) {
    const S = this, W = this.R.workers ? this.R.workers : null;
    if (!W || !W.ok() || !W.ws.length || W.upMs != null)
      return;
    this.hold = { t: 0, frames: 0, ms: 0, on: true };
    const held = () => {
      const H = S.hold;
      if (!H.on)
        return false;
      if (!S.loadThreads()) {
        H.on = false;
        H.why = 'first world as before';
        return false;
      }
      if (this.R.terrain.H || W.upMs != null || !W.ok() || (H.t && performance.now() - H.t > 600)) {
        H.on = false;
        H.why = this.R.terrain.H ? 'the world stands' : W.upMs != null ? 'thread up' : !W.ok() ? 'no workers' : '600 ms';
        H.ms = H.t ? Math.round(performance.now() - H.t) : 0;
        H.threadUp = W.upMs != null;
        return false;
      }
      if (!H.t)
        H.t = performance.now();
      return true;
    };
    for (const k of ['update', 'render', 'ownPost']) {
      const f = this.R.core.hook(k);
      if (typeof f !== 'function')
        continue;
      this.R.core.hook(k, function () {
        if (S.hold.on && (k === 'update' ? (held() && ++S.hold.frames) : S.hold.skip)) {
          S.hold.skip = true;
          return;
        }
        S.hold.skip = false;
        return f.apply(this, arguments);
      }, this.name);
    }
  }
  P() {
    try {
      return typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || {};
    }
    catch (e) {
      return {}; /* the single-file page: asked before the page's own "state" exists */
    }
  }
  on(key, P) {
    return (P || this.P())[key] !== GE_JOB_WHERE[1] && this.R.workers && this.R.workers.ok();
  }
  /* do the threads work through the first frames (placeholder land, the first frames held until a thread is up, jobs posted ahead)? Auto: only with more than
     2 cores: with 2, a thread busy through the first frame takes a core from the browser's own drawing threads (measured: the first frame got longer) */
  loadThreads(P) {
    const v = (P || this.P()).jobFirstWorld, cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;
    if (!this.R.workers || !this.R.workers.ok())
      return false;
    return v === GE_BG_FIRST[0] || (v !== GE_BG_FIRST[1] && cores > 2);
  }
  /* no thread free and the user wants the main thread to do it then (as before v187) */
  busy(P) {
    return (P || this.P()).jobWhenBusy === GE_JOB_BUSY[1] && !this.R.workers.free();
  }
  def(kind) {
    if (this.defd.has(kind))
      return;
    this.defd.add(kind);
    const pre = `const GE_N=${GE_N}; const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)); const geSS=${geSS.toString()};`, f = (fn, more) => `(()=>{ ${pre} ${more || ''} return ${fn.toString()}; })()`;
    const src = { bgTex: () => `(()=>{ const PTG=(${PTG_MAKE.toString()})({},function(){}); return ${GE_BG_TEX.toString()}; })()`,
      bgDP: () => `(()=>{ const DP=(${DP_MAKE.toString()})(); return ${GE_BG_DP.toString()}; })()`,
      bgDetail: () => f(GE_BG_DETAIL), bgRelief: () => f(GE_BG_RELIEF, 'const TER=' + geBgTerSrc() + ';'), bgCliff: () => f(GE_BG_CLIFF), bgRockMerge: () => f(GE_BG_ROCK_MERGE), bgNavBox: () => f(GE_BG_NAV_BOX),
      bgProbeLight: () => f(GE_BG_PROBE_LIGHT), bgLightMap: () => f(GE_BG_LIGHTMAP), bgAsset: () => GE_BG_ASSET.toString() }[kind];
    this.R.workers.define(kind, src());
  }
  count(job, how, mainMs, workMs) {
    const s = this.st[job] || (this.st[job] = { worker: 0, main: 0, fallback: 0, cancelled: 0, mainMs: 0, mainMsMax: 0, workMs: 0, last: '' });
    s[how]++;
    if (mainMs) {
      s.mainMs += mainMs;
      if (mainMs > s.mainMsMax)
        s.mainMsMax = mainMs;
    }
    if (workMs)
      s.workMs += workMs;
    s.last = how;
    return s;
  }
  report() {
    const P = this.P(), r1 = v => Math.round(v * 10) / 10, out = {};
    for (const k in GE_BG_SET) {
      const n = GE_BG_SET[k][0], s = this.st[n] || { worker: 0, main: 0, fallback: 0, cancelled: 0, mainMs: 0, mainMsMax: 0, workMs: 0 };
      out[n] = { setting: P[k] || GE_JOB_WHERE[0], onWorker: s.worker, onMainBySetting: s.main, fellBackToMain: s.fallback, cancelled: s.cancelled, mainThreadMs: r1(s.mainMs), mainThreadMsMax: r1(s.mainMsMax), workerMs: Math.round(s.workMs), gpuReadBackMs: s.gpuMs ? r1(s.gpuMs) : undefined, why: s.why };
    }
    return { pool: this.R.workers && this.R.workers.ok() ? this.R.workers.ws.length + ' threads' : 'no workers (everything on the main thread)', whenBusy: P.jobWhenBusy || GE_JOB_BUSY[0], firstWorld: { setting: P.jobFirstWorld || GE_BG_FIRST[2], ...(this.first || {}) }, firstFramesHeld: this.hold ? { frames: this.hold.frames, ms: this.hold.ms, threadUp: this.hold.threadUp, ended: this.hold.why, buildsPutOff: this.hold.declined || 0 } : undefined, jobs: out, load: this.marks, lastCheck: this.checks };
  }
  line() {
    const r = this.report(), j = r.jobs;
    return 'background jobs (on a worker / on the main thread by setting / fell back to the main thread, main-thread ms in all): ' + Object.keys(j).map(k => `${k} ${j[k].onWorker}/${j[k].onMainBySetting}/${j[k].fellBackToMain}${j[k].cancelled ? ' (' + j[k].cancelled + ' cancelled)' : ''} ${j[k].mainThreadMs} ms`).join(' · ') + ' · when busy: ' + (r.whenBusy === GE_JOB_BUSY[0] ? 'queued' : 'main thread') + (this.first ? ' · first world: ' + (this.first.how || '') + (this.first.erosionMs ? ' (erosion ' + this.first.erosionMs + ' ms on a worker, land shown after ' + this.first.placeholderMs + ' ms)' : '') : '');
  }
  same(a, b) {
    return this.R.heavyJobs.same(a, b);
  }
  /* ---------- the engine object's methods (wrapped at init, after every other system wrapped them: these are outermost) ---------- */
  hookEngine(G) {
    const S = this;
    /* ground texture layers: materials/render.js texStep asks here before it makes a layer. Returns {job,M,R} (a layer that landed: texStep uploads it), true (waiting), null (make it on the main thread) */
    this.R.core.hook('texPre', function (P, X, res) {
      if (!S.on('jobTexLayers', P)) {
        S.texMain = 1;
        return null;
      }
      const T = S.tex, key = j => j.id + '|' + j.name + '|' + res, live = new Set(X.queue.map(key));
      for (const [k, r] of T)
        if (!live.has(k)) {
          if (r.job && !r.done)
            S.R.workers.cancel(r.job.id);
          T.delete(k);
        }
      let any = false;
      for (let i = 0; i < X.queue.length; i++) {
        const j = X.queue[i], k = key(j);
        let r = T.get(k);
        if (!r) {
          if (S.busy(P) && ![...T.values()].some(q => !q.done)) {
            S.texMain = 1;
            return null;
          } /* as before v187: the main thread makes this one */
          const m = PTG.META.find(q => q.name === j.name) || PTG.META.find(q => q.id === 'lawn');
          S.def('bgTex');
          r = { done: false, fail: false, t: performance.now() };
          T.set(k, r);
          r.job = S.R.workers.run('bgTex', { id: m.id, res, seed: 7 + j.id, depth: m.look.depth || .05 }, { pri: 1 + i * .01, tag: 'bg.tex' });
          r.job.then(v => {
            r.done = true;
            r.v = v;
            r.wms = r.job.info.ms;
          }, e => {
            r.done = true;
            r.fail = !(e && e.cancelled === 'cancelled');
            if (!r.fail)
              T.delete(k);
          });
        }
        if (r.done && !r.fail && r.v) {
          X.queue.splice(i, 1);
          T.delete(k);
          S.texPreT = performance.now();
          S.texPreW = r.wms;
          return { job: j, M: { alb: r.v.alb, h: r.v.h, r: r.v.r }, R: { occ: r.v.occ, nrm: r.v.nrm } };
        }
        if (r.done && r.fail) {
          T.delete(k);
          X.queue.splice(i, 1);
          X.queue.unshift(j);
          S.texMain = 2;
          return null;
        } /* the worker failed on it: made here */
        any = true;
      }
      return any ? true : null;
    });
    const ts = this.R.core.hook('texStep');
    this.R.core.hook('texStep', function (P) {
      S.texPreT = 0;
      S.texMain = 0;
      const t = performance.now(), r = ts.call(this, P);
      if (r)
        S.count('groundLayers', S.texPreT ? 'worker' : S.texMain === 2 || (S.texMain && S.on('jobTexLayers', P)) ? 'fallback' : 'main', performance.now() - t, S.texPreT ? S.texPreW : 0);
      return r;
    });
    /* the relief bake: neutral relief now, the maps from a worker, then the engine's own upload with them */
    const rb = this.R.core.hook('reliefBake');
    S.reliefMain = rb;
    this.R.core.hook('reliefBake', function (P) {
      const r = this.rel;
      if (S.relJob) {
        S.R.workers.cancel(S.relJob.id);
        S.relJob = null;
        S.count('relief', 'cancelled', 0);
      }
      if (r && r.hi)
        S.lastRel = { n: r.n, hi: r.hi, low: r.low, wear: r.wear, dep: r.dep, drops: r.drops, ms: r.ms };
      const WC = S.R.worldCache ? S.R.worldCache : null, why = !r ? '' : !S.on('jobRelief', P) ? 'main' : (P.eroBiome || 0) > 0 ? 'needed at once (Erosion ground reads its maps in the same build)' : !WC ? 'no world cache to hand the maps over' : S.busy(P) ? 'busy' : '';
      const ck = r && WC ? WC.bakeKey(this, P) : null, hit = ck ? WC.bakeGet(ck, P) : null;
      if (!r || why || hit) {
        const t = performance.now(), o = rb.apply(this, arguments);
        if (r && !hit) {
          const s = S.count('relief', why === 'main' ? 'main' : 'fallback', performance.now() - t);
          s.why = why === 'main' ? undefined : why;
        }
        return o;
      }
      const t0 = performance.now(), Gm = this, N = GE_N, wk = this.wcKey;
      this.rel = null;
      try {
        rb.apply(this, arguments);
      }
      finally {
        this.wcKey = wk;
      } /* neutral relief (and no detail patch) until the maps land */
      S.def('bgRelief');
      const job = S.R.workers.run('bgRelief', { N, n: r.n, span: P.span, hi: r.hi, low: r.low, wear: r.wear, dep: r.dep, HW: this.HW, RD: this.RD, bw: !!this.baseWater, bh: P.beachH }, { pri: 1.6, tag: 'bg.relief' }), J = S.relJob = { id: job.id, H: this.H }, m0 = performance.now() - t0;
      job.then(v => {
        if (S.relJob !== J)
          return;
        S.relJob = null;
        if (Gm.H !== J.H)
          return;
        const t1 = performance.now(), P2 = S.P(), keep = { k: WC.bakeKey, g: WC.bakeGet, h: WC.bakeHit }, info = `erosion ${r.n}\u00b2, ${Math.round(r.drops / 1000)}k drops, ${Math.round(r.ms + job.info.ms)} ms (bake on a worker)`;
        Gm.rel = r;
        WC.bakeKey = () => ({ bg: 1 });
        WC.bakeGet = () => ({ G: v.G, M: v.M, mips: v.mips, relLow: v.relLow, info });
        WC.bakeHit = () => { };
        try {
          Gm.reliefBake2(P2);
        }
        finally {
          WC.bakeKey = keep.k;
          WC.bakeGet = keep.g;
          WC.bakeHit = keep.h;
          Gm.rel = null;
        }
        Gm.relInfo = info;
        if (ck)
          WC.bakePut(ck, { G: v.G, M: v.M, relLow: v.relLow, info }, job.info.ms, P2);
        S.count('relief', 'worker', m0 + performance.now() - t1, job.info.ms);
      }, e => {
        if (S.relJob !== J)
          return;
        S.relJob = null;
        if (e && e.cancelled === 'cancelled')
          return;
        if (Gm.H !== J.H)
          return;
        const t1 = performance.now();
        Gm.rel = r;
        Gm.wcKey = wk;
        rb.call(Gm, S.P());
        S.count('relief', 'fallback', performance.now() - t1).why = 'worker failed: ' + (e && e.message);
      });
    });
    this.R.core.hook('reliefBake2', function (P) {
      return rb.apply(this, arguments);
    }); /* the wrapped chain below this one (the detail mesh's capture, the baked ground's dirty flag) */
    /* the first world of a session */
    const build = this.R.core.hook('build');
    this.R.core.hook('build', function (P) {
      if (this.H || S.first || this.genJob)
        return build.apply(this, arguments);
      {
        const H = S.hold, W = S.R.workers ? S.R.workers : null;
        if (H && H.on && W && W.ok() && W.upMs == null && S.loadThreads(P) && !(H.t && performance.now() - H.t > 600)) {
          H.declined = (H.declined || 0) + 1;
          return;
        }
      } /* the page's own build call at load: the thread is not up yet (holdFrames); the first frame builds the world */
      const why = !S.loadThreads(P) ? (P.jobFirstWorld === GE_BG_FIRST[1] ? 'by setting' : 'Auto: this device has 2 cores or fewer') : P.genWorker === false ? 'world generation on a worker is off' : !S.R.workers || !S.R.workers.ok() ? 'no workers' : !(P.erosion > 0) ? 'this world has no fine erosion' : '';
      if (why) {
        S.first = { how: 'main thread (' + why + ')' };
        const t = performance.now(), o = build.apply(this, arguments);
        S.first.mainMs = Math.round(performance.now() - t);
        return o;
      }
      const t0 = performance.now(), es = this.erodeStep;
      S.first = { how: 'placeholder land, then the eroded world from a worker', stage: 'placeholder' };
      this.erodeStep = function (P2, E, seed, old) {
        this.rel = null;
        this.wcKey = null;
        if (old)
          this.erode(E, P2.span, seed, old);
      }; /* the land without its fine erosion; the world cache is not told */
      try {
        build.apply(this, arguments);
      }
      finally {
        this.erodeStep = es;
      }
      S.first.placeholderMs = Math.round(performance.now() - t0);
      if (!this.H)
        return;
      const t1 = performance.now(), wd = this.WD;
      if (!wd)
        this.WD = new Float32Array(4); /* the water's depth is read back a few frames on: the worker build only asks that a world stands */
      S.first.stage = 'dry';
      this.regen = true;
      try {
        build.apply(this, arguments);
      }
      finally {
        if (!wd && this.WD && this.WD.length === 4)
          this.WD = null;
      }
      S.first.dryMs = Math.round(performance.now() - t1);
      const J = this.genJob;
      if (J && J.then) {
        S.first.stage = 'wait';
        S.first.t1 = t1;
        J.then(() => {
          S.first.erosionMs = Math.round(performance.now() - t1);
          S.first.stage = 'done';
          S.first.done = true;
        }, () => {
          S.first.stage = 'done';
          S.first.done = true;
        });
      }
      else {
        S.first.how += ' (the worker build did not start: built here)';
        S.first.stage = 'done';
        S.first.done = true;
      }
    });
    /* the eroded world lands between two frames. The water settles by frame count (its calm check comes every 12th frame), so the frames already gone in the
       current twelve are made up with the simulation steps they would have run: at every check the water has then had exactly the steps it had with the world
       built in the first frame, and the rivers and lakes come out the same (bgcheck does not cover this: compare GameEngine.WD) */
    const gen = this.R.core.hook('generate');
    this.R.core.hook('generate', function (P) {
      const f = S.first;
      if (!(f && f.stage === 'wait' && this.genJob === null))
        return gen.apply(this, arguments);
      f.stage = 'done';
      const t = performance.now(), o = gen.apply(this, arguments), r = (this.frameN | 0) % 12, W = S.R.water ? S.R.water : null;
      if (r && W && typeof GE_WMODE !== 'undefined' && GE_WMODE.indexOf(P.waterMode) === 0 && !(W.bakeAtStep > 0) && this.H) {
        const n = Math.round(P.simSteps);
        for (let i = 0; i < r * n; i++)
          this.step(P, .07);
        f.waterStepsMadeUp = r * n;
      }
      f.landMs = Math.round(performance.now() - t);
      f.landedAtFrame = this.frameN | 0;
      f.landedAfterMs = Math.round(performance.now() - f.t1);
      return o;
    });
  }
  /* ---------- bgcheck: the worker's arrays against the main thread's own code ---------- */
  async check(what) {
    const P = this.P(), G = this.G, out = {}, ms = f => {
      const t = performance.now();
      const r = f();
      return [r, +(performance.now() - t).toFixed(1)];
    }, want = k => what === 'all' || what === k, t = async (k, f) => {
      if (!want(k))
        return;
      try {
        out[k] = await f();
      }
      catch (e) {
        out[k] = { same: false, error: String(e && e.message || e) };
      }
    }, N = GE_N, R = this.R;
    if (!this.R.workers || !this.R.workers.ok())
      return this.checks = { error: 'no workers' };
    await t('tex', async () => {
      this.def('bgTex');
      const res = +P.texRes || 256, ids = [2, 4, 20], each = [];
      let all = true, mm = 0, wm = 0;
      for (const id of ids) {
        const name = P[GE_SLOTS[id]], m = PTG.META.find(q => q.name === name) || PTG.META.find(q => q.id === 'lawn'), [a, t1] = ms(() => {
          const M = PTG.gen(m.id, res, 7 + id), Rr = PTG.post(M.h, res, m.look.depth || .05);
          return { alb: M.alb, h: M.h, r: M.r, occ: Rr.occ, nrm: Rr.nrm };
        });
        const p = this.R.workers.run('bgTex', { id: m.id, res, seed: 7 + id, depth: m.look.depth || .05 }, { pri: 0 }), w = await p, eq = this.same(a, w);
        if (!eq)
          all = false;
        mm += t1;
        wm += p.info.ms;
        each.push({ layer: m.id, same: eq, numbers: a.alb.length + a.h.length * 2 + a.occ.length + a.nrm.length });
      }
      return { same: all, layers: each, mainMs: +mm.toFixed(1), workerMs: +wm.toFixed(1) };
    });
    await t('plants', async () => {
      this.def('bgDP');
      const gl2 = this.R.vegetation.veg.gl || [1, 1], each = [];
      let all = true, mm = 0, wm = 0;
      for (const [kind, name] of [['grass', P.grassType], ['flower', P.flowerType], ['aq', P.seaPlant]]) {
        const d = { kind, name, seed: 137, V: 3, v: 1, lod: 2, gl: gl2 }, [a, t1] = ms(() => GE_BG_DP_MAIN(d)), p = this.R.workers.run('bgDP', d, { pri: 0 }), w = await p, eq = this.same(a, w);
        if (!eq)
          all = false;
        mm += t1;
        wm += p.info.ms;
        each.push({ kind, same: eq, numbers: this.R.heavyJobs.size(a) });
      }
      return { same: all, plants: each, mainMs: +mm.toFixed(1), workerMs: +wm.toFixed(1) };
    });
    await t('bark', async () => {
      this.def('bgDP');
      const [a, t1] = ms(() => DP.texgen.barkArrays('oak', 28, DP.texgen.BARK_QUICK)), p = this.R.workers.run('bgDP', { op: 'bark', style: 'oak', hue: 28 }, { pri: 0 }), w = await p;
      return { same: this.same(a, w), numbers: this.R.heavyJobs.size(a), mainMs: t1, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('relief', async () => {
      const r = this.lastRel, WC = this.R.worldCache ? this.R.worldCache : null;
      if (!r)
        return { same: false, error: 'no erosion relief in this world' };
      if (!WC)
        return { same: false, error: 'no world cache' };
      if (this.relJob)
        return { same: false, error: 'a relief bake is running: try again when it is done' };
      this.def('bgRelief');
      const p = this.R.workers.run('bgRelief', { N, n: r.n, span: P.span, hi: r.hi, low: r.low, wear: r.wear, dep: r.dep, HW: this.R.terrain.heights, RD: this.R.terrain.RD, bw: !!this.R.water.seaBase, bh: P.beachH }, { pri: 0 }), w = await p, keep = { k: WC.bakeKey, g: WC.bakeGet, p: WC.bakePut, h: WC.bakeHit }, info = this.R.terrain.relInfo, DM = this.R.detailmesh ? this.R.detailmesh : null, cap = DM && DM.capture;
      let m = null, mainMs;
      this.R.terrain.rel = { ...r };
      WC.bakeKey = () => ({ chk: 1 });
      WC.bakeGet = () => null;
      WC.bakeHit = () => { };
      WC.bakePut = (ck, b) => {
        m = b;
      };
      if (DM)
        DM.capture = () => { };
      try {
        mainMs = ms(() => this.reliefMain.call(G, P))[1];
      }
      finally {
        WC.bakeKey = keep.k;
        WC.bakeGet = keep.g;
        WC.bakePut = keep.p;
        WC.bakeHit = keep.h;
        if (DM)
          delete DM.capture;
        this.R.terrain.rel = null;
        this.R.terrain.relInfo = info;
      }
      return { same: !!m && this.same(m.G, w.G) && this.same(m.M, w.M) && this.same(m.relLow, w.relLow), numbers: w.G.length + w.M.length + N * N * 3, mainMs, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('detail', async () => {
      const r = this.lastRel, DM = this.R.detailmesh ? this.R.detailmesh : null;
      if (!r || !DM)
        return { same: false, error: 'no erosion relief (or no detail mesh system)' };
      this.def('bgDetail');
      const p = this.R.workers.run('bgDetail', { n: r.n, N, hi: r.hi, low: r.low, RD: this.R.terrain.RD, HW: R.terrain.heights, bw: !!R.water.seaBase, bh: P.beachH ?? 2 }, { pri: 0 }), w = await p, st = { ...DM.stat }, mainMs = ms(() => this.detailMain.call(DM, r, P))[1];
      DM.stat = st;
      return { same: this.same(DM.D, w.D), numbers: w.D.length, range: [+w.lo.toFixed(2), +w.hm.toFixed(2)], mainMs, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('cliff', async () => {
      const WR = this.R.worldRules ? this.R.worldRules : null;
      if (!WR)
        return { same: false, error: 'no terrain rules system' };
      this.def('bgCliff');
      const p = this.R.workers.run('bgCliff', { N, HW: R.terrain.heights, S: R.terrain.size, thr: P.cliffSlope ?? 1.2 }, { pri: 0 }), w = await p, st = WR.stat.cliff, nb = WR.nBuild, mainMs = ms(() => this.cliffMain.call(WR, P))[1], C = WR.cliff, eq = ['cliff', 'over', 'foot', 'ridge', 'slope'].every(k => this.same(C[k], w[k])) && WR.stat.cliff.cells === w.nc && WR.stat.cliff.feet === w.nf;
      WR.stat.cliff = st;
      WR.nBuild = nb;
      return { same: eq, numbers: N * N * 5, cliffCells: w.nc, mainMs, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('rocks', async () => {
      const Rk = this.R.rocks ? this.R.rocks : null;
      if (!Rk || !Rk.list || !Rk.variants)
        return { same: false, error: 'no rocks yet' };
      if (this.R.holes && this.R.holes.shapes && this.R.holes.shapes.length)
        return { same: false, error: 'holes in the ground: the merge runs on the main thread' };
      this.def('bgRockMerge');
      const sp = ObjFlags.split(Rk.list), groups = [sp.stat, sp.statNoShadow].filter(g => g.length), d = this.rockData(Rk, groups, P), p = this.R.workers.run('bgRockMerge', d, { pri: 0 }), w = await p;
      let all = true, mm = 0, tris = 0;
      groups.forEach((g, i) => {
        const cnt = { in: 0, out: 0 }, [m, t1] = ms(() => this.mergeMain.call(Rk, g, P, cnt));
        mm += t1;
        const a = m && m.arr, q = w[i];
        if (m)
          Rk.free(m);
        const eq = a ? this.same(new Float32Array(a.pos), q.pos) && this.same(new Float32Array(a.nor), q.nor) && this.same(new Float32Array(a.col), q.col) && this.same(Uint32Array.from(a.idx), q.idx) && cnt.in === q.cin && cnt.out === q.cout : q.idx.length === 0;
        if (!eq)
          all = false;
        tris += q.cout;
      });
      return { same: all, rocks: groups.reduce((a, g) => a + g.length, 0), triangles: tris, mainMs: +mm.toFixed(1), workerMs: +p.info.ms.toFixed(1) };
    });
    await t('nav', async () => {
      const Nv = this.R.nav ? this.R.nav : null;
      if (!Nv || !Nv.g)
        return { same: false, error: 'no nav grid yet' };
      this.def('bgNavBox');
      const S0 = R.terrain.size, box = [-S0 * .2, -S0 * .15, S0 * .1, S0 * .2], d = this.navData(Nv, P, box), p = this.R.workers.run('bgNavBox', d, { pri: 0 }), w = await p;
      const keep = Nv.g, dc = Nv.dynClear, om = Nv.stat.obstacleMs, g2 = Nv.alloc(keep.n);
      let mainMs;
      Nv.g = g2;
      Nv.obstacles = () => { };
      Nv.dynClear = null;
      try {
        mainMs = ms(() => this.navBoxMain.call(Nv, P, box[0], box[1], box[2], box[3]))[1];
      }
      finally {
        delete Nv.obstacles;
        Nv.dynClear = dc;
        Nv.g = keep;
        Nv.stat.obstacleMs = om;
      }
      const wd = d.i1 - d.i0 + 1, n = keep.n;
      let eq = true, cells = 0;
      for (let j = d.j0; j <= d.j1 && eq; j++)
        for (let i = d.i0; i <= d.i1; i++) {
          const c = j * n + i, q = (j - d.j0) * wd + i - d.i0;
          cells++;
          if (g2.type[c] !== w.type[q] || g2.cost[c] !== w.cost[q] || g2.hgt[c] !== w.hgt[q]) {
            eq = false;
            break;
          }
        }
      return { same: eq, cells, mainMs, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('probes', async () => {
      const S = this.R.probes ? this.R.probes : null;
      if (!S || !S.hit || !S.X0)
        return { same: false, error: 'no light probes yet' };
      if (S.gjob || S.ljob)
        return { same: false, error: 'a probe bake is running: try again when it is done' };
      const keep = { sh: S.sh, rad: S.rad, out: S.out, ljob: S.ljob, lit: S.lit, ready: S.ready, stat: S.stat, tex: S.tex };
      let res;
      try {
        S.sh = new Float32Array(keep.sh.length);
        S.rad = new Float32Array(keep.rad.length);
        S.out = new Float32Array(keep.out.length);
        S.upload = () => { };
        S.upkeep = () => { }; /* the system's own upkeep stands still meanwhile */
        S.startLight();
        const J = S.ljob;
        this.probeLightMain.call(S, -1, P);
        const job = this.probeLightSend(S, J, 0), w = await job, mainMs = ms(() => {
          while (S.ljob === J)
            this.probeLightMain.call(S, 1e9, P);
        })[1];
        res = { same: this.same(w.sh, S.sh) && this.same(w.rad, S.rad) && this.same(w.out, S.out), numbers: w.sh.length + w.rad.length + w.out.length, mainMs, workerMs: +job.info.ms.toFixed(1) };
      }
      finally {
        delete S.upload;
        delete S.upkeep;
        Object.assign(S, keep);
      }
      return res;
    });
    await t('lightmap', async () => {
      const LM = this.R.lightMap ? this.R.lightMap : null;
      if (!LM || !LM.on)
        return { same: false, error: 'the light map is off' };
      const L = LM.sources(), e = this.R.frame.eye || [0, 0, 0], size = P.lightMapSize ?? 384;
      this.def('bgLightMap');
      const st = { ...LM.stat, by: { ...(LM.stat.by || {}) } }, mainMs = ms(() => this.lightMapMain.call(LM, P, L, e, size, 'check'))[1];
      LM.stat = st;
      const p = this.R.workers.run('bgLightMap', this.lightMapData(LM, L, P), { pri: 0 }), w = await p;
      return { same: this.same(LM.out, w.O), lamps: w.nL, texels: w.tex, mainMs, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('assets', async () => {
      const A = this.R.assets ? this.R.assets : null, I = A && [...A.info.values()].find(i => i.kind === 'packed model' && i.state === 'ready' && typeof i.src === 'string');
      if (!I)
        return { same: false, error: 'no packed model was loaded in this session' };
      this.def('bgAsset');
      const t0 = performance.now(), a = await this.assetMain.call(A, 'packed', I.src, { got: 0, size: 0 }, {}), wallMain = performance.now() - t0, txt = await (await fetch(I.src)).text(), dec = ms(() => {
        const b64 = txt.slice(txt.indexOf('"') + 1, txt.lastIndexOf('"')), q = atob(b64), u = new Uint8Array(q.length);
        for (let i = 0; i < q.length; i++)
          u[i] = q.charCodeAt(i);
        return u.length;
      })[1], p = this.R.workers.run('bgAsset', { op: 'packed', url: new URL(I.src, location.href).href }, { pri: 0 }), w = await p;
      return { same: this.same(new Uint8Array(a), new Uint8Array(w.buf)), bytes: a.byteLength, src: I.src, mainWallMs: +wallMain.toFixed(1), mainDecodeMs: dec, workerMs: +p.info.ms.toFixed(1) };
    });
    out.allSame = Object.values(out).every(o => o && o.same);
    return this.checks = out;
  }
  /* ---------- what the jobs are sent ---------- */
  rockData(Rk, groups, P) {
    const shapes = [], ix = new Map(), gi = (k, v) => {
      const key = k + '|' + v;
      if (!ix.has(key)) {
        const g = Rk.variants[k][v];
        ix.set(key, shapes.length);
        shapes.push({ position: Float64Array.from(g.position), normal: Float64Array.from(g.normal), index: Uint32Array.from(g.index) });
      }
      return ix.get(key);
    };
    return { N: GE_N, S: this.R.terrain.size, HW: this.R.terrain.heights, buf: P.rockBuffer ?? .05, cut: P.rockCut !== false, shapes, groups: groups.map(recs => recs.map(r => ({ g: gi(r.kind, r.v), x: r.x, ty: r.ty, z: r.z, yaw: r.yaw, size: r.size, col: r.col, ki: r.ki, glow: r.glow || 0 }))) };
  }
  navData(Nv, P, b) {
    const g = Nv.g, n = g.n, cs = g.cs, S = this.R.terrain.size, Hh = S / 2, i0 = Math.max(0, Math.floor((b[0] + Hh) / cs) - 1), i1 = Math.min(n - 1, Math.ceil((b[2] + Hh) / cs) + 1), j0 = Math.max(0, Math.floor((b[1] + Hh) / cs) - 1), j1 = Math.min(n - 1, Math.ceil((b[3] + Hh) / cs) + 1);
    return { n, N: GE_N, S, HW: this.R.terrain.heights, ID: Nv.R.terrain.ID, WD: Nv.R.water.WD, OC: Nv.R.terrain.OC, RM: Nv.R.roads.RM, sea: !!this.R.water.seaBase, maxSlope: P.navMaxSlope ?? 38, slopeCost: P.navSlopeCost ?? 3, road: P.navRoad ?? .6, swim: P.navWater === 'Swim (costly)', i0, i1, j0, j1 };
  }
  /* the probes' shape (hit codes, sky view, base heights) and the land stay in every thread; sent again only when they changed */
  probeLightSend(S, J, pri) {
    this.def('bgProbeLight');
    const H = S.R.terrain.heights, h = this.R.worldCache.hash(H) + S.NX + '|' + S.D; /* the shape arrays change only when a shape bake ends (plDirty, set below) or they are made anew */
    if (h !== this.plHash || this.plDirty || S.hit !== this.plHit) {
      this.plHash = h;
      this.plDirty = false;
      this.plHit = S.hit;
      this.plv++;
      this.R.workers.share('probeLit', { ver: this.plv, H: H.slice(), N: GE_N, S: S.S, M: GE_LP_M, D: S.D, NX: S.NX, NP: S.NP, dirs: S.dirs.slice(), hit: S.hit.slice(), vis: S.vis.slice(), base: S.base.slice(), outN: S.out.length });
    }
    const X = J.X;
    return this.R.workers.run('bgProbeLight', { ver: this.plv, hmax: J.hmax, cN: S.cN, alb: S.alb, X: { L: X.L, sunUp: X.sunUp, sunC: X.sunC, ambS: X.ambS, ambG: X.ambG, skyT: X.skyT, skyH: X.skyH, gb: X.gb } }, { pri, tag: pri === 0 ? 'bg.probe.check' : 'bg.probe' });
  }
  lightMapData(LM, L, P) {
    return { H: LM.H, W: { ...LM.win }, HW: this.R.terrain.heights, N: GE_N, S: this.R.terrain.size, sh: P.lightMapShadow !== false, L: L.map(l => ({ r: l.r, p: [l.p[0], l.p[1], l.p[2]], type: l.type, d: l.d ? [l.d[0], l.d[1], l.d[2]] : null, cone: l.cone, c: [l.c[0], l.c[1], l.c[2]] })) };
  }
}
/* the main thread's own grass / flower / sea-plant build, as VegetationSystem.vegGrow does it (for bgcheck) */
function GE_BG_DP_MAIN(d) {
  const M = { grass: DP.grass, aq: DP.aquatic, flower: DP.flower }[d.kind], PR = M.GRASS_PRESETS || M.AQUATIC_PRESETS || M.FLOWER_PRESETS, P0 = { ...(PR[d.name] || Object.values(PR)[0]), seed: d.seed }, Vs = (M.makeGrassVariants || M.makeAquaticVariants || M.makeVariants)(P0, d.V), bl = M.buildGrass || M.buildAquatic || M.buildFlower, l0 = Math.max(0, d.lod - 1);
  if (d.kind === 'grass') {
    for (const k of ['heightMin', 'heightMax'])
      if (P0[k])
        P0[k] *= d.gl[0];
    if (P0.width)
      P0.width *= d.gl[1];
    if (P0.blades)
      P0.blades = Math.round(P0.blades * 1.5);
  }
  const near = bl(P0, Vs[d.v], l0), far = l0 >= 2 ? null : bl(P0, Vs[d.v], l0 + 1);
  return { near, far };
}
/* the system itself is made in engine/main.js (const BgJobs); the prototype wrappers below only run after that */
/* ================= plants: grass, flowers, sea plants; the quick bark ================= */
if (typeof VegetationSystem !== 'undefined' && typeof DP_MAKE !== 'undefined') {
  const VS = VegetationSystem.prototype, plan = VS.vegPlan, grow = VS.vegGrow;
  VS.vegGrow = function (va, kind, name, seed, lod, v, V) {
    const info = { kind, name, seed, lod, v, V };
    if (this.plantDry) {
      this.plantDry.push(info);
      return;
    }
    if (this.bgDry && this.treeDry)
      this.bgDry.push(info);
    if (kind === 'tree' || this.treeDry)
      return grow.apply(this, arguments);
    const pre = this.plantPre, M = { grass: DP.grass, aq: DP.aquatic, flower: DP.flower }[kind], key = M.buildGrass ? 'buildGrass' : M.buildAquatic ? 'buildAquatic' : 'buildFlower', real = M[key];
    let n = 0, ms = 0;
    M[key] = function () {
      n++;
      const t = performance.now();
      try {
        return pre && n === 1 ? pre.v.near : pre && n === 2 && pre.v.far ? pre.v.far : real.apply(this, arguments);
      }
      finally {
        ms += performance.now() - t;
      }
    };
    try {
      return grow.apply(this, arguments);
    }
    finally {
      M[key] = real;
      Predator.R.bgJobs.count('plants', pre ? 'worker' : Predator.R.bgJobs.on('jobPlants') ? 'fallback' : 'main', ms, pre ? pre.wms : 0);
    }
  };
  VS.vegPlan = function (P) {
    let A;
    this.bgDry = [];
    try {
      plan.call(this, P);
    }
    finally {
      A = this.bgDry;
      this.bgDry = null;
    }
    const Q = Predator.R.vegetation.veg.queue, S = this, B = Predator.R.bgJobs;
    if (Predator.R.workers) {
      Predator.R.workers.cancelTag('bg.plants');
    }
    const onP = B.on('jobPlants', P), onB = B.on('jobBark', P);
    if (!Q || !Q.length || (!onP && !onB))
      return;
    if (A.length !== Q.length) {
      A = this.plantDry = [];
      try {
        for (const f of Q)
          f();
      }
      finally {
        this.plantDry = null;
      }
      if (A.length !== Q.length)
        return;
    } /* the trees' own dry run did not happen (trees on the main thread): ours */
    const TP = DP.tree.TREE_PRESETS, gl2 = Predator.R.vegetation.veg.gl || [1, 1];
    B.def('bgDP');
    Q.forEach((job, i) => {
      const a = A[i];
      if (a.kind === 'tree') {
        if (!onB)
          return;
        const p = TP[a.name] || TP['Broadleaf (oak)'], style = p.barkStyle || 'oak', hue = p.barkHue ?? 28, k = style + '|' + hue, C = S.barkC || (S.barkC = {});
        if (C[k])
          return;
        let rec = B.bark[k];
        if (!rec) {
          if (B.busy(P))
            return;
          rec = B.bark[k] = { done: false, t: performance.now() };
          const jb = Predator.R.workers.run('bgDP', { op: 'bark', style, hue }, { pri: 1.95, tag: 'bg.bark' });
          jb.then(v => {
            const t1 = performance.now();
            if (!C[k])
              C[k] = DP.tex.setFromArrays(v);
            rec.done = true;
            B.count('bark', 'worker', performance.now() - t1, jb.info.ms);
          }, () => {
            rec.done = true;
            rec.fail = true;
            delete B.bark[k];
            B.count('bark', 'fallback', 0);
          });
        }
        if (rec.done)
          return;
        const gate = () => {
          if (!rec.done && performance.now() - rec.t < 60000) {
            S.R.vegetation.veg.queue.push(gate);
            return;
          }
          job();
        };
        Q[i] = gate;
        return;
      }
      if (!onP)
        return;
      if (B.busy(P))
        return;
      const rec = { v: null, fail: false, done: false, wms: 0, t: performance.now() }, jb = Predator.R.workers.run('bgDP', { kind: a.kind, name: a.name, seed: a.seed, V: a.V, v: a.v, lod: a.lod, gl: gl2 }, { pri: 2.2 + i * .001, tag: 'bg.plants' });
      jb.then(v => {
        rec.v = v;
        rec.wms = jb.info.ms;
        rec.done = true;
      }, () => {
        rec.fail = true;
        rec.done = true;
      });
      const gate = () => {
        if (!rec.done && performance.now() - rec.t < 60000) {
          S.R.vegetation.veg.queue.push(gate);
          return;
        }
        S.plantPre = rec.fail || !rec.v ? null : rec;
        try {
          job();
        }
        finally {
          S.plantPre = null;
        }
      };
      Q[i] = gate;
    });
  };
  /* the quick bark made on the main thread (no worker, or the tree could not wait): counted */
  const bs = VS.barkSet;
  VS.barkSet = function (p) {
    const k = (p.barkStyle || 'oak') + '|' + (p.barkHue ?? 28);
    if (this.barkC && this.barkC[k])
      return this.barkC[k];
    const t = performance.now(), r = bs.apply(this, arguments);
    Predator.R.bgJobs.count('bark', Predator.R.bgJobs.on('jobBark') ? 'fallback' : 'main', performance.now() - t);
    return r;
  };
}
/* ================= the detail mesh's height texture ================= */
if (typeof DetailMeshSystem !== 'undefined') {
  const DM = DetailMeshSystem.prototype, cap = DM.capture;
  BgJobSystem.prototype.detailMain = cap;
  DM.capture = function (rel, P) {
    const B = Predator.R.bgJobs, n = rel.n, hi = rel.hi, low = rel.low;
    if (this.capJob) {
      Predator.R.workers.cancel(this.capJob.id);
      this.capJob = null;
      B.count('detail', 'cancelled', 0);
    }
    if (!hi || !low || hi.length !== n * n)
      return cap.apply(this, arguments);
    if (!B.on('jobDetail', P) || B.busy(P)) {
      const t = performance.now(), r = cap.apply(this, arguments);
      B.count('detail', B.on('jobDetail', P) ? 'fallback' : 'main', performance.now() - t);
      return r;
    }
    const t0 = performance.now(), S = this;
    B.def('bgDetail');
    const job = Predator.R.workers.run('bgDetail', { n, N: GE_N, hi, low, RD: Predator.R.terrain.RD, HW: this.R.terrain.heights, bw: !!this.R.water.seaBase, bh: P.beachH ?? 2 }, { pri: 1.8, tag: 'bg.detail' }), J = this.capJob = { id: job.id }, m0 = performance.now() - t0;
    job.then(v => {
      if (S.capJob !== J)
        return;
      S.capJob = null;
      const t1 = performance.now(), D = v.D;
      gl.activeTexture(gl.TEXTURE0);
      if (!S.tex) {
        S.tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, S.tex);
        for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
          gl.texParameteri(gl.TEXTURE_2D, k, q);
      }
      gl.bindTexture(gl.TEXTURE_2D, S.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, n, n, 0, gl.RED, gl.FLOAT, D);
      S.D = D;
      S.n = n; /* the upload: GPU work, here */
      S.stat.bakes++;
      S.stat.bakeMs = Math.round(job.info.ms);
      S.stat.range = [+v.lo.toFixed(2), +v.hm.toFixed(2)];
      B.count('detail', 'worker', m0 + performance.now() - t1, job.info.ms);
    }, e => {
      if (S.capJob !== J)
        return;
      S.capJob = null;
      if (e && e.cancelled === 'cancelled')
        return;
      const t1 = performance.now();
      try {
        cap.call(S, rel, Predator.R.bgJobs.P());
      }
      catch (x) { }
      B.count('detail', 'fallback', performance.now() - t1);
    });
  };
}
/* ================= the cliff map ================= */
if (typeof WorldRulesSystem !== 'undefined') {
  const WR = WorldRulesSystem.prototype, bc = WR.buildCliff;
  BgJobSystem.prototype.cliffMain = bc;
  WR.buildCliff = function (P) {
    const B = Predator.R.bgJobs, HW = this.R.terrain.heights;
    if (!HW)
      return;
    if (this.cliffJob) {
      Predator.R.workers.cancel(this.cliffJob.id);
      this.cliffJob = null;
      B.count('cliff', 'cancelled', 0);
    }
    const why = !B.on('jobCliff', P) ? 'main' : ((P.eroBiome || 0) > 0 || P.cliffMat || P.cliffRocks) ? 'needed at once (Cliff rock, Erosion ground or Rocks on cliffs read it in the same step)' : B.busy(P) ? 'busy' : '';
    if (why) {
      const t = performance.now(), r = bc.apply(this, arguments), s = B.count('cliff', why === 'main' ? 'main' : 'fallback', performance.now() - t);
      s.why = why === 'main' ? undefined : why;
      return r;
    }
    const t0 = performance.now(), S = this, N = GE_N, n2 = N * N;
    B.def('bgCliff');
    this.hSig = this.landSig(); /* the land this map is for: the step does not ask again */
    const job = Predator.R.workers.run('bgCliff', { N, HW, S: this.R.terrain.size, thr: P.cliffSlope ?? 1.2 }, { pri: 1.7, tag: 'bg.cliff' }), J = this.cliffJob = { id: job.id }, m0 = performance.now() - t0;
    job.then(v => {
      if (S.cliffJob !== J)
        return;
      S.cliffJob = null;
      const t1 = performance.now();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, S.tex());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, v.T); /* the upload: GPU work, here */
      S.cliff = { cliff: v.cliff, over: v.over, foot: v.foot, ridge: v.ridge, slope: v.slope };
      S.stat.cliff = { cells: v.nc, overhang: v.no, feet: v.nf, pct: +(100 * v.nc / n2).toFixed(2), ms: +job.info.ms.toFixed(1), where: 'worker' };
      S.nBuild = (S.nBuild || 0) + 1;
      B.count('cliff', 'worker', m0 + performance.now() - t1, job.info.ms);
    }, e => {
      if (S.cliffJob !== J)
        return;
      S.cliffJob = null;
      if (e && e.cancelled === 'cancelled')
        return;
      const t1 = performance.now();
      bc.call(S, Predator.R.bgJobs.P());
      B.count('cliff', 'fallback', performance.now() - t1);
    });
  };
}
/* ================= rocks: the merge with the ground cut ================= */
if (typeof RockSystem !== 'undefined') {
  const RS = RockSystem.prototype, build = RS.build, merge = RS.merge;
  BgJobSystem.prototype.mergeMain = merge;
  RS.build = function (P) {
    const B = Predator.R.bgJobs, S = this, holes = Predator.R.holes && Predator.R.holes.shapes && Predator.R.holes.shapes.length > 0, strm = Predator.R.worldStream && Predator.R.worldStream.on;
    const why = !B.on('jobRockMerge', P) ? 'main' : holes ? 'holes in the ground clip the rocks on the main thread' : strm ? 'streamed world' : this.mergeMainOnce ? 'the worker failed on this merge' : B.busy(P) ? 'busy' : '';
    if (this.mergeJob) {
      Predator.R.workers.cancel(this.mergeJob.id);
      this.mergeJob = null;
      B.count('rockMerge', 'cancelled', 0);
    } /* the meshes on screen are still the ones in this.st */
    if (why) {
      let ms = 0, n = 0;
      this.merge = function () {
        const t = performance.now();
        n++;
        try {
          return merge.apply(this, arguments);
        }
        finally {
          ms += performance.now() - t;
        }
      };
      try {
        return build.apply(this, arguments);
      }
      finally {
        delete this.merge;
        if (n) {
          this.mergeMainOnce = false;
          const s = B.count('rockMerge', why === 'main' ? 'main' : 'fallback', ms);
          s.why = why === 'main' ? undefined : why;
        }
      }
    }
    /* the build as it is, but the two merges are only noted; the old meshes are drawn until the new ones land */
    const calls = [], st0 = this.st, gm = this.gpuMesh;
    this.st = null;
    this.merge = function (recs) {
      calls.push(recs);
      return null;
    };
    try {
      build.apply(this, arguments);
    }
    finally {
      delete this.merge;
    }
    const st = this.st;
    if (!st) {
      this.st = st0;
      return;
    } /* nothing was built (the shapes are still on their way): as it was */
    const keep = st0 ? { cast: st0.cast, noCast: st0.noCast } : null, groups = calls.filter(g => g.length);
    if (!groups.length) {
      if (keep) {
        this.free(keep.cast);
        this.free(keep.noCast);
      }
      return;
    }
    const t0 = performance.now();
    if (keep) {
      st.cast = keep.cast;
      st.noCast = keep.noCast;
      this.gpuMesh = gm;
    }
    B.def('bgRockMerge');
    const job = Predator.R.workers.run('bgRockMerge', B.rockData(this, groups, P), { pri: 1.9, tag: 'bg.rocks' }), J = this.mergeJob = { id: job.id }, m0 = performance.now() - t0;
    job.then(res => {
      if (S.mergeJob !== J)
        return;
      S.mergeJob = null;
      if (S.st !== st)
        return;
      const t1 = performance.now(), out = [null, null];
      let gi = 0, cin = 0, cout = 0;
      calls.forEach((g, ci) => {
        if (!g.length)
          return;
        const q = res[gi++];
        cin += q.cin;
        cout += q.cout;
        if (q.idx.length) {
          const m = S.mesh(q.pos, q.nor, q.col, q.idx);
          m.arr = q;
          out[ci] = m;
        }
      }); /* the upload: GPU work, here */
      if (keep) {
        S.free(keep.cast);
        S.free(keep.noCast);
      }
      st.cast = out[0];
      st.noCast = out[1];
      {
        const ms = [st.cast, st.noCast].filter(Boolean), nv = ms.reduce((a, m) => a + m.arr.pos.length / 3, 0), ni = ms.reduce((a, m) => a + m.arr.idx.length, 0), A = { pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), col: new Float32Array(nv * 4), idx: new Uint32Array(ni), ver: (S.gpuMesh ? S.gpuMesh.ver : 0) + 1 };
        let v0 = 0, i0 = 0;
        for (const m of ms) {
          A.pos.set(m.arr.pos, v0 * 3);
          A.nor.set(m.arr.nor, v0 * 3);
          A.col.set(m.arr.col, v0 * 4);
          for (let i = 0; i < m.arr.idx.length; i++)
            A.idx[i0 + i] = m.arr.idx[i] + v0;
          v0 += m.arr.pos.length / 3;
          i0 += m.arr.idx.length;
          m.arr = null;
        }
        S.gpuMesh = A;
      }
      if (S.stat) {
        S.stat.tris = cout;
        S.stat.cut = cin - cout;
        S.stat.cutPct = cin ? Math.round(100 * (cin - cout) / cin) : 0;
        S.stat.mergeWhere = 'worker';
      }
      S.R.water.shDirty = true;
      B.count('rockMerge', 'worker', m0 + performance.now() - t1, job.info.ms);
    }, e => {
      if (S.mergeJob !== J)
        return;
      S.mergeJob = null;
      if (e && e.cancelled === 'cancelled')
        return;
      S.mergeMainOnce = true;
      S.sig = '';
    });
  };
} /* the worker failed: the rocks are built again, merged here */
/* ================= nav: local rebuilds of big boxes ================= */
if (typeof NavSystem !== 'undefined') {
  const NP = NavSystem.prototype, update = NP.update, rebuildBox = NP.rebuildBox;
  BgJobSystem.prototype.navBoxMain = rebuildBox;
  NP.update = function (dt, P) {
    const B = Predator.R.bgJobs, strm = Predator.R.worldStream && Predator.R.worldStream.on;
    if (this.queue && this.queue.length && this.g && !this.navJob && this.signature(P) === this.sig && B.on('jobNavLocal', P) && !strm) {
      const min = P.jobNavLocalMin ?? 4096, g = this.g, cs = g.cs, rest = [], S = this;
      for (const b of this.queue) {
        const cells = Math.min(g.n, Math.ceil((b[2] - b[0]) / cs) + 3) * Math.min(g.n, Math.ceil((b[3] - b[1]) / cs) + 3);
        if (cells < min || B.busy(P)) {
          rest.push(b);
          continue;
        }
        const t0 = performance.now(), d = B.navData(this, P, b);
        B.def('bgNavBox');
        const job = Predator.R.workers.run('bgNavBox', d, { pri: 1.3, tag: 'bg.nav' }), m0 = performance.now() - t0, sig = this.sig;
        job.then(r => {
          if (S.g !== g || S.sig !== sig || S.navJob) {
            S.queue.push(b);
            return;
          } /* the grid was rebuilt meanwhile: the box is done again from the new one */
          const t1 = performance.now(), n = g.n, w = d.i1 - d.i0 + 1;
          if (S.dynClear)
            S.dynClear();
          for (let j = 0; j < r.gh; j++)
            g.gnd.set(r.gnd.subarray(j * r.gw, (j + 1) * r.gw), (r.b0 + j) * n + r.a0);
          for (let j = d.j0; j <= d.j1; j++) {
            const o = (j - d.j0) * w, c = j * n + d.i0;
            g.type.set(r.type.subarray(o, o + w), c);
            g.cost.set(r.cost.subarray(o, o + w), c);
            g.hgt.set(r.hgt.subarray(o, o + w), c);
          }
          const tO = performance.now();
          S.obstacles(Predator.R.bgJobs.P(), d.i0, d.j0, d.i1, d.j1);
          S.stat.obstacleMs = +(performance.now() - tO).toFixed(1);
          S.nLocal++;
          S.stat.localMs = +job.info.ms.toFixed(2);
          S.counts();
          S.dbg.dirty = true;
          B.count('navLocal', 'worker', m0 + performance.now() - t1, job.info.ms);
        }, e => {
          S.queue.push(b);
          B.count('navLocal', 'fallback', 0);
        });
      }
      this.queue.length = 0;
      for (const b of rest)
        this.queue.push(b);
    }
    const q = this.queue ? this.queue.length : 0, t = performance.now(), r = update.apply(this, arguments);
    if (q && this.queue.length < q && !this.navJob)
      B.count('navLocal', B.on('jobNavLocal', P) ? 'fallback' : 'main', performance.now() - t).why = B.on('jobNavLocal', P) ? 'boxes under the cell count cost less than sending them' : undefined;
    return r;
  };
}
/* ================= light probes: the light bake ================= */
if (typeof LightProbeSystem !== 'undefined') {
  const LP = LightProbeSystem.prototype, lit = LP.lighting, geo = LP.geometry;
  BgJobSystem.prototype.probeLightMain = lit;
  LP.geometry = function () {
    const r = geo.apply(this, arguments);
    if (Predator.R.bgJobs)
      Predator.R.bgJobs.plDirty = true;
    return r;
  }; /* the shape is being baked or just landed: the threads' copy is stale */
  LP.lighting = function (budget, P) {
    const J = this.ljob, B = Predator.R.bgJobs, S = this;
    if (!J)
      return lit.apply(this, arguments);
    if (J.w === undefined) {
      J.w = false;
      if (J.ph === 0 && B.on('jobProbeLight', P) && Predator.R.worldCache && !B.busy(P)) {
        const t0 = performance.now();
        lit.call(this, -1, P); /* the land's colour (a GPU read-back) and the highest point: here */
        const tA = performance.now() - t0;
        if (this.ljob === J && J.ph === 1 && J.q === 0) {
          const job = B.probeLightSend(this, J, 2.5);
          J.w = 'sent';
          J.mm = performance.now() - t0 - tA;
          (B.st.probeLight || B.count('probeLight', 'main', 0)).gpuMs = ((B.st.probeLight.gpuMs) || 0) + tA;
          if (B.st.probeLight.main && !B.st.probeLight.mainMs)
            B.st.probeLight.main = 0;
          job.then(v => {
            if (S.ljob !== J || J.w !== 'sent')
              return;
            const t1 = performance.now();
            S.sh.set(v.sh);
            S.rad.set(v.rad);
            S.out.set(v.out);
            S.upload();
            S.lit = J.X;
            S.ljob = null;
            S.ready = true;
            S.stat = { ...S.stat, light: S.stat.light + 1, lightMs: Math.round(job.info.ms), lightFrames: J.frames, lightWall: Math.round(performance.now() - J.t0), albedo: S.albSrc, lightWhere: 'worker thread' };
            B.count('probeLight', 'worker', J.mm + performance.now() - t1, job.info.ms);
          }, e => {
            if (S.ljob !== J || J.w !== 'sent')
              return;
            J.w = false;
            J.ph = 1;
            J.q = 0;
            if (!(e && e.cancelled === 'cancelled'))
              B.count('probeLight', 'fallback', 0);
          });
          return false;
        }
      }
      else
        B.count('probeLight', B.on('jobProbeLight', P) ? 'fallback' : 'main', 0);
    }
    if (J.w === 'sent') {
      J.frames++;
      return false;
    }
    const t1 = performance.now(), r = lit.apply(this, arguments);
    (B.st.probeLight || B.count('probeLight', 'main', 0)).mainMs += performance.now() - t1;
    if (r)
      this.stat.lightWhere = 'main thread';
    return r;
  };
}
/* ================= the lamps' light map ================= */
if (typeof LightBaker !== 'undefined') {
  const LM = LightBaker.prototype, bake = LM.bake;
  BgJobSystem.prototype.lightMapMain = bake;
  LM.bake = function (P, L, e, size, why) {
    const B = Predator.R.bgJobs, S = this, strm = Predator.R.worldStream && Predator.R.worldStream.on;
    if (!B.on('jobLightMap', P) || strm || !Predator.R.clusters || B.busy(P)) {
      if (this.lmJob) {
        Predator.R.workers.cancel(this.lmJob.id);
        this.lmJob = null;
      }
      const t = performance.now(), r = bake.apply(this, arguments);
      B.count('lightMap', B.on('jobLightMap', P) ? 'fallback' : 'main', performance.now() - t);
      return r;
    }
    const t0 = performance.now(), ts = size / 256, cx = Math.round(e[0] / ts) * ts, cz = Math.round(e[2] / ts) * ts, rq = this.sig + '|' + cx + '|' + cz + '|' + size + '|' + (this.hDirty ? 1 : 0);
    if (this.lmJob) {
      if (this.lmJob.rq !== rq) {
        this.lmAgain = true;
        this.sig = '';
      }
      return;
    } /* one bake at a time: a different request (lamps, camera, land) is baked when this one lands */
    const moved = !this.win || this.win.cx !== cx || this.win.cz !== cz || this.win.size !== size, W = moved ? { cx, cz, size, x0: cx - size / 2, z0: cz - size / 2 } : this.win;
    if (moved || this.hDirty || !this.H) {
      this.H = null;
      this.heights(W);
      this.hDirty = false;
      this.hSig = this.heightSig();
    } /* the window's heights: a new array, the one in use stays with the map on screen until the new map lands */
    B.def('bgLightMap');
    const H = this.H, win = this.win;
    this.win = W;
    const d = B.lightMapData(this, L, P);
    this.win = win;
    const job = Predator.R.workers.run('bgLightMap', d, { pri: 1.2, tag: 'bg.lightmap' }), J = this.lmJob = { id: job.id, rq }, m0 = performance.now() - t0;
    job.then(v => {
      if (S.lmJob !== J)
        return;
      S.lmJob = null;
      const t1 = performance.now();
      S.win = W;
      S.H = H;
      S.out = v.O;
      S.n = v.nL;
      gl.bindTexture(gl.TEXTURE_2D, Predator.R.clusters.texture());
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.FLOAT, v.O, 0);
      gl.bindTexture(gl.TEXTURE_2D, null); /* the upload: GPU work, here */
      const St = S.stat;
      St.bakes++;
      St.ms = +job.info.ms.toFixed(2);
      (St.by || (St.by = {}))[why] = (St.by[why] || 0) + 1;
      St.lights = v.nL;
      St.texels = v.tex;
      St.why = why;
      St.where = 'worker';
      if (S.lmAgain) {
        S.lmAgain = false;
        S.sig = '';
      }
      B.count('lightMap', 'worker', m0 + performance.now() - t1, job.info.ms);
    }, er => {
      if (S.lmJob !== J)
        return;
      S.lmJob = null;
      S.sig = '';
      S.lmAgain = false;
      if (!(er && er.cancelled === 'cancelled'))
        B.count('lightMap', 'fallback', 0);
    });
  };
}
/* ================= assets: packed models and packed data ================= */
if (typeof AssetSystem !== 'undefined') {
  const AS = AssetSystem.prototype, fk = AS.fetchKind;
  BgJobSystem.prototype.assetMain = fk;
  AS.fetchKind = async function (kind, src, I, opts) {
    let B = null;
    try {
      B = Predator.R.bgJobs.R ? Predator.R.bgJobs : null;
    }
    catch (e) { } /* before the engine's systems are made (the effect library loads through here too): as before */
    if (!B || (kind !== 'packed' && kind !== 'inflate') || !B.on('jobAssets') || typeof DecompressionStream === 'undefined' || B.busy()) {
      const t = performance.now(), r = await fk.apply(this, arguments);
      if (B && (kind === 'packed' || kind === 'inflate'))
        B.count('assets', B.on('jobAssets') ? 'fallback' : 'main', 0).wall = (B.st.assets.wall || 0) + performance.now() - t;
      return r;
    }
    const t0 = performance.now();
    B.def('bgAsset');
    const job = Predator.R.workers.run('bgAsset', kind === 'inflate' ? { op: 'inflate', b64: src, format: opts && opts.format } : { op: 'packed', url: new URL(src, location.href).href }, { pri: 1.1, tag: 'bg.asset' }), m0 = performance.now() - t0;
    try {
      const v = await job;
      I.bytes = v.buf.byteLength;
      if (v.chars) {
        I.size = v.chars;
        I.got = v.chars;
      }
      B.count('assets', 'worker', m0, job.info.ms);
      return kind === 'inflate' ? new Uint8Array(v.buf) : v.buf;
    }
    catch (e) {
      const r = await fk.apply(this, arguments);
      B.count('assets', 'fallback', 0).why = 'worker failed: ' + (e && e.message);
      return r;
    }
  };
}
GameEngine.schema['Background jobs'] = Object.assign({}, ...Object.keys(GE_BG_SET).map(k => ({ [k]: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: GE_BG_SET[k][1] } })), {
  jobNavLocalMin: [4096, 0, 65536, 256, 'Nav grid, local rebuild: cells in a box before it goes to a worker (smaller boxes cost less than sending them)'],
  jobFirstWorld: { v: GE_BG_FIRST[2], options: [GE_BG_FIRST[2], GE_BG_FIRST[0], GE_BG_FIRST[1]], label: 'First world of a session, and the threads working through the first frames' },
  jobLoadAhead: [48, 0, 128, 1, 'Jobs posted ahead to each thread while the first frames are built, when the first world is a placeholder (0 = as before: one behind the running job)'],
  _note: 'Generation and loading on the worker pool: each job runs in a thread, shows a placeholder (or the old result) until it lands, and falls back to the main thread without workers. Main thread (as before) runs each exactly as before v187. GPU work (uploads, shader bakes, mip chains) stays on the main thread. Commands: bgjobs, bgcheck.'
});
