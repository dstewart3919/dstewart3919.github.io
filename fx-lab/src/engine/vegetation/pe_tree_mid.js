/* =====================================================================
   Predator Engine · vegetation · trees at middle distance (vegetation/pe_tree_mid.js): class TreeMidSystem (TreeMid). v221.  @after engine/vegetation/tree_draw.js
   A tree was drawn with all its 15 to 25 thousand triangles up to 130 m away, then with about 500. The tree library makes two steps in between (about 6 and 2 thousand, the same
   branches, fewer and larger leaves, made larger still until the crown is as full); here they are grown too, on a worker thread, and used from treeMidA and treeMidB metres on (farther when the view is zoomed in). Up to treeMidA nothing changes.
   How it draws   the near trees of a variant are put in order (near, middle, farther) once a frame, and each part is drawn with its own mesh from the same list.
   Until a mesh is there, and in the sea's mirror (which uses the far mesh), all is as before.
   Settings (group Tree drawing): treeMid, treeMidA, treeMidB. Command: treemid.
   ===================================================================== */
/* the leaf area of a grown tree: each leaf is a flat card of four points */
function geLeafArea(g) {
  const L = g && g.leaves, P = L && L.position;
  let a = 0;
  for (let i = 0; P && i + 11 < P.length; i += 12) {
    const x = P[i + 3] - P[i], y = P[i + 4] - P[i + 1], z = P[i + 5] - P[i + 2], u = P[i + 6] - P[i], v = P[i + 7] - P[i + 1], w = P[i + 8] - P[i + 2];
    a += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u);
  }
  return a;
}
class TreeMidSystem extends PESystem {
  static key = 'treeMid';
  static needs = ['core', 'treedraw', 'vegetation', 'frame', 'workers'];
  static uses = ['commands'];
  constructor() {
    super('vegetation.treeMid', { label: 'Trees at middle distance: the library\u2019s in-between meshes', file: 'vegetation/pe_tree_mid.js', groups: ['Tree drawing'] });
    this.out = 0;
    this.n = [0, 0, 0];
    this.tmp = new Float32Array(8 * 64);
    this.made = 0;
  }
  init(R) {
    this.R = R;
    Predator.job('vegetation.treeMid', 'trees at middle distance', P => this.work(P), 26);
    if (R.commands)
      R.commands.on('treemid', () => this.line(), 'treemid: how many near trees are drawn with which mesh');
  }
  /* one tree at a time: asked of a worker, made into a mesh when it lands */
  work(P) {
    const T = this.R.treedraw, V = this.R.vegetation.veg;
    if (P.treeMid === false || !P.plants || !V || !V.sets || V.queue && V.queue.length || this.out)
      return false;
    for (const s of V.sets)
      if (s.kind === 'tree')
        for (const va of s.vars) {
          const r = T.res.get(va);
          if (!r || !r.one || !r.src || r.mid && r.mid.length >= r.want)
            continue;
          if (!r.mid) {
            r.mid = [];
            r.want = Math.max(0, 2 - r.src.lod);
            if (!r.want)
              continue;
          }
          this.grow(va, r, r.src.lod + 1 + r.mid.length);
          return true;
        }
    return false;
  }
  grow(va, r, lod) {
    const p = r.src.p, land = g => {
      this.out = 0;
      if (this.R.treedraw.res.get(va) !== r || !r.one || !r.mid)
        return; /* grown away meanwhile */
      this.full(g, r.src.area);
      const L = this.R.treedraw.mesh(g, va.ib[0]);
      [L.vao, ...L.bufs].forEach(x => Predator.own(x, this));
      r.mid.push(L);
      this.made++;
    };
    this.out = 1;
    const j = this.R.workers.run('dpTree', { p, lod }, { pri: 3, tag: 'treemid' });
    if (j && j.then)
      j.then(land, () => land(DP.tree.generateTree(p, lod)));
    else
      land(DP.tree.generateTree(p, lod));
  }
  /* fewer leaves would let the sky through: each grows about its middle until the tree has the full one's leaf area again */
  full(g, area) {
    const P = g.leaves && g.leaves.position, k = Math.min(1.8, Math.max(1, Math.sqrt(area / Math.max(geLeafArea(g), 1e-6))));
    if (!P || !(k > 1.01))
      return;
    for (let i = 0; i + 11 < P.length; i += 12)
      for (let c = 0; c < 3; c++) {
        const m = (P[i + c] + P[i + 3 + c] + P[i + 6 + c] + P[i + 9 + c]) / 4;
        for (let q = 0; q < 12; q += 3)
          P[i + q + c] = m + (P[i + q + c] - m) * k;
      }
    this.k = k;
  }
  free(r) {
    for (const L of r.mid || []) {
      gl.deleteVertexArray(L.vao);
      L.bufs.forEach(b => gl.deleteBuffer(b));
    }
    r.mid = null;
  }
  /* the near trees of a variant drawn in up to three parts; false = nothing to do here, draw them as before */
  draw(va, r, P) {
    const M = r.mid;
    if (P.treeMid === false || !M || !M.length)
      return 0;
    const B = va.bk[0], N = this.R.vegetation.veg.cullN;
    if (r.midN !== N || r.midB !== B.n) {
      r.midN = N;
      this.split(va, r, B, P);
      r.midB = B.n;
    }
    let at = 0, d = 0;
    for (let k = 0; k <= M.length; k++) {
      const n = r.parts[k], L = k ? M[k - 1] : r.one.d[0];
      this.n[k] += n;
      if (n) {
        gl.bindVertexArray(L.vao);
        if (k) { /* its own part of the list */
          gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[0]);
          gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, at * 32);
          gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, at * 32 + 16);
        }
        gl.drawElementsInstanced(gl.TRIANGLES, L.count, gl.UNSIGNED_INT, 0, n);
        d++;
      }
      at += n;
    }
    return d;
  }
  split(va, r, B, P) {
    const e = this.R.frame.eye || [0, 0, 0], A = B.arr, m = r.mid.length, one = r.src.lod === 0, zm = Math.max(1, (this.R.frame.zf || 1.7) / 1.7) ** 2, a = zm * (one ? P.treeMidA ?? 60 : P.treeMidB ?? 95) ** 2, b = zm * (P.treeMidB ?? 95) ** 2, c = r.parts = [0, 0, 0];
    if (this.tmp.length < B.n * 8)
      this.tmp = new Float32Array(B.n * 16);
    const T = this.tmp, of = i => {
      const x = A[i] - e[0], y = A[i + 1] - e[1], z = A[i + 2] - e[2], d = x * x + y * y + z * z;
      return d < a ? 0 : m > 1 && d >= b ? 2 : 1;
    };
    let w = 0, moved = false;
    for (let k = 0; k <= m; k++)
      for (let i = 0; i < B.n; i++)
        if (of(i * 8) === k) {
          if (w !== i)
            moved = true;
          for (let q = 0; q < 8; q++)
            T[w * 8 + q] = A[i * 8 + q];
          w++;
          c[k]++;
        }
    if (moved) {
      A.set(T.subarray(0, w * 8));
      gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[0]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, w * 8);
    }
  }
  line() {
    const n = this.n;
    this.n = [0, 0, 0];
    return `trees at middle distance: ${this.made} meshes made; near trees drawn since the last look: ${n[0]} in full, ${n[1]} middle, ${n[2]} farther`;
  }
}
Predator.auto(TreeMidSystem, 'TreeMid');
Object.assign(GameEngine.schema['Tree drawing'], { treeMid: { v: true, label: 'Middle distance: lighter tree meshes (off = the full mesh up to 130 m)' },
  treeMidA: { v: 60, min: 15, max: 130, step: 5, label: 'Middle distance: about a third of the triangles from here on (m)', when: P => P.treeMid !== false },
  treeMidB: { v: 95, min: 30, max: 130, step: 5, label: 'Middle distance: about an eighth of them from here on (m)', when: P => P.treeMid !== false } });
