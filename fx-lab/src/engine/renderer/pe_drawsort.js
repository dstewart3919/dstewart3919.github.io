/* =====================================================================
   Predator Engine · renderer · draw order and shared materials (renderer/pe_drawsort.js): class DrawOrderSystem (DrawSort). v185.
   Where a pass draws a list of things one by one, the order of the list decides how often the GPU's state has to change. This puts each such list in the
   cheapest order: first by program, then by material (identical materials count as one, see below), then by mesh or texture, and last from the nearest to the
   farthest, so that what is in front is drawn first and hides what is behind it before that is shaded (opaque things only). The fixed list of passes is not
   touched: only the order of draws inside a pass.
   Shared materials: two named materials (assets/pe_material_mgr.js) with the same colour, surface numbers, textures and glow are one material to the GPU.
   DrawSort.mat(name) gives the same number for both, so their draws sit together and the uniforms are set once.
   Lists it orders today (each a one-line hook in the owner's file):
   rocks, dynamic        rocks/ge_rocks.js: by rock material, then by shape (one vertex array per shape), then near to far
   rock pieces           rocks/ge_rocks.js: by rock material, then near to far (each piece has its own mesh)
   buoys                 props/ge_props.js: near to far (one mesh)
   placed objects        entities/play.js: the instances of each shape near to far (they are already one draw per shape)
   entities in view      the entity manager's in-view list (X.ents.visible): by kind, then near to far, for whoever draws from it
   Already one draw per program and mesh, nothing to order: static rocks (merged), the props map (one instanced draw per kind), falling leaves (one instanced
   draw), sea stacks (merged), shots and debris (instanced).
   How: a key per item packed in one number (program or material, mesh, distance, index) and sorted as numbers: no comparison function, nothing made new.
   The order is worked out once a frame per list and used by every pass that draws it (the world pass and each shadow cascade).
   Setting "drawSort" (group Scene) off: every list in the order its owner keeps it (as before v185).
   DrawSort.sort(name,list,n,k1,k2,pos) -> the list in draw order (an array kept per name; do not keep it past the frame)
   DrawSort.ids(name,ids,n,items,pos)   -> the first n ids put in near-to-far order, in place
   DrawSort.id(object) -> a small number for a mesh, vertex array, texture or program         DrawSort.mat(name) -> the shared material number
   DrawSort.stats() / line()   per list: items, mesh or material switches before and after          Command: draworder        GE.drawOrder()
   ===================================================================== */
GameEngine.schema.Scene = Object.assign(GameEngine.schema.Scene || {}, { drawSort: { v: true, label: 'Draw order: by program, material and mesh, then near to far (off: the owner\u2019s order)' } });
class DrawOrderSystem extends PESystem {
  static key = 'drawSort';
  static needs = ['frame'];
  static uses = ['matMgr', 'glstate', 'commands']; /* asked for when they are there */
  constructor() {
    super('renderer.drawSort', { label: 'Draw order: fewest state changes, near to far; shared materials', file: 'renderer/pe_drawsort.js', groups: ['Scene'] });
    this.L = new Map();
    this.nid = 1;
    this.on = true;
    this.P = {};
    this.frame = 0;
    this.matIds = new Map();
    this.matSig = new Map();
    this.matVer = new Map();
    this.eye = [0, 0, 0];
    this.p3 = [0, 0, 0];
  }
  id(o) {
    if (!o)
      return 0;
    return o.__sid || (o.__sid = this.nid++);
  }
  /* identical materials share one number */
  mat(name) {
    if (!this.R.matMgr)
      return 0;
    const o = this.R.matMgr.mats.get(name);
    if (!o)
      return 0;
    if (this.matVer.get(name) === o.ver && this.matIds.has(name))
      return this.matIds.get(name);
    const tx = Object.keys(o.textures || {}).sort().map(k => k + ':' + this.id(o.textures[k] && o.textures[k].tex || o.textures[k])).join(), sig = JSON.stringify([o.color, o.rough, o.metal, o.mirror, o.params, o.emissive]) + tx;
    let n = this.matSig.get(sig);
    if (!n) {
      n = this.matSig.size + 1;
      this.matSig.set(sig, n);
    }
    this.matIds.set(name, n);
    this.matVer.set(name, o.ver);
    return n;
  }
  shared() {
    if (!this.R.matMgr)
      return { materials: 0, distinct: 0, groups: [] };
    const by = new Map();
    for (const name of this.R.matMgr.mats.keys()) {
      const n = this.mat(name);
      (by.get(n) || by.set(n, []).get(n)).push(name);
    }
    return { materials: this.R.matMgr.mats.size, distinct: by.size, groups: [...by.values()].filter(g => g.length > 1) };
  }
  slot(name) {
    let s = this.L.get(name);
    if (!s) {
      s = { name, keys: new Float64Array(64), out: [], at: -1, src: null, n: 0, before: 0, after: 0, sorts: 0, uses: 0 };
      this.L.set(name, s);
    }
    return s;
  }
  /* list[0..n) in draw order. k1(item): program or material number (0..1023); k2(item): mesh or texture number; pos(item,out): its place in the world */
  sort(name, list, n, k1, k2, pos) {
    const s = this.slot(name);
    s.uses++;
    if (!this.on || n < 2) {
      s.n = n;
      return list;
    }
    if (s.at === this.frame && s.src === list && s.out.length === n)
      return s.out; /* worked out already this frame (an earlier pass) */
    if (n > 16383)
      return list;
    if (s.keys.length < n)
      s.keys = new Float64Array(n * 2);
    const K = s.keys, e = this.eye, p = this.p3;
    let before = 0, lastA = -1, lastB = -1;
    for (let i = 0; i < n; i++) {
      const it = list[i], a = k1 ? (k1(it) & 1023) : 0, b = k2 ? (k2(it) & 4095) : 0;
      let d = 0;
      if (pos) {
        pos(it, p);
        d = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]);
      }
      if (i && (a !== lastA || b !== lastB))
        before++;
      lastA = a;
      lastB = b;
      K[i] = ((a * 4096 + b) * 65536 + Math.min(65535, Math.sqrt(d) * 600 | 0)) * 16384 + i;
    }
    K.subarray(0, n).sort();
    const out = s.out;
    out.length = n;
    let after = 0;
    lastA = -1;
    for (let i = 0; i < n; i++) {
      const k = K[i], ix = k % 16384, ab = Math.floor(k / 1073741824);
      out[i] = list[ix];
      if (i && ab !== lastA)
        after++;
      lastA = ab;
    }
    s.at = this.frame;
    s.src = list;
    s.n = n;
    s.before = before;
    s.after = after;
    s.sorts++;
    return out;
  }
  /* ids[0..n) near to far, in place (items[id] is what an id stands for) */
  ids(name, ids, n, items, pos) {
    const s = this.slot(name);
    s.uses++;
    s.n = n;
    if (!this.on || n < 2 || n > 16383)
      return ids;
    if (s.keys.length < n)
      s.keys = new Float64Array(n * 2);
    const K = s.keys, e = this.eye, p = this.p3;
    for (let i = 0; i < n; i++) {
      pos(items[ids[i]], p);
      K[i] = Math.min(1e9, Math.max(0, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) - (p[3] || 0)) * 1000 | 0) * 65536 + ids[i];
    }
    K.subarray(0, n).sort();
    for (let i = 0; i < n; i++)
      ids[i] = K[i] % 65536;
    s.sorts++;
    return ids;
  }
  /* ---- the hooks ---- */
  rocks(Rk, dyn) {
    if (!this.on || !Rk.vm)
      return dyn;
    return this.sort('rocks, dynamic', dyn, dyn.length, r => this.mat('rock.' + r.kind), r => this.id(Rk.vm[r.kind][r.v]), (r, p) => {
      p[0] = r.M[12];
      p[1] = r.M[13];
      p[2] = r.M[14];
    });
  }
  pieces(Rk, L) {
    if (!this.on)
      return L;
    return this.sort('rock pieces', L, L.length, r => this.mat('rock.' + r.kind), null, (r, p) => {
      p[0] = r.M[12];
      p[1] = r.M[13];
      p[2] = r.M[14];
    });
  }
  buoys(B) {
    if (!this.on || !B || B.length < 2)
      return null;
    const s = this.slot('buoys');
    if (!s.ix || s.ix.length !== B.length) {
      s.ix = new Int32Array(B.length);
    }
    for (let i = 0; i < B.length; i++)
      s.ix[i] = i;
    this.ids('buoys', s.ix, B.length, B, (b, p) => {
      p[0] = b[0];
      p[1] = 0;
      p[2] = b[1];
      p[3] = 0;
    });
    return s.ix;
  }
  objects(ids, n, list) {
    if (!this.on)
      return;
    this.ids('placed objects', ids, n, list, (o, p) => {
      p[0] = o.c[0];
      p[1] = o.c[1];
      p[2] = o.c[2];
      p[3] = o.br || 0;
    });
  }
  entities(X) {
    const V = X.ents && X.ents.visible;
    if (!this.on || !V || V.length < 2)
      return;
    const out = this.sort('entities in view', V, V.length, e => this.kindId(e.kind), null, (e, p) => {
      p[0] = e.pos[0];
      p[1] = e.pos[1];
      p[2] = e.pos[2];
    });
    if (out !== V) {
      for (let i = 0; i < V.length; i++)
        V[i] = out[i];
      this.slot('entities in view').src = null;
    }
  }
  kindId(k) {
    const m = this.kinds || (this.kinds = new Map());
    let n = m.get(k);
    if (!n) {
      n = m.size + 1;
      m.set(k, n);
    }
    return n;
  }
  stats() {
    const lists = {};
    for (const s of this.L.values())
      lists[s.name] = { items: s.n, switchesBefore: s.before, switchesAfter: s.after, sorted: s.sorts, asked: s.uses };
    const sh = this.shared();
    return { on: this.on, lists, materials: sh.materials, distinctMaterials: sh.distinct, sharedGroups: sh.groups, gl: this.R.glstate ? this.R.glstate.stats() : null };
  }
  line() {
    const sh = this.shared(), parts = [...this.L.values()].filter(s => s.n).map(s => `${s.name} ${s.n}${s.before || s.after ? ' (mesh or material switches ' + s.before + ' \u2192 ' + s.after + ')' : ''}`);
    return `draw order: ${this.on ? 'on' : 'off (owner\u2019s order)'} · ${parts.join(' · ') || 'no lists drawn yet'} · materials ${sh.materials} named, ${sh.distinct} distinct${sh.groups.length ? ' (' + sh.groups.map(g => g.join(' = ')).join('; ') + ')' : ''}`;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.step('renderer.drawSort', 'draw order: on or off', function (dt, t, P) {
      S.on = P.drawSort !== false;
      S.P = P;
    }, 8);
    this.R.core.hook('passDrawOrder', function (X) {
      S.frame++;
      const e = X.eye || R.frame.eye;
      if (e) {
        S.eye[0] = e[0];
        S.eye[1] = e[1];
        S.eye[2] = e[2];
      }
      S.entities(X);
    });
    Predator.pass({ fn: 'passDrawOrder', sys: this.name, label: 'draw order: the frame\'s eye, entities in view by kind and distance', reads: 'eye ents', makes: '', at: 16 });
    R.commands.on('draworder', () => this.stats(), 'draworder: the lists drawn one by one, their order and how many mesh or material switches it saves; shared materials');
    if (typeof GE !== 'undefined')
      GE.drawOrder = () => this.stats();
  }
}
