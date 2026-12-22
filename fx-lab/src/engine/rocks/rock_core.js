/* =====================================================================
   Predator Engine · rocks · rock core from rock-smasher (github.com/dstewart3919/rock-smasher, js/rock.js), bundled by tools/mkrocks.py. Do not edit: rebuild it.
   The rock generator itself, unchanged: rock forms (boulder, slab, cliff, canyon, spire, hoodoo, arch, fang, mountain slab), crystal formations and cut gems, the
   cube-sphere mesh with its own normals, triangle soups, plane clipping with capped cuts, Voronoi fracture, crack growth and the rigid bodies, with the seeded
   random numbers and the recursive branch grower it borrows from DynamicPlants (rng.js, tree.js). All inside one closure, RockGen, so nothing clashes with the
   plants' own copy of those helpers. RockGen.TYPES is the example's rock type table (shape numbers and materials by name).
   ===================================================================== */
const ROCKGEN_MAKE=()=>{
const coarse=false;   /* the example sets this on slow devices; the engine chooses its own detail */
// Deterministic PRNG (mulberry32) + small vector helpers shared by the core modules.
function makeRng(seed = 1) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.signed = () => next() * 2 - 1;
  next.unitVec = () => {
    const z = next.signed(), t = next() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    return [r * Math.cos(t), z, r * Math.sin(t)];
  };
  return next;
}

// in-place Fisher–Yates shuffle driven by a seeded rng. (Never sort with a random comparator: how often V8 calls
// it varies between runs, which made recursive trees differ from one build to the next.)
function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  // rotate vector v around unit axis k by angle (Rodrigues)
  rot: (v, k, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
    const cr = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
    return [v[0] * c + cr[0] * s + k[0] * d * (1 - c), v[1] * c + cr[1] * s + k[1] * d * (1 - c), v[2] * c + cr[2] * s + k[2] * d * (1 - c)];
  },
  perp: (t) => { // any unit vector perpendicular to t
    const a = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const c = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
    const l = Math.hypot(c[0], c[1], c[2]) || 1; return [c[0] / l, c[1] / l, c[2] / l];
  },
};

// Growable typed buffer writer
class Buf {
  constructor(ctor = Float32Array, cap = 1024) { this.C = ctor; this.a = new ctor(cap); this.n = 0; }
  push(...vals) { for (const v of vals) { if (this.n >= this.a.length) { const b = new this.C(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; } }
  out() { return this.a.slice(0, this.n); }
}

// Tree & foliage generation: space colonization or 3D L-system -> node graph -> tube mesh + leaf cards.
// Wind data is baked per vertex as vec4 (see WIND_ENCODING).

const WIND_ENCODING = {
  r: 'hierarchy level (0 trunk, 0.33 branch, 0.66 twig, 1.0 leaf card)',
  g: 'secondary/branch bend weight, accumulated down the hierarchy (0 at trunk, ~1 at twig tips)',
  b: 'phase offset 0..1 (per branch, inherited + jittered by children/leaves)',
  a: 'primary/trunk bend weight = (height / treeHeight)^2',
};

// ---------- Growth: space colonization ----------
function sampleCrown(p, rng) {
  const R = p.crownRadius, Hh = p.crownHeight;
  for (let tries = 0; tries < 200; tries++) {
    let x = rng.signed(), y = rng.signed(), z = rng.signed();
    let ok = false;
    const rr = x * x + y * y + z * z;
    switch (p.crownShape) {
      case 'cone': { const t = (y + 1) / 2; ok = x * x + z * z <= (1 - t) * (1 - t); break; }
      case 'column': ok = x * x + z * z <= 1; break;
      case 'umbrella': ok = rr <= 1 && y > -0.15; break;
      case 'heart': { const t = (y + 1) / 2; const w = Math.sin(Math.PI * Math.pow(t, 0.7)); ok = x * x + z * z <= w * w; break; }
      case 'box': ok = x ** 4 + y ** 4 + z ** 4 <= 1; break; // rounded box (hedges)
      case 'dome': ok = rr <= 1 && y > -0.45; break; // low wide mound (bushes)
      default: ok = rr <= 1;
    }
    if (!ok) continue;
    if (p.hollow > 0 && rr < p.hollow * p.hollow && !['cone', 'column', 'box'].includes(p.crownShape)) continue;
    return [x * R, p.trunkHeight + (y + 1) * 0.5 * Hh, z * R];
  }
  return [0, p.trunkHeight + Hh * 0.5, 0];
}

function growSpaceColonization(p) {
  const rng = makeRng(p.seed);
  const nodes = [];
  const di = p.influence, dk = p.kill, step = p.step;
  const cell = di;
  const grid = new Map();
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const add = (pos, parent) => {
    const i = nodes.length;
    nodes.push({ pos, parent, children: [] });
    if (parent >= 0) nodes[parent].children.push(i);
    const k = key(pos[0], pos[1], pos[2]);
    let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i);
    return i;
  };
  const near = (pos, cb) => {
    const cx = Math.floor(pos[0] / cell), cy = Math.floor(pos[1] / cell), cz = Math.floor(pos[2] / cell);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
      const a = grid.get(`${x},${y},${z}`); if (a) for (const i of a) cb(i);
    }
  };

  const attr = [];
  for (let i = 0; i < p.attractors; i++) attr.push(sampleCrown(p, rng));
  let alive = attr.map(() => true);

  // trunk(s): one stem, or a multi-stem clump fanning out from a hidden root (bushes)
  const wob = p.trunkWobble ?? 0.05;
  const anyNear = (pos) => attr.some((a, i) => alive[i] && v3.dist(a, pos) < di);
  const stems = Math.max(1, Math.round(p.stems || 1));
  const lean = p.lean || 0, gnarl = p.gnarl || 0, ph1 = rng() * 6.28, ph2 = rng() * 6.28;
  const growStem = (start, outward, spreadLean) => {
    let cur = start, guard = 0;
    const tH = p.trunkHeight * (stems > 1 ? rng.range(0.6, 1.1) : 1);
    while ((nodes[cur].pos[1] < tH || !anyNear(nodes[cur].pos)) && guard++ < 400) {
      const pp = nodes[cur].pos, t = Math.min(1, pp[1] / Math.max(0.05, tH));
      const d = v3.norm([
        rng.signed() * wob + outward[0] * spreadLean * (1 - t) + lean * (1 - t * 0.7) + gnarl * Math.sin(pp[1] * 2.7 + ph1),
        1,
        rng.signed() * wob + outward[1] * spreadLean * (1 - t) + gnarl * Math.cos(pp[1] * 2.1 + ph2),
      ]);
      cur = add(v3.add(pp, v3.mul(d, step)), cur);
      nodes[cur].stem = true;
    }
  };
  const root = add([0, stems > 1 ? -0.02 : 0, 0], -1); nodes[root].stem = true;
  if (stems === 1) growStem(root, [0, 0], 0);
  else for (let s = 0; s < stems; s++) {
    const a = (s / stems) * Math.PI * 2 + rng.signed() * 0.4, rad = (p.stemSpread ?? 0.12) * rng.range(0.4, 1);
    const b = add([Math.cos(a) * rad, 0, Math.sin(a) * rad], root); nodes[b].stem = true;
    growStem(b, [Math.cos(a), Math.sin(a)], p.stemLean ?? 0.6);
  }

  const trop = [0, p.tropism, 0];
  let stale = 0;
  for (let iter = 0; iter < p.maxIter; iter++) {
    const acc = new Map();
    for (let a = 0; a < attr.length; a++) {
      if (!alive[a]) continue;
      const ap = attr[a];
      let best = -1, bd = di;
      near(ap, (i) => { const d = v3.dist(ap, nodes[i].pos); if (d < bd) { bd = d; best = i; } });
      if (best < 0) continue;
      const dir = v3.norm(v3.sub(ap, nodes[best].pos));
      const e = acc.get(best);
      if (e) { e[0] += dir[0]; e[1] += dir[1]; e[2] += dir[2]; } else acc.set(best, dir.slice());
    }
    if (acc.size === 0) break;
    const fresh = [];
    for (const [ni, sum] of acc) {
      if (v3.len(sum) < 1e-5) continue;
      let dir = v3.norm(sum);
      dir = v3.norm(v3.add(v3.add(dir, trop), v3.mul(rng.unitVec(), p.jitter)));
      const np = v3.add(nodes[ni].pos, v3.mul(dir, step));
      if (nodes[ni].children.some((c) => v3.dist(nodes[c].pos, np) < step * 0.35)) continue;
      if (np[1] < 0.05) continue;
      fresh.push(add(np, ni));
      if (nodes.length > p.maxNodes) break;
    }
    if (!fresh.length || nodes.length > p.maxNodes) break;
    let killed = 0;
    for (let a = 0; a < attr.length; a++) {
      if (!alive[a]) continue;
      for (const f of fresh) if (v3.dist(attr[a], nodes[f].pos) < dk) { alive[a] = false; killed++; break; }
    }
    stale = killed ? 0 : stale + 1;
    if (stale > 12) break;
  }
  return nodes;
}

// ---------- Growth: 3D L-system (turtle) ----------
function growLSystem(p) {
  const rng = makeRng(p.seed);
  const rules = {};
  for (const line of String(p.rules).split(/[\n;]+/)) {
    const m = line.trim().match(/^(\S)\s*(?:=|->|→)\s*(.*)$/);
    if (m) rules[m[1]] = m[2].replace(/\s+/g, '');
  }
  let s = String(p.axiom).replace(/\s+/g, '');
  for (let i = 0; i < p.iterations; i++) {
    let o = '';
    for (const ch of s) { o += rules[ch] ?? ch; if (o.length > 400000) break; }
    s = o;
    if (s.length > 400000) break;
  }
  const d = (p.angle * Math.PI) / 180;
  const nodes = [{ pos: [0, 0, 0], parent: -1, children: [] }];
  let st = { pos: [0, 0, 0], H: [0, 1, 0], L: [1, 0, 0], U: [0, 0, -1], node: 0, len: p.stepLen };
  const stack = [];
  const jit = ((p.jitter || 0) * Math.PI) / 180;
  const trop = p.tropism || 0;
  const turn = (a, axis, others) => others.map((k) => { st[k] = v3.rot(st[k], st[axis], a); });
  for (const ch of s) {
    switch (ch) {
      case 'F': case 'G': case 'S': {
        if (ch === 'S' && !p.drawS) break;
        if (jit) { const ax = rng.unitVec(); st.H = v3.norm(v3.rot(st.H, ax, rng.signed() * jit)); }
        if (trop) st.H = v3.norm(v3.add(st.H, [0, trop, 0]));
        st.L = v3.norm(v3.sub(st.L, v3.mul(st.H, v3.dot(st.L, st.H))));
        st.U = v3.cross(st.H, st.L);
        st.pos = v3.add(st.pos, v3.mul(st.H, st.len));
        if (st.pos[1] < 0) st.pos[1] = 0;
        const i = nodes.length;
        nodes.push({ pos: st.pos.slice(), parent: st.node, children: [] });
        nodes[st.node].children.push(i);
        st.node = i;
        break;
      }
      case '+': turn(d, 'U', ['H', 'L']); break;
      case '-': turn(-d, 'U', ['H', 'L']); break;
      case '&': turn(d, 'L', ['H', 'U']); break;
      case '^': turn(-d, 'L', ['H', 'U']); break;
      case '\\': turn(d, 'H', ['L', 'U']); break;
      case '/': turn(-d, 'H', ['L', 'U']); break;
      case '|': turn(Math.PI, 'U', ['H', 'L']); break;
      case '[': stack.push({ ...st, pos: st.pos.slice() }); st.len *= p.lengthDecay; break;
      case ']': if (stack.length) st = stack.pop(); break;
      case 'L': nodes[st.node].leaf = true; break;
      default: break;
    }
    if (nodes.length > (p.maxNodes || 60000)) break;
  }
  return nodes;
}

// ---------- Meshing ----------
function computeRadii(nodes, p) {
  const r = new Float32Array(nodes.length);
  const e = p.pipeExp || 2.3;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const ch = nodes[i].children;
    if (!ch.length) r[i] = p.twigRadius;
    else { let s = 0; for (const c of ch) s += Math.pow(r[c], e); r[i] = Math.max(p.twigRadius, Math.pow(s, 1 / e)); }
  }
  // optional global thickness scale
  if (p.thickness && p.thickness !== 1) for (let i = 0; i < r.length; i++) r[i] = p.twigRadius + (r[i] - p.twigRadius) * p.thickness;
  return r;
}

function buildChains(nodes, r) {
  const chains = [];
  const stack = [{ start: 0, level: 0, parentNode: -1 }];
  while (stack.length) {
    const { start, level, parentNode } = stack.pop();
    const list = [];
    let n = start;
    for (;;) {
      list.push(n);
      const ch = nodes[n].children;
      if (!ch.length) break;
      let main = ch[0];
      for (const c of ch) if (r[c] > r[main]) main = c;
      for (const c of ch) if (c !== main) stack.push({ start: c, level: nodes[c].stem ? level : level + 1, parentNode: n });
      n = main;
    }
    chains.push({ nodes: list, level, parentNode });
  }
  return chains;
}

function tubeMesh(out, pts, rad, segs, ringAttr, uRep, texWorld) {
  const n = pts.length;
  if (n < 2) return;
  const T = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    T.push(v3.norm(v3.sub(b, a)));
  }
  let N = v3.perp(T[0]);
  let vAcc = 0;
  const base = out.vcount;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const ax = v3.cross(T[i - 1], T[i]);
      const l = v3.len(ax);
      if (l > 1e-6) N = v3.rot(N, v3.mul(ax, 1 / l), Math.atan2(l, v3.dot(T[i - 1], T[i])));
      N = v3.norm(v3.sub(N, v3.mul(T[i], v3.dot(N, T[i]))));
      vAcc += v3.dist(pts[i], pts[i - 1]);
    }
    const B = v3.cross(T[i], N);
    const [wr, wg, wb] = ringAttr(i);
    for (let j = 0; j <= segs; j++) {
      const ang = (j / segs) * Math.PI * 2;
      const dir = v3.add(v3.mul(N, Math.cos(ang)), v3.mul(B, Math.sin(ang)));
      const pp = v3.add(pts[i], v3.mul(dir, rad[i]));
      out.pos.push(pp[0], pp[1], pp[2]);
      out.nrm.push(dir[0], dir[1], dir[2]);
      out.uv.push((j / segs) * uRep, vAcc / texWorld);
      out.wind.push(wr, wg, wb, 0); // alpha filled later from height
      out.vcount++;
    }
  }
  const row = segs + 1;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const a = base + i * row + j, b = a + 1, c = a + row, d = c + 1;
    out.idx.push(a, b, c, b, d, c);
  }
}

function newOut() { return { pos: new Buf(), nrm: new Buf(), uv: new Buf(), wind: new Buf(), idx: new Buf(Uint32Array), vcount: 0 }; }
function finish(o, H) {
  const pos = o.pos.out(), wind = o.wind.out();
  for (let v = 0; v < o.vcount; v++) { const h = Math.max(0, pos[v * 3 + 1]) / H; wind[v * 4 + 3] = Math.min(1, h * h); }
  return { position: pos, normal: o.nrm.out(), uv: o.uv.out(), wind, index: o.idx.out() };
}

/**
 * nodes -> { bark, leaves, stats }. lod: 0..2 reduces radial segments, simplifies chains, culls twigs, thins leaf cards.
 */
// ---------- recursive branching (EZ-Tree, dgreenheck, MIT — re-implemented) ----------
// Each level spawns `children` branches stratified along its parent from `start`, at `angle` from the parent,
// with radial slots shuffled so height and azimuth are uncorrelated. Sections drift by `gnarl` (stronger on thin
// wood), bend toward a growth `force` (phototropism / wind-swept / weeping with negative strength), and can be
// pulled onto a `trellis` grid (espalier). Deciduous: each branch continues from its tip as the next level;
// evergreen: no terminal shoot and child length shrinks toward the top (conical). Output = our node graph, so
// pipe-model radii, leaf cards, puffing, LODs and impostors all work unchanged.
function trellisNearest(tr, q) {
  const x0 = -tr.width / 2, x1 = tr.width / 2, y0 = 0, y1 = tr.height;
  const cx = Math.max(x0, Math.min(x1, q[0])), cy = Math.max(y0, Math.min(y1, q[1]));
  const hy = Math.min(y1, Math.max(y0, Math.round(cy / tr.spacing) * tr.spacing));
  const vx = Math.min(x1, Math.max(x0, x0 + Math.round((cx - x0) / tr.spacing) * tr.spacing));
  const a = [cx, hy, tr.z], b = [vx, cy, tr.z];
  return v3.dist(q, a) < v3.dist(q, b) ? a : b;
}
function growRecursive(p) {
  const rng = makeRng(p.seed * 31 + 7);
  const L = Math.max(0, Math.min(4, Math.round(p.levels ?? 3)));
  const len = p.lengths || [4, 2.5, 1.2, 0.4], kids = p.children || [7, 6, 4], ang = p.angles || [0, 60, 50, 45];
  const start = p.starts || [0, 0.35, 0.25, 0.2], gn = p.gnarls || [0.04, 0.08, 0.12, 0.15], secs = p.sections || [10, 7, 5, 3];
  const ever = p.treeType === 'evergreen', fdir = v3.norm(p.forceDir || [0, 1, 0]), fs = p.force ?? 0;
  const tr = p.trellis?.on ? p.trellis : null;
  const nodes = [{ pos: [0, 0, 0], parent: -1, children: [] }];
  const add = (pos, parent) => { const i = nodes.length; nodes.push({ pos, parent, children: [] }); nodes[parent].children.push(i); return i; };
  const rotTo = (d, target, step) => { const ax = v3.cross(d, target), s = v3.len(ax); if (s < 1e-6) return d; const full = Math.atan2(s, v3.dot(d, target)); return v3.norm(v3.rot(d, v3.mul(ax, 1 / s), Math.max(-full, Math.min(full, step)))); };
  const queue = [];
  const stems = Math.max(1, Math.round(p.stems ?? 1));
  for (let s = 0; s < stems; s++) {
    const az = s * 2.39996 + rng() * 0.5, spread = stems > 1 ? (p.stemSpread ?? 0.1) : 0;
    const base = stems > 1 ? add([Math.cos(az) * spread, 0, Math.sin(az) * spread], 0) : 0;
    const lean = (p.lean ?? 0) + (stems > 1 ? (p.stemLean ?? 0.5) * 0.5 : 0);
    queue.push({ node: base, dir: v3.norm([Math.cos(az) * Math.sin(lean), Math.cos(lean), Math.sin(az) * Math.sin(lean)]), length: len[0] * rng.range(0.85, 1.1), level: 0, rel: 1 });
  }
  let guard = 0;
  while (queue.length && nodes.length < 24000 && guard++ < 20000) {
    const b = queue.shift(), n = Math.max(2, Math.round(secs[Math.min(3, b.level)])), sl = b.length / n;
    let d = b.dir, node = b.node; const sec = [{ node, dir: d }];
    for (let i = 1; i <= n; i++) {
      const t = i / n, rr = b.rel * (1 - 0.7 * t); // relative radius proxy (thin wood bends more)
      const pos = v3.add(nodes[node].pos, v3.mul(d, sl));
      if (pos[1] < 0) pos[1] = 0;
      node = add(pos, node); sec.push({ node, dir: d });
      const g = gn[Math.min(3, b.level)] * Math.max(1, 1 / Math.sqrt(Math.max(0.05, rr)));
      d = v3.norm(v3.rot(d, v3.norm(v3.rot(v3.perp(d), d, rng() * 6.283)), rng.signed() * g));
      if (fs) d = rotTo(d, fs > 0 ? fdir : v3.mul(fdir, -1), Math.abs(fs) / Math.max(0.08, rr) * 0.6);
      if (b.level > 0 && (p.droop || p.climb)) { d = rotTo(d, [0, -1, 0], (p.droop ?? 0) * b.level * 0.06); d = rotTo(d, [0, 1, 0], (p.climb ?? 0) * t * t * 0.25); } // proctree: branches drop, tips climb back up
      if (tr) { const q = trellisNearest(tr, pos), dist = v3.dist(q, pos); if (dist > 1e-3 && dist < tr.maxDist) d = rotTo(d, v3.norm(v3.sub(q, pos)), tr.strength * (1 - dist / tr.maxDist) / Math.max(0.08, rr));
        if (tr.flatten) { const zz = d[2] * (1 - tr.flatten) + (tr.z + 0.06 - pos[2]) * tr.flatten * 0.8; d = v3.norm([d[0], d[1], zz]); } } // espalier: also train shoots into the trellis plane
    }
    if (b.level >= L) continue;
    const lv = b.level + 1, cnt = Math.max(0, Math.round(kids[Math.min(2, b.level)] * (b.level === 0 ? 1 : rng.range(0.8, 1.2))));
    const st = start[Math.min(3, lv)], slots = shuffle([...Array(cnt).keys()], rng), off = rng();
    for (let k = 0; k < cnt; k++) {
      const tpos = st + ((k + rng()) / cnt) * (1 - st), si = Math.min(sec.length - 1, Math.max(1, Math.round(tpos * (sec.length - 1))));
      const pd = sec[si].dir, az = 2 * Math.PI * (off + (slots[k] + rng.signed() * 0.5) / cnt);
      const side = v3.norm(v3.rot(v3.perp(pd), pd, az)), a = (ang[Math.min(3, lv)] * Math.PI) / 180 * rng.range(0.85, 1.15);
      const cd = v3.norm(v3.add(v3.mul(pd, Math.cos(a)), v3.mul(side, Math.sin(a))));
      queue.push({ node: sec[si].node, dir: cd, length: len[Math.min(3, lv)] * rng.range(0.8, 1.15) * (ever ? Math.max(0.15, 1 - tpos) : 1), level: lv, rel: b.rel * 0.6 * (1 - 0.7 * tpos) });
    }
    if (!ever) queue.push({ node: sec[sec.length - 1].node, dir: sec[sec.length - 1].dir, length: len[Math.min(3, lv)] * 0.8, level: lv, rel: b.rel * 0.3 });
  }
  return nodes;
}
// trellis lattice as bark-like geometry (rigid: zero wind weights)
function trellisMesh(tr, lod = 0) {
  const P = [], N = [], U = [], W = [], C = [], I = [], r = tr.radius ?? 0.02, seg = lod >= 2 ? 4 : 6;
  const bar = (a, b) => {
    const d = v3.norm(v3.sub(b, a)), e1 = v3.perp(d), e2 = v3.cross(d, e1), base = P.length / 3, Lb = v3.dist(a, b);
    for (const [q, v] of [[a, 0], [b, 1]]) for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI * 2, n = v3.add(v3.mul(e1, Math.cos(t)), v3.mul(e2, Math.sin(t))); const pp = v3.add(q, v3.mul(n, r)); P.push(...pp); N.push(...n); U.push(j / seg, v * Lb); W.push(0, 0, 0, 0); C.push(0.55, 0.38, 0.24); }
    for (let j = 0; j < seg; j++) { const a0 = base + j, b0 = base + j + 1, c0 = base + seg + 1 + j, d0 = c0 + 1; I.push(a0, b0, c0, b0, d0, c0); }
  };
  for (let y = 0; y <= tr.height + 1e-6; y += tr.spacing) bar([-tr.width / 2, y, tr.z], [tr.width / 2, y, tr.z]);
  for (let x = -tr.width / 2; x <= tr.width / 2 + 1e-6; x += tr.spacing) bar([x, 0, tr.z], [x, tr.height, tr.z]);
  return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), wind: new Float32Array(W), color: new Float32Array(C), index: new Uint32Array(I) };
}

// godot-vegetator idea: "interpolate" extra leaves between neighbouring leaf cards, so a sparse branch structure
// still gets a dense, continuous canopy. Copies a card, moves it to a midpoint between it and a nearby card, spins it.
function interpolateLeaves(L, amount, seed = 1) {
  const stride = L.cardStride || 4, nCards = Math.floor(L.position.length / 3 / stride);
  if (!nCards || amount <= 0) return L;
  const ipc = Math.round(L.index.length / nCards), add = Math.round(nCards * amount), rng = makeRng(seed * 97 + 3);
  const cen = new Float32Array(nCards * 3);
  for (let c = 0; c < nCards; c++) for (let v = 0; v < stride; v++) for (let q = 0; q < 3; q++) cen[c * 3 + q] += L.position[(c * stride + v) * 3 + q] / stride;
  const cell = 0.25, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let c = 0; c < nCards; c++) { const k = key(cen[c * 3], cen[c * 3 + 1], cen[c * 3 + 2]); (grid.get(k) || grid.set(k, []).get(k)).push(c); }
  const P = Array.from(L.position), N = Array.from(L.normal), U = Array.from(L.uv), W = Array.from(L.wind), Cc = Array.from(L.color), I = Array.from(L.index);
  for (let n = 0; n < add; n++) {
    const i = Math.floor(rng() * nCards), cx = cen[i * 3], cy = cen[i * 3 + 1], cz = cen[i * 3 + 2];
    let j = -1, bd = 1e9;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (const c of grid.get(`${Math.floor(cx / cell) + dx},${Math.floor(cy / cell) + dy},${Math.floor(cz / cell) + dz}`) || []) { if (c === i) continue; const d = (cen[c * 3] - cx) ** 2 + (cen[c * 3 + 1] - cy) ** 2 + (cen[c * 3 + 2] - cz) ** 2; if (d < bd && rng() < 0.7) { bd = d; j = c; } }
    if (j < 0) continue;
    const t = rng.range(0.35, 0.65), tx = (cen[j * 3] - cx) * t, ty = (cen[j * 3 + 1] - cy) * t, tz = (cen[j * 3 + 2] - cz) * t;
    const ang = rng.signed() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), sc = rng.range(0.8, 1.05), base = P.length / 3;
    for (let v = 0; v < stride; v++) {
      const o = (i * stride + v) * 3, lx = (P[o] - cx) * sc, ly = (P[o + 1] - cy) * sc, lz = (P[o + 2] - cz) * sc;
      P.push(cx + tx + lx * ca + lz * sa, cy + ty + ly, cz + tz - lx * sa + lz * ca);
      N.push(N[o] * ca + N[o + 2] * sa, N[o + 1], -N[o] * sa + N[o + 2] * ca);
      U.push(U[(i * stride + v) * 2], U[(i * stride + v) * 2 + 1]);
      for (let q = 0; q < 4; q++) W.push(W[(i * stride + v) * 4 + q]);
      for (let q = 0; q < 3; q++) Cc.push(Cc[o + q] * 0.88); // interpolated leaves sit inside → a touch darker
    }
    const first = Math.min(...Array.from({ length: ipc }, (_, k) => L.index[i * ipc + k]));
    for (let k = 0; k < ipc; k++) I.push(L.index[i * ipc + k] - first + base);
  }
  return { ...L, position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), wind: new Float32Array(W), color: new Float32Array(Cc), index: new Uint32Array(I) };
}
function meshTree(nodes, p, lod = 0) {
  const rng = makeRng(p.seed * 7 + 13);
  const r = computeRadii(nodes, p);
  const chains = buildChains(nodes, r);
  let H = 0.01; for (const n of nodes) H = Math.max(H, n.pos[1]);
  // crown centre for spherical leaf normals
  let cc = [0, 0, 0], cn = 0;
  for (const n of nodes) if (!n.children.length) { cc = v3.add(cc, n.pos); cn++; }
  cc = cn ? v3.mul(cc, 1 / cn) : [0, H * 0.6, 0];

  const segMul = [1, 0.6, 0.4, 0.3][lod] ?? 0.3;
  const simp = ((p.simplify || 4) * ([1, 2.5, 5, 8][lod] ?? 8) * Math.PI) / 180;
  const cullR = p.twigRadius * ([0, 1.25, 2.0, 3.0][lod] ?? 3.0);
  const rootR = r[0];
  const info = new Array(nodes.length); // {g, phase, level}
  const levelK = [0, 0.6, 0.3, 0.15];
  const texWorld = p.barkTexWorld || 1;
  const bark = newOut();
  let tris = 0, chainCount = 0;
  // chains are produced parent-first (stack pop order guarantees parent node info exists before child chain)
  chains.sort((a, b) => a.level - b.level);
  for (const ch of chains) {
    const par = ch.parentNode >= 0 ? info[ch.parentNode] : null;
    const gAttach = par ? par.g : 0;
    const phase = par ? (ch.level === 1 ? rng() : (par.phase + rng.signed() * 0.12 + 1) % 1) : 0;
    // chain length
    const ids = ch.parentNode >= 0 ? [ch.parentNode, ...ch.nodes] : ch.nodes;
    let total = 0; const cum = [0];
    for (let i = 1; i < ids.length; i++) { total += v3.dist(nodes[ids[i]].pos, nodes[ids[i - 1]].pos); cum.push(total); }
    const k = levelK[Math.min(ch.level, 3)];
    ids.forEach((id, i) => {
      if (ch.parentNode >= 0 && i === 0) return;
      const t = total > 0 ? cum[i] / total : 0;
      info[id] = { g: ch.level === 0 ? 0 : Math.min(1, gAttach + t * k), phase, level: ch.level };
    });
    if (ch.level > 0 && r[ch.nodes[0]] < cullR) continue;
    // simplify: keep ends, branching points, bends
    const keep = [];
    let skipped = 0;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (i === 0 || i === ids.length - 1) { keep.push(i); continue; }
      const dir = v3.norm(v3.sub(nodes[ids[i + 1]].pos, nodes[id].pos));
      const prevKept = nodes[ids[keep[keep.length - 1]]].pos;
      const dPrev = v3.norm(v3.sub(nodes[id].pos, prevKept));
      const ang = Math.acos(Math.max(-1, Math.min(1, v3.dot(dir, dPrev))));
      const branching = nodes[id].children.length > 1;
      if (ang > simp || skipped >= (lod ? 8 : 4) || (branching && lod === 0) || (ch.level === 0 && nodes[id].pos[1] < H * 0.08)) { keep.push(i); skipped = 0; } else skipped++;
    }
    const pts = [], rad = [], attr = [];
    for (const i of keep) {
      const id = ids[i];
      let rr = (ch.parentNode >= 0 && i === 0) ? r[ch.nodes[0]] : r[id];
      const y = nodes[id].pos[1];
      if (ch.level === 0) rr *= 1 + (p.flare || 0) * Math.pow(Math.max(0, 1 - y / (0.18 * H)), 2);
      pts.push(nodes[id].pos);
      rad.push(rr);
      const inf = info[id] || { g: gAttach };
      attr.push([Math.min(ch.level, 3) / 3, inf.g, phase]);
    }
    if (ch.level === 0) { pts.unshift(v3.add(pts[0], [0, -0.08, 0])); rad.unshift(rad[0]); attr.unshift(attr[0]); }
    rad[rad.length - 1] *= 0.35;
    const baseSegs = p.radialSegs || 10;
    const segs = Math.max(3, Math.round(baseSegs * segMul * Math.pow(0.72, Math.min(ch.level, 4)) * Math.max(0.6, Math.min(1.4, Math.sqrt(rad[0] / Math.max(1e-4, rootR)) * 1.6))));
    const uRep = Math.max(1, Math.round((2 * Math.PI * rad[0]) / texWorld * 2));
    const before = bark.idx.n;
    tubeMesh(bark, pts, rad, segs, (i) => attr[i], uRep, texWorld);
    tris += (bark.idx.n - before) / 3;
    chainCount++;
  }

  // ----- leaves: cards grow from twigs (phyllotaxis), atlas variants, optional hanging strands -----
  const leaves = newOut();
  const leafVar = []; // per card: tint factor, isFlower
  let cards = 0;
  const densMul = [1, 0.5, 0.25, 0.12][lod] ?? 0.12;
  const sizeMul = 1 / Math.sqrt(densMul) * (lod ? 0.85 : 1);
  const crossed = p.crossedCards && lod < 2;
  const stride = crossed ? 8 : 4;
  const per = Math.max(1, Math.round(p.leavesPerNode || 1));
  const GOLD = (137.508 * Math.PI) / 180;
  const leafAng = ((p.leafAngle ?? 50) * Math.PI) / 180;
  const aspect = p.leafAspect ?? 1;
  const cell = (v) => [(v % 2) * 0.5, Math.floor(v / 2) * 0.5];
  if (p.leaves) {
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.stem) continue;
      const terminal = !n.children.length || n.leaf;
      const twig = r[i] < p.leafMaxRadius;
      if (!(terminal || twig)) continue;
      const par = nodes[n.parent] || n;
      const t = v3.norm(v3.sub(n.pos, par.pos));
      const out = v3.norm(v3.sub(n.pos, cc));
      const inf = info[i] || { g: 1, phase: rng() };
      const basePerp = v3.perp(t);
      for (let k = 0; k < per; k++) {
        if (rng() > p.leafDensity * densMul * (terminal ? 1.6 : 1)) continue;
        const s = p.leafSize * rng.range(0.75, 1.25) * sizeMul, w = s * aspect;
        const side = v3.rot(basePerp, t, i * GOLD + (k * Math.PI * 2) / per + rng.signed() * 0.3);
        let up;
        if (p.leafHang) up = v3.norm(v3.add([0, -1, 0], v3.mul(side, 0.12 + rng() * 0.15)));
        else up = v3.norm(v3.add(v3.add(v3.mul(t, Math.cos(leafAng)), v3.mul(side, Math.sin(leafAng))), [rng.signed() * 0.15, -(p.leafDroop || 0) + rng.signed() * 0.1, rng.signed() * 0.15]));
        const want = v3.norm(v3.lerp([0, 1, 0], out, 0.55));
        let right = v3.cross(up, want); if (v3.len(right) < 1e-3) right = v3.perp(up);
        right = v3.norm(v3.rot(v3.norm(right), up, rng.signed() * 0.5));
        const quads = crossed ? [right, v3.norm(v3.cross(up, right))] : [right];
        const flower = (p.flowerRatio || 0) > 0 && rng() < p.flowerRatio;
        const variant = flower ? 3 : Math.floor(rng() * ((p.flowerRatio || 0) > 0 ? 3 : 4));
        const [cu, cv] = cell(variant);
        const ph = (inf.phase + rng() * 0.1) % 1;
        const base0 = v3.add(n.pos, v3.mul(up, s * 0.04));
        for (const rt of quads) {
          let fn = v3.cross(rt, up);
          if (v3.dot(fn, want) < 0) fn = v3.mul(fn, -1);
          const base = leaves.vcount;
          const corners = [
            [v3.add(base0, v3.mul(rt, -w / 2)), 0, 0],
            [v3.add(base0, v3.mul(rt, w / 2)), 1, 0],
            [v3.add(v3.add(base0, v3.mul(rt, -w / 2)), v3.mul(up, s)), 0, 1],
            [v3.add(v3.add(base0, v3.mul(rt, w / 2)), v3.mul(up, s)), 1, 1],
          ];
          for (const [cp, u, vv] of corners) {
            const sn = v3.norm(v3.sub(cp, cc));
            const nn = v3.norm(v3.lerp(fn, sn, p.normalBlend ?? 0.7));
            leaves.pos.push(cp[0], cp[1], cp[2]);
            leaves.nrm.push(nn[0], nn[1], nn[2]);
            leaves.uv.push(cu + 0.008 + u * 0.484, cv + 0.008 + vv * 0.484);
            leaves.wind.push(1, inf.g, ph, 0);
            leaves.vcount++;
          }
          leaves.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
          leafVar.push([rng.signed() * (p.leafTintVar ?? 0.25), rng.range(0.88, 1.08), flower]);
        }
        cards++;
      }
    }
  }
  const barkOut = finish(bark, H);
  const leafOut = finish(leaves, H);
  leafOut.cardStride = stride;
  bakeColors(barkOut, leafOut, leafVar, p, H);
  const fill = (p.leafFill ?? 0) * (lod === 0 ? 1 : lod === 1 ? 0.5 : 0);
  const leavesF = fill > 0 ? Object.assign(interpolateLeaves(leafOut, fill, p.seed), { cardStride: stride }) : leafOut;
  if (fill > 0) cards = Math.floor(leavesF.position.length / 3 / stride);
  return {
    bark: barkOut, leaves: leavesF, height: H, crownCenter: cc,
    stats: { nodes: nodes.length, chains: chainCount, barkTris: tris, leafCards: cards, leafTris: leaves.idx.n / 3 },
  };
}

// Baked vertex colour (COLOR_0): ambient occlusion from depth inside the crown + per-card tint variation.
function bakeColors(bark, leaves, leafVar, p, H) {
  const ao = p.ao ?? 0.75;
  const L = leaves.position;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < L.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], L[i + k]); mx[k] = Math.max(mx[k], L[i + k]); }
  const has = L.length > 0;
  const c = has ? mn.map((v, k) => (v + mx[k]) / 2) : [0, H * 0.6, 0];
  const e = has ? mn.map((v, k) => Math.max(0.05, (mx[k] - v) / 2)) : [1, 1, 1];
  const depth = (x, y, z) => Math.hypot((x - c[0]) / e[0], (y - c[1]) / e[1], (z - c[2]) / e[2]); // 0 centre .. ~1 crown surface
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lc = new Float32Array(L.length);
  for (let v = 0; v < L.length / 3; v++) {
    const [tv, br, flower] = leafVar[Math.floor(v / 4)] || [0, 1, false];
    let occ = 0.28 + 0.72 * sm(0.1, 1.0, depth(L[v * 3], L[v * 3 + 1], L[v * 3 + 2]));
    occ *= 0.85 + 0.15 * Math.min(1, L[v * 3 + 1] / H);
    const a = 1 - ao * (1 - occ) * (flower ? 0.5 : 1);
    const tint = flower ? [1, 1, 1] : [1 + 0.28 * tv, 1 + 0.1 * tv, 1 - 0.22 * tv];
    for (let k = 0; k < 3; k++) lc[v * 3 + k] = Math.min(1, a * br * tint[k]);
  }
  leaves.color = lc;
  const B = bark.position, bc = new Float32Array(B.length);
  for (let v = 0; v < B.length / 3; v++) {
    const y = B[v * 3 + 1];
    let occ = has ? 0.45 + 0.55 * sm(0.2, 1.1, depth(B[v * 3], y, B[v * 3 + 2])) : 1;
    if (has) occ = Math.max(occ, 1 - sm(mn[1] - 0.4, mn[1] + 0.3, y)); // trunk below the crown stays lit
    occ *= 0.62 + 0.38 * Math.min(1, Math.max(0, y) / 0.35); // soil contact darkening
    const a = 1 - ao * (1 - occ);
    bc[v * 3] = bc[v * 3 + 1] = bc[v * 3 + 2] = a;
  }
  bark.color = bc;
}

const TREE_PRESETS = {
  // ---- trees ----
  'Broadleaf (oak)': { mode: 'sc', seed: 7, attractors: 1400, crownShape: 'ellipsoid', crownRadius: 3.2, crownHeight: 4.2, hollow: 0.45, trunkHeight: 2.2, influence: 1.6, kill: 0.42, step: 0.2, tropism: 0.02, jitter: 0.2, twigRadius: 0.012, thickness: 1.0, flare: 0.8, radialSegs: 12, leaves: true, crossedCards: true, normalBlend: 0.75, simplify: 4, maxIter: 220, maxNodes: 9000, pipeExp: 2.3, barkTexWorld: 1, ao: 0.75, leafTintVar: 0.25, leavesPerNode: 2, leafAngle: 50, leafAspect: 1, lean: 0, stems: 1, leafSize: 0.36, leafDensity: 0.5, leafMaxRadius: 0.03, leafDroop: 0.1, gnarl: 0.12, leafStyle: 'broadleaf', barkStyle: 'oak', leafHue: 105 },
  'Autumn maple': { mode: 'sc', seed: 31, attractors: 1300, crownShape: 'ellipsoid', crownRadius: 2.8, crownHeight: 4.4, hollow: 0.4, trunkHeight: 2, influence: 1.5, kill: 0.4, step: 0.2, tropism: 0.03, jitter: 0.22, twigRadius: 0.012, thickness: 1.0, flare: 0.8, radialSegs: 12, leaves: true, crossedCards: true, normalBlend: 0.75, simplify: 4, maxIter: 220, maxNodes: 9000, pipeExp: 2.3, barkTexWorld: 1, ao: 0.75, leavesPerNode: 2, leafAngle: 50, leafAspect: 1, lean: 0, gnarl: 0, stems: 1, leafSize: 0.34, leafDensity: 0.5, leafMaxRadius: 0.03, leafDroop: 0.05, leafTintVar: 0.9, leafStyle: 'maple', barkStyle: 'oak', leafHue: 24 },
  'Birch (tall)': { mode: 'sc', seed: 21, attractors: 900, crownShape: 'heart', crownRadius: 1.7, crownHeight: 5.5, hollow: 0.3, trunkHeight: 3.2, influence: 1.3, kill: 0.36, step: 0.18, tropism: -0.06, jitter: 0.25, leaves: true, crossedCards: true, normalBlend: 0.75, simplify: 4, maxIter: 220, maxNodes: 9000, barkTexWorld: 1, ao: 0.75, leafTintVar: 0.25, leavesPerNode: 2, leafAngle: 50, leafAspect: 1, gnarl: 0, stems: 1, twigRadius: 0.008, thickness: 0.8, flare: 0.4, radialSegs: 10, leafSize: 0.24, leafDensity: 0.55, leafMaxRadius: 0.022, leafDroop: 0.35, pipeExp: 2.5, lean: 0.12, leafStyle: 'broadleaf', barkStyle: 'birch', leafHue: 95 },
  'Weeping willow': { mode: 'sc', seed: 12, attractors: 1100, crownShape: 'umbrella', crownRadius: 3, crownHeight: 3.2, hollow: 0.5, trunkHeight: 2.4, influence: 1.5, kill: 0.4, step: 0.2, tropism: -0.1, jitter: 0.2, twigRadius: 0.012, thickness: 1.0, radialSegs: 12, leaves: true, crossedCards: true, simplify: 4, maxIter: 220, maxNodes: 9000, pipeExp: 2.3, barkTexWorld: 1, ao: 0.75, leafTintVar: 0.25, leafAngle: 50, lean: 0, stems: 1, leafSize: 1.1, leafDensity: 0.55, leafMaxRadius: 0.03, leafHang: true, leafAspect: 0.32, leavesPerNode: 2, normalBlend: 0.85, gnarl: 0.18, flare: 1, leafStyle: 'willow', barkStyle: 'oak', leafHue: 88 },
  'Conifer': { mode: 'sc', seed: 3, attractors: 1600, crownShape: 'cone', crownRadius: 2.2, crownHeight: 7, hollow: 0, trunkHeight: 0.8, influence: 1.1, kill: 0.3, step: 0.16, tropism: -0.12, jitter: 0.12, leaves: true, crossedCards: true, simplify: 4, barkTexWorld: 1, ao: 0.75, leavesPerNode: 2, lean: 0, gnarl: 0, stems: 1, twigRadius: 0.008, thickness: 1.2, flare: 0.5, radialSegs: 10, leafSize: 0.5, leafDensity: 0.7, leafMaxRadius: 0.025, leafDroop: 0.35, leafAngle: 20, leafAspect: 0.85, normalBlend: 0.8, maxIter: 300, maxNodes: 12000, pipeExp: 2.2, leafStyle: 'needle', barkStyle: 'pine', leafHue: 130, leafTintVar: 0.12 },
  'L-system: ABOP tree': { mode: 'ls', seed: 5, axiom: 'FFFA', rules: 'A=[&FL!A]/////[&FL!A]///////[&FL!A]\nF=S/////F\nS=F', iterations: 6, angle: 22.5, stepLen: 0.2, lengthDecay: 0.86, jitter: 6, tropism: -0.03, thickness: 1.0, leaves: true, crossedCards: true, normalBlend: 0.75, maxIter: 220, barkTexWorld: 1, ao: 0.75, leafTintVar: 0.25, leavesPerNode: 2, leafAngle: 50, leafAspect: 1, lean: 0, gnarl: 0, stems: 1, twigRadius: 0.01, flare: 0.6, radialSegs: 10, leafSize: 0.32, leafDensity: 0.55, leafMaxRadius: 0.03, leafDroop: 0.15, simplify: 3, pipeExp: 2.2, maxNodes: 60000, leafStyle: 'broadleaf', barkStyle: 'oak', leafHue: 110 },
  // ---- bushes ----
  'Rounded shrub': { mode: 'sc', seed: 11, attractors: 900, crownShape: 'dome', crownRadius: 1.1, crownHeight: 1.5, hollow: 0.45, trunkHeight: 0.12, influence: 0.8, kill: 0.2, step: 0.08, tropism: 0.02, jitter: 0.3, thickness: 1.0, leaves: true, crossedCards: true, normalBlend: 0.75, maxIter: 220, pipeExp: 2.3, ao: 0.75, leafTintVar: 0.25, leavesPerNode: 2, leafAngle: 50, leafAspect: 1, lean: 0, gnarl: 0, twigRadius: 0.005, flare: 0.1, radialSegs: 7, simplify: 5, maxNodes: 9000, barkTexWorld: 0.4, leafSize: 0.2, leafDensity: 0.65, leafMaxRadius: 0.018, leafDroop: 0.05, stems: 5, stemSpread: 0.12, stemLean: 0.9, leafStyle: 'broadleaf', barkStyle: 'smooth', leafHue: 115 },
  'Boxwood hedge': { mode: 'sc', seed: 4, attractors: 1500, crownShape: 'box', crownRadius: 0.9, crownHeight: 1.2, hollow: 0, trunkHeight: 0.08, influence: 0.6, kill: 0.16, step: 0.07, tropism: 0.0, jitter: 0.35, thickness: 1.0, leaves: true, crossedCards: true, maxIter: 220, pipeExp: 2.3, ao: 0.75, leafAngle: 50, leafAspect: 1, lean: 0, gnarl: 0, twigRadius: 0.004, flare: 0.05, radialSegs: 6, simplify: 6, maxNodes: 12000, barkTexWorld: 0.3, leafSize: 0.13, leafDensity: 0.75, leafMaxRadius: 0.014, leavesPerNode: 3, normalBlend: 0.85, stems: 6, stemSpread: 0.25, stemLean: 0.5, leafStyle: 'small', barkStyle: 'smooth', leafHue: 120, leafTintVar: 0.15 },
  'Flowering bush': { mode: 'sc', seed: 19, attractors: 900, crownShape: 'dome', crownRadius: 1, crownHeight: 1.4, hollow: 0.4, trunkHeight: 0.1, influence: 0.8, kill: 0.2, step: 0.08, tropism: 0.03, jitter: 0.3, thickness: 1.0, leaves: true, crossedCards: true, normalBlend: 0.75, maxIter: 220, pipeExp: 2.3, ao: 0.75, leafTintVar: 0.25, leavesPerNode: 2, leafAngle: 50, leafAspect: 1, lean: 0, gnarl: 0, twigRadius: 0.005, flare: 0.1, radialSegs: 7, simplify: 5, maxNodes: 9000, barkTexWorld: 0.4, leafSize: 0.22, leafDensity: 0.6, leafMaxRadius: 0.018, stems: 4, stemSpread: 0.1, stemLean: 0.8, flowerRatio: 0.3, leafStyle: 'flowering', barkStyle: 'smooth', leafHue: 110, flowerHue: 330 },
  'Fern clump': { mode: 'ls', seed: 2, axiom: '[&&X]/////[&&X]/////[&&&X]/////[&&X]/////[&&X]/////[&X]', rules: 'X=F+[[X]-X]-F[-FX]+X\nF=FF', iterations: 4, angle: 25, stepLen: 0.045, lengthDecay: 0.95, jitter: 5, tropism: 0.015, thickness: 1.0, leaves: true, maxIter: 220, ao: 0.75, lean: 0, gnarl: 0, stems: 1, twigRadius: 0.003, flare: 0, radialSegs: 5, leafSize: 0.13, leafDensity: 0.55, leafMaxRadius: 0.008, crossedCards: false, normalBlend: 0.5, leafAngle: 70, leafAspect: 0.8, leavesPerNode: 2, simplify: 6, pipeExp: 2.4, barkTexWorld: 0.3, maxNodes: 60000, leafStyle: 'fern', barkStyle: 'smooth', leafHue: 105, leafTintVar: 0.15 },
};
// bushes: every bush defaults to a short trunk (multi-stem clump from the ground)
const BUSH_DEFAULTS = { mode: 'sc', trunkHeight: 0.1, stems: 5, stemSpread: 0.12, stemLean: 0.8, twigRadius: 0.005, flare: 0.1, radialSegs: 7, simplify: 5, maxNodes: 9000, barkTexWorld: 0.4, barkStyle: 'smooth', hollow: 0.4, influence: 0.8, kill: 0.2, step: 0.08, jitter: 0.3, tropism: 0.02 };
const B = (o) => ({ ...TREE_PRESETS['Rounded shrub'], ...BUSH_DEFAULTS, ...o });
Object.assign(TREE_PRESETS, {
  'Juniper': B({ seed: 41, attractors: 1200, crownShape: 'dome', crownRadius: 1.3, crownHeight: 1.1, hollow: 0.2, stems: 7, stemLean: 1.2, tropism: -0.02, leafStyle: 'needle', leafHue: 150, leafSize: 0.3, leafDensity: 0.75, leafAngle: 20, leafAspect: 0.85, leafTintVar: 0.1, leafMaxRadius: 0.018, barkStyle: 'pine' }),
  'Hydrangea': B({ seed: 23, attractors: 900, crownShape: 'dome', crownRadius: 1.0, crownHeight: 1.2, stems: 8, leafStyle: 'hydrangea', leafHue: 112, leafSize: 0.3, leafDensity: 0.5, leafMaxRadius: 0.02, flowerRatio: 0.28, flowerHue: 215 }),
  'Holly': B({ seed: 8, attractors: 1100, crownShape: 'cone', crownRadius: 0.9, crownHeight: 1.8, hollow: 0, stems: 3, stemLean: 0.3, leafStyle: 'holly', leafHue: 125, leafSize: 0.2, leafDensity: 0.7, leafMaxRadius: 0.016, flowerRatio: 0.15, flowerHue: 358, leafTintVar: 0.1 }),
  'Blueberry': B({ seed: 15, attractors: 800, crownShape: 'dome', crownRadius: 0.8, crownHeight: 0.9, stems: 6, gnarl: 0.15, leafStyle: 'berry', leafHue: 105, leafSize: 0.18, leafDensity: 0.6, leafMaxRadius: 0.014, flowerRatio: 0.22, flowerHue: 228 }),
  'Rose bush': B({ seed: 27, attractors: 850, crownShape: 'umbrella', crownRadius: 1.1, crownHeight: 1.3, stems: 6, stemLean: 1.5, tropism: -0.06, leafStyle: 'flowering', leafHue: 115, leafSize: 0.2, leafDensity: 0.55, leafMaxRadius: 0.016, flowerRatio: 0.3, flowerHue: 352 }),
  'Sage scrub': B({ seed: 33, attractors: 700, crownShape: 'dome', crownRadius: 1.2, crownHeight: 0.8, hollow: 0.3, stems: 9, stemLean: 1.4, gnarl: 0.3, barkStyle: 'oak', leafStyle: 'sage', leafHue: 95, leafSize: 0.22, leafDensity: 0.6, leafMaxRadius: 0.016, leafTintVar: 0.12, ao: 0.6 }),
  'Azalea': B({ seed: 52, attractors: 1000, crownShape: 'dome', crownRadius: 0.9, crownHeight: 1.0, hollow: 0.35, stems: 6, leafStyle: 'flowering', leafHue: 118, leafSize: 0.17, leafDensity: 0.7, leafMaxRadius: 0.015, leavesPerNode: 3, flowerRatio: 0.5, flowerHue: 318 }),
});
// ---- recursive-branching presets (EZ-Tree model) ----
const R = (o) => ({ ...TREE_PRESETS['Broadleaf (oak)'], mode: 'rec', treeType: 'deciduous', levels: 3, stems: 1, lean: 0, forceDir: [0, 1, 0], force: 0.01, trellis: { on: false }, simplify: 2, ...o });
const TR = (o) => ({ on: true, show: true, flatten: 0.6, z: -0.12, width: 3.2, height: 2.6, spacing: 0.5, strength: 0.07, maxDist: 1.4, radius: 0.018, ...o });
Object.assign(TREE_PRESETS, {
  'Ash (recursive)': R({ seed: 12, lengths: [4.5, 3.0, 1.3, 0.45], children: [8, 5, 4], angles: [0, 55, 50, 40], starts: [0, 0.45, 0.3, 0.2], gnarls: [0.03, 0.08, 0.12, 0.15], sections: [10, 7, 5, 3], leafSize: 0.32, leafDensity: 0.55, leafMaxRadius: 0.028 }),
  'Aspen (recursive)': R({ seed: 5, lengths: [8, 2.0, 0.9, 0.3], children: [16, 4, 3], angles: [0, 40, 45, 40], starts: [0, 0.5, 0.25, 0.2], gnarls: [0.02, 0.1, 0.14, 0.15], sections: [14, 6, 4, 3], barkStyle: 'aspen', leafHue: 85, leafSize: 0.26, leafMaxRadius: 0.024, pipeExp: 2.5 }),
  'Pine (evergreen recursive)': R({ seed: 9, treeType: 'evergreen', levels: 2, lengths: [9, 3.2, 0.7], children: [44, 7], angles: [0, 100, 45], starts: [0, 0.25, 0.1], gnarls: [0.015, 0.05, 0.1], sections: [16, 6, 3], force: -0.004, leafStyle: 'needle', barkStyle: 'pine', leafHue: 140, leafSize: 0.34, leafDensity: 0.7, leafAngle: 25, leafMaxRadius: 0.03, leafTintVar: 0.12 }),
  'Norway spruce (drop + climb)': R({ seed: 31, treeType: 'evergreen', levels: 2, lengths: [10, 3.4, 0.8], children: [48, 8], angles: [0, 95, 50], starts: [0, 0.2, 0.15], gnarls: [0.01, 0.04, 0.1], sections: [16, 8, 3], force: 0, droop: 0.9, climb: 0.8, leafStyle: 'needle', barkStyle: 'pine', leafHue: 135, leafSize: 0.34, leafDensity: 0.7, leafAngle: 25, leafMaxRadius: 0.03, leafTintVar: 0.12 }),
  'Coast redwood': R({ seed: 41, treeType: 'evergreen', levels: 2, lengths: [16, 3.0, 0.7], children: [60, 6], angles: [0, 95, 45], starts: [0, 0.35, 0.15], gnarls: [0.01, 0.05, 0.1], sections: [20, 6, 3], droop: 0.4, climb: 0.3, barkStyle: 'redwood', leafStyle: 'needle', leafHue: 128, leafSize: 0.4, leafDensity: 0.6, leafAngle: 25, leafMaxRadius: 0.035, pipeExp: 2.0, twigRadius: 0.014 }),
  'Eucalyptus': R({ seed: 43, lengths: [7, 3.5, 1.4, 0.5], children: [7, 4, 4], angles: [0, 35, 45, 40], starts: [0, 0.5, 0.3, 0.2], gnarls: [0.05, 0.1, 0.12, 0.15], sections: [12, 7, 5, 3], force: 0.008, barkStyle: 'eucalyptus', leafStyle: 'willow', leafHue: 150, leafTintVar: 0.2, leafSize: 0.3, leafDensity: 0.45, leafMaxRadius: 0.025 }),
  'London plane': R({ seed: 47, lengths: [5, 3.6, 1.6, 0.5], children: [7, 5, 4], angles: [0, 50, 48, 40], starts: [0, 0.4, 0.3, 0.2], gnarls: [0.04, 0.09, 0.12, 0.15], sections: [10, 8, 5, 3], force: 0.01, barkStyle: 'plane', leafStyle: 'maple', leafHue: 95, leafSize: 0.38, leafDensity: 0.5, leafMaxRadius: 0.03 }),
  'European beech': R({ seed: 53, lengths: [5.5, 3.2, 1.4, 0.5], children: [9, 5, 4], angles: [0, 50, 45, 45], starts: [0, 0.35, 0.25, 0.2], gnarls: [0.02, 0.06, 0.1, 0.12], sections: [10, 8, 5, 3], force: 0.004, droop: 0.25, barkStyle: 'beech', leafStyle: 'broadleaf', leafHue: 100, leafSize: 0.28, leafDensity: 0.6, leafMaxRadius: 0.026 }),
  'Cork oak': R({ seed: 59, lengths: [3, 3.2, 1.5, 0.45], children: [6, 5, 4], angles: [0, 60, 55, 45], starts: [0, 0.6, 0.3, 0.2], gnarls: [0.08, 0.14, 0.16, 0.16], sections: [8, 8, 5, 3], force: 0.006, barkStyle: 'cork', leafStyle: 'small', leafHue: 112, leafSize: 0.24, leafDensity: 0.6, leafMaxRadius: 0.024, pipeExp: 2.1 }),
  'Shagbark hickory': R({ seed: 61, lengths: [6.5, 3.0, 1.3, 0.45], children: [8, 5, 4], angles: [0, 45, 45, 40], starts: [0, 0.45, 0.3, 0.2], gnarls: [0.03, 0.08, 0.12, 0.14], sections: [12, 7, 5, 3], force: 0.01, barkStyle: 'shagbark', leafStyle: 'broadleaf', leafHue: 90, leafSize: 0.32, leafDensity: 0.5, leafMaxRadius: 0.028 }),
  'Wind-swept cypress': R({ seed: 17, lengths: [4, 2.4, 1.0, 0.35], children: [9, 5, 3], angles: [0, 45, 45, 40], starts: [0, 0.3, 0.2, 0.2], gnarls: [0.06, 0.12, 0.15, 0.15], sections: [10, 7, 5, 3], forceDir: [1, 0.15, 0.2], force: 0.03, lean: 0.25, leafStyle: 'needle', barkStyle: 'pine', leafHue: 135, leafSize: 0.3, leafDensity: 0.7, leafAngle: 25 }),
  'Weeping cherry (recursive)': R({ seed: 23, barkStyle: 'cherry', lengths: [2.6, 2.6, 1.6, 0.6], children: [7, 6, 5], angles: [0, 50, 40, 30], starts: [0, 0.5, 0.2, 0.2], gnarls: [0.04, 0.08, 0.1, 0.1], sections: [8, 8, 7, 4], force: -0.035, leafStyle: 'flowering', flowerRatio: 0.55, flowerHue: 335, leafHue: 110, leafSize: 0.26, barkHue: 28 }),
  'Espalier pear (trellis)': R({ seed: 4, lengths: [2.4, 1.6, 0.6, 0.25], children: [9, 4, 3], angles: [0, 72, 60, 50], starts: [0, 0.2, 0.2, 0.2], gnarls: [0.02, 0.04, 0.1, 0.12], sections: [10, 9, 5, 3], force: 0, trellis: TR({}), leafSize: 0.22, leafDensity: 0.6, leafMaxRadius: 0.02, twigRadius: 0.008 }),
  // ---- bushes on the recursive model ----
  'EZ bush (recursive)': R({ ...BUSH_DEFAULTS, mode: 'rec', canopy: 'cards', leafFill: 0.4, seed: 8, stems: 5, stemSpread: 0.1, stemLean: 0.7, lengths: [0.9, 0.7, 0.35, 0.12], children: [4, 3, 2], angles: [0, 35, 55, 50], starts: [0, 0.3, 0.25, 0.2], gnarls: [0.06, 0.1, 0.14, 0.15], sections: [6, 5, 4, 3], force: 0.006, leafSize: 0.18, leafDensity: 0.7, leafMaxRadius: 0.016, leavesPerNode: 2, sprig: { n: 7, shape: 'ovate', len: 0.3 } }),
  'Climbing rose (trellis)': R({ ...BUSH_DEFAULTS, mode: 'rec', canopy: 'cards', seed: 14, stems: 3, stemSpread: 0.08, stemLean: 0.25, lengths: [1.6, 0.8, 0.35, 0.12], children: [6, 4, 3], angles: [0, 55, 50, 45], starts: [0, 0.2, 0.2, 0.2], gnarls: [0.05, 0.08, 0.12, 0.12], sections: [9, 6, 4, 3], force: 0, trellis: TR({ width: 1.6, height: 2.0, spacing: 0.4, z: -0.1, strength: 0.09, maxDist: 1.0, radius: 0.012 }), leafStyle: 'flowering', flowerRatio: 0.4, flowerHue: 350, leafSize: 0.15, leafDensity: 0.65, leafMaxRadius: 0.012 }),
  // ---- Arbor shrubs: multi-stem clumps with sprig cards (one card = a twig of 6–16 leaves) ----
  'Hazel': B({ canopy: 'cards', leafFill: 0.35, seed: 61, attractors: 900, crownShape: 'ellipsoid', crownRadius: 0.9, crownHeight: 1.6, stems: 6, stemLean: 0.9, leafSize: 0.4, leafDensity: 0.35, leavesPerNode: 1, leafHue: 95, sprig: { n: 7, shape: 'ovate', len: 0.32, spread: 55 } }),
  'Salal': B({ canopy: 'cards', seed: 62, attractors: 800, crownShape: 'dome', crownRadius: 0.8, crownHeight: 1.0, stems: 5, leafSize: 0.28, leafDensity: 0.4, leavesPerNode: 1, leafHue: 118, sprig: { n: 8, shape: 'ovate', len: 0.3, spread: 55 } }),
  'Rosemary': B({ canopy: 'cards', seed: 63, attractors: 900, crownShape: 'ellipsoid', crownRadius: 0.55, crownHeight: 0.85, stems: 8, stemLean: 0.5, tropism: 0.05, leafSize: 0.22, leafDensity: 0.45, leavesPerNode: 1, leafHue: 120, leafTintVar: 0.1, sprig: { n: 16, shape: 'lance', len: 0.16, spread: 45, opposite: true, flowers: { n: 6, size: 0.08, hue: 230 } } }),
  'Thorn scrub': B({ canopy: 'cards', seed: 64, attractors: 700, crownShape: 'umbrella', crownRadius: 1.0, crownHeight: 1.2, stems: 4, stemLean: 1.0, gnarl: 0.25, jitter: 0.5, leafSize: 0.34, leafDensity: 0.35, leavesPerNode: 1, leafHue: 78, barkStyle: 'oak', sprig: { n: 6, shape: 'bipinnate', len: 0.3, spread: 55 } }),
  'Creosote bush': B({ canopy: 'cards', seed: 65, attractors: 800, crownShape: 'dome', crownRadius: 0.9, crownHeight: 1.2, stems: 7, stemLean: 1.1, leafSize: 0.24, leafDensity: 0.45, leavesPerNode: 1, leafHue: 82, leafTintVar: 0.2, sprig: { n: 14, shape: 'elliptic', len: 0.12, spread: 50, flowers: { n: 4, size: 0.08, hue: 52 } } }),
});
const BUSH_PRESETS = ['Rounded shrub', 'Boxwood hedge', 'Flowering bush', 'Fern clump', 'Juniper', 'Hydrangea', 'Holly', 'Blueberry', 'Rose bush', 'Sage scrub', 'Azalea', 'Hazel', 'Salal', 'Rosemary', 'Thorn scrub', 'Creosote bush', 'EZ bush (recursive)', 'Climbing rose (trellis)'];

// grow the branch graph of a tree preset (mode 'sc' | 'ls' | 'rec'; palms and succulents have their own builders)
function growTree(p) {
  return p.mode === 'ls' ? growLSystem(p) : p.mode === 'rec' ? growRecursive(p) : growSpaceColonization(p);
}
const generateTree = (p, lod = 0) => meshTree(growTree(p), p, lod);

// Rock core: procedural rock mesh, fractal crack growth, Voronoi fracture and simple rigid bodies.
// Pure JS (no three.js, no DOM). Reuses the seeded rng and the recursive branch grower from DynamicPlants.

const STRIDE = 12;           // triangle soup vertex: px py pz  nx ny nz  u v  inner  qx qy qz   (inner: 0 outer, .5 rock matrix under crystals, 1 fracture face)
// q is the vertex's position on the undeformed, star-shaped rock. Cracks live in a cube map looked up by q's direction.
const TRI = STRIDE * 3;

/* ---------- 3D value noise ---------- */
function h3(x, y, z, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vn3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(xi, yi, zi, s), h3(xi + 1, yi, zi, s), u), L(h3(xi, yi + 1, zi, s), h3(xi + 1, yi + 1, zi, s), u), v),
    L(L(h3(xi, yi, zi + 1, s), h3(xi + 1, yi, zi + 1, s), u), L(h3(xi, yi + 1, zi + 1, s), h3(xi + 1, yi + 1, zi + 1, s), u), v), w);
}
function fbm3(x, y, z, o, s) { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * vn3(x, y, z, s + i * 131); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return t / n; }
const ss01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

/* ---------- rock shape: a lumpy sphere chiselled by random planes, then roughened ----------
   The surface is r(direction) from the centre, so the rock is star-shaped: every surface point is
   identified by its direction. Cracks (a cube map) and the texture atlas both rely on that. */
function makeShape(P) {
  if (CRYSTAL_FORMS.includes(P.form)) return makeCrystals(P);
  const rng = makeRng((P.seed | 0) * 7919 + 13), planes = [];
  const nF = Math.round(P.facets);
  for (let i = 0; i < nF; i++) { const n = rng.unitVec(); planes.push([n[0], n[1], n[2], 1 - P.cut * rng.range(.12, .6)]); }
  const k = .02 + .3 * (1 - P.sharp), s = P.seed | 0;
  const sx = 1 + P.elong, sy = 1 - .6 * P.flat;
  const radius = (x, y, z) => {
    let r = 1 + P.lumps * 1.1 * (fbm3(x * 1.4 + 9.1, y * 1.4 + 3.7, z * 1.4 + 5.3, 3, s) - .5);
    for (const p of planes) { const d = x * p[0] + y * p[1] + z * p[2]; if (d > .05) r = smin(r, Math.min(3, p[3] / d), k); }
    r *= 1 + P.rough * (.45 * (fbm3(x * 4.2, y * 4.2, z * 4.2, 4, s + 50) - .5) + .12 * (fbm3(x * 15, y * 15, z * 15, 2, s + 90) - .5));
    return r;
  };
  // param(d): the star-shaped rock (every surface point is identified by its direction; cracks and the atlas rely on that)
  // point(d): the same point after the form's bend / taper, so arches and spires keep sphere topology
  const F = P.form || 'boulder', cv = P.curve ?? 1, mixf = (a, b, t) => a + (b - a) * t;
  const PS = { boulder: [sx, sy, 1], slab: [1.25 * sx, .42 * sy / cv, 1.1], cliff: [3, 2.1 * cv, .7], canyon: [3.3, 2.5 * cv, .62], tilted: [2.6 * sx, .42, 1.9], spire: [.7, 2.6 * cv, .7], hoodoo: [.8, 2.1 * cv, .8], arch: [3, .62, .72], horn: [.62, 2.6, .62] }[F] || [sx, sy, 1];
  // walls are squared off (a superellipsoid) so they read as a block of bedrock rather than a pebble
  const box = { cliff: 6, canyon: 7, tilted: 5 }[F] || 0;
  const param = (d) => { let r = radius(d[0], d[1], d[2]); if (box) r *= Math.min(1.75, 1 / Math.pow(Math.abs(d[0]) ** box + Math.abs(d[1]) ** box + Math.abs(d[2]) ** box, 1 / box)); return [d[0] * r * PS[0], d[1] * r * PS[1], d[2] * r * PS[2]]; };
  const deform = (q) => {
    if (F === 'cliff' || F === 'canyon') {
      // a wall of rock: stepped strata ledges and rain gullies on the front face, leaning back, with a talus foot
      const t = q[1] / PS[1], fr = Math.max(0, q[2] / PS[2]), bands = F === 'canyon' ? 7 : 4;
      const u = (t + 1) * bands + .6 * (vn3(q[0] * 1.3, q[1] * .4, 3.1, s + 7) - .5), fl = u - Math.floor(u), stair = Math.floor(u) + ss01(F === 'canyon' ? .82 : .7, 1, fl);
      const ledge = (F === 'canyon' ? .42 : .34) * PS[2] * (stair - u + .5) * (.6 + .8 * vn3(q[0] * .9, Math.floor(u), 1.7, s + 8));
      const gully = (F === 'canyon' ? .2 : .3) * PS[2] * ss01(.55, .9, vn3(q[0] * 2.6 + .8 * vn3(q[1], 0, 0, s + 9), q[1] * .25, 5.3, s + 10));
      const foot = 1 + .55 * ss01(-.55, -1, t), lean = -.16 * (t + 1) * PS[2];
      return [q[0] * (1 + .08 * ss01(-.6, -1, t)), q[1], (q[2] + fr * (ledge - gully)) * (q[2] > 0 ? foot : 1) + lean];
    }
    if (F === 'tilted') {
      // a tabular slab broken off a mountainside: stepped bedding on its top, tipped up and twisted
      const top = Math.max(0, q[1] / PS[1]), u = q[2] / PS[2] * 2.5 + .5 * (vn3(q[0] * 1.2, 0, 2.2, s + 11) - .5), fl = u - Math.floor(u);
      const y = q[1] + top * .5 * PS[1] * (Math.floor(u) + ss01(.75, 1, fl) - u), a = .42 * cv, b = .14 * cv, c = Math.cos(a), sn = Math.sin(a);
      const y1 = y * c - q[2] * sn, z1 = y * sn + q[2] * c;
      return [q[0] * Math.cos(b) - y1 * Math.sin(b), q[0] * Math.sin(b) + y1 * Math.cos(b), z1];
    }
    if (F === 'spire') { const t = Math.min(1, Math.max(0, q[1] / (2 * PS[1]) + .5)), f = mixf(1.5, .38, Math.pow(t, 1.15)); return [q[0] * f + .3 * t * t, q[1], q[2] * f]; }
    if (F === 'hoodoo') { const t = Math.min(1, Math.max(0, q[1] / (2 * PS[1]) + .5)), f = .95 - .5 * Math.exp(-(((t - .45) / .2) ** 2)) + .55 * Math.exp(-(((t - .82) / .13) ** 2)); return [q[0] * f, q[1], q[2] * f]; }
    if (F === 'arch') { const Rc = PS[0] / Math.min(2.2, 1.72 * cv), th = q[0] / Rc, rr = Rc + q[1]; return [rr * Math.sin(th), rr * Math.cos(th), q[2]]; }
    if (F === 'horn') { const t = Math.min(1, Math.max(0, q[1] / (2 * PS[1]) + .5)), f = mixf(1.5, .22, t), Rc = PS[1] / Math.min(1.5, .62 * cv), th = (q[1] + PS[1]) / Rc, rr = Rc - q[0] * f; return [Rc - rr * Math.cos(th), rr * Math.sin(th), q[2] * f]; }
    return q;
  };
  const point = (d) => deform(param(d));
  return { radius, point, param };
}

/* ---------- crystal formations ----------
   Each crystal is a convex body (a hexagonal prism with a pyramid tip, or a cube) that contains the centre.
   A union of convex bodies that all contain the centre is star-shaped, so the surface along direction d is
   simply the farthest exit point over all bodies: exact flat facets with no mesh booleans. */
const CRYSTAL_FORMS = ['cluster', 'point', 'druze', 'burst', 'cubic', 'geode'];
const exitDist = (planes, d) => { let t = 1e9; for (const p of planes) { const k = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (k > 1e-6) { const q = p[3] / k; if (q < t) t = q; } } return t; };
function prism(a, w, L, T, back, c, twist) {
  let u = v3.perp(a); const v0 = v3.cross(a, u); u = v3.add(v3.mul(u, Math.cos(twist)), v3.mul(v0, Math.sin(twist))); const v = v3.cross(a, u), pl = [];
  const tl = Math.hypot(T, w), apex = v3.add(c, v3.mul(a, L));
  for (let k = 0; k < 6; k++) {
    const th = k * Math.PI / 3, n = v3.add(v3.mul(u, Math.cos(th)), v3.mul(v, Math.sin(th)));
    pl.push([n[0], n[1], n[2], w + v3.dot(n, c)]);
    const N = v3.add(v3.mul(n, T / tl), v3.mul(a, w / tl)); pl.push([N[0], N[1], N[2], v3.dot(N, apex)]);
  }
  pl.push([-a[0], -a[1], -a[2], back]); return pl;
}
function cube(R, h, c) { const pl = []; for (const e of R) for (const sg of [1, -1]) { const n = v3.mul(e, sg); pl.push([n[0], n[1], n[2], h + v3.dot(n, c)]); } return pl; }
/* split geode half: a rough rock with a flat top and a hemispherical cavity lined with faceted crystal points.
   The centre sits deep below the cavity, so every ray from it crosses the lining once: still star-shaped. */
function makeGeode(P) {
  const rng = makeRng((P.seed | 0) * 7919 + 41), s = P.seed | 0, cv = P.curve ?? 1, D = .55, rc = .44 * (.85 + .3 * (1 - P.flat)), ro = .85, fy = .88, cosC = D / Math.hypot(D, rc);
  const seeds = [], N = 120 + Math.round(P.facets) * 12, rho = 1.35 * Math.sqrt(2 * Math.PI * (1 - cosC) / (Math.PI * N)), up = [0, 1, 0];
  for (let i = 0; i < N; i++) {
    const c = Math.acos(1 - rng() * (1 - cosC)), ph = 6.2832 * rng(), d = [Math.sin(c) * Math.cos(ph), Math.cos(c), Math.sin(c) * Math.sin(ph)];
    const u = v3.norm(v3.perp(d)), v = v3.cross(d, u), tw = rng() * 1.05;
    seeds.push({ d, u: v3.add(v3.mul(u, Math.cos(tw)), v3.mul(v, Math.sin(tw))), v: v3.add(v3.mul(v, Math.cos(tw)), v3.mul(u, -Math.sin(tw))), r: rho * rng.range(.7, 1.3), h: (.025 + .05 * cv * rng()) * (1 - .5 * P.cut * rng()) * (.5 + P.sharp) });
  }
  const C60 = Math.cos(Math.PI / 3), S60 = Math.sin(Math.PI / 3);
  const bump = (d) => { let b = 0; for (const q of seeds) { const k = d[0] * q.d[0] + d[1] * q.d[1] + d[2] * q.d[2]; if (k < .97) continue; const x = v3.dot(d, q.u), y = v3.dot(d, q.v), hx = Math.max(Math.abs(x), Math.abs(x * C60 + y * S60), Math.abs(x * C60 - y * S60)) / S60, t = q.h * (1 - hx / q.r); if (t > b) b = t; } return b; };
  const outer = (d) => { let r = ro / Math.sqrt(d[0] * d[0] + (d[1] / fy) ** 2 + d[2] * d[2]) * (1 + P.lumps * .8 * (fbm3(d[0] * 2 + 3, d[1] * 2 + 1, d[2] * 2 + 7, 3, s) - .5) + P.rough * .25 * (fbm3(d[0] * 9, d[1] * 9, d[2] * 9, 2, s + 4) - .5)); if (d[1] > 1e-4) r = Math.min(r, D / d[1]); return r; };
  const bowl = (d) => { if (d[1] <= 0) return -1; const b = D * d[1], disc = b * b - (D * D - rc * rc); if (disc <= 0) return -1; const t = b - Math.sqrt(disc); return t > 0 && t * d[1] <= D + 1e-6 ? t : -1; };
  const param = (d) => { const t = bowl(d), r = t > 0 ? t + bump(d) : outer(d); return [d[0] * r, d[1] * r, d[2] * r]; };
  return { radius: () => 1, point: param, param, isMatrix: (d) => bowl(d) < 0 };
}
function makeCrystals(P) {
  if (P.form === 'geode') return makeGeode(P);
  const rng = makeRng((P.seed | 0) * 7919 + 29), F = P.form, s = P.seed | 0, cv = P.curve ?? 1, cnt = Math.max(1, Math.round(P.facets)), bodies = [], up = [0, 1, 0];
  const cone = (ax, ang) => { const t = ang * Math.sqrt(rng()), ph = 6.2832 * rng(), u = v3.perp(ax), w = v3.cross(ax, u); return v3.norm(v3.add(v3.mul(ax, Math.cos(t)), v3.mul(v3.add(v3.mul(u, Math.cos(ph)), v3.mul(w, Math.sin(ph))), Math.sin(t)))); };
  const lat = (a, w) => { const u = v3.perp(a), v = v3.cross(a, u), r = w * .6 * Math.sqrt(rng()), ph = 6.2832 * rng(); return v3.add(v3.mul(u, r * Math.cos(ph)), v3.mul(v, r * Math.sin(ph))); };
  const crystal = (a, w, L) => { const T = w * (.6 + 2.6 * P.sharp) * rng.range(.7, 1.3); bodies.push(prism(a, w, Math.max(L, T * 1.2), T, w * 1.5, lat(a, w), rng() * 6.28)); };
  let r0 = .3, fy = .6, cut = 9;
  if (F === 'cluster') {
    const spread = .35 + 1.05 * P.flat;
    for (let i = 0; i < cnt; i++) { const L = cv * (.55 + .5 * rng()) * (1 - .6 * P.cut * rng()), w = (.05 + .1 * P.elong) * rng.range(.65, 1.35); crystal(cone(up, spread), w, L); }
  } else if (F === 'point') {
    r0 = .22; crystal(cone(up, .12), .16 + .12 * P.elong, 1.45 * cv);
    for (let i = 1; i < cnt; i++) crystal(cone(up, .5 + .8 * P.flat), (.04 + .07 * P.elong) * rng.range(.6, 1.3), cv * rng.range(.3, .75) * (1 - .5 * P.cut * rng()));
  } else if (F === 'druze') {
    r0 = .8; fy = .8; cut = .42;   // the cut sits high so the flat face is broad and sees the centre at a steep angle
    // crystals lining the cut face: each long enough to poke just through the flat top, wherever it points
    for (let i = 0; i < cnt * 12 + 40; i++) { const a = cone(up, .9 + .12 * P.flat), cs = Math.max(a[1], .55); crystal(a, (.03 + .04 * P.elong) * rng.range(.7, 1.3), (cut + (.04 + .1 * cv * rng()) * (1 - .4 * P.cut * rng())) / cs); }
  } else if (F === 'burst') {
    r0 = .14; fy = 1;
    for (let i = 0; i < cnt * 2 + 6; i++) crystal(rng.unitVec(), (.025 + .045 * P.elong) * rng.range(.7, 1.3), cv * .95 * (1 - .55 * P.cut * rng()));
  } else if (F === 'cubic') {
    r0 = .2;
    for (let i = 0; i < Math.min(16, 2 + Math.round(cnt / 2)); i++) {
      const tw = (1 - P.sharp) * Math.PI, ax = rng.unitVec(), ang = tw * rng.signed(), q = (x) => { const c = Math.cos(ang), sn = Math.sin(ang), d = v3.dot(ax, x); return v3.add(v3.add(v3.mul(x, c), v3.mul(v3.cross(ax, x), sn)), v3.mul(ax, d * (1 - c))); };
      const h = cv * (.16 + .2 * rng()) * (1 + .5 * P.elong), c = v3.mul(rng.unitVec(), h * .8 * Math.sqrt(rng()));
      c[1] = Math.abs(c[1]) * (1 - P.flat) + h * .3; bodies.push(cube([q([1, 0, 0]), q([0, 1, 0]), q([0, 0, 1])], h, c));
    }
  }
  const lumps = P.lumps, base = (d) => {
    let r = r0 / Math.sqrt(d[0] * d[0] + (d[1] / fy) ** 2 + d[2] * d[2]) * (1 + lumps * .9 * (fbm3(d[0] * 2 + 3, d[1] * 2 + 1, d[2] * 2 + 7, 3, s) - .5) + P.rough * .2 * (fbm3(d[0] * 9, d[1] * 9, d[2] * 9, 2, s + 4) - .5));
    if (d[1] > 1e-4) r = Math.min(r, cut / d[1]); return r;
  };
  const crys = (d) => { let r = 0; for (const b of bodies) { const t = exitDist(b, d); if (t > r) r = t; } return r; };
  const param = (d) => { const r = Math.max(base(d), crys(d)); return [d[0] * r, d[1] * r, d[2] * r]; };
  return { radius: () => 1, point: param, param, isMatrix: (d) => base(d) >= crys(d) };
}

const FACES = [(a, b) => [1, b, -a], (a, b) => [-1, b, a], (a, b) => [a, 1, -b], (a, b) => [a, -1, b], (a, b) => [a, b, 1], (a, b) => [-a, b, -1]];
const ATLAS_PAD = .02;
/* ---------- cut gems: one convex solid made of facet planes, built as an exact low-poly mesh ----------
   Every facet plane becomes one flat polygon of the solid.
   Facets are described as tiers: a plane at horizontal angle th that passes radius R0 at height y0 and R1 at y1. */
const GEM_CUTS = { brilliant: 'Round brilliant', emerald: 'Emerald cut', hexagon: 'Hexagon', longhex: 'Long hexagon', trillion: 'Trillion', pentagon: 'Pentagon', pyramid: 'Pyramid' };
function gemPlanes(P) {
  const cut = P.gemcut || 'brilliant', t = P.table ?? .55, hc = P.crown ?? .3, pd = P.pav ?? .85, g = .05, pl = [];
  const tier = (th, y0, R0, y1, R1) => { const k = (R0 - R1) / (y1 - y0), n = [Math.cos(th), k, Math.sin(th)], l = Math.hypot(n[0], n[1], n[2]); pl.push([n[0] / l, n[1] / l, n[2] / l, (R0 + k * y0) / l]); };
  const ring = (N, rot, R = 1) => Array.from({ length: N }, (_, i) => [rot + i * 2 * Math.PI / N, R]);
  let girdle, crownSteps = 1, pavSteps = 1, keel = 0, apexTop = false;
  if (cut === 'brilliant') {
    const main = ring(8, Math.PI / 8), half = ring(16, 0);
    for (const [th] of ring(16, 0)) tier(th, 0, 1, g, 1);
    for (const [th] of main) tier(th, g, 1.0, hc, t);                 // bezel facets
    for (const [th] of half) tier(th, g, 1.0, hc * .55, (1 + t) * .5 + .04);   // upper girdle facets
    for (const [th] of ring(8, Math.PI / 8)) tier(th, hc * .55, 1, hc, t * .92);   // star facets
    pl.push([0, 1, 0, hc]);
    for (const [th] of main) tier(th, 0, 1, -pd, 0);                  // pavilion mains to a point
    for (const [th] of half) tier(th, 0, 1.0, -pd * .55, .5);         // lower girdle facets
    return pl;
  }
  if (cut === 'emerald') { girdle = [...ring(4, 0), ...ring(4, Math.PI / 4, 1.22)]; crownSteps = 3; pavSteps = 3; keel = .12; }
  else if (cut === 'hexagon' || cut === 'longhex') girdle = ring(6, 0);
  else if (cut === 'pentagon') girdle = ring(5, -Math.PI / 2);
  else if (cut === 'trillion') girdle = [...ring(3, -Math.PI / 2), ...ring(3, Math.PI / 2, 1.75)];
  else if (cut === 'pyramid') { girdle = ring(4, Math.PI / 4); apexTop = true; }
  for (const [th, R] of girdle) {
    tier(th, -g, R, g, R);
    if (apexTop) { tier(th, g, R, hc * 3.2, 0); continue; }
    for (let i = 0; i < crownSteps; i++) { const a = i / crownSteps, b = (i + 1) / crownSteps; tier(th, g + (hc - g) * a, R * (1 - (1 - t) * a), g + (hc - g) * b, R * (1 - (1 - t) * b)); }
    for (let i = 0; i < pavSteps; i++) { const a = i / pavSteps, b = (i + 1) / pavSteps, f = (x) => R * (1 - (1 - keel) * Math.pow(x, pavSteps > 1 ? .8 : 1)); tier(th, -g - (pd - g) * a, f(a), -g - (pd - g) * b, f(b)); }
  }
  if (!apexTop) pl.push([0, 1, 0, hc]);
  pl.push([0, -1, 0, apexTop ? g * 4 : pd]);
  return pl;
}
// each facet is its plane's polygon clipped by every other plane (Sutherland-Hodgman), fan-triangulated: an exact, clean mesh
function polyhedronSoup(planes) {
  const tris = [];
  for (let i = 0; i < planes.length; i++) {
    const n = planes[i].slice(0, 3), c = v3.mul(n, planes[i][3]), u = v3.norm(v3.perp(n)), w = v3.cross(n, u), B = 20;
    let poly = [[-B, -B], [B, -B], [B, B], [-B, B]].map(([a, b]) => v3.add(c, v3.add(v3.mul(u, a), v3.mul(w, b))));
    for (let j = 0; j < planes.length && poly.length >= 3; j++) {
      if (j === i) continue; const pj = planes[j], out = [], dist = (p) => p[0] * pj[0] + p[1] * pj[1] + p[2] * pj[2] - pj[3];
      for (let k = 0; k < poly.length; k++) {
        const A = poly[k], Bp = poly[(k + 1) % poly.length], da = dist(A), db = dist(Bp);
        if (da <= 1e-9) out.push(A); if ((da <= 1e-9) !== (db <= 1e-9)) out.push(v3.lerp(A, Bp, da / (da - db)));
      }
      poly = out;
    }
    if (poly.length < 3) continue;
    let area = 0; for (let k = 1; k + 1 < poly.length; k++) area += v3.len(v3.cross(v3.sub(poly[k], poly[0]), v3.sub(poly[k + 1], poly[0])));
    if (area < 1e-8) continue;
    poly = poly.filter((p, k) => v3.len(v3.sub(p, poly[(k + 1) % poly.length])) > 1e-7);   // clipping can leave doubled points
    for (let k = 1; k + 1 < poly.length; k++) { if (v3.len(v3.cross(v3.sub(poly[k], poly[0]), v3.sub(poly[k + 1], poly[0]))) > 1e-10) tris.push([poly[0], poly[k], poly[k + 1], n]); }
  }
  const s = new Float32Array(tris.length * 3 * STRIDE); let o = 0;
  for (const [a, b, d, n] of tris) for (const p of [a, b, d]) { s.set([p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, 0, p[0], p[1], p[2]], o); o += STRIDE; }
  return { soup: s, nTri: tris.length };
}
function makeGem(P) {
  const L = P.glen || (P.gemcut === 'longhex' ? 2.2 : P.gemcut === 'emerald' ? 1.4 : 1);   // 0 = the cut's own proportions
  const m = polyhedronSoup(gemPlanes(P).map((p) => { const n = [p[0] / L, p[1], p[2]], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l, p[3] / l]; }));
  const s = m.soup, nV = m.nTri * 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nV; i++) for (let c = 0; c < 3; c++) { const x = s[i * STRIDE + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), k = P.size / ext, mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], E = ext * k * .5 + 1e-6;
  const position = new Float32Array(nV * 3), normal = new Float32Array(nV * 3), param = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), index = new Uint32Array(nV), matrix = new Float32Array(nV);
  for (let t = 0; t < m.nTri; t++) {
    const o = t * 3 * STRIDE, n = [s[o + 3], s[o + 4], s[o + 5]], ax = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
    // flat facets get a box projection into the atlas: one cell per dominant direction (convex, so no overlaps within a cell)
    const d = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2, f = d * 2 + (n[d] < 0 ? 1 : 0), cx = [0, 1, 2, 0, 1, 2][f], cy = f < 3 ? 0 : 1;
    for (let v = 0; v < 3; v++) {
      const i = t * 3 + v, q = o + v * STRIDE, p = [(s[q] - mid[0]) * k, (s[q + 1] - mid[1]) * k, (s[q + 2] - mid[2]) * k];
      position.set(p, i * 3); param.set(p, i * 3); normal.set(n, i * 3); index[i] = i;
      const a = d === 0 ? [p[2], p[1]] : d === 1 ? [p[0], p[2]] : [p[0], p[1]];
      uv[i * 2] = (cx + ATLAS_PAD + (.5 + a[0] / (2 * E)) * (1 - 2 * ATLAS_PAD)) / 3; uv[i * 2 + 1] = (cy + ATLAS_PAD + (.5 + a[1] / (2 * E)) * (1 - 2 * ATLAS_PAD)) / 2;
    }
  }
  return { position, normal, param, uv, index, matrix, minY: (lo[1] - mid[1]) * k, height: (hi[1] - lo[1]) * k, maxR: ext * k * .6 };
}

/* indexed cube-sphere mesh with atlas UVs (3 x 2 cells, one per cube face). P.size = the rock's largest dimension. */
function generateRock(P) {
  if (P.form === 'gem') return makeGem(P);
  const n = Math.max(4, Math.round(P.detail)), shape = makeShape(P), per = (n + 1) * (n + 1), V = per * 6;
  const matrix = new Float32Array(V), position = new Float32Array(V * 3), normal = new Float32Array(V * 3), param = new Float32Array(V * 3), uv = new Float32Array(V * 2), index = new Uint32Array(6 * n * n * 6);
  const e = .6 * (Math.PI / 2) / n;   // normal probe matched to the grid, so detail finer than the mesh cannot flip normals
  let ii = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let f = 0; f < 6; f++) {
    const cx = f % 3, cy = (f / 3) | 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const a = Math.tan((i / n * 2 - 1) * Math.PI / 4), b = Math.tan((j / n * 2 - 1) * Math.PI / 4);
      const d = v3.norm(FACES[f](a, b)), p = shape.point(d), k = f * per + j * (n + 1) + i;
      const t1 = v3.perp(d), t2 = v3.cross(d, t1);
      const du = v3.sub(shape.point(v3.norm(v3.add(d, v3.mul(t1, e)))), shape.point(v3.norm(v3.sub(d, v3.mul(t1, e)))));
      const dv = v3.sub(shape.point(v3.norm(v3.add(d, v3.mul(t2, e)))), shape.point(v3.norm(v3.sub(d, v3.mul(t2, e)))));
      position.set(p, k * 3); normal.set(v3.norm(v3.cross(du, dv)), k * 3); param.set(shape.param(d), k * 3); if (shape.isMatrix) matrix[k] = shape.isMatrix(d) ? 1 : 0;
      uv[k * 2] = (cx + ATLAS_PAD + (i / n) * (1 - 2 * ATLAS_PAD)) / 3; uv[k * 2 + 1] = (cy + ATLAS_PAD + (j / n) * (1 - 2 * ATLAS_PAD)) / 2;
      for (let c = 0; c < 3; c++) { if (p[c] < lo[c]) lo[c] = p[c]; if (p[c] > hi[c]) hi[c] = p[c]; }
    }
    // winding: make the face's middle triangle agree with the surface normal, then keep that order for the whole face
    const o = f * per, m0 = o + (n >> 1) * (n + 1) + (n >> 1), at = (k) => [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]], A = at(m0), B = at(m0 + 1), C = at(m0 + n + 1);
    const flip = v3.dot(v3.cross(v3.sub(B, A), v3.sub(C, A)), [normal[m0 * 3], normal[m0 * 3 + 1], normal[m0 * 3 + 2]]) < 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = o + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      if (flip) { index[ii++] = a; index[ii++] = c; index[ii++] = b; index[ii++] = b; index[ii++] = c; index[ii++] = d; }
      else { index[ii++] = a; index[ii++] = b; index[ii++] = c; index[ii++] = b; index[ii++] = d; index[ii++] = c; }
    }
  }
  // centre on the bounding box and scale so the largest dimension is P.size
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), k = P.size / ext, mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  for (let i = 0; i < V; i++) for (let c = 0; c < 3; c++) { position[i * 3 + c] = (position[i * 3 + c] - mid[c]) * k; param[i * 3 + c] *= k; }
  return { position, normal, param, uv, index, matrix, minY: (lo[1] - mid[1]) * k, height: (hi[1] - lo[1]) * k, maxR: ext * k * .6 };
}
function toSoup(g) {
  const nTri = g.index.length / 3, s = new Float32Array(nTri * TRI);
  for (let i = 0; i < g.index.length; i++) { const v = g.index[i], o = i * STRIDE; s[o] = g.position[v * 3]; s[o + 1] = g.position[v * 3 + 1]; s[o + 2] = g.position[v * 3 + 2]; s[o + 3] = g.normal[v * 3]; s[o + 4] = g.normal[v * 3 + 1]; s[o + 5] = g.normal[v * 3 + 2]; s[o + 6] = g.uv[v * 2]; s[o + 7] = g.uv[v * 2 + 1]; s[o + 8] = g.matrix[v] * .5; s[o + 9] = g.param[v * 3]; s[o + 10] = g.param[v * 3 + 1]; s[o + 11] = g.param[v * 3 + 2]; }
  return { soup: s, nTri };
}

/* ---------- fracture: clip a closed triangle soup by a plane and cap the cut ---------- */
// keeps the side n.p <= d. Returns the same object when nothing is cut away, null when nothing is left.
function clipSoup(m, nx, ny, nz, d) {
  const src = m.soup, nTri = m.nTri, nV = nTri * 3, dist = new Float32Array(nV); let pos = 0, neg = 0;
  for (let i = 0; i < nV; i++) { const o = i * STRIDE, t = src[o] * nx + src[o + 1] * ny + src[o + 2] * nz - d; dist[i] = t; if (t > 1e-7) pos++; else neg++; }
  if (!pos) return m; if (!neg) return null;
  let out = new Float32Array(Math.min(nTri * 3, nTri + 4096) * TRI), on = 0; const edges = [];
  const need = (k) => { if (on + k > out.length) { const b = new Float32Array(Math.max(out.length * 2, on + k)); b.set(out); out = b; } };
  const P = [new Float32Array(STRIDE), new Float32Array(STRIDE), new Float32Array(STRIDE), new Float32Array(STRIDE)];
  for (let t = 0; t < nTri; t++) {
    const b = t * 3, d0 = dist[b], d1 = dist[b + 1], d2 = dist[b + 2];
    const in0 = d0 <= 1e-7, in1 = d1 <= 1e-7, in2 = d2 <= 1e-7;
    if (in0 && in1 && in2) { need(TRI); out.set(src.subarray(t * TRI, t * TRI + TRI), on); on += TRI; continue; }
    if (!in0 && !in1 && !in2) continue;
    let np = 0;
    for (let e = 0; e < 3; e++) {
      const i0 = b + e, i1 = b + (e + 1) % 3, da = dist[i0], db = dist[i1], ia = da <= 1e-7, ib = db <= 1e-7, oa = i0 * STRIDE, ob = i1 * STRIDE;
      if (ia) { P[np].set(src.subarray(oa, oa + STRIDE)); np++; }
      if (ia !== ib) { const k = da / (da - db), q = P[np]; for (let c = 0; c < STRIDE; c++) q[c] = src[oa + c] + (src[ob + c] - src[oa + c]) * k; edges.push(q[0], q[1], q[2], q[9], q[10], q[11]); np++; }
    }
    need(TRI * 2);
    out.set(P[0], on); out.set(P[1], on + STRIDE); out.set(P[2], on + 2 * STRIDE); on += TRI;
    if (np === 4) { out.set(P[0], on); out.set(P[2], on + STRIDE); out.set(P[3], on + 2 * STRIDE); on += TRI; }
  }
  // cap each cut loop with a fan from its length-weighted centre. Loops are found by joining edges that share an
  // end point, so a cut through two separate limbs (an arch) gets two caps instead of a web between them.
  const ne = edges.length / 12;
  if (ne >= 3) {
    const par = new Int32Array(ne * 2), ids = new Map(); let nid = 0;
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const idOf = (o) => { const key = Math.round(edges[o] * 2e4) + ',' + Math.round(edges[o + 1] * 2e4) + ',' + Math.round(edges[o + 2] * 2e4); let i = ids.get(key); if (i === undefined) { i = nid++; par[i] = i; ids.set(key, i); } return i; };
    const ea = new Int32Array(ne);
    for (let i = 0; i < ne; i++) { const a = idOf(i * 12), b = idOf(i * 12 + 6); ea[i] = a; par[find(a)] = find(b); }
    const loops = new Map();
    for (let i = 0; i < ne; i++) { const r = find(ea[i]); let L = loops.get(r); if (!L) loops.set(r, L = { c: [0, 0, 0, 0, 0, 0], W: 0, e: [] }); const o = i * 12, l = Math.hypot(edges[o + 6] - edges[o], edges[o + 7] - edges[o + 1], edges[o + 8] - edges[o + 2]); for (let c = 0; c < 6; c++) L.c[c] += (edges[o + c] + edges[o + 6 + c]) * l; L.W += 2 * l; L.e.push(i); }
    for (const L of loops.values()) {
      if (L.e.length < 3 || L.W <= 0) continue; const C = L.c.map((x) => x / L.W); need(L.e.length * TRI);
      for (const i of L.e) {
        const o = i * 12; let A = edges.slice(o, o + 6), B = edges.slice(o + 6, o + 12);
        const ux = A[0] - C[0], uy = A[1] - C[1], uz = A[2] - C[2], wx = B[0] - C[0], wy = B[1] - C[1], wz = B[2] - C[2];
        const s = (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz;
        if (Math.abs(s) < 1e-12) continue;
        if (s < 0) { const q = A; A = B; B = q; }
        for (const p of [C, A, B]) { out[on] = p[0]; out[on + 1] = p[1]; out[on + 2] = p[2]; out[on + 3] = nx; out[on + 4] = ny; out[on + 5] = nz; out[on + 6] = 0; out[on + 7] = 0; out[on + 8] = 1; out[on + 9] = p[3]; out[on + 10] = p[4]; out[on + 11] = p[5]; on += STRIDE; }
      }
    }
  }
  if (!on) return null;
  return { soup: out.slice(0, on), nTri: on / TRI };
}
/* split a soup into its connected parts (a Voronoi cell can cut an arch into two separate lumps) */
function splitParts(m) {
  const nV = m.nTri * 3, s = m.soup, ids = new Map(), vid = new Int32Array(nV), par = []; 
  for (let i = 0; i < nV; i++) { const o = i * STRIDE, key = Math.round(s[o] * 2e4) + ',' + Math.round(s[o + 1] * 2e4) + ',' + Math.round(s[o + 2] * 2e4); let k = ids.get(key); if (k === undefined) { k = par.length; par.push(k); ids.set(key, k); } vid[i] = k; }
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < m.nTri; t++) { const a = find(vid[t * 3]); par[find(vid[t * 3 + 1])] = a; par[find(vid[t * 3 + 2])] = a; }
  const groups = new Map(); for (let t = 0; t < m.nTri; t++) { const r = find(vid[t * 3]); let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(t); }
  if (groups.size === 1) return [m];
  return [...groups.values()].map((g) => { const o = new Float32Array(g.length * TRI); g.forEach((t, j) => o.set(s.subarray(t * TRI, t * TRI + TRI), j * TRI)); return { soup: o, nTri: g.length }; });
}
/* Voronoi cells of `sites`, each intersected with the mesh */
function fracture(m, sites) {
  const cells = [];
  for (let i = 0; i < sites.length; i++) {
    let c = m; const a = sites[i];
    for (let j = 0; j < sites.length && c; j++) {
      if (j === i) continue; const b = sites[j], n = v3.sub(b, a), l = v3.len(n); if (l < 1e-6) continue;
      c = clipSoup(c, n[0] / l, n[1] / l, n[2] / l, (v3.dot(b, b) - v3.dot(a, a)) / (2 * l));
    }
    if (c) for (const part of splitParts(c)) if (part.nTri >= 4) cells.push(part);
  }
  return cells;
}

const DIRS = (() => { const d = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) d.push(v3.norm([x, y, z])); const r = makeRng(5); for (let i = 0; i < 22; i++) d.push(r.unitVec()); return d; })();
/* volume, centre of mass, size and ground-contact points of a closed soup */
function measure(m) {
  const s = m.soup; let vol = 0, cx = 0, cy = 0, cz = 0;
  for (let t = 0; t < m.nTri; t++) {
    const o = t * TRI, p = o + STRIDE, r = p + STRIDE, ax = s[o], ay = s[o + 1], az = s[o + 2], bx = s[p], by = s[p + 1], bz = s[p + 2], qx = s[r], qy = s[r + 1], qz = s[r + 2];
    const v = (ax * (by * qz - bz * qy) + ay * (bz * qx - bx * qz) + az * (bx * qy - by * qx)) / 6;
    vol += v; cx += v * (ax + bx + qx) * .25; cy += v * (ay + by + qy) * .25; cz += v * (az + bz + qz) * .25;
  }
  let com;
  if (Math.abs(vol) > 1e-12) com = [cx / vol, cy / vol, cz / vol];
  else { com = [0, 0, 0]; for (let i = 0; i < m.nTri * 3; i++) { com[0] += s[i * STRIDE]; com[1] += s[i * STRIDE + 1]; com[2] += s[i * STRIDE + 2]; } com = v3.mul(com, 1 / (m.nTri * 3)); }
  const best = DIRS.map(() => -1e9), bi = DIRS.map(() => 0); let rad = 0;
  for (let i = 0; i < m.nTri * 3; i++) {
    const o = i * STRIDE, x = s[o] - com[0], y = s[o + 1] - com[1], z = s[o + 2] - com[2]; rad = Math.max(rad, x * x + y * y + z * z);
    for (let k = 0; k < DIRS.length; k++) { const d = x * DIRS[k][0] + y * DIRS[k][1] + z * DIRS[k][2]; if (d > best[k]) { best[k] = d; bi[k] = i; } }
  }
  const supports = [...new Set(bi)].map((i) => [s[i * STRIDE] - com[0], s[i * STRIDE + 1] - com[1], s[i * STRIDE + 2] - com[2]]);
  vol = Math.abs(vol);
  return { vol, com, rad: Math.sqrt(rad), req: Math.cbrt(Math.max(vol, 1e-9) * .2387), supports, kdop: Float32Array.from(best) };
}
/* fracture sites inside a piece: most cluster round the hit so shards are small there and big far away */
function pickSites(m, com, hit, count, seed, focus = .6) {
  const rng = makeRng(seed), sites = [];
  for (let i = 0; i < count; i++) {
    const o = Math.floor(rng() * m.nTri * 3) * STRIDE, t = Math.cbrt(rng()) * .85;
    let q = [com[0] + (m.soup[o] - com[0]) * t, com[1] + (m.soup[o + 1] - com[1]) * t, com[2] + (m.soup[o + 2] - com[2]) * t];
    if (i === 0) q = v3.lerp(hit, com, .12); else if (rng() < focus) q = v3.lerp(hit, q, rng.range(.15, .5));
    sites.push(q);
  }
  return sites;
}

/* ---------- cracks: a flattened recursive branch fractal (DynamicPlants' growRecursive) ---------- */
// returns 2D segments [ax, ay, bx, by, width 0..1] radiating from the origin, in units of `reach`
function growCrack(seed, reach, arms = 5) {
  const nodes = growRecursive({ seed, levels: 2, stems: arms, stemSpread: reach * .01, lean: Math.PI / 2, stemLean: 0, treeType: 'deciduous', force: 0,
    lengths: [reach * .55, reach * .34, reach * .2, reach * .1], children: [3, 2, 1], angles: [0, 48, 42, 40], starts: [0, .25, .2, .2], gnarls: [.2, .3, .38, .4], sections: [7, 5, 3, 2] });
  const desc = new Float32Array(nodes.length).fill(1);
  for (let i = nodes.length - 1; i > 0; i--) if (nodes[i].parent >= 0) desc[nodes[i].parent] += desc[i];
  let top = 1; for (const c of nodes[0].children) top = Math.max(top, desc[c]);
  const segs = [];
  for (let i = 1; i < nodes.length; i++) { const n = nodes[i], p = nodes[n.parent]; segs.push([p.pos[0], p.pos[2], n.pos[0], n.pos[2], Math.min(1, .22 + .78 * Math.sqrt(desc[i] / top))]); }
  return segs;
}
// direction -> cube map face and texel coordinates (WebGL cube map convention)
function cubeST(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); let f, sc, tc, ma;
  if (ax >= ay && ax >= az) { ma = ax; if (x > 0) { f = 0; sc = -z; tc = -y; } else { f = 1; sc = z; tc = -y; } }
  else if (ay >= az) { ma = ay; if (y > 0) { f = 2; sc = x; tc = z; } else { f = 3; sc = x; tc = -z; } }
  else { ma = az; if (z > 0) { f = 4; sc = x; tc = -y; } else { f = 5; sc = -x; tc = -y; } }
  return [f, (sc / ma + 1) * .5, (tc / ma + 1) * .5];
}
/* draw crack segments into the 6 faces (Uint8Array N*N each) of the damage cube map, round `hit` (rock space) */
function stampCracks(faces, N, hit, segs, widthPx, strength, ch = 0, stride = 1) {
  const dir = v3.norm(hit), T = v3.perp(dir), B = v3.cross(dir, T), R = v3.len(hit), texel = R * 2 / N;
  for (const sg of segs) {
    const len = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]), steps = Math.max(1, Math.ceil(len / (texel * .5))), rad = Math.max(.6, widthPx * sg[4]), ir = Math.ceil(rad + 1);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, x = sg[0] + (sg[2] - sg[0]) * t, y = sg[1] + (sg[3] - sg[1]) * t;
      const [f, s, tt] = cubeST(hit[0] + T[0] * x + B[0] * y, hit[1] + T[1] * x + B[1] * y, hit[2] + T[2] * x + B[2] * y);
      const px = s * N - .5, py = tt * N - .5, x0 = Math.round(px), y0 = Math.round(py), F = faces[f];
      for (let j = -ir; j <= ir; j++) for (let i = -ir; i <= ir; i++) {
        const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
        const d = Math.hypot(X - px, Y - py) / rad; if (d >= 1.4) continue;
        const v = strength * 255 * Math.max(0, 1 - d * d * .51) | 0, o = (Y * N + X) * stride + ch; if (v > F[o]) F[o] = v;
      }
    }
  }
}

/* ---------- rigid bodies: scalar inertia, contact points against the ground plane y = 0 ---------- */
const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const quatRotate = qrot;
function makeBody(meas, pos, q, density = 2600) {
  const mass = Math.max(meas.vol, 1e-7) * density;
  return { pos: pos.slice(), q: q.slice(), vel: [0, 0, 0], om: [0, 0, 0], invM: 1 / mass, invI: 1 / (.4 * mass * meas.req * meas.req), mass, req: meas.req, rad: meas.rad, supports: meas.supports, kdop: meas.kdop, asleep: false, still: 0 };
}
function applyImpulse(b, at, J) {
  if (b.anchored) return;   // part of the mountain: does not move
  const r = v3.sub(at, b.pos), t = v3.cross(r, J);
  b.vel = v3.add(b.vel, v3.mul(J, b.invM)); b.om = v3.add(b.om, v3.mul(t, b.invI)); b.asleep = false; b.still = 0; b.age = 0;
}
function stepBodies(bodies, dt, g = 9.81) {
  for (const b of bodies) {
    if (b.asleep) continue;
    b.vel[1] -= g * dt;
    let touching = false, pen = 0;
    const rw = b.supports.map((r) => qrot(b.q, r));
    // ground contacts. Friction acts on every contact, not only ones moving into the ground, and is
    // limited by the rock's weight shared over its contacts, so a resting rock grips instead of sliding.
    const cts = []; for (const r of rw) { const y = b.pos[1] + r[1]; if (y < .004) touching = true; if (y < .002) cts.push(r); if (y < 0 && -y > pen) pen = -y; }
    const support = cts.length ? g * dt / (b.invM * cts.length) : 0, MU = .8;
    for (let pass = 0; pass < 2; pass++) for (const r of cts) {
      const vx = b.vel[0] + b.om[1] * r[2] - b.om[2] * r[1], vy = b.vel[1] + b.om[2] * r[0] - b.om[0] * r[2], vz = b.vel[2] + b.om[0] * r[1] - b.om[1] * r[0];
      let jn = 0;
      if (vy < 0 && b.pos[1] + r[1] < 0) { jn = -(1 + (vy < -1.2 ? .22 : 0)) * vy / (b.invM + b.invI * (r[0] * r[0] + r[2] * r[2])); b.vel[1] += jn * b.invM; b.om[0] += -r[2] * jn * b.invI; b.om[2] += r[0] * jn * b.invI; }
      const vt = Math.hypot(vx, vz); if (vt < 1e-6) continue;
      const tx = vx / vt, tz = vz / vt, cxr = [r[1] * tz, r[2] * tx - r[0] * tz, -r[1] * tx];
      const jt = Math.min(MU * Math.max(jn, support) / (pass + 1), vt / (b.invM + b.invI * (cxr[0] * cxr[0] + cxr[1] * cxr[1] + cxr[2] * cxr[2])));
      b.vel[0] -= tx * jt * b.invM; b.vel[2] -= tz * jt * b.invM; b.om[0] -= cxr[0] * jt * b.invI; b.om[1] -= cxr[1] * jt * b.invI; b.om[2] -= cxr[2] * jt * b.invI;
    }
    if (b.touched) { touching = true; b.touched = false; }   // resting on another piece counts as support
    b.pos[0] += b.vel[0] * dt; b.pos[1] += b.vel[1] * dt + pen * .4; b.pos[2] += b.vel[2] * dt;
    const [ox, oy, oz] = b.om, [x, y, z, w] = b.q, h = .5 * dt;
    let q = [x + h * (ox * w + oy * z - oz * y), y + h * (oy * w + oz * x - ox * z), z + h * (oz * w + ox * y - oy * x), w - h * (ox * x + oy * y + oz * z)];
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; b.q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
    // slow pieces in contact lose energy fast (rolling and scraping friction), so small nudges die out
    const sv0 = v3.len(b.vel), settle = touching && sv0 < .6 ? 1 - Math.min(.5, (4 + 6 * (b.age > 3)) * dt) : 1;
    const kd = (1 - .15 * dt) * settle, ka = (1 - (touching ? 5 : .4) * dt) * settle;
    b.vel[0] *= kd; b.vel[2] *= kd; if (settle < 1 && b.vel[1] > 0) b.vel[1] *= settle; b.om[0] *= ka; b.om[1] *= ka; b.om[2] *= ka;
    const sv = v3.len(b.vel), so = v3.len(b.om); b.age = (b.age || 0) + dt;
    if ((b.age > 6 && sv < .8 && b.pos[1] < b.rad * 2) || (b.age > 3.5 && touching && sv < .4 && so < 2.5)) { b.asleep = true; b.vel = [0, 0, 0]; b.om = [0, 0, 0]; continue; }   // stop endless jitter
    if (touching && ((sv < .3 && so < 1.5) || (sv < .5 && so < 2.5 && (b.slow = (b.slow || 0) + dt) > 1.2))) { b.still += dt; if (b.still > .35) { b.slow = 0; b.asleep = true; b.vel = [0, 0, 0]; b.om = [0, 0, 0]; } } else if (sv > .3 || so > 1.5) b.still = 0;   // a brief loss of contact while resting doesn't reset the timer
  }
  // piece against piece: each body's hull is a 48-plane k-DOP (its support distance along fixed directions).
  // A support point of one body inside the other's k-DOP is a contact on the shallowest plane.
  const frame = new Map(), F = (b) => { let f = frame.get(b); if (!f) { f = { n: DIRS.map((d) => qrot(b.q, d)), p: b.supports.map((r) => qrot(b.q, r)) }; frame.set(b, f); } return f; };
  const inv = (b) => (b.anchored ? 0 : b.invM), invI = (b) => (b.anchored ? 0 : b.invI);
  const contact = (A, B) => {
    const fa = F(A), fb = F(B);
    for (const r of fa.p) {
      const px = A.pos[0] + r[0], py = A.pos[1] + r[1], pz = A.pos[2] + r[2], qx = px - B.pos[0], qy = py - B.pos[1], qz = pz - B.pos[2];
      let pen = 1e9, kn = -1;
      for (let k = 0; k < fb.n.length; k++) { const n = fb.n[k], d = B.kdop[k] - (n[0] * qx + n[1] * qy + n[2] * qz); if (d < 0) { kn = -1; break; } if (d < pen) { pen = d; kn = k; } }
      if (kn < 0) continue;
      A.touched = B.touched = true;
      const n = fb.n[kn], rb = [qx, qy, qz];
      const va = v3.add(A.vel, v3.cross(A.om, r)), vb = v3.add(B.vel, v3.cross(B.om, rb)), rv = v3.sub(va, vb), vn = v3.dot(rv, n);
      // a sleeping piece acts as solid ground unless something really hits it, so slight overlaps never wake a pile
      if (vn < -.9) { for (const X of [A, B]) if (X.asleep) { X.asleep = false; X.still = 0; X.age = 0; } }
      const wa = A.asleep ? 0 : inv(A), wb = B.asleep ? 0 : inv(B), ia = A.asleep ? 0 : invI(A), ib = B.asleep ? 0 : invI(B), ws = wa + wb; if (!ws) continue;
      const ra = v3.cross(r, n), rbn = v3.cross(rb, n);
      if (vn < 0) {
        const jn = -(1 + (vn < -1.5 ? .2 : 0)) * vn / (ws + ia * v3.dot(ra, ra) + ib * v3.dot(rbn, rbn)), J = v3.mul(n, jn);
        const vt = v3.sub(rv, v3.mul(n, vn)), lt = v3.len(vt), Jt = lt > 1e-5 ? v3.mul(vt, -Math.min(.6 * jn, lt / (ws + 1e-9) * .5) / lt) : [0, 0, 0], JJ = v3.add(J, Jt);
        if (wa) { A.vel = v3.add(A.vel, v3.mul(JJ, wa)); A.om = v3.add(A.om, v3.mul(v3.cross(r, JJ), ia)); }
        if (wb) { B.vel = v3.sub(B.vel, v3.mul(JJ, wb)); B.om = v3.sub(B.om, v3.mul(v3.cross(rb, JJ), ib)); }
      }
      // separate overlaps gently, ignoring the first few mm (hulls are approximate), so resting pieces don't keep shoving each other
      const push = Math.max(0, Math.min(pen, .05) - .004) * .2 / ws;
      if (push > 0) { if (wa) A.pos = v3.add(A.pos, v3.mul(n, push * wa)); if (wb) B.pos = v3.sub(B.pos, v3.mul(n, push * wb)); }
    }
  };
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j]; if ((a.asleep || a.anchored) && (b.asleep || b.anchored)) continue; if (a.grace > 0 || b.grace > 0) continue;
    const dx = b.pos[0] - a.pos[0], dy = b.pos[1] - a.pos[1], dz = b.pos[2] - a.pos[2], rr = a.rad + b.rad; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
    contact(a, b); contact(b, a);
  }
  for (const b of bodies) if (b.grace > 0) b.grace -= dt;
}

const TYPES = [
  { id: 'boulder', name: 'Rocky boulder', form: 'boulder', size: 1.2, shape: { facets: 10, cut: .55, sharp: .7, lumps: .35, rough: .45, elong: .25, flat: .2 }, mats: ['bgranite', 'bbasalt', 'blime', 'bmoss', 'rockface'] },
  { id: 'pebble', name: 'Smooth pebble', form: 'boulder', size: .4, shape: { facets: 0, cut: .3, sharp: .2, lumps: .16, rough: .03, elong: .4, flat: .5 }, mats: ['briver'] },
  { id: 'smooth', name: 'Smooth rock', form: 'boulder', size: 1, shape: { facets: 5, cut: .35, sharp: .05, lumps: .32, rough: .08, elong: .25, flat: .25 }, mats: ['briver', 'blime', 'bsand'] },
  { id: 'marble', name: 'Smooth marble', form: 'boulder', size: .9, shape: { facets: 4, cut: .3, sharp: .05, lumps: .2, rough: .02, elong: .2, flat: .2 }, mats: ['marble', 'travertine', 'granite'] },
  { id: 'gold', name: 'Gold nugget', form: 'boulder', size: .35, shape: { facets: 3, cut: .4, sharp: .05, lumps: .85, rough: .3, elong: .35, flat: .3 }, mats: ['bgold'] },
  { id: 'obsidian', name: 'Obsidian shard', form: 'boulder', size: .8, shape: { facets: 18, cut: .85, sharp: 1, lumps: .1, rough: .02, elong: .5, flat: .3 }, mats: ['bobsid'] },
  { id: 'arch', name: 'Stone arch', form: 'arch', size: 2.2, shape: { facets: 6, cut: .4, sharp: .4, lumps: .45, rough: .4, elong: 0, flat: 0 }, mats: ['bsand', 'blime', 'bgranite'] },
  { id: 'spire', name: 'Rock spire', form: 'spire', size: 2, shape: { facets: 9, cut: .5, sharp: .7, lumps: .4, rough: .45, elong: 0, flat: 0 }, mats: ['bbasalt', 'bgranite', 'bsand'] },
  { id: 'hoodoo', name: 'Hoodoo', form: 'hoodoo', size: 2, shape: { facets: 4, cut: .3, sharp: .3, lumps: .4, rough: .4, elong: 0, flat: 0 }, mats: ['bsand', 'blime'] },
  { id: 'slab', name: 'Slate slab', form: 'slab', size: 1.4, shape: { facets: 12, cut: .5, sharp: .9, lumps: .15, rough: .2, elong: .3, flat: .2 }, mats: ['bslate', 'bsand'] },
  { id: 'cliff', name: 'Cliff face', form: 'cliff', size: 5, shape: { facets: 6, cut: .35, sharp: .8, lumps: .3, rough: .5, elong: 0, flat: 0 }, mats: ['rockface', 'bgranite', 'cliff', 'bbasalt', 'mossycliff'] },
  { id: 'canyon', name: 'Canyon wall', form: 'canyon', size: 6, shape: { facets: 4, cut: .3, sharp: .6, lumps: .3, rough: .45, elong: 0, flat: 0 }, mats: ['bsand', 'cliff', 'blime'], par: { bsand: { tone: 'banded', layers: 14, warp: .15 } } },
  { id: 'mtslab', name: 'Mountain slab', form: 'tilted', size: 4.5, shape: { facets: 10, cut: .45, sharp: .9, lumps: .2, rough: .35, elong: .2, flat: 0 }, mats: ['bslate', 'bgranite', 'rockface'] },
  { id: 'fang', name: 'Curved fang', form: 'horn', size: 1.8, shape: { facets: 8, cut: .45, sharp: .8, lumps: .25, rough: .3, elong: 0, flat: 0 }, mats: ['bbasalt', 'bobsid', 'bgranite'] },
  { id: 'gem', name: 'Cut gem', form: 'gem', gemcut: 'brilliant', size: .5, density: 3900, shape: {}, mats: ['bgem'], par: { bgem: { tone: 'ruby', silk: 0, inclusions: .05, zoning: .2 } } },
  { id: 'diamond', name: 'Diamond', form: 'gem', gemcut: 'brilliant', size: .45, density: 3500, shape: {}, mats: ['bgem'], par: { bgem: { tone: 'diamond', silk: 0, inclusions: 0, zoning: 0 } } },
  { id: 'emeraldcut', name: 'Emerald cut', form: 'gem', gemcut: 'emerald', size: .55, density: 2700, shape: {}, mats: ['bgem'], par: { bgem: { tone: 'emerald', silk: 0, inclusions: .04, zoning: .15 } } },
  { id: 'gemhex', name: 'Hexagon gem', form: 'gem', gemcut: 'hexagon', size: .5, density: 4000, shape: {}, mats: ['bgem'], par: { bgem: { tone: 'sapphire', silk: 0, inclusions: .03, zoning: .25 } } },
  { id: 'shale', name: 'Shale', form: 'slab', size: 1.3, shape: { facets: 10, cut: .45, sharp: .85, lumps: .2, rough: .35, elong: .35, flat: .3 }, mats: ['bshale'] },
  { id: 'gneiss', name: 'Gneiss', form: 'boulder', size: 1.2, shape: { facets: 8, cut: .45, sharp: .55, lumps: .35, rough: .35, elong: .3, flat: .2 }, mats: ['bgneiss'] },
  { id: 'schist', name: 'Schist', form: 'slab', size: 1.2, shape: { facets: 9, cut: .45, sharp: .7, lumps: .3, rough: .45, elong: .25, flat: .15 }, mats: ['bschist'] },
  { id: 'conglom', name: 'Conglomerate', form: 'boulder', size: 1.1, shape: { facets: 5, cut: .35, sharp: .35, lumps: .45, rough: .5, elong: .25, flat: .25 }, mats: ['bconglom'] },
  { id: 'breccia', name: 'Breccia', form: 'boulder', size: 1.1, shape: { facets: 12, cut: .55, sharp: .8, lumps: .3, rough: .4, elong: .2, flat: .2 }, mats: ['bbreccia'] },
  { id: 'pumice', name: 'Pumice', form: 'boulder', size: .6, density: 650, shape: { facets: 3, cut: .3, sharp: .2, lumps: .55, rough: .55, elong: .35, flat: .25 }, mats: ['bpumice'] },
  { id: 'tuff', name: 'Tuff hoodoo', form: 'hoodoo', size: 2.2, density: 1600, shape: { facets: 4, cut: .3, sharp: .3, lumps: .45, rough: .45, elong: 0, flat: 0 }, mats: ['btuff'] },
  { id: 'diorite', name: 'Diorite', form: 'boulder', size: 1.1, shape: { facets: 7, cut: .4, sharp: .5, lumps: .35, rough: .3, elong: .25, flat: .2 }, mats: ['bdiorite'] },
  { id: 'quartzite', name: 'Quartzite', form: 'boulder', size: 1, shape: { facets: 11, cut: .55, sharp: .75, lumps: .25, rough: .2, elong: .2, flat: .2 }, mats: ['bquartzite'] },
  { id: 'serpentine', name: 'Serpentinite', form: 'boulder', size: .9, shape: { facets: 4, cut: .3, sharp: .2, lumps: .35, rough: .1, elong: .3, flat: .25 }, mats: ['bserp'] },
  { id: 'amcluster', name: 'Amethyst cluster', form: 'cluster', size: .8, detail: 64, matrix: [.34, .31, .3], shape: { facets: 11, cut: .45, sharp: .55, lumps: .35, rough: .3, elong: .45, flat: .35 }, mats: ['bamethyst'] },
  { id: 'qzcluster', name: 'Quartz cluster', form: 'cluster', size: .9, detail: 64, matrix: [.42, .38, .34], shape: { facets: 14, cut: .5, sharp: .7, lumps: .3, rough: .3, elong: .35, flat: .55 }, mats: ['bquartz'] },
  { id: 'qzpoint', name: 'Quartz point', form: 'point', size: .7, detail: 64, matrix: [.4, .37, .33], shape: { facets: 5, cut: .4, sharp: .7, lumps: .2, rough: .2, elong: .5, flat: .3 }, mats: ['bquartz'], par: { bquartz: { tone: 'smoky' } } },
  { id: 'crystal', name: 'Crystal geode', form: 'druze', size: .7, detail: 72, matrix: [.52, .49, .45], shape: { facets: 10, cut: .3, sharp: .6, lumps: .4, rough: .35, elong: .4, flat: .3 }, mats: ['bamethyst', 'bquartz', 'crystals'] },
  { id: 'emerald', name: 'Emerald columns', form: 'point', size: .6, detail: 64, matrix: [.36, .34, .31], shape: { facets: 6, cut: .3, sharp: .08, lumps: .25, rough: .2, elong: .7, flat: .4 }, mats: ['bberyl'] },
  { id: 'selenite', name: 'Selenite burst', form: 'burst', size: .9, detail: 64, matrix: [.6, .56, .5], shape: { facets: 12, cut: .5, sharp: .25, lumps: .2, rough: .2, elong: .35, flat: 0 }, mats: ['bselenite'] },
  { id: 'gemcluster', name: 'Gem crystals', form: 'cluster', size: .5, detail: 64, matrix: [.3, .28, .27], shape: { facets: 7, cut: .4, sharp: .9, lumps: .3, rough: .3, elong: .7, flat: .5 }, mats: ['bgem'] },
  { id: 'fluorite', name: 'Fluorite cubes', form: 'cubic', size: .6, detail: 64, matrix: [.35, .33, .3], shape: { facets: 10, cut: .3, sharp: .2, lumps: .3, rough: .2, elong: .2, flat: .4 }, mats: ['bfluorite'] },
  { id: 'pyrite', name: 'Pyrite cubes', form: 'cubic', size: .45, detail: 64, matrix: [.3, .29, .27], shape: { facets: 12, cut: .3, sharp: .92, lumps: .3, rough: .2, elong: .1, flat: .5 }, mats: ['bpyrite'] },
  { id: 'bismuth', name: 'Bismuth crystal', form: 'cubic', size: .5, detail: 64, matrix: [.45, .45, .46], shape: { facets: 10, cut: .3, sharp: 1, lumps: .2, rough: .1, elong: .3, flat: .2 }, mats: ['bbismuth'] },
  { id: 'longqz', name: 'Long quartz crystals', form: 'cluster', size: 1.1, detail: 72, matrix: [.4, .37, .33], shape: { facets: 9, cut: .35, sharp: .6, lumps: .3, rough: .25, elong: .08, flat: .2 }, curve: 2.1, mats: ['bquartz'], par: { bquartz: { tone: 'clear', lines: .7 } } },
  { id: 'wand', name: 'Crystal wand', form: 'point', size: 1, detail: 72, matrix: [.38, .35, .32], shape: { facets: 3, cut: .3, sharp: .8, lumps: .15, rough: .15, elong: .15, flat: .2 }, curve: 2.3, mats: ['bquartz', 'bamethyst'], par: { bquartz: { tone: 'smoky' } } },
  { id: 'tourmaline', name: 'Tourmaline needles', form: 'cluster', size: 1, detail: 72, matrix: [.62, .6, .56], shape: { facets: 14, cut: .45, sharp: .08, lumps: .3, rough: .2, elong: .03, flat: .3 }, curve: 2.2, mats: ['btourm'] },
  { id: 'stibnite', name: 'Stibnite spray', form: 'cluster', size: 1, detail: 72, matrix: [.36, .34, .32], shape: { facets: 18, cut: .5, sharp: .2, lumps: .3, rough: .2, elong: 0, flat: .9 }, curve: 2.2, mats: ['bstib'] },
  { id: 'geode', name: 'Split geode', form: 'geode', size: .7, detail: coarse ? 70 : 96, matrix: [.5, .47, .42], shape: { facets: 10, cut: .3, sharp: .6, lumps: .35, rough: .35, elong: .4, flat: .3 }, mats: ['bamethyst', 'bquartz', 'bfluorite'] },
  { id: 'glowcrystal', name: 'Glowing crystals', form: 'cluster', size: .9, detail: 64, matrix: [.2, .2, .22], glow: 1.1, shape: { facets: 12, cut: .5, sharp: .6, lumps: .35, rough: .3, elong: .4, flat: .45 }, mats: ['bberyl', 'bamethyst', 'bquartz'], par: { bquartz: { tone: 'clear', milky: .15 }, bberyl: { tone: 'aqua', jardin: .1 } } },
  { id: 'lava', name: 'Lava rock', form: 'boulder', size: 1, shape: { facets: 4, cut: .4, sharp: .3, lumps: .7, rough: .6, elong: .2, flat: .25 }, mats: ['bmagma', 'lava', 'scoria'] },
  { id: 'magma', name: 'Magma boulder', form: 'boulder', size: 1.3, shape: { facets: 5, cut: .4, sharp: .4, lumps: .5, rough: .45, elong: .2, flat: .2 }, mats: ['bmagma'], par: { bmagma: { glow: .75 } } },
  { id: 'lavabomb', name: 'Lava bomb', form: 'boulder', size: .7, shape: { facets: 0, cut: .3, sharp: .2, lumps: .45, rough: .35, elong: .8, flat: .25 }, mats: ['bmagma', 'bveins'], par: { bmagma: { heat: 'yellow', plates: 10 } } },
  { id: 'magmavein', name: 'Magma-veined rock', form: 'boulder', size: 1.1, shape: { facets: 12, cut: .55, sharp: .8, lumps: .3, rough: .35, elong: .2, flat: .2 }, mats: ['bveins'] },
  { id: 'lavaflow', name: 'Lava flow slab', form: 'slab', size: 1.8, shape: { facets: 4, cut: .3, sharp: .3, lumps: .35, rough: .4, elong: .3, flat: .1 }, mats: ['lava'], par: { lava: { style: 'flow', glow: .6 } } },
  { id: 'volcanic', name: 'Volcanic cliff', form: 'cliff', size: 5, shape: { facets: 6, cut: .35, sharp: .8, lumps: .3, rough: .5, elong: 0, flat: 0 }, mats: ['bveins', 'bmagma'] },
  { id: 'ice', name: 'Ice block', form: 'boulder', size: 1, shape: { facets: 16, cut: .7, sharp: .95, lumps: .1, rough: .05, elong: .2, flat: .15 }, mats: ['bclear', 'glacier', 'fracturedice'] },
  { id: 'iceberg', name: 'Iceberg chunk', form: 'boulder', size: 1.6, shape: { facets: 12, cut: .6, sharp: .7, lumps: .4, rough: .15, elong: .3, flat: .1 }, mats: ['bglacier'] },
  { id: 'icicle', name: 'Icicle', form: 'spire', size: 1.4, shape: { facets: 3, cut: .2, sharp: .3, lumps: .15, rough: .08, elong: 0, flat: 0 }, mats: ['bclear'], par: { bclear: { tint: 'clear', frost: .1 } } },
  { id: 'iceshard', name: 'Ice shard', form: 'boulder', size: .9, shape: { facets: 20, cut: .85, sharp: 1, lumps: .05, rough: .02, elong: .6, flat: .3 }, mats: ['bclear', 'fracturedice'] },
  { id: 'icesheet', name: 'Lake ice slab', form: 'slab', size: 1.6, shape: { facets: 10, cut: .5, sharp: .95, lumps: .05, rough: .02, elong: .3, flat: .2 }, mats: ['bfrost', 'bclear'] },
  { id: 'icecliff', name: 'Ice cliff', form: 'cliff', size: 5, shape: { facets: 8, cut: .4, sharp: .8, lumps: .25, rough: .25, elong: 0, flat: 0 }, mats: ['bglacier'] },
];

return { generateRock, toSoup, clipSoup, splitParts, fracture, measure, pickSites, growCrack, makeBody, applyImpulse, stepBodies, quatRotate, makeRng, v3, STRIDE, CRYSTAL_FORMS, GEM_CUTS, TYPES };
};
const RockGen=ROCKGEN_MAKE();   /* v186: the closure is a named function, so its source can be shipped to a worker thread (rock shapes: engine/core/pe_heavy_jobs.js) */
