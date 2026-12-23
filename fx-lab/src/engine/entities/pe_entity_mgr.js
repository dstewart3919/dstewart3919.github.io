/* =====================================================================
   Predator Engine · entities · the entity manager (entities/pe_entity_mgr.js): class EntityManager (EntityMgr).
   One register of every live thing in the world, whatever system owns and draws it. An entity is: id, kind, transform (position; the owner keeps the rotation),
   bounds (radius and box), the shared object flags (static, collide, castShadow: core/pe_objects.js) and its components (model, physics, light, sound, effect,
   anim). The owners are not changed and draw exactly as before: each kind signs in here as a source (a small hook: where its records are, how to read a
   position and a size), and the manager reads them.
   Sources today: floating objects, the effect object, buoys and sea stacks, rocks and rock pieces, crater debris and shots, the car, the boat, the props
   map's benches, rails and buildings, lamp posts, and the player. Scripts add their own with EntityMgr.add(kind,{pos,r,...}).
   Each frame:
   sources     a source is read again only when its list changes (a new array, another length, a different first or last record); ids stay with their records
   update list only what needs updating: dynamic entities (their position and box read again), animated ones, and those near the camera (Spatial box query)
   culling     static entities are filed in the shared spatial index (layer 'entity', rebuilt only when the set changes); the in-view list is a frustum query on it
         plus a box test for each dynamic entity, made once a frame straight after the frame's camera is set
   Calls:
   EntityMgr.add(kind,{pos,r,static,collide,castShadow,comps,update(dt,e)}) -> entity   EntityMgr.remove(id)   EntityMgr.get(id)   EntityMgr.byKind(kind)
   EntityMgr.source(kind,{label,list,pos,r,box,dynamic,comps})   sign in another kind of record
   EntityMgr.visible · EntityMgr.updates · EntityMgr.near   the lists (arrays of entities)        EntityMgr.report(kind) · EntityMgr.line()
   Says on the event bus: entity.added / entity.removed (entities added through add()). Commands: entities [kind]. Cost: tiny; nothing is copied for static kinds.
   v185: every entity is a node of the scene graph (core/pe_scene_graph.js): EntityMgr.add(kind,{parent:id,pos}) or EntityMgr.attach(id,parentId) makes it follow
   another entity (pos is then relative to the parent). Each frame the manager hands the frame's changed set to entities/pe_changed.js (Changed): what was
   spawned, moved, turned or went, for the systems that update only where something changed. A source may add turns(rec), ver(rec) and still(rec)
   (still: the record is asleep and is not read at all).
   ===================================================================== */
GameEngine.schema.Entities = { entMgr: { v: true, label: 'Entity manager: keep the register, culling and update lists' }, entNear: [60, 5, 400, 5, 'Near the camera (m): entities this close are updated every frame'],
  _note: 'The entity manager reads every system\'s objects into one register (command: entities). It changes nothing about how they are drawn.' };
class EntityManager extends PESystem {
  static key = 'entityMgr';
  static needs = ['spatial', 'frame', 'player'];
  static uses = ['changed', 'sceneGraph', 'propsMap', 'streetLamps', 'events', 'commands']; /* asked for when they are there */
  constructor() {
    super('entities.manager', { label: 'Entity manager: register, culling and update lists', file: 'entities/pe_entity_mgr.js', groups: ['Entities'] });
    this.srcs = [];
    this.byId = new Map();
    this.nextId = 1;
    this.stat = [];
    this.dyn = [];
    this.own = [];
    this.visible = [];
    this.updates = [];
    this.near = [];
    this.ids = new Int32Array(256);
    this.layerDirty = true;
    this.rebuilt = 0;
    this.changes = 0;
    this.culled = 0;
    this.frames = 0;
    this.syncMs = 0;
    this.nAnim = 0;
  }
  isOn(P) {
    return P.entMgr !== false;
  }
  /* a kind of record that lives in another system. list() returns its records (an array, or nothing); pos(rec,out) writes the centre; r(rec) the radius;
     box(rec,mn,mx) optional, else centre +- r; dynamic(rec) true when it moves (default: !rec.static); comps(rec) its components */
  source(kind, def) {
    const s = { kind, label: def.label || kind, list: def.list, pos: def.pos, r: def.r || (() => 1), box: def.box || null, dynamic: def.dynamic || (rec => rec.static === false), comps: def.comps || (() => ({})),
      anim: def.anim || null, keep: def.keep || null, turns: def.turns || null, ver: def.ver || null, still: def.still || null, wm: new WeakMap(), ents: [], ref: null, len: -1, first: null, last: null };
    this.srcs.push(s);
    return s;
  }
  make(kind, rec, s) {
    const e = { id: this.nextId++, kind, rec, src: s, pos: [0, 0, 0], r: 1, mn: [0, 0, 0], mx: [0, 0, 0], static: true, collide: true, castShadow: true, comps: {}, anim: false, vis: false };
    this.byId.set(e.id, e);
    if (this.R.changed)
      this.R.changed.spawn(e); /* v185: a scene-graph node, and into the frame's changed set */
    return e;
  }
  /* read one entity's transform and bounds from its record */
  read(e) {
    const s = e.src, rec = e.rec;
    if (!s) {
      const b = e.r;
      for (let i = 0; i < 3; i++) {
        e.mn[i] = e.pos[i] - b;
        e.mx[i] = e.pos[i] + b;
      }
      return;
    }
    s.pos(rec, e.pos);
    e.r = s.r(rec) || 1;
    if (s.box)
      s.box(rec, e.mn, e.mx, e);
    else
      for (let i = 0; i < 3; i++) {
        e.mn[i] = e.pos[i] - e.r;
        e.mx[i] = e.pos[i] + e.r;
      }
  }
  flags(e) {
    const rec = e.rec, s = e.src;
    e.static = !s.dynamic(rec);
    e.collide = rec.collide !== false;
    e.castShadow = rec.castShadow !== false;
    e.comps = s.comps(rec) || {};
    e.anim = !!(e.comps.anim || (s.anim && s.anim(rec)) || typeof rec.play === 'function');
  }
  /* a source is read again only when its list changed */
  syncSource(s) {
    let L = null;
    try {
      L = s.list();
    }
    catch (err) {
      L = null;
    }
    L = L || [];
    const n = L.length, f = n ? L[0] : null, l = n ? L[n - 1] : null;
    if (L === s.ref && n === s.len && f === s.first && l === s.last)
      return false;
    s.ref = L;
    s.len = n;
    s.first = f;
    s.last = l;
    const old = s.ents, ents = [], keep = new Set();
    for (const rec of L) {
      if (!rec || rec.smashed || (s.keep && !s.keep(rec)))
        continue;
      let e = s.wm.get(rec);
      if (!e) {
        e = this.make(s.kind, rec, s);
        s.wm.set(rec, e);
      }
      keep.add(e);
      this.flags(e);
      this.read(e);
      if (this.R.changed)
        this.R.changed.track(e);
      ents.push(e);
    }
    for (const e of old)
      if (!keep.has(e)) {
        this.byId.delete(e.id);
        s.wm.delete(e.rec);
        if (this.R.changed)
          this.R.changed.gone(e);
      }
    s.ents = ents;
    this.changes++;
    return true;
  }
  sync(dt, P) {
    const CS = this.R.changed ? this.R.changed : null;
    if (CS)
      CS.begin(P); /* v185: the frame's changed set (entities/pe_changed.js) */
    let changed = false;
    if (this.frames % 120 === 0)
      for (const s of this.srcs)
        s.len = -1; /* every 120 frames each source is read again in full (a record changed in place: a rock smashed, a flag set) */
    for (const s of this.srcs)
      if (this.syncSource(s))
        changed = true;
    if (changed || this.ownDirty) {
      this.ownDirty = false;
      const st = [], dy = [];
      for (const s of this.srcs)
        for (const e of s.ents)
          (e.static ? st : dy).push(e);
      for (const e of this.own)
        (e.static ? st : dy).push(e);
      const same = st.length === this.stat.length && st.every((e, i) => e === this.stat[i]);
      this.stat = st;
      this.dyn = dy;
      if (!same)
        this.layerDirty = true;
    }
    if (this.layerDirty)
      this.fileIndex();
    /* the update list: every dynamic entity is read again; animated and near ones join it */
    const up = this.updates;
    up.length = 0;
    let nA = 0;
    for (const e of this.dyn) {
      if (e.src) {
        if (CS && CS.on && e.src.still && e.src.still(e.rec)) {
          this.stills = (this.stills || 0) + 1;
        }
        else {
          this.read(e);
          if (CS)
            CS.track(e);
        }
      }
      if (e.update) {
        e.update(dt, e);
        if (CS && !e.src) {
          this.read(e);
          CS.track(e);
        }
      }
      up.push(e);
      if (e.anim)
        nA++;
    } /* v185: a sleeping record is not read; a moved one is flagged by the scene graph */
    const near = this.near;
    near.length = 0;
    const eye = this.R.frame.eye, R = P.entNear ?? 60;
    if (eye) {
      const mn = [eye[0] - R, eye[1] - R, eye[2] - R], mx = [eye[0] + R, eye[1] + R, eye[2] + R];
      const k = this.query(mn, mx);
      for (let q = 0; q < k; q++) {
        const e = this.stat[this.ids[q]];
        if (!e)
          continue;
        e.nf = this.frames;
        near.push(e);
        if (e.anim) {
          nA++;
        }
        up.push(e);
        if (e.update)
          e.update(dt, e);
      }
      for (const e of this.dyn)
        if (e.mx[0] >= mn[0] && e.mn[0] <= mx[0] && e.mx[1] >= mn[1] && e.mn[1] <= mx[1] && e.mx[2] >= mn[2] && e.mn[2] <= mx[2])
          near.push(e);
    }
    for (const e of this.stat)
      if (e.anim && e.nf !== this.frames) {
        up.push(e);
        nA++;
      } /* animated static entities (a model playing a clip) are updated wherever they are */
    this.nAnim = nA;
    if (CS) {
      CS.scan(this, 16);
      CS.end(this, P);
    }
  }
  /* static entities in the shared spatial index (layer 'entity') */
  fileIndex() {
    const L = this.stat, n = L.length, B = new Float32Array(Math.max(1, n) * 6);
    L.forEach((e, i) => {
      B[i * 6] = e.mn[0];
      B[i * 6 + 1] = e.mn[1];
      B[i * 6 + 2] = e.mn[2];
      B[i * 6 + 3] = e.mx[0];
      B[i * 6 + 4] = e.mx[1];
      B[i * 6 + 5] = e.mx[2];
    });
    this.R.spatial.set('entity', B, n, L);
    if (this.ids.length < n + 2)
      this.ids = new Int32Array(n + 64);
    this.layerDirty = false;
    this.rebuilt++;
  }
  query(mn, mx) {
    const n = this.stat.length;
    if (!n)
      return 0;
    if (this.ids.length < n + 2)
      this.ids = new Int32Array(n + 64);
    return this.R.spatial.box('entity', mn, mx, this.ids);
  }
  /* the in-view list, once a frame straight after the camera is set (the frame's view-projection matrix) */
  cull(X) {
    const P = X.P || {};
    if (P.entMgr === false || !X.VP)
      return;
    const pl = FXR.planes(X.VP), V = this.visible;
    for (const e of V)
      e.vis = false;
    V.length = 0;
    const n = this.stat.length ? this.R.spatial.frustum('entity', pl, this.ids.length >= this.stat.length + 2 ? this.ids : (this.ids = new Int32Array(this.stat.length + 64))) : 0;
    for (let q = 0; q < n; q++) {
      const e = this.stat[this.ids[q]];
      if (e) {
        e.vis = true;
        V.push(e);
      }
    }
    for (const e of this.dyn)
      if (FXR.boxVisible(pl, e.mn, e.mx)) {
        e.vis = true;
        V.push(e);
      }
    this.culled = this.stat.length + this.dyn.length - V.length;
  }
  /* entities a script adds: they live here (no owner); update(dt,e) runs while they are on the update list */
  add(kind, o = {}) {
    const e = this.make(kind || 'custom', null, null);
    e.pos = (o.pos || [0, 0, 0]).slice();
    e.r = o.r || 1;
    e.static = o.static !== undefined ? !!o.static : !o.update;
    e.collide = o.collide !== false;
    e.castShadow = o.castShadow !== false;
    e.comps = o.comps || {};
    e.anim = !!e.comps.anim;
    if (o.update)
      e.update = o.update;
    e.data = o.data || null;
    if (o.parent !== undefined && this.R.sceneGraph)
      this.attach(e.id, o.parent, true);
    this.read(e);
    if (this.R.changed)
      this.R.changed.track(e);
    this.own.push(e);
    this.ownDirty = true;
    if (this.R && this.R.events)
      this.R.events.emit('entity.added', { id: e.id, kind: e.kind });
    return e;
  }
  move(id, pos) {
    const e = this.byId.get(id);
    if (!e || e.src)
      return false;
    if (e.par >= 0 && this.R.sceneGraph) {
      this.R.sceneGraph.setPos(e.node, pos[0], pos[1], pos[2]);
      return true;
    } /* a child: pos is its place relative to the parent */
    e.pos[0] = pos[0];
    e.pos[1] = pos[1];
    e.pos[2] = pos[2];
    this.read(e);
    if (e.static && !(this.R.changed && this.R.changed.refitEntity(this, e)))
      this.layerDirty = true;
    if (this.R.changed)
      this.R.changed.track(e);
    return true;
  }
  /* v185: parent and child (core/pe_scene_graph.js). The child keeps its place relative to the parent (local = true: its pos is already relative) and follows it. */
  attach(id, parentId, local) {
    const e = this.byId.get(+id), p = parentId === null || parentId === undefined ? null : this.byId.get(+parentId);
    if (!e || e.src || !this.R.sceneGraph || e.node === undefined || e.node < 0)
      return false;
    const G = this.R.sceneGraph;
    if (!p) {
      G.worldPos(e.node, e.pos);
      G.attach(e.node, -1);
      e.par = -1;
      e.parent = null;
      G.setPos(e.node, e.pos[0], e.pos[1], e.pos[2]);
      return true;
    }
    if (p.node === undefined || p.node < 0 || !G.attach(e.node, p.node))
      return false;
    e.par = p.node;
    e.parent = p.id;
    if (local)
      G.setPos(e.node, e.pos[0], e.pos[1], e.pos[2]);
    else
      G.setPos(e.node, e.pos[0] - p.pos[0], e.pos[1] - p.pos[1], e.pos[2] - p.pos[2]);
    for (let k = 0; k < 3; k++)
      e.pos[k] = local ? e.pos[k] + p.pos[k] : e.pos[k];
    if (e.static) {
      e.static = false;
      this.ownDirty = true;
    }
    return true;
  }
  remove(id) {
    const e = this.byId.get(+id);
    if (!e || e.src)
      return false;
    if (this.R.sceneGraph && e.node >= 0)
      for (const k of this.R.sceneGraph.kids(e.node)) {
        const c = this.R.sceneGraph.tag(k);
        if (c)
          this.attach(c.id, null);
      } /* its children stay where they are, as roots */
    this.byId.delete(e.id);
    this.own.splice(this.own.indexOf(e), 1);
    this.ownDirty = true;
    if (this.R.changed)
      this.R.changed.gone(e);
    if (this.R && this.R.events)
      this.R.events.emit('entity.removed', { id: e.id });
    return true;
  }
  get(id) {
    return this.byId.get(+id) || null;
  }
  byKind(kind) {
    const out = [];
    for (const s of this.srcs)
      if (s.kind === kind)
        out.push(...s.ents);
    for (const e of this.own)
      if (e.kind === kind)
        out.push(e);
    return out;
  }
  all() {
    const out = [];
    for (const s of this.srcs)
      out.push(...s.ents);
    out.push(...this.own);
    return out;
  }
  counts() {
    const by = {};
    const t = e => {
      const c = by[e.kind] || (by[e.kind] = { n: 0, dynamic: 0, visible: 0, collide: 0 });
      c.n++;
      if (!e.static)
        c.dynamic++;
      if (e.vis)
        c.visible++;
      if (e.collide)
        c.collide++;
    };
    for (const s of this.srcs)
      for (const e of s.ents)
        t(e);
    for (const e of this.own)
      t(e);
    return by;
  }
  info(e) {
    const r = v => +v.toFixed(2);
    return { id: e.id, kind: e.kind, pos: e.pos.map(r), r: r(e.r), static: e.static, collide: e.collide, castShadow: e.castShadow, visible: e.vis, components: Object.keys(e.comps).filter(k => e.comps[k]) };
  }
  report(kind) {
    const by = this.counts(), list = (kind ? this.byKind(kind) : this.all());
    const total = this.stat.length + this.dyn.length;
    return { total, byKind: by, update: { n: this.updates.length, dynamic: this.dyn.length, animated: this.nAnim, near: this.near.length }, visible: this.visible.length, culled: this.culled,
      layer: { name: 'entity', boxes: this.stat.length, rebuilt: this.rebuilt }, sourceChanges: this.changes, stepMs: +(this.syncMs || 0).toFixed(3), list: list.slice(0, kind ? 200 : 40).map(e => this.info(e)), listed: Math.min(list.length, kind ? 200 : 40) + ' of ' + list.length };
  }
  line() {
    const by = this.counts(), parts = Object.entries(by).map(([k, c]) => `${k} ${c.n}${c.dynamic ? '(' + c.dynamic + 'd)' : ''}`).join(' ');
    return `entities: ${this.stat.length + this.dyn.length} (${this.stat.length} static, ${this.dyn.length} dynamic) · update list ${this.updates.length} (animated ${this.nAnim}, near ${this.near.length}) · in view ${this.visible.length} · index rebuilt ${this.rebuilt}x · ${parts || 'none yet'}`;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, self = this;
    this.sources(G);
    R.core.step(this.name, 'entity register: sources, update list', function (dt, t, P) {
      if (P.entMgr === false)
        return;
      const t0 = performance.now();
      self.sync(dt, P);
      self.syncMs = performance.now() - t0;
      self.frames++;
    }, 118);
    this.R.core.hook('passEntCull', function (X) {
      self.cull(X);
      X.ents = { visible: self.visible, near: self.near, updates: self.updates };
    }); /* v183: the entity lists in the frame context */
    R.core.pass({ fn: 'passEntCull', sys: this.name, label: 'entity culling lists', reads: 'P VP', makes: '', at: 15 });
    R.commands.on('entities', (kind) => this.report(kind), 'entities [kind]: counts by kind, the update and in-view lists, and the entities (all, or one kind)');
    if (typeof GE !== 'undefined')
      GE.entities = (kind) => this.report(kind);
  }
  /* the hooks: where each owner keeps its records. Nothing in the owners changes. */
  sources(G) {
    const S = (k, d) => this.source(k, d), P3 = (o, x, y, z) => {
      o[0] = x;
      o[1] = y;
      o[2] = z;
    }, sys = n => this.R[n], ONE = {}, one = (k, o) => {
      const a = ONE[k] || (ONE[k] = []);
      if (!o) {
        a.length = 0;
        return a;
      }
      a[0] = o;
      a.length = 1;
      return a;
    }; /* single things: one array kept per kind */
    const ent = () => sys('entities'), props = () => sys('props'), rocks = () => sys('rocks'), pmap = () => sys('propsMap') || (this.R.propsMap ? this.R.propsMap : null);
    S('floating', { label: 'Floating objects', list: () => {
        const E = ent();
        return E && E.ob ? E.ob.list : null;
      }, keep: o => !o.fx, pos: (o, p) => P3(p, o.c[0], o.c[1], o.c[2]), r: o => o.br,
      comps: o => ({ model: ['sphere', 'box', 'ring'][o.k] || 'shape', physics: o.collide ? 'signed distance' : null, anim: !!(o.w || o.bob) }), turns: o => !!o.w && !o.static });
    S('effect', { label: 'Effect object', list: () => {
        const E = ent();
        return one('effect', E && E.orb ? E.orb : null);
      }, pos: (o, p) => P3(p, o.c[0], o.c[1], o.c[2]), r: o => o.br,
      comps: o => ({ model: 'effect sphere', effect: 'surface effect (GE_ORBFX)', physics: o.collide ? 'signed distance' : null, anim: true }), turns: o => !!o.w && !o.static });
    S('stack', { label: 'Sea stacks', list: () => {
        const Q = props();
        return Q ? Q.recs : null;
      }, keep: r => r.name === 'sea stack', pos: (r, p) => P3(p, r.x, (r.top - 60) / 2, r.z), r: r => Math.max(r.r, (r.top + 60) / 2),
      box: (r, mn, mx) => {
        P3(mn, r.x - r.r, -60, r.z - r.r);
        P3(mx, r.x + r.r, r.top, r.z + r.r);
      }, comps: r => ({ model: 'sea stack mesh (merged)', physics: r.collide ? 'cylinder' : null }) });
    S('buoy', { label: 'Buoys', list: () => {
        const Q = props();
        return Q ? Q.recs : null;
      }, keep: r => r.name === 'buoy', pos: (r, p) => P3(p, r.x, 1.2, r.z), r: () => 1.8,
      box: (r, mn, mx) => {
        P3(mn, r.x - r.r, -1.5, r.z - r.r);
        P3(mx, r.x + r.r, r.top, r.z + r.r);
      }, comps: r => ({ model: 'buoy (rides the sea in its shader)', light: 'blinking lamp', physics: r.collide ? 'cylinder' : null, anim: true }) });
    S('rock', { label: 'Rocks', list: () => {
        const K = rocks();
        return K ? K.list : null;
      }, pos: (r, p) => P3(p, r.x, r.ty ?? r.y ?? 0, r.z), r: r => (r.size || 1) * 1.3, dynamic: r => r.static === false,
      comps: r => ({ model: 'rock (merged when static)', physics: r.collide ? 'mesh hull' : null }) });
    S('piece', { label: 'Rock pieces', list: () => {
        const K = rocks();
        return K ? K.pieces : null;
      }, pos: (r, p) => {
        const b = r.body && r.body.pos;
        if (b)
          P3(p, b[0], b[1], b[2]);
        else
          P3(p, r.x, 0, r.z);
      }, r: r => (r.body && (r.body.rad || r.body.radius)) || 1, dynamic: () => true,
      comps: r => ({ model: 'rock piece', physics: 'rigid body' }), still: r => !!(r.body && r.body.asleep) });
    S('debris', { label: 'Crater debris', list: () => this.R.player.balls, keep: b => !!b.debris, pos: (b, p) => P3(p, b.p[0], b.p[1], b.p[2]), r: b => b.hs ? Math.hypot(b.hs[0], b.hs[1], b.hs[2]) : b.r, dynamic: () => true,
      comps: () => ({ model: 'box chunk (instanced)', physics: 'rigid body' }) });
    S('shot', { label: 'Shots', list: () => this.R.player.balls, keep: b => !b.debris, pos: (b, p) => P3(p, b.p[0], b.p[1], b.p[2]), r: b => b.r || .3, dynamic: () => true,
      comps: () => ({ model: 'ball (instanced)', physics: 'rigid body' }) });
    S('car', { label: 'Car', list: () => {
        const C = sys('vehicles');
        return one('car', C && C.on && C.sim && C.sim.pos ? C : null);
      }, pos: (C, p) => {
        const q = C.sim.pos;
        P3(p, q[0], q[1] + .7, q[2]);
      }, r: () => 2.8, dynamic: () => true,
      comps: () => ({ model: 'car (glTF)', physics: 'vehicle', light: 'headlights', sound: 'engine', anim: true }) });
    S('boat', { label: 'Boat', list: () => {
        const B = sys('boat');
        return one('boat', B && B.on && B.ready && B.pos ? B : null);
      }, pos: (B, p) => P3(p, B.pos[0], B.pos[1] + 1, B.pos[2]), r: () => 7, dynamic: () => true,
      comps: () => ({ model: 'patrol boat (glTF)', physics: 'buoyancy', sound: 'engine', light: 'navigation lights' }) });
    const pm = (kind, label, model) => S(kind, { label, list: () => {
        const M = pmap();
        return M ? M.recs : null;
      }, keep: r => r.kind === kind, pos: (r, p) => P3(p, r.x, (r.y0 + r.y1) / 2, r.z), r: r => Math.max(Math.hypot(r.hx, r.hz), (r.y1 - r.y0) / 2),
      box: (r, mn, mx) => {
        const h = Math.hypot(r.hx, r.hz);
        P3(mn, r.x - h, r.y0, r.z - h);
        P3(mx, r.x + h, r.y1, r.z + h);
      }, comps: r => ({ model, physics: r.collide ? 'box' : null }) });
    pm('bench', 'Benches', 'bench (props map)');
    pm('rail', 'Guard rails', 'guard rail (props map)');
    pm('building', 'Buildings', 'building (props map)');
    S('lamp', { label: 'Lamp posts', list: () => {
        const L = sys('streetLamps') || (this.R.streetLamps ? this.R.streetLamps : null);
        return L ? L.list : null;
      }, pos: (l, p) => P3(p, l.p[0], l.p[1] + 3, l.p[2]), r: () => 3.2,
      comps: l => ({ model: 'lamp post', light: 'street light' + (l.on > .5 ? ' (lit)' : '') }), ver: l => l.on < .03 ? 0 : l.on > .97 ? 8 : Math.round(l.on * 8) });
    S('player', { label: 'Player', list: () => {
        const Y = this.R.player.ply;
        return one('player', Y && Y.on ? Y : null);
      }, pos: (Y, p) => P3(p, Y.pos[0], Y.pos[1], Y.pos[2]), r: () => 1, dynamic: () => true,
      comps: () => ({ model: 'pill', physics: 'character motor', anim: true }) });
  }
}
