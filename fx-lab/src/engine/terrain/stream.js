/* =====================================================================
   Predator Engine · terrain · world streaming (terrain/stream.js): class WorldStreamSystem (WorldStream). v181.
   Worlds bigger than one map. Setting "World size" (group World streaming): Single map (default: the world exactly as before, this system does nothing),
   3 x 3, 5 x 5 or 7 x 7 chunks, or Endless. The centre chunk is today's map, built and drawn by every system as before; the chunks round it come from the
   chunk generator (worldgen/stream_gen.js): deterministic from the seed and the chunk's coordinates, on the centre map's own grid, continuous across
   borders (the same height function everywhere) and eased into the centre map's own border, so nothing steps or cracks where two chunks meet.
   Each frame (one update step): the chunks within "Chunks loaded round the player" of the player's chunk (the camera's when there is no player) are asked
   for, nearest first; each is taken from the world cache (worldgen/world_cache.js, chunk part: memory, and disk when the cache is Memory + disk) or built
   on a worker thread (job 'streamChunk'), at most two at a time; a finished chunk is put on the GPU at most one a frame, so loading never stalls a frame
   for long. Chunks more than one ring past that are unloaded (their GPU data freed; the built data stays in the cache, so walking back is quick).
   Height everywhere: GameEngine.hAt reads the loaded chunk under a point outside the centre map (or works the height out from the generator if that chunk
   has not loaded yet), so the physics, the cameras, the player, shots, footsteps and anything else that asks hAt get the right ground on every chunk.
   Rocks on the chunks collide (each chunk keeps its own 24 m collision grid; one of GE_COLLIDERS). The player and the fly camera may go as far as the world reaches.
   Drawing (terrain/stream_render.js): the chunks' ground, their rocks and their trees and bushes, in the world pass and in the sun's shadow cascades.
   Precision: the engine is a chart of a planet centred on the island (positions are absolute, the planet bends what is far off), so Endless has a
   radius limit (setting; the default keeps positions within 16 km, where 32-bit floats still hold millimetres). See the Report for what stays centre-only.
   Commands: stream (report), streamseams (checks every shared border), streamgo cx cz (puts the player or the camera in a chunk). GE.stream(), GE.streamSeams().
   ===================================================================== */
const GE_STREAM_GRIDS = ['Single map (as before)', '3 x 3 chunks', '5 x 5 chunks', '7 x 7 chunks', 'Endless (ring round the player)'], GE_STREAM_GENV = 1;
/* the systems that read the map and only know the centre chunk (listed in the Report) */
const GE_STREAM_CENTRE_ONLY = ['water simulation (lakes, rivers, falls, swash; the open sea past the map is the planet\'s sea)', 'erosion and relief bake', 'climate and biome maps (chunks take the centre\'s commonest ground per height band)',
  'roads and bridges', 'nav grid', 'props and the props map', 'ground plants (grass, flowers) and sea plants', 'ground state (wetness, snow)', 'holes and caves', 'destructible ground and terrain editing', 'light map, horizon map, probes', 'footprints', 'groundcover culling buckets'];
class WorldStreamSystem extends PESystem {
  static key = 'worldStream';
  static needs = ['terrain', 'water'];
  constructor() {
    super('terrain.stream', { label: 'World streaming: terrain chunks load and unload round the player', file: 'terrain/stream.js, terrain/stream_render.js, worldgen/stream_gen.js', groups: ['World streaming'] });
    this.on = false;
    this.chunks = new Map();
    this.data = new Map();
    this.flight = new Map();
    this.ready = [];
    this.sig = '';
    this.eSig = '';
    this.eT = 0;
    this.hx = 0;
    this.half = 0;
    this.pc = [0, 0];
    this.colN = 0;
    this.rockList = [];
    this.st = { loads: 0, unloads: 0, gen: [], up: [], upMax: 0, hits: 0, misses: 0, disk: 0, sync: 0, hitch: 0, frameMax: 0, errors: 0, lastErr: '' };
    this.dirtySet = true;
    this.diskTried = new Set();
    this.slice = null;
  }
  isOn(P) {
    return GE_STREAM_GRIDS.indexOf(P.worldGrid) > 0;
  }
  init(R) {
    this.R = R;
    const S = this, G = this.G = R.engine;
    if (typeof Workers !== 'undefined')
      Workers.define('streamChunk', GE_STREAM_GEN.toString());
    /* heights outside the centre map come from the chunks */
    const gen = G.generate;
    G.generate = function (P) {
      const r = gen.apply(this, arguments);
      S.wP = { world: P.world, seed: P.seed, oceanDepth: P.oceanDepth, baseWater: !!this.baseWater };
      return r;
    }; /* the world the centre map was built from */
    const base = GameEngine.hAt;
    GameEngine.hAt = function (x, z) {
      if (S.on) {
        const e = S.hx;
        if (x < -e || x > e || z < -e || z > e)
          return S.hAt(x, z);
      }
      return base.call(this, x, z);
    };
    if (typeof GE_COLLIDERS !== 'undefined')
      GE_COLLIDERS.push(() => S.on ? S : null);
    Predator.step(this.name, 'chunks loaded and unloaded round the player', (dt, t, P) => S.update(dt, P), 66);
    GameEngine.passStream = function (X) {
      S.draw(X);
    };
    Predator.pass({ fn: 'passStream', sys: this.name, label: 'streamed chunks (ground, rocks, trees)', reads: 'P geoOn fin U VP eye g stride', makes: '', at: 100.5 });
    const prev = G.propsDraw;
    G.propsDraw = function (P, U, depth) {
      if (prev)
        prev.call(this, P, U, depth);
      if (depth)
        S.drawDepth(P, U);
    }; /* the sun's cascades call propsDraw for every caster set */
    R.commands.on('stream', () => this.report(), 'stream: world streaming: chunks loaded, in flight, load times, memory, cache');
    R.commands.on('streamseams', () => this.seams(), 'streamseams: compare the heights on every border two loaded chunks (or a chunk and the centre map) share');
    R.commands.on('streamgo', (cx, cz) => this.go(+cx || 0, +cz || 0), 'streamgo cx cz: put the player (or the camera) in the middle of chunk cx, cz');
    if (typeof GE !== 'undefined') {
      GE.stream = () => this.report();
      GE.streamSeams = () => this.seams();
      GE.streamGo = (a, b) => this.go(a, b);
    }
  }
  /* ---------- the chunk lattice ---------- */
  b(k) {
    return k >= 1 ? k * GE_N - 1 : k * GE_N;
  }
  n(k) {
    return k === 0 ? GE_N - 1 : GE_N;
  }
  kOfCell(g) {
    const N = GE_N;
    return g >= N - 1 ? Math.floor((g + 1) / N) : g < 0 ? Math.floor(g / N) : 0;
  } /* the chunk a cell (g .. g+1) belongs to */
  kOf(x) {
    return this.kOfCell(Math.floor((x / this.R.terrain.size + .5) * GE_N - .5));
  }
  inGrid(cx, cz) {
    return Math.max(Math.abs(cx), Math.abs(cz)) <= this.half;
  }
  key(cx, cz) {
    return cx + ',' + cz;
  }
  /* the height at x, z outside the centre map: the loaded chunk under it, bilinear (as the mesh), or the generator's own numbers */
  hAt(x, z) {
    const N = GE_N, S = this.R.terrain.size, u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5, gi = Math.floor(u), gj = Math.floor(v), fx = u - gi, fz = v - gj, cx = this.kOfCell(gi), cz = this.kOfCell(gj);
    const c = this.chunks.get(this.key(cx, cz));
    let a, b, d, e;
    if (c && c.H) {
      const W = c.nx + 3, i = gi - this.b(cx) + 1, j = gj - this.b(cz) + 1, o = j * W + i, H = c.H;
      a = H[o];
      b = H[o + 1];
      d = H[o + W];
      e = H[o + W + 1];
    }
    else {
      const B = this.genBase();
      a = GE_STREAM_GEN.F(B, gi, gj);
      b = GE_STREAM_GEN.F(B, gi + 1, gj);
      d = GE_STREAM_GEN.F(B, gi, gj + 1);
      e = GE_STREAM_GEN.F(B, gi + 1, gj + 1);
      this.st.sync++;
    }
    return a + (b - a) * fx + (d - a) * fz + (a - b - d + e) * fx * fz;
  }
  /* ---------- what the generator needs ---------- */
  edges() {
    const N = GE_N, H = this.R.terrain.heights, row = j => H.slice(j * N, j * N + N), col = i => {
      const o = new Float32Array(N);
      for (let j = 0; j < N; j++)
        o[j] = H[j * N + i];
      return o;
    };
    return { t0: row(0), t1: row(1), b0: row(N - 1), b1: row(N - 2), l0: col(0), l1: col(1), r0: col(N - 1), r1: col(N - 2) };
  }
  genBase() {
    if (!this.base) {
      const P = this.WP || this.P;
      this.base = { N: GE_N, S: this.R.terrain.size, seed: P.seed | 0, st: geStreamStyle(P), E: this.E };
    }
    return this.base;
  }
  rules(P) {
    if (P.rocks === false || typeof GE_ROCK_MIX === 'undefined')
      return [];
    const mix = GE_ROCK_MIX[P.rockMix] || GE_ROCK_MIX['Natural mix'];
    return [...new Set(mix)].filter(k => GE_ROCK_RULE[k]).map(k => {
      const r = GE_ROCK_RULE[k];
      return { k, h0: r.h[0], h1: r.h[1], s0: r.s[0], s1: r.s[1], w: r.w, n: mix.filter(m => m === k).length, sz0: r.sz[0], sz1: r.sz[1] };
    });
  }
  job(cx, cz) {
    const P = this.P, B = this.genBase();
    return { ...B, E: Math.max(Math.abs(cx), Math.abs(cz)) <= 1 ? this.E : null, cx, cz, plants: (P.plants === false ? 0 : (P.streamPlants ?? 1) * (P.plantDensity ?? 1)), rocks: (P.rocks === false ? 0 : (P.streamRocks ?? 1) * (P.rockAmount ?? 1)), rules: this.rulesNow, hmax: this.hmax, rockSeed: P.rockSeed ?? 1 };
  }
  ckey(cx, cz) {
    return 'sc|' + GE_STREAM_GENV + '|' + this.sig + '|' + (Math.max(Math.abs(cx), Math.abs(cz)) <= 1 ? this.eSig : '-') + '|' + cx + ',' + cz;
  }
  /* ---------- each frame ---------- */
  update(dt, P) {
    const G = this.G, t0 = performance.now();
    this.P = P;
    const gi = GE_STREAM_GRIDS.indexOf(P.worldGrid);
    if (gi <= 0 || !this.R.terrain.heights) {
      if (this.on)
        this.clearAll();
      this.on = false;
      G.streamLim = 0;
      return;
    }
    if (G.genJob)
      return; /* a world is being built: keep what is loaded until it is done */
    /* the world the centre map was built from (a world, seed or depth set but not built yet does not count until it is) */
    if (!this.wP)
      this.wP = { world: P.world, seed: P.seed, oceanDepth: P.oceanDepth, baseWater: !!this.R.water.seaBase };
    const WP = this.WP = { ...P, ...this.wP };
    const sig = [WP.seed, WP.world, this.R.terrain.size, WP.oceanDepth, WP.baseWater ? 1 : 0, P.beachH, P.snowH, P.plants === false ? 0 : (P.streamPlants ?? 1) * (P.plantDensity ?? 1), P.rocks === false ? 0 : (P.streamRocks ?? 1) * (P.rockAmount ?? 1), P.rockMix, P.rockSeed, G.genN].join('|');
    if (sig !== this.sig) {
      this.clearAll();
      this.sig = sig;
      this.base = null;
      this.eSig = '';
      this.mats(WP);
      this.rulesNow = this.rules(P);
      let hm = 1;
      for (let i = 0; i < this.R.terrain.heights.length; i++)
        if (this.R.terrain.heights[i] > hm)
          hm = this.R.terrain.heights[i];
      this.hmax = hm;
    }
    if (!this.eSig || this.R.core.time - this.eT > .5) {
      this.eT = this.R.core.time;
      const E = this.edges(), WC = typeof WorldCache !== 'undefined' ? WorldCache : null, h = WC ? ['t0', 'b0', 'l0', 'r0', 't1', 'b1', 'l1', 'r1'].map(k => WC.hash(E[k])).join('') : String(Math.random());
      if (h !== this.eSig) {
        if (this.eSig) {
          for (const [k, c] of this.chunks)
            if (Math.max(Math.abs(c.cx), Math.abs(c.cz)) <= 1) {
              this.free(c);
              this.chunks.delete(k);
              this.dirtySet = true;
            }
          this.ready = this.ready.filter(r => Math.max(Math.abs(r.cx), Math.abs(r.cz)) > 1);
        }
        this.eSig = h;
        this.E = E;
        this.base = null;
      }
    }
    const ph = this.st.ph || (this.st.ph = {}), mark = (k, t) => {
      const d = performance.now() - t;
      if (d > (ph[k] || 0))
        ph[k] = +d.toFixed(2);
      return performance.now();
    };
    let tp = mark('setup', t0);
    this.on = true;
    const S = this.R.terrain.size;
    this.hx = S / 2 - S / GE_N / 2;
    this.half = gi === 4 ? Math.max(2, Math.round(P.streamMaxR ?? 16)) : gi;
    G.streamLim = (this.half + .45);
    /* where the player is */
    const Y = G.ply, mi = GE_CAM.indexOf(P.camMode), f = Y && Y.on ? Y.pos : (mi === 0 ? [P.tx || 0, 0, P.tz || 0] : (G.eye || [0, 0, 0])), pcx = this.kOf(f[0]), pcz = this.kOf(f[2]);
    this.pc = [pcx, pcz];
    this.focus = f;
    const ring = Math.max(1, Math.round(P.streamRing ?? 1)), want = [];
    for (let dz = -ring; dz <= ring; dz++)
      for (let dx = -ring; dx <= ring; dx++) {
        const cx = pcx + dx, cz = pcz + dz;
        if ((cx || cz) && this.inGrid(cx, cz))
          want.push([cx, cz, dx * dx + dz * dz]);
      }
    want.sort((a, b) => a[2] - b[2]);
    /* unload what is well behind */
    for (const [k, c] of this.chunks)
      if (Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz)) > ring + 1 || !this.inGrid(c.cx, c.cz)) {
        this.free(c);
        this.chunks.delete(k);
        this.st.unloads++;
        this.dirtySet = true;
      }
    if (this.jobLeave)
      this.jobLeave(P, pcx, pcz, ring); /* v186: chunk builds the player left are cancelled, the rest re-prioritised (core/pe_heavy_jobs.js) */
    /* ask for what is missing: the cache first; then an idle worker thread (at most two chunks out at once); when every worker is busy with other jobs
       (or there are none), one chunk at a time is built here a few ms a frame (setting "main-thread budget"), so loading never stalls a frame */
    const W = typeof Workers !== 'undefined' && P.streamWorker !== false && Workers.ok() ? Workers : null, idle = () => W && (!W.ws.length || (W.ws.some(w => !w.busy) && !W.q.length));
    for (const [cx, cz] of want) {
      const k = this.key(cx, cz);
      if (this.chunks.has(k) || this.flight.has(k) || this.ready.some(r => r.k === k) || (this.slice && this.slice.k === k))
        continue;
      const ck = this.ckey(cx, cz), WC = typeof WorldCache !== 'undefined' ? WorldCache : null, hit = WC && WC.chunkGet ? WC.chunkGet(ck, P) : null;
      if (hit) {
        this.st.hits++;
        this.ready.push({ k, ck, cx, cz, res: hit, t: performance.now(), gen: 0, from: 'cache' });
        continue;
      }
      if (WC && WC.chunkDisk && WC.diskOn(P) && !this.diskTried.has(ck)) {
        this.diskTried.add(ck);
        this.flight.set(k, performance.now());
        WC.chunkDisk(ck, P).then(e => {
          this.flight.delete(k);
          if (e) {
            this.st.disk++;
            this.ready.push({ k, ck, cx, cz, res: e, t: performance.now(), gen: 0, from: 'disk' });
          }
        });
        continue;
      }
      const sg = this.sig, tq = performance.now();
      const jq = W && this.jobQ ? this.jobQ(P, k, cx - pcx, cz - pcz) : null; /* v186: the pool's priority queue: nearest first, cancelled on leave (core/pe_heavy_jobs.js); null = as before */
      if (jq ? this.flight.size < jq.max : (this.flight.size < 2 && idle())) {
        this.flight.set(k, tq);
        W.run('streamChunk', this.job(cx, cz), undefined, jq).then(res => {
          this.flight.delete(k);
          if (sg !== this.sig)
            return;
          this.st.misses++;
          this.ready.push({ k, ck, cx, cz, res, t: tq, gen: res.ms, from: 'worker' });
        }, e => {
          if (e && e.cancelled)
            return;
          this.flight.delete(k);
          this.st.errors++;
          this.st.lastErr = String(e && e.message || e);
        });
        continue;
      }
      if (jq)
        break; /* v186: the queue is full: the rest wait for a thread (no build on the main thread while there are workers) */
      if (!this.slice)
        this.slice = { k, ck, cx, cz, t: tq, ms: 0, it: GE_STREAM_GEN({ ...this.job(cx, cz), iter: true }), sig: sg };
      break;
    }
    tp = mark('ask', tp);
    /* the chunk being built here: a slice of it this frame */
    const L = this.slice;
    if (L) {
      if (L.sig !== this.sig)
        this.slice = null;
      else {
        const t1 = performance.now(), bud = Math.max(.5, P.streamBudget ?? 3);
        let r = L.it.next();
        while (!r.done && performance.now() - t1 < bud)
          r = L.it.next();
        L.ms += performance.now() - t1;
        if (r.done) {
          this.slice = null;
          this.st.misses++;
          this.st.slices = (this.st.slices || 0) + 1;
          r.value.ms = L.ms;
          this.ready.push({ k: L.k, ck: L.ck, cx: L.cx, cz: L.cz, res: r.value, t: L.t, gen: L.ms, from: 'main thread, ' + bud + ' ms a frame' });
        }
      }
    }
    tp = mark('slice', tp);
    /* one finished chunk onto the GPU this frame (the nearest first) */
    if (this.ready.length) {
      this.ready.sort((a, b) => ((a.cx - pcx) ** 2 + (a.cz - pcz) ** 2) - ((b.cx - pcx) ** 2 + (b.cz - pcz) ** 2));
      const r = this.ready.shift();
      if (this.inGrid(r.cx, r.cz) && Math.max(Math.abs(r.cx - pcx), Math.abs(r.cz - pcz)) <= ring + 1 && !this.chunks.has(r.k)) {
        const tu = performance.now();
        const c = this.load(r.res, P);
        this.chunks.set(r.k, c);
        c.from = r.from;
        if (r.from === 'worker' || r.from.startsWith('main thread')) {
          const WC = typeof WorldCache !== 'undefined' ? WorldCache : null;
          if (WC && WC.chunkPut)
            WC.chunkPut(r.ck, r.res, P);
        }
        const up = performance.now() - tu;
        c.upMs = up;
        c.genMs = r.gen;
        c.waitMs = tu - r.t;
        this.st.loads++;
        this.st.up.push(up);
        if (r.gen)
          this.st.gen.push(r.gen);
        if (this.st.up.length > 64)
          this.st.up.shift();
        if (this.st.gen.length > 64)
          this.st.gen.shift();
        this.st.upMax = Math.max(this.st.upMax, up);
        this.dirtySet = true;
      }
    }
    tp = mark('upload', tp);
    if (this.dirtySet) {
      this.dirtySet = false;
      this.rebuildSet(P);
    }
    tp = mark('rocks', tp);
    const ms = performance.now() - t0;
    this.st.frameMax = Math.max(this.st.frameMax, ms);
    if (ms > 8)
      this.st.hitch++;
  }
  /* a built chunk: its arrays kept for hAt and the instance lists, its heights on the GPU (stream_render.js) */
  load(res, P) {
    const c = { cx: res.cx, cz: res.cz, nx: res.nx, nz: res.nz, x0: res.x0, z0: res.z0, H: res.H, T: res.T, K: res.K, mn: res.mn, mx: res.mx };
    c.cell = this.R.terrain.size / GE_N;
    c.x1 = c.x0 + c.nx * c.cell;
    c.z1 = c.z0 + c.nz * c.cell;
    this.upload(c);
    return c;
  }
  clearAll() {
    for (const c of this.chunks.values())
      this.free(c);
    this.chunks.clear();
    this.ready = [];
    this.flight.clear();
    this.slice = null;
    this.dirtySet = true;
    this.colN = 0;
    this.rockList = [];
    this.instFree && this.instFree();
  }
  /* the rocks on the loaded chunks: the collision list (and the instance list, stream_render.js) */
  rebuildSet(P) {
    this.instRocks && this.instRocks(P);
    let n = 0;
    for (const c of this.chunks.values())
      n += c.rockN || 0;
    this.colN = n;
    this.rockList = null;
    this.plantsDirty = true;
  }
  /* one of GE_COLLIDERS: push a sphere out of the chunks' rocks (the same ellipsoid as the centre's rocks), through each chunk's own grid */
  collideSphere(x, y, z, rad, N) {
    if (!this.colN)
      return 0;
    let best = 0;
    const seen = this.seen || (this.seen = new Set());
    seen.clear();
    const ka = this.kOf(x - rad), kb = this.kOf(x + rad), za = this.kOf(z - rad), zb = this.kOf(z + rad);
    for (let cz = za; cz <= zb; cz++)
      for (let cx = ka; cx <= kb; cx++) {
        const c = this.chunks.get(this.key(cx, cz));
        if (!c || !c.rgrid)
          continue;
        for (let gz = Math.floor((z - rad) / 24); gz <= Math.floor((z + rad) / 24); gz++)
          for (let gx = Math.floor((x - rad) / 24); gx <= Math.floor((x + rad) / 24); gx++) {
            const L = c.rgrid.get(gx * 65536 + gz);
            if (!L)
              continue;
            for (const r of L) {
              if (seen.has(r))
                continue;
              seen.add(r);
              const ex = (x - r.x) / r.hr, ey = (y - r.cy) / r.vr, ez = (z - r.z) / r.hr, l = Math.hypot(ex, ey, ez) || 1e-6, d = (l - 1) * Math.min(r.hr, r.vr) - rad;
              if (d >= 0 || -d <= best)
                continue;
              let nx = ex / r.hr, ny = ey / r.vr, nz = ez / r.hr;
              const nl = Math.hypot(nx, ny, nz) || 1;
              best = -d;
              N[0] = nx / nl;
              N[1] = ny / nl;
              N[2] = nz / nl;
            }
          }
      }
    return best;
  }
  /* the centre map's commonest ground per height band, so the chunks wear the same ground as the island (sea bed, shore, low, high, steep) */
  mats(P) {
    const G = this.G, N = GE_N, ID = G.ID, H = this.R.terrain.heights, bh = P.beachH ?? 4.5, st = geStreamStyle(P), cell = this.R.terrain.size / N, cnt = [0, 1, 2, 3, 4].map(() => new Float32Array(GE_NL)), def = [7, 1, 2, st.kind === 'desert' ? 14 : 3, 4];
    if (ID && H)
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const c = j * N + i, m = ID[c];
          if (!m || m >= 19 && m <= 23)
            continue;
          const y = H[c], gx = (H[c + 1] - H[c - 1]) / (2 * cell), gz = (H[c + N] - H[c - N]) / (2 * cell), sl = 1 - 1 / Math.sqrt(1 + gx * gx + gz * gz);
          const bnd = sl > (P.rockSlope ?? .36) ? 4 : y < -.5 ? 0 : y < bh + 1 ? 1 : y < st.coniferH ? 2 : 3;
          cnt[bnd][m]++;
        }
    this.ids5 = cnt.map((a, q) => {
      let best = def[q], bv = 0;
      for (let m = 1; m < GE_NL; m++)
        if (a[m] > bv) {
          bv = a[m];
          best = m;
        }
      return bv > 20 ? best : def[q];
    });
  }
  /* ---------- tools for testing ---------- */
  go(cx, cz) {
    const G = this.G, P = state.game_engine.fx, N = GE_N, S = this.R.terrain.size, cell = S / N, b = this.b(cx), bz = this.b(cz), x = ((b + .5) / N - .5) * S + this.n(cx) * cell / 2, z = ((bz + .5) / N - .5) * S + this.n(cz) * cell / 2, y = this.R.terrain.heightAt(x, z);
    const Y = G.ply;
    if (Y && Y.on) {
      Y.pos = [x, Math.max(y, 0) + 1.5, z];
      Y.vel = [0, 0, 0];
    }
    else {
      P.tx = x;
      P.tz = z;
    }
    return { chunk: [cx, cz], at: [+x.toFixed(1), +y.toFixed(1), +z.toFixed(1)], player: !!(Y && Y.on) };
  }
  /* every border two loaded chunks share (and each chunk's border with the centre map): the largest difference in height */
  seams() {
    const out = { pairs: 0, samples: 0, maxDiff: 0, centreEdges: 0, centreMax: 0, worst: null }, N = GE_N, HW = this.R.terrain.heights;
    const at = (c, i, j) => c.H[(j + 1) * (c.nx + 3) + i + 1];
    for (const c of this.chunks.values()) {
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const o = this.chunks.get(this.key(c.cx + dx, c.cz + dz));
        if (!o)
          continue;
        out.pairs++;
        const n = dx ? c.nz : c.nx;
        for (let k = 0; k <= n; k++) {
          const a = dx ? at(c, c.nx, k) : at(c, k, c.nz), b = dx ? at(o, 0, k) : at(o, k, 0), d = Math.abs(a - b);
          out.samples++;
          if (d > out.maxDiff) {
            out.maxDiff = d;
            out.worst = [c.cx, c.cz, dx, dz, k];
          }
        }
      }
      /* against the centre map: the chunk's samples that lie on the centre's border */
      for (let j = 0; j <= c.nz; j++)
        for (let i = 0; i <= c.nx; i++) {
          const gi = this.b(c.cx) + i, gj = this.b(c.cz) + j;
          if (gi < 0 || gj < 0 || gi > N - 1 || gj > N - 1)
            continue;
          const d = Math.abs(at(c, i, j) - HW[gj * N + gi]);
          out.centreEdges++;
          out.centreMax = Math.max(out.centreMax, d);
        }
    }
    out.maxDiff = +out.maxDiff.toFixed(6);
    out.centreMax = +out.centreMax.toFixed(6);
    return out;
  }
  report() {
    const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : 0, s = this.st;
    let cpu = 0, gpu = 0, trees = 0, rocks = 0;
    for (const c of this.chunks.values()) {
      cpu += c.H.byteLength + c.T.byteLength + c.K.byteLength;
      gpu += c.H.byteLength;
      trees += c.T.length / 7;
      rocks += c.K.length / 8;
    }
    gpu += this.gpuInstBytes || 0;
    const WC = typeof WorldCache !== 'undefined' && WorldCache.chunkStat ? WorldCache.chunkStat() : null;
    return { on: this.on, grid: this.on ? state.game_engine.fx.worldGrid : GE_STREAM_GRIDS[0], playerChunk: this.pc, loaded: this.chunks.size, chunks: [...this.chunks.values()].map(c => ({ c: [c.cx, c.cz], from: c.from, genMs: Math.round(c.genMs || 0), uploadMs: +(c.upMs || 0).toFixed(2), waitMs: Math.round(c.waitMs || 0), lod: c.stride || 0 })),
      inFlight: this.flight.size, buildingHere: this.slice ? this.slice.k : null, slicedBuilds: s.slices || 0, waiting: this.ready.length, loads: s.loads, unloads: s.unloads, genMsAvg: avg(s.gen), uploadMsAvg: avg(s.up), uploadMsMax: +s.upMax.toFixed(2), stepMsMax: +s.frameMax.toFixed(2), stepPhasesMaxMs: s.ph, framesOver8ms: s.hitch, treeSortMsMax: +(s.plantMs || 0).toFixed(2), treeSortMsLast: +(s.plantLast || 0).toFixed(2),
      cache: { hits: s.hits, misses: s.misses, disk: s.disk, ...(WC || {}) }, syncHeights: s.sync, trees, rocks, rocksCollidable: this.colN, draws: this.draws || 0, tris: this.tris || 0, cpuMB: +(cpu / 1048576).toFixed(2), gpuMB: +(gpu / 1048576).toFixed(2), errors: s.errors, lastErr: s.lastErr || undefined,
      grounds: this.ids5 ? this.ids5.map(m => GE_MATS[m]) : null, centreOnly: GE_STREAM_CENTRE_ONLY };
  }
  line() {
    if (!this.on)
      return 'world streaming: off (single map, as before)';
    const r = this.report();
    return `world streaming (${r.grid}): player in chunk ${r.playerChunk.join(',')} · ${r.loaded} chunks loaded, ${r.inFlight} building, ${r.waiting} waiting · ${r.loads} loads, ${r.unloads} unloads · build ${r.genMsAvg} ms avg (worker), upload ${r.uploadMsAvg} ms avg / ${r.uploadMsMax} max · step max ${r.stepMsMax} ms, ${r.framesOver8ms} frames over 8 ms, tree sort max ${r.treeSortMsMax} ms · cache ${r.cache.hits} hits / ${r.cache.misses} built${r.cache.disk ? ' / ' + r.cache.disk + ' from disk' : ''} · ${r.trees} trees, ${r.rocks} rocks (${r.rocksCollidable} collide) · ${r.draws} draws · CPU ${r.cpuMB} MB, GPU ${r.gpuMB} MB${r.errors ? ' · errors ' + r.errors + ': ' + r.lastErr : ''} · centre chunk only: ${GE_STREAM_CENTRE_ONLY.map(s => s.split(' (')[0]).join(', ')}`;
  }
}
/* the world cache's chunk part: built chunks by key, the one used longest ago dropped first (setting "World streaming: chunks kept in the cache"); on disk too
   when the cache is Memory + disk (their own index, at most 64 there) */
Object.assign(WorldCacheSystem.prototype, {
  chunkGet(k, P) {
    if (!this.on(P))
      return null;
    const M = this.cmem || (this.cmem = new Map()), e = M.get(k);
    if (e) {
      M.delete(k);
      M.set(k, e);
      this.chits = (this.chits || 0) + 1;
    }
    return e || null;
  },
  chunkPut(k, e, P) {
    if (!this.on(P))
      return;
    const M = this.cmem || (this.cmem = new Map());
    M.delete(k);
    M.set(k, e);
    const n = Math.max(4, Math.round(P.streamCacheN ?? 40));
    while (M.size > n)
      M.delete(M.keys().next().value);
    if (this.diskOn(P))
      this.idb().then(db => {
        const tx = db.transaction('w', 'readwrite'), st = tx.objectStore('w'), ix = st.get('_cindex');
        ix.onsuccess = () => {
          const I = ix.result || {};
          I[k] = Date.now();
          const ks = Object.keys(I).sort((a, b) => I[a] - I[b]);
          while (ks.length > 64) {
            const o = ks.shift();
            delete I[o];
            st.delete(o);
          }
          st.put(e, k);
          st.put(I, '_cindex');
        };
      }).catch(() => { });
  },
  chunkDisk(k, P) {
    return this.idb().then(db => new Promise(ok => {
      const r = db.transaction('w').objectStore('w').get(k);
      r.onsuccess = () => ok(r.result && r.result.H ? r.result : null);
      r.onerror = () => ok(null);
    })).catch(() => null).then(e => {
      if (e) {
        const M = this.cmem || (this.cmem = new Map());
        M.set(k, e);
      }
      return e;
    });
  },
  chunkStat() {
    let b = 0;
    const M = this.cmem || new Map();
    for (const e of M.values())
      b += e.H.byteLength + e.T.byteLength + e.K.byteLength;
    return { chunksInCache: M.size, cacheMB: +(b / 1048576).toFixed(2) };
  }
});
GameEngine.schema['World streaming'] = { worldGrid: { v: GE_STREAM_GRIDS[0], options: GE_STREAM_GRIDS, label: 'World size: one map, or a grid of chunks (each the size of the map) streamed round the player' },
  streamRing: [1, 1, 3, 1, 'Chunks loaded round the player (1 = the 3 x 3 round it)'], streamMaxR: [16, 2, 40, 1, 'Endless: how many chunks out it may go (precision: keep within about 16 km)'],
  streamLod: [1, .25, 4, .05, 'Chunk ground detail distance (\u00d7)'], streamBlend: [90, 0, 400, 5, 'Ground colour eased from the centre map\'s border over (m)'], streamBlendIn: [24, 0, 64, 1, '... taking the colour this many cells inside the map\'s border'], streamPlants: [1, 0, 3, .05, 'Trees and bushes on the chunks (\u00d7)'], streamPlantFar: [1400, 200, 4000, 50, 'Trees on the chunks: drawn out to (m)'],
  streamRocks: [1, 0, 3, .05, 'Rocks on the chunks (\u00d7)'], streamWorker: { v: true, label: 'Build chunks on worker threads' }, streamCacheN: [40, 4, 200, 1, 'Chunks kept in the world cache (about 0.3 MB each)'], streamBudget: [3, .5, 12, .5, 'Main-thread budget when the workers are busy (ms a frame)'],
  _note: 'Single map keeps the world exactly as before. With a grid the centre chunk is the map; the chunks round it are generated from the seed (seamless, eased into the map\'s border), loaded round the player and unloaded behind. Report line: world streaming.' };
