/* =====================================================================
   Predator Engine · navigation (nav/ge_nav.js): class NavSystem (Nav). v180.
   A walking map of the island for paths, built from the land and what stands on it, the way a person on foot would see it:
   grid       one cell per height cell by default (Navigation: grid size 128, 256 or 512 a side). Each cell is one of
          walk     open ground; its cost grows with the slope (squared, up to the steepest walkable slope)
          road     a road (the road mask under a road mesh, or a painted road surface, material 20-23): cheaper than open ground, so paths keep to roads
          wade     shallow water (a stream, the swash): walkable, slower
          water    water deep enough to swim (more than 1.1 m, where the player starts to swim): blocked, or a costly swim (setting)
          steep    steeper than the walkable slope: blocked
          blocked  under something solid: a collidable rock (rock-smasher), a sea stack, a placed or floating object low enough to walk into,
               a trunk thick enough to fill the cell. Thinner trunks and bushes only add cost (you go round or push through).
          edge     the outer rim of the map
   sources    heights and material ids (GameEngine.HW, .ID), still water (stillWaterAt), rocks (Rocks.list, the collidable ones), sea stacks (props),
        and the spatial index's layers: 'object', 'trunk', 'bush' (Spatial.box), so anything filed there later counts too.
   rebuilt    all of it when the world is made again or the nav settings, rocks, plants or objects change; only the box that changed when the height map
        changes at run time: the 'terrainChanged' event (GameEngine.terrainChanged, the shared contract) and, as a safety net, a cheap check of the
        height map in 16 x 16 tiles twice a second (brush edits, roads), so an edit anywhere rebuilds just its tiles.
   paths      GameEngine.navPath(ax,az,bx,bz) -> {ok, points:[[x,y,z]...], length, cost, searched, ms}: A* over the grid, eight neighbours, no cutting
        corners past a blocked cell, uphill climbing costs extra; an end on a blocked cell moves to the nearest open one; the path is pulled
        straight where the line of sight is clear (setting). GameEngine.navCell(x,z) says what one spot is.
   debug      setting "Navigation: draw on the ground": the walkable map (green open ground fading to orange with cost, blue water, red steep, purple
        blocked, grey road, cyan wading), the last path (a yellow ribbon), or both; one translucent mesh over the land, one draw.
   Commands: nav (stats), nav path ax az bx bz, nav walk bx bz (the player follows a path there; nav walk stop). Report line: Nav.line().
   ===================================================================== */
const GE_NAV_COL = [[60, 200, 80], [170, 170, 185], [80, 220, 235], [40, 90, 230], [230, 50, 40], [190, 60, 220], [30, 30, 30]];
const GE_NAV_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform vec3 uEye; uniform float uMode; ${GE_BEND} out vec3 vP; out vec4 vC;
  void main(){ vec3 p=aP; vC=aC; if(uMode<.5){ float w=max(.7,length(aP-uEye)*.005); p.xz+=aC.xy*aC.z*w; vC=vec4(1.,.85-.45*aC.w,.1+.2*aC.w,.95); }   /* the path ribbon: as wide as a few pixels at any distance */
    vP=p; gl_Position=uVP*vec4(geBend(p),1.); }`;
const GE_NAV_FS = `#version 300 es
  precision highp float; precision highp sampler2D; in vec3 vP; in vec4 vC; uniform sampler2D uMap; uniform vec4 uGrid; uniform float uMode; out vec4 o;
  void main(){ if(uMode<.5){ o=vC; return; }   /* the path ribbon: its own colour */
    vec2 uv=(vP.xz/uGrid.x+.5); vec4 c=texture(uMap,uv); vec2 f=fract(uv*uGrid.y), w=fwidth(uv*uGrid.y); float line=1.-min(1.,min(min(f.x,1.-f.x)/max(w.x,1e-4),min(f.y,1.-f.y)/max(w.y,1e-4)));
    o=vec4(c.rgb*(1.-.35*line),c.a*uGrid.z); }`;
class NavSystem extends PESystem {
  static key = 'nav';
  static needs = ['events', 'spatial', 'terrain', 'water', 'player', 'vegetation', 'roads', 'destruct', 'planet', 'lighting'];
  static uses = ['commands', 'rocks', 'props']; /* asked for when they are there */
  static persist = ['walk', 'last']; /* reload keeps a path being walked */
  constructor() {
    super('ai.nav', { label: 'Navigation: walkable map and paths', file: 'nav/ge_nav.js', groups: ['Navigation'] });
    this.g = null;
    this.sig = '';
    this.tileSum = null;
    this.queue = [];
    this.stat = {};
    this.last = null;
    this.walk = null;
    this.dbg = { dirty: true };
    this.nLocal = 0;
    this.nFull = 0;
  }
  isOn(P) {
    return P.nav !== false;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const N = this;
    if (typeof GE_EVENTS !== 'undefined' && !GE_EVENTS.includes('terrainChanged'))
      GE_EVENTS.push('terrainChanged'); /* the destructible-terrain contract's event (it may come from another system) */
    R.events.on('terrainChanged', e => {
      if (e && isFinite(e.x0))
        this.queue.push([e.x0, e.z0, e.x1, e.z1]);
    });
    Predator.expose(this.G, this, {}, { navPath: 'path', navCell: 'cell' });
    Predator.step('ai.nav', 'navigation: build, local rebuilds, path following', (dt, t, P) => this.update(dt, P), 96);
    Predator.define({ passNav(X) {
        N.draw(this, X);
      } });
    Predator.pass({ fn: 'passNav', sys: 'ai.nav', label: 'navigation debug overlay', reads: 'P g geoOn VP U', makes: '', at: 106.5 });
    R.commands.on('nav', (a, ...r) => this.command(a, r), 'navigation: stats | nav path ax az bx bz | nav walk bx bz (the player follows the path) | nav walk stop | nav rebuild');
    if (typeof GE !== 'undefined')
      GE.nav = (a, ...r) => this.command(a, r);
  }
  command(a, r = []) {
    const n = r.map(Number);
    if (a === 'path') {
      const p = this.path(n[0], n[1], n[2], n[3]);
      return { ...p, points: p.points && p.points.length > 24 ? [...p.points.slice(0, 12), '...', ...p.points.slice(-12)] : p.points };
    }
    if (a === 'walk') {
      if (r[0] === 'stop') {
        this.walk = null;
        return 'stopped';
      }
      const Y = this.R.player.ply;
      if (!Y || !Y.on)
        return { error: 'no player: switch the camera to a player mode first' };
      const p = this.path(Y.pos[0], Y.pos[2], n[0], n[1]);
      if (!p.ok)
        return p;
      this.walk = { pts: p.points, i: 1, t0: this.R.core.time || 0 };
      return { walking: p.points.length, length: p.length };
    }
    if (a === 'rebuild') {
      this.sig = '';
      return 'rebuilding';
    }
    return this.report();
  }
  /* --- building -------------------------------------------------------------------------------------------------- */
  signature(P) {
    const Rk = this.R.rocks, Pr = this.R.props, SP = this.R.spatial;
    const lay = n => {
      const l = SP.L.get(n);
      return l ? l.built + ':' + l.n : '-';
    };
    return [this.R.terrain.genN, this.R.terrain.size, P.navRes, P.navMaxSlope, P.navSlopeCost, P.navWater, P.navRoad, P.navClear, this.ref(Rk && Rk.list), this.ref(this.R.vegetation.veg && this.R.vegetation.veg.ch), Pr && Pr.st && Pr.st.rocks ? Pr.st.rocks.length : '-', lay('object'), lay('trunk'), lay('bush')].join('|');
  }
  ref(o) {
    if (!o)
      return '-';
    const M = this.refs || (this.refs = new WeakMap());
    if (!M.has(o))
      M.set(o, (this.refN = (this.refN || 0) + 1));
    return M.get(o);
  } /* a number per object: a new rock list or plant set changes the signature */
  alloc(n) {
    const M = n * n;
    return { n, cs: this.R.terrain.size / n, type: new Uint8Array(M), cost: new Float32Array(M), hgt: new Float32Array(M), gnd: new Float32Array(M),
      gS: new Float32Array(M), par: new Int32Array(M), stamp: new Uint32Array(M), closed: new Uint32Array(M), run: 0, heap: new Int32Array(M + 1), hf: new Float32Array(M + 1) };
  }
  update(dt, P) {
    if (P.nav === false || !this.R.terrain.heights || !this.R.terrain.heightAt)
      return;
    const sig = this.signature(P);
    if (sig !== this.sig) {
      this.sig = sig;
      this.buildAll(P);
      return;
    }
    this.checkBand();
    if (this.queue.length) {
      const t0 = performance.now();
      let k = 0;
      while (this.queue.length && performance.now() - t0 < 6) {
        const b = this.queue.shift();
        this.rebuildBox(P, b[0], b[1], b[2], b[3]);
        k++;
      }
      if (k) {
        this.nLocal += k;
        this.stat.localMs = +(performance.now() - t0).toFixed(2);
        this.counts();
        this.dbg.dirty = true;
      }
    }
    if (this.walk)
      this.follow(P);
  }
  buildAll(P) {
    const t0 = performance.now(), n = Math.round(+P.navRes || 256);
    if (!this.g || this.g.n !== n)
      this.g = this.alloc(n);
    else
      this.g.cs = this.R.terrain.size / n;
    this.queue.length = 0;
    this.rebuildBox(P, -1e9, -1e9, 1e9, 1e9);
    this.tileSum = new Float64Array(256);
    for (let b = 0; b < 16; b++)
      this.bandSums(b, this.tileSum);
    this.nFull++;
    this.stat.buildMs = +(performance.now() - t0).toFixed(1);
    this.counts();
    this.dbg.dirty = true;
    this.last = null;
  }
  /* height and material checksums per 16 x 16 block of height cells: an edit that skipped the contract still rebuilds the blocks it touched.
     One band of 16 blocks is checked each frame (4096 cells), so the whole map is looked at every 16 frames */
  bandSums(b, out) {
    const H = this.R.terrain.heights, I = this.R.terrain.ID, N = GE_N;
    for (let t = 0; t < 16; t++)
      out[b * 16 + t] = 0;
    for (let j = b * 16; j < b * 16 + 16; j++)
      for (let i = 0; i < N; i++) {
        const c = j * N + i;
        out[b * 16 + (i >> 4)] += H[c] * (1 + (c & 7)) + (I ? I[c] * .37 : 0);
      }
  }
  checkBand() {
    if (!this.tileSum)
      return;
    const b = this.band = ((this.band || 0) + 1) & 15, s = this.tmpSum || (this.tmpSum = new Float64Array(256)), S = this.R.terrain.size, w = S / 16;
    this.bandSums(b, s);
    for (let t = b * 16; t < b * 16 + 16; t++)
      if (Math.abs(s[t] - this.tileSum[t]) > 1e-3) {
        const tx = t & 15;
        this.queue.push([-S / 2 + tx * w, -S / 2 + b * w, -S / 2 + (tx + 1) * w, -S / 2 + (b + 1) * w]);
        this.tileSum[t] = s[t];
      }
  }
  /* every cell whose centre lies in the box (plus one cell, for the slopes): ground first, then what stands on it. Heights once per cell (straight from the
     height map when the grid matches it), slopes from the neighbours */
  rebuildBox(P, x0, z0, x1, z1) {
    if (this.dynClear)
      this.dynClear(); /* v181: the moving obstacles give their cells back first (nav/nav_dynamic.js) */
    const g = this.g, n = g.n, cs = g.cs, S = this.R.terrain.size, Hh = S / 2, sea = !!this.R.water.seaBase, N = GE_N, HW = this.R.terrain.heights, same = n === N;
    const i0 = Math.max(0, Math.floor((x0 + Hh) / cs) - 1), i1 = Math.min(n - 1, Math.ceil((x1 + Hh) / cs) + 1), j0 = Math.max(0, Math.floor((z0 + Hh) / cs) - 1), j1 = Math.min(n - 1, Math.ceil((z1 + Hh) / cs) + 1);
    const maxS = Math.tan((P.navMaxSlope ?? 38) * Math.PI / 180), sW = P.navSlopeCost ?? 3, road = P.navRoad ?? .6, swim = P.navWater === 'Swim (costly)', ID = this.R.terrain.ID, WD = this.R.water.WD, OC = this.R.terrain.OC, RM = this.R.roads.RM, gnd = g.gnd;
    for (let j = Math.max(0, j0 - 1); j <= Math.min(n - 1, j1 + 1); j++)
      for (let i = Math.max(0, i0 - 1); i <= Math.min(n - 1, i1 + 1); i++)
        gnd[j * n + i] = same ? HW[j * N + i] : this.R.terrain.heightAt((i + .5) * cs - Hh, (j + .5) * cs - Hh);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = j * n + i, x = (i + .5) * cs - Hh, z = (j + .5) * cs - Hh, h = gnd[c];
        g.hgt[c] = h;
        if (i === 0 || j === 0 || i === n - 1 || j === n - 1) {
          g.type[c] = GE_NAV_T.edge;
          g.cost[c] = 1e9;
          continue;
        }
        const gx = (gnd[c + 1] - gnd[c - 1]) / (2 * cs), gz = (gnd[c + n] - gnd[c - n]) / (2 * cs), sl = Math.hypot(gx, gz), hc = same ? j * N + i : this.R.terrain.cellAt(x, z);
        let ws = sea && OC && OC[hc] ? 0 : WD && WD[hc * 4] > .05 ? HW[hc] + WD[hc * 4] : -1e9;
        if (sea && h < 0)
          ws = Math.max(ws, 0);
        const dep = ws - h; /* the still water level (stillWaterAt, inlined) */
        if (dep > 1.1) {
          g.type[c] = GE_NAV_T.water;
          g.cost[c] = swim ? 8 : 1e9;
          g.hgt[c] = ws;
          continue;
        }
        if (sl > maxS) {
          g.type[c] = GE_NAV_T.steep;
          g.cost[c] = 1e9;
          continue;
        }
        const m = ID ? ID[hc] : 0, k = sl / maxS;
        let cost = 1 + sW * k * k, t = GE_NAV_T.walk;
        if (dep > .05) {
          t = GE_NAV_T.wade;
          cost += 1.5 + dep * 2;
          g.hgt[c] = ws;
        }
        else if ((m >= 20 && m <= 23) || (RM && RM[hc])) {
          t = GE_NAV_T.road;
          cost *= road;
        } /* a road: painted, or the road mask under a road mesh */
        g.type[c] = t;
        g.cost[c] = cost;
      }
    const tO = performance.now();
    this.obstacles(P, i0, j0, i1, j1);
    this.stat.obstacleMs = +(performance.now() - tO).toFixed(1);
  }
  /* what stands on the ground: blocks a cell (its centre within the thing's radius plus the walker's clearance) or adds cost */
  obstacles(P, i0, j0, i1, j1) {
    const g = this.g, n = g.n, cs = g.cs, Hh = this.R.terrain.size / 2, clr = P.navClear ?? .35, bx0 = i0 * cs - Hh, bx1 = (i1 + 1) * cs - Hh, bz0 = j0 * cs - Hh, bz1 = (j1 + 1) * cs - Hh;
    const disk = (x, z, r, add) => {
      if (x + r + cs < bx0 || x - r - cs > bx1 || z + r + cs < bz0 || z - r - cs > bz1)
        return;
      const R = r + clr, a0 = Math.max(i0, Math.floor((x - R + Hh) / cs)), a1 = Math.min(i1, Math.floor((x + R + Hh) / cs)), b0 = Math.max(j0, Math.floor((z - R + Hh) / cs)), b1 = Math.min(j1, Math.floor((z + R + Hh) / cs));
      let hit = false;
      for (let b = b0; b <= b1; b++)
        for (let a = a0; a <= a1; a++) {
          const c = b * n + a, t = g.type[c];
          if (t >= GE_NAV_T.water && t !== GE_NAV_T.water)
            continue;
          const cx = (a + .5) * cs - Hh, cz = (b + .5) * cs - Hh;
          if (Math.hypot(cx - x, cz - z) < R) {
            if (add > 0)
              g.cost[c] += add;
            else {
              g.type[c] = GE_NAV_T.blocked;
              g.cost[c] = 1e9;
            }
            hit = true;
          }
        }
      if (!hit) {
        const a = Math.floor((x + Hh) / cs), b = Math.floor((z + Hh) / cs);
        if (a >= i0 && a <= i1 && b >= j0 && b <= j1) {
          const c = b * n + a;
          if (g.type[c] < GE_NAV_T.water)
            g.cost[c] += add > 0 ? add : .8;
        }
      }
    }; /* smaller than a cell: you go round it inside the cell */
    const Rk = this.R.rocks;
    if (Rk && Rk.list)
      for (const r of Rk.list) {
        if (!r.collide)
          continue;
        const rad = r.size * .5;
        if (rad < .35)
          disk(r.x, r.z, rad, .4);
        else
          disk(r.x, r.z, rad, 0);
      }
    const Pr = this.R.props;
    if (Pr && Pr.st && Pr.st.rocks && typeof GP_ROCKS !== 'undefined')
      Pr.st.rocks.forEach((q, k) => {
        if (GP_ROCKS[k])
          disk(q[0], q[1], GP_ROCKS[k][0], 0);
      });
    const SP = this.R.spatial, mn = [bx0 - 8, -1e6, bz0 - 8], mx = [bx1 + 8, 1e6, bz1 + 8];
    const lay = (name, fn) => {
      const L = SP.L.get(name);
      if (!L || !L.n || !L.tree)
        return;
      if (L.ids.length < L.n)
        L.ids = new Int32Array(L.n);
      const k = SP.box(name, mn, mx, L.ids);
      for (let q = 0; q < k; q++)
        fn(L.ids[q], L);
    };
    lay('trunk', (id, L) => {
      const I = L.items, o = id * 4;
      disk(I[o], I[o + 1], I[o + 2], I[o + 2] > cs * .35 ? 0 : .8);
    });
    lay('bush', (id, L) => {
      const I = L.items, o = id * 4;
      disk(I[o], I[o + 1], I[o + 2] * .7, .9);
    });
    lay('object', (id, L) => {
      if (this.dynClear && P.navDynamic !== false && L.items && L.items[id] && L.items[id].static === false)
        return; /* v181: a moving object is stamped where it is now (nav/nav_dynamic.js) */
      const B = L.B, o = id * 6, x = (B[o] + B[o + 3]) / 2, z = (B[o + 2] + B[o + 5]) / 2, r = Math.min(B[o + 3] - B[o], B[o + 5] - B[o + 2]) / 2, gy = this.R.terrain.heightAt(x, z);
      if (B[o + 1] < gy + 1.8 && B[o + 4] > gy - .5 && r < 60)
        disk(x, z, r, 0);
    });
  } /* only what you would walk into: its bottom below head height */
  counts() {
    const g = this.g, c = new Array(7).fill(0);
    for (let q = 0; q < g.type.length; q++)
      c[g.type[q]]++;
    const M = g.type.length, pc = v => +(100 * v / M).toFixed(1);
    Object.assign(this.stat, { grid: g.n, cell: +g.cs.toFixed(2), walkPct: pc(c[0] + c[1] + c[2]), roadPct: pc(c[1]), wadePct: pc(c[2]), waterPct: pc(c[3]), steepPct: pc(c[4]), blockedPct: pc(c[5]), cells: c });
  }
  /* --- queries ------------------------------------------------------------------------------------------------------ */
  idx(x, z) {
    const g = this.g, Hh = this.R.terrain.size / 2, n = g.n;
    return clamp(Math.floor((z + Hh) / g.cs), 0, n - 1) * n + clamp(Math.floor((x + Hh) / g.cs), 0, n - 1);
  }
  ok(c) {
    return this.g.cost[c] < 1e8;
  }
  cell(x, z) {
    if (!this.g)
      return null;
    const c = this.idx(x, z);
    return { type: GE_NAV_NAMES[this.g.type[c]], cost: +this.g.cost[c].toFixed(2), walkable: this.ok(c), i: c % this.g.n, j: (c / this.g.n) | 0 };
  }
  nearest(c, R = 14) {
    if (this.ok(c))
      return c;
    const g = this.g, n = g.n, ci = c % n, cj = (c - ci) / n;
    for (let r = 1; r <= R; r++) {
      let best = -1, bd = 1e9;
      for (let b = -r; b <= r; b++)
        for (let a = -r; a <= r; a++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r)
            continue;
          const i = ci + a, j = cj + b;
          if (i < 0 || j < 0 || i >= n || j >= n)
            continue;
          const q = j * n + i;
          if (this.ok(q)) {
            const d = a * a + b * b;
            if (d < bd) {
              bd = d;
              best = q;
            }
          }
        }
      if (best >= 0)
        return best;
    }
    return -1;
  }
  path(ax, az, bx, bz) {
    const t0 = performance.now(), P = typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {};
    if (!this.g)
      return { ok: false, error: 'the navigation map is not built yet' };
    const g = this.g, n = g.n, cs = g.cs, Hh = this.R.terrain.size / 2;
    const s = this.nearest(this.idx(ax, az)), e = this.nearest(this.idx(bx, bz));
    if (s < 0 || e < 0)
      return this.keep({ ok: false, error: 'no open ground near ' + (s < 0 ? 'the start' : 'the end'), ms: +(performance.now() - t0).toFixed(2) });
    const run = ++g.run, H = g.heap, F = g.hf, gS = g.gS, par = g.par, st = g.stamp, cl = g.closed, cost = g.cost, hg = g.hgt, ei = e % n, ej = (e - ei) / n, climb = (P.navClimb ?? .6) / cs, wH = P.navHeur ?? 1;
    const minC = Math.min(1, P.navRoad ?? .6) * .999;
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
      for (let d = 0; d < 8; d++) {
        const i = qi + DX[d], j = qj + DZ[d];
        if (i < 0 || j < 0 || i >= n || j >= n)
          continue;
        const r = j * n + i;
        if (cl[r] === run || cost[r] >= 1e8)
          continue;
        if (d >= 4 && (cost[qj * n + i] >= 1e8 || cost[j * n + qi] >= 1e8))
          continue; /* no cutting a blocked corner */
        const L = d >= 4 ? 1.41421 : 1, up = Math.max(0, hg[r] - hg[q]), w = gS[q] + L * (cost[q] + cost[r]) * .5 + up * climb;
        if (st[r] !== run || w < gS[r]) {
          st[r] = run;
          gS[r] = w;
          par[r] = q;
          push(r, w + hfn(r));
        }
      }
    }
    if (!found)
      return this.keep({ ok: false, error: 'no way through (water, steep ground or blocked)', searched, ms: +(performance.now() - t0).toFixed(2) });
    let cells = [];
    for (let q = e; q >= 0; q = par[q])
      cells.push(q);
    cells.reverse();
    const raw = cells.length;
    if (P.navSmooth !== false)
      cells = this.pull(cells);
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
    return this.keep({ ok: true, points: pts, length: +len.toFixed(1), cost: +gS[e].toFixed(1), rawCells: raw, searched, ms: +(performance.now() - t0).toFixed(2) });
  }
  keep(r) {
    this.last = r;
    this.stat.lastPath = r.ok ? `${Math.round(r.length)} m, ${r.points.length} points, ${r.searched} cells searched in ${r.ms} ms` : r.error;
    this.dbg.pathDirty = true;
    return r;
  }
  /* string pulling: drop a corner when the straight line from the last kept point to the next one only crosses open cells no dearer than the way it replaces */
  pull(cells) {
    const g = this.g, n = g.n, out = [cells[0]];
    let a = 0;
    const clear = (p, q) => {
      const pi = p % n, pj = (p - pi) / n, qi = q % n, qj = (q - qi) / n, steps = Math.max(Math.abs(qi - pi), Math.abs(qj - pj)) * 2;
      let worst = 0;
      for (let s = 1; s < steps; s++) {
        const t = s / steps, i = Math.round(pi + (qi - pi) * t), j = Math.round(pj + (qj - pj) * t), c = j * n + i;
        if (g.cost[c] >= 1e8)
          return false;
        worst = Math.max(worst, g.cost[c]);
      }
      return worst <= Math.max(g.cost[p], g.cost[q]) * 1.6 + .5;
    };
    for (let k = 2; k < cells.length; k++)
      if (!clear(cells[a], cells[k])) {
        out.push(cells[k - 1]);
        a = k - 1;
      }
    out.push(cells[cells.length - 1]);
    return out;
  }
  /* nav walk: the player is steered along the path (the stick forward, turned to the next point) */
  follow(P) {
    const W = this.walk, Y = this.R.player.ply;
    if (!Y || !Y.on) {
      this.walk = null;
      return;
    }
    const p = W.pts[W.i];
    if (!p) {
      Y.stick = [0, 0];
      this.walk = null;
      return;
    }
    const dx = p[0] - Y.pos[0], dz = p[2] - Y.pos[2], d = Math.hypot(dx, dz);
    if (d < 1.2) {
      W.i++;
      if (W.i >= W.pts.length) {
        Y.stick = [0, 0];
        this.walk = null;
      }
      return;
    }
    Y.yaw = Math.atan2(-dx, -dz);
    Y.stick = [0, 1];
    if ((this.R.core.time || 0) - W.t0 > 600) {
      Y.stick = [0, 0];
      this.walk = null;
    }
  }
  /* --- debug overlay ------------------------------------------------------------------------------------------------- */
  mapTex() {
    const g = this.g, n = g.n, D = this.dbg, px = new Uint8Array(n * n * 4);
    for (let c = 0; c < n * n; c++) {
      const t = g.type[c];
      let col = GE_NAV_COL[t], a = 150;
      if (t === GE_NAV_T.walk) {
        const k = clamp((g.cost[c] - 1) / 3, 0, 1);
        col = [60 + 170 * k, 200 - 80 * k, 80 - 50 * k];
        a = 110 + 80 * k;
      }
      if (t === GE_NAV_T.edge)
        a = 60;
      px[c * 4] = col[0];
      px[c * 4 + 1] = col[1];
      px[c * 4 + 2] = col[2];
      px[c * 4 + 3] = a;
    }
    if (!D.tex || D.texN !== n) {
      if (D.tex)
        gl.deleteTexture(D.tex);
      D.tex = gl.createTexture();
      D.texN = n;
      gl.bindTexture(gl.TEXTURE_2D, D.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    else {
      gl.bindTexture(gl.TEXTURE_2D, D.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
  }
  /* dispose (reload): the debug overlay's texture and meshes */
  disposeGL() {
    const D = this.dbg || {};
    if (D.tex)
      gl.deleteTexture(D.tex);
    if (D.prog && D.prog.p)
      gl.deleteProgram(D.prog.p);
    for (const k in D)
      if (D[k] && D[k].vao)
        gl.deleteVertexArray(D[k].vao);
    this.dbg = { dirty: true };
  }
  vao(D, key, pos, col, idx) {
    if (D[key])
      gl.deleteVertexArray(D[key].vao);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const add = (d, loc, k) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, k, gl.FLOAT, false, 0, 0);
    };
    add(pos, 0, 3);
    if (col)
      add(col, 1, 4);
    else {
      gl.disableVertexAttribArray(1);
      gl.vertexAttrib4f(1, 1, 1, 1, 1);
    }
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    D[key] = { vao, n: idx.length };
  }
  /* the map mesh: (M+1)^2 corners over the land, lifted a little over the ground or the water surface */
  mapMesh() {
    const M = Math.min(this.g.n, 256), S = this.R.terrain.size, Hh = S / 2, D = this.dbg, pos = new Float32Array((M + 1) * (M + 1) * 3), idx = new Uint32Array(M * M * 6), sea = !!this.R.water.seaBase;
    for (let j = 0; j <= M; j++)
      for (let i = 0; i <= M; i++) {
        const x = -Hh + i * S / M, z = -Hh + j * S / M, h = this.R.terrain.heightAt(x, z), w = this.R.water.stillWaterAt ? this.R.water.stillWaterAt(x, z) : -1e9, y = Math.max(h, w, sea ? 0 : -1e9) + .3, o = (j * (M + 1) + i) * 3;
        pos[o] = x;
        pos[o + 1] = y;
        pos[o + 2] = z;
      }
    let k = 0;
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const a = j * (M + 1) + i, b = a + 1, c = a + M + 1, d = c + 1;
        idx.set([a, c, b, b, c, d], k);
        k += 6;
      }
    this.vao(D, 'map', pos, null, idx);
  }
  pathMesh() {
    const D = this.dbg, L = this.last;
    if (!L || !L.ok) {
      if (D.path) {
        gl.deleteVertexArray(D.path.vao);
        D.path = null;
      }
      return;
    }
    const pts = [];
    for (let k = 0; k < L.points.length - 1; k++) {
      const a = L.points[k], b = L.points[k + 1], d = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.max(1, Math.ceil(d / 2));
      for (let s = 0; s < m; s++) {
        const t = s / m;
        pts.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]);
      }
    }
    const e = L.points[L.points.length - 1];
    pts.push([e[0], e[2]]);
    const pos = [], col = [], idx = [], sea = !!this.R.water.seaBase;
    pts.forEach((p, k) => {
      const q = pts[Math.min(k + 1, pts.length - 1)], o = pts[Math.max(k - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, ws = this.R.water.stillWaterAt ? this.R.water.stillWaterAt(p[0], p[1]) : -1e9;
      const y = Math.max(this.R.terrain.heightAt(p[0], p[1]), ws, sea ? 0 : -1e9) + .45, f = k / (pts.length - 1);
      pos.push(p[0], y, p[1], p[0], y, p[1]);
      col.push(nx, nz, 1, f, nx, nz, -1, f); /* both edges at the centre line: the vertex shader spreads them by the distance */
      if (k < pts.length - 1) {
        const a = k * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    this.vao(D, 'path', new Float32Array(pos), new Float32Array(col), new Uint32Array(idx));
  }
  draw(G, X) {
    const { P, g, geoOn, VP, U } = X, mode = P.navOverlay || 'Off';
    if (mode === 'Off' || !geoOn || !g || !this.g || P.nav === false)
      return;
    const D = this.dbg, showMap = /map/i.test(mode), showPath = /path/i.test(mode);
    if (!D.prog)
      D.prog = geProgram(GE_NAV_FS, GE_NAV_VS);
    if (showMap && (D.dirty || !D.map)) {
      this.mapTex();
      this.mapMesh();
      D.dirty = false;
    }
    if (showPath && (D.pathDirty || D.pathFor !== this.last)) {
      this.pathMesh();
      D.pathDirty = false;
      D.pathFor = this.last;
    }
    target(g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.colorMask(true, true, true, false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-2, -8);
    const base = { uVP: VP, uEye: X.eye || [0, 0, 0], uBendR: U && U.uBendR !== undefined ? U.uBendR : (this.R.planet.bendR || 0) };
    if (showMap && D.map) {
      geUse(D.prog, { ...base, uMap: { tex: D.tex }, uGrid: [this.R.terrain.size, this.g.n, P.navAlpha ?? .8, 0], uMode: 1 });
      gl.bindVertexArray(D.map.vao);
      gl.drawElements(gl.TRIANGLES, D.map.n, gl.UNSIGNED_INT, 0);
    }
    if (showPath && D.path) {
      gl.disable(gl.DEPTH_TEST);
      geUse(D.prog, { ...base, uMode: 0 });
      gl.bindVertexArray(D.path.vao);
      gl.drawElements(gl.TRIANGLES, D.path.n, gl.UNSIGNED_INT, 0);
    } /* the path shows through hills */
    gl.bindVertexArray(quadVAO);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    if (this.R.lighting.pm)
      this.R.lighting.pm('navigation overlay');
  }
  report() {
    return { ...this.stat, fullBuilds: this.nFull, localRebuilds: this.nLocal, walking: !!this.walk, contract: typeof this.R.destruct.terrainChanged === 'function' ? 'GameEngine.terrainChanged (event terrainChanged)' : 'not in this build: the tile check catches edits' };
  }
  line() {
    const s = this.stat;
    return s.grid ? `nav: ${s.grid}x${s.grid} grid (${s.cell} m cells) · walkable ${s.walkPct}% (road ${s.roadPct}%, wading ${s.wadePct}%) · water ${s.waterPct}% · steep ${s.steepPct}% · blocked ${s.blockedPct}% · built in ${s.buildMs} ms · ${this.nLocal} local rebuilds${s.localMs != null ? ' (last ' + s.localMs + ' ms)' : ''} · last path: ${s.lastPath || 'none'}` : 'nav: not built yet';
  }
}
GameEngine.schema.Navigation = { nav: { v: true, label: 'Navigation map (paths for AI and nav walk)' }, navRes: { v: '256', options: ['128', '256', '512'], label: 'Navigation: grid size (cells a side)' },
  navMaxSlope: [38, 10, 70, 1, 'Navigation: steepest walkable slope (\u00b0)'], navSlopeCost: [3, 0, 10, .1, 'Navigation: slope cost (\u00d7)'], navClimb: [.6, 0, 4, .05, 'Navigation: uphill cost per metre climbed'],
  navRoad: [.6, .2, 1, .05, 'Navigation: road cost (\u00d7; lower keeps paths on roads)'], navWater: { v: 'Blocked', options: ['Blocked', 'Swim (costly)'], label: 'Navigation: deep water' },
  navClear: [.35, 0, 2, .05, 'Navigation: clearance round obstacles (m)'], navSmooth: { v: true, label: 'Navigation: pull paths straight where the way is clear' }, navHeur: [1, 1, 3, .05, 'Navigation: search greed (1 = shortest path, more = faster search)'],
  navOverlay: { v: 'Off', options: ['Off', 'Walkable map', 'Path', 'Map and path'], label: 'Navigation: draw on the ground (debug)' }, navAlpha: [.8, .1, 1, .05, 'Navigation: overlay opacity'],
  _note: 'A walking map built from heights, slopes, water, rocks, plants and objects; rebuilt locally when the land changes. GameEngine.navPath(ax,az,bx,bz) finds a path (A*); command: nav.' };
