/* =====================================================================
   Predator Engine · the one shared spatial index.
   Every system that asks "what is in view?" or "what could touch this?" asks here, so nothing keeps a private grid or tree. Things are filed in named
   layers; a layer is a set of boxes with a bounding-volume tree (FXR.bvh) over them, and what each box stands for (the owner's items). Static layers are
   rebuilt when their owner says they changed; the moving layer is rebuilt every physics step. The index keeps its own state (a PESystem subclass).
   Layers today:
   bucket   the 16 x 16 pieces of the world: each box holds its terrain, water and plants (culling for the camera, the shadow bands and the sea mirror)
   object   floating and placed objects (culling, collision, the camera's own clearance)
   trunk    tree trunks: hard        bush   bushes: soft (they slow you down)        shot   shots in flight (moving; shot against shot)
   Calls:
   Spatial.set('object',boxes,n,items)     replace a layer: n x 6 floats (min xyz, max xyz); items is what the owner wants back for an id (an array, or a typed array it indexes itself)
   Spatial.frustum('bucket',planes,out)    ids in view (six planes from FXR.planes) -> count        Spatial.box('object',mn,mx,out)   ids whose box overlaps mn..mx -> count
   Spatial.ray('object',o,d,tmax,out)      ids whose box the ray crosses -> count
   Spatial.query(mask,mn,mx,fn)            every layer in the mask: fn(layerName,id,item); the mask comes from Spatial.mask('trunk','bush','object')
   Spatial.report()                        each layer: how many boxes, tree nodes, how often it was rebuilt and asked
   Sound, streaming, AI and water spray will file and ask here as they are built; a new kind of thing is a new layer, not a new structure.
   ===================================================================== */
class SpatialIndex extends PESystem {
  static key = 'spatial';
  static needs = [];
  static persist = ['L', 'asked']; /* the layers others filed are kept across reload */
  constructor() {
    super('spatial', { label: 'Spatial index', file: 'pe_spatial.js' });
    this.L = new Map();
    this.asked = 0;
  }
  layer(name) {
    let l = this.L.get(name);
    if (!l) {
      l = { name, bit: 1 << this.L.size, n: 0, B: null, tree: null, items: null, built: 0, asked: 0, ids: new Int32Array(64) };
      this.L.set(name, l);
    }
    return l;
  }
  mask(...names) {
    let m = 0;
    for (const n of names)
      m |= this.layer(n).bit;
    return m;
  }
  set(name, B, n, items) {
    const l = this.layer(name);
    l.B = B;
    l.n = n;
    l.items = items || null;
    l.tree = FXR.bvh.build(B, n);
    l.built++;
    return l;
  }
  frustum(name, pl, out) {
    const l = this.layer(name);
    l.asked++;
    this.asked++;
    return l.tree ? FXR.bvh.frustum(l.tree, pl, out) : 0;
  }
  box(name, mn, mx, out) {
    const l = this.layer(name);
    l.asked++;
    this.asked++;
    return l.tree ? FXR.bvh.overlap(l.tree, mn, mx, out) : 0;
  }
  ray(name, o, d, tmax, out) {
    const l = this.layer(name);
    l.asked++;
    this.asked++;
    return l.tree ? FXR.bvh.ray(l.tree, o, d, tmax, out) : 0;
  }
  /* several layers at once. fn must not ask the same layer again while it is being walked (each layer has one scratch list). */
  query(mask, mn, mx, fn) {
    let n = 0;
    for (const l of this.L.values()) {
      if (!(l.bit & mask) || !l.tree || !l.n)
        continue;
      if (l.ids.length < l.n)
        l.ids = new Int32Array(l.n);
      l.asked++;
      this.asked++;
      const k = FXR.bvh.overlap(l.tree, mn, mx, l.ids);
      for (let q = 0; q < k; q++) {
        const id = l.ids[q];
        fn(l.name, id, l.items && !ArrayBuffer.isView(l.items) ? l.items[id] : id);
      }
      n += k;
    }
    return n;
  }
  report() {
    return [...this.L.values()].map(l => ({ layer: l.name, boxes: l.n, treeNodes: l.tree ? l.tree.nn : 0, rebuilt: l.built, asked: l.asked }));
  }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R) {
    this.R = R;
  }
}
