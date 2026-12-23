/* =====================================================================
   Predator Engine · ground state (groundstate/gs_system.js, v181): class GroundStateSystem (GroundState). The ground remembers the weather.
   wetness map   one value per height-map cell over the whole island (GE_N squared, kept on the CPU, sent as a small texture a few times a second).
           Rain wets it (steep ground less), the swash keeps the beach face wet, spray from rough seas (run-up over 0.6 m) wets the band above it, waterfall
           spray wets the ground round each pool, splashes and boat hits wet a patch, melting snow wets what is under it; it dries over time, faster
           in sun and warmth (setting "Drying rate"). Ground, roads and rocks darken and turn glossy by it (GE_GS_* hooks in their shaders).
   snow          a material state on the same map: snow builds up during a snowfall (not on steep faces, not in water, less on warm ground; the climate
           map gives the warmth) and melts in sun, warmth and rain. It lies on top of the terrain's own snow (by height and temperature), which is
           unchanged. Footprints in it are deep (the footprint system asks printGround), as deep as the snow lies.
   stamp map     setting "Stamp map": Unified (default) makes the footprint map (decals/) the one height-stamp map for the ground round the player:
           footprints, landings and shot dents as before, plus rain droplets (small pits and wet specks on soft ground), spray specks, splash
           patches, and the small detail of craters (churned lumps and a scorch). Its b channel holds stamped wetness (below 0: scorch), dried by
           a small pass over the stamped area. "Footprints only (v84)" keeps the old footprint map exactly as it was.
   Cost: the map update touches only the land cells (the coast cells alone once the island is dry and bare), a few times a second; the shaders add one
   texture lookup and two value noises per pixel while the map holds anything outside the swash (which the terrain already shows wet).
   Not done: rain falls through trees and roofs (no shelter), regional weather is counted at half everywhere rather than under the clouds, puddles.
   Commands: groundstate, wetness [v], snowcover [m]. GE.groundState(). Off: no map, the shader parts are skipped (uGsOn 0).
   ===================================================================== */
const GE_GS_STAMP = ['Unified stamp map', 'Footprints only (v84)'];
class GroundStateSystem extends PESystem {
  static key = 'groundstate';
  static needs = ['terrain', 'water', 'events', 'frame', 'renderer', 'player'];
  static uses = ['commands', 'winter']; /* asked for when they are there */
  constructor() {
    super('groundstate', { label: 'Ground state: wetness, snow, one stamp map', file: 'groundstate/gs_system.js', groups: ['Ground state'] });
    this.W = null;
    this.SN = null;
    this.SL = null;
    this.buf = null;
    this.tex = null;
    this.gen = undefined;
    this.acc = 0;
    this.any = false;
    this.dirty = false;
    this.craters = [];
    this.splash = [];
    this.pend = null;
    this.drop = 0;
    this.prog = null;
    this.dryT = 0;
    this.win = null;
    this.mats = new Map();
    this.st = { ticks: 0, simMs: 0, upMs: 0, lastMs: 0, maxMs: 0, frames: 0, drops: 0, spray: 0, chunks: 0, dries: 0, splashes: 0, maxWet: 0, maxSnow: 0 };
  }
  isOn(P) {
    return P.groundState !== false;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    Predator.uniforms(this.name, 3, X => this.uniforms(X.P));
    Predator.step(this.name, 'ground state: wetness, snow (a few times a second)', function (dt, t, P) {
      S.tick(dt, P);
    }, 46);
    R.commands.on('groundstate', () => this.report(), 'groundstate: wetness and snow on the ground, the stamp map, what it costs');
    R.commands.on('wetness', v => this.fill(v == null || v === '' ? 1 : +v, null), 'wetness [v]: set the whole island this wet now (0 dry .. 1 soaked)');
    R.commands.on('snowcover', m => this.fill(null, m == null || m === '' ? .15 : +m), 'snowcover [m]: lay this much snow (metres) on the island now');
    R.commands.on('gsadvance', v => this.advance(v == null || v === '' ? 30 : +v), 'gsadvance [s]: run the wetness and snow map that many seconds ahead now, in the current weather (for tests and repeatable shots)');
    GE.groundState = () => this.report();
    GE.groundAdvance = s => this.advance(s);
    const E = this.R.events;
    if (E) {
      E.on('splash', e => this.wetBlob(e.at, Math.max(1, (e.size || 1) * 1.5), 1));
      E.on('boat.hit', e => this.wetBlob(e.at, 3, 1));
      E.on('terrainChanged', () => {
        this.SL = null;
      });
    }
  }
  P() {
    return state.game_engine.fx;
  }
  unified(P) {
    return P.groundState !== false && P.gsStamp !== GE_GS_STAMP[1];
  }
  /* ---------- the island map ---------- */
  alloc() {
    const N = GE_N;
    this.W = new Float32Array(N * N);
    this.SN = new Float32Array(N * N);
    this.buf = new Uint8Array(N * N * 4);
    this.gen = this.R.terrain.genN;
    this.SL = null;
    this.craters = [];
    this.any = false;
    this.dirty = true;
    if (!this.tex) {
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.buf);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
  }
  free() {
    if (this.tex)
      gl.deleteTexture(this.tex);
    this.tex = null;
    this.W = null;
    this.SN = null;
    this.any = false;
  }
  /* per world (and after the land changes): slope, warmth (climate map, C), the land cells (the open sea is always wet, never snowy: set once) and the coast cells
     (spray and swash reach them, so they are updated even when the weather leaves the rest of the island alone) */
  slopes() {
    const N = GE_N, HW = this.R.terrain.heights, cell = this.R.terrain.size / N, SL = this.SL = new Float32Array(N * N), T = this.T = new Float32Array(N * N), PL2 = this.R.terrain.PL2, SD = this.R.terrain.SD, sea = !!this.R.water.seaBase, land = [], coast = [];
    for (let c = 0; c < N * N; c++) {
      const i = c % N, j = (c - i) / N;
      if (i > 0 && j > 0 && i < N - 1 && j < N - 1) {
        const gx = (HW[c + 1] - HW[c - 1]) / (2 * cell), gz = (HW[c + N] - HW[c - N]) / (2 * cell);
        SL[c] = 1 - 1 / Math.sqrt(1 + gx * gx + gz * gz);
      }
      T[c] = PL2 ? PL2[c * 4 + 2] / 255 * 55 - 15 : 10;
      if (sea && HW[c] < 0) {
        this.W[c] = 1;
        this.SN[c] = 0;
        this.buf[c * 4] = 255;
        this.buf[c * 4 + 1] = 0;
        continue;
      }
      land.push(c);
      if (sea && SD && SD[c] < 8 && HW[c] < 8)
        coast.push(c);
    }
    this.land = Int32Array.from(land);
    this.coast = Int32Array.from(coast);
    this.full = true;
    this.dirty = true;
  }
  kinds(P) {
    const w = P.weather, d = P.wxDensity ?? 1, reg = P.wxMode === GE_WX_MODE[1] ? .5 : 1; /* regional weather falls on part of the island: counted at half */
    return { rain: ({ Rain: 1, Storm: 1.6, Hail: .4 })[w] * d * reg || 0, snow: ({ Snow: 1, Blizzard: 1.8 })[w] * d * reg || 0, sun: (GE_WX[w] ? GE_WX[w].sun : 1) };
  }
  tick(dt, P) {
    if (P.groundState === false) {
      if (this.W)
        this.free();
      return;
    }
    if (!this.R.terrain.heights || this.R.terrain.genJob)
      return;
    if (!this.W || this.gen !== this.R.terrain.genN)
      this.alloc();
    if (!this.SL)
      this.slopes();
    this.acc += Math.min(dt, .25);
    const step = 1 / clamp(P.gsRate ?? 5, 1, 30);
    if (this.acc < step)
      return;
    const t0 = performance.now();
    this.sim(P, this.acc);
    this.acc = 0;
    const t1 = performance.now();
    if (this.dirty) {
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GE_N, GE_N, gl.RGBA, gl.UNSIGNED_BYTE, this.buf);
      this.dirty = false;
    }
    const t2 = performance.now(), s = this.st;
    s.ticks++;
    s.simMs += t1 - t0;
    s.upMs += t2 - t1;
    s.lastMs = +(t2 - t0).toFixed(2);
    s.maxMs = Math.max(s.maxMs, s.lastMs);
  }
  /* where lava lies (0..1 for each cell, or null): snow melts there and does not come back (volcano/pe_volcano.js) */
  setWarm(a) {
    this.warm = a;
  }
  /* one update of every cell: wet, dry, snow, melt; then the bytes for the texture (only marked dirty when one changed) */
  sim(P, dt) {
    const N = GE_N, HW = this.R.terrain.heights, WD = this.R.water.WD, PL2 = this.R.terrain.PL2, SD = this.R.terrain.SD, sea = !!this.R.water.seaBase, W = this.W, SN = this.SN, SL = this.SL, B = this.buf, K = this.kinds(P), sunUp = Math.max(0, (this.R.frame.sunL || [0, 1, 0])[1]) * K.sun;
    const sdF = c => SD ? SD[c] : 99, swH = sea ? (this.R.renderer.swH ?? .5) : 0, spK = .03 * Math.max(0, swH - .6) * (P.gsSpray ?? 1), swRun = swH * 1.35 + .2, spTop = swRun + 1 + swH * 1.5, kSp = (P.gsSpray ?? 1), wetR = dt * .05 * K.rain * (P.gsWetRate ?? 1), snowR = dt * .0015 * K.snow * (P.gsSnowRate ?? 1), dryK = dt * (P.gsDryRate ?? 1), meltK = dt * (P.gsMelt ?? 1), SM = .5, WN = this.R.winter, wA = WN ? WN.amount() : 0, wD = wA > 0 ? WN.depth(P) : 0, wOff = !wA && this.wasW > 0, hotC = this.warm || null; /* v198: winter lays its snow to a set depth */
    const rain = K.rain, snow = K.snow, sunM = .0012 * sunUp, dryB = .003 + .01 * sunUp, fall = this.fallCells(P), TT = this.T, settled = wA > 0 && !hotC && this.wasW === wD && rain === 0 && snow === 0, full = settled ? (this.lull = (this.lull || 0) + 1) % 10 === 0 : this.full || rain > 0 || snow > 0 || wA > 0 || wOff, L = full ? this.land : this.coast;
    let mw = 0, ms = 0, ch = false, sw = 0, ss = 0, rest = false;
    for (let q = 0; q < L.length; q++) {
      const c = L[q], h = HW[c];
      let w = W[c], s = SN[c], sx = false;
      if (WD && WD[c * 4] > .02) {
        w = 1;
        s = wD; /* under water it does not show; at the edge the snow must not thin out toward it */
        sx = true;
      } /* under a river or lake: wet, and shown so already */
      else {
        const sl = SL[c], T = TT[c], sd = SD ? SD[c] : 99;
        if (wetR > 0)
          w += wetR * (1 - .6 * sl);
        if (sea && sd < 8 && h < spTop) {
          if (h < swRun && sd < 6) {
            w += dt * .6;
            sx = true;
          }
          else
            w += dt * spK;
        } /* the swash keeps the beach face wet (the terrain shader shows it already: sx); spray, from rough seas only, the band above it */
        if (snowR > 0 && sl < .6)
          s += snowR * (T < 10 ? 1 : Math.max(.35, 1 - (T - 10) / 25)) * (1 - sl / .6 * .5); /* a snowfall brings its own cold: warm ground only takes less */
        const want = wD > 0 && sl < .5 ? wD * (1 - sl / .5 * .7) * (hotC ? 1 - hotC[c] : 1) : 0;
        if (hotC && hotC[c] > 0 && s > 0)
          s = Math.max(want, s - dt * .15 * hotC[c]);
        if (s < want)
          s = want;
        else if (s > 0 && wOff)
          s = Math.max(0, s - dt * .06); /* the thaw, once winter has gone */
        if (s > want) {
          let m = meltK * (sunM * (T > -4 ? 1 : .25) + (T > 0 ? .00004 * T : 0) + .002 * rain);
          if (snow > 0)
            m *= .2;
          m = Math.min(m, s);
          s -= m;
          w += m * 20;
        } /* melt water wets the ground */
        if (rain === 0)
          w -= dryK * (dryB + (T > 0 ? .0003 * T : 0)) * (s > .01 ? .3 : 1);
      }
      w = w < 0 ? 0 : w > 1 ? 1 : w;
      s = s < 0 ? 0 : s > SM ? SM : s;
      W[c] = w;
      SN[c] = s;
      if (w > mw && !sx)
        mw = w;
      if (s > ms)
        ms = s;
      sw += w;
      ss += s;
      if (full && (w > 0 || s > 0) && !(sea && sdF(c) < 8 && h < 8))
        rest = true;
      const bw = (w * 255 + .5) | 0, bs = (s / SM * 255 + .5) | 0, k = c * 4;
      if (B[k] !== bw || B[k + 1] !== bs) {
        B[k] = bw;
        B[k + 1] = bs;
        ch = true;
      }
    }
    if (fall)
      for (const [c, f] of fall) {
        const w = Math.min(1, W[c] + dt * .5 * f * kSp);
        W[c] = w;
        const bw = (w * 255 + .5) | 0;
        if (B[c * 4] !== bw) {
          B[c * 4] = bw;
          ch = true;
        }
        if (w > mw)
          mw = w;
      }
    if (sea && this.seaW !== wD) { /* the same along the sea */
      this.seaW = wD;
      const bs = (wD / SM * 255 + .5) | 0;
      for (let c = 0; c < N * N; c++)
        if (HW[c] < 0)
          B[c * 4 + 1] = bs;
      ch = true;
    }
    this.wasW = wA > 0 ? wD : ms > 0 ? this.wasW : 0;
    if (ch)
      this.dirty = true;
    if (full)
      this.full = rest || rain > 0 || snow > 0; /* once the island inland is dry and bare, only the coast is updated until the weather changes */
    this.any = mw > .004 || ms > .002 || this.anyFall;
    this.anyFall = !!fall;
    const st = this.st;
    st.cells = L.length;
    st.full = full;
    if (full) {
      st.maxWet = +mw.toFixed(3);
      st.maxSnow = +ms.toFixed(3);
      st.meanWet = +(sw / L.length).toFixed(3);
      st.meanSnow = +(ss / L.length).toFixed(4);
    }
  }
  /* cells round each waterfall's pool, with how hard the spray lands there (made again when the falls change) */
  fallCells(P) {
    const L = this.R.water.falls;
    if (!L || !L.length || P.falls === false)
      return null;
    if (this.fallsL === L)
      return this.fallC;
    const N = GE_N, S = this.R.terrain.size, cell = S / N, out = new Map();
    for (const F of L) {
      const R = Math.max(6, F.w * .6 + F.h * .4), ci = (F.base[0] / S + .5) * N - .5, cj = (F.base[2] / S + .5) * N - .5, r = R / cell;
      for (let j = Math.max(0, Math.floor(cj - r)); j <= Math.min(N - 1, Math.ceil(cj + r)); j++)
        for (let i = Math.max(0, Math.floor(ci - r)); i <= Math.min(N - 1, Math.ceil(ci + r)); i++) {
          const d = Math.hypot(i - ci, j - cj) / r;
          if (d < 1) {
            const c = j * N + i;
            out.set(c, Math.max(out.get(c) || 0, 1 - d));
          }
        }
    }
    this.fallsL = L;
    return this.fallC = [...out];
  }
  advance(sec) {
    const P = this.P();
    if (!this.R.terrain.heights)
      return { why: 'no world yet' };
    if (!this.W || this.gen !== this.R.terrain.genN)
      this.alloc();
    if (!this.SL)
      this.slopes();
    const n = Math.min(3000, Math.ceil(Math.max(0, sec) / .2));
    for (let i = 0; i < n; i++)
      this.sim(P, .2);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GE_N, GE_N, gl.RGBA, gl.UNSIGNED_BYTE, this.buf);
    this.dirty = false;
    return this.report();
  }
  /* the CPU side reads the same map (bilinear, by cell centres) */
  at(A, x, z) {
    if (!A)
      return 0;
    const N = GE_N, u = (x / this.R.terrain.size + .5) * N - .5, v = (z / this.R.terrain.size + .5) * N - .5, i = clamp(Math.floor(u), 0, N - 2), j = clamp(Math.floor(v), 0, N - 2), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), c = j * N + i;
    return (A[c] * (1 - fx) + A[c + 1] * fx) * (1 - fy) + (A[c + N] * (1 - fx) + A[c + N + 1] * fx) * fy;
  }
  wetAt(x, z) {
    return this.at(this.W, x, z);
  }
  snowAt(x, z) {
    return this.at(this.SN, x, z);
  }
  wetBlob(at, r, v) {
    if (!this.W || !at)
      return;
    const N = GE_N, S = this.R.terrain.size, cell = S / N, ci = (at[0] / S + .5) * N - .5, cj = (at[2] / S + .5) * N - .5, rr = Math.max(r / cell, .8);
    for (let j = Math.max(0, Math.floor(cj - rr)); j <= Math.min(N - 1, Math.ceil(cj + rr)); j++)
      for (let i = Math.max(0, Math.floor(ci - rr)); i <= Math.min(N - 1, Math.ceil(ci + rr)); i++) {
        const d = Math.hypot(i - ci, j - cj) / rr;
        if (d < 1) {
          const c = j * N + i;
          this.W[c] = Math.max(this.W[c], v * (1 - d * d));
        }
      }
    this.full = true;
    this.st.splashes++;
    this.splash.push({ x: at[0], z: at[2], r });
    if (this.splash.length > 16)
      this.splash.shift();
    this.acc = 1;
  }
  fill(w, s) {
    const P = this.P();
    if (!this.W) {
      if (!this.R.terrain.heights)
        return { why: 'no world yet' };
      this.alloc();
    }
    if (!this.SL)
      this.slopes();
    const N = GE_N, HW = this.R.terrain.heights, sea = !!this.R.water.seaBase;
    for (let c = 0; c < N * N; c++) {
      if (sea && HW[c] < 0)
        continue;
      if (w != null)
        this.W[c] = clamp(w, 0, 1);
      if (s != null && this.SL[c] < .6)
        this.SN[c] = clamp(s, 0, .5);
    }
    this.acc = 1;
    this.full = true;
    return this.report();
  }
  /* destructible ground: the blast dries the ground and throws off the snow; its small detail goes in the stamp map */
  crater(x, z, r) {
    if (this.W) {
      const N = GE_N, S = this.R.terrain.size, cell = S / N, ci = (x / S + .5) * N - .5, cj = (z / S + .5) * N - .5, rr = r * 1.2 / cell;
      for (let j = Math.max(0, Math.floor(cj - rr)); j <= Math.min(N - 1, Math.ceil(cj + rr)); j++)
        for (let i = Math.max(0, Math.floor(ci - rr)); i <= Math.min(N - 1, Math.ceil(ci + rr)); i++) {
          if (Math.hypot(i - ci, j - cj) < rr) {
            const c = j * N + i;
            this.W[c] = 0;
            this.SN[c] = 0;
          }
        }
      this.acc = 1;
      this.full = true;
    }
    const P = this.P();
    if (P.gsCraterDetail === false)
      return;
    this.craters.push({ x, z, r, seed: (Math.abs(Math.round(x * 13.1 + z * 7.7)) % 9973) + 1, done: false });
    if (this.craters.length > 24)
      this.craters.shift();
    this.pend = [x, z];
  }
  /* uGsOn 0: the shader parts are skipped. uGs is always bound (a 1 x 1 texture before there is a map), so no sampler is left on a unit another type uses */
  uniforms(P) {
    const on = P.groundState !== false && !!this.tex && this.any;
    if (!on && !this.tex0) {
      this.tex0 = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    }
    return { uGs: { tex: on ? this.tex : this.tex0 }, uGsOn: on ? 1 : 0, uGsK: [.42 * (P.gsWetDark ?? 1), P.gsSnowShow ?? 1, P.gsGloss ?? .15, .5] };
  }
  /* ---------- the unified stamp map (the footprint system calls these from its tick) ---------- */
  stampFocus(P, on) {
    const Y = this.R.player.ply;
    if (on)
      return [Y.pos[0], Y.pos[2]];
    const f = this.pend;
    this.pend = null;
    return f;
  }
  /* soft ground under a foot, when snow from a snowfall lies there: a snow print as deep as the snow (undefined: the usual rules decide) */
  printGround(P, x, z) {
    if (P.groundState === false || !this.SN)
      return undefined;
    const d = this.snowAt(x, z);
    if (d < .015)
      return undefined;
    const n = this.R.player.nAt(x, z, this.pn || (this.pn = [0, 1, 0]));
    if (1 - n[1] > (P.rockSlope ?? .36) + .03)
      return undefined;
    const q = Math.round(clamp(d * .8, .012, .16) * 100);
    let m = this.mats.get(q);
    if (!m) {
      m = { ...GE_PRINT_MAT.snow, depth: q / 100, name: 'snow' };
      this.mats.set(q, m);
    }
    return m;
  }
  rnd(a, b) {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  stamps(F, P, dt) {
    const S = F.st;
    if (!S)
      return;
    const Y = this.R.player.ply, cx = S.ox, cz = S.oz, L = S.L, K = this.kinds(P), now = this.R.core.time || 0, st = this.st;
    st.frames++;
    const fx = Y && Y.on ? Y.pos[0] : cx, fz = Y && Y.on ? Y.pos[2] : cz, M = { rim: .3, edge: .002, tread: 0, kick: 0, lumpy: 0, settle: 0, name: 'stamp' }, MC = { ...M, rim: 1.4 }; /* MC: crater chunks stand up to ~1.2x their depth (push sizes the march by rim)  */
    /* craters: chunks and a scorch, for the part of each crater the window did not already hold */
    const pw = this.win, inPrev = (x, z, R) => pw && pw.gen === S && Math.abs(x - pw.x) < pw.L * .5 - R && Math.abs(z - pw.z) < pw.L * .5 - R;
    if (!pw || pw.x !== cx || pw.z !== cz || pw.gen !== S || this.craters.some(c => !c.done))
      for (const c of this.craters) {
        if (Math.abs(c.x - cx) > c.r * 1.3 + L || Math.abs(c.z - cz) > c.r * 1.3 + L)
          continue;
        const fresh = !c.done;
        c.done = true;
        const n = Math.min(56, Math.round(c.r * 5)), q = (x, z, sz, type, dep, wv) => {
          const R = sz * .75 + dep * 2 + .06;
          if (fresh || !inPrev(x, z, R)) {
            F.push(x, z, this.rnd(c.seed, x + z) * 6.28, sz, type, dep, wv, type === 4 ? MC : M);
            st.chunks++;
          }
        };
        q(c.x, c.z, c.r * 1.5, 5, 0, -.85);
        for (let i = 0; i < n; i++) {
          const a = this.rnd(c.seed, i) * 6.2832, rho = (.15 + 1.15 * Math.sqrt(this.rnd(i, c.seed))) * c.r, sz = .35 + this.rnd(c.seed + i, 3) * 1.1;
          q(c.x + Math.cos(a) * rho, c.z + Math.sin(a) * rho, sz, 4, .025 + .04 * this.rnd(i, c.seed + 5), rho < c.r * .8 ? -.4 : 0);
        }
      }
    this.win = { x: cx, z: cz, L, gen: S };
    /* rain droplets on soft ground round the player: small pits, each leaving a wet speck */
    if (K.rain > 0 && (P.gsDrops ?? 40) > 0) {
      this.drop += dt * (P.gsDrops ?? 40) * Math.min(K.rain, 2);
      let k = 0;
      while (this.drop >= 1 && k < 16) {
        this.drop -= 1;
        k++;
        const a = Math.random() * 6.2832, r = Math.sqrt(Math.random()) * 5, x = fx + Math.cos(a) * r, z = fz + Math.sin(a) * r, m = F.ground(P, x, z);
        if (!m || m.depth < .01)
          continue;
        F.push(x, z, Math.random() * 6.28, .02 + .035 * Math.random(), 3, (m === GE_PRINT_MAT.snow || m.name === 'snow' ? .012 : .003) + .004 * Math.random(), .9, M);
        st.drops++;
        S.wetT = now + 60;
      }
    }
    else
      this.drop = 0;
    /* spray: the band above the swash (by the waves' height) and round waterfall pools, in specks */
    const sea = !!this.R.water.seaBase, swH = sea ? (this.R.renderer.swH ?? .5) : 0, kSp = P.gsSpray ?? 1;
    if (kSp > 0) {
      const nTry = Math.min(6, Math.ceil(dt * 30 * kSp));
      for (let i = 0; i < nTry; i++) {
        const a = Math.random() * 6.2832, r = Math.sqrt(Math.random()) * 9, x = fx + Math.cos(a) * r, z = fz + Math.sin(a) * r, w = this.sprayAt(x, z, swH);
        if (w <= 0 || Math.random() > w * dt * 20)
          continue;
        F.push(x, z, Math.random() * 6.28, .15 + .4 * Math.random(), 5, 0, .85, M);
        st.spray++;
        S.wetT = now + 60;
      }
    }
    /* splashes and boat hits: a wet patch */
    while (this.splash.length) {
      const s = this.splash.shift();
      F.push(s.x, s.z, Math.random() * 6.28, s.r * 2, 5, 0, 1, M);
      S.wetT = now + 60;
    }
    /* stamped wetness dries (not while it rains): one small pass over the stamped area, four times a second */
    if (S.wetT > now && K.rain === 0 && now - this.dryT > .25) {
      const d = (now - this.dryT) * .02 * (P.gsDryRate ?? 1) * (1 + 2 * Math.max(0, (this.R.frame.sunL || [0, 1, 0])[1]));
      this.dryT = now;
      this.dry(F, S, Math.min(d, .5));
    }
    else if (K.rain > 0)
      this.dryT = now;
  }
  sprayAt(x, z, swH) {
    let w = 0;
    if (swH > .15 && this.R.terrain.SD) {
      const N = GE_N, c = this.R.terrain.cellAt(x, z), h = this.R.terrain.heightAt(x, z), run = swH * 1.35 + .2;
      if (this.R.terrain.SD[c] < 8 && h > run * .85 && h < run + 1 + swH * 1.5)
        w = Math.min(1, (swH - .15) * .8);
    }
    const L = this.R.water.falls;
    if (L)
      for (const F of L) {
        const R = Math.max(6, F.w * .6 + F.h * .4), d = Math.hypot(x - F.base[0], z - F.base[2]);
        if (d < R)
          w = Math.max(w, 1 - d / R);
      }
    return w;
  }
  dry(F, S, d) {
    const o = S.occ;
    let r0 = 32, r1 = -1, bits = 0;
    for (let r = 0; r < 32; r++)
      if (o[r]) {
        r0 = Math.min(r0, r);
        r1 = r;
        bits |= o[r];
      }
    if (r1 < 0)
      return;
    let c0 = 0;
    while (c0 < 32 && !((bits >>> c0) & 1))
      c0++;
    let c1 = 31;
    while (c1 > 0 && !((bits >>> c1) & 1))
      c1--;
    const k = S.N / 32, rect = [c0 * k, r0 * k, (c1 + 1) * k, (r1 + 1) * k];
    if (!this.prog)
      this.prog = geProgram(GE_HEAD + GE_GS_DRY, GE_PRINT_VS);
    const R = S.R;
    R.fill(0);
    R.set(rect, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(emptyVAO);
    geUse(this.prog, { uPrev: { tex: S.A.tex }, uD: d, uR: { v4: R }, uN: S.N });
    target(S.B);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    geUse(F.progs.copy, { uSrc: { tex: S.B.tex }, uR: { v4: R }, uN: S.N });
    target(S.A);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    gl.bindVertexArray(quadVAO);
    this.st.dries++;
  }
  report() {
    const s = this.st, P = this.P(), f = Math.max(1, s.ticks);
    return { on: P.groundState !== false, stampMap: this.unified(P) ? 'unified' : 'footprints only (v84)', maxWet: s.maxWet, meanWet: s.meanWet, maxSnowM: s.maxSnow, meanSnowM: s.meanSnow, cellsLastUpdate: s.cells, shaderOn: !!(this.tex && this.any),
      simMsAvg: +(s.simMs / f).toFixed(3), uploadMsAvg: +(s.upMs / f).toFixed(3), lastMs: s.lastMs, maxMs: +s.maxMs.toFixed(2), updatesPerSec: P.gsRate ?? 5, msPerFrame: +((s.simMs + s.upMs) / f * (P.gsRate ?? 5) / 60).toFixed(3),
      stamped: { drops: s.drops, spray: s.spray, craterChunks: s.chunks, splashes: s.splashes, dryPasses: s.dries }, craters: this.craters.length };
  }
  line() {
    const r = this.report();
    return r.on ? `ground state: land wet ${r.meanWet} on average (most ${r.maxWet}), snow up to ${(r.maxSnowM * 100).toFixed(1)} cm · map update ${r.simMsAvg + r.uploadMsAvg} ms ${r.updatesPerSec}x a second (~${r.msPerFrame} ms a frame) · stamp map ${r.stampMap}: ${r.stamped.drops} drops, ${r.stamped.spray} spray, ${r.stamped.craterChunks} crater stamps, ${r.stamped.dryPasses} dry passes` : 'ground state: off';
  }
}
GameEngine.schema['Ground state'] = { groundState: { v: true, label: 'Ground state: wetness and snow remembered' }, gsStamp: { v: GE_GS_STAMP[0], options: GE_GS_STAMP, label: 'Stamp map' },
  gsWetRate: [1, 0, 20, .05, 'Rain wets the ground (\u00d7)'], gsDryRate: [1, 0, 10, .05, 'Drying rate (\u00d7)'], gsWetDark: [1, 0, 2, .05, 'Wet ground darkens (\u00d7)'], gsGloss: [.15, .02, .9, .01, 'Wet roughness (lower = glossier)'],
  gsSpray: [1, 0, 3, .05, 'Spray wets (\u00d7)'], gsSnowRate: [1, 0, 20, .05, 'Snow builds up (\u00d7)'], gsMelt: [1, 0, 10, .05, 'Snow melts (\u00d7)'], gsSnowShow: [1, 0, 2, .05, 'Snow cover shows (\u00d7)'],
  gsDrops: [40, 0, 200, 1, 'Rain droplets stamped a second'], gsCraterDetail: { v: true, label: 'Craters: small detail in the stamp map' }, gsRate: [5, 1, 30, 1, 'Map updates a second'],
  _note: 'The ground remembers the weather: rain, swash, spray, splashes and melt water wet it and it dries over time; snow builds up in a snowfall and melts in sun and warmth. Unified stamp map: footprints, rain droplets, spray and crater detail in one map round the player (Footprints only keeps the v84 map).' };
