/* =====================================================================
   Predator Engine · volcano system (volcano/pe_volcano.js): class VolcanoSystem (Volcano). v198. The flowing lava of the user's volcano-lavaflow-ocean demo, on any island.
   The volcano island (volcano_world.js, preset "Volcano island: lava into the ocean") erupts by itself. On another world the highest mountain does when "Volcano" is set to
   Erupting: a small crater opens in its top, the lava runs down the way water would, into lakes and the sea, and the mountain is put back when it is switched off.
   Runs the lava (lava_sim.js) at a fixed step, draws it (lava_draw.js) with the solid world, the steam and spatter (lava_steam.js) after the water, and ties them to the engine:
   ground    every few seconds the new rock is read back on the terrain grid and becomes real ground: the sea's shore and foam follow it, plants under it burn away,
         collision and the walking map see it (destruct.changed); snow keeps away from it
   light     up to eight point lights follow the hottest parts of the flow (light manager), so rock, land and steam round it are lit
   air       the air over the hot parts glows and wavers (lava_air.js), drawn before the steam
   wind      steam drifts with the engine's one global wind
   Settings: group Volcano. Commands: lava on|off|reset, lava (report). Views: volcano, crater, lava front.
   Budget: nothing while there is no eruption. 256 x 256 cells on low tiers, else 384 x 384, two to eight steps a frame.
   ===================================================================== */
const GE_VOLC_WHEN = ['On the volcano island', 'Erupting', 'Never'];
class VolcanoSystem extends PESystem {
  static key = 'volcano';
  static needs = ['terrain', 'water', 'lights', 'tiers', 'destruct', 'camera', 'waterState'];
  static uses = ['commands', 'groundstate', 'log', 'winter'];
  constructor() {
    super('volcano', { label: 'Volcano: flowing lava, steam, new land', file: 'volcano/pe_volcano.js', groups: ['Volcano'] });
    Object.assign(this, { sim: null, face: null, steam: null, site: null, gen: -1, failed: '', lamps: [], hot: null, probeT: 0, landT: 0, wetN: 0, land: 0, newLand: 0, landMs: 0, k: 0 });
  }
  isOn(P) {
    return this.wanted(P);
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.step('volcano', 'lava: flow, cool, freeze; steam and spatter; the ground it makes', (dt, t, P) => S.update(dt, P), 35); /* before the water's step (40): new ground and the water over it change in the same frame */
    Predator.define({ passLavaMirror(X) {
        Predator.R.volcano.mirror(X);
      }, passLava(X) {
        Predator.R.volcano.draw(X);
      }, passLavaAir(X) {
        Predator.R.volcano.drawAir(X);
      }, passLavaSteam(X) {
        Predator.R.volcano.drawSteam(X);
      } });
    Predator.pass({ fn: 'passLavaMirror', sys: 'volcano', label: 'lava: joins the sea\'s mirror picture', reads: 'world', makes: 'world', at: 79 });
    Predator.pass({ fn: 'passLava', sys: 'volcano', label: 'lava and the rock it makes', reads: 'P g geoOn VP U', makes: '', at: 100.8 });
    Predator.pass({ fn: 'passLavaAir', sys: 'volcano', label: 'volumetric glow over the lava', reads: 'P w h fin geoOn U cam eye aspect zoom', makes: '', at: 112.4 }); /* before the steam: the steam stands in front of it */
    Predator.pass({ fn: 'passLavaSteam', sys: 'volcano', label: 'steam, gas, spatter', reads: 'P g fin geoOn VP U cam eye', makes: '', at: 112.5 });
    if (R.commands)
      R.commands.on('lava', a => {
        if (a === 'reset')
          this.restart();
        else if (a === 'on' || a === 'off')
          GE.set({ volcano: GE_VOLC_WHEN[a === 'on' ? 1 : 2] });
        return this.report();
      }, 'lava: what the flow is doing; lava on|off; lava reset starts the eruption over');
  }
  wanted(P) {
    return P.volcano === GE_VOLC_WHEN[1] || (P.volcano !== GE_VOLC_WHEN[2] && P.world === VOLC_WORLD);
  }
  live() {
    return !!(this.sim && this.site && this.gen === this.R.terrain.genN);
  }
  /* ---------- where it erupts ---------- */
  /* the square the lava is worked out in lies on the terrain's own cells, so new rock can be handed back cell for cell */
  square(cx, cz, want) {
    const N = GE_N, S = this.R.terrain.size, cell = S / N, M = Math.min(N - 8, Math.round(want / cell)), at = v => clamp(Math.round((v / S + .5) * N - M / 2), 4, N - 4 - M), oi = at(cx), oj = at(cz);
    return { cells: M, cell, oi, oj, x0: (oi / N - .5) * S, z0: (oj / N - .5) * S, size: M * cell };
  }
  /* the volcano island brings its own crater and channel; any other mountain gets a crater in its top and a notch toward the sea */
  place(P) {
    const T = this.R.terrain, h = (x, z) => T.heightAt(x, z);
    if (P.world === VOLC_WORLD && typeof VOLC !== 'undefined' && VOLC.path && Math.abs(T.size - VOLC.span) < .5)
      return { ...this.square(VOLC.x0 + VOLC.size / 2, VOLC.z0 + VOLC.size / 2, VOLC.size), cx: VOLC.cx, cz: VOLC.cz, rim: VOLC.rim, vent: 7, up: 6.4, path: VOLC.path.pt, half: 5.5, from: 8 };
    const A = this.R.camera.bmAnchor('peak'), cx = A.x, cz = A.z, cell = T.size / GE_N, rim = Math.max(13, cell * 3.6), deep = 7, top = h(cx, cz);
    /* the way down: from the rim, always to the lowest ground nearby, preferring to keep going */
    const run = a => {
      const pt = [], st = cell * 1.2;
      let x = cx + Math.cos(a) * rim * .5, z = cz + Math.sin(a) * rim * .5, d = a, y = 1e9;
      for (let k = 0; k < 400; k++) {
        pt.push([x, z]);
        let b = null, bs = 1e9;
        for (let q = -5; q <= 5; q++) {
          const e = d + q * .28, u = x + Math.cos(e) * st * 2, v = z + Math.sin(e) * st * 2, s = h(u, v) + Math.abs(q) * .16;
          if (s < bs) {
            bs = s;
            b = e;
          }
        }
        d = b;
        x += Math.cos(d) * st;
        z += Math.sin(d) * st;
        y = h(x, z);
        if (y < -1.5 || Math.hypot(x - cx, z - cz) > T.size * .45)
          break;
      }
      return { a, pt, sea: y < -1.5, len: pt.length };
    };
    const R = Array.from({ length: 16 }, (_, k) => run(k * .3927)), best = R.filter(r => r.sea).sort((p, q) => p.len - q.len)[0] || R.sort((p, q) => q.len - p.len)[0];
    return { ...this.square(cx, cz, 520), cx, cz, rim, vent: Math.min(7, rim * .5), up: deep - 1.6, path: best.pt, half: 4.5, from: 0, carve: { deep, top, a: best.a } };
  }
  /* for the camera's bookmarks: the crater, or where the flow meets the sea */
  spot(sea) {
    const Z = this.site;
    if (!Z || !this.live())
      return null;
    const e = Z.path[Z.path.length - 1], b = Z.path[Math.max(0, Z.path.length - 6)];
    return sea ? { x: e[0], z: e[1], a: Math.atan2(e[0] - b[0], e[1] - b[1]) } : { x: Z.cx, z: Z.cz, a: Math.atan2(Z.path[Math.min(6, Z.path.length - 1)][0] - Z.cx, Z.path[Math.min(6, Z.path.length - 1)][1] - Z.cz) };
  }
  /* the crater in an ordinary mountain, straight into the engine's heights */
  carve(Z) {
    const c0 = Z.carve, N = GE_N, HW = this.R.terrain.heights, ca = Math.cos(c0.a), sa = Math.sin(c0.a), r1 = Z.rim * 1.7;
    let lo = 1e9;
    for (let k = 0; k < 24; k++)
      lo = Math.min(lo, this.R.terrain.heightAt(Z.cx + Math.cos(k * .262) * Z.rim, Z.cz + Math.sin(k * .262) * Z.rim));
    const lip = Math.max(lo, c0.top - 9), floor = lip - c0.deep;
    for (let j = 0; j < Z.cells; j++)
      for (let i = 0; i < Z.cells; i++) {
        const c = (Z.oj + j) * N + Z.oi + i, x = Z.x0 + (i + .5) * Z.cell - Z.cx, z = Z.z0 + (j + .5) * Z.cell - Z.cz, r = Math.hypot(x, z);
        if (r > r1 * 1.6)
          continue;
        const al = x * ca + z * sa, ac = Math.abs(-x * sa + z * ca);
        let h = HW[c];
        if (r < Z.rim)
          h = floor + (lip + 1.5 - floor) * geSS(Z.rim * .45, Z.rim, r);
        else if (r < r1)
          h = (lip + 1.5) * (1 - geSS(Z.rim, r1, r)) + Math.min(h, lip + 3) * geSS(Z.rim, r1, r);
        if (al > 0 && ac < Z.half * 1.4)
          h = Math.min(h, floor + 3.2 - Math.max(0, al - Z.rim * .5) * .12 + 3 * (ac / Z.half) ** 2); /* the notch it runs out by */
        HW[c] = h;
      }
    this.changed(Z.cx - r1 * 2, Z.cz - r1 * 2, Z.cx + r1 * 2, Z.cz + r1 * 2, [{ x: Z.cx, z: Z.cz, r: r1 }]);
  }
  changed(x0, z0, x1, z1, clear) {
    this.R.destruct.terrainChanged(x0, z0, x1, z1, { hw: true, clear });
  }
  /* ---------- begin and end ---------- */
  start(P) {
    const T = this.R.terrain, Z = this.place(P), t = GE_TIERS.indexOf(this.R.tiers.now), n = t <= 1 ? 256 : 384;
    if (!this.sim || this.sim.n !== n || this.sim.cells !== Z.cells || this.sim.size !== Z.size) {
      if (this.sim)
        this.sim.free();
      this.sim = new LavaSim(n, Z.size, Z.x0, Z.z0, Z.cells);
    }
    this.sim.x0 = Z.x0;
    this.sim.z0 = Z.z0;
    if (!this.face) {
      this.face = new LavaDraw(this.R.waterState.skin());
      this.air = new LavaAir(t <= 0 ? 14 : t <= 1 ? 18 : t <= 2 ? 24 : 32);
      this.rows = t <= 1 ? 160 : t <= 2 ? 256 : 384;
      this.steam = new VolcSteam(t <= 0 ? 130 : t <= 1 ? 180 : t <= 2 ? 240 : 340);
    }
    this.site = Z;
    this.gen = T.genN;
    this.orig = { H: Float32Array.from(T.heights), ID: T.ID.slice(), PL: T.PL.slice(), PL2: T.PL2.slice() };
    if (Z.carve)
      this.carve(Z);
    this.base = Float32Array.from(T.heights);
    this.top = new Float32Array(Z.cells * Z.cells);
    this.burnt = new Uint8Array(this.top.length);
    this.warm = new Float32Array(GE_N * GE_N);
    this.reset0();
  }
  reset0() {
    const S = this.sim, T = this.R.terrain, W = this.R.water, Z = this.site;
    let rim = 0; /* the crater's rim: the lake must be able to rise past it */
    for (let k = 0; k < 24; k++)
      rim = Math.max(rim, T.heightAt(Z.cx + Z.rim * Math.cos(k * .2618), Z.cz + Z.rim * Math.sin(k * .2618)));
    this.rimY = rim;
    this.lakeY = T.heightAt(Z.cx, Z.cz) + Z.up;
    S.reset((x, z) => T.heightAt(x, z), this.first(Z), (x, z, h) => {
      const w = W.stillWaterAt(x, z);
      return W.seaBase && h < 0 && !(w > .05) ? 0 : w > h + .02 ? w : W.seaBase ? 0 : -1e4;
    });
    this.steam.clear();
    this.lamps = [];
    this.hot = null;
    this.newLand = this.land = this.wetN = 0;
    this.k = 0;
    this.probeT = this.landT = 0;
  }
  /* the eruption is already under way: the channel is running for its first part */
  first(Z) {
    const pt = Z.path, M = pt.length - 1, end = Z.carve ? .55 : .72, far = Z.half * 1.01, B = new Map(), key = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
    pt.forEach((q, k) => {
      if (k > M * end)
        return;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const c = key(q[0] + i * 8, q[1] + j * 8);
          if (!B.has(c))
            B.set(c, []);
          B.get(c).push(k);
        }
    });
    return (x, z) => {
      const L = B.get(key(x, z));
      if (!L)
        return null;
      let b = 1e9, bk = 0;
      for (const k of L) {
        const d = Math.hypot(x - pt[k][0], z - pt[k][1]);
        if (d < b) {
          b = d;
          bk = k;
        }
      }
      const t = bk / M;
      return b > far ? null : [1.35 * (1 - b * b / far / far) + .1, .97 - t * .1, .86 - t * .12 - .25 * b / far];
    };
  }
  /* put the land back as it was; erupt = and start over */
  restore(erupt) {
    const T = this.R.terrain, Z = this.site, O = this.orig;
    if (!this.live())
      return;
    if (erupt)
      T.heights.set(this.base);
    else {
      T.heights.set(O.H);
      T.PL.set(O.PL);
      T.PL2.set(O.PL2);
    }
    T.ID.set(O.ID);
    this.burnt.fill(0);
    this.top.fill(0);
    this.warm.fill(0);
    this.changed(Z.x0, Z.z0, Z.x0 + Z.size, Z.z0 + Z.size);
    if (erupt)
      return this.reset0();
    if (T.applyClimate && T.TMP)
      T.applyClimate(state.game_engine.fx, true); /* the trees that burnt stand again */
  }
  restart() {
    this.restore(true);
  }
  stop() {
    this.restore(false);
    this.R.lights.put('volcano', null);
    if (this.R.groundstate)
      this.R.groundstate.setWarm(null);
    this.steam && this.steam.clear();
    this.site = null;
    this.gen = -1;
  }
  /* ---------- each frame ---------- */
  update(dt, P) {
    const T = this.R.terrain;
    if (this.failed)
      return;
    if (!this.wanted(P) || !T.heights || T.genJob) {
      if (this.site && !T.genJob) {
        if (this.gen === T.genN)
          this.stop();
        else {
          this.site = null;
          this.R.lights.put('volcano', null);
        }
      }
      return;
    }
    if (!this.live()) {
      if (!EXT_CBF && !gl.getExtension('EXT_color_buffer_half_float'))
        return;
      if (this.wait !== T.genN) { /* a new world: let its water settle first */
        this.wait = T.genN;
        this.waitT = this.R.core.time + (P.world === VOLC_WORLD ? 0 : .5);
      }
      if (this.R.core.time < this.waitT)
        return;
      try {
        this.start(P);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 700);
        if (this.R.log)
          this.R.log.add('lava', this.failed);
        return;
      }
    }
    const S = this.sim, h = 1 / 60, Z = this.site;
    S.poll();
    /* fixed steps; a slow frame runs at most 8, so a slow device sees slower lava, not a stall */
    S.acc += Math.min(dt, .1) * (P.lavaSpeed ?? 2);
    const n = Math.min(8, Math.floor(S.acc / h));
    S.acc = Math.min(S.acc - n * h, h);
    if (n > 0)
      this.advance(n, P);
    if (dt > 0 && (this.probeT -= dt) < 0) {
      this.probeT = .2;
      S.read('probe', (a, b) => this.probe(a, b));
    }
    if (dt > 0 && P.lavaLand !== false && (this.landT -= dt) < 0) {
      this.landT = 3;
      S.read('land', a => this.ground(a));
    }
    this.light(dt, P);
    const w = (P.wind ?? 40) * Math.PI / 180, ws = Math.min(9, (P.windSpeed ?? 6) * .55);
    this.steam.step(Math.min(dt, .05), { wind: [Math.cos(w) * ws, Math.sin(w) * ws], vent: [Z.cx, this.lakeY, Z.cz], power: P.lavaSpatter === false ? 0 : P.lavaPower ?? 1, steam: P.lavaSteam ?? 1, ground: (x, z) => T.heightAt(x, z) });
  }
  advance(n, P) {
    const Z = this.site, p1 = P.lavaPower ?? 1, pw = p1 + Math.max(0, p1 - 1) ** 2 * 1.1; /* past 1 it climbs faster: near the top the crater runs over on every side */
    this.sim.step(n, 1 / 60, { vent: [Z.cx, Z.cz, Z.vent], lakeR: Z.rim * .8, fill: this.lakeY, rim: this.rimY, rate: .62 * pw * (7 / Z.vent) ** 2, run: P.lavaRun ?? 1, cool: P.lavaCool ?? 1 });
    this.sim.display();
    this.k++;
  }
  /* 32 x 32 sums: where it steams, where it glows */
  probe(a, b) {
    const S = this.sim, m = 32, q = S.n / m, list = [], hot = [];
    let wet = 0;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        const c = (j * m + i) * 4, x = u => S.x0 + (i * q + u) * S.dx, z = v => S.z0 + (j * q + v) * S.dx;
        if (a[c] > .15) {
          list.push({ x: x(a[c + 1]), z: z(a[c + 2]), y: a[c + 3], w: Math.min(a[c], 14) });
          wet += a[c];
        }
        if (b[c] > .4)
          hot.push({ x: x(b[c + 1]), z: z(b[c + 2]), y: b[c + 3], w: b[c] });
      }
    this.wetN = wet;
    this.steam.sources(list);
    this.hot = hot;
  }
  /* eight lights share out the hot cells between them and slide to the middle of their share: they follow the flow without popping */
  light(dt, P) {
    const H = this.hot, L = this.lamps, N = 8;
    if (P.lavaLights === false || !H || !H.length) {
      this.R.lights.put('volcano', null);
      return;
    }
    while (L.length < Math.min(N, H.length)) {
      let best = null, bd = -1;
      for (const h of H) {
        const d = L.reduce((m, l) => Math.min(m, Math.hypot(l.x - h.x, l.z - h.z)), 1e3) * Math.sqrt(h.w);
        if (d > bd) {
          bd = d;
          best = h;
        }
      }
      L.push({ x: best.x, y: best.y, z: best.z, w: 0 });
    }
    const A = L.map(() => [0, 0, 0, 0]);
    for (const h of H) {
      let b = 0, bd = 1e9;
      L.forEach((l, i) => {
        const d = Math.hypot(l.x - h.x, l.z - h.z);
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      const a = A[b];
      a[0] += h.x * h.w;
      a[1] += h.y * h.w;
      a[2] += h.z * h.w;
      a[3] += h.w;
    }
    const k = Math.min(1, dt * 1.6), t = this.sim.time;
    L.forEach((l, i) => {
      const a = A[i];
      if (a[3] > 0) {
        l.x += (a[0] / a[3] - l.x) * k;
        l.y += (a[1] / a[3] - l.y) * k;
        l.z += (a[2] / a[3] - l.z) * k;
      }
      l.w += (Math.min(a[3], 160) - l.w) * k;
    });
    const g = P.lavaGlow ?? 1;
    this.R.lights.put('volcano', L.filter(l => l.w > .5).map((l, i) => {
      const c = 26 * Math.sqrt(l.w) * g * (1 + .07 * Math.sin(t * 5.1 + i * 2.3) + .05 * Math.sin(t * 11.7 + i));
      return { type: 'point', mode: 'forward', p: [l.x, l.y + 5.5, l.z], c: [c, c * .27, c * .045], r: 52, sprite: 0 };
    }));
  }
  /* the new rock becomes the engine's ground: only the box that changed, a little under the lava's own surface */
  ground(a) {
    if (!this.live())
      return;
    const T = this.R.terrain, Z = this.site, N = GE_N, HW = T.heights, cell = Z.cell, V = GE_MATS.indexOf('Volcanic'), M = Z.cells, t0 = performance.now(), done = [], burn = new Map();
    let x0 = 1e9, x1 = -1, z0 = 1e9, z1 = -1, area = 0, vol = 0;
    const grow = (i, j) => {
      x0 = Math.min(x0, i);
      x1 = Math.max(x1, i);
      z0 = Math.min(z0, j);
      z1 = Math.max(z1, j);
    }, bare = c => {
      for (let e = 0; e < 4; e++)
        T.PL[c * 4 + e] = 0;
      T.PL2[c * 4] = 0;
      T.PL2[c * 4 + 1] = 0;
    }, X = i => Z.x0 + (i + .5) * cell, Y = j => Z.z0 + (j + .5) * cell;
    this.warm.fill(0);
    for (let j = 1; j < M - 1; j++)
      for (let i = 1; i < M - 1; i++) {
        const q = j * M + i, so = a[q * 4], mo = a[q * 4 + 1], c = (Z.oj + j) * N + Z.oi + i, b = this.base[c];
        vol += so;
        if (b < 0 && b + so + mo > .1)
          area++;
        if (so + mo > .05) /* no snow on it or right beside it */
          for (let v = -1; v <= 1; v++)
            for (let u = -1; u <= 1; u++)
              this.warm[c + v * N + u] = Math.max(this.warm[c + v * N + u], mo > .05 ? 1 : .8);
        if (!this.burnt[q] && so + mo > .22) {
          this.burnt[q] = 1; /* trees and grass under the flow burn */
          if (b > 0) {
            bare(c);
            const k = (j >> 2) * M + (i >> 2);
            if (!burn.has(k))
              burn.set(k, { x: 0, z: 0, n: 0 });
            const B = burn.get(k);
            B.x += X(i);
            B.z += Y(j);
            B.n++;
            grow(i, j);
          }
        }
        if ((so - this.top[q] < .12 && so - this.top[q] > -.25 || so < .15 && this.top[q] < .15) && !(this.top[q] > .15 && T.ID[c] !== V))
          continue;
        done.push(q, c);
        grow(i, j);
      }
    this.newLand = area * cell * cell;
    this.land = vol * cell * cell;
    if (this.R.groundstate)
      this.R.groundstate.setWarm(this.warm);
    if (x1 < 0)
      return;
    for (let k = 0; k < done.length; k += 2) {
      const q = done[k], c = done[k + 1];
      this.top[q] = a[q * 4];
      HW[c] = this.base[c] + a[q * 4] - Math.min(.3, a[q * 4] * .5);
      T.ID[c] = V;
      if (T.BIO)
        T.BIO[c] = 0;
      bare(c);
    }
    this.changed(X(x0), Y(z0), X(x1), Y(z1), [...burn.values()].map(b => ({ x: b.x / b.n, z: b.z / b.n, r: 1.6 + 1.25 * Math.sqrt(b.n) })));
    this.landMs = performance.now() - t0;
  }
  /* ---------- drawing ---------- */
  on(X) {
    return this.live() && X.geoOn && this.k > 0 && !this.failed;
  }
  /* the sea's planar reflection draws the world a second time through X.world: the lava goes along */
  mirror(X) {
    if (!this.on(X) || !X.world)
      return;
    const w = X.world, S = this;
    X.world = function (U, mir) {
      const r = w.apply(this, arguments);
      if (mir)
        S.face.draw(S.sim, U, { rows: 160, glow: X.P.lavaGlow ?? 1 });
      return r;
    };
  }
  draw(X) {
    if (!this.on(X) || !X.g)
      return;
    target(X.g);
    this.face.draw(this.sim, { ...X.U, uVP: X.VP }, { rows: this.rows, glow: X.P.lavaGlow ?? 1 });
  }
  drawAir(X) {
    if (!this.on(X) || !X.fin || (X.P.lavaAir ?? 1) <= 0)
      return;
    this.air.draw(X, X.U, this.sim, this.hot, this.face.T[1], X.P);
  }
  drawSteam(X) {
    if (!this.on(X) || !X.fin || (X.P.lavaSteam ?? 1) <= 0 && X.P.lavaSpatter === false)
      return;
    this.steam.draw(X, { ...X.U, uVP: X.VP, uAirW: { tex: this.air.W[0].tex }, uGrid: [this.sim.x0, this.sim.z0, this.sim.size, (X.P.lavaAir ?? 1) > 0 ? 1 : 0] }, this.face.T[1], X.P.lavaGlow ?? 1);
  }
  report() {
    const Z = this.site;
    return { erupting: this.live(), at: Z ? [Math.round(Z.cx), Math.round(Z.cz)] : null, time: +(this.sim ? this.sim.time : 0).toFixed(1), rock_m3: Math.round(this.land), newLand_m2: Math.round(this.newLand), steaming: +this.wetN.toFixed(1), puffs: this.steam ? this.steam.A.length : 0, lights: this.lamps.length, landMs: +this.landMs.toFixed(1), failed: this.failed };
  }
  line() {
    const r = this.report();
    return !r.erupting && !r.failed ? 'volcano: quiet' : `lava: ${r.time} s · ${r.rock_m3} m3 of rock · ${r.newLand_m2} m2 of new land · steam ${r.steaming}` + (r.failed ? ' · FAILED ' + r.failed : '');
  }
}
Predator.auto(VolcanoSystem, 'Volcano');
GameEngine.schema.Volcano = { volcano: { v: GE_VOLC_WHEN[0], options: GE_VOLC_WHEN, label: 'Volcano erupts (Erupting: the highest mountain of any island)' }, lavaPower: [1, 0, 3, .01, 'Eruption strength (0 = the vent stops; past 2 the crater runs over its rim)'], lavaSpeed: [2, .25, 4, .05, 'Lava time (\u00d7)'], lavaRun: [1, .2, 3, .05, 'Runniness (\u00d7)'],
  lavaCool: [1, .1, 4, .05, 'Cooling (\u00d7)'], lavaAir: [1, 0, 4, .05, 'Volumetric glow: the air over the lava (\u00d7, 0 = off)'], lavaAirH: [14, 4, 40, 1, 'Volumetric glow: how high it reaches (m)'], lavaShimmer: [1, 0, 3, .05, 'Heat shimmer over the lava (\u00d7)'],
  lavaLights: { v: true, label: 'The flow lights the land round it' }, lavaSteam: [1, 0, 2, .05, 'Steam and gas (\u00d7)'], lavaSpatter: { v: true, label: 'Fountain in the vent, bursts at the shore' }, lavaLand: { v: true, label: 'Cooled lava becomes real ground (shoreline, collision)' },
  _note: 'The glow setting is "Lava: glow" under Water. The preset "Volcano island: lava into the ocean" is the whole demo.' };
