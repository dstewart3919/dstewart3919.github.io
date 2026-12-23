/* =====================================================================
   Predator Engine · worldgen · terrain rules (worldgen/terrain_rules.js): class WorldRulesSystem (WorldRules).
   Rules that shape the generated world after its heights are made, each a setting (group "Terrain rules"); with the defaults the world looks as before.
   beach profile   Beach: steeper (0 = today's gentle shelf). The generator's coastal shelf curve (worldgen/generate.js) bends less, or the other way,
           and the waterline is relaxed fewer times (worldgen/erosion.js coastFinish), so the sand rises faster out of the sea. A rebuild.
   ring road       the island's ring road is kept clear of the swash zone (setting: with a steeper beach (default), always, off): each point is moved inland until its seaward edge stands above the highest
           the run-up can climb (renderer swashU: 3.5 m at most, and the wet band above it) and it is a set distance from the waterline
           (a wave spends its push about 16 m in on a flat shore). The setting is that distance; points already clear do not move.
   cliff map       a derived map made from the height field on the 256 grid every time the world is built (cache hit or not) and when the land changes
           at run time: cliff (steepest drop past the slope setting), overhang lip (a cliff top standing out above its neighbours: convex),
           cliff foot (the ground just below a cliff: concave, where loose rock lands) and ridge (convex on a wider scale). It is a texture
           too, shown in View "Cliff map", and it is read by the material rules (Cliff rock) and by the rocks system (cliff and mountain-slab
           rocks stand on its cliffs: rocks/ge_rocks.js asks rockSlope).
   erosion ground  the wear, deposit and flow maps the erosion leaves (G.relLow, v55) steer the ground: scree under cliffs where the rain wore and
           dropped rock, bare rock on worn ridges, richer soil and more plants along the drainage lines. Amount 0 = off.
   climate brushes three more editor tools: paint a temperature, paint a moisture (each pulls the painted offsets, G.TO / G.WO, toward the value
           in the brush settings) and clear the climate painting.
   seasons         a season (or a slow cycle) shifts the whole temperature map: the climate's biomes follow (the snow line of the rules moves),
           the ground's snow height moves by the shift over the lapse rate, and green leaves and blades take the season's tint.
           Snow lying as a material state is not done here.
   ===================================================================== */
GE_TOOLS.push('Climate: paint temperature', 'Climate: paint moisture', 'Climate: clear painting');
GE_VIEWS.push('Cliff map (cliffs, overhang lips, feet, ridges)');
const GE_SEASONS = ['Off', 'Spring', 'Summer', 'Autumn', 'Winter', 'Cycle (slow)'];
class WorldRulesSystem extends PESystem {
  static key = 'worldRules';
  static needs = ['terrain', 'water', 'roads'];
  static uses = ['rocks', 'commands', 'events']; /* asked for when they are there */
  constructor() {
    super('worldgen.rules', { label: 'Terrain rules: beach profile, cliff map, erosion ground, climate brushes, seasons', file: 'worldgen/terrain_rules.js', groups: ['Terrain rules'] });
    this.cliff = null;
    this.seasonT = 0;
    this.tint = [1, 1, 1, 0];
    this.stat = {};
    this.ringStat = null;
    this.hSig = '';
    this.applied = 0;
    this.plT = 0;
    this.sigs = '';
    this.cliffTex = null;
    this.H = null;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { seasonT: 'seasonT', CLIFF: 'cliff' }, { wgRing: 'ring', wgAfterBake: 'afterBake', wgBiomes: 'biomes', wgDab: 'dab', rockSlope: 'rockSlope', cliffAt: 'cliffAt' });
    R.commands.on('worldrules', () => this.report(), 'worldrules: the cliff map, erosion ground, ring road clearance and season in numbers');
    GE.worldRules = () => this.report();
    if (R.events) {
      if (typeof GE_EVENTS !== 'undefined' && !GE_EVENTS.includes('terrainChanged'))
        GE_EVENTS.push('terrainChanged');
      R.events.on('terrainChanged', () => {
        this.hSig = '';
      });
    }
    Predator.step('worldgen.rules', 'cliff map kept with the land; seasons; terrain-rule settings re-apply the climate', (dt, t, P) => this.step(dt, P), 55);
    const self = this;
    Predator.uniforms('worldgen.rules', 3, function (X) {
      const o = { uCliff: { tex: self.tex() }, uCliffV: { i: Math.max(0, GE_VIEWS.indexOf('Cliff map (cliffs, overhang lips, feet, ridges)')) }, uSeas: self.tint };
      if (self.seasonT && X && X.P && X.P.snowH != null)
        o.uSnowH = X.P.snowH - clamp(self.seasonT / Math.max(X.P.lapse || .3, .05), -250, 250); /* the snow line moves with the season */
      return o;
    });
  }
  /* ---------- the cliff map ---------- */
  tex() {
    if (!this.cliffTex) {
      const t = this.cliffTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    return this.cliffTex;
  }
  landSig() {
    const H = this.R.terrain.heights;
    if (!H)
      return '';
    let s = 0;
    for (let i = 0; i < 512; i++)
      s += H[(i * 1021 + 7) % H.length] * (i % 13 + 1);
    return H.length + '|' + s.toFixed(3) + '|' + this.R.terrain.size;
  }
  buildCliff(P) {
    const N = GE_N, HW = this.R.terrain.heights;
    if (!HW)
      return;
    const t0 = performance.now(), cell = this.R.terrain.size / N, thr = P.cliffSlope ?? 1.2, n2 = N * N;
    const C = this.cliff && this.cliff.cliff.length === n2 ? this.cliff : { cliff: new Float32Array(n2), over: new Float32Array(n2), foot: new Float32Array(n2), ridge: new Float32Array(n2), slope: new Float32Array(n2) };
    const { cliff, over, foot, ridge, slope } = C;
    cliff.fill(0);
    over.fill(0);
    foot.fill(0);
    ridge.fill(0);
    slope.fill(0);
    const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
    for (let j = 2; j < N - 2; j++)
      for (let i = 2; i < N - 2; i++) {
        const c = j * N + i, h = HW[c];
        let sm = 0;
        for (const d of D) {
          const g = Math.abs(h - HW[c + d[1] * N + d[0]]) / (d[2] * cell);
          if (g > sm)
            sm = g;
        } /* the steepest step to a neighbour: a cliff one or two cells wide still shows */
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
    /* the foot reaches a few cells out from under a cliff, downhill only: where fallen rock comes to rest */
    const R = 3; /* spread out from each cliff cell (few) rather than gathered at every cell */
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
            const d = Math.hypot(a, b);
            if (d > R + .5)
              continue;
            const v = cq * (1 - d / (R + 1.5));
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
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, T);
    this.cliff = C;
    this.hSig = this.landSig();
    this.stat.cliff = { cells: nc, overhang: no, feet: nf, pct: +(100 * nc / n2).toFixed(2), ms: +(performance.now() - t0).toFixed(1) };
    this.nBuild = (this.nBuild || 0) + 1;
  }
  cliffAt(x, z) {
    const C = this.cliff;
    if (!C)
      return 0;
    const N = GE_N, i = clamp(Math.round((x / this.R.terrain.size + .5) * N - .5), 0, N - 1), j = clamp(Math.round((z / this.R.terrain.size + .5) * N - .5), 0, N - 1);
    return C.cliff[j * N + i];
  }
  /* the rocks' slope: on the cliff map's cliffs the ground counts as a wall, so the cliff and mountain-slab rocks stand there (setting Rocks on cliffs) */
  rockSlope(x, z, sl) {
    const P = this.P;
    if (!P || !P.cliffRocks || !this.cliff)
      return sl;
    const k = this.cliffAt(x, z);
    return k > .5 ? Math.max(sl, .6 + .4 * k) : sl;
  }
  /* ---------- world build hooks ---------- */
  /* the ring road (generate.js): rr = radius of each of M points (fraction of the half span hs), moved inland where it is too near the swash */
  ring(P, rr, M, hs) {
    const mode = P.ringClear || 'With a steeper beach';
    this.ringStat = null;
    if (!P.baseWater || mode === 'Off' || (mode === 'With a steeper beach' && !(P.beachSteep > 0)))
      return;
    const clr = P.roadSwashClear ?? 22, half = 3.75, top = 3.5 * 1.35 + .2 + .8, need = (clr + half) / hs, st = .002;
    let moved = 0, maxIn = 0;
    const h = (th, r) => this.R.terrain.heightAt(Math.cos(th) * r * hs, Math.sin(th) * r * hs);
    for (let a = 0; a < M; a++) {
      const th = a / M * 6.2832, r0 = rr[a];
      let r = r0, rw = r0;
      while (rw < 1 && h(th, rw) >= .3)
        rw += st; /* the waterline straight out to sea */
      if (rw < 1 && rw - r < need)
        r = rw - need;
      for (let k = 0; k < 200 && r > .15 && h(th, r + half / hs) < top; k++)
        r -= st; /* the seaward edge above the highest run-up */
      if (r < r0 - 1e-6) {
        rr[a] = r;
        moved++;
        maxIn = Math.max(maxIn, (r0 - r) * hs);
      }
    }
    if (moved) {
      for (let k = 0; k < 3; k++) {
        const q = rr.slice();
        for (let a = 0; a < M; a++)
          rr[a] = Math.min(q[a], (q[(a + M - 1) % M] + q[a] * 2 + q[(a + 1) % M]) / 4);
      }
    } /* smoothed, never back toward the sea */
    this.ringStat = { moved, of: M, maxInland: +maxIn.toFixed(1), clear: clr };
  }
  afterBake(P) {
    this.P = P;
    this.H = this.R.terrain.H;
    this.buildCliff(P);
    this.measureRing(P);
    if (this.R.water.seaBase) {
      const HW = this.R.terrain.heights, bh = P.beachH ?? 4.5;
      let n = 0;
      for (let c = 0; c < HW.length; c++)
        if (HW[c] > 0 && HW[c] < bh && !(this.R.terrain.RC && this.R.terrain.RC[c] > .3))
          n++;
      this.beachArea = Math.round(n * (this.R.terrain.size / GE_N) ** 2);
    }
    else
      this.beachArea = null; /* land between the sea and the top of the sand (m²): a steeper beach makes less */
    if ((P.eroBiome || 0) > 0 || P.cliffMat) {
      this.pass(P, true);
      for (const r of this.R.terrain.roads)
        this.R.roads.roadVerge(P, r);
      this.R.water.compose(P);
      this.R.terrain.dPl = true;
    }
  }
  /* the climate's biomes (climate.js) end here: the erosion and cliff rules on the cells the climate owns. Skipped while a new world is still being built
     (its relief maps are not made yet: afterBake runs the rules then) */
  biomes(P, plants) {
    if (this.R.terrain.TO) {
      this.TOs = Float32Array.from(this.R.terrain.TO);
      this.WOs = Float32Array.from(this.R.terrain.WO);
    } /* the painted offsets the climate maps were just made with: the brushes aim from them */
    if (this.H !== this.R.terrain.H || !this.R.terrain.H)
      return;
    if (this.hSig !== this.landSig())
      this.buildCliff(P);
    this.pass(P, plants);
  }
  pass(P, plants) {
    const k = P.eroBiome || 0, cm = !!P.cliffMat, C = this.cliff;
    this.stat.ground = null;
    if ((!k && !cm) || !C)
      return;
    const N = GE_N, HW = this.R.terrain.heights, ID = this.R.terrain.ID, PL = this.R.terrain.PL, PL2 = this.R.terrain.PL2, BIO = this.R.terrain.BIO, RL = this.R.terrain.relLow, s = P.seed || 1, sea = this.R.water.seaBase, bh = sea ? (P.beachH ?? 4.5) : 0, cold = new Set([5, 12, 13, 15, 18]), rich = { 9: 2, 14: 9, 2: 3 };
    let nS = 0, nR = 0, nD = 0, nC = 0;
    for (let j = 3; j < N - 3; j++)
      for (let i = 3; i < N - 3; i++) {
        const c = j * N + i;
        if (!BIO[c])
          continue;
        const e = HW[c];
        if (sea && e < bh + .5)
          continue;
        const jt = geH(i, j, s + 91), cl = C.cliff[c];
        if (cm && cl > .5 + .2 * (jt - .5)) {
          ID[c] = 4;
          nC++;
          if (plants) {
            PL[c * 4] *= .1;
            PL[c * 4 + 1] *= .1;
            PL[c * 4 + 2] *= .2;
            PL2[c * 4] *= .15;
            PL2[c * 4 + 1] = 0;
          }
          continue;
        } /* cliff rock */
        if (!k || !RL)
          continue;
        const w = RL.wear[c], d = RL.dep[c], f = RL.flow[c];
        const sc = C.foot[c] * (.35 + .65 * geSS(.08, .45, Math.max(w, d))); /* scree: under a cliff, where the rain wore rock and dropped it */
        if (sc * k * 1.5 > .3 + .35 * jt) {
          ID[c] = 17;
          nS++;
          if (plants) {
            PL[c * 4] *= .2;
            PL[c * 4 + 1] *= .25;
            PL[c * 4 + 2] *= .5;
            PL2[c * 4] *= .35;
            PL2[c * 4 + 1] = 0;
          }
          continue;
        }
        const rg = C.ridge[c] * geSS(.2, .6, w); /* bare rock on a worn ridge */
        if (rg * k * 1.5 > .3 + .35 * jt && !cold.has(ID[c])) {
          ID[c] = 4;
          nR++;
          if (plants) {
            PL[c * 4] *= .15;
            PL[c * 4 + 1] *= .15;
            PL[c * 4 + 2] *= .3;
            PL2[c * 4] *= .2;
            PL2[c * 4 + 1] *= .3;
          }
          continue;
        }
        const dr = geSS(.42, .8, f) * (1 - cl) * (1 - geSS(.3, .7, w)); /* drainage lines: deeper, wetter soil and more growth */
        if (dr * k > .12 && !cold.has(ID[c])) {
          nD++;
          const a = Math.min(1, dr * k);
          if (a > .4 + .25 * jt && rich[ID[c]] !== undefined)
            ID[c] = rich[ID[c]];
          if (plants) {
            PL2[c * 4] = PL2[c * 4] + (255 - PL2[c * 4]) * a * .7;
            PL[c * 4 + 2] = PL[c * 4 + 2] + (190 - PL[c * 4 + 2]) * Math.max(0, a - .2) * .6;
            PL[c * 4 + 1] = PL[c * 4 + 1] + (200 - PL[c * 4 + 1]) * Math.max(0, a - .45) * .5;
          }
        }
      }
    this.stat.ground = { scree: nS, ridgeRock: nR, drainage: nD, cliffRock: nC, amount: k };
    this.applied++;
  }
  /* the ring road's clearance as built: lowest edge height and nearest open sea along it */
  measureRing(P) {
    const r = this.R.terrain.roads && this.R.terrain.roads[0];
    if (!r || P.world !== GE_WORLDS[0] || !P.baseWater || !this.R.terrain.OC) {
      this.ringBuilt = null;
      return;
    }
    const N = GE_N, S = this.R.terrain.size, cell = S / N, OC = this.R.terrain.OC;
    let mnH = 1e9, mnD = 1e9;
    for (let k = 0; k < r.n; k += 3) {
      const x = r.pts[k * 3], z = r.pts[k * 3 + 1];
      mnH = Math.min(mnH, this.R.terrain.heightAt(x, z));
      const ci = Math.round((x / S + .5) * N - .5), cj = Math.round((z / S + .5) * N - .5), R = Math.ceil(70 / cell);
      for (let b = -R; b <= R; b++)
        for (let a = -R; a <= R; a++) {
          const i = ci + a, j = cj + b;
          if (i < 0 || j < 0 || i >= N || j >= N || !OC[j * N + i])
            continue;
          const d = Math.hypot(a, b) * cell;
          if (d < mnD)
            mnD = d;
        }
    }
    this.ringBuilt = { minHeight: +mnH.toFixed(2), nearestSea: mnD > 1e8 ? '>70' : +mnD.toFixed(1) };
  }
  /* ---------- climate brushes (terrain/render.js dab asks first) ---------- */
  dab(ti, hit, P) {
    const name = GE_TOOLS[ti], m = name === 'Climate: paint temperature' ? 1 : name === 'Climate: paint moisture' ? 2 : name === 'Climate: clear painting' ? 3 : 0;
    if (!m)
      return false;
    if (!this.R.terrain.TO || !this.R.terrain.TMP)
      return true;
    const N = GE_N, S = this.R.terrain.size, cell = S / N, R = P.brushR / cell, ci = (hit.x / S + .5) * N - .5, cj = (hit.z / S + .5) * N - .5, s = P.brushS, TOs = this.TOs && this.TOs.length === this.R.terrain.TO.length ? this.TOs : null, WOs = this.WOs && this.WOs.length === this.R.terrain.WO.length ? this.WOs : null;
    for (let j = Math.max(2, Math.floor(cj - R)); j <= Math.min(N - 3, Math.ceil(cj + R)); j++)
      for (let i = Math.max(2, Math.floor(ci - R)); i <= Math.min(N - 3, Math.ceil(ci + R)); i++) {
        const d = Math.hypot(i - ci, j - cj) / R;
        if (d > 1)
          continue;
        const c = j * N + i, f = (1 - d * d) * (1 - d * d), q = Math.min(1, f * s * .35);
        if (m === 1) {
          const want = (P.paintTemp ?? 10) - (this.R.terrain.TMP[c] - (TOs ? TOs[c] : this.R.terrain.TO[c]));
          this.R.terrain.TO[c] = clamp(this.R.terrain.TO[c] + (want - this.R.terrain.TO[c]) * q, -60, 60);
        } /* pull the painted offset toward the one that gives the brush's temperature (the climate map is only remade after the stroke) */
        else if (m === 2) {
          const want = (P.paintWet ?? .5) - (this.R.terrain.WET[c] - (WOs ? WOs[c] : this.R.terrain.WO[c]));
          this.R.terrain.WO[c] = clamp(this.R.terrain.WO[c] + (want - this.R.terrain.WO[c]) * q, -1, 1);
        }
        else {
          this.R.terrain.TO[c] *= 1 - q;
          this.R.terrain.WO[c] *= 1 - q;
        }
      }
    this.painted = (this.painted || 0) + 1;
    return true;
  }
  /* ---------- seasons ---------- */
  /* where the year stands: 0 spring, .25 summer, .5 autumn, .75 winter; -1 no season */
  phase() {
    return this.ph ?? -1;
  }
  season(P, t) {
    const s = P.season || 'Off', amp = P.seasonAmp ?? 8;
    let ph;
    if (s === 'Off')
      return { T: 0, ph: -1 };
    if (s === 'Cycle (slow)')
      ph = ((t / (60 * Math.max(P.seasonLen ?? 20, .1))) % 1 + 1) % 1;
    else
      ph = [0, 0, .25, .5, .75][GE_SEASONS.indexOf(s)];
    return { T: amp * Math.sin(ph * 6.2832), ph };
  }
  tintOf(ph, k) {
    if (ph < 0 || !(k > 0))
      return [1, 1, 1, 0];
    const W = (c, w) => Math.max(0, 1 - Math.abs(((ph - c + 1.5) % 1) - .5) / w), au = W(.5, .18), wi = W(.75, .14), sp = W(0, .15), su = W(.25, .15); /* autumn gold, winter dull, spring fresh, late summer dry */
    const col = [1, 1, 1].map((_, i) => [1.9, 1.2, .35][i] * au + [1.05, 1, .8][i] * wi + [.8, 1.35, .55][i] * sp + [1.25, 1.25, .6][i] * su), tw = au + wi + sp + su;
    if (tw < 1e-3)
      return [1, 1, 1, 0];
    return [col[0] / tw, col[1] / tw, col[2] / tw, clamp((au * .8 + wi * .55 + sp * .3 + su * .25) * k, 0, 1)];
  }
  step(dt, P) {
    this.P = P;
    if (!this.R.terrain.heights)
      return;
    if (this.H === this.R.terrain.H && this.hSig && this.hSig !== this.landSig() && (this.R.core.time - (this.lastSigT || 0)) > 1) {
      this.lastSigT = this.R.core.time;
      this.buildCliff(P);
    } /* the land changed (editor, craters): the cliff map follows */
    else if (this.H === this.R.terrain.H && !this.hSig)
      this.buildCliff(P);
    const se = this.season(P, this.R.core.time), Tq = Math.round(se.T * 2) / 2;
    this.tint = this.tintOf(se.ph, P.seasonTint ?? 1);
    this.ph = se.ph;
    const sig = [P.eroBiome || 0, !!P.cliffMat, P.cliffSlope ?? 1.2].join('|');
    if (sig !== this.sigs) {
      const first = !this.sigs;
      this.sigs = sig;
      if (!first && this.H === this.R.terrain.H) {
        this.cliffDirty = true;
        this.reT = this.R.core.time + .4;
        this.rePl = true;
      }
    }
    if (!!P.cliffRocks !== this.cr) {
      const first = this.cr === undefined;
      this.cr = !!P.cliffRocks;
      if (!first && this.R.rocks)
        this.R.rocks.sig = '';
    }
    if (Tq !== this.seasonT) {
      const big = Math.abs(Tq - (this.plT ?? 0)) >= 3 || P.season !== 'Cycle (slow)';
      this.seasonT = Tq;
      if (this.R.terrain.TMP) {
        this.reT = Math.min(this.reT || 1e9, this.R.core.time + (P.season === 'Cycle (slow)' ? 0 : .3));
        if (big) {
          this.rePl = true;
          this.plT = Tq;
        }
      }
    }
    if (this.reT && this.R.core.time > this.reT && this.R.terrain.TMP) {
      this.reT = 0;
      if (this.cliffDirty) {
        this.cliffDirty = false;
        this.buildCliff(P);
        if (this.R.rocks && P.cliffRocks)
          this.R.rocks.sig = '';
      }
      this.R.terrain.applyClimate(P, !!this.rePl);
      this.rePl = false;
      this.nApply = (this.nApply || 0) + 1;
    }
  }
  report() {
    const P = this.P || {};
    return { cliff: this.stat.cliff, ground: this.stat.ground, ringRoad: { moved: this.ringStat, asBuilt: this.ringBuilt }, beachSteep: P.beachSteep || 0, beachArea: this.beachArea, season: { name: P.season || 'Off', shiftC: this.seasonT, phase: this.ph, tint: this.tint.map(v => +v.toFixed(2)) },
      climatePainted: this.painted || 0, cliffBuilds: this.nBuild || 0, climateApplied: this.nApply || 0 };
  }
  line() {
    const c = this.stat.cliff, g = this.stat.ground, r = this.ringStat, b = this.ringBuilt, P = this.P || {};
    return 'terrain rules: ' + (c ? `cliff map ${c.cells} cliff cells (${c.pct}%), ${c.overhang} overhang lips, ${c.feet} feet, ${c.ms} ms` : 'no cliff map yet') + (g ? ` · erosion ground ${g.scree} scree, ${g.ridgeRock} ridge rock, ${g.drainage} drainage, ${g.cliffRock} cliff rock` : ' · erosion ground off')
      + ` · beach steeper ${P.beachSteep || 0}` + (this.beachArea != null ? ` (${this.beachArea} m² below the sand line)` : '') + (r ? ` · ring road ${r.moved}/${r.of} points moved inland (max ${r.maxInland} m)` : '') + (b ? `, lowest ${b.minHeight} m, sea ${b.nearestSea} m away` : '') + ` · season ${P.season || 'Off'} (${this.seasonT >= 0 ? '+' : ''}${this.seasonT} \u00b0C)`;
  }
}
GameEngine.schema['Terrain rules'] = { beachSteep: { v: 0, min: 0, max: 1, step: .01, label: 'Beach: steeper (0 = the gentle shelf of before)', rebuild: 1 }, ringClear: { v: 'With a steeper beach', options: ['With a steeper beach', 'Always', 'Off'], label: 'Ring road: keep it clear of the swash zone', rebuild: 1 }, roadSwashClear: { v: 22, min: 0, max: 60, step: 1, label: 'Ring road: clear of the swash, from the waterline (m)', rebuild: 1 },
  cliffSlope: [1.2, .4, 3, .05, 'Cliff map: steepness that counts as a cliff (rise per run)'], cliffMat: { v: false, label: 'Cliff rock: the cliff map paints rock on cliffs' }, cliffRocks: { v: false, label: 'Rocks: cliff and mountain-slab rocks stand on the cliff map\u2019s cliffs' },
  eroBiome: [0, 0, 1, .01, 'Erosion ground: scree, soil and plants follow wear and drainage (0 = off)'],
  paintTemp: [10, -30, 40, .5, 'Climate brush: temperature to paint (\u00b0C)'], paintWet: [.5, 0, 1, .01, 'Climate brush: moisture to paint'],
  season: { v: 'Off', options: GE_SEASONS, label: 'Season (shifts the temperature map, snow line and leaf colour)' }, seasonAmp: [8, 0, 20, .5, 'Season: swing from spring to summer (\u00b0C)'], seasonLen: [20, 1, 240, 1, 'Season cycle: one year in (minutes)'], seasonTint: [1, 0, 2, .05, 'Season: leaf and blade tint (\u00d7)'],
  _note: 'Terrain rules (worldgen/terrain_rules.js): beach profile, ring road clear of the swash, the cliff map (View: Cliff map), erosion-aware ground, climate brushes (Tool: Climate: paint temperature / moisture / clear) and seasons. Defaults keep the world as before.' };
