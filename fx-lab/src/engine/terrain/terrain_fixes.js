/* =====================================================================
   Predator Engine · terrain · fixes for carried-over terrain defects (terrain/terrain_fixes.js): class TerrainFixSystem (TerrainFix).
   Each fix is a setting in the "Terrain fixes" group; the old behaviour stays as an option (standing rule: nothing removed). The other files only call in here
   through one-line hooks (guarded, so the engine runs the old way if this file is left out).
   Land in the sun's shadow maps (shadowGround)   the cascades draw the land on a coarse grid (2 or 4 cells a step). Where the land is hollow between two grid
          points the coarse surface stands above the real ground and shades it: dark straight-edged triangles on a sunlit hillside. Default now: only
          the side of the coarse land turned away from the sun is drawn into the maps (the sunlit side only ever shaded the ground under itself), which
          removes the false triangles at no cost; hills still throw their shadows from their far side. "Full grid" draws every cell (exact, 4-16x the
          triangles). Hook: lighting/render.js passShadows.
   Waterfall sheet (fallSheet)   each column of a waterfall curtain was pushed clear of the rock on its own, so a column that met a ledge stood out metres
          beyond its neighbours: spikes and steps in the sheet. Default now: the push needed by any column is given to the whole row, so the curtain stays
          one sheet, and a column ends where its water lands (the old one could slide 32 m out along the pool floor). Hook: water/falls_system.js fallsBuild.
   Rock banks (rockBankW)   the rock bank coasts stepped from the shore up to the bank top in a single cell, so on a coast running across the grid the face
          became a staircase. Default now: the step is spread over about 2.5 cells of the land's own slope (rockBankW = 1.25 each side), so the face is
          still steep but follows the coast smoothly. Hook: worldgen/generate.js (island world).
   Boardwalk (boardwalk)   the ground under the boardwalk was filled up to its deck all the way out to sea: a 5-cell causeway with vertical sides, and the ribbon's
          edges dropped to the beach and jumped back up at the waterline. Default now: the boardwalk is a deck over the water: ground lower than the deck
          is left alone and the deck's edges stay level. Hooks: roads/roads.js roadGrade, roads/shaders.js (uBwPile).
   Road depth (roadDepth)   the road ribbon is drawn like a decal (no depth written), so any water drawn after it (the sea under the boardwalk's deck, a river
          under a bridge) covered it. Default now: the ribbon is drawn a second time into the depth buffer only (its soft edges left out), so water
          below a deck stays below it. Hook: roads/roads.js drawRoads, roads/shaders.js (uRdDepth).
   Water on cliffs (waterSteep)   where a river spills over a cliff away from the curtain, its water mesh stood on the ledges of the cliff and joined the pool
          below in tall thin triangles: white spikes either side of the waterfall. Default now: lake and river water steeper than 70 degrees is not drawn
          (only waterfall curtains stand that steep). Hook: water/shaders.js (uWSteep).
   Crater lake (craterLake, craterSpring)   the flooded upper valley. The crater lake's starting water was measured on the crater's bowl before the river
          was cut, and the cut (which levels the ground within 100 m of its line) then raised the bowl's floor under that water: the lake started 3.5 m
          over its own level and its rim, and with the crater spring's full flow (92 m3/s, which the water model only carries by spreading out) the
          river below filled its valley 40 m wide, bank to bank. Default now: the bowl is kept under the lake, the water is measured after the cut (to
          the lake's own level), and the spring gives a quarter of its flow, so the river runs in its channel. Off / 1 = as before.
          Hook: worldgen/generate.js (island world).
   ===================================================================== */
const GE_SHG = ['Coarse grid, both sides (as before)', 'Coarse grid, side away from the sun', 'Full grid (every cell)'];
const GE_FSHEET = ['Each column on its own (as before)', 'One sheet (columns kept together)'];
const GE_BWALK = ['Filled causeway (as before)', 'Deck over the water (ground left alone)'];
function geTfP() {
  return typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || {};
}
class TerrainFixSystem extends PESystem {
  static key = 'terrainfix';
  static needs = ['terrain'];
  static uses = ['water', 'commands', 'roads', 'glstate']; /* asked for when they are there */
  constructor() {
    super('terrain.fixes', { label: 'Terrain fixes: shadow triangles, waterfall sheet and cliff water, rock banks, boardwalk, crater lake', file: 'terrain/terrain_fixes.js', groups: ['Terrain fixes'] });
    this.stat = { sh: '', fallRows: 0, banks: 0, bwSkip: 0 };
    this.fsSig = null;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    /* the land's part of a shadow cascade (called by passShadows in place of its gridDraw) */
    this.R.core.hook('shGroundDraw', function (P, ss, vis, prog) {
      const m = Math.max(0, GE_SHG.indexOf(P.shadowGround));
      let s = ss;
      if (m === 2 && prog && prog.u && prog.u.uStride) {
        s = 1;
        gl.uniform1i(prog.u.uStride, 1);
        if (prog.u.__c)
          prog.u.__c.uStride = 1;
      }
      if (m === 1) {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
      } /* the grid's triangles wind clockwise seen from above, so seen from the sun its lit side is the back */
      this.gridDraw(s, vis);
      if (m === 1)
        gl.disable(gl.CULL_FACE);
      if (s !== ss) {
        gl.uniform1i(prog.u.uStride, ss);
        if (prog.u.__c)
          prog.u.__c.uStride = ss;
      }
      S.stat.sh = GE_SHG[m];
    });
    /* the waterfall curtain as one sheet; null = the old mesh */
    this.R.core.hook('fallsMeshAlt', function (P, L) {
      return GE_FSHEET.indexOf(P.fallSheet) === 0 ? null : S.fallsSheet(L);
    });
    /* the island's rock banks: a smooth step (null = the old one-cell step) */
    this.R.core.hook('rockBankFn', function (P, E) {
      const w = P.rockBankW ?? 1.25;
      return w > 0 ? S.bankFn(E, w) : null;
    });
    /* the boardwalk: true = leave this cell's ground alone (lower than the deck, over the water) */
    this.R.core.hook('bwPiles', function (P, h, y) {
      if (GE_BWALK.indexOf(P.boardwalk) === 0)
        return false;
      if (h < y - .3) {
        S.stat.bwSkip++;
        return true;
      }
      return false;
    });
    /* the road ribbon once more, into the depth buffer only, so water drawn later stays under a deck */
    this.R.core.hook('roadDepthPass', function (pr, R) {
      const P = geTfP();
      if (P.roadDepth === false || !pr.u.uRdDepth)
        return;
      const cm = S.R.glstate && S.R.glstate.colorMaskNow() || gl.getParameter(gl.COLOR_WRITEMASK); /* v209: from the state cache; asking the driver stops the frame until it has caught up */
      gl.colorMask(false, false, false, false);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.uniform1f(pr.u.uRdDepth, 1);
      S.R.roads.roadDraw();
      gl.uniform1f(pr.u.uRdDepth, 0);
      gl.colorMask(cm[0], cm[1], cm[2], cm[3]);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      S.stat.rdDepth = (S.stat.rdDepth || 0) + 1;
    });
    this.R.core.hook('craterSpring', function (P) {
      return clamp(P.craterSpring ?? .25, 0, 1);
    });
    /* the crater lake after the river is cut: the bowl back under the lake, and its water to the lake's level (Lh - 0.7) */
    this.R.core.hook('craterFix', function (P, E, W0, Lc, rl, Lh) {
      if (P.craterLake === false)
        return;
      const N = GE_N, U = i => (i + .5) / N * 2 - 1;
      let n = 0;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const dl = Math.hypot(U(i) - Lc[0], U(j) - Lc[1]);
          if (dl >= rl * 1.1)
            continue;
          const c = j * N + i;
          if (dl < rl) {
            const q = dl / rl;
            E[c] = Math.min(E[c], Lh - .9 - 3.5 * (1 - q * q));
          }
          W0[c * 4] = Math.max(0, Lh - .7 - E[c]);
          n++;
        }
      S.stat.crater = n;
    });
    Predator.uniforms('terrain.fixes', 2, X => {
      const P = X && X.P || geTfP();
      return { uBwPile: GE_BWALK.indexOf(P.boardwalk) === 0 ? 0 : 1, uWSteep: P.waterSteep === false ? 0 : .34 };
    });
    /* a change of waterfall sheet rebuilds the curtains (the falls are found again from the baked water) */
    Predator.step('terrain.fixes', 'waterfall sheet setting', (dt, t, P) => {
      const k = P.fallSheet || '';
      if (k !== S.fsSig) {
        if (S.fsSig !== null && this.R.water)
          this.R.water.fallsKey = '';
        S.fsSig = k;
      }
    }, 44);
    R.commands.on('terrainfix', () => this.line(), 'terrain fixes: which are on');
  }
  /* the curtain mesh, same layout as fallsMesh (water/falls_system.js), but every column of a row is pushed out from the rock by the same amount */
  fallsSheet(L) {
    const V = [], I = [];
    let base = 0, rows = 0;
    L.forEach((F, fi) => {
      const [dx, dz] = F.dir, px = -dz, pz = dx, K = Math.max(6, Math.round(F.w / 1.1)), MR = 30, g = 9.81, tEnd = Math.sqrt(2 * (F.h + 2) / g), PU = new Float32Array(MR + 1), cols = [];
      const at = (u, r, push) => {
        const t = tEnd * Math.pow(r / MR, 1.35), fall = .5 * g * t * t, fl = 1 + .18 * Math.min(1, fall / F.h), out = F.v0 * t + push;
        return [F.lip[0] + dx * out + px * (u - .5) * F.w * fl, F.lip[1] + .05 - fall, F.lip[2] + dz * out + pz * (u - .5) * F.w * fl, fall];
      };
      /* push a point out from the rock while the ground still falls away in front of it (the cliff face); where it rises instead the water has
         landed (the floor of the pool, the far bank): {q, push, landed}. The old mesh kept pushing up to 32 m there, out across the pool */
      const clear = (u, r, push) => {
        let q = at(u, r, push);
        for (let s = 0; s < 80; s++) {
          const h = this.R.terrain.heightAt(q[0], q[2]);
          if (q[1] >= h + .5 + .03 * q[3])
            return { q, push, landed: false };
          const q2 = at(u, r, push + .4);
          if (this.R.terrain.heightAt(q2[0], q2[2]) > h - .02)
            return { q, push, landed: true };
          push += .4;
          q = q2;
        }
        return { q, push, landed: false };
      };
      const end = q => q[1] < Math.max(this.R.terrain.heightAt(q[0], q[2]), this.R.water.waterAt(q[0], q[2])) - .6;
      /* pass 1: the push each column needs, row by row (as the old mesh found it, up to where its water lands); the row takes the largest */
      for (let i = 0; i <= K; i++) {
        const u = i / K;
        let push = 0, r = 0;
        for (; r <= MR; r++) {
          const c = clear(u, r, push);
          if (c.landed && r > 2)
            break;
          push = c.push;
          PU[r] = Math.max(PU[r], push);
          if (end(c.q) && r > 2)
            break;
        }
      }
      for (let r = 1; r <= MR; r++)
        PU[r] = Math.max(PU[r], PU[r - 1]); /* the sheet only moves outward as it falls */
      /* pass 2: the sheet; a column ends where its water lands or goes under */
      const rowsOf = [];
      for (let i = 0; i <= K; i++) {
        const u = i / K, out = [];
        for (let r = 0; r <= MR; r++) {
          const c = clear(u, r, PU[r]), q = c.q, gy = Math.max(this.R.terrain.heightAt(q[0], q[2]), this.R.water.waterAt(q[0], q[2]));
          if ((c.landed || q[1] < gy - .6) && r > 2) {
            out.push([q[0], Math.min(q[1], gy - .6), q[2], q[3]]);
            break;
          }
          out.push(q);
        }
        rowsOf.push(out);
      }
      rowsOf.forEach((rw, i) => {
        const u = i / K;
        rw.forEach((q, r) => {
          const a = rw[Math.max(0, r - 1)], b = rw[Math.min(rw.length - 1, r + 1)], n = gr.nrm(gr.crs([px, 0, pz], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
          V.push(q[0], q[1], q[2], n[0], n[1], n[2], u, r / MR, q[3], (u - .5) * F.w, fi, F.h, F.w, clamp(F.flow / 6, .45, 1));
        });
        cols[i] = rw.length;
        rows += rw.length;
      });
      let a0 = base;
      for (let i = 0; i < K; i++) {
        const b0 = a0 + cols[i], n = Math.min(cols[i], cols[i + 1]);
        for (let r = 0; r < n - 1; r++)
          I.push(a0 + r, b0 + r, a0 + r + 1, a0 + r + 1, b0 + r, b0 + r + 1);
        a0 = b0;
      }
      base += cols.reduce((s, v) => s + v, 0);
    });
    this.stat.fallRows = rows;
    return { V: new Float32Array(V), I: new Uint32Array(I) };
  }
  /* the rock bank's step from the shore (e0 below a quarter metre) to the bank top (e0 + bank), spread over 2w cells of the land's own slope there */
  bankFn(E, w) {
    const N = GE_N, gm = new Float32Array(N * N);
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const c = j * N + i;
        gm[c] = .5 * Math.hypot(E[c + 1] - E[c - 1], E[c + N] - E[c - N]);
      }
    const S = this;
    S.stat.banks = 0;
    return (c, e0, bank) => {
      const g = Math.max(gm[c], .12), k = geSS(-1, 1, (e0 - .25) / (g * w));
      if (k > 0 && k < 1)
        S.stat.banks++;
      const er = (e0 * 1.7 - .5) * (1 - k) + (e0 + bank) * k, f = geSS(-12, -8, e0) * geSS(40, 36, e0);
      return e0 + (er - e0) * f;
    };
  } /* f: faded in from the ends of the bank's height range (-12 and 40 m: the old cut there left a 7 m step under the sea) */
  line() {
    const P = geTfP(), s = this.stat;
    return 'terrain fixes: shadow land ' + (P.shadowGround || GE_SHG[1]) + ' · waterfall ' + (P.fallSheet || GE_FSHEET[1]) + (s.fallRows ? ' (' + s.fallRows + ' curtain points)' : '') + ' · rock banks ' + ((P.rockBankW ?? 1.25) > 0 ? 'step over ' + (2 * (P.rockBankW ?? 1.25)) + ' cells (' + s.banks + ' cells)' : 'one-cell step') + ' · boardwalk ' + (P.boardwalk || GE_BWALK[1]) + (s.bwSkip ? ' (' + s.bwSkip + ' cells left)' : '') + ' · road depth ' + (P.roadDepth === false ? 'off' : 'on') + ' · cliff water ' + (P.waterSteep === false ? 'drawn' : 'hidden') + ' · crater lake ' + (P.craterLake === false ? 'as before' : 'refilled (' + (s.crater || 0) + ' cells)') + ', spring x' + (P.craterSpring ?? .25);
  }
}
GameEngine.schema['Terrain fixes'] = { shadowGround: { v: GE_SHG[1], options: GE_SHG, label: 'Land in the sun shadow maps (both sides: dark triangles on sunlit hills)' },
  fallSheet: { v: GE_FSHEET[1], options: GE_FSHEET, label: 'Waterfall curtain (each column on its own: spikes where a column met a ledge)' },
  rockBankW: { v: 1.25, min: 0, max: 3, step: .05, label: 'Rock bank coasts: the step spread over this many cells each side (0 = the old one-cell step, a staircase across the grid)', rebuild: 1 },
  waterSteep: { v: true, label: 'Hide lake and river water steeper than 70 degrees (off: white spikes down cliffs beside a waterfall)' },
  boardwalk: { v: GE_BWALK[1], options: GE_BWALK, label: 'Boardwalk over the sea (filled: a causeway, and steps at the waterline)', rebuild: 1 },
  roadDepth: { v: true, label: 'Roads write depth (off: water drawn later covered a boardwalk or bridge deck)' },
  craterLake: { v: true, label: 'Island crater lake: bowl kept and water measured after the river is cut (off: it started 3.5 m too high and flooded the valley)', rebuild: 1 },
  craterSpring: { v: .25, min: 0, max: 1, step: .05, label: 'Island crater spring (1 = as before: the upper valley flooded bank to bank)', rebuild: 1 },
  _note: 'Fixes for terrain defects carried over from earlier versions. Each keeps the old behaviour as an option.' };
