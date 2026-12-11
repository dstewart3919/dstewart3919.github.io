'use strict';
/* LabMesh: geometry core shared by the generator, the auto-rigger and the motion engine.
   No DOM or WebGL here, so the module can be lifted into another app (or a worker) as is.

   Conventions: Y up, right-handed, metres. Grids are x-fastest: index = x + nx * (y + ny * z).
   Quaternions are [x, y, z, w]. */
(function (root) {
  const INF = 1e20;

  // ---------------------------------------------------------------- vectors and quaternions
  const v3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  };
  const q = {
    id: () => [0, 0, 0, 1],
    mul(a, b) {
      return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    },
    conj: a => [-a[0], -a[1], -a[2], a[3]],
    norm(a) { const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; },
    rot(a, v) { // rotate vector v by unit quaternion a
      const ux = a[0], uy = a[1], uz = a[2], w = a[3];
      const tx = 2 * (uy * v[2] - uz * v[1]), ty = 2 * (uz * v[0] - ux * v[2]), tz = 2 * (ux * v[1] - uy * v[0]);
      return [v[0] + w * tx + uy * tz - uz * ty, v[1] + w * ty + uz * tx - ux * tz, v[2] + w * tz + ux * ty - uy * tx];
    },
    axisAngle(ax, ang) { const n = v3.norm(ax), s = Math.sin(ang / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(ang / 2)]; },
    between(a, b) { // shortest-arc rotation taking direction a to direction b
      const an = v3.norm(a), bn = v3.norm(b), d = v3.dot(an, bn);
      if (d < -0.999999) { let ax = v3.cross([1, 0, 0], an); if (v3.len(ax) < 1e-6) ax = v3.cross([0, 1, 0], an); return q.axisAngle(ax, Math.PI); }
      const c = v3.cross(an, bn); return q.norm([c[0], c[1], c[2], 1 + d]);
    },
    slerp(a, b, t) {
      let bx = b[0], by = b[1], bz = b[2], bw = b[3], c = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
      if (c < 0) { c = -c; bx = -bx; by = -by; bz = -bz; bw = -bw; }
      let s0, s1; if (1 - c > 1e-6) { const om = Math.acos(Math.min(1, c)), sn = Math.sin(om); s0 = Math.sin((1 - t) * om) / sn; s1 = Math.sin(t * om) / sn; } else { s0 = 1 - t; s1 = t; }
      return [s0 * a[0] + s1 * bx, s0 * a[1] + s1 * by, s0 * a[2] + s1 * bz, s0 * a[3] + s1 * bw];
    },
    // rotation vector (axis * angle) helpers for springs
    fromVec(r) { const a = Math.hypot(r[0], r[1], r[2]); if (a < 1e-9) return [0, 0, 0, 1]; return q.axisAngle(r, a); },
  };

  // ---------------------------------------------------------------- Euclidean distance transforms (Felzenszwalb & Huttenlocher)
  function edt1d(f, n, d, v, z) {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q2 = 1; q2 < n; q2++) {
      let s = ((f[q2] + q2 * q2) - (f[v[k]] + v[k] * v[k])) / (2 * q2 - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q2] + q2 * q2) - (f[v[k]] + v[k] * v[k])) / (2 * q2 - 2 * v[k]); }
      k++; v[k] = q2; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q2 = 0; q2 < n; q2++) { while (z[k + 1] < q2) k++; const dq = q2 - v[k]; d[q2] = dq * dq + f[v[k]]; }
  }
  /** squared EDT in cells; `seed(i)` true where distance is 0 */
  function edt2(w, h, seed) {
    const g = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let i = 0; i < w * h; i++) g[i] = seed(i) ? 0 : INF;
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[x + y * w]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) g[x + y * w] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[x + y * w]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) g[x + y * w] = d[x]; }
    return g;
  }
  /** signed distance (cells) for a binary mask: negative inside */
  function sdf2(mask, w, h) {
    const out = edt2(w, h, i => !mask[i]), inn = edt2(w, h, i => mask[i]), s = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) s[i] = mask[i] ? -(Math.sqrt(out[i]) - 0.5) : Math.sqrt(inn[i]) - 0.5;
    return s;
  }
  function edt3(nx, ny, nz, seed) {
    const N = nx * ny * nz, g = new Float64Array(N), n = Math.max(nx, ny, nz), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let i = 0; i < N; i++) g[i] = seed(i) ? 0 : INF;
    const pass = (len, count, idx) => { for (let c = 0; c < count; c++) { for (let i = 0; i < len; i++) f[i] = g[idx(c, i)]; edt1d(f, len, d, v, z); for (let i = 0; i < len; i++) g[idx(c, i)] = d[i]; } };
    pass(nx, ny * nz, (c, i) => i + nx * c);
    pass(ny, nx * nz, (c, i) => (c % nx) + nx * (i + ny * Math.floor(c / nx)));
    pass(nz, nx * ny, (c, i) => c + nx * ny * i);
    return g;
  }

  // ---------------------------------------------------------------- grids
  function blur3(F, nx, ny, nz, passes = 1) {
    const T = new Float32Array(F.length);
    for (let p = 0; p < passes; p++) for (let axis = 0; axis < 3; axis++) {
      const st = axis === 0 ? 1 : axis === 1 ? nx : nx * ny, n = axis === 0 ? nx : axis === 1 ? ny : nz;
      for (let i = 0; i < F.length; i++) {
        const c = axis === 0 ? i % nx : axis === 1 ? Math.floor(i / nx) % ny : Math.floor(i / (nx * ny));
        const a = c > 0 ? F[i - st] : F[i], b = c < n - 1 ? F[i + st] : F[i];
        T[i] = 0.25 * a + 0.5 * F[i] + 0.25 * b;
      }
      F.set(T);
    }
    return F;
  }

  /** Surface nets: F sampled on grid points (negative inside), returns mesh in grid coordinates. */
  function surfaceNets(F, nx, ny, nz, iso = 0) {
    const vid = new Int32Array(nx * ny * nz).fill(-1);
    const pos = [];
    const at = (x, y, z) => F[x + nx * (y + ny * z)] - iso;
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const g = new Float32Array(8);
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) { g[c] = at(x + C[c][0], y + C[c][1], z + C[c][2]); if (g[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const [a, b] of E) {
        if ((g[a] < 0) === (g[b] < 0)) continue;
        const t = g[a] / (g[a] - g[b]);
        sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; cnt++;
      }
      vid[x + nx * (y + ny * z)] = pos.length / 3;
      pos.push(x + sx / cnt, y + sy / cnt, z + sz / cnt);
    }
    const idx = [];
    const V = (x, y, z) => vid[x + nx * (y + ny * z)];
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const s0 = at(x, y, z) < 0;
      // edge along +x: cells sharing it are (x, y-1..y, z-1..z)
      if (x < nx - 1 && s0 !== (at(x + 1, y, z) < 0)) quad(V(x, y - 1, z - 1), V(x, y, z - 1), V(x, y, z), V(x, y - 1, z), s0);
      if (y < ny - 1 && s0 !== (at(x, y + 1, z) < 0)) quad(V(x - 1, y, z - 1), V(x - 1, y, z), V(x, y, z), V(x, y, z - 1), s0);
      if (z < nz - 1 && s0 !== (at(x, y, z + 1) < 0)) quad(V(x - 1, y - 1, z), V(x, y - 1, z), V(x, y, z), V(x - 1, y, z), s0);
    }
    function quad(a, b, c, d, flip) {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    }
    return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
  }

  // ---------------------------------------------------------------- triangle meshes
  function normals(pos, idx) {
    const n = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return n;
  }
  /** vertex adjacency in CSR form */
  function adjacency(idx, nv) {
    const deg = new Int32Array(nv + 1);
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { deg[idx[i + k]] += 2; }
    const off = new Int32Array(nv + 1); for (let i = 0; i < nv; i++) off[i + 1] = off[i] + deg[i];
    const fill = off.slice(0, nv), nb = new Int32Array(off[nv]);
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3], c = idx[i + (k + 2) % 3]; nb[fill[a]++] = b; nb[fill[a]++] = c; }
    return { off, nb };
  }
  /** Taubin smoothing (no shrinkage) */
  function smooth(pos, idx, iters = 4, lam = 0.5, mu = -0.53) {
    const nv = pos.length / 3, A = adjacency(idx, nv), tmp = new Float32Array(pos.length);
    const step = f => {
      for (let i = 0; i < nv; i++) {
        let sx = 0, sy = 0, sz = 0; const a = A.off[i], b = A.off[i + 1]; if (b === a) { tmp[i * 3] = pos[i * 3]; tmp[i * 3 + 1] = pos[i * 3 + 1]; tmp[i * 3 + 2] = pos[i * 3 + 2]; continue; }
        for (let k = a; k < b; k++) { const j = A.nb[k] * 3; sx += pos[j]; sy += pos[j + 1]; sz += pos[j + 2]; }
        const c = 1 / (b - a);
        tmp[i * 3] = pos[i * 3] + f * (sx * c - pos[i * 3]); tmp[i * 3 + 1] = pos[i * 3 + 1] + f * (sy * c - pos[i * 3 + 1]); tmp[i * 3 + 2] = pos[i * 3 + 2] + f * (sz * c - pos[i * 3 + 2]);
      }
      pos.set(tmp);
    };
    for (let i = 0; i < iters; i++) { step(lam); step(mu); }
    return pos;
  }
  /** smooth any per-vertex attribute (stride k) over the mesh graph */
  function smoothAttr(data, k, adj, iters, keep = 0.5) {
    const nv = data.length / k, tmp = new Float32Array(data.length);
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < nv; i++) {
        const a = adj.off[i], b = adj.off[i + 1], n = b - a;
        for (let c = 0; c < k; c++) {
          let s = 0; for (let j = a; j < b; j++) s += data[adj.nb[j] * k + c];
          tmp[i * k + c] = n ? data[i * k + c] * keep + (s / n) * (1 - keep) : data[i * k + c];
        }
      }
      data.set(tmp);
    }
    return data;
  }
  function bounds(pos) {
    const mn = [INF, INF, INF], mx = [-INF, -INF, -INF];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    return { min: mn, max: mx };
  }

  /** Solid voxelisation by ray parity along x, y and z with a majority vote, so small holes do not leak. */
  function voxelize(pos, idx, grid) {
    const { nx, ny, nz, min, h } = grid, N = nx * ny * nz, votes = new Uint8Array(N);
    const axes = [[2, 0, 1], [0, 1, 2], [1, 2, 0]]; // ray axis, then the two grid axes of the column
    const dims = [nx, ny, nz];
    for (const [ra, ua, va] of axes) {
      const nu = dims[ua], nvv = dims[va], nr = dims[ra];
      const hits = Array.from({ length: nu * nvv }, () => null);
      for (let t = 0; t < idx.length; t += 3) {
        const P = [0, 1, 2].map(k => [pos[idx[t + k] * 3], pos[idx[t + k] * 3 + 1], pos[idx[t + k] * 3 + 2]]);
        const U = P.map(p => (p[ua] - min[ua]) / h - 0.5), Vv = P.map(p => (p[va] - min[va]) / h - 0.5);
        const u0 = Math.max(0, Math.ceil(Math.min(...U))), u1 = Math.min(nu - 1, Math.floor(Math.max(...U)));
        const w0 = Math.max(0, Math.ceil(Math.min(...Vv))), w1 = Math.min(nvv - 1, Math.floor(Math.max(...Vv)));
        if (u0 > u1 || w0 > w1) continue;
        const d = (U[1] - U[0]) * (Vv[2] - Vv[0]) - (U[2] - U[0]) * (Vv[1] - Vv[0]);
        if (Math.abs(d) < 1e-12) continue;
        for (let u = u0; u <= u1; u++) for (let w = w0; w <= w1; w++) {
          const l1 = ((u - U[0]) * (Vv[2] - Vv[0]) - (U[2] - U[0]) * (w - Vv[0])) / d;
          const l2 = ((U[1] - U[0]) * (w - Vv[0]) - (u - U[0]) * (Vv[1] - Vv[0])) / d;
          if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
          const r = P[0][ra] + l1 * (P[1][ra] - P[0][ra]) + l2 * (P[2][ra] - P[0][ra]);
          const cell = u + nu * w; (hits[cell] || (hits[cell] = [])).push((r - min[ra]) / h - 0.5);
        }
      }
      for (let u = 0; u < nu; u++) for (let w = 0; w < nvv; w++) {
        const H = hits[u + nu * w]; if (!H || H.length < 2) continue;
        H.sort((a, b) => a - b);
        for (let k = 0; k + 1 < H.length; k += 2) {
          const r0 = Math.max(0, Math.ceil(H[k])), r1 = Math.min(nr - 1, Math.floor(H[k + 1]));
          for (let r = r0; r <= r1; r++) {
            const c = [0, 0, 0]; c[ra] = r; c[ua] = u; c[va] = w;
            votes[c[0] + nx * (c[1] + ny * c[2])]++;
          }
        }
      }
    }
    const occ = new Uint8Array(N); for (let i = 0; i < N; i++) occ[i] = votes[i] >= 2 ? 1 : 0;
    return occ;
  }
  function makeGrid(min, max, res, pad = 2) {
    const ext = [max[0] - min[0], max[1] - min[1], max[2] - min[2]], h = Math.max(...ext) / res;
    const mn = [min[0] - pad * h, min[1] - pad * h, min[2] - pad * h];
    return { min: mn, h, nx: Math.ceil(ext[0] / h) + 2 * pad + 1, ny: Math.ceil(ext[1] / h) + 2 * pad + 1, nz: Math.ceil(ext[2] / h) + 2 * pad + 1 };
  }
  /** keep the largest 6-connected occupied component */
  function largestComponent(occ, nx, ny, nz) {
    const N = occ.length, lab = new Int32Array(N), stack = new Int32Array(N); let best = 0, bestN = 0, L = 0;
    for (let s = 0; s < N; s++) {
      if (!occ[s] || lab[s]) continue; L++; let sp = 0, cnt = 0; stack[sp++] = s; lab[s] = L;
      while (sp) {
        const i = stack[--sp]; cnt++;
        const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
        const nb = [x > 0 ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, y > 0 ? i - nx : -1, y < ny - 1 ? i + nx : -1, z > 0 ? i - nx * ny : -1, z < nz - 1 ? i + nx * ny : -1];
        for (const j of nb) if (j >= 0 && occ[j] && !lab[j]) { lab[j] = L; stack[sp++] = j; }
      }
      if (cnt > bestN) { bestN = cnt; best = L; }
    }
    for (let i = 0; i < N; i++) occ[i] = lab[i] === best ? 1 : 0;
    return occ;
  }

  // ---------------------------------------------------------------- GLB writer
  /**
   * writeGLB(scene) -> ArrayBuffer
   * scene = {
   *   generator, meshes: [{ name, pos, nrm, col?, uv?, idx, joints?, weights?, attrs?: {_NAME: {data, n}}, material: {name, base, metal, rough, doubleSided, extras, textures?: {base, normal, mr, occ, emis} (PNG bytes)} }],
   *   skeleton?: { names, parents, world: [[x,y,z]], extras? }, // joints in bind pose, identity rotations
   *   anims?: [{ name, times: Float32Array, tracks: [{ joint, path: 'rotation'|'translation', values }], extras }],
   *   extras?
   * }
   */
  function writeGLB(scene) {
    const chunks = []; let off = 0;
    const views = [], accessors = [], images = [], textures = [], materials = [];
    const view = (bytes, target, stride) => {
      const pad = (4 - (bytes.byteLength % 4)) % 4;
      chunks.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)); if (pad) chunks.push(new Uint8Array(pad));
      const v = { buffer: 0, byteOffset: off, byteLength: bytes.byteLength }; if (target) v.target = target; if (stride) v.byteStride = stride;
      off += bytes.byteLength + pad; views.push(v); return views.length - 1;
    };
    const acc = (arr, type, ctype, opt = {}) => {
      const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
      const a = { bufferView: view(arr, opt.target), componentType: ctype, count: arr.length / n, type };
      if (opt.normalized) a.normalized = true;
      if (opt.minmax) { const mn = new Array(n).fill(INF), mx = new Array(n).fill(-INF); for (let i = 0; i < arr.length; i++) { const k = i % n; if (arr[i] < mn[k]) mn[k] = arr[i]; if (arr[i] > mx[k]) mx[k] = arr[i]; } a.min = mn; a.max = mx; }
      accessors.push(a); return accessors.length - 1;
    };
    const texOf = bytes => { if (!bytes) return undefined; images.push({ bufferView: view(bytes), mimeType: 'image/png' }); textures.push({ source: images.length - 1 }); return { index: textures.length - 1 }; };
    const nodes = [];
    const sk = scene.skeleton;
    if (sk) {
      sk.names.forEach((nm, i) => {
        const p = sk.parents[i], w = sk.world[i], pw = p >= 0 ? sk.world[p] : [0, 0, 0];
        nodes.push({ name: nm, translation: [w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]] });
      });
      sk.parents.forEach((p, i) => { if (p >= 0) (nodes[p].children || (nodes[p].children = [])).push(i); });
    }
    const prims = scene.meshes.map(m => {
      const mat = m.material || {};
      const t = mat.textures || {};
      const M = { name: mat.name || m.name || 'material', pbrMetallicRoughness: { baseColorFactor: mat.base || [1, 1, 1, 1], metallicFactor: mat.metal ?? 0, roughnessFactor: mat.rough ?? 0.7 }, doubleSided: !!mat.doubleSided };
      const bt = texOf(t.base); if (bt) M.pbrMetallicRoughness.baseColorTexture = bt;
      const mr = texOf(t.mr); if (mr) M.pbrMetallicRoughness.metallicRoughnessTexture = mr;
      const nt = texOf(t.normal); if (nt) M.normalTexture = nt;
      const ot = texOf(t.occ); if (ot) M.occlusionTexture = ot;
      const et = texOf(t.emis); if (et) { M.emissiveTexture = et; M.emissiveFactor = mat.emissive || [1, 1, 1]; }
      if (mat.extras) M.extras = mat.extras;
      materials.push(M);
      const at = { POSITION: acc(m.pos, 'VEC3', 5126, { target: 34962, minmax: true }) };
      if (m.nrm) at.NORMAL = acc(m.nrm, 'VEC3', 5126, { target: 34962 });
      if (m.uv) at.TEXCOORD_0 = acc(m.uv, 'VEC2', 5126, { target: 34962 });
      if (m.col) at.COLOR_0 = acc(m.col, 'VEC4', 5126, { target: 34962 });
      if (m.joints && m.weights) {
        const big = sk && sk.names.length > 255;
        at.JOINTS_0 = acc(big ? Uint16Array.from(m.joints) : Uint8Array.from(m.joints), 'VEC4', big ? 5123 : 5121, { target: 34962 });
        at.WEIGHTS_0 = acc(m.weights, 'VEC4', 5126, { target: 34962 });
      }
      for (const [k, a] of Object.entries(m.attrs || {})) at[k] = acc(a.data, ['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][a.n], 5126, { target: 34962 });
      return { attributes: at, indices: acc(m.idx, 'SCALAR', 5125, { target: 34963 }), material: materials.length - 1 };
    });
    const meshNode = { name: scene.name || 'mesh', mesh: 0 };
    if (sk) meshNode.skin = 0;
    nodes.push(meshNode);
    const rootChildren = [nodes.length - 1];
    if (sk) sk.parents.forEach((p, i) => { if (p < 0) rootChildren.push(i); });
    nodes.push({ name: scene.name || 'model', children: rootChildren });
    const gltf = { asset: { version: '2.0', generator: scene.generator || 'rig-motion-lab' }, scene: 0, scenes: [{ nodes: [nodes.length - 1] }], nodes, meshes: [{ name: scene.name || 'mesh', primitives: prims }], materials };
    if (sk) {
      const ibm = new Float32Array(sk.names.length * 16);
      sk.world.forEach((w, i) => { const o = i * 16; ibm[o] = ibm[o + 5] = ibm[o + 10] = ibm[o + 15] = 1; ibm[o + 12] = -w[0]; ibm[o + 13] = -w[1]; ibm[o + 14] = -w[2]; });
      gltf.skins = [{ joints: sk.names.map((_, i) => i), inverseBindMatrices: acc(ibm, 'MAT4', 5126), skeleton: sk.parents.findIndex(p => p < 0) }];
      if (sk.extras) gltf.skins[0].extras = sk.extras;
    }
    if (scene.anims && scene.anims.length) {
      gltf.animations = scene.anims.map(a => {
        const tIn = a.times ? acc(a.times, 'SCALAR', 5126, { minmax: true }) : -1;
        const samplers = [], channels = [];
        for (const tr of a.tracks) {
          samplers.push({ input: tr.times ? acc(tr.times, 'SCALAR', 5126, { minmax: true }) : tIn, output: acc(tr.values, tr.path === 'rotation' ? 'VEC4' : 'VEC3', 5126), interpolation: 'LINEAR' });
          channels.push({ sampler: samplers.length - 1, target: { node: tr.joint, path: tr.path } });
        }
        const out = { name: a.name, samplers, channels }; if (a.extras) out.extras = a.extras; return out;
      });
    }
    if (images.length) { gltf.images = images; gltf.textures = textures; }
    if (scene.extras) gltf.extras = scene.extras;
    gltf.accessors = accessors; gltf.bufferViews = views;
    gltf.buffers = [{ byteLength: off }];
    const json = new TextEncoder().encode(JSON.stringify(gltf));
    const jpad = (4 - (json.length % 4)) % 4, total = 12 + 8 + json.length + jpad + 8 + off;
    const out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, json.length + jpad, true); dv.setUint32(16, 0x4E4F534A, true); out.set(json, 20); for (let i = 0; i < jpad; i++) out[20 + json.length + i] = 0x20;
    let p = 20 + json.length + jpad; dv.setUint32(p, off, true); dv.setUint32(p + 4, 0x004E4942, true); p += 8;
    for (const c of chunks) { out.set(c, p); p += c.byteLength; }
    return out.buffer;
  }

  root.LabMesh = { INF, v3, q, edt2, sdf2, edt3, blur3, surfaceNets, normals, adjacency, smooth, smoothAttr, bounds, voxelize, makeGrid, largestComponent, writeGLB };
})(typeof self !== 'undefined' ? self : this);
