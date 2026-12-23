/* =====================================================================
   Predator Engine · navigation · moving obstacles (nav/nav_dynamic.js): class NavDynamicSystem (NavDyn). v181.
   The walking map (nav/ge_nav.js) is built from what stands still. Things that move are laid over it as temporary cells, a few times a second
   (setting "Navigation: moving obstacles, updates a second"), without rebuilding anything:
   rock pieces        the pieces of smashed rocks (rocks/ge_rocks.js) that collide, while they are near the ground: big ones block, small ones add cost
   moving objects     floating objects that turn or bob (their static flag off, entities/play.js) whose bottom is below head height right now; while this is on
            the map's own build leaves them out (they are no longer stamped where they stood when it was built)
   the car            the race car (vehicles/car_system.js) while it is on, a disk round it
   anything else      GameEngine.navMovers: a list of functions, each returning [{x,z,r,add}] (add > 0: only that much extra cost; else blocked)
   Each update first gives back the cells it took last time (their cost and type were kept), then stamps the obstacles where they are now. When the map is
   rebuilt (wholly or one box) the cells are given back first (Nav.dynClear), so a rebuild never keeps a stale obstacle. Only open cells (walk, road, wade) are
   taken. A path being walked (nav walk) is searched again when a moving obstacle now blocks the way ahead.
   Cost: a few hundred small disks a few times a second; the overlay texture is redrawn only when it is shown.
   Report line: NavDyn.line(). Command: navdyn.
   ===================================================================== */
class NavDynamicSystem extends PESystem {
  static key = 'navDyn';
  static needs = ['nav', 'terrain', 'entities', 'player'];
  static uses = ['changed', 'commands', 'rocks', 'vehicles']; /* asked for when they are there */
  constructor() {
    super('ai.navDyn', { label: 'Navigation: moving obstacles as temporary cells', file: 'nav/nav_dynamic.js', groups: ['Navigation'] });
    this.cells = [];
    this.cost = [];
    this.type = [];
    this.g = null;
    this.mark = null;
    this.gen = 1;
    this.t = 0;
    this.stat = { movers: 0, cells: 0, ms: 0, updates: 0, replans: 0, byKind: {} };
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const N = R.nav;
    this.N = N;
    N.dynClear = () => this.clear();
    if (!this.R.nav.navMovers)
      this.R.nav.navMovers = [];
    Predator.step('ai.navDyn', 'navigation: moving obstacles stamped on the map a few times a second', (dt, t, P) => this.update(dt, P), 97);
    R.commands.on('navdyn', () => this.report(), 'navdyn: the moving obstacles on the walking map (rock pieces, moving objects, the car)');
    if (typeof GE !== 'undefined')
      GE.navdyn = () => this.report();
  }
  on(P) {
    return (P || {}).navDynamic !== false && (P || {}).nav !== false;
  }
  /* give back the cells taken last time */
  clear() {
    const g = this.N.g;
    if (g && g === this.g) {
      for (let k = 0; k < this.cells.length; k++) {
        const c = this.cells[k];
        g.cost[c] = this.cost[k];
        g.type[c] = this.type[k];
      }
    }
    const had = this.cells.length;
    this.cells.length = 0;
    this.cost.length = 0;
    this.type.length = 0;
    this.gen++;
    return had;
  }
  update(dt, P) {
    const N = this.N, g = N.g;
    this.t += dt;
    if (!g)
      return;
    if (!this.on(P)) {
      if (this.cells.length) {
        this.clear();
        N.dbg.dirty = true;
      }
      return;
    }
    if (this.t < 1 / Math.max(.5, P.navDynHz ?? 4))
      return;
    if (this.R.changed && this.R.changed.navStill(this, P)) {
      this.t = 0;
      this.stat.still = (this.stat.still || 0) + 1;
      return;
    } /* v185: nothing that is stamped moved since the last stamp */
    this.t = 0;
    const t0 = performance.now();
    const had = this.clear();
    this.g = g;
    if (!this.mark || this.mark.length !== g.type.length)
      this.mark = new Uint32Array(g.type.length);
    const by = {}, clr = P.navClear ?? .35, H = v => this.R.terrain.heightAt(v[0], v[2]);
    let movers = 0;
    const stamp = (kind, x, z, r, add) => {
      movers++;
      by[kind] = (by[kind] || 0) + 1;
      this.disk(x, z, r, add, clr);
    };
    const Rk = this.R.rocks;
    if (Rk && Rk.pieces)
      for (const p of Rk.pieces) {
        if (p.collide === false)
          continue;
        const b = p.body, r = b._r || b.req || .2;
        if (b.pos[1] - r > this.R.terrain.heightAt(b.pos[0], b.pos[2]) + 1.8)
          continue;
        stamp('piece', b.pos[0], b.pos[2], r, r < .35 ? .6 : 0);
      }
    const O = this.R.entities.ob;
    if (O && O.list)
      for (const o of O.list) {
        if (o.static !== false || o.collide === false)
          continue;
        const c = o.c, hr = o.k === 0 ? o.s : o.k === 1 ? Math.hypot(o.h[0], o.h[2]) : o.s + (o.r || 0), gy = this.R.terrain.heightAt(c[0], c[2]);
        if (c[1] - o.br < gy + 1.8 && c[1] + o.br > gy - .5 && hr < 60)
          stamp('object', c[0], c[2], hr, 0);
      }
    const Car = this.R.vehicles;
    if (Car && Car.on && Car.sim && Car.sim.pos && P.navDynCar !== false) {
      const c = Car.sim.pos;
      if (Math.abs(c[1] - H(c)) < 3)
        stamp('car', c[0], c[2], 2.3, 0);
    }
    for (const f of this.R.nav.navMovers) {
      let L = null;
      try {
        L = f(P);
      }
      catch (e) { }
      if (L)
        for (const m of L)
          if (m && isFinite(m.x))
            stamp(m.kind || 'other', m.x, m.z, m.r || .5, m.add || 0);
    }
    if (had || this.cells.length)
      N.dbg.dirty = true;
    if (N.walk && this.cells.length)
      this.replan(P);
    Object.assign(this.stat, { movers, cells: this.cells.length, ms: +(performance.now() - t0).toFixed(2), updates: this.stat.updates + 1, byKind: by });
  }
  /* one obstacle: cells whose centre is within its radius plus the clearance; a thing smaller than a cell adds cost to its own cell */
  disk(x, z, r, add, clr) {
    const N = this.N, g = N.g, n = g.n, cs = g.cs, Hh = this.R.terrain.size / 2, R = r + clr, a0 = Math.max(1, Math.floor((x - R + Hh) / cs)), a1 = Math.min(n - 2, Math.floor((x + R + Hh) / cs)), b0 = Math.max(1, Math.floor((z - R + Hh) / cs)), b1 = Math.min(n - 2, Math.floor((z + R + Hh) / cs));
    let hit = false;
    for (let b = b0; b <= b1; b++)
      for (let a = a0; a <= a1; a++) {
        const cx = (a + .5) * cs - Hh, cz = (b + .5) * cs - Hh;
        if (Math.hypot(cx - x, cz - z) >= R)
          continue;
        this.take(b * n + a, add);
        hit = true;
      }
    if (!hit) {
      const a = Math.floor((x + Hh) / cs), b = Math.floor((z + Hh) / cs);
      if (a > 0 && b > 0 && a < n - 1 && b < n - 1)
        this.take(b * n + a, add > 0 ? add : .8);
    }
  }
  take(c, add) {
    const g = this.N.g, t = g.type[c];
    if (t >= GE_NAV_T.water && t !== GE_NAV_T.blocked)
      return;
    if (t === GE_NAV_T.blocked && this.mark[c] !== this.gen)
      return; /* only open cells, or ones taken this update */
    if (this.mark[c] !== this.gen) {
      this.mark[c] = this.gen;
      this.cells.push(c);
      this.cost.push(g.cost[c]);
      this.type.push(t);
    }
    if (add > 0) {
      if (g.type[c] !== GE_NAV_T.blocked)
        g.cost[c] += add;
    }
    else {
      g.type[c] = GE_NAV_T.blocked;
      g.cost[c] = 1e9;
    }
  }
  /* the walked path: if a cell on the way ahead (the next few points) is now blocked, search again to the same end */
  replan(P) {
    const N = this.N, W = N.walk, g = N.g;
    if (!W || !W.pts)
      return;
    const Y = this.R.player.ply;
    if (!Y || !Y.on)
      return;
    let blocked = false;
    for (let k = W.i; k < Math.min(W.pts.length, W.i + 6) && !blocked; k++) {
      const a = k === W.i ? [Y.pos[0], 0, Y.pos[2]] : W.pts[k - 1], b = W.pts[k], d = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.max(1, Math.ceil(d / (g.cs * .5)));
      for (let s = 1; s <= m; s++) {
        const x = a[0] + (b[0] - a[0]) * s / m, z = a[2] + (b[2] - a[2]) * s / m, c = N.idx(x, z);
        if (g.cost[c] >= 1e8 && this.mark[c] === this.gen) {
          blocked = true;
          break;
        }
      }
    }
    if (!blocked)
      return;
    const e = W.pts[W.pts.length - 1], p = N.path(Y.pos[0], Y.pos[2], e[0], e[2]);
    if (p.ok) {
      W.pts = p.points;
      W.i = 1;
      this.stat.replans++;
    }
  }
  cellDyn(x, z) {
    const N = this.N;
    if (!N.g || !this.mark)
      return false;
    return this.mark[N.idx(x, z)] === this.gen;
  }
  report() {
    return { ...this.stat, on: this.on(this.R.engine && typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {}), moverHooks: (this.R.nav.navMovers || []).length };
  }
  line() {
    const s = this.stat, k = Object.entries(s.byKind || {}).map(([a, b]) => b + ' ' + a + (b > 1 ? 's' : '')).join(', ');
    return `nav moving obstacles: ${s.movers} (${k || 'none'}) on ${s.cells} cells · ${s.updates} updates (last ${s.ms} ms) · ${s.replans} walks searched again`;
  }
}
Object.assign(GameEngine.schema.Navigation, { navDynamic: { v: true, label: 'Navigation: moving obstacles (rock pieces, moving objects, the car) as temporary cells' },
  navDynHz: [4, 1, 20, 1, 'Navigation: moving obstacles, updates a second'], navDynCar: { v: true, label: 'Navigation: the car is an obstacle' } });
