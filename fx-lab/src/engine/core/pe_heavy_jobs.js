/* =====================================================================
   Predator Engine · core · heavy jobs moved onto the worker pool (core/pe_heavy_jobs.js): class HeavyJobSystem (HeavyJobs). v186.
   The pool (core/pe_workers.js) now has priorities, cancelling, deadlines and shared data. This file moves the main thread's heaviest jobs onto it. Each has a
   setting in the group "Worker jobs" (Worker thread / Main thread (as before)), each falls back to the main thread's own code when there are no workers or
   they are busy, and each gives the same numbers as the main-thread code (command jobcheck compares the arrays). Nothing in the systems' own files changed:
   their methods are wrapped here, and the old code is what runs when the setting says main thread.
   nav paths      GameEngine.navPathAsync(ax,az,bx,bz,{tag,pri,deadline,wait}) -> a promise of the same result navPath gives. The A* search and the string
          pulling run on a worker over a copy of the grid every thread keeps (sent again only when the grid changed); priority interactive; a query
          with the same tag replaces the one before it (cancelled); a query that waits past "path deadline" ms is done on the main thread. The moving
          obstacles' re-plan of a walked path uses it. navPath itself (immediate result) stays.
   nav grid       the full build's ground loop (every cell's height, slope, water, cost) runs on a worker; what stands on the ground is stamped on the
          main thread when it lands (under a millisecond). The old grid keeps answering meanwhile. Local rebuilds (a changed box) stay as they were.
   light probes   the shape bake (which direction hits what) is cut into bands of 256 columns, background priority, so urgent jobs go between them;
          a change of the land while it bakes cancels it and starts again. The light bake (a few ms a frame) stays.
   horizon map    one job per direction (8), background priority; cancelled and started again when the land changes under it.
   rock shapes    RockGen.generateRock for every shape of the mix, in one job; the rocks are placed when the shapes land (the old rocks stay until then).
   trees          DynamicPlants' generateTree (near and far mesh of every tree and bush variant); the grow queue takes each when it lands and meanwhile
          grows the grass and flowers. The meshes come back as they were made (plain arrays), so the numbers are the same.
   world cache    the IndexedDB write (world and chunk records) is done by a worker; a newer write of the same key cancels the one still waiting.
   chunks         world streaming's chunk builds go through the queue with a priority by distance (nearest first), up to 4 waiting; a chunk the player
          left is cancelled (a waiting one at once, a running one's result dropped); priorities follow the player. Setting "As before" keeps v181's
          two-at-a-time on an idle thread.
   Worker code is self-contained source: the functions below are shipped as text (they use nothing outside themselves); RockGen and DynamicPlants are shipped
   whole from their named factory functions (ROCKGEN_MAKE, DP_MAKE).
   Commands: jobs (report), jobcheck [nav|path|probes|horizon|rocks|trees|all] (runs the worker and the main-thread code on the same input and compares the
   arrays; a promise). GE.jobs(), GE.jobCheck(what). Report line: HeavyJobs.line().
   ===================================================================== */
function geJobP() {
  return typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || {};
}
/* ---- worker source: nav grid, the ground loop of NavSystem.rebuildBox over the whole map ---- */
const GE_JOB_NAV_BUILD = function (d) {
  const n = d.n, N = d.N, S = d.S, cs = S / n, Hh = S / 2, HW = d.HW, ID = d.ID, WD = d.WD, OC = d.OC, RM = d.RM, sea = d.sea, same = n === N, M = n * n;
  const type = new Uint8Array(M), cost = new Float32Array(M), hgt = new Float32Array(M), gnd = new Float32Array(M), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const hAt = (x, z) => {
    const u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = HW[j * N + i], b = HW[j * N + i + 1], c = HW[(j + 1) * N + i], e = HW[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  const cellAt = (x, z) => clamp(Math.floor((z / S + .5) * N), 0, N - 1) * N + clamp(Math.floor((x / S + .5) * N), 0, N - 1);
  const maxS = Math.tan(d.maxSlope * Math.PI / 180), sW = d.slopeCost, road = d.road, swim = d.swim;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      gnd[j * n + i] = same ? HW[j * N + i] : hAt((i + .5) * cs - Hh, (j + .5) * cs - Hh);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const c = j * n + i, x = (i + .5) * cs - Hh, z = (j + .5) * cs - Hh, h = gnd[c];
      hgt[c] = h;
      if (i === 0 || j === 0 || i === n - 1 || j === n - 1) {
        type[c] = 6;
        cost[c] = 1e9;
        continue;
      }
      const gx = (gnd[c + 1] - gnd[c - 1]) / (2 * cs), gz = (gnd[c + n] - gnd[c - n]) / (2 * cs), sl = Math.hypot(gx, gz), hc = same ? j * N + i : cellAt(x, z);
      let ws = sea && OC && OC[hc] ? 0 : WD && WD[hc * 4] > .05 ? HW[hc] + WD[hc * 4] : -1e9;
      if (sea && h < 0)
        ws = Math.max(ws, 0);
      const dep = ws - h;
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
      const m = ID ? ID[hc] : 0, k = sl / maxS;
      let co = 1 + sW * k * k, t = 0;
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
  return { type, cost, hgt, gnd };
};
/* ---- worker source: one A* path over the shared grid (NavSystem.path's search and its string pulling; the points are made on the main thread) ---- */
const GE_JOB_NAV_PATH = function (d, SH) {
  const g = SH.navGrid;
  if (!g || g.ver !== d.ver)
    throw new Error('the nav grid on this thread is not the one asked for');
  const n = g.n, cs = g.cs, M = n * n, cost = g.cost, hg = g.hgt;
  let W = g.scr;
  if (!W)
    W = g.scr = { gS: new Float32Array(M), par: new Int32Array(M), stamp: new Uint32Array(M), closed: new Uint32Array(M), heap: new Int32Array(M + 1), hf: new Float32Array(M + 1), run: 0 };
  const s = d.s, e = d.e, run = ++W.run, H = W.heap, F = W.hf, gS = W.gS, par = W.par, st = W.stamp, cl = W.closed, ei = e % n, ej = (e - ei) / n, climb = d.climb / cs, wH = d.heur;
  const minC = Math.min(1, d.road) * .999;
  const hfn = q => {
    const i = q % n, j = (q - i) / n, dx = Math.abs(i - ei), dz = Math.abs(j - ej);
    return (Math.max(dx, dz) + .41421 * Math.min(dx, dz)) * minC * wH;
  };
  let hn = 0;
  const push = (q, f) => {
    let k = ++hn;
    while (k > 1) {
      const p = k >> 1;
      if (F[p] <= f)
        break;
      H[k] = H[p];
      F[k] = F[p];
      k = p;
    }
    H[k] = q;
    F[k] = f;
  };
  const pop = () => {
    const top = H[1], q = H[hn], f = F[hn];
    hn--;
    let k = 1;
    for (;;) {
      let c = k * 2;
      if (c > hn)
        break;
      if (c < hn && F[c + 1] < F[c])
        c++;
      if (F[c] >= f)
        break;
      H[k] = H[c];
      F[k] = F[c];
      k = c;
    }
    H[k] = q;
    F[k] = f;
    return top;
  };
  gS[s] = 0;
  par[s] = -1;
  st[s] = run;
  push(s, hfn(s));
  let searched = 0, found = false;
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
  while (hn > 0) {
    const q = pop();
    if (cl[q] === run)
      continue;
    cl[q] = run;
    searched++;
    if (q === e) {
      found = true;
      break;
    }
    const qi = q % n, qj = (q - qi) / n;
    for (let k = 0; k < 8; k++) {
      const i = qi + DX[k], j = qj + DZ[k];
      if (i < 0 || j < 0 || i >= n || j >= n)
        continue;
      const r = j * n + i;
      if (cl[r] === run || cost[r] >= 1e8)
        continue;
      if (k >= 4 && (cost[qj * n + i] >= 1e8 || cost[j * n + qi] >= 1e8))
        continue;
      const L = k >= 4 ? 1.41421 : 1, up = Math.max(0, hg[r] - hg[q]), w = gS[q] + L * (cost[q] + cost[r]) * .5 + up * climb;
      if (st[r] !== run || w < gS[r]) {
        st[r] = run;
        gS[r] = w;
        par[r] = q;
        push(r, w + hfn(r));
      }
    }
  }
  if (!found)
    return { found: false, searched };
  let cells = [];
  for (let q = e; q >= 0; q = par[q])
    cells.push(q);
  cells.reverse();
  const raw = cells.length;
  if (d.smooth) {
    const out = [cells[0]];
    let a = 0;
    const clear = (p, q) => {
      const pi = p % n, pj = (p - pi) / n, qi = q % n, qj = (q - qi) / n, steps = Math.max(Math.abs(qi - pi), Math.abs(qj - pj)) * 2;
      let worst = 0;
      for (let t0 = 1; t0 < steps; t0++) {
        const t = t0 / steps, i = Math.round(pi + (qi - pi) * t), j = Math.round(pj + (qj - pj) * t), c = j * n + i;
        if (cost[c] >= 1e8)
          return false;
        worst = Math.max(worst, cost[c]);
      }
      return worst <= Math.max(cost[p], cost[q]) * 1.6 + .5;
    };
    for (let k = 2; k < cells.length; k++)
      if (!clear(cells[a], cells[k])) {
        out.push(cells[k - 1]);
        a = k - 1;
      }
    out.push(cells[cells.length - 1]);
    cells = out;
  }
  return { found: true, cells: Int32Array.from(cells), raw, searched, cost: gS[e] };
};
/* ---- worker source: a band of light-probe columns (LightProbeSystem.geometry's loop), over the shared land ---- */
const GE_JOB_PROBE_SHAPE = function (d, SH) {
  const A = SH.probeLand;
  if (!A || A.ver !== d.ver)
    throw new Error('the probe land on this thread is not the one asked for');
  const H = A.H, N = A.N, S = A.S, NX = A.NX, D = A.D, NL = A.NL, OFF = A.off, M = A.M, dirs = A.dirs, base = A.base, hmax = A.hmax, sea = A.sea, useBox = A.useBox, R = 60, Lr = S * .9, SKY = 65535, SEA = 65534, BOX = 65533;
  const hB = (x, z) => {
    let u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5;
    const i = u | 0, j = v | 0, fx = u - i, fy = v - j, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], e = H[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  };
  const lim = S * .5 - S / N * 1.01, n = d.q1 - d.q0, hit = new Uint16Array(n * NL * D), vis = new Float32Array(n * NL), did = new Uint8Array(n), J = d.bx;
  let rays = 0;
  const boxes = [];
  for (let q = d.q0; q < d.q1; q++) {
    const j = (q / NX) | 0, i = q % NX, x = ((i + .5) / NX - .5) * S, z = ((j + .5) / NX - .5) * S;
    if (J && (x < J[0] || x > J[2] || z < J[1] || z > J[3]))
      continue;
    did[q - d.q0] = 1;
    const b0 = base[q];
    boxes.length = 0;
    if (useBox) {
      const m0 = x - R, m1 = b0 - R, m2 = z - R, x0 = x + R, x1 = b0 + OFF[NL - 1] + R, x2 = z + R;
      for (const Ly of A.boxes) {
        const B = Ly.B;
        for (let o = 0; o < Ly.n * 6; o += 6)
          if (B[o] <= x0 && B[o + 3] >= m0 && B[o + 1] <= x1 && B[o + 4] >= m1 && B[o + 2] <= x2 && B[o + 5] >= m2)
            boxes.push([B[o], B[o + 1], B[o + 2], B[o + 3], B[o + 4], B[o + 5], Ly.rock]);
      }
    }
    for (let k = 0; k < NL; k++) {
      const p = (q - d.q0) * NL + k, oy = b0 + OFF[k];
      let vs = 0, vw = 0;
      for (let dd0 = 0; dd0 < D; dd0++) {
        const dx = dirs[dd0 * 3], dy = dirs[dd0 * 3 + 1], dz = dirs[dd0 * 3 + 2];
        let tb = 1e9;
        for (const B of boxes) {
          let tn = 0, tf = R, ok = true;
          for (let a = 0; a < 3 && ok; a++) {
            const o = a === 0 ? x : a === 1 ? oy : z, dd = a === 0 ? dx : a === 1 ? dy : dz, mn = B[a], mx = B[a + 3];
            if (Math.abs(dd) < 1e-6) {
              if (o < mn || o > mx)
                ok = false;
            }
            else {
              let p1 = (mn - o) / dd, p2 = (mx - o) / dd;
              if (p1 > p2) {
                const s = p1;
                p1 = p2;
                p2 = s;
              }
              if (p1 > tn)
                tn = p1;
              if (p2 < tf)
                tf = p2;
              if (tn > tf)
                ok = false;
            }
          }
          if (!ok)
            continue;
          const inside = x >= B[0] && x <= B[3] && oy >= B[1] && oy <= B[4] && z >= B[2] && z <= B[5];
          if (inside && B[6])
            continue;
          if (tn < tb)
            tb = tn;
        }
        let code = SKY, t = .3;
        for (let s = 0; s < 400; s++) {
          const px = x + dx * t, py = oy + dy * t, pz = z + dz * t;
          rays++;
          if (t >= tb) {
            code = BOX;
            break;
          }
          if (px < -lim || px > lim || pz < -lim || pz > lim) {
            code = dy < 0 ? SEA : SKY;
            break;
          }
          if (py < sea) {
            code = SEA;
            break;
          }
          if (dy >= 0 && py > hmax) {
            code = SKY;
            break;
          }
          if (hB(px, pz) > py) {
            let ci = Math.floor((px / S + .5) * M), cj = Math.floor((pz / S + .5) * M);
            ci = ci < 0 ? 0 : ci >= M ? M - 1 : ci;
            cj = cj < 0 ? 0 : cj >= M ? M - 1 : cj;
            code = cj * M + ci;
            break;
          }
          if (t > Lr) {
            code = dy < 0 ? SEA : SKY;
            break;
          }
          t += Math.max(.35, t * .1);
        }
        hit[p * D + dd0] = code;
        if (dy > 0) {
          vw += dy;
          if (code === SKY)
            vs += dy;
        }
      }
      vis[p] = vw > 0 ? vs / vw : 1;
    }
  }
  return { q0: d.q0, q1: d.q1, hit, vis, did, rays };
};
/* ---- worker source: one direction of the horizon map (HorizonShadowSystem.bake's loop) ---- */
const GE_JOB_HZ_BAKE = function (d, SH) {
  const A = SH.hzLand;
  if (!A || A.ver !== d.ver)
    throw new Error('the horizon land on this thread is not the one asked for');
  const H = A.H, N = A.N, S = A.S, ts = S / N, steps = A.steps, hmax = A.hmax, bx = d.bx, Lr = N * 1.5, k = d.k, a = k * 2 * Math.PI / A.dirs, du = Math.cos(a), dv = Math.sin(a), v = new Uint8Array(N * N), did = bx ? new Uint8Array(N * N) : null;
  let cnt = 0, rj0 = N, rj1 = -1;
  const hAt = (u, w) => {
    const i = Math.floor(u), j = Math.floor(w), fx = u - i, fy = w - j, p = H[j * N + i], q = H[j * N + i + 1], c = H[(j + 1) * N + i], e = H[(j + 1) * N + i + 1];
    return p + (q - p) * fx + (c - p) * fy + (p - q - c + e) * fx * fy;
  };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      if (bx) {
        let t0b = 0, t1b = Lr;
        if (Math.abs(du) < 1e-6) {
          if (i < bx[0] || i > bx[2])
            continue;
        }
        else {
          let p = (bx[0] - i) / du, q = (bx[2] - i) / du;
          if (p > q) {
            const s = p;
            p = q;
            q = s;
          }
          t0b = Math.max(t0b, p);
          t1b = Math.min(t1b, q);
        }
        if (Math.abs(dv) < 1e-6) {
          if (j < bx[1] || j > bx[3])
            continue;
        }
        else {
          let p = (bx[1] - j) / dv, q = (bx[3] - j) / dv;
          if (p > q) {
            const s = p;
            p = q;
            q = s;
          }
          t0b = Math.max(t0b, p);
          t1b = Math.min(t1b, q);
        }
        if (t0b > t1b)
          continue;
        if (j < rj0)
          rj0 = j;
        if (j > rj1)
          rj1 = j;
        did[j * N + i] = 1;
      }
      const h0 = H[j * N + i], up = hmax - h0;
      let best = 0;
      for (let s = 0; s < steps.length; s++) {
        const t = steps[s] * ts;
        if (up <= best * t)
          break;
        const u = i + du * steps[s], w = j + dv * steps[s];
        if (u < 0 || w < 0 || u > N - 1.001 || w > N - 1.001)
          break;
        const tn = (hAt(u, w) - h0) / t;
        if (tn > best)
          best = tn;
      }
      const ang = Math.atan(best) / (Math.PI / 2);
      v[j * N + i] = Math.round(Math.sqrt(ang) * 255);
      cnt++;
    }
  return { k, v, did, cnt, rj0, rj1 };
};
/* ---- worker source: one record into the world cache's IndexedDB store, with its index of what to drop (WorldCacheSystem.diskPut / chunkPut) ---- */
const GE_JOB_WC_PUT = function (d) {
  return new Promise((ok, no) => {
    let q;
    try {
      q = indexedDB.open(d.db, 1);
    }
    catch (e) {
      no(e);
      return;
    }
    q.onupgradeneeded = () => q.result.createObjectStore('w');
    q.onerror = () => no(q.error || new Error('IndexedDB did not open'));
    q.onsuccess = () => {
      const db = q.result;
      try {
        const tx = db.transaction('w', 'readwrite'), st = tx.objectStore('w'), ix = st.get(d.index);
        ix.onsuccess = () => {
          const I = ix.result || {};
          I[d.key] = Date.now();
          const ks = Object.keys(I).sort((a, b) => I[a] - I[b]);
          while (ks.length > d.max) {
            const o = ks.shift();
            delete I[o];
            st.delete(o);
          }
          st.put(d.value, d.key);
          st.put(I, d.index);
        };
        tx.oncomplete = () => {
          db.close();
          ok({ ok: true });
        };
        tx.onerror = tx.onabort = () => {
          const e = tx.error;
          db.close();
          no(e || new Error('IndexedDB write failed'));
        };
      }
      catch (e) {
        db.close();
        no(e);
      }
    };
  });
};
class HeavyJobSystem extends PESystem {
  static key = 'heavyJobs';
  static needs = ['workers', 'worldCache', 'nav', 'probes', 'horizon', 'terrain', 'water', 'roads', 'vegetation'];
  static uses = ['spatial', 'worldStream', 'commands']; /* asked for when they are there */
  constructor() {
    super('core.heavyJobs', { label: 'Heavy jobs on worker threads: nav, probes, horizon, rocks, trees, cache writes, chunks', file: 'core/pe_heavy_jobs.js', groups: ['Worker jobs'] });
    this.st = {};
    this.defd = new Set();
    this.navVer = 0;
    this.navHash = '';
    this.pv = 0;
    this.hv = 0;
    this.wcBroken = '';
    this.checks = null;
  }
  init(R) {
    this.R = R;
    if (this.R.workers)
      this.R.workers.setKindPri('dpBark', 'background'); /* the full-resolution bark (2 to 3 s a job) only sharpens what is already drawn: behind everything else */
    R.commands.on('jobs', () => this.report(), 'jobs: the heavy jobs moved to worker threads: where each runs, how many ran there or fell back, main-thread ms');
    R.commands.on('jobcheck', a => this.check(a || 'all'), 'jobcheck [nav|path|probes|horizon|rocks|trees|all]: run the worker and the main-thread code on the same input and compare the arrays');
    if (typeof GE !== 'undefined') {
      GE.jobs = () => this.report();
      GE.jobCheck = a => this.check(a || 'all');
    }
  }
  /* is this job set to the worker, and is there a pool? */
  on(key, P) {
    return (P || geJobP())[key] !== GE_JOB_WHERE[1] && this.R.workers && this.R.workers.ok();
  }
  /* v187: no thread is free. Queue by priority (the default): the job waits its turn in the pool and a placeholder (or the old result) shows meanwhile, so this says no.
     Main thread when busy (as before v187): the caller does the work itself, so this says yes */
  busy(P) {
    return (P || geJobP()).jobWhenBusy === GE_JOB_BUSY[1] && !this.R.workers.free();
  }
  /* a job kind is shipped the first time it is used */
  def(kind) {
    if (this.defd.has(kind))
      return;
    this.defd.add(kind);
    const src = { navBuild: () => GE_JOB_NAV_BUILD.toString(), navPath: () => GE_JOB_NAV_PATH.toString(), probeShape: () => GE_JOB_PROBE_SHAPE.toString(), hzBake: () => GE_JOB_HZ_BAKE.toString(), wcPut: () => GE_JOB_WC_PUT.toString(),
      rockShape: () => '(()=>{ const RockGen=(' + ROCKGEN_MAKE.toString() + ')(); return d=>d.list?d.list.map(a=>RockGen.generateRock(a)):RockGen.generateRock(d); })()',
      dpTree: () => '(()=>{ const DP=(' + DP_MAKE.toString() + ')(); return d=>DP.tree.generateTree(d.p,d.lod); })()' }[kind];
    this.R.workers.define(kind, src());
  }
  /* the books: how often each job went to a worker, ran here by setting, or fell back here; the main-thread ms it cost either way */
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
  /* the nav grid every thread keeps: sent again only when its costs or heights changed (two hashes over the bytes) */
  navShare(Nv) {
    const g = Nv.g, h = this.R.worldCache.hash(g.cost) + this.R.worldCache.hash(g.hgt) + g.n;
    if (h !== this.navHash) {
      this.navHash = h;
      this.navVer++;
      this.R.workers.share('navGrid', { ver: this.navVer, n: g.n, cs: g.cs, cost: g.cost.slice(), hgt: g.hgt.slice() });
      this.navShares = (this.navShares || 0) + 1;
    }
    return this.navVer;
  }
  report() {
    const P = geJobP(), r1 = v => Math.round(v * 10) / 10, out = {};
    const set = { navPath: 'jobNavPath', navBuild: 'jobNavBuild', probes: 'jobProbes', horizon: 'jobHorizon', rocks: 'jobRocks', trees: 'jobTrees', cacheDisk: 'jobCacheDisk', chunks: 'jobStream' };
    for (const k in set) {
      const s = this.st[k] || { worker: 0, main: 0, fallback: 0, cancelled: 0, mainMs: 0, mainMsMax: 0, workMs: 0 };
      out[k] = { setting: P[set[k]] || (k === 'chunks' ? GE_JOB_STREAM[0] : GE_JOB_WHERE[0]), onWorker: s.worker, onMainBySetting: s.main, fellBackToMain: s.fallback, cancelled: s.cancelled, mainThreadMs: r1(s.mainMs), mainThreadMsMax: r1(s.mainMsMax), workerMs: Math.round(s.workMs) };
    }
    return { pool: this.R.workers && this.R.workers.ok() ? this.R.workers.ws.length + ' threads' : 'no workers (everything on the main thread)', jobs: out, navGridSends: this.navShares || 0, cacheWorker: this.wcBroken ? 'off: ' + this.wcBroken : 'ok', lastCheck: this.checks };
  }
  line() {
    const r = this.report().jobs;
    return 'heavy jobs (on a worker / on the main thread by setting / fell back to the main thread, main-thread ms in all): ' + Object.keys(r).map(k => `${k} ${r[k].onWorker}/${r[k].onMainBySetting}/${r[k].fellBackToMain}${r[k].cancelled ? ' (' + r[k].cancelled + ' cancelled)' : ''} ${r[k].mainThreadMs} ms`).join(' · ') + (this.wcBroken ? ' · cache writes back on the main thread: ' + this.wcBroken : '');
  }
  /* ---------- jobcheck: the worker's arrays against the main thread's ---------- */
  same(a, b) {
    if (a === b)
      return true;
    if (a == null || b == null)
      return false;
    if (ArrayBuffer.isView(a) || Array.isArray(a)) {
      if (a.length !== b.length)
        return false;
      for (let i = 0; i < a.length; i++)
        if (!this.same(a[i], b[i]))
          return false;
      return true;
    }
    if (typeof a === 'object') {
      const ka = Object.keys(a).filter(k => typeof a[k] !== 'function'), kb = Object.keys(b).filter(k => typeof b[k] !== 'function');
      if (ka.length !== kb.length)
        return false;
      for (const k of ka)
        if (!this.same(a[k], b[k]))
          return false;
      return true;
    }
    return typeof a === 'number' && typeof b === 'number' && isNaN(a) && isNaN(b);
  }
  size(a) {
    let n = 0;
    const w = x => {
      if (x == null)
        return;
      if (ArrayBuffer.isView(x) || Array.isArray(x)) {
        if (x.length && typeof x[0] === 'object')
          x.forEach(w);
        else
          n += x.length;
      }
      else if (typeof x === 'object')
        for (const k in x)
          w(x[k]);
      else
        n++;
    };
    w(a);
    return n;
  }
  async check(what) {
    const P = geJobP(), out = {}, ms = f => {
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
    };
    if (!this.R.workers || !this.R.workers.ok())
      return this.checks = { error: 'no workers' };
    await t('nav', async () => {
      const Nv = this.R.nav, n = Nv.g.n, S = Nv.R.terrain.size;
      this.def('navBuild');
      const p = this.R.workers.run('navBuild', { n, N: GE_N, S, HW: Nv.R.terrain.heights, ID: Nv.R.terrain.ID, WD: Nv.R.water.WD, OC: Nv.R.terrain.OC, RM: Nv.R.roads.RM, sea: !!Nv.R.water.seaBase, maxSlope: P.navMaxSlope ?? 38, slopeCost: P.navSlopeCost ?? 3, road: P.navRoad ?? .6, swim: P.navWater === 'Swim (costly)' }, { pri: 0 }), r = await p;
      const keep = Nv.g, dc = Nv.dynClear, om = Nv.stat.obstacleMs;
      let mainMs, m;
      Nv.g = Nv.alloc(n);
      Nv.obstacles = () => { };
      Nv.dynClear = null; /* the main thread's ground loop into a spare grid; the real one is not touched */
      try {
        mainMs = ms(() => Nv.rebuildBox(P, -1e9, -1e9, 1e9, 1e9))[1];
        m = Nv.g;
      }
      finally {
        delete Nv.obstacles;
        Nv.dynClear = dc;
        Nv.g = keep;
        Nv.stat.obstacleMs = om;
      }
      return { same: this.same(r.type, m.type) && this.same(r.cost, m.cost) && this.same(r.hgt, m.hgt), cells: n * n, mainMs, workerMs: +p.info.ms.toFixed(1) };
    });
    await t('path', async () => {
      const Nv = this.R.nav, S = Nv.R.terrain.size, q = [[0, -.42, 0, .42], [-.3, 0, .3, .05], [-.35, -.35, .35, .35], [.2, -.3, -.25, .3], [.05, .02, .3, .3]], res = [];
      let all = true;
      for (const a of q) {
        const wp = Nv.pathAsync(a[0] * S, a[1] * S, a[2] * S, a[3] * S, { wait: true, deadline: 60000 }), m = Object.getPrototypeOf(Nv).path.call(Nv, a[0] * S, a[1] * S, a[2] * S, a[3] * S), w = await wp; /* both from the grid as it is this instant */
        const eq = m.ok === w.ok && m.searched === w.searched && m.cost === w.cost && m.length === w.length && m.rawCells === w.rawCells && this.same(m.points, w.points);
        if (!eq)
          all = false;
        res.push({ ok: m.ok, same: eq, searched: m.searched, points: m.points ? m.points.length : 0, mainMs: m.ms, workerMs: w.workerMs, mainThreadMsWithWorker: w.mainMs, where: w.where });
      }
      return { same: all, queries: res };
    });
    await t('probes', async () => {
      const S = this.R.probes, keep = { hit: S.hit, vis: S.vis, base: S.base, gjob: S.gjob, stat: S.stat, cfg: S.cfg, NX: S.NX, D: S.D, NP: S.NP, S: S.S, dirs: S.dirs }, H = S.R.terrain.heights;
      if (!H)
        return { same: false, error: 'no land' };
      if (S.gjob)
        return { same: false, error: 'a probe bake is running: try again when it is done' };
      const NX = 32, D = 32, NL = GE_LP_OFF.length, NP = NX * NX * NL;
      S.NX = NX;
      S.D = D;
      S.NP = NP;
      S.S = S.R.terrain.size;
      S.hit = new Uint16Array(NP * D);
      S.vis = new Float32Array(NP);
      S.base = new Float32Array(NX * NX);
      const dirs = S.dirs = new Float32Array(D * 3), ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < D; i++) {
        const y = 1 - (i + .5) / D * 2, r = Math.sqrt(1 - y * y), a = i * ga;
        dirs[i * 3] = Math.cos(a) * r;
        dirs[i * 3 + 1] = y;
        dirs[i * 3 + 2] = Math.sin(a) * r;
      }
      let res;
      try {
        S.startGeo(null);
        const J = S.gjob, st = S.stat, rl = S.relight, rd = S.ready;
        S.normals = () => { };
        const jobs = this.probeSend(S, J, P, true), parts = await Promise.all(jobs);
        const wh = new Uint16Array(NP * D), wv = new Float32Array(NP);
        let wms = 0;
        for (let b = 0; b < parts.length; b++) {
          this.probeApply(parts[b], wh, wv, NX, NL, D);
          wms += jobs[b].info.ms;
        }
        const mainMs = ms(() => {
          while (S.gjob === J && !this.probeMain.call(S, 1e9, P))
            ;
        })[1];
        S.stat = st;
        S.relight = rl;
        S.ready = rd;
        res = { same: this.same(wh, S.hit) && this.same(wv, S.vis), probes: NP, dirs: D, codes: NP * D, mainMs, workerMs: Math.round(wms), bands: parts.length };
      }
      finally {
        delete S.normals;
        Object.assign(S, keep);
      }
      return res;
    });
    await t('horizon', async () => {
      const S = this.R.horizon, H = S.R.terrain.heights, N = GE_N, keep = { data: S.data, job: S.job, tex: S.tex, stat: S.stat };
      if (!H)
        return { same: false, error: 'no land' };
      if (S.job)
        return { same: false, error: 'a horizon bake is running: try again when it is done' };
      let res;
      try {
        S.data = null;
        const J = this.hzStart(S, null), jobs = this.hzSend(S, J, H, true), parts = await Promise.all(jobs), wd = new Uint8Array(N * 2 * N * 4);
        let wms = 0;
        for (let b = 0; b < parts.length; b++) {
          this.hzApply(parts[b], wd, J, N);
          wms += jobs[b].info.ms;
        }
        S.job = null;
        S.data = new Uint8Array(N * 2 * N * 4);
        S.tex = null;
        const mainMs = ms(() => {
          while (!this.hzMain.call(S, null, 1e9))
            ;
        })[1];
        if (S.tex)
          gl.deleteTexture(S.tex); /* the main thread's own bake, into a spare array and a texture thrown away */
        res = { same: this.same(wd, S.data), texels: N * N * 8, mainMs, workerMs: Math.round(wms) };
      }
      finally {
        Object.assign(S, keep);
      }
      return res;
    });
    await t('rocks', async () => {
      const T = RockGen.TYPES, list = [], out2 = [];
      let all = true, mm = 0, wm = 0;
      for (const ty of T.slice(0, 6))
        list.push({ ...ty.shape, form: ty.form, size: 1, seed: 1234 + ty.id.length * 31, detail: 10, curve: 1, gemcut: 'brilliant' });
      this.def('rockShape');
      for (const a of list) {
        const [m, t1] = ms(() => RockGen.generateRock(a)), p = this.R.workers.run('rockShape', a, { pri: 0 }), w = await p;
        const eq = this.same(m, w);
        if (!eq)
          all = false;
        mm += t1;
        wm += p.info.ms;
        out2.push(eq);
      }
      return { same: all, shapes: list.length, each: out2, mainMs: +mm.toFixed(1), workerMs: +wm.toFixed(1) };
    });
    await t('trees', async () => {
      const TP = DP.tree.TREE_PRESETS, names = Object.keys(TP).slice(0, 3), out2 = [];
      let all = true, mm = 0, wm = 0, cl = 0;
      this.def('dpTree');
      for (const nm of names) {
        const p0 = { ...TP[nm], seed: 77, barkTexWorld: 4 };
        const [m, t1] = ms(() => DP.tree.generateTree(p0, 2)), p = this.R.workers.run('dpTree', { p: p0, lod: 2 }, { pri: 0 }), w = await p;
        const eq = this.same(m, w);
        if (!eq)
          all = false;
        mm += t1;
        wm += p.info.ms;
        cl += ms(() => structuredClone(w))[1];
        out2.push({ tree: nm, same: eq, numbers: this.size(m) });
      }
      return { same: all, trees: out2, mainMs: +mm.toFixed(1), workerMs: +wm.toFixed(1), copyBackMsEstimate: +cl.toFixed(1) };
    });
    out.allSame = Object.values(out).every(o => o && o.same);
    return this.checks = out;
  }
  /* ---------- light probes: send the bands, take a band's result ---------- */
  probeSend(S, J, P, forCheck) {
    const NX = S.NX, D = S.D, NL = GE_LP_OFF.length, H = S.R.terrain.heights, boxes = [], useBox = P.probeObjects !== false;
    this.def('probeShape');
    if (useBox && this.R.spatial)
      for (const n of ['object', 'rock']) {
        const l = this.R.spatial.layer(n);
        if (!l.n || !l.B || !l.tree)
          continue;
        boxes.push({ B: l.B.slice(0, l.n * 6), n: l.n, rock: n === 'rock' ? 1 : 0 });
      }
    const ver = ++this.pv;
    this.R.workers.share('probeLand', { ver, H: H.slice(), N: GE_N, S: S.S, NX, D, NL, off: GE_LP_OFF, M: GE_LP_M, dirs: S.dirs.slice(), base: S.base.slice(), boxes, hmax: J.hmax, sea: J.sea, useBox });
    const jobs = [], per = 256;
    for (let q0 = 0; q0 < NX * NX; q0 += per)
      jobs.push(this.R.workers.run('probeShape', { ver, q0, q1: Math.min(NX * NX, q0 + per), bx: J.bx }, { pri: forCheck ? 0 : 3, tag: forCheck ? 'probes.check' : 'probes.shape' }));
    return jobs;
  }
  probeApply(r, hit, vis, NX, NL, D) {
    const n = r.q1 - r.q0, NN = NX * NX;
    for (let c = 0; c < n; c++) {
      if (!r.did[c])
        continue;
      const q = r.q0 + c;
      for (let k = 0; k < NL; k++) {
        const p = k * NN + q, s = (c * NL + k) * D;
        vis[p] = r.vis[c * NL + k];
        hit.set(r.hit.subarray(s, s + D), p * D);
      }
    }
  }
  /* ---------- horizon map: the job record the bake keeps, the 8 direction jobs, a direction's result ---------- */
  hzStart(S, box) {
    const H = S.R.terrain.heights, N = GE_N, Sz = S.R.terrain.size;
    if (!S.data)
      S.data = new Uint8Array(N * 2 * N * 4);
    let hmax = -1e9;
    for (let q = 0; q < H.length; q++)
      if (H[q] > hmax)
        hmax = H[q];
    const steps = [];
    for (let t = 1; t <= 8; t++)
      steps.push(t);
    for (let t = 8 * 1.12; t < N * 1.5; t *= 1.12)
      steps.push(t);
    let bx = null;
    if (box) {
      const m = 2;
      bx = [(box[0] / Sz + .5) * N - .5 - m, (box[1] / Sz + .5) * N - .5 - m, (box[2] / Sz + .5) * N - .5 + m, (box[3] / Sz + .5) * N - .5 + m];
    }
    return { bx, hmax, steps, row: 0, cnt: 0, rj0: N, rj1: -1, ms: 0, frames: 0, box };
  }
  hzSend(S, J, H, forCheck) {
    this.def('hzBake');
    const ver = ++this.hv;
    this.R.workers.share('hzLand', { ver, H: H.slice(), N: GE_N, S: S.R.terrain.size, steps: J.steps, hmax: J.hmax, dirs: GE_HZ_DIRS });
    const jobs = [];
    for (let k = 0; k < GE_HZ_DIRS; k++)
      jobs.push(this.R.workers.run('hzBake', { ver, k, bx: J.bx }, { pri: forCheck ? 0 : 3, tag: forCheck ? 'horizon.check' : 'horizon' }));
    return jobs;
  }
  hzApply(r, D, J, N) {
    const half = r.k >> 2, ch = r.k & 3, v = r.v, did = r.did;
    for (let j = 0; j < N; j++) {
      const o = (j * N * 2 + half * N) * 4 + ch, b = j * N;
      for (let i = 0; i < N; i++)
        if (!did || did[b + i])
          D[o + i * 4] = v[b + i];
    }
    J.cnt += r.cnt;
    if (r.rj0 < J.rj0)
      J.rj0 = r.rj0;
    if (r.rj1 > J.rj1)
      J.rj1 = r.rj1;
  }
}
/* the system itself is made in engine/main.js (const HeavyJobs); the wrappers below only run after that */
/* ================= nav: path queries and the grid build ================= */
if (typeof NavSystem !== 'undefined') {
  const NP = NavSystem.prototype, syncPath = NP.path, buildAll = NP.buildAll, update = NP.update;
  NP.pathAsync = function (ax, az, bx, bz, opt = {}) {
    const P = geJobP(), t0 = performance.now();
    if (!this.g)
      return Promise.resolve({ ok: false, error: 'the navigation map is not built yet' });
    const main = (how, why) => {
      const r = syncPath.call(this, ax, az, bx, bz);
      r.where = 'main thread' + (why ? ' (' + why + ')' : '');
      Predator.R.heavyJobs.count('navPath', how, r.ms);
      return r;
    };
    if (!Predator.R.heavyJobs.on('jobNavPath', P))
      return Promise.resolve(main('main', ''));
    if (!opt.wait && !Predator.R.workers.free())
      return Promise.resolve(main('fallback', 'workers busy'));
    const g = this.g, n = g.n, cs = g.cs, Hh = this.R.terrain.size / 2, s = this.nearest(this.idx(ax, az)), e = this.nearest(this.idx(bx, bz));
    if (s < 0 || e < 0)
      return Promise.resolve(this.keep({ ok: false, error: 'no open ground near ' + (s < 0 ? 'the start' : 'the end'), ms: +(performance.now() - t0).toFixed(2) }));
    Predator.R.heavyJobs.def('navPath');
    const ver = Predator.R.heavyJobs.navShare(this), tag = opt.tag ? 'navPath:' + opt.tag : undefined;
    if (tag)
      Predator.R.heavyJobs.count('navPath', 'cancelled', 0).cancelled += Predator.R.workers.cancelTag(tag) - 1;
    const job = Predator.R.workers.run('navPath', { ver, s, e, climb: P.navClimb ?? .6, heur: P.navHeur ?? 1, road: P.navRoad ?? .6, smooth: P.navSmooth !== false }, { pri: opt.pri ?? 0, tag, deadline: opt.deadline ?? (P.jobNavDeadline ?? 50) }), m0 = performance.now() - t0;
    return job.then(r => {
      const t1 = performance.now();
      let out;
      if (!r.found)
        out = { ok: false, error: 'no way through (water, steep ground or blocked)', searched: r.searched };
      else {
        const cells = Array.from(r.cells), hg = this.g.hgt;
        const pts = cells.map((q, k) => {
          let x = (q % n + .5) * cs - Hh, z = (((q / n) | 0) + .5) * cs - Hh;
          if (k === 0) {
            x = ax;
            z = az;
          }
          if (k === cells.length - 1 && q === this.idx(bx, bz)) {
            x = bx;
            z = bz;
          }
          return [+x.toFixed(2), +this.R.terrain.heightAt(x, z).toFixed(2), +z.toFixed(2)];
        });
        if (s !== this.idx(ax, az))
          pts[0] = [(s % n + .5) * cs - Hh, hg[s], ((s / n) | 0) * cs + cs * .5 - Hh].map(v => +v.toFixed(2));
        let len = 0;
        for (let k = 1; k < pts.length; k++)
          len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][2] - pts[k - 1][2]);
        out = { ok: true, points: pts, length: +len.toFixed(1), cost: +r.cost.toFixed(1), rawCells: r.raw, searched: r.searched };
      }
      out.workerMs = +job.info.ms.toFixed(2);
      out.waitMs = +(job.info.waited || 0).toFixed(2);
      out.where = 'worker';
      out.ms = out.workerMs;
      out.wallMs = +(performance.now() - t0).toFixed(2);
      this.keep(out); /* ms: the search itself, as navPath reports it; wallMs: from asking to the answer */
      out.mainMs = +(m0 + performance.now() - t1).toFixed(2);
      Predator.R.heavyJobs.count('navPath', 'worker', out.mainMs, job.info.ms);
      return out;
    }, err => {
      if (err && err.cancelled === 'cancelled')
        return { ok: false, cancelled: true, error: 'replaced by a newer query' };
      return main('fallback', err && err.cancelled ? 'waited past the deadline' : 'worker failed: ' + (err && err.message));
    });
  };
  if (typeof GameEngine !== 'undefined')
    Predator.hook('navPathAsync', function (ax, az, bx, bz, opt) {
      return Predator.R.nav.pathAsync(ax, az, bx, bz, opt);
    }, 'heavyJobs');
  /* the full build: the ground loop on a worker, the obstacles stamped here when it lands */
  NP.buildAll = function (P) {
    const n = Math.round(+P.navRes || 256), H = this.R.terrain.heights, strm = Predator.R.worldStream && Predator.R.worldStream.on;
    if (this.navJob) {
      Predator.R.workers.cancel(this.navJob.id);
      this.navJob = null;
      Predator.R.heavyJobs.count('navBuild', 'cancelled', 0);
    }
    if (!Predator.R.heavyJobs.on('jobNavBuild', P) || !H || (n !== GE_N && strm)) {
      const t = performance.now();
      buildAll.call(this, P);
      Predator.R.heavyJobs.count('navBuild', Predator.R.heavyJobs.on('jobNavBuild', P) ? 'fallback' : 'main', performance.now() - t);
      return;
    }
    if (Predator.R.heavyJobs.busy(P)) {
      const t = performance.now();
      buildAll.call(this, P);
      Predator.R.heavyJobs.count('navBuild', 'fallback', performance.now() - t);
      return;
    }
    const t0 = performance.now(), S = this.R.terrain.size, tile = new Float64Array(256);
    for (let b = 0; b < 16; b++)
      this.bandSums(b, tile);
    this.queue.length = 0;
    Predator.R.heavyJobs.def('navBuild');
    const job = Predator.R.workers.run('navBuild', { n, N: GE_N, S, HW: H, ID: Predator.R.terrain.ID, WD: Predator.R.water.WD, OC: Predator.R.terrain.OC, RM: Predator.R.roads.RM, sea: !!this.R.water.seaBase, maxSlope: P.navMaxSlope ?? 38, slopeCost: P.navSlopeCost ?? 3, road: P.navRoad ?? .6, swim: P.navWater === 'Swim (costly)' }, { pri: 1.5, tag: 'nav.build' });
    const J = this.navJob = { id: job.id, tile, sig: this.sig }, m0 = performance.now() - t0;
    job.then(r => {
      if (this.navJob !== J)
        return;
      this.navJob = null;
      const t1 = performance.now();
      if (this.dynClear)
        this.dynClear();
      if (!this.g || this.g.n !== n)
        this.g = this.alloc(n);
      else
        this.g.cs = S / n;
      const g = this.g;
      g.type.set(r.type);
      g.cost.set(r.cost);
      g.hgt.set(r.hgt);
      g.gnd.set(r.gnd);
      const tO = performance.now();
      this.obstacles(P, 0, 0, n - 1, n - 1);
      this.stat.obstacleMs = +(performance.now() - tO).toFixed(1);
      this.tileSum = J.tile;
      this.nFull++;
      this.stat.buildMs = +job.info.ms.toFixed(1);
      this.counts();
      this.dbg.dirty = true;
      this.last = null;
      const mm = m0 + performance.now() - t1;
      this.stat.buildMainMs = +mm.toFixed(1);
      Predator.R.heavyJobs.count('navBuild', 'worker', mm, job.info.ms);
    }, e => {
      if (this.navJob !== J)
        return;
      this.navJob = null;
      if (e && e.cancelled === 'cancelled')
        return;
      const t = performance.now();
      buildAll.call(this, geJobP());
      Predator.R.heavyJobs.count('navBuild', 'fallback', performance.now() - t);
    });
  };
  /* while the grid is being built on a worker: the old grid keeps serving; a newer change starts the build again; boxes that change meanwhile wait in the queue */
  NP.update = function (dt, P) {
    if (!this.navJob)
      return update.call(this, dt, P);
    if (P.nav === false || !this.R.terrain.heights)
      return;
    const sig = this.signature(P);
    if (sig !== this.sig) {
      this.sig = sig;
      this.buildAll(P);
      return;
    }
    if (this.walk && this.g)
      this.follow(P);
  };
  /* a walked path blocked by a moving obstacle is searched again on a worker */
  if (typeof NavDynamicSystem !== 'undefined') {
    const rp = NavDynamicSystem.prototype.replan;
    NavDynamicSystem.prototype.replan = function (P) {
      const N = this.N;
      if (!Predator.R.heavyJobs.on('jobNavPath', P))
        return rp.call(this, P);
      if (this.rpBusy)
        return;
      const W = N.walk, S = this;
      N.path = function (ax, az, bx, bz) {
        S.rpBusy = true;
        N.pathAsync(ax, az, bx, bz, { tag: 'replan' }).then(p => {
          S.rpBusy = false;
          if (p.ok && N.walk === W) {
            W.pts = p.points;
            W.i = 1;
            S.stat.replans++;
          }
        }, () => {
          S.rpBusy = false;
        });
        return { ok: false };
      };
      try {
        rp.call(this, P);
      }
      finally {
        delete N.path;
      }
    };
  }
}
/* ================= light probes: the shape bake ================= */
if (typeof LightProbeSystem !== 'undefined') {
  const LP = LightProbeSystem.prototype, geo = LP.geometry;
  HeavyJobSystem.prototype.probeMain = geo;
  LP.geometry = function (budget, P) {
    const J = this.gjob;
    if (!J)
      return geo.call(this, budget, P);
    if (J.w === undefined) {
      J.w = false;
      if (J.q === 0 && Predator.R.heavyJobs.on('jobProbes', P)) {
        if (Predator.R.heavyJobs.busy(P))
          Predator.R.heavyJobs.count('probes', 'fallback', 0);
        else {
          const t0 = performance.now(), S = this, NX = this.NX, NL = GE_LP_OFF.length, D = this.D;
          Predator.R.workers.cancelTag('probes.shape');
          const jobs = Predator.R.heavyJobs.probeSend(this, J, P);
          J.w = 'sent';
          J.left = jobs.length;
          J.wms = 0;
          J.mm = performance.now() - t0;
          for (const job of jobs)
            job.then(r => {
              if (S.gjob !== J || J.w !== 'sent')
                return;
              const t1 = performance.now();
              Predator.R.heavyJobs.probeApply(r, S.hit, S.vis, NX, NL, D);
              J.rays += r.rays;
              J.wms += job.info.ms;
              J.mm += performance.now() - t1;
              if (--J.left === 0)
                J.w = 'done';
            }, e => {
              if (S.gjob !== J || J.w !== 'sent' || (e && e.cancelled === 'cancelled'))
                return;
              Predator.R.workers.cancelTag('probes.shape');
              J.w = false;
              J.q = 0;
              J.failed = String(e && e.message || e);
              Predator.R.heavyJobs.count('probes', 'fallback', 0);
            });
        }
      }
      else if (J.q === 0)
        Predator.R.heavyJobs.count('probes', 'main', 0);
    }
    if (J.w === 'sent') {
      J.frames++; /* a change of the land while it bakes: stop, and bake again from the newest land (a full bake stays a full bake) */
      if (this.pend && performance.now() >= this.settle) {
        Predator.R.workers.cancelTag('probes.shape');
        Predator.R.heavyJobs.count('probes', 'cancelled', J.mm);
        if (!J.bx)
          this.pend = 'all';
        else if (this.pend !== 'all') {
          const m = 60, b = [J.bx[0] + m, J.bx[1] + m, J.bx[2] - m, J.bx[3] - m], p = this.pend;
          this.pend = [Math.min(p[0], b[0]), Math.min(p[1], b[1]), Math.max(p[2], b[2]), Math.max(p[3], b[3])];
        }
        this.gjob = null;
      }
      return false;
    }
    if (J.w === 'done') {
      J.w = false;
      J.q = this.NX * this.NX;
      J.ms = J.wms;
      const t1 = performance.now(), r = geo.call(this, budget, P);
      this.stat.geoWhere = 'worker threads';
      Predator.R.heavyJobs.count('probes', 'worker', J.mm + performance.now() - t1, J.wms);
      return r;
    }
    const t1 = performance.now(), r = geo.call(this, budget, P);
    (Predator.R.heavyJobs.st.probes || Predator.R.heavyJobs.count('probes', 'main', 0)).mainMs += performance.now() - t1;
    if (r)
      this.stat.geoWhere = 'main thread';
    return r;
  };
}
/* ================= horizon map ================= */
if (typeof HorizonShadowSystem !== 'undefined') {
  const HZ = HorizonShadowSystem.prototype, bake = HZ.bake;
  HeavyJobSystem.prototype.hzMain = bake;
  HZ.bake = function (box, budget = 1e9) {
    const P = geJobP(), H = this.R.terrain.heights;
    let J = this.job;
    if (!J) {
      if (!H || !Predator.R.heavyJobs.on('jobHorizon', P)) {
        const t1 = performance.now(), r = bake.call(this, box, budget);
        Predator.R.heavyJobs.count('horizon', 'main', performance.now() - t1);
        return r;
      }
      if (Predator.R.heavyJobs.busy(P)) {
        const t1 = performance.now(), r = bake.call(this, box, budget);
        Predator.R.heavyJobs.count('horizon', 'fallback', performance.now() - t1);
        return r;
      }
      const t0 = performance.now(), S = this, N = GE_N;
      Predator.R.workers.cancelTag('horizon');
      J = this.job = Predator.R.heavyJobs.hzStart(this, box);
      const jobs = Predator.R.heavyJobs.hzSend(this, J, H);
      J.w = 'sent';
      J.left = jobs.length;
      J.mm = performance.now() - t0;
      for (const job of jobs)
        job.then(r => {
          if (S.job !== J || J.w !== 'sent')
            return;
          const t1 = performance.now();
          Predator.R.heavyJobs.hzApply(r, S.data, J, N);
          J.ms += job.info.ms;
          J.mm += performance.now() - t1;
          if (--J.left === 0)
            J.w = 'done';
        }, e => {
          if (S.job !== J || J.w !== 'sent' || (e && e.cancelled === 'cancelled'))
            return;
          Predator.R.workers.cancelTag('horizon');
          J.w = false;
          J.row = 0;
          J.cnt = 0;
          J.rj0 = N;
          J.rj1 = -1;
          J.ms = 0;
          Predator.R.heavyJobs.count('horizon', 'fallback', 0);
        });
      return false;
    }
    if (J.w === 'sent') {
      J.frames++;
      if (this.pend && performance.now() >= this.settle) {
        Predator.R.workers.cancelTag('horizon');
        Predator.R.heavyJobs.count('horizon', 'cancelled', J.mm);
        const b = J.box, p = this.pend;
        if (!b)
          this.pend = 'all';
        else if (p !== 'all')
          this.pend = [Math.min(p[0], b[0]), Math.min(p[1], b[1]), Math.max(p[2], b[2]), Math.max(p[3], b[3])];
        this.job = null;
      }
      return false;
    }
    if (J.w === 'done') {
      J.w = false;
      J.row = GE_HZ_DIRS * GE_N;
      const wms = J.ms, t1 = performance.now(), r = bake.call(this, null, budget);
      this.stat.where = 'worker threads';
      Predator.R.heavyJobs.count('horizon', 'worker', J.mm + performance.now() - t1, wms);
      return r;
    }
    const t1 = performance.now(), r = bake.call(this, box, budget);
    (Predator.R.heavyJobs.st.horizon || Predator.R.heavyJobs.count('horizon', 'main', 0)).mainMs += performance.now() - t1;
    return r;
  };
}
/* ================= rock shapes ================= */
if (typeof RockSystem !== 'undefined' && typeof ROCKGEN_MAKE !== 'undefined') {
  const RS = RockSystem.prototype, build = RS.build;
  RS.build = function (P) {
    const mix = GE_ROCK_MIX[P.rockMix] || GE_ROCK_MIX['Natural mix'], kinds = [...new Set(mix)], det = Math.round(P.rockDetail ?? 10), so = P.rockPlacement === 'Random' ? (this.reseed || 0) * 7919 : 0, seed = (P.rockSeed ?? 1) * 131 + so, vsig = [seed, det, P.rockMix].join('|');
    if (this.vsig === vsig && this.variants)
      return build.call(this, P); /* the shapes are there: place the rocks */
    if (!Predator.R.heavyJobs.on('jobRocks', P)) {
      build.call(this, P);
      Predator.R.heavyJobs.count('rocks', 'main', this.stat.genMs || 0);
      return;
    }
    if (this.shapeMain === vsig) {
      this.shapeMain = null;
      build.call(this, P);
      Predator.R.heavyJobs.count('rocks', 'fallback', this.stat.genMs || 0);
      return;
    } /* the worker failed on these shapes: made here, as before */
    if (this.shapeJob && this.shapeJob.vsig === vsig)
      return; /* these shapes are on their way */
    if (Predator.R.heavyJobs.busy(P) && !this.shapeJob) {
      build.call(this, P);
      Predator.R.heavyJobs.count('rocks', 'fallback', this.stat.genMs || 0);
      return;
    }
    const t0 = performance.now(), S = this;
    if (this.shapeJob) {
      Predator.R.workers.cancelTag('rocks.shapes');
      Predator.R.heavyJobs.count('rocks', 'cancelled', 0);
    }
    Predator.R.heavyJobs.def('rockShape');
    const J = this.shapeJob = { vsig }, list = [], at = [];
    for (const k of kinds) {
      const T = RockGen.TYPES.find(t => t.id === k);
      if (!T)
        continue;
      for (let v = 0; v < 2; v++) {
        list.push({ ...T.shape, form: T.form, size: 1, seed: seed + v * 977 + k.length * 31, detail: k === 'pebble' || k === 'smooth' ? Math.max(4, Math.round(det * .5)) : det, curve: 1, gemcut: 'brilliant' });
        at.push(k);
      }
    }
    if (!list.length) {
      this.shapeJob = null;
      return build.call(this, P);
    }
    const job = Predator.R.workers.run('rockShape', { list }, { pri: 2, tag: 'rocks.shapes' }), mm = performance.now() - t0; /* every shape of the mix in one job (a tenth of a second or two) */
    job.then(res => {
      if (S.shapeJob !== J)
        return;
      const t1 = performance.now(), variants = {};
      res.forEach((g, i) => {
        let hr = 0;
        for (let q = 0; q < g.position.length; q += 3)
          hr = Math.max(hr, Math.hypot(g.position[q], g.position[q + 2]));
        g.hr = hr;
        (variants[at[i]] || (variants[at[i]] = [])).push(g);
      });
      S.shapeJob = null;
      if (S.vm) {
        for (const m in S.vm)
          for (const x of S.vm[m])
            S.free(x);
        S.vm = null;
      }
      S.variants = variants;
      S.vsig = vsig;
      S.sig = '';
      Predator.R.heavyJobs.count('rocks', 'worker', mm + performance.now() - t1, job.info.ms);
    }, e => {
      if (S.shapeJob !== J || (e && e.cancelled === 'cancelled'))
        return;
      S.shapeJob = null;
      S.sig = '';
      S.shapeMain = vsig;
    });
  };
}
/* ================= trees ================= */
if (typeof VegetationSystem !== 'undefined' && typeof DP_MAKE !== 'undefined') {
  const VS = VegetationSystem.prototype, plan = VS.vegPlan, grow = VS.vegGrow;
  /* the tree itself comes from the worker (pre) or is grown here; either way the ms spent in generateTree on the main thread are what is counted */
  VS.vegGrow = function (va, kind, name, seed, lod, v, V) {
    if (this.treeDry) {
      this.treeDry.push(kind === 'tree' ? { name, seed, lod } : null);
      return;
    }
    if (kind !== 'tree')
      return grow.apply(this, arguments);
    const pre = this.treePre, T = DP.tree, real = T.generateTree;
    let n = 0, ms = 0;
    T.generateTree = function (p, l) {
      n++;
      const t = performance.now();
      try {
        return pre && n === 1 && pre.near ? pre.near : pre && n === 2 && pre.far ? pre.far : real.apply(this, arguments);
      }
      finally {
        ms += performance.now() - t;
      }
    };
    try {
      return grow.apply(this, arguments);
    }
    finally {
      T.generateTree = real;
      Predator.R.heavyJobs.count('trees', pre ? 'worker' : Predator.R.heavyJobs.on('jobTrees') ? 'fallback' : 'main', ms, pre ? pre.wms : 0);
    }
  };
  VS.vegPlan = function (P) {
    plan.call(this, P);
    const Q = Predator.R.vegetation.veg.queue, S = this;
    if (Predator.R.workers)
      Predator.R.workers.cancelTag('trees');
    if (!Predator.R.heavyJobs.on('jobTrees', P) || !Q || !Q.length)
      return;
    Predator.R.heavyJobs.def('dpTree');
    this.treeDry = [];
    try {
      for (const f of Q)
        f();
    }
    finally {
      var A = this.treeDry;
      this.treeDry = null;
    }
    if (A.length !== Q.length)
      return;
    const TP = DP.tree.TREE_PRESETS, bark = P.barkTile ?? 4;
    Q.forEach((job, i) => {
      const a = A[i];
      if (!a)
        return;
      const p = { ...(TP[a.name] || TP['Broadleaf (oak)']), seed: a.seed, barkTexWorld: bark }, rec = { near: null, far: null, fail: false, wms: 0, t: performance.now(), left: a.lod >= 3 ? 1 : 2 };
      const send = (lod, key) => {
        const jb = Predator.R.workers.run('dpTree', { p, lod }, { pri: 2 + i * .001, tag: 'trees' });
        jb.then(r => {
          rec[key] = r;
          rec.wms += jb.info.ms;
          rec.left--;
        }, () => {
          rec.fail = true;
          rec.left--;
        });
      };
      send(a.lod, 'near');
      if (a.lod < 3)
        send(3, 'far');
      const gate = () => {
        if (rec.left > 0 && !rec.fail && performance.now() - rec.t < 60000) {
          S.R.vegetation.veg.queue.push(gate);
          return;
        } /* not back yet: the next plant in the queue grows meanwhile */
        S.treePre = rec.fail || rec.left > 0 ? null : rec;
        try {
          job();
        }
        finally {
          S.treePre = null;
        }
      };
      Q[i] = gate;
    });
  };
}
/* ================= the world cache's disk writes ================= */
if (typeof WorldCacheSystem !== 'undefined') {
  const WC = WorldCacheSystem.prototype, diskPut = WC.diskPut, chunkPut = WC.chunkPut;
  WC.diskPut = function (k, e) {
    const P = geJobP(), t0 = performance.now();
    if (!Predator.R.heavyJobs.on('jobCacheDisk', P) || Predator.R.heavyJobs.wcBroken) {
      diskPut.call(this, k, e);
      Predator.R.heavyJobs.count('cacheDisk', Predator.R.heavyJobs.wcBroken ? 'fallback' : 'main', performance.now() - t0);
      return;
    }
    Predator.R.heavyJobs.def('wcPut');
    if (Predator.R.workers.cancelTag('wc:' + k))
      Predator.R.heavyJobs.count('cacheDisk', 'cancelled', 0);
    const job = Predator.R.workers.run('wcPut', { db: GE_WC_DB, index: '_index', max: GE_WC_DISK_MAX, key: k, value: { E: e.E, rel: e.rel, ms: e.ms, bake: e.bake } }, { pri: 3, tag: 'wc:' + k });
    const mm = performance.now() - t0;
    job.then(() => {
      this.disk.writes++;
      Predator.R.heavyJobs.count('cacheDisk', 'worker', mm, job.info.ms);
    }, err => {
      if (err && err.cancelled === 'cancelled')
        return;
      Predator.R.heavyJobs.wcBroken = String(err && err.message || err);
      const t1 = performance.now();
      diskPut.call(this, k, e);
      Predator.R.heavyJobs.count('cacheDisk', 'fallback', performance.now() - t1);
    });
  };
  if (chunkPut)
    WC.chunkPut = function (k, e, P) {
      if (!Predator.R.heavyJobs.on('jobCacheDisk', P) || Predator.R.heavyJobs.wcBroken || !this.on(P) || !this.diskOn(P))
        return chunkPut.call(this, k, e, P);
      const t0 = performance.now();
      chunkPut.call(this, k, e, { ...P, worldCache: GE_WC_MODES[1] }); /* the memory part, as before */
      Predator.R.heavyJobs.def('wcPut');
      Predator.R.workers.cancelTag('wc:' + k);
      const job = Predator.R.workers.run('wcPut', { db: GE_WC_DB, index: '_cindex', max: 64, key: k, value: e }, { pri: 3, tag: 'wc:' + k }), mm = performance.now() - t0;
      job.then(() => {
        Predator.R.heavyJobs.count('cacheDisk', 'worker', mm, job.info.ms);
      }, err => {
        if (err && err.cancelled === 'cancelled')
          return;
        Predator.R.heavyJobs.wcBroken = String(err && err.message || err);
        chunkPut.call(this, k, e, P);
        Predator.R.heavyJobs.count('cacheDisk', 'fallback', 0);
      });
    };
}
/* ================= streamed chunks: priority by distance, cancelled on leave (the hooks terrain/stream.js calls) ================= */
if (typeof WorldStreamSystem !== 'undefined') {
  const WS = WorldStreamSystem.prototype, clearAll = WS.clearAll, pri = (dx, dz) => 1 + Math.min(.95, Math.hypot(dx, dz) / 8);
  WS.jobQ = function (P, k, dx, dz) {
    if (P.jobStream === GE_JOB_STREAM[1])
      return null;
    const max = Math.max(1, Math.round(P.jobStreamMax ?? 4));
    if (this.flight.size < max) {
      (this.jobKeys || (this.jobKeys = new Set())).add(k);
      Predator.R.heavyJobs.count('chunks', 'worker', 0);
    }
    return { max, pri: pri(dx, dz), tag: 'stream:' + k };
  };
  WS.jobLeave = function (P, pcx, pcz, ring) {
    const K = this.jobKeys;
    if (!K || !K.size)
      return;
    for (const k of K) {
      if (!this.flight.has(k)) {
        K.delete(k);
        continue;
      }
      const c = k.split(','), cx = +c[0], cz = +c[1], d = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)), tag = 'stream:' + k, L = Predator.R.workers.match(tag);
      if (!L.length) {
        continue;
      }
      if (d > ring + 1 || !this.inGrid(cx, cz) || (d > ring && L[0].state === 'queued')) {
        Predator.R.workers.cancelTag(tag);
        this.flight.delete(k);
        K.delete(k);
        Predator.R.heavyJobs.count('chunks', 'cancelled', 0);
      }
      else
        Predator.R.workers.setPri(tag, pri(cx - pcx, cz - pcz));
    }
  };
  WS.clearAll = function () {
    if (this.jobKeys && this.jobKeys.size && Predator.R.workers) {
      Predator.R.workers.cancelTag('stream:*');
      this.jobKeys.clear();
    }
    return clearAll.apply(this, arguments);
  };
}
GameEngine.schema['Worker jobs'] = { jobNavPath: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Nav path queries (navPathAsync, re-plans of a walked path)' }, jobNavDeadline: [50, 0, 2000, 5, 'Nav path: ms a query may wait for a thread before the main thread does it'],
  jobNavBuild: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Nav grid build (the full build; local rebuilds stay on the main thread)' },
  jobProbes: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Light probes: the shape bake' }, jobHorizon: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Horizon map bake' },
  jobRocks: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Rock shapes (RockGen.generateRock)' }, jobTrees: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Trees and bushes (DynamicPlants generateTree)' },
  jobCacheDisk: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'World cache: writing to disk (IndexedDB)' },
  jobStream: { v: GE_JOB_STREAM[0], options: GE_JOB_STREAM, label: 'Streamed chunks: how their builds are queued' }, jobStreamMax: [4, 1, 12, 1, 'Streamed chunks: builds waiting or running at once (priority queue)'],
  jobWhenBusy: { v: GE_JOB_BUSY[0], options: GE_JOB_BUSY, label: 'When every thread is busy (nav grid, rock shapes, probe shapes, horizon map and the background jobs)' },
  jobStarveMs: [2000, 0, 20000, 100, 'Job ageing: a waiting job gains one priority level per this many ms (0 = strict priorities)'], jobAhead: [1, 0, 4, 1, 'Jobs posted ahead to each thread (it starts them without waiting for the main thread; 0 = one at a time)'],
  _note: 'The heavy jobs run on the worker pool by priority (interactive, near, normal, background), can be cancelled, and fall back to the main thread when no worker is free. Main thread (as before) runs each exactly as before v186. Commands: jobs, jobcheck, workers.' };
