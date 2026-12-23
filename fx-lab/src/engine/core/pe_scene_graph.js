/* =====================================================================
   Predator Engine · core · the scene graph (core/pe_scene_graph.js): class SceneGraphSystem (SceneGraph). v185.
   A transform hierarchy: every node has a parent (or none), a local matrix (where it is relative to its parent) and a world matrix (where it is in the world).
   The world matrix is worked out again ONLY for a node that moved and for the nodes under it. A node that stands still costs nothing a frame: nothing walks
   the tree, only the short list of nodes that were touched since the last update.
   Kept as flat arrays (16 floats local, 16 world per node; parent, first child, next sibling as integers), so nothing is made new while it runs.
   SceneGraph.add(parent,tag) -> id                    a new node (parent -1 or none: a root); tag is whatever the owner wants back (an entity)
   SceneGraph.remove(id)                               the node and everything under it
   SceneGraph.attach(id,parent)                        move a node under another parent (its local matrix is kept)
   SceneGraph.setPos(id,x,y,z) -> true if it changed   the local position only (rotation and scale kept)
   SceneGraph.setTRS(id,pos,quat,scale)                local position, turn (quaternion x y z w) and scale (a number or [x,y,z])
   SceneGraph.setLocal(id,M16,offset)                  the whole local matrix (column major, as GL)
   SceneGraph.update() -> how many were worked out     the moved nodes and their children; run once a frame by the entity manager's step, or by hand
   SceneGraph.world(id,out) -> out (16 floats)         SceneGraph.worldPos(id,out) -> [x,y,z]      SceneGraph.W / SceneGraph.L   the arrays (id*16)
   SceneGraph.movedAt(id)                              the update number at which the node's world matrix last changed (SceneGraph.tick is the current one)
   SceneGraph.rig(mixer)                               an animated model (models/pe_anim.js) that plays nothing keeps its pose: true when the pose need not be
                             worked out again (the model's nodes are then not touched at all)
   Who uses it: the entity manager (entities/pe_entity_mgr.js): every entity is a node; entities added with a parent (EntityMgr.add(kind,{parent:id}))
   follow it; the per-frame "changed set" (entities/pe_changed.js) is the list of nodes this graph worked out again. Animated models: their mixers skip the
   pose while nothing plays.
   Setting "sceneGraph" (group Scene) off: every node is worked out every frame and every model posed every frame (the old cost, for comparison).
   Report line: SceneGraph.line(). Command: scenegraph.
   ===================================================================== */
class SceneGraphSystem extends PESystem {
  static key = 'sceneGraph';
  static needs = [];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('core.sceneGraph', { label: 'Scene graph: parent and child transforms, worked out only for what moved', file: 'core/pe_scene_graph.js', groups: ['Scene'] });
    this.cap = 0;
    this.n = 0;
    this.live = 0;
    this.freeIds = [];
    this.dirtyList = new Int32Array(256);
    this.nDirty = 0;
    this.stack = new Int32Array(256);
    this.tick = 1;
    this.on = true;
    this.done = 0;
    this.frames = 0;
    this.lastDone = 0;
    this.lastDirty = 0;
    this.rigSkips = 0;
    this.rigPoses = 0;
    this.tags = [];
    this.changed = new Int32Array(256);
    this.nChanged = 0;
    this.grow(256);
  }
  grow(cap) {
    const L = new Float32Array(cap * 16), W = new Float32Array(cap * 16), par = new Int32Array(cap).fill(-1), kid = new Int32Array(cap).fill(-1), sib = new Int32Array(cap).fill(-1), fl = new Uint8Array(cap), at = new Uint32Array(cap);
    if (this.L) {
      L.set(this.L);
      W.set(this.W);
      par.set(this.par);
      kid.set(this.kid);
      sib.set(this.sib);
      fl.set(this.fl);
      at.set(this.at);
    }
    this.L = L;
    this.W = W;
    this.par = par;
    this.kid = kid;
    this.sib = sib;
    this.fl = fl;
    this.at = at;
    this.cap = cap;
  }
  /* flags: 1 alive, 2 on the dirty list */
  add(parent, tag) {
    let id;
    if (this.freeIds.length)
      id = this.freeIds.pop();
    else {
      if (this.n >= this.cap)
        this.grow(this.cap * 2);
      id = this.n++;
    }
    const o = id * 16, L = this.L;
    L.fill(0, o, o + 16);
    L[o] = L[o + 5] = L[o + 10] = L[o + 15] = 1;
    this.W.set(L.subarray(o, o + 16), o);
    this.fl[id] = 1;
    this.par[id] = -1;
    this.kid[id] = -1;
    this.sib[id] = -1;
    this.at[id] = this.tick;
    this.tags[id] = tag === undefined ? null : tag;
    this.live++;
    if (parent !== undefined && parent !== null && parent >= 0)
      this.link(id, parent);
    this.touch(id);
    return id;
  }
  link(id, p) {
    this.par[id] = p;
    this.sib[id] = this.kid[p];
    this.kid[p] = id;
  }
  unlink(id) {
    const p = this.par[id];
    if (p < 0)
      return;
    let k = this.kid[p];
    if (k === id)
      this.kid[p] = this.sib[id];
    else {
      while (k >= 0 && this.sib[k] !== id)
        k = this.sib[k];
      if (k >= 0)
        this.sib[k] = this.sib[id];
    }
    this.par[id] = -1;
    this.sib[id] = -1;
  }
  alive(id) {
    return id >= 0 && id < this.n && (this.fl[id] & 1) === 1;
  }
  attach(id, p) {
    if (!this.alive(id))
      return false;
    if (p !== undefined && p !== null && p >= 0) {
      if (!this.alive(p))
        return false;
      for (let a = p; a >= 0; a = this.par[a])
        if (a === id)
          return false;
    } /* never under its own child */
    this.unlink(id);
    if (p !== undefined && p !== null && p >= 0)
      this.link(id, p);
    this.touch(id);
    return true;
  }
  remove(id) {
    if (!this.alive(id))
      return 0;
    this.unlink(id);
    let n = 0;
    const st = [id];
    while (st.length) {
      const k = st.pop();
      for (let c = this.kid[k]; c >= 0; c = this.sib[c])
        st.push(c);
      this.fl[k] = 0;
      this.kid[k] = -1;
      this.par[k] = -1;
      this.sib[k] = -1;
      this.tags[k] = null;
      this.freeIds.push(k);
      this.live--;
      n++;
    }
    return n;
  }
  touch(id) {
    if (this.fl[id] & 2)
      return;
    this.fl[id] |= 2;
    if (this.nDirty >= this.dirtyList.length) {
      const d = new Int32Array(this.dirtyList.length * 2);
      d.set(this.dirtyList);
      this.dirtyList = d;
    }
    this.dirtyList[this.nDirty++] = id;
  }
  setPos(id, x, y, z) {
    const o = id * 16 + 12, L = this.L;
    if (L[o] === Math.fround(x) && L[o + 1] === Math.fround(y) && L[o + 2] === Math.fround(z))
      return false;
    L[o] = x;
    L[o + 1] = y;
    L[o + 2] = z;
    this.touch(id);
    return true;
  }
  setTRS(id, p, q, s) {
    const o = id * 16, L = this.L, x = q ? q[0] : 0, y = q ? q[1] : 0, z = q ? q[2] : 0, w = q ? q[3] : 1, sx = s === undefined ? 1 : typeof s === 'number' ? s : s[0], sy = s === undefined ? 1 : typeof s === 'number' ? s : s[1], sz = s === undefined ? 1 : typeof s === 'number' ? s : s[2];
    L[o] = (1 - 2 * (y * y + z * z)) * sx;
    L[o + 1] = 2 * (x * y + z * w) * sx;
    L[o + 2] = 2 * (x * z - y * w) * sx;
    L[o + 3] = 0;
    L[o + 4] = 2 * (x * y - z * w) * sy;
    L[o + 5] = (1 - 2 * (x * x + z * z)) * sy;
    L[o + 6] = 2 * (y * z + x * w) * sy;
    L[o + 7] = 0;
    L[o + 8] = 2 * (x * z + y * w) * sz;
    L[o + 9] = 2 * (y * z - x * w) * sz;
    L[o + 10] = (1 - 2 * (x * x + y * y)) * sz;
    L[o + 11] = 0;
    L[o + 12] = p[0];
    L[o + 13] = p[1];
    L[o + 14] = p[2];
    L[o + 15] = 1;
    this.touch(id);
  }
  setLocal(id, M, off) {
    const o = id * 16, L = this.L, f = off || 0;
    let same = true;
    for (let i = 0; i < 16; i++) {
      const v = Math.fround(M[f + i]);
      if (L[o + i] !== v) {
        L[o + i] = v;
        same = false;
      }
    }
    if (!same)
      this.touch(id);
    return !same;
  }
  /* world = parent's world x local, for one node */
  one(id) {
    const o = id * 16, L = this.L, W = this.W, p = this.par[id];
    if (p < 0) {
      for (let i = 0; i < 16; i++)
        W[o + i] = L[o + i];
    }
    else {
      const a = p * 16;
      for (let c = 0; c < 4; c++) {
        const l0 = L[o + c * 4], l1 = L[o + c * 4 + 1], l2 = L[o + c * 4 + 2], l3 = L[o + c * 4 + 3];
        for (let r = 0; r < 4; r++)
          W[o + c * 4 + r] = W[a + r] * l0 + W[a + 4 + r] * l1 + W[a + 8 + r] * l2 + W[a + 12 + r] * l3;
      }
    }
    this.at[id] = this.tick;
    if (this.nChanged >= this.changed.length) {
      const d = new Int32Array(this.changed.length * 2);
      d.set(this.changed);
      this.changed = d;
    }
    this.changed[this.nChanged++] = id;
  }
  /* the moved nodes and everything under them; a node under another moved node is worked out once, after its parent */
  update(P) {
    this.on = !P || P.sceneGraph !== false;
    this.tick++;
    this.nChanged = 0;
    this.frames++;
    let done = 0;
    if (!this.on) {
      for (let id = 0; id < this.n; id++)
        if (this.fl[id] & 1)
          this.touch(id);
    } /* the old cost: everything, every frame */
    const nD = this.nDirty, D = this.dirtyList, fl = this.fl;
    this.lastDirty = this.on ? nD : 0;
    for (let q = 0; q < nD; q++) {
      let id = D[q];
      if (!(fl[id] & 2) || !(fl[id] & 1)) {
        fl[id] &= ~2;
        continue;
      }
      for (let a = this.par[id]; a >= 0; a = this.par[a])
        if (fl[a] & 2)
          id = a; /* start from the highest moved node above it */
      let sp = 0;
      if (this.stack.length < this.live + 2)
        this.stack = new Int32Array(this.live * 2 + 16);
      const st = this.stack;
      st[sp++] = id;
      while (sp) {
        const k = st[--sp];
        fl[k] &= ~2;
        this.one(k);
        done++;
        for (let c = this.kid[k]; c >= 0; c = this.sib[c])
          st[sp++] = c;
      }
    }
    this.nDirty = 0;
    this.done += done;
    this.lastDone = done;
    return done;
  }
  world(id, out) {
    const o = id * 16;
    out = out || new Float32Array(16);
    for (let i = 0; i < 16; i++)
      out[i] = this.W[o + i];
    return out;
  }
  worldPos(id, out) {
    const o = id * 16 + 12;
    out = out || [0, 0, 0];
    out[0] = this.W[o];
    out[1] = this.W[o + 1];
    out[2] = this.W[o + 2];
    return out;
  }
  movedAt(id) {
    return this.at[id];
  }
  tag(id) {
    return this.tags[id];
  }
  kids(id) {
    const out = [];
    for (let c = this.kid[id]; c >= 0; c = this.sib[c])
      out.push(c);
    return out;
  }
  /* an animated model that plays nothing: its pose (every node's world matrix, every joint) is the same as last time, so it is not worked out again */
  rig(m) {
    if (!this.on || !m) {
      this.rigPoses++;
      return false;
    }
    if (m.actions && m.actions.length) {
      m.__still = 0;
      this.rigPoses++;
      return false;
    }
    if (m.__still) {
      this.rigSkips++;
      return true;
    }
    m.__still = 1;
    this.rigPoses++;
    return false;
  }
  stats() {
    const f = Math.max(1, this.frames);
    return { on: this.on, nodes: this.live, roots: (() => {
        let r = 0;
        for (let i = 0; i < this.n; i++)
          if ((this.fl[i] & 1) && this.par[i] < 0)
            r++;
        return r;
      })(), movedLastFrame: this.lastDirty, workedOutLastFrame: this.lastDone, workedOutPerFrame: +(this.done / f).toFixed(2),
      stillLastFrame: this.live - this.lastDone, modelPoses: this.rigPoses, modelPosesSkipped: this.rigSkips };
  }
  line() {
    const s = this.stats();
    return `scene graph: ${s.on ? 'on' : 'off (everything worked out every frame)'} · ${s.nodes} nodes (${s.nodes - s.roots} under a parent) · last frame ${s.workedOutLastFrame} world matrices worked out, ${s.stillLastFrame} still and untouched · ${s.workedOutPerFrame} a frame on average · model poses ${s.modelPoses} done, ${s.modelPosesSkipped} skipped (nothing playing)`;
  }
  init(R) {
    this.R = R;
    R.commands.on('scenegraph', () => this.stats(), 'scenegraph: the transform hierarchy: nodes, how many world matrices were worked out last frame');
    if (typeof GE !== 'undefined')
      GE.sceneGraph = () => this.stats();
  }
}
GameEngine.schema.Scene = Object.assign(GameEngine.schema.Scene || {}, { sceneGraph: { v: true, label: 'Scene graph: work out world matrices only for what moved (off: everything, every frame)' },
  _note: 'Scene management on the CPU: the transform hierarchy, the per-frame list of what changed and which systems reacted to it, draw order, object pools.' });
