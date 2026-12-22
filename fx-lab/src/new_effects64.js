/* DynamicPlants generators (github.com/dstewart3919/dstewart3919.github.io/tree/main/dynamic-plants) — bundled unchanged by tools/mkplants.py */
const DP_MAKE=()=>{ const __M={};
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
__M['core/ivy.js']=(()=>{
// Ivy / climbing vines (v17): vines grow over a surface given as a function (u, y) → { pos, normal } — a trunk
// (u = angle around it) or a wall (u = metres across). Each vine is a random walk upward that drifts sideways,
// branches now and then and sheds short side shoots; leaves sit along the stems, pressed flat to the surface and
// tilted up, larger low down (ivy's adult leaves) and smaller toward the growing tips. Pure JS.
const { makeRng, v3 } = __M['core/rng.js'];

/**
 * surf(u, y) → { pos:[x,y,z], n:[x,y,z] } on the surface; opts: { seed, vines, height (m), y0, uSpan [u0,u1], uWrap
 * (period for u, e.g. 2π), du (u units per metre sideways at y), density (leaves per metre of stem), leafSize, side
 * (side shoots per metre), lod }
 * Returns { stems: [{ pts, r }], leaves: [{ pos, n, up, size, v }] } — v = atlas variant 0..3.
 */
function growIvy(surf, o) {
  const rng = makeRng((o.seed ?? 1) * 29 + 17), lod = o.lod ?? 0;
  const stems = [], leaves = [];
  const step = 0.08 * ([1, 1.6, 2.5][lod] ?? 2.5), dens = (o.density ?? 22) * ([1, 0.5, 0.25][lod] ?? 0.2);
  const du = o.du || (() => 1);
  const H = o.height ?? 3, y0 = o.y0 ?? 0;
  const addLeaves = (pts, frac0) => {
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const L = v3.dist(pts[i - 1].pos, pts[i].pos); acc += L * dens;
      while (acc >= 1) {
        acc -= 1;
        const q = pts[i], t = (q.y - y0) / Math.max(0.1, H), size = (o.leafSize ?? 0.16) * (1.15 - 0.5 * t) * rng.range(0.75, 1.2) * (frac0 ? 0.8 : 1);
        const n = q.n, side = v3.norm(v3.cross([0, 1, 0], n)), sgn = rng() < 0.5 ? -1 : 1;
        const up = v3.norm(v3.add(v3.add([0, 1, 0], v3.mul(side, sgn * rng.range(0.3, 1.1))), v3.mul(n, rng.range(0.3, 0.8))));
        leaves.push({ pos: v3.add(v3.add(q.pos, v3.mul(n, 0.015 + rng() * 0.02)), v3.mul(side, sgn * size * 0.25)), n, up, size, v: Math.floor(rng() * 4) });
      }
    }
  };
  const walk = (u, y, len, r0, depth) => {
    const pts = []; let drift = rng.signed() * 0.6;
    for (let d = 0; d <= len && y <= y0 + H; d += step) {
      const s = surf(u, y); pts.push({ pos: s.pos, n: s.n, y });
      drift += rng.signed() * 0.5; drift *= 0.9;
      const ang = Math.max(-1.3, Math.min(1.3, drift * 1.2)), dy = step * Math.cos(ang), dx = step * Math.sin(ang);
      y += dy; u += dx * du(y);
      if (o.uSpan && !o.uWrap) u = Math.max(o.uSpan[0], Math.min(o.uSpan[1], u));
      if (depth < 2 && rng() < step * (o.branch ?? 0.35)) walk(u, y, len * rng.range(0.3, 0.7), r0 * 0.7, depth + 1);
      if (rng() < step * (o.side ?? 1.2) * (lod ? 0.5 : 1)) { // short side shoot hugging the surface
        const sp = []; let su = u, sy = y; const sd = rng() < 0.5 ? -1 : 1;
        const sl = 4 + Math.floor(rng() * 4);
        for (let k = 0; k < sl; k++) { const ss = surf(su, sy); sp.push({ pos: ss.pos, n: ss.n, y: sy }); su += sd * step * 0.9 * du(sy); if (o.uSpan && !o.uWrap) su = Math.max(o.uSpan[0], Math.min(o.uSpan[1], su)); sy += step * rng.range(-0.3, 0.5); }
        stems.push({ pts: sp.map((q) => q.pos), r: r0 * 0.45 }); addLeaves(sp, true);
      }
    }
    if (pts.length > 1) { stems.push({ pts: pts.map((q) => q.pos), r: r0 }); addLeaves(pts, false); }
  };
  const V = Math.max(1, Math.round((o.vines ?? 6) * (lod > 1 ? 0.6 : 1)));
  for (let i = 0; i < V; i++) {
    const u = o.uWrap ? (i / V) * o.uWrap + rng.signed() * 0.3 : (o.uSpan ? o.uSpan[0] + (o.uSpan[1] - o.uSpan[0]) * (i + rng()) / V : 0);
    walk(u, y0 + rng() * 0.1, H * rng.range(0.55, 1.15) * 1.4, o.stemR ?? 0.012, 0);
  }
  return { stems, leaves };
}

// stems → tube polylines are meshed by the caller; leaves → quads (4 verts, 2 tris) into a mesh buffer object
function ivyLeafQuads(out, leaves, H, phase = 0) {
  for (const L of leaves) {
    const up = L.up, n = L.n, right = v3.norm(v3.cross(up, n)), s = L.size, cu = (L.v % 2) * 0.5, cv = Math.floor(L.v / 2) * 0.5;
    const nn = v3.norm(v3.add(n, v3.mul(up, 0.25)));
    const base = out.vcount, root = v3.sub(L.pos, v3.mul(up, s * 0.15));
    for (const [u, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const p = v3.add(v3.add(root, v3.mul(right, (u - 0.5) * s)), v3.mul(up, w * s));
      out.pos.push(p[0], p[1], p[2]); out.nrm.push(nn[0], nn[1], nn[2]);
      out.uv.push(cu + 0.008 + u * 0.484, cv + 0.008 + w * 0.484);
      out.wind.push(1, 0.25, (phase + L.pos[0] * 0.37 + L.pos[1] * 0.11) % 1, 0); out.vcount++;
    }
    out.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
}

return { growIvy, ivyLeafQuads }; })();
__M['core/weberpenn.js']=(()=>{
// Weber & Penn trees (v19, mode 'wp'), re-implemented from the paper: J. Weber & J. Penn, "Creation and Rendering of
// Realistic Trees", SIGGRAPH 1995. No code from tree-gen / Modular Tree (GPL) is used; the species numbers are in
// wpspecies.js. Each stem is a curve of `curveRes` segments with its own curvature (curve, or curve then curveBack
// for S-shapes; negative curveV = helix), tapers (0–1 cone, 1–2 rounded tip, 2–3 periodic swelling) and can fork
// (segSplits / baseSplits) into clones. Children leave at downAngle (or by position when downAngleV < 0), spiral by
// `rotate` (negative = alternate), and their length follows the crown shape (8 envelopes) on the trunk or the
// parent's remaining length higher up; radii follow ratio × length^ratioPower. Optional envelope pruning (pruneRatio).
// Output = our node graph with explicit radii (n.r), stem ids (n.sid: which child continues a stem) and leaf counts
// (n.leafN), so leaf cards, LODs, collars, density AO, collision and wind elements work unchanged.
// Performance: branch counts below level 1 are × `wpDetail`, and leaves come from a card budget (`leafCards`): when the
// tree "wants" more leaves than that, cards become sprigs of several leaves (bigger cards, same leaf size).
const { makeRng, v3 } = __M['core/rng.js'];

function shapeRatio(shape, r, W = {}) {
  r = Math.max(0, Math.min(1, r));
  switch (shape) {
    case 0: return 0.2 + 0.8 * r; // conical
    case 1: return 0.2 + 0.8 * Math.sin(Math.PI * r); // spherical
    case 2: return 0.2 + 0.8 * Math.sin(0.5 * Math.PI * r); // hemispherical
    case 3: return 1; // cylindrical
    case 4: return 0.5 + 0.5 * r; // tapered cylindrical
    case 5: return r <= 0.7 ? r / 0.7 : (1 - r) / 0.3; // flame
    case 6: return 1 - 0.8 * r; // inverse conical
    case 7: return r <= 0.7 ? 0.5 + 0.5 * r / 0.7 : 0.5 + 0.5 * (1 - r) / 0.3; // tend flame
    case 8: { const pk = W.pruneWidthPeak ?? 0.5; return r <= 0 || r >= 1 ? 0 : r < pk ? Math.pow(r / pk, W.prunePowerLow ?? 0.5) : Math.pow((1 - r) / (1 - pk), W.prunePowerHigh ?? 0.5); } // envelope
    default: return 1;
  }
}
const WP_SHAPES = ['Conical', 'Spherical', 'Hemispherical', 'Cylindrical', 'Tapered cylindrical', 'Flame', 'Inverse conical', 'Tend flame', 'Envelope'];
const WP_DEF = { levels: 3, ratio: 0.015, ratioPower: 1.2, flare: 0.6, baseSplits: 0, baseSize: [0.3, 0.02, 0.02, 0.02], downAngle: [0, 60, 45, 45], downAngleV: [0, -50, 10, 10], rotate: [0, 140, 140, 77], rotateV: [0, 0, 0, 0], branches: [1, 50, 30, 10], length: [1, 0.3, 0.6, 0], lengthV: [0, 0, 0, 0], taper: [1, 1, 1, 1], segSplits: [0, 0, 0, 0], splitAngle: [40, 0, 0, 0], splitAngleV: [5, 0, 0, 0], curveRes: [5, 5, 3, 1], curve: [0, -40, -40, 0], curveBack: [0, 0, 0, 0], curveV: [20, 50, 75, 0], radiusMod: [1, 1, 1, 1], leafBlosNum: 40, leafScale: 0.17, leafScaleX: 1, tropism: [0, 0, 0.5], pruneRatio: 0, pruneWidth: 0.5, gScale: 13, gScaleV: 3, shape: 7 };
const D2R = Math.PI / 180;

// performance: grow, and if the graph is over the node budget (`wpMaxNodes`), thin the side-branch levels and regrow
function growWeberPenn(p) {
  const target = p.wpMaxNodes ?? 5000;
  let detail = p.wpDetail ?? 0.5, nodes = growWP(p, detail);
  for (let t = 0; t < 6 && nodes.length > target * 1.15; t++) { detail *= Math.pow(target / nodes.length, 0.85); nodes = growWP(p, detail); }
  nodes.wpLeaf.detail = +detail.toFixed(3);
  return nodes;
}
function growWP(p, detail) {
  const W = { ...WP_DEF, ...p.wp }, rng = makeRng(p.seed * 41 + 3);
  const A = (k, l) => { const a = W[k] ?? WP_DEF[k]; return Array.isArray(a) ? (a[Math.min(3, l)] ?? 0) : a; };
  const L0 = Math.max(1, Math.min(4, Math.round(p.wpLevels ?? W.levels))), age = p.age ?? 1;
  // a 4-level tree's last level is tiny twigs: they become part of the leaf cards (leaves move one level in, times
  // that level's branch count), which keeps the graph small and the crown full
  const twigsToLeaves = L0 >= 4 && p.wpTwigLeaves !== false, levels = twigsToLeaves ? L0 - 1 : L0;
  const scale = Math.max(0.5, (W.gScale + rng.signed() * W.gScaleV) * (p.wpScale ?? 1) * (0.25 + 0.75 * age));
  const T = W.tropism || [0, 0, 0], trop = [T[0], T[2], T[1]]; // Blender z-up → y-up
  const nodes = [{ pos: [0, 0, 0], parent: -1, children: [], r: 0, sid: 0, leafN: 0 }];
  let sidN = 1;
  const add = (pos, parent, r, sid) => { const i = nodes.length; nodes.push({ pos, parent, children: [], r, sid, leafN: 0 }); nodes[parent].children.push(i); return i; };
  const trunkLen = scale * (A('length', 0) + rng.signed() * A('lengthV', 0)), baseLen = A('baseSize', 0) * scale;
  const rTrunk = trunkLen * W.ratio * A('radiusMod', 0);
  const queue = [], hosts = [];
  const taperAt = (L, z, r0, len) => {
    const tp = A('taper', L), unit = tp < 1 ? tp : tp < 2 ? 2 - tp : 0;
    let rz = r0 * (1 - unit * z);
    if (tp > 1) { // rounded tip / periodic swelling (paper, section 4.3)
      const z2 = (1 - z) * len, depth = tp < 2 || rz === 0 ? 1 : tp - 2, z3 = tp < 2 ? z2 : Math.abs(z2 - 2 * rz * Math.round(z2 / (2 * rz || 1)));
      if (tp < 2 || z3 < rz) rz = (1 - depth) * rz + depth * Math.sqrt(Math.max(0, rz * rz - (z3 - rz) * (z3 - rz)));
    }
    if (L === 0 && W.flare) { const y = Math.max(0, 1 - 8 * z); rz *= W.flare * (Math.pow(100, y) - 1) / 100 + 1; }
    return Math.max(0.0015, rz);
  };
  const ortho = (d) => v3.perp(d);
  // envelope test for pruning: is a point inside the crown envelope?
  const inside = (q) => { const zr = (q[1] - baseLen) / Math.max(0.1, scale - baseLen); return Math.hypot(q[0], q[2]) / scale < W.pruneWidth * shapeRatio(8, zr, W) && zr <= 1; };
  // stem spec: { node, d, x, len, r0, L, parentLen, offset, sid, seg0, splitErr, density, rot }
  const stem = (s) => {
    const L = s.L, twig = L >= 2 && L === levels - 1, res = Math.max(1, Math.min(twig ? 2 : 99, Math.round(A('curveRes', L)))), segL = s.len / res, cv = A('curveV', L), helix = cv < 0;
    const cb = A('curveBack', L), cur = A('curve', L);
    const base = L === 0 ? baseLen : A('baseSize', L) * s.len;
    // children (stems of level L+1) as a density along the stem, so split clones share it
    let density = s.density;
    if (density === undefined) {
      let n = 0;
      if (L < levels - 1) {
        if (L === 0) n = A('branches', 1) * Math.min(1, Math.sqrt(detail / 0.5));
        else n = A('branches', L + 1) * (0.2 + 0.8 * (s.len / Math.max(1e-3, s.parentLen)) / Math.max(0.05, A('length', L))) * detail;
        if (L === 0 && A('branches', 0) > 1) n /= A('branches', 0); // clumps (bamboo): share the count
      }
      density = n / Math.max(1e-3, s.len - base);
    }
    const sub = twig ? 1 : Math.max(1, Math.min(4, Math.ceil(density * segL / 2)));
    let d = s.d, x = s.x, node = s.node, err = s.splitErr ?? 0, rot = s.rot ?? rng() * 360, alt = 1, childAcc = rng();
    const axis0 = s.d, helixK = helix ? Math.abs(cv) * D2R : 0;
    if (helix && s.seg0 === 0) d = v3.norm(v3.rot(axis0, ortho(axis0), helixK));
    const isHost = L === levels - 1 && (W.leafBlosNum ?? 0) !== 0 && p.leaves !== false;
    const hostCount = isHost ? Math.abs(W.leafBlosNum) * (L === 0 ? 1 : shapeRatio(4, s.offset / Math.max(1e-3, s.parentLen))) * (twigsToLeaves ? Math.max(1, A('branches', L0 - 1) * 0.35) : 1) : 0;
    for (let i = s.seg0; i < res; i++) {
      for (let k = 1; k <= sub; k++) {
        const pos = v3.add(nodes[node].pos, v3.mul(d, segL / sub)); if (pos[1] < 0) pos[1] = 0;
        const zt = (i + k / sub) / res, along = zt * s.len;
        node = add(pos, node, taperAt(L, zt, s.r0, s.len), s.sid);
        if (isHost) hosts.push([node, hostCount / (res * sub)]);
        // children leaving this piece
        if (along > base) {
          childAcc += density * (segL / sub);
          while (childAcc >= 1) {
            childAcc -= 1;
            const off = along - rng() * segL / sub, cl = L + 1;
            const lmax = A('length', cl) + rng.signed() * A('lengthV', cl);
            let len = L === 0 ? trunkLen * lmax * shapeRatio(W.shape, (trunkLen - off) / Math.max(0.1, trunkLen - baseLen), W) : lmax * (s.len - 0.6 * off);
            if (len < 0.02) continue;
            const dv = A('downAngleV', cl), da = (dv >= 0 ? A('downAngle', cl) + rng.signed() * dv : A('downAngle', cl) + dv * (1 - 2 * shapeRatio(0, (s.len - off) / Math.max(1e-3, s.len - base)))) * D2R;
            const rv = A('rotate', cl);
            rot += rv >= 0 ? rv + rng.signed() * A('rotateV', cl) : (alt = -alt) * (180 + rv) + 180 + rng.signed() * A('rotateV', cl);
            const side = v3.rot(ortho(d), d, rot * D2R), ax = v3.norm(v3.cross(d, side));
            let cd = v3.norm(v3.rot(d, ax, da));
            if (L === 0 && W.pruneRatio > 0) { // envelope pruning: shorten until the tip is inside the crown
              let pl = len; for (let t = 0; t < 10 && !inside(v3.add(pos, v3.mul(cd, pl))); t++) pl *= 0.82;
              len = len + (pl - len) * W.pruneRatio;
            }
            const r0 = Math.min(nodes[node].r * 0.92, s.r0 * Math.pow(len / Math.max(1e-3, s.len), W.ratioPower) * A('radiusMod', cl));
            if (cl < levels || isHost) queue.push({ node, d: cd, x: ax, len, r0, L: cl, parentLen: s.len, offset: off, sid: sidN++, seg0: 0 });
          }
        }
      }
      if (i === res - 1) break;
      // curvature for the next segment (about the stem's own bend axis), random wander, helix, tropism
      if (helix) d = v3.norm(v3.rot(d, axis0, (2 * Math.PI * 2) / res));
      else {
        const c = cb === 0 ? cur / res : i < res / 2 ? cur / (res / 2) : cb / (res / 2);
        d = v3.norm(v3.rot(d, x, (c + rng.signed() * cv / res) * D2R));
      }
      if (L >= 1) d = v3.norm(v3.add(d, v3.mul(trop, (L >= 2 ? 1 : 0.5) / res)));
      // splits (baseSplits on the trunk's first segment, segSplits with error carry elsewhere)
      let ns = 0;
      if (L === 0 && i === 0 && W.baseSplits > 0) ns = W.baseSplits;
      else if (A('segSplits', L) > 0) { const f = A('segSplits', L) + err; ns = Math.round(f); err = f - ns; }
      ns = Math.min(ns, 3);
      if (ns > 0) {
        const ang = (A('splitAngle', L) + rng.signed() * A('splitAngleV', L)) * D2R, az0 = rng() * Math.PI * 2;
        for (let c = 0; c <= ns; c++) {
          const sideC = v3.rot(ortho(d), d, az0 + (c * 2 * Math.PI) / (ns + 1)), axc = v3.norm(v3.cross(d, sideC)), dc = v3.norm(v3.rot(d, axc, ang * (L === 0 ? 0.6 : 1)));
          if (c === 0) { d = dc; continue; }
          queue.push({ node, d: dc, x: axc, len: s.len, r0: s.r0 * Math.pow(1 / (ns + 1), 0.5), L, parentLen: s.parentLen, offset: s.offset, sid: sidN++, seg0: i + 1, splitErr: err, density, rot: rot + 90 * c });
        }
        s.r0 *= Math.pow(1 / (ns + 1), 0.5);
      }
    }
  };
  // trunk(s): branches[0] > 1 = a clump of stems (bamboo)
  const nT = Math.max(1, Math.round(A('branches', 0) * (A('branches', 0) > 1 ? detail : 1)));
  for (let t = 0; t < nT; t++) {
    const az = t * 2.39996 + rng() * 0.4, lean = nT > 1 ? rng.range(0.03, 0.18) : 0, rr = nT > 1 ? Math.sqrt(t / nT) * scale * 0.06 : 0;
    const start = nT > 1 ? add([Math.cos(az) * rr, 0, Math.sin(az) * rr], 0, rTrunk * (nT > 1 ? 0.6 : 1), sidN) : 0;
    const d = v3.norm([Math.cos(az) * Math.sin(lean), Math.cos(lean), Math.sin(az) * Math.sin(lean)]);
    if (start === 0) { nodes[0].r = taperAt(0, 0, rTrunk, trunkLen); nodes[0].sid = sidN; }
    queue.push({ node: start, d, x: ortho(d), len: trunkLen * (nT > 1 ? rng.range(0.6, 1) : 1), r0: rTrunk * (nT > 1 ? 0.6 : 1), L: 0, parentLen: trunkLen, offset: 0, sid: sidN++, seg0: 0 });
  }
  let guard = 0;
  while (queue.length && nodes.length < 40000 && guard++ < 60000) stem(queue.shift());
  // leaves: a card budget. A tree that wants more leaves gets sprig cards (several leaves each) instead of more cards
  let want = 0; for (const [, c] of hosts) want += c;
  const budget = p.leafCards ?? 2200, q = want > 0 ? Math.min(1, budget / want) : 1;
  let acc = rng(); for (const [n, c] of hosts) { acc += c * q; const k = Math.floor(acc); acc -= k; nodes[n].leafN += k; if (nodes[n].leafN) nodes[n].leaf = true; }
  const perCard = 1 / q;
  nodes.wpLeaf = { perCard, sprig: perCard >= 1.8 ? Math.min(14, Math.round(perCard)) : 0, size: W.leafScale * (p.wpLeafScale ?? 1) * (perCard >= 1.8 ? Math.min(4.2, 0.9 + 0.6 * Math.sqrt(perCard)) : 1) * (0.5 + 0.5 * scale / Math.max(1, W.gScale)), aspect: perCard >= 1.8 ? 1 : Math.max(0.15, W.leafScaleX ?? 1), want: Math.round(want), cards: budget };
  nodes.wpScale = scale;
  return nodes;
}

return { shapeRatio, WP_SHAPES, WP_DEF, growWeberPenn }; })();
__M['core/wpspecies.js']=(()=>{
// Weber & Penn species tables (v19). Parameter values from Weber & Penn, "Creation and Rendering of Realistic Trees"
// (SIGGRAPH 1995) and the species collection distributed with tree-gen (friggog/tree-gen). Only the numbers are used —
// they are measurements of tree form — fed to our own generator (core/tree.js growWeberPenn). Keys are camelCased;
// per-level arrays are [trunk, level 1, level 2, level 3]. Lengths are fractions; gScale is the tree height in metres.
const WP_SPECIES = {
  'Quaking aspen': { wp: {"shape":7,"gScale":13,"gScaleV":3,"levels":3,"ratio":0.015,"ratioPower":1.2,"flare":0.6,"baseSplits":0,"baseSize":[0.3,0.02,0.02,0.02],"downAngle":[0,60,60,45],"downAngleV":[0,-50,20,30],"rotate":[0,140,140,77],"rotateV":[0,0,0,0],"branches":[1,50,30,1],"length":[1,0.3,0.6,0],"lengthV":[0,0,0.1,0],"taper":[1,1,1,1],"segSplits":[0,0,0,0],"splitAngle":[40,0,0,0],"splitAngleV":[5,0,0,0],"curveRes":[5,5,5,0],"curve":[0,-40,-60,0],"curveBack":[0,0,0,0],"curveV":[20,100,100,0],"bendV":[0,50,0,0],"branchDist":[0,0,0,0],"leafBlosNum":40,"leafShape":3,"leafScale":0.17,"leafBend":0.6}, leafStyle: 'broadleaf', barkStyle: 'aspen', leafHue: 88, sprigShape: "round" },
  'California black oak': { wp: {"shape":2,"gScale":10,"gScaleV":2,"levels":3,"ratio":0.018,"ratioPower":1.25,"flare":1.2,"baseSize":[0.05,0.02,0.02,0.02],"downAngle":[0,30,45,45],"downAngleV":[0,-30,10,10],"rotate":[0,80,140,140],"rotateV":[0,20,20,20],"branches":[1,30,120,0],"length":[1,0.8,0.3,0.4],"lengthV":[0,0.1,0.05,0],"taper":[0.95,1,1,1],"segSplits":[0.1,0.1,0.1,0],"splitAngle":[10,10,10,0],"splitAngleV":[0,10,10,0],"curveRes":[8,10,3,1],"curve":[0,40,0,0],"curveBack":[0,-70,0,0],"curveV":[90,150,-30,0],"bendV":[0,100,0,0],"leafBlosNum":45,"leafShape":6,"leafScale":0.2,"leafScaleX":0.66,"leafBend":0.3,"tropism":[0,0,0.8]}, leafStyle: 'broadleaf', barkStyle: 'oak', leafHue: 100, sprigShape: "ovate" },
  'Black tupelo': { wp: {"shape":4,"gScale":23,"gScaleV":5,"levels":4,"ratio":0.015,"ratioPower":1.3,"flare":1,"baseSplits":0,"baseSize":[0.2,0.02,0.02,0.02],"downAngle":[0,60,40,45],"downAngleV":[0,-40,10,10],"rotate":[0,140,140,140],"rotateV":[0,60,50,0],"branches":[1,75,25,15],"length":[1,0.3,0.6,0.2],"lengthV":[0,0.05,0.1,0],"taper":[1,1,1,1],"segSplits":[0,0,0,0],"splitAngle":[0,0,0,0],"splitAngleV":[0,0,0,0],"curveRes":[10,10,10,1],"curve":[0,0,-10,0],"curveBack":[0,0,0,0],"curveV":[40,90,150,0],"bendV":[0,100,0,0],"branchDist":[0,0,0,0],"leafBlosNum":20,"leafShape":0,"leafScale":0.2,"leafScaleX":1,"leafBend":0.3}, leafStyle: 'broadleaf', barkStyle: 'oak', leafHue: 105, sprigShape: "elliptic" },
  'Cambridge oak': { wp: {"shape":3,"gScale":20,"gScaleV":4,"levels":4,"ratio":0.03,"ratioPower":2,"flare":0.5,"baseSplits":1,"baseSize":[0.2,0,0,0],"downAngle":[0,60,60,45],"downAngleV":[0,-30,30,10],"rotate":[0,110,110,110],"rotateV":[0,50,50,0],"branches":[1,15,10,50],"length":[1,0.4,0.6,0.2],"lengthV":[0,0.1,0.1,0],"taper":[1,1,1,1],"segSplits":[0.5,0.5,0.2,0],"splitAngle":[50,50,50,0],"splitAngleV":[20,10,10,0],"curveRes":[10,10,10,3],"curve":[0,20,0,0],"curveBack":[0,0,0,0],"curveV":[100,400,500,100],"bendV":[100,100,30,0],"branchDist":[0,0,0,0],"leafBlosNum":15,"leafShape":7,"leafScale":0.13,"leafScaleX":1,"leafBend":0,"tropism":[0,0,0.5],"pruneRatio":1,"pruneWidth":0.6,"pruneWidthPeak":0.2,"prunePowerLow":0.1,"prunePowerHigh":0.5}, leafStyle: 'broadleaf', barkStyle: 'oak', leafHue: 98, sprigShape: "ovate" },
  'Acer (maple)': { wp: {"shape":4,"gScale":10,"gScaleV":1,"levels":3,"ratio":0.025,"ratioPower":1.5,"flare":0.6,"baseSplits":-2,"baseSize":[0.1,0.4,0.02,0.02],"downAngle":[0,50,50,45],"downAngleV":[0,5,5,10],"rotate":[0,140,140,77],"rotateV":[0,0,0,0],"branches":[1,6,20,5],"length":[1,0.7,0.3,0],"lengthV":[0,0.05,0.05,0],"taper":[1,1,1,1],"segSplits":[1.5,1.5,0,0],"splitAngle":[50,50,0,0],"splitAngleV":[5,5,0,0],"curveRes":[6,5,3,0],"curve":[0,0,0,0],"curveBack":[0,0,0,0],"curveV":[200,100,100,0],"bendV":[0,50,0,0],"branchDist":[0,0,0,0],"leafBlosNum":30,"leafShape":5,"leafScale":0.2,"leafBend":0.3}, leafStyle: 'maple', barkStyle: 'beech', leafHue: 100, sprigShape: "round" },
  'Apple': { wp: {"shape":2,"gScale":9,"gScaleV":2,"levels":3,"ratio":0.02,"ratioPower":1.5,"flare":0.9,"baseSplits":0,"baseSize":[0.15,0.02,0.02,0.02],"downAngle":[0,60,60,45],"downAngleV":[0,-30,20,30],"rotate":[0,140,140,77],"rotateV":[0,0,0,0],"branches":[1,35,25,10],"length":[1,0.5,0.4,0],"lengthV":[0,0,0.1,0],"taper":[1,1,1,1],"segSplits":[0,0.6,0,0],"splitAngle":[0,20,0,0],"splitAngleV":[0,10,0,0],"curveRes":[5,10,5,0],"curve":[0,-20,0,0],"curveBack":[0,0,0,0],"curveV":[70,140,100,0],"bendV":[0,50,0,0],"branchDist":[0,0,0,0],"leafBlosNum":50,"leafShape":8,"leafScale":0.17,"leafBend":0.5,"blossomRate":0.35,"blossomScale":0.08,"blossomShape":1,"tropism":[0,0,2]}, leafStyle: 'flowering', barkStyle: 'oak', leafHue: 108, sprigShape: "elliptic", flowerRatio: 0.25, flowerHue: 345 },
  'Hill cherry': { wp: {"shape":2,"gScale":13,"gScaleV":3,"levels":3,"ratio":0.015,"ratioPower":1.3,"flare":0.6,"baseSplits":-2,"baseSize":[0.15,0.02,0.02,0.02],"downAngle":[0,70,60,45],"downAngleV":[0,10,20,30],"rotate":[0,140,140,77],"rotateV":[0,0,0,0],"branches":[1,25,18,10],"length":[0.8,0.5,0.6,0],"lengthV":[0,0,0.1,0],"taper":[1,1,1,1],"segSplits":[0.5,0.3,0,0],"splitAngle":[40,40,0,0],"splitAngleV":[5,5,0,0],"curveRes":[10,5,8,0],"curve":[30,-20,-40,0],"curveBack":[-40,40,0,0],"curveV":[150,150,150,0],"bendV":[150,150,250,0],"branchDist":[0,0,0,0],"leafBlosNum":25,"tropism":[0,0,-1],"blossomRate":1,"blossomScale":0.1,"blossomShape":1,"pruneRatio":1,"pruneWidth":0.7,"pruneWidthPeak":0.5,"prunePowerLow":0.2,"prunePowerHigh":0.5}, leafStyle: 'flowering', barkStyle: 'cherry', leafHue: 110, sprigShape: "elliptic", flowerRatio: 0.45, flowerHue: 335 },
  'Sassafras': { wp: {"shape":2,"gScale":23,"gScaleV":7,"levels":4,"ratio":0.02,"ratioPower":1.3,"flare":0.5,"baseSplits":0,"baseSize":[0.2,0.02,0.02,0.02],"downAngle":[0,90,50,45],"downAngleV":[0,-10,10,10],"rotate":[0,140,140,140],"rotateV":[0,0,0,0],"branches":[1,20,20,30],"length":[1,0.4,0.7,0.4],"lengthV":[0,0,0,0],"taper":[1,1,1,1],"segSplits":[0,0,0,0],"splitAngle":[20,0,0,0],"splitAngleV":[5,0,0,0],"curveRes":[16,15,8,3],"curve":[0,-60,-40,0],"curveBack":[0,30,0,0],"curveV":[60,100,150,100],"leaves":15,"leafShape":0,"leafScale":0.25,"leafScaleX":0.7,"leafBend":0.3,"tropism":[0,0,0.5]}, leafStyle: 'maple', barkStyle: 'shagbark', leafHue: 95, sprigShape: "ovate" },
  'Silver birch': { wp: {"shape":3,"gScale":20,"gScaleV":5,"levels":3,"ratio":0.015,"ratioPower":1.5,"flare":0.5,"baseSplits":0,"baseSize":[0.3,0.1,0.02,0.02],"downAngle":[0,50,40,45],"downAngleV":[0,-20,10,10],"rotate":[0,140,140,140],"rotateV":[0,60,50,0],"branches":[1,30,60,0],"length":[1,0.3,0.4,0],"lengthV":[0,0.05,0.2,0],"taper":[1,1,1,1],"segSplits":[0,0.3,0,0],"splitAngle":[15,10,0,0],"splitAngleV":[0,0,0,0],"curveRes":[10,10,10,0],"curve":[0,0,-10,0],"curveBack":[0,0,0,0],"curveV":[50,150,200,0],"bendV":[0,100,0,0],"branchDist":[0,0,0,0],"leafBlosNum":65,"leafShape":3,"leafScale":0.15,"leafScaleX":1,"leafBend":0.2,"tropism":[0,0,-2]}, leafStyle: 'broadleaf', barkStyle: 'birch', leafHue: 92, sprigShape: "ovate" },
  'Lombardy poplar': { wp: {"shape":2,"gScale":25,"gScaleV":5,"levels":3,"ratio":0.015,"ratioPower":1.2,"flare":0.8,"baseSize":[0.01,0.1,0.02,0.02],"downAngle":[0,30,30,30],"downAngleV":[0,0,10,10],"rotate":[0,77,77,77],"rotateV":[0,15,15,15],"branches":[1,60,35,10],"length":[1,0.3,0.4,0],"lengthV":[0,0,0.1,0],"taper":[1,1,1,1],"curveRes":[1,3,3,1],"curve":[0,-20,-20,0],"curveBack":[0,0,0,0],"curveV":[0,0,40,0],"leaves":30,"leafShape":8,"leafScale":0.3,"leafScaleX":1,"leafBend":0.7,"tropism":[0,0,0.5]}, leafStyle: 'broadleaf', barkStyle: 'oak', leafHue: 96, sprigShape: "round" },
  'Weeping willow': { wp: {"shape":4,"gScale":15,"gScaleV":3,"levels":4,"ratio":0.03,"ratioPower":1.2,"flare":0.75,"baseSplits":2,"baseSize":[0.05,0.3,0.05,0.05],"downAngle":[0,40,30,20],"downAngleV":[0,10,10,10],"rotate":[0,-120,-120,140],"rotateV":[0,30,30,0],"branches":[1,17,25,75],"length":[1,0.35,2.0,0.1],"lengthV":[0,0.1,0,0],"taper":[1,1,1,1],"segSplits":[0.2,0.2,0.1,0],"splitAngle":[40,30,45,0],"splitAngleV":[5,10,20,0],"curveRes":[8,16,12,2],"curve":[0,40,0,0],"curveBack":[25,0,0,0],"curveV":[90,200,0,0],"bendV":[0,160,0,0],"branchDist":[0,0,0,0],"radiusMod":[1,1,0.1,1],"leafBlosNum":20,"leafShape":0,"leafScale":0.13,"leafScaleX":0.2,"leafBend":0,"tropism":[0,0,-3],"pruneRatio":1,"pruneWidth":0.4,"pruneWidthPeak":0.6,"prunePowerLow":0.001,"prunePowerHigh":0.5}, leafStyle: 'willow', barkStyle: 'oak', leafHue: 85, sprigShape: "lance" },
  'Weeping willow (paper original)': { wp: {"shape":3,"gScale":15,"gScaleV":5,"levels":4,"ratio":0.03,"ratioPower":2,"flare":0.75,"baseSplits":2,"baseSize":[0.05,0.3,0.05,0.05],"downAngle":[0,20,30,20],"downAngleV":[0,10,10,10],"rotate":[0,-120,-120,140],"rotateV":[0,30,30,0],"branches":[1,25,10,300],"length":[0.8,0.5,1.5,0.1],"lengthV":[0,0.1,0,0],"taper":[1,1,1,1],"segSplits":[0.1,0.2,0.2,0],"splitAngle":[3,30,45,0],"splitAngleV":[0,10,20,0],"curveRes":[8,16,12,1],"curve":[0,40,0,0],"curveBack":[20,80,0,0],"curveV":[120,90,0,0],"bendV":[0,0,0,0],"branchDist":[0,0,0,0],"radiusMod":[1,1,1,1],"leafBlosNum":15,"leafShape":0,"leafScale":0.12,"leafScaleX":0.2,"leafBend":0,"tropism":[0,0,-3],"pruneRatio":1,"pruneWidth":0.4,"pruneWidthPeak":0.6,"prunePowerLow":0.001,"prunePowerHigh":0.5}, leafStyle: 'willow', barkStyle: 'oak', leafHue: 82, sprigShape: "lance" },
  'Balsam fir': { wp: {"shape":0,"gScale":12,"gScaleV":2,"levels":3,"ratio":0.015,"ratioPower":1.7,"flare":0.2,"baseSplits":0,"baseSize":[0.05,0.02,0.02,0.02],"downAngle":[0,50,60,45],"downAngleV":[0,-45,20,30],"rotate":[0,140,-125,-90],"rotateV":[0,0,20,20],"branches":[1,100,75,10],"length":[1,0.5,0.25,0],"lengthV":[0.2,0,0.1,0],"taper":[1,1,1,1],"segSplits":[0,0,0,0],"splitAngle":[0,0,0,0],"splitAngleV":[0,0,0,0],"curveRes":[5,5,2,0],"curve":[0,-40,0,0],"curveBack":[0,0,0,0],"curveV":[20,10,40,0],"bendV":[0,10,0,0],"branchDist":[0,0,0,0],"leafBlosNum":100,"leafShape":2,"leafScale":0.13,"leafScaleX":0.5,"leafBend":0}, leafStyle: 'needle', barkStyle: 'pine', leafHue: 140, sprigShape: "needle" },
  'Douglas fir': { wp: {"shape":0,"gScale":40,"gScaleV":10,"levels":3,"ratio":0.015,"ratioPower":1.2,"flare":1.0,"baseSize":[0.2,0.1,0.02,0.02],"downAngle":[0,100,40,45],"downAngleV":[0,-40,10,10],"rotate":[0,140,140,140],"rotateV":[0,60,50,0],"branches":[1,250,30,0],"length":[1,0.13,0.4,0],"lengthV":[0,0,0.1,0],"taper":[1,1,1,1],"segSplits":[0,0.5,0,0],"splitAngle":[0,0,0,0],"splitAngleV":[0,0,0,0],"curveRes":[2,5,3,1],"curve":[0,-35,0,0],"curveBack":[0,0,0,0],"curveV":[0,90,150,0],"bendV":[0,50,0,0],"branchDist":[0,0,0,0],"leafBlosNum":100,"leafShape":2,"leafScale":0.15,"leafScaleX":0.3,"leafBend":0}, leafStyle: 'needle', barkStyle: 'redwood', leafHue: 138, sprigShape: "needle" },
  'European larch': { wp: {"shape":0,"gScale":15,"gScaleV":7,"levels":3,"ratio":0.015,"ratioPower":1.3,"flare":0.3,"baseSize":[0.25,0.02,0.02,0.02],"downAngle":[0,60,70,30],"downAngleV":[0,-50,30,15],"rotate":[0,70,70,120],"rotateV":[0,30,30,30],"branches":[1,60,50,0],"length":[1,0.25,0.3,0],"lengthV":[0,0,0.1,0],"taper":[1,1,1,1],"segSplits":[0,0,0.15,0],"splitAngle":[0,0,40,0],"splitAngleV":[0,0,10,0],"curveRes":[20,17,7,1],"curve":[0,20,0,0],"curveBack":[0,-100,0,0],"curveV":[60,120,0,0],"leafBlosNum":200,"leafShape":2,"leafScale":0.07,"leafScaleX":0.5,"leafBend":0.1,"tropism":[0,0,-3.0]}, leafStyle: 'needle', barkStyle: 'pine', leafHue: 118, sprigShape: "needle" },
  'Small pine': { wp: {"shape":0,"gScale":6,"gScaleV":0.5,"levels":2,"ratio":0.02,"ratioPower":1.3,"flare":0.3,"baseSize":[0.05,0.02,0.02,0.02],"downAngle":[0,30,30,0],"downAngleV":[0,-60,10,0],"rotate":[0,140,140,0],"rotateV":[0,30,20,0],"branches":[1,70,0,0],"length":[1,0.35,0,0],"lengthV":[0,0.05,0,0],"taper":[1,1,0,0],"segSplits":[0,2,0,0],"splitAngle":[0,-80,0,0],"splitAngleV":[0,-30,0,0],"curveRes":[5,6,0,0],"curve":[0,-20,0,0],"curveBack":[0,0,0,0],"curveV":[10,90,0,0],"bendV":[0,70,0,0],"branchDist":[0,3.5,0,0],"leafBlosNum":400,"leafShape":2,"leafScale":0.17,"leafScaleX":0.3,"leafBend":0,"tropism":[0,0,0]}, leafStyle: 'needle', barkStyle: 'pine', leafHue: 132, sprigShape: "needle" },
  'Palm': { wp: {"shape":3,"gScale":14,"gScaleV":3,"levels":2,"ratio":0.015,"ratioPower":2,"flare":0.3,"baseSize":[0.95,0.02,0,0],"downAngle":[0,60,50,0],"downAngleV":[0,-80,-75,0],"rotate":[0,120,-120,0],"rotateV":[0,60,20,0],"branches":[1,25,0,0],"length":[1,0.3,0,0],"lengthV":[0,0.02,0,0],"taper":[2.15,1,0,0],"segSplits":[0,0,0,0],"splitAngle":[0,0,0,0],"splitAngleV":[0,0,0,0],"curveRes":[12,9,0,0],"curve":[20,40,0,0],"curveBack":[-10,0,0,0],"curveV":[10,20,0,0],"bendV":[0,0,0,0],"branchDist":[0,0,0,0],"leafBlosNum":150,"leafShape":10,"leafScale":0.8,"leafScaleX":0.12,"leafBend":0,"tropism":[0,0,-3]}, leafStyle: 'palm', barkStyle: 'palm', leafHue: 105, sprigShape: null },
  'Fan palm': { wp: {"shape":3,"gScale":5,"gScaleV":2,"levels":2,"ratio":0.04,"ratioPower":1.3,"flare":0,"baseSize":[0.8,0,0,0],"downAngle":[0,20,-10,0],"downAngleV":[0,-60,10,0],"rotate":[0,160,260,0],"rotateV":[0,40,5,0],"branches":[1,50,0,0],"length":[1,0.25,0,0],"lengthV":[0,0.05,0,0],"taper":[2.1,1.4,0,0],"segSplits":[0,0,0,0],"splitAngle":[0,0,0,0],"splitAngleV":[0,0,0,0],"curveRes":[6,9,0,0],"curve":[10,50,0,0],"curveBack":[0,-5,0,0],"curveV":[40,30,0,0],"bendV":[0,0,0,0],"branchDist":[0,0,0,0],"leafBlosNum":-90,"leafShape":10,"leafScale":0.8,"leafScaleX":0.05,"leafBend":0,"tropism":[0,0,-1]}, leafStyle: 'palm', barkStyle: 'palm', leafHue: 100, sprigShape: null },
  'Bamboo': { wp: {"shape":7,"gScale":10,"gScaleV":2,"levels":2,"ratio":0.005,"ratioPower":1,"flare":0,"baseSize":[0.4,0.4,0,0],"downAngle":[0,30,30,30],"downAngleV":[0,10,10,10],"rotate":[0,77,77,77],"rotateV":[0,30,0,0],"branches":[50,25,0,10],"length":[1,0.2,0,0],"lengthV":[0,0.05,0,0],"taper":[1,1,1,1],"segSplits":[0,0,0,0],"splitAngle":[0,0,0,0],"splitAngleV":[0,0,0,0],"curveRes":[10,5,0,1],"curve":[50,30,0,0],"curveBack":[0,0,0,0],"curveV":[70,0,0,0],"leaves":20,"leafShape":0,"leafScale":0.3,"leafScaleX":0.3,"leafBend":0.1,"tropism":[0,0,0]}, leafStyle: 'willow', barkStyle: 'smooth', leafHue: 95, sprigShape: "lance", barkHue: 48 },
  'Sphere topiary': { wp: {"shape":3,"gScale":6,"gScaleV":0,"levels":3,"ratio":0.025,"ratioPower":1.5,"flare":0.6,"baseSplits":0,"baseSize":[0.5,0.02,0.02,0.02],"downAngle":[0,70,45,45],"downAngleV":[0,20,10,10],"rotate":[0,100,140,77],"rotateV":[0,0,0,0],"branches":[1,70,75,10],"length":[1,1,1,0],"lengthV":[0,0,0,0],"taper":[2,1,1,1],"segSplits":[0,0,0,0],"splitAngle":[40,0,0,0],"splitAngleV":[5,0,0,0],"curveRes":[5,5,3,1],"curve":[0,0,0,0],"curveBack":[0,0,0,0],"curveV":[-40,75,75,0],"bendV":[0,50,0,0],"branchDist":[0,0,0,0],"leafBlosNum":25,"leafShape":0,"leafScale":0.17,"leafScaleX":1,"leafBend":0.3,"tropism":[0,0,0],"pruneRatio":1,"pruneWidth":0.3,"pruneWidthPeak":0.5,"prunePowerLow":0.5,"prunePowerHigh":0.5}, leafStyle: 'small', barkStyle: 'smooth', leafHue: 118, sprigShape: "round" },
};

return { WP_SPECIES }; })();
__M['core/procleaf.js']=(()=>{
// Procedural leaves (v19), after Modular Tree's leaf generator (GPL — re-implemented from the published methods, no
// code copied): the outline is a superformula (Gielis 2003) bent into a leaf — `m` folds, n1–n3 roundness, a pointed
// tip and an optional heart-shaped base — then the margin is cut: serrate (forward-leaning saw teeth), dentate
// (straight teeth), crenate (rounded scallops), doubly serrate, or lobed (deep rounded lobes). Veins are grown inside
// the outline by 2D space colonisation (Runions et al. 2005, "Modeling and visualization of leaf venation patterns"):
// auxin points scattered over the blade attract the vein tips; thickness follows the pipe model, so the midrib is
// thickest. `curl` is painted (the tip rolls toward the viewer: shading only, cards stay flat for the engine).
// Output is pure data in leaf space: base (petiole) at (0, 0), tip at (0, −1), width ≈ ±aspect/2. Cached per spec.
const { makeRng } = __M['core/rng.js'];

const LEAF_SHAPES = {
  ovate: { m: 2, n1: 2.2, n2: 2, n3: 2, aspect: 0.55, tip: 0.5, base: 0, margin: 'entire', veins: 0.6 },
  elliptic: { m: 2, n1: 2.6, n2: 2, n3: 2, aspect: 0.42, tip: 0.35, base: 0, margin: 'entire', veins: 0.6 },
  oak: { m: 2, n1: 2, n2: 2, n3: 2, aspect: 0.55, tip: 0.1, base: 0.1, margin: 'lobed', lobes: 9, lobeDepth: 0.42, veins: 0.7 },
  beech: { m: 2, n1: 2.4, n2: 2, n3: 2, aspect: 0.55, tip: 0.55, base: 0, margin: 'serrate', teeth: 14, toothDepth: 0.025, veins: 0.9 },
  birch: { m: 2, n1: 1.8, n2: 2, n3: 2, aspect: 0.7, tip: 0.85, base: 0, margin: 'doubly', teeth: 22, toothDepth: 0.05, veins: 0.75 },
  linden: { m: 2, n1: 1.7, n2: 2, n3: 2, aspect: 0.85, tip: 0.6, base: 0.45, margin: 'serrate', teeth: 30, toothDepth: 0.04, veins: 0.7 },
  aspen: { m: 2, n1: 1.6, n2: 2, n3: 2, aspect: 0.95, tip: 0.3, base: 0.05, margin: 'crenate', teeth: 18, toothDepth: 0.06, veins: 0.6 },
  poplar: { m: 2, n1: 1.4, n2: 1.6, n3: 2, aspect: 0.9, tip: 0.85, base: 0, margin: 'crenate', teeth: 26, toothDepth: 0.035, veins: 0.6 },
  cherry: { m: 2, n1: 2.4, n2: 2, n3: 2, aspect: 0.45, tip: 0.8, base: 0, margin: 'serrate', teeth: 34, toothDepth: 0.03, veins: 0.7 },
  chestnut: { m: 2, n1: 2.8, n2: 2, n3: 2, aspect: 0.3, tip: 0.8, base: 0, margin: 'serrate', teeth: 26, toothDepth: 0.07, veins: 1 },
  elm: { m: 2, n1: 2.1, n2: 2, n3: 2, aspect: 0.55, tip: 0.65, base: 0.15, margin: 'doubly', teeth: 30, toothDepth: 0.05, veins: 1 },
  holly: { m: 2, n1: 2.4, n2: 2, n3: 2, aspect: 0.55, tip: 0.6, base: 0, margin: 'spiny', teeth: 7, toothDepth: 0.09, veins: 0.4, curl: 0.3 },
  sassafras: { m: 3, n1: 1.6, n2: 2.4, n3: 2.4, aspect: 0.85, tip: 0.2, base: 0, margin: 'lobed', lobes: 3, lobeDepth: 0.55, veins: 0.6 },
  willow: { m: 2, n1: 3, n2: 2, n3: 2, aspect: 0.16, tip: 0.9, base: 0, margin: 'serrate', teeth: 40, toothDepth: 0.01, veins: 0.3 },
  tupelo: { m: 2, n1: 2.8, n2: 2, n3: 2, aspect: 0.5, tip: 0.35, base: 0, margin: 'entire', veins: 0.6, curl: 0.15 },
};

const superformula = (t, m, n1, n2, n3) => { const a = Math.abs(Math.cos((m * t) / 4)), b = Math.abs(Math.sin((m * t) / 4)); return Math.pow(Math.pow(a, n2) + Math.pow(b, n3), -1 / n1); };
const cache = new Map();
function procLeaf(spec = LEAF_SHAPES.ovate, seed = 1) {
  const key = JSON.stringify(spec) + '|' + seed;
  if (cache.has(key)) return cache.get(key);
  const S = { m: 2, n1: 2, n2: 2, n3: 2, aspect: 0.55, tip: 0.5, base: 0, margin: 'entire', teeth: 16, toothDepth: 0.04, lobes: 0, lobeDepth: 0, veins: 0.6, curl: 0, ...spec };
  const rng = makeRng(seed * 7 + 1), N = 220, raw = [];
  // outline in polar form around the blade's centre; t = 0 at the tip, π at the base
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    let r = superformula(t, S.m, S.n1, S.n2, S.n3);
    const u = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / Math.PI; // 0 tip … 1 base
    if (S.lobes > 0 && S.margin === 'lobed') { const ph = Math.abs(Math.cos((S.lobes * Math.PI * u) / 2 + 0.2)); r *= 1 - S.lobeDepth * (1 - ph) * Math.sin(Math.PI * Math.min(1, u * 1.15)); }
    raw.push([Math.sin(t) * r, -Math.cos(t) * r, u, t]);
  }
  // normalise: base at y = 0, tip at y = −1, width to aspect
  let mnY = Infinity, mxY = -Infinity, mxX = 0;
  for (const q of raw) { mnY = Math.min(mnY, q[1]); mxY = Math.max(mxY, q[1]); mxX = Math.max(mxX, Math.abs(q[0])); }
  const H = mxY - mnY;
  let pts = raw.map(([x, y, u, t]) => {
    let yy = (y - mxY) / H, xx = (x / mxX) * S.aspect * 0.5; // yy: 0 base … −1 tip
    const f = -yy; // 0 base … 1 tip
    xx *= 1 - S.tip * Math.pow(Math.max(0, f - 0.45) / 0.55, 1.3) * 0.85; // acuminate tip
    if (S.base > 0 && f < 0.3) yy -= S.base * 0.22 * Math.pow(Math.max(0, 1 - Math.abs(xx) / (S.aspect * 0.5)), 3); // heart notch: the middle of the base pulled up into the blade
    return [xx, yy, u, t];
  });
  // margin teeth along the arc length (not near the petiole)
  if (['serrate', 'dentate', 'crenate', 'doubly', 'spiny'].includes(S.margin)) {
    let L = 0; const acc = [0]; for (let i = 1; i <= pts.length; i++) { L += Math.hypot(pts[i % N][0] - pts[i - 1][0], pts[i % N][1] - pts[i - 1][1]); acc.push(L); }
    pts = pts.map((q, i) => {
      const s = (acc[i] / L) * S.teeth * 2 % 1, side = q[0] >= 0 ? 1 : -1, f = -q[1];
      let k;
      if (S.margin === 'serrate') k = side > 0 ? s : 1 - s; // saw teeth leaning to the tip
      else if (S.margin === 'dentate') k = 1 - Math.abs(2 * s - 1);
      else if (S.margin === 'crenate') k = Math.sin(Math.PI * s);
      else if (S.margin === 'doubly') { const s2 = (s * 3) % 1; k = 0.65 * (side > 0 ? s : 1 - s) + 0.35 * (side > 0 ? s2 : 1 - s2); }
      else k = Math.pow(1 - Math.abs(2 * s - 1), 3) * 1.2; // spiny: sharp points
      const amt = S.toothDepth * k * Math.min(1, f * 6) * Math.min(1, (1 - f) * 12);
      const n = Math.hypot(q[0], q[1] + 0.5) || 1;
      return [q[0] + (q[0] / n) * amt, q[1] + ((q[1] + 0.5) / n) * amt, q[2], q[3]];
    });
  }
  const outline = pts.map((q) => [q[0], q[1]]);
  // veins: space colonisation inside the outline
  const inside = (x, y) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [xi, yi] = outline[i], [xj, yj] = outline[j]; if (((yi > y) !== (yj > y)) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const aux = [], nA = Math.round(60 + 220 * S.veins);
  for (let t = 0; aux.length < nA && t < nA * 20; t++) { const x = (rng() - 0.5) * S.aspect * 1.2, y = -rng(); if (inside(x, y)) aux.push([x, y]); }
  const nodes = [{ x: 0, y: 0.02, p: -1 }]; for (let i = 1; i <= 6; i++) nodes.push({ x: 0, y: -i * 0.1, p: i - 1 }); // midrib seed
  const step = 0.035, kill = 0.05, alive = aux.map(() => true);
  for (let it = 0; it < 60; it++) {
    const pull = new Map();
    aux.forEach((a, k) => { if (!alive[k]) return; let b = -1, bd = 0.35; nodes.forEach((n, i) => { const d = Math.hypot(a[0] - n.x, a[1] - n.y); if (d < bd) { bd = d; b = i; } }); if (b < 0) return; const v = pull.get(b) || [0, 0]; v[0] += (a[0] - nodes[b].x) / bd; v[1] += (a[1] - nodes[b].y) / bd; pull.set(b, v); });
    if (!pull.size) break;
    for (const [i, v] of pull) { const l = Math.hypot(v[0], v[1]) || 1; nodes.push({ x: nodes[i].x + (v[0] / l) * step, y: nodes[i].y + (v[1] / l) * step, p: i }); }
    aux.forEach((a, k) => { if (alive[k] && nodes.some((n) => Math.hypot(a[0] - n.x, a[1] - n.y) < kill)) alive[k] = false; });
  }
  // pipe-model widths (leaf count below each node)
  const w = new Float32Array(nodes.length).fill(1); for (let i = nodes.length - 1; i > 0; i--) w[nodes[i].p] += w[i];
  const veins = []; for (let i = 1; i < nodes.length; i++) { const n = nodes[i], q = nodes[n.p]; veins.push([q.x, q.y, n.x, n.y, Math.pow(w[i] / nodes.length, 0.45)]); }
  const out = { outline, veins, aspect: S.aspect, curl: S.curl };
  cache.set(key, out);
  return out;
}

return { LEAF_SHAPES, procLeaf }; })();
__M['core/limbweld.js']=(()=>{
// Limb joints built as one surface (v19.11). After the technique in Modular Tree's ManifoldMesher (m_tree, GPL-3 —
// re-implemented from the method, no code taken): instead of a limb tube poking into its parent, the parent tube
// leaves out the block of quads the limb covers, the edge of that hole becomes the limb's first loop, and a band of
// triangles joins it to the limb's own first ring. Nothing is cut or intersected, so the result is closed by
// construction. A light smoothing pass across the band then rounds the joint into a fillet.
//
// Per limb, at build time only:
//   planLimb   — where the limb leaves the parent's surface (12 lines along the limb's skin, marched out of the
//                parent), giving the footprint's span along the parent and the rings the parent needs there
//   insertRings— adds those rings to the parent before it is meshed (snapping to rings it already has)
//   tryWeld    — after the parent is meshed: picks the quads (rows = the new rings, columns = the footprint's
//                angles), checks the hole's edge winds once around the limb and lies behind the limb's first ring,
//                and trims the limb to start just outside the parent. Any failed check keeps the old overlap+collar.
//   bridgeWeld — hole edge → fillet row (a Bézier knee per limb side) → ring 0; trunk UVs up to the knee, limb
//                UVs after it, so the one texture seam sits on the knee
//   smoothWelds— light smoothing across the joint's layers, along the normal only (parent vertices only rise), then
//                normals recomputed from faces around the joints
const { v3 } = __M['core/rng.js'];

const TAU = Math.PI * 2;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// rotation-minimising frames, exactly as tubeMesh builds its rings (ring vertex j sits at angle TAU*j/segs from N
// toward B = T × N)
function tubeFrames(pts) {
  const n = pts.length, T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    T.push(v3.norm(v3.sub(b, a)));
  }
  let Nc = v3.perp(T[0]);
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const ax = v3.cross(T[i - 1], T[i]);
      const l = v3.len(ax);
      if (l > 1e-6) Nc = v3.rot(Nc, v3.mul(ax, 1 / l), Math.atan2(l, v3.dot(T[i - 1], T[i])));
      Nc = v3.norm(v3.sub(Nc, v3.mul(T[i], v3.dot(Nc, T[i]))));
    }
    N.push(Nc); B.push(v3.cross(T[i], Nc));
  }
  return { T, N, B };
}

const arcLen = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + v3.dist(pts[i - 1], pts[i])); return S; };

// closest point to X on polyline segments ia..ib-1 → { i, f, d, Q, s }
function nearestSeg(pts, S, X, ia = 0, ib = pts.length - 1) {
  let best = null;
  for (let i = Math.max(0, ia); i < Math.min(pts.length - 1, ib); i++) {
    const A = pts[i], AB = v3.sub(pts[i + 1], A), L2 = v3.dot(AB, AB);
    const f = L2 > 1e-12 ? Math.max(0, Math.min(1, v3.dot(v3.sub(X, A), AB) / L2)) : 0;
    const Q = v3.add(A, v3.mul(AB, f)), d = v3.dist(X, Q);
    if (!best || d < best.d) best = { i, f, d, Q, s: S[i] + f * Math.sqrt(L2) };
  }
  return best;
}
// point at arc length t (clamped to the ends)
function atArc(pts, S, t) {
  let i = 0;
  while (i < pts.length - 2 && S[i + 1] < t) i++;
  const L = S[i + 1] - S[i], f = L > 1e-9 ? Math.max(0, Math.min(1, (t - S[i]) / L)) : 0;
  return { i, f, P: v3.lerp(pts[i], pts[i + 1], f) };
}
// angle of X around the tube at a segment hit, in the tube's own ring frame
function frameAngle(F, h, X) {
  const N = v3.lerp(F.N[h.i], F.N[h.i + 1], h.f), B = v3.lerp(F.B[h.i], F.B[h.i + 1], h.f), q = v3.sub(X, h.Q);
  return Math.atan2(v3.dot(q, B), v3.dot(q, N));
}

/**
 * par = { pts, rad, S, F, shape(y, a) | null, segs } — the parent before its joint rings are added.
 * wb  = { pts, rad } — the limb's centreline from the parent node, without a collar.
 * → plan { rc, Rp, cross[{X, s, t}], tMax, wantLo, wantHi } or null (thin twig, fork, too shallow, near an end…)
 */
function planLimb(par, wb) {
  if (!wb || wb.pts.length < 2) return null;
  const PP = par.pts, PS = par.S, PR = par.rad, nP = PP.length;
  if (nP < 2) return null;
  const ks = arcLen(wb.pts), total = ks[ks.length - 1];
  const h0 = nearestSeg(PP, PS, wb.pts[0]);
  if (!h0) return null;
  const Rp = PR[h0.i] + (PR[h0.i + 1] - PR[h0.i]) * h0.f;
  const rAt = (t) => { const a = atArc(wb.pts, ks, t); return wb.rad[a.i] + (wb.rad[a.i + 1] - wb.rad[a.i]) * a.f; };
  const rc = rAt(Math.min(total, Rp));
  // forks (limb nearly as thick as the parent) and twigs much thinner than one parent quad keep the overlap
  if (rc > 0.8 * Rp || rc < (par.minR ?? 0) || 2 * rc < (0.5 * TAU * Rp) / par.segs) return null;
  const d0 = v3.norm(v3.sub(atArc(wb.pts, ks, Math.min(total, Rp + 2 * rc)).P, wb.pts[0]));
  const Tp = v3.norm(v3.sub(PP[h0.i + 1], PP[h0.i]));
  const ct = v3.dot(d0, Tp), st = Math.sqrt(Math.max(0, 1 - ct * ct));
  if (st < 0.26) return null; // within ~15° of the parent: runs along inside it
  const tLim = Math.min(total - 1.5 * rc, (1.8 * Rp) / st + 3 * rc);
  if (tLim <= Rp * 0.5) return null;
  const Wd = tLim + 2.5 * Rp;
  let ia = h0.i, ib = h0.i + 1;
  while (ia > 0 && PS[ia] > h0.s - Wd) ia--;
  while (ib < nP - 1 && PS[ib] < h0.s + Wd) ib++;
  const probe = (X) => {
    const h = nearestSeg(PP, PS, X, ia, ib);
    let R = PR[h.i] + (PR[h.i + 1] - PR[h.i]) * h.f;
    if (par.shape) R *= par.shape(h.Q[1], frameAngle(par.F, h, X));
    return { inside: h.d < R, h };
  };
  const Nc = v3.perp(d0), Bc = v3.cross(d0, Nc), K = 12, step = Math.min(rc, Rp) / 3, cross = [];
  for (let k = 0; k < K; k++) {
    const b = (TAU * k) / K, off = v3.add(v3.mul(Nc, rc * Math.cos(b)), v3.mul(Bc, rc * Math.sin(b)));
    const X = (t) => v3.add(atArc(wb.pts, ks, t).P, off);
    if (!probe(X(0)).inside) return null;
    let prev = 0, hit = null;
    for (let t = step; t <= tLim + 1e-9; t += step) {
      if (!probe(X(t)).inside) {
        let lo = prev, hi = t;
        for (let q = 0; q < 7; q++) { const m = (lo + hi) / 2; if (probe(X(m)).inside) lo = m; else hi = m; }
        const P = X(hi); hit = { X: P, s: probe(P).h.s, t: hi };
        break;
      }
      prev = t;
    }
    if (!hit) return null;
    cross.push(hit);
  }
  let sMin = Infinity, sMax = -Infinity, tMax = 0;
  for (const c of cross) { sMin = Math.min(sMin, c.s); sMax = Math.max(sMax, c.s); tMax = Math.max(tMax, c.t); }
  // margins: a broad flare under the limb, a tight crotch above it (the side the limb leans toward)
  const up = ct > 0, mHi = (up ? 0.25 : 0.5) * rc, mLo = (up ? 0.5 : 0.25) * rc;
  const sEnd = PS[nP - 1], lastL = sEnd - PS[nP - 2];
  // how far a joint may reach for a ring the parent already has (saves adding one): wider where rings are sparse
  const segAt = (x) => { let i = 0; while (i < nP - 2 && PS[i + 1] < x) i++; return PS[i + 1] - PS[i]; };
  const xLo = Math.min(3 * rc, Math.max(1.2 * rc, 0.75 * segAt(sMin))), xHi = Math.min(3 * rc, Math.max(1.2 * rc, 0.75 * segAt(sMax)));
  if (sMin - mLo - xLo <= PS[0] + 1e-3 || sMax + mHi + xHi >= sEnd - 0.3 * lastL) return null;
  return {
    rc, Rp, cross, tMax,
    wantLo: { pref: sMin - mLo, lo: sMin - mLo - xLo, hi: sMin - 0.15 * rc },
    wantHi: { pref: sMax + mHi, lo: sMax + 0.1 * rc, hi: sMax + mHi + xHi },
  };
}

// how close a new ring may come to ring i: tubeMesh tilts a ring at a bend (central-difference tangent), so a new
// ring nearer than ~ r·tan(bend) would cross it and fold the surface
const foldGap = (pts, rad, i) => {
  if (i <= 0 || i >= pts.length - 1) return 1e-3;
  const c = v3.dot(v3.norm(v3.sub(pts[i], pts[i - 1])), v3.norm(v3.sub(pts[i + 1], pts[i])));
  return rad[i] * Math.tan(Math.min(1.2, Math.acos(Math.max(-1, Math.min(1, c))))) * 1.2 + 1e-3;
};

// add rings at the wanted arc lengths: reuse a ring already inside a want's interval (or one another want added);
// otherwise insert at the point of the interval nearest the preferred spot that keeps clear of bends; failing that,
// snap to the nearest ring within one interval-width. → { pts, rad, attr, rings: [{ s, ring }] } in the wants' order
// (ring −1: no usable ring)
function insertRings(pts, rad, attr, wants) {
  const S = arcLen(pts), cuts = [], res = new Array(wants.length), gap = S.map((_, i) => foldGap(pts, rad, i));
  const order = wants.map((_, k) => k).sort((a, b) => wants[a].pref - wants[b].pref);
  for (const k of order) {
    const w = wants[k];
    let best = -1, bd = Infinity;
    for (let i = 0; i < S.length; i++) if (S[i] >= w.lo && S[i] <= w.hi && Math.abs(S[i] - w.pref) < bd) { bd = Math.abs(S[i] - w.pref); best = i; }
    if (best >= 0) { res[k] = { s: S[best] }; continue; }
    let c = cuts.find((x) => x >= w.lo && x <= w.hi);
    if (c === undefined) {
      // allowed = [lo, hi] minus each ring's fold gap: try pref, then the edges of the blocked spans
      const ok = (x) => x >= w.lo && x <= w.hi && x > S[0] && x < S[S.length - 1] && S.every((s, i) => Math.abs(x - s) > gap[i]);
      const cand = [w.pref, w.lo, w.hi];
      for (let i = 0; i < S.length; i++) cand.push(S[i] - gap[i] - 1e-4, S[i] + gap[i] + 1e-4);
      let bx, bdd = Infinity;
      for (const x of cand) if (ok(x) && Math.abs(x - w.pref) < bdd) { bdd = Math.abs(x - w.pref); bx = x; }
      if (bx !== undefined) { c = bx; cuts.push(c); }
      else { // no clear spot: use the nearest ring if it is not far outside the interval
        const span = w.hi - w.lo;
        let bi = -1, bdist = Infinity;
        for (let i = 0; i < S.length; i++) { const d = S[i] < w.lo ? w.lo - S[i] : S[i] > w.hi ? S[i] - w.hi : 0; if (d < bdist) { bdist = d; bi = i; } }
        res[k] = bdist <= span ? { s: S[bi] } : { s: NaN };
        continue;
      }
    }
    res[k] = { s: c };
  }
  cuts.sort((a, b) => a - b);
  const P2 = [pts[0]], R2 = [rad[0]], A2 = [attr[0]];
  let ci = 0;
  for (let i = 1; i < pts.length; i++) {
    while (ci < cuts.length && cuts[ci] < S[i]) {
      const L = S[i] - S[i - 1], f = L > 1e-9 ? (cuts[ci] - S[i - 1]) / L : 0;
      if (f > 0 && f < 1) { P2.push(v3.lerp(pts[i - 1], pts[i], f)); R2.push(rad[i - 1] + (rad[i] - rad[i - 1]) * f); A2.push(attr[i - 1]); }
      ci++;
    }
    P2.push(pts[i]); R2.push(rad[i]); A2.push(attr[i]);
  }
  const S2 = arcLen(P2);
  for (const r of res) {
    if (!Number.isFinite(r.s)) { r.ring = -1; continue; }
    let bi = 0;
    for (let i = 1; i < S2.length; i++) if (Math.abs(S2[i] - r.s) < Math.abs(S2[bi] - r.s)) bi = i;
    r.ring = bi;
  }
  return { pts: P2, rad: R2, attr: A2, rings: res };
}

// the limb from arc length t0 on, with two short extra rings (so the fillet has close neighbours to bend over)
function trimFrom(wb, ks, t0, rc) {
  const tEnd = ks[ks.length - 1], ts = [t0], gap = ks.map((_, i) => foldGap(wb.pts, wb.rad, i));
  const clear = (t) => ks.every((s, i) => i === 0 || i === ks.length - 1 || Math.abs(t - s) > gap[i]);
  const nextOrig = (t) => ks.find((s) => s > t + 1e-6);
  { const t = t0 + 0.6 * rc, nx = nextOrig(t0); if (nx !== undefined && t < nx - 0.25 * rc && t < tEnd - 0.5 * rc && clear(t)) ts.push(t); }
  const pts = [], rad = [], attr = [];
  for (const t of ts) { const a = atArc(wb.pts, ks, t); pts.push(a.P); rad.push(wb.rad[a.i] + (wb.rad[a.i + 1] - wb.rad[a.i]) * a.f); attr.push(wb.attr[a.i]); }
  let tl = ts[ts.length - 1];
  for (let i = 0; i < ks.length; i++) {
    const last = i === ks.length - 1;
    if ((ks[i] > tl + Math.max(0.15 * rc, gap[i]) && !last) || (last && ks[i] > tl + 1e-4)) { pts.push(wb.pts[i]); rad.push(wb.rad[i]); attr.push(wb.attr[i]); tl = ks[i]; }
  }
  return { pts, rad, attr };
}

/**
 * P  = parent record { pts, S, F, segs, row, v0, idx0, n, claimed }, after it was meshed (PA = bark positions).
 * pl = plan with ringLo / ringHi (ring indices after insertRings); wb = the limb without a collar.
 * → { kid: {pts, rad, attr}, loop: [{v, a}], c0, T0, N0, B0, rc, dead: [index offsets] } or null
 */
function tryWeld(P, pl, wb, PA, segsC) {
  const { segs, row, v0 } = P, D = TAU / segs;
  if (pl.ringLo < 0 || pl.ringHi < 0) return null;
  const i0 = Math.min(pl.ringLo, pl.ringHi), i1 = Math.max(pl.ringLo, pl.ringHi);
  if (i1 - i0 < 1 || i1 > P.n - 1) return null;
  // footprint angles in the parent's final ring frames
  const ang = pl.cross.map((c) => frameAngle(P.F, nearestSeg(P.pts, P.S, c.X, i0 - 1, i1 + 1), c.X));
  let sx = 0, sy = 0;
  for (const a of ang) { sx += Math.cos(a); sy += Math.sin(a); }
  const aE = Math.atan2(sy, sx);
  let lo = Infinity, hi = -Infinity;
  for (const a of ang) { const r = wrapA(a - aE); lo = Math.min(lo, r); hi = Math.max(hi, r); }
  const mu = (0.3 * pl.rc) / pl.Rp;
  const j0 = Math.floor((aE + lo - mu) / D), j1 = Math.ceil((aE + hi + mu) / D), k = j1 - j0;
  if (k < 1 || k > segs - 2 || k * D > 2.7) return null;
  const md = (j) => ((j % segs) + segs) % segs;
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) if (P.claimed[i * segs + md(j)]) return null;
  const vid = (i, j) => v0 + i * row + md(j);
  const loop = [], col = []; // col: the vertex's column unwrapped around the hole (for seam-free parent UVs)
  for (let j = j0; j <= j1; j++) { loop.push(vid(i0, j)); col.push(j); }
  for (let i = i0 + 1; i <= i1; i++) { loop.push(vid(i, j1)); col.push(j1); }
  for (let j = j1 - 1; j >= j0; j--) { loop.push(vid(i1, j)); col.push(j); }
  for (let i = i1 - 1; i > i0; i--) { loop.push(vid(i, j0)); col.push(j0); }
  const LP = loop.map((v) => [PA[v * 3], PA[v * 3 + 1], PA[v * 3 + 2]]);
  // the limb's own tube starts past its last exit from the parent and past every vertex of the hole's edge
  const ks = arcLen(wb.pts), rc = pl.rc;
  let t0 = pl.tMax + 0.4 * rc;
  for (const q of LP) t0 = Math.max(t0, nearestSeg(wb.pts, ks, q).s + 0.3 * rc);
  if (t0 > pl.tMax + 2.5 * rc || t0 > ks[ks.length - 1] - 1.5 * rc) return null;
  const kid = trimFrom(wb, ks, t0, rc);
  if (kid.pts.length < 2) return null;
  const c0 = kid.pts[0], T0 = v3.norm(v3.sub(kid.pts[1], c0)), N0 = v3.perp(T0), B0 = v3.cross(T0, N0);
  // the edge must wind once around the limb, strictly in order, all of it behind ring 0 and outside the limb
  const psi = [];
  for (const q of LP) {
    const d = v3.sub(q, c0), ax = v3.dot(d, T0);
    if (ax > -0.05 * rc) return null;
    const pr = v3.sub(d, v3.mul(T0, ax));
    if (v3.len(pr) < 0.6 * kid.rad[0]) return null;
    psi.push(Math.atan2(v3.dot(pr, B0), v3.dot(pr, N0)));
  }
  let tot = 0;
  const steps = psi.map((a, q) => { const s = wrapA(psi[(q + 1) % psi.length] - a); tot += s; return s; });
  if (Math.abs(Math.abs(tot) - TAU) > 0.01) return null;
  const dir = Math.sign(tot);
  for (const s of steps) if (s * dir <= 1e-4) return null;
  let L = loop.map((v, q) => ({ v, j: col[q], a: (psi[q] + TAU) % TAU }));
  if (dir < 0) L.reverse();
  let s0 = 0;
  for (let q = 1; q < L.length; q++) if (L[q].a < L[s0].a) s0 = q;
  L = [...L.slice(s0), ...L.slice(0, s0)];
  for (let q = 1; q < L.length; q++) while (L[q].a <= L[q - 1].a) L[q].a += TAU;
  // fillet row: for each edge vertex, a quadratic Bézier from it (on the parent) through the point where the limb's
  // skin at that angle leaves the parent, to ring 0 — tangent to the parent at one end and to the limb at the other.
  // Its point at ½ (the knee) is kept on or outside the parent, ahead of its edge vertex along the limb and behind
  // ring 0, so the edge → row quads never fold.
  const R0 = kid.rad[0], rAt = (t) => { const a = atArc(wb.pts, ks, t); return wb.rad[a.i] + (wb.rad[a.i + 1] - wb.rad[a.i]) * a.f; };
  const probe = (X) => {
    const h = nearestSeg(P.pts, P.S, X, i0 - 2, i1 + 2);
    let R = P.rad[h.i] + (P.rad[h.i + 1] - P.rad[h.i]) * h.f;
    if (P.shape) R *= P.shape(h.Q[1], frameAngle(P.F, h, X));
    return { inside: h.d < R, h, R };
  };
  for (const e of L) {
    const dir = v3.add(v3.mul(N0, Math.cos(e.a)), v3.mul(B0, Math.sin(e.a)));
    const E = [PA[e.v * 3], PA[e.v * 3 + 1], PA[e.v * 3 + 2]], Q = v3.add(c0, v3.mul(dir, R0));
    const X = (t) => v3.add(atArc(wb.pts, ks, t).P, v3.mul(dir, rAt(t)));
    let F = null;
    if (probe(X(0)).inside) {
      let prev = 0;
      for (let t = rc / 4; t <= t0 + 1e-9; t += rc / 4) {
        if (!probe(X(t)).inside) { let lo = prev, hi = t; for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; if (probe(X(m)).inside) lo = m; else hi = m; } F = X(hi); break; }
        prev = t;
      }
    }
    if (!F) F = v3.lerp(E, Q, 0.5);
    let A = v3.add(v3.add(v3.mul(E, 0.16), v3.mul(F, 0.48)), v3.mul(Q, 0.36)); // Bézier at 0.6: rounder row
    const pr = probe(A);
    if (pr.inside) A = v3.add(pr.h.Q, v3.mul(v3.norm(v3.sub(A, pr.h.Q)), pr.R + 0.03 * rc));
    const eAx = v3.dot(v3.sub(E, c0), T0), lo = Math.min(eAx + 0.12 * rc, -0.1 * rc), ax = v3.dot(v3.sub(A, c0), T0);
    if (ax < lo) A = v3.add(A, v3.mul(T0, lo - ax));
    else if (ax > -0.08 * rc) A = v3.sub(A, v3.mul(T0, ax + 0.08 * rc));
    e.A = A;
  }
  { // the row must wind once around the limb, in order; keep its actual angles for zipping to ring 0
    let tot2 = 0;
    const ang2 = L.map((e) => { const d = v3.sub(e.A, c0), pr = v3.sub(d, v3.mul(T0, v3.dot(d, T0))); return Math.atan2(v3.dot(pr, B0), v3.dot(pr, N0)); });
    for (let q = 0; q < ang2.length; q++) { const st = wrapA(ang2[(q + 1) % ang2.length] - ang2[q]); if (st <= 1e-4) return null; tot2 += st; }
    if (Math.abs(tot2 - TAU) > 0.01) return null;
    L.forEach((e, q) => { e.ap = e.a + wrapA(ang2[q] - e.a); });
    for (let q = 1; q < L.length; q++) if (L[q].ap <= L[q - 1].ap) return null;
  }
  // plan the row → ring 0 zip: shorter diagonal by angle, but every triangle must face away from the limb's axis (the knee row can
  // bulge out where the hole's edge runs radially); take the other step when one would face in, give up if both do
  const zip = [];
  {
    const M = L.length, Ar = L.map((e) => e.A), Aa = L.map((e) => e.ap);
    Ar.push(L[0].A); Aa.push(L[0].ap + TAU);
    const Qp = (j) => { const a = (TAU * j) / segsC; return v3.add(c0, v3.mul(v3.add(v3.mul(N0, Math.cos(a)), v3.mul(B0, Math.sin(a))), R0)); };
    const faces = (a, b, c) => { const n = v3.cross(v3.sub(b, a), v3.sub(c, a)), m = v3.mul(v3.add(v3.add(a, b), c), 1 / 3), r = v3.sub(m, c0), rad = v3.sub(r, v3.mul(T0, v3.dot(r, T0))); return v3.dot(n, rad) > 1e-9 * rc * rc * rc; };
    let k = 0, j = 0;
    while (k < M || j < segsC) {
      const okR = k < M && faces(Ar[k], Ar[k + 1], Qp(j)), okG = j < segsC && faces(Ar[k], Qp(j + 1), Qp(j));
      const preferR = j >= segsC || (k < M && Aa[k + 1] - (TAU * j) / segsC <= (TAU * (j + 1)) / segsC - Aa[k]); // shorter diagonal
      let stepR;
      if (preferR) stepR = okR ? true : okG ? false : null;
      else stepR = okG ? false : okR ? true : null;
      if (stepR === null) return null;
      zip.push(stepR ? 1 : 0);
      if (stepR) k++; else j++;
    }
  }
  const dead = [];
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { P.claimed[i * segs + md(j)] = 1; dead.push(P.idx0 + (i * segs + md(j)) * 6); }
  return { kid, loop: L, zip, c0, T0, N0, B0, rc, dead, P, i0, i1, aC: ((j0 + j1) / 2) * D };
}

// joint surface: hole edge → fillet row (quads) in the PARENT's UV space, so the parent's bark runs on over the
// flatter part with no seam at the hole; fillet row → ring 0 (zipped) in the LIMB's UV space, so the limb's bark runs
// down its steep part. The one seam is the fillet row (the joint's knee). Copies share position / normal / wind.
// → { row: [canonical ids of the fillet row] }
function bridgeWeld(out, W, childV0, uRepC, texWorld, canon) {
  const { loop: L, P, aC, c0, T0 } = W, D = TAU / P.segs, uRepP = P.uRep;
  const push = (q, nn, u, vv, wd, el, cn) => {
    out.pos.push(q[0], q[1], q[2]); out.nrm.push(nn[0], nn[1], nn[2]); out.uv.push(u, vv);
    out.wind.push(wd[0], wd[1], wd[2], 0); out.elem.push(el); canon.push(cn < 0 ? out.vcount : cn);
    return out.vcount++;
  };
  const src = (v) => { const PA = out.pos.a, NA = out.nrm.a, WA = out.wind.a; return { q: [PA[v * 3], PA[v * 3 + 1], PA[v * 3 + 2]], n: [NA[v * 3], NA[v * 3 + 1], NA[v * 3 + 2]], w: [WA[v * 4], WA[v * 4 + 1], WA[v * 4 + 2]], e: out.elem.a[v] }; };
  const M = L.length, uOf = (j) => (j * D / TAU) * uRepP;
  const Ld = [], Ap = [], Ac = [];
  for (const e of L) { const s0 = src(e.v); Ld.push(push(s0.q, s0.n, uOf(e.j), out.uv.a[e.v * 2 + 1], s0.w, s0.e, canon[e.v])); }
  for (const e of L) { // fillet row, twice: parent UVs, limb UVs
    const s0 = src(e.v), h = nearestSeg(P.pts, P.S, e.A, W.i0 - 2, W.i1 + 2);
    const ap = push(e.A, s0.n, ((aC + wrapA(frameAngle(P.F, h, e.A) - aC)) / TAU) * uRepP, h.s / texWorld, s0.w, s0.e, -1);
    Ap.push(ap);
    Ac.push(push(e.A, s0.n, (e.ap / TAU) * uRepC, v3.dot(v3.sub(e.A, c0), T0) / texWorld, s0.w, s0.e, ap));
  }
  { const e = L[0], s0 = src(e.v); Ac.push(push(e.A, s0.n, ((e.ap + TAU) / TAU) * uRepC, v3.dot(v3.sub(e.A, c0), T0) / texWorld, s0.w, s0.e, Ap[0])); }
  for (let k = 0; k < M; k++) { const a = Ld[k], b = Ld[(k + 1) % M], c = Ap[k], d = Ap[(k + 1) % M]; out.idx.push(a, b, c, b, d, c); }
  // row → ring 0: the zip planned in tryWeld
  let k = 0, j = 0;
  for (const st of W.zip) {
    if (st) { out.idx.push(Ac[k], Ac[k + 1], childV0 + j); k++; }
    else { out.idx.push(Ac[k], childV0 + j + 1, childV0 + j); j++; }
  }
  return { row: Ap };
}

// wmap: canonical vertex → { w, lim, g }. g = layer id; a vertex only averages neighbours of other layers.
function smoothWelds(out, canon, wmap, triEnd, iters = 3) {
  if (!wmap.size) return;
  const I = out.idx.a, P = out.pos.a, NA = out.nrm.a, vEnd = canon.length;
  const nb = new Map();
  const gather = () => {
    for (const v of wmap.keys()) if (!nb.has(v)) nb.set(v, new Set());
    for (const s of nb.values()) s.clear();
    for (let t = 0; t < triEnd; t += 3) {
      const a = canon[I[t]], b = canon[I[t + 1]], c = canon[I[t + 2]];
      let s = nb.get(a); if (s) { s.add(b); s.add(c); }
      s = nb.get(b); if (s) { s.add(c); s.add(a); }
      s = nb.get(c); if (s) { s.add(a); s.add(b); }
    }
  };
  gather();
  // one ring of parent vertices around each hole joins in lightly
  for (const [v, e] of [...wmap]) if (e.g % 8 === 0) for (const u of nb.get(v)) if (!wmap.has(u)) wmap.set(u, { w: 0.15, lim: e.lim, g: e.g + 7 });
  gather();
  const pos = new Map();
  for (const v of wmap.keys()) pos.set(v, [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
  const at = (u) => pos.get(u) ?? [P[u * 3], P[u * 3 + 1], P[u * 3 + 2]];
  const faceNormals = () => { // area-weighted, at the current positions, for the smoothed vertices
    const acc = new Map();
    for (const v of wmap.keys()) acc.set(v, [0, 0, 0]);
    for (let t = 0; t < triEnd; t += 3) {
      const a = canon[I[t]], b = canon[I[t + 1]], c = canon[I[t + 2]], sa = acc.get(a), sb = acc.get(b), sc = acc.get(c);
      if (!sa && !sb && !sc) continue;
      const n = v3.cross(v3.sub(at(b), at(a)), v3.sub(at(c), at(a)));
      for (const s of [sa, sb, sc]) if (s) { s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; }
    }
    for (const [v, s] of acc) acc.set(v, v3.norm(s));
    return acc;
  };
  // each vertex moves only along its normal (no sliding across fins or rings); parent vertices only rise
  for (let it = 0; it < iters; it++) {
    const nrm = faceNormals(), nxt = [];
    for (const [v, e] of wmap) {
      const x = pos.get(v);
      let sx = 0, sy = 0, sz = 0, sw = 0;
      for (const u of nb.get(v)) {
        const eu = wmap.get(u);
        if (eu && eu.g === e.g) continue;
        const y = at(u), w = 1 / Math.max(1e-6, v3.dist(x, y));
        sx += y[0] * w; sy += y[1] * w; sz += y[2] * w; sw += w;
      }
      if (!sw) continue;
      const n = nrm.get(v);
      let d = ((sx / sw - x[0]) * n[0] + (sy / sw - x[1]) * n[1] + (sz / sw - x[2]) * n[2]) * e.w;
      if (e.g % 8 === 0 || e.g % 8 === 7) d = Math.max(0, d);
      d = Math.max(-e.lim, Math.min(e.lim, d));
      nxt.push([v, v3.add(x, v3.mul(n, d))]);
    }
    for (const [v, x] of nxt) pos.set(v, x);
  }
  for (let v = 0; v < vEnd; v++) { const x = pos.get(canon[v]); if (x) { P[v * 3] = x[0]; P[v * 3 + 1] = x[1]; P[v * 3 + 2] = x[2]; } }
  // normals from faces for everything that moved or touches something that moved
  const acc = new Map();
  for (const v of wmap.keys()) { acc.set(v, [0, 0, 0]); for (const u of nb.get(v)) acc.set(u, [0, 0, 0]); }
  for (let t = 0; t < triEnd; t += 3) {
    const ia = I[t], ib = I[t + 1], ic = I[t + 2], sa = acc.get(canon[ia]), sb = acc.get(canon[ib]), sc = acc.get(canon[ic]);
    if (!sa && !sb && !sc) continue;
    const ax = P[ia * 3], ay = P[ia * 3 + 1], az = P[ia * 3 + 2];
    const ux = P[ib * 3] - ax, uy = P[ib * 3 + 1] - ay, uz = P[ib * 3 + 2] - az, wx = P[ic * 3] - ax, wy = P[ic * 3 + 1] - ay, wz = P[ic * 3 + 2] - az;
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    for (const s of [sa, sb, sc]) if (s) { s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; }
  }
  for (let v = 0; v < vEnd; v++) {
    const s = acc.get(canon[v]);
    if (!s) continue;
    const l = Math.hypot(s[0], s[1], s[2]);
    if (l > 1e-12) { NA[v * 3] = s[0] / l; NA[v * 3 + 1] = s[1] / l; NA[v * 3 + 2] = s[2] / l; }
  }
}

return { tubeFrames, arcLen, planLimb, insertRings, tryWeld, bridgeWeld, smoothWelds }; })();
__M['core/tree.js']=(()=>{
// Tree & foliage generation: space colonization or 3D L-system -> node graph -> tube mesh + leaf cards.
// Wind data is baked per vertex as vec4 (see WIND_ENCODING).
const { makeRng, shuffle, v3, Buf } = __M['core/rng.js'];
const { growIvy, ivyLeafQuads } = __M['core/ivy.js'];
const { growWeberPenn, WP_DEF } = __M['core/weberpenn.js'];
const { WP_SPECIES } = __M['core/wpspecies.js'];
const { LEAF_SHAPES } = __M['core/procleaf.js'];
const { tubeFrames, arcLen, planLimb, insertRings, tryWeld, bridgeWeld, smoothWelds } = __M['core/limbweld.js'];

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
  if (nodes[0].r !== undefined) { for (let i = 0; i < nodes.length; i++) r[i] = Math.max(p.twigRadius * 0.5, nodes[i].r * (p.thickness ?? 1)); return r; } // explicit radii (Weber & Penn)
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
      if (nodes[n].sid !== undefined) for (const c of ch) if (nodes[c].sid === nodes[n].sid) { main = c; break; } // W&P: the stem itself continues
      for (const c of ch) if (c !== main) stack.push({ start: c, level: nodes[c].stem ? level : level + 1, parentNode: n });
      n = main;
    }
    chains.push({ nodes: list, level, parentNode });
  }
  return chains;
}

// shape(i, ang) → radius multiplier for ring i at angle ang (thick trunks: buttress fins, fluting, twisted lobes,
// burls). With a shape the normals come from the surface itself (central differences), not from the ring.
function tubeMesh(out, pts, rad, segs, ringAttr, uRep, texWorld, shape = null) {
  const n = pts.length;
  if (n < 2) return;
  const F = tubeFrames(pts);
  let vAcc = 0;
  const base = out.vcount, row = segs + 1;
  const P = [], D = [], V = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) vAcc += v3.dist(pts[i], pts[i - 1]);
    const N = F.N[i], B = F.B[i];
    V.push(vAcc);
    for (let j = 0; j <= segs; j++) {
      const ang = (j / segs) * Math.PI * 2;
      const dir = v3.add(v3.mul(N, Math.cos(ang)), v3.mul(B, Math.sin(ang)));
      const k = shape ? shape(i, ang) : 1;
      P.push(v3.add(pts[i], v3.mul(dir, rad[i] * k))); D.push(dir);
    }
  }
  for (let i = 0; i < n; i++) {
    const [wr, wg, wb] = ringAttr(i);
    for (let j = 0; j <= segs; j++) {
      const q = i * row + j, pp = P[q];
      let nn = D[q];
      if (shape) { // surface normal: around × along, kept on the outward side
        const jl = j === 0 ? segs - 1 : j - 1, jr = j === segs ? 1 : j + 1;
        const du = v3.sub(P[i * row + jr], P[i * row + jl]), dv = v3.sub(P[Math.min(n - 1, i + 1) * row + j], P[Math.max(0, i - 1) * row + j]);
        const c = v3.cross(dv, du), l = v3.len(c);
        if (l > 1e-9) { nn = v3.mul(c, 1 / l); if (v3.dot(nn, D[q]) < 0) nn = v3.mul(nn, -1); }
      }
      out.pos.push(pp[0], pp[1], pp[2]);
      out.nrm.push(nn[0], nn[1], nn[2]);
      out.uv.push((j / segs) * uRep, V[i] / texWorld);
      out.wind.push(wr, wg, wb, 0); // alpha filled later from height
      out.vcount++;
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const a = base + i * row + j, b = a + 1, c = a + row, d = c + 1;
    out.idx.push(a, b, c, b, d, c);
  }
}

function newOut() { return { pos: new Buf(), nrm: new Buf(), uv: new Buf(), wind: new Buf(), idx: new Buf(Uint32Array), elem: new Buf(), vcount: 0 }; }
// elem (v19): per-vertex branch element id (index into meshTree's `pivots`), for Pivot Painter-style wind export
const fillElem = (o, id) => { while (o.elem.n < o.vcount) o.elem.push(id); };
function finish(o, H) {
  const pos = o.pos.out(), wind = o.wind.out();
  for (let v = 0; v < o.vcount; v++) { const h = Math.max(0, pos[v * 3 + 1]) / H; wind[v * 4 + 3] = Math.min(1, h * h); }
  fillElem(o, 0);
  return { position: pos, normal: o.nrm.out(), uv: o.uv.out(), wind, index: o.idx.out(), elem: o.elem.out() };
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
// Whorled spruce (mode 'whorl'), after SmartCore's TreeGrower (github.com/SamG-Coder/SmartCoreScene1, MIT):
// one straight stem to the tip; whorls of boughs every ~0.4–0.56 m (scaled to the tree), long at the foot and
// short at the top. Low boughs droop under their own weight and lift at the tip, high ones reach up. Each bough
// carries short sprays slanting forward to either side and sprays hanging under it — a spruce's boughs are
// curtains, not shelves. Output = our node graph, so pipe radii, needle cards, LODs and impostors all work.
function growWhorl(p) {
  const rng = makeRng(p.seed * 53 + 11), H = p.height ?? 12, S = p.spread ?? 5, k = H / 12;
  const nodes = [{ pos: [0, 0, 0], parent: -1, children: [] }];
  const add = (pos, parent) => { const i = nodes.length; nodes.push({ pos, parent, children: [] }); nodes[parent].children.push(i); return i; };
  const top = [rng.signed() * 0.01 * H, H, rng.signed() * 0.01 * H], segs = Math.max(8, Math.round(H / 0.6)), stem = [0];
  for (let i = 1; i <= segs; i++) stem.push(add(v3.mul(top, i / segs), stem[i - 1]));
  const droopK = p.droop ?? 0.42, hang = p.hanging ?? 1, pieces = 4;
  let turn = rng() * 6.283;
  for (let up = 0.09 * H; up < 0.985 * H; up += rng.range(0.38, 0.56) * k * (p.whorlStep ?? 1)) {
    const share = up / H, base = stem[Math.min(segs, Math.round(share * segs))], from = nodes[base].pos;
    const length = 0.5 * S * Math.pow(1 - share, 0.8) * rng.range(0.86, 1.1) + 0.18 * k, boughs = share > 0.9 ? 4 : Math.round(p.boughs ?? 6);
    turn += rng.range(0.3, 0.9);
    for (let b = 0; b < boughs; b++) {
      const hd = turn + (6.283 * (b + rng.range(-0.18, 0.18))) / boughs, out = [Math.cos(hd), 0, Math.sin(hd)];
      const lift = 0.55 * share - 0.1, droop = droopK * (1 - 0.6 * share);
      const at = (t) => v3.add(v3.add(from, v3.mul(out, length * t)), [0, length * (lift * t - droop * t * t + 0.22 * droop * t * t * t), 0]);
      let prev = base;
      for (let q = 1; q <= pieces; q++) {
        const t0 = (q - 1) / pieces, a = at(t0), bpos = at(q / pieces), way = v3.norm(v3.sub(bpos, a)), side = v3.norm(v3.cross([0, 1, 0], way));
        const i = add(bpos, prev), halfWide = (0.2 + 0.1 * (1 - share)) * k * (1 - 0.55 * t0);
        for (let h = 0; h < Math.round(2 * hang); h++) { // hanging curtain
          const down = v3.norm(v3.add(v3.add([0, -1, 0], v3.mul(way, rng.range(0.1, 0.5))), v3.mul(side, rng.range(-0.35, 0.35))));
          const hl = rng.range(0.45, 0.95) * (0.45 + 0.75 * (1 - share)) * (1 - 0.4 * t0) * 0.5 * k;
          add(v3.add(v3.add(v3.lerp(a, bpos, rng()), v3.mul(side, halfWide * rng.range(-0.8, 0.8))), v3.mul(down, hl)), i);
        }
        if (q > 1 || share < 0.7) for (const hand of [-1, 1]) { // sprays slanting forward to either side, hanging a little
          const sw = v3.norm(v3.add(v3.add(v3.mul(way, 0.75), v3.mul(side, hand * 0.85)), [0, -rng.range(0.25, 0.6), 0]));
          add(v3.add(a, v3.mul(sw, halfWide * rng.range(1.5, 2.3))), i);
        }
        prev = i;
      }
    }
  }
  for (let n = 0; n < 4; n++) add(v3.add(top, v3.mul(v3.norm(v3.add([0, 1, 0], v3.mul([rng.signed(), rng.signed(), rng.signed()], 0.35))), 0.4 * k)), stem[segs]); // leader sprays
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
  const P = Array.from(L.position), N = Array.from(L.normal), U = Array.from(L.uv), W = Array.from(L.wind), Cc = Array.from(L.color), I = Array.from(L.index), E = L.elem ? Array.from(L.elem) : null;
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
      if (E) E.push(E[i * stride + v]);
    }
    const first = Math.min(...Array.from({ length: ipc }, (_, k) => L.index[i * ipc + k]));
    for (let k = 0; k < ipc; k++) I.push(L.index[i * ipc + k] - first + base);
  }
  return { ...L, position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), wind: new Float32Array(W), color: new Float32Array(Cc), index: new Uint32Array(I), ...(E ? { elem: new Float32Array(E) } : {}) };
}
const ss01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// ---------- thick trunks (v16) ----------
// p.trunk = { form: 'oak' | 'baobab' | 'buttress' | 'gnarled', radius (m), flare, lobes, depth, lobeH (m), twist,
// lumps, limb, segs }. The trunk radius is set, not grown (the pipe model makes a thin trunk for a sparse crown):
// a profile up the trunk (flared foot, bottle swell, taper) × a cross-section shape (root buttresses / plank fins,
// twisting lobes and grooves, burls). Main limbs are thickened by `limb` toward their base, capped under the trunk.
function trunkForm(tk, seed) {
  if (!tk || !tk.form || tk.form === 'none') return null;
  const rng = makeRng(seed * 97 + 5), R = tk.radius ?? 0.6, form = tk.form;
  const n = Math.max(0, Math.round(tk.lobes ?? (form === 'buttress' ? 7 : form === 'gnarled' ? 4 : 5)));
  const depth = tk.depth ?? (form === 'buttress' ? 2.4 : form === 'gnarled' ? 0.5 : form === 'oak' ? 0.55 : 0);
  const lobeH = tk.lobeH ?? (form === 'buttress' ? 4.5 : 1.2), lumps = tk.lumps ?? 0.06, twist = tk.twist ?? 0, flare = tk.flare ?? 0.6;
  const fins = [...Array(n)].map((_, k) => ({ a: (2 * Math.PI * (k + rng.range(-0.3, 0.3))) / Math.max(1, n), h: rng.range(0.55, 1.05), w: rng.range(0.7, 1.3), c: rng.range(-0.25, 0.25) }));
  const ph = [rng() * 6.28, rng() * 6.28, rng() * 6.28, rng() * 6.28];
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // radius up the trunk (y: height, top: where the crown starts)
  const radius = (y, top) => {
    const tb = Math.max(0, y) / Math.max(0.5, top), foot = Math.pow(Math.max(0, 1 - y / Math.max(0.3, lobeH * 0.6)), 2);
    let k = 1 + flare * foot;
    if (form === 'baobab') k *= (0.72 + 0.48 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + tb * 0.92)), 0.7)) * (1 - 0.5 * sm(0.78, 1.05, tb));
    else if (form === 'buttress') k *= 1 - 0.3 * sm(0, 1, tb);
    else k *= 1 - 0.32 * sm(0, 1, tb);
    return R * k;
  };
  // cross-section multiplier at height y, angle a
  const shape = (y, a) => {
    let k = 1;
    if (form === 'buttress' || form === 'oak') for (const f of fins) {
      const hh = f.h * lobeH, fall = Math.pow(Math.max(0, 1 - y / hh), form === 'buttress' ? 1.5 : 2.2);
      if (fall <= 0) continue;
      const d = wrap(a - f.a - f.c * Math.sin(y * 1.3)), g = Math.pow(Math.max(0, Math.cos(d)), form === 'buttress' ? 60 / f.w : 9 / f.w);
      k += depth * f.h * fall * g;
    }
    if (form === 'gnarled' && n) { const t = Math.pow(0.5 + 0.5 * Math.cos(n * (a - twist * y) + ph[0]), 1.6); k *= 1 + depth * (t - 0.4) * (0.75 + 0.25 * Math.sin(y * 2.1 + ph[1])); }
    if (form === 'baobab') k *= 1 + 0.05 * Math.cos(7 * a + ph[2] + 0.3 * y) + 0.03 * Math.cos(13 * a + ph[3]);
    if (lumps) k *= 1 + lumps * (0.5 * Math.sin(3 * a + ph[0] + 1.7 * y) + 0.3 * Math.sin(5 * a + ph[1] - 2.3 * y) + 0.2 * Math.sin(2 * a + ph[2] + 0.9 * y));
    return Math.max(0.35, k);
  };
  // hollow (v17): a cavity opening on one side (angle ph[3]), from 0.25 m up to 0.25 + hollow × 2.2 m: the wall dents
  // deep inward and is darkened (COLOR_0), reading as a rotten-out hollow without changing the topology
  const hol = tk.hollow ?? 0, hy0 = 0.25, hy1 = 0.25 + hol * 2.2;
  const cavity = (y, a) => { if (hol <= 0 || y < hy0 - 0.2 || y > hy1 + 0.2) return 0; const d = Math.abs(wrap(a - ph[3])), ey = Math.abs((y - (hy0 + hy1) / 2) / ((hy1 - hy0) / 2 + 0.1)); return ss01(1, 0.75, Math.hypot(d / (0.45 + 0.35 * hol), ey)); };
  const shape0 = shape;
  const shapeH = (y, a) => shape0(y, a) * (1 - 0.82 * cavity(y, a));
  const mean = form === 'buttress' ? 1 + depth * 0.12 : 1;
  return { radius, shape: shapeH, cavity, limb: tk.limb ?? 1.6, limbFrac: tk.limbFrac ?? 0, segs: tk.segs ?? (form === 'buttress' ? 44 : 30), mean };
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
  const cullR = p.twigRadius * ([p.cullTwigs ?? 0, 1.25, 2.0, 3.0][lod] ?? 3.0) * (p.canopy === 'clumps' || p.canopy === 'anime' ? 3 : 1); // clumped canopies hide the fine twigs
  const tf = trunkForm(p.trunk, p.seed), finalR = new Float32Array(nodes.length);
  // v17: deadwood (dead limbs broken off part-way: no leaves, grey wood, nothing beyond the break), bark darkening
  // (hollows, dead wood) and the trunk's rings, kept for the ivy to climb on
  const drng = makeRng(p.seed * 5 + 3), removed = new Uint8Array(nodes.length), dead = new Uint8Array(nodes.length);
  const darkRanges = [], darkV = [];
  let trunkRings = null;
  const markSub = (n0) => { const st = [n0]; while (st.length) { const n = st.pop(); removed[n] = 1; for (const c of nodes[n].children) st.push(c); } };
  const rootR = r[0];
  const info = new Array(nodes.length); // {g, phase, level}
  const levelK = [0, 0.6, 0.3, 0.15];
  const texWorld = p.barkTexWorld || 1;
  const bark = newOut();
  let tris = 0, chainCount = 0;
  // chains are produced parent-first (stack pop order guarantees parent node info exists before child chain)
  chains.sort((a, b) => a.level - b.level);
  // v19: every chain is a wind element (Pivot Painter): pivot = where it leaves its parent, x = toward its tip,
  // extent = its length, parent = the chain it grows from. Ids are fixed by the full chain list, so all LODs agree.
  const nodeChain = new Int32Array(nodes.length).fill(-1);
  chains.forEach((c, ci) => { for (const n of c.nodes) nodeChain[n] = ci; });
  const pivots = chains.map((c, ci) => {
    const ids = c.parentNode >= 0 ? [c.parentNode, ...c.nodes] : c.nodes, a = nodes[ids[0]].pos, b = nodes[ids[ids.length - 1]].pos;
    let ext = 0; for (let i = 1; i < ids.length; i++) ext += v3.dist(nodes[ids[i]].pos, nodes[ids[i - 1]].pos);
    const par = c.parentNode >= 0 ? nodeChain[c.parentNode] : -1;
    return { pivot: a.slice(), x: ext > 1e-6 ? v3.norm(v3.sub(b, a)) : [0, 1, 0], extent: Math.max(1e-3, ext), parent: par < 0 ? ci : par, level: c.level };
  });
  const skeleton = [], cuts = []; // LOD-final centrelines (collision); sawn ends (props)
  // density-AO occluders come from the growth graph, not this LOD's mesh, so every LOD gets the same shading:
  // each wood segment (silhouette area 2r × length) and each leaf-bearing node (its expected leaf area at LOD0)
  const aoSamples = [];
  if ((p.aoMode ?? 'density') === 'density') {
    const s0 = p.leafSize ?? 0.3, la = s0 * s0 * (p.leafAspect ?? 1) * (p.crossedCards ? 1.4 : 1) * 0.5;
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i], q = nodes[n.parent].pos, rr = (r[i] + r[n.parent]) * 0.5 * (tf && nodeChain[i] >= 0 && chains[nodeChain[i]].level === 0 ? 2 : 1);
      aoSamples.push((n.pos[0] + q[0]) / 2, (n.pos[1] + q[1]) / 2, (n.pos[2] + q[2]) / 2, 2 * rr * v3.dist(n.pos, q));
      if (p.leaves && !n.stem && ((!n.children.length || n.leaf) || r[i] < p.leafMaxRadius) && !(p.cardsAtTips && n.children.length)) {
        const k = Math.min(1, (p.leafDensity ?? 0.5) * (!n.children.length ? 1.6 : 1)) * (n.leafN ?? Math.max(1, Math.round(p.leavesPerNode || 1)));
        aoSamples.push(n.pos[0], n.pos[1] + s0 * 0.4, n.pos[2], la * k);
      }
    }
  }
  // v19.11 joined limbs (limbweld.js): at LOD0–1 side limbs grow out of a hole left in the parent instead of
  // overlapping it. Pass 1 prepares every chain's centreline as before; pass 2 meshes parent-first, so each parent
  // gets the rings its limbs' joints need, and each limb is joined to a parent that is already meshed.
  const weldOn = (p.weldLimbs ?? true) && lod <= 1;
  const weldMinR = (p.weldMin ?? 1) * (lod === 0 ? Math.max(2 * p.twigRadius, 0.055 * rootR, 0.0018 * H) : Math.max(3.2 * p.twigRadius, 0.11 * rootR, 0.008 * H)); // joints worth their rings
  const prep = new Array(chains.length);
  for (let ci = 0; ci < chains.length; ci++) {
    const ch = chains[ci];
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
    if (ch.parentNode >= 0 && (removed[ch.parentNode] || dead[ch.parentNode])) { for (const id of ch.nodes) markSub(id); continue; }
    let isDead = false;
    if ((p.deadwood ?? 0) > 0 && ch.level >= 1 && ch.level <= 2 && ch.parentNode > 0 && drng() < p.deadwood * (ch.level === 1 ? 1 : 0.6)) {
      const cut = Math.max(1, Math.floor((ids.length - 1) * drng.range(0.25, 0.7)));
      for (let i = cut + 1; i < ids.length; i++) markSub(ids[i]);
      ids.length = cut + 1; for (let i = 1; i < ids.length; i++) dead[ids[i]] = 1; isDead = true;
    }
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
    const trunk = tf && (ch.level === 0 || ch.parentNode === 0); // thick-trunk chains (incl. extra stems from the root)
    let top = H; // where the crown starts on a trunk chain: its first branching node
    if (trunk) for (const id of ch.nodes) if (nodes[id].children.length > 1 && nodes[id].pos[1] > 0.4) { top = nodes[id].pos[1]; break; }
    let pts = [], rad = [], attr = [];
    const parentR = ch.parentNode >= 0 ? (finalR[ch.parentNode] || r[ch.parentNode]) : 0;
    keep.forEach((i, kk) => {
      const id = ids[i];
      let rr = (ch.parentNode >= 0 && i === 0) ? r[ch.nodes[0]] : r[id];
      const y = nodes[id].pos[1];
      if (trunk) rr = Math.max(rr, y <= top ? tf.radius(y, top) : tf.radius(top, top) * Math.exp(-(y - top) / Math.max(0.6, 0.12 * H)));
      else if (ch.level === 0) rr *= 1 + (p.flare || 0) * Math.pow(Math.max(0, 1 - y / (0.18 * H)), 2);
      else if (tf && ch.parentNode >= 0) { // main limbs: thicker toward the base, never thicker than 0.8 × where they leave
        const t = keep.length > 1 ? kk / (keep.length - 1) : 0;
        const pr = parentR || rr;
        rr *= 1 + (tf.limb - 1) * Math.pow(1 - t, 1.2) * (ch.level === 1 ? 1 : 0.45);
        if (ch.level === 1 && tf.limbFrac) rr = Math.max(rr, tf.limbFrac * pr * Math.pow(1 - t, 1.3)); // limbs start as a share of the trunk
        rr = Math.min(rr, 0.8 * pr);
      }
      if (!(ch.parentNode >= 0 && i === 0)) rr *= (ch.level === 0 || trunk) ? (p.trunkScale ?? 1) : Math.max(p.twigRadius / Math.max(1e-5, rr), (p.branchScale ?? 1) * (ch.level === 1 ? Math.sqrt(p.trunkScale ?? 1) : 1)); // v19 thickness controls (main limbs follow the trunk part-way)
      if (!(ch.parentNode >= 0 && i === 0)) finalR[id] = rr; // the joint node belongs to the parent chain
      pts.push(nodes[id].pos);
      rad.push(rr);
      const inf = info[id] || { g: gAttach };
      attr.push([Math.min(ch.level, 3) / 3, inf.g, phase]);
    });
    // v17 limb collar: where a limb leaves a thicker parent it swells into it (bark collar), over extra rings near
    // the joint, instead of poking out of the parent as a plain tube
    // v19 smooth stems (AMD's Hermite-spline stems): where a chain turns more than 12° at a point, add Catmull-Rom
    // points around it (2 per kinked segment at LOD0, 1 at LOD1) — gnarled limbs bend instead of kinking; straight
    // stretches get nothing, so it costs little
    if ((p.splineStems ?? (p.mode === 'rec' || p.mode === 'wp')) && lod === 0 && !trunk && ch.level <= 2 && pts.length > 2) {
      const P2 = [pts[0]], R2 = [rad[0]], A2 = [attr[0]], nIns = 1;
      const turn = (i) => i <= 0 || i >= pts.length - 1 ? 0 : Math.acos(Math.max(-1, Math.min(1, v3.dot(v3.norm(v3.sub(pts[i], pts[i - 1])), v3.norm(v3.sub(pts[i + 1], pts[i]))))));
      for (let i = 0; i < pts.length - 1; i++) {
        if (Math.max(turn(i), turn(i + 1)) > 0.45 && v3.dist(pts[i], pts[i + 1]) > 6 * rad[i]) { // only long, sharply bent pieces
          const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
          for (let k = 1; k <= nIns; k++) { const t = k / (nIns + 1), t2 = t * t, t3 = t2 * t; P2.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))); R2.push(rad[i] + (rad[i + 1] - rad[i]) * t); A2.push(attr[i]); }
        }
        P2.push(pts[i + 1]); R2.push(rad[i + 1]); A2.push(attr[i + 1]);
      }
      pts = P2; rad = R2; attr = A2;
    }
    // the centreline a joined limb uses (no collar: the joint's band and smoothing take its place)
    const wb = weldOn && !trunk && ch.parentNode > 0 && ch.level > 0 && pts.length > 1 ? { pts: pts.slice(), rad: rad.slice(), attr: attr.slice() } : null;
    const collar = p.collar ?? 0.7;
    if (!trunk && ch.parentNode >= 0 && collar > 0 && lod < 3 && rad.length > 1) {
      const pr = parentR, rb = rad[Math.min(1, rad.length - 1)];
      if (pr > rb * 1.25 && rb > p.twigRadius * 2.5) {
        const reach = pr + 2.5 * rb, P2 = [pts[0]], R2 = [rad[0]], A2 = [attr[0]];
        let d0 = 0;
        for (let i = 1; i < pts.length; i++) {
          const L = v3.dist(pts[i - 1], pts[i]);
          if (d0 < reach) for (const D of [0.55 * pr, pr, pr + 0.6 * rb, pr + 1.4 * rb, reach]) { const t = (D - d0) / L; if (t > 0.02 && t < 0.98) { P2.push(v3.lerp(pts[i - 1], pts[i], t)); R2.push(rad[i - 1] + (rad[i] - rad[i - 1]) * t); A2.push(attr[i - 1]); } }
          d0 += L; P2.push(pts[i]); R2.push(rad[i]); A2.push(attr[i]);
        }
        let d = 0;
        for (let i = 0; i < P2.length; i++) {
          if (i) d += v3.dist(P2[i - 1], P2[i]);
          const w = 1 - ss01(pr * 0.9, reach, d), target = Math.min(0.92 * pr, R2[i] * (1 + collar * 1.3));
          R2[i] += (Math.max(R2[i], target) - R2[i]) * w;
        }
        pts = P2; rad = R2; attr = A2;
      }
    }
    if ((ch.level === 0 || trunk) && p.flatCut !== 'both') { pts.unshift(v3.add(pts[0], [0, trunk ? -0.25 : -0.08, 0])); rad.unshift(rad[0]); attr.unshift(attr[0]); }
    if (!(p.flatCut && (ch.level === 0 || trunk || nodes[ch.nodes[ch.nodes.length - 1]].cut))) { rad[rad.length - 1] *= isDead ? 0.8 : 0.35; if (wb) wb.rad[wb.rad.length - 1] *= isDead ? 0.8 : 0.35; } // broken stubs end blunt (v19 props: sawn ends stay full)
    if (trunk) { // finer rings up a shaped trunk (fins, lobes, swell need them)
      const step = Math.max(0.06, Math.min(0.5, H / 70)) * ([1, 1.8, 3, 4][lod] ?? 4), P2 = [], R2 = [], A2 = [];
      for (let i = 0; i < pts.length; i++) {
        P2.push(pts[i]); R2.push(rad[i]); A2.push(attr[i]);
        if (i === pts.length - 1) break;
        const d = v3.dist(pts[i], pts[i + 1]), m = Math.floor(d / step);
        for (let q = 1; q < m; q++) { const t = q / m; P2.push(v3.lerp(pts[i], pts[i + 1], t)); R2.push(rad[i] + (rad[i + 1] - rad[i]) * t); A2.push(attr[i]); }
      }
      pts = P2; rad = R2; attr = A2;
    }
    const dedupe = (o) => { const keepI = [0]; for (let i = 1; i < o.pts.length; i++) if (v3.dist(o.pts[i], o.pts[keepI[keepI.length - 1]]) > 1e-4) keepI.push(i); if (keepI.length < o.pts.length) { o.pts = keepI.map((i) => o.pts[i]); o.rad = keepI.map((i) => o.rad[i]); o.attr = keepI.map((i) => o.attr[i]); } return o; }; // no zero-length pieces (bad normals)
    ({ pts, rad, attr } = dedupe({ pts, rad, attr }));
    if (pts.length < 2) continue;
    if (wb) dedupe(wb);
    const baseSegs = p.radialSegs || 10;
    let segs = Math.max(3, Math.round(baseSegs * segMul * Math.pow(0.72, Math.min(ch.level, 4)) * Math.max(0.6, Math.min(1.4, Math.sqrt(rad[0] / Math.max(1e-4, rootR)) * 1.6))));
    if (trunk) segs = Math.max(segs, Math.round(tf.segs * segMul));
    const uRep = Math.max(1, Math.round((2 * Math.PI * rad[0] * (trunk ? tf.mean : 1)) / texWorld * 2));
    prep[ci] = { pts, rad, attr, segs, uRep, trunk, isDead, wb: wb && wb.pts.length > 1 ? wb : null };
  }
  // ----- pass 2: mesh parent-first, joining limbs -----
  const kidsOf = chains.map(() => []), plans = new Array(chains.length), recs = new Array(chains.length);
  if (weldOn) chains.forEach((c, ci) => { if (prep[ci]?.wb) { const pc = nodeChain[c.parentNode]; if (pc >= 0 && prep[pc]) kidsOf[pc].push(ci); } });
  const canon = [], wmap = new Map(), deadQuads = [], jointsAt = [];
  let welded = 0;
  for (let ci = 0; ci < chains.length; ci++) {
    const pr = prep[ci];
    if (!pr) continue;
    const ch = chains[ci], { segs, uRep, trunk, isDead } = pr;
    let { pts, rad, attr } = pr, weld = null;
    if (plans[ci]) { const P = recs[nodeChain[ch.parentNode]]; if (P) weld = tryWeld(P, plans[ci], pr.wb, bark.pos.a, segs); if (weld) ({ pts, rad, attr } = weld.kid); }
    const shapeY = trunk ? (y, a) => tf.shape(y, a) : null;
    if (kidsOf[ci].length) { // plan this chain's limbs on it, and add the rings their joints need
      const par = { pts, rad, S: arcLen(pts), F: tubeFrames(pts), shape: shapeY, segs, minR: weldMinR }, wants = [], owners = [];
      for (const k of kidsOf[ci]) { const pl = planLimb(par, prep[k].wb); if (pl) { plans[k] = pl; wants.push(pl.wantLo, pl.wantHi); owners.push(k); } }
      if (wants.length) { const ins = insertRings(pts, rad, attr, wants); ({ pts, rad, attr } = ins); owners.forEach((k, q) => { plans[k].ringLo = ins.rings[2 * q].ring; plans[k].ringHi = ins.rings[2 * q + 1].ring; }); }
    }
    const before = bark.idx.n, v0 = bark.vcount;
    fillElem(bark, 0);
    tubeMesh(bark, pts, rad, segs, (i) => attr[i], uRep, texWorld, trunk ? (i, a) => tf.shape(pts[i][1], a) : null);
    fillElem(bark, ci);
    if (weldOn) {
      const row = segs + 1;
      for (let v = v0; v < bark.vcount; v++) canon.push((v - v0) % row === segs ? v - segs : v); // a ring's last vertex repeats its first
      if (kidsOf[ci].length) recs[ci] = { pts, rad, shape: shapeY, S: arcLen(pts), F: tubeFrames(pts), segs, row, uRep, v0, idx0: before, n: pts.length, claimed: new Uint8Array((pts.length - 1) * segs) };
    }
    if (weld) { // band from the parent's hole to ring 0; the joint's layers are smoothed once every chain is meshed
      const vd0 = bark.vcount;
      const bw = bridgeWeld(bark, weld, v0, uRep, texWorld, canon);
      deadQuads.push(...weld.dead);
      // light smoothing: edge, fillet row, ring 0 (+ ring 1 if close), and (in smoothWelds) one ring of the parent
      const g = welded * 8, lim = 0.25 * weld.rc, S = arcLen(pts);
      for (const e of weld.loop) wmap.set(canon[e.v], { w: 0.35, lim, g });
      for (const v of bw.row) wmap.set(v, { w: 0.3, lim, g: g + 1 });
      for (let i = 0; i < pts.length && S[i] <= 0.75 * weld.rc && i < 3; i++) for (let j = 0; j < segs; j++) wmap.set(v0 + i * (segs + 1) + j, { w: i === 0 ? 0.2 : 0.1, lim, g: g + 2 + i });
      jointsAt.push({ c0: weld.c0, axis: weld.T0, rc: weld.rc, rp: plans[ci].Rp, elem: ci, dups: [vd0, bark.vcount] });
      welded++;
    }
    skeleton.push({ level: ch.level, elem: ci, pts: pts.map((q) => q.slice()), rad: rad.map((x) => x * (trunk ? tf.mean : 1)), trunk: !!trunk, dead: isDead });
    if (isDead) darkRanges.push([v0, bark.vcount]);
    if (trunk && tf.cavity) for (let i = 0; i < pts.length; i++) for (let j = 0; j <= segs; j++) { const c = tf.cavity(pts[i][1], (j / segs) * Math.PI * 2); if (c > 0.02) darkV.push(v0 + i * (segs + 1) + j, c); }
    if (ch.level === 0 && !trunkRings) trunkRings = { v0, segs, pts: pts.slice(), rad: rad.slice() };
    if (p.flatCut && (ch.level === 0 || trunk || nodes[ch.nodes[ch.nodes.length - 1]].cut)) cuts.push({ v0, segs, n: pts.length, ends: ch.level === 0 && p.flatCut === 'both' ? [0, pts.length - 1] : [pts.length - 1] });
    tris += (bark.idx.n - before) / 3;
    chainCount++;
  }
  if (deadQuads.length) { // drop the parent quads under the joined limbs, then round the joints
    const I = bark.idx.a, dead = new Uint8Array(bark.idx.n / 3);
    for (const o of deadQuads) { dead[o / 3] = 1; dead[o / 3 + 1] = 1; }
    let w = 0;
    for (let t = 0; t < dead.length; t++) if (!dead[t]) { I[w++] = I[t * 3]; I[w++] = I[t * 3 + 1]; I[w++] = I[t * 3 + 2]; }
    tris -= (bark.idx.n - w) / 3; bark.idx.n = w;
    smoothWelds(bark, canon, wmap, bark.idx.n, p.weldSmooth ?? 2);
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
      if (n.stem || removed[i] || dead[i]) continue;
      const terminal = !n.children.length || n.leaf;
      const twig = r[i] < p.leafMaxRadius;
      if (!(terminal || twig) || (p.cardsAtTips && !terminal)) continue;
      const par = nodes[n.parent] || n;
      const t = v3.norm(v3.sub(n.pos, par.pos));
      const out = v3.norm(v3.sub(n.pos, cc));
      const inf = info[i] || { g: 1, phase: rng() };
      const basePerp = v3.perp(t);
      const perN = n.leafN ?? per;
      for (let k = 0; k < perN; k++) {
        if (rng() > p.leafDensity * densMul * (terminal ? 1.6 : 1)) continue;
        const s = p.leafSize * rng.range(0.75, 1.25) * sizeMul, w = s * aspect;
        const side = v3.rot(basePerp, t, i * GOLD + (k * Math.PI * 2) / perN + rng.signed() * 0.3);
        let up;
        if (p.leafHang) up = v3.norm(v3.add([0, -1, 0], v3.mul(side, 0.12 + rng() * 0.15)));
        else up = v3.norm(v3.add(v3.add(v3.mul(t, Math.cos(leafAng)), v3.mul(side, Math.sin(leafAng))), [rng.signed() * 0.15, -(p.leafDroop || 0) + rng.signed() * 0.1, rng.signed() * 0.15]));
        if (p.cardOut) up = v3.norm(v3.lerp(up, v3.norm(v3.add(out, [0, 0.35, 0])), p.cardOut)); // branch cards: spread over the crown surface, pointing out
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
          fillElem(leaves, Math.max(0, nodeChain[i]));
          leafVar.push([rng.signed() * (p.leafTintVar ?? 0.25), rng.range(0.88, 1.08), flower]);
        }
        cards++;
      }
    }
  }
  // ----- surface roots (v17; v19 branching, after MTree's RootsFunction): roots run out from the foot, half sunk
  // and pulled to the ground, wandering, and split into thinner side roots (`rootSplits`), rigid -----
  const nRoots = Math.round((p.roots ?? 0) * ([1, 0.75, 0.5, 0.5][lod] ?? 0.5));
  if (nRoots > 0 && trunkRings) {
    const rr0 = (tf ? tf.radius(0, H) : trunkRings.rad[1] || 0.1) * 0.42, reach = p.rootReach ?? 2.5, rrng = makeRng(p.seed * 11 + 9);
    const splits = (p.rootSplits ?? 0.6) * (lod >= 2 ? 0.4 : 1), stepL = 0.25 * ([1, 1.6, 2.4, 3][lod] ?? 3);
    const root = (start, a, len, R0, depth) => {
      const n = Math.max(3, Math.round(len / stepL)), pts = [start], rad = [R0];
      let ang = a, y = start[1];
      for (let i = 1; i <= n; i++) {
        const t = i / n, R = R0 * Math.pow(1 - t, 1.3) + 0.01;
        ang += rrng.signed() * 0.14;
        y += (R * 0.25 - y) * 0.45; // ground attraction: settle to a quarter of the radius above the soil (rest sunk)
        const q = pts[i - 1], L = len / n;
        pts.push([q[0] + Math.cos(ang) * L, y + 0.03 * Math.sin(t * 9 + depth * 2 + a), q[2] + Math.sin(ang) * L]); rad.push(R);
        if (depth < 2 && i > 1 && i < n - 1 && rrng() < splits / n * 2.2) { // side root
          const side = rrng() < 0.5 ? -1 : 1;
          root(pts[i], ang + side * rrng.range(0.45, 0.95), len * (1 - t) * rrng.range(0.45, 0.75), R * 0.72, depth + 1);
        }
      }
      const segs = Math.max(4, Math.round(10 * segMul * (depth ? 0.7 : 1)));
      const b = bark.idx.n;
      tubeMesh(bark, pts, rad, segs, () => [0, 0, 0], Math.max(1, Math.round((2 * Math.PI * R0) / texWorld * 2)), texWorld);
      tris += (bark.idx.n - b) / 3;
    };
    for (let k = 0; k < nRoots; k++) {
      const a0 = (2 * Math.PI * (k + rrng.range(-0.3, 0.3))) / nRoots, len = reach * rrng.range(0.6, 1.1);
      root([Math.cos(a0) * rr0 * 0.3, rr0 * 0.6, Math.sin(a0) * rr0 * 0.3], a0, len + rr0 * 1.2, rr0, 0);
    }
  }
  // ----- ivy climbing the trunk (v17): vines walk over the trunk's own surface rings -----
  let ivyOut = null;
  if (p.ivy?.on && trunkRings && lod < 3) {
    const T = trunkRings, row = T.segs + 1, PA = bark.pos.a, NA = bark.nrm.a, nR = T.pts.length;
    const surf = (u, y) => {
      let i = 0; while (i < nR - 2 && T.pts[i + 1][1] < y) i++;
      const y0 = T.pts[i][1], y1 = T.pts[i + 1][1], f = Math.max(0, Math.min(1, (y - y0) / Math.max(1e-4, y1 - y0)));
      const at = (ri) => { const c = T.pts[ri]; let best = 0, bd = 9; for (let j = 0; j < T.segs; j++) { const q = (T.v0 + ri * row + j) * 3, d = Math.abs(Math.atan2(Math.sin(Math.atan2(PA[q + 2] - c[2], PA[q] - c[0]) - u), Math.cos(Math.atan2(PA[q + 2] - c[2], PA[q] - c[0]) - u))); if (d < bd) { bd = d; best = j; } } return (T.v0 + ri * row + best) * 3; };
      const qa = at(i), qb = at(i + 1), pos = [0, 1, 2].map((k) => PA[qa + k] + (PA[qb + k] - PA[qa + k]) * f), n = v3.norm([0, 1, 2].map((k) => NA[qa + k] + (NA[qb + k] - NA[qa + k]) * f));
      return { pos: v3.add(pos, v3.mul(n, 0.02)), n };
    };
    const topY = Math.min(T.pts[nR - 1][1], (p.ivy.height ?? 0.6) * H);
    const iv = growIvy(surf, { seed: p.seed, vines: p.ivy.vines ?? 6, height: topY, y0: 0.02, uWrap: Math.PI * 2, du: (y) => 1 / Math.max(0.15, (tf ? tf.radius(y, H) : 0.3)), density: p.ivy.density ?? 22, leafSize: p.ivy.leafSize ?? 0.16, lod });
    for (const st of iv.stems) { const b = bark.idx.n; tubeMesh(bark, st.pts, st.pts.map((_, k) => st.r * (1 - 0.6 * k / st.pts.length)), 4, () => [0, 0, 0], 1, texWorld); tris += (bark.idx.n - b) / 3; }
    ivyOut = newOut(); ivyLeafQuads(ivyOut, iv.leaves, H, 0.3);
  }
  // v19 props: sawn ends get a flat cap (own part, ring texture): a fan over the end ring of the tube
  let cut = null;
  if (cuts.length) {
    const PA = bark.pos.a, C = newOut();
    for (const c of cuts) for (const e of c.ends) {
      const row = c.segs + 1, ring = []; let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < c.segs; j++) { const q = (c.v0 + e * row + j) * 3; ring.push([PA[q], PA[q + 1], PA[q + 2]]); cx += PA[q]; cy += PA[q + 1]; cz += PA[q + 2]; }
      const cen = [cx / c.segs, cy / c.segs, cz / c.segs], a = ring[0], b = ring[Math.floor(c.segs / 4)];
      let nrm = v3.norm(v3.cross(v3.sub(a, cen), v3.sub(b, cen))); const along = e === 0 ? -1 : 1, prev = (c.v0 + (e === 0 ? row : (e - 1) * row)) * 3;
      if (v3.dot(nrm, v3.sub(cen, [PA[prev], PA[prev + 1], PA[prev + 2]])) < 0) nrm = v3.mul(nrm, -1);
      let Rm = 0; for (const q of ring) Rm = Math.max(Rm, v3.dist(q, cen));
      const ex = v3.norm(v3.sub(a, cen)), ey = v3.cross(nrm, ex), base = C.vcount;
      const pushV = (q) => { C.pos.push(...q); C.nrm.push(...nrm); const d = v3.sub(q, cen); C.uv.push(0.5 + v3.dot(d, ex) / (2.1 * Rm), 0.5 + v3.dot(d, ey) / (2.1 * Rm)); C.wind.push(0, 0, 0, 0); C.vcount++; };
      pushV(cen); for (const q of ring) pushV(q);
      for (let j = 0; j < c.segs; j++) { const i0 = base + 1 + j, i1 = base + 1 + ((j + 1) % c.segs); if (along > 0) C.idx.push(base, i0, i1); else C.idx.push(base, i1, i0); }
    }
    cut = finish(C, H); cut.color = new Float32Array(cut.position.length).fill(1);
    // wind order check: flip if the fan faces inward
    for (let t = 0; t < cut.index.length; t += 3) { const [i, j, k] = [cut.index[t], cut.index[t + 1], cut.index[t + 2]], P = cut.position, pa = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], fn = v3.cross(v3.sub([P[j * 3], P[j * 3 + 1], P[j * 3 + 2]], pa), v3.sub([P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], pa)); if (v3.dot(fn, [cut.normal[i * 3], cut.normal[i * 3 + 1], cut.normal[i * 3 + 2]]) < 0) { cut.index[t + 1] = k; cut.index[t + 2] = j; } }
  }
  const barkOut = finish(bark, H);
  barkOut.dark = { ranges: darkRanges, verts: darkV };
  const leafOut = finish(leaves, H);
  leafOut.cardStride = stride;
  bakeColors(barkOut, leafOut, leafVar, p, H, aoSamples);
  const fill = (p.leafFill ?? 0) * (lod === 0 ? 1 : lod === 1 ? 0.5 : 0);
  const leavesF = fill > 0 ? Object.assign(interpolateLeaves(leafOut, fill, p.seed), { cardStride: stride }) : leafOut;
  if (fill > 0) cards = Math.floor(leavesF.position.length / 3 / stride);
  let ivy = null;
  if (ivyOut && ivyOut.vcount) { ivy = finish(ivyOut, H); const n = ivy.position.length / 3, c = new Float32Array(n * 3), ir = makeRng(p.seed + 77); for (let q = 0; q < n / 4; q++) { const k = ir.range(0.72, 1.0), t = ir.signed() * 0.08; for (let v = 0; v < 4; v++) { const o = (q * 4 + v) * 3; c[o] = Math.min(1, k * (1 + t)); c[o + 1] = k; c[o + 2] = Math.min(1, k * (1 - t)); } } ivy.color = c; ivy.cardStride = 4; }
  return {
    bark: barkOut, leaves: leavesF, height: H, crownCenter: cc, ivy, skeleton, pivots, cut, jointsAt,
    stats: { nodes: nodes.length, chains: chainCount, barkTris: tris, joints: welded, leafCards: cards, leafTris: leaves.idx.n / 3 },
  };
}

// v19 density AO (after MTree's density ambient occlusion): occluders are point samples — every leaf card (weight =
// its area) and every wood segment (weight = its silhouette area). A point's occlusion sums, over samples within R,
// weight × clamp(n·dir + 0.5) × e^(−d / (R/2)) / d²: roughly the solid angle of what sits in front of its normal,
// fading with distance. Real crotches, dense crown cores and the shade under big limbs, instead of an ellipsoid guess.
function occlusionField(S, R, soft = 0.17) {
  const s2 = soft * soft, cell = R, grid = new Map(), key = (i, j, k) => ((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) | 0, lam = R * 0.5, R2 = R * R;
  for (let s = 0; s < S.length; s += 4) { const k = key(Math.floor(S[s] / cell), Math.floor(S[s + 1] / cell), Math.floor(S[s + 2] / cell)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(s); }
  return (x, y, z, nx, ny, nz) => {
    let occ = 0; const ci = Math.floor(x / cell), cj = Math.floor(y / cell), ck = Math.floor(z / cell);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (let dk = -1; dk <= 1; dk++) {
      const a = grid.get(key(ci + di, cj + dj, ck + dk)); if (!a) continue;
      for (let q = 0; q < a.length; q++) {
        const s = a[q], dx = S[s] - x, dy = S[s + 1] - y, dz = S[s + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R2 || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), c = (nx * dx + ny * dy + nz * dz) / d + 0.5;
        if (c > 0) occ += S[s + 3] * Math.min(1.5, c) * Math.exp(-d / lam) / (d2 + s2);
      }
    }
    return occ;
  };
}
// Baked vertex colour (COLOR_0): ambient occlusion (density AO, v19; or depth inside the crown ellipsoid with
// aoMode 'crown') + per-card tint variation.
function bakeColors(bark, leaves, leafVar, p, H, woodSamples = []) {
  const ao = p.ao ?? 0.75, dens = (p.aoMode ?? 'density') === 'density';
  const L = leaves.position;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < L.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], L[i + k]); mx[k] = Math.max(mx[k], L[i + k]); }
  const has = L.length > 0;
  const c = has ? mn.map((v, k) => (v + mx[k]) / 2) : [0, H * 0.6, 0];
  const e = has ? mn.map((v, k) => Math.max(0.05, (mx[k] - v) / 2)) : [1, 1, 1];
  const depth = (x, y, z) => Math.hypot((x - c[0]) / e[0], (y - c[1]) / e[1], (z - c[2]) / e[2]); // 0 centre .. ~1 crown surface
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lc = new Float32Array(L.length);
  // density AO: occluder samples = leaf cards + wood; evaluated once per card (at its centre, its own card excluded)
  let field = null, cardOcc = null;
  const AOK = p.aoDensityK ?? 0.14;
  if (dens && woodSamples.length) {
    const LN = leaves.normal, nq = Math.floor(L.length / 12);
    const R = Math.max(0.5, Math.min(3, 0.3 * (has ? Math.max(...e) : H * 0.4)));
    field = occlusionField(woodSamples, R, Math.max(0.08, (p.leafSize ?? 0.3) * 0.6));
    cardOcc = new Float32Array(nq);
    for (let q = 0; q < nq; q++) { const o = q * 12; let nx = 0, ny = 0, nz = 0; for (let v = 0; v < 4; v++) { nx += LN[o + v * 3]; ny += LN[o + v * 3 + 1]; nz += LN[o + v * 3 + 2]; } const l = Math.hypot(nx, ny, nz) || 1; cardOcc[q] = Math.exp(-AOK * field((L[o] + L[o + 3] + L[o + 6] + L[o + 9]) / 4, (L[o + 1] + L[o + 4] + L[o + 7] + L[o + 10]) / 4, (L[o + 2] + L[o + 5] + L[o + 8] + L[o + 11]) / 4, nx / l, ny / l, nz / l)); }
  }
  for (let v = 0; v < L.length / 3; v++) {
    const [tv, br, flower] = leafVar[Math.floor(v / 4)] || [0, 1, false];
    let occ = field ? 0.15 + 0.85 * cardOcc[Math.floor(v / 4)] : 0.28 + 0.72 * sm(0.1, 1.0, depth(L[v * 3], L[v * 3 + 1], L[v * 3 + 2]));
    occ *= 0.85 + 0.15 * Math.min(1, L[v * 3 + 1] / H);
    const a = 1 - ao * (1 - occ) * (flower ? 0.5 : 1);
    const tint = flower ? [1, 1, 1] : [1 + 0.28 * tv, 1 + 0.1 * tv, 1 - 0.22 * tv];
    for (let k = 0; k < 3; k++) lc[v * 3 + k] = Math.min(1, a * br * tint[k]);
  }
  leaves.color = lc;
  const B = bark.position, BN = bark.normal, bc = new Float32Array(B.length), tv = p.barkTint ?? 0.5, alg = p.barkAlgae ?? 0.4;
  for (let v = 0; v < B.length / 3; v++) {
    const x = B[v * 3], y = B[v * 3 + 1], z = B[v * 3 + 2];
    let occ;
    if (field) occ = 0.3 + 0.7 * Math.exp(-AOK * field(x, y, z, BN[v * 3], BN[v * 3 + 1], BN[v * 3 + 2]));
    else { occ = has ? 0.45 + 0.55 * sm(0.2, 1.1, depth(x, y, z)) : 1; if (has) occ = Math.max(occ, 1 - sm(mn[1] - 0.4, mn[1] + 0.3, y)); } // trunk below the crown stays lit
    occ *= 0.62 + 0.38 * Math.min(1, Math.max(0, y) / 0.35); // soil contact darkening
    const a = 1 - ao * (1 - occ);
    // v16: large-scale tone variation across the wood (breaks up the bark tile's repetition on big trunks) and a
    // green algae film low on the shaded (−z) side, darker and greener toward the ground
    const n = 0.5 * Math.sin(x * 1.7 + y * 0.9 + 1.3) * Math.sin(z * 1.9 - y * 0.6 + 0.4) + 0.3 * Math.sin(x * 4.1 - z * 3.3 + y * 2.2) + 0.2 * Math.sin(y * 5.3 + x * 2.9);
    const k = 1 - 0.18 * tv * n, g = alg * sm(1.8, 0.2, y) * sm(0.1, -0.7, BN ? BN[v * 3 + 2] : 0) * (0.6 + 0.4 * Math.sin(x * 3.1 + y * 2.3));
    bc[v * 3] = Math.min(1, a * k * (1 - 0.32 * g)); bc[v * 3 + 1] = Math.min(1, a * k * (1 - 0.04 * g)); bc[v * 3 + 2] = Math.min(1, a * k * (1 - 0.42 * g));
  }
  if (bark.dark) { // dead wood: paler, greyer; hollows: dark
    for (const [a, b] of bark.dark.ranges) for (let v = a; v < b; v++) { const m = (bc[v * 3] + bc[v * 3 + 1] + bc[v * 3 + 2]) / 3; bc[v * 3] = Math.min(1, m * 1.18); bc[v * 3 + 1] = Math.min(1, m * 1.15); bc[v * 3 + 2] = Math.min(1, m * 1.12); }
    const D = bark.dark.verts; for (let i = 0; i < D.length; i += 2) { const v = D[i], k = 1 - 0.85 * D[i + 1]; bc[v * 3] *= k; bc[v * 3 + 1] *= k * 0.97; bc[v * 3 + 2] *= k * 0.95; }
    delete bark.dark;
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
// whorled spruce (SmartCore TreeGrower): stem + whorls of drooping boughs hung with curtains of needle sprays
TREE_PRESETS['Spruce (whorled)'] = { ...TREE_PRESETS['Norway spruce (drop + climb)'], mode: 'whorl', seed: 17, height: 11, spread: 4.4, whorlStep: 1, boughs: 6, droop: 0.42, hanging: 1, leafSize: 0.55, leafDensity: 1, leafMaxRadius: 0.04, leavesPerNode: 3, leafAngle: 30, twigRadius: 0.005, simplify: 3, radialSegs: 6 };
// ---- thick trunks (v16): recursive growth + a set trunk form (see trunkForm) ----
const TK = (o) => R({ simplify: 2, radialSegs: 12, twigRadius: 0.014, pipeExp: 2.1, barkTexWorld: 2.2, ...o });
Object.assign(TREE_PRESETS, {
  'Ancient oak': TK({ seed: 71, lengths: [3.4, 7.5, 3.0, 1.1], children: [7, 7, 6], angles: [0, 64, 50, 45], starts: [0, 0.6, 0.25, 0.2], gnarls: [0.05, 0.1, 0.14, 0.16], sections: [8, 12, 6, 3], droop: 0.35, climb: 0.45, force: 0, trunk: { form: 'oak', radius: 0.8, flare: 0.9, lobes: 6, depth: 0.6, lobeH: 1.5, lumps: 0.09, limb: 2.4, limbFrac: 0.42 }, branch: { on: true, leaves: 48, twigs: 6 }, cardOut: 0.45, barkStyle: 'oak', leafStyle: 'broadleaf', leafHue: 100, leafSize: 1.45, leafDensity: 0.75, leavesPerNode: 2, leafMaxRadius: 0.04, leafTintVar: 0.3, crossedCards: false }),
  'Baobab': TK({ seed: 73, lengths: [7.5, 2.8, 1.3, 0.45], children: [9, 4, 3], angles: [0, 58, 42, 40], starts: [0, 0.9, 0.2, 0.2], gnarls: [0.01, 0.12, 0.18, 0.2], sections: [10, 6, 4, 3], force: 0.012, trunk: { form: 'baobab', radius: 1.45, flare: 0.25, lumps: 0.05, limb: 2.8, limbFrac: 0.42 }, barkStyle: 'smooth', barkHue: 18, barkTexWorld: 3, leafStyle: 'broadleaf', leafHue: 92, leafSize: 0.38, leafDensity: 0.6, leavesPerNode: 2, leafMaxRadius: 0.035 }),
  'Kapok (rainforest giant)': TK({ seed: 79, lengths: [24, 9, 3.4, 1.0], children: [7, 6, 5], angles: [0, 80, 55, 45], starts: [0, 0.82, 0.3, 0.2], gnarls: [0.008, 0.06, 0.12, 0.15], sections: [18, 10, 6, 3], droop: 0.25, climb: 0.35, force: 0, trunk: { form: 'buttress', radius: 1.25, flare: 0.3, lobes: 7, depth: 2.4, lobeH: 6, lumps: 0.03, limb: 2.0, limbFrac: 0.35 }, branch: { on: true, leaves: 44, twigs: 6 }, cardOut: 0.5, barkStyle: 'smooth', barkHue: 40, barkTexWorld: 2.6, leafStyle: 'broadleaf', leafHue: 108, leafSize: 1.9, leafDensity: 0.7, leavesPerNode: 2, leafMaxRadius: 0.045, crossedCards: false }),
  'Old olive': TK({ seed: 83, stems: 2, stemSpread: 0.3, stemLean: 0.9, lean: 0.15, lengths: [2.4, 2.6, 1.3, 0.45], children: [5, 5, 4], angles: [0, 52, 45, 40], starts: [0, 0.5, 0.3, 0.2], gnarls: [0.14, 0.18, 0.2, 0.2], sections: [9, 8, 5, 3], trunk: { form: 'gnarled', radius: 0.4, flare: 0.6, lobes: 4, depth: 0.6, twist: 1.1, lumps: 0.12, limb: 1.9, limbFrac: 0.32 }, barkStyle: 'oak', barkHue: 34, barkTexWorld: 1.4, leafStyle: 'sage', leafHue: 85, leafTintVar: 0.1, leafSize: 0.34, leafDensity: 0.85, leavesPerNode: 2, leafMaxRadius: 0.026 }),
  'Twisted juniper': TK({ seed: 89, lean: 0.3, forceDir: [1, 0.25, 0.1], force: 0.02, lengths: [3.2, 2.4, 1.0, 0.35], children: [7, 5, 3], angles: [0, 55, 48, 40], starts: [0, 0.35, 0.25, 0.2], gnarls: [0.12, 0.16, 0.18, 0.18], sections: [10, 7, 5, 3], trunk: { form: 'gnarled', radius: 0.34, flare: 0.5, lobes: 5, depth: 0.75, twist: 2.2, lumps: 0.1, limb: 1.8, limbFrac: 0.3 }, barkStyle: 'shagbark', barkHue: 22, barkTexWorld: 1.2, leafStyle: 'needle', leafHue: 150, leafSize: 0.34, leafDensity: 0.75, leafAngle: 22, leafAspect: 0.85, leafTintVar: 0.1, leafMaxRadius: 0.025 }),
});
// ---- full + fast (v16): leafy branch cards (one card = a painted branch) and clumped canopies ----
const BR = { on: true, leaves: 44, twigs: 5 };
Object.assign(TREE_PRESETS, {
  'Oak (branch cards)': { ...TREE_PRESETS['Broadleaf (oak)'], seed: 9, branch: BR, crossedCards: false, leafSize: 1.1, leafDensity: 0.6, leavesPerNode: 1, cardOut: 0.45, normalBlend: 0.8 },
  'Linden (branch cards)': R({ seed: 91, lengths: [5, 3.4, 1.5, 0.5], children: [10, 5, 4], angles: [0, 55, 48, 42], starts: [0, 0.3, 0.25, 0.2], gnarls: [0.02, 0.07, 0.11, 0.14], sections: [10, 8, 5, 3], force: 0.006, branch: { on: true, leaves: 36, twigs: 6 }, cardOut: 0.5, crossedCards: false, leafStyle: 'broadleaf', leafHue: 95, leafSize: 1.05, leafDensity: 0.7, leavesPerNode: 1, leafMaxRadius: 0.028, barkStyle: 'beech', barkHue: 22 }),
  'Chestnut (clumped)': R({ seed: 93, canopy: 'clumps', lengths: [4, 4, 1.8, 0.6], children: [8, 6, 4], angles: [0, 55, 48, 42], starts: [0, 0.35, 0.25, 0.2], gnarls: [0.04, 0.09, 0.12, 0.15], sections: [10, 8, 5, 3], force: 0.004, branch: { on: true, leaves: 40, twigs: 5 }, leafStyle: 'broadleaf', leafHue: 102, leafSize: 0.5, leafDensity: 0.6, leafMaxRadius: 0.03, barkStyle: 'oak', clumpSize: 0 }),
  'Elm (clumped)': R({ seed: 97, canopy: 'clumps', lengths: [3.2, 6, 2.2, 0.6], children: [5, 6, 4], angles: [0, 32, 45, 42], starts: [0, 0.8, 0.3, 0.2], gnarls: [0.03, 0.06, 0.12, 0.15], sections: [8, 10, 6, 3], force: 0.004, droop: 0.25, branch: { on: true, leaves: 40, twigs: 5 }, leafStyle: 'broadleaf', leafHue: 98, leafSize: 0.5, leafDensity: 0.6, leafMaxRadius: 0.03, barkStyle: 'oak', barkHue: 24 }),
  // ---- anime (painted clumps) ----
  'Anime oak': { ...TREE_PRESETS['Broadleaf (oak)'], seed: 15, canopy: 'anime', leafHue: 112, animeLight: 14, clumpSize: 1.5, clumpLump: 0.2 },
  'Anime camphor (round)': R({ seed: 101, canopy: 'anime', clumpSize: 1.4, lengths: [3, 4.2, 1.8, 0.6], children: [7, 6, 4], angles: [0, 48, 45, 40], starts: [0, 0.45, 0.25, 0.2], gnarls: [0.05, 0.09, 0.12, 0.15], sections: [9, 8, 5, 3], force: 0.006, leafHue: 112, leafSize: 0.36, leafDensity: 0.6, barkStyle: 'smooth', barkHue: 24, animeSat: 0.6, trunk: { form: 'oak', radius: 0.42, flare: 0.7, lobes: 5, depth: 0.45, lobeH: 0.9, lumps: 0.05, limb: 1.8, limbFrac: 0.3 } }),
  'Anime cherry blossom': R({ seed: 103, canopy: 'anime', clumpSize: 1.3, lengths: [2.4, 3.6, 1.6, 0.55], children: [6, 6, 4], angles: [0, 58, 48, 40], starts: [0, 0.5, 0.25, 0.2], gnarls: [0.06, 0.1, 0.13, 0.15], sections: [8, 8, 5, 3], force: -0.004, leafHue: 342, animeShadow: 28, animeLight: -14, animeSat: 0.5, animeLift: 2.1, leafSize: 0.32, leafDensity: 0.65, barkStyle: 'cherry', barkHue: 20, trunk: { form: 'gnarled', radius: 0.26, flare: 0.5, lobes: 3, depth: 0.3, twist: 0.6, lumps: 0.06, limb: 1.6, limbFrac: 0.3 } }),
  'Anime spruce': { ...TREE_PRESETS['Spruce (whorled)'], seed: 21, canopy: 'anime', leafHue: 150, clumpSize: 1.3, clumpSquash: 0.5, animeShadow: 45, animeLight: 30, animeSat: 0.5 },
});
// v19: species presets use their own procedural leaf (core/procleaf.js)
for (const [n, ln] of [['Broadleaf (oak)', 'oak'], ['European beech', 'beech'], ['Linden (branch cards)', 'linden'], ['Chestnut (clumped)', 'chestnut'], ['Elm (clumped)', 'elm'], ['Aspen (recursive)', 'aspen'], ['Birch (tall)', 'birch'], ['Shagbark hickory', 'elliptic'], ['Oak (branch cards)', 'oak'], ['Ancient oak', 'oak']]) Object.assign(TREE_PRESETS[n], { leafStyle: 'proc', leafShapeName: ln, leafShape: structuredClone(LEAF_SHAPES[ln]) });
TREE_PRESETS['Anime round bush'] = { ...TREE_PRESETS['Rounded shrub'], seed: 17, canopy: 'anime', leafHue: 115, clumpSize: 0.55, animeSat: 0.6 };
TREE_PRESETS['Anime azalea'] = { ...TREE_PRESETS['Azalea'], seed: 19, canopy: 'anime', leafHue: 328, clumpSize: 0.45, animeShadow: 26, animeLight: -12, animeSat: 0.5, animeLift: 2 };
TREE_PRESETS['Ivy wall'] = { mode: 'wall', seed: 7, wallWidth: 3, wallHeight: 2.4, cover: 0.85, vines: 9, density: 40, leafSize: 0.19, side: 2.4, branch: 0.9, showWall: true, ivyHue: 118, impostor: false, ao: 0.75, leafStyle: 'ivy', leafHue: 118, barkStyle: 'smooth' };
TREE_PRESETS['Ancient oak'] = { ...TREE_PRESETS['Ancient oak'], barkStyle: 'oak_thick', roots: 7, rootReach: 3, deadwood: 0.12, ivy: { on: true, height: 0.35, vines: 7, density: 22, leafSize: 0.16 }, trunk: { ...TREE_PRESETS['Ancient oak'].trunk, hollow: 0.55 } };
TREE_PRESETS['Kapok (rainforest giant)'] = { ...TREE_PRESETS['Kapok (rainforest giant)'], roots: 6, rootReach: 5 };
TREE_PRESETS['Old olive'] = { ...TREE_PRESETS['Old olive'], deadwood: 0.15, roots: 4, rootReach: 1.2, trunk: { ...TREE_PRESETS['Old olive'].trunk, hollow: 0.4 } };
TREE_PRESETS['Dead snag'] = TK({ seed: 113, leaves: false, deadwood: 0.6, lengths: [6, 3.2, 1.4, 0.4], children: [7, 4, 3], angles: [0, 55, 45, 40], starts: [0, 0.45, 0.3, 0.2], gnarls: [0.04, 0.1, 0.14, 0.15], sections: [10, 7, 5, 3], trunk: { form: 'oak', radius: 0.45, flare: 0.6, lobes: 5, depth: 0.4, lobeH: 1, lumps: 0.08, limb: 1.8, limbFrac: 0.35, hollow: 0.7 }, roots: 5, rootReach: 1.6, barkStyle: 'shagbark', barkHue: 10, ivy: { on: true, height: 0.55, vines: 5, density: 20, leafSize: 0.15 } });
// ---- Weber & Penn species (v19): the paper's generator with 20 species tables (core/wpspecies.js) ----
const WP_PRESET_NAMES = [];
// (needle species keep the needle-spray atlas and cross their cards; broadleaves become sprig cards past the budget)
const WP_LEAF = { 'Quaking aspen': 'aspen', 'California black oak': 'oak', 'Black tupelo': 'tupelo', 'Cambridge oak': 'oak', Apple: 'elliptic', 'Hill cherry': 'cherry', Sassafras: 'sassafras', 'Silver birch': 'birch', 'Lombardy poplar': 'poplar', 'Weeping willow': 'willow', 'Weeping willow (paper original)': 'willow', Bamboo: 'willow', 'Sphere topiary': 'ovate' };
for (const [name, sp] of Object.entries(WP_SPECIES)) {
  const nm = `${name} (W&P)`; WP_PRESET_NAMES.push(nm);
  const ln = WP_LEAF[name]; // v19: each broadleaf species gets its own procedural leaf (sprig cards of it)
  TREE_PRESETS[nm] = { ...TREE_PRESETS['Broadleaf (oak)'], mode: 'wp', seed: 7, wp: { ...structuredClone(WP_DEF), ...structuredClone(sp.wp), leafBlosNum: sp.wp.leafBlosNum ?? sp.wp.leaves ?? WP_DEF.leafBlosNum }, wpDetail: 0.5, leafCards: 2600, wpScale: 1, wpLeafScale: 1.25, leafStyle: sp.leafStyle, barkStyle: sp.barkStyle, leafHue: sp.leafHue, sprigShape: sp.leafStyle === 'needle' ? null : ln ? 'proc' : sp.sprigShape, ...(ln ? { leafShapeName: ln, leafShape: structuredClone(LEAF_SHAPES[ln]), ...(sp.leafStyle !== 'flowering' ? { leafStyle: 'proc' } : {}) } : {}), leafDensity: 1, leavesPerNode: 1, leafMaxRadius: 0, twigRadius: 0.004, cullTwigs: 2.5, wpMaxNodes: 4500, radialSegs: 9, simplify: 3, barkTexWorld: 1.2, normalBlend: 0.7, leafAngle: 40, leafDroop: 0.1, leafHang: sp.leafStyle === 'willow' && !sp.barkHue, crossedCards: sp.leafStyle === 'needle', flowerRatio: sp.flowerRatio ?? 0, flowerHue: sp.flowerHue ?? 330, ...(sp.barkHue ? { barkHue: sp.barkHue } : {}) };
}
const BUSH_PRESETS = ['Rounded shrub', 'Boxwood hedge', 'Flowering bush', 'Fern clump', 'Juniper', 'Hydrangea', 'Holly', 'Blueberry', 'Rose bush', 'Sage scrub', 'Azalea', 'Hazel', 'Salal', 'Rosemary', 'Thorn scrub', 'Creosote bush', 'EZ bush (recursive)', 'Climbing rose (trellis)', 'Ivy wall', 'Anime round bush', 'Anime azalea'];

// ---- ivy wall (v17, Bushes → mode 'wall'): vines over a vertical wall plane (x across, y up, wall face at z = 0) ----
function generateWallIvy(p, lod = 0) {
  const W = p.wallWidth ?? 3, Hh = p.wallHeight ?? 2.4, bark = newOut(), leaves = newOut();
  const iv = growIvy((u, y) => ({ pos: [u, y, 0.015], n: [0, 0, 1] }), { seed: p.seed, vines: p.vines ?? 7, height: Hh * (p.cover ?? 0.85), y0: 0.02, uSpan: [-W / 2, W / 2], density: p.density ?? 26, leafSize: p.leafSize ?? 0.15, side: p.side ?? 1.4, branch: p.branch ?? 0.5, lod });
  for (const st of iv.stems) tubeMesh(bark, st.pts, st.pts.map((_, k) => st.r * (1 - 0.6 * k / st.pts.length)), 4, () => [0.5, 0.1, 0], 1, 0.3);
  ivyLeafQuads(leaves, iv.leaves, Hh, 0.1);
  const b = finish(bark, Hh), l = finish(leaves, Hh);
  b.color = new Float32Array(b.position.length).fill(0.8);
  const n = l.position.length / 3, c = new Float32Array(n * 3), ir = makeRng(p.seed + 77);
  for (let q = 0; q < n / 4; q++) { const k = ir.range(0.7, 1.0), t = ir.signed() * 0.08; for (let v = 0; v < 4; v++) { const o = (q * 4 + v) * 3; c[o] = Math.min(1, k * (1 + t)); c[o + 1] = k; c[o + 2] = Math.min(1, k * (1 - t)); } }
  l.color = c; l.cardStride = 4;
  return { stems: b, leaves: l, height: Hh, stats: { vines: iv.stems.length, leafCards: n / 4, tris: (b.index.length + l.index.length) / 3 } };
}
// a simple stone wall behind the ivy (optional part): one box, vertex-coloured courses of stones
function wallMesh(p) {
  const W = p.wallWidth ?? 3, Hh = p.wallHeight ?? 2.4, D = 0.25, rng = makeRng(p.seed + 5), P = [], N = [], C = [], I = [], UV = [], WD = [];
  const quad = (a, b, c, d, n, col) => { const o = P.length / 3; for (const q of [a, b, c, d]) { P.push(...q); N.push(...n); C.push(...col); UV.push(0, 0); WD.push(0, 0, 0, 0); } I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
  const rows = Math.round(Hh / 0.3);
  for (let r = 0; r < rows; r++) { let x = -W / 2; const y0 = (r / rows) * Hh, y1 = ((r + 1) / rows) * Hh; while (x < W / 2) { const w = Math.min(W / 2 - x, rng.range(0.35, 0.7)), k = rng.range(0.16, 0.27); quad([x, y0, 0], [x + w, y0, 0], [x, y1, 0], [x + w, y1, 0], [0, 0, 1], [k, k * 0.95, k * 0.86]); x += w; } }
  const g = 0.2; quad([-W / 2, Hh, -D], [W / 2, Hh, -D], [-W / 2, Hh, 0], [W / 2, Hh, 0], [0, 1, 0], [g, g, g]);
  quad([W / 2, 0, -D], [-W / 2, 0, -D], [W / 2, Hh, -D], [-W / 2, Hh, -D], [0, 0, -1], [g, g, g]);
  quad([-W / 2, 0, -D], [-W / 2, 0, 0], [-W / 2, Hh, -D], [-W / 2, Hh, 0], [-1, 0, 0], [g, g, g]);
  quad([W / 2, 0, 0], [W / 2, 0, -D], [W / 2, Hh, 0], [W / 2, Hh, -D], [1, 0, 0], [g, g, g]);
  return { position: new Float32Array(P), normal: new Float32Array(N), color: new Float32Array(C), uv: new Float32Array(UV), wind: new Float32Array(WD), index: new Uint32Array(I) };
}
// grow the branch graph of a tree preset (mode 'sc' | 'ls' | 'rec' | 'whorl'; palms and succulents have their own builders)
function growTree(p) {
  if (p.mode === 'wall') return null;
  return p.mode === 'ls' ? growLSystem(p) : p.mode === 'rec' ? growRecursive(p) : p.mode === 'whorl' ? growWhorl(p) : p.mode === 'wp' ? growWeberPenn(p) : growSpaceColonization(p);
}
const generateTree = (p, lod = 0) => meshTree(growTree(p), p, lod);

// ---------- v19: flat shading (low-poly / PSX look): unweld so every triangle has its own face normal ----------
function flatShade(g) {
  const I = g.index, n = I.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), out = { position: P, normal: N, index: new Uint32Array(n).map((_, i) => i) };
  for (const [k, w] of [['uv', 2], ['wind', 4], ['color', g.colorSize || 3], ['elem', 1]]) if (g[k]) { const A = new Float32Array(n * w); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) A[i * w + c] = g[k][I[i] * w + c]; out[k] = A; }
  if (g.colorSize) out.colorSize = g.colorSize;
  for (let t = 0; t < n; t += 3) {
    for (let v = 0; v < 3; v++) for (let c = 0; c < 3; c++) P[(t + v) * 3 + c] = g.position[I[t + v] * 3 + c];
    const a = [P[t * 3], P[t * 3 + 1], P[t * 3 + 2]], fn = v3.norm(v3.cross(v3.sub([P[t * 3 + 3], P[t * 3 + 4], P[t * 3 + 5]], a), v3.sub([P[t * 3 + 6], P[t * 3 + 7], P[t * 3 + 8]], a)));
    for (let v = 0; v < 3; v++) N.set(fn, (t + v) * 3);
  }
  return { ...g, ...out, cardStride: g.cardStride };
}
// ---------- v19: age (0.15 sapling … 1 mature) as a parameter transform; season-free ----------
function ageParams(p) {
  const a = Math.max(0.1, Math.min(1, p.age ?? 1)); if (a >= 0.999) return p;
  const q = structuredClone(p), k = 0.3 + 0.7 * a;
  if (q.mode === 'rec') {
    q.lengths = q.lengths.map((l, i) => l * (i === 0 ? k : 0.35 + 0.65 * a)); q.children = q.children.map((c, i) => Math.max(1, Math.round(c * (i === 0 ? 0.5 + 0.5 * a : 0.4 + 0.6 * a))));
    if (a < 0.45) q.levels = Math.max(1, (q.levels ?? 3) - 1);
    q.gnarls = q.gnarls.map((g) => g * (0.5 + 0.5 * a));
  } else if (q.mode === 'sc') { q.crownRadius *= k; q.crownHeight *= k; q.trunkHeight *= k; q.attractors = Math.round(q.attractors * (0.35 + 0.65 * a)); q.influence *= 0.6 + 0.4 * a; }
  else if (q.mode === 'whorl') { q.height *= k; q.spread *= k; }
  if (q.trunk?.form && q.trunk.form !== 'none') q.trunk = { ...q.trunk, radius: q.trunk.radius * (0.2 + 0.8 * a * a), lobeH: (q.trunk.lobeH ?? 1.2) * k, hollow: a < 0.6 ? 0 : q.trunk.hollow };
  if (a < 0.6) { q.deadwood = 0; q.roots = Math.round((q.roots ?? 0) * a); if (q.ivy) q.ivy = { ...q.ivy, on: false }; }
  q.leafSize *= 0.75 + 0.25 * a;
  return q;
}
// ---------- v19 props from any tree: a stump (trunk sawn at `cutHeight`) or a fallen log (trunk + broken limb stubs,
// sawn at both ends), after Infinigen's deformed trees and Cosmo Tree Gen's stump roadmap ----------
function propNodes(nodes, p) {
  const r = computeRadii(nodes, p), out = [], H = nodes.reduce((m, n) => Math.max(m, n.pos[1]), 0.1);
  const add = (pos, parent, rr, extra = {}) => { const i = out.length; out.push({ pos, parent, children: [], r: rr, ...extra }); if (parent >= 0) out[parent].children.push(i); return i; };
  const next = (n) => { const ch = nodes[n].children; if (!ch.length) return -1; const s = ch.find((c) => nodes[c].sid !== undefined && nodes[c].sid === nodes[n].sid); if (s !== undefined) return s; let m = ch[0]; for (const c of ch) if (r[c] > r[m]) m = c; return m; };
  const top = p.prop === 'stump' ? (p.cutHeight ?? 0.6) : Math.min(H * 0.8, p.logLength ?? 4);
  let n = 0, cur = add(nodes[0].pos.slice(), -1, r[0], { sid: 1 });
  while (true) {
    const m = next(n); if (m < 0) break;
    const a = nodes[n].pos, b = nodes[m].pos;
    if (b[1] >= top) { const t = (top - a[1]) / Math.max(1e-4, b[1] - a[1]); add(v3.lerp(a, b, Math.max(0, Math.min(1, t))), cur, r[n] + (r[m] - r[n]) * t, { sid: 1 }); break; }
    if (p.prop === 'log') for (const c of nodes[n].children) if (c !== m && r[c] > p.twigRadius * 3) { // broken limb stubs
      const d = v3.norm(v3.sub(nodes[c].pos, a)), L = Math.min(0.5, 0.15 + 2.5 * r[c]);
      const s0 = add(v3.add(a, v3.mul(d, r[n] * 0.6)), cur, r[c], { sid: 100 + c }); add(v3.add(a, v3.mul(d, r[n] * 0.6 + L)), s0, r[c] * 0.9, { sid: 100 + c, cut: true });
    }
    cur = add(b.slice(), cur, r[m], { sid: 1 }); n = m;
  }
  for (const q of out) q.leafN = 0;
  return out;
}
// lay a log's geometry on the ground: trunk axis (y) → along x, sunk by a fifth of its radius
function layDown(g, R) {
  const P = g.position, N = g.normal, out = { ...g, position: new Float32Array(P.length), normal: N ? new Float32Array(N.length) : undefined, wind: g.wind ? new Float32Array(g.wind.length) : undefined };
  for (let i = 0; i < P.length; i += 3) { out.position[i] = P[i + 1]; out.position[i + 1] = -P[i] + R * 0.8; out.position[i + 2] = P[i + 2]; if (N) { out.normal[i] = N[i + 1]; out.normal[i + 1] = -N[i]; out.normal[i + 2] = N[i + 2]; } }
  return out;
}

return { WIND_ENCODING, growSpaceColonization, growLSystem, trellisNearest, growRecursive, growWhorl, trellisMesh, interpolateLeaves, meshTree, occlusionField, TREE_PRESETS, BUSH_DEFAULTS, WP_PRESET_NAMES, BUSH_PRESETS, generateWallIvy, wallMesh, growTree, generateTree, flatShade, ageParams, propNodes, layDown }; })();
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
    // tussocks (SmartCore SmartGrass): a share of the clumps are fuller, longer and greener than the grass round them
    const tus = (P.tussocks ?? 0) > 0 && ((c.dir * 7.1347) % 1) < P.tussocks ? 1 : 0;
    x += wrap(c.x - x) * (pull + 0.35 * tus); z += wrap(c.z - z) * (pull + 0.35 * tus);
    if (tile) { x = ((x + R) % S + S) % S - R; z = ((z + R) % S + S) % S - R; }
    else { const rr2 = Math.hypot(x, z); if (rr2 > R) { x *= R / rr2; z *= R / rr2; } }
    const edge = Math.min(1, d / (cell * 0.75));
    let fade = 1; // soft patch edge (Terra): scale → 0 across a noise-perturbed band instead of a hard circle
    if (!tile && (P.edgeFade ?? 0) > 0) { const rr = Math.hypot(x, z) / R, nz = vnoise(x * 2.3 + P.seed, z * 2.3) - 0.5; fade = Math.min(1, Math.max(0, (1 - rr + nz * (P.edgeNoise ?? 0.5) * P.edgeFade) / P.edgeFade)); fade = fade * fade * (3 - 2 * fade); if (fade < 0.18) continue; }
    const base = lerp(P.scaleMin ?? 0.85, P.scaleMax ?? 1.15, lerp(rs, c.h, hv)) * (1 - hv * 0.35 * edge * edge);
    const yaw = c.dir + (ry * 2 - 1) * Math.PI * (1 - align);
    const tj = (rt * 2 - 1) * (P.tintJitter ?? 0.1) + c.tint * ct, b = 0.92 + 0.14 * rb;
    const tg = tus ? [0.92, 1.06, 0.9] : [1, 1, 1], tsc = tus ? 1 + 0.4 * (1 - edge) : 1;
    out.push({ variant: rv < cv ? c.v : Math.floor(rr * K), x, z, yaw, scale: base * fade * tsc, tint: [b * (1 + tj) * tg[0], b * (1 + tj * 0.3) * tg[1], b * (1 - tj * 0.6) * tg[2]] });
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
  'Wild tall grass': { ...gbase, tussocks: 0.3, count: 160, patchRadius: 1.8, blades: 22, clumpRadius: 0.06, heightMin: 0.55, heightMax: 1.0, width: 0.007, bend: 0.75, spread: 30, lean: 0.5, dryTips: 0.3, headType: 'seed', headRatio: 0.15, stalkHeight: 1.2, headLen: 0.08, headColor: { h: 35, s: 0.3, l: 0.55 } },
  'Golden field (Tsushima)': { ...gbase, count: 260, patchRadius: 2, clumpCell: 0.7, clumpPull: 0.35, clumpAlign: 0.85, clumpHeight: 0.55, clumpTint: 0.2, blades: 16, clumpRadius: 0.05, heightMin: 0.6, heightMax: 1.05, width: 0.008, bend: 0.85, lean: 0.7, sag: 1.2, spread: 18, fold: 0.8, dryTips: 0.45, headType: 'plume', headRatio: 0.08, stalkHeight: 1.12, headLen: 0.09, headWeight: 0.6, translucency: 0.5, baseColor: { h: 62, s: 0.4, l: 0.3 }, tipColor: { h: 46, s: 0.55, l: 0.62 }, dryColor: { h: 40, s: 0.5, l: 0.72 }, headColor: { h: 36, s: 0.35, l: 0.66 } },
  'Prairie': { ...gbase, count: 220, patchRadius: 1.8, clumpCell: 0.6, clumpAlign: 0.75, clumpHeight: 0.5, blades: 20, clumpRadius: 0.06, heightMin: 0.45, heightMax: 0.95, width: 0.006, bend: 0.9, lean: 0.6, dryTips: 0.55, headType: 'seed', headRatio: 0.18, headLen: 0.07, translucency: 0.42, headColor: { h: 40, s: 0.35, l: 0.82 }, baseColor: { h: 45, s: 0.45, l: 0.25 }, tipColor: { h: 48, s: 0.5, l: 0.6 }, dryColor: { h: 45, s: 0.55, l: 0.74 } },
  'Wheat field': { ...gbase, count: 200, patchRadius: 1.6, tileable: true, clumpCell: 0.8, clumpPull: 0.05, clumpAlign: 0.9, clumpHeight: 0.15, clumpVariant: 0.2, blades: 5, clumpRadius: 0.02, heightMin: 0.55, heightMax: 0.7, width: 0.008, bend: 0.15, lean: 0.2, spread: 8, twist: 0.4, headType: 'wheat', headRatio: 0.6, headWeight: 0.5, stalkHeight: 1.35, headLen: 0.08, awns: true, hueJitter: 3, translucency: 0.38, baseColor: { h: 48, s: 0.5, l: 0.42 }, tipColor: { h: 45, s: 0.6, l: 0.62 }, headColor: { h: 42, s: 0.65, l: 0.6 } },
  'Reeds & cattails': { ...gbase, count: 70, patchRadius: 1.4, clumpCell: 0.45, clumpPull: 0.5, clumpAlign: 0.3, blades: 14, clumpRadius: 0.08, heightMin: 1.1, heightMax: 1.7, width: 0.012, bend: 0.25, lean: 0.15, spread: 12, twist: 1.2, taper: 2.2, fold: 0.9, headType: 'cattail', headRatio: 0.2, stalkHeight: 1.05, headLen: 0.22, headWeight: 0.1, translucency: 0.45, dew: 0.15, baseColor: { h: 95, s: 0.45, l: 0.22 }, tipColor: { h: 80, s: 0.45, l: 0.42 }, headColor: { h: 25, s: 0.55, l: 0.22 } },
  'Savanna dry grass': { ...gbase, count: 200, patchRadius: 1.8, blades: 20, clumpRadius: 0.06, heightMin: 0.35, heightMax: 0.75, width: 0.005, bend: 0.65, spread: 35, dryTips: 0.8, headType: 'seed', headRatio: 0.1, translucency: 0.3, headColor: { h: 35, s: 0.4, l: 0.6 }, baseColor: { h: 70, s: 0.35, l: 0.32 }, tipColor: { h: 45, s: 0.45, l: 0.6 }, dryColor: { h: 40, s: 0.4, l: 0.7 } },
  'Tundra (windswept)': { ...gbase, tussocks: 0.35, count: 380, patchRadius: 1.4, tileable: true, clumpCell: 0.3, clumpAlign: 0.95, clumpHeight: 0.4, blades: 16, clumpRadius: 0.04, heightMin: 0.06, heightMax: 0.16, width: 0.004, bladeSegs: 4, bend: 0.85, lean: 0.9, sag: 0.5, spread: 30, dryTips: 0.5, headType: 'seed', headRatio: 0.06, headLen: 0.02, translucency: 0.25, dew: 0.2, baseColor: { h: 100, s: 0.15, l: 0.25 }, tipColor: { h: 80, s: 0.15, l: 0.6 }, dryColor: { h: 60, s: 0.12, l: 0.78 }, headColor: { h: 60, s: 0.1, l: 0.85 } },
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
const BARK_DEPTH = { smooth: 0.012, beech: 0.015, birch: 0.02, aspen: 0.02, plane: 0.025, cherry: 0.025, eucalyptus: 0.025, palm: 0.05, pine: 0.05, oak_thick: 0.07, oak_anime: 0.08, oak: 0.08, mossy: 0.08, redwood: 0.08, shagbark: 0.09, cork: 0.1 };
function barkTexel(style, seed = 1) {
  const s = seed * 7 + style.length * 131;
  // lichen (v16): crustose patches (pale grey-green with a brighter rim and speckles) plus small yellow-orange
  // rosettes, only on raised bark (ridge tops / plates), never in the fissures
  const LC = cells(9, 18, s + 41);
  const lichen = (u, v, o, amt, top = 1) => {
    if (amt <= 0) return;
    const f = fbm(u, v, 6, 12, 4, s + 9), patch = ss(0.56, 0.64, f) * top, rim = ss(0.54, 0.57, f) * (1 - ss(0.6, 0.66, f));
    const sp = nz(u, v, 160, 320, s + 10);
    mixv(o, 0.6 + 0.08 * sp, 0.64 + 0.06 * sp, 0.52, patch * amt * (0.75 + 0.25 * sp)); mixv(o, 0.76, 0.78, 0.66, rim * amt * 0.6 * top);
    vor(LC, u + 0.02 * (sp - 0.5), v); if (hash(VR.id, 7, s) < 0.1 * amt) { const d = ss(0.2 + 0.06 * sp, 0.06, VR.d1) * top; mixv(o, 0.78, 0.6, 0.22, d * 0.85); o.h += 0.01 * d; }
    o.h += 0.012 * patch * amt; o.ro = mix(o.ro, 0.97, patch * amt);
  };
  // ---- furrowed barks (v16 rewrite): warped, stretched Voronoi plates with rounded shoulders, fissures whose
  // width and depth vary plate by plate, fine cracks across the plates, fibrous striations along the trunk, warm
  // inner-bark walls, weathered grey tops, grit and lichen. One model, tuned per species.
  const furrowed = (P) => {
    P = { rag: 0.03, ...P };
    const C = cells(P.nx, P.ny, s + 3), C2 = cells(P.nx * 2, P.ny * 2, s + 5, 0.8);
    return (u, v, o) => {
      const wu = u + P.warp * (fbm(u, v, 3, 6, 3, s + 1) - 0.5), wv = v + P.warp * 0.6 * (fbm(u, v, 2, 4, 3, s + 2) - 0.5);
      vor(C, wu, wv, 1, P.ax); const id = VR.id, e = (VR.d2 - VR.d1) * 0.5 + P.rag * (fbm(u, v, 16, 32, 2, s + 15) - 0.5), along = v * C.ny - VR.cy;
      const wvar = 0.6 + 0.8 * fbm(u, v, 4, 8, 2, s + 4), w = P.w * wvar, cellDepth = 0.7 + 0.3 * hash(id, 3, s);
      const fiss = 1 - ss(0, w, e), shoulder = Math.pow(ss(0, w * 3.2, e), 0.55);
      vor(C2, wu + 0.013, wv, 1, P.ax * 1.3); const e2 = (VR.d2 - VR.d1) * 0.5, crack = (1 - ss(0, w * 0.45, e2)) * shoulder * P.crack;
      const fib = vn(wu * P.fib, wv * 8, P.fib, 8, s + 6), fib2 = vn(wu * P.fib * 0.33, wv * 4, Math.round(P.fib * 0.33), 4, s + 7);
      const tilt = (hash(id, 4, s) - 0.5) * along * P.tilt, grit = nz(u, v, 128, 256, s + 8);
      let h = 0.12 + 0.66 * shoulder + 0.07 * tilt * shoulder + P.fibH * (0.65 * fib + 0.35 * fib2 - 0.5) * shoulder - 0.5 * fiss * cellDepth * P.depth - 0.12 * crack + 0.015 * (grit - 0.5);
      if (P.terrace) h += P.terrace * Math.floor(3 * fbm(u, v, 6, 12, 2, s + 12) + hash(id, 9, s)) / 3 * shoulder; // pine: flaking layers
      // colour: deep fissure → inner-bark wall → plate body → weathered top
      const pv = hash(id, 1, s), t = 0.86 + 0.24 * fbm(u, v, 12, 24, 3, s + 11);
      const B = P.body, T = P.top, W = P.wall;
      rgb(o, B[0] * (0.88 + 0.24 * pv) * t, B[1] * (0.88 + 0.24 * pv) * t, B[2] * (0.88 + 0.24 * pv) * t);
      mixv(o, T[0] * t, T[1] * t, T[2] * t, ss(0.45, 0.85, shoulder) * P.weather * (0.5 + 0.5 * fib2));
      mixv(o, W[0], W[1], W[2], ss(0.15, 0.75, fiss));
      mixv(o, 0.07, 0.05, 0.04, ss(0.55, 0.95, fiss) * cellDepth);
      mixv(o, W[0] * 0.8, W[1] * 0.8, W[2] * 0.8, crack * 0.7);
      shade(o, 0.82 + 0.3 * fib * shoulder + 0.08 * (grit - 0.5));
      o.h = h; o.ro = mix(0.86, 0.98, fiss);
      lichen(u, v, o, P.lichen, ss(0.5, 0.9, shoulder));
      if (P.moss) { const m = ss(0.4, 0.6, fbm(u, v, 4, 8, 4, s + 13)) * (0.35 + 0.65 * fiss + 0.3 * (1 - shoulder)), lump = nz(u, v, 96, 192, s + 14); mixv(o, 0.17 * (0.7 + 0.5 * lump), 0.27 * (0.7 + 0.5 * lump), 0.08, m * P.moss); o.h += 0.07 * m * P.moss * (0.5 + 0.5 * lump); o.ro = mix(o.ro, 0.99, m); }
    };
  };
  const smooth = (P) => (u, v, o) => { // smooth barks: mottled skin, soft horizontal wrinkles, lenticels, scars
    const b = fbm(u, v, 3, 6, 5, s), m = fbm(u, v, 8, 16, 3, s + 1), t = 0.86 + 0.22 * b, c = P.col;
    rgb(o, c[0] * t, c[1] * t, c[2] * t); mixv(o, P.mott[0], P.mott[1], P.mott[2], ss(0.5, 0.72, m) * P.mottA);
    const wr = vn(u * 3 + 0.4 * fbm(u, v, 2, 4, 2, s + 2), v * P.wrinkle, 3, P.wrinkle, s + 3), crease = ss(0.62, 0.9, wr);
    shade(o, 1 - 0.14 * crease);
    let h = 0.55 + 0.05 * (b - 0.5) - 0.03 * crease + 0.012 * (nz(u, v, 128, 256, s + 4) - 0.5);
    if (P.flute) { const fl = vn(u * P.flute, v * 3, P.flute, 3, s + 5); h += 0.03 * (fl - 0.5); shade(o, 0.95 + 0.1 * fl); }
    const len = ss(P.lent, P.lent + 0.05, vn(u * P.lentU, v * P.lentV, P.lentU, P.lentV, s + 6)); mixv(o, P.lentC[0], P.lentC[1], P.lentC[2], len * 0.85); h += P.lentH * len;
    o.h = h; o.ro = P.ro; lichen(u, v, o, P.lichen);
  };
  // ---- conifer bark (v19 rewrite): long, irregular vertical plates split by deep dark fissures; each plate is a stack
  // of thin papery flakes (jigsaw scales) — some still grey-brown and weathered, some freshly exposed cinnamon-orange
  // underneath — with curled light flake edges, shadow under each lip, and fine fibre along the trunk. Grey and
  // scaly up close, orange-red patches from a distance, like Scots / ponderosa pine.
  // ---- real oak (v19.6, from the user's photos): ridges of blocky, crumbly plates running up the trunk, separated by
  // deep near-black crevices that meander and fork; the ridges are lumpy chunks (relief, not painted lines); light grey weathered faces
  // with warm grey-brown, darker brown in the breaks, whitish lichen. `oak_thick` = an old trunk: more, narrower,
  // interwoven ridges, shallower and paler.
  const oakBark = (P) => {
    const K = cells(Math.round(P.cols * P.bk[0]), Math.round(P.rows * P.bk[1]), s + 12, 0.95);
    return (u, v, o) => {
      const jg = 0.02 * (fbm(u, v, 30, 50, 2, s + 22) - 0.5), wu = u + 0.07 * (fbm(u, v, 3, 4, 3, s + 1) - 0.5) + jg, wv = v + 0.04 * (fbm(u, v, 2, 3, 3, s + 2) - 0.5);
      const r1 = 1 - Math.abs(6 * (fbm(wu, wv, P.cols, P.rows, 3, s + 4) - 0.5)), r2 = (1 - Math.abs(6 * (fbm(wu + 0.2, wv, P.cols * 2, P.rows * 2, 2, s + 5) - 0.5))) * ss(0.4, 0.65, fbm(u, v, 4, 6, 2, s + 16));
      const crev = Math.max(ss(0.66, 0.92, r1), 0.75 * ss(0.78, 0.97, r2)), side = Math.max(ss(0.3, 0.75, r1), 0.6 * ss(0.5, 0.85, r2));
      // breaks across the ridges (blocks): short, slightly tilted horizontal cracks
      vor(K, wu, wv, 1, 1); const lump = 1 - Math.min(1, VR.d1 * 1.4), seam = 1 - ss(0, 0.09, (VR.d2 - VR.d1) * 0.5); // crumbly chunks
      const grain = nz(u, v, 128, 256, s + 8), speck = nz(u, v, 90, 180, s + 9), t = 0.88 + 0.2 * fbm(u, v, 10, 18, 3, s + 10);
      o.h = 0.62 - 0.2 * side * P.depth - 0.4 * crev * P.depth + 0.1 * lump * P.chunk - 0.07 * seam * P.chunk * (1 - side) + 0.015 * (grain - 0.5);
      const L = P.light;
      rgb(o, 0.56 * L * t, 0.53 * L * t, 0.49 * L * t); // weathered grey faces
      mixv(o, 0.44 * t, 0.36 * t, 0.29 * t, ss(0.45, 0.7, fbm(u, v, 5, 8, 3, s + 11)) * 0.6); // warm grey-brown patches
      mixv(o, 0.72 * L, 0.71 * L, 0.68 * L, ss(0.6, 0.85, speck) * (1 - side) * 0.55); // pale lichen-white flecks
      shade(o, (0.86 + 0.22 * lump) * (1 - 0.1 * seam * P.chunk * (1 - side)) * (0.94 + 0.12 * (grain - 0.5)));
      mixv(o, 0.3, 0.24, 0.19, side * 0.7); // darker brown sides and breaks
      mixv(o, 0.08, 0.06, 0.05, ss(0.4, 1, crev)); // near-black crevices
      o.ro = mix(0.88, 0.98, crev);
      lichen(u, v, o, 0.25, (1 - side));
    };
  };
  const pineBark = () => (u, v, o) => {
    // jagged warp (small, sharp) so every outline is ragged, not polygonal
    const jg = 0.012 * (fbm(u, v, 40, 60, 2, s + 22) - 0.5), wu = u + 0.06 * (fbm(u, v, 4, 6, 3, s + 1) - 0.5) + jg, wv = v + 0.03 * (fbm(u, v, 3, 5, 3, s + 2) - 0.5) + jg * 0.6;
    // open, meandering fissures running up the trunk (ridged noise, long along v), plus shorter side cracks
    const c1 = 1 - Math.abs(6 * (fbm(wu, wv, 7, 3, 3, s + 4) - 0.5)), c2 = (1 - Math.abs(6 * (fbm(wu + 0.3, wv, 13, 7, 3, s + 5) - 0.5))) * ss(0.45, 0.65, fbm(u, v, 5, 8, 2, s + 16));
    const fiss = Math.max(ss(0.87, 0.985, c1), 0.8 * ss(0.9, 0.99, c2)), near = Math.max(ss(0.55, 0.9, c1), 0.7 * ss(0.65, 0.92, c2));
    // shingled flakes: contour layers of a noise field; each step is one flake with a curled light lip and a shadow
    const L = (fbm(wu, wv, 9, 13, 4, s + 31) * 0.7 + 0.3 * fbm(wu, wv, 22, 18, 2, s + 32)) * 10;
    const layer = Math.floor(L), fr = L - layer, lip = 1 - ss(0, 0.09, fr), under = ss(0.86, 1, fr);
    const fibre = vn(wu * 70, wv * 6, 70, 6, s + 6), grain = nz(u, v, 128, 256, s + 8), speck = nz(u, v, 96, 192, s + 9);
    const outer = ss(0.32, 0.58, 0.3 * hash(layer, 11, s) + 0.7 * fbm(u, v, 3, 5, 3, s + 11)); // 1 = weathered grey flake, 0 = exposed pink inner bark
    o.h = 0.55 + 0.035 * (layer % 5) + 0.025 * fr + 0.01 * (fibre - 0.5) - 0.12 * near - 0.4 * fiss + 0.01 * (grain - 0.5);
    const t = 0.9 + 0.18 * fbm(u, v, 10, 20, 3, s + 12);
    rgb(o, 0.66 * t, 0.44 * t, 0.4 * t); // salmon-pink inner bark
    mixv(o, 0.58 * t, 0.57 * t, 0.56 * t, outer); // silver-grey weathered flakes
    mixv(o, 0.4, 0.4, 0.41, Math.max(outer * ss(0.55, 0.75, speck) * 0.55, near * 0.6)); // darker grey: mottling, and along the cracks
    mixv(o, 0.74, 0.72, 0.69, lip * 0.5 * (1 - near)); // light curled flake edges
    shade(o, 1 - 0.32 * under); // shadow under each lip
    shade(o, 0.93 + 0.1 * fibre + 0.08 * (grain - 0.5));
    mixv(o, 0.16, 0.15, 0.15, ss(0.05, 0.7, fiss)); mixv(o, 0.07, 0.065, 0.065, ss(0.6, 1, fiss)); // charcoal fissures
    o.ro = mix(0.82, 0.96, fiss);
    lichen(u, v, o, 0.15, outer * (1 - near));
  };
  // ---- cork oak (v19.1): one continuous spongy mass, not plates. Deep meandering crevices run mostly up the trunk
  // (ridged noise stretched along it, strongly warped, at two scales so big ridges fork into smaller ones); the ridges
  // are thick and rounded, built of crumbly ledges (fine contour layers) and pitted all over (small cells); tan to
  // warm brown, greying on the tops, reddish-brown and then near-black down in the crevices.
  const corkBark = () => {
    const P = cells(22, 40, s + 5, 0.95), K = cells(9, 14, s + 12, 0.9);
    return (u, v, o) => {
      const wu = u + 0.16 * (fbm(u, v, 3, 4, 3, s + 1) - 0.5) + 0.05 * (fbm(u, v, 9, 12, 2, s + 2) - 0.5), wv = v + 0.08 * (fbm(u, v, 2, 3, 3, s + 3) - 0.5);
      const r1 = Math.max(0, 1 - Math.abs(5.5 * (fbm(wu, wv, 4, 2, 3, s + 4) - 0.5))), r2 = Math.max(0, 1 - Math.abs(5 * (fbm(wu + 0.21, wv, 9, 4, 3, s + 6) - 0.5))); // ridges: 1 on the crest, 0 in the crevice
      const ridge = Math.min(1, ss(0.0, 0.55, 1 - r1) * (1 - 0.75 * ss(0.3, 0.95, r2) * ss(0.2, 0.6, 1 - r1)));
      const crev = 1 - ss(0.05, 0.4, ridge), top = ss(0.6, 0.95, ridge);
      const L = (fbm(wu, wv, 5, 26, 3, s + 7) + 0.25 * wv * 0) * 8, fr = L - Math.floor(L), lip = 1 - ss(0, 0.14, fr), under = ss(0.8, 1, fr); // crumbly ledges
      vor(P, wu, wv, 1, 1); const pit = ss(0.22, 0.05, VR.d1) * ss(0.55, 0.85, hash(VR.id, 3, s)); // spongy pits
      vor(K, wu + 0.03 * (fbm(u, v, 12, 20, 2, s + 13) - 0.5), wv, 1, 1); const lump = Math.pow(1 - Math.min(1, VR.d1 * 1.6), 0.7), seam = 1 - ss(0, 0.07, (VR.d2 - VR.d1) * 0.5); // crumbly chunks on the ridges
      const grain = nz(u, v, 128, 256, s + 8), blot = fbm(u, v, 3, 5, 3, s + 9);
      o.h = 0.08 + 0.55 * Math.pow(ridge, 0.75) + 0.09 * lump * ridge - 0.05 * seam * ridge + 0.05 * (fr - 0.5) * ridge - 0.04 * pit * ridge + 0.02 * (grain - 0.5);
      const t = 0.85 + 0.25 * fbm(u, v, 8, 14, 3, s + 10);
      rgb(o, 0.6 * t, 0.49 * t, 0.37 * t); // tan cork
      mixv(o, 0.47 * t, 0.33 * t, 0.22 * t, ss(0.4, 0.7, blot) * 0.6); // warmer brown patches
      mixv(o, 0.6, 0.57, 0.52, top * ss(0.5, 0.7, fbm(u, v, 5, 8, 3, s + 11)) * 0.4); // weathered grey on the crests
      mixv(o, 0.68, 0.57, 0.45, lip * ridge * 0.25); shade(o, 1 - 0.3 * under * ridge); // ledge lips and their shadows
      shade(o, 1 - 0.35 * pit); shade(o, (0.92 + 0.12 * (grain - 0.5)) * (0.9 + 0.14 * lump) * (1 - 0.25 * seam * ridge));
      mixv(o, 0.36, 0.21, 0.13, ss(0.05, 0.55, crev)); mixv(o, 0.07, 0.05, 0.04, ss(0.5, 0.95, crev));
      o.ro = mix(0.9, 0.98, crev);
      lichen(u, v, o, 0.18, top);
    };
  };
  switch (style) {
    case 'oak': return oakBark({ cols: 7, rows: 2, depth: 1, chunk: 1, light: 1, bk: [1.3, 4.5] }); // v19.6 from the user's oak photo
    case 'oak_thick': return oakBark({ cols: 13, rows: 3, depth: 0.75, chunk: 0.7, light: 1.0, bk: [1.6, 6] }); // v19.6 old thick oak: long narrow interwoven ridges, paler
    case 'oak_anime': return furrowed({ nx: 7, ny: 5, ax: 3.4, warp: 0.07, w: 0.13, depth: 1, crack: 0.2, fib: 80, fibH: 0.14, tilt: 0.1, weather: 0.7, body: [0.3, 0.25, 0.2], top: [0.46, 0.43, 0.39], wall: [0.24, 0.15, 0.1], lichen: 0.55 });
    case 'mossy': return furrowed({ nx: 7, ny: 5, ax: 3.4, warp: 0.07, w: 0.13, depth: 1, crack: 0.2, fib: 80, fibH: 0.14, tilt: 0.1, weather: 0.5, body: [0.27, 0.23, 0.18], top: [0.4, 0.39, 0.34], wall: [0.2, 0.14, 0.1], lichen: 0.3, moss: 0.95 });
    case 'pine': return pineBark(); // v19 rewrite: flaky conifer plates (the v16 version read as paving stones)
    case 'redwood': return furrowed({ nx: 12, ny: 3, ax: 7, warp: 0.07, w: 0.15, depth: 1, crack: 0.1, fib: 110, fibH: 0.22, tilt: 0.05, weather: 0.8, body: [0.47, 0.23, 0.14], top: [0.55, 0.44, 0.38], wall: [0.3, 0.13, 0.08], lichen: 0.1 });
    case 'shagbark': return furrowed({ nx: 8, ny: 3, ax: 6.5, warp: 0.03, w: 0.07, depth: 0.95, crack: 0.25, fib: 90, fibH: 0.12, tilt: 0.45, weather: 0.75, body: [0.38, 0.35, 0.31], top: [0.55, 0.53, 0.49], wall: [0.16, 0.12, 0.1], lichen: 0.35 });
    case 'cork': return corkBark(); // v19.1 rewrite: spongy corky ridges (the v16 version read as pebbles)
    case 'birch': case 'aspen': { const E = cells(3, 6, s + 8), D = cells(2, 5, s + 9); return (u, v, o) => { // papery white skin, lenticel dashes, black patches / eye scars, peeling curls
      const b = fbm(u, v, 4, 8, 4, s);
      if (style === 'birch') rgb(o, 0.84 + 0.08 * b, 0.83 + 0.08 * b, (0.8 + 0.08 * b)); else rgb(o, (0.74 + 0.08 * b) * 0.98, 0.76 + 0.08 * b, (0.69 + 0.08 * b) * 0.93);
      mixv(o, 0.78, 0.7, 0.55, ss(0.6, 0.8, fbm(u, v, 5, 10, 3, s + 4)) * 0.3); // creamy tint
      o.h = 0.6 + 0.04 * (b - 0.5) + 0.01 * (nz(u, v, 128, 256, s + 5) - 0.5); o.ro = 0.62;
      const lv = vn(u * 7, v * 190, 7, 190, s + 2), len = ss(style === 'birch' ? 0.86 : 0.9, 0.93, lv), core = ss(0.93, 0.96, lv);
      mixv(o, 0.42, 0.33, 0.27, len * 0.75); mixv(o, 0.08, 0.07, 0.06, core); o.h -= 0.03 * len + 0.02 * core;
      const pn = vn(u * 2, v * 34, 2, 34, s + 6) * 0.7 + 0.3 * vn(u * 6, v * 34, 6, 34, s + 16), peel = ss(0.74, 0.77, pn) * (1 - ss(0.8, 0.83, pn)); // curled horizontal strip edge
      mixv(o, 0.72, 0.52, 0.36, peel * 0.55); o.h += 0.04 * peel;
      if (style === 'birch') { const pat = ss(0.63, 0.7, fbm(u, v, 3, 6, 5, s + 3)); vor(D, u, v, 1.6, 1); const dia = ss(0.3, 0.15, VR.d1) * (hash(VR.id, 2, s) < 0.4 ? 1 : 0); const k = Math.max(pat, dia); mixv(o, 0.09, 0.08, 0.08, k * 0.92); o.h -= 0.04 * k; o.ro = mix(o.ro, 0.9, k); }
      else { vor(E, u, v, 2.2, 1); if (hash(VR.id, 5, s) < 0.45) { const eye = ss(0.3, 0.12, VR.d1); mixv(o, 0.1, 0.1, 0.09, eye); o.h -= 0.06 * eye; } }
      lichen(u, v, o, 0.15);
    }; }
    case 'beech': return smooth({ col: [0.58, 0.58, 0.55], mott: [0.43, 0.48, 0.4], mottA: 0.55, wrinkle: 36, lent: 2, lentU: 1, lentV: 1, lentC: [0, 0, 0], lentH: 0, ro: 0.7, lichen: 0.45 });
    case 'cherry': return smooth({ col: [0.38, 0.18, 0.13], mott: [0.3, 0.2, 0.18], mottA: 0.5, wrinkle: 22, lent: 0.82, lentU: 3, lentV: 120, lentC: [0.58, 0.45, 0.35], lentH: 0.05, ro: 0.42, lichen: 0.1 });
    case 'smooth': return smooth({ col: [0.47, 0.4, 0.33], mott: [0.55, 0.47, 0.42], mottA: 0.5, wrinkle: 28, flute: 14, lent: 0.9, lentU: 4, lentV: 70, lentC: [0.3, 0.25, 0.2], lentH: -0.02, ro: 0.78, lichen: 0.2 });
    case 'plane': { // v19.4: London plane — a smooth skin shed in irregular rounded patches (camouflage): olive-grey
      // base, then cream, yellow-green, khaki and grey patches laid over it with ragged edges, a thin raised lip on the
      // newer patch and a faint shadow where it overlaps the older one
      const PAL = [[0.44, 0.44, 0.33], [0.86, 0.81, 0.6], [0.66, 0.7, 0.54], [0.52, 0.48, 0.41], [0.76, 0.68, 0.5], [0.9, 0.87, 0.72], [0.58, 0.6, 0.45]];
      return (u, v, o) => {
        const jg = 0.01 * (fbm(u, v, 36, 56, 2, s + 22) - 0.5), wu = u + 0.08 * (fbm(u, v, 3, 5, 3, s + 7) - 0.5) + jg, wv = v + 0.06 * (fbm(u, v, 3, 5, 3, s + 8) - 0.5) + jg;
        // camouflage: four independent patch fields laid one over another (older under, newer on top), so patches are
        // big flat areas with ragged edges, not nested rings
        const t = 0.93 + 0.1 * fbm(u, v, 12, 24, 3, s + 4); let lip = 0, shadow = 0, hh = 0;
        rgb(o, PAL[0][0] * t, PAL[0][1] * t, PAL[0][2] * t);
        for (let k = 0; k < 4; k++) {
          const f = fbm(wu + 0.31 * k, wv + 0.17 * k, 3 + k, 5 + k, 4, s + 40 + k * 17), th = 0.47 + 0.035 * k, m = ss(th, th + 0.008, f), c = PAL[[3, 1, 2, 5][k]];
          mixv(o, c[0] * t, c[1] * t, c[2] * t, m);
          const band = ss(th - 0.02, th, f) * (1 - m); shadow = Math.max(shadow * (1 - m), band); lip = Math.max(lip * (1 - m), ss(th + 0.008, th + 0.004, f) * m); hh += 0.015 * m;
        }
        mixv(o, 0.9, 0.87, 0.76, lip * 0.4); shade(o, 1 - 0.2 * shadow);
        mixv(o, 0.36, 0.35, 0.3, ss(0.6, 0.8, nz(u, v, 64, 128, s + 9)) * 0.12); // fine speckle
        o.h = 0.5 + hh + 0.03 * lip - 0.025 * shadow + 0.006 * (nz(u, v, 128, 256, s + 5) - 0.5); o.ro = 0.7; lichen(u, v, o, 0.05);
      };
    }
    case 'eucalyptus': { // v19.4: gum bark — satin-smooth, shed in long vertical strips: cream, pale grey, grey-green,
      // salmon and tan bands with soft blended borders, darker thin edges where a strip is peeling (with a slight lift),
      // fine vertical streaks
      const PAL = [[0.86, 0.82, 0.72], [0.7, 0.71, 0.68], [0.6, 0.64, 0.55], [0.8, 0.6, 0.5], [0.68, 0.58, 0.46], [0.9, 0.86, 0.78]];
      return (u, v, o) => {
        const wu = u + 0.05 * (fbm(u, v, 3, 2, 3, s + 7) - 0.5) + 0.006 * (fbm(u, v, 30, 20, 2, s + 22) - 0.5);
        const L = (fbm(wu, v, 6, 1, 4, s + 31) * 0.75 + 0.25 * fbm(wu, v, 14, 3, 2, s + 32)) * 8, layer = Math.floor(L), fr = L - layer;
        const c = PAL[Math.floor(hash(layer, 1, s) * PAL.length)], cn = PAL[Math.floor(hash(layer + 1, 1, s) * PAL.length)], t = 0.94 + 0.1 * fbm(u, v, 8, 16, 3, s + 4);
        rgb(o, c[0] * t, c[1] * t, c[2] * t); mixv(o, cn[0] * t, cn[1] * t, cn[2] * t, ss(0.55, 1, fr) * 0.5);
        const peel = ss(0.55, 0.75, fbm(u, v, 3, 4, 2, s + 12)), edge = (1 - ss(0, 0.05, fr)) * peel, shadow = ss(0.93, 1, fr) * peel;
        mixv(o, 0.42, 0.33, 0.27, edge * 0.6); shade(o, 1 - 0.2 * shadow);
        const streak = vn(u * 40, v * 2, 40, 2, s + 2); shade(o, 0.95 + 0.08 * streak);
        mixv(o, 0.45, 0.42, 0.38, ss(0.72, 0.85, nz(u, v, 48, 120, s + 9)) * 0.12); // sparse dark flecks
        o.h = 0.5 + 0.015 * (layer % 3) + 0.04 * edge - 0.02 * shadow + 0.006 * (streak - 0.5); o.ro = 0.5;
      };
    }
    case 'palm': return (u, v, o) => { // fibrous trunk with leaf-scar rings
      const rv = v * 8 + 0.06 * (fbm(u, v, 2, 4, 3, s) - 0.5), fr = rv - Math.floor(rv), gap = Math.min(fr, 1 - fr), groove = 1 - ss(0, 0.07, gap), fib = vn(u * 40, v * 16, 40, 16, s + 2);
      const t = 0.8 + 0.2 * fbm(u, v, 8, 16, 3, s + 3); rgb(o, 0.5 * t, 0.44 * t, 0.36 * t); shade(o, 0.85 + 0.25 * fib); mixv(o, 0.25, 0.2, 0.16, groove * 0.7);
      o.h = 0.55 + 0.1 * fib - 0.35 * groove; o.ro = 0.9;
    };
    default: return smooth({ col: [0.45, 0.38, 0.3], mott: [0.38, 0.33, 0.27], mottA: 0.4, wrinkle: 30, lent: 2, lentU: 1, lentV: 1, lentC: [0, 0, 0], lentH: 0, ro: 0.75, lichen: 0.1 });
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
  for (let i = 0; i < Ls.length; i++) { const t = tuft(Ls[i], u, v, s + i * 17, k) * (1 - 0.12 * i) * (hash(VR.id, 7, s + i) < cover * 1.15 ? 1 : 0); if (t > best) { best = t; hr = THR; } } // a tuft grows in a cell with chance ≈ cover
  const ug = cover * 0.7 * ss(0.2, 0.5, fbm(u, v, 6, 6, 3, s + 61)), gl = (cg[0] + cg[1] + cg[2]) / 3, fine = 0.8 + 0.4 * nz(u, v, 384, 384, s + 62);
  mixv(o, mix(cg[0], gl, 0.3) * 0.55 * fine, mix(cg[1], gl, 0.3) * 0.55 * fine, mix(cg[2], gl, 0.3) * 0.5 * fine, ug); // understorey
  const g = best * Math.min(1, 0.4 + cover); if (g < 0.02) return 0;
  const tn = (0.72 + 0.5 * hr) * fine, cv = ss(0, 0.12, g);
  mixv(o, mix(cg[0], gl, 0.25) * tn, mix(cg[1], gl, 0.25) * tn, mix(cg[2], gl, 0.25) * tn, cv); mixc(o, ct, ss(0.55, 1, best) * 0.55 * cv);
  o.h = Math.max(o.h, 0.5 + 0.42 * g); o.ro = mix(o.ro, 0.8, cv); return g;
}
function pebbles(C, u, v, s, o, amt, sz) {
  vor(C, u, v); if (hash(VR.id, 4, s) >= amt) return;
  const st = ss(0.04, sz, (VR.d2 - VR.d1) * 0.5); if (st <= 0) return;
  o.h += 0.08 * st; const sc = 0.35 + 0.25 * hash(VR.id, 5, s); mixv(o, sc * 1.02, sc, sc * 0.94, st); o.ro = mix(o.ro, 0.75, st);
}
// ---------- ground cover (SmartCore SmartGrass, github.com/SamG-Coder/SmartCoreScene1, MIT) ----------
// Its colour table (materials.glsl / soils.glsl, linear albedo tuned against photographs) converted to sRGB,
// and texel versions of what lies on and grows in a lawn besides grass: thatch, fallen leaves, bark mulch,
// gravel and stones, weed rosettes, creeping groundcover with white flower heads.
const S8 = (r, g, b) => [r, g, b].map((x) => Math.pow(x, 1 / 2.2));
const SC = { strawPale: S8(0.78, 0.64, 0.41), strawGold: S8(0.58, 0.41, 0.195), strawGrey: S8(0.37, 0.31, 0.23), strawBrown: S8(0.25, 0.15, 0.07),
  leafPale: S8(0.46, 0.35, 0.22), leafRed: S8(0.34, 0.19, 0.11), leafGrey: S8(0.3, 0.27, 0.22), barkPale: S8(0.26, 0.24, 0.21), barkDark: S8(0.07, 0.055, 0.045),
  creepDeep: S8(0.06, 0.13, 0.04), creepBright: S8(0.13, 0.235, 0.065), flower: S8(0.72, 0.68, 0.74), weed: S8(0.07, 0.115, 0.055),
  gravelOchre: S8(0.42, 0.28, 0.12), gravelGrey: S8(0.3, 0.29, 0.27), quartz: S8(0.48, 0.46, 0.42), stoneYellow: S8(0.44, 0.33, 0.17), stoneRust: S8(0.28, 0.16, 0.08) };
// bare ground kinds: average colour (linear) → three-tone palette; crumbs = lumpiness, cracks = crust cracking
const SOILS = { loam: [0.14, 0.118, 0.1055, 1, 0], crust: [0.235, 0.2, 0.15, 0.35, 1], sandy: [0.15, 0.143, 0.132, 0.55, 0], sand: [0.36, 0.317, 0.259, 0.15, 0], stone: [0.2, 0.19, 0.18, 0.8, 0], snow: [0.8, 0.83, 0.87, 0.1, 0], trodden: [0.215, 0.14, 0.072, 0.55, 0] };
const soilPal = (k) => { const [r, g, b] = SOILS[k] || SOILS.loam; return [0.62, 1, 1.38].map((f) => S8(Math.min(1, r * f), Math.min(1, g * f), Math.min(1, b * f))); };
function strawColour(pick) { const m = (a, b, t) => a.map((x, i) => mix(x, b[i], t)); return pick < 0.45 ? m(SC.strawPale, SC.strawGold, pick / 0.45) : pick < 0.82 ? m(SC.strawGold, SC.strawGrey, (pick - 0.45) / 0.37) : m(SC.strawGrey, SC.strawBrown, (pick - 0.82) / 0.18); }
// thatch: strands lying combed one way, the combing turning every metre or so; drifts thick and thin.
// Each strand is a long thin lens in a fine Voronoi cell, aimed along the local combing (tiles: all periodic).
function thatch(o, u, v, s, amt, T1, T2) {
  const drift = amt * ss(0.3, 0.7, fbm(u, v, 4, 4, 3, s + 201) + 0.25 * (amt - 0.5)); if (drift <= 0.02) return;
  const comb = (fbm(u, v, 2, 2, 2, s + 202) - 0.5) * 2.2;
  for (const [C, kk] of [[T1, 0], [T2, 1]]) {
    const inl = lens(C, u, v, s + 203 + kk, drift * 1.4, 1.5, 0.07, 0.5, comb + (hash(Math.floor(u * C.nx), Math.floor(v * C.ny), s + 5) - 0.5) * 0.6); if (inl <= 0.01) continue;
    const c = strawColour(0.6 * fbm(u, v, 6, 6, 2, s + 205) + 0.4 * hash(VR.id, 6, s + kk)); mixc(o, c, inl); o.h = Math.max(o.h, 0.47 + 0.05 * kk + 0.04 * inl); o.ro = mix(o.ro, 0.85, inl);
  }
}
// one lens-shaped thing in each Voronoi cell (fallen leaf, bark chip): returns 0..1 inside, sets local coords
function lens(C, u, v, s, amt, len, wid, pointy, angle = null) {
  vor(C, u, v); const id = VR.id; if (hash(id, 11, s) > amt) return 0;
  const ang = angle ?? hash(id, 12, s) * 6.283, dx = u * C.nx - VR.cx, dy = v * C.ny - VR.cy, x = dx * Math.cos(ang) + dy * Math.sin(ang), y = -dx * Math.sin(ang) + dy * Math.cos(ang), L = len * (0.7 + 0.5 * hash(id, 13, s));
  if (Math.abs(x) >= L) return 0; const t = x / L, w = wid * L * Math.pow(1 - t * t, pointy); return 1 - ss(w * 0.75, w, Math.abs(y));
}
function fallenLeaves(o, u, v, s, amt, C1, C2) {
  for (const [C, k] of [[C1, 0], [C2, 1]]) {
    const inl = lens(C, u, v, s + 300 + k * 17, amt * ss(0.25, 0.6, fbm(u, v, 3, 3, 3, s + 301) + 0.3 * amt), 0.42, 0.22, 0.9); if (inl <= 0) continue;
    const pick = hash(VR.id, 14, s + k), c = pick < 0.5 ? SC.leafPale : pick < 0.8 ? SC.leafRed : SC.leafGrey, mid = 1 - 0.25 * ss(0.03, 0, Math.abs(((v * C.ny - VR.cy) * Math.cos(hash(VR.id, 12, s + 300 + k * 17) * 6.283) - (u * C.nx - VR.cx) * Math.sin(hash(VR.id, 12, s + 300 + k * 17) * 6.283))));
    mixv(o, c[0] * mid, c[1] * mid, c[2] * mid, inl); o.h = Math.max(o.h, 0.52 + 0.06 * k + 0.04 * hash(VR.id, 15, s)); o.ro = mix(o.ro, 0.8, inl);
  }
}
function barkMulch(o, u, v, s, amt, C) {
  const inl = lens(C, u, v, s + 400, amt, 0.48, 0.5, 0.35); if (inl <= 0) return;
  const c = hash(VR.id, 16, s) < 0.6 ? SC.barkPale : SC.barkDark, g = 0.85 + 0.3 * vn(u * 300, v * 40, 300, 40, s + 401); mixv(o, c[0] * g, c[1] * g, c[2] * g, inl); o.h = Math.max(o.h, 0.5 + 0.08 * hash(VR.id, 17, s)); o.ro = mix(o.ro, 0.9, inl);
}
function stones(o, u, v, s, amt, C, small) {
  vor(C, u, v); if (hash(VR.id, 21, s) > amt) return; const r = (VR.d2 - VR.d1) * 0.5, st = ss(0.02, small ? 0.16 : 0.22, r); if (st <= 0) return;
  const pick = hash(VR.id, 22, s), c = small ? (pick < 0.6 ? SC.gravelOchre : SC.gravelGrey) : pick < 0.6 ? SC.quartz : pick < 0.85 ? SC.stoneYellow : SC.stoneRust, sh = 0.8 + 0.35 * Math.sqrt(st);
  mixv(o, c[0] * sh, c[1] * sh, c[2] * sh, ss(0, 0.3, st)); o.h = Math.max(o.h, 0.45 + (small ? 0.06 : 0.14) * Math.sqrt(st)); o.ro = mix(o.ro, 0.7, st);
}
// weeds: flat rosettes of broad leaves, greyer and bluer than grass
function weeds(o, u, v, s, amt, C) {
  vor(C, u, v); if (hash(VR.id, 31, s) > amt * 0.6) return; const dx = u * C.nx - VR.cx, dy = v * C.ny - VR.cy, r = Math.hypot(dx, dy) / (0.35 + 0.15 * hash(VR.id, 32, s)), a = Math.atan2(dy, dx), n = 5 + Math.floor(hash(VR.id, 33, s) * 4);
  const petal = Math.pow(Math.abs(Math.cos((a + hash(VR.id, 34, s) * 6.283) * n * 0.5)), 0.6), inl = (1 - ss(0.75 * petal, 0.95 * petal, r)) * ss(0, 0.08, petal); if (inl <= 0.01) return;
  const t = 0.8 + 0.35 * (1 - r) * vn(u * 200, v * 200, 200, 200, s + 35); mixv(o, SC.weed[0] * t, SC.weed[1] * t, SC.weed[2] * t, inl); o.h = Math.max(o.h, 0.55 + 0.12 * (1 - r)); o.ro = mix(o.ro, 0.65, inl);
}
// creeping groundcover: a mat of small oval leaves, white flower heads standing out of it
function creeper(o, u, v, s, amt, C, F) {
  const mat = ss(0.45, 0.6, fbm(u, v, 5, 5, 3, s + 501) + 0.35 * (amt - 0.5)); if (mat <= 0.02) return;
  const inl = lens(C, u, v, s + 502, 0.95, 0.42, 0.6, 0.5) * mat; if (inl > 0.01) { const k = hash(VR.id, 41, s), c = [0, 1, 2].map((i) => mix(SC.creepDeep[i], SC.creepBright[i], k)); mixc(o, c, inl); o.h = Math.max(o.h, 0.52 + 0.08 * inl); o.ro = mix(o.ro, 0.6, inl); }
  vor(F, u, v); if (hash(VR.id, 42, s) < amt * 0.5 && mat > 0.3) { const f = ss(0.22, 0.12, VR.d1) * (0.6 + 0.4 * vn(u * 400, v * 400, 400, 400, s + 43)); if (f > 0.02) { mixc(o, SC.flower, f); o.h = Math.max(o.h, 0.62 + 0.1 * f); } }
}
function crustCracks(o, u, v, s, C) { vor(C, u, v); const e = (VR.d2 - VR.d1) * 0.5, crack = ss(0.04, 0.0, e); shade(o, 1 - 0.55 * crack); o.h -= 0.12 * crack; }

const GROUND_STYLES = ['auto', 'lush', 'dry', 'moss', 'mud', 'soil', 'forest', 'crust', 'sand', 'snow'];
// parallax depth per style (fraction of the tile)
const GROUND_DEPTH = { auto: 0.05, lush: 0.04, dry: 0.05, moss: 0.06, mud: 0.04, soil: 0.04, forest: 0.06, crust: 0.035, sand: 0.03, snow: 0.03 };
// cg / ct / dry: sRGB 0..1 grass, tip and dry colours; short: fine lawn tuft scales instead of meadow tufts.
// Ground cover amounts 0..1 (added to each style's own): thatch, leaves (fallen), stones (gravel + stones), weeds (weeds + creeper).
function groundTexel({ style = 'auto', cg = [0.22, 0.32, 0.11], ct = [0.42, 0.5, 0.2], dry = [0.82, 0.74, 0.47], dryFrac = 0.2, cover = 0.85, short = false, seed = 1, thatch: th = 0, leaves = 0, stones: stn = 0, weeds: wd = 0 } = {}) {
  const s = seed * 13 + 5, k = short ? 9 : 7, L = short ? [cells(16, 16, s + 1, 1), cells(24, 24, s + 2, 1), cells(34, 34, s + 3, 1)] : [cells(8, 8, s + 1, 1), cells(12, 12, s + 2, 1), cells(17, 17, s + 3, 1)];
  const P = cells(40, 40, s + 6), M = cells(9, 9, s + 7);
  const T1 = cells(70, 70, s + 17), T2 = cells(96, 96, s + 18), LV1 = cells(14, 14, s + 8), LV2 = cells(20, 20, s + 9), BK = cells(18, 18, s + 10), GR = cells(64, 64, s + 11), ST = cells(16, 16, s + 12), WD = cells(7, 7, s + 13), CR = cells(56, 56, s + 14), FL = cells(18, 18, s + 15), CK = cells(10, 10, s + 16);
  const dryMix = (c, t) => c.map((x, i) => mix(x, dry[i], t));
  const cl01 = (x) => cl(x, 0, 1);
  if (style === 'moss') return (u, v, o) => { // moss carpet: domed cushions + a few stones
    vor(M, u, v); const e = (VR.d2 - VR.d1) * 0.5, hr = hash(VR.id, 1, s), dome = Math.sqrt(ss(0, 0.4, e)), fz = nz(u, v, 256, 256, s + 2), t = (0.65 + 0.45 * fz) * (0.75 + 0.3 * dome);
    rgb(o, mix(cg[0] * 0.9, cg[0] * 1.6 + 0.06, hr * 0.7) * t, mix(cg[1] * 1.1, cg[1] * 1.25, hr) * t, mix(cg[2] * 0.8, cg[2] * 1.2, hr) * t); o.h = 0.3 + 0.45 * dome + 0.05 * (fz - 0.5); o.ro = 0.9;
    pebbles(P, u, v, s + 4, o, 0.12, 0.25);
    if (stn > 0) stones(o, u, v, s, cl01(stn), ST, false);
  };
  // per style: [soil palette, grass cover, dryness, pebbles, thatch, leaves, mulch, stones, weeds, soil kind for cracks]
  const S = { auto: [dryFrac > 0.5 ? SOILC.tan : SOILC.brown, cover, dryFrac * 0.6, 0.15, 0.2, 0, 0, 0, 0.1], lush: [SOILC.dark, Math.max(cover, 0.95), dryFrac * 0.15, 0.05, 0.1, 0, 0, 0, 0.05], dry: [SOILC.tan, cover * 0.8, Math.max(0.7, dryFrac), 0.35, 0.5, 0, 0, 0.15, 0.05],
    mud: [SOILC.dark, cover * 0.4, dryFrac * 0.3, 0.1, 0.1, 0, 0, 0, 0], soil: [SOILC.brown, cover * 0.15, Math.max(0.3, dryFrac), 0.6, 0.1, 0, 0, 0.3, 0.1],
    forest: [soilPal('loam'), cover * 0.25, dryFrac * 0.3, 0.05, 0.15, 0.85, 0.35, 0.05, 0.25], crust: [soilPal('crust'), cover * 0.25, Math.max(0.6, dryFrac), 0.2, 0.3, 0, 0, 0.25, 0.05],
    sand: [soilPal('sand'), cover * 0.2, Math.max(0.5, dryFrac), 0.15, 0.1, 0, 0, 0.2, 0], snow: [soilPal('snow'), cover * 0.12, Math.max(0.5, dryFrac), 0, 0, 0, 0, 0, 0] }[style] || [SOILC.brown, cover, dryFrac * 0.6, 0.15, 0.2, 0, 0, 0, 0.1];
  const [pal, cov, dm, peb, th0, lv0, mul0, st0, wd0] = S, g0 = dryMix(cg, dm), t0 = dryMix(ct, dm);
  const aTh = cl01(th0 + th), aLv = cl01(lv0 + leaves), aSt = cl01(st0 + stn), aWd = cl01(wd0 + wd);
  return (u, v, o) => {
    soil(o, u, v, s, pal);
    if (style === 'mud') { const wet = ss(0.45, 0.6, fbm(u, v, 3, 3, 4, s + 8)); shade(o, 1 - 0.35 * wet); o.ro = mix(0.95, 0.35, wet); o.h -= 0.05 * wet; }
    if (style === 'crust') crustCracks(o, u, v, s, CK);
    if (style === 'snow') { o.ro = 0.6; o.h = 0.5 + 0.06 * (fbm(u, v, 6, 6, 4, s + 9) - 0.5); }
    pebbles(P, u, v, s, o, peb, 0.2);
    if (aSt > 0) { stones(o, u, v, s, aSt, GR, true); stones(o, u, v, s + 1, aSt * 0.6, ST, false); }
    if (aTh > 0) thatch(o, u, v, s, aTh, T1, T2);
    if (mul0 > 0) barkMulch(o, u, v, s, mul0, BK);
    if (aLv > 0) fallenLeaves(o, u, v, s, aLv, LV1, LV2);
    grassOver(o, u, v, s, L, cov * ss(0.15, 0.35, fbm(u, v, 8, 8, 3, s + 4) + 0.15), g0, t0, k);
    if (aWd > 0) { creeper(o, u, v, s, aWd, CR, FL); weeds(o, u, v, s, aWd, WD); } // weeds and creepers crowd the grass out where they grow
  };
}

// ---------- material arrays (v17: pure, so a Web Worker can build them) ----------
// M = bake() result → RGBA byte arrays for albedo (hue-rotated, AO lightly multiplied in), normal, 16-bit height
// packed into R (high) + G (low), AO and roughness, plus the float height for the 16-bit PNG.
function materialArrays(M, depth, { hue = 0, aoMix = 0.45 } = {}) {
  const { W, H, alb, h, ro } = M, n = W * H, ao = occlusion(h, W, H), o = { r: 0, g: 0, b: 0 };
  const albedo = new Uint8ClampedArray(n * 4), height = new Uint8ClampedArray(n * 4), aoA = new Uint8ClampedArray(n * 4), rough = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    o.r = alb[i * 3]; o.g = alb[i * 3 + 1]; o.b = alb[i * 3 + 2]; hueRotate(o, hue); const k = 1 - aoMix * (1 - ao[i]);
    albedo[i * 4] = o.r * k * 255; albedo[i * 4 + 1] = o.g * k * 255; albedo[i * 4 + 2] = o.b * k * 255; albedo[i * 4 + 3] = 255;
    const v = Math.round(h[i] * 65535); height[i * 4] = v >> 8; height[i * 4 + 1] = v & 255; height[i * 4 + 3] = 255;
    aoA[i * 4] = aoA[i * 4 + 1] = aoA[i * 4 + 2] = ao[i] * 255; aoA[i * 4 + 3] = 255;
    rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = ro[i] * 255; rough[i * 4 + 3] = 255;
  }
  return { W, H, depth, albedo, normal: normalsFromHeight(h, W, H, depth), height, ao: aoA, roughness: rough, h };
}
// bark tile sizes: quick (shown at once) and full (baked in the worker, swapped in when ready)
const BARK_QUICK = [128, 256], BARK_FULL = [512, 1024];
const barkArrays = (style, hue = 28, [W, H] = BARK_FULL, seed = 1) => materialArrays(bake(W, H, barkTexel(style, seed)), BARK_DEPTH[style] ?? 0.06, { hue: hue - 28 });

return { ss, cl, mix, hash, vn, nz, fbm, ridged, VR, cells, vor, rgb, shade, mixv, bake, normalsFromHeight, occlusion, hueRotate, BARK_DEPTH, barkTexel, GROUND_STYLES, GROUND_DEPTH, groundTexel, materialArrays, BARK_QUICK, barkArrays }; })();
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
// 16-bit RGBA PNG (v19: Pivot Painter position texture). px: Uint16Array W × H × 4
function png16rgba(px, W, H) { return pngRaw(W, H, 16, 6, (raw) => { const row = 1 + W * 8; for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) { const v = px[y * W * 4 + x], k = y * row + 1 + x * 2; raw[k] = v >> 8; raw[k + 1] = v & 255; } }, 1 + W * 8); }
// 8-bit RGBA PNG (no canvas needed, no colour-space conversion)
function png8rgba(px, W, H) { return pngRaw(W, H, 8, 6, (raw) => { const row = 1 + W * 4; for (let y = 0; y < H; y++) raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * row + 1); }, 1 + W * 4); }
function pngRaw(W, H, depth, type, fill, row) {
  const raw = new Uint8Array(row * H); fill(raw);
  const blocks = Math.max(1, Math.ceil(raw.length / 65535)), z = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  z[0] = 0x78; z[1] = 0x01; let p = 2, a = 1, b = 0;
  for (let i = 0; i < blocks; i++) {
    const len = Math.min(65535, raw.length - i * 65535); z[p++] = i === blocks - 1 ? 1 : 0; z[p++] = len & 255; z[p++] = len >> 8; z[p++] = ~len & 255; z[p++] = (~len >> 8) & 255;
    z.set(raw.subarray(i * 65535, i * 65535 + len), p); p += len;
  }
  for (let i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; }
  z[p++] = b >>> 8; z[p++] = b & 255; z[p++] = a >>> 8; z[p++] = a & 255;
  const chunk = (t, data) => { const c = new Uint8Array(12 + data.length), dv = new DataView(c.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) c[4 + i] = t.charCodeAt(i); c.set(data, 8); dv.setUint32(8 + data.length, crc32(c.subarray(4, 8 + data.length))); return c; };
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer); dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = depth; ihdr[9] = type;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', z.subarray(0, p)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, q) => s + q.length, 0)); let o = 0; for (const q of parts) { out.set(q, o); o += q.length; }
  return out;
}

return { png16, png16rgba, png8rgba }; })();
__M['textures.js']=(()=>{
// Canvas textures: bark and grass-ground material sets (baked by core/texgen.js), leaf cards, UV checker.
const { makeRng } = __M['core/rng.js'];

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

const { bake, normalsFromHeight, occlusion, hueRotate, groundTexel, barkArrays, BARK_QUICK, BARK_DEPTH, GROUND_DEPTH, GROUND_STYLES } = __M['core/texgen.js'];
const { png16 } = __M['core/png.js'];
const { procLeaf, LEAF_SHAPES } = __M['core/procleaf.js'];


// ---------- material sets (albedo + normal + 16-bit height + AO + roughness) ----------
// Bark tiles are 256 × 512 (1 wide × 2 long: the trunk UVs wrap barkTexWorld/2 m around per barkTexWorld m along);
// ground tiles are 512². Heights are authored by the texel programs (not guessed from colour), normals come
// from the same height (Sobel) at the same depth the parallax uses, and AO is darkened into the albedo a little
// for engines without parallax.
// labels for the Bark select (v19.6: the old oak texture lives on as 'anime oak')
const BARK_LABELS = { oak: 'oak', oak_thick: 'thick oak', oak_anime: 'anime oak' };
const BARK_STYLES = ['oak', 'oak_thick', 'oak_anime', 'pine', 'birch', 'aspen', 'beech', 'cherry', 'plane', 'eucalyptus', 'redwood', 'shagbark', 'cork', 'mossy', 'smooth', 'palm'];
function canvasFrom(W, H, fill) { const c = cv(W, H), g = c.getContext('2d'), img = g.createImageData(W, H); fill(img.data); g.putImageData(img, 0, 0); return c; }
function materialSet(M, depth, { hue = 0, aoMix = 0.45 } = {}) {
  const { W, H, alb, h, ro } = M, n = W * H, ao = occlusion(h, W, H), o = { r: 0, g: 0, b: 0 };
  const albedo = canvasFrom(W, H, (d) => { for (let i = 0; i < n; i++) { o.r = alb[i * 3]; o.g = alb[i * 3 + 1]; o.b = alb[i * 3 + 2]; hueRotate(o, hue); const k = 1 - aoMix * (1 - ao[i]); d[i * 4] = o.r * k * 255; d[i * 4 + 1] = o.g * k * 255; d[i * 4 + 2] = o.b * k * 255; d[i * 4 + 3] = 255; } });
  const height = canvasFrom(W, H, (d) => { for (let i = 0; i < n; i++) { const v = Math.round(h[i] * 65535); d[i * 4] = v >> 8; d[i * 4 + 1] = v & 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; } }); // 16-bit, R = high byte
  const normal = canvasFrom(W, H, (d) => d.set(normalsFromHeight(h, W, H, depth)));
  const grey = (a, k = 1) => canvasFrom(W, H, (d) => { for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = a[i] * k * 255; d[i * 4 + 3] = 255; } });
  return { albedo, normal, height, ao: grey(ao), roughness: grey(ro), height16: () => png16(h, W, H), depth, W, H };
}
// v17: bark is baked in two passes — a quick 128 × 256 set at once (barkMaps), then the full 512 × 1024 set in a
// Web Worker (barkMapsFull → Promise), cached by style + hue. Without workers the full set bakes on an idle tick.
const img = (W, H, a) => { const c = cv(W, H); c.getContext('2d').putImageData(new ImageData(a, W, H), 0, 0); return c; };
function setFromArrays(A) { return { albedo: img(A.W, A.H, A.albedo), normal: img(A.W, A.H, A.normal), height: img(A.W, A.H, A.height), ao: img(A.W, A.H, A.ao), roughness: img(A.W, A.H, A.roughness), height16: () => png16(A.h, A.W, A.H), depth: A.depth, W: A.W, H: A.H }; }
const barkMaps = (style = 'oak', hue = 28) => setFromArrays(barkArrays(style, hue, BARK_QUICK));
const fullCache = new Map(); let worker = null, wid = 0; const waiting = new Map();
function getWorker() {
  if (worker !== null) return worker;
  try { worker = (typeof DP_BARK_WORKER==='function'?DP_BARK_WORKER():(()=>{ throw new Error('no worker in FX Lab'); })()); worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (!w) return; waiting.delete(e.data.id); e.data.error ? w.rej(new Error(e.data.error)) : w.res(e.data.A); }; worker.onerror = () => { for (const w of waiting.values()) w.rej(new Error('worker failed')); waiting.clear(); worker = false; }; }
  catch { worker = false; }
  return worker;
}
function barkMapsFull(style = 'oak', hue = 28) {
  const key = `${style}|${hue}`;
  if (!fullCache.has(key)) {
    const w = getWorker();
    const viaIdle = () => new Promise((res) => setTimeout(() => res(barkArrays(style, hue)), 30));
    const p = (w ? new Promise((res, rej) => { const id = ++wid; waiting.set(id, { res, rej }); w.postMessage({ id, style, hue }); }).catch(viaIdle) : viaIdle()).then(setFromArrays);
    fullCache.set(key, p);
  }
  return fullCache.get(key);
}
// opts: { style, cg, ct, dry (sRGB 0..1 arrays), dryFrac, cover, short, seed } — see texgen groundTexel
const groundMaps = (opts) => materialSet(bake(512, 512, groundTexel(opts)), GROUND_DEPTH[opts.style] ?? 0.05, { aoMix: 0.35 });
// species colours are { h, s (0..1), l (0..1) } → sRGB 0..1
function hslRgb({ h, s, l }) { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0), f(8), f(4)]; }

// v17 leaf maps from a leaf atlas: a normal map (each leaf domed from its outline, veins and midribs raised a
// little, from the painted lightness) and a translucency map (thin blade = bright, veins and edges dimmer, empty =
// black) for engines with subsurface / transmission. Same layout as the atlas.
function leafMapsFrom(atlas) {
  const W = atlas.width, H = atlas.height, d = atlas.getContext('2d').getImageData(0, 0, W, H).data, n = W * H;
  const A = new Float32Array(n), Lu = new Float32Array(n);
  for (let i = 0; i < n; i++) { A[i] = d[i * 4 + 3] / 255; Lu[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255; }
  const blur = (a, r) => { const t = new Float32Array(n), b = new Float32Array(n), w = 2 * r + 1;
    for (let y = 0; y < H; y++) { let s = 0; for (let k = -r; k <= r; k++) s += a[y * W + Math.min(W - 1, Math.max(0, k))]; for (let x = 0; x < W; x++) { t[y * W + x] = s / w; s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[Math.min(H - 1, Math.max(0, k)) * W + x]; for (let y = 0; y < H; y++) { b[y * W + x] = s / w; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
    return b; };
  const r = Math.max(2, Math.round(W / 170)), dome = blur(blur(A, r), r), lb = blur(Lu, 1), hgt = new Float32Array(n);
  for (let i = 0; i < n; i++) hgt[i] = A[i] > 0.02 ? 0.5 * Math.sqrt(dome[i]) + 0.35 * Math.max(0, Lu[i] - lb[i] + 0.02) : 0;
  const normal = cv(W, H), tr = cv(W, H), gn = normal.getContext('2d'), gt = tr.getContext('2d');
  const ni = gn.createImageData(W, H), ti = gt.createImageData(W, H), nm = normalsFromHeight(hgt, W, H, 0.012);
  for (let i = 0; i < n; i++) {
    ni.data[i * 4] = nm[i * 4]; ni.data[i * 4 + 1] = nm[i * 4 + 1]; ni.data[i * 4 + 2] = nm[i * 4 + 2]; ni.data[i * 4 + 3] = 255;
    const v = A[i] > 0.5 ? 255 * Math.max(0, Math.min(1, 0.85 - 1.6 * Math.max(0, Lu[i] - lb[i]) - 0.35 * (1 - Math.sqrt(dome[i])))) : 0;
    ti.data[i * 4] = ti.data[i * 4 + 1] = ti.data[i * 4 + 2] = v; ti.data[i * 4 + 3] = 255;
  }
  gn.putImageData(ni, 0, 0); gt.putImageData(ti, 0, 0);
  return { normal, translucency: tr };
}
function checkerCanvas() {
  const c = cv(512, 512), g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2b2f36' : '#d9dde3'; g.fillRect(x * 64, y * 64, 64, 64); }
  g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#ffb347' : '#d0461f'; g.fillText(String.fromCharCode(65 + x) + (8 - y), x * 64 + 32, y * 64 + 32); }
  g.strokeStyle = '#38d1ff'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 506);
  return c;
}

const SHAPE_OF = (style) => ({ proc: 'proc', maple: 'maple', willow: 'lance', sage: 'lance', needle: 'needle', small: 'small', fern: 'lance', palm: 'lance' }[style] || 'ovate');
// ======================= Foliage atlas (2x2 variants, 512px) =======================
// UV cell v -> (v%2, floor(v/2)) * 0.5 with v=0 at the bottom of the image (CanvasTexture flipY).
// Inside a cell the stem/attach point is at the bottom centre.
function leafAtlasCanvas(style = 'broadleaf', hue = 105, seed = 3, flowerHue = 330, opts = {}) {
  const baseHue = hue;
  const S0 = opts.res || 1; // 2 = 1024² atlas (branch cards carry far more detail per card)
  const c = cv(512 * S0, 512 * S0), g = c.getContext('2d'), rng = makeRng(seed);
  const cellOrigin = (v) => [(v % 2) * 256 * S0, (1 - Math.floor(v / 2)) * 256 * S0]; // canvas y: UV row 0 is the lower half
  // v16 leaf: two halves shaded differently (the blade folds along the midrib), lighter yellow-green toward the base,
  // a darker rim, curved side veins, a soft sheen band and the odd brown blemish
  const leaf = (x, y, ang, len, wid, h, s, l, vein = true) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    const half = (sd, dl) => {
      const grd = g.createLinearGradient(0, 0, 0, -len);
      grd.addColorStop(0, hsl(h - 6, s, l + 6 + dl)); grd.addColorStop(0.55, hsl(h + rng.signed() * 5, s + 3, l + dl)); grd.addColorStop(1, hsl(h + 4, s, l - 6 + dl));
      g.fillStyle = grd; g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(sd * wid, -len * 0.22, sd * wid * 0.95, -len * 0.72, 0, -len); g.lineTo(0, 0); g.fill();
    };
    half(1, 4); half(-1, -5);
    g.strokeStyle = hsl(h + 6, s, l - 14, 0.5); g.lineWidth = Math.max(0.6, wid * 0.06); g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(wid, -len * 0.22, wid * 0.95, -len * 0.72, 0, -len); g.bezierCurveTo(-wid * 0.95, -len * 0.72, -wid, -len * 0.22, 0, 0); g.stroke();
    if (vein) { g.strokeStyle = hsl(h - 14, s * 0.55, l + 24, 0.6); g.lineWidth = Math.max(0.8, wid * 0.07); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.95); g.stroke();
      g.lineWidth = Math.max(0.5, wid * 0.035); g.strokeStyle = hsl(h - 10, s * 0.55, l + 16, 0.45);
      for (let k = 1; k < 6; k++) { const yy = -len * k / 6.5; for (const sd of [1, -1]) { g.beginPath(); g.moveTo(0, yy); g.quadraticCurveTo(sd * wid * 0.35, yy - len * 0.05, sd * wid * 0.72, yy - len * 0.13); g.stroke(); } } }
    if (wid > 6) { g.fillStyle = 'rgba(255,255,240,.07)'; g.beginPath(); g.ellipse(wid * 0.3, -len * 0.45, wid * 0.22, len * 0.28, 0.1, 0, 7); g.fill(); }
    if (rng() < 0.08 && wid > 6) { g.fillStyle = hsl(32, 45, 30, 0.55); g.beginPath(); g.arc(rng.signed() * wid * 0.4, -len * rng.range(0.3, 0.8), wid * rng.range(0.08, 0.16), 0, 7); g.fill(); }
    g.restore();
  };
  // v19 procedural leaf (core/procleaf.js): superformula outline + cut margin, grown veins, painted curl
  const procDraw = (x, y, ang, len, spec, h, s, l, seedK = 1) => {
    const P = procLeaf(spec, seedK), Lx = len;
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(Lx, Lx);
    g.beginPath(); P.outline.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath();
    g.save(); g.clip();
    const grd = g.createLinearGradient(0, 0, 0, -1); grd.addColorStop(0, hsl(h - 6, s, l + 7)); grd.addColorStop(0.6, hsl(h, s + 3, l)); grd.addColorStop(1, hsl(h + 4, s, l - 5));
    g.fillStyle = grd; g.fillRect(-1, -1.1, 2, 1.2);
    g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(-1, -1.1, 1, 1.2); // folded: one half a little darker
    if (P.curl) { const cg = g.createLinearGradient(0, -0.6, 0, -1); cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(0.6, `rgba(255,255,230,${0.18 * P.curl})`); cg.addColorStop(1, `rgba(0,0,0,${0.35 * P.curl})`); g.fillStyle = cg; g.fillRect(-1, -1.1, 2, 0.6); }
    for (const [x0, y0, x1, y1, w] of P.veins) { g.strokeStyle = hsl(h - 14, s * 0.55, l + 10 + 16 * w, 0.35 + 0.4 * w); g.lineWidth = Math.max(0.6 / Lx, 0.018 * w + 0.002); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    g.restore();
    g.strokeStyle = hsl(h + 6, s, l - 14, 0.55); g.lineWidth = Math.max(0.5 / Lx, 0.006); g.stroke();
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
  // ---- clumped canopies (v16) ----
  // opts.mass: one 512² TILEABLE sheet of overlapping leaves for the realistic clump shells (alpha-cut, a few gaps)
  if (opts.mass) {
    const shape = SHAPE_OF(style), items = [];
    for (let i = 0; i < (shape === 'small' ? 1500 : shape === 'needle' ? 1100 : 620); i++) items.push({ x: rng() * 512, y: rng() * 512, ang: rng() * 6.283, k: rng.range(0.75, 1.2), z: rng() });
    items.sort((a, b) => a.z - b.z);
    for (const it of items) for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (Math.abs(it.x + ox - 256) > 300 || Math.abs(it.y + oy - 256) > 300) continue;
      const h = hue + rng.signed() * 7, l = 20 + it.z * 22, x = it.x + ox, y = it.y + oy;
      if (shape === 'maple') maple(x, y, it.ang, 20 * it.k, h, l + 8);
      else if (shape === 'needle') { g.strokeStyle = hsl(h, 40, l); g.lineWidth = 1.6; g.beginPath(); for (let n = 0; n < 7; n++) { const a = it.ang + rng.signed() * 0.6, L = 24 * it.k; g.moveTo(x, y); g.lineTo(x + Math.sin(a) * L, y - Math.cos(a) * L); } g.stroke(); }
      else { const L = (shape === 'small' ? 16 : 34) * it.k, W = (shape === 'small' ? 6 : shape === 'lance' ? 5 : 12) * it.k; leaf(x, y, it.ang, L, W, h, 48, l, false); }
    }
    return c;
  }
  // opts.anime: cells 0–2 = white leaf-cluster silhouettes (pointed leaves fanning from the base, lighter toward the
  // tips, a faint vein), cell 3 = solid white for the shells. All colour comes from COLOR_0 (the painted gradient).
  if (opts.anime) {
    for (let v = 0; v < 4; v++) {
      const [ox, oy] = cellOrigin(v);
      g.save(); g.beginPath(); g.rect(ox, oy, 256 * S0, 256 * S0); g.clip(); g.translate(ox, oy); g.scale(S0, S0);
      if (v === 3) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256); g.restore(); continue; }
      const n = [7, 9, 6][v];
      for (let i = 0; i < n; i++) {
        const t = n > 1 ? i / (n - 1) : 0.5, ang = (t - 0.5) * 2.3 + rng.signed() * 0.12, L = (150 + rng() * 80) * (1 - 0.35 * Math.abs(t - 0.5) * 2), W = 30 + rng() * 14;
        g.save(); g.translate(128 + (t - 0.5) * 30, 252); g.rotate(ang);
        const grd = g.createLinearGradient(0, 0, 0, -L); grd.addColorStop(0, '#c9c9c9'); grd.addColorStop(0.55, '#eeeeee'); grd.addColorStop(1, '#ffffff');
        g.fillStyle = grd; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(W, -L * 0.25, W * 0.9, -L * 0.7, 0, -L); g.bezierCurveTo(-W * 0.9, -L * 0.7, -W, -L * 0.25, 0, 0); g.fill();
        g.strokeStyle = 'rgba(150,150,150,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -L * 0.15); g.lineTo(0, -L * 0.8); g.stroke();
        g.restore();
      }
      g.restore();
    }
    return c;
  }
  // ---- leafy branch card (v16): a branch with side twigs carrying 20–60 leaves of the style's shape, painted back
  // to front with a soft contact shadow under each leaf and lighter leaves in front — one card reads as a full,
  // deep piece of crown, so a tree needs far fewer cards (SpeedTree-style branch cards).
  function branchCell(Bo, v) {
    const shape = Bo.shape || SHAPE_OF(style), N = Math.round((Bo.leaves ?? 40) * (shape === 'small' ? 1.8 : 1)), tw = Math.max(2, Math.round(Bo.twigs ?? 5));
    const flowers = v === 3 && (opts.blossom || ['flowering', 'holly', 'berry', 'hydrangea'].includes(style));
    const bark = hsl(26, 26, 24), items = [], stems = [];
    const path = (x0, y0, ang, len, bend) => (t) => { const a2 = ang + bend * t; return [x0 + Math.sin(ang) * len * t + Math.sin(a2) * len * t * 0.05, y0 - Math.cos(a2) * len * t]; };
    const main = path(128 + rng.signed() * 6, 254, rng.signed() * 0.1, 205 + rng() * 25, rng.signed() * 0.3);
    stems.push([main, 4.2, 1]);
    for (let i = 0; i < tw; i++) { // side twigs, alternating, longer low down
      const t = 0.18 + 0.7 * (i + rng() * 0.6) / tw, q = main(t), side = i % 2 ? 1 : -1;
      stems.push([path(q[0], q[1], side * rng.range(0.55, 1.05), rng.range(70, 105) * (1 - 0.45 * t), rng.signed() * 0.6), 2.4 * (1 - 0.4 * t), 0.85]);
    }
    const per = N / stems.length;
    for (const [f, , k] of stems) for (let i = 0; i < per; i++) {
      const t = 0.2 + 0.8 * rng(), q = f(t), q2 = f(Math.min(1, t + 0.02)), dir = Math.atan2(q2[0] - q[0], q[1] - q2[1]);
      const sp = rng.range(0.5, 1.15) * (rng() < 0.5 ? -1 : 1);
      items.push({ x: q[0], y: q[1], ang: dir + sp, k: k * (1 - 0.3 * t) * rng.range(0.8, 1.15), z: rng() });
    }
    for (let i = 0; i < 3; i++) { const q = main(1); items.push({ x: q[0], y: q[1], ang: rng.signed() * 0.5, k: 0.9, z: 0.6 + rng() * 0.4 }); } // tip
    items.sort((a, b) => a.z - b.z);
    g.lineCap = 'round';
    for (const [f, w] of stems) { g.strokeStyle = bark; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 12; i++) { const q = f(i / 12); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.stroke(); }
    const draw = (it, shadow) => {
      const h = hue + rng.signed() * 7, l = 24 + it.z * 18 + rng.signed() * 3, k = it.k;
      if (shadow) { g.save(); g.globalAlpha = 0.28; g.translate(2.5, 3.5); }
      if (shape === 'maple') maple(it.x, it.y, it.ang, 22 * k, shadow ? 0 : h, shadow ? 4 : l + 8);
      else if (shape === 'needle') { g.save(); g.translate(it.x, it.y); g.rotate(it.ang); for (let n = 0; n < 9; n++) { const a = rng.signed() * 0.7, L = 26 * k * rng.range(0.7, 1.1); g.strokeStyle = shadow ? '#000' : hsl(h, 40, l - 2 + rng() * 8); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * L, -Math.cos(a) * L); g.stroke(); } g.restore(); }
      else {
        const L = (shape === 'small' ? 17 : shape === 'lance' ? 40 : 40) * k, W = (shape === 'small' ? 6.5 : shape === 'lance' ? 5.5 : 14) * k;
        if (shadow) { g.fillStyle = '#000'; g.save(); g.translate(it.x, it.y); g.rotate(it.ang); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(W, -L * 0.22, W * 0.95, -L * 0.72, 0, -L); g.bezierCurveTo(-W * 0.95, -L * 0.72, -W, -L * 0.22, 0, 0); g.fill(); g.restore(); }
        else if (shape === 'proc') procDraw(it.x, it.y, it.ang, L * 1.05, opts.leafShape || LEAF_SHAPES.ovate, h, 50, l, 1 + (v % 2));
        else leaf(it.x, it.y, it.ang, L, W, h, 50, l, shape === 'ovate' && k > 0.6);
      }
      if (shadow) g.restore();
    };
    for (const it of items) { draw(it, true); draw(it, false); }
    if (flowers) for (let i = 0; i < 12; i++) { const it = items[Math.floor(rng() * items.length)], r = 9 + rng() * 6, fh = flowerHue + rng.signed() * 12;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + rng(); g.fillStyle = hsl(fh, 70, 70 + rng() * 12); g.beginPath(); g.ellipse(it.x + Math.cos(a) * r * 0.6, it.y - 10 + Math.sin(a) * r * 0.6, r * 0.55, r * 0.38, a, 0, 7); g.fill(); }
      g.fillStyle = hsl(48, 90, 60); g.beginPath(); g.arc(it.x, it.y - 10, r * 0.22, 0, 7); g.fill(); }
  }
  for (let v = 0; v < 4; v++) {
    hue = baseHue + (opts.hueOffsets?.[v] ?? 0);
    const [ox, oy] = cellOrigin(v);
    g.save(); g.beginPath(); g.rect(ox, oy, 256 * S0, 256 * S0); g.clip(); g.translate(ox, oy); g.scale(S0, S0);
    const bx = 128, by = 254;
    if (opts.branch) { branchCell(opts.branch, v); g.restore(); continue; }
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
        if (shape === 'proc') { procDraw(x, y, ang, L, opts.leafShape, h, 55, l, 1 + (v % 2)); return; }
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
      case 'proc': { // v19: one procedural leaf per cell (four seeds: the margin and veins differ a little)
        const sp = opts.leafShape || LEAF_SHAPES.ovate, L = 236 / Math.max(1, sp.aspect * 1.05);
        twig(bx, by, bx, by - 14, 3);
        procDraw(bx, by - 10, rng.signed() * 0.06, Math.min(236, L), sp, hue + rng.signed() * 6, 50, 34 + v * 3, v + 1);
        break;
      }
      case 'ivy': { // v17: one ivy leaf per cell — 3–5 pointed lobes, glossy dark green, pale palmate veins
        const lobes = [5, 3, 5, 3][v], R = 112, hh = hue + rng.signed() * 6, ll = 22 + v * 3;
        g.save(); g.translate(bx, 236);
        const pts = []; const spread = lobes === 5 ? [-1.45, -0.75, 0, 0.75, 1.45] : [-0.95, 0, 0.95], len = lobes === 5 ? [0.55, 0.85, 1, 0.85, 0.55] : [0.7, 1, 0.7];
        g.beginPath(); g.moveTo(0, 0);
        spread.forEach((a, k) => { const L = R * len[k], a0 = a - 0.32, a1 = a + 0.32; g.quadraticCurveTo(Math.sin(a0) * L * 0.55, -Math.cos(a0) * L * 0.55, Math.sin(a) * L, -Math.cos(a) * L); g.quadraticCurveTo(Math.sin(a1) * L * 0.55, -Math.cos(a1) * L * 0.55, Math.sin(a1) * L * 0.32, -Math.cos(a1) * L * 0.32); pts.push([Math.sin(a) * L, -Math.cos(a) * L]); });
        g.closePath();
        const grd = g.createRadialGradient(0, -R * 0.3, 4, 0, -R * 0.4, R); grd.addColorStop(0, hsl(hh - 4, 45, ll + 12)); grd.addColorStop(1, hsl(hh + 6, 50, ll - 4));
        g.fillStyle = grd; g.fill(); g.strokeStyle = hsl(hh, 40, ll - 10, 0.7); g.lineWidth = 2; g.stroke();
        g.strokeStyle = hsl(hh - 20, 25, ll + 34, 0.75); g.lineWidth = 2.2; for (const [x, y] of pts) { g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(x * 0.3, y * 0.45, x * 0.85, y * 0.85); g.stroke(); }
        g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.ellipse(-R * 0.15, -R * 0.45, R * 0.2, R * 0.12, -0.4, 0, 7); g.fill();
        g.strokeStyle = hsl(30, 30, 30); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 18); g.stroke();
        g.restore();
        break;
      }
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

return { BARK_DEPTH, GROUND_DEPTH, GROUND_STYLES, BARK_LABELS, BARK_STYLES, setFromArrays, barkMaps, barkMapsFull, groundMaps, hslRgb, leafMapsFrom, checkerCanvas, leafAtlasCanvas }; })();
return { tree:__M['core/tree.js'], grass:__M['core/grass.js'], aquatic:__M['core/aquatic.js'], flower:__M['core/flower.js'], tex:__M['textures.js'], texgen:__M['core/texgen.js'] }; };
const DP=DP_MAKE();   /* v186: the bundle is a named function, so its source can be shipped to a worker thread (tree growing: engine/core/pe_heavy_jobs.js) */
const DP_BARK_SRC="(()=>{ // Per-texel procedural materials: periodic value noise, fBm, periodic Voronoi and small \"texel programs\" that write\n// colour (sRGB 0..1), height (0..1, white = high) and roughness for one texel, then bake to typed arrays with\n// matching tangent-space normals and ambient occlusion. Ported from the Parallax Texture Generator\n// (dstewart3919.github.io/parallax-texture-generator, the same team) and extended to non-square tiles: bark tiles\n// are 1 wide \u00d7 2 long, so features use lattice periods (p, 2p) to stay round. Every program tiles in u and v.\n// Pure JS (no DOM, no three.js): textures.js turns the arrays into canvases.\n\nconst ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };\nconst cl = (x, a, b) => (x < a ? a : x > b ? b : x);\nconst mix = (a, b, t) => a + (b - a) * t;\nfunction hash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }\n// periodic value noise, lattice period px \u00d7 py\nfunction vn(x, y, px, py, s) {\n  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;\n  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;\n  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);\n  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);\n  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;\n}\nconst nz = (u, v, pu, pv, s) => vn(u * pu, v * pv, pu, pv, s);\nfunction fbm(u, v, pu, pv, o, s) { let a = 0.5, t = 0, n = 0, fu = pu, fv = pv; for (let i = 0; i < o; i++) { t += a * vn(u * fu, v * fv, fu, fv, s + i * 131); n += a; a *= 0.5; fu *= 2; fv *= 2; } return t / n; }\nconst ridged = (u, v, pu, pv, o, s) => 1 - Math.abs(2 * fbm(u, v, pu, pv, o, s) - 1);\n// periodic Voronoi on an nx \u00d7 ny grid of jittered points. vor() leaves its result in VR:\n// d1/d2 = nearest / second distance (grid units), id = cell id, cx/cy = nearest point (grid units).\nconst VR = { d1: 0, d2: 0, id: 0, cx: 0, cy: 0 };\nfunction cells(nx, ny, s, j = 0.9) {\n  const p = new Float32Array(nx * ny * 2);\n  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const k = (y * nx + x) * 2; p[k] = x + 0.5 + (hash(x, y, s) - 0.5) * j; p[k + 1] = y + 0.5 + (hash(x, y, s + 77) - 0.5) * j; }\n  return { nx, ny, p };\n}\n// ax / ay scale distances along x / y: ax > 1 makes cells long in y (vertical plates)\nfunction vor(C, u, v, ay = 1, ax = 1) {\n  const { nx, ny } = C, x = u * nx, y = v * ny, xi = Math.floor(x), yi = Math.floor(y);\n  const RI = Math.min(4, Math.ceil(Math.max(1, ay))), RJ = Math.min(4, Math.ceil(Math.max(1, ax)));\n  let d1 = 1e9, d2 = 1e9;\n  for (let dj = -RJ; dj <= RJ; dj++) for (let di = -RI; di <= RI; di++) {\n    const ci = xi + di, cj = yi + dj, wi = ((ci % nx) + nx) % nx, wj = ((cj % ny) + ny) % ny, k = (wj * nx + wi) * 2;\n    const px = C.p[k] + ci - wi, py = C.p[k + 1] + cj - wj, dx = (px - x) * ax, dy = (py - y) * ay, d = Math.sqrt(dx * dx + dy * dy);\n    if (d < d1) { d2 = d1; d1 = d; VR.id = wj * nx + wi; VR.cx = px; VR.cy = py; } else if (d < d2) d2 = d;\n  }\n  VR.d1 = d1; VR.d2 = d2;\n}\n// texel helpers (o = { r, g, b, h, ro })\nconst rgb = (o, r, g, b) => { o.r = r; o.g = g; o.b = b; };\nconst shade = (o, k) => { o.r *= k; o.g *= k; o.b *= k; };\nconst mixv = (o, r, g, b, t) => { if (t > 0) { o.r += (r - o.r) * t; o.g += (g - o.g) * t; o.b += (b - o.b) * t; } };\nconst mixc = (o, c, t) => mixv(o, c[0], c[1], c[2], t);\n\n// ---------- baking ----------\n// run a texel program over a W \u00d7 H tile (u across, v down; both 0..1)\nfunction bake(W, H, texel) {\n  const alb = new Float32Array(W * H * 3), h = new Float32Array(W * H), ro = new Float32Array(W * H), o = { r: 0, g: 0, b: 0, h: 0, ro: 0.9 };\n  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {\n    o.ro = 0.9; texel(x / W, y / H, o);\n    alb[i * 3] = cl(o.r, 0, 1); alb[i * 3 + 1] = cl(o.g, 0, 1); alb[i * 3 + 2] = cl(o.b, 0, 1); h[i] = cl(o.h, 0, 1); ro[i] = cl(o.ro, 0.03, 1);\n  }\n  return { W, H, alb, h, ro };\n}\nfunction boxBlur(a, W, H, r) { // wrapping separable box blur, two passes\n  r = Math.max(1, Math.min(Math.round(r), (Math.min(W, H) >> 1) - 1));\n  const b = a.slice(), t = new Float32Array(W * H), w = 2 * r + 1;\n  for (let pass = 0; pass < 2; pass++) {\n    for (let y = 0; y < H; y++) { const o = y * W; let s = 0; for (let k = -r; k <= r; k++) s += b[o + ((k % W) + W) % W]; for (let x = 0; x < W; x++) { t[o + x] = s / w; s += b[o + ((x + r + 1) % W)] - b[o + (((x - r) % W) + W) % W]; } }\n    for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[(((k % H) + H) % H) * W + x]; for (let y = 0; y < H; y++) { b[y * W + x] = s / w; s += t[((y + r + 1) % H) * W + x] - t[((((y - r) % H) + H) % H) * W + x]; } }\n  }\n  return b;\n}\n// tangent-space normals (OpenGL, green up) by Sobel. D = height range as a fraction of the tile WIDTH (square texels)\nfunction normalsFromHeight(h, W, H, D) {\n  const out = new Uint8ClampedArray(W * H * 4), s = (D * W) / 8;\n  for (let y = 0; y < H; y++) {\n    const ym = ((y - 1 + H) % H) * W, y0 = y * W, yp = ((y + 1) % H) * W;\n    for (let x = 0; x < W; x++) {\n      const xm = (x - 1 + W) % W, xp = (x + 1) % W;\n      const dx = h[ym + xp] + 2 * h[y0 + xp] + h[yp + xp] - (h[ym + xm] + 2 * h[y0 + xm] + h[yp + xm]);\n      const dy = h[yp + xm] + 2 * h[yp + x] + h[yp + xp] - (h[ym + xm] + 2 * h[ym + x] + h[ym + xp]);\n      const nx = -dx * s, ny = dy * s, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = (y0 + x) * 4;\n      out[k] = (nx * il * 0.5 + 0.5) * 255; out[k + 1] = (ny * il * 0.5 + 0.5) * 255; out[k + 2] = (il * 0.5 + 0.5) * 255; out[k + 3] = 255;\n    }\n  }\n  return out;\n}\n// ambient occlusion: how far each texel sits below its blurred neighbourhood at four scales (1 = open)\nfunction occlusion(h, W, H, strength = 1) {\n  const occ = new Float32Array(W * H);\n  for (const [r, w] of [[W / 256, 0.6], [W / 96, 0.9], [W / 40, 1.1], [W / 16, 1.2]]) { const b = boxBlur(h, W, H, r); for (let i = 0; i < W * H; i++) { const d = b[i] - h[i]; if (d > 0) occ[i] += d * w; } }\n  for (let i = 0; i < W * H; i++) occ[i] = cl(1 - occ[i] * 2.2 * strength, 0, 1);\n  return occ;\n}\n// rotate an sRGB colour's hue by deg (around the grey axis)\nfunction hueRotate(o, deg) {\n  if (!deg) return;\n  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = (1 - c) / 3, q = Math.sqrt(1 / 3) * s;\n  const { r, g, b } = o;\n  o.r = r * (c + k) + g * (k - q) + b * (k + q); o.g = r * (k + q) + g * (c + k) + b * (k - q); o.b = r * (k - q) + g * (k + q) + b * (c + k);\n}\n\n// ---------- bark (tile = 1 wide \u00d7 2 long) ----------\n// depth = relief as a fraction of the tile width: used for the normal map and as the parallax depth\nconst BARK_DEPTH = { smooth: 0.012, beech: 0.015, birch: 0.02, aspen: 0.02, plane: 0.025, cherry: 0.025, eucalyptus: 0.025, palm: 0.05, pine: 0.05, oak_thick: 0.07, oak_anime: 0.08, oak: 0.08, mossy: 0.08, redwood: 0.08, shagbark: 0.09, cork: 0.1 };\nfunction barkTexel(style, seed = 1) {\n  const s = seed * 7 + style.length * 131;\n  // lichen (v16): crustose patches (pale grey-green with a brighter rim and speckles) plus small yellow-orange\n  // rosettes, only on raised bark (ridge tops / plates), never in the fissures\n  const LC = cells(9, 18, s + 41);\n  const lichen = (u, v, o, amt, top = 1) => {\n    if (amt <= 0) return;\n    const f = fbm(u, v, 6, 12, 4, s + 9), patch = ss(0.56, 0.64, f) * top, rim = ss(0.54, 0.57, f) * (1 - ss(0.6, 0.66, f));\n    const sp = nz(u, v, 160, 320, s + 10);\n    mixv(o, 0.6 + 0.08 * sp, 0.64 + 0.06 * sp, 0.52, patch * amt * (0.75 + 0.25 * sp)); mixv(o, 0.76, 0.78, 0.66, rim * amt * 0.6 * top);\n    vor(LC, u + 0.02 * (sp - 0.5), v); if (hash(VR.id, 7, s) < 0.1 * amt) { const d = ss(0.2 + 0.06 * sp, 0.06, VR.d1) * top; mixv(o, 0.78, 0.6, 0.22, d * 0.85); o.h += 0.01 * d; }\n    o.h += 0.012 * patch * amt; o.ro = mix(o.ro, 0.97, patch * amt);\n  };\n  // ---- furrowed barks (v16 rewrite): warped, stretched Voronoi plates with rounded shoulders, fissures whose\n  // width and depth vary plate by plate, fine cracks across the plates, fibrous striations along the trunk, warm\n  // inner-bark walls, weathered grey tops, grit and lichen. One model, tuned per species.\n  const furrowed = (P) => {\n    P = { rag: 0.03, ...P };\n    const C = cells(P.nx, P.ny, s + 3), C2 = cells(P.nx * 2, P.ny * 2, s + 5, 0.8);\n    return (u, v, o) => {\n      const wu = u + P.warp * (fbm(u, v, 3, 6, 3, s + 1) - 0.5), wv = v + P.warp * 0.6 * (fbm(u, v, 2, 4, 3, s + 2) - 0.5);\n      vor(C, wu, wv, 1, P.ax); const id = VR.id, e = (VR.d2 - VR.d1) * 0.5 + P.rag * (fbm(u, v, 16, 32, 2, s + 15) - 0.5), along = v * C.ny - VR.cy;\n      const wvar = 0.6 + 0.8 * fbm(u, v, 4, 8, 2, s + 4), w = P.w * wvar, cellDepth = 0.7 + 0.3 * hash(id, 3, s);\n      const fiss = 1 - ss(0, w, e), shoulder = Math.pow(ss(0, w * 3.2, e), 0.55);\n      vor(C2, wu + 0.013, wv, 1, P.ax * 1.3); const e2 = (VR.d2 - VR.d1) * 0.5, crack = (1 - ss(0, w * 0.45, e2)) * shoulder * P.crack;\n      const fib = vn(wu * P.fib, wv * 8, P.fib, 8, s + 6), fib2 = vn(wu * P.fib * 0.33, wv * 4, Math.round(P.fib * 0.33), 4, s + 7);\n      const tilt = (hash(id, 4, s) - 0.5) * along * P.tilt, grit = nz(u, v, 128, 256, s + 8);\n      let h = 0.12 + 0.66 * shoulder + 0.07 * tilt * shoulder + P.fibH * (0.65 * fib + 0.35 * fib2 - 0.5) * shoulder - 0.5 * fiss * cellDepth * P.depth - 0.12 * crack + 0.015 * (grit - 0.5);\n      if (P.terrace) h += P.terrace * Math.floor(3 * fbm(u, v, 6, 12, 2, s + 12) + hash(id, 9, s)) / 3 * shoulder; // pine: flaking layers\n      // colour: deep fissure \u2192 inner-bark wall \u2192 plate body \u2192 weathered top\n      const pv = hash(id, 1, s), t = 0.86 + 0.24 * fbm(u, v, 12, 24, 3, s + 11);\n      const B = P.body, T = P.top, W = P.wall;\n      rgb(o, B[0] * (0.88 + 0.24 * pv) * t, B[1] * (0.88 + 0.24 * pv) * t, B[2] * (0.88 + 0.24 * pv) * t);\n      mixv(o, T[0] * t, T[1] * t, T[2] * t, ss(0.45, 0.85, shoulder) * P.weather * (0.5 + 0.5 * fib2));\n      mixv(o, W[0], W[1], W[2], ss(0.15, 0.75, fiss));\n      mixv(o, 0.07, 0.05, 0.04, ss(0.55, 0.95, fiss) * cellDepth);\n      mixv(o, W[0] * 0.8, W[1] * 0.8, W[2] * 0.8, crack * 0.7);\n      shade(o, 0.82 + 0.3 * fib * shoulder + 0.08 * (grit - 0.5));\n      o.h = h; o.ro = mix(0.86, 0.98, fiss);\n      lichen(u, v, o, P.lichen, ss(0.5, 0.9, shoulder));\n      if (P.moss) { const m = ss(0.4, 0.6, fbm(u, v, 4, 8, 4, s + 13)) * (0.35 + 0.65 * fiss + 0.3 * (1 - shoulder)), lump = nz(u, v, 96, 192, s + 14); mixv(o, 0.17 * (0.7 + 0.5 * lump), 0.27 * (0.7 + 0.5 * lump), 0.08, m * P.moss); o.h += 0.07 * m * P.moss * (0.5 + 0.5 * lump); o.ro = mix(o.ro, 0.99, m); }\n    };\n  };\n  const smooth = (P) => (u, v, o) => { // smooth barks: mottled skin, soft horizontal wrinkles, lenticels, scars\n    const b = fbm(u, v, 3, 6, 5, s), m = fbm(u, v, 8, 16, 3, s + 1), t = 0.86 + 0.22 * b, c = P.col;\n    rgb(o, c[0] * t, c[1] * t, c[2] * t); mixv(o, P.mott[0], P.mott[1], P.mott[2], ss(0.5, 0.72, m) * P.mottA);\n    const wr = vn(u * 3 + 0.4 * fbm(u, v, 2, 4, 2, s + 2), v * P.wrinkle, 3, P.wrinkle, s + 3), crease = ss(0.62, 0.9, wr);\n    shade(o, 1 - 0.14 * crease);\n    let h = 0.55 + 0.05 * (b - 0.5) - 0.03 * crease + 0.012 * (nz(u, v, 128, 256, s + 4) - 0.5);\n    if (P.flute) { const fl = vn(u * P.flute, v * 3, P.flute, 3, s + 5); h += 0.03 * (fl - 0.5); shade(o, 0.95 + 0.1 * fl); }\n    const len = ss(P.lent, P.lent + 0.05, vn(u * P.lentU, v * P.lentV, P.lentU, P.lentV, s + 6)); mixv(o, P.lentC[0], P.lentC[1], P.lentC[2], len * 0.85); h += P.lentH * len;\n    o.h = h; o.ro = P.ro; lichen(u, v, o, P.lichen);\n  };\n  // ---- conifer bark (v19 rewrite): long, irregular vertical plates split by deep dark fissures; each plate is a stack\n  // of thin papery flakes (jigsaw scales) \u2014 some still grey-brown and weathered, some freshly exposed cinnamon-orange\n  // underneath \u2014 with curled light flake edges, shadow under each lip, and fine fibre along the trunk. Grey and\n  // scaly up close, orange-red patches from a distance, like Scots / ponderosa pine.\n  // ---- real oak (v19.6, from the user's photos): ridges of blocky, crumbly plates running up the trunk, separated by\n  // deep near-black crevices that meander and fork; the ridges are lumpy chunks (relief, not painted lines); light grey weathered faces\n  // with warm grey-brown, darker brown in the breaks, whitish lichen. `oak_thick` = an old trunk: more, narrower,\n  // interwoven ridges, shallower and paler.\n  const oakBark = (P) => {\n    const K = cells(Math.round(P.cols * P.bk[0]), Math.round(P.rows * P.bk[1]), s + 12, 0.95);\n    return (u, v, o) => {\n      const jg = 0.02 * (fbm(u, v, 30, 50, 2, s + 22) - 0.5), wu = u + 0.07 * (fbm(u, v, 3, 4, 3, s + 1) - 0.5) + jg, wv = v + 0.04 * (fbm(u, v, 2, 3, 3, s + 2) - 0.5);\n      const r1 = 1 - Math.abs(6 * (fbm(wu, wv, P.cols, P.rows, 3, s + 4) - 0.5)), r2 = (1 - Math.abs(6 * (fbm(wu + 0.2, wv, P.cols * 2, P.rows * 2, 2, s + 5) - 0.5))) * ss(0.4, 0.65, fbm(u, v, 4, 6, 2, s + 16));\n      const crev = Math.max(ss(0.66, 0.92, r1), 0.75 * ss(0.78, 0.97, r2)), side = Math.max(ss(0.3, 0.75, r1), 0.6 * ss(0.5, 0.85, r2));\n      // breaks across the ridges (blocks): short, slightly tilted horizontal cracks\n      vor(K, wu, wv, 1, 1); const lump = 1 - Math.min(1, VR.d1 * 1.4), seam = 1 - ss(0, 0.09, (VR.d2 - VR.d1) * 0.5); // crumbly chunks\n      const grain = nz(u, v, 128, 256, s + 8), speck = nz(u, v, 90, 180, s + 9), t = 0.88 + 0.2 * fbm(u, v, 10, 18, 3, s + 10);\n      o.h = 0.62 - 0.2 * side * P.depth - 0.4 * crev * P.depth + 0.1 * lump * P.chunk - 0.07 * seam * P.chunk * (1 - side) + 0.015 * (grain - 0.5);\n      const L = P.light;\n      rgb(o, 0.56 * L * t, 0.53 * L * t, 0.49 * L * t); // weathered grey faces\n      mixv(o, 0.44 * t, 0.36 * t, 0.29 * t, ss(0.45, 0.7, fbm(u, v, 5, 8, 3, s + 11)) * 0.6); // warm grey-brown patches\n      mixv(o, 0.72 * L, 0.71 * L, 0.68 * L, ss(0.6, 0.85, speck) * (1 - side) * 0.55); // pale lichen-white flecks\n      shade(o, (0.86 + 0.22 * lump) * (1 - 0.1 * seam * P.chunk * (1 - side)) * (0.94 + 0.12 * (grain - 0.5)));\n      mixv(o, 0.3, 0.24, 0.19, side * 0.7); // darker brown sides and breaks\n      mixv(o, 0.08, 0.06, 0.05, ss(0.4, 1, crev)); // near-black crevices\n      o.ro = mix(0.88, 0.98, crev);\n      lichen(u, v, o, 0.25, (1 - side));\n    };\n  };\n  const pineBark = () => (u, v, o) => {\n    // jagged warp (small, sharp) so every outline is ragged, not polygonal\n    const jg = 0.012 * (fbm(u, v, 40, 60, 2, s + 22) - 0.5), wu = u + 0.06 * (fbm(u, v, 4, 6, 3, s + 1) - 0.5) + jg, wv = v + 0.03 * (fbm(u, v, 3, 5, 3, s + 2) - 0.5) + jg * 0.6;\n    // open, meandering fissures running up the trunk (ridged noise, long along v), plus shorter side cracks\n    const c1 = 1 - Math.abs(6 * (fbm(wu, wv, 7, 3, 3, s + 4) - 0.5)), c2 = (1 - Math.abs(6 * (fbm(wu + 0.3, wv, 13, 7, 3, s + 5) - 0.5))) * ss(0.45, 0.65, fbm(u, v, 5, 8, 2, s + 16));\n    const fiss = Math.max(ss(0.87, 0.985, c1), 0.8 * ss(0.9, 0.99, c2)), near = Math.max(ss(0.55, 0.9, c1), 0.7 * ss(0.65, 0.92, c2));\n    // shingled flakes: contour layers of a noise field; each step is one flake with a curled light lip and a shadow\n    const L = (fbm(wu, wv, 9, 13, 4, s + 31) * 0.7 + 0.3 * fbm(wu, wv, 22, 18, 2, s + 32)) * 10;\n    const layer = Math.floor(L), fr = L - layer, lip = 1 - ss(0, 0.09, fr), under = ss(0.86, 1, fr);\n    const fibre = vn(wu * 70, wv * 6, 70, 6, s + 6), grain = nz(u, v, 128, 256, s + 8), speck = nz(u, v, 96, 192, s + 9);\n    const outer = ss(0.32, 0.58, 0.3 * hash(layer, 11, s) + 0.7 * fbm(u, v, 3, 5, 3, s + 11)); // 1 = weathered grey flake, 0 = exposed pink inner bark\n    o.h = 0.55 + 0.035 * (layer % 5) + 0.025 * fr + 0.01 * (fibre - 0.5) - 0.12 * near - 0.4 * fiss + 0.01 * (grain - 0.5);\n    const t = 0.9 + 0.18 * fbm(u, v, 10, 20, 3, s + 12);\n    rgb(o, 0.66 * t, 0.44 * t, 0.4 * t); // salmon-pink inner bark\n    mixv(o, 0.58 * t, 0.57 * t, 0.56 * t, outer); // silver-grey weathered flakes\n    mixv(o, 0.4, 0.4, 0.41, Math.max(outer * ss(0.55, 0.75, speck) * 0.55, near * 0.6)); // darker grey: mottling, and along the cracks\n    mixv(o, 0.74, 0.72, 0.69, lip * 0.5 * (1 - near)); // light curled flake edges\n    shade(o, 1 - 0.32 * under); // shadow under each lip\n    shade(o, 0.93 + 0.1 * fibre + 0.08 * (grain - 0.5));\n    mixv(o, 0.16, 0.15, 0.15, ss(0.05, 0.7, fiss)); mixv(o, 0.07, 0.065, 0.065, ss(0.6, 1, fiss)); // charcoal fissures\n    o.ro = mix(0.82, 0.96, fiss);\n    lichen(u, v, o, 0.15, outer * (1 - near));\n  };\n  // ---- cork oak (v19.1): one continuous spongy mass, not plates. Deep meandering crevices run mostly up the trunk\n  // (ridged noise stretched along it, strongly warped, at two scales so big ridges fork into smaller ones); the ridges\n  // are thick and rounded, built of crumbly ledges (fine contour layers) and pitted all over (small cells); tan to\n  // warm brown, greying on the tops, reddish-brown and then near-black down in the crevices.\n  const corkBark = () => {\n    const P = cells(22, 40, s + 5, 0.95), K = cells(9, 14, s + 12, 0.9);\n    return (u, v, o) => {\n      const wu = u + 0.16 * (fbm(u, v, 3, 4, 3, s + 1) - 0.5) + 0.05 * (fbm(u, v, 9, 12, 2, s + 2) - 0.5), wv = v + 0.08 * (fbm(u, v, 2, 3, 3, s + 3) - 0.5);\n      const r1 = Math.max(0, 1 - Math.abs(5.5 * (fbm(wu, wv, 4, 2, 3, s + 4) - 0.5))), r2 = Math.max(0, 1 - Math.abs(5 * (fbm(wu + 0.21, wv, 9, 4, 3, s + 6) - 0.5))); // ridges: 1 on the crest, 0 in the crevice\n      const ridge = Math.min(1, ss(0.0, 0.55, 1 - r1) * (1 - 0.75 * ss(0.3, 0.95, r2) * ss(0.2, 0.6, 1 - r1)));\n      const crev = 1 - ss(0.05, 0.4, ridge), top = ss(0.6, 0.95, ridge);\n      const L = (fbm(wu, wv, 5, 26, 3, s + 7) + 0.25 * wv * 0) * 8, fr = L - Math.floor(L), lip = 1 - ss(0, 0.14, fr), under = ss(0.8, 1, fr); // crumbly ledges\n      vor(P, wu, wv, 1, 1); const pit = ss(0.22, 0.05, VR.d1) * ss(0.55, 0.85, hash(VR.id, 3, s)); // spongy pits\n      vor(K, wu + 0.03 * (fbm(u, v, 12, 20, 2, s + 13) - 0.5), wv, 1, 1); const lump = Math.pow(1 - Math.min(1, VR.d1 * 1.6), 0.7), seam = 1 - ss(0, 0.07, (VR.d2 - VR.d1) * 0.5); // crumbly chunks on the ridges\n      const grain = nz(u, v, 128, 256, s + 8), blot = fbm(u, v, 3, 5, 3, s + 9);\n      o.h = 0.08 + 0.55 * Math.pow(ridge, 0.75) + 0.09 * lump * ridge - 0.05 * seam * ridge + 0.05 * (fr - 0.5) * ridge - 0.04 * pit * ridge + 0.02 * (grain - 0.5);\n      const t = 0.85 + 0.25 * fbm(u, v, 8, 14, 3, s + 10);\n      rgb(o, 0.6 * t, 0.49 * t, 0.37 * t); // tan cork\n      mixv(o, 0.47 * t, 0.33 * t, 0.22 * t, ss(0.4, 0.7, blot) * 0.6); // warmer brown patches\n      mixv(o, 0.6, 0.57, 0.52, top * ss(0.5, 0.7, fbm(u, v, 5, 8, 3, s + 11)) * 0.4); // weathered grey on the crests\n      mixv(o, 0.68, 0.57, 0.45, lip * ridge * 0.25); shade(o, 1 - 0.3 * under * ridge); // ledge lips and their shadows\n      shade(o, 1 - 0.35 * pit); shade(o, (0.92 + 0.12 * (grain - 0.5)) * (0.9 + 0.14 * lump) * (1 - 0.25 * seam * ridge));\n      mixv(o, 0.36, 0.21, 0.13, ss(0.05, 0.55, crev)); mixv(o, 0.07, 0.05, 0.04, ss(0.5, 0.95, crev));\n      o.ro = mix(0.9, 0.98, crev);\n      lichen(u, v, o, 0.18, top);\n    };\n  };\n  switch (style) {\n    case 'oak': return oakBark({ cols: 7, rows: 2, depth: 1, chunk: 1, light: 1, bk: [1.3, 4.5] }); // v19.6 from the user's oak photo\n    case 'oak_thick': return oakBark({ cols: 13, rows: 3, depth: 0.75, chunk: 0.7, light: 1.0, bk: [1.6, 6] }); // v19.6 old thick oak: long narrow interwoven ridges, paler\n    case 'oak_anime': return furrowed({ nx: 7, ny: 5, ax: 3.4, warp: 0.07, w: 0.13, depth: 1, crack: 0.2, fib: 80, fibH: 0.14, tilt: 0.1, weather: 0.7, body: [0.3, 0.25, 0.2], top: [0.46, 0.43, 0.39], wall: [0.24, 0.15, 0.1], lichen: 0.55 });\n    case 'mossy': return furrowed({ nx: 7, ny: 5, ax: 3.4, warp: 0.07, w: 0.13, depth: 1, crack: 0.2, fib: 80, fibH: 0.14, tilt: 0.1, weather: 0.5, body: [0.27, 0.23, 0.18], top: [0.4, 0.39, 0.34], wall: [0.2, 0.14, 0.1], lichen: 0.3, moss: 0.95 });\n    case 'pine': return pineBark(); // v19 rewrite: flaky conifer plates (the v16 version read as paving stones)\n    case 'redwood': return furrowed({ nx: 12, ny: 3, ax: 7, warp: 0.07, w: 0.15, depth: 1, crack: 0.1, fib: 110, fibH: 0.22, tilt: 0.05, weather: 0.8, body: [0.47, 0.23, 0.14], top: [0.55, 0.44, 0.38], wall: [0.3, 0.13, 0.08], lichen: 0.1 });\n    case 'shagbark': return furrowed({ nx: 8, ny: 3, ax: 6.5, warp: 0.03, w: 0.07, depth: 0.95, crack: 0.25, fib: 90, fibH: 0.12, tilt: 0.45, weather: 0.75, body: [0.38, 0.35, 0.31], top: [0.55, 0.53, 0.49], wall: [0.16, 0.12, 0.1], lichen: 0.35 });\n    case 'cork': return corkBark(); // v19.1 rewrite: spongy corky ridges (the v16 version read as pebbles)\n    case 'birch': case 'aspen': { const E = cells(3, 6, s + 8), D = cells(2, 5, s + 9); return (u, v, o) => { // papery white skin, lenticel dashes, black patches / eye scars, peeling curls\n      const b = fbm(u, v, 4, 8, 4, s);\n      if (style === 'birch') rgb(o, 0.84 + 0.08 * b, 0.83 + 0.08 * b, (0.8 + 0.08 * b)); else rgb(o, (0.74 + 0.08 * b) * 0.98, 0.76 + 0.08 * b, (0.69 + 0.08 * b) * 0.93);\n      mixv(o, 0.78, 0.7, 0.55, ss(0.6, 0.8, fbm(u, v, 5, 10, 3, s + 4)) * 0.3); // creamy tint\n      o.h = 0.6 + 0.04 * (b - 0.5) + 0.01 * (nz(u, v, 128, 256, s + 5) - 0.5); o.ro = 0.62;\n      const lv = vn(u * 7, v * 190, 7, 190, s + 2), len = ss(style === 'birch' ? 0.86 : 0.9, 0.93, lv), core = ss(0.93, 0.96, lv);\n      mixv(o, 0.42, 0.33, 0.27, len * 0.75); mixv(o, 0.08, 0.07, 0.06, core); o.h -= 0.03 * len + 0.02 * core;\n      const pn = vn(u * 2, v * 34, 2, 34, s + 6) * 0.7 + 0.3 * vn(u * 6, v * 34, 6, 34, s + 16), peel = ss(0.74, 0.77, pn) * (1 - ss(0.8, 0.83, pn)); // curled horizontal strip edge\n      mixv(o, 0.72, 0.52, 0.36, peel * 0.55); o.h += 0.04 * peel;\n      if (style === 'birch') { const pat = ss(0.63, 0.7, fbm(u, v, 3, 6, 5, s + 3)); vor(D, u, v, 1.6, 1); const dia = ss(0.3, 0.15, VR.d1) * (hash(VR.id, 2, s) < 0.4 ? 1 : 0); const k = Math.max(pat, dia); mixv(o, 0.09, 0.08, 0.08, k * 0.92); o.h -= 0.04 * k; o.ro = mix(o.ro, 0.9, k); }\n      else { vor(E, u, v, 2.2, 1); if (hash(VR.id, 5, s) < 0.45) { const eye = ss(0.3, 0.12, VR.d1); mixv(o, 0.1, 0.1, 0.09, eye); o.h -= 0.06 * eye; } }\n      lichen(u, v, o, 0.15);\n    }; }\n    case 'beech': return smooth({ col: [0.58, 0.58, 0.55], mott: [0.43, 0.48, 0.4], mottA: 0.55, wrinkle: 36, lent: 2, lentU: 1, lentV: 1, lentC: [0, 0, 0], lentH: 0, ro: 0.7, lichen: 0.45 });\n    case 'cherry': return smooth({ col: [0.38, 0.18, 0.13], mott: [0.3, 0.2, 0.18], mottA: 0.5, wrinkle: 22, lent: 0.82, lentU: 3, lentV: 120, lentC: [0.58, 0.45, 0.35], lentH: 0.05, ro: 0.42, lichen: 0.1 });\n    case 'smooth': return smooth({ col: [0.47, 0.4, 0.33], mott: [0.55, 0.47, 0.42], mottA: 0.5, wrinkle: 28, flute: 14, lent: 0.9, lentU: 4, lentV: 70, lentC: [0.3, 0.25, 0.2], lentH: -0.02, ro: 0.78, lichen: 0.2 });\n    case 'plane': { // v19.4: London plane \u2014 a smooth skin shed in irregular rounded patches (camouflage): olive-grey\n      // base, then cream, yellow-green, khaki and grey patches laid over it with ragged edges, a thin raised lip on the\n      // newer patch and a faint shadow where it overlaps the older one\n      const PAL = [[0.44, 0.44, 0.33], [0.86, 0.81, 0.6], [0.66, 0.7, 0.54], [0.52, 0.48, 0.41], [0.76, 0.68, 0.5], [0.9, 0.87, 0.72], [0.58, 0.6, 0.45]];\n      return (u, v, o) => {\n        const jg = 0.01 * (fbm(u, v, 36, 56, 2, s + 22) - 0.5), wu = u + 0.08 * (fbm(u, v, 3, 5, 3, s + 7) - 0.5) + jg, wv = v + 0.06 * (fbm(u, v, 3, 5, 3, s + 8) - 0.5) + jg;\n        // camouflage: four independent patch fields laid one over another (older under, newer on top), so patches are\n        // big flat areas with ragged edges, not nested rings\n        const t = 0.93 + 0.1 * fbm(u, v, 12, 24, 3, s + 4); let lip = 0, shadow = 0, hh = 0;\n        rgb(o, PAL[0][0] * t, PAL[0][1] * t, PAL[0][2] * t);\n        for (let k = 0; k < 4; k++) {\n          const f = fbm(wu + 0.31 * k, wv + 0.17 * k, 3 + k, 5 + k, 4, s + 40 + k * 17), th = 0.47 + 0.035 * k, m = ss(th, th + 0.008, f), c = PAL[[3, 1, 2, 5][k]];\n          mixv(o, c[0] * t, c[1] * t, c[2] * t, m);\n          const band = ss(th - 0.02, th, f) * (1 - m); shadow = Math.max(shadow * (1 - m), band); lip = Math.max(lip * (1 - m), ss(th + 0.008, th + 0.004, f) * m); hh += 0.015 * m;\n        }\n        mixv(o, 0.9, 0.87, 0.76, lip * 0.4); shade(o, 1 - 0.2 * shadow);\n        mixv(o, 0.36, 0.35, 0.3, ss(0.6, 0.8, nz(u, v, 64, 128, s + 9)) * 0.12); // fine speckle\n        o.h = 0.5 + hh + 0.03 * lip - 0.025 * shadow + 0.006 * (nz(u, v, 128, 256, s + 5) - 0.5); o.ro = 0.7; lichen(u, v, o, 0.05);\n      };\n    }\n    case 'eucalyptus': { // v19.4: gum bark \u2014 satin-smooth, shed in long vertical strips: cream, pale grey, grey-green,\n      // salmon and tan bands with soft blended borders, darker thin edges where a strip is peeling (with a slight lift),\n      // fine vertical streaks\n      const PAL = [[0.86, 0.82, 0.72], [0.7, 0.71, 0.68], [0.6, 0.64, 0.55], [0.8, 0.6, 0.5], [0.68, 0.58, 0.46], [0.9, 0.86, 0.78]];\n      return (u, v, o) => {\n        const wu = u + 0.05 * (fbm(u, v, 3, 2, 3, s + 7) - 0.5) + 0.006 * (fbm(u, v, 30, 20, 2, s + 22) - 0.5);\n        const L = (fbm(wu, v, 6, 1, 4, s + 31) * 0.75 + 0.25 * fbm(wu, v, 14, 3, 2, s + 32)) * 8, layer = Math.floor(L), fr = L - layer;\n        const c = PAL[Math.floor(hash(layer, 1, s) * PAL.length)], cn = PAL[Math.floor(hash(layer + 1, 1, s) * PAL.length)], t = 0.94 + 0.1 * fbm(u, v, 8, 16, 3, s + 4);\n        rgb(o, c[0] * t, c[1] * t, c[2] * t); mixv(o, cn[0] * t, cn[1] * t, cn[2] * t, ss(0.55, 1, fr) * 0.5);\n        const peel = ss(0.55, 0.75, fbm(u, v, 3, 4, 2, s + 12)), edge = (1 - ss(0, 0.05, fr)) * peel, shadow = ss(0.93, 1, fr) * peel;\n        mixv(o, 0.42, 0.33, 0.27, edge * 0.6); shade(o, 1 - 0.2 * shadow);\n        const streak = vn(u * 40, v * 2, 40, 2, s + 2); shade(o, 0.95 + 0.08 * streak);\n        mixv(o, 0.45, 0.42, 0.38, ss(0.72, 0.85, nz(u, v, 48, 120, s + 9)) * 0.12); // sparse dark flecks\n        o.h = 0.5 + 0.015 * (layer % 3) + 0.04 * edge - 0.02 * shadow + 0.006 * (streak - 0.5); o.ro = 0.5;\n      };\n    }\n    case 'palm': return (u, v, o) => { // fibrous trunk with leaf-scar rings\n      const rv = v * 8 + 0.06 * (fbm(u, v, 2, 4, 3, s) - 0.5), fr = rv - Math.floor(rv), gap = Math.min(fr, 1 - fr), groove = 1 - ss(0, 0.07, gap), fib = vn(u * 40, v * 16, 40, 16, s + 2);\n      const t = 0.8 + 0.2 * fbm(u, v, 8, 16, 3, s + 3); rgb(o, 0.5 * t, 0.44 * t, 0.36 * t); shade(o, 0.85 + 0.25 * fib); mixv(o, 0.25, 0.2, 0.16, groove * 0.7);\n      o.h = 0.55 + 0.1 * fib - 0.35 * groove; o.ro = 0.9;\n    };\n    default: return smooth({ col: [0.45, 0.38, 0.3], mott: [0.38, 0.33, 0.27], mottA: 0.4, wrinkle: 30, lent: 2, lentU: 1, lentV: 1, lentC: [0, 0, 0], lentH: 0, ro: 0.75, lichen: 0.1 });\n  }\n}\n\n// ---------- grass ground (square tile) ----------\n// Soil (three-tone earth palette) under Voronoi grass tufts at 2\u20133 scales whose blades radiate from the cell\n// centres \u2014 the Parallax Texture Generator's lawn / meadow / dry-grassland recipe, coloured from the species.\nconst SOILC = { tan: [[0.4, 0.34, 0.26], [0.53, 0.45, 0.35], [0.64, 0.56, 0.45]], dark: [[0.17, 0.13, 0.1], [0.26, 0.2, 0.15], [0.35, 0.29, 0.22]], brown: [[0.28, 0.21, 0.15], [0.39, 0.3, 0.22], [0.5, 0.41, 0.31]] };\nfunction earth(o, u, v, s, P3) {\n  const m = fbm(u, v, 2, 2, 4, s + 101), md = fbm(u, v, 8, 8, 4, s + 102), g1 = nz(u, v, 256, 256, s + 103), g2 = nz(u, v, 128, 128, s + 104), t = cl(0.5 + 1.1 * (m - 0.5) + 0.7 * (md - 0.5), 0, 1);\n  const lo = t < 0.5, a = lo ? t * 2 : (t - 0.5) * 2, A = lo ? P3[0] : P3[1], B = lo ? P3[1] : P3[2], k = 1 + 0.25 * (g1 - 0.5) + 0.12 * (g2 - 0.5);\n  rgb(o, mix(A[0], B[0], a) * k, mix(A[1], B[1], a) * k, mix(A[2], B[2], a) * k);\n  if (g1 > 0.93) { o.r += 0.05; o.g += 0.05; o.b += 0.05; } else if (g1 < 0.06) shade(o, 0.75);\n}\nfunction soil(o, u, v, s, c) { const g = fbm(u, v, 4, 4, 5, s), d = fbm(u, v, 24, 24, 4, s + 1), gr = nz(u, v, 256, 256, s + 2); earth(o, u, v, s, c); o.h = 0.45 + 0.14 * (g - 0.5) + 0.04 * (d - 0.5) + 0.01 * (gr - 0.5); shade(o, 0.9 + 0.2 * d); o.ro = 0.95; }\nlet THR = 0;\nfunction tuft(C, u, v, s, k) { // blades radiating from a Voronoi cell centre\n  vor(C, u, v); const dx = u * C.nx - VR.cx, dy = v * C.ny - VR.cy, r = Math.hypot(dx, dy) / 0.8, a = Math.atan2(dy, dx), hr = hash(VR.id, 9, s); THR = hr;\n  return Math.max(0, 1 - r) * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(a * k * 0.5 + hr * 20 + r * 4 * (hr - 0.5))), 4));\n}\nfunction grassOver(o, u, v, s, Ls, cover, cg, ct, k) {\n  if (cover <= 0.01) return 0; let best = 0, hr = 0;\n  for (let i = 0; i < Ls.length; i++) { const t = tuft(Ls[i], u, v, s + i * 17, k) * (1 - 0.12 * i) * (hash(VR.id, 7, s + i) < cover * 1.15 ? 1 : 0); if (t > best) { best = t; hr = THR; } } // a tuft grows in a cell with chance \u2248 cover\n  const ug = cover * 0.7 * ss(0.2, 0.5, fbm(u, v, 6, 6, 3, s + 61)), gl = (cg[0] + cg[1] + cg[2]) / 3, fine = 0.8 + 0.4 * nz(u, v, 384, 384, s + 62);\n  mixv(o, mix(cg[0], gl, 0.3) * 0.55 * fine, mix(cg[1], gl, 0.3) * 0.55 * fine, mix(cg[2], gl, 0.3) * 0.5 * fine, ug); // understorey\n  const g = best * Math.min(1, 0.4 + cover); if (g < 0.02) return 0;\n  const tn = (0.72 + 0.5 * hr) * fine, cv = ss(0, 0.12, g);\n  mixv(o, mix(cg[0], gl, 0.25) * tn, mix(cg[1], gl, 0.25) * tn, mix(cg[2], gl, 0.25) * tn, cv); mixc(o, ct, ss(0.55, 1, best) * 0.55 * cv);\n  o.h = Math.max(o.h, 0.5 + 0.42 * g); o.ro = mix(o.ro, 0.8, cv); return g;\n}\nfunction pebbles(C, u, v, s, o, amt, sz) {\n  vor(C, u, v); if (hash(VR.id, 4, s) >= amt) return;\n  const st = ss(0.04, sz, (VR.d2 - VR.d1) * 0.5); if (st <= 0) return;\n  o.h += 0.08 * st; const sc = 0.35 + 0.25 * hash(VR.id, 5, s); mixv(o, sc * 1.02, sc, sc * 0.94, st); o.ro = mix(o.ro, 0.75, st);\n}\n// ---------- ground cover (SmartCore SmartGrass, github.com/SamG-Coder/SmartCoreScene1, MIT) ----------\n// Its colour table (materials.glsl / soils.glsl, linear albedo tuned against photographs) converted to sRGB,\n// and texel versions of what lies on and grows in a lawn besides grass: thatch, fallen leaves, bark mulch,\n// gravel and stones, weed rosettes, creeping groundcover with white flower heads.\nconst S8 = (r, g, b) => [r, g, b].map((x) => Math.pow(x, 1 / 2.2));\nconst SC = { strawPale: S8(0.78, 0.64, 0.41), strawGold: S8(0.58, 0.41, 0.195), strawGrey: S8(0.37, 0.31, 0.23), strawBrown: S8(0.25, 0.15, 0.07),\n  leafPale: S8(0.46, 0.35, 0.22), leafRed: S8(0.34, 0.19, 0.11), leafGrey: S8(0.3, 0.27, 0.22), barkPale: S8(0.26, 0.24, 0.21), barkDark: S8(0.07, 0.055, 0.045),\n  creepDeep: S8(0.06, 0.13, 0.04), creepBright: S8(0.13, 0.235, 0.065), flower: S8(0.72, 0.68, 0.74), weed: S8(0.07, 0.115, 0.055),\n  gravelOchre: S8(0.42, 0.28, 0.12), gravelGrey: S8(0.3, 0.29, 0.27), quartz: S8(0.48, 0.46, 0.42), stoneYellow: S8(0.44, 0.33, 0.17), stoneRust: S8(0.28, 0.16, 0.08) };\n// bare ground kinds: average colour (linear) \u2192 three-tone palette; crumbs = lumpiness, cracks = crust cracking\nconst SOILS = { loam: [0.14, 0.118, 0.1055, 1, 0], crust: [0.235, 0.2, 0.15, 0.35, 1], sandy: [0.15, 0.143, 0.132, 0.55, 0], sand: [0.36, 0.317, 0.259, 0.15, 0], stone: [0.2, 0.19, 0.18, 0.8, 0], snow: [0.8, 0.83, 0.87, 0.1, 0], trodden: [0.215, 0.14, 0.072, 0.55, 0] };\nconst soilPal = (k) => { const [r, g, b] = SOILS[k] || SOILS.loam; return [0.62, 1, 1.38].map((f) => S8(Math.min(1, r * f), Math.min(1, g * f), Math.min(1, b * f))); };\nfunction strawColour(pick) { const m = (a, b, t) => a.map((x, i) => mix(x, b[i], t)); return pick < 0.45 ? m(SC.strawPale, SC.strawGold, pick / 0.45) : pick < 0.82 ? m(SC.strawGold, SC.strawGrey, (pick - 0.45) / 0.37) : m(SC.strawGrey, SC.strawBrown, (pick - 0.82) / 0.18); }\n// thatch: strands lying combed one way, the combing turning every metre or so; drifts thick and thin.\n// Each strand is a long thin lens in a fine Voronoi cell, aimed along the local combing (tiles: all periodic).\nfunction thatch(o, u, v, s, amt, T1, T2) {\n  const drift = amt * ss(0.3, 0.7, fbm(u, v, 4, 4, 3, s + 201) + 0.25 * (amt - 0.5)); if (drift <= 0.02) return;\n  const comb = (fbm(u, v, 2, 2, 2, s + 202) - 0.5) * 2.2;\n  for (const [C, kk] of [[T1, 0], [T2, 1]]) {\n    const inl = lens(C, u, v, s + 203 + kk, drift * 1.4, 1.5, 0.07, 0.5, comb + (hash(Math.floor(u * C.nx), Math.floor(v * C.ny), s + 5) - 0.5) * 0.6); if (inl <= 0.01) continue;\n    const c = strawColour(0.6 * fbm(u, v, 6, 6, 2, s + 205) + 0.4 * hash(VR.id, 6, s + kk)); mixc(o, c, inl); o.h = Math.max(o.h, 0.47 + 0.05 * kk + 0.04 * inl); o.ro = mix(o.ro, 0.85, inl);\n  }\n}\n// one lens-shaped thing in each Voronoi cell (fallen leaf, bark chip): returns 0..1 inside, sets local coords\nfunction lens(C, u, v, s, amt, len, wid, pointy, angle = null) {\n  vor(C, u, v); const id = VR.id; if (hash(id, 11, s) > amt) return 0;\n  const ang = angle ?? hash(id, 12, s) * 6.283, dx = u * C.nx - VR.cx, dy = v * C.ny - VR.cy, x = dx * Math.cos(ang) + dy * Math.sin(ang), y = -dx * Math.sin(ang) + dy * Math.cos(ang), L = len * (0.7 + 0.5 * hash(id, 13, s));\n  if (Math.abs(x) >= L) return 0; const t = x / L, w = wid * L * Math.pow(1 - t * t, pointy); return 1 - ss(w * 0.75, w, Math.abs(y));\n}\nfunction fallenLeaves(o, u, v, s, amt, C1, C2) {\n  for (const [C, k] of [[C1, 0], [C2, 1]]) {\n    const inl = lens(C, u, v, s + 300 + k * 17, amt * ss(0.25, 0.6, fbm(u, v, 3, 3, 3, s + 301) + 0.3 * amt), 0.42, 0.22, 0.9); if (inl <= 0) continue;\n    const pick = hash(VR.id, 14, s + k), c = pick < 0.5 ? SC.leafPale : pick < 0.8 ? SC.leafRed : SC.leafGrey, mid = 1 - 0.25 * ss(0.03, 0, Math.abs(((v * C.ny - VR.cy) * Math.cos(hash(VR.id, 12, s + 300 + k * 17) * 6.283) - (u * C.nx - VR.cx) * Math.sin(hash(VR.id, 12, s + 300 + k * 17) * 6.283))));\n    mixv(o, c[0] * mid, c[1] * mid, c[2] * mid, inl); o.h = Math.max(o.h, 0.52 + 0.06 * k + 0.04 * hash(VR.id, 15, s)); o.ro = mix(o.ro, 0.8, inl);\n  }\n}\nfunction barkMulch(o, u, v, s, amt, C) {\n  const inl = lens(C, u, v, s + 400, amt, 0.48, 0.5, 0.35); if (inl <= 0) return;\n  const c = hash(VR.id, 16, s) < 0.6 ? SC.barkPale : SC.barkDark, g = 0.85 + 0.3 * vn(u * 300, v * 40, 300, 40, s + 401); mixv(o, c[0] * g, c[1] * g, c[2] * g, inl); o.h = Math.max(o.h, 0.5 + 0.08 * hash(VR.id, 17, s)); o.ro = mix(o.ro, 0.9, inl);\n}\nfunction stones(o, u, v, s, amt, C, small) {\n  vor(C, u, v); if (hash(VR.id, 21, s) > amt) return; const r = (VR.d2 - VR.d1) * 0.5, st = ss(0.02, small ? 0.16 : 0.22, r); if (st <= 0) return;\n  const pick = hash(VR.id, 22, s), c = small ? (pick < 0.6 ? SC.gravelOchre : SC.gravelGrey) : pick < 0.6 ? SC.quartz : pick < 0.85 ? SC.stoneYellow : SC.stoneRust, sh = 0.8 + 0.35 * Math.sqrt(st);\n  mixv(o, c[0] * sh, c[1] * sh, c[2] * sh, ss(0, 0.3, st)); o.h = Math.max(o.h, 0.45 + (small ? 0.06 : 0.14) * Math.sqrt(st)); o.ro = mix(o.ro, 0.7, st);\n}\n// weeds: flat rosettes of broad leaves, greyer and bluer than grass\nfunction weeds(o, u, v, s, amt, C) {\n  vor(C, u, v); if (hash(VR.id, 31, s) > amt * 0.6) return; const dx = u * C.nx - VR.cx, dy = v * C.ny - VR.cy, r = Math.hypot(dx, dy) / (0.35 + 0.15 * hash(VR.id, 32, s)), a = Math.atan2(dy, dx), n = 5 + Math.floor(hash(VR.id, 33, s) * 4);\n  const petal = Math.pow(Math.abs(Math.cos((a + hash(VR.id, 34, s) * 6.283) * n * 0.5)), 0.6), inl = (1 - ss(0.75 * petal, 0.95 * petal, r)) * ss(0, 0.08, petal); if (inl <= 0.01) return;\n  const t = 0.8 + 0.35 * (1 - r) * vn(u * 200, v * 200, 200, 200, s + 35); mixv(o, SC.weed[0] * t, SC.weed[1] * t, SC.weed[2] * t, inl); o.h = Math.max(o.h, 0.55 + 0.12 * (1 - r)); o.ro = mix(o.ro, 0.65, inl);\n}\n// creeping groundcover: a mat of small oval leaves, white flower heads standing out of it\nfunction creeper(o, u, v, s, amt, C, F) {\n  const mat = ss(0.45, 0.6, fbm(u, v, 5, 5, 3, s + 501) + 0.35 * (amt - 0.5)); if (mat <= 0.02) return;\n  const inl = lens(C, u, v, s + 502, 0.95, 0.42, 0.6, 0.5) * mat; if (inl > 0.01) { const k = hash(VR.id, 41, s), c = [0, 1, 2].map((i) => mix(SC.creepDeep[i], SC.creepBright[i], k)); mixc(o, c, inl); o.h = Math.max(o.h, 0.52 + 0.08 * inl); o.ro = mix(o.ro, 0.6, inl); }\n  vor(F, u, v); if (hash(VR.id, 42, s) < amt * 0.5 && mat > 0.3) { const f = ss(0.22, 0.12, VR.d1) * (0.6 + 0.4 * vn(u * 400, v * 400, 400, 400, s + 43)); if (f > 0.02) { mixc(o, SC.flower, f); o.h = Math.max(o.h, 0.62 + 0.1 * f); } }\n}\nfunction crustCracks(o, u, v, s, C) { vor(C, u, v); const e = (VR.d2 - VR.d1) * 0.5, crack = ss(0.04, 0.0, e); shade(o, 1 - 0.55 * crack); o.h -= 0.12 * crack; }\n\nconst GROUND_STYLES = ['auto', 'lush', 'dry', 'moss', 'mud', 'soil', 'forest', 'crust', 'sand', 'snow'];\n// parallax depth per style (fraction of the tile)\nconst GROUND_DEPTH = { auto: 0.05, lush: 0.04, dry: 0.05, moss: 0.06, mud: 0.04, soil: 0.04, forest: 0.06, crust: 0.035, sand: 0.03, snow: 0.03 };\n// cg / ct / dry: sRGB 0..1 grass, tip and dry colours; short: fine lawn tuft scales instead of meadow tufts.\n// Ground cover amounts 0..1 (added to each style's own): thatch, leaves (fallen), stones (gravel + stones), weeds (weeds + creeper).\nfunction groundTexel({ style = 'auto', cg = [0.22, 0.32, 0.11], ct = [0.42, 0.5, 0.2], dry = [0.82, 0.74, 0.47], dryFrac = 0.2, cover = 0.85, short = false, seed = 1, thatch: th = 0, leaves = 0, stones: stn = 0, weeds: wd = 0 } = {}) {\n  const s = seed * 13 + 5, k = short ? 9 : 7, L = short ? [cells(16, 16, s + 1, 1), cells(24, 24, s + 2, 1), cells(34, 34, s + 3, 1)] : [cells(8, 8, s + 1, 1), cells(12, 12, s + 2, 1), cells(17, 17, s + 3, 1)];\n  const P = cells(40, 40, s + 6), M = cells(9, 9, s + 7);\n  const T1 = cells(70, 70, s + 17), T2 = cells(96, 96, s + 18), LV1 = cells(14, 14, s + 8), LV2 = cells(20, 20, s + 9), BK = cells(18, 18, s + 10), GR = cells(64, 64, s + 11), ST = cells(16, 16, s + 12), WD = cells(7, 7, s + 13), CR = cells(56, 56, s + 14), FL = cells(18, 18, s + 15), CK = cells(10, 10, s + 16);\n  const dryMix = (c, t) => c.map((x, i) => mix(x, dry[i], t));\n  const cl01 = (x) => cl(x, 0, 1);\n  if (style === 'moss') return (u, v, o) => { // moss carpet: domed cushions + a few stones\n    vor(M, u, v); const e = (VR.d2 - VR.d1) * 0.5, hr = hash(VR.id, 1, s), dome = Math.sqrt(ss(0, 0.4, e)), fz = nz(u, v, 256, 256, s + 2), t = (0.65 + 0.45 * fz) * (0.75 + 0.3 * dome);\n    rgb(o, mix(cg[0] * 0.9, cg[0] * 1.6 + 0.06, hr * 0.7) * t, mix(cg[1] * 1.1, cg[1] * 1.25, hr) * t, mix(cg[2] * 0.8, cg[2] * 1.2, hr) * t); o.h = 0.3 + 0.45 * dome + 0.05 * (fz - 0.5); o.ro = 0.9;\n    pebbles(P, u, v, s + 4, o, 0.12, 0.25);\n    if (stn > 0) stones(o, u, v, s, cl01(stn), ST, false);\n  };\n  // per style: [soil palette, grass cover, dryness, pebbles, thatch, leaves, mulch, stones, weeds, soil kind for cracks]\n  const S = { auto: [dryFrac > 0.5 ? SOILC.tan : SOILC.brown, cover, dryFrac * 0.6, 0.15, 0.2, 0, 0, 0, 0.1], lush: [SOILC.dark, Math.max(cover, 0.95), dryFrac * 0.15, 0.05, 0.1, 0, 0, 0, 0.05], dry: [SOILC.tan, cover * 0.8, Math.max(0.7, dryFrac), 0.35, 0.5, 0, 0, 0.15, 0.05],\n    mud: [SOILC.dark, cover * 0.4, dryFrac * 0.3, 0.1, 0.1, 0, 0, 0, 0], soil: [SOILC.brown, cover * 0.15, Math.max(0.3, dryFrac), 0.6, 0.1, 0, 0, 0.3, 0.1],\n    forest: [soilPal('loam'), cover * 0.25, dryFrac * 0.3, 0.05, 0.15, 0.85, 0.35, 0.05, 0.25], crust: [soilPal('crust'), cover * 0.25, Math.max(0.6, dryFrac), 0.2, 0.3, 0, 0, 0.25, 0.05],\n    sand: [soilPal('sand'), cover * 0.2, Math.max(0.5, dryFrac), 0.15, 0.1, 0, 0, 0.2, 0], snow: [soilPal('snow'), cover * 0.12, Math.max(0.5, dryFrac), 0, 0, 0, 0, 0, 0] }[style] || [SOILC.brown, cover, dryFrac * 0.6, 0.15, 0.2, 0, 0, 0, 0.1];\n  const [pal, cov, dm, peb, th0, lv0, mul0, st0, wd0] = S, g0 = dryMix(cg, dm), t0 = dryMix(ct, dm);\n  const aTh = cl01(th0 + th), aLv = cl01(lv0 + leaves), aSt = cl01(st0 + stn), aWd = cl01(wd0 + wd);\n  return (u, v, o) => {\n    soil(o, u, v, s, pal);\n    if (style === 'mud') { const wet = ss(0.45, 0.6, fbm(u, v, 3, 3, 4, s + 8)); shade(o, 1 - 0.35 * wet); o.ro = mix(0.95, 0.35, wet); o.h -= 0.05 * wet; }\n    if (style === 'crust') crustCracks(o, u, v, s, CK);\n    if (style === 'snow') { o.ro = 0.6; o.h = 0.5 + 0.06 * (fbm(u, v, 6, 6, 4, s + 9) - 0.5); }\n    pebbles(P, u, v, s, o, peb, 0.2);\n    if (aSt > 0) { stones(o, u, v, s, aSt, GR, true); stones(o, u, v, s + 1, aSt * 0.6, ST, false); }\n    if (aTh > 0) thatch(o, u, v, s, aTh, T1, T2);\n    if (mul0 > 0) barkMulch(o, u, v, s, mul0, BK);\n    if (aLv > 0) fallenLeaves(o, u, v, s, aLv, LV1, LV2);\n    grassOver(o, u, v, s, L, cov * ss(0.15, 0.35, fbm(u, v, 8, 8, 3, s + 4) + 0.15), g0, t0, k);\n    if (aWd > 0) { creeper(o, u, v, s, aWd, CR, FL); weeds(o, u, v, s, aWd, WD); } // weeds and creepers crowd the grass out where they grow\n  };\n}\n\n// ---------- material arrays (v17: pure, so a Web Worker can build them) ----------\n// M = bake() result \u2192 RGBA byte arrays for albedo (hue-rotated, AO lightly multiplied in), normal, 16-bit height\n// packed into R (high) + G (low), AO and roughness, plus the float height for the 16-bit PNG.\nfunction materialArrays(M, depth, { hue = 0, aoMix = 0.45 } = {}) {\n  const { W, H, alb, h, ro } = M, n = W * H, ao = occlusion(h, W, H), o = { r: 0, g: 0, b: 0 };\n  const albedo = new Uint8ClampedArray(n * 4), height = new Uint8ClampedArray(n * 4), aoA = new Uint8ClampedArray(n * 4), rough = new Uint8ClampedArray(n * 4);\n  for (let i = 0; i < n; i++) {\n    o.r = alb[i * 3]; o.g = alb[i * 3 + 1]; o.b = alb[i * 3 + 2]; hueRotate(o, hue); const k = 1 - aoMix * (1 - ao[i]);\n    albedo[i * 4] = o.r * k * 255; albedo[i * 4 + 1] = o.g * k * 255; albedo[i * 4 + 2] = o.b * k * 255; albedo[i * 4 + 3] = 255;\n    const v = Math.round(h[i] * 65535); height[i * 4] = v >> 8; height[i * 4 + 1] = v & 255; height[i * 4 + 3] = 255;\n    aoA[i * 4] = aoA[i * 4 + 1] = aoA[i * 4 + 2] = ao[i] * 255; aoA[i * 4 + 3] = 255;\n    rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = ro[i] * 255; rough[i * 4 + 3] = 255;\n  }\n  return { W, H, depth, albedo, normal: normalsFromHeight(h, W, H, depth), height, ao: aoA, roughness: rough, h };\n}\n// bark tile sizes: quick (shown at once) and full (baked in the worker, swapped in when ready)\nconst BARK_QUICK = [128, 256], BARK_FULL = [512, 1024];\nconst barkArrays = (style, hue = 28, [W, H] = BARK_FULL, seed = 1) => materialArrays(bake(W, H, barkTexel(style, seed)), BARK_DEPTH[style] ?? 0.06, { hue: hue - 28 });\n\n return d=>barkArrays(d.style,d.hue); })()";
