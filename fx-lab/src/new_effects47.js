/* =====================================================================
   v28d — Shatter (Codevember 2026 #2) — MIT © 2026 Jaume Sanchez Elias.
   fruit.js (the tearing), shapes.js, subjects.js and materials.js are the upstream code, run on CV3 + CVK.
   ===================================================================== */
const SHATTER_FRUIT=(()=>{
const { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } = CV3;
const { mergeVertices } = CV3;

// ---------------------------------------------------------------- random, noise

function mulberry32(a) {
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Value noise in [-1, 1].
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const s = (t) => t * t * (3 - 2 * t);
  const ux = s(fx), uy = s(fy), uz = s(fz);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz);
  return (
    l(
      l(l(c(0, 0, 0), c(1, 0, 0), ux), l(c(0, 1, 0), c(1, 1, 0), ux), uy),
      l(l(c(0, 0, 1), c(1, 0, 1), ux), l(c(0, 1, 1), c(1, 1, 1), ux), uy),
      uz,
    ) * 2 - 1
  );
}

function randomDirection(rand, out = new Vector3()) {
  const z = rand() * 2 - 1;
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return out.set(Math.cos(a) * r, Math.sin(a) * r, z);
}

// ---------------------------------------------------------------- peel

// A surface torn into curved shells. Each point belongs to the nearest of `count` centres spread
// over the surface, measured with noise so the tears wander; triangles that straddle a tear are cut
// along it, so the edges are smooth. Each piece is pushed in along the normals for thickness, with
// walls along its torn edge. `shell` runs from 1 on the outside to 0 on the inside.
// `warp` is how much the tears wander; `stretch` < 1 draws pieces out into splinters pointing away
// from `impact`, a point on or near the surface.
function peelPieces(options) {
  const steps = peelSteps(options);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

// peelPieces spread over frames: works for about budget ms, then waits for nextFrame().
async function peelPiecesAsync(options, nextFrame, budget = 6) {
  const steps = peelSteps(options);
  let start = performance.now();
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    if (performance.now() - start > budget) {
      await nextFrame();
      start = performance.now();
    }
  }
}

// peelPieces' work, pausing (yield) between slices.
function* peelSteps({ seed, count, shape, thickness = 0.09, warp: wander = 0.22, stretch = 1, impact = null }) {
  const rand = mulberry32(seed);
  // Centres spread evenly: the farthest of a few random candidates each time.
  const candidates = Array.from({ length: count * 12 }, () => shape.sample(rand));
  const centres = [candidates[0]];
  const nearest = candidates.map((c) => c.distanceToSquared(centres[0]));
  while (centres.length < count) {
    let best = 0;
    for (let i = 1; i < candidates.length; i++) if (nearest[i] > nearest[best]) best = i;
    centres.push(candidates[best]);
    for (let i = 0; i < candidates.length; i++) nearest[i] = Math.min(nearest[i], candidates[i].distanceToSquared(candidates[best]));
    yield;
  }
  const warped = new Vector3();
  const warp = (p) => {
    const w = wander;
    return warped.set(
      p.x + noise3(p.x * 4 + 11, p.y * 4, p.z * 4) * w,
      p.y + noise3(p.x * 4, p.y * 4 + 23, p.z * 4) * w,
      p.z + noise3(p.x * 4, p.y * 4, p.z * 4 + 37) * w,
    );
  };
  // Distance with the part along each centre's way out from the impact shrunk, so cells run long that way.
  const outward = centres.map((c) => (impact ? c.clone().sub(impact).normalize() : null));
  const squeeze = 1 - stretch * stretch;
  const _d = new Vector3();
  const distance = (q, k) => {
    _d.subVectors(q, centres[k]);
    const d2 = _d.lengthSq();
    if (!impact) return d2;
    const along = _d.dot(outward[k]);
    return d2 - squeeze * along * along;
  };
  const score = (p, k) => -distance(warp(p), k);
  const owner = (p) => {
    const q = warp(p);
    let best = 0, bd = Infinity;
    for (let k = 0; k < centres.length; k++) {
      const d = distance(q, k);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best;
  };
  const key = (v) => `${Math.round(v.p.x * 1e5)},${Math.round(v.p.y * 1e5)},${Math.round(v.p.z * 1e5)}`;
  // Where the tear between pieces a and b crosses an edge, computed the same way from either side.
  const crossing = (u, v, a, b) => {
    const [p, q] = key(u) < key(v) ? [u, v] : [v, u];
    const fp = score(p.p, a) - score(p.p, b), fq = score(q.p, a) - score(q.p, b);
    const t = fp / (fp - fq);
    return { p: p.p.clone().lerp(q.p, t), n: p.n.clone().lerp(q.n, t).normalize(), room: p.room + (q.room - p.room) * t };
  };

  const { position, normal, index, room } = shape;
  const vertices = [];
  for (let i = 0; i < position.length; i += 3)
    vertices.push({ p: new Vector3(position[i], position[i + 1], position[i + 2]), n: new Vector3(normal[i], normal[i + 1], normal[i + 2]), room: room[i / 3] });
  const owners = [];
  for (let i = 0; i < vertices.length; i++) {
    owners.push(owner(vertices[i].p));
    if (i % 256 === 255) yield;
  }
  const polygons = centres.map(() => []);
  for (let t = 0; t < index.length; t += 3) {
    if (t % 768 === 765) yield;
    const tri = [vertices[index[t]], vertices[index[t + 1]], vertices[index[t + 2]]];
    const o = [owners[index[t]], owners[index[t + 1]], owners[index[t + 2]]];
    const distinct = [...new Set(o)];
    if (distinct.length === 1) polygons[o[0]].push(tri);
    else if (distinct.length === 2) {
      const [a, b] = distinct;
      const f = tri.map((v) => score(v.p, a) - score(v.p, b));
      for (const [cell, sign] of [[a, 1], [b, -1]]) {
        const poly = [];
        for (let e = 0; e < 3; e++) {
          const u = tri[e], v = tri[(e + 1) % 3];
          const fu = f[e] * sign, fv = f[(e + 1) % 3] * sign;
          if (fu >= 0) poly.push(u);
          if (fu >= 0 !== fv >= 0) poly.push(crossing(u, v, a, b));
        }
        if (poly.length >= 3) polygons[cell].push(poly);
      }
    } else {
      // Three pieces meet: the whole triangle goes to whichever owns its middle.
      polygons[owner(tri[0].p.clone().add(tri[1].p).add(tri[2].p).divideScalar(3))].push(tri);
    }
  }

  const _in = new Vector3();
  const pieces = [];
  for (const polys of polygons) {
    yield;
    pieces.push(peel(polys));
  }
  return pieces.filter(Boolean);

  function peel(polys) {
      if (!polys.length) return null;
      const P = [], N = [], S = [];
      const push = (p, n, sh) => {
        P.push(p.x, p.y, p.z);
        N.push(n.x, n.y, n.z);
        S.push(sh);
      };
      // Thinner where the shape is thin, so the inside never comes out through the far side.
      const inner = (v) => _in.copy(v.p).addScaledVector(v.n, -Math.min(thickness, v.room));
      const edges = new Map();
      const facing = new Vector3();
      for (const poly of polys) {
        for (let i = 1; i < poly.length - 1; i++) {
          const tri = [poly[0], poly[i], poly[i + 1]];
          for (const v of tri) push(v.p, v.n, 1), facing.add(v.n);
          for (const v of [tri[0], tri[2], tri[1]]) push(inner(v), v.n.clone().negate(), 0);
        }
        for (let e = 0; e < poly.length; e++) {
          const a = poly[e], b = poly[(e + 1) % poly.length];
          const ka = key(a), kb = key(b);
          const id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          const seen = edges.get(id);
          if (seen) seen.count++;
          else edges.set(id, { a, b, count: 1 });
        }
      }
      // Walls along the torn edge: edges used by one polygon only, wound to face outwards.
      const tear = [];
      for (const { a: A, b: B, count } of edges.values()) {
        if (count !== 1) continue;
        tear.push({ p: A.p.clone().add(B.p).multiplyScalar(0.5), n: A.n.clone().add(B.n).normalize() });
        const n = new Vector3().crossVectors(B.p.clone().sub(A.p), A.n.clone().add(B.n)).normalize();
        push(A.p, n, 1);
        push(inner(B), n, 0);
        push(B.p, n, 1);
        push(A.p, n, 1);
        push(inner(A), n, 0);
        push(inner(B), n, 0);
      }
      // Where each vertex was on the whole shape, so patterns run on across the cracks.
      const home = Float32Array.from(P);
      // Centred on the piece, which turns about its middle.
      const centre = new Vector3();
      for (let i = 0; i < P.length; i += 3) centre.x += P[i], centre.y += P[i + 1], centre.z += P[i + 2];
      centre.divideScalar(P.length / 3);
      for (let i = 0; i < P.length; i += 3) P[i] -= centre.x, P[i + 1] -= centre.y, P[i + 2] -= centre.z;
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(P, 3));
      geometry.setAttribute("normal", new Float32BufferAttribute(N, 3));
      geometry.setAttribute("shell", new Float32Attribute(S));
      geometry.setAttribute("home", new Float32BufferAttribute(home, 3));
      geometry.computeBoundingSphere();
      // Flies out along the way it faced, leaning away from the middle.
      const direction = facing.normalize().add(centre.clone().normalize().multiplyScalar(0.5)).normalize();
      return { geometry, centre, direction, tear };
  }
}

function Float32Attribute(values) {
  return new Float32BufferAttribute(values, 1);
}

// ---------------------------------------------------------------- flesh

// A lumpy chunk of flesh: an icosphere pushed about by noise, stretched a little.
function fleshGeometry(seed) {
  const geometry = mergeVertices(new IcosahedronGeometry(1, 4));
  const p = geometry.attributes.position;
  const o = seed * 7.31;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise3(v.x * 1.6 + o, v.y * 1.6, v.z * 1.6) * 0.35 + noise3(v.x * 4 + o, v.y * 4, v.z * 4) * 0.1;
    v.multiplyScalar(1 + n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A juice sac: a spindle, pointed at both ends along z.
function sacGeometry() {
  const geometry = mergeVertices(new IcosahedronGeometry(1, 2));
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const taper = Math.sqrt(Math.max(0, 1 - z * z)) * (1 - 0.4 * Math.abs(z));
    const r = Math.hypot(p.getX(i), p.getY(i)) || 1;
    p.setXYZ(i, (p.getX(i) / r) * taper, (p.getY(i) / r) * taper, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A chip of shell: a thin irregular slab, its top (shell 1) the outer layer and its bottom (0) the inner.
function chipGeometry(seed, sides = 4) {
  const rand = mulberry32(seed);
  const ring = [];
  for (let i = 0; i < sides; i++) {
    const a = ((i + (rand() - 0.5) * 0.6) / sides) * Math.PI * 2;
    const r = 0.6 + 0.5 * rand();
    ring.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const h = 0.12 + 0.1 * rand();
  const P = [], N = [], S = [];
  const tri = (a, b, c, sh) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = new Vector3(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]).normalize();
    for (const [p, s] of [[a, sh[0]], [b, sh[1]], [c, sh[2]]]) {
      P.push(...p);
      N.push(n.x, n.y, n.z);
      S.push(s);
    }
  };
  for (let i = 1; i < sides - 1; i++) {
    tri([...ring[0], h], [...ring[i], h], [...ring[i + 1], h], [1, 1, 1]);
    tri([...ring[0], -h], [...ring[i + 1], -h], [...ring[i], -h], [0, 0, 0]);
  }
  for (let i = 0; i < sides; i++) {
    const a = ring[i], b = ring[(i + 1) % sides];
    tri([...a, h], [...a, -h], [...b, -h], [1, 0, 0]);
    tri([...a, h], [...b, -h], [...b, h], [1, 0, 1]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(P, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(N, 3));
  geometry.setAttribute("shell", new Float32BufferAttribute(S, 1));
  geometry.setAttribute("home", new Float32BufferAttribute(P, 3));
  return geometry;
}

return { peelPieces, peelPiecesAsync, fleshGeometry, sacGeometry, chipGeometry, mulberry32, noise3, randomDirection };
})();
const SHATTER_SHAPES=(()=>{
const { BoxGeometry, BufferAttribute, BufferGeometry, DodecahedronGeometry, IcosahedronGeometry, TorusGeometry, Vector3 } = CV3;
const { mergeVertices } = CV3;

// The objects that burst: evenly tessellated surfaces about the size of a unit sphere, with smooth
// normals. `depth` is how far inside the surface there is room for filling; `thin` marks shapes with
// parts thinner than a shell (Suzanne's ears).

// detail scales the tessellation (1: day 2's).
function sphere(detail = 1) {
  return mergeVertices(new IcosahedronGeometry(1, Math.round(40 * detail)));
}

function torus(detail = 1) {
  return mergeVertices(new TorusGeometry(0.7, 0.32, Math.round(96 * detail), Math.round(200 * detail)).deleteAttribute("uv"));
}

// A subdivided cube pushed onto a rounded box: each point is its nearest point on the inner box
// plus the radius along the way out.
function roundedCube(half = 0.78, radius = 0.26, segments = 56) {
  const geometry = mergeVertices(new BoxGeometry(2, 2, 2, segments, segments, segments).deleteAttribute("uv").deleteAttribute("normal"));
  const p = geometry.attributes.position;
  const v = new Vector3(), c = new Vector3();
  const inner = half - radius;
  const normals = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).multiplyScalar(half);
    c.set(Math.max(-inner, Math.min(inner, v.x)), Math.max(-inner, Math.min(inner, v.y)), Math.max(-inner, Math.min(inner, v.z)));
    v.sub(c).normalize();
    normals.set([v.x, v.y, v.z], i * 3);
    v.multiplyScalar(radius).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  return geometry;
}

// A polyhedron with rounded edges and corners: the p-norm of the distances to its face planes, so
// each point of a fine sphere is pushed out along its ray to where that norm reaches 1.
function smoothPolyhedron(faceNormals, k = 32) {
  const geometry = sphere();
  const p = geometry.attributes.position;
  const normals = new Float32Array(p.count * 3);
  const u = new Vector3(), n = new Vector3();
  let max = 0;
  for (let i = 0; i < p.count; i++) {
    u.fromBufferAttribute(p, i).normalize();
    let sum = 0;
    n.set(0, 0, 0);
    for (const f of faceNormals) {
      const d = Math.max(0, f.dot(u));
      sum += d ** k;
      n.addScaledVector(f, d ** (k - 1));
    }
    u.multiplyScalar(1 / sum ** (1 / k));
    max = Math.max(max, u.length());
    p.setXYZ(i, u.x, u.y, u.z);
    n.normalize();
    normals.set([n.x, n.y, n.z], i * 3);
  }
  geometry.scale(1.05 / max, 1.05 / max, 1.05 / max);
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  return geometry;
}

// The unit vectors to a polyhedron's corners, which are the face normals of its dual.
function corners(geometry) {
  const p = geometry.attributes.position;
  const out = new Map();
  for (let i = 0; i < p.count; i++) {
    const v = new Vector3().fromBufferAttribute(p, i).normalize();
    out.set(v.toArray().map((x) => x.toFixed(4)).join(), v);
  }
  return [...out.values()];
}

const icosahedron = () => smoothPolyhedron(corners(new DodecahedronGeometry(1, 0)));
const dodecahedron = () => smoothPolyhedron(corners(new IcosahedronGeometry(1, 0)));

const SHAPES = {
  sphere: { build: sphere, depth: 0.75, detail: true },
  torus: { build: torus, depth: 0.22, detail: true },
  "rounded cube": { build: roundedCube, depth: 0.55 },
  icosahedron: { build: icosahedron, depth: 0.65 },
  dodecahedron: { build: dodecahedron, depth: 0.7 },
};

const cache = new Map();

// The shape's surface: positions, normals, triangles and an area-weighted sampler. detail (opt-in) scales the sphere's
// and the torus's tessellation; the others ignore it.
async function loadShape(name, { detail = 1 } = {}) {
  const key = detail === 1 ? name : `${name}|${detail}`;
  if (cache.has(key)) return cache.get(key);
  const shape = SHAPES[name];
  const geometry = await (shape.detail ? shape.build(detail) : shape.build());
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const position = geometry.attributes.position.array;
  const normal = geometry.attributes.normal.array;
  const index = geometry.index ? geometry.index.array : Uint32Array.from({ length: position.length / 3 }, (_, i) => i);
  const area = new Float64Array(index.length / 3);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  let total = 0;
  for (let t = 0; t < area.length; t++) {
    a.fromArray(position, index[t * 3] * 3);
    b.fromArray(position, index[t * 3 + 1] * 3).sub(a);
    c.fromArray(position, index[t * 3 + 2] * 3).sub(a);
    total += b.cross(c).length() * 0.5;
    area[t] = total;
  }
  // A random point on the surface and its normal.
  const sample = (rand, p = new Vector3(), n = new Vector3()) => {
    const x = rand() * total;
    let lo = 0, hi = area.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (area[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    let u = rand(), v = rand();
    if (u + v > 1) (u = 1 - u), (v = 1 - v);
    const w = 1 - u - v;
    const [i, j, k] = [index[lo * 3] * 3, index[lo * 3 + 1] * 3, index[lo * 3 + 2] * 3];
    for (let d = 0; d < 3; d++) {
      p.setComponent(d, position[i + d] * w + position[j + d] * u + position[k + d] * v);
      n.setComponent(d, normal[i + d] * w + normal[j + d] * u + normal[k + d] * v);
    }
    n.normalize();
    return p;
  };
  const room = shape.thin ? roomInside(position, normal) : new Float32Array(position.length / 3).fill(1e3);
  const result = { name, geometry, position, normal, index, room, depth: shape.depth, sample };
  cache.set(key, result);
  return result;
}

// How far each vertex can be pushed in along its normal without reaching the far side (thin parts,
// like ears): under half the distance to the nearest vertex facing the other way behind it.
// Distances beyond REACH don't matter, since no shell is that thick.
function roomInside(position, normal, REACH = 0.4) {
  const count = position.length / 3;
  const room = new Float32Array(count).fill(REACH);
  const grid = new Map();
  const cell = (x) => Math.floor(x / REACH);
  for (let i = 0; i < count; i++) {
    const k = `${cell(position[i * 3])},${cell(position[i * 3 + 1])},${cell(position[i * 3 + 2])}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  }
  for (let i = 0; i < count; i++) {
    const px = position[i * 3], py = position[i * 3 + 1], pz = position[i * 3 + 2];
    const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
    const cx = cell(px), cy = cell(py), cz = cell(pz);
    let best = REACH * REACH;
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const list = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
          if (!list) continue;
          for (const j of list) {
            const ex = position[j * 3] - px, ey = position[j * 3 + 1] - py, ez = position[j * 3 + 2] - pz;
            if (ex * nx + ey * ny + ez * nz >= 0) continue;
            if (nx * normal[j * 3] + ny * normal[j * 3 + 1] + nz * normal[j * 3 + 2] > -0.3) continue;
            best = Math.min(best, ex * ex + ey * ey + ez * ez);
          }
        }
    room[i] = Math.sqrt(best) * 0.45;
  }
  return room;
}

// The surface pushed in along its normals, for a core left standing inside the shell.
function offsetGeometry(shape, distance) {
  const p = shape.position.slice();
  for (let i = 0; i < p.length; i++) p[i] -= shape.normal[i] * Math.min(distance, shape.room[Math.floor(i / 3)]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(p, 3));
  geometry.setAttribute("normal", new BufferAttribute(shape.normal.slice(), 3));
  geometry.setIndex(new BufferAttribute(Uint32Array.from(shape.index), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

return { SHAPES, loadShape, offsetGeometry };
})();
const SHATTER_SUBJECTS=(()=>{
// What bursts, and how.
// shell: outer and inner colour and roughness, the outer layer's share of the thickness (a rim along
//   torn edges), a pattern (0 plain, 1 citrus glands, 2 speckle, 3 ripple, 4 plaster/rock, 5 bronze,
//   6 obsidian, 7 thin film), specular, light through
//   the inside.
// fill: chunks from inside, or core: a solid sphere left standing.
// spray: liquid drops and/or two-tone chips of shell, and citrus flecks.
// burst: "radial" (everything out from the middle) or "side" (blown off one side, the rest holding).
//   metal: outer layer metalness; glowColor/glow: heat from within (patterns 4, 6).
// shell.rimColor, rimLight: a cool rim light on the outside (pattern 6).
// shell.film: { index, base, thin, thick }: an interference coating (pattern 7) of that refractive
//   index over a backing of index `base`, its thickness wandering between thin and thick (nm).
// spray.chipStretch, chipThin: chips drawn out into slivers, and thinned; chipSize scales them and
//   bigChips the share of large fast ones (default 1).
// fracture: { warp, stretch }: straighter tears, and pieces drawn out into splinters (stretch < 1)
//   pointing away from the side burst's impact.
// fill/core: glowColor, glow, molten (0 all glowing, 1 crust with glowing cracks), burn (turbulent flame).
// spray.dropGlow: drops as embers ({ glowColor, glow }).
// disabled: kept, but not offered in the panel (or to randomize).
// set: "white" (high key), "grey" (studio gradient), "slate" (dark grey, more bloom) or "dark".
const SUBJECTS = {
  shell: {
    thickness: 0.07,
    pieces: 70,
    burst: "side",
    set: "grey",
    shell: { outer: 0xe9e8e4, inner: 0x1b1b1e, outerRough: 0.55, innerRough: 0.45, rim: 0.35, pattern: 0, specular: 1, through: 0 },
    core: { color: 0x141416, rough: 0.35, specular: 1.2 },
    spray: { drops: 0, chips: 1, flecks: 0 },
  },
  grapefruit: {
    thickness: 0.09,
    pieces: 24,
    burst: "radial",
    set: "white",
    shell: { outer: 0xf59410, inner: 0xf6eadc, outerRough: 0.3, innerRough: 0.85, rim: 0.2, pattern: 1, specular: 1, through: 0.35 },
    fill: { color: 0xe03822, rough: 0.08, through: 1.2, sacs: 1, chunks: 30, lumpy: 1 },
    spray: { drops: 1, dropColor: 0xf0522a, chips: 0, flecks: 1 },
  },
  porcelain: {
    thickness: 0.05,
    pieces: 36,
    burst: "side",
    set: "white",
    shell: { outer: 0x1d3f8f, inner: 0xeee8de, outerRough: 0.06, innerRough: 0.8, rim: 0.12, pattern: 0, specular: 1.6, through: 0 },
    spray: { drops: 0, chips: 1, flecks: 0 },
  },
  egg: {
    thickness: 0.025,
    pieces: 44,
    burst: "radial",
    set: "white",
    shell: { outer: 0xd29a6a, inner: 0xf3efe6, outerRough: 0.65, innerRough: 0.7, rim: 0.5, pattern: 2, specular: 0.8, through: 0.4 },
    fill: { color: 0xf3a20c, rough: 0.06, through: 1, sacs: 0, chunks: 14, lumpy: 0.4 },
    spray: { drops: 1, dropColor: 0xf6b21e, chips: 1, flecks: 0 },
  },
  chocolate: {
    thickness: 0.12,
    pieces: 20,
    burst: "radial",
    set: "white",
    shell: { outer: 0x3b1d0e, inner: 0x5a2f16, outerRough: 0.12, innerRough: 0.7, rim: 0.3, pattern: 3, specular: 1.3, through: 0 },
    fill: { color: 0xc86a14, rough: 0.05, through: 0.8, sacs: 0, chunks: 18, lumpy: 0.6 },
    spray: { drops: 1, dropColor: 0xc86a14, chips: 1, flecks: 0 },
  },
  lava: {
    disabled: true,
    thickness: 0.16,
    pieces: 34,
    burst: "radial",
    set: "slate",
    shell: { outer: 0xe2e1dd, inner: 0x2e2c2c, outerRough: 0.95, innerRough: 0.8, rim: 0.28, pattern: 4, specular: 0.5, through: 0, glowColor: 0xff2804, glow: 6 },
    core: { color: 0x2a1408, rough: 0.6, specular: 1, glowColor: 0xff3a08, glow: 6, molten: 1 },
    fill: { color: 0x3a1a0a, rough: 0.5, through: 0, sacs: 0, chunks: 16, lumpy: 0.7, glowColor: 0xff4a0c, glow: 5, molten: 0.85 },
    spray: { drops: 0.6, dropColor: 0x200800, dropGlow: { glowColor: 0xff6a1c, glow: 24 }, chips: 1, flecks: 0 },
  },
  obsidian: {
    thickness: 0.045,
    pieces: 80,
    burst: "side",
    set: "night",
    fracture: { warp: 0.05, stretch: 0.3 },
    shell: { outer: 0x050506, inner: 0x3a0800, outerRough: 0.04, innerRough: 1, rim: 0.35, pattern: 6, specular: 0.7, through: 0, glowColor: 0xff5a0e, glow: 4, rimColor: 0x2fc8ff, rimLight: 0.35 },
    spray: { drops: 0, chips: 0.8, chipStretch: 2.6, chipThin: 0.3, chipSize: 0.6, bigChips: 0, flecks: 0 },
  },
  bronze: {
    thickness: 0.07,
    pieces: 48,
    burst: "side",
    set: "dark",
    shell: { outer: 0x7a5a34, inner: 0x3f6e5c, outerRough: 0.32, innerRough: 0.8, rim: 0.3, pattern: 5, specular: 1, through: 0, metal: 1 },
    spray: { drops: 0, chips: 1, flecks: 0 },
  },
  iridescent: {
    thickness: 0.05,
    pieces: 60,
    burst: "side",
    set: "dark",
    shell: { outer: 0x000000, inner: 0x1a1a1e, outerRough: 0.06, innerRough: 0.35, rim: 0.3, pattern: 7, specular: 1, through: 0, film: { index: 1.38, base: 2.6, thin: 260, thick: 620 } },
    spray: { drops: 0, chips: 1, chipThin: 0.6, chipSize: 0.8, flecks: 0 },
  },
};

return { SUBJECTS };
})();
const SHATTER_MATS=(()=>{
const { Color, Vector4 } = CV3;
const PipelineMaterial = CVK.Material;

const noiseGLSL = /* glsl */ `
float fHash(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

float fNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(fHash(i), fHash(i + vec3(1, 0, 0)), f.x), mix(fHash(i + vec3(0, 1, 0)), fHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(fHash(i + vec3(0, 0, 1)), fHash(i + vec3(1, 0, 1)), f.x), mix(fHash(i + vec3(0, 1, 1)), fHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

// Distances to the nearest and second nearest cell points.
vec2 fWorley(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++)
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z);
    vec3 c = i + o;
    vec3 d = o + vec3(fHash(c), fHash(c + 17.31), fHash(c + 41.77)) - f;
    float l = dot(d, d);
    if (l < d1) { d2 = d1; d1 = l; }
    else if (l < d2) d2 = l;
  }
  return vec2(sqrt(d1), sqrt(d2));
}

// Screen-space bump from a height field (Mikkelsen).
vec3 fBump(vec3 N, vec3 pos, float h, float scale) {
  vec3 dpdx = dFdx(pos);
  vec3 dpdy = dFdy(pos);
  float dhdx = dFdx(h);
  float dhdy = dFdy(h);
  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - scale * grad);
}
`;

// The shell, for big pieces and chips alike: `shell` runs from 1 outside to 0 inside, so torn edges
// show the outer layer as a rim over the inner one. Patterns: 0 plain, 1 citrus glands, 2 speckle,
// 3 ripple, 4 plaster over rock, 5 bronze over verdigris, 6 obsidian. `glow` lights the inside from within.
function createShellMaterial({ lite = false } = {}) {
  return new PipelineMaterial({
    defines: lite ? { CHIP_LITE: "" } : {},
    roughness: 0.5,
    sheen: 1,
    sheenColor: 0x000000,
    sheenRoughness: 0.6,
    uniforms: {
      outerColor: { value: new Color() },
      innerColor: { value: new Color() },
      outerRough: { value: 0.3 },
      innerRough: { value: 0.8 },
      rim: { value: 0.2 },
      pattern: { value: 0 },
      outerSpecular: { value: 1 },
      through: { value: 0 },
      outerMetal: { value: 0 },
      glowColor: { value: new Color() },
      glow: { value: 0 },
      rimColor: { value: new Color() },
      film: { value: new Vector4(1.38, 2.6, 260, 620) },
    },
    varyings: { vShell: "float", vHome: "vec3" },
    vertexPars: "in float shell;\nin vec3 home;",
    vertexMain: "vShell = shell;\nvHome = home;",
    fragmentPars:
      noiseGLSL +
      `uniform vec3 outerColor;
uniform vec3 innerColor;
uniform float outerRough;
uniform float innerRough;
uniform float rim;
uniform float pattern;
uniform float outerSpecular;
uniform float through;
uniform float outerMetal;
uniform vec3 glowColor;
uniform float glow;
uniform vec3 rimColor;
uniform vec4 film;
// Kept exact on chips too: what varies from chip to chip rather than across one.
float fNoiseExact(vec3 p) { return fNoise(p); }
#ifdef CHIP_LITE
// Chips a few pixels wide: every noise at its mean and no bump, since their detail is smaller than a pixel.
#define fNoise(p) 0.5
#define fWorley(p) vec2(0.45, 0.75)
#define fBump(N, pos, h, scale) (N)
#endif
` + rockMetalGLSL,
    surface: /* glsl */ `
void surface(inout Surface s) {
  vec3 p = vObjectPosition;
  if (pattern > 3.5) {
    rockOrMetal(s, p);
    return;
  }
  float o = smoothstep(1.0 - rim, 1.0 - rim * 0.6, vShell);
  float h = 0.0;
  vec3 outer = outerColor;
  float rough = outerRough;
  if (pattern > 0.5 && pattern < 1.5) {
    // Citrus: oil glands pitting a waxy skin.
    float gland = smoothstep(0.05, 0.55, fWorley(p * 42.0).x);
    outer *= (0.8 + 0.2 * gland) * (0.92 + 0.16 * fNoise(p * 7.0));
    rough += 0.2 * (1.0 - gland);
    h = gland * 0.7;
  } else if (pattern > 1.5 && pattern < 2.5) {
    // Speckle: an eggshell's spots and pores.
    float spot = smoothstep(0.62, 0.75, fNoise(p * 22.0)) * 0.5 + smoothstep(0.7, 0.8, fNoise(p * 60.0)) * 0.3;
    outer *= (1.0 - spot) * (0.94 + 0.12 * fNoise(p * 5.0));
    h = fNoise(p * 120.0) * 0.3;
  } else if (pattern > 2.5) {
    // Ripple: a tempered coating's soft waves.
    h = fNoise(p * 6.0) * 0.6;
  }
  float grain = fNoise(p * 34.0) * 0.6 + fNoise(p * 90.0) * 0.4;
  vec3 inner = innerColor * (0.9 + 0.1 * grain);
  s.albedo = mix(inner, outer, o);
  s.roughness = mix(innerRough, rough, o);
  s.specular = mix(1.0, outerSpecular, o);
  s.sheenColor = vec3(0.1) * (1.0 - o);
  s.transmission = innerColor * through * (1.0 - o);
  h = mix(grain * 0.5, h, o);
  s.normal = fBump(s.normal, vWorldPosition, h * 0.004, 1.0);
}
`,
  });
}

// Patterns 4 to 7, which need more than a tint: faceted glowing rock, metal with a patina, black glass,
// and an interference coating.
const rockMetalGLSL = /* glsl */ `
// CIE 1931 colour matching, as sums of Gaussians (Wyman, Sloan & Shirley 2013).
vec3 cie(float nm) {
  float t1 = (nm - 442.0) * (nm < 442.0 ? 0.0624 : 0.0374);
  float t2 = (nm - 599.8) * (nm < 599.8 ? 0.0264 : 0.0323);
  float t3 = (nm - 501.1) * (nm < 501.1 ? 0.0490 : 0.0382);
  float x = 0.362 * exp(-0.5 * t1 * t1) + 1.056 * exp(-0.5 * t2 * t2) - 0.065 * exp(-0.5 * t3 * t3);
  float u1 = (nm - 568.8) * (nm < 568.8 ? 0.0213 : 0.0247);
  float u2 = (nm - 530.9) * (nm < 530.9 ? 0.0613 : 0.0322);
  float y = 0.821 * exp(-0.5 * u1 * u1) + 0.286 * exp(-0.5 * u2 * u2);
  float v1 = (nm - 437.0) * (nm < 437.0 ? 0.0845 : 0.0278);
  float v2 = (nm - 459.0) * (nm < 459.0 ? 0.0385 : 0.0725);
  float z = 1.217 * exp(-0.5 * v1 * v1) + 0.681 * exp(-0.5 * v2 * v2);
  return vec3(x, y, z);
}

// Reflectance of a film of index n2 and thickness d (nm) on a backing of index n3, seen at cosine
// cos1 from air: the Airy sum of the two reflected waves, for s and p polarisation, per wavelength,
// integrated against the colour matching functions into linear sRGB.
vec3 thinFilm(float cos1, float n2, float n3, float d) {
  float sin1 = sqrt(max(1.0 - cos1 * cos1, 0.0));
  float cos2 = sqrt(max(1.0 - sin1 * sin1 / (n2 * n2), 0.0));
  float cos3 = sqrt(max(1.0 - sin1 * sin1 / (n3 * n3), 0.0));
  float rs12 = (cos1 - n2 * cos2) / (cos1 + n2 * cos2);
  float rp12 = (n2 * cos1 - cos2) / (n2 * cos1 + cos2);
  float rs23 = (n2 * cos2 - n3 * cos3) / (n2 * cos2 + n3 * cos3);
  float rp23 = (n3 * cos2 - n2 * cos3) / (n3 * cos2 + n2 * cos3);
  vec3 xyz = vec3(0.0);
  float white = 0.0;
  for (int i = 0; i < 16; i++) {
    float nm = 400.0 + 20.0 * float(i);
    float c = cos(4.0 * 3.14159265 * n2 * d * cos2 / nm);
    float rs = (rs12 * rs12 + rs23 * rs23 + 2.0 * rs12 * rs23 * c) / (1.0 + rs12 * rs12 * rs23 * rs23 + 2.0 * rs12 * rs23 * c);
    float rp = (rp12 * rp12 + rp23 * rp23 + 2.0 * rp12 * rp23 * c) / (1.0 + rp12 * rp12 * rp23 * rp23 + 2.0 * rp12 * rp23 * c);
    vec3 m = cie(nm);
    xyz += m * 0.5 * (rs + rp);
    white += m.y;
  }
  xyz /= white;
  return max(mat3(3.2406, -0.9689, 0.0557, -1.5372, 1.8758, -0.2040, -0.4986, 0.0415, 1.0570) * xyz, 0.0);
}

// An interference coating over a dark backing: its whole reflectance, colour included, comes from
// thinFilm at this angle, so it rides on the real reflections. Thickness wanders across the shape.
void filmSurface(inout Surface s, float o) {
  vec3 V = normalize(cameraPosition - vWorldPosition);
  float cosV = clamp(dot(s.normal, V), 0.0, 1.0);
  float wander = fNoiseExact(vHome * 1.2 + 2.0) * 0.7 + fNoiseExact(vHome * 3.1) * 0.3;
  float d = mix(film.z, film.w, wander);
  vec3 r = thinFilm(cosV, film.x, film.y, d);
  // The coated face reflects like a metal of that colour (its reflectance already holds the Fresnel
  // rise); the broken edges and the inside are the bare backing.
  s.albedo = mix(innerColor, r, o);
  s.metalness = o;
  s.roughness = mix(innerRough, outerRough, o);
  s.specular = mix(1.0, outerSpecular, o);
}

void rockOrMetal(inout Surface s, vec3 p) {
  float o = smoothstep(1.0 - rim, 1.0 - rim * 0.6, vShell);
  float inside = 1.0 - vShell;
  if (pattern > 6.5) {
    filmSurface(s, o);
  } else if (pattern > 5.5) {
    // Smooth black glass outside, burning inside with hotter streaks, running up the broken edges to
    // the rim. Thin glowing cracks web the outside, and a cool rim light catches its edges.
    vec3 q = p * 3.0 + vec3(fNoise(p * 2.0), fNoise(p * 2.0 + 5.2), fNoise(p * 2.0 + 9.7)) * 1.5;
    float f = fNoise(q) * 0.55 + fNoise(q * 2.3) * 0.3 + fNoise(q * 5.1) * 0.15;
    float hot = smoothstep(0.5, 0.75, f);
    vec3 fire = (glowColor * (0.3 + 2.0 * f * f) + vec3(1.0, 0.6, 0.25) * hot * 1.5) * glow;
    vec3 wp = p + vec3(fNoise(p * 4.0), fNoise(p * 4.0 + 3.3), fNoise(p * 4.0 + 6.1)) * 0.12;
    vec2 w = fWorley(wp * 5.0);
    float line = (1.0 - smoothstep(0.0, 0.04, w.y - w.x)) * smoothstep(0.3, 0.6, fNoise(p * 2.0 + 11.0));
    float wall = step(1e-5, fwidth(vShell));
    vec3 V = normalize(cameraPosition - vWorldPosition);
    float rimLight = pow(1.0 - max(dot(s.normal, V), 0.0), 6.0);
    vec3 white = vec3(1.0, 0.8, 0.5);
    s.albedo = mix(vec3(0.08, 0.01, 0.0), outerColor, o) * (1.0 - line * o);
    s.roughness = mix(1.0, outerRough * (0.8 + 0.4 * fNoise(p * 8.0)), o);
    s.specular = mix(0.0, outerSpecular, o);
    // The light lives in the breaks: walls and crack lines burn hot, the inside faces only smoulder.
    s.emissive = fire * (1.0 - o) * mix(0.25, 1.0, wall) + (glowColor + white) * glow * wall * (1.0 - o) * 0.8;
    s.emissive += ((glowColor + white * line) * glow * line + rimColor * rimLight) * o;
  } else if (pattern < 4.5) {
    // Plaster: a coarse tooth. Rock: big flat facets from cell distances, hot only in thin cracks.
    float tooth = fNoise(p * 45.0) * 0.5 + fNoise(p * 110.0) * 0.3 + fNoise(p * 260.0) * 0.2;
    vec2 w = fWorley(p * 9.0);
    float facet = w.x * 0.7 + fWorley(p * 23.0).x * 0.3;
    float seam = 1.0 - smoothstep(0.0, 0.1, w.y - w.x);
    vec3 plaster = outerColor * (0.86 + 0.14 * tooth);
    vec3 rock = innerColor * (0.7 + 0.6 * fNoise(p * 5.0)) * (1.0 - 0.6 * seam);
    s.albedo = mix(rock, plaster, o);
    s.roughness = mix(innerRough, outerRough, o);
    s.specular = mix(1.0, outerSpecular, o);
    float h = mix(facet * 1.8, tooth * 0.6, o);
    s.normal = fBump(s.normal, vWorldPosition, h * 0.01, 1.0);
    // Thin wandering cracks where two noise layers ridge, hot only near the inside.
    float ridge = 1.0 - abs(2.0 * fNoise(p * 4.0 + fNoise(p * 9.0)) - 1.0);
    float crack = smoothstep(0.88, 0.985, ridge) * (0.5 + 0.5 * seam);
    float deep = pow(inside, 3.0);
    float heat = glow * (1.0 - o) * deep * (crack + 0.025 + 0.04 * fNoise(p * 2.0));
    s.emissive = glowColor * heat;
  } else {
    // Bronze: dark worn metal, brighter where rubbed; inside, rough corroded metal with verdigris patches.
    float mottle = fNoise(p * 6.0) * 0.6 + fNoise(p * 19.0) * 0.4;
    float pits = smoothstep(0.08, 0.3, fWorley(p * 30.0).x);
    vec3 bronze = outerColor * mix(0.45, 1.1, mottle * mottle) * mix(0.55, 1.0, pits);
    float green = fNoise(p * 5.0) * 0.6 + fNoise(p * 14.0) * 0.4;
    float spots = smoothstep(0.45, 0.62, green + 0.25 * (1.0 - o) - 0.15);
    vec3 corroded = outerColor * 0.35 * (0.75 + 0.5 * fNoise(p * 18.0));
    vec3 verdigris = innerColor * (0.65 + 0.5 * fNoise(p * 22.0));
    vec3 inner = mix(corroded, verdigris, spots);
    s.albedo = mix(inner, bronze, o);
    s.metalness = mix(1.0 - spots, outerMetal, o);
    s.roughness = mix(mix(0.6, innerRough, spots), mix(0.28, outerRough + 0.2, mottle * (1.0 - 0.5 * pits)), o);
    float h = mix(green * 1.2 + fWorley(p * 20.0).x * 0.6, pits * 0.3 + mottle * 0.15, o);
    s.normal = fBump(s.normal, vWorldPosition, h * 0.006, 1.0);
  }
}
`;

// Molten rock: dark crust plates with glowing cracks between them, or all glowing (molten 0..1 crust).
// `burn` turns the glow into turbulent flame: deep red with hotter streaks.
const moltenGLSL = /* glsl */ `
uniform vec3 glowColor;
uniform float glow;
uniform float molten;
uniform float burn;
void moltenSurface(inout Surface s, vec3 p) {
  if (glow <= 0.0) return;
  float flame = 1.0, hot = 0.0;
  if (burn > 0.0) {
    vec3 q = p * 3.0 + vec3(fNoise(p * 2.0), fNoise(p * 2.0 + 5.2), fNoise(p * 2.0 + 9.7)) * 1.5;
    float f = fNoise(q) * 0.55 + fNoise(q * 2.3) * 0.3 + fNoise(q * 5.1) * 0.15;
    hot = smoothstep(0.5, 0.75, f) * burn;
    flame = mix(1.0, 0.3 + 2.0 * f * f, burn);
    s.specular *= 1.0 - burn;
    s.roughness = mix(s.roughness, 1.0, burn);
  }
  vec2 w = fWorley(p * 7.0);
  float crack = 1.0 - smoothstep(0.0, 0.1 + 0.08 * fNoise(p * 9.0), w.y - w.x);
  float crust = molten * (1.0 - crack);
  s.albedo = mix(s.albedo, vec3(0.03, 0.025, 0.022), crust);
  s.roughness = mix(s.roughness, 0.85, crust);
  s.transmission *= 1.0 - crust;
  s.normal = fBump(s.normal, vWorldPosition, crust * w.x * 0.01, 1.0);
  s.emissive = (glowColor * flame + vec3(1.0, 0.42, 0.08) * hot * 2.5) * glow * mix(1.0, crack * (0.6 + 0.8 * fNoise(p * 4.0)), molten);
}
`;
const moltenUniforms = () => ({ glowColor: { value: new Color() }, glow: { value: 0 }, molten: { value: 0 }, burn: { value: 0 } });

// What was inside: smooth and glossy, or citrus juice sacs; lit through.
function createFillMaterial() {
  return new PipelineMaterial({
    roughness: 0.2,
    sheen: 1,
    sheenColor: 0x000000,
    sheenRoughness: 0.4,
    uniforms: { fillColor: { value: new Color() }, fillRough: { value: 0.1 }, fillThrough: { value: 1 }, sacs: { value: 0 }, ...moltenUniforms() },
    fragmentPars: noiseGLSL + moltenGLSL + "uniform vec3 fillColor;\nuniform float fillRough;\nuniform float fillThrough;\nuniform float sacs;",
    surface: /* glsl */ `
void surface(inout Surface s) {
  vec3 p = vObjectPosition;
  // Juice sacs run along the chunk's length.
  vec2 w = fWorley(vec3(p.x * 1.6, p.y * 6.0, p.z * 6.0));
  float sac = mix(1.0, smoothstep(0.02, 0.35, w.y - w.x), sacs);
  float glow = fNoise(p * 4.0);
  s.albedo = fillColor * mix(0.6, 1.1, sac) * (0.92 + 0.16 * glow);
  s.roughness = mix(0.35, fillRough, sac);
  s.transmission = fillColor * fillThrough;
  s.sheenColor = vec3(0.14) * sac;
  s.specular = 1.4;
  moltenSurface(s, p);
}
`,
  });
}

// A plain solid, for the core and for liquid drops.
function createPlainMaterial({ roughness = 0.05, specular = 1.6, through = 1 } = {}) {
  return new PipelineMaterial({
    roughness,
    uniforms: { plainColor: { value: new Color() }, plainSpecular: { value: specular }, plainThrough: { value: through }, ...moltenUniforms() },
    fragmentPars: noiseGLSL + moltenGLSL + "uniform vec3 plainColor;\nuniform float plainSpecular;\nuniform float plainThrough;",
    surface: /* glsl */ `
void surface(inout Surface s) {
  s.albedo = plainColor * (0.94 + 0.12 * fNoise(vObjectPosition * 30.0));
  s.transmission = plainColor * plainThrough;
  s.specular = plainSpecular;
  moltenSurface(s, vObjectPosition);
}
`,
  });
}

function applySubject(materials, subject) {
  const sh = materials.shell.uniforms;
  const c = subject.shell;
  sh.outerColor.value.set(c.outer);
  sh.innerColor.value.set(c.inner);
  sh.outerRough.value = c.outerRough;
  sh.innerRough.value = c.innerRough;
  sh.rim.value = c.rim;
  sh.pattern.value = c.pattern;
  sh.outerSpecular.value = c.specular;
  sh.through.value = c.through;
  sh.outerMetal.value = c.metal ?? 0;
  sh.glowColor.value.set(c.glowColor ?? 0);
  sh.glow.value = c.glow ?? 0;
  if (c.film) sh.film.value.set(c.film.index, c.film.base, c.film.thin, c.film.thick);
  sh.rimColor.value.set(c.rimColor ?? 0).multiplyScalar(c.rimLight ?? 0);
  const molten = (m, g) => {
    m.uniforms.glowColor.value.set(g?.glowColor ?? 0);
    m.uniforms.glow.value = g?.glow ?? 0;
    m.uniforms.molten.value = g?.molten ?? 0;
    m.uniforms.burn.value = g?.burn ?? 0;
  };
  molten(materials.fill, subject.fill);
  molten(materials.fleck, subject.fill);
  molten(materials.core, subject.core);
  molten(materials.drop, subject.spray.dropGlow);
  if (subject.fill) {
    for (const m of [materials.fill, materials.fleck]) {
      const f = m.uniforms;
      f.fillColor.value.set(subject.fill.color);
      f.fillRough.value = subject.fill.rough;
      f.fillThrough.value = subject.fill.through;
      f.sacs.value = subject.fill.sacs;
    }
  }
  if (subject.core) {
    const u = materials.core.uniforms;
    u.plainColor.value.set(subject.core.color);
    u.plainSpecular.value = subject.core.specular;
    u.roughness.value = subject.core.rough;
  }
  if (subject.spray.dropColor !== undefined) materials.drop.uniforms.plainColor.value.set(subject.spray.dropColor);
}

// The shell for small chips: its lite build, sharing every uniform with the shell so subjects reach both.
function createChipMaterial(shell) {
  const m = createShellMaterial({ lite: true });
  Object.assign(m.uniforms, shell.uniforms);
  return m;
}

return { createShellMaterial, createChipMaterial, createFillMaterial, createPlainMaterial, applySubject };
})();
const SHATTER=(()=>{
const {Vector3,Matrix4,Quaternion,IcosahedronGeometry,BufferGeometry,mergeVertices}=CV3;
const {peelPieces,fleshGeometry,sacGeometry,chipGeometry,mulberry32,randomDirection}=SHATTER_FRUIT, {SHAPES,loadShape,offsetGeometry}=SHATTER_SHAPES, {SUBJECTS}=SHATTER_SUBJECTS;
const {createShellMaterial,createChipMaterial,createFillMaterial,createPlainMaterial,applySubject}=SHATTER_MATS;
const MAX_DROPS=3000, MAX_CHIPS=4500, MAX_FLECKS=1000, MAX_CHUNKS=30;
// the sets: high-key white, studio grey, slate, dark, night (main.js SETS)
const SETS={ white:{background:[16,16,16],exposure:.62}, grey:{background:[.55,.56,.58],exposure:.9}, slate:{background:[.2,.21,.23],exposure:.9}, dark:{background:[.035,.035,.038],exposure:1.1}, night:{background:[.012,.014,.02],exposure:1.1} };
const SIDE_BASE=new Vector3(.75,.35,.55).normalize(), CONE=40*Math.PI/180;
class Burst{ constructor(){ this.materials={ shell:createShellMaterial(), fill:createFillMaterial(), fleck:createFillMaterial(), core:createPlainMaterial({roughness:.35,through:0}), drop:createPlainMaterial({roughness:.18,specular:1,through:1.2}) };
    this.materials.chip=createChipMaterial(this.materials.shell); const M=this.materials;
    this.core=new CVK.Mesh(new BufferGeometry(),M.core); this.chunkShapes=[0,1,2].map(i=>fleshGeometry(i+1));
    this.CHUNK_RADIUS=Math.max(...this.chunkShapes.map(g=>(g.computeBoundingSphere(),g.boundingSphere.center.length()+g.boundingSphere.radius)));
    this.chunkMeshes=this.chunkShapes.map(g=>new CVK.Mesh(g,M.fill,MAX_CHUNKS)); const dropShape=mergeVertices(new IcosahedronGeometry(1,2)); dropShape.computeVertexNormals();
    this.drops=new CVK.Mesh(dropShape,M.drop,MAX_DROPS); this.chipShapes=[3,4,5].map((n,i)=>chipGeometry(i+7,n));
    this.chipMeshes=this.chipShapes.map(g=>new CVK.Mesh(g,M.chip,Math.ceil(MAX_CHIPS/3))); this.bigChipMeshes=this.chipShapes.map(g=>new CVK.Mesh(g,M.shell,Math.ceil(MAX_CHIPS/3)));
    this.flecks=new CVK.Mesh(sacGeometry(),M.fleck,MAX_FLECKS); this.instanced=[...this.chunkMeshes,this.drops,...this.chipMeshes,...this.bigChipMeshes,this.flecks];
    this.pieces=[]; this.chunks=[]; this.spray=[]; this.chips=[]; this.SIDE=new Vector3(); }
  aimSide(rand){ const cos=1-rand()*(1-Math.cos(CONE)), sin=Math.sqrt(1-cos*cos), a=rand()*Math.PI*2, u=new Vector3().crossVectors(SIDE_BASE,new Vector3(0,1,0)).normalize(), v=new Vector3().crossVectors(SIDE_BASE,u);
    this.SIDE.copy(SIDE_BASE).multiplyScalar(cos).addScaledVector(u,Math.cos(a)*sin).addScaledVector(v,Math.sin(a)*sin); }
  energyAt(d){ if(this.subject.burst==='radial') return 1; const c=d.dot(this.SIDE); return Math.max(0,Math.min(1,(c+.1)/.8))**1.6; }
  launch(d,rand,speed){ if(this.subject.burst==='radial') return d.clone().multiplyScalar(speed).add(randomDirection(rand).multiplyScalar(speed*.2));
    return d.clone().multiplyScalar(.5).add(this.SIDE).add(new Vector3(.15,-.35,0)).normalize().multiplyScalar(speed).add(randomDirection(rand).multiplyScalar(speed*.25)); }
  // main.js build(): everything's start and velocity; the moment shown is position = start + velocity·t
  build(subjectName,shape,seed){ const subject=this.subject=SUBJECTS[subjectName]; this.shape=shape; this.aimSide(mulberry32(seed^0x5bd1e995)); const rand=mulberry32(seed), fr=subject.fracture??{};
    const impact=fr.stretch?nearestOnShape(shape,this.SIDE):null;
    this.pieces=peelPieces({seed,count:subject.pieces,shape,thickness:subject.thickness,warp:fr.warp,stretch:fr.stretch,impact}).map(piece=>{ const mesh=new CVK.Mesh(piece.geometry,this.materials.shell), e=this.energyAt(piece.direction);
      return {mesh,centre:piece.centre,tear:piece.tear,velocity:this.launch(piece.direction,rand,(2+2*rand())*e),axis:randomDirection(rand),spin:(2+7*rand())*e}; });
    this.core.visible=!!subject.core; this.core.geometry=offsetGeometry(shape,subject.thickness+.004);
    const p=new Vector3(), n=new Vector3(), inside=depth=>{ shape.sample(rand,p,n); const start=p.clone().addScaledVector(n,-depth*shape.depth); return {start,out:n.clone().add(start.clone().normalize()).normalize()}; };
    this.chunks=[]; const chunkCount=subject.fill?subject.fill.chunks:0;
    for(let i=0;i<MAX_CHUNKS*3;i++){ const {start,out}=inside(.3+.7*rand()), lumpy=subject.fill?subject.fill.lumpy:1, scale=new Vector3(1+.3*lumpy,1-.5*lumpy*rand(),1-.3*lumpy*rand());
      const room=Math.max(0,clearance(shape,start)-subject.thickness-.01)/(this.CHUNK_RADIUS*scale.x);
      this.chunks.push({on:i<chunkCount,start,velocity:out.multiplyScalar(.4+1.2*rand()).add(randomDirection(rand).multiplyScalar(.15)),scale:scale.multiplyScalar(Math.min(.16+.22*rand(),room)),axis:randomDirection(rand),spin:1+4*rand(),turn:randomDirection(rand)}); }
    const tears=this.pieces.flatMap(pc=>pc.tear); this.spray=[];
    for(let i=0;i<MAX_DROPS+MAX_FLECKS;i++){ const tear=tears[Math.floor(rand()*tears.length)], start=tear.p.clone().addScaledVector(tear.n,-(subject.thickness+.02+.08*rand())), speed=1+6.5*rand()**2.2;
      const dir=tear.n.clone().add(randomDirection(rand).multiplyScalar(.08)).normalize(); this.spray.push({start,velocity:dir.multiplyScalar(speed),size:(.0025+.03*rand()**4)/Math.sqrt(speed/2),axis:randomDirection(rand),spin:4+12*rand()}); }
    this.chips=[];
    for(let i=0;i<MAX_CHIPS;i++){ let at=inside(0); for(let k=0;k<8&&rand()>this.energyAt(at.out);k++) at=inside(0);
      const d=at.out, e=Math.max(.15,this.energyAt(d)), start=p.clone().addScaledVector(n,-subject.thickness*.5), speed=(1+6*rand()**1.5)*e, big=rand()<.012*(subject.spray.bigChips??1);
      const size=(big?.12+.12*rand():.012+.07*rand()**2.2)*(subject.spray.chipSize??1); this.chips.push({start,velocity:this.launch(d,rand,big?speed*1.6+2:speed),size,big,axis:randomDirection(rand),spin:3+14*rand(),turn:randomDirection(rand)}); }
    applySubject(this.materials,subject); for(const m of this.chipMeshes) m.material=subject.shell.glow?this.materials.shell:this.materials.chip; }
  place(explosion,amount){ const t=explosion*.6, s=this.subject, _p=new Vector3(), _q=new Quaternion(), _q2=new Quaternion(), _m=new Matrix4(), _s=new Vector3(), _z=new Vector3(0,0,1), _v=new Vector3();
    for(const pc of this.pieces){ pc.mesh.position.copy(pc.centre).addScaledVector(pc.velocity,t); pc.mesh.quaternion.setFromAxisAngle(pc.axis,pc.spin*t); }
    const used=new Map(), put=(mesh,m)=>{ const n=used.get(mesh)??0; mesh.setMatrixAt(n,m); used.set(mesh,n+1); };
    this.chunks.forEach((c,i)=>{ if(!c.on) return; _p.copy(c.start).addScaledVector(c.velocity,t); _q.setFromAxisAngle(c.axis,c.spin*t).multiply(_q2.setFromUnitVectors(_z,c.turn)); put(this.chunkMeshes[i%3],_m.compose(_p,_q,c.scale)); });
    const dropCount=Math.round(MAX_DROPS*amount*(s.spray.drops??0));
    for(let i=0;i<dropCount;i++){ const d=this.spray[i]; _p.copy(d.start).addScaledVector(d.velocity,t); const speed=d.velocity.length(); _q.setFromUnitVectors(_z,_v.copy(d.velocity).normalize());
      const stretch=1+speed*speed*.35*Math.min(1,t*8), thin=d.size/stretch**.25; put(this.drops,_m.compose(_p,_q,_s.set(thin,thin,d.size*stretch))); }
    const fleckCount=s.spray.flecks?Math.round(MAX_FLECKS*amount):0;
    for(let i=0;i<fleckCount;i++){ const d=this.spray[MAX_DROPS+i]; _p.copy(d.start).addScaledVector(d.velocity,t*.8); _q.setFromAxisAngle(d.axis,d.spin*t); put(this.flecks,_m.compose(_p,_q,_s.set(d.size*.9,d.size*.9,d.size*2.6))); }
    const chipCount=t>0?Math.round(MAX_CHIPS*amount*(s.spray.chips??0)):0;
    for(let i=0;i<Math.min(chipCount,this.chips.length);i++){ const c=this.chips[i]; _p.copy(c.start).addScaledVector(c.velocity,t); _q.setFromAxisAngle(c.axis,c.spin*t).multiply(_q2.setFromUnitVectors(_z,c.turn));
      put((c.big?this.bigChipMeshes:this.chipMeshes)[i%3],_m.compose(_p,_q,_s.set(c.size*(s.spray.chipStretch??1),c.size,c.size*(s.spray.chipThin??1)))); }
    for(const m of this.instanced){ m.count=used.get(m)??0; if(m.count) m.instanceMatrix.needsUpdate=true; } }
  list(){ return [...this.pieces.map(p=>p.mesh),this.core,...this.instanced]; } }
function nearestOnShape(shape,dir){ const p=shape.position; let best=0, bd=-Infinity; for(let i=0;i<p.length;i+=3){ const d=p[i]*dir.x+p[i+1]*dir.y+p[i+2]*dir.z; if(d>bd){ bd=d; best=i; } } return new Vector3(p[best],p[best+1],p[best+2]); }
function clearance(shape,from){ const p=shape.position; let best=Infinity; for(let i=0;i<p.length;i+=9) best=Math.min(best,(p[i]-from.x)**2+(p[i+1]-from.y)**2+(p[i+2]-from.z)**2); return Math.sqrt(best); }
return {Burst,SETS,SUBJECTS,SHAPES,loadShape,names:Object.keys(SUBJECTS).filter(k=>!SUBJECTS[k].disabled)};
})();

const ShatterFX={ id:'shatter', name:'Shatter — High-Speed Burst', tag:'Codevember 2026 #2 · surface torn by warped 3D Voronoi · pieces with thickness · filling, drops, chips · scrubbable',
  blurb:'An object caught a split second after it bursts, like a high-speed photograph. The surface tears into curved pieces with real thickness, along wandering cracks or drawn out into splinters, and they fly out with their filling, drops and chips of shell; everything sits at start + velocity·t, so any moment can be scrubbed or played in slow motion. Subjects: shell, grapefruit, porcelain, egg, chocolate, aged bronze with verdigris, obsidian glowing from inside, lava and an iridescent thin-film coating. Restart replays the burst. Port of Jaume Sanchez Elias\' "Shatter" (MIT), on FX Lab\'s mesh renderer.',
  schema:{ Burst:{ subject:{v:'shell',options:SHATTER.names,label:'Subject'}, shape:{v:'sphere',options:Object.keys(SHATTER.SHAPES),label:'Shape'}, seed:[1,1,9999,1,'Seed','Which burst: the pieces, the side it blows off and the spray.'],
      explosion:{v:.5,min:0,max:1,step:.01,label:'Explosion',title:'How far into the burst (scrub it; Restart replays it in slow motion).',norand:1}, spray:[.7,0,1,.01,'Spray','How much filling, liquid and chips fly out.'],
      playTime:{v:6,min:1,max:20,step:.5,label:'Burst length (s)',title:'How long a replay takes to run the burst from intact to its last moment.',norand:1} },
    View:{ rotation:{v:.8,min:0,max:2,step:.01,label:'Rotation',norand:1}, autoChange:{v:'On',options:['On','Off'],label:'Auto change'}, autoTime:{v:10,min:5,max:60,step:1,label:'Change every (s)',norand:1}, camDist:[8.6,3,14,.05,'Camera dist.'] } },
  presets:{ 'Shell (side burst)':{}, 'Grapefruit':{subject:'grapefruit'}, 'Porcelain':{subject:'porcelain'}, 'Egg':{subject:'egg'}, 'Chocolate':{subject:'chocolate'}, 'Bronze & verdigris':{subject:'bronze'}, 'Obsidian (glowing)':{subject:'obsidian'}, 'Lava':{subject:'lava'}, 'Thin-film coating':{subject:'iridescent'}, 'Torus':{shape:'torus',subject:'porcelain'} },
  postDefaults:{tonemap:'AgX',exposure:1,bloom:.08,bloomThresh:1.2,vignette:.1,grain:.02,saturation:1.2,rays:0},
  init(){ this.burst=new SHATTER.Burst(); this.renderer=new CVK.Renderer(); this.env=BRW.buildEnv({keyDirection:[-.55,.8,.5],keyIntensity:9,keySize:.45,fill:.45,floor:.5,wall:.55,ceiling:.25});
    this.blit=frag(`uniform sampler2D uS; uniform float uE; void main(){ o=vec4(texture(uS,vUv).rgb*uE,1.); }`); this.shapes=new Map(); this.th=Math.atan2(.8,6.5); this.ph=Math.acos(.5/Math.hypot(.8,.5,6.5)); this.rad=8.6; this.expl=.5; this.playing=0; this.autoT=0; this.key=''; },
  build(P){ /* Restart: replay the burst */ this.expl=0; this.playing=1; this.lastSlider=P.explosion; this.autoT=0; },
  dispose(){ if(this.rt){ this.rt.dispose(); this.rt=null; } if(this.renderer) this.renderer.dispose(); },
  pointer(e,P){ this.held=true; this.autoT=0; if(e.first) return; this.th-=e.dx*4; this.ph=clamp(this.ph+e.dy*3,.15,Math.PI-.15); }, pointerUp(){ this.held=false; },
  update(dt,t,P){ dt=Math.max(0,Math.min(dt,.1)); const S=SHATTER;
    if(!this.shapes.has(P.shape)&&this.loading!==P.shape){ this.loading=P.shape; const name=P.shape; S.loadShape(name).then(s=>{ this.shapes.set(name,s); this.loading=null; }); }
    const shape=this.shapes.get(P.shape), key=`${P.subject}|${P.shape}|${P.seed}`;
    if(shape&&key!==this.key){ this.key=key; this.burst.build(P.subject,shape,P.seed); this.placed=''; if(this.started) { this.expl=0; this.playing=1; } this.started=true; this.autoT=0; }
    if(this.lastSlider===undefined) this.lastSlider=P.explosion; if(Math.abs(P.explosion-this.lastSlider)>.004){ this.lastSlider=P.explosion; this.expl=P.explosion; this.playing=0; }
    if(this.playing){ this.expl=Math.min(1,this.expl+dt/P.playTime); if(this.expl>=1) this.playing=0; }
    // auto change: a new subject and shape, which bursts in slow motion
    if(P.autoChange==='On'&&!this.held){ this.autoT+=dt; if(this.autoT>=P.autoTime){ this.autoT=0; const pick=(a,not)=>{ const o=a.filter(x=>x!==not); return o[Math.floor(Math.random()*o.length)]; };
      P.subject=pick(S.names,P.subject); P.shape=pick(Object.keys(S.SHAPES),P.shape); P.seed=1+Math.floor(Math.random()*9999); if(typeof refresh==='function'){ refresh(['subject','shape','seed']); if(typeof save==='function') save(); } } }
    if(this.burst.subject){ const pk=`${this.key}|${this.expl.toFixed(4)}|${P.spray}`; if(pk!==this.placed){ this.placed=pk; this.burst.place(this.expl,P.spray); } }
    if(this.lastCamDist!==P.camDist){ this.rad=P.camDist; this.lastCamDist=P.camDist; }
    if(!this.held) this.th+=dt*P.rotation*2*Math.PI/60; this.renderer.time+=dt; },
  render(out,P,t){ const w=out.w, h=out.h; if(!this.rt||this.rt.w!==w||this.rt.h!==h){ if(this.rt) this.rt.dispose(); this.rt=CVK.depthRT(w,h); }
    const b=this.burst, set=SHATTER.SETS[b.subject?b.subject.set:'grey'], view=CVK.orbitView([0,0,0],this.rad,this.th,this.ph,35,w,h,.2,60);
    this.renderer.render(this.rt,b.subject?b.list():[],view,this.env,{shadow:{center:[0,0,0],radius:3.6},clear:set.background,aoMin:.2});
    pass(this.blit,{uS:{tex:this.rt.tex},uE:set.exposure/.9},out); },
  hud(){ const b=this.burst; return b.subject?`${b.pieces.length} pieces · t ${(this.expl*.6).toFixed(3)} s${this.playing?' · playing':''}`:'tearing the surface…'; } };

