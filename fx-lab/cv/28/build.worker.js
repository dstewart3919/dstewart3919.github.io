const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/28/shapes.js
var N = 96;
var EXTENT = 1.12;
var CELL = 2 * EXTENT / N;
var PHI = (1 + Math.sqrt(5)) / 2;
function normalizeList(list) {
  return list.map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  });
}
var DODECA = normalizeList([
  [0, 1, PHI],
  [0, -1, PHI],
  [1, PHI, 0],
  [-1, PHI, 0],
  [PHI, 0, 1],
  [PHI, 0, -1]
]);
var ICOSA = normalizeList([
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [-1, 1, 1],
  [0, 1 / PHI, PHI],
  [0, -1 / PHI, PHI],
  [1 / PHI, PHI, 0],
  [-1 / PHI, PHI, 0],
  [PHI, 0, 1 / PHI],
  [PHI, 0, -1 / PHI]
]);
var OCTA = normalizeList([[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]);
var planes = (faces, r) => (x, y, z, edge) => {
  const k = Math.max(edge, 4e-3) * 0.5;
  let top = -Infinity;
  for (let i = 0; i < faces.length; i++) {
    const n = faces[i];
    const d = Math.abs(x * n[0] + y * n[1] + z * n[2]) - r;
    if (d > top) top = d;
  }
  let sum = 0;
  for (let i = 0; i < faces.length; i++) {
    const n = faces[i];
    sum += Math.exp((Math.abs(x * n[0] + y * n[1] + z * n[2]) - r - top) / k);
  }
  return top + k * Math.log(sum);
};
function roundBox(x, y, z, bx, by, bz, r) {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  const qz = Math.abs(z) - bz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
function roundCylinder(x, y, z, radius, half, r) {
  const dx = Math.hypot(x, z) - radius + r;
  const dy = Math.abs(y) - half + r;
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - r;
}
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
var SHAPES = {
  dodecahedron: planes(DODECA, 0.76),
  sphere: (x, y, z) => Math.hypot(x, y, z) - 0.88,
  cube: (x, y, z, e) => roundBox(x, y, z, 0.66, 0.66, 0.66, Math.max(e, 0.015)),
  torus: (x, y, z) => Math.hypot(Math.hypot(x, y) - 0.58, z) - 0.34,
  cylinder: (x, y, z, e) => roundCylinder(x, y, z, 0.58, 0.78, Math.max(e, 0.03)),
  bottle: (x, y, z) => smin(
    roundCylinder(x, y + 0.18, z, 0.56, 0.62, 0.14),
    roundCylinder(x, y - 0.6, z, 0.24, 0.3, 0.04),
    0.26
  ),
  octahedron: planes(OCTA, 0.64),
  icosahedron: planes(ICOSA, 0.78),
  suzanne: null,
  skull: null
};
var shapeNames = Object.keys(SHAPES);
function halfToFloat(u) {
  const s = u & 32768 ? -1 : 1;
  const e = u >> 10 & 31;
  const m = u & 1023;
  if (e === 0) return s * m * 5960464477539063e-23;
  if (e === 31) return s * 1e3;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
function sampleGrid(grid, x, y, z) {
  const fx = Math.min(Math.max((x + EXTENT) / CELL - 0.5, 0), N - 1.001);
  const fy = Math.min(Math.max((y + EXTENT) / CELL - 0.5, 0), N - 1.001);
  const fz = Math.min(Math.max((z + EXTENT) / CELL - 0.5, 0), N - 1.001);
  const ix = fx | 0;
  const iy = fy | 0;
  const iz = fz | 0;
  const tx = fx - ix;
  const ty = fy - iy;
  const tz = fz - iz;
  const o = ix + N * (iy + N * iz);
  const a = grid[o] + (grid[o + 1] - grid[o]) * tx;
  const b = grid[o + N] + (grid[o + N + 1] - grid[o + N]) * tx;
  const c = grid[o + N * N] + (grid[o + N * N + 1] - grid[o + N * N]) * tx;
  const d = grid[o + N * N + N] + (grid[o + N * N + N + 1] - grid[o + N * N + N]) * tx;
  const ab = a + (b - a) * ty;
  const cd = c + (d - c) * ty;
  return ab + (cd - ab) * tz;
}
var grids = {};
var gridLoads = {};
var SUZANNE_TILT = -0.37;
function bakeGrid(fn) {
  const grid = new Float32Array(N * N * N);
  for (let k = 0, i = 0; k < N; k++) {
    const z = -EXTENT + (k + 0.5) * CELL;
    for (let j = 0; j < N; j++) {
      const y = -EXTENT + (j + 0.5) * CELL;
      for (let l = 0; l < N; l++, i++) grid[i] = fn(-EXTENT + (l + 0.5) * CELL, y, z);
    }
  }
  return grid;
}
async function fetchBuffer(path) {
  const response = await fetch(new URL(path, __cvBase("28")));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.arrayBuffer();
}
var GRID_LOADERS = {
  async suzanne() {
    const raw = Float32Array.from(new Uint16Array(await fetchBuffer("../assets/suzanne-sdf-96.bin")), halfToFloat);
    const c = Math.cos(SUZANNE_TILT);
    const s = Math.sin(SUZANNE_TILT);
    return bakeGrid((x, y, z) => sampleGrid(raw, x, y * c + z * s, -y * s + z * c));
  },
  // Day 25's skull (cranium and jaw fields, metres, 3 mm voxels), scaled to fill the shape's bounds.
  async skull() {
    const buffer = await fetchBuffer("../25/assets/skull.sdf.bin");
    const view = new DataView(buffer);
    const fields = [];
    let o = 8;
    for (let f = 0, count = view.getUint32(4, true); f < count; f++) {
      const nx = view.getUint32(o, true), ny = view.getUint32(o + 4, true), nz = view.getUint32(o + 8, true);
      const origin = [view.getFloat32(o + 12, true), view.getFloat32(o + 16, true), view.getFloat32(o + 20, true)];
      const voxel = view.getFloat32(o + 24, true), min = view.getFloat32(o + 28, true), max = view.getFloat32(o + 32, true);
      o += 36;
      const n = nx * ny * nz;
      const bytes = new Uint8Array(buffer, o, n);
      const sd = new Float32Array(n);
      for (let j = 0; j < n; j++) sd[j] = min + (max - min) * bytes[j] / 255;
      o += n + (4 - n % 4) % 4;
      fields.push({ nx, ny, nz, origin, voxel, sd, max });
    }
    const field = ({ nx, ny, nz, origin, voxel, sd, max }, px, py, pz) => {
      const fx = (px - origin[0]) / voxel - 0.5, fy = (py - origin[1]) / voxel - 0.5, fz = (pz - origin[2]) / voxel - 0.5;
      const cx = Math.min(Math.max(fx, 0), nx - 1.001), cy = Math.min(Math.max(fy, 0), ny - 1.001), cz = Math.min(Math.max(fz, 0), nz - 1.001);
      const out = Math.hypot(fx - cx, fy - cy, fz - cz) * voxel;
      const x = cx | 0, y = cy | 0, z = cz | 0, tx = cx - x, ty = cy - y, tz = cz - z;
      const a = (z * ny + y) * nx + x, b = a + nx * ny;
      const l = (i, j) => sd[i] + (sd[j] - sd[i]) * tx;
      const c0 = l(a, a + 1) + (l(a + nx, a + nx + 1) - l(a, a + 1)) * ty;
      const c1 = l(b, b + 1) + (l(b + nx, b + nx + 1) - l(b, b + 1)) * ty;
      return Math.max(c0 + (c1 - c0) * tz, out > 0 ? max : -1e9) + out;
    };
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const { nx, ny, nz, origin, voxel, sd } of fields)
      for (let z = 0, i = 0; z < nz; z++)
        for (let y = 0; y < ny; y++)
          for (let x = 0; x < nx; x++, i++) {
            if (sd[i] >= 0) continue;
            const p = [origin[0] + (x + 0.5) * voxel, origin[1] + (y + 0.5) * voxel, origin[2] + (z + 0.5) * voxel];
            for (let a = 0; a < 3; a++) {
              lo[a] = Math.min(lo[a], p[a]);
              hi[a] = Math.max(hi[a], p[a]);
            }
          }
    const center = lo.map((v, a) => (v + hi[a]) / 2);
    const scale = 0.86 / Math.max(...hi.map((v, a) => (v - lo[a]) / 2));
    const grid = bakeGrid((x, y, z) => {
      const px = x / scale + center[0], py = y / scale + center[1], pz = z / scale + center[2];
      return Math.min(...fields.map((f) => field(f, px, py, pz))) * scale;
    });
    return smoothGrid(solidify(grid, 0.02 * scale, { r: 8e-3 * scale, depth: 0.04 * scale }), 3);
  }
};
function solidify(grid, r, open = null) {
  const N2 = N * N;
  const out = new Uint8Array(grid.length);
  const queue = new Int32Array(grid.length);
  let head = 0, tail = 0;
  const push = (i) => {
    out[i] = 1;
    queue[tail++] = i;
  };
  for (let i = 0; i < grid.length; i++) {
    const x = i % N, y = (i / N | 0) % N, z = i / N2 | 0;
    if ((x === 0 || y === 0 || z === 0 || x === N - 1 || y === N - 1 || z === N - 1) && grid[i] > r) push(i);
  }
  const flood = (limit) => {
    while (head < tail) {
      const c = queue[head++];
      const x = c % N, y = (c / N | 0) % N, z = c / N2 | 0;
      for (const [n, ok] of [[c - 1, x > 0], [c + 1, x < N - 1], [c - N, y > 0], [c + N, y < N - 1], [c - N2, z > 0], [c + N2, z < N - 1]])
        if (ok && !out[n] && grid[n] > limit) push(n);
    }
  };
  flood(r);
  if (open) {
    const depth = new Int32Array(grid.length).fill(-1);
    for (let i = 0; i < tail; i++) depth[queue[i]] = 0;
    head = 0;
    const steps = Math.round(open.depth / CELL);
    while (head < tail) {
      const c = queue[head++];
      if (depth[c] >= steps) continue;
      const x = c % N, y = (c / N | 0) % N, z = c / N2 | 0;
      for (const [n, ok] of [[c - 1, x > 0], [c + 1, x < N - 1], [c - N, y > 0], [c + N, y < N - 1], [c - N2, z > 0], [c + N2, z < N - 1]])
        if (ok && !out[n] && grid[n] > open.r) {
          depth[n] = depth[c] + 1;
          push(n);
        }
    }
  }
  for (let layer = 0; layer < Math.ceil(r / CELL) + 1; layer++) {
    const front = [];
    for (let c = 0; c < grid.length; c++) {
      if (out[c] || grid[c] <= 0) continue;
      const x = c % N, y = (c / N | 0) % N, z = c / N2 | 0;
      if (x > 0 && out[c - 1] || x < N - 1 && out[c + 1] || y > 0 && out[c - N] || y < N - 1 && out[c + N] || z > 0 && out[c - N2] || z < N - 1 && out[c + N2]) front.push(c);
    }
    for (const c of front) out[c] = 1;
  }
  const solid = new Float32Array(grid.length);
  for (let i = 0; i < grid.length; i++) solid[i] = out[i] ? grid[i] : -Math.abs(grid[i]) - CELL * 0.5;
  return solid;
}
function smoothGrid(grid, passes) {
  const N2 = N * N;
  let a = grid;
  let b = new Float32Array(grid.length);
  for (let p = 0; p < passes; p++)
    for (const st of [1, N, N2]) {
      for (let i = 0; i < a.length; i++) {
        const c = (i / st | 0) % N;
        b[i] = (a[c > 0 ? i - st : i] + a[i] + a[c < N - 1 ? i + st : i]) / 3;
      }
      [a, b] = [b, a];
    }
  return a;
}
function loadGrid(name) {
  if (!GRID_LOADERS[name]) return Promise.resolve(null);
  gridLoads[name] ??= GRID_LOADERS[name]().then(
    (g) => grids[name] = g,
    (e) => {
      delete gridLoads[name];
      throw e;
    }
  );
  return gridLoads[name];
}
function getGrid(name) {
  return grids[name] ?? null;
}
function evaluateShape(name, x, y, z, edge = 0.03) {
  const fn = SHAPES[name];
  if (fn) return fn(x, y, z, edge);
  if (grids[name]) return sampleGrid(grids[name], x, y, z);
  return Math.hypot(x, y, z) - 0.88;
}
function computeShapeMinY(name, edge = 0.03) {
  let minY = EXTENT;
  const step = 0.035;
  for (let z = -EXTENT; z <= EXTENT; z += step) {
    for (let y = -EXTENT; y <= EXTENT; y += step) {
      if (y >= minY) continue;
      for (let x = -EXTENT; x <= EXTENT; x += step) {
        if (evaluateShape(name, x, y, z, edge) < 0) {
          minY = y;
          break;
        }
      }
    }
  }
  return minY - step * 0.5;
}
var glslVec3s = (list) => `vec3[${list.length}](${list.map((n) => `vec3(${n.map((v) => v.toFixed(7)).join(", ")})`).join(", ")})`;
var sdfGLSL = (
  /* glsl */
  `
uniform sampler3D tShapeSdf;
uniform int shapeId;
uniform float shapeEdge;
const float SDF_INV = ${(0.5 / EXTENT).toFixed(6)};
const float SDF_CELL = ${CELL.toFixed(6)};
const float SDF_BOX = ${(EXTENT - CELL).toFixed(4)};
const vec3 SDF_OCTA[${OCTA.length}] = ${glslVec3s(OCTA)};
const vec3 SDF_DODECA[${DODECA.length}] = ${glslVec3s(DODECA)};
const vec3 SDF_ICOSA[${ICOSA.length}] = ${glslVec3s(ICOSA)};

float sdfRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float sdfRoundCylinder(vec3 p, float radius, float hh, float r) {
  vec2 d = vec2(length(p.xz) - radius + r, abs(p.y) - hh + r);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - r;
}
float shapeSdf(vec3 p) {
  float e = max(shapeEdge, 0.004);
  float k = e * 0.5;
  if (shapeId == ${shapeNames.indexOf("dodecahedron")}) {
    float top = -1e3, sum = 0.0;
    for (int i = 0; i < ${DODECA.length}; i++) top = max(top, abs(dot(p, SDF_DODECA[i])) - 0.76);
    for (int i = 0; i < ${DODECA.length}; i++) sum += exp((abs(dot(p, SDF_DODECA[i])) - 0.76 - top) / k);
    return top + k * log(sum);
  }
  if (shapeId == ${shapeNames.indexOf("sphere")}) return length(p) - 0.88;
  if (shapeId == ${shapeNames.indexOf("cube")}) return sdfRoundBox(p, vec3(0.66), max(e, 0.015));
  if (shapeId == ${shapeNames.indexOf("torus")}) return length(vec2(length(p.xy) - 0.58, p.z)) - 0.34;
  if (shapeId == ${shapeNames.indexOf("cylinder")}) return sdfRoundCylinder(p, 0.58, 0.78, max(e, 0.03));
  if (shapeId == ${shapeNames.indexOf("bottle")}) {
    float a = sdfRoundCylinder(p + vec3(0.0, 0.18, 0.0), 0.56, 0.62, 0.14);
    float b = sdfRoundCylinder(p - vec3(0.0, 0.60, 0.0), 0.24, 0.30, 0.04);
    float h = max(0.26 - abs(a - b), 0.0) / 0.26;
    return min(a, b) - h * h * 0.26 * 0.25;
  }
  if (shapeId == ${shapeNames.indexOf("octahedron")}) {
    float top = -1e3, sum = 0.0;
    for (int i = 0; i < ${OCTA.length}; i++) top = max(top, abs(dot(p, SDF_OCTA[i])) - 0.64);
    for (int i = 0; i < ${OCTA.length}; i++) sum += exp((abs(dot(p, SDF_OCTA[i])) - 0.64 - top) / k);
    return top + k * log(sum);
  }
  if (shapeId == ${shapeNames.indexOf("icosahedron")}) {
    float top = -1e3, sum = 0.0;
    for (int i = 0; i < ${ICOSA.length}; i++) top = max(top, abs(dot(p, SDF_ICOSA[i])) - 0.78);
    for (int i = 0; i < ${ICOSA.length}; i++) sum += exp((abs(dot(p, SDF_ICOSA[i])) - 0.78 - top) / k);
    return top + k * log(sum);
  }
  float beyond = length(max(abs(p) - SDF_BOX, 0.0));
  // Past the grid: its edge value plus the distance to it, so the field stays continuous.
  return textureLod(tShapeSdf, clamp(p, -SDF_BOX, SDF_BOX) * SDF_INV + 0.5, 0.0).r + beyond;
}
vec3 shapeNormal(vec3 p) {
  // Grid shapes: a step of a few cells, since within one cell the interpolated field is nearly flat (facets).
  vec2 e = vec2(shapeId >= ${shapeNames.indexOf("suzanne")} ? SDF_CELL * 2.0 : 0.002, 0.0);
  return normalize(vec3(
    shapeSdf(p + e.xyy) - shapeSdf(p - e.xyy),
    shapeSdf(p + e.yxy) - shapeSdf(p - e.yxy),
    shapeSdf(p + e.yyx) - shapeSdf(p - e.yyx)
  ));
}
`
);

// ../src_cv/cv/28/rd.js
var RD_PRESETS = {
  ribbons: { label: "Wild sheets", F: 0.0545, k: 0.062, steps: 200, iso: 0.22, seedFreq: 6, seedThresh: 0.26, G: 36 },
  coral: { label: "Coral comb", F: 0.0505, k: 0.0616, steps: 200, iso: 0.22, seedFreq: 6, seedThresh: 0.26, G: 36 },
  labyrinth: { label: "Labyrinth", F: 0.039, k: 0.0592, steps: 220, iso: 0.15, seedFreq: 7, seedThresh: 0.3, G: 40 }
};
var DU = 0.84;
var DV = 0.42;
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function blur3D(src, dst, tmpA, tmpB, G, r) {
  const G2 = G * G;
  const inv = 1 / (2 * r + 1);
  const clampI = (i) => i < 0 ? 0 : i >= G ? G - 1 : i;
  for (let z = 0; z < G; z++)
    for (let y = 0; y < G; y++) {
      const row = z * G2 + y * G;
      for (let x = 0; x < G; x++) {
        let s = 0;
        for (let d = -r; d <= r; d++) s += src[row + clampI(x + d)];
        tmpA[row + x] = s * inv;
      }
    }
  for (let z = 0; z < G; z++)
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++) {
        let s = 0;
        for (let d = -r; d <= r; d++) s += tmpA[z * G2 + clampI(y + d) * G + x];
        tmpB[z * G2 + y * G + x] = s * inv;
      }
  for (let z = 0; z < G; z++)
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++) {
        let s = 0;
        for (let d = -r; d <= r; d++) s += tmpB[clampI(z + d) * G2 + y * G + x];
        dst[z * G2 + y * G + x] = s * inv;
      }
}
function growComb({ shape, edge = 0.03, preset = "labyrinth", seed = 28, F, k, steps, iso, seedFreq, G }) {
  const base = RD_PRESETS[preset] ?? RD_PRESETS.labyrinth;
  F ??= base.F;
  k ??= base.k;
  steps ??= base.steps;
  iso ??= base.iso;
  seedFreq ??= base.seedFreq;
  G ??= base.G;
  const seedThresh = base.seedThresh;
  const G2 = G * G;
  const G3 = G2 * G;
  const voxel = 2 * EXTENT / G;
  let u = new Float32Array(G3).fill(1);
  let v = new Float32Array(G3);
  let un = new Float32Array(G3);
  let vn = new Float32Array(G3);
  const sdf = new Float32Array(G3);
  const mask = new Uint8Array(G3);
  const active = new Int32Array(G3);
  let count = 0;
  const rng = mulberry32(seed * 9781 + 1337);
  const ph = Array.from({ length: 6 }, () => rng() * 6.283);
  for (let z = 0, idx = 0; z < G; z++) {
    const wz = -EXTENT + (z + 0.5) * voxel;
    for (let y = 0; y < G; y++) {
      const wy = -EXTENT + (y + 0.5) * voxel;
      for (let x = 0; x < G; x++, idx++) {
        const wx = -EXTENT + (x + 0.5) * voxel;
        const d = evaluateShape(shape, wx, wy, wz, edge);
        sdf[idx] = d;
        const inside = d <= voxel * 1.5 && x > 0 && x < G - 1 && y > 0 && y < G - 1 && z > 0 && z < G - 1;
        mask[idx] = inside ? 1 : 0;
        if (!inside) continue;
        active[count++] = idx;
        const ax = wx * seedFreq + ph[0];
        const ay = wy * seedFreq + ph[1];
        const az = wz * seedFreq + ph[2];
        const gyroid = Math.sin(ax) * Math.cos(ay) + Math.sin(ay) * Math.cos(az) + Math.sin(az) * Math.cos(ax);
        const h2 = Math.sin(wx * seedFreq * 1.7 + ph[3]) * Math.sin(wy * seedFreq * 1.5 + ph[4]) + Math.cos(wz * seedFreq * 1.6 + ph[5]) * 0.5;
        if (gyroid * 0.65 + h2 * 0.35 > seedThresh) {
          u[idx] = 0.5 + (rng() - 0.5) * 0.08;
          v[idx] = 0.25 + (rng() - 0.5) * 0.06;
        }
      }
    }
  }
  const Fk = F + k;
  for (let it = 0; it < steps; it++) {
    for (let i = 0; i < count; i++) {
      const idx = active[i];
      const uc = u[idx];
      const vc = v[idx];
      const n0 = idx - 1, n1 = idx + 1, n2 = idx - G, n3 = idx + G, n4 = idx - G2, n5 = idx + G2;
      const lapU = ((mask[n0] ? u[n0] : uc) + (mask[n1] ? u[n1] : uc) + (mask[n2] ? u[n2] : uc) + (mask[n3] ? u[n3] : uc) + (mask[n4] ? u[n4] : uc) + (mask[n5] ? u[n5] : uc)) / 6 - uc;
      const lapV = ((mask[n0] ? v[n0] : vc) + (mask[n1] ? v[n1] : vc) + (mask[n2] ? v[n2] : vc) + (mask[n3] ? v[n3] : vc) + (mask[n4] ? v[n4] : vc) + (mask[n5] ? v[n5] : vc)) / 6 - vc;
      const uvv = uc * vc * vc;
      const nu = uc + DU * lapU - uvv + F * (1 - uc);
      const nv = vc + DV * lapV + uvv - Fk * vc;
      un[idx] = nu < 0 ? 0 : nu > 1 ? 1 : nu;
      vn[idx] = nv < 0 ? 0 : nv > 1 ? 1 : nv;
    }
    [u, un] = [un, u];
    [v, vn] = [vn, v];
  }
  const tmpA = new Float32Array(G3);
  const tmpB = new Float32Array(G3);
  const raw = new Float32Array(G3);
  for (let i = 0; i < G3; i++) raw[i] = mask[i] ? v[i] : 0;
  const smooth = new Float32Array(G3);
  blur3D(raw, smooth, tmpA, tmpB, G, 1);
  const macro = new Float32Array(G3);
  blur3D(smooth, macro, tmpA, tmpB, G, 2);
  const thick = new Float32Array(G3);
  blur3D(macro, thick, tmpA, tmpB, G, 2);
  const data = new Uint8Array(G3 * 4);
  const c01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
  for (let z = 0, i = 0; z < G; z++)
    for (let y = 0; y < G; y++) {
      const grav = 1 - y / (G - 1) * 0.3;
      for (let x = 0; x < G; x++, i++) {
        const o = i * 4;
        data[o] = c01(0.5 + (smooth[i] - iso) * 2.8) * 255;
        data[o + 1] = c01(thick[i] * 2.8) * 255;
        data[o + 2] = c01((thick[i] * 1.38 + smooth[i] * 0.64) * grav) * 255;
        data[o + 3] = c01(1 - Math.max(-sdf[i], 0) / 0.24) * 255;
      }
    }
  return { G, smooth, data, iso };
}

// ../src_cv/cv/28/surfaceNets.js
var CUBE_EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7]
];
var CORNER_OFFSETS = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 1]
];
function extractSurfaceNets(evalFn, gradFn, res, extent) {
  const N2 = res;
  const N22 = N2 * N2;
  const N3 = N2 * N2 * N2;
  const step = 2 * extent / (N2 - 1);
  const field = new Float32Array(N3);
  for (let z = 0, idx = 0; z < N2; z++) {
    const wz = -extent + z * step;
    for (let y = 0; y < N2; y++) {
      const wy = -extent + y * step;
      for (let x = 0; x < N2; x++, idx++) {
        field[idx] = evalFn(-extent + x * step, wy, wz);
      }
    }
  }
  const cellVert = new Int32Array(N3);
  cellVert.fill(-1);
  const posList = [];
  const normList = [];
  const vals = new Float32Array(8);
  const gOut = [0, 0, 0];
  for (let z = 0; z < N2 - 1; z++) {
    const zOff = z * N22;
    for (let y = 0; y < N2 - 1; y++) {
      const yOff = zOff + y * N2;
      for (let x = 0; x < N2 - 1; x++) {
        const o = yOff + x;
        vals[0] = field[o];
        vals[1] = field[o + 1];
        vals[2] = field[o + N2];
        vals[3] = field[o + N2 + 1];
        vals[4] = field[o + N22];
        vals[5] = field[o + N22 + 1];
        vals[6] = field[o + N22 + N2];
        vals[7] = field[o + N22 + N2 + 1];
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          if (vals[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let crossings = 0;
        for (let e = 0; e < 12; e++) {
          const a = CUBE_EDGES[e][0];
          const b = CUBE_EDGES[e][1];
          const va = vals[a];
          const vb = vals[b];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          const ca = CORNER_OFFSETS[a];
          const cb = CORNER_OFFSETS[b];
          sx += ca[0] + (cb[0] - ca[0]) * t;
          sy += ca[1] + (cb[1] - ca[1]) * t;
          sz += ca[2] + (cb[2] - ca[2]) * t;
          crossings++;
        }
        if (crossings === 0) continue;
        const invC = 1 / crossings;
        let px = -extent + (x + sx * invC) * step;
        let py = -extent + (y + sy * invC) * step;
        let pz = -extent + (z + sz * invC) * step;
        gradFn(px, py, pz, gOut);
        const d = evalFn(px, py, pz);
        const g2 = gOut[0] * gOut[0] + gOut[1] * gOut[1] + gOut[2] * gOut[2];
        if (g2 > 1e-8) {
          const s = Math.max(-step * 0.5, Math.min(step * 0.5, d / Math.sqrt(g2))) / Math.sqrt(g2);
          px -= gOut[0] * s;
          py -= gOut[1] * s;
          pz -= gOut[2] * s;
        }
        gradFn(px, py, pz, gOut);
        const gl = Math.hypot(gOut[0], gOut[1], gOut[2]) || 1;
        gOut[0] /= gl;
        gOut[1] /= gl;
        gOut[2] /= gl;
        cellVert[o] = posList.length / 3 | 0;
        posList.push(px, py, pz);
        normList.push(gOut[0], gOut[1], gOut[2]);
      }
    }
  }
  const indices = [];
  const emitQuad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) {
      indices.push(a, c, b, a, d, c);
    } else {
      indices.push(a, b, c, a, c, d);
    }
  };
  for (let z = 1; z < N2 - 1; z++) {
    for (let y = 1; y < N2 - 1; y++) {
      for (let x = 1; x < N2 - 1; x++) {
        const o = x + y * N2 + z * N22;
        const v0 = field[o];
        const neg0 = v0 < 0;
        if (x < N2 - 1 && field[o + 1] < 0 !== neg0) {
          emitQuad(
            cellVert[o - N2 - N22],
            cellVert[o - N22],
            cellVert[o],
            cellVert[o - N2],
            !neg0
          );
        }
        if (y < N2 - 1 && field[o + N2] < 0 !== neg0) {
          emitQuad(
            cellVert[o - 1 - N22],
            cellVert[o - 1],
            cellVert[o],
            cellVert[o - N22],
            !neg0
          );
        }
        if (z < N2 - 1 && field[o + N22] < 0 !== neg0) {
          emitQuad(
            cellVert[o - 1 - N2],
            cellVert[o - N2],
            cellVert[o],
            cellVert[o - 1],
            !neg0
          );
        }
      }
    }
  }
  const vertexCount = posList.length / 3;
  const index = vertexCount > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  return { position: new Float32Array(posList), normal: new Float32Array(normList), index };
}

// ../src_cv/cv/28/voronoiSites.js
function relaxSites({ macroSdf, macroGrad, cellScale, seed = 28, candidates }) {
  const rng = mulberry32(seed * 48611 + 7919);
  const spacing = 0.94 / cellScale;
  const M = Math.min(96, Math.max(24, Math.round(2 * EXTENT / (spacing * 0.62))));
  const cellW = 2 * EXTENT / M;
  const M2 = M * M;
  const M3 = M * M * M;
  const lim = EXTENT - cellW * 0.5;
  const toCell = (v) => Math.min(M - 1, Math.max(0, (v + EXTENT) / cellW | 0));
  const gOut = [0, 0, 0];
  const cand = Array.from(candidates);
  const nCand = cand.length / 3 | 0;
  for (let i = nCand - 1; i > 0; i--) {
    const j = rng() * (i + 1) | 0;
    const i3 = i * 3;
    const j3 = j * 3;
    let t = cand[i3];
    cand[i3] = cand[j3];
    cand[j3] = t;
    t = cand[i3 + 1];
    cand[i3 + 1] = cand[j3 + 1];
    cand[j3 + 1] = t;
    t = cand[i3 + 2];
    cand[i3 + 2] = cand[j3 + 2];
    cand[j3 + 2] = t;
  }
  const head = new Int32Array(M3);
  head.fill(-1);
  const sx = [];
  const sy = [];
  const sz = [];
  const nextInit = [];
  const minInit2 = spacing * 0.8 * (spacing * 0.8);
  for (let i = 0; i < nCand; i++) {
    const px = cand[i * 3];
    const py = cand[i * 3 + 1];
    const pz = cand[i * 3 + 2];
    const cx = toCell(px);
    const cy = toCell(py);
    const cz = toCell(pz);
    let ok = true;
    for (let dz = -1; dz <= 1 && ok; dz++) {
      const nz = cz + dz;
      if (nz < 0 || nz >= M) continue;
      for (let dy = -1; dy <= 1 && ok; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= M) continue;
        for (let dx = -1; dx <= 1 && ok; dx++) {
          const nx = cx + dx;
          if (nx < 0 || nx >= M) continue;
          for (let j = head[nx + ny * M + nz * M2]; j !== -1; j = nextInit[j]) {
            const ex = px - sx[j];
            const ey = py - sy[j];
            const ez = pz - sz[j];
            if (ex * ex + ey * ey + ez * ez < minInit2) {
              ok = false;
              break;
            }
          }
        }
      }
    }
    if (!ok) continue;
    const id = sx.length;
    sx.push(px);
    sy.push(py);
    sz.push(pz);
    const cIdx = cx + cy * M + cz * M2;
    nextInit.push(head[cIdx]);
    head[cIdx] = id;
  }
  const count = sx.length;
  const nxArr = new Float32Array(count);
  const nyArr = new Float32Array(count);
  const nzArr = new Float32Array(count);
  const vx = new Float32Array(count);
  const vy = new Float32Array(count);
  const vz = new Float32Array(count);
  const fx = new Float32Array(count);
  const fy = new Float32Array(count);
  const fz = new Float32Array(count);
  const nextArr = new Int32Array(count);
  const rCut = spacing * 1.85;
  const rCut2 = rCut * rCut;
  const invSpacing = 1 / spacing;
  const hRad = Math.min(3, Math.ceil(rCut / cellW));
  const totalIters = 40;
  for (let iter = 0; iter < totalIters; iter++) {
    if (iter % 6 === 0) {
      for (let i = 0; i < count; i++) {
        macroGrad(sx[i], sy[i], sz[i], gOut);
        nxArr[i] = gOut[0];
        nyArr[i] = gOut[1];
        nzArr[i] = gOut[2];
      }
    }
    head.fill(-1);
    for (let i = 0; i < count; i++) {
      const cIdx = toCell(sx[i]) + toCell(sy[i]) * M + toCell(sz[i]) * M2;
      nextArr[i] = head[cIdx];
      head[cIdx] = i;
    }
    fx.fill(0);
    fy.fill(0);
    fz.fill(0);
    for (let i = 0; i < count; i++) {
      const px = sx[i];
      const py = sy[i];
      const pz = sz[i];
      const cx = toCell(px);
      const cy = toCell(py);
      const cz = toCell(pz);
      for (let dz = -hRad; dz <= hRad; dz++) {
        const nz = cz + dz;
        if (nz < 0 || nz >= M) continue;
        for (let dy = -hRad; dy <= hRad; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= M) continue;
          for (let dx = -hRad; dx <= hRad; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= M) continue;
            for (let j = head[nx + ny * M + nz * M2]; j !== -1; j = nextArr[j]) {
              if (j <= i) continue;
              const rx = px - sx[j];
              const ry = py - sy[j];
              const rz = pz - sz[j];
              const d2 = rx * rx + ry * ry + rz * rz;
              if (d2 > 1e-8 && d2 < rCut2) {
                const dist = Math.sqrt(d2);
                const dn = Math.max(dist * invSpacing, 0.35);
                const dn2 = dn * dn;
                const u = 1 - dist / rCut;
                const mag = u * u / (dn2 * dn2 * dn * dist + 1e-5);
                const dfx = rx * mag;
                const dfy = ry * mag;
                const dfz = rz * mag;
                fx[i] += dfx;
                fy[i] += dfy;
                fz[i] += dfz;
                fx[j] -= dfx;
                fy[j] -= dfy;
                fz[j] -= dfz;
              }
            }
          }
        }
      }
    }
    const tNorm = iter / (totalIters - 1);
    const maxMove = spacing * (0.22 * (1 - 0.78 * tNorm));
    const gain = spacing * 0.28 * (1 - 0.62 * tNorm);
    const drag = iter < 26 ? 0.68 : 0.42;
    for (let i = 0; i < count; i++) {
      const nx = nxArr[i];
      const ny = nyArr[i];
      const nz = nzArr[i];
      const fn = fx[i] * nx + fy[i] * ny + fz[i] * nz;
      const tx = fx[i] - fn * nx;
      const ty = fy[i] - fn * ny;
      const tz = fz[i] - fn * nz;
      let nvx = vx[i] * drag + tx * gain;
      let nvy = vy[i] * drag + ty * gain;
      let nvz = vz[i] * drag + tz * gain;
      const vn = nvx * nx + nvy * ny + nvz * nz;
      nvx -= vn * nx;
      nvy -= vn * ny;
      nvz -= vn * nz;
      const vl = Math.hypot(nvx, nvy, nvz);
      if (vl > maxMove) {
        const s = maxMove / vl;
        nvx *= s;
        nvy *= s;
        nvz *= s;
      }
      vx[i] = nvx;
      vy[i] = nvy;
      vz[i] = nvz;
      let px = sx[i] + nvx;
      let py = sy[i] + nvy;
      let pz = sz[i] + nvz;
      const d = macroSdf(px, py, pz);
      px -= nx * d;
      py -= ny * d;
      pz -= nz * d;
      sx[i] = Math.min(lim, Math.max(-lim, px));
      sy[i] = Math.min(lim, Math.max(-lim, py));
      sz[i] = Math.min(lim, Math.max(-lim, pz));
    }
  }
  const data = new Uint8Array(M3 * 4);
  for (let i = 0; i < count; i++) {
    const cx = toCell(sx[i]);
    const cy = toCell(sy[i]);
    const cz = toCell(sz[i]);
    const o = (cx + cy * M + cz * M2) * 4;
    if (data[o + 3] !== 0) continue;
    data[o] = Math.min(1, Math.max(0, (sx[i] + EXTENT) / cellW - cx)) * 255;
    data[o + 1] = Math.min(1, Math.max(0, (sy[i] + EXTENT) / cellW - cy)) * 255;
    data[o + 2] = Math.min(1, Math.max(0, (sz[i] + EXTENT) / cellW - cz)) * 255;
    data[o + 3] = 1 + (rng() * 254 | 0);
  }
  return { data, M, cellW, spacing };
}

// ../src_cv/cv/28/build.worker.js
function smax(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}
function loosePieces(solid, L) {
  const L2 = L * L;
  const label = new Int32Array(solid.length);
  const stack = new Int32Array(solid.length);
  const sizes = [0];
  for (let i = 0; i < solid.length; i++) {
    if (!solid[i] || label[i]) continue;
    const id = sizes.length;
    let top = 0, size = 0;
    stack[top++] = i;
    label[i] = id;
    while (top) {
      const c = stack[--top];
      size++;
      const x = c % L, y = (c / L | 0) % L, z = c / L2 | 0;
      if (x > 0 && solid[c - 1] && !label[c - 1]) {
        label[c - 1] = id;
        stack[top++] = c - 1;
      }
      if (x < L - 1 && solid[c + 1] && !label[c + 1]) {
        label[c + 1] = id;
        stack[top++] = c + 1;
      }
      if (y > 0 && solid[c - L] && !label[c - L]) {
        label[c - L] = id;
        stack[top++] = c - L;
      }
      if (y < L - 1 && solid[c + L] && !label[c + L]) {
        label[c + L] = id;
        stack[top++] = c + L;
      }
      if (z > 0 && solid[c - L2] && !label[c - L2]) {
        label[c - L2] = id;
        stack[top++] = c - L2;
      }
      if (z < L - 1 && solid[c + L2] && !label[c + L2]) {
        label[c + L2] = id;
        stack[top++] = c + L2;
      }
    }
    sizes.push(size);
  }
  let best = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[best]) best = i;
  const out = new Float32Array(solid.length);
  for (let i = 0; i < solid.length; i++) {
    if (!label[i] || label[i] === best) continue;
    out[i] = 1;
  }
  const grown = new Float32Array(out);
  for (let i = 0; i < out.length; i++) {
    if (!out[i]) continue;
    const x = i % L, y = (i / L | 0) % L, z = i / L2 | 0;
    for (const [n, ok] of [[i - 1, x > 0], [i + 1, x < L - 1], [i - L, y > 0], [i + L, y < L - 1], [i - L2, z > 0], [i + L2, z < L - 1]])
      if (ok && label[n] !== best) grown[n] = 1;
  }
  return grown;
}
function blur(src, G, r) {
  const out = new Float32Array(src);
  const tmp = new Float32Array(src.length);
  const strides = [1, G, G * G];
  for (const st of strides) {
    tmp.set(out);
    for (let i = 0; i < src.length; i++) {
      const c = (i / st | 0) % G;
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) {
        const cc = c + d;
        if (cc < 0 || cc >= G) continue;
        s += tmp[i + d * st];
        n++;
      }
      out[i] = s / n;
    }
  }
  return out;
}
var perShape = {};
function shapeParts(shape, edge) {
  if (perShape[shape]) return perShape[shape];
  const caseSdf = (x, y, z) => evaluateShape(shape, x, y, z, edge) - 0.016;
  const caseGrad = (x, y, z, out) => {
    const h = 0.01;
    out[0] = (caseSdf(x + h, y, z) - caseSdf(x - h, y, z)) / (2 * h);
    out[1] = (caseSdf(x, y + h, z) - caseSdf(x, y - h, z)) / (2 * h);
    out[2] = (caseSdf(x, y, z + h) - caseSdf(x, y, z - h)) / (2 * h);
  };
  return perShape[shape] = { bottom: computeShapeMinY(shape, edge), caseMesh: extractSurfaceNets(caseSdf, caseGrad, 44, EXTENT) };
}
function build({ shape, edge = 0.03, preset, seed, cellScale, thickness = 0.12, openings = 0.5, meshRes = 80 }) {
  const comb = growComb({ shape, edge, preset, seed });
  const { smooth, G } = comb;
  const parts = shapeParts(shape, edge);
  const inv = G / (2 * EXTENT);
  const sampleV = (x, y, z) => {
    const fx = Math.min(G - 1.001, Math.max(0, (x + EXTENT) * inv - 0.5));
    const fy = Math.min(G - 1.001, Math.max(0, (y + EXTENT) * inv - 0.5));
    const fz = Math.min(G - 1.001, Math.max(0, (z + EXTENT) * inv - 0.5));
    const ix = fx | 0, iy = fy | 0, iz = fz | 0;
    const tx = fx - ix, ty = fy - iy, tz = fz - iz;
    const o = ix + G * (iy + G * iz);
    const G2 = G * G;
    const a = smooth[o] + (smooth[o + 1] - smooth[o]) * tx;
    const b = smooth[o + G] + (smooth[o + G + 1] - smooth[o + G]) * tx;
    const c = smooth[o + G2] + (smooth[o + G2 + 1] - smooth[o + G2]) * tx;
    const d = smooth[o + G2 + G] + (smooth[o + G2 + G + 1] - smooth[o + G2 + G]) * tx;
    const ab = a + (b - a) * ty;
    const cd = c + (d - c) * ty;
    return ab + (cd - ab) * tz;
  };
  let slope = 0;
  let n = 0;
  const voxel = 2 * EXTENT / G;
  for (let z = 1; z < G - 1; z++)
    for (let y = 1; y < G - 1; y++)
      for (let x = 1; x < G - 1; x++) {
        const i = x + G * (y + G * z);
        if (Math.abs(smooth[i] - comb.iso) > 0.03) continue;
        const gx = smooth[i + 1] - smooth[i - 1];
        const gy = smooth[i + G] - smooth[i - G];
        const gz = smooth[i + G * G] - smooth[i - G * G];
        slope += Math.hypot(gx, gy, gz) / (2 * voxel);
        n++;
      }
  const S = n ? n / slope : 0.3;
  const rng = mulberry32(seed * 7717 + 31);
  const hp = [rng() * 6.283, rng() * 6.283, rng() * 6.283];
  const hf = 4.2;
  const holeT = 1.45 - openings * 1;
  const holeField = (x, y, z) => {
    const ax = x * hf + hp[0], ay = y * hf + hp[1], az = z * hf + hp[2];
    return Math.sin(ax) * Math.cos(ay) + Math.sin(ay) * Math.cos(az) + Math.sin(az) * Math.cos(ax);
  };
  const sheet = (x, y, z) => smax(Math.abs(comb.iso - sampleV(x, y, z)) * S - thickness * 0.5, (holeField(x, y, z) - holeT) / (hf * 1.2), 0.04);
  const tp = [rng() * 6.283, rng() * 6.283, rng() * 6.283];
  const tf = 2.6;
  const { bottom } = parts;
  const recess = (x, y, z) => {
    const b = Math.min(1, Math.max(0, (y - bottom - 0.06) / 0.22));
    const ax = x * tf + tp[0], ay = y * tf + tp[1], az = z * tf + tp[2];
    const g = Math.sin(ax) * Math.cos(ay) + Math.sin(ay) * Math.cos(az) + Math.sin(az) * Math.cos(ax);
    const t = Math.min(1, Math.max(0, (g + 0.1) / 0.6));
    return 0.16 * t * t * (3 - 2 * t) * b * b * (3 - 2 * b);
  };
  const combSdf = (x, y, z) => {
    const ds = evaluateShape(shape, x, y, z, edge);
    return smax(ds, smax(sheet(x, y, z), ds + recess(x, y, z), 0.07), 0.012);
  };
  const L = 56;
  const lStep = 2 * EXTENT / (L - 1);
  const solid = new Uint8Array(L * L * L);
  for (let z = 0, i = 0; z < L; z++)
    for (let y = 0; y < L; y++)
      for (let x = 0; x < L; x++, i++) solid[i] = combSdf(-EXTENT + x * lStep, -EXTENT + y * lStep, -EXTENT + z * lStep) < 0 ? 1 : 0;
  const removed = loosePieces(solid, L);
  const sampleRemoved = (x, y, z) => {
    const fx = Math.min(L - 1.001, Math.max(0, (x + EXTENT) / lStep));
    const fy = Math.min(L - 1.001, Math.max(0, (y + EXTENT) / lStep));
    const fz = Math.min(L - 1.001, Math.max(0, (z + EXTENT) / lStep));
    const ix = fx | 0, iy = fy | 0, iz = fz | 0;
    const tx = fx - ix, ty = fy - iy, tz = fz - iz;
    const o = ix + L * (iy + L * iz);
    const L2 = L * L;
    const a = removed[o] + (removed[o + 1] - removed[o]) * tx;
    const b = removed[o + L] + (removed[o + L + 1] - removed[o + L]) * tx;
    const c = removed[o + L2] + (removed[o + L2 + 1] - removed[o + L2]) * tx;
    const d = removed[o + L2 + L] + (removed[o + L2 + L + 1] - removed[o + L2 + L]) * tx;
    const ab = a + (b - a) * ty;
    return ab + (c + (d - c) * ty - ab) * tz;
  };
  const macroSdf = (x, y, z) => combSdf(x, y, z) + sampleRemoved(x, y, z) * 0.3;
  const e = 0.012;
  const gradRaw = (x, y, z, out) => {
    out[0] = (macroSdf(x + e, y, z) - macroSdf(x - e, y, z)) / (2 * e);
    out[1] = (macroSdf(x, y + e, z) - macroSdf(x, y - e, z)) / (2 * e);
    out[2] = (macroSdf(x, y, z + e) - macroSdf(x, y, z - e)) / (2 * e);
  };
  const gradUnit = (x, y, z, out) => {
    gradRaw(x, y, z, out);
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
  };
  const mesh = extractSurfaceNets(macroSdf, gradRaw, meshRes, EXTENT);
  const sites = relaxSites({ macroSdf, macroGrad: gradUnit, cellScale, seed, candidates: mesh.position });
  const vol = comb.data;
  const cover = new Float32Array(G * G * G);
  for (let z = 0, i = 0; z < G; z++)
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++, i++) {
        const d = macroSdf(-EXTENT + (x + 0.5) * voxel, -EXTENT + (y + 0.5) * voxel, -EXTENT + (z + 0.5) * voxel);
        vol[i * 4] = Math.min(1, Math.max(0, 0.5 - d * 4)) * 255;
        cover[i] = d < 0 ? 1 : Math.max(0, 1 - d / voxel);
      }
  const blurred = blur(cover, G, 3);
  for (let i = 0; i < cover.length; i++) vol[i * 4 + 1] = Math.min(1, blurred[i] * 1.6) * 255;
  const { position, normal, index } = parts.caseMesh;
  return { G, volume: comb.data, mesh, caseMesh: { position: position.slice(), normal: normal.slice(), index: index.slice() }, sites, minY: bottom };
}
var latest = 0;
self.onmessage = async ({ data }) => {
  latest = data.id;
  await new Promise((resolve) => setTimeout(resolve, 0));
  if (data.id !== latest) return;
  try {
    await loadGrid(data.shape);
    const r = build(data);
    const grid = getGrid(data.shape)?.slice() ?? null;
    self.postMessage({ id: data.id, key: data.key, shape: data.shape, ...r, grid }, [r.volume.buffer, r.mesh.position.buffer, r.mesh.normal.buffer, r.mesh.index.buffer, r.sites.data.buffer, r.caseMesh.position.buffer, r.caseMesh.normal.buffer, r.caseMesh.index.buffer, ...grid ? [grid.buffer] : []]);
  } catch (err) {
    self.postMessage({ id: data.id, key: data.key, error: String(err?.stack ?? err) });
  }
};
