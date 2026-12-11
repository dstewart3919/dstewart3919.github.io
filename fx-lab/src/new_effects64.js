/* DynamicPlants generators (github.com/dstewart3919/dstewart3919.github.io/tree/main/dynamic-plants) — bundled unchanged by tools/mkplants.py */
const DP=(()=>{ const __M={};
__M['core/rng.js']=(()=>{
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

return { makeRng, shuffle, v3, Buf }; })();
__M['core/tree.js']=(()=>{
// Tree & foliage generation: space colonization or 3D L-system -> node graph -> tube mesh + leaf cards.
// Wind data is baked per vertex as vec4 (see WIND_ENCODING).
const { makeRng, shuffle, v3, Buf } = __M['core/rng.js'];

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

return { WIND_ENCODING, growSpaceColonization, growLSystem, trellisNearest, growRecursive, trellisMesh, interpolateLeaves, meshTree, TREE_PRESETS, BUSH_DEFAULTS, BUSH_PRESETS, growTree, generateTree }; })();
__M['core/mesh.js']=(()=>{
// Mesh kit shared by the vertex-coloured generators (flowers, grass, underwater, succulents):
// colour helpers (HSL -> linear RGB), the MeshB triangle builder and a parallel-transport tube.
const { v3 } = __M['core/rng.js'];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function hsl(h, s, l) { // -> linear RGB (glTF COLOR_0 / three vertex colours are linear)
  h = (((h % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [toLin(f(h + 1 / 3)), toLin(f(h)), toLin(f(h - 1 / 3))];
}
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const scalec = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const C = (o, hueShift = 0) => hsl(o.h + hueShift, o.s, o.l);

// Vertices that only touch zero-area triangles (collapsed tube tips, poles) get no face normal — engines would
// shade them black. Give them the average direction of their triangle neighbours (or +Y). Works on raw,
// un-normalised accumulated normals in place.
function fillZeroNormals(N, I) {
  const n = N.length / 3, zero = new Uint8Array(n); let any = false;
  for (let i = 0; i < n; i++) if (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) < 1e-12) { zero[i] = 1; any = true; }
  if (!any) return 0;
  const add = new Float64Array(N.length);
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const v = I[t + e]; if (!zero[v]) continue;
    for (const w of [I[t + ((e + 1) % 3)], I[t + ((e + 2) % 3)]]) {
      if (zero[w]) continue;
      const l = Math.hypot(N[w * 3], N[w * 3 + 1], N[w * 3 + 2]);
      add[v * 3] += N[w * 3] / l; add[v * 3 + 1] += N[w * 3 + 1] / l; add[v * 3 + 2] += N[w * 3 + 2] / l;
    }
  }
  let fixed = 0;
  for (let i = 0; i < n; i++) if (zero[i]) {
    fixed++;
    if (Math.hypot(add[i * 3], add[i * 3 + 1], add[i * 3 + 2]) < 1e-9) { N[i * 3] = 0; N[i * 3 + 1] = 1; N[i * 3 + 2] = 0; }
    else { N[i * 3] = add[i * 3]; N[i * 3 + 1] = add[i * 3 + 1]; N[i * 3 + 2] = add[i * 3 + 2]; }
  }
  return fixed;
}

class MeshB {
  constructor() { this.pos = []; this.col = []; this.wind = []; this.idx = []; }
  v(p, c, r, g, ph) { this.pos.push(p[0], p[1], p[2]); this.col.push(c[0], c[1], c[2]); this.wind.push(r, g, ph, 0); return this.pos.length / 3 - 1; }
  grid(rows, cols, at) { // at(i, j) -> vertex index; emits quads (both windings handled by DoubleSide)
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1);
      this.idx.push(a, b, c, b, d, c);
    }
  }
  finish() {
    const P = new Float32Array(this.pos), N = new Float32Array(P.length), I = new Uint32Array(this.idx);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (const q of [a, b, c]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; }
    }
    fillZeroNormals(N, I);
    let H = 0.001; for (let i = 1; i < P.length; i += 3) H = Math.max(H, P[i]);
    const W = new Float32Array(this.wind);
    for (let i = 0; i < P.length / 3; i++) {
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
      const h = Math.max(0, P[i * 3 + 1]) / H; W[i * 4 + 3] = Math.min(1, h * h);
    }
    return { position: P, normal: N, color: new Float32Array(this.col), wind: W, index: I, height: H };
  }
}

// tube along a polyline: parallel-transport frames, `segs` sides, colour brightening toward the tip,
// _WIND = (0.33, gFn(t), ph) per vertex
function tube(M, pts, rads, segs, col, gFn, ph) {
  const n = pts.length; if (n < 2) return;
  const T = pts.map((_, i) => v3.norm(v3.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let N = v3.perp(T[0]); const rows = [];
  for (let i = 0; i < n; i++) {
    if (i) { const ax = v3.cross(T[i - 1], T[i]), l = v3.len(ax); if (l > 1e-6) N = v3.rot(N, v3.mul(ax, 1 / l), Math.atan2(l, v3.dot(T[i - 1], T[i]))); N = v3.norm(v3.sub(N, v3.mul(T[i], v3.dot(N, T[i])))); }
    const B = v3.cross(T[i], N), row = [];
    for (let j = 0; j <= segs; j++) { const a = (j / segs) * Math.PI * 2; row.push(M.v(v3.add(pts[i], v3.mul(v3.add(v3.mul(N, Math.cos(a)), v3.mul(B, Math.sin(a))), rads[i])), scalec(col, 0.9 + 0.2 * (i / n)), 0.33, gFn(i / (n - 1)), ph)); }
    rows.push(row);
  }
  M.grid(n, segs + 1, (i, j) => rows[i][j]);
}

return { lerp, clamp01, hsl, mixc, scalec, C, fillZeroNormals, MeshB, tube }; })();
__M['core/grass.js']=(()=>{
// Grass: clumps of tapered, gravity-bent, twisted blades with optional flowering stalks
// (seed tufts, wheat ears, cattails, pampas plumes). Clumps are variants, scattered as instances like flowers.
const { makeRng, v3 } = __M['core/rng.js'];
const { lerp, MeshB, C, mixc, scalec, tube } = __M['core/mesh.js'];


// ---- one blade: a cubic Bezier (Jahrmann & Wimmer / Ghost of Tsushima / sward) ----
// p0 root · p1 tilt · p2/p3 bend with gravity sag (∝ bend²); arc length is rescaled to the blade's length so
// bending never stretches it. Cross-section is 2 verts (flat) or 3 (V-fold with a midrib, Tsushima-style);
// normals are "rounded" across the width so a flat strip shades like a curved leaf. Returns tip + direction.
const bez = (t, a, b, c, d) => { const u = 1 - t; return [0, 1, 2].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); };
const bezT = (t, a, b, c, d) => { const u = 1 - t; return [0, 1, 2].map((k) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k])); };
function blade(M, base, out, len, wid, P, rng, lod, ph, cBase, cTip, isStalk, NO, heavy = 0) {
  const segs0 = Math.max(P.bladeSegs ?? 5, Math.ceil(3 + (P.bend ?? 0.4) * 4)); // strongly bent blades need rows to stay smooth
  const segs = lod >= 2 ? 1 : lod ? Math.max(2, Math.ceil(segs0 / 2)) : segs0;
  const up = [0, 1, 0], outH = v3.norm([out[0], 0, out[2]]);
  const spread = ((P.spread ?? 25) * Math.PI) / 180 * rng.range(0.5, 1.1);
  const lean = P.lean ?? 0, leanJ = rng.signed() * 0.4;
  // bend direction: outward + a shared clump lean along local +X (aligned per Voronoi clump at scatter time)
  const bdir = v3.norm(v3.add(v3.mul(outH, 1 - Math.min(1, lean) * 0.8), [lean * Math.cos(leanJ), 0, lean * Math.sin(leanJ)]));
  const tall = Math.sqrt(len / Math.max(0.01, P.heightMax ?? len)); // taller blades bend more (Tsushima)
  const bendAmt = Math.min(1.05, (P.bend ?? 0.4) * rng.range(0.6, 1.3) * (isStalk ? 0.35 : 1) * (0.6 + 0.4 * tall));
  const bendV = v3.mul(bdir, bendAmt * 0.75), sag = Math.min(0.7, bendAmt * bendAmt * (P.sag ?? 1) * 0.5);
  const tilt = v3.mul(outH, Math.sin(spread) * 0.9);
  const H = len;
  const p0 = base;
  const p1 = v3.add(p0, v3.add(v3.mul(v3.add(tilt, v3.mul(bendV, 0.12)), H), v3.mul(up, H * 0.36)));
  const p2 = v3.add(p0, v3.add(v3.mul(v3.add(v3.mul(tilt, 0.6), v3.mul(bendV, 0.62)), H), [0, H * (0.8 - sag * 0.22), 0]));
  const p3 = v3.add(p0, v3.add(v3.mul(v3.add(v3.mul(tilt, 0.7), v3.mul(bendV, 0.95)), H), [0, H * (0.92 - sag * 0.48 - heavy * 0.2), 0]));
  p2[1] = Math.max(p2[1], p0[1] + H * 0.32); p3[1] = Math.max(p3[1], p0[1] + H * 0.18);
  // rescale to arc length = len
  let L = 0, prev = p0; for (let i = 1; i <= 12; i++) { const q = bez(i / 12, p0, p1, p2, p3); L += v3.len(v3.sub(q, prev)); prev = q; }
  const k = len / Math.max(1e-5, L), C3 = [p1, p2, p3].map((q) => v3.add(p0, v3.mul(v3.sub(q, p0), k)));
  const [q1, q2, q3] = C3;
  const twist = rng.signed() * (P.twist ?? 0.8);
  const fold = lod >= 2 || isStalk ? 0 : P.fold ?? 0, three = fold > 0.01;
  const round = P.roundNormals ?? 0.6, ao = P.ao ?? 0.5;
  const dryC = C(P.dryColor || { h: 42, s: 0.45, l: 0.62 });
  let side0 = v3.norm(v3.cross(up, outH)); if (!Number.isFinite(side0[0])) side0 = [1, 0, 0];
  const rows = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, p = lod >= 2 ? v3.add(p0, v3.mul(v3.sub(q3, p0), s)) : bez(s, p0, q1, q2, q3);
    let T = v3.norm(lod >= 2 ? v3.sub(q3, p0) : bezT(Math.min(0.98, Math.max(0.02, s)), p0, q1, q2, q3));
    let sd = v3.rot(side0, T, twist * s); sd = v3.norm(v3.sub(sd, v3.mul(T, v3.dot(sd, T))));
    let n = v3.norm(v3.cross(sd, T)); if (v3.dot(n, outH) < -0.2 && v3.dot(n, up) < 0) n = v3.mul(n, -1);
    const w = wid * (isStalk ? 0.35 : 1) * (1 - Math.pow(s, P.taper ?? 1.6)) * (i === segs ? 0 : 1);
    const dry = Math.max(0, (s - (1 - (P.dryTips ?? 0))) / Math.max(0.01, P.dryTips ?? 0));
    let col = mixc(mixc(cBase, cTip, Math.pow(s, 0.8)), dryC, Math.min(1, dry) * 0.85);
    col = scalec(col, 1 - ao * 0.64 * (1 - Math.min(1, s / 0.58) ** 1.5)); // fake AO toward the root
    const g = Math.min(1, s * 1.1);
    const vtx = (q, c, nn) => { const id = M.v(q, c, 0.75, g, ph); NO.push(id, nn); return id; };
    const nL = v3.norm(v3.sub(n, v3.mul(sd, round))), nR = v3.norm(v3.add(n, v3.mul(sd, round)));
    if (i === segs) { rows.push([vtx(p, col, n)]); continue; }
    const L0 = v3.add(p, v3.mul(sd, -w / 2)), R0 = v3.add(p, v3.mul(sd, w / 2));
    if (three) {
      const mid = v3.add(p, v3.mul(n, -fold * w * 0.35)); // crease behind the face → V cross-section
      rows.push([vtx(L0, scalec(col, 1.07), nL), vtx(mid, mixc(col, scalec(col, 0.8), 0.6), n), vtx(R0, scalec(col, 1.07), nR)]);
    } else rows.push([vtx(L0, scalec(col, 0.97), nL), vtx(R0, col, nR)]);
  }
  for (let i = 0; i < segs - 1; i++) {
    const A = rows[i], B = rows[i + 1];
    for (let j = 0; j < A.length - 1; j++) M.idx.push(A[j], A[j + 1], B[j], A[j + 1], B[j + 1], B[j]);
  }
  const A = rows[segs - 1], tip = rows[segs][0];
  for (let j = 0; j < A.length - 1; j++) M.idx.push(A[j], A[j + 1], tip);
  return { tip: q3, dir: v3.norm(lod >= 2 ? v3.sub(q3, p0) : bezT(0.98, p0, q1, q2, q3)) };
}

// flowering heads on stalk tips
function seedHead(M, tip, dir, P, rng, lod, ph, V) {
  const t = P.headType, col = C(P.headColor || { h: 40, s: 0.4, l: 0.6 }, V.hue * 0.3);
  const spheroid = (c, a, R, Hh, col2, rings = 3, segs = 6) => {
    const b1 = v3.perp(a), b2 = v3.cross(a, b1), rows = [];
    for (let i = 0; i <= rings; i++) {
      const phi = (i / rings) * Math.PI, row = [];
      for (let j = 0; j <= segs; j++) { const th = (j / segs) * Math.PI * 2, r = Math.sin(phi) * R; row.push(M.v(v3.add(v3.add(c, v3.mul(a, Math.cos(phi) * Hh)), v3.add(v3.mul(b1, Math.cos(th) * r), v3.mul(b2, Math.sin(th) * r))), scalec(col2, 0.8 + 0.3 * (1 - i / rings)), 0.9, 1, ph)); }
      rows.push(row);
    }
    M.grid(rings + 1, segs + 1, (i, j) => rows[i][j]);
  };
  const a = v3.norm(dir), L = (P.headLen ?? 0.05) * V.headScale;
  if (t === 'cattail') { spheroid(v3.add(tip, v3.mul(a, -L * 0.6)), a, L * 0.12, L * 0.5, col, lod ? 3 : 4, lod ? 6 : 8); return; }
  if (t === 'plume') { // pampas: a few overlapping feathery puffs
    const n = lod >= 2 ? 2 : 4; for (let k = 0; k < n; k++) { const c = v3.add(tip, v3.mul(a, -L * (0.15 + 0.22 * k))); spheroid(v3.add(c, [rng.signed() * L * 0.06, 0, rng.signed() * L * 0.06]), a, L * (0.2 - k * 0.025), L * 0.3, scalec(col, 1 + rng.signed() * 0.06), 3, lod ? 5 : 7); }
    return;
  }
  if (t === 'wheat') { // ear: two rows of grains along the tip
    const n = lod >= 2 ? 4 : lod ? 7 : 11, b1 = v3.perp(a);
    for (let k = 0; k < n; k++) { const s = k / (n - 1), c = v3.add(tip, v3.mul(a, -L * (1 - s))), side = (k % 2 ? 1 : -1); spheroid(v3.add(c, v3.mul(b1, side * L * 0.06)), v3.norm(v3.add(a, v3.mul(b1, side * 0.5))), L * 0.05, L * 0.09, scalec(col, 0.9 + 0.2 * s), 2, 5); }
    if (lod < 2 && P.awns) for (let k = 0; k < n; k += 2) { const c = v3.add(tip, v3.mul(a, -L * (1 - k / n))); tube(M, [c, v3.add(c, v3.mul(v3.norm(v3.add(a, v3.mul(b1, (k % 4 ? 0.3 : -0.3)))), L * 0.9))], [0.0006, 0.0002], 2, col, () => 1, ph); }
    return;
  }
  // 'seed': loose tuft of tiny puffs (meadow grasses)
  const n = lod >= 2 ? 2 : lod ? 4 : 7;
  for (let k = 0; k < n; k++) { const c = v3.add(tip, v3.add(v3.mul(a, -L * rng() * 0.8), [rng.signed() * L * 0.18, 0, rng.signed() * L * 0.18])); spheroid(c, a, L * 0.05, L * 0.1, col, 2, 4); }
}

// LODs (Tsushima rule): the same blades are generated at every LOD (one rng draw per blade, before any LOD
// decision), then a hashed subset is kept and widened — half the blades, ~1.7× the width — so the silhouette and
// coverage hold while triangles drop. Stalks/heads are kept preferentially.
const LOD_KEEP = [1, 0.55, 0.3];
function buildGrass(P, V, lod = 0) {
  const rng = makeRng(V.seed), M = new MeshB(), ph = V.phase, NO = [];
  const n = Math.max(1, Math.round(P.blades * V.density));
  const nStalk = Math.round(n * (P.headType && P.headType !== 'none' ? P.headRatio ?? 0 : 0));
  const keep = Math.max(LOD_KEEP[Math.min(2, lod)], Math.min(1, 4 / n)), widen = Math.pow(1 / keep, P.lodWiden ?? 0.8);
  let built = 0, stalks = 0;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * P.clumpRadius, hR = rng(), wR = rng(), tR = rng(), hueR = rng(), bseed = (rng() * 2 ** 31) | 0, kh = rng(), luR = rng();
    const stalk = i < nStalk;
    // low-discrepancy (golden-ratio) selection: keeps ≈ keep·n blades, evenly spread, identical across LODs
    if (((i + 1) * 0.6180339887 + kh * 0.05) % 1 > (stalk ? Math.min(1, keep * 1.6) : keep)) continue;
    const out = [Math.cos(a), 0, Math.sin(a)];
    const len = lerp(P.heightMin, P.heightMax, hR) * V.height * (stalk ? P.stalkHeight ?? 1.3 : 1);
    // RheaGrass: short blades sit in the shade of tall ones (height brightness); a few blades are darker (luma jitter)
    const hRel = hR, tint = (0.85 + 0.27 * tR) * (1 - (P.heightBright ?? 0.3) * (1 - hRel)) * (luR < (P.lumaJitter ?? 0.12) ? 0.72 : 1), hueJ = (hueR * 2 - 1) * (P.bladeHueJitter ?? 6);
    const brng = makeRng(bseed);
    const res = blade(M, [out[0] * r, 0, out[2] * r], out, len, P.width * (0.7 + 0.55 * wR) * (lod ? widen : 1), P, brng, lod, ph, scalec(C(P.baseColor, V.hue + hueJ), tint), scalec(C(P.tipColor, V.hue + hueJ), tint), stalk, NO, stalk ? (P.headWeight ?? 0.3) : 0);
    if (stalk) { seedHead(M, res.tip, res.dir, P, brng, lod, ph, V); stalks++; }
    built++;
  }
  const out = M.finish();
  // blade normals: rounded (set above), then bent toward up so blades never go black side-on
  const N = out.normal, nb = P.normalUp ?? 0.55;
  for (let k = 0; k < NO.length; k += 2) { const i = NO[k] * 3, q = NO[k + 1]; N[i] = q[0]; N[i + 1] = q[1]; N[i + 2] = q[2]; }
  for (let i = 0; i < N.length; i += 3) { const x = N[i] * (1 - nb), y = N[i + 1] * (1 - nb) + nb, z = N[i + 2] * (1 - nb), l = Math.hypot(x, y, z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; }
  out.stats = { blades: built, stalks, tris: out.index.length / 3 };
  return out;
}

// small value noise for edge breakup
const vhash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(vhash(xi, yi), vhash(xi + 1, yi), u), lerp(vhash(xi, yi + 1), vhash(xi + 1, yi + 1), u), v); };
// ---- scatter for grass: jittered-grid coverage + Voronoi clumps (Ghost of Tsushima / sward / Unity-Grass) ----
// Each Voronoi cell is a clump: it shares a lean direction (instance yaw), a height and a colour shift, and pulls
// its members toward its centre. With `tileable` the patch is a square and both the grid and the Voronoi cells
// wrap, so copies of the patch tile seamlessly on a (2R × 2R) grid.
function scatterGrass(P, K) {
  const rng = makeRng(P.seed * 17 + 3), R = P.patchRadius, tile = !!P.tileable, S = 2 * R;
  const area = tile ? S * S : Math.PI * R * R, n = Math.max(1, Math.round(P.count));
  const cell = Math.max(0.05, P.clumpCell ?? 0.5);
  const ns = Math.max(1, Math.round(area / (cell * cell)));
  // random (not grid) sites: grid-aligned cells read as square blocks once height/colour vary per cell
  const sites = [];
  for (let i = 0; i < ns; i++) sites.push({ x: -R + rng() * S, z: -R + rng() * S, h: rng(), dir: rng() * Math.PI * 2, tint: rng.signed(), hue: rng.signed(), v: Math.floor(rng() * K) });
  const wrap = (d) => (tile ? d - S * Math.round(d / S) : d);
  const nearest = (x, z) => { let best = null, bd = 1e9; for (const s of sites) { const dx = wrap(s.x - x), dz = wrap(s.z - z), d = dx * dx + dz * dz; if (d < bd) { bd = d; best = s; } } return [best, Math.sqrt(bd)]; };
  const gn = Math.max(1, Math.round(Math.sqrt(n * (tile ? 1 : 4 / Math.PI)))), out = [];
  const pull = P.clumpPull ?? 0.25, align = P.clumpAlign ?? 0.6, hv = P.clumpHeight ?? 0.35, ct = P.clumpTint ?? 0.12, cv = P.clumpVariant ?? 0.4;
  for (let i = 0; i < gn; i++) for (let j = 0; j < gn; j++) {
    let x = -R + ((i + rng()) / gn) * S, z = -R + ((j + rng()) / gn) * S;
    const rr = rng(), ry = rng(), rs = rng(), rt = rng(), rv = rng(), rb = rng();
    if (!tile && x * x + z * z > R * R) continue;
    const [c, d] = nearest(x, z);
    x += wrap(c.x - x) * pull; z += wrap(c.z - z) * pull;
    if (tile) { x = ((x + R) % S + S) % S - R; z = ((z + R) % S + S) % S - R; }
    else { const rr2 = Math.hypot(x, z); if (rr2 > R) { x *= R / rr2; z *= R / rr2; } }
    const edge = Math.min(1, d / (cell * 0.75));
    let fade = 1; // soft patch edge (Terra): scale → 0 across a noise-perturbed band instead of a hard circle
    if (!tile && (P.edgeFade ?? 0) > 0) { const rr = Math.hypot(x, z) / R, nz = vnoise(x * 2.3 + P.seed, z * 2.3) - 0.5; fade = Math.min(1, Math.max(0, (1 - rr + nz * (P.edgeNoise ?? 0.5) * P.edgeFade) / P.edgeFade)); fade = fade * fade * (3 - 2 * fade); if (fade < 0.18) continue; }
    const base = lerp(P.scaleMin ?? 0.85, P.scaleMax ?? 1.15, lerp(rs, c.h, hv)) * (1 - hv * 0.35 * edge * edge);
    const yaw = c.dir + (ry * 2 - 1) * Math.PI * (1 - align);
    const tj = (rt * 2 - 1) * (P.tintJitter ?? 0.1) + c.tint * ct, b = 0.92 + 0.14 * rb;
    out.push({ variant: rv < cv ? c.v : Math.floor(rr * K), x, z, yaw, scale: base * fade, tint: [b * (1 + tj), b * (1 + tj * 0.3), b * (1 - tj * 0.6)] });
  }
  return out;
}

function makeGrassVariants(P, K) {
  const rng = makeRng(P.seed * 211 + 5), out = [];
  for (let v = 0; v < K; v++) out.push({ seed: P.seed * 613 + v * 7177, phase: rng(), height: rng.range(0.85, 1.15), density: rng.range(0.8, 1.15), hue: rng.signed() * (P.hueJitter ?? 6), headScale: rng.range(0.85, 1.15) });
  return out;
}

const G = { h: 100, s: 0.55, l: 0.22 }, GT = { h: 85, s: 0.55, l: 0.45 };
const gbase = { seed: 5, variants: 6, count: 220, patchRadius: 1.6, tileable: false, clumpCell: 0.5, clumpPull: 0.12, clumpAlign: 0.6, clumpHeight: 0.25, clumpTint: 0.12, clumpVariant: 0.4, scaleMin: 0.8, scaleMax: 1.2, tintJitter: 0.1, hueJitter: 6, bladeSegs: 5, taper: 1.6, twist: 0.8, spread: 25, bend: 0.4, sag: 1, lean: 0.35, fold: 0.6, roundNormals: 0.6, ao: 0.5, normalUp: 0.55, lodWiden: 0.8, dryTips: 0, headType: 'none', headRatio: 0, headWeight: 0.3, stalkHeight: 1.3, headLen: 0.05, baseColor: G, tipColor: GT, translucency: 0.6, dew: 0, sheen: 0.15, heightBright: 0.3, lumaJitter: 0.12, edgeFade: 0.35, edgeNoise: 0.6, mixSpecies: 'none', mixCount: 0 };
const GRASS_PRESETS = {
  'Lawn': { ...gbase, count: 420, patchRadius: 1.2, tileable: true, clumpCell: 0.25, clumpPull: 0.1, clumpAlign: 0.2, clumpHeight: 0.2, blades: 14, clumpRadius: 0.03, heightMin: 0.06, heightMax: 0.11, width: 0.004, bladeSegs: 3, bend: 0.25, lean: 0.1, fold: 0.4, spread: 18, translucency: 0.35, baseColor: { h: 105, s: 0.55, l: 0.2 }, tipColor: { h: 95, s: 0.6, l: 0.42 } },
  'Meadow grass': { ...gbase, blades: 18, clumpRadius: 0.05, heightMin: 0.25, heightMax: 0.5, width: 0.006, bend: 0.5, dryTips: 0.15, headType: 'seed', headRatio: 0.12, headLen: 0.05, headColor: { h: 38, s: 0.35, l: 0.6 }, translucency: 0.72, dew: 0.08, mixSpecies: 'Daisy', mixCount: 30 },
  'Wild tall grass': { ...gbase, count: 160, patchRadius: 1.8, blades: 22, clumpRadius: 0.06, heightMin: 0.55, heightMax: 1.0, width: 0.007, bend: 0.75, spread: 30, lean: 0.5, dryTips: 0.3, headType: 'seed', headRatio: 0.15, stalkHeight: 1.2, headLen: 0.08, headColor: { h: 35, s: 0.3, l: 0.55 } },
  'Golden field (Tsushima)': { ...gbase, count: 260, patchRadius: 2, clumpCell: 0.7, clumpPull: 0.35, clumpAlign: 0.85, clumpHeight: 0.55, clumpTint: 0.2, blades: 16, clumpRadius: 0.05, heightMin: 0.6, heightMax: 1.05, width: 0.008, bend: 0.85, lean: 0.7, sag: 1.2, spread: 18, fold: 0.8, dryTips: 0.45, headType: 'plume', headRatio: 0.08, stalkHeight: 1.12, headLen: 0.09, headWeight: 0.6, translucency: 0.5, baseColor: { h: 62, s: 0.4, l: 0.3 }, tipColor: { h: 46, s: 0.55, l: 0.62 }, dryColor: { h: 40, s: 0.5, l: 0.72 }, headColor: { h: 36, s: 0.35, l: 0.66 } },
  'Prairie': { ...gbase, count: 220, patchRadius: 1.8, clumpCell: 0.6, clumpAlign: 0.75, clumpHeight: 0.5, blades: 20, clumpRadius: 0.06, heightMin: 0.45, heightMax: 0.95, width: 0.006, bend: 0.9, lean: 0.6, dryTips: 0.55, headType: 'seed', headRatio: 0.18, headLen: 0.07, translucency: 0.42, headColor: { h: 40, s: 0.35, l: 0.82 }, baseColor: { h: 45, s: 0.45, l: 0.25 }, tipColor: { h: 48, s: 0.5, l: 0.6 }, dryColor: { h: 45, s: 0.55, l: 0.74 } },
  'Wheat field': { ...gbase, count: 200, patchRadius: 1.6, tileable: true, clumpCell: 0.8, clumpPull: 0.05, clumpAlign: 0.9, clumpHeight: 0.15, clumpVariant: 0.2, blades: 5, clumpRadius: 0.02, heightMin: 0.55, heightMax: 0.7, width: 0.008, bend: 0.15, lean: 0.2, spread: 8, twist: 0.4, headType: 'wheat', headRatio: 0.6, headWeight: 0.5, stalkHeight: 1.35, headLen: 0.08, awns: true, hueJitter: 3, translucency: 0.38, baseColor: { h: 48, s: 0.5, l: 0.42 }, tipColor: { h: 45, s: 0.6, l: 0.62 }, headColor: { h: 42, s: 0.65, l: 0.6 } },
  'Reeds & cattails': { ...gbase, count: 70, patchRadius: 1.4, clumpCell: 0.45, clumpPull: 0.5, clumpAlign: 0.3, blades: 14, clumpRadius: 0.08, heightMin: 1.1, heightMax: 1.7, width: 0.012, bend: 0.25, lean: 0.15, spread: 12, twist: 1.2, taper: 2.2, fold: 0.9, headType: 'cattail', headRatio: 0.2, stalkHeight: 1.05, headLen: 0.22, headWeight: 0.1, translucency: 0.45, dew: 0.15, baseColor: { h: 95, s: 0.45, l: 0.22 }, tipColor: { h: 80, s: 0.45, l: 0.42 }, headColor: { h: 25, s: 0.55, l: 0.22 } },
  'Savanna dry grass': { ...gbase, count: 200, patchRadius: 1.8, blades: 20, clumpRadius: 0.06, heightMin: 0.35, heightMax: 0.75, width: 0.005, bend: 0.65, spread: 35, dryTips: 0.8, headType: 'seed', headRatio: 0.1, translucency: 0.3, headColor: { h: 35, s: 0.4, l: 0.6 }, baseColor: { h: 70, s: 0.35, l: 0.32 }, tipColor: { h: 45, s: 0.45, l: 0.6 }, dryColor: { h: 40, s: 0.4, l: 0.7 } },
  'Tundra (windswept)': { ...gbase, count: 380, patchRadius: 1.4, tileable: true, clumpCell: 0.3, clumpAlign: 0.95, clumpHeight: 0.4, blades: 16, clumpRadius: 0.04, heightMin: 0.06, heightMax: 0.16, width: 0.004, bladeSegs: 4, bend: 0.85, lean: 0.9, sag: 0.5, spread: 30, dryTips: 0.5, headType: 'seed', headRatio: 0.06, headLen: 0.02, translucency: 0.25, dew: 0.2, baseColor: { h: 100, s: 0.15, l: 0.25 }, tipColor: { h: 80, s: 0.15, l: 0.6 }, dryColor: { h: 60, s: 0.12, l: 0.78 }, headColor: { h: 60, s: 0.1, l: 0.85 } },
  'Tropical broadleaf': { ...gbase, count: 90, patchRadius: 1.4, clumpCell: 0.5, clumpPull: 0.45, blades: 10, clumpRadius: 0.06, heightMin: 0.35, heightMax: 0.7, width: 0.03, bladeSegs: 6, taper: 2.4, bend: 0.65, sag: 0.8, spread: 28, twist: 0.5, fold: 1, roundNormals: 0.8, translucency: 0.85, dew: 0.25, baseColor: { h: 140, s: 0.65, l: 0.17 }, tipColor: { h: 120, s: 0.6, l: 0.45 } },
  'Dewy morning meadow': { ...gbase, count: 240, clumpAlign: 0.4, blades: 18, clumpRadius: 0.05, heightMin: 0.2, heightMax: 0.42, width: 0.006, bend: 0.45, translucency: 1, dew: 1, headType: 'seed', headRatio: 0.06, headColor: { h: 200, s: 0.3, l: 0.85 }, baseColor: { h: 160, s: 0.45, l: 0.15 }, tipColor: { h: 150, s: 0.35, l: 0.55 } },
  'Pampas grass': { ...gbase, count: 12, patchRadius: 1.6, clumpCell: 0.8, clumpPull: 0.1, clumpAlign: 0.3, variants: 4, blades: 70, clumpRadius: 0.18, heightMin: 0.8, heightMax: 1.3, width: 0.01, bend: 1.1, lean: 0.2, spread: 45, dryTips: 0.2, headType: 'plume', headRatio: 0.12, headWeight: 0.5, stalkHeight: 1.9, headLen: 0.45, headColor: { h: 38, s: 0.35, l: 0.82 }, baseColor: { h: 95, s: 0.3, l: 0.26 }, tipColor: { h: 80, s: 0.3, l: 0.48 } },
};

return { buildGrass, scatterGrass, makeGrassVariants, GRASS_PRESETS }; })();
__M['core/aquatic.js']=(()=>{
// Underwater plants & reef life. Like flowers/grass: K variant meshes (vertex colours, one material) scattered as
// instances. Plants sway with the shared wind (read it as current); corals and sponges are rigid (_WIND = 0).
// Reef structure ideas from Coralize (Abela, Liapis & Yannakakis 2015: stony corals, soft corals, sponges).
const { makeRng, v3 } = __M['core/rng.js'];
const { lerp, MeshB, C, mixc, scalec, tube } = __M['core/mesh.js'];

const UP = [0, 1, 0], CUR = v3.norm([1, 0, 0.25]); // local "current" direction (instances are yawed)

// ribbon: a strip along a centreline with `cols` columns across (odd → has a midrib); ruffled edges, twist.
function ribbon(M, pts, widths, hint, c0, c1, ph, { cols = 3, ruffle = 0, ruffleFreq = 9, twist = 0, fold = 0, r = 0.75, edge = null } = {}) {
  const n = pts.length, rows = [];
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), T = v3.norm(v3.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    let side = v3.cross(T, hint); if (v3.len(side) < 1e-4) side = v3.perp(T); side = v3.norm(v3.rot(v3.norm(side), T, twist * s));
    const nrm = v3.norm(v3.cross(side, T)), w = widths[i], row = [];
    const col = mixc(c0, c1, s);
    for (let j = 0; j < cols; j++) {
      const u = cols === 1 ? 0 : (j / (cols - 1)) * 2 - 1;
      const rf = ruffle * w * Math.pow(Math.abs(u), 1.5) * Math.sin(s * ruffleFreq * Math.PI + u * 2.1 + ph * 10);
      const fd = fold * w * (1 - Math.abs(u)) * 0.35;
      const cc = edge && Math.abs(u) > 0.8 ? mixc(col, edge, 0.6) : scalec(col, 1 - 0.12 * (1 - Math.abs(u)) * (fold > 0 ? 1 : 0));
      row.push(M.v(v3.add(v3.add(pts[i], v3.mul(side, u * w)), v3.mul(nrm, rf - fd)), cc, r, Math.min(1, 0.3 + s), ph));
    }
    rows.push(row);
  }
  M.grid(n, cols, (i, j) => rows[i][j]);
}
// buoyant centreline: starts along dir, is lifted toward up (buoyancy) and carried along the current, with a slow wave
function drift(base, dir, len, segs, buoy, current, wave, ph) {
  const pts = [base]; let d = v3.norm(dir), p = base;
  for (let i = 1; i <= segs; i++) {
    const s = i / segs;
    d = v3.norm(v3.add(v3.add(d, v3.mul(UP, buoy / segs * 2)), v3.mul(CUR, current / segs * 2)));
    const w = v3.mul(v3.norm(v3.cross(d, UP).every((x) => Math.abs(x) < 1e-6) ? [1, 0, 0] : v3.cross(d, UP)), Math.sin(s * 6 + ph * 9) * wave * len / segs);
    p = v3.add(v3.add(p, v3.mul(d, len / segs)), w); pts.push(p);
  }
  return pts;
}
const sphere = (M, c, R, col, rings, segs, ph, r = 0.6, squash = 1) => {
  const rows = [];
  for (let i = 0; i <= rings; i++) { const phi = (i / rings) * Math.PI, row = []; for (let j = 0; j <= segs; j++) { const t = (j / segs) * Math.PI * 2; row.push(M.v(v3.add(c, [Math.sin(phi) * Math.cos(t) * R, Math.cos(phi) * R * squash, Math.sin(phi) * Math.sin(t) * R]), scalec(col, 0.8 + 0.3 * (1 - i / rings)), r, 1, ph)); } rows.push(row); }
  M.grid(rings + 1, segs + 1, (i, j) => rows[i][j]);
};

const B = {
  // ---------------- plants ----------------
  kelp(M, P, V, rng, lod, ph) { // giant kelp: buoyant stipes with alternating blades on gas bladders
    const stipes = Math.max(1, Math.round(P.stipes * (lod >= 2 ? 0.5 : 1))), segs = lod >= 2 ? 6 : lod ? 10 : 16;
    const stC = C(P.stemColor, V.hue), bC = C(P.color, V.hue), bT = C(P.tipColor || P.color, V.hue), blC = C(P.bladderColor || P.stemColor, V.hue);
    for (let s = 0; s < stipes; s++) {
      const a = rng() * 6.283, H = V.height * rng.range(0.75, 1.05), base = [Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04];
      const pts = drift(base, v3.norm([Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15]), H, segs, P.buoyancy, P.current * 0.6, P.wave, ph + s);
      tube(M, pts, pts.map((_, i) => P.stemRadius * (1 - 0.5 * i / segs)), lod >= 2 ? 3 : 4, stC, (t) => t, ph);
      const nb = Math.max(2, Math.round(P.blades * (lod >= 2 ? 0.35 : lod ? 0.6 : 1)));
      for (let k = 0; k < nb; k++) {
        const t = 0.12 + 0.86 * (k + rng() * 0.5) / nb, i = Math.min(segs - 1, Math.floor(t * segs)), q = pts[i];
        const sideA = k * 2.4 + rng() * 0.6, out = [Math.cos(sideA), 0, Math.sin(sideA)];
        if (lod < 2 && P.bladders) sphere(M, q, P.stemRadius * 2.4, blC, 3, 5, ph, 0.75, 1.3);
        const L = P.bladeLen * rng.range(0.7, 1.15) * (t > 0.85 ? 1.3 : 1), bs = lod >= 2 ? 3 : lod ? 4 : 6;
        const bp = drift(q, v3.norm(v3.add(v3.mul(out, 0.8), [0, 0.6, 0])), L, bs, P.buoyancy * 0.6, P.current, P.wave * 0.5, ph + k);
        ribbon(M, bp, bp.map((_, j) => P.bladeWidth * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * j / bs)) ** 0.7), out, bC, bT, ph + k * 0.13, { cols: lod ? 2 : 3, ruffle: lod ? 0 : P.ruffle, r: 1 });
      }
    }
  },
  bullKelp(M, P, V, rng, lod, ph) { // single stipe → float bulb → streaming straps
    const segs = lod >= 2 ? 6 : lod ? 9 : 14, H = V.height;
    const pts = drift([0, 0, 0], [0.05, 1, 0], H, segs, P.buoyancy, P.current * 0.4, P.wave, ph);
    tube(M, pts, pts.map((_, i) => P.stemRadius * (0.6 + 0.6 * i / segs)), lod >= 2 ? 3 : 5, C(P.stemColor, V.hue), (t) => t, ph);
    const top = pts[segs]; sphere(M, top, P.bulbSize, C(P.bladderColor, V.hue), lod ? 4 : 6, lod ? 6 : 10, ph, 0.7);
    const n = Math.max(3, Math.round(P.blades * (lod >= 2 ? 0.4 : lod ? 0.7 : 1)));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + rng() * 0.3, out = [Math.cos(a), 0.2, Math.sin(a)], bs = lod >= 2 ? 3 : lod ? 5 : 8;
      const bp = drift(v3.add(top, v3.mul(out, P.bulbSize * 0.8)), v3.norm(v3.add(out, v3.mul(CUR, 1.5))), P.bladeLen * rng.range(0.7, 1.1), bs, -0.2, P.current, P.wave, ph + k);
      ribbon(M, bp, bp.map((_, j) => P.bladeWidth * (0.6 + 0.4 * Math.sin(Math.PI * j / bs))), out, C(P.color, V.hue), C(P.tipColor, V.hue), ph + k * 0.1, { cols: lod ? 2 : 3, ruffle: lod ? 0 : P.ruffle, r: 1 });
    }
  },
  ribbons(M, P, V, rng, lod, ph) { // eelgrass / tape grass / sea lettuce: buoyant ribbons from the base
    const n = Math.max(2, Math.round(P.blades * (lod >= 2 ? 0.35 : lod ? 0.6 : 1))), segs = lod >= 2 ? 3 : lod ? 5 : (P.segs || 8);
    for (let k = 0; k < n; k++) {
      const a = rng() * 6.283, r = Math.sqrt(rng()) * P.clumpRadius, out = [Math.cos(a), 0, Math.sin(a)];
      const L = V.height * rng.range(0.6, 1.05), sp = (P.spread * Math.PI) / 180 * rng.range(0.4, 1);
      const pts = drift([out[0] * r, 0, out[2] * r], [out[0] * Math.sin(sp), Math.cos(sp), out[2] * Math.sin(sp)], L, segs, P.buoyancy, P.current * rng.range(0.6, 1.2), P.wave, ph + k);
      const tip = P.roundTip ? (j) => Math.sqrt(Math.max(0, 1 - Math.pow(j / segs, 6))) : (j) => 1 - Math.pow(j / segs, 1.6);
      ribbon(M, pts, pts.map((_, j) => P.bladeWidth * rng.range(0.85, 1.1) * tip(j) * (P.wideMid ? Math.sin(Math.PI * Math.min(1, 0.15 + 0.85 * j / segs)) ** 0.5 : 1)), out,
        scalec(C(P.color, V.hue), rng.range(0.85, 1.1)), C(P.tipColor || P.color, V.hue), ph + k * 0.07, { cols: lod ? 2 : P.cols || 2, ruffle: lod >= 2 ? 0 : P.ruffle, ruffleFreq: P.ruffleFreq || 9, twist: P.twist * rng.range(0.5, 1.2), r: 1 });
    }
  },
  sword(M, P, V, rng, lod, ph) { // aquarium rosette (Amazon sword): petioles + lanceolate blades with a midrib
    const n = Math.max(3, Math.round(P.blades * (lod >= 2 ? 0.5 : 1))), bs = lod >= 2 ? 3 : lod ? 4 : 7;
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996, age = k / n, out = [Math.cos(a), 0, Math.sin(a)], el = lerp(75, 35, age) * Math.PI / 180;
      const d = v3.norm([out[0] * Math.cos(el), Math.sin(el), out[2] * Math.cos(el)]), pl = V.height * 0.35 * (1 - 0.3 * age);
      const pEnd = v3.add([0, 0, 0], v3.mul(d, pl));
      if (lod < 2) tube(M, [[0, 0, 0], pEnd], [P.stemRadius, P.stemRadius * 0.7], 3, C(P.stemColor, V.hue), (t) => t * 0.5, ph);
      const pts = drift(pEnd, v3.norm(v3.add(d, [0, 0.1, 0])), V.height * 0.65 * (1 - 0.35 * age), bs, -0.25, P.current * 0.3, 0.02, ph + k);
      ribbon(M, pts, pts.map((_, j) => P.bladeWidth * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + 0.95 * j / bs)), P.leafRound ?? 0.8)), out, C(P.color, V.hue + age * 6), C(P.tipColor, V.hue), ph + k * 0.1, { cols: lod ? 2 : P.ruffle ? 5 : 3, fold: lod ? 0 : 0.6, ruffle: lod ? 0 : P.ruffle || 0, ruffleFreq: 8, r: 1 });
    }
  },
  whorls(M, P, V, rng, lod, ph) { // hornwort / cabomba: stems with whorls of needles
    const stems = Math.max(1, Math.round(P.stems * (lod >= 2 ? 0.6 : 1))), segs = lod >= 2 ? 6 : 10;
    for (let s = 0; s < stems; s++) {
      const a = rng() * 6.283, H = V.height * rng.range(0.7, 1.05);
      const pts = drift([Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], v3.norm([Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25]), H, segs, 0.4, P.current * 0.4, P.wave, ph + s);
      tube(M, pts, pts.map(() => P.stemRadius), 3, C(P.stemColor, V.hue), (t) => t, ph);
      const nw = Math.max(3, Math.round(P.whorls * (lod >= 2 ? 0.4 : lod ? 0.7 : 1))), per = lod >= 2 ? 4 : P.needles;
      for (let w = 0; w < nw; w++) {
        const t = 0.1 + 0.9 * w / nw, i = Math.min(segs - 1, Math.floor(t * segs)), q = v3.lerp(pts[i], pts[i + 1], t * segs - i), T = v3.norm(v3.sub(pts[i + 1], pts[i]));
        const L = P.needleLen * (1 - 0.5 * t) * (t > 0.9 ? 0.7 : 1), col = C(P.color, V.hue + t * 8);
        for (let k = 0; k < per; k++) {
          const sd = v3.norm(v3.rot(v3.perp(T), T, (k / per) * 6.283 + w * 0.4)), dd = v3.norm(v3.add(v3.mul(sd, 0.8), v3.mul(T, 0.55)));
          const e = v3.add(q, v3.mul(dd, L)), m = v3.add(v3.lerp(q, e, 0.5), v3.mul(T, L * 0.1)), wv = v3.mul(v3.norm(v3.cross(dd, T)), P.needleWidth);
          const i0 = M.v(v3.sub(q, wv), scalec(col, 0.8), 1, 0.8, ph), i1 = M.v(v3.add(q, wv), scalec(col, 0.8), 1, 0.8, ph), i2 = M.v(m, col, 1, 0.9, ph), i3 = M.v(e, scalec(col, 1.15), 1, 1, ph);
          M.idx.push(i0, i1, i2, i1, i3, i2, i0, i2, i3);
        }
      }
    }
  },
  lily(M, P, V, rng, lod, ph) { // water lily: petioles to floating pads at the surface + a flower
    const n = Math.max(2, Math.round(P.blades * (lod >= 2 ? 0.6 : 1))), D = V.height, ring = P.padSize < 0.03 ? (lod ? 5 : 7) : lod >= 2 ? 8 : lod ? 12 : 20;
    const padC = C(P.color, V.hue), padE = C(P.tipColor, V.hue), stC = C(P.stemColor, V.hue);
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996 + rng() * 0.4, r = P.spreadRadius * Math.sqrt((k + 0.5) / n), c = [Math.cos(a) * r, D, Math.sin(a) * r], R = P.padSize * rng.range(0.7, 1.15);
      const mid = [c[0] * 0.4 + rng.signed() * 0.05, D * 0.5, c[2] * 0.4 + rng.signed() * 0.05];
      if (lod < 2 && !P.noStem) tube(M, [[0, 0, 0], mid, v3.add(c, [0, -0.01, 0])], [P.stemRadius, P.stemRadius, P.stemRadius * 0.8], 3, stC, (t) => t, ph);
      const notch = P.noNotch ? 0 : rng() * 6.283, nw = P.noNotch ? 0 : 0.18, ctr = M.v(v3.add(c, [0, 0.004, 0]), padC, 0.9, 1, ph), rim = [];
      for (let j = 0; j <= ring; j++) { const t = notch + nw + (j / ring) * (6.283 - 2 * nw), rr = R * (1 + 0.03 * Math.sin(t * 7)); rim.push(M.v([c[0] + Math.cos(t) * rr, D + 0.006 * Math.sin(t * 3), c[2] + Math.sin(t) * rr], mixc(padC, padE, 0.6), 0.9, 1, ph)); }
      for (let j = 0; j < ring; j++) M.idx.push(ctr, rim[j + 1], rim[j]);
    }
    if (P.flower && lod < 2) { // a cupped lily flower on the surface
      const c = [0, D + 0.01, 0], np = P.petals || 14, fc = C(P.flowerColor), fb = C(P.flowerBase || P.flowerColor);
      for (let k = 0; k < np; k++) { const L = k < np / 2 ? 1 : 0.75, a = (k / (np / 2)) * 6.283 + (k >= np / 2 ? 0.4 : 0), el = (k < np / 2 ? 35 : 55) * Math.PI / 180, out = [Math.cos(a), 0, Math.sin(a)];
        const d = v3.norm([out[0] * Math.cos(el), Math.sin(el), out[2] * Math.cos(el)]), pts = [c, v3.add(c, v3.mul(d, P.flowerSize * 0.5 * L)), v3.add(c, v3.mul(v3.norm(v3.add(d, [0, 0.25, 0])), P.flowerSize * L))];
        ribbon(M, pts, [P.flowerSize * 0.12, P.flowerSize * 0.2 * L, 0.0005], out, fb, fc, ph, { cols: 3, fold: 0.5, r: 0.66 }); }
      sphere(M, v3.add(c, [0, 0.012, 0]), P.flowerSize * 0.12, C({ h: 50, s: 0.9, l: 0.55 }), 3, 6, ph, 0.66, 0.6);
    }
  },
  anemone(M, P, V, rng, lod, ph) { // column + oral disc + rings of tapered, curling tentacles
    const R = P.columnRadius, H = V.height * 0.35, colC = C(P.stemColor, V.hue), tc = C(P.color, V.hue), tt = C(P.tipColor, V.hue), segs = lod >= 2 ? 6 : 10;
    const col = []; for (let i = 0; i <= 3; i++) col.push([0, H * i / 3, 0]);
    tube(M, col, col.map((_, i) => R * (1 + 0.25 * Math.sin(i))), segs, colC, () => 0.2, ph);
    const rings = lod >= 2 ? 1 : 2, per = Math.max(6, Math.round(P.blades * (lod >= 2 ? 0.4 : lod ? 0.65 : 1)) / rings | 0), ts = lod >= 2 ? 2 : lod ? 3 : 5;
    for (let r = 0; r < rings; r++) for (let k = 0; k < per; k++) {
      const a = (k / per) * 6.283 + r * 0.3, out = [Math.cos(a), 0, Math.sin(a)], base = [out[0] * R * (0.95 - 0.35 * r), H, out[2] * R * (0.95 - 0.35 * r)];
      const L = V.height * 0.75 * (1 - 0.25 * r) * rng.range(0.8, 1.1), pts = [base]; let d = v3.norm([out[0], 1.2 - 0.3 * r, out[2]]), p = base;
      for (let i = 1; i <= ts; i++) { d = v3.norm(v3.rot(d, v3.norm(v3.cross(out, UP)), -(P.curl ?? 0.4) / ts)); d = v3.norm(v3.add(d, v3.mul(CUR, P.current / ts))); p = v3.add(p, v3.mul(d, L / ts)); pts.push(p); }
      tube(M, pts, pts.map((_, i) => P.tentacleRadius * (1 - 0.75 * i / ts)), lod ? 3 : 4, mixc(tc, tt, 0.3), (t) => 0.4 + 0.6 * t, ph + k * 0.05);
      if (lod < 2) sphere(M, p, P.tentacleRadius * 0.6, tt, 2, 4, ph, 1);
    }
  },
  seaFan(M, P, V, rng, lod, ph) { // gorgonian soft coral: planar fractal branching, sways gently
    const yaw = rng() * 6.283, X = [Math.cos(yaw), 0, Math.sin(yaw)], col = C(P.color, V.hue), tip = C(P.tipColor, V.hue);
    const maxD = lod >= 2 ? P.levels - 1 : P.levels;
    const br = (p, ang, len, rad, d) => {
      const n = 3, pts = [p]; let q = p, a = ang;
      for (let i = 1; i <= n; i++) { a += rng.signed() * 0.12; q = v3.add(q, v3.add(v3.mul(X, Math.sin(a) * len / n), [0, Math.cos(a) * len / n, 0])); pts.push(q); }
      tube(M, pts, pts.map((_, i) => rad * (1 - 0.3 * i / n)), lod ? 3 : 4, mixc(col, tip, d / P.levels), () => 0.3 + 0.7 * d / P.levels, ph + d * 0.1);
      if (d >= maxD) return;
      const kids = 2 + (rng() < 0.35 ? 1 : 0);
      for (let k = 0; k < kids; k++) { const t = 0.35 + 0.6 * (k + rng() * 0.6) / kids, i = Math.min(n - 1, Math.floor(t * n)); br(v3.lerp(pts[i], pts[i + 1], t * n - i), a + (k % 2 ? 1 : -1) * rng.range(0.35, 0.7), len * rng.range(0.55, 0.75), rad * 0.72, d + 1); }
    };
    br([0, 0, 0], rng.signed() * 0.1, V.height * 0.35, P.stemRadius, 0);
  },
  // ---------------- rigid reef (corals, sponges) ----------------
  staghorn(M, P, V, rng, lod, ph) {
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), maxD = Math.min(P.levels, lod >= 2 ? 2 : P.levels);
    const br = (p, d, len, rad, depth) => {
      const n = lod ? 2 : 3, pts = [p]; let q = p, dd = d;
      for (let i = 1; i <= n; i++) { dd = v3.norm(v3.add(dd, v3.add(v3.mul(rng.unitVec(), 0.12), [0, 0.08, 0]))); q = v3.add(q, v3.mul(dd, len / n)); pts.push(q); }
      const end = depth >= maxD;
      tube(M, pts, pts.map((_, i) => rad * (1 - (end ? 0.35 : 0.15) * i / n)), lod >= 2 ? 4 : 6, mixc(col, tip, Math.min(1, depth / P.levels + (end ? 0.3 : 0))), () => 0, ph);
      if (end) { sphere(M, q, rad * 0.66, tip, 2, lod >= 2 ? 4 : 6, ph, 0); return; }
      const kids = 2;
      for (let k = 0; k < kids; k++) br(q, v3.norm(v3.add(v3.mul(dd, 0.7), v3.add(v3.mul(rng.unitVec(), 0.6), [0, 0.25, 0]))), len * rng.range(0.7, 0.9), rad * 0.82, depth + 1);
    };
    const n = P.stems; for (let s = 0; s < n; s++) { const a = (s / n) * 6.283 + rng() * 0.5; br([0, 0, 0], v3.norm([Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6]), V.height * 0.3, P.stemRadius, 0); }
  },
  brain(M, P, V, rng, lod, ph) { // hemisphere with meandering grooves
    const R = V.height, rings = lod >= 2 ? 8 : lod ? 14 : 26, segs = lod >= 2 ? 14 : lod ? 24 : 48, k = P.ridges, rows = [];
    const col = C(P.color, V.hue), groove = C(P.tipColor, V.hue), off = rng() * 10;
    for (let i = 0; i <= rings; i++) {
      const phi = (i / rings) * Math.PI * 0.5 * 1.08, row = [];
      for (let j = 0; j <= segs; j++) {
        const t = (j / segs) * 6.283, x = Math.sin(phi) * Math.cos(t), y = Math.cos(phi), z = Math.sin(phi) * Math.sin(t);
        const m = Math.abs(Math.sin(k * (x * 0.8 + z * 0.6) + 2.2 * Math.sin(k * 0.55 * y + off + 1.3 * Math.sin(k * 0.7 * x - off))));
        const gr = lod >= 2 ? 0 : Math.pow(1 - m, 6) * P.grooveDepth;
        const rr = R * (1 - gr) * (P.flatten ? (1 - P.flatten * (1 - y) * 0) : 1);
        row.push(M.v([x * rr * 1.15, Math.max(0, y * rr * (P.squash || 0.75)), z * rr * 1.15], mixc(col, groove, Math.min(1, gr / P.grooveDepth * 1.2)), 0, 0, ph));
      }
      rows.push(row);
    }
    M.grid(rings + 1, segs + 1, (i, j) => rows[i][j]);
  },
  tubeSponge(M, P, V, rng, lod, ph) { // cluster of open, flaring tubes with an inner wall and a rim
    const n = Math.max(1, Math.round(P.stems)), sg = P.ridges ? (lod >= 2 ? 8 : lod ? 24 : 48) : lod >= 2 ? 6 : lod ? 9 : 14, col = C(P.color, V.hue), inner = C(P.tipColor, V.hue);
    for (let s = 0; s < n; s++) {
      const a = (s / n) * 6.283 + rng() * 0.8, lean = rng.range(0.05, 0.35), H = V.height * rng.range(0.55, 1.05), R = P.stemRadius * rng.range(0.75, 1.2);
      const base = [Math.cos(a) * R * 0.9 * (n > 1), 0, Math.sin(a) * R * 0.9 * (n > 1)], top = v3.add(base, [Math.cos(a) * lean * H, H, Math.sin(a) * lean * H]);
      const ring = (c, r, colr) => { const out = []; for (let j = 0; j <= sg; j++) { const t = (j / sg) * 6.283; out.push(M.v([c[0] + Math.cos(t) * r, c[1], c[2] + Math.sin(t) * r], colr, 0, 0, ph)); } return out; };
      const lv = lod >= 2 ? 2 : 4, rows = [];
      for (let i = 0; i <= lv; i++) { const t = i / lv, rr = R * (0.8 + (P.flare ?? 0.35) * t * t) * (1 + 0.06 * Math.sin(t * 9 + s)); if (P.ridges && lod < 2) { const c0 = v3.lerp(base, top, t), out = []; for (let j = 0; j <= sg; j++) { const a2 = (j / sg) * 6.283, rr2 = rr * (1 + P.ridges * (0.5 + 0.5 * Math.cos(a2 * (P.ridgeCount || 12)))); out.push(M.v([c0[0] + Math.cos(a2) * rr2, c0[1], c0[2] + Math.sin(a2) * rr2], scalec(col, (0.7 + 0.3 * t) * (0.85 + 0.25 * Math.cos(a2 * (P.ridgeCount || 12)))), 0, 0, ph)); } rows.push(out); } else rows.push(ring(v3.lerp(base, top, t), rr, scalec(col, 0.75 + 0.3 * t))); }
      const inn = ring(v3.lerp(base, top, 0.55), R * 0.6, scalec(inner, 0.5)), innTop = ring(top, R * 0.85, inner);
      for (let i = 0; i < lv; i++) for (let j = 0; j < sg; j++) { const a0 = rows[i][j], b0 = rows[i][j + 1], c0 = rows[i + 1][j], d0 = rows[i + 1][j + 1]; M.idx.push(a0, b0, c0, b0, d0, c0); }
      const rimO = rows[lv];
      for (let j = 0; j < sg; j++) { M.idx.push(rimO[j], innTop[j], rimO[j + 1], rimO[j + 1], innTop[j], innTop[j + 1]); M.idx.push(innTop[j], inn[j], innTop[j + 1], innTop[j + 1], inn[j], inn[j + 1]); }
    }
  },
  // ---------------- v11 additions: algae & aquarium plants ----------------
  halimeda(M, P, V, rng, lod, ph) { // cactus algae: branching chains of small calcified discs
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), maxD = lod >= 2 ? 1 : 3, ring = lod ? 5 : 8;
    const disc = (c, d, r) => { const sd = v3.norm(v3.rot(v3.perp(d), d, rng() * 6.283)), nrm = v3.norm(v3.cross(sd, d)), ctr = M.v(c, mixc(col, tip, rng() * 0.5), 0.8, 0.8, ph), rim = [];
      for (let j = 0; j <= ring; j++) { const a = (j / ring) * 6.283; rim.push(M.v(v3.add(c, v3.add(v3.mul(sd, Math.cos(a) * r * 1.2), v3.mul(d, Math.sin(a) * r * 0.8 + r * 0.2))), scalec(col, 0.85), 0.8, 0.8, ph)); }
      for (let j = 0; j < ring; j++) M.idx.push(ctr, rim[j], rim[j + 1]); return nrm; };
    const chain = (p, d, n, r, depth) => { let q = p, dd = d;
      for (let i = 0; i < n; i++) { dd = v3.norm(v3.add(dd, v3.add(v3.mul(rng.unitVec(), 0.35), [0, 0.15, 0]))); q = v3.add(q, v3.mul(dd, r * 1.7)); disc(q, dd, r);
        if (depth < maxD && rng() < 0.28) chain(q, v3.norm(v3.add(dd, v3.mul(rng.unitVec(), 0.9))), Math.max(2, n - i - 1), r * 0.92, depth + 1); } };
    for (let s = 0; s < P.stems; s++) chain([0, 0, 0], v3.norm(v3.add([0, 1, 0], v3.mul(rng.unitVec(), 0.5))), Math.round(V.height / (P.discSize * 1.7)), P.discSize, 0);
  },
  padina(M, P, V, rng, lod, ph) { // fan algae: cupped, funnel-like fans with concentric growth bands
    const n = Math.max(1, Math.round(P.blades * (lod >= 2 ? 0.5 : 1))), rr = lod >= 2 ? 3 : lod ? 5 : 8, ss = lod >= 2 ? 6 : lod ? 10 : 16;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + rng() * 0.6, R = V.height * rng.range(0.6, 1), spread = rng.range(2.2, 3.6), rows = [];
      const fwd = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)], up = 0.75;
      for (let i = 0; i <= rr; i++) { const t = i / rr, row = [];
        for (let j = 0; j <= ss; j++) { const u = (j / ss - 0.5) * spread, curl = P.cup * t * t;
          const pt = v3.add(v3.add(v3.mul(fwd, Math.cos(u) * R * t * (1 - curl * 0.3)), v3.mul(side, Math.sin(u) * R * t)), [0, R * t * up + (1 - Math.cos(u)) * R * t * P.cup * 0.4, 0]);
          const band = 0.5 + 0.5 * Math.sin(t * 22), cc = mixc(C(P.color, V.hue), C(P.tipColor, V.hue), band * 0.6 + t * 0.2);
          row.push(M.v(pt, cc, 0.8, t, ph)); }
        rows.push(row); }
      M.grid(rr + 1, ss + 1, (i, j) => rows[i][j]);
    }
  },
  caulerpa(M, P, V, rng, lod, ph) { // grape algae: creeping runner with upright stalks covered in little spheres
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), n = Math.max(2, Math.round(P.blades * (lod >= 2 ? 0.5 : 1)));
    const run = []; let p = [-0.1, 0.004, 0], a = rng() * 6.283; for (let i = 0; i <= n; i++) { a += rng.signed() * 0.6; p = v3.add(p, [Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04]); run.push(p); }
    tube(M, run, run.map(() => 0.0025), 3, scalec(col, 0.7), () => 0.1, ph);
    for (let i = 1; i <= n; i++) { const b = run[i], H = V.height * rng.range(0.5, 1), top = v3.add(b, [rng.signed() * 0.01, H, rng.signed() * 0.01]);
      tube(M, [b, top], [0.0018, 0.0014], 3, col, (t) => t, ph);
      const g = lod >= 2 ? 3 : lod ? 6 : 12; for (let k = 0; k < g; k++) { const t = 0.3 + 0.7 * k / g, q = v3.add(v3.lerp(b, top, t), v3.mul(rng.unitVec(), 0.006)); sphere(M, q, P.grape * rng.range(0.8, 1.2), mixc(col, tip, rng()), 2, lod ? 4 : 5, ph, 0.8); } }
  },
  sargassum(M, P, V, rng, lod, ph) { // gulfweed: branching stems with small serrated leaves and round floats
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), segs = lod >= 2 ? 5 : 8;
    for (let s = 0; s < P.stems; s++) {
      const a2 = rng() * 6.283, pts = drift([0, 0, 0], v3.norm([Math.cos(a2) * 0.4, 1, Math.sin(a2) * 0.4]), V.height * rng.range(0.7, 1), segs, P.buoyancy, P.current, P.wave, ph + s);
      tube(M, pts, pts.map(() => 0.0018), 3, scalec(col, 0.7), (t) => t, ph);
      const nl = lod >= 2 ? 5 : lod ? 10 : 18;
      for (let k = 0; k < nl; k++) { const t = 0.1 + 0.9 * k / nl, i = Math.min(segs - 1, Math.floor(t * segs)), q = v3.lerp(pts[i], pts[i + 1], t * segs - i), T = v3.norm(v3.sub(pts[i + 1], pts[i]));
        const sd = v3.norm(v3.rot(v3.perp(T), T, k * 2.4)), d = v3.norm(v3.add(v3.mul(sd, 0.85), v3.mul(T, 0.5)));
        if (k % 3 === 2 && lod < 2) sphere(M, v3.add(q, v3.mul(sd, 0.006)), P.floatSize, C(P.floatColor || P.tipColor, V.hue), 2, 5, ph, 0.9);
        else { const L = P.bladeLen * rng.range(0.7, 1.1), lp = [q, v3.add(q, v3.mul(d, L * 0.5)), v3.add(q, v3.mul(d, L))]; ribbon(M, lp, [P.bladeWidth * 0.3, P.bladeWidth, 0.0003], sd, col, tip, ph + k * 0.1, { cols: 2, r: 1 }); } }
    }
  },
  moss(M, P, V, rng, lod, ph) { // java moss: a low mound of fine wiry strands
    const n = Math.max(20, Math.round(P.blades * (lod >= 2 ? 0.25 : lod ? 0.5 : 1))), R = P.spreadRadius, col = C(P.color, V.hue), tip = C(P.tipColor, V.hue);
    for (let k = 0; k < n; k++) {
      const a = rng() * 6.283, r = Math.sqrt(rng()) * R, base = [Math.cos(a) * r, V.height * (1 - (r / R) ** 2) * 0.6 * rng(), Math.sin(a) * r];
      const d = v3.norm(v3.add(rng.unitVec(), [Math.cos(a) * 0.6, 0.9, Math.sin(a) * 0.6])), L = P.bladeLen * rng.range(0.6, 1.2), pts = [base, v3.add(base, v3.add(v3.mul(d, L * 0.5), v3.mul(rng.unitVec(), L * 0.15))), v3.add(base, v3.mul(d, L))];
      ribbon(M, pts, [P.bladeWidth, P.bladeWidth * 0.8, P.bladeWidth * 0.3], rng.unitVec(), scalec(col, rng.range(0.7, 1)), tip, ph + k * 0.01, { cols: 2, r: 1 });
    }
  },
  // ---------------- v11 additions: stony corals ----------------
  table(M, P, V, rng, lod, ph) { // table Acropora: short stalk + broad flat plate with radial branch texture and a scalloped rim
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), H = V.height * 0.45, R = V.height * P.plateRatio;
    tube(M, [[0, 0, 0], [0.02, H * 0.6, 0], [0, H, 0]], [R * 0.14, R * 0.1, R * 0.16], lod ? 6 : 8, scalec(col, 0.7), () => 0, ph);
    const tiers = P.tiers || 1;
    for (let tr = 0; tr < tiers; tr++) {
      const y0 = H + tr * R * 0.12, Rt = R * (1 - tr * 0.3), rr = lod >= 2 ? 4 : lod ? 7 : 12, ss = lod >= 2 ? 16 : lod ? 32 : 64, rows = [], bot = [];
      for (let i = 0; i <= rr; i++) { const t = i / rr, row = [], brow = [];
        for (let j = 0; j <= ss; j++) { const a = (j / ss) * 6.283 + tr, rim = 1 + 0.08 * Math.sin(a * 9 + tr) + 0.04 * Math.sin(a * 23), r2 = Rt * t * rim;
          const ridge = lod >= 2 ? 0 : 0.5 + 0.5 * Math.cos(a * (P.radials || 40)), y = y0 + Rt * 0.08 * (1 - t * t) * 0.5 - Rt * 0.04 * t * t + ridge * Rt * 0.012 * t;
          row.push(M.v([Math.cos(a) * r2, y, Math.sin(a) * r2], mixc(scalec(col, 0.85 + 0.25 * ridge), tip, t ** 3), 0, 0, ph));
          brow.push(M.v([Math.cos(a) * r2 * 0.98, y - Rt * 0.03, Math.sin(a) * r2 * 0.98], scalec(col, 0.55), 0, 0, ph)); }
        rows.push(row); bot.push(brow); }
      M.grid(rr + 1, ss + 1, (i, j) => rows[i][j]); M.grid(rr + 1, ss + 1, (i, j) => bot[i][ss - j]);
    }
  },
  elkhorn(M, P, V, rng, lod, ph) { // elkhorn: broad, flattened, forking antler-like branches reaching out and up
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), maxD = lod >= 2 ? 1 : P.levels;
    const br = (p, d, len, w, depth) => {
      const n = lod ? 3 : 5, pts = [p]; let q = p, dd = d;
      for (let i = 1; i <= n; i++) { dd = v3.norm(v3.add(dd, [0, 0.05, 0])); q = v3.add(q, v3.mul(dd, len / n)); pts.push(q); }
      const sd = v3.norm(v3.cross(d, [0, 1, 0])), nrm = v3.norm(v3.cross(sd, d)), end = depth >= maxD;
      for (const off of [1, -1]) ribbon(M, pts.map((x) => v3.add(x, v3.mul(nrm, off * w * 0.12))), pts.map((_, i) => w * (1 + 0.35 * i / n) * (end ? 1 - 0.5 * (i / n) ** 2 : 1)), nrm, mixc(col, tip, depth / P.levels * 0.6), mixc(col, tip, Math.min(1, depth / P.levels + 0.3)), ph, { cols: 3, r: 0 });
      if (end) return;
      const spread = rng.range(0.35, 0.6);
      for (const sgn of [-1, 1]) br(q, v3.norm(v3.add(v3.mul(dd, Math.cos(spread)), v3.mul(sd, sgn * Math.sin(spread)))), len * rng.range(0.65, 0.85), w * 0.85, depth + 1);
    };
    for (let s = 0; s < P.stems; s++) { const a = (s / P.stems) * 6.283 + rng() * 0.4; br([0, 0, 0], v3.norm([Math.cos(a), 0.55, Math.sin(a)]), V.height * 0.35, P.stemRadius, 0); }
  },
  pillar(M, P, V, rng, lod, ph) { // pillar coral: upright columns with rounded, fuzzy (polyp-speckled) tops
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), n = Math.round(P.stems), sg = lod >= 2 ? 6 : lod ? 8 : 12;
    for (let s = 0; s < n; s++) { const a = rng() * 6.283, r = Math.sqrt(rng()) * P.clumpRadius, base = [Math.cos(a) * r, 0, Math.sin(a) * r], H = V.height * rng.range(0.45, 1), R = P.stemRadius * rng.range(0.8, 1.2);
      const pts = [base, v3.add(base, [rng.signed() * 0.02, H * 0.5, rng.signed() * 0.02]), v3.add(base, [rng.signed() * 0.03, H, rng.signed() * 0.03])];
      tube(M, pts, [R * 1.1, R, R * 0.95], sg, mixc(col, tip, 0.2), () => 0, ph); sphere(M, pts[2], R * 0.95, tip, lod ? 3 : 5, sg, ph, 0); }
  },
  plate(M, P, V, rng, lod, ph) { // lettuce / plate coral: overlapping whorls of thin, ruffled, upturned plates
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), n = Math.max(2, Math.round(P.blades * (lod >= 2 ? 0.5 : 1))), rr = lod >= 2 ? 3 : lod ? 5 : 8, ss = lod >= 2 ? 6 : lod ? 10 : 18;
    for (let k = 0; k < n; k++) { const a0 = k * 2.39996, span = rng.range(1.2, 2.2), y0 = V.height * (k / n) * 0.6, R = V.height * rng.range(0.6, 1) * (1 - 0.3 * k / n), tilt = rng.range(0.25, 0.7), rows = [];
      for (let i = 0; i <= rr; i++) { const t = i / rr, row = [];
        for (let j = 0; j <= ss; j++) { const a = a0 + (j / ss - 0.5) * span, rf = P.ruffle * R * 0.12 * t * t * Math.sin(a * 11 + k);
          row.push(M.v([Math.cos(a) * R * (0.15 + 0.85 * t), y0 + Math.sin(tilt) * R * t + rf, Math.sin(a) * R * (0.15 + 0.85 * t)], mixc(col, tip, t ** 2), 0, 0, ph)); }
        rows.push(row); }
      M.grid(rr + 1, ss + 1, (i, j) => rows[i][j]); }
  },
  mushroom(M, P, V, rng, lod, ph) { // mushroom coral: free-living oval disc with radial septa
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), R = V.height, rr = lod >= 2 ? 4 : lod ? 8 : 14, ss = lod >= 2 ? 16 : lod ? 40 : 96, rows = [], k = P.radials || 48;
    for (let i = 0; i <= rr; i++) { const t = i / rr, row = [];
      for (let j = 0; j <= ss; j++) { const a = (j / ss) * 6.283, sept = lod >= 2 ? 0 : Math.pow(0.5 + 0.5 * Math.cos(a * k), 4), r2 = R * t;
        row.push(M.v([Math.cos(a) * r2 * 1.3, R * 0.28 * (1 - t * t) + sept * R * 0.025 * t, Math.sin(a) * r2 * 0.95], mixc(tip, col, Math.min(1, t * 1.3 + sept * 0.3)), 0, 0, ph)); }
      rows.push(row); }
    M.grid(rr + 1, ss + 1, (i, j) => rows[i][j]);
  },
  bubble(M, P, V, rng, lod, ph) { // bubble coral: a mound packed with grape-like translucent vesicles
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), n = Math.max(8, Math.round(P.blades * (lod >= 2 ? 0.35 : lod ? 0.6 : 1))), R = V.height;
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, th = Math.acos(1 - u), phi = k * 2.39996, rr = R * rng.range(0.9, 1.05);
      const c = [Math.sin(th) * Math.cos(phi) * rr * 1.2, Math.cos(th) * rr * 0.8, Math.sin(th) * Math.sin(phi) * rr * 1.2];
      sphere(M, c, R * P.bubbleSize * rng.range(0.75, 1.25), mixc(col, tip, rng() * 0.5), lod ? 3 : 4, lod ? 5 : 8, ph, 0); }
  },
  // ---------------- v11 additions: soft corals ----------------
  leather(M, P, V, rng, lod, ph) { // toadstool leather coral: thick stalk + wavy, polyp-fuzzed cap
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), H = V.height * 0.55, R = V.height * 0.6, rr = lod >= 2 ? 3 : lod ? 5 : 9, ss = lod >= 2 ? 12 : lod ? 24 : 48;
    tube(M, [[0, 0, 0], [0.01, H * 0.6, 0], [0, H, 0]], [R * 0.32, R * 0.26, R * 0.3], lod ? 8 : 12, scalec(col, 0.8), (t) => t * 0.3, ph);
    for (const side of [1, -1]) { const rows = [];
      for (let i = 0; i <= rr; i++) { const t = i / rr, row = [];
        for (let j = 0; j <= ss; j++) { const a = (j / ss) * 6.283, wav = P.ruffle * R * 0.12 * t * t * Math.sin(a * 6 + rng() * 0.2), r2 = R * t;
          row.push(M.v([Math.cos(a) * r2, H + R * 0.12 * (1 - t * t) + wav - (side < 0 ? R * 0.04 : 0), Math.sin(a) * r2], side > 0 ? mixc(col, tip, (0.5 + 0.5 * Math.sin(j * 7.3 + i * 3.1)) * 0.6) : scalec(col, 0.7), 0.5, 0.5 * t, ph)); }
        rows.push(row); }
      M.grid(rr + 1, ss + 1, (i, j) => (side > 0 ? rows[i][j] : rows[i][ss - j])); }
  },
  treeCoral(M, P, V, rng, lod, ph) { // Dendronephthya: translucent branching trunk crowned with clusters of colourful polyp puffs
    const stem = C(P.stemColor, V.hue), col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), maxD = lod >= 2 ? 1 : P.levels;
    const br = (p, d, len, r, depth) => { const q = v3.add(p, v3.mul(d, len)), m = v3.add(v3.lerp(p, q, 0.5), v3.mul(rng.unitVec(), len * 0.08));
      tube(M, [p, m, q], [r, r * 0.85, r * 0.7], lod ? 4 : 6, stem, () => 0.3 + 0.2 * depth, ph);
      if (depth >= maxD) { const n = lod >= 2 ? 2 : lod ? 4 : 7; for (let k = 0; k < n; k++) sphere(M, v3.add(q, v3.mul(rng.unitVec(), len * 0.35)), len * P.puffSize * rng.range(0.7, 1.2), mixc(col, tip, rng()), 2, lod ? 4 : 6, ph, 0.8); return; }
      const kids = 2 + (rng() < 0.5 ? 1 : 0); for (let k = 0; k < kids; k++) br(q, v3.norm(v3.add(v3.mul(d, 0.6), v3.add(v3.mul(rng.unitVec(), 0.7), [0, 0.3, 0]))), len * rng.range(0.6, 0.8), r * 0.7, depth + 1); };
    br([0, 0, 0], [0, 1, 0], V.height * 0.35, P.stemRadius, 0);
  },
  seaWhip(M, P, V, rng, lod, ph) { // sea whips: a few long, thin, unbranched whips from one holdfast
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), segs = lod >= 2 ? 5 : lod ? 8 : 12;
    for (let s = 0; s < P.stems; s++) { const a = rng() * 6.283, pts = drift([0, 0, 0], v3.norm([Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35]), V.height * rng.range(0.6, 1), segs, 0.3, P.current, P.wave, ph + s);
      tube(M, pts, pts.map((_, i) => P.stemRadius * (1 - 0.6 * i / segs)), lod ? 3 : 5, mixc(col, tip, 0.3), (t) => t, ph); }
  },
  seaPen(M, P, V, rng, lod, ph) { // sea pen: a quill — bare stalk below, two rows of polyp leaves above
    const col = C(P.color, V.hue), tip = C(P.tipColor, V.hue), H = V.height, segs = lod >= 2 ? 4 : 8;
    const pts = drift([0, 0, 0], [0, 1, 0], H, segs, 0.1, P.current * 0.3, 0.01, ph); tube(M, pts, pts.map((_, i) => P.stemRadius * (1 - 0.5 * i / segs)), 5, scalec(col, 0.85), (t) => t, ph);
    const nl = lod >= 2 ? 6 : lod ? 10 : 18;
    for (let k = 0; k < nl; k++) { const t = 0.35 + 0.62 * k / nl, i = Math.min(segs - 1, Math.floor(t * segs)), q = v3.lerp(pts[i], pts[i + 1], t * segs - i), L = H * 0.22 * Math.sin(Math.PI * (t - 0.3) / 0.72);
      for (const sgn of [1, -1]) { const d = v3.norm([sgn, 0.55, 0.1]), lp = [q, v3.add(q, v3.mul(d, L * 0.5)), v3.add(q, v3.mul(d, L))]; ribbon(M, lp, [P.bladeWidth * 0.4, P.bladeWidth, P.bladeWidth * 0.6], [0, 0, 1], col, tip, ph + k * 0.05, { cols: 2, ruffle: lod ? 0 : 0.4, ruffleFreq: 5, r: 0.8 }); } }
  },
  zoanthids(M, P, V, rng, lod, ph) { // zoanthid / polyp carpet: dense short polyps with coloured oral discs and tentacle rims
    const n = Math.max(6, Math.round(P.blades * (lod >= 2 ? 0.35 : lod ? 0.6 : 1))), R = P.spreadRadius, col = C(P.stemColor, V.hue), disc = C(P.color, V.hue), rimC = C(P.tipColor, V.hue), sg = lod ? 6 : 9;
    for (let k = 0; k < n; k++) { const a = k * 2.39996, r = R * Math.sqrt((k + 0.5) / n), base = [Math.cos(a) * r, 0, Math.sin(a) * r], H = V.height * rng.range(0.6, 1.1), pr = P.polypRadius * rng.range(0.8, 1.15), top = v3.add(base, [rng.signed() * pr * 0.4, H, rng.signed() * pr * 0.4]);
      tube(M, [base, top], [pr * 0.8, pr], sg, col, (t) => t * 0.3, ph);
      const ctr = M.v(v3.add(top, [0, pr * 0.1, 0]), scalec(disc, 0.7), 0.5, 0.3, ph), rim = [];
      for (let j = 0; j <= sg * 2; j++) { const t = (j / (sg * 2)) * 6.283, tt = j % 2 ? 1.45 : 1.05; rim.push(M.v(v3.add(top, [Math.cos(t) * pr * tt, pr * 0.05, Math.sin(t) * pr * tt]), j % 2 ? rimC : disc, 0.5, 0.3, ph)); }
      for (let j = 0; j < sg * 2; j++) M.idx.push(ctr, rim[j + 1], rim[j]); }
  },
};
const RIGID = new Set(['staghorn', 'brain', 'tubeSponge', 'table', 'elkhorn', 'pillar', 'plate', 'mushroom', 'bubble', 'halimeda']);

function buildAquatic(P, V, lod = 0) {
  const rng = makeRng(V.seed), M = new MeshB();
  B[P.kind](M, P, V, rng, lod, V.phase);
  const out = M.finish();
  if (RIGID.has(P.kind)) out.wind.fill(0);
  out.stats = { tris: out.index.length / 3 };
  return out;
}
function makeAquaticVariants(P, K) {
  const rng = makeRng(P.seed * 173 + 11), out = [];
  for (let v = 0; v < K; v++) out.push({ seed: P.seed * 829 + v * 6481, phase: rng(), height: lerp(P.heightMin, P.heightMax, rng()), hue: rng.signed() * (P.hueJitter ?? 8) });
  return out;
}

const AQ = { seed: 4, variants: 4, count: 24, patchRadius: 1.2, clump: 0.6, clumpSize: 6, scaleMin: 0.8, scaleMax: 1.2, tintJitter: 0.1, hueJitter: 8, buoyancy: 0.6, current: 0.25, wave: 0.03, ruffle: 0, twist: 0, stemRadius: 0.006 };
const G = (h, s, l) => ({ h, s, l });
const AQUATIC_PRESETS = {
  'Giant kelp': { ...AQ, kind: 'kelp', count: 9, patchRadius: 1.6, variants: 3, heightMin: 3.5, heightMax: 6, stipes: 3, blades: 16, bladeLen: 0.55, bladeWidth: 0.07, bladders: true, ruffle: 0.35, buoyancy: 0.9, current: 0.35, wave: 0.05, stemRadius: 0.012, color: G(40, 0.6, 0.32), tipColor: G(48, 0.55, 0.45), stemColor: G(35, 0.55, 0.22), bladderColor: G(42, 0.6, 0.35) },
  'Bull kelp': { ...AQ, kind: 'bullKelp', count: 7, patchRadius: 1.5, variants: 3, heightMin: 2.5, heightMax: 4, blades: 14, bladeLen: 1.4, bladeWidth: 0.05, bulbSize: 0.07, ruffle: 0.25, buoyancy: 1.2, current: 0.6, stemRadius: 0.012, color: G(38, 0.55, 0.3), tipColor: G(45, 0.5, 0.42), stemColor: G(32, 0.5, 0.25), bladderColor: G(36, 0.55, 0.3) },
  'Eelgrass meadow': { ...AQ, kind: 'ribbons', count: 140, patchRadius: 1.6, variants: 5, heightMin: 0.5, heightMax: 0.9, blades: 9, clumpRadius: 0.03, bladeWidth: 0.0045, spread: 15, roundTip: true, buoyancy: 0.5, current: 0.35, wave: 0.02, segs: 8, color: G(110, 0.55, 0.25), tipColor: G(95, 0.5, 0.4) },
  'Tape grass (Vallisneria)': { ...AQ, kind: 'ribbons', count: 60, patchRadius: 1.0, heightMin: 0.4, heightMax: 0.8, blades: 12, clumpRadius: 0.04, bladeWidth: 0.006, spread: 12, roundTip: true, twist: 2.4, buoyancy: 0.7, current: 0.2, color: G(100, 0.55, 0.3), tipColor: G(90, 0.5, 0.42) },
  'Sea lettuce': { ...AQ, kind: 'ribbons', count: 30, patchRadius: 0.9, heightMin: 0.15, heightMax: 0.3, blades: 7, clumpRadius: 0.03, bladeWidth: 0.05, spread: 55, wideMid: true, cols: 5, ruffle: 0.6, ruffleFreq: 6, buoyancy: 0.25, current: 0.15, segs: 6, color: G(105, 0.65, 0.42), tipColor: G(95, 0.7, 0.55) },
  'Red algae': { ...AQ, kind: 'ribbons', count: 40, patchRadius: 0.9, heightMin: 0.15, heightMax: 0.35, blades: 10, clumpRadius: 0.03, bladeWidth: 0.012, spread: 40, cols: 3, ruffle: 0.5, ruffleFreq: 12, twist: 1, buoyancy: 0.35, current: 0.15, segs: 6, color: G(350, 0.55, 0.32), tipColor: G(5, 0.6, 0.45) },
  'Amazon sword': { ...AQ, kind: 'sword', count: 14, patchRadius: 0.8, heightMin: 0.3, heightMax: 0.45, blades: 14, bladeWidth: 0.025, stemRadius: 0.003, current: 0.1, color: G(115, 0.6, 0.3), tipColor: G(100, 0.55, 0.42), stemColor: G(100, 0.4, 0.4) },
  'Hornwort': { ...AQ, kind: 'whorls', count: 14, patchRadius: 0.8, heightMin: 0.4, heightMax: 0.7, stems: 4, whorls: 14, needles: 8, needleLen: 0.03, needleWidth: 0.0012, stemRadius: 0.0018, current: 0.2, wave: 0.02, color: G(105, 0.6, 0.3), stemColor: G(95, 0.4, 0.35) },
  'Water lily': { ...AQ, kind: 'lily', count: 5, patchRadius: 1.6, clump: 0.2, variants: 3, heightMin: 0.7, heightMax: 1.0, blades: 7, spreadRadius: 0.45, padSize: 0.16, stemRadius: 0.004, flower: true, flowerSize: 0.09, petals: 14, current: 0.05, buoyancy: 0, color: G(110, 0.5, 0.25), tipColor: G(15, 0.4, 0.3), stemColor: G(20, 0.35, 0.3), flowerColor: G(330, 0.5, 0.85), flowerBase: G(340, 0.6, 0.65) },
  'Sea anemone': { ...AQ, kind: 'anemone', count: 10, patchRadius: 0.8, heightMin: 0.1, heightMax: 0.18, blades: 40, columnRadius: 0.035, tentacleRadius: 0.004, curl: 0.5, current: 0.15, hueJitter: 25, color: G(320, 0.55, 0.6), tipColor: G(290, 0.7, 0.75), stemColor: G(10, 0.45, 0.4) },
  'Sea fan (gorgonian)': { ...AQ, kind: 'seaFan', count: 6, patchRadius: 1.0, clump: 0.3, variants: 3, heightMin: 0.6, heightMax: 1.0, levels: 5, stemRadius: 0.01, current: 0.1, hueJitter: 20, color: G(285, 0.55, 0.35), tipColor: G(300, 0.6, 0.55) },
  // ---- v11: more plants & algae ----
  'Turtle grass': { ...AQ, kind: 'ribbons', count: 110, patchRadius: 1.5, variants: 5, heightMin: 0.2, heightMax: 0.35, blades: 5, clumpRadius: 0.015, bladeWidth: 0.009, spread: 12, roundTip: true, buoyancy: 0.4, current: 0.25, segs: 6, color: G(95, 0.5, 0.26), tipColor: G(70, 0.35, 0.42) },
  'Java fern': { ...AQ, kind: 'sword', count: 10, patchRadius: 0.7, heightMin: 0.18, heightMax: 0.3, blades: 9, bladeWidth: 0.018, leafRound: 1, ruffle: 0.35, stemRadius: 0.002, current: 0.08, color: G(120, 0.5, 0.2), tipColor: G(110, 0.45, 0.32), stemColor: G(30, 0.3, 0.25) },
  'Anubias': { ...AQ, kind: 'sword', count: 10, patchRadius: 0.6, heightMin: 0.1, heightMax: 0.18, blades: 8, bladeWidth: 0.03, leafRound: 0.5, stemRadius: 0.0025, current: 0.05, color: G(125, 0.55, 0.18), tipColor: G(118, 0.5, 0.28), stemColor: G(110, 0.35, 0.3) },
  'Cryptocoryne': { ...AQ, kind: 'sword', count: 14, patchRadius: 0.6, heightMin: 0.12, heightMax: 0.22, blades: 10, bladeWidth: 0.016, ruffle: 0.25, stemRadius: 0.002, current: 0.06, hueJitter: 20, color: G(15, 0.4, 0.3), tipColor: G(60, 0.4, 0.3), stemColor: G(10, 0.35, 0.3) },
  'Java moss': { ...AQ, kind: 'moss', count: 8, patchRadius: 0.6, clump: 0.3, heightMin: 0.05, heightMax: 0.09, blades: 220, spreadRadius: 0.12, bladeLen: 0.03, bladeWidth: 0.0012, current: 0.05, color: G(110, 0.55, 0.22), tipColor: G(95, 0.55, 0.38) },
  'Duckweed': { ...AQ, kind: 'lily', count: 8, patchRadius: 0.9, clump: 0.5, variants: 3, heightMin: 0.6, heightMax: 0.6, blades: 60, spreadRadius: 0.22, padSize: 0.006, noStem: true, noNotch: true, flower: false, current: 0, buoyancy: 0, stemColor: G(95, 0.4, 0.3), color: G(95, 0.65, 0.4), tipColor: G(90, 0.6, 0.45) },
  'Halimeda (cactus algae)': { ...AQ, kind: 'halimeda', count: 12, patchRadius: 0.7, heightMin: 0.1, heightMax: 0.2, stems: 3, discSize: 0.009, color: G(100, 0.5, 0.35), tipColor: G(80, 0.35, 0.65) },
  'Padina (fan algae)': { ...AQ, kind: 'padina', count: 14, patchRadius: 0.7, heightMin: 0.06, heightMax: 0.11, blades: 4, cup: 0.6, current: 0.05, color: G(40, 0.45, 0.5), tipColor: G(45, 0.25, 0.8) },
  'Caulerpa (grape algae)': { ...AQ, kind: 'caulerpa', count: 10, patchRadius: 0.8, heightMin: 0.05, heightMax: 0.1, blades: 8, grape: 0.0035, current: 0.05, color: G(115, 0.55, 0.38), tipColor: G(100, 0.6, 0.5) },
  'Sargassum': { ...AQ, kind: 'sargassum', count: 8, patchRadius: 1.0, heightMin: 0.4, heightMax: 0.8, stems: 4, bladeLen: 0.025, bladeWidth: 0.004, floatSize: 0.003, buoyancy: 0.8, current: 0.3, wave: 0.03, color: G(38, 0.55, 0.32), tipColor: G(45, 0.5, 0.45), floatColor: G(35, 0.5, 0.3) },
  // ---- v11: soft corals ----
  'Leather coral (toadstool)': { ...AQ, kind: 'leather', count: 4, patchRadius: 0.8, variants: 3, heightMin: 0.15, heightMax: 0.28, ruffle: 0.7, current: 0.02, hueJitter: 12, color: G(50, 0.3, 0.6), tipColor: G(40, 0.35, 0.82) },
  'Tree coral (Dendronephthya)': { ...AQ, kind: 'treeCoral', count: 5, patchRadius: 0.8, variants: 3, heightMin: 0.25, heightMax: 0.4, levels: 3, stemRadius: 0.012, puffSize: 0.22, current: 0.05, hueJitter: 40, stemColor: G(340, 0.25, 0.85), color: G(340, 0.75, 0.55), tipColor: G(10, 0.85, 0.6) },
  'Sea whip': { ...AQ, kind: 'seaWhip', count: 8, patchRadius: 0.9, heightMin: 0.5, heightMax: 0.9, stems: 6, stemRadius: 0.004, current: 0.25, wave: 0.02, hueJitter: 25, color: G(28, 0.75, 0.5), tipColor: G(40, 0.8, 0.6) },
  'Sea pen': { ...AQ, kind: 'seaPen', count: 10, patchRadius: 0.9, heightMin: 0.2, heightMax: 0.35, stemRadius: 0.004, bladeWidth: 0.006, current: 0.1, hueJitter: 15, color: G(25, 0.7, 0.6), tipColor: G(40, 0.75, 0.78) },
  'Zoanthid polyps': { ...AQ, kind: 'zoanthids', count: 6, patchRadius: 0.6, clump: 0.4, heightMin: 0.012, heightMax: 0.02, blades: 60, spreadRadius: 0.1, polypRadius: 0.006, current: 0.02, hueJitter: 60, stemColor: G(30, 0.3, 0.35), color: G(140, 0.8, 0.5), tipColor: G(25, 0.9, 0.55) },
  // ---- v11: stony corals & sponges ----
  'Table coral': { ...AQ, kind: 'table', count: 3, patchRadius: 1.2, clump: 0.1, variants: 3, heightMin: 0.35, heightMax: 0.6, plateRatio: 1.4, tiers: 1, radials: 44, color: G(35, 0.35, 0.55), tipColor: G(190, 0.4, 0.75) },
  'Elkhorn coral': { ...AQ, kind: 'elkhorn', count: 3, patchRadius: 1.2, variants: 3, heightMin: 0.6, heightMax: 0.9, stems: 4, levels: 2, stemRadius: 0.05, color: G(32, 0.5, 0.5), tipColor: G(40, 0.35, 0.75) },
  'Pillar coral': { ...AQ, kind: 'pillar', count: 3, patchRadius: 1.0, variants: 3, heightMin: 0.5, heightMax: 1.0, stems: 9, clumpRadius: 0.2, stemRadius: 0.05, color: G(45, 0.35, 0.55), tipColor: G(60, 0.3, 0.78) },
  'Finger coral': { ...AQ, kind: 'staghorn', count: 5, patchRadius: 0.9, variants: 3, heightMin: 0.25, heightMax: 0.4, stems: 9, levels: 1, stemRadius: 0.022, color: G(40, 0.4, 0.55), tipColor: G(260, 0.25, 0.7) },
  'Lettuce coral': { ...AQ, kind: 'plate', count: 4, patchRadius: 0.9, variants: 3, heightMin: 0.2, heightMax: 0.35, blades: 12, ruffle: 0.8, hueJitter: 15, color: G(85, 0.35, 0.45), tipColor: G(70, 0.4, 0.72) },
  'Mushroom coral': { ...AQ, kind: 'mushroom', count: 8, patchRadius: 0.8, clump: 0.3, variants: 3, heightMin: 0.06, heightMax: 0.11, radials: 52, hueJitter: 30, color: G(160, 0.45, 0.5), tipColor: G(320, 0.5, 0.65) },
  'Bubble coral': { ...AQ, kind: 'bubble', count: 4, patchRadius: 0.8, variants: 3, heightMin: 0.12, heightMax: 0.18, blades: 70, bubbleSize: 0.22, hueJitter: 10, color: G(55, 0.35, 0.82), tipColor: G(140, 0.3, 0.8) },
  'Barrel sponge': { ...AQ, kind: 'tubeSponge', count: 2, patchRadius: 1.0, variants: 2, heightMin: 0.6, heightMax: 1.0, stems: 1, stemRadius: 0.28, flare: 0.25, ridges: 0.06, ridgeCount: 14, hueJitter: 10, color: G(15, 0.45, 0.42), tipColor: G(10, 0.4, 0.22) },
  'Vase sponge': { ...AQ, kind: 'tubeSponge', count: 4, patchRadius: 0.9, variants: 3, heightMin: 0.35, heightMax: 0.55, stems: 1, stemRadius: 0.07, flare: 1.4, hueJitter: 40, color: G(195, 0.55, 0.55), tipColor: G(200, 0.5, 0.3) },
  'Staghorn coral': { ...AQ, kind: 'staghorn', count: 6, patchRadius: 1.0, variants: 3, heightMin: 0.5, heightMax: 0.8, stems: 4, levels: 3, stemRadius: 0.03, hueJitter: 10, color: G(30, 0.45, 0.5), tipColor: G(20, 0.4, 0.75) },
  'Brain coral': { ...AQ, kind: 'brain', count: 5, patchRadius: 1.0, clump: 0.2, variants: 3, heightMin: 0.2, heightMax: 0.35, ridges: 12, grooveDepth: 0.13, squash: 0.95, hueJitter: 12, color: G(75, 0.45, 0.45), tipColor: G(30, 0.55, 0.2) },
  'Tube sponge': { ...AQ, kind: 'tubeSponge', count: 6, patchRadius: 0.9, variants: 3, heightMin: 0.35, heightMax: 0.6, stems: 4, stemRadius: 0.05, hueJitter: 30, color: G(275, 0.5, 0.45), tipColor: G(285, 0.5, 0.25) },
};

return { buildAquatic, makeAquaticVariants, AQUATIC_PRESETS }; })();
__M['core/flower.js']=(()=>{
// Flowers: a small fractal grows the stems (and decides where leaves and heads go); the flower heads themselves
// are procedural geometry driven by seeded random values (openness, bulb size/shape, petal count, hue).
// Each species is generated as K variant meshes (one material, vertex colours) and scattered as instances,
// so a whole meadow renders with one instanced draw call per variant.
const { makeRng, v3 } = __M['core/rng.js'];
const { lerp, clamp01, mixc, scalec, C, MeshB, tube } = __M['core/mesh.js'];

const basis = (a) => { const b1 = v3.perp(a), b2 = v3.cross(a, b1); return [b1, b2]; };

// ---------- stem fractal ----------
function growStems(P, rng, H) {
  const curves = [], heads = [], nodes = [];
  const GOLD = 2.39996;
  const branch = (start, dir, len, rad, depth, stemIdx) => {
    const n = Math.max(3, Math.round(P.stemSegs * Math.max(0.35, len / H)));
    const pts = [start], rads = [rad];
    let d = dir, p = start;
    const bendAxis = v3.norm(v3.cross(d, v3.norm([rng.signed(), 0, rng.signed()])));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      d = v3.rot(d, bendAxis, ((P.bend * 0.6) / n) * (1 + rng.signed() * 0.6));
      if (P.nod && depth === 0 && t > 0.75) d = v3.norm(v3.lerp(d, [0, -1, 0], P.nod * 0.35));
      d = v3.norm(v3.add(d, [0, (P.upright ?? 0.04), 0]));
      p = v3.add(p, v3.mul(d, len / n));
      pts.push(p); rads.push(rad * (1 - 0.45 * t));
      nodes.push({ pos: p, dir: d, frac: t, depth, stemIdx });
    }
    curves.push({ pts, rads, depth });
    heads.push({ pos: p, dir: v3.norm(v3.lerp(d, [0, -1, 0], P.nod || 0)), scale: Math.pow(P.branchHeadScale ?? 0.8, depth), depth, stemPts: pts });
    if (depth < (P.branchDepth || 0)) {
      const nb = Math.max(1, Math.round(P.branches || 1));
      for (let k = 0; k < nb; k++) {
        const t = lerp(0.45, 0.8, nb === 1 ? 0.6 : k / (nb - 1)), i = Math.max(1, Math.round(t * n));
        const az = (k + depth) * GOLD + rng() * 0.5, out = v3.norm(v3.rot(v3.perp(d), d, az));
        const bd = v3.norm(v3.add(v3.mul(d, Math.cos(((P.branchAngle ?? 30) * Math.PI) / 180)), v3.mul(out, Math.sin(((P.branchAngle ?? 30) * Math.PI) / 180))));
        branch(pts[i], bd, len * (P.branchLen ?? 0.55) * (1 - t * 0.3), rad * 0.7, depth + 1, stemIdx);
      }
    }
  };
  const stems = Math.max(1, Math.round(P.stems || 1));
  for (let s = 0; s < stems; s++) {
    const az = s * GOLD + rng() * 0.4, spread = stems > 1 ? ((P.stemSpread ?? 15) * Math.PI) / 180 * rng.range(0.4, 1) : 0;
    const dir = v3.norm([Math.cos(az) * Math.sin(spread), Math.cos(spread), Math.sin(az) * Math.sin(spread)]);
    const base = stems > 1 ? [Math.cos(az) * 0.006, 0, Math.sin(az) * 0.006] : [0, 0, 0];
    branch(base, dir, H * (stems > 1 ? rng.range(0.75, 1) : 1), P.stemRadius, 0, s);
  }
  return { curves, heads, nodes };
}


// ---------- leaves ----------
function leafBlade(M, base, dir, len, wid, P, col, lod, ph) {
  let side = v3.cross(dir, [0, 1, 0]); if (v3.len(side) < 1e-3) side = v3.perp(dir); side = v3.norm(side);
  const nS = lod >= 2 ? 3 : lod ? 4 : 6, rows = [];
  let c = base, d = dir;
  for (let i = 0; i <= nS; i++) {
    const s = i / nS;
    const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + Math.pow(s, 0.65) * 0.94)), 0.85);
    const up = v3.norm(v3.cross(side, d));
    const mid = v3.add(c, v3.mul(up, (P.leafFold ?? 0.3) * w * 0.35));
    const cc = scalec(col, 0.85 + 0.25 * s);
    rows.push([M.v(v3.add(c, v3.mul(side, -w)), scalec(cc, 0.92), 1, 0.6 + 0.4 * s, ph), M.v(mid, scalec(cc, 1.08), 1, 0.6 + 0.4 * s, ph), M.v(v3.add(c, v3.mul(side, w)), scalec(cc, 0.92), 1, 0.6 + 0.4 * s, ph)]);
    d = v3.norm(v3.rot(d, side, -((P.leafDroop ?? 0.4) * 1.2) / nS));
    c = v3.add(c, v3.mul(d, len / nS));
  }
  M.grid(nS + 1, 3, (i, j) => rows[i][j]);
}

function placeLeaves(M, P, rng, stems, H, lod, ph) {
  const col = C(P.leafColor), arr = P.leafArr || 'alternate', n = Math.max(0, Math.round(P.leafCount || 0));
  if (!n) return;
  const blade = (base, dir, sc) => leafBlade(M, base, dir, P.leafLen * sc * rng.range(0.85, 1.15), P.leafWid * sc * rng.range(0.85, 1.15), P, scalec(col, rng.range(0.9, 1.1)), lod, ph);
  if (arr === 'basal') {
    for (let k = 0; k < n; k++) {
      const az = k * 2.39996 + rng() * 0.3, pitch = (lerp(P.leafPitchMin ?? 25, P.leafPitchMax ?? 55, rng()) * Math.PI) / 180;
      const out = [Math.cos(az), 0, Math.sin(az)];
      blade(v3.add([0, 0.003, 0], v3.mul(out, P.stemRadius * 2)), v3.norm([out[0] * Math.cos(pitch), Math.sin(pitch), out[2] * Math.cos(pitch)]), 1);
    }
    return;
  }
  const main = stems.nodes.filter((nd) => nd.depth === 0 && nd.frac > (P.leafZone?.[0] ?? 0.08) && nd.frac < (P.leafZone?.[1] ?? 0.7));
  if (!main.length) return;
  const per = arr === 'opposite' ? 2 : arr === 'whorl' ? 3 : 1;
  const ang = ((P.leafAngle ?? 50) * Math.PI) / 180;
  for (let k = 0; k < n; k++) {
    const nd = main[Math.min(main.length - 1, Math.floor(((k + 0.5) / n) * main.length))];
    const az0 = arr === 'alternate' ? k * 2.39996 : arr === 'opposite' ? k * (Math.PI / 2) : k * 0.7;
    for (let q = 0; q < per; q++) {
      const az = az0 + (q * Math.PI * 2) / per;
      const out = v3.norm(v3.rot(v3.perp(nd.dir), nd.dir, az));
      blade(nd.pos, v3.norm(v3.add(v3.mul(nd.dir, Math.cos(ang)), v3.mul(out, Math.sin(ang)))), 1 - 0.45 * nd.frac);
    }
  }
}

// ---------- flower head ----------
function petalWidth(profile, s) {
  switch (profile) {
    case 'strap': return Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + s * 0.6)), 0.35) * (s > 0.92 ? Math.sqrt(Math.max(0, (1 - s) / 0.08)) : 1);
    case 'pointed': return Math.sin(Math.PI * Math.pow(Math.min(1, 0.04 + s * 0.96), 0.75));
    default: return Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.05 + Math.pow(s, 0.8) * 0.95)), 0.6); // round
  }
}

function bulbMesh(M, pos, a, r, shape, col, lod, ph) {
  const [b1, b2] = basis(a);
  const hf = { disc: 0.3, dome: 0.65, sphere: 1, cone: 1.4, ovoid: 2.2 }[shape] ?? 0.65;
  const full = shape === 'sphere' || shape === 'ovoid';
  const rings = lod >= 2 ? 3 : lod ? 4 : 6, segs = lod >= 2 ? 6 : lod ? 8 : 12, rows = [];
  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * (full ? Math.PI : Math.PI / 2), rr = Math.sin(phi) * r, hh = Math.cos(phi) * r * hf * (shape === 'cone' ? 1 - 0.0 : 1);
    const coneR = shape === 'cone' ? r * (i / rings) : rr;
    const row = [];
    for (let j = 0; j <= segs; j++) {
      const t = (j / segs) * Math.PI * 2, dir = v3.add(v3.mul(b1, Math.cos(t)), v3.mul(b2, Math.sin(t)));
      const p = v3.add(v3.add(pos, v3.mul(a, hh + (full ? r * hf * 0.3 : 0))), v3.mul(dir, shape === 'cone' ? coneR : rr));
      const speck = 0.85 + 0.3 * ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1 + 1) % 1;
      row.push(M.v(p, scalec(col, speck * (0.75 + 0.35 * Math.cos(phi))), 0.66, 1, ph));
    }
    rows.push(row);
  }
  M.grid(rings + 1, segs + 1, (i, j) => rows[i][j]);
}

// low-triangle "puffed" head: one inflated spheroid shaped like the flower's silhouette at this openness
function puffHead(M, pos, a, sc, V, P, open, ph, cheap = false) {
  const [b1, b2] = basis(a);
  const th = lerp(((P.closedAngle ?? 8) * Math.PI) / 180, ((P.openAngle ?? 80) * Math.PI) / 180, open);
  const bulb = V.bulb * sc, len = P.petalLen * sc * (0.85 + 0.15 * open);
  const R = Math.max(bulb * 1.1, bulb + len * Math.sin(Math.min(th, Math.PI / 2)));
  const Hh = Math.max(bulb * 1.2, bulb + len * Math.max(0.25, Math.cos(Math.min(th, Math.PI * 0.6))));
  const petalC = C(P.petalColor, V.hue), centerC = C(P.centerColor), baseC = C(P.petalBase || P.petalColor, V.hue);
  const rings = cheap ? 2 : 4, segs = cheap ? 5 : 7, rows = [];
  const ctr = v3.add(pos, v3.mul(a, Hh * 0.45));
  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * Math.PI, ca = Math.cos(phi), sa = Math.sin(phi), row = [];
    for (let j = 0; j <= segs; j++) {
      const t = (j / segs) * Math.PI * 2, d = v3.add(v3.mul(b1, Math.cos(t) * sa), v3.mul(b2, Math.sin(t) * sa));
      const p = v3.add(v3.add(ctr, v3.mul(d, R)), v3.mul(a, ca * Hh * 0.55 * (ca > 0 && open > 0.6 ? 0.6 : 1)));
      const col = ca > 0.7 && open > 0.5 ? centerC : mixc(baseC, petalC, clamp01(sa + 0.2));
      row.push(M.v(p, col, 0.66, 1, ph));
    }
    rows.push(row);
  }
  M.grid(rings + 1, segs + 1, (i, j) => rows[i][j]);
}

// Fermat-spiral head (mattatz/unity-procedural-flower, MIT — re-implemented): petal i sits at r = c·√i on the golden
// angle; petals grow toward the rim, open angle falls toward the centre (inner petals upright, outer splayed),
// and cup/curl increase inward — dahlias, peonies, chrysanthemums, camellias. The first `budFrac` are tight bud petals.
function spiralHead(M, pos, a, sc, V, P, rng, lod, ph, open) {
  const [b1, b2] = basis(a);
  const N = Math.max(6, Math.round(V.petals * (lod >= 1 ? 0.5 : 1))), m = Math.round(N * (P.budFrac ?? 0.12));
  const bulb = V.bulb * sc, Rmax = bulb * (P.spiralSpread ?? 1.2), c = Rmax / Math.sqrt(N);
  const petalC = C(P.petalColor, V.hue), baseC = C(P.petalBase || P.petalColor, V.hue), centerC = C(P.centerColor, V.hue);
  const thOut = lerp(((P.closedAngle ?? 8) * Math.PI) / 180, ((P.openAngle ?? 80) * Math.PI) / 180, open), thIn = ((P.innerAngle ?? 6) * Math.PI) / 180;
  const nS = lod ? 3 : 5, cols = lod ? [-1, 1] : [-1, 0, 1];
  if ((P.centerDisc ?? 0) > 0) bulbMesh(M, pos, a, bulb * P.centerDisc, 'dome', centerC, lod, ph);
  for (let i = N - 1; i >= 0; i--) { // outer first
    const t = (i + 1) / N, bud = i < m, phi = i * 2.39996323 + rng.signed() * 0.05;
    const rho = v3.add(v3.mul(b1, Math.cos(phi)), v3.mul(b2, Math.sin(phi))), tau = v3.add(v3.mul(b1, -Math.sin(phi)), v3.mul(b2, Math.cos(phi)));
    const sizeK = lerp(P.innerScale ?? 0.45, 1, Math.pow(t, P.scaleCurve ?? 0.7)) * rng.range(0.93, 1.07) * (bud ? 0.7 : 1);
    const len = P.petalLen * sc * sizeK * (0.85 + 0.15 * open), wid = P.petalWid * sc * sizeK;
    const th = bud ? thIn * 0.6 : lerp(thIn, thOut, Math.pow(t, P.angleCurve ?? 0.8));
    const inward = 1 - t, cup = (P.cup ?? 0.3) * (1 + (P.innerCup ?? 1) * inward), curl = (P.curl ?? 0) * (0.4 + 0.6 * open) * (bud ? 0.2 : 1) + (P.innerCurl ?? 0) * inward;
    let p0 = v3.add(v3.add(pos, v3.mul(rho, c * Math.sqrt(i + 1))), v3.mul(a, bulb * (P.dome ?? 0.4) * inward));
    const col0 = mixc(baseC, petalC, Math.pow(t, 0.6)), kb = rng.range(0.92, 1.06), rows = [];
    for (let k = 0; k <= nS; k++) {
      const s = k / nS, ths = th + curl * Math.pow(s, 1.5);
      const ds = v3.add(v3.mul(a, Math.cos(ths)), v3.mul(rho, Math.sin(ths))), inn = v3.cross(ds, tau), w = wid * petalWidth(P.petalProfile, s);
      const cs = scalec(mixc(col0, petalC, clamp01(s * 1.3)), kb * (0.82 + 0.18 * t) * (1 + (P.tipLight ?? 0.1) * s * s * s));
      rows.push(cols.map((u) => M.v(v3.add(v3.add(p0, v3.mul(tau, u * w)), v3.mul(inn, cup * w * u * u + (P.ruffle ? P.ruffle * w * Math.sin(u * 3 + s * 7 + i) : 0))), cs, 0.66, 1, ph)));
      p0 = v3.add(p0, v3.mul(ds, len / nS));
    }
    M.grid(nS + 1, cols.length, (q, j) => rows[q][j]);
  }
}
function head(M, pos, dir, sc, V, P, rng, lod, ph, floret = false) {
  const a = v3.norm(dir), [b1, b2] = basis(a);
  const open = clamp01(V.openness + rng.signed() * 0.06);
  if (P.puffHeads !== false && (lod >= 2 || (floret && lod >= 1))) { puffHead(M, pos, a, sc, V, P, open, ph, floret); return; }
  if (floret) lod = 2;
  if (P.headMode === 'spiral') { spiralHead(M, pos, a, sc, V, P, rng, lod, ph, open); return; }
  const bulb = V.bulb * sc;
  const petalC = C(P.petalColor, V.hue), baseC = C(P.petalBase || P.petalColor, V.hue), centerC = C(P.centerColor);
  bulbMesh(M, pos, a, bulb, P.bulbShape || 'dome', centerC, lod, ph);
  const layers = Math.max(1, Math.round(P.layers || 1));
  const nS = lod >= 2 ? 2 : lod ? 3 : 6, cols = lod >= 2 ? [-1, 1] : [-1, 0, 1];
  for (let L = 0; L < layers; L++) {
    const nL = Math.max(1, Math.round(V.petals * Math.pow(P.innerRatio ?? 1, L)));
    const thOpen = (((P.openAngle ?? 80) - L * (P.layerStep ?? 12)) * Math.PI) / 180, thClosed = (((P.closedAngle ?? 8) + L * 2) * Math.PI) / 180;
    const th = lerp(thClosed, thOpen, open);
    const len = P.petalLen * sc * (1 - L * 0.12) * (0.85 + 0.15 * open), wid = P.petalWid * sc * (1 - L * 0.08);
    const attach = bulb * (P.attach ?? 0.9) * (1 - L * 0.25);
    const curl = (P.curl ?? 0) * (layers > 1 ? 1 - L / layers : 1) * (0.4 + 0.6 * open);
    for (let k = 0; k < nL; k++) {
      const phi = ((k + (L % 2) * 0.5) / nL) * Math.PI * 2 + (P.spiral ? L * 0.7 : 0) + rng.signed() * (P.azJitter ?? 0.08);
      const rho = v3.add(v3.mul(b1, Math.cos(phi)), v3.mul(b2, Math.sin(phi))), tau = v3.add(v3.mul(b1, -Math.sin(phi)), v3.mul(b2, Math.cos(phi)));
      let c = v3.add(v3.add(pos, v3.mul(a, bulb * (P.attachH ?? 0.25))), v3.mul(rho, attach));
      const kb = rng.range(0.93, 1.07), rows = [];
      for (let i = 0; i <= nS; i++) {
        const s = i / nS, ths = th + curl * Math.pow(s, 1.5) + rng.signed() * 0.02;
        const ds = v3.add(v3.mul(a, Math.cos(ths)), v3.mul(rho, Math.sin(ths)));
        const inn = v3.cross(ds, tau);
        const w = wid * petalWidth(P.petalProfile, s);
        const cs = scalec(mixc(baseC, petalC, clamp01(s * 1.6)), kb * (1 + (P.tipLight ?? 0.1) * s * s * s));
        rows.push(cols.map((t) => M.v(v3.add(v3.add(c, v3.mul(tau, t * w)), v3.mul(inn, (P.cup ?? 0.2) * w * t * t + (P.ruffle ? P.ruffle * w * Math.sin(t * 3 + s * 7 + k) : 0))), cs, 0.66, 1, ph)));
        c = v3.add(c, v3.mul(ds, len / nS));
      }
      M.grid(nS + 1, cols.length, (i, j) => rows[i][j]);
    }
  }
  if ((P.stamens || P.pistil) && lod < 2) { // stamens: filaments + anthers; pistil: central style + stigma
    const stC = C(P.stamenColor || { h: 60, s: 0.3, l: 0.7 }), anC = C(P.antherColor || { h: 40, s: 0.9, l: 0.45 });
    const base = v3.add(pos, v3.mul(a, bulb * 0.4)), n = lod ? Math.ceil((P.stamens || 0) / 2) : P.stamens || 0;
    if (P.pistil) { const L = P.pistilLen * sc, tip = v3.add(base, v3.mul(a, L)); tube(M, [base, v3.add(base, v3.mul(v3.norm(v3.add(a, v3.mul(b1, 0.08))), L * 0.5)), tip], [P.pistilRadius ?? 0.0012, (P.pistilRadius ?? 0.0012) * 0.9, (P.pistilRadius ?? 0.0012) * 0.7], 3, C(P.pistilColor || P.stamenColor || { h: 80, s: 0.4, l: 0.6 }), () => 1, ph);
      bulbMesh(M, tip, a, (P.pistilRadius ?? 0.0012) * 1.8, 'sphere', C(P.stigmaColor || P.antherColor || { h: 0, s: 0.7, l: 0.45 }), 2, ph); }
    const from = P.stamensOnPistil && P.pistil ? v3.add(base, v3.mul(a, P.pistilLen * sc * 0.7)) : base;
    for (let k = 0; k < n; k++) {
      const phi = k * 2.39996, rho = v3.add(v3.mul(b1, Math.cos(phi)), v3.mul(b2, Math.sin(phi))), sp = ((P.stamenSpread ?? 25) * Math.PI / 180) * rng.range(0.6, 1.1);
      const d = v3.norm(v3.add(v3.mul(a, Math.cos(sp)), v3.mul(rho, Math.sin(sp)))), L = (P.stamenLen ?? 0.01) * sc * rng.range(0.8, 1.1), e = v3.add(from, v3.mul(d, L));
      tube(M, [from, v3.add(v3.lerp(from, e, 0.6), v3.mul(rho, L * 0.08)), e], [0.0004, 0.00035, 0.0003], 3, stC, () => 1, ph);
      bulbMesh(M, e, d, (P.antherSize ?? 0.0012), 'ovoid', anC, 2, ph);
    }
  }
  if (P.sepals && lod < 2) {
    const n = P.sepals, sc2 = C(P.leafColor), th = lerp(0.25, 2.0, open);
    for (let k = 0; k < n; k++) {
      const phi = (k / n) * Math.PI * 2 + 0.3, rho = v3.add(v3.mul(b1, Math.cos(phi)), v3.mul(b2, Math.sin(phi))), tau = v3.add(v3.mul(b1, -Math.sin(phi)), v3.mul(b2, Math.cos(phi)));
      let c = v3.add(v3.add(pos, v3.mul(rho, bulb * 0.85)), v3.mul(a, -bulb * 0.05)); const rows = [];
      for (let i = 0; i <= 2; i++) {
        const sepL = Math.min(bulb * 1.3, P.petalLen * sc * 0.55), sepW = Math.min(bulb * 0.45, P.petalWid * sc * 0.9);
        const s = i / 2, ds = v3.add(v3.mul(a, Math.cos(th)), v3.mul(rho, Math.sin(th))), w = sepW * petalWidth('pointed', s);
        rows.push([-1, 1].map((t) => M.v(v3.add(c, v3.mul(tau, t * w)), sc2, 0.66, 1, ph)));
        c = v3.add(c, v3.mul(ds, sepL / 2));
      }
      M.grid(3, 2, (i, j) => rows[i][j]);
    }
  }
}

// heads arranged on the stem: single | raceme (nodding bells) | spike (lavender) | umbel (allium globe)
function placeHeads(M, P, V, rng, stems, lod, ph) {
  const arr = P.arrangement || 'single';
  const flo = Math.max(1, Math.round((P.florets || 1) * (lod >= 2 ? 0.5 : lod ? 0.75 : 1)));
  const stemC = C(P.stemColor);
  for (const h of stems.heads) {
    if (arr === 'single') { head(M, h.pos, h.dir, h.scale, V, P, rng, lod, ph); continue; }
    if (arr === 'umbel') {
      const R = (P.umbelRadius ?? 0.03) * h.scale;
      for (let i = 0; i < flo; i++) { // fibonacci sphere, skip the bottom cap
        const y = 1 - (i / (flo - 1 || 1)) * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.39996;
        const d = v3.norm([Math.cos(th) * r, y, Math.sin(th) * r]);
        const tip = v3.add(h.pos, v3.mul(d, R));
        if (lod < 2) tube(M, [h.pos, tip], [P.stemRadius * 0.25, P.stemRadius * 0.15], 3, stemC, () => 1, ph);
        head(M, tip, d, h.scale * 0.5, V, P, rng, lod, ph, true);
      }
      continue;
    }
    const pts = h.stemPts, n = pts.length, from = Math.floor(n * (1 - (P.spikeFrac ?? 0.35)));
    for (let i = 0; i < flo; i++) {
      const t = from + ((n - 1 - from) * i) / Math.max(1, flo - 1), i0 = Math.floor(t), i1 = Math.min(n - 1, i0 + 1);
      const p = v3.lerp(pts[i0], pts[i1], t - i0), axis = v3.norm(v3.sub(pts[i1], pts[Math.max(0, i0 - 1)]));
      const az = arr === 'raceme' ? 0.6 + rng.signed() * 0.6 : i * 2.39996;
      const out = v3.norm(v3.rot(v3.perp(axis), axis, az));
      if (arr === 'raceme') {
        const tip = v3.add(v3.add(p, v3.mul(out, P.pedicel ?? 0.012)), [0, -(P.pedicel ?? 0.012) * 0.3, 0]);
        if (lod < 2) tube(M, [p, tip], [P.stemRadius * 0.4, P.stemRadius * 0.3], 3, stemC, () => 1, ph);
        head(M, tip, v3.norm([out[0] * 0.25, -1, out[2] * 0.25]), h.scale * lerp(0.75, 1, i / flo), V, P, rng, lod, ph);
      } else {
        const d = v3.norm(v3.add(v3.mul(axis, 0.75), v3.mul(out, 0.65)));
        head(M, v3.add(p, v3.mul(out, P.stemRadius * 1.2)), d, h.scale * lerp(1, 0.65, i / flo), V, P, rng, lod, ph, true);
      }
    }
    if (arr === 'spike') head(M, pts[n - 1], h.dir, h.scale * 0.7, V, P, rng, lod, ph, true);
  }
}

/** One variant mesh. V = per-variant random values (height, openness, bulb, petals, hue). */
function buildFlower(P, V, lod = 0) {
  const rng = makeRng(V.seed);
  const M = new MeshB(), ph = V.phase;
  const stems = growStems(P, rng, V.height);
  const segs = lod >= 2 ? 3 : lod ? 4 : 6, stemC = C(P.stemColor);
  for (const cv of stems.curves) tube(M, cv.pts, cv.rads, segs, stemC, (s) => (cv.depth ? 0.5 + 0.5 * s : s), ph);
  placeLeaves(M, P, rng, stems, V.height, lod, ph);
  placeHeads(M, P, V, rng, stems, lod, ph);
  const out = M.finish();
  out.stats = { heads: stems.heads.length, tris: out.index.length / 3 };
  return out;
}

/** K variant parameter sets: openness is spread evenly from openMin to openMax so every patch shows buds to full blooms. */
function makeVariants(P, K) {
  const rng = makeRng(P.seed * 131 + 7), out = [];
  for (let v = 0; v < K; v++) {
    const t = K > 1 ? v / (K - 1) : 0.5;
    out.push({
      seed: P.seed * 977 + v * 7919,
      phase: rng(),
      height: lerp(P.heightMin, P.heightMax, rng()),
      openness: clamp01(lerp(P.openMin, P.openMax, t) + rng.signed() * 0.05),
      bulb: lerp(P.bulbMin, P.bulbMax, rng()),
      petals: Math.max(1, Math.round(P.petals + rng.signed() * (P.petalJitter || 0))),
      hue: rng.signed() * (P.hueJitter || 0),
    });
  }
  return out;
}

/** Scatter instances: clumped placement, random yaw/scale/tint. Returns [{variant, x, z, yaw, scale, tint:[r,g,b]}]. */
function scatter(P, K) {
  const rng = makeRng(P.seed * 17 + 3), R = P.patchRadius, n = Math.max(1, Math.round(P.count));
  const centers = Array.from({ length: Math.max(1, Math.round(n / Math.max(1, P.clumpSize || 8))) }, () => { const a = rng() * 6.283, r = Math.sqrt(rng()) * R * 0.8; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const out = [];
  for (let i = 0; i < n; i++) {
    let x, z;
    if (rng() < (P.clump ?? 0.6)) { const c = centers[Math.floor(rng() * centers.length)], g = () => (rng() + rng() + rng() - 1.5) * R * 0.18; x = c[0] + g(); z = c[1] + g(); }
    else { const a = rng() * 6.283, r = Math.sqrt(rng()) * R; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    const d = rng.signed() * (P.tintJitter ?? 0.12), b = rng.range(0.92, 1.06);
    out.push({ variant: Math.floor(rng() * K), x, z, yaw: rng() * Math.PI * 2, scale: lerp(P.scaleMin ?? 0.85, P.scaleMax ?? 1.15, rng()), tint: [b * (1 + d), b * (1 + d * 0.3), b * (1 - d * 0.6)] });
  }
  return out;
}

const STEM = { h: 105, s: 0.45, l: 0.3 }, LEAF = { h: 108, s: 0.5, l: 0.28 };
const base = { seed: 3, variants: 5, count: 60, patchRadius: 0.8, clump: 0.6, clumpSize: 8, scaleMin: 0.85, scaleMax: 1.15, tintJitter: 0.12, stems: 1, stemSpread: 15, stemSegs: 7, bend: 0.4, nod: 0, upright: 0.04, branchDepth: 0, branches: 1, branchAngle: 30, branchLen: 0.55, branchHeadScale: 0.85, leafArr: 'alternate', leafCount: 4, leafLen: 0.07, leafWid: 0.015, leafDroop: 0.4, leafFold: 0.3, leafAngle: 50, arrangement: 'single', florets: 1, layers: 1, innerRatio: 1, petalJitter: 0, hueJitter: 8, petalProfile: 'round', cup: 0.2, curl: 0, closedAngle: 8, openAngle: 80, layerStep: 12, attach: 0.9, attachH: 0.25, sepals: 0, tipLight: 0.1, stemColor: STEM, leafColor: LEAF };
const FLOWER_PRESETS = {
  'Daisy': { ...base, heightMin: 0.22, heightMax: 0.38, stemRadius: 0.0022, bend: 0.5, branchDepth: 1, branches: 2, leafArr: 'basal', leafCount: 7, leafLen: 0.07, leafWid: 0.012, leafDroop: 0.6, petals: 22, petalJitter: 3, petalLen: 0.026, petalWid: 0.0045, petalProfile: 'strap', cup: 0.05, curl: 0.25, closedAngle: 14, openAngle: 95, openMin: 0.15, openMax: 1, bulbMin: 0.0055, bulbMax: 0.008, bulbShape: 'dome', hueJitter: 0, petalColor: { h: 50, s: 0.2, l: 0.95 }, petalBase: { h: 48, s: 0.5, l: 0.85 }, centerColor: { h: 44, s: 0.95, l: 0.47 } },
  'Sunflower': { ...base, count: 18, patchRadius: 1.4, heightMin: 1.2, heightMax: 1.7, stemRadius: 0.011, stemSegs: 10, bend: 0.2, nod: 0.35, leafArr: 'alternate', leafCount: 9, leafLen: 0.19, leafWid: 0.11, leafDroop: 0.9, leafAngle: 60, petals: 26, petalJitter: 3, layers: 2, petalLen: 0.075, petalWid: 0.02, petalProfile: 'pointed', cup: 0.15, curl: 0.25, closedAngle: 22, openAngle: 92, layerStep: 6, openMin: 0.45, openMax: 1, bulbMin: 0.065, bulbMax: 0.095, bulbShape: 'disc', sepals: 14, hueJitter: 4, petalColor: { h: 47, s: 0.95, l: 0.55 }, petalBase: { h: 38, s: 0.95, l: 0.45 }, centerColor: { h: 26, s: 0.65, l: 0.17 } },
  'Tulip': { ...base, stamens: 6, stamenLen: 0.02, stamenSpread: 12, antherSize: 0.002, antherColor: { h: 270, s: 0.3, l: 0.15 }, pistil: true, pistilLen: 0.018, pistilRadius: 0.0018, heightMin: 0.32, heightMax: 0.48, stemRadius: 0.0045, stemSegs: 6, bend: 0.15, leafArr: 'basal', leafCount: 3, leafLen: 0.2, leafWid: 0.024, leafPitchMin: 62, leafPitchMax: 80, leafDroop: 0.3, leafFold: 0.55, petals: 3, layers: 2, petalLen: 0.06, petalWid: 0.028, cup: 0.9, curl: -0.15, closedAngle: 4, openAngle: 42, layerStep: 6, attach: 0.5, openMin: 0.05, openMax: 0.9, bulbMin: 0.007, bulbMax: 0.009, bulbShape: 'sphere', hueJitter: 28, petalColor: { h: 352, s: 0.85, l: 0.5 }, petalBase: { h: 40, s: 0.85, l: 0.55 }, centerColor: { h: 70, s: 0.5, l: 0.3 } },
  'Rose': { ...base, heightMin: 0.45, heightMax: 0.7, stemRadius: 0.0045, stemSegs: 8, bend: 0.35, branchDepth: 1, branches: 1, leafArr: 'alternate', leafCount: 6, leafLen: 0.055, leafWid: 0.028, petals: 5, layers: 4, innerRatio: 0.9, petalLen: 0.038, petalWid: 0.026, cup: 0.7, curl: 0.7, closedAngle: 5, openAngle: 82, layerStep: 18, attachH: 0.2, spiral: true, openMin: 0.1, openMax: 0.85, bulbMin: 0.009, bulbMax: 0.011, bulbShape: 'sphere', sepals: 5, hueJitter: 10, petalColor: { h: 350, s: 0.8, l: 0.42 }, petalBase: { h: 345, s: 0.7, l: 0.3 }, centerColor: { h: 345, s: 0.6, l: 0.25 } },
  'Poppy': { ...base, stamens: 30, stamenLen: 0.008, stamenSpread: 55, antherSize: 0.0009, stamenColor: { h: 0, s: 0, l: 0.1 }, antherColor: { h: 60, s: 0.3, l: 0.15 }, heightMin: 0.38, heightMax: 0.6, stemRadius: 0.0028, stemSegs: 7, bend: 0.7, branchDepth: 1, branches: 1, leafArr: 'basal', leafCount: 5, leafLen: 0.09, leafWid: 0.022, leafFold: 0.2, petals: 4, petalLen: 0.042, petalWid: 0.048, cup: 0.35, curl: 0.12, ruffle: 0.05, closedAngle: 10, openAngle: 72, openMin: 0.2, openMax: 1, bulbMin: 0.006, bulbMax: 0.009, bulbShape: 'dome', hueJitter: 6, petalColor: { h: 4, s: 0.9, l: 0.48 }, petalBase: { h: 0, s: 0.6, l: 0.1 }, centerColor: { h: 110, s: 0.3, l: 0.25 } },
  'Bluebell': { ...base, heightMin: 0.24, heightMax: 0.38, stemRadius: 0.0022, stemSegs: 8, bend: 1.1, leafArr: 'basal', leafCount: 5, leafLen: 0.24, leafWid: 0.011, leafPitchMin: 40, leafPitchMax: 70, leafDroop: 0.9, arrangement: 'raceme', florets: 7, spikeFrac: 0.4, pedicel: 0.012, petals: 6, petalLen: 0.016, petalWid: 0.0065, cup: 0.45, curl: 1.6, closedAngle: 8, openAngle: 20, openMin: 0.3, openMax: 1, bulbMin: 0.002, bulbMax: 0.0025, bulbShape: 'sphere', hueJitter: 12, petalColor: { h: 232, s: 0.6, l: 0.56 }, petalBase: { h: 230, s: 0.5, l: 0.42 }, centerColor: { h: 60, s: 0.4, l: 0.6 } },
  'Lavender': { ...base, count: 30, heightMin: 0.35, heightMax: 0.55, stems: 7, stemSpread: 22, stemRadius: 0.0018, stemSegs: 7, bend: 0.25, leafArr: 'opposite', leafCount: 4, leafLen: 0.04, leafWid: 0.004, leafAngle: 40, leafZone: [0.02, 0.35], leafColor: { h: 120, s: 0.2, l: 0.38 }, arrangement: 'spike', florets: 14, spikeFrac: 0.32, petals: 4, petalLen: 0.004, petalWid: 0.0022, cup: 0.3, closedAngle: 15, openAngle: 70, openMin: 0.2, openMax: 0.9, bulbMin: 0.0022, bulbMax: 0.003, bulbShape: 'ovoid', hueJitter: 10, petalColor: { h: 272, s: 0.5, l: 0.6 }, petalBase: { h: 268, s: 0.45, l: 0.45 }, centerColor: { h: 265, s: 0.4, l: 0.42 } },
  'Coneflower': { ...base, heightMin: 0.5, heightMax: 0.8, stemRadius: 0.003, stemSegs: 7, bend: 0.3, branchDepth: 1, branches: 1, leafArr: 'alternate', leafCount: 5, leafLen: 0.08, leafWid: 0.014, petals: 14, petalJitter: 2, petalLen: 0.035, petalWid: 0.007, petalProfile: 'strap', cup: 0.2, curl: 0.55, closedAngle: 30, openAngle: 120, openMin: 0.3, openMax: 1, bulbMin: 0.01, bulbMax: 0.014, bulbShape: 'cone', hueJitter: 10, petalColor: { h: 322, s: 0.55, l: 0.62 }, petalBase: { h: 330, s: 0.6, l: 0.45 }, centerColor: { h: 22, s: 0.75, l: 0.3 } },
  'Lily': { ...base, stamens: 6, stamenLen: 0.06, stamenSpread: 18, antherSize: 0.003, antherColor: { h: 20, s: 0.8, l: 0.3 }, pistil: true, pistilLen: 0.065, pistilRadius: 0.0012, count: 30, heightMin: 0.6, heightMax: 0.95, stemRadius: 0.004, stemSegs: 8, bend: 0.25, nod: 0.25, branchDepth: 1, branches: 2, branchAngle: 25, leafArr: 'alternate', leafCount: 12, leafLen: 0.07, leafWid: 0.008, leafAngle: 35, leafDroop: 0.3, petals: 3, layers: 2, petalLen: 0.09, petalWid: 0.022, petalProfile: 'pointed', cup: 0.35, curl: 1.3, closedAngle: 6, openAngle: 55, layerStep: 4, openMin: 0.05, openMax: 1, bulbMin: 0.004, bulbMax: 0.005, bulbShape: 'sphere', hueJitter: 14, petalColor: { h: 24, s: 0.9, l: 0.55 }, petalBase: { h: 40, s: 0.9, l: 0.55 }, centerColor: { h: 20, s: 0.6, l: 0.25 } },
  'Foxglove': { ...base, count: 25, heightMin: 0.8, heightMax: 1.3, stemRadius: 0.005, stemSegs: 9, bend: 0.15, leafArr: 'basal', leafCount: 8, leafLen: 0.18, leafWid: 0.04, leafPitchMin: 20, leafPitchMax: 45, leafDroop: 0.5, arrangement: 'raceme', florets: 16, spikeFrac: 0.5, pedicel: 0.014, petals: 5, petalLen: 0.05, petalWid: 0.018, cup: 0.7, curl: 0.6, closedAngle: 5, openAngle: 22, openMin: 0.4, openMax: 1, bulbMin: 0.003, bulbMax: 0.004, bulbShape: 'sphere', hueJitter: 12, petalColor: { h: 300, s: 0.45, l: 0.62 }, petalBase: { h: 305, s: 0.35, l: 0.82 }, centerColor: { h: 300, s: 0.3, l: 0.3 } },
  'Dandelion': { ...base, count: 70, patchRadius: 0.9, heightMin: 0.1, heightMax: 0.22, stemRadius: 0.0018, stemSegs: 5, bend: 0.4, leafArr: 'basal', leafCount: 8, leafLen: 0.09, leafWid: 0.012, leafPitchMin: 5, leafPitchMax: 25, leafDroop: 0.3, leafFold: 0.15, petals: 30, petalJitter: 6, layers: 3, innerRatio: 0.8, petalLen: 0.014, petalWid: 0.0018, petalProfile: 'strap', cup: 0.05, curl: 0.1, closedAngle: 10, openAngle: 85, layerStep: 25, openMin: 0.2, openMax: 1, bulbMin: 0.003, bulbMax: 0.004, bulbShape: 'dome', hueJitter: 4, petalColor: { h: 50, s: 0.95, l: 0.52 }, petalBase: { h: 44, s: 0.95, l: 0.48 }, centerColor: { h: 45, s: 0.9, l: 0.45 } },
  'Cornflower': { ...base, heightMin: 0.35, heightMax: 0.6, stemRadius: 0.0018, stemSegs: 7, bend: 0.5, branchDepth: 2, branches: 1, branchAngle: 28, leafArr: 'alternate', leafCount: 5, leafLen: 0.05, leafWid: 0.004, leafColor: { h: 110, s: 0.25, l: 0.38 }, petals: 9, petalJitter: 2, petalLen: 0.016, petalWid: 0.007, petalProfile: 'round', cup: 0.3, curl: 0.25, ruffle: 0.25, closedAngle: 20, openAngle: 80, openMin: 0.25, openMax: 1, bulbMin: 0.004, bulbMax: 0.005, bulbShape: 'dome', hueJitter: 10, petalColor: { h: 222, s: 0.75, l: 0.52 }, petalBase: { h: 240, s: 0.5, l: 0.35 }, centerColor: { h: 250, s: 0.4, l: 0.3 } },
  // ---- more species (v11) ----
  'Hibiscus': { ...base, count: 20, heightMin: 0.6, heightMax: 0.9, stemRadius: 0.004, stemSegs: 7, bend: 0.2, branchDepth: 1, branches: 2, leafArr: 'alternate', leafCount: 7, leafLen: 0.07, leafWid: 0.04, leafFold: 0.2, petals: 5, petalLen: 0.065, petalWid: 0.05, petalProfile: 'round', cup: 0.35, curl: 0.25, ruffle: 0.06, closedAngle: 15, openAngle: 82, openMin: 0.4, openMax: 1, bulbMin: 0.004, bulbMax: 0.005, hueJitter: 20, petalColor: { h: 355, s: 0.8, l: 0.52 }, petalBase: { h: 340, s: 0.8, l: 0.25 }, centerColor: { h: 340, s: 0.8, l: 0.2 }, pistil: true, pistilLen: 0.075, pistilRadius: 0.0018, pistilColor: { h: 355, s: 0.7, l: 0.5 }, stigmaColor: { h: 0, s: 0.8, l: 0.35 }, stamens: 16, stamensOnPistil: true, stamenLen: 0.006, stamenSpread: 70, antherSize: 0.0012, antherColor: { h: 45, s: 0.9, l: 0.55 } },
  'Iris': { ...base, count: 25, heightMin: 0.5, heightMax: 0.75, stemRadius: 0.0035, stemSegs: 6, bend: 0.15, leafArr: 'basal', leafCount: 6, leafLen: 0.4, leafWid: 0.014, leafPitchMin: 75, leafPitchMax: 88, leafDroop: 0.15, leafFold: 0.5, petals: 3, layers: 2, innerRatio: 1, petalLen: 0.06, petalWid: 0.026, petalProfile: 'round', cup: 0.45, curl: 0.5, closedAngle: 10, openAngle: 125, layerStep: 105, openMin: 0.4, openMax: 1, bulbMin: 0.004, bulbMax: 0.005, hueJitter: 15, petalColor: { h: 255, s: 0.55, l: 0.5 }, petalBase: { h: 50, s: 0.85, l: 0.55 }, centerColor: { h: 250, s: 0.5, l: 0.35 } },
  'Pansy': { ...base, count: 45, patchRadius: 0.7, heightMin: 0.1, heightMax: 0.18, stemRadius: 0.0018, stemSegs: 4, bend: 0.5, nod: 0.3, leafArr: 'basal', leafCount: 6, leafLen: 0.04, leafWid: 0.018, leafPitchMin: 15, leafPitchMax: 35, petals: 5, petalLen: 0.028, petalWid: 0.024, petalProfile: 'round', cup: 0.15, ruffle: 0.08, closedAngle: 20, openAngle: 95, openMin: 0.5, openMax: 1, bulbMin: 0.002, bulbMax: 0.0025, hueJitter: 60, petalColor: { h: 270, s: 0.6, l: 0.5 }, petalBase: { h: 265, s: 0.7, l: 0.1 }, centerColor: { h: 50, s: 0.9, l: 0.55 } },
  'Morning glory': { ...base, count: 30, heightMin: 0.3, heightMax: 0.5, stemRadius: 0.002, stemSegs: 7, bend: 0.8, leafArr: 'alternate', leafCount: 5, leafLen: 0.05, leafWid: 0.04, petals: 5, petalLen: 0.045, petalWid: 0.034, petalProfile: 'round', cup: 0.6, curl: -0.4, closedAngle: 5, openAngle: 52, attach: 0.5, openMin: 0.3, openMax: 1, bulbMin: 0.003, bulbMax: 0.004, hueJitter: 18, petalColor: { h: 215, s: 0.75, l: 0.6 }, petalBase: { h: 0, s: 0, l: 0.95 }, centerColor: { h: 50, s: 0.5, l: 0.85 } },
  'Calla lily': { ...base, count: 20, heightMin: 0.45, heightMax: 0.7, stemRadius: 0.004, stemSegs: 6, bend: 0.15, nod: 0.2, leafArr: 'basal', leafCount: 4, leafLen: 0.22, leafWid: 0.07, leafPitchMin: 45, leafPitchMax: 70, petals: 1, petalLen: 0.11, petalWid: 0.06, petalProfile: 'pointed', cup: 1.4, curl: -0.6, closedAngle: 5, openAngle: 30, attach: 0.2, openMin: 0.4, openMax: 1, bulbMin: 0.002, bulbMax: 0.003, hueJitter: 4, petalColor: { h: 0, s: 0, l: 0.96 }, petalBase: { h: 90, s: 0.4, l: 0.6 }, centerColor: { h: 50, s: 0.9, l: 0.55 }, pistil: true, pistilLen: 0.06, pistilRadius: 0.004, pistilColor: { h: 50, s: 0.9, l: 0.55 }, stigmaColor: { h: 50, s: 0.9, l: 0.55 } },
  'Crocus': { ...base, count: 60, patchRadius: 0.8, heightMin: 0.07, heightMax: 0.12, stemRadius: 0.002, stemSegs: 3, bend: 0.1, leafArr: 'basal', leafCount: 5, leafLen: 0.12, leafWid: 0.003, leafPitchMin: 70, leafPitchMax: 85, petals: 3, layers: 2, petalLen: 0.035, petalWid: 0.013, petalProfile: 'round', cup: 0.7, closedAngle: 4, openAngle: 40, layerStep: 8, openMin: 0.1, openMax: 1, bulbMin: 0.002, bulbMax: 0.0025, hueJitter: 30, petalColor: { h: 275, s: 0.55, l: 0.6 }, petalBase: { h: 280, s: 0.5, l: 0.4 }, centerColor: { h: 30, s: 0.9, l: 0.5 }, stamens: 3, stamenLen: 0.012, stamenSpread: 8, antherSize: 0.0018, antherColor: { h: 30, s: 0.95, l: 0.5 } },
  'Black-eyed Susan': { ...base, count: 50, heightMin: 0.4, heightMax: 0.7, stemRadius: 0.002, stemSegs: 6, bend: 0.4, branchDepth: 1, branches: 2, leafArr: 'alternate', leafCount: 5, leafLen: 0.06, leafWid: 0.015, petals: 13, petalJitter: 2, petalLen: 0.03, petalWid: 0.008, petalProfile: 'strap', cup: 0.15, curl: 0.3, closedAngle: 30, openAngle: 105, openMin: 0.4, openMax: 1, bulbMin: 0.007, bulbMax: 0.009, bulbShape: 'cone', hueJitter: 6, petalColor: { h: 44, s: 0.95, l: 0.52 }, petalBase: { h: 35, s: 0.95, l: 0.45 }, centerColor: { h: 20, s: 0.6, l: 0.12 } },
  'Lupine': { ...base, count: 22, heightMin: 0.6, heightMax: 0.9, stemRadius: 0.004, stemSegs: 7, bend: 0.12, leafArr: 'basal', leafCount: 6, leafLen: 0.1, leafWid: 0.02, leafPitchMin: 20, leafPitchMax: 45, arrangement: 'spike', florets: 28, spikeFrac: 0.5, petals: 4, petalLen: 0.008, petalWid: 0.006, cup: 0.6, closedAngle: 10, openAngle: 55, openMin: 0.4, openMax: 1, bulbMin: 0.002, bulbMax: 0.0025, bulbShape: 'ovoid', hueJitter: 50, petalColor: { h: 245, s: 0.55, l: 0.55 }, petalBase: { h: 0, s: 0, l: 0.92 }, centerColor: { h: 245, s: 0.4, l: 0.45 } },
  'Clover': { ...base, count: 90, patchRadius: 0.8, heightMin: 0.06, heightMax: 0.12, stemRadius: 0.0012, stemSegs: 4, bend: 0.5, leafArr: 'basal', leafCount: 6, leafLen: 0.018, leafWid: 0.011, leafPitchMin: 10, leafPitchMax: 30, arrangement: 'umbel', florets: 30, umbelRadius: 0.008, petals: 4, petalLen: 0.004, petalWid: 0.0015, petalProfile: 'pointed', cup: 0.2, closedAngle: 10, openAngle: 50, openMin: 0.5, openMax: 1, bulbMin: 0.0008, bulbMax: 0.001, bulbShape: 'sphere', hueJitter: 8, petalColor: { h: 330, s: 0.35, l: 0.85 }, petalBase: { h: 330, s: 0.25, l: 0.92 }, centerColor: { h: 330, s: 0.3, l: 0.8 } },
  'Buttercup': { ...base, count: 70, patchRadius: 0.9, heightMin: 0.15, heightMax: 0.3, stemRadius: 0.0015, stemSegs: 5, bend: 0.5, branchDepth: 1, branches: 2, leafArr: 'basal', leafCount: 5, leafLen: 0.035, leafWid: 0.02, petals: 5, petalLen: 0.011, petalWid: 0.01, petalProfile: 'round', cup: 0.5, closedAngle: 10, openAngle: 60, openMin: 0.4, openMax: 1, bulbMin: 0.002, bulbMax: 0.0025, hueJitter: 4, tipLight: 0.3, petalColor: { h: 52, s: 0.95, l: 0.55 }, petalBase: { h: 48, s: 0.95, l: 0.5 }, centerColor: { h: 70, s: 0.6, l: 0.45 }, stamens: 12, stamenLen: 0.003, stamenSpread: 40, antherSize: 0.0007, antherColor: { h: 50, s: 1, l: 0.5 } },
  'Marigold': { ...base, headMode: 'spiral', count: 35, heightMin: 0.25, heightMax: 0.4, stemRadius: 0.003, stemSegs: 6, bend: 0.25, branchDepth: 1, branches: 2, leafArr: 'opposite', leafCount: 5, leafLen: 0.05, leafWid: 0.012, petals: 55, petalJitter: 6, budFrac: 0.15, petalLen: 0.018, petalWid: 0.012, petalProfile: 'round', spiralSpread: 1.2, innerScale: 0.5, cup: 0.6, innerCup: 1.2, curl: 0.2, innerCurl: 0.4, ruffle: 0.1, innerAngle: 12, closedAngle: 20, openAngle: 80, dome: 0.6, openMin: 0.5, openMax: 1, bulbMin: 0.01, bulbMax: 0.013, hueJitter: 12, petalColor: { h: 32, s: 0.95, l: 0.52 }, petalBase: { h: 22, s: 0.95, l: 0.42 }, centerColor: { h: 30, s: 0.8, l: 0.4 } },
  'Hyacinth': { ...base, count: 30, heightMin: 0.2, heightMax: 0.3, stemRadius: 0.004, stemSegs: 5, bend: 0.08, leafArr: 'basal', leafCount: 5, leafLen: 0.18, leafWid: 0.014, leafPitchMin: 55, leafPitchMax: 75, leafFold: 0.6, arrangement: 'spike', florets: 26, spikeFrac: 0.55, petals: 6, petalLen: 0.012, petalWid: 0.005, petalProfile: 'pointed', cup: 0.4, curl: 0.9, closedAngle: 12, openAngle: 50, openMin: 0.5, openMax: 1, bulbMin: 0.0022, bulbMax: 0.0026, bulbShape: 'sphere', hueJitter: 40, petalColor: { h: 290, s: 0.5, l: 0.65 }, petalBase: { h: 285, s: 0.45, l: 0.55 }, centerColor: { h: 290, s: 0.4, l: 0.5 } },
  // ---- Fermat-spiral heads (mattatz) ----
  'Dahlia': { ...base, headMode: 'spiral', count: 30, heightMin: 0.55, heightMax: 0.85, stemRadius: 0.004, stemSegs: 8, bend: 0.2, nod: 0.15, branchDepth: 1, branches: 1, leafArr: 'opposite', leafCount: 4, leafLen: 0.08, leafWid: 0.03, petals: 70, petalJitter: 8, budFrac: 0.1, petalLen: 0.045, petalWid: 0.013, petalProfile: 'pointed', spiralSpread: 1.3, innerScale: 0.35, cup: 0.55, innerCup: 1.2, curl: -0.25, innerCurl: 0.4, innerAngle: 8, closedAngle: 20, openAngle: 88, dome: 0.5, openMin: 0.5, openMax: 1, bulbMin: 0.012, bulbMax: 0.016, hueJitter: 18, petalColor: { h: 335, s: 0.75, l: 0.55 }, petalBase: { h: 330, s: 0.7, l: 0.38 }, centerColor: { h: 50, s: 0.8, l: 0.5 } },
  'Peony': { ...base, headMode: 'spiral', count: 25, heightMin: 0.55, heightMax: 0.8, stemRadius: 0.005, stemSegs: 7, bend: 0.25, nod: 0.25, leafArr: 'alternate', leafCount: 5, leafLen: 0.11, leafWid: 0.035, petals: 48, petalJitter: 6, budFrac: 0.3, petalLen: 0.045, petalWid: 0.026, petalProfile: 'round', spiralSpread: 1.15, innerScale: 0.5, cup: 0.55, innerCup: 0.9, curl: 0.15, innerCurl: 0.35, ruffle: 0.04, innerAngle: 6, closedAngle: 12, openAngle: 72, dome: 0.6, openMin: 0.3, openMax: 1, bulbMin: 0.016, bulbMax: 0.02, hueJitter: 12, petalColor: { h: 340, s: 0.55, l: 0.78 }, petalBase: { h: 345, s: 0.55, l: 0.62 }, centerColor: { h: 50, s: 0.7, l: 0.6 } },
  'Chrysanthemum': { ...base, headMode: 'spiral', count: 40, heightMin: 0.35, heightMax: 0.55, stemRadius: 0.003, stemSegs: 7, bend: 0.3, branchDepth: 1, branches: 1, leafArr: 'alternate', leafCount: 6, leafLen: 0.05, leafWid: 0.02, petals: 80, petalJitter: 10, budFrac: 0.15, petalLen: 0.035, petalWid: 0.005, petalProfile: 'strap', spiralSpread: 1.2, innerScale: 0.4, cup: 0.6, innerCup: 1, curl: 0.5, innerCurl: 1.0, innerAngle: 10, closedAngle: 25, openAngle: 95, dome: 0.6, openMin: 0.5, openMax: 1, bulbMin: 0.01, bulbMax: 0.013, hueJitter: 25, petalColor: { h: 42, s: 0.85, l: 0.58 }, petalBase: { h: 30, s: 0.8, l: 0.45 }, centerColor: { h: 70, s: 0.5, l: 0.4 } },
  'Zinnia': { ...base, headMode: 'spiral', count: 35, heightMin: 0.4, heightMax: 0.6, stemRadius: 0.003, stemSegs: 7, bend: 0.25, leafArr: 'opposite', leafCount: 4, leafLen: 0.06, leafWid: 0.022, petals: 45, petalJitter: 6, budFrac: 0.08, petalLen: 0.028, petalWid: 0.014, petalProfile: 'round', spiralSpread: 1.4, innerScale: 0.6, cup: 0.2, innerCup: 0.6, curl: 0.05, innerAngle: 40, closedAngle: 30, openAngle: 92, dome: 0.25, centerDisc: 0.35, openMin: 0.6, openMax: 1, bulbMin: 0.012, bulbMax: 0.015, hueJitter: 40, petalColor: { h: 15, s: 0.85, l: 0.55 }, petalBase: { h: 5, s: 0.8, l: 0.45 }, centerColor: { h: 45, s: 0.8, l: 0.45 } },
  'Camellia': { ...base, headMode: 'spiral', count: 25, heightMin: 0.4, heightMax: 0.6, stemRadius: 0.004, stemSegs: 6, bend: 0.2, leafArr: 'alternate', leafCount: 6, leafLen: 0.07, leafWid: 0.035, leafFold: 0.2, petals: 24, petalJitter: 3, budFrac: 0.12, petalLen: 0.038, petalWid: 0.022, petalProfile: 'round', spiralSpread: 1.15, innerScale: 0.5, cup: 0.3, innerCup: 0.6, curl: 0.05, innerCurl: 0.15, innerAngle: 22, closedAngle: 15, openAngle: 82, dome: 0.15, centerDisc: 0.25, openMin: 0.4, openMax: 1, bulbMin: 0.012, bulbMax: 0.015, hueJitter: 8, petalColor: { h: 352, s: 0.75, l: 0.5 }, petalBase: { h: 350, s: 0.7, l: 0.38 }, centerColor: { h: 50, s: 0.85, l: 0.55 }, leafColor: { h: 120, s: 0.5, l: 0.2 } },
  'Allium': { ...base, count: 25, heightMin: 0.5, heightMax: 0.8, stemRadius: 0.0035, stemSegs: 6, bend: 0.12, leafArr: 'basal', leafCount: 3, leafLen: 0.28, leafWid: 0.018, leafPitchMin: 15, leafPitchMax: 40, leafDroop: 1, arrangement: 'umbel', florets: 80, umbelRadius: 0.05, petals: 6, petalLen: 0.011, petalWid: 0.0035, petalProfile: 'pointed', cup: 0.1, closedAngle: 20, openAngle: 75, openMin: 0.4, openMax: 1, bulbMin: 0.0012, bulbMax: 0.0016, bulbShape: 'sphere', hueJitter: 10, petalColor: { h: 285, s: 0.55, l: 0.62 }, petalBase: { h: 280, s: 0.45, l: 0.45 }, centerColor: { h: 280, s: 0.4, l: 0.4 } },
};

return { puffHead, buildFlower, makeVariants, scatter, FLOWER_PRESETS }; })();
__M['core/texgen.js']=(()=>{
// Per-texel procedural materials: periodic value noise, fBm, periodic Voronoi and small "texel programs" that write
// colour (sRGB 0..1), height (0..1, white = high) and roughness for one texel, then bake to typed arrays with
// matching tangent-space normals and ambient occlusion. Ported from the Parallax Texture Generator
// (dstewart3919.github.io/parallax-texture-generator, the same team) and extended to non-square tiles: bark tiles
// are 1 wide × 2 long, so features use lattice periods (p, 2p) to stay round. Every program tiles in u and v.
// Pure JS (no DOM, no three.js): textures.js turns the arrays into canvases.

const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
function hash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// periodic value noise, lattice period px × py
function vn(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const nz = (u, v, pu, pv, s) => vn(u * pu, v * pv, pu, pv, s);
function fbm(u, v, pu, pv, o, s) { let a = 0.5, t = 0, n = 0, fu = pu, fv = pv; for (let i = 0; i < o; i++) { t += a * vn(u * fu, v * fv, fu, fv, s + i * 131); n += a; a *= 0.5; fu *= 2; fv *= 2; } return t / n; }
const ridged = (u, v, pu, pv, o, s) => 1 - Math.abs(2 * fbm(u, v, pu, pv, o, s) - 1);
// periodic Voronoi on an nx × ny grid of jittered points. vor() leaves its result in VR:
// d1/d2 = nearest / second distance (grid units), id = cell id, cx/cy = nearest point (grid units).
const VR = { d1: 0, d2: 0, id: 0, cx: 0, cy: 0 };
function cells(nx, ny, s, j = 0.9) {
  const p = new Float32Array(nx * ny * 2);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const k = (y * nx + x) * 2; p[k] = x + 0.5 + (hash(x, y, s) - 0.5) * j; p[k + 1] = y + 0.5 + (hash(x, y, s + 77) - 0.5) * j; }
  return { nx, ny, p };
}
// ax / ay scale distances along x / y: ax > 1 makes cells long in y (vertical plates)
function vor(C, u, v, ay = 1, ax = 1) {
  const { nx, ny } = C, x = u * nx, y = v * ny, xi = Math.floor(x), yi = Math.floor(y);
  const RI = Math.min(4, Math.ceil(Math.max(1, ay))), RJ = Math.min(4, Math.ceil(Math.max(1, ax)));
  let d1 = 1e9, d2 = 1e9;
  for (let dj = -RJ; dj <= RJ; dj++) for (let di = -RI; di <= RI; di++) {
    const ci = xi + di, cj = yi + dj, wi = ((ci % nx) + nx) % nx, wj = ((cj % ny) + ny) % ny, k = (wj * nx + wi) * 2;
    const px = C.p[k] + ci - wi, py = C.p[k + 1] + cj - wj, dx = (px - x) * ax, dy = (py - y) * ay, d = Math.sqrt(dx * dx + dy * dy);
    if (d < d1) { d2 = d1; d1 = d; VR.id = wj * nx + wi; VR.cx = px; VR.cy = py; } else if (d < d2) d2 = d;
  }
  VR.d1 = d1; VR.d2 = d2;
}
// texel helpers (o = { r, g, b, h, ro })
const rgb = (o, r, g, b) => { o.r = r; o.g = g; o.b = b; };
const shade = (o, k) => { o.r *= k; o.g *= k; o.b *= k; };
const mixv = (o, r, g, b, t) => { if (t > 0) { o.r += (r - o.r) * t; o.g += (g - o.g) * t; o.b += (b - o.b) * t; } };
const mixc = (o, c, t) => mixv(o, c[0], c[1], c[2], t);

// ---------- baking ----------
// run a texel program over a W × H tile (u across, v down; both 0..1)
function bake(W, H, texel) {
  const alb = new Float32Array(W * H * 3), h = new Float32Array(W * H), ro = new Float32Array(W * H), o = { r: 0, g: 0, b: 0, h: 0, ro: 0.9 };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    o.ro = 0.9; texel(x / W, y / H, o);
    alb[i * 3] = cl(o.r, 0, 1); alb[i * 3 + 1] = cl(o.g, 0, 1); alb[i * 3 + 2] = cl(o.b, 0, 1); h[i] = cl(o.h, 0, 1); ro[i] = cl(o.ro, 0.03, 1);
  }
  return { W, H, alb, h, ro };
}
function boxBlur(a, W, H, r) { // wrapping separable box blur, two passes
  r = Math.max(1, Math.min(Math.round(r), (Math.min(W, H) >> 1) - 1));
  const b = a.slice(), t = new Float32Array(W * H), w = 2 * r + 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) { const o = y * W; let s = 0; for (let k = -r; k <= r; k++) s += b[o + ((k % W) + W) % W]; for (let x = 0; x < W; x++) { t[o + x] = s / w; s += b[o + ((x + r + 1) % W)] - b[o + (((x - r) % W) + W) % W]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[(((k % H) + H) % H) * W + x]; for (let y = 0; y < H; y++) { b[y * W + x] = s / w; s += t[((y + r + 1) % H) * W + x] - t[((((y - r) % H) + H) % H) * W + x]; } }
  }
  return b;
}
// tangent-space normals (OpenGL, green up) by Sobel. D = height range as a fraction of the tile WIDTH (square texels)
function normalsFromHeight(h, W, H, D) {
  const out = new Uint8ClampedArray(W * H * 4), s = (D * W) / 8;
  for (let y = 0; y < H; y++) {
    const ym = ((y - 1 + H) % H) * W, y0 = y * W, yp = ((y + 1) % H) * W;
    for (let x = 0; x < W; x++) {
      const xm = (x - 1 + W) % W, xp = (x + 1) % W;
      const dx = h[ym + xp] + 2 * h[y0 + xp] + h[yp + xp] - (h[ym + xm] + 2 * h[y0 + xm] + h[yp + xm]);
      const dy = h[yp + xm] + 2 * h[yp + x] + h[yp + xp] - (h[ym + xm] + 2 * h[ym + x] + h[ym + xp]);
      const nx = -dx * s, ny = dy * s, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = (y0 + x) * 4;
      out[k] = (nx * il * 0.5 + 0.5) * 255; out[k + 1] = (ny * il * 0.5 + 0.5) * 255; out[k + 2] = (il * 0.5 + 0.5) * 255; out[k + 3] = 255;
    }
  }
  return out;
}
// ambient occlusion: how far each texel sits below its blurred neighbourhood at four scales (1 = open)
function occlusion(h, W, H, strength = 1) {
  const occ = new Float32Array(W * H);
  for (const [r, w] of [[W / 256, 0.6], [W / 96, 0.9], [W / 40, 1.1], [W / 16, 1.2]]) { const b = boxBlur(h, W, H, r); for (let i = 0; i < W * H; i++) { const d = b[i] - h[i]; if (d > 0) occ[i] += d * w; } }
  for (let i = 0; i < W * H; i++) occ[i] = cl(1 - occ[i] * 2.2 * strength, 0, 1);
  return occ;
}
// rotate an sRGB colour's hue by deg (around the grey axis)
function hueRotate(o, deg) {
  if (!deg) return;
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = (1 - c) / 3, q = Math.sqrt(1 / 3) * s;
  const { r, g, b } = o;
  o.r = r * (c + k) + g * (k - q) + b * (k + q); o.g = r * (k + q) + g * (c + k) + b * (k - q); o.b = r * (k - q) + g * (k + q) + b * (c + k);
}

// ---------- bark (tile = 1 wide × 2 long) ----------
// depth = relief as a fraction of the tile width: used for the normal map and as the parallax depth
const BARK_DEPTH = { smooth: 0.012, beech: 0.015, birch: 0.02, aspen: 0.02, plane: 0.025, cherry: 0.025, eucalyptus: 0.025, palm: 0.05, pine: 0.07, oak: 0.08, mossy: 0.08, redwood: 0.08, shagbark: 0.09, cork: 0.1 };
function barkTexel(style, seed = 1) {
  const s = seed * 7 + style.length * 131;
  const lichen = (u, v, o, amt) => { const lc = amt * ss(0.55, 0.7, fbm(u, v, 6, 12, 4, s + 9)); mixv(o, 0.55, 0.62, 0.35, lc); o.h += 0.02 * lc; };
  // vertical furrows (Parallax Texture Generator "Tree bark" oak): ridged value noise stretched along the trunk,
  // two octaves, wobbled sideways so ridges wander and merge
  const furrows = (u, v, k, along, depth) => {
    const wu = u + 0.05 * (fbm(u, v, 2, 4, 3, s + 1) - 0.5), n = 0.7 * vn(wu * k, v * along, k, along, s + 2) + 0.3 * vn(wu * k * 2, v * along * 2, k * 2, along * 2, s + 3), rd = 1 - Math.abs(2 * n - 1);
    return { rd, h: 0.25 + 0.6 * Math.pow(rd, 0.6) * depth + 0.25 * (1 - depth) };
  };
  switch (style) {
    case 'oak': case 'mossy': { const C = cells(6, 6, s + 3); return (u, v, o) => {
      // long blocky ridges split by deep, wandering fissures: elongated Voronoi plates + the generator's ridged furrows
      const { rd } = furrows(u, v, 8, 3, 1), wu = u + 0.03 * (fbm(u, v, 3, 6, 3, s + 6) - 0.5);
      vor(C, wu, v, 1, 2.2); const e = (VR.d2 - VR.d1) * 0.5, blk = Math.pow(ss(0.05, 0.42, e + 0.12 * (rd - 0.5)), 0.7);
      const h = 0.18 + 0.62 * blk + 0.12 * rd * blk + 0.04 * (vn(u * 48, v * 12, 48, 12, s + 7) - 0.5);
      const t = 0.8 + 0.25 * fbm(u, v, 24, 48, 3, s + 4); rgb(o, 0.32 * t, 0.26 * t, 0.2 * t); mixv(o, 0.44 * t, 0.41 * t, 0.36 * t, ss(0.5, 0.9, blk) * 0.5 * (0.6 + 0.4 * hash(VR.id, 2, s))); // greyer plate tops
      shade(o, 0.15 + 1 * h); o.h = h; o.ro = 0.92;
      if (style === 'mossy') { const m = ss(0.42, 0.62, fbm(u, v, 4, 8, 4, s + 11)) * (0.4 + 0.6 * (1 - rd)), lump = nz(u, v, 96, 192, s + 12); mixv(o, 0.2 * (0.8 + 0.4 * lump), 0.32 * (0.8 + 0.4 * lump), 0.1, m); o.h += 0.08 * m * (0.6 + 0.4 * lump); o.ro = mix(o.ro, 0.98, m); }
      else lichen(u, v, o, 0.12);
    }; }
    case 'pine': { const C = cells(5, 10, s + 3); return (u, v, o) => { // red plates between dark fissures
      const { h: h0 } = furrows(u, v, 5, 4, 0.6); vor(C, u, v, 1, 3.5);
      const h = mix(h0, 0.4 + 0.5 * ss(0.02, 0.1, (VR.d2 - VR.d1) * 0.5), 0.7), t = 0.8 + 0.25 * fbm(u, v, 24, 48, 3, s + 4), hr = hash(VR.id, 3, s);
      rgb(o, (0.45 + 0.06 * hr) * t, (0.26 + 0.03 * hr) * t, 0.16 * t); shade(o, 0.3 + 0.85 * h); o.h = h + 0.03 * (fbm(u, v, 16, 32, 3, s + 6) - 0.5); o.ro = 0.9; lichen(u, v, o, 0.06);
    }; }
    case 'birch': case 'aspen': { const E = cells(3, 6, s + 8); return (u, v, o) => { // white skin, horizontal lenticels, dark patches / eye scars
      const b = fbm(u, v, 4, 8, 4, s); if (style === 'birch') { rgb(o, 0.82 + 0.08 * b, 0.82 + 0.08 * b, (0.82 + 0.08 * b) * 0.97); } else rgb(o, (0.74 + 0.08 * b) * 0.97, 0.78 + 0.08 * b, (0.7 + 0.08 * b) * 0.92);
      o.h = 0.6 + 0.05 * (b - 0.5); o.ro = 0.6;
      const len = ss(style === 'birch' ? 0.88 : 0.92, 0.95, vn(u * 6, v * 180, 6, 180, s + 2)); shade(o, 1 - 0.7 * len); o.h -= 0.04 * len;
      if (style === 'birch') { const pat = ss(0.62, 0.7, fbm(u, v, 3, 6, 5, s + 3)); mixv(o, 0.1, 0.1, 0.1, pat * 0.9); o.h -= 0.03 * pat; }
      else { vor(E, u, v, 2.2, 1); if (hash(VR.id, 5, s) < 0.45) { const eye = ss(0.3, 0.12, VR.d1); mixv(o, 0.1, 0.1, 0.09, eye); o.h -= 0.06 * eye; } }
    }; }
    case 'beech': return (u, v, o) => { // smooth silver-grey with soft mottling
      const b = fbm(u, v, 3, 6, 5, s), m = ss(0.55, 0.7, fbm(u, v, 8, 16, 3, s + 1)), t = 0.85 + 0.2 * b;
      rgb(o, 0.58 * t, 0.58 * t, 0.56 * t); mixv(o, 0.42, 0.46, 0.4, m * 0.5);
      const ring = ss(0.9, 0.97, vn(u * 2, v * 40, 2, 40, s + 2)); shade(o, 1 - 0.15 * ring);
      o.h = 0.55 + 0.05 * (b - 0.5) - 0.02 * ring; o.ro = 0.7; lichen(u, v, o, 0.1);
    };
    case 'cherry': return (u, v, o) => { // glossy red-brown, wide horizontal lenticels, peeling bands
      const t = 0.82 + 0.25 * fbm(u, v, 6, 12, 4, s); rgb(o, 0.36 * t, 0.17 * t, 0.13 * t); o.h = 0.5 + 0.04 * (t - 0.95); o.ro = 0.45;
      const len = ss(0.8, 0.9, vn(u * 3, v * 110, 3, 110, s + 2)); mixv(o, 0.55, 0.42, 0.32, len * 0.85); o.h += 0.05 * len;
      const band = ss(0.72, 0.82, vn(u * 1, v * 14, 1, 14, s + 3)); mixv(o, 0.5, 0.32, 0.26, band * 0.25); o.h += 0.04 * band;
      const edge = ss(0.7, 0.72, vn(u * 1, v * 14, 1, 14, s + 3)) * (1 - band); shade(o, 1 - 0.2 * edge);
    };
    case 'plane': { const C = cells(4, 8, s + 3); const PAL = [[0.48, 0.47, 0.38], [0.78, 0.74, 0.6], [0.55, 0.5, 0.43], [0.62, 0.66, 0.5], [0.7, 0.68, 0.58]]; return (u, v, o) => { // camouflage of peeled plates
      vor(C, u + 0.04 * (fbm(u, v, 3, 6, 3, s + 7) - 0.5), v + 0.04 * (fbm(u, v, 3, 6, 3, s + 8) - 0.5), 1, 1.2); const e = (VR.d2 - VR.d1) * 0.5, c = PAL[Math.floor(hash(VR.id, 1, s) * PAL.length)], t = 0.9 + 0.15 * fbm(u, v, 12, 24, 3, s + 4);
      rgb(o, c[0] * t, c[1] * t, c[2] * t); const rim = ss(0.03, 0.0, e); shade(o, 1 - 0.15 * rim);
      o.h = 0.5 + 0.08 * hash(VR.id, 2, s) + 0.04 * ss(0.0, 0.05, e) - 0.04 * rim; o.ro = 0.75;
    }; }
    case 'eucalyptus': return (u, v, o) => { // smooth, multicolour, vertical streaks and peeling strips
      const a = fbm(u, v, 2, 4, 4, s), b = fbm(u, v, 3, 6, 4, s + 1);
      rgb(o, 0.82, 0.78, 0.68); mixv(o, 0.6, 0.62, 0.6, ss(0.4, 0.6, a)); mixv(o, 0.75, 0.55, 0.45, ss(0.55, 0.7, b) * 0.8); mixv(o, 0.5, 0.56, 0.48, ss(0.6, 0.75, a * b * 2) * 0.6);
      const streak = vn(u * 24, v * 3, 24, 3, s + 2); shade(o, 0.92 + 0.12 * streak);
      const strip = ss(0.72, 0.8, vn(u * 4, v * 5, 4, 5, s + 3)); mixv(o, 0.62, 0.5, 0.4, strip * 0.7); o.h = 0.5 + 0.04 * (a - 0.5) + 0.06 * strip; o.ro = 0.55;
    };
    case 'redwood': return (u, v, o) => { // deep fibrous red ridges
      const { rd, h: h0 } = furrows(u, v, 12, 4, 0.9), fib = vn(u * 64, v * 3, 64, 3, s + 7), h = h0 * (0.85 + 0.15 * fib);
      const t = 0.8 + 0.25 * fbm(u, v, 24, 48, 3, s + 4); rgb(o, 0.46 * t, 0.22 * t, 0.14 * t); shade(o, 0.3 + 0.85 * h); o.h = h; o.ro = 0.95;
      mixv(o, 0.3, 0.2, 0.16, (1 - rd) * 0.3);
    };
    case 'shagbark': { const C = cells(6, 4, s + 3); return (u, v, o) => { // long grey plates lifting at their ends
      vor(C, u, v, 1, 6); const e = (VR.d2 - VR.d1) * 0.5, along = Math.abs(v * C.ny - VR.cy), lift = ss(0.6, 1.4, along);
      const h = 0.2 + 0.5 * ss(0.02, 0.09, e) + 0.18 * lift * ss(0.02, 0.06, e), t = 0.8 + 0.25 * fbm(u, v, 20, 40, 3, s + 4);
      rgb(o, 0.45 * t, 0.43 * t, 0.4 * t); shade(o, 0.3 + 0.85 * h); o.h = h + 0.03 * (vn(u * 40, v * 6, 40, 6, s + 5) - 0.5); o.ro = 0.92; lichen(u, v, o, 0.08);
    }; }
    case 'cork': { const C = cells(5, 8, s + 3); return (u, v, o) => { // thick blocks split by deep fissures
      vor(C, u, v, 1, 1.4); const e = (VR.d2 - VR.d1) * 0.5 + 0.03 * (fbm(u, v, 12, 24, 3, s + 1) - 0.5), blk = ss(0.02, 0.12, e), t = 0.82 + 0.25 * fbm(u, v, 16, 32, 4, s + 4);
      rgb(o, 0.6 * t, 0.55 * t, 0.48 * t); mixv(o, 0.25, 0.18, 0.13, 1 - blk); o.h = 0.15 + 0.75 * blk + 0.05 * (fbm(u, v, 24, 48, 3, s + 5) - 0.5); shade(o, 0.45 + 0.6 * o.h); o.ro = 0.95;
    }; }
    case 'palm': return (u, v, o) => { // fibrous trunk with leaf-scar rings
      const rv = v * 8 + 0.06 * (fbm(u, v, 2, 4, 3, s) - 0.5), fr = rv - Math.floor(rv), gap = Math.min(fr, 1 - fr), groove = 1 - ss(0, 0.07, gap), fib = vn(u * 40, v * 16, 40, 16, s + 2);
      const t = 0.8 + 0.2 * fbm(u, v, 8, 16, 3, s + 3); rgb(o, 0.5 * t, 0.44 * t, 0.36 * t); shade(o, 0.85 + 0.25 * fib); mixv(o, 0.25, 0.2, 0.16, groove * 0.7);
      o.h = 0.55 + 0.1 * fib - 0.35 * groove; o.ro = 0.9;
    };
    default: return (u, v, o) => { // smooth
      const b = fbm(u, v, 4, 8, 5, s), t = 0.85 + 0.25 * b; rgb(o, 0.45 * t, 0.38 * t, 0.3 * t);
      const ring = ss(0.9, 0.97, vn(u * 2, v * 30, 2, 30, s + 2)); shade(o, 1 - 0.2 * ring); o.h = 0.5 + 0.05 * (b - 0.5) - 0.03 * ring; o.ro = 0.75;
    };
  }
}

// ---------- grass ground (square tile) ----------
// Soil (three-tone earth palette) under Voronoi grass tufts at 2–3 scales whose blades radiate from the cell
// centres — the Parallax Texture Generator's lawn / meadow / dry-grassland recipe, coloured from the species.
const SOILC = { tan: [[0.4, 0.34, 0.26], [0.53, 0.45, 0.35], [0.64, 0.56, 0.45]], dark: [[0.17, 0.13, 0.1], [0.26, 0.2, 0.15], [0.35, 0.29, 0.22]], brown: [[0.28, 0.21, 0.15], [0.39, 0.3, 0.22], [0.5, 0.41, 0.31]] };
function earth(o, u, v, s, P3) {
  const m = fbm(u, v, 2, 2, 4, s + 101), md = fbm(u, v, 8, 8, 4, s + 102), g1 = nz(u, v, 256, 256, s + 103), g2 = nz(u, v, 128, 128, s + 104), t = cl(0.5 + 1.1 * (m - 0.5) + 0.7 * (md - 0.5), 0, 1);
  const lo = t < 0.5, a = lo ? t * 2 : (t - 0.5) * 2, A = lo ? P3[0] : P3[1], B = lo ? P3[1] : P3[2], k = 1 + 0.25 * (g1 - 0.5) + 0.12 * (g2 - 0.5);
  rgb(o, mix(A[0], B[0], a) * k, mix(A[1], B[1], a) * k, mix(A[2], B[2], a) * k);
  if (g1 > 0.93) { o.r += 0.05; o.g += 0.05; o.b += 0.05; } else if (g1 < 0.06) shade(o, 0.75);
}
function soil(o, u, v, s, c) { const g = fbm(u, v, 4, 4, 5, s), d = fbm(u, v, 24, 24, 4, s + 1), gr = nz(u, v, 256, 256, s + 2); earth(o, u, v, s, c); o.h = 0.45 + 0.14 * (g - 0.5) + 0.04 * (d - 0.5) + 0.01 * (gr - 0.5); shade(o, 0.9 + 0.2 * d); o.ro = 0.95; }
let THR = 0;
function tuft(C, u, v, s, k) { // blades radiating from a Voronoi cell centre
  vor(C, u, v); const dx = u * C.nx - VR.cx, dy = v * C.ny - VR.cy, r = Math.hypot(dx, dy) / 0.8, a = Math.atan2(dy, dx), hr = hash(VR.id, 9, s); THR = hr;
  return Math.max(0, 1 - r) * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(a * k * 0.5 + hr * 20 + r * 4 * (hr - 0.5))), 4));
}
function grassOver(o, u, v, s, Ls, cover, cg, ct, k) {
  if (cover <= 0.01) return 0; let best = 0, hr = 0;
  for (let i = 0; i < Ls.length; i++) { const t = tuft(Ls[i], u, v, s + i * 17, k) * (1 - 0.12 * i); if (t > best) { best = t; hr = THR; } }
  const ug = cover * 0.7 * ss(0.2, 0.5, fbm(u, v, 6, 6, 3, s + 61)), gl = (cg[0] + cg[1] + cg[2]) / 3, fine = 0.8 + 0.4 * nz(u, v, 384, 384, s + 62);
  mixv(o, mix(cg[0], gl, 0.3) * 0.55 * fine, mix(cg[1], gl, 0.3) * 0.55 * fine, mix(cg[2], gl, 0.3) * 0.5 * fine, ug); // understorey
  const g = best * cover; if (g < 0.02) return 0;
  const tn = (0.72 + 0.5 * hr) * fine, cv = ss(0, 0.12, g);
  mixv(o, mix(cg[0], gl, 0.25) * tn, mix(cg[1], gl, 0.25) * tn, mix(cg[2], gl, 0.25) * tn, cv); mixc(o, ct, ss(0.55, 1, best) * 0.55 * cv);
  o.h = Math.max(o.h, 0.5 + 0.42 * g); o.ro = mix(o.ro, 0.8, cv); return g;
}
function pebbles(C, u, v, s, o, amt, sz) {
  vor(C, u, v); if (hash(VR.id, 4, s) >= amt) return;
  const st = ss(0.04, sz, (VR.d2 - VR.d1) * 0.5); if (st <= 0) return;
  o.h += 0.08 * st; const sc = 0.35 + 0.25 * hash(VR.id, 5, s); mixv(o, sc * 1.02, sc, sc * 0.94, st); o.ro = mix(o.ro, 0.75, st);
}
const GROUND_STYLES = ['auto', 'lush', 'dry', 'moss', 'mud', 'soil'];
// parallax depth per style (fraction of the tile)
const GROUND_DEPTH = { auto: 0.05, lush: 0.04, dry: 0.05, moss: 0.06, mud: 0.04, soil: 0.04 };
// cg / ct / dry: sRGB 0..1 grass, tip and dry colours; short: fine lawn tufts instead of meadow tufts
function groundTexel({ style = 'auto', cg = [0.22, 0.32, 0.11], ct = [0.42, 0.5, 0.2], dry = [0.82, 0.74, 0.47], dryFrac = 0.2, cover = 0.85, short = false, seed = 1 } = {}) {
  const s = seed * 13 + 5, k = short ? 9 : 7, L = short ? [cells(16, 16, s + 1, 1), cells(24, 24, s + 2, 1), cells(34, 34, s + 3, 1)] : [cells(8, 8, s + 1, 1), cells(12, 12, s + 2, 1), cells(17, 17, s + 3, 1)];
  const P = cells(40, 40, s + 6), M = cells(9, 9, s + 7);
  const dryMix = (c, t) => c.map((x, i) => mix(x, dry[i], t));
  if (style === 'moss') return (u, v, o) => { // moss carpet: domed cushions + a few stones
    vor(M, u, v); const e = (VR.d2 - VR.d1) * 0.5, hr = hash(VR.id, 1, s), dome = Math.sqrt(ss(0, 0.4, e)), fz = nz(u, v, 256, 256, s + 2), t = (0.65 + 0.45 * fz) * (0.75 + 0.3 * dome);
    rgb(o, mix(cg[0] * 0.9, cg[0] * 1.6 + 0.06, hr * 0.7) * t, mix(cg[1] * 1.1, cg[1] * 1.25, hr) * t, mix(cg[2] * 0.8, cg[2] * 1.2, hr) * t); o.h = 0.3 + 0.45 * dome + 0.05 * (fz - 0.5); o.ro = 0.9;
    pebbles(P, u, v, s + 4, o, 0.12, 0.25);
  };
  const S = { auto: [dryFrac > 0.5 ? SOILC.tan : SOILC.brown, cover, dryFrac * 0.6, 0.15], lush: [SOILC.dark, Math.max(cover, 0.95), dryFrac * 0.15, 0.05], dry: [SOILC.tan, cover * 0.8, Math.max(0.7, dryFrac), 0.35],
    mud: [SOILC.dark, cover * 0.4, dryFrac * 0.3, 0.1], soil: [SOILC.brown, cover * 0.15, Math.max(0.3, dryFrac), 0.6] }[style] || [SOILC.brown, cover, dryFrac * 0.6, 0.15];
  const [pal, cov, dm, peb] = S, g0 = dryMix(cg, dm), t0 = dryMix(ct, dm);
  return (u, v, o) => {
    soil(o, u, v, s, pal);
    if (style === 'mud') { const wet = ss(0.45, 0.6, fbm(u, v, 3, 3, 4, s + 8)); shade(o, 1 - 0.35 * wet); o.ro = mix(0.95, 0.35, wet); o.h -= 0.05 * wet; }
    pebbles(P, u, v, s, o, peb, 0.2);
    grassOver(o, u, v, s, L, cov * ss(0.15, 0.35, fbm(u, v, 8, 8, 3, s + 4) + 0.15), g0, t0, k);
  };
}

return { ss, cl, mix, hash, vn, nz, fbm, ridged, VR, cells, vor, rgb, shade, mixv, bake, normalsFromHeight, occlusion, hueRotate, BARK_DEPTH, barkTexel, GROUND_STYLES, GROUND_DEPTH, groundTexel }; })();
__M['core/zip.js']=(()=>{
// Minimal STORE (uncompressed) ZIP writer — no dependencies.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

// files: [{ name, data: Uint8Array|string }]
function makeZip(files) {
  const enc = new TextEncoder();
  const parts = [], central = []; let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, a) => s + a.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

return { crc32, makeZip }; })();
__M['core/png.js']=(()=>{
// Minimal 16-bit greyscale PNG writer (stored deflate blocks, no compression) — for height maps.
const { crc32 } = __M['core/zip.js'];
function png16(h, W, H) {
  const row = 1 + W * 2, raw = new Uint8Array(row * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.round(Math.min(1, Math.max(0, h[y * W + x])) * 65535), k = y * row + 1 + x * 2; raw[k] = v >> 8; raw[k + 1] = v & 255; }
  const blocks = Math.ceil(raw.length / 65535), z = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  z[0] = 0x78; z[1] = 0x01; let p = 2, a = 1, b = 0;
  for (let i = 0; i < blocks; i++) {
    const len = Math.min(65535, raw.length - i * 65535); z[p++] = i === blocks - 1 ? 1 : 0; z[p++] = len & 255; z[p++] = len >> 8; z[p++] = ~len & 255; z[p++] = (~len >> 8) & 255;
    z.set(raw.subarray(i * 65535, i * 65535 + len), p); p += len;
  }
  for (let i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; }
  z[p++] = b >>> 8; z[p++] = b & 255; z[p++] = a >>> 8; z[p++] = a & 255;
  const chunk = (type, data) => { const c = new Uint8Array(12 + data.length), dv = new DataView(c.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) c[4 + i] = type.charCodeAt(i); c.set(data, 8); dv.setUint32(8 + data.length, crc32(c.subarray(4, 8 + data.length))); return c; };
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer); dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 16; ihdr[9] = 0; // 16-bit greyscale
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', z.subarray(0, p)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, q) => s + q.length, 0)); let o = 0; for (const q of parts) { out.set(q, o); o += q.length; }
  return out;
}

return { png16 }; })();
__M['textures.js']=(()=>{
// Canvas textures: bark and grass-ground material sets (baked by core/texgen.js), leaf cards, UV checker.
const { makeRng } = __M['core/rng.js'];

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

const { bake, normalsFromHeight, occlusion, hueRotate, barkTexel, groundTexel, BARK_DEPTH, GROUND_DEPTH, GROUND_STYLES } = __M['core/texgen.js'];
const { png16 } = __M['core/png.js'];


// ---------- material sets (albedo + normal + 16-bit height + AO + roughness) ----------
// Bark tiles are 256 × 512 (1 wide × 2 long: the trunk UVs wrap barkTexWorld/2 m around per barkTexWorld m along);
// ground tiles are 512². Heights are authored by the texel programs (not guessed from colour), normals come
// from the same height (Sobel) at the same depth the parallax uses, and AO is darkened into the albedo a little
// for engines without parallax.
const BARK_STYLES = ['oak', 'pine', 'birch', 'aspen', 'beech', 'cherry', 'plane', 'eucalyptus', 'redwood', 'shagbark', 'cork', 'mossy', 'smooth', 'palm'];
function canvasFrom(W, H, fill) { const c = cv(W, H), g = c.getContext('2d'), img = g.createImageData(W, H); fill(img.data); g.putImageData(img, 0, 0); return c; }
function materialSet(M, depth, { hue = 0, aoMix = 0.45 } = {}) {
  const { W, H, alb, h, ro } = M, n = W * H, ao = occlusion(h, W, H), o = { r: 0, g: 0, b: 0 };
  const albedo = canvasFrom(W, H, (d) => { for (let i = 0; i < n; i++) { o.r = alb[i * 3]; o.g = alb[i * 3 + 1]; o.b = alb[i * 3 + 2]; hueRotate(o, hue); const k = 1 - aoMix * (1 - ao[i]); d[i * 4] = o.r * k * 255; d[i * 4 + 1] = o.g * k * 255; d[i * 4 + 2] = o.b * k * 255; d[i * 4 + 3] = 255; } });
  const height = canvasFrom(W, H, (d) => { for (let i = 0; i < n; i++) { const v = Math.round(h[i] * 65535); d[i * 4] = v >> 8; d[i * 4 + 1] = v & 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; } }); // 16-bit, R = high byte
  const normal = canvasFrom(W, H, (d) => d.set(normalsFromHeight(h, W, H, depth)));
  const grey = (a, k = 1) => canvasFrom(W, H, (d) => { for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = a[i] * k * 255; d[i * 4 + 3] = 255; } });
  return { albedo, normal, height, ao: grey(ao), roughness: grey(ro), height16: () => png16(h, W, H), depth, W, H };
}
const barkMaps = (style = 'oak', hue = 28, seed = 1) => materialSet(bake(256, 512, barkTexel(style, seed)), BARK_DEPTH[style] ?? 0.06, { hue: hue - 28 });
// opts: { style, cg, ct, dry (sRGB 0..1 arrays), dryFrac, cover, short, seed } — see texgen groundTexel
const groundMaps = (opts) => materialSet(bake(512, 512, groundTexel(opts)), GROUND_DEPTH[opts.style] ?? 0.05, { aoMix: 0.35 });
// species colours are { h, s (0..1), l (0..1) } → sRGB 0..1
function hslRgb({ h, s, l }) { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0), f(8), f(4)]; }

function checkerCanvas() {
  const c = cv(512, 512), g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2b2f36' : '#d9dde3'; g.fillRect(x * 64, y * 64, 64, 64); }
  g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#ffb347' : '#d0461f'; g.fillText(String.fromCharCode(65 + x) + (8 - y), x * 64 + 32, y * 64 + 32); }
  g.strokeStyle = '#38d1ff'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 506);
  return c;
}

// ======================= Foliage atlas (2x2 variants, 512px) =======================
// UV cell v -> (v%2, floor(v/2)) * 0.5 with v=0 at the bottom of the image (CanvasTexture flipY).
// Inside a cell the stem/attach point is at the bottom centre.
function leafAtlasCanvas(style = 'broadleaf', hue = 105, seed = 3, flowerHue = 330, opts = {}) {
  const baseHue = hue;
  const c = cv(512, 512), g = c.getContext('2d'), rng = makeRng(seed);
  const cellOrigin = (v) => [(v % 2) * 256, (1 - Math.floor(v / 2)) * 256]; // canvas y: UV row 0 is the lower half
  const leaf = (x, y, ang, len, wid, h, s, l, vein = true) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    const grd = g.createLinearGradient(-wid, 0, wid, 0);
    grd.addColorStop(0, hsl(h + rng.signed() * 6, s, l - 9)); grd.addColorStop(0.5, hsl(h, s + 4, l + 7)); grd.addColorStop(1, hsl(h + rng.signed() * 6, s, l - 11));
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(wid, -len * 0.22, wid * 0.95, -len * 0.72, 0, -len);
    g.bezierCurveTo(-wid * 0.95, -len * 0.72, -wid, -len * 0.22, 0, 0); g.fill();
    if (vein) { g.strokeStyle = hsl(h - 8, s * 0.6, l + 20, 0.55); g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.95); g.stroke();
      g.lineWidth = 0.6; for (let k = 1; k < 5; k++) { const yy = -len * k / 5.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(wid * 0.6, yy - len * 0.08); g.moveTo(0, yy); g.lineTo(-wid * 0.6, yy - len * 0.08); g.stroke(); } }
    g.restore();
  };
  const twig = (x0, y0, x1, y1, w = 2.5, col = hsl(28, 30, 28)) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + rng.signed() * 10, (y0 + y1) / 2, x1, y1); g.stroke(); };
  const maple = (x, y, ang, r, h, l) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = hsl(h, 80, l); g.beginPath();
    const lobes = [[0, 1], [0.62, 0.72], [0.95, 0.15], [0.45, -0.05], [0, -0.05]];
    g.moveTo(0, 0);
    for (const sgn of [1, -1]) { for (const [lx, ly] of sgn > 0 ? lobes : lobes.slice().reverse()) g.lineTo(sgn * lx * r * 0.9 + rng.signed() * 2, -ly * r * 1.6 - r * 0.25 + rng.signed() * 2); }
    g.closePath(); g.fill();
    g.strokeStyle = hsl(h - 10, 60, l - 18, 0.6); g.lineWidth = 1; for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { g.beginPath(); g.moveTo(0, -r * 0.25); g.lineTo(Math.sin(a) * r * 1.2, -r * 0.25 - Math.cos(a) * r * 1.3); g.stroke(); }
    g.restore();
  };
  const flowerCluster = (cx, cy) => {
    for (let i = 0; i < 7; i++) {
      const x = cx + rng.signed() * 70, y = cy - 40 - rng() * 150, r = 16 + rng() * 10, fh = flowerHue + rng.signed() * 12;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + rng(); g.fillStyle = hsl(fh, 70, 72 + rng() * 10); g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, r * 0.38, a, 0, 7); g.fill(); }
      g.fillStyle = hsl(48, 90, 60); g.beginPath(); g.arc(x, y, r * 0.22, 0, 7); g.fill();
    }
  };
  for (let v = 0; v < 4; v++) {
    hue = baseHue + (opts.hueOffsets?.[v] ?? 0);
    const [ox, oy] = cellOrigin(v);
    g.save(); g.beginPath(); g.rect(ox, oy, 256, 256); g.clip(); g.translate(ox, oy);
    const bx = 128, by = 254;
    if (opts.blossom && v === 3) { twig(bx, by, bx, 120); flowerCluster(bx, 230); g.restore(); continue; }
    if (opts.sprig) { // leafy sprig (Arbor, João Paulo Furtado, MIT — re-implemented): twig + side shoots carrying n leaves
      const S = opts.sprig, n = S.n || 8, Lf = (S.len || 0.28) * 256, shape = S.shape || 'ovate';
      const wf = { ovate: 0.3, elliptic: 0.23, lance: 0.09, round: 0.42, bipinnate: 0.3, needle: 0.05 }[shape] ?? 0.3;
      const lf = (x, y, ang, L) => {
        const h = hue + rng.signed() * 7, l = 30 + rng() * 12;
        if (shape === 'bipinnate') { // compound leaf: rachis + leaflet pairs
          g.save(); g.translate(x, y); g.rotate(ang); g.strokeStyle = hsl(h, 40, l - 8); g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L); g.stroke();
          for (let k = 1; k <= 7; k++) { const yy = -L * (0.12 + 0.82 * k / 7), pl = L * 0.22 * Math.sin(Math.PI * Math.pow(k / 8, 0.6)) + 3; for (const sd of [-1, 1]) { g.fillStyle = hsl(h + rng.signed() * 5, 52, l + rng() * 8); g.beginPath(); g.ellipse(sd * pl * 0.5, yy, pl * 0.5, pl * 0.16, sd * 0.35, 0, 7); g.fill(); } }
          g.restore(); return;
        }
        leaf(x, y, ang, L, Math.max(1.2, L * wf), h, 55, l, shape !== 'needle' && shape !== 'lance');
      };
      const pts = [];
      const shoot = (x0, y0, ang, length, count, k, w) => {
        const bend = rng.signed() * 0.25, at = (t) => { const a2 = ang + bend * t; return [x0 + Math.sin(a2) * length * t, y0 - Math.cos(a2) * length * t]; };
        g.strokeStyle = hsl(28, 30, 26); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0);
        for (let i = 1; i <= 8; i++) { const q = at(i / 8); g.lineTo(q[0], q[1]); pts.push(q); } g.stroke();
        for (let i = 0; i < count; i++) {
          const t = count > 1 ? 0.12 + 0.88 * i / (count - 1) : 1, q = at(t), L = Lf * k * (1 - 0.25 * t) * rng.range(0.85, 1.1);
          const sp = ((S.spread || 50) + rng.signed() * 12) * Math.PI / 180, dir = ang + bend * t;
          if (i === count - 1) lf(q[0], q[1], dir + rng.signed() * 0.2, L);
          else if (S.opposite) { lf(q[0], q[1], dir + sp, L); lf(q[0], q[1], dir - sp, L); }
          else lf(q[0], q[1], dir + (i % 2 ? sp : -sp), L);
        }
      };
      const top = 236 - Lf * 0.55, sides = n >= 5 ? 2 : 1;
      for (let i = 0; i < sides; i++) { const t = 0.2 + 0.3 * i + rng() * 0.06, y = 252 - t * top; shoot(128, y, (i % 2 ? 1 : -1) * rng.range(0.6, 0.85), Math.min(110, (y - 20) * 0.65), Math.max(2, Math.round(n * 0.55)), 0.82, 2); }
      shoot(128, 252, rng.signed() * 0.08, top, n, 1, 2.8);
      if (S.flowers) { const F = S.flowers; for (let i = 0; i < F.n; i++) { const q = pts[Math.floor(rng() * pts.length)], x = Math.min(240, Math.max(16, q[0] + rng.signed() * 30)), y = Math.min(240, Math.max(16, q[1] + rng.signed() * 26)), r = (F.size || 0.12) * 256 * rng.range(0.8, 1.15) * 0.5, fh = (F.hue ?? flowerHue) + rng.signed() * 10;
        for (let k = 0; k < 5; k++) { const a2 = (k / 5) * Math.PI * 2 + rng(); g.fillStyle = hsl(fh, 72, 62 + rng() * 12); g.beginPath(); g.ellipse(x + Math.cos(a2) * r * 0.55, y + Math.sin(a2) * r * 0.55, r * 0.5, r * 0.36, a2, 0, 7); g.fill(); }
        g.fillStyle = hsl(fh + 20, 60, 35); g.beginPath(); g.arc(x, y, r * 0.18, 0, 7); g.fill(); } }
      g.restore(); continue;
    }
    switch (style) {
      case 'palm': { // one long narrow leaflet, pre-widened (cards are ~0.16 aspect)
        const grd = g.createLinearGradient(0, 0, 256, 0); grd.addColorStop(0, hsl(hue, 45, 20 + v * 2)); grd.addColorStop(0.5, hsl(hue + 4, 50, 34 + v * 3)); grd.addColorStop(1, hsl(hue, 45, 18 + v * 2));
        g.fillStyle = grd; g.beginPath(); g.moveTo(bx, 254); g.bezierCurveTo(250, 200, 240, 60, bx, 2); g.bezierCurveTo(16, 60, 6, 200, bx, 254); g.fill();
        g.strokeStyle = hsl(hue - 10, 30, 55, 0.7); g.lineWidth = 6; g.beginPath(); g.moveTo(bx, 254); g.lineTo(bx, 6); g.stroke();
        if (v === 2) { g.fillStyle = hsl(40, 45, 45, 0.6); g.beginPath(); g.moveTo(bx, 2); g.lineTo(200, 40); g.lineTo(56, 40); g.fill(); } // dry tip variant
        break;
      }
      case 'maple': {
        const hues = [hue, hue + 16, hue - 20, hue + 34][v], l = [48, 55, 42, 50][v];
        twig(bx, by, bx, 150);
        for (let i = 0; i < 5; i++) maple(bx + rng.signed() * 40, 200 - rng() * 70, rng.signed() * 0.9, 34 + rng() * 14, hues + rng.signed() * 6, l + rng.signed() * 6);
        break;
      }
      case 'willow': { // long hanging strand; leaves pre-widened because the card is narrow
        twig(bx, by, bx + rng.signed() * 14, 6, 2.2, hsl(hue - 30, 30, 35));
        for (let i = 0; i < 22; i++) { const t = i / 22, y = 248 - t * 236, x = bx + Math.sin(t * 3 + v) * 6; leaf(x, y, (i % 2 ? 1 : -1) * (0.5 + rng() * 0.3), 30 + rng() * 10, 22, hue + rng.signed() * 8, 45, 38 + rng() * 12, false); }
        break;
      }
      case 'needle': {
        g.strokeStyle = hsl(hue - 30, 30, 24); g.lineWidth = 3; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + rng.signed() * 10, 16); g.stroke();
        for (let i = 0; i < 150 + v * 20; i++) {
          const t = rng(), y = 250 - t * 230, side = rng() < 0.5 ? -1 : 1, len = (28 + rng() * 36) * (1 - t * 0.5);
          g.strokeStyle = hsl(hue + rng.signed() * 10, 40, 20 + rng() * 16); g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(bx, y); g.lineTo(bx + side * len, y - len * 0.55); g.stroke();
        }
        break;
      }
      case 'fern': {
        g.strokeStyle = hsl(hue - 10, 35, 28); g.lineWidth = 2.5; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + 12, 120, bx - 6, 8); g.stroke();
        for (let i = 0; i < 16; i++) { const t = i / 16, y = 244 - t * 228, s = (1 - t) * 0.85 + 0.2; leaf(bx, y, -1.25, 64 * s, 10 * s, hue + v * 3, 45, 32, false); leaf(bx, y, 1.25, 64 * s, 10 * s, hue + v * 3, 45, 32, false); }
        break;
      }
      case 'small': { // boxwood: dense tiny oval leaves
        twig(bx, by, bx + rng.signed() * 20, 40, 2);
        for (let i = 0; i < 46; i++) leaf(bx + rng.signed() * 90, 240 - rng() * 210, rng() * 6.28, 22 + rng() * 8, 9, hue + rng.signed() * 8, 45, 24 + rng() * 16, false);
        break;
      }
      case 'holly': { // glossy spiky leaves; variant 3 adds red berries
        twig(bx, by, bx, 120);
        for (let i = 0; i < 6; i++) {
          g.save(); g.translate(bx + rng.signed() * 30, 245 - rng() * 120); g.rotate(rng.signed() * 1.2);
          const L = 70 + rng() * 30, W = 22 + rng() * 6; g.fillStyle = hsl(hue + rng.signed() * 6, 55, 18 + rng() * 10);
          g.beginPath(); g.moveTo(0, 0);
          for (let k = 1; k <= 5; k++) g.lineTo((k % 2 ? W : W * 0.55), -L * k / 6);
          g.lineTo(0, -L); for (let k = 5; k >= 1; k--) g.lineTo(-(k % 2 ? W : W * 0.55), -L * k / 6); g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(-W * 0.25, -L * 0.45, W * 0.25, L * 0.25, 0, 0, 7); g.fill();
          g.strokeStyle = hsl(hue, 30, 45, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L); g.stroke(); g.restore();
        }
        if (v === 3) for (let i = 0; i < 9; i++) { const x = bx + rng.signed() * 26, y = 175 + rng.signed() * 26, r = 9 + rng() * 3; const rg = g.createRadialGradient(x - 3, y - 3, 1, x, y, r); rg.addColorStop(0, hsl(flowerHue + 10, 90, 70)); rg.addColorStop(1, hsl(flowerHue, 85, 38)); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
        break;
      }
      case 'berry': { // small leaves; variant 3 = berry cluster
        twig(bx, by, bx + rng.signed() * 16, 60, 2);
        for (let i = 0; i < 18; i++) leaf(bx + rng.signed() * 70, 240 - rng() * 190, rng.signed() * 1.6, 34 + rng() * 12, 13, hue + rng.signed() * 8, 45, 28 + rng() * 14);
        if (v === 3) for (let i = 0; i < 14; i++) { const x = bx + rng.signed() * 50, y = 150 + rng.signed() * 60, r = 10 + rng() * 4; const rg = g.createRadialGradient(x - 3, y - 4, 1, x, y, r); rg.addColorStop(0, hsl(flowerHue, 45, 70)); rg.addColorStop(1, hsl(flowerHue, 55, 28)); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = hsl(flowerHue, 30, 20); g.beginPath(); g.arc(x, y - r * 0.7, 2, 0, 7); g.fill(); }
        break;
      }
      case 'hydrangea': // broad leaves; variant 3 = mophead bloom of 4-petal florets
        if (v === 3) {
          for (let i = 0; i < 70; i++) { const a = rng() * 6.28, rr = Math.sqrt(rng()) * 105, x = bx + Math.cos(a) * rr, y = 130 + Math.sin(a) * rr * 0.9, fh = flowerHue + rng.signed() * 18, s = 9 + rng() * 5;
            for (let k = 0; k < 4; k++) { const pa = k * Math.PI / 2 + a; g.fillStyle = hsl(fh, 55, 62 + rng() * 14); g.beginPath(); g.ellipse(x + Math.cos(pa) * s * 0.6, y + Math.sin(pa) * s * 0.6, s * 0.6, s * 0.42, pa, 0, 7); g.fill(); }
            g.fillStyle = hsl(fh, 40, 85); g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
          break;
        }
        twig(bx, by, bx, 120);
        for (let i = 0; i < 4; i++) leaf(bx + rng.signed() * 24, 252 - rng() * 90, rng.signed() * 1.1, 110 + rng() * 30, 42, hue + rng.signed() * 5, 45, 30 + rng() * 10);
        break;
      case 'sage': // narrow grey-green leaves
        twig(bx, by, bx + rng.signed() * 10, 40, 2, hsl(30, 15, 40));
        for (let i = 0; i < 16 + v * 3; i++) leaf(bx + rng.signed() * 50, 245 - rng() * 205, rng.signed() * 1.0, 50 + rng() * 25, 9, hue + rng.signed() * 6, 16, 52 + rng() * 12, false);
        break;
      case 'flowering':
        if (v === 3) { twig(bx, by, bx, 120); flowerCluster(bx, 230); break; }
      // falls through: leafy variants
      default: { // broadleaf cluster
        const n = [7, 5, 3, 9][v], big = [1, 1.2, 1.1, 0.85][v];
        twig(bx, by, bx + rng.signed() * 10, 120);
        for (let i = 0; i < n; i++) leaf(bx + rng.signed() * 24, 250 - rng() * 140, rng.signed() * 1.3, (70 + rng() * 40) * big, (24 + rng() * 10) * big, hue + rng.signed() * 6, 48, 30 + rng() * 14);
      }
    }
    g.restore();
  }
  return c;
}

return { BARK_DEPTH, GROUND_DEPTH, GROUND_STYLES, BARK_STYLES, barkMaps, groundMaps, hslRgb, checkerCanvas, leafAtlasCanvas }; })();
return { tree:__M['core/tree.js'], grass:__M['core/grass.js'], aquatic:__M['core/aquatic.js'], flower:__M['core/flower.js'], tex:__M['textures.js'] }; })();
