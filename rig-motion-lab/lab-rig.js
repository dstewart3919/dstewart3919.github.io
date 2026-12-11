'use strict';
/* LabRig: automatic skeleton extraction and skin-weight solving for static meshes.

   Skeleton (geodesic level-set graph)
   1. Solid voxelisation: voxels touched by triangles form a shell; everything the grid border cannot
      flood-fill through the shell is inside. Small gaps in the mesh do not leak.
   2. Root at the thickest interior voxel (largest distance to the surface).
   3. Geodesic distance from the root through the interior (26-neighbour Dijkstra).
   4. The distance is cut into bands; each connected piece of a band is a node, linked to the piece it
      touches in the previous band. This tree follows limbs, tail and neck.
   5. Short side branches are pruned, chains simplified (Douglas-Peucker on the centre line, then split
      so no bone exceeds a target length), named and given roles (leg, arm, tail, neck/head, spine).

   Weights (geodesic voxel binding)
   Each bone region is rasterised into the interior; geodesic distance from it through the volume ranks
   bones per vertex, so a thigh never takes weight from the belly beside it. w ~ 1 / d^p, smoothed over
   the mesh, top 4 kept.

   DOM- and GL-free. Mesh input: { pos: Float32Array (world, bind pose), nrm, idx: Uint32Array }. */
(function (root) {
  const M = root.LabMesh, v3 = M.v3;
  let lastYield = 0; // yield to the page about every 150 ms of work so the UI keeps drawing progress
  const yieldUI = () => { const t = (typeof performance !== 'undefined' ? performance : Date).now(); if (t - lastYield < 150) return Promise.resolve(); lastYield = t; return new Promise(r => setTimeout(r, 0)); };

  // ---------------------------------------------------------------- binary min-heap
  class Heap {
    constructor(n) { this.k = new Float32Array(n); this.v = new Int32Array(n); this.n = 0; }
    push(key, val) {
      if (this.n >= this.k.length) { const k = new Float32Array(this.k.length * 2), v = new Int32Array(this.k.length * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v; }
      let i = this.n++; const K = this.k, V = this.v;
      while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= key) break; K[i] = K[p]; V[i] = V[p]; i = p; }
      K[i] = key; V[i] = val;
    }
    pop() { // returns value; key in this.top
      const K = this.k, V = this.v, rv = V[0]; this.top = K[0];
      const key = K[--this.n], val = V[this.n]; let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= this.n) break; if (c + 1 < this.n && K[c + 1] < K[c]) c++; if (K[c] >= key) break; K[i] = K[c]; V[i] = V[c]; i = c; }
      K[i] = key; V[i] = val; return rv;
    }
  }
  // 26-neighbourhood offsets and lengths
  function nbrs(nx, ny) {
    const o = [], d = [];
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy && !dz) continue; o.push([dx, dy, dz, dx + nx * (dy + ny * dz)]); d.push(Math.hypot(dx, dy, dz));
    }
    return { o, d };
  }
  function geodesic(occ, grid, seeds, cutoff = Infinity, out) {
    const { nx, ny, nz } = grid, N = nx * ny * nz, D = out || new Float32Array(N);
    D.fill(Infinity); const H = new Heap(1 << 16), { o, d } = nbrs(nx, ny);
    for (const s of seeds) { if (D[s] > 0) { D[s] = 0; H.push(0, s); } }
    while (H.n) {
      const i = H.pop(), di = H.top; if (di > D[i] || di > cutoff) continue;
      const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
      for (let k = 0; k < 26; k++) {
        const ox = o[k]; const xx = x + ox[0], yy = y + ox[1], zz = z + ox[2];
        if (xx < 0 || yy < 0 || zz < 0 || xx >= nx || yy >= ny || zz >= nz) continue;
        const j = i + ox[3]; if (!occ[j]) continue;
        const nd = di + d[k]; if (nd < D[j]) { D[j] = nd; H.push(nd, j); }
      }
    }
    return D;
  }

  // ---------------------------------------------------------------- solid voxels
  function solidify(mesh, res) {
    const b = M.bounds(mesh.pos), grid = M.makeGrid(b.min, b.max, res, 2), { nx, ny, nz, min, h } = grid, N = nx * ny * nz;
    const shell = new Uint8Array(N), P = mesh.pos, I = mesh.idx;
    const mark = (x, y, z) => { const i = Math.floor((x - min[0]) / h), j = Math.floor((y - min[1]) / h), k = Math.floor((z - min[2]) / h); if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) shell[i + nx * (j + ny * k)] = 1; };
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, bb = I[t + 1] * 3, c = I[t + 2] * 3;
      const e = Math.max(Math.hypot(P[bb] - P[a], P[bb + 1] - P[a + 1], P[bb + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]));
      const n = Math.max(1, Math.ceil(e / (h * 0.5)));
      for (let s = 0; s <= n; s++) for (let r = 0; r <= n - s; r++) {
        const u = s / n, v = r / n, w = 1 - u - v;
        mark(P[a] * w + P[bb] * u + P[c] * v, P[a + 1] * w + P[bb + 1] * u + P[c + 1] * v, P[a + 2] * w + P[bb + 2] * u + P[c + 2] * v);
      }
    }
    // flood the outside from the border through non-shell voxels
    const out = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
    const seed = i => { if (!shell[i] && !out[i]) { out[i] = 1; st[sp++] = i; } };
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) seed(x + nx * (y + ny * z));
    while (sp) {
      const i = st[--sp], x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
      if (x > 0) seed(i - 1); if (x < nx - 1) seed(i + 1); if (y > 0) seed(i - nx); if (y < ny - 1) seed(i + nx); if (z > 0) seed(i - nx * ny); if (z < nz - 1) seed(i + nx * ny);
    }
    const occ = new Uint8Array(N); for (let i = 0; i < N; i++) occ[i] = out[i] ? 0 : 1;
    M.largestComponent(occ, nx, ny, nz);
    const e2 = M.edt3(nx, ny, nz, i => !occ[i]), r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = occ[i] ? Math.sqrt(e2[i]) : 0;
    return { grid, occ, r };
  }
  const centre = (grid, i) => { const { nx, ny, min, h } = grid; return [min[0] + (i % nx + 0.5) * h, min[1] + (((i / nx) | 0) % ny + 0.5) * h, min[2] + (((i / (nx * ny)) | 0) + 0.5) * h]; };
  const cellOf = (grid, p) => { const { nx, ny, nz, min, h } = grid; const x = Math.floor((p[0] - min[0]) / h), y = Math.floor((p[1] - min[1]) / h), z = Math.floor((p[2] - min[2]) / h); return (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) ? -1 : x + nx * (y + ny * z); };

  // ---------------------------------------------------------------- skeleton
  /**
   * autoSkeleton(mesh, opt) -> { joints: [{ name, pos, parent, radius }], chains: [{ role, side, joints }], vox }
   * opt: { res (voxels on the longest side, 80), boneLen (fraction of the model's size, 0.09), prune (0..1, 0.5), symmetric (bool), forward ([0,0,1] or null = guess) }
   */
  function autoSkeleton(mesh, opt = {}) {
    const res = opt.res || 80, vox = solidify(mesh, res), { grid, occ, r } = vox, { nx, ny, nz, h } = grid, N = occ.length;
    const b = M.bounds(mesh.pos), size = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
    // root: thickest voxel, nudged toward the volume's centroid so a big head does not win
    let cx = 0, cy = 0, cz = 0, cnt = 0; for (let i = 0; i < N; i++) if (occ[i]) { const c = centre(grid, i); cx += c[0]; cy += c[1]; cz += c[2]; cnt++; }
    if (!cnt) throw new Error('The mesh has no interior: it may be a flat or open surface.');
    const cen = [cx / cnt, cy / cnt, cz / cnt]; let rootI = -1, best = -1e9;
    for (let i = 0; i < N; i++) if (occ[i]) { const sc = r[i] * h - 0.15 * v3.dist(centre(grid, i), cen); if (sc > best) { best = sc; rootI = i; } }
    const D = geodesic(occ, grid, [rootI]);
    let maxD = 0; for (let i = 0; i < N; i++) if (occ[i] && D[i] < Infinity && D[i] > maxD) maxD = D[i];
    // level-set components
    const bw = Math.max(1.5, maxD / 34), band = new Int32Array(N).fill(-1);
    for (let i = 0; i < N; i++) if (occ[i] && D[i] < Infinity) band[i] = Math.floor(D[i] / bw);
    const comp = new Int32Array(N).fill(-1), nodes = [], st = new Int32Array(N), { o } = nbrs(nx, ny);
    for (let s = 0; s < N; s++) {
      if (band[s] < 0 || comp[s] >= 0) continue;
      const id = nodes.length, bnd = band[s]; let sp = 0, n = 0, sx = 0, sy = 0, sz = 0, sr = 0; st[sp++] = s; comp[s] = id;
      const parents = new Map();
      while (sp) {
        const i = st[--sp]; n++; const c = centre(grid, i); sx += c[0]; sy += c[1]; sz += c[2]; sr += r[i];
        const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
        for (const ox of o) {
          const xx = x + ox[0], yy = y + ox[1], zz = z + ox[2]; if (xx < 0 || yy < 0 || zz < 0 || xx >= nx || yy >= ny || zz >= nz) continue;
          const j = i + ox[3]; if (band[j] === bnd && comp[j] < 0) { comp[j] = id; st[sp++] = j; }
          else if (band[j] === bnd - 1 && comp[j] >= 0) parents.set(comp[j], (parents.get(comp[j]) || 0) + 1);
        }
      }
      let par = -1, pc = 0; for (const [k, c] of parents) if (c > pc) { pc = c; par = k; }
      nodes.push({ id, band: bnd, n, c: [sx / n, sy / n, sz / n], r: sr / n * h, parent: par, kids: [] });
    }
    // components whose parent is in a band visited later (rare) are re-linked by nearest centroid
    for (const nd of nodes) if (nd.parent < 0 && nd.band > 0) {
      let bestP = -1, bd = 1e9; for (const q of nodes) if (q.band === nd.band - 1) { const dd = v3.dist(q.c, nd.c); if (dd < bd) { bd = dd; bestP = q.id; } }
      nd.parent = bestP;
    }
    for (const nd of nodes) if (nd.parent >= 0) nodes[nd.parent].kids.push(nd.id);
    const rootNode = nodes.find(nd => nd.band === 0 && comp[rootI] === nd.id) || nodes[comp[rootI]];
    rootNode.c = centre(grid, rootI);
    // prune: branch depth in bands
    const depth = id => { const nd = nodes[id]; if (nd.depth !== undefined) return nd.depth; let d = 0; for (const k of nd.kids) d = Math.max(d, depth(k) + 1); return (nd.depth = d); };
    for (const nd of nodes) depth(nd.id);
    const minDepth = Math.max(2, Math.round((opt.prune ?? 0.5) * 7));
    const keep = id => {
      const nd = nodes[id]; let kids = nd.kids.filter(k => nodes[k].n > 1);
      if (kids.length > 1) {
        const deepest = Math.max(...kids.map(k => nodes[k].depth));
        kids = kids.filter(k => nodes[k].depth >= minDepth || nodes[k].depth === deepest);
        // merge siblings that are a split of the same limb (centroids very close)
        const merged = []; for (const k of kids.sort((a, b2) => nodes[b2].n - nodes[a].n)) { if (!merged.some(m => v3.dist(nodes[m].c, nodes[k].c) < 2.2 * Math.max(nodes[m].r, nodes[k].r))) merged.push(k); }
        kids = merged;
      }
      nd.keep = kids; for (const k of kids) keep(k);
    };
    keep(rootNode.id);
    // chains of centroids between branch points
    const chains = [];
    const walk = (startId, fromPos) => {
      for (const k of nodes[startId].keep) {
        const pts = [fromPos], rad = []; let id = k;
        for (;;) { const nd = nodes[id]; pts.push(nd.c); rad.push(nd.r); if (nd.keep.length !== 1) break; id = nd.keep[0]; }
        const ch = { pts, rad, endId: id, parentChain: null };
        chains.push(ch);
        if (nodes[id].keep.length > 1) ch.branchKids = id;
      }
    };
    // breadth-first over branch points
    const queue = [[rootNode.id, rootNode.c, -1]];
    while (queue.length) {
      const [id, pos, parentChain] = queue.shift(); const before = chains.length;
      walk(id, pos);
      for (let c = before; c < chains.length; c++) { chains[c].parentChain = parentChain; if (chains[c].branchKids !== undefined) queue.push([chains[c].branchKids, chains[c].pts[chains[c].pts.length - 1], c]); }
    }
    // centre-line smoothing and simplification into bones
    const target = (opt.boneLen ?? 0.09) * size;
    const joints = [{ name: 'root', pos: rootNode.c.slice(), parent: -1, radius: rootNode.r, chain: -1 }];
    const chainEndJoint = [];
    chains.forEach((ch, ci) => {
      let P = ch.pts.map(p => p.slice());
      for (let it = 0; it < 2; it++) P = P.map((p, i) => (i === 0 || i === P.length - 1) ? p : v3.scale(v3.add(v3.add(P[i - 1], P[i + 1]), v3.scale(p, 2)), 0.25));
      const tol = 0.35 * (ch.rad.reduce((a, c) => a + c, 0) / ch.rad.length);
      const keepIdx = dp(P, tol);
      let pts = keepIdx.map(i => P[i]);
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) { const L = v3.dist(pts[i - 1], pts[i]), n = Math.max(1, Math.round(L / target)); for (let s = 1; s <= n; s++) out.push(v3.lerp(pts[i - 1], pts[i], s / n)); }
      // drop a too-short final bone
      if (out.length > 2 && v3.dist(out[out.length - 1], out[out.length - 2]) < 0.3 * target) out.splice(out.length - 2, 1);
      const parentJoint = ch.parentChain < 0 ? 0 : chainEndJoint[ch.parentChain];
      let prev = parentJoint; ch.joints = [parentJoint];
      for (let i = 1; i < out.length; i++) {
        const rr = ch.rad[Math.min(ch.rad.length - 1, Math.round((i / (out.length - 1)) * (ch.rad.length - 1)))] || joints[prev].radius;
        joints.push({ name: '', pos: out[i], parent: prev, radius: rr, chain: ci }); prev = joints.length - 1; ch.joints.push(prev);
      }
      chainEndJoint[ci] = prev;
    });
    const skel = { joints, chains: chains.map(c => ({ joints: c.joints, parentChain: c.parentChain, role: 'limb', side: '' })), vox, size, bounds: b };
    nameSkeleton(skel, opt);
    if (opt.symmetric) symmetrize(skel);
    return skel;
  }
  function dp(P, tol) { // Douglas-Peucker indices
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
    const rec = (a, b) => {
      let md = 0, mi = -1; const ab = v3.sub(P[b], P[a]), L = v3.len(ab) || 1e-9;
      for (let i = a + 1; i < b; i++) { const d = v3.len(v3.cross(v3.sub(P[i], P[a]), ab)) / L; if (d > md) { md = d; mi = i; } }
      if (md > tol) { keep[mi] = 1; rec(a, mi); rec(mi, b); }
    };
    rec(0, P.length - 1);
    return [...keep.keys()].filter(i => keep[i]);
  }

  // ---------------------------------------------------------------- naming and roles
  /** Roles from the chain tree: legs reach the ground; the head is the thickest remaining tip, the tail the most
      backward one; everything on the root->head path is spine/neck, on the root->tail path tail; the rest are arms. */
  function nameSkeleton(skel, opt = {}) {
    const { joints, chains, bounds: b } = skel, H = b.max[1] - b.min[1], W = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]);
    const rootP = joints[0].pos;
    const tipJ = c => c.joints[c.joints.length - 1], tip = c => joints[tipJ(c)].pos, tipR = c => joints[tipJ(c)].radius;
    const kids = chains.map(() => []); chains.forEach((c, i) => { if (c.parentChain >= 0) kids[c.parentChain].push(i); });
    const desc = i => [i, ...kids[i].flatMap(desc)];
    const path = i => { const p = []; for (let c = i; c >= 0; c = chains[c].parentChain) p.unshift(c); return p; };
    chains.forEach(c => { c.role = ''; });
    // legs: a chain whose tip reaches the ground band, plus everything below it (toes)
    chains.forEach((c, i) => { if (!c.role && tip(c)[1] < b.min[1] + 0.18 * H && tip(c)[1] < rootP[1] - 0.2 * H) for (const d of desc(i)) chains[d].role = 'leg'; });
    // a leg chain should start at the hip: if the chain above it only exists to reach the leg, it is part of the leg too
    const leaves = chains.map((c, i) => i).filter(i => !kids[i].length && !chains[i].role);
    let headC = -1, fwd = opt.forward || null;
    if (leaves.length) {
      const sc = i => tipR(chains[i]) * (1 + 0.6 * (tip(chains[i])[1] - rootP[1]) / Math.max(H, 1e-6)) + (fwd ? 0.25 * tipR(chains[i]) * Math.sign(v3.dot(v3.sub(tip(chains[i]), rootP), fwd)) : 0);
      headC = leaves.reduce((a, c) => (sc(c) > sc(a) ? c : a));
      if (!fwd) { const d = v3.sub(tip(chains[headC]), rootP); d[1] = 0; fwd = v3.len(d) > 1e-6 ? v3.norm(d) : [0, 0, 1]; }
    }
    fwd = fwd || [0, 0, 1];
    if (Math.abs(fwd[0]) > Math.abs(fwd[2])) fwd = [Math.sign(fwd[0]), 0, 0]; else fwd = [0, 0, Math.sign(fwd[2]) || 1];
    skel.forward = fwd;
    let tailC = -1, tmin = 0;
    for (const i of leaves) { if (i === headC) continue; const s = v3.dot(v3.sub(tip(chains[i]), rootP), fwd); if (s < tmin) { tmin = s; tailC = i; } }
    const headPath = headC >= 0 ? path(headC) : [], tailPath = tailC >= 0 ? path(tailC).filter(c => !headPath.includes(c)) : [];
    for (const c of headPath) chains[c].role = 'neck';
    for (const c of tailPath) chains[c].role = 'tail';
    chains.forEach(c => { if (!c.role) c.role = tip(c)[1] > b.min[1] + 0.18 * H ? 'arm' : 'leg'; });
    // sides (the animal's left is +x when it faces +z)
    const left = v3.cross([0, 1, 0], fwd);
    chains.forEach(c => { const s = v3.dot(v3.sub(tip(c), rootP), left); c.side = (c.role === 'leg' || c.role === 'arm') && Math.abs(s) > 0.05 * W ? (s > 0 ? 'L' : 'R') : ''; });
    // names
    const used = new Set(['root']); joints[0].name = 'root';
    const nameJ = (j, n) => { let k = n, q = 2; while (used.has(k)) k = n + '_' + q++; used.add(k); joints[j].name = k; };
    const along = cs => cs.flatMap(c => chains[c].joints.slice(1));
    if (headPath.length) {
      const js = along(headPath);
      // the neck starts after the last joint that carries a leg or arm branch
      let shoulder = -1; js.forEach((j, i) => { if (chains.some(c => c.parentChain >= 0 && (c.role === 'leg' || c.role === 'arm') && c.joints[0] === j)) shoulder = i; });
      if (shoulder < 0 || shoulder >= js.length - 1) shoulder = Math.floor((js.length - 1) / 2);
      js.forEach((j, i) => nameJ(j, i === js.length - 1 ? 'head' : i <= shoulder ? 'spine' + (i + 1) : 'neck' + (i - shoulder)));
    }
    along(tailPath).forEach((j, i) => nameJ(j, 'tail' + (i + 1)));
    const LEG = ['thigh', 'shin', 'ankle', 'foot', 'toe'], ARM = ['upperarm', 'forearm', 'hand', 'finger'];
    chains.forEach((c, ci) => {
      if (c.role !== 'leg' && c.role !== 'arm') return;
      const parentSame = c.parentChain >= 0 && chains[c.parentChain].role === c.role;
      // legs hanging from the front half (quadruped forelimbs) take arm names; their role stays 'leg'
      const front = c.role === 'leg' && v3.dot(v3.sub(joints[c.joints[0]].pos, rootP), fwd) > 0.12 * W;
      const base = c.role === 'leg' && !front ? LEG : ARM, off = parentSame ? base.length - 1 : 0;
      c.joints.slice(1).forEach((j, i) => { const k = off + i; nameJ(j, (k < base.length ? base[k] : base[base.length - 1] + (k - base.length + 2)) + (c.side ? '.' + c.side : '')); });
    });
    joints.forEach((jt, i) => { if (!jt.name) nameJ(i, 'bone' + i); });
  }
  function symmetrize(skel) {
    const { joints, chains } = skel, cx = joints[0].pos[0];
    for (const c of chains) {
      if (c.side !== 'L') continue;
      const m = chains.find(o => o !== c && o.side === 'R' && o.role === c.role && o.joints.length === c.joints.length && o.parentChain === c.parentChain);
      if (!m) continue;
      for (let i = 1; i < c.joints.length; i++) {
        const a = joints[c.joints[i]].pos, bb = joints[m.joints[i]].pos;
        const avg = [((a[0] - cx) - (bb[0] - cx)) / 2, (a[1] + bb[1]) / 2, (a[2] + bb[2]) / 2];
        joints[c.joints[i]].pos = [cx + avg[0], avg[1], avg[2]]; joints[m.joints[i]].pos = [cx - avg[0], avg[1], avg[2]];
      }
    }
  }

  // ---------------------------------------------------------------- skin weights
  /**
   * solveWeights(mesh, skel, opt) -> { joints: Float32Array(nv*4), weights: Float32Array(nv*4) }
   * opt: { falloff (power, 3), smooth (iterations, 6), onProgress(f), vox (reuse) }
   */
  async function solveWeights(mesh, skel, opt = {}) {
    const vox = opt.vox || skel.vox || solidify(mesh, opt.res || 80), { grid, occ } = vox, { h } = grid, N = occ.length;
    const J = skel.joints, nj = J.length, nv = mesh.pos.length / 3;
    const kids = J.map(() => []); J.forEach((j, i) => { if (j.parent >= 0) kids[j.parent].push(i); });
    // each joint owns the segments to its children (a leaf owns a short stub past its tip)
    const segs = J.map((j, i) => {
      if (kids[i].length) return kids[i].map(k => [j.pos, J[k].pos]);
      const p = j.parent >= 0 ? J[j.parent].pos : j.pos, d = v3.sub(j.pos, p), L = v3.len(d);
      return [[j.pos, L > 1e-6 ? v3.add(j.pos, v3.scale(d, 0.45)) : j.pos]];
    });
    const K = 6, bestJ = new Int16Array(N * K).fill(-1), bestD = new Float32Array(N * K).fill(Infinity);
    const D = new Float32Array(N);
    const cutoff = (opt.cutoff || 0.6) * skel.size / h;
    for (let j = 0; j < nj; j++) {
      const seeds = new Set();
      for (const [a, b] of segs[j]) {
        const L = v3.dist(a, b), n = Math.max(1, Math.ceil(L / (h * 0.5)));
        for (let s = 0; s <= n; s++) { const c = cellOf(grid, v3.lerp(a, b, s / n)); if (c >= 0 && occ[c]) seeds.add(c); }
      }
      if (!seeds.size) { // bone outside the volume: seed the nearest interior voxel
        const p = J[j].pos; let bi = -1, bd = 1e9; for (let i = 0; i < N; i++) if (occ[i]) { const dd = v3.dist(centre(grid, i), p); if (dd < bd) { bd = dd; bi = i; } }
        if (bi >= 0) seeds.add(bi);
      }
      geodesic(occ, grid, seeds, cutoff, D);
      for (let i = 0; i < N; i++) {
        const d = D[i]; if (d === Infinity) continue; const o = i * K;
        if (d >= bestD[o + K - 1]) continue;
        let k = K - 1; while (k > 0 && bestD[o + k - 1] > d) { bestD[o + k] = bestD[o + k - 1]; bestJ[o + k] = bestJ[o + k - 1]; k--; }
        bestD[o + k] = d; bestJ[o + k] = j;
      }
      if (opt.onProgress) opt.onProgress(0.8 * (j + 1) / nj);
      await yieldUI();
    }
    // vertices -> nearest interior voxel (walk inward along the normal)
    const p = mesh.pos, n = mesh.nrm, VJ = new Int16Array(nv * K).fill(-1), VW = new Float32Array(nv * K), pw = opt.falloff ?? 3;
    for (let v = 0; v < nv; v++) {
      const P = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]], Nn = n ? [n[v * 3], n[v * 3 + 1], n[v * 3 + 2]] : [0, 0, 0];
      let c = -1, extra = 0;
      for (let s = 0; s <= 6; s++) { const q = v3.sub(P, v3.scale(Nn, s * h * 0.5)), cc = cellOf(grid, q); if (cc >= 0 && occ[cc] && bestJ[cc * K] >= 0) { c = cc; extra = s * 0.5; break; } }
      if (c < 0) { // fall back to Euclidean distance to the bone segments
        const ds = J.map((_, j) => Math.min(...segs[j].map(([a, b]) => segDist(P, a, b))));
        const ord = ds.map((d, j) => [d, j]).sort((a, b) => a[0] - b[0]).slice(0, K);
        ord.forEach(([d, j], k) => { VJ[v * K + k] = j; VW[v * K + k] = 1 / Math.pow(d / h + 1, pw); });
        continue;
      }
      for (let k = 0; k < K; k++) { const j = bestJ[c * K + k]; if (j < 0) break; VJ[v * K + k] = j; VW[v * K + k] = 1 / Math.pow(bestD[c * K + k] + extra + 1, pw); }
    }
    // normalise, then smooth over the mesh with sparse per-vertex sets
    normalizeSparse(VJ, VW, nv, K);
    const adj = M.adjacency(mesh.idx, nv), iters = opt.smooth ?? 6;
    const tmpJ = new Int16Array(nv * K), tmpW = new Float32Array(nv * K), acc = new Map();
    for (let it = 0; it < iters; it++) {
      for (let v = 0; v < nv; v++) {
        acc.clear();
        const add = (u, s) => { for (let k = 0; k < K; k++) { const j = VJ[u * K + k]; if (j < 0) break; acc.set(j, (acc.get(j) || 0) + VW[u * K + k] * s); } };
        add(v, 1); const a = adj.off[v], b = adj.off[v + 1], nn = b - a; if (nn) for (let q = a; q < b; q++) add(adj.nb[q], 1 / nn);
        const top = [...acc].sort((x, y) => y[1] - x[1]).slice(0, K);
        for (let k = 0; k < K; k++) { tmpJ[v * K + k] = k < top.length ? top[k][0] : -1; tmpW[v * K + k] = k < top.length ? top[k][1] : 0; }
      }
      VJ.set(tmpJ); VW.set(tmpW); normalizeSparse(VJ, VW, nv, K);
      if (opt.onProgress) opt.onProgress(0.8 + 0.2 * (it + 1) / Math.max(1, iters));
      await yieldUI();
    }
    // top 4
    const joints = new Float32Array(nv * 4), weights = new Float32Array(nv * 4);
    for (let v = 0; v < nv; v++) {
      let s = 0; for (let k = 0; k < 4; k++) { const j = VJ[v * K + k]; if (j >= 0) { joints[v * 4 + k] = j; weights[v * 4 + k] = VW[v * K + k]; s += VW[v * K + k]; } }
      if (s > 0) for (let k = 0; k < 4; k++) weights[v * 4 + k] /= s; else { joints[v * 4] = 0; weights[v * 4] = 1; }
    }
    return { joints, weights };
  }
  function normalizeSparse(VJ, VW, nv, K) { for (let v = 0; v < nv; v++) { let s = 0; for (let k = 0; k < K; k++) s += VW[v * K + k]; if (s > 0) for (let k = 0; k < K; k++) VW[v * K + k] /= s; } }
  function segDist(p, a, b) { const ab = v3.sub(b, a), L2 = v3.dot(ab, ab); const t = L2 > 0 ? Math.max(0, Math.min(1, v3.dot(v3.sub(p, a), ab) / L2)) : 0; return v3.dist(p, v3.add(a, v3.scale(ab, t))); }

  // ---------------------------------------------------------------- utilities
  /** bone capsule radii from the mesh (for picking and hit reactions) */
  function boneRadii(mesh, skel, weights) {
    const J = skel.joints, nj = J.length, sum = new Float64Array(nj), cnt = new Float64Array(nj);
    for (let v = 0; v < mesh.pos.length / 3; v++) {
      const j = weights.joints[v * 4]; if (weights.weights[v * 4] < 0.5) continue;
      const P = [mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]], par = J[j];
      const kid = J.findIndex(x => x.parent === j);
      sum[j] += kid >= 0 ? segDist(P, par.pos, J[kid].pos) : v3.dist(P, par.pos); cnt[j]++;
    }
    return J.map((j, i) => cnt[i] ? sum[i] / cnt[i] : (j.radius || 0.05));
  }
  /** a range-of-motion test clip: each joint bends in turn, then the whole chain together */
  function romClip(skel, opt = {}) {
    const J = skel.joints, nj = J.length, per = opt.per || 0.5, fps = 30;
    const order = J.map((_, i) => i).filter(i => i > 0);
    const dur = order.length * per + 2, n = Math.round(dur * fps) + 1, times = new Float32Array(n);
    const tracks = order.map(j => ({ joint: j, path: 'rotation', values: new Float32Array(n * 4) }));
    for (let f = 0; f < n; f++) {
      const t = f / fps; times[f] = t;
      order.forEach((j, k) => {
        const parent = J[j].parent >= 0 ? J[J[j].parent].pos : J[j].pos, dir = v3.norm(v3.sub(J[j].pos, parent));
        let ax = v3.cross(dir, [0, 1, 0]); if (v3.len(ax) < 1e-3) ax = [1, 0, 0];
        const t0 = k * per, solo = t >= t0 && t < t0 + per ? Math.sin((t - t0) / per * Math.PI * 2) : 0;
        const all = t > order.length * per ? Math.sin((t - order.length * per) / 2 * Math.PI * 2) * 0.5 : 0;
        const q = M.q.axisAngle(ax, (solo + all) * 0.45);
        tracks[k].values.set(q, f * 4);
      });
    }
    return { name: 'Range of motion', times, tracks, extras: { loop: true } };
  }

  root.LabRig = { solidify, geodesic, autoSkeleton, nameSkeleton, symmetrize, solveWeights, boneRadii, romClip, segDist };
})(typeof self !== 'undefined' ? self : this);
