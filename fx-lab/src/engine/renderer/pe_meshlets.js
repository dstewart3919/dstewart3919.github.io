/* =====================================================================
   Predator Engine · renderer · big meshes drawn in small clusters (renderer/pe_meshlets.js): class MeshletSystem (Meshlets). v195.  @after engine/core/pe_heavy_jobs.js
   A big mesh is one draw: all of it goes through the vertex shader even when half of it faces away or is out of view. Here it is cut once into clusters of at most
   64 triangles (128 in open sheets) that lie together and face the same way, its index buffer is put in that order (same triangles, same vertices), and each frame only the clusters
   that can be seen are drawn, for the camera, for each sun shadow map, for the mirror in the water.
   A cluster is left out when
   bounds   its sphere is outside the view (or outside the shadow map's box);
   facing   every triangle in it faces away from the eye (or from the sun). This is only right where a surface is closed, so that the front of it covers the back:
        the builder finds that out by itself. Corners at the same place are joined, the pieces of the mesh are found, and a piece is closed when each edge is
        used once in each direction. Open sheets (car panels seen from both sides) are only tested by their bounds. An owner may say its openings
        are out of sight (sealed: rocks cut off below the ground), except for some vertices (open: rocks cut by a cave). With the eye inside a piece's box nothing
        of it is left out for its facing. Glass and other blended parts keep their order and are only tested by their bounds.
   The eye (or the direction of an orthographic view) is worked out from the matrix, in the mesh's own space, so moving, turning, scaled and mirrored objects work too.
   Meshlets.make(spec)        spec: {name, pos (xyz), idx, ib (its element buffer), short (16-bit indices), ranges [[at,n,mode]], grp (a joint for each vertex), sealed, open, grow (metres the shader may move a vertex)}
                mode 0 = opaque, 1 = keep the order. Returns a record at once; the work is done on a worker thread and the record is used when it is ready.
   Meshlets.draw(m, VP, opt)  the vertex array bound. opt: {M (matrix), Ms (a matrix for each joint, 16 floats each), bendR, runs+nRuns (only these index runs), from+to}
                Returns the triangles drawn, or -1 when the caller has to draw the mesh itself (not ready, or switched off).
   Meshlets.free(m)           the mesh is gone
   Used by    the static rocks and sea stacks (inside the blocks of renderer/chunks_shared.js), the car, the boat, the big shapes among the objects (spheres, rings), the
        roads and the cave walls. Not for plants (instanced, small meshes with their own detail levels), the ground (its 256 blocks are such clusters already) and
        skinned characters (their triangles move against each other).
   Settings (group Performance): meshlets on or off, meshFacing. Worker jobs: jobMeshlets. Command: meshlets. A line in the Report.
   Cost: a few hundred short tests a frame; the clusters in view go out in one multi-draw call.
   WebGPU only: real mesh shaders are in neither; WebGPU can do these tests in a compute shader and issue the draws itself.
   ===================================================================== */
/* self-contained: shipped to the worker as text; the main thread runs the same function */
const GE_JOB_MESHLETS = function (d) {
  const pos = d.pos, src = d.idx, nt = src.length / 3, nv = pos.length / 3, MAX = d.max || 128, SHUT = d.shut || 64; /* open sheets in larger clusters: only their bounds are tested */
  let lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
  for (let i = 0; i < pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      if (pos[i + k] < lo[k])
        lo[k] = pos[i + k];
      if (pos[i + k] > hi[k])
        hi[k] = pos[i + k];
    }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-9), q = d.weld || Math.max(ext * 1e-6, 1e-5);
  /* corners at the same place are one */
  let cap = 16;
  while (cap < nv * 2)
    cap *= 2;
  const tab = new Int32Array(cap).fill(-1), id = new Int32Array(nv), Q = new Int32Array(nv * 3), grp = d.grp;
  for (let v = 0; v < nv; v++) {
    const a = Q[v * 3] = Math.round((pos[v * 3] - lo[0]) / q), b = Q[v * 3 + 1] = Math.round((pos[v * 3 + 1] - lo[1]) / q), c = Q[v * 3 + 2] = Math.round((pos[v * 3 + 2] - lo[2]) / q);
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791));
    h = (h ^ h >>> 15) & cap - 1;
    for (;;) {
      const o = tab[h];
      if (o < 0) {
        tab[h] = v;
        id[v] = v;
        break;
      }
      if (Q[o * 3] === a && Q[o * 3 + 1] === b && Q[o * 3 + 2] === c && (!grp || grp[o] === grp[v])) {
        id[v] = o;
        break;
      }
      h = h + 1 & cap - 1;
    }
  }
  const mode = new Uint8Array(nt), rng = d.ranges || [[0, src.length, 0]];
  for (const r of rng)
    if (r[2])
      mode.fill(1, r[0] / 3, (r[0] + r[1]) / 3);
  /* the pieces, and which are closed: every edge as often one way as the other */
  const up = new Int32Array(nv), find = x => {
    while (up[x] !== x)
      x = up[x] = up[up[x]];
    return x;
  };
  for (let v = 0; v < nv; v++)
    up[v] = id[v];
  for (let t = 0; t < nt; t++) {
    if (mode[t])
      continue;
    const a = find(id[src[t * 3]]);
    up[find(id[src[t * 3 + 1]])] = a;
    up[find(id[src[t * 3 + 2]])] = a;
  }
  const bad = new Uint8Array(nv); /* by a piece's root */
  let ecap = 16;
  while (ecap < nt * 4)
    ecap *= 2;
  const ea = new Int32Array(ecap).fill(-1), eb = new Int32Array(ecap), en = new Int32Array(ecap);
  for (let t = 0; t < nt; t++) {
    if (mode[t])
      continue;
    for (let k = 0; k < 3; k++) {
      const a = id[src[t * 3 + k]], b = id[src[t * 3 + (k + 1) % 3]];
      if (a === b)
        continue;
      const x = a < b ? a : b, y = a < b ? b : a;
      let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
      h = (h ^ h >>> 15) & ecap - 1;
      while (ea[h] >= 0 && (ea[h] !== x || eb[h] !== y))
        h = h + 1 & ecap - 1;
      ea[h] = x;
      eb[h] = y;
      en[h] += a < b ? 1 : -1;
    }
  }
  const open = d.open || [];
  for (let h = 0; h < ecap; h++)
    if (ea[h] >= 0 && en[h])
      bad[find(ea[h])] |= 1;
  if (d.sealed) {
    bad.fill(0);
    for (const o of open)
      for (let v = o[0]; v < o[1]; v++)
        bad[find(id[v])] = 1;
  }
  const box = new Float32Array(nv * 6), vol = new Float64Array(nv), area = new Float64Array(nv);
  for (let v = 0; v < nv; v++)
    for (let k = 0; k < 3; k++) {
      box[v * 6 + k] = 1e30;
      box[v * 6 + 3 + k] = -1e30;
    }
  for (let i = 0; i < src.length; i++) {
    const r = find(id[src[i]]) * 6, p = src[i] * 3;
    for (let k = 0; k < 3; k++) {
      if (pos[p + k] < box[r + k])
        box[r + k] = pos[p + k];
      if (pos[p + k] > box[r + 3 + k])
        box[r + 3 + k] = pos[p + k];
    }
  }
  const F = new Float32Array(nt * 6), root = new Int32Array(nt); /* each triangle: its middle, its unit normal */
  for (let t = 0; t < nt; t++) {
    const a = src[t * 3] * 3, b = src[t * 3 + 1] * 3, c = src[t * 3 + 2] * 3, r = root[t] = find(id[src[t * 3]]), o = t * 6;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz);
    for (let k = 0; k < 3; k++)
      F[o + k] = (pos[a + k] + pos[b + k] + pos[c + k]) / 3;
    if (l > 0) {
      F[o + 3] = nx / l;
      F[o + 4] = ny / l;
      F[o + 5] = nz / l;
    }
    vol[r] += nx * (pos[a] - (box[r * 6] + box[r * 6 + 3]) / 2) + ny * (pos[a + 1] - (box[r * 6 + 1] + box[r * 6 + 4]) / 2) + nz * (pos[a + 2] - (box[r * 6 + 2] + box[r * 6 + 5]) / 2);
    area[r] += l;
  }
  const shut = new Int8Array(nt); /* 1 or -1: closed, its normals point out or in */
  let nShut = 0;
  for (let t = 0; t < nt; t++) {
    const r = root[t];
    if (!mode[t] && !bad[r] && Math.abs(vol[r]) > 1e-4 * Math.pow(area[r], 1.5)) {
      shut[t] = vol[r] > 0 ? 1 : -1;
      nShut++;
    }
  }
  /* split by the longest side (place and facing together) until a cluster is small enough */
  const perm = new Uint32Array(nt), key = new Float32Array(nt), out = [];
  for (let t = 0; t < nt; t++)
    perm[t] = t;
  const split = (a, b, scale, W, M) => {
    if (b - a <= M) {
      out.push(a, b);
      return;
    }
    let best = -1, ax = 0;
    for (let k = 0; k < 6; k++) {
      let l = 1e30, h = -1e30;
      for (let i = a; i < b; i++) {
        const x = F[perm[i] * 6 + k];
        if (x < l)
          l = x;
        if (x > h)
          h = x;
      }
      const s = (h - l) * (k < 3 ? scale : W);
      if (s > best) {
        best = s;
        ax = k;
      }
    }
    for (let i = a; i < b; i++)
      key[perm[i]] = F[perm[i] * 6 + ax];
    const n = b - a, m = a + Math.max(1, Math.round(n / M / 2)) * M, mid = m < b ? m : a + (n >> 1);
    let l = a, r = b - 1;
    while (l < r) { /* quickselect */
      const p = key[perm[l + r >> 1]];
      let i = l, j = r;
      while (i <= j) {
        while (key[perm[i]] < p)
          i++;
        while (key[perm[j]] > p)
          j--;
        if (i <= j) {
          const x = perm[i];
          perm[i++] = perm[j];
          perm[j--] = x;
        }
      }
      if (mid <= j)
        r = j;
      else if (mid >= i)
        l = i;
      else
        break;
    }
    split(a, mid, scale, W, M);
    split(mid, b, scale, W, M);
  };
  for (const r of rng) {
    const a = r[0] / 3, b = a + r[1] / 3;
    if (r[2]) {
      for (let i = a; i < b; i += MAX)
        out.push(i, Math.min(b, i + MAX));
      continue;
    }
    const kind = t => (grp ? grp[src[t * 3]] * 2 : 0) + (shut[t] ? 1 : 0), S = perm.subarray(a, b);
    let first = kind(a), mixed = false;
    for (let t = a + 1; t < b && !mixed; t++)
      mixed = kind(t) !== first;
    if (mixed)
      S.sort((x, y) => kind(x) - kind(y) || x - y);
    for (let i = a; i < b;) {
      const k = kind(perm[i]);
      let j = i + 1;
      while (j < b && (!mixed || kind(perm[j]) === k))
        j++;
      if (k & 1) { /* closed: piece by piece (small ones together), each by place and facing (its own size against the spread of its normals) */
        const T = perm.subarray(i, j).sort((x, y) => root[x] - root[y] || x - y);
        for (let u = 0; u < T.length;) {
          let v = u, len = 0, m = 0;
          while (v < T.length) {
            const r = root[T[v]];
            let w = v;
            while (w < T.length && root[T[w]] === r)
              w++;
            if (v > u && w - u > SHUT)
              break;
            len += Math.max(box[r * 6 + 3] - box[r * 6], box[r * 6 + 4] - box[r * 6 + 1], box[r * 6 + 5] - box[r * 6 + 2]);
            m++;
            v = w;
          }
          split(i + u, i + v, m / Math.max(len, 1e-9), 1, SHUT);
          u = v;
        }
      }
      else /* open: by place, so that the bounds are tight */
        split(i, j, 1, 0, MAX);
      i = j;
    }
  }
  const n = out.length / 2, idx = new Uint32Array(src.length), at = new Uint32Array(n), cnt = new Uint32Array(n), S = new Float32Array(n * 4), A = new Float32Array(n * 4), P = new Float32Array(n * 3), B = new Float32Array(n * 6), J = new Uint8Array(n);
  let cones = 0;
  for (let c = 0; c < n; c++) {
    const a = out[c * 2], b = out[c * 2 + 1], T = perm.subarray(a, b).sort();
    at[c] = a * 3;
    cnt[c] = (b - a) * 3;
    J[c] = grp ? grp[src[T[0] * 3]] : 0;
    const l = [1e30, 1e30, 1e30], h = [-1e30, -1e30, -1e30], ax = [0, 0, 0], bb = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30], s0 = shut[T[0]];
    for (let i = 0; i < T.length; i++) {
      const t = T[i], r = root[t] * 6;
      for (let k = 0; k < 3; k++) {
        const v = src[t * 3 + k];
        idx[(a + i) * 3 + k] = v;
        for (let m = 0; m < 3; m++) {
          const x = pos[v * 3 + m];
          if (x < l[m])
            l[m] = x;
          if (x > h[m])
            h[m] = x;
        }
        ax[k] += F[t * 6 + 3 + k] * shut[t];
        if (box[r + k] < bb[k])
          bb[k] = box[r + k];
        if (box[r + 3 + k] > bb[3 + k])
          bb[3 + k] = box[r + 3 + k];
      }
    }
    const x = (l[0] + h[0]) / 2, y = (l[1] + h[1]) / 2, z = (l[2] + h[2]) / 2;
    let R = 0;
    for (let i = a * 3; i < b * 3; i++) {
      const p = idx[i] * 3;
      R = Math.max(R, Math.hypot(pos[p] - x, pos[p + 1] - y, pos[p + 2] - z));
    }
    S.set([x, y, z, R * 1.0005 + 1e-6 * ext + (d.grow || 0)], c * 4);
    B.set(bb, c * 6);
    A[c * 4 + 3] = 2; /* no cone: never left out for its facing */
    const len = Math.hypot(ax[0], ax[1], ax[2]);
    if (!s0 || len < 1e-6)
      continue;
    ax[0] /= len;
    ax[1] /= len;
    ax[2] /= len;
    let low = 1, far = 0;
    for (const t of T) {
      const o = t * 6, s = shut[t], nx = F[o + 3] * s, ny = F[o + 4] * s, nz = F[o + 5] * s;
      if (!nx && !ny && !nz)
        continue;
      const dn = nx * ax[0] + ny * ax[1] + nz * ax[2];
      if (dn < low)
        low = dn;
      if (dn > .05)
        far = Math.max(far, ((x - F[o]) * nx + (y - F[o + 1]) * ny + (z - F[o + 2]) * nz) / dn);
    }
    if (low < .1)
      continue;
    cones++;
    A.set([ax[0], ax[1], ax[2], Math.sqrt(1 - low * low) + .002], c * 4);
    P.set([x - ax[0] * far, y - ax[1] * far, z - ax[2] * far], c * 3); /* a point behind every triangle's plane */
  }
  return { idx, at, cnt, S, A, P, B, J, n, cones, shut: nShut, tris: nt };
};
class MeshletSystem extends PESystem {
  static key = 'meshlets';
  static needs = ['core'];
  static uses = ['workers', 'heavyJobs', 'commands'];
  static persist = ['list']; /* the meshes keep their records over a reload */
  constructor() {
    super('renderer.meshlets', { label: 'Meshlets: big meshes in clusters, only those in view are drawn', file: 'renderer/pe_meshlets.js', groups: ['Performance'] });
    this.list = new Set();
    this.md = undefined;
    this.first = new Int32Array(4096); /* the runs of one draw: byte offsets and counts */
    this.count = new Int32Array(4096);
    this.now = { all: 0, tri: 0, draws: 0, calls: 0 };
    this.last = this.now;
    this.gen = 0;
    this.views = [];
  }
  isOn(P) {
    return P.meshlets !== false;
  }
  init(R) {
    this.R = R;
    Predator.step('renderer.meshlets', 'the cluster counts of the last frame are kept for the Report', (dt, t, P) => {
      this.P = P;
      this.last = this.now;
      this.now = { all: 0, tri: 0, draws: 0, calls: 0 };
    });
    if (R.commands)
      R.commands.on('meshlets', () => this.report(), 'meshlets: the meshes cut into clusters, and how many triangles were left out in the last frame');
  }
  /* cut a mesh (see the header). The record is empty until the work is done */
  make(d) {
    const m = { name: d.name, ready: false, dead: false, ib: d.ib, short: !!d.short, r: null, bent: null, bentR: 0 };
    if (!d.idx || d.idx.length < 1500)
      return m; /* too small to be worth it */
    const job = { pos: d.pos instanceof Float32Array ? d.pos : new Float32Array(d.pos), idx: d.idx instanceof Uint32Array ? d.idx : new Uint32Array(d.idx), ranges: d.ranges, grp: d.grp, sealed: d.sealed, open: d.open, grow: d.grow };
    this.list.add(m);
    const t0 = performance.now(), H = this.R.heavyJobs, here = how => {
      const t = performance.now(), r = GE_JOB_MESHLETS(job);
      if (H)
        H.count('meshlets', how, performance.now() - t);
      this.land(m, r);
    };
    if (!H || !H.on('jobMeshlets')) {
      here('main');
      return m;
    }
    this.R.workers.define('meshlets', GE_JOB_MESHLETS.toString());
    const q = this.R.workers.run('meshlets', job, { pri: 'background', tag: 'meshlets.' + (m.name || '') }), mm = performance.now() - t0;
    q.then(r => {
      const t = performance.now();
      this.land(m, r);
      H.count('meshlets', 'worker', mm + performance.now() - t, q.info ? q.info.ms : 0);
    }, () => {
      if (!m.dead)
        here('fallback');
    });
    return m;
  }
  /* the result: the same triangles in their new order go into the mesh's element buffer */
  land(m, r) {
    if (m.dead || !gl.isBuffer(m.ib))
      return this.free(m);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, m.short ? new Uint16Array(r.idx) : r.idx);
    gl.bindVertexArray(quadVAO);
    r.idx = null;
    m.r = r;
    m.ready = true;
  }
  free(m) {
    if (!m)
      return;
    m.dead = true;
    m.ready = false;
    m.r = null;
    this.list.delete(m);
  }
  /* what a view sees, in the space of a mesh placed by M: its planes, and the eye or the direction it looks in */
  view(V, VP, M) {
    let A = VP;
    if (M) {
      A = V.A || (V.A = new Float64Array(16));
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          A[c * 4 + r] = VP[r] * M[c * 4] + VP[4 + r] * M[c * 4 + 1] + VP[8 + r] * M[c * 4 + 2] + VP[12 + r] * M[c * 4 + 3];
    }
    const pl = V.pl || (V.pl = new Float64Array(24)), e = V.e || (V.e = new Float64Array(3));
    for (let k = 0; k < 6; k++) {
      const r = k >> 1, s = k & 1 ? -1 : 1, a = A[3] + s * A[r], b = A[7] + s * A[4 + r], c = A[11] + s * A[8 + r], d = A[15] + s * A[12 + r], l = Math.hypot(a, b, c) || 1;
      pl[k * 4] = a / l;
      pl[k * 4 + 1] = b / l;
      pl[k * 4 + 2] = c / l;
      pl[k * 4 + 3] = d / l;
    }
    V.ortho = Math.hypot(A[3], A[7], A[11]) < 1e-9;
    if (V.ortho) { /* the way the rays go: across the lines of equal x and y */
      let x = A[4] * A[9] - A[8] * A[5], y = A[8] * A[1] - A[0] * A[9], z = A[0] * A[5] - A[4] * A[1];
      const l = Math.hypot(x, y, z) || 1, s = A[2] * x + A[6] * y + A[10] * z < 0 ? -1 : 1;
      e[0] = x / l * s;
      e[1] = y / l * s;
      e[2] = z / l * s;
    }
    else { /* the point where x, y and w are all 0 */
      const a = A[0], b = A[4], c = A[8], d = -A[12], f = A[1], g = A[5], h = A[9], i = -A[13], j = A[3], k = A[7], l = A[11], n = -A[15];
      const D = a * (g * l - h * k) - b * (f * l - h * j) + c * (f * k - g * j);
      e[0] = (d * (g * l - h * k) - b * (i * l - h * n) + c * (i * k - g * n)) / D;
      e[1] = (a * (i * l - h * n) - d * (f * l - h * j) + c * (f * n - i * j)) / D;
      e[2] = (a * (g * n - i * k) - b * (f * n - i * j) + d * (f * k - g * j)) / D;
      V.ok = Number.isFinite(e[0] + e[1] + e[2]);
    }
    if (V.ortho)
      V.ok = true;
    return V;
  }
  /* the planet's bend (GE_BEND) at a point: where it goes, and by what angle things there are turned */
  bend(p, R, o) {
    const s = Math.hypot(p[0], p[2]);
    o[3] = 0;
    if (s < 1e-4) {
      o[0] = p[0];
      o[1] = p[1];
      o[2] = p[2];
      return o;
    }
    const th = s / R, hf = Math.sin(th * .5), k = (R + p[1]) * Math.sin(th) / s;
    o[0] = p[0] * k;
    o[1] = p[1] * Math.cos(th) - 2 * R * hf * hf;
    o[2] = p[2] * k;
    o[3] = th;
    return o;
  }
  /* turn v by the angle th about the level axis across the way (x,z) leads out */
  turn(v, i, x, z, th) {
    const s = Math.hypot(x, z) || 1, ux = x / s, uz = z / s, c = Math.cos(th), n = Math.sin(th), a = v[i] * ux + v[i + 2] * uz, y = v[i + 1], b = -v[i] * uz + v[i + 2] * ux, a2 = a * c + y * n;
    v[i + 1] = y * c - a * n;
    v[i] = a2 * ux - b * uz;
    v[i + 2] = a2 * uz + b * ux;
  }
  /* a world mesh on the planet: its spheres, cones and apexes where the bend puts them (worked out again only when the planet's size changes) */
  bentOf(m, R) {
    if (m.bent && m.bentR === R)
      return m.bent;
    const r = m.r, S = r.S.slice(), A = r.A.slice(), P = r.P.slice(), o = [0, 0, 0, 0], d = [0, 0, 0];
    for (let c = 0; c < r.n; c++) {
      const i = c * 4, j = c * 3, x = S[i], y = S[i + 1], z = S[i + 2], q = S[i + 3];
      this.bend([x, y, z], R, o);
      d[0] = P[j] - x;
      d[1] = P[j + 1] - y;
      d[2] = P[j + 2] - z;
      this.turn(d, 0, x, z, o[3]);
      this.turn(A, i, x, z, o[3]);
      const loose = q * (2 * q + Math.abs(y)) / R + .01 * q; /* inside a cluster the bend is not quite the same everywhere */
      for (let k = 0; k < 3; k++) {
        S[i + k] = o[k];
        P[j + k] = o[k] + d[k] - A[i + k] * loose;
      }
      S[i + 3] = q + loose;
      A[i + 3] += 2 * q / R + .01;
    }
    m.bentR = R;
    return m.bent = { S, A, P };
  }
  /* a moving object's matrix with the bend at the place where it stands */
  bentM(M, R) {
    const o = this.bend([M[12], M[13], M[14]], R, [0, 0, 0, 0]), T = Float64Array.from(M);
    for (let c = 0; c < 3; c++)
      this.turn(T, c * 4, M[12], M[14], o[3]);
    T[12] = o[0];
    T[13] = o[1];
    T[14] = o[2];
    return T;
  }
  draw(m, VP, o) {
    const P = this.P || {};
    if (!m || !m.ready || P.meshlets === false || !VP)
      return -1;
    if (this.md === undefined)
      this.md = gl.getExtension('WEBGL_multi_draw') || null;
    const r = m.r, own = o && (o.M || o.Ms), R = o && o.bendR || 0, face = P.meshFacing !== false && !(o && o.face === false);
    let S = r.S, A = r.A, Q = r.P;
    const V = this.views, loose = R && own ? .02 : 0;
    if (R && !own) {
      const b = this.bentOf(m, R);
      S = b.S;
      A = b.A;
      Q = b.P;
    }
    let g = -1, v = null, pl = null, e = null, ei = null;
    const look = j => {
      let M = null;
      if (own) {
        M = o.Ms ? o.Ms.subarray(j * 16, j * 16 + 16) : o.M;
        if (R)
          M = this.bentM(M, R);
      }
      v = this.view(V[0] || (V[0] = {}), VP, M);
      pl = v.pl;
      ei = e = v.e;
      g = j;
    };
    /* which clusters: those of the runs asked for, or of from..to */
    const runs = o && o.runs, nr = runs ? o.nRuns : 2, size = m.short ? 2 : 4, B = r.B;
    if (this.first.length < r.n + 2) {
      this.first = new Int32Array(r.n * 2);
      this.count = new Int32Array(r.n * 2);
    }
    const F = this.first, C = this.count;
    let n = 0, tri = 0, all = 0, end = -1;
    for (let q = 0; q < nr; q += 2) {
      const a = runs ? runs[q] : o && o.from || 0, b = runs ? a + runs[q + 1] : o && o.to !== undefined ? o.to : r.tris * 3;
      let c = 0, hi = r.n;
      while (c < hi) { /* the first cluster of the run */
        const k = c + hi >> 1;
        if (r.at[k] < a)
          c = k + 1;
        else
          hi = k;
      }
      for (; c < r.n && r.at[c] < b; c++) {
        const cnt = r.cnt[c], i = c * 4;
        all += cnt;
        if (r.J[c] !== g || !v)
          look(r.J[c]);
        const x = S[i], y = S[i + 1], z = S[i + 2], w = -S[i + 3] * (1 + loose);
        if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < w || pl[4] * x + pl[5] * y + pl[6] * z + pl[7] < w || pl[8] * x + pl[9] * y + pl[10] * z + pl[11] < w || pl[12] * x + pl[13] * y + pl[14] * z + pl[15] < w || pl[16] * x + pl[17] * y + pl[18] * z + pl[19] < w || pl[20] * x + pl[21] * y + pl[22] * z + pl[23] < w)
          continue;
        const cut = A[i + 3] + loose;
        if (face && cut < 1 && v.ok) {
          if (v.ortho) {
            if (e[0] * A[i] + e[1] * A[i + 1] + e[2] * A[i + 2] >= cut)
              continue;
          }
          else {
            const j = c * 3, dx = Q[j] - e[0], dy = Q[j + 1] - e[1], dz = Q[j + 2] - e[2];
            if (dx * A[i] + dy * A[i + 1] + dz * A[i + 2] >= cut * Math.hypot(dx, dy, dz) && !this.inside(B, c * 6, S, i, r.S, e, m.pad || .4))
              continue;
          }
        }
        tri += cnt;
        if (n && end === r.at[c])
          C[n - 1] += cnt;
        else {
          F[n] = r.at[c] * size;
          C[n++] = cnt;
        }
        end = r.at[c] + cnt;
      }
    }
    const N = this.now, most = this.md ? 256 : 48;
    /* too many short runs: the smallest gaps are drawn as well */
    for (let gap = 384; n > most; gap *= 2) {
      let k = 0;
      for (let q = 1; q < n; q++) {
        const hole = F[q] / size - F[k] / size - C[k];
        if (hole <= gap) {
          C[k] += hole + C[q];
          tri += hole;
        }
        else {
          F[++k] = F[q];
          C[k] = C[q];
        }
      }
      n = k + 1;
    }
    N.all += all / 3;
    N.tri += tri / 3;
    N.draws++;
    if (!n)
      return 0;
    const ty = m.short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    if (this.md && n > 1) {
      this.md.multiDrawElementsWEBGL(gl.TRIANGLES, C, 0, ty, F, 0, n);
      N.calls++;
      if (gl.__ge) {
        gl.__ge.c++;
        gl.__ge.t += tri / 3;
      }
    }
    else
      for (let q = 0; q < n; q++) {
        gl.drawElements(gl.TRIANGLES, C[q], ty, F[q]);
        N.calls++;
      }
    return tri / 3;
  }
  /* is the eye in the box round the pieces a cluster belongs to? (S0: the clusters before the bend, which moves the box as it moved the cluster) */
  inside(B, b, S, i, S0, e, pad) {
    const x = e[0] - S[i] + S0[i], y = e[1] - S[i + 1] + S0[i + 1], z = e[2] - S[i + 2] + S0[i + 2];
    return x > B[b] - pad && y > B[b + 1] - pad && z > B[b + 2] - pad && x < B[b + 3] + pad && y < B[b + 4] + pad && z < B[b + 5] + pad;
  }
  report() {
    const L = this.last;
    return { on: !this.P || this.P.meshlets !== false, facing: !this.P || this.P.meshFacing !== false, multiDraw: !!this.md, lastFrame: { triangles: Math.round(L.all), drawn: Math.round(L.tri), meshes: L.draws, drawCalls: L.calls },
      meshes: [...this.list].map(m => m.ready ? { name: m.name, triangles: m.r.tris, clusters: m.r.n, withFacing: m.r.cones, closed: Math.round(m.r.shut / m.r.tris * 100) + '%' } : { name: m.name, waiting: true }) };
  }
  line() {
    const L = this.last;
    return this.P && this.P.meshlets === false ? 'meshlets: off' : `meshlets: ${Math.round(L.tri / 1000)}k of ${Math.round(L.all / 1000)}k triangles of the big meshes drawn (${L.draws} views of ${this.list.size} meshes)`;
  }
}
Predator.auto(MeshletSystem, 'Meshlets');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { meshlets: { v: true, label: 'Meshlets: big meshes (rocks, sea stacks, car, boat, objects, roads) in small clusters, only those in view are drawn (off = each mesh whole)' },
  meshFacing: { v: true, label: 'Meshlets: also leave out clusters that face away (closed surfaces only, so nothing is missing)' } });
GameEngine.schema['Worker jobs'] = Object.assign(GameEngine.schema['Worker jobs'] || {}, { jobMeshlets: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Cutting big meshes into clusters' } });
