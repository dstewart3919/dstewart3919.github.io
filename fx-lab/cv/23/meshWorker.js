const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/23/suzanneMesh.js
function parseSuzanne(buffer) {
  let o = 0;
  const take = (Type, n) => {
    const a = new Type(buffer, o, n);
    o += Math.ceil(n * Type.BYTES_PER_ELEMENT / 4) * 4;
    return a;
  };
  const [magic, nPos, nVert, nTri, nChart] = take(Uint32Array, 5);
  if (magic !== 828003667) throw new Error("suzanne-mesh.bin: bad magic");
  const head = take(Float32Array, 8);
  const pq = take(Uint16Array, nPos * 3), nq = take(Int16Array, nPos * 3);
  const vertPos = take(Uint16Array, nVert), vertChart = take(Uint16Array, nVert), uq = take(Uint16Array, nVert * 2);
  const chartAxes = take(Float32Array, nChart * 6);
  const tris = take(Uint16Array, nTri * 3);
  const positions = new Float32Array(nPos * 3), normals = new Float32Array(nPos * 3);
  for (let i = 0; i < nPos * 3; i++) {
    positions[i] = head[i % 3] + pq[i] / 65535 * head[3 + i % 3];
    normals[i] = nq[i] / 32767;
  }
  for (let i = 0; i < nPos; i++) {
    const l = Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1;
    for (let a = 0; a < 3; a++) normals[i * 3 + a] /= l;
  }
  const uvs = Float32Array.from(uq, (v) => v / 65535);
  const mesh = { nPos, nVert, nTri, positions, normals, vertPos, vertChart, uvs, chartAxes, tris, scale: head[6], skirt: head[7] };
  prepare(mesh);
  return mesh;
}
function prepare(mesh) {
  const { nVert, nTri, tris, uvs, vertPos, vertChart, chartAxes, normals } = mesh;
  mesh.tangents = new Float32Array(nVert * 4);
  for (let v = 0; v < nVert; v++) tangentAt(mesh, vertChart[v], normals, vertPos[v] * 3, mesh.tangents, v * 4);
  const edgeUse = /* @__PURE__ */ new Map();
  const ekey = (a, b) => a < b ? a * 65536 + b : b * 65536 + a;
  for (let t = 0; t < nTri * 3; t += 3) for (let e = 0; e < 3; e++) {
    const k = ekey(tris[t + e], tris[t + (e + 1) % 3]);
    edgeUse.set(k, (edgeUse.get(k) || 0) + 1);
  }
  const dist = new Float64Array(nVert).fill(Infinity);
  const nbs = Array.from({ length: nVert }, () => []);
  for (const [k, n] of edgeUse) {
    const a = Math.floor(k / 65536), b = k % 65536;
    nbs[a].push(b);
    nbs[b].push(a);
    if (n === 1) dist[a] = dist[b] = 0;
  }
  const heap = [];
  const push = (d, v) => {
    heap.push([d, v]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = i - 1 >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (; ; ) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[i][0] <= heap[c][0]) break;
        [heap[c], heap[i]] = [heap[i], heap[c]];
        i = c;
      }
    }
    return top;
  };
  for (let v = 0; v < nVert; v++) if (dist[v] === 0) push(0, v);
  while (heap.length) {
    const [d, v] = pop();
    if (d > dist[v]) continue;
    for (const w of nbs[v]) {
      const nd = d + Math.hypot((uvs[w * 2] - uvs[v * 2]) * 3, (uvs[w * 2 + 1] - uvs[v * 2 + 1]) * 2);
      if (nd < dist[w]) {
        dist[w] = nd;
        push(nd, w);
      }
    }
  }
  mesh.borderDist = dist;
  const owner = /* @__PURE__ */ new Map();
  mesh.adj = new Int32Array(nTri * 3).fill(-1);
  for (let t = 0; t < nTri; t++) for (let e = 0; e < 3; e++) {
    const k = ekey(vertPos[tris[t * 3 + e]], vertPos[tris[t * 3 + (e + 1) % 3]]);
    const other = owner.get(k);
    if (other === void 0) owner.set(k, t * 3 + e);
    else {
      mesh.adj[t * 3 + e] = Math.floor(other / 3);
      mesh.adj[other] = t;
    }
  }
  mesh.edgeOwner = owner;
  mesh.canonVert = new Int32Array(mesh.nPos).fill(-1);
  for (let v = 0; v < nVert; v++) if (mesh.canonVert[vertPos[v]] < 0) mesh.canonVert[vertPos[v]] = v;
}
function tangentAt(mesh, chart, n, i, out, o) {
  const ax = mesh.chartAxes, c = chart * 6;
  const nx = n[i], ny = n[i + 1], nz = n[i + 2];
  const d = ax[c] * nx + ax[c + 1] * ny + ax[c + 2] * nz;
  let tx = ax[c] - nx * d, ty = ax[c + 1] - ny * d, tz = ax[c + 2] - nz * d;
  const l = Math.hypot(tx, ty, tz) || 1;
  tx /= l;
  ty /= l;
  tz /= l;
  out[o] = tx;
  out[o + 1] = ty;
  out[o + 2] = tz;
  out[o + 3] = 1;
}
function suzanneBakeArrays(mesh) {
  const { nVert, nTri, tris, uvs, vertPos, vertChart, positions, normals, chartAxes, scale, skirt } = mesh;
  const pos = [], nrm = [], tan = [], uv = [];
  const add = (v, du, dv) => {
    const p = vertPos[v] * 3, c = vertChart[v] * 6;
    for (let a = 0; a < 3; a++) pos.push(positions[p + a] + (chartAxes[c + a] * du + chartAxes[c + 3 + a] * dv) / scale);
    nrm.push(normals[p], normals[p + 1], normals[p + 2]);
    for (let k = 0; k < 4; k++) tan.push(mesh.tangents[v * 4 + k]);
    uv.push(uvs[v * 2] + du / 3, uvs[v * 2 + 1] + dv / 2);
    return pos.length / 3 - 1;
  };
  for (let v = 0; v < nVert; v++) add(v, 0, 0);
  const ekey = (a, b) => a < b ? a * 65536 + b : b * 65536 + a;
  const uses = /* @__PURE__ */ new Map();
  for (let t = 0; t < nTri * 3; t += 3) for (let e = 0; e < 3; e++) {
    const k = ekey(tris[t + e], tris[t + (e + 1) % 3]);
    uses.set(k, (uses.get(k) || 0) + 1);
  }
  const outward = /* @__PURE__ */ new Map();
  const skirtIndex = [];
  for (let t = 0; t < nTri * 3; t += 3) for (let e = 0; e < 3; e++) {
    const a = tris[t + e], b = tris[t + (e + 1) % 3];
    if (uses.get(ekey(a, b)) !== 1) continue;
    let dx = (uvs[b * 2 + 1] - uvs[a * 2 + 1]) * 2, dy = -(uvs[b * 2] - uvs[a * 2]) * 3;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const a2 = add(a, dx * skirt, dy * skirt), b2 = add(b, dx * skirt, dy * skirt);
    skirtIndex.push(a, a2, b2, a, b2, b);
    for (const v of [a, b]) {
      if (!outward.has(v)) outward.set(v, []);
      outward.get(v).push([dx, dy]);
    }
  }
  for (const [v, dirs] of outward) {
    for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++) {
      const a0 = Math.atan2(dirs[i][1], dirs[i][0]);
      let da = Math.atan2(dirs[j][1], dirs[j][0]) - a0;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      const steps = Math.max(1, Math.ceil(Math.abs(da) / 0.5));
      let prev = add(v, dirs[i][0] * skirt, dirs[i][1] * skirt);
      for (let s = 1; s <= steps; s++) {
        const an = a0 + da * s / steps;
        const next = add(v, Math.cos(an) * skirt, Math.sin(an) * skirt);
        if (da > 0) skirtIndex.push(v, prev, next);
        else skirtIndex.push(v, next, prev);
        prev = next;
      }
    }
  }
  const index = skirtIndex;
  for (let i = 0; i < nTri * 3; i++) index.push(tris[i]);
  return {
    position: new Float32Array(pos),
    normal: new Float32Array(nrm),
    tangent: new Float32Array(tan),
    uv: new Float32Array(uv),
    index: pos.length / 3 > 65535 ? new Uint32Array(index) : new Uint16Array(index)
  };
}
var MAX_LEVEL = 4;
var PHONG = 0.75;
function buildSuzanneMesh(mesh, { radius, heightAt, texelsU, texelsV, levels, tol, maxTriangles, dispAmp, faceTexels }) {
  const { nTri, tris, uvs, vertPos, positions: P, normals: Nn, adj } = mesh;
  const minCell = faceTexels / (1 << levels);
  const edgeTex = new Float32Array(nTri);
  const cap = new Uint8Array(nTri);
  for (let t = 0; t < nTri; t++) {
    let sum = 0;
    for (let e = 0; e < 3; e++) {
      const a = tris[t * 3 + e], b = tris[t * 3 + (e + 1) % 3];
      sum += Math.hypot((uvs[b * 2] - uvs[a * 2]) * texelsU, (uvs[b * 2 + 1] - uvs[a * 2 + 1]) * texelsV);
    }
    edgeTex[t] = sum / 3;
    cap[t] = Math.max(0, Math.min(MAX_LEVEL, Math.ceil(Math.log2(edgeTex[t] / (1.2 * minCell)))));
  }
  const errCache = new Float32Array(nTri * (MAX_LEVEL + 1)).fill(-1);
  const errorAt = (t, L) => {
    const c = errCache[t * (MAX_LEVEL + 1) + L];
    if (c >= 0) return c;
    const a = tris[t * 3], b = tris[t * 3 + 1], cc = tris[t * 3 + 2];
    const n = 1 << L;
    const k = Math.max(2, Math.min(6, Math.round(edgeTex[t] / n / 6)));
    const m = n * k;
    const H = new Float32Array((m + 1) * (m + 2) / 2);
    const id = (i, j) => j * (2 * m + 3 - j) / 2 + i;
    for (let j = 0; j <= m; j++) for (let i = 0; i + j <= m; i++) {
      const wb = i / m, wc = j / m, wa = 1 - wb - wc;
      H[id(i, j)] = heightAt(uvs[a * 2] * wa + uvs[b * 2] * wb + uvs[cc * 2] * wc, uvs[a * 2 + 1] * wa + uvs[b * 2 + 1] * wb + uvs[cc * 2 + 1] * wc);
    }
    let dev = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i + j < n; i++) {
      for (let up = 0; up < 2; up++) {
        if (up && i + j + 1 >= n) continue;
        const c0 = up ? [i + 1, j] : [i, j], c1 = up ? [i + 1, j + 1] : [i + 1, j], c2 = [i, j + 1];
        const h0 = H[id(c0[0] * k, c0[1] * k)], h1 = H[id(c1[0] * k, c1[1] * k)], h2 = H[id(c2[0] * k, c2[1] * k)];
        for (let s = 0; s <= k; s++) for (let r = 0; r + s <= k; r++) {
          const w1 = r / k, w2 = s / k, w0 = 1 - w1 - w2;
          const fi = Math.round((c0[0] * w0 + c1[0] * w1 + c2[0] * w2) * k), fj = Math.round((c0[1] * w0 + c1[1] * w1 + c2[1] * w2) * k);
          dev = Math.max(dev, Math.abs(H[id(fi, fj)] - (h0 * w0 + h1 * w1 + h2 * w2)));
        }
      }
    }
    return errCache[t * (MAX_LEVEL + 1) + L] = dev * dispAmp;
  };
  const level = new Uint8Array(nTri);
  let count = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let t = 0; t < nTri; t++) {
      let L = 0;
      while (L < cap[t] && errorAt(t, L) > tol) L++;
      level[t] = L;
    }
    balance(level, adj, nTri);
    count = 0;
    for (let t = 0; t < nTri; t++) {
      count += 1 << 2 * level[t];
      for (let e = 0; e < 3; e++) if (adj[t * 3 + e] >= 0 && level[adj[t * 3 + e]] > level[t]) count += 1 << level[t];
    }
    if (count <= maxTriangles) break;
    tol *= 1.5;
    for (let t = 0; t < nTri; t++) cap[t] = Math.max(0, cap[t] - attempt % 2);
  }
  const out = { positions: [], normals: [], uvs: [], dispUvs: [], tangents: [], tileBounds: [], indices: [], cellTexels: [] };
  const D = 1 << MAX_LEVEL + 1;
  const shared = /* @__PURE__ */ new Map();
  const tmp = new Float32Array(4);
  const vertex = (t, wa, wb, wc, texels, dispUv) => {
    const sv = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    const w = [wa, wb, wc];
    const order = [0, 1, 2].filter((i) => w[i] > 0).sort((x, y) => vertPos[sv[x]] - vertPos[sv[y]]);
    let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0, u = 0, v = 0, bd = 0;
    for (const i of order) {
      const p = vertPos[sv[i]] * 3;
      px += P[p] * w[i];
      py += P[p + 1] * w[i];
      pz += P[p + 2] * w[i];
      nx += Nn[p] * w[i];
      ny += Nn[p + 1] * w[i];
      nz += Nn[p + 2] * w[i];
    }
    let qx = 0, qy = 0, qz = 0;
    for (const i of order) {
      const p = vertPos[sv[i]] * 3;
      const d = (px - P[p]) * Nn[p] + (py - P[p + 1]) * Nn[p + 1] + (pz - P[p + 2]) * Nn[p + 2];
      qx += (px - Nn[p] * d) * w[i];
      qy += (py - Nn[p + 1] * d) * w[i];
      qz += (pz - Nn[p + 2] * d) * w[i];
    }
    px += (qx - px) * PHONG;
    py += (qy - py) * PHONG;
    pz += (qz - pz) * PHONG;
    for (let i = 0; i < 3; i++) {
      u += uvs[sv[i] * 2] * w[i];
      v += uvs[sv[i] * 2 + 1] * w[i];
      bd += mesh.borderDist[sv[i]] * w[i];
    }
    const nl = Math.hypot(nx, ny, nz) || 1;
    out.positions.push(px * radius, py * radius, pz * radius);
    out.normals.push(nx / nl, ny / nl, nz / nl);
    out.uvs.push(u, v);
    if (dispUv) out.dispUvs.push(dispUv[0], dispUv[1]);
    else out.dispUvs.push(u, v);
    tangentAt(mesh, mesh.vertChart[sv[0]], [nx / nl, ny / nl, nz / nl], 0, tmp, 0);
    out.tangents.push(tmp[0], tmp[1], tmp[2], tmp[3]);
    out.tileBounds.push(0, 0, 1, 1);
    out.cellTexels.push(Math.min(texels, 4 + bd * texelsV / 2));
    return out.positions.length / 3 - 1;
  };
  const sharedVertex = (key, t, wa, wb, wc, texels, dispUv) => {
    let id = shared.get(key);
    if (id === void 0) shared.set(key, id = vertex(t, wa, wb, wc, texels, dispUv));
    else out.cellTexels[id] = Math.min(out.cellTexels[id], texels);
    return id;
  };
  const edgeDispUv = (x, y, f) => {
    if (vertPos[x] > vertPos[y]) [x, y, f] = [y, x, 1 - f];
    const o = mesh.edgeOwner.get(vertPos[x] * 65536 + vertPos[y]);
    const t3 = o - o % 3;
    let a = tris[o], b = tris[t3 + (o % 3 + 1) % 3];
    if (vertPos[a] !== vertPos[x]) [a, b] = [b, a];
    return [uvs[a * 2] + (uvs[b * 2] - uvs[a * 2]) * f, uvs[a * 2 + 1] + (uvs[b * 2 + 1] - uvs[a * 2 + 1]) * f];
  };
  for (let t = 0; t < nTri; t++) {
    const L = level[t], n = 1 << L;
    const texels = edgeTex[t] / n;
    const sv = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    const fine = [0, 1, 2].map((e) => adj[t * 3 + e] >= 0 && level[adj[t * 3 + e]] > L);
    const point = (I, J, m) => {
      const wb = I / m, wc = J / m, wa = 1 - wb - wc;
      const onAB = J === 0, onCA = I === 0, onBC = I + J === m;
      if (onAB && onCA || onAB && onBC || onCA && onBC) {
        const corner = onAB && onCA ? 0 : onAB ? 1 : 2;
        const c = mesh.canonVert[vertPos[sv[corner]]];
        return sharedVertex(-1 - sv[corner], t, corner === 0 ? 1 : 0, corner === 1 ? 1 : 0, corner === 2 ? 1 : 0, texels, [uvs[c * 2], uvs[c * 2 + 1]]);
      }
      if (onAB || onCA || onBC) {
        const [x, y, f] = onAB ? [sv[0], sv[1], wb] : onBC ? [sv[1], sv[2], wc] : [sv[2], sv[0], wa];
        const lo = Math.min(x, y), hi = Math.max(x, y);
        const num = Math.round((x === lo ? f : 1 - f) * D);
        return sharedVertex((lo * 65536 + hi) * (D + 1) + num, t, wa, wb, wc, texels, edgeDispUv(x, y, f));
      }
      return vertex(t, wa, wb, wc, texels);
    };
    const grid = new Int32Array((n + 1) * (n + 1)).fill(-1);
    const at = (i, j) => {
      const k = j * (n + 1) + i;
      if (grid[k] < 0) grid[k] = point(i, j, n);
      return grid[k];
    };
    for (let j = 0; j < n; j++) for (let i = 0; i + j < n; i++) {
      const ring = [{ v: at(i, j) }];
      if (j === 0 && fine[0]) ring.push({ v: point(2 * i + 1, 0, 2 * n), mid: true });
      ring.push({ v: at(i + 1, j) });
      if (i + j + 1 === n && fine[1]) ring.push({ v: point(2 * i + 1, 2 * j + 1, 2 * n), mid: true });
      ring.push({ v: at(i, j + 1) });
      if (i === 0 && fine[2]) ring.push({ v: point(0, 2 * j + 1, 2 * n), mid: true });
      emitRing(ring, out.indices);
      if (i + j + 1 < n) out.indices.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
  }
  return out;
}
function emitRing(ring, indices) {
  const r = ring.slice();
  for (let k = 0; k < r.length && r.length > 3; ) {
    const prev = r[(k + r.length - 1) % r.length], next = r[(k + 1) % r.length];
    if (!r[k].mid && prev.mid && next.mid) {
      indices.push(prev.v, r[k].v, next.v);
      r.splice(k, 1);
    } else k++;
  }
  const m = Math.max(0, r.findIndex((e) => e.mid));
  for (let k = 1; k + 1 < r.length; k++) indices.push(r[m].v, r[(m + k) % r.length].v, r[(m + k + 1) % r.length].v);
}
function balance(level, adj, nTri) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let t = 0; t < nTri; t++) for (let e = 0; e < 3; e++) {
      const nb = adj[t * 3 + e];
      if (nb >= 0 && level[nb] > level[t] + 1) {
        level[t] = level[nb] - 1;
        changed = true;
      }
    }
  }
}

// ../src_cv/cv/23/meshData.js
var V3 = class {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  copy(v) {
    return this.set(v.x, v.y, v.z);
  }
  multiplyScalar(s) {
    return this.set(this.x * s, this.y * s, this.z * s);
  }
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  add3(x, y, z) {
    return this.set(this.x + x, this.y + y, this.z + z);
  }
  length() {
    return Math.hypot(this.x, this.y, this.z);
  }
  normalize() {
    return this.multiplyScalar(1 / (this.length() || 1));
  }
  negate() {
    return this.multiplyScalar(-1);
  }
  subVectors(a, b) {
    return this.set(a.x - b.x, a.y - b.y, a.z - b.z);
  }
  addScaledVector(v, s) {
    return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s);
  }
  crossVectors(a, b) {
    return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  }
};
function makeValueNoise(rng) {
  const table = new Float32Array(512).map(() => rng() * 2 - 1);
  const perm = new Uint16Array(512).map((_, i) => i & 255);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const at = (x, y, z) => table[perm[perm[perm[x & 255] + y & 255] + z & 255]];
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
    const lerp = (a, b, t) => a + (b - a) * t;
    return lerp(
      lerp(lerp(at(ix, iy, iz), at(ix + 1, iy, iz), fx), lerp(at(ix, iy + 1, iz), at(ix + 1, iy + 1, iz), fx), fy),
      lerp(lerp(at(ix, iy, iz + 1), at(ix + 1, iy, iz + 1), fx), lerp(at(ix, iy + 1, iz + 1), at(ix + 1, iy + 1, iz + 1), fx), fy),
      fz
    );
  };
}
function seededRandom(s) {
  let h = 2166136261;
  s = String(s);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return function() {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function cubeToSphere(x, y, z, out) {
  const x2 = x * x;
  const y2 = y * y;
  const z2 = z * z;
  const sx = x * Math.sqrt(Math.max(0, 1 - y2 * 0.5 - z2 * 0.5 + y2 * z2 / 3));
  const sy = y * Math.sqrt(Math.max(0, 1 - z2 * 0.5 - x2 * 0.5 + z2 * x2 / 3));
  const sz = z * Math.sqrt(Math.max(0, 1 - x2 * 0.5 - y2 * 0.5 + x2 * y2 / 3));
  return out.set(sx, sy, sz).normalize();
}
function faceUVToCube(face, u, v, out) {
  const s = u * 2 - 1;
  const t = v * 2 - 1;
  if (face === 0) return out.set(1, t, -s);
  if (face === 1) return out.set(-1, t, s);
  if (face === 2) return out.set(s, 1, -t);
  if (face === 3) return out.set(s, -1, t);
  if (face === 4) return out.set(s, t, 1);
  return out.set(-s, t, -1);
}
function smoothMaxPlanes(planes, k) {
  return (dir) => {
    let maxDot = -1e9;
    for (let i = 0; i < planes.length; i++) {
      const v = dir.dot(planes[i].n) / planes[i].d;
      if (v > maxDot) maxDot = v;
    }
    let sum = 0;
    for (let i = 0; i < planes.length; i++) {
      sum += Math.exp((dir.dot(planes[i].n) / planes[i].d - maxDot) * k);
    }
    return maxDot + Math.log(sum) / k;
  };
}
var SUZ_N = 96;
var SUZ_EXTENT = 1.12;
var SUZ_TILT = -0.37;
var suzanneField = null;
function halfToFloat(u) {
  const s = u & 32768 ? -1 : 1, e = u >> 10 & 31, m = u & 1023;
  if (e === 0) return s * m * 5960464477539063e-23;
  if (e === 31) return s * 1e3;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
function loadSuzanneField() {
  if (suzanneField) return suzanneField;
  const bytes = readBytesSync("../assets/suzanne-sdf-96.bin");
  const raw = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
  const grid = Float32Array.from(raw, halfToFloat);
  const cell = 2 * SUZ_EXTENT / SUZ_N;
  const c = Math.cos(SUZ_TILT), sn = Math.sin(SUZ_TILT);
  const at = (i, j, k) => grid[(k * SUZ_N + j) * SUZ_N + i];
  suzanneField = (x, y, z) => {
    const gy = y * c + z * sn, gz = -y * sn + z * c;
    const f = (v) => (v + SUZ_EXTENT) / cell - 0.5;
    const fx = Math.min(SUZ_N - 1.001, Math.max(0, f(x)));
    const fy = Math.min(SUZ_N - 1.001, Math.max(0, f(gy)));
    const fz = Math.min(SUZ_N - 1.001, Math.max(0, f(gz)));
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
    const tx = fx - i, ty = fy - j, tz = fz - k;
    const l = (a, b, t) => a + (b - a) * t;
    const d = l(
      l(l(at(i, j, k), at(i + 1, j, k), tx), l(at(i, j + 1, k), at(i + 1, j + 1, k), tx), ty),
      l(l(at(i, j, k + 1), at(i + 1, j, k + 1), tx), l(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), tx), ty),
      tz
    );
    const ox = Math.max(Math.abs(x) - SUZ_EXTENT, 0), oy = Math.max(Math.abs(gy) - SUZ_EXTENT, 0), oz = Math.max(Math.abs(gz) - SUZ_EXTENT, 0);
    return d + Math.hypot(ox, oy, oz);
  };
  return suzanneField;
}
function readBytesSync(name) {
  const url = new URL(name, __cvBase("23"));
  if (typeof XMLHttpRequest !== "undefined") {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url.href, false);
    xhr.overrideMimeType("text/plain; charset=x-user-defined");
    xhr.send();
    if (xhr.status !== 200 && xhr.status !== 0) return null;
    const text = xhr.responseText;
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i) & 255;
    return bytes;
  }
  try {
    return new Uint8Array(globalThis.__readFileSync(url));
  } catch {
    return null;
  }
}
function makeGenus0Evaluator(shape, radius, seed) {
  if (shape === "Sphere") {
    return (dir, out) => out.copy(dir).multiplyScalar(radius);
  }
  if (shape === "Rounded Cube") {
    const p = 4.6;
    const scale = radius * 0.88;
    return (dir, out) => {
      const lp = Math.pow(
        Math.pow(Math.abs(dir.x), p) + Math.pow(Math.abs(dir.y), p) + Math.pow(Math.abs(dir.z), p),
        1 / p
      );
      return out.copy(dir).multiplyScalar(scale / Math.max(lp, 1e-5));
    };
  }
  if (shape === "Crystal") {
    const planes2 = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.25;
      planes2.push({ n: new V3(Math.cos(a), 0, Math.sin(a)), d: 0.78 });
      planes2.push({ n: new V3(Math.cos(a) * 0.68, 0.73, Math.sin(a) * 0.68).normalize(), d: 0.88 });
      planes2.push({ n: new V3(Math.cos(a) * 0.68, -0.73, Math.sin(a) * 0.68).normalize(), d: 0.88 });
    }
    const sMax2 = smoothMaxPlanes(planes2, 14);
    return (dir, out) => out.copy(dir).multiplyScalar(radius * 1.12 / Math.max(sMax2(dir), 0.25));
  }
  if (shape === "Meteorite") {
    const rng2 = seededRandom(`meteorite:${seed}`);
    const noise = makeValueNoise(rng2);
    const stretch = new V3(0.85 + rng2() * 0.3, 0.8 + rng2() * 0.25, 0.85 + rng2() * 0.3);
    const dents = Array.from({ length: 34 }, () => {
      const u = rng2() * 2 - 1;
      const t = rng2() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      return { d: new V3(s * Math.cos(t), u, s * Math.sin(t)), size: 0.16 + rng2() * 0.22, depth: 0.05 + rng2() * 0.08 };
    });
    return (dir, out) => {
      let r = 1 + 0.16 * noise(dir.x * 1.6, dir.y * 1.6, dir.z * 1.6) + 0.06 * noise(dir.x * 4.1 + 7, dir.y * 4.1, dir.z * 4.1);
      for (const { d, size, depth } of dents) {
        const t = Math.acos(Math.min(1, Math.max(-1, dir.dot(d)))) / size;
        if (t < 1) r -= depth * (1 - t * t) * (1 - t * t);
      }
      return out.set(dir.x * stretch.x, dir.y * stretch.y, dir.z * stretch.z).multiplyScalar(radius * r);
    };
  }
  if (shape === "Dodecahedron" || shape === "Icosahedron" || shape === "Star") {
    const phi = (1 + Math.sqrt(5)) / 2;
    const icoVerts = [];
    for (const a of [-1, 1]) for (const b of [-phi, phi]) icoVerts.push(new V3(0, a, b), new V3(a, b, 0), new V3(b, 0, a));
    const dodVerts = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) dodVerts.push(new V3(a, b, c));
    for (const a of [-1 / phi, 1 / phi]) for (const b of [-phi, phi]) dodVerts.push(new V3(0, a, b), new V3(a, b, 0), new V3(b, 0, a));
    if (shape !== "Star") {
      const normals = shape === "Dodecahedron" ? icoVerts : dodVerts;
      const sMax2 = smoothMaxPlanes(normals.map((v) => ({ n: v.normalize(), d: 1 })), 70);
      return (dir, out) => out.copy(dir).multiplyScalar(radius * 0.82 / Math.max(sMax2(dir), 0.2));
    }
    const tips = icoVerts.map((v) => v.normalize());
    return (dir, out) => {
      let r = 0.62;
      for (const t of tips) {
        const c = dir.dot(t);
        if (c > 0.6) r += 0.62 * Math.pow((c - 0.6) / 0.4, 3.2);
      }
      return out.copy(dir).multiplyScalar(radius * r);
    };
  }
  const rng = seededRandom(`boulder:${seed}`);
  const planes = [];
  for (let i = 0; i < 10; i++) {
    const theta = rng() * Math.PI * 2;
    const u = rng() * 2 - 1;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    planes.push({ n: new V3(s * Math.cos(theta), u, s * Math.sin(theta)).normalize(), d: 0.84 + rng() * 0.26 });
  }
  const ax = 0.88 + rng() * 0.28;
  const ay = 0.82 + rng() * 0.28;
  const az = 0.88 + rng() * 0.28;
  const sMax = smoothMaxPlanes(planes, 7.5);
  return (dir, out) => {
    const r = radius * 1.04 / Math.max(sMax(dir), 0.35);
    return out.set(dir.x * r * ax, dir.y * r * ay, dir.z * r * az);
  };
}
function makeHeightSampler({ data, width, height }, wrap) {
  const at = (i, j) => {
    if (wrap) {
      i = (i % width + width) % width;
      j = (j % height + height) % height;
    } else {
      i = Math.max(0, Math.min(width - 1, i));
      j = Math.max(0, Math.min(height - 1, j));
    }
    return data[(j * width + i) * 4] / 255;
  };
  return (u, v) => {
    const x = u * width - 0.5;
    const y = v * height - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
    return a + (b - a) * fy;
  };
}
function buildPatch({ cellsU, cellsV, levels, minDepth, borderDepth, tol, error, vertex, texelsPerGrid, countOnly }, out) {
  const root = 1 << levels;
  const GW = cellsU * root;
  const GH = cellsV * root;
  const band = 2 << levels - borderDepth;
  const leaves = [];
  const leafMap = new Uint8Array(GW * GH);
  function subdivide(gx, gy, depth) {
    const span = 1 << levels - depth;
    const onBorder = gx === 0 || gy === 0 || gx + span === GW || gy + span === GH;
    const near = gx < band || gy < band || gx + span > GW - band || gy + span > GH - band;
    const limit = onBorder ? borderDepth : near ? Math.min(levels, borderDepth + 1) : levels;
    let split = depth < minDepth || onBorder && depth < borderDepth;
    if (!split && depth < limit) split = error(gx / GW, gy / GH, span / GW, span / GH, span * texelsPerGrid, depth) > tol;
    if (split) {
      const half = span >> 1;
      subdivide(gx, gy, depth + 1);
      subdivide(gx + half, gy, depth + 1);
      subdivide(gx, gy + half, depth + 1);
      subdivide(gx + half, gy + half, depth + 1);
      return;
    }
    leaves.push({ gx, gy, span, depth });
    for (let y = gy; y < gy + span; y++) leafMap.fill(depth, y * GW + gx, y * GW + gx + span);
  }
  for (let ry = 0; ry < cellsV; ry++) for (let rx = 0; rx < cellsU; rx++) subdivide(rx * root, ry * root, 0);
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 8) {
    changed = false;
    for (let i = leaves.length - 1; i >= 0; i--) {
      const { gx, gy, span, depth } = leaves[i];
      if (depth >= levels) continue;
      const stride = Math.max(1, span >> 2);
      let maxNb = depth;
      if (gx > 0) for (let y = gy; y < gy + span; y += stride) maxNb = Math.max(maxNb, leafMap[y * GW + gx - 1]);
      if (gx + span < GW) for (let y = gy; y < gy + span; y += stride) maxNb = Math.max(maxNb, leafMap[y * GW + gx + span]);
      if (gy > 0) for (let x = gx; x < gx + span; x += stride) maxNb = Math.max(maxNb, leafMap[(gy - 1) * GW + x]);
      if (gy + span < GH) for (let x = gx; x < gx + span; x += stride) maxNb = Math.max(maxNb, leafMap[(gy + span) * GW + x]);
      if (maxNb > depth + 1) {
        const half = span >> 1;
        const nd = depth + 1;
        leaves.splice(
          i,
          1,
          { gx, gy, span: half, depth: nd },
          { gx: gx + half, gy, span: half, depth: nd },
          { gx, gy: gy + half, span: half, depth: nd },
          { gx: gx + half, gy: gy + half, span: half, depth: nd }
        );
        for (let y = gy; y < gy + span; y++) leafMap.fill(nd, y * GW + gx, y * GW + gx + span);
        changed = true;
      }
    }
  }
  if (countOnly) return leaves.length;
  const cache = /* @__PURE__ */ new Map();
  const getVert = (gx, gy, span) => {
    const key = gy * (GW + 1) + gx;
    let id = cache.get(key);
    if (id === void 0) {
      id = vertex(gx / GW, gy / GH);
      cache.set(key, id);
      out.cellTexels[id] = Infinity;
    }
    out.cellTexels[id] = Math.min(out.cellTexels[id], span * texelsPerGrid);
    return id;
  };
  for (const { gx, gy, span, depth } of leaves) {
    const half = span >> 1;
    const splitL = gx > 0 && leafMap[(gy + half) * GW + gx - 1] > depth;
    const splitR = gx + span < GW && leafMap[(gy + half) * GW + gx + span] > depth;
    const splitB = gy > 0 && leafMap[(gy - 1) * GW + gx + half] > depth;
    const splitT = gy + span < GH && leafMap[(gy + span) * GW + gx + half] > depth;
    const bl = getVert(gx, gy, span);
    const br = getVert(gx + span, gy, span);
    const tr = getVert(gx + span, gy + span, span);
    const tl = getVert(gx, gy + span, span);
    if (!splitL && !splitR && !splitB && !splitT) {
      out.indices.push(bl, br, tr, bl, tr, tl);
      continue;
    }
    const ctr = getVert(gx + half, gy + half, span);
    const ring = [bl];
    if (splitB) ring.push(getVert(gx + half, gy, span));
    ring.push(br);
    if (splitR) ring.push(getVert(gx + span, gy + half, span));
    ring.push(tr);
    if (splitT) ring.push(getVert(gx + half, gy + span, span));
    ring.push(tl);
    if (splitL) ring.push(getVert(gx, gy + half, span));
    for (let k = 0; k < ring.length; k++) out.indices.push(ctr, ring[k], ring[(k + 1) % ring.length]);
  }
  return leaves.length;
}
function newMeshArrays() {
  return { positions: [], normals: [], uvs: [], tangents: [], tileBounds: [], indices: [], cellTexels: [] };
}
function displacementError(heightAt, toAtlas, u0, v0, du, dv, cellTexels, dispAmp) {
  const k = Math.max(3, Math.min(8, Math.round(cellTexels / 6)));
  const [a0, b0] = toAtlas(u0, v0);
  const [a1, b1] = toAtlas(u0 + du, v0);
  const [a2, b2] = toAtlas(u0, v0 + dv);
  const [a3, b3] = toAtlas(u0 + du, v0 + dv);
  const h00 = heightAt(a0, b0), h10 = heightAt(a1, b1), h01 = heightAt(a2, b2), h11 = heightAt(a3, b3);
  let dev = 0;
  for (let j = 1; j < k; j++) {
    const fy = j / k;
    for (let i = 1; i < k; i++) {
      const fx = i / k;
      const [au, av] = toAtlas(u0 + du * fx, v0 + dv * fy);
      const blend = (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
      dev = Math.max(dev, Math.abs(heightAt(au, av) - blend));
    }
  }
  return dev * dispAmp;
}
function shapeError(pos, u0, v0, du, dv, tmp) {
  const [c, p0, p1, p2, p3] = tmp;
  pos(u0 + du / 2, v0 + dv / 2, c);
  pos(u0, v0, p0);
  pos(u0 + du, v0, p1);
  pos(u0, v0 + dv, p2);
  pos(u0 + du, v0 + dv, p3);
  return Math.hypot(
    c.x - (p0.x + p1.x + p2.x + p3.x) / 4,
    c.y - (p0.y + p1.y + p2.y + p3.y) / 4,
    c.z - (p0.z + p1.z + p2.z + p3.z) / 4
  );
}
var MIN_DEPTH = 4;
var SHAPE_ERROR_DEPTH = 7;
function buildGenus0(radius, info, opts, shape, seed) {
  const { pad, levels, tol, dispAmp, faceTexels } = opts;
  const heightAt = makeHeightSampler(info, false);
  const inner = 1 - 2 * pad;
  const evalShape = makeGenus0Evaluator(shape, radius, seed);
  const out = newMeshArrays();
  const d0 = new V3(), duL = new V3(), duR = new V3(), dvB = new V3(), dvT = new V3();
  const p0 = new V3(), puL = new V3(), puR = new V3(), pvB = new V3(), pvT = new V3();
  const c0 = new V3();
  const N = new V3(), T = new V3(), B = new V3(), cross = new V3();
  const tmp = [new V3(), new V3(), new V3(), new V3(), new V3()];
  const dirTmp = new V3();
  const eps = 2e-3;
  let leaves = 0;
  for (let face = 0; face < 6; face++) {
    const col = face % 3;
    const row = Math.floor(face / 3);
    const bounds = [(col + pad * 0.25) / 3, (row + pad * 0.25) / 2, (col + 1 - pad * 0.25) / 3, (row + 1 - pad * 0.25) / 2];
    const toAtlas = (u, v) => [(col + pad + u * inner) / 3, (row + pad + v * inner) / 2];
    const evalAt = (u, v, dir, pos2) => {
      faceUVToCube(face, u, v, c0);
      cubeToSphere(c0.x, c0.y, c0.z, dir);
      return evalShape(dir, pos2);
    };
    const pos = (u, v, outPos) => evalAt(u, v, dirTmp, outPos);
    leaves += buildPatch({
      cellsU: 1,
      cellsV: 1,
      levels,
      minDepth: MIN_DEPTH,
      borderDepth: Math.max(MIN_DEPTH, levels - 2),
      tol,
      texelsPerGrid: faceTexels / (1 << levels),
      countOnly: opts.countOnly,
      error: (u0, v0, du, dv, cellTexels, depth) => Math.max(
        displacementError(heightAt, toAtlas, u0, v0, du, dv, cellTexels, dispAmp),
        depth < SHAPE_ERROR_DEPTH ? shapeError(pos, u0, v0, du, dv, tmp) : 0
      ),
      vertex: (u, v) => {
        evalAt(u, v, d0, p0);
        evalAt(u - eps, v, duL, puL);
        evalAt(u + eps, v, duR, puR);
        evalAt(u, v - eps, dvB, pvB);
        evalAt(u, v + eps, dvT, pvT);
        T.subVectors(puR, puL);
        B.subVectors(pvT, pvB);
        N.crossVectors(T, B).normalize();
        if (N.dot(d0) < 0) N.negate();
        T.addScaledVector(N, -T.dot(N)).normalize();
        B.addScaledVector(N, -B.dot(N)).normalize();
        cross.crossVectors(N, T);
        const w = cross.dot(B) >= 0 ? 1 : -1;
        const id = out.positions.length / 3;
        out.positions.push(p0.x, p0.y, p0.z);
        out.normals.push(N.x, N.y, N.z);
        out.uvs.push(...toAtlas(u, v));
        out.tangents.push(T.x, T.y, T.z, w);
        out.tileBounds.push(...bounds);
        return id;
      }
    }, out);
  }
  out.evalShape = evalShape;
  out.radius = radius;
  out.leaves = leaves;
  return out;
}
function evalTrefoilCenter(t, out) {
  const c3 = Math.cos(3 * t);
  return out.set((2 + c3) * Math.cos(2 * t), (2 + c3) * Math.sin(2 * t), Math.sin(3 * t)).multiplyScalar(0.46);
}
var TORUS_R = 0.98;
var TORUS_r = 0.44;
var KNOT_TUBE = 0.3;
var RING_R = 0.95;
var RING_r = 0.42;
function twistedRingPos(u, v, out) {
  const phi = u * Math.PI * 2;
  const theta = v * Math.PI * 2;
  const rho = RING_r * (1 + 0.22 * Math.cos(3 * (theta - phi)));
  const radial = RING_R + rho * Math.cos(theta);
  return out.set(radial * Math.cos(phi), radial * Math.sin(phi), rho * Math.sin(theta));
}
var TUBE_POSITION = { "Twisted Ring": twistedRingPos };
function evalPeriodicPoint(shape, u, v, outPos, outN, outT, outB) {
  const tube = TUBE_POSITION[shape];
  if (tube) {
    const e = 1e-4;
    tube(u, v, outPos);
    const a = tube(u + e, v, new V3()), b = tube(u - e, v, new V3());
    const c2 = tube(u, v + e, new V3()), d = tube(u, v - e, new V3());
    outT.subVectors(a, b);
    outB.subVectors(c2, d);
    outN.crossVectors(outT, outB);
    if (outN.lengthSq() < 1e-14) outN.copy(outT).multiplyScalar(u > 0.5 ? 1 : -1);
    outN.normalize();
    outT.normalize();
    if (outB.lengthSq() < 1e-14) outB.crossVectors(outN, outT);
    outB.normalize();
    return;
  }
  const phi = u * Math.PI * 2;
  const theta = v * Math.PI * 2;
  if (shape === "Torus") {
    const cp = Math.cos(phi), sp = Math.sin(phi), ct2 = Math.cos(theta), st2 = Math.sin(theta);
    outPos.set((TORUS_R + TORUS_r * ct2) * cp, (TORUS_R + TORUS_r * ct2) * sp, TORUS_r * st2);
    outN.set(ct2 * cp, ct2 * sp, st2).normalize();
    outT.set(-sp, cp, 0).normalize();
    outB.set(-st2 * cp, -st2 * sp, ct2).normalize();
    return;
  }
  const eps = 1e-4;
  const c = evalTrefoilCenter(phi, new V3());
  const cNext = evalTrefoilCenter(phi + eps, new V3());
  const cPrev = evalTrefoilCenter(phi - eps, new V3());
  const tan = new V3().subVectors(cNext, cPrev).normalize();
  const rad = new V3().copy(c).normalize();
  const binorm = new V3().crossVectors(tan, rad).normalize();
  const norm = new V3().crossVectors(binorm, tan).normalize();
  const ct = Math.cos(-theta);
  const st = Math.sin(-theta);
  outN.copy(norm).multiplyScalar(ct).addScaledVector(binorm, st).normalize();
  outPos.copy(c).addScaledVector(outN, KNOT_TUBE);
  outT.copy(tan);
  outB.copy(norm).multiplyScalar(st).addScaledVector(binorm, -ct).normalize();
}
function buildPeriodic(shape, info, opts) {
  const { levels, tol, dispAmp, faceTexels } = opts;
  const cellsU = shape === "Trefoil Knot" ? 6 : 3;
  const heightAt = makeHeightSampler(info, true);
  const out = newMeshArrays();
  const pos = new V3(), N = new V3(), T = new V3(), B = new V3(), cross = new V3();
  const scratch = [new V3(), new V3(), new V3()];
  const tmp = [new V3(), new V3(), new V3(), new V3(), new V3()];
  const toAtlas = (u, v) => [u, v];
  const posAt = (u, v, outPos) => {
    evalPeriodicPoint(shape, u, v, outPos, scratch[0], scratch[1], scratch[2]);
    return outPos;
  };
  const vLevels = Math.max(MIN_DEPTH + 1, levels - 1);
  out.leaves = buildPatch({
    cellsU,
    cellsV: 1,
    levels: vLevels,
    minDepth: 3,
    borderDepth: Math.max(3, vLevels - 2),
    tol,
    texelsPerGrid: faceTexels * 2 / (1 << vLevels),
    countOnly: opts.countOnly,
    error: (u0, v0, du, dv, cellTexels, depth) => Math.max(
      displacementError(heightAt, toAtlas, u0, v0, du, dv, cellTexels, dispAmp),
      depth < SHAPE_ERROR_DEPTH ? shapeError(posAt, u0, v0, du, dv, tmp) : 0
    ),
    vertex: (u, v) => {
      evalPeriodicPoint(shape, u, v, pos, N, T, B);
      cross.crossVectors(N, T);
      const w = cross.dot(B) >= 0 ? 1 : -1;
      const id = out.positions.length / 3;
      out.positions.push(pos.x, pos.y, pos.z);
      out.normals.push(N.x, N.y, N.z);
      out.uvs.push(u, v);
      out.tangents.push(T.x, T.y, T.z, w);
      out.tileBounds.push(-4, -4, 5, 5);
      return id;
    }
  }, out);
  return out;
}
function normalizeToSphere(positions, targetRadius, headOnly = false) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  let cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
  const inHead = (i) => !headOnly || Math.abs(positions[i] - (minX + maxX) * 0.5) <= 0.6 * (maxX - minX) * 0.5;
  if (headOnly) {
    let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      if (!inHead(i)) continue;
      y0 = Math.min(y0, positions[i + 1]);
      y1 = Math.max(y1, positions[i + 1]);
      z0 = Math.min(z0, positions[i + 2]);
      z1 = Math.max(z1, positions[i + 2]);
    }
    cy = (y0 + y1) * 0.5;
    cz = (z0 + z1) * 0.5;
  }
  let maxR = 0;
  for (let i = 0; i < positions.length; i += 3) {
    if (inHead(i)) maxR = Math.max(maxR, Math.hypot(positions[i] - cx, positions[i + 1] - cy, positions[i + 2] - cz));
  }
  const s = maxR > 1e-5 ? targetRadius / maxR : 1;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (positions[i] - cx) * s;
    positions[i + 1] = (positions[i + 1] - cy) * s;
    positions[i + 2] = (positions[i + 2] - cz) * s;
  }
  return { cx, cy, cz, s };
}
var SDF_SIZE = 64;
var SDF_BOUND = 2;
var f32 = new Float32Array(1);
var u32 = new Uint32Array(f32.buffer);
function toHalf(v) {
  f32[0] = v;
  const x = u32[0];
  const sign = x >>> 16 & 32768;
  const e = (x >>> 23 & 255) - 112;
  if (e <= 0) return sign;
  if (e >= 31) return sign | 31744;
  return sign | e << 10 | (x & 8388607) >>> 13;
}
function buildSdf(shape, built, xf) {
  const n = SDF_SIZE;
  const out = new Uint16Array(n * n * n);
  let dist;
  const toShape = (x, y, z, out2) => out2.set(x / xf.s + xf.cx, y / xf.s + xf.cy, z / xf.s + xf.cz);
  const q = new V3();
  if (shape === "Torus") {
    const R = TORUS_R * xf.s, r = TORUS_r * xf.s;
    dist = (x, y, z) => Math.hypot(Math.hypot(x, y) - R, z) - r;
  } else if (shape === "Twisted Ring") {
    dist = (x, y, z) => {
      toShape(x, y, z, q);
      const phi = Math.atan2(q.y, q.x);
      const dx = Math.hypot(q.x, q.y) - RING_R;
      const theta = Math.atan2(q.z, dx);
      const rho = RING_r * (1 + 0.22 * Math.cos(3 * (theta - phi)));
      return (Math.hypot(dx, q.z) - rho) * xf.s;
    };
  } else if (shape === "Trefoil Knot") {
    const segs = 160;
    const pts = [];
    const c = new V3();
    for (let i = 0; i < segs; i++) {
      evalTrefoilCenter(i / segs * Math.PI * 2, c);
      pts.push((c.x - xf.cx) * xf.s, (c.y - xf.cy) * xf.s, (c.z - xf.cz) * xf.s);
    }
    const tube = KNOT_TUBE * xf.s;
    dist = (x, y, z) => {
      let best = Infinity;
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        const ax = pts[i * 3], ay = pts[i * 3 + 1], az = pts[i * 3 + 2];
        const bx = pts[j * 3] - ax, by = pts[j * 3 + 1] - ay, bz = pts[j * 3 + 2] - az;
        const px = x - ax, py = y - ay, pz = z - az;
        const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
        const d = (px - bx * t) ** 2 + (py - by * t) ** 2 + (pz - bz * t) ** 2;
        if (d < best) best = d;
      }
      return Math.sqrt(best) - tube;
    };
  } else if (shape === "Suzanne") {
    const field = loadSuzanneField();
    const k = built.radius;
    dist = (x, y, z) => field((x / xf.s + xf.cx) / k, (y / xf.s + xf.cy) / k, (z / xf.s + xf.cz) / k) * k * xf.s;
  } else {
    const dir = new V3(), pos = new V3();
    dist = (x, y, z) => {
      const len = Math.hypot(x, y, z);
      if (len < 1e-5) return -1;
      dir.set(x / len, y / len, z / len);
      built.evalShape(dir, pos);
      const r = Math.hypot(pos.x - xf.cx, pos.y - xf.cy, pos.z - xf.cz) * xf.s;
      return len - r;
    };
  }
  let inside = 0;
  for (let k = 0; k < n; k++) {
    const z = ((k + 0.5) / n * 2 - 1) * SDF_BOUND;
    for (let j = 0; j < n; j++) {
      const y = ((j + 0.5) / n * 2 - 1) * SDF_BOUND;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n * 2 - 1) * SDF_BOUND;
        const d = dist(x, y, z);
        if (d < 0) inside++;
        out[(k * n + j) * n + i] = toHalf(Math.max(-4, Math.min(4, d)));
      }
    }
  }
  const volume = inside * (2 * SDF_BOUND / n) ** 3;
  return { sdf: out, volumeRadius: Math.cbrt(3 * volume / (4 * Math.PI)) };
}
var HEAT_SIZE = 48;
function blur3(grid, n, passes) {
  const tmp = new Float32Array(grid.length);
  const w = [1 / 64, 6 / 64, 15 / 64, 20 / 64, 15 / 64, 6 / 64, 1 / 64];
  const strides = [1, n, n * n];
  for (let pass = 0; pass < passes; pass++) {
    for (let axis = 0; axis < 3; axis++) {
      const st = strides[axis];
      for (let k = 0; k < n; k++) {
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            const idx = (k * n + j) * n + i;
            const c = axis === 0 ? i : axis === 1 ? j : k;
            let v = 0;
            for (let t = -3; t <= 3; t++) {
              const cc = c + t;
              if (cc >= 0 && cc < n) v += grid[idx + t * st] * w[t + 3];
            }
            tmp[idx] = v;
          }
        }
      }
      grid.set(tmp);
    }
  }
}
function buildHeatVolume(positions, uvs, indices, importance, periodic) {
  const n = HEAT_SIZE;
  const grid = new Float32Array(n * n * n);
  const { data, width, height } = importance;
  const heatAt = (u, v) => {
    if (periodic) {
      u -= Math.floor(u);
      v -= Math.floor(v);
    }
    const x = Math.max(0, Math.min(width - 1, Math.floor(u * width)));
    const y = Math.max(0, Math.min(height - 1, Math.floor(v * height)));
    return data[(y * width + x) * 4 + 1] / 255;
  };
  const toGrid = (c) => (c / SDF_BOUND * 0.5 + 0.5) * n - 0.5;
  const deposit = (x, y, z, w) => {
    const gx = toGrid(x), gy = toGrid(y), gz = toGrid(z);
    const i0 = Math.floor(gx), j0 = Math.floor(gy), k0 = Math.floor(gz);
    const fx = gx - i0, fy = gy - j0, fz = gz - k0;
    for (let dk = 0; dk < 2; dk++) {
      const k = k0 + dk;
      if (k < 0 || k >= n) continue;
      const wz = dk ? fz : 1 - fz;
      for (let dj = 0; dj < 2; dj++) {
        const j = j0 + dj;
        if (j < 0 || j >= n) continue;
        const wy = dj ? fy : 1 - fy;
        for (let di = 0; di < 2; di++) {
          const i = i0 + di;
          if (i < 0 || i >= n) continue;
          grid[(k * n + j) * n + i] += w * wz * wy * (di ? fx : 1 - fx);
        }
      }
    }
  };
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const ua = indices[t] * 2, ub = indices[t + 1] * 2, uc = indices[t + 2] * 2;
    const heat = heatAt((uvs[ua] + uvs[ub] + uvs[uc]) / 3, (uvs[ua + 1] + uvs[ub + 1] + uvs[uc + 1]) / 3);
    if (heat < 0.02) continue;
    const e1x = positions[b] - positions[a], e1y = positions[b + 1] - positions[a + 1], e1z = positions[b + 2] - positions[a + 2];
    const e2x = positions[c] - positions[a], e2y = positions[c + 1] - positions[a + 1], e2z = positions[c + 2] - positions[a + 2];
    const area = 0.5 * Math.hypot(e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x);
    deposit(
      (positions[a] + positions[b] + positions[c]) / 3,
      (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3,
      (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3,
      heat * area
    );
  }
  const voxelVolume = (2 * SDF_BOUND / n) ** 3;
  for (let i = 0; i < grid.length; i++) grid[i] /= voxelVolume;
  blur3(grid, n, 2);
  const near = grid.slice();
  blur3(grid, n, 6);
  const out = new Uint16Array(grid.length);
  for (let i = 0; i < grid.length; i++) out[i] = toHalf(Math.min(6e4, near[i] + grid[i] * 0.12));
  return out;
}
var FLOW_SIZE = 24;
function buildFlowVolume(positions, normals, tangents, uvs, indices, info, periodic) {
  const n = FLOW_SIZE;
  const sums = [0, 1, 2, 3, 4].map(() => new Float32Array(n * n * n));
  const { data, flow, width, height } = info;
  const texel = (u, v) => {
    if (periodic) {
      u -= Math.floor(u);
      v -= Math.floor(v);
    }
    const x = Math.max(0, Math.min(width - 1, Math.floor(u * width)));
    const y = Math.max(0, Math.min(height - 1, Math.floor(v * height)));
    return (y * width + x) * 4;
  };
  const toGrid = (c) => (c / SDF_BOUND * 0.5 + 0.5) * n - 0.5;
  const vals = [0, 0, 0, 0, 0];
  const deposit = (x, y, z) => {
    const gx = toGrid(x), gy = toGrid(y), gz = toGrid(z);
    const i0 = Math.floor(gx), j0 = Math.floor(gy), k0 = Math.floor(gz);
    const fx = gx - i0, fy = gy - j0, fz = gz - k0;
    for (let dk = 0; dk < 2; dk++) {
      const k = k0 + dk;
      if (k < 0 || k >= n) continue;
      for (let dj = 0; dj < 2; dj++) {
        const j = j0 + dj;
        if (j < 0 || j >= n) continue;
        for (let di = 0; di < 2; di++) {
          const i = i0 + di;
          if (i < 0 || i >= n) continue;
          const w = (dk ? fz : 1 - fz) * (dj ? fy : 1 - fy) * (di ? fx : 1 - fx);
          const idx = (k * n + j) * n + i;
          for (let c = 0; c < 5; c++) sums[c][idx] += vals[c] * w;
        }
      }
    }
  };
  for (let v = 0; v < positions.length / 3; v++) {
    const t = texel(uvs[v * 2], uvs[v * 2 + 1]);
    const heat = data[t + 1] / 255;
    if (heat < 0.05) continue;
    const amp = 0.6 + 0.9 * (flow[t + 2] / 255);
    const fu = (flow[t] / 127.5 - 1) * amp, fv = (flow[t + 1] / 127.5 - 1) * amp;
    const nx = normals[v * 3], ny = normals[v * 3 + 1], nz = normals[v * 3 + 2];
    const tx = tangents[v * 4], ty = tangents[v * 4 + 1], tz = tangents[v * 4 + 2], tw = tangents[v * 4 + 3];
    const bx = (ny * tz - nz * ty) * tw, by = (nz * tx - nx * tz) * tw, bz = (nx * ty - ny * tx) * tw;
    const w = heat * heat;
    vals[0] = (tx * fu + bx * fv) * w;
    vals[1] = (ty * fu + by * fv) * w;
    vals[2] = (tz * fu + bz * fv) * w;
    vals[3] = flow[t + 3] / 255 * w;
    vals[4] = w;
    deposit(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
  }
  for (const g of sums) blur3(g, n, 2);
  const out = new Uint16Array(n * n * n * 4);
  for (let i = 0; i < n * n * n; i++) {
    const w = sums[4][i];
    const inv = w > 1e-6 ? 1 / w : 0;
    out[i * 4] = toHalf(sums[0][i] * inv);
    out[i * 4 + 1] = toHalf(sums[1][i] * inv);
    out[i * 4 + 2] = toHalf(sums[2][i] * inv);
    out[i * 4 + 3] = toHalf(w > 1e-6 ? sums[3][i] * inv : -1);
  }
  return out;
}
var EMITTER_COUNT = 2048;
function buildEmitters(positions, normals, uvs, info, periodic, seed) {
  const { data, width, height } = info;
  const heatAt = (u, v) => {
    if (periodic) {
      u -= Math.floor(u);
      v -= Math.floor(v);
    }
    const x = Math.max(0, Math.min(width - 1, Math.floor(u * width)));
    const y = Math.max(0, Math.min(height - 1, Math.floor(v * height)));
    return data[(y * width + x) * 4 + 1] / 255;
  };
  const count = positions.length / 3;
  const cumulative = new Float64Array(count);
  let total = 0;
  for (let i = 0; i < count; i++) {
    const h = heatAt(uvs[i * 2], uvs[i * 2 + 1]);
    total += h > 0.2 ? h * h : 0;
    cumulative[i] = total;
  }
  const out = new Float32Array(EMITTER_COUNT * 7);
  if (total <= 0) return out.subarray(0, 0);
  const rng = seededRandom(`emitters:${seed}`);
  for (let e = 0; e < EMITTER_COUNT; e++) {
    const r = rng() * total;
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (cumulative[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    out.set([positions[lo * 3], positions[lo * 3 + 1], positions[lo * 3 + 2], normals[lo * 3], normals[lo * 3 + 1], normals[lo * 3 + 2], heatAt(uvs[lo * 2], uvs[lo * 2 + 1])], e * 7);
  }
  return out;
}
var suzanne = null;
function setSuzanne(buffer) {
  suzanne = parseSuzanne(buffer);
  return suzanneBakeArrays(suzanne);
}
function isPeriodicShape(shape) {
  return shape === "Torus" || shape === "Trefoil Knot" || shape === "Twisted Ring";
}
function buildMeshData({ radius, info, shape, seed, levels, tol, maxTriangles, dispAmp, pad, faceTexels }) {
  const periodic = isPeriodicShape(shape);
  const build = (countOnly) => {
    const opts = { pad, levels, tol, dispAmp, faceTexels, countOnly };
    return periodic ? buildPeriodic(shape, info, opts) : buildGenus0(radius, info, opts, shape, seed);
  };
  let built;
  if (shape === "Suzanne") {
    const heightAt = makeHeightSampler(info, false);
    built = buildSuzanneMesh(suzanne, { radius, heightAt, texelsU: info.width * 2, texelsV: info.height * 2, levels, tol, maxTriangles, dispAmp, faceTexels });
    built.radius = radius;
  } else {
    for (let attempt = 0; attempt < 4 && levels > MIN_DEPTH + 2; attempt++) {
      if (build(true).leaves * 3 <= maxTriangles) break;
      levels--;
      tol *= 1.25;
    }
    built = build(false);
  }
  const positions = new Float32Array(built.positions);
  const xf = normalizeToSphere(positions, radius, shape === "Suzanne");
  const vertexCount = positions.length / 3;
  const heat = buildHeatVolume(positions, built.uvs, built.indices, info, periodic);
  const emitters = buildEmitters(positions, built.normals, built.uvs, info, periodic, seed);
  const flow = info.flow ? buildFlowVolume(positions, built.normals, built.tangents, built.uvs, built.indices, info, periodic) : null;
  return {
    positions,
    normals: new Float32Array(built.normals),
    uvs: new Float32Array(built.uvs),
    dispUvs: built.dispUvs ? new Float32Array(built.dispUvs) : null,
    tangents: new Float32Array(built.tangents),
    tileBounds: new Float32Array(built.tileBounds),
    cellTexels: new Float32Array(built.cellTexels),
    indices: vertexCount > 65535 ? new Uint32Array(built.indices) : new Uint16Array(built.indices),
    ...buildSdf(shape, built, xf),
    heat,
    emitters,
    flow,
    triangles: built.indices.length / 3,
    tol,
    levels
  };
}

// ../src_cv/cv/23/meshWorker.js
self.onmessage = (e) => {
  const { id, opts, suzanne: suzanne2 } = e.data;
  try {
    if (suzanne2) {
      const m2 = setSuzanne(suzanne2);
      self.postMessage({ id, m: m2 }, Object.values(m2).map((a) => a.buffer));
      return;
    }
    const m = buildMeshData(opts);
    const buffers = [m.positions, m.normals, m.uvs, m.dispUvs, m.tangents, m.tileBounds, m.cellTexels, m.indices, m.sdf, m.heat, m.emitters, m.flow].filter(Boolean).map((a) => a.buffer);
    self.postMessage({ id, m }, buffers);
  } catch (error) {
    self.postMessage({ id, error: String(error?.stack ?? error) });
  }
};
