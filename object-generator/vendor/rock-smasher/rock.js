// Rock core: procedural rock mesh, fractal crack growth, Voronoi fracture and simple rigid bodies.
// Pure JS (no three.js, no DOM). Reuses the seeded rng and the recursive branch grower from DynamicPlants.
import { makeRng, v3 } from '../dynamic-plants/core/rng.js';
import { growRecursive } from '../dynamic-plants/core/tree.js';

export const STRIDE = 12;           // triangle soup vertex: px py pz  nx ny nz  u v  inner  qx qy qz   (inner: 0 outer, .5 rock matrix under crystals, 1 fracture face)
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
export function makeShape(P) {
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
export const CRYSTAL_FORMS = ['cluster', 'point', 'druze', 'burst', 'cubic', 'geode'];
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
export const ATLAS_PAD = .02;
/* ---------- cut gems: one convex solid made of facet planes, built as an exact low-poly mesh ----------
   Every facet plane becomes one flat polygon of the solid.
   Facets are described as tiers: a plane at horizontal angle th that passes radius R0 at height y0 and R1 at y1. */
export const GEM_CUTS = { brilliant: 'Round brilliant', emerald: 'Emerald cut', hexagon: 'Hexagon', longhex: 'Long hexagon', trillion: 'Trillion', pentagon: 'Pentagon', pyramid: 'Pyramid' };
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
export function generateRock(P) {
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
export function toSoup(g) {
  const nTri = g.index.length / 3, s = new Float32Array(nTri * TRI);
  for (let i = 0; i < g.index.length; i++) { const v = g.index[i], o = i * STRIDE; s[o] = g.position[v * 3]; s[o + 1] = g.position[v * 3 + 1]; s[o + 2] = g.position[v * 3 + 2]; s[o + 3] = g.normal[v * 3]; s[o + 4] = g.normal[v * 3 + 1]; s[o + 5] = g.normal[v * 3 + 2]; s[o + 6] = g.uv[v * 2]; s[o + 7] = g.uv[v * 2 + 1]; s[o + 8] = g.matrix[v] * .5; s[o + 9] = g.param[v * 3]; s[o + 10] = g.param[v * 3 + 1]; s[o + 11] = g.param[v * 3 + 2]; }
  return { soup: s, nTri };
}

/* ---------- fracture: clip a closed triangle soup by a plane and cap the cut ---------- */
// keeps the side n.p <= d. Returns the same object when nothing is cut away, null when nothing is left.
export function clipSoup(m, nx, ny, nz, d) {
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
export function splitParts(m) {
  const nV = m.nTri * 3, s = m.soup, ids = new Map(), vid = new Int32Array(nV), par = []; 
  for (let i = 0; i < nV; i++) { const o = i * STRIDE, key = Math.round(s[o] * 2e4) + ',' + Math.round(s[o + 1] * 2e4) + ',' + Math.round(s[o + 2] * 2e4); let k = ids.get(key); if (k === undefined) { k = par.length; par.push(k); ids.set(key, k); } vid[i] = k; }
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < m.nTri; t++) { const a = find(vid[t * 3]); par[find(vid[t * 3 + 1])] = a; par[find(vid[t * 3 + 2])] = a; }
  const groups = new Map(); for (let t = 0; t < m.nTri; t++) { const r = find(vid[t * 3]); let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(t); }
  if (groups.size === 1) return [m];
  return [...groups.values()].map((g) => { const o = new Float32Array(g.length * TRI); g.forEach((t, j) => o.set(s.subarray(t * TRI, t * TRI + TRI), j * TRI)); return { soup: o, nTri: g.length }; });
}
/* Voronoi cells of `sites`, each intersected with the mesh */
/* ---------- rough break faces ----------
   Each flat fracture facet is subdivided and pushed in and out by a 3D noise of position. The push is along the
   facet's plane normal, the same way for the pieces on both sides, so neighbouring pieces still fit together, and it
   fades to nothing at the facet's edges, so the piece stays sealed where the break meets the surface or another facet. */
const hash3 = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1; };
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
           L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}
const breakNoise = (x, y, z) => vnoise(x, y, z) * .55 + vnoise(x * 2.1 + 5.2, y * 2.1, z * 2.1 - 3.1) * .3 + Math.abs(vnoise(x * 4.3 - 2, y * 4.3 + 7, z * 4.3)) * .3 - .08;
export function roughenFaces(m, scale = 1, amount = 1) {
  if (amount <= 0) return m;
  const s = m.soup, n = m.nTri, keep = [], groups = new Map(), q = (x) => Math.round(x * 2e4);
  for (let t = 0; t < n; t++) {
    const o = t * TRI;
    if (s[o + 8] < .99 || s[o + STRIDE + 8] < .99 || s[o + 2 * STRIDE + 8] < .99 || s[o + 7] > 1.5) { keep.push(t); continue; }   // v = 2 marks faces already roughened
    const nx = s[o + 3], ny = s[o + 4], nz = s[o + 5], d = s[o] * nx + s[o + 1] * ny + s[o + 2] * nz;
    const key = Math.round(nx * 300) + ',' + Math.round(ny * 300) + ',' + Math.round(nz * 300) + ',' + Math.round(d * 300);
    let g = groups.get(key); if (!g) groups.set(key, g = { n: [nx, ny, nz], tris: [] }); g.tris.push(t);
  }
  if (!groups.size) return m;
  const out = []; for (const t of keep) out.push(s.subarray(t * TRI, t * TRI + TRI));
  const freq = 7 / scale, P = (t, k) => s.subarray(t * TRI + k * STRIDE, t * TRI + (k + 1) * STRIDE);
  for (const g of groups.values()) {
    // facet outline: edges used by only one of its triangles, kept in the triangles' winding (counter-clockwise seen from outside)
    const ec = new Map();
    for (const t of g.tris) for (let k = 0; k < 3; k++) {
      const a = P(t, k), b = P(t, (k + 1) % 3), ka = q(a[0]) + ',' + q(a[1]) + ',' + q(a[2]), kb = q(b[0]) + ',' + q(b[1]) + ',' + q(b[2]), key = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      const e = ec.get(key); if (e) e.c++; else ec.set(key, { c: 1, ka, kb, a, b });
    }
    const next = new Map(); let pinch = false; for (const e of ec.values()) if (e.c === 1) { if (next.has(e.ka)) pinch = true; next.set(e.ka, e); }
    if (pinch) { for (const t of g.tris) out.push(s.subarray(t * TRI, t * TRI + TRI)); continue; }   // outline touches itself: leave this facet flat
    const loops = [], used = new Set();
    for (const [k0] of next) {
      if (used.has(k0)) continue; const loop = []; let k = k0, guard = 0;
      while (!used.has(k) && next.has(k) && guard++ < 1e5) { used.add(k); const e = next.get(k); loop.push(e.a); k = e.kb; }
      if (k === k0 && loop.length >= 3) loops.push(loop); else { loops.length = 0; break; }   // outline didn't close: leave this facet flat
    }
    if (!loops.length) { for (const t of g.tris) out.push(s.subarray(t * TRI, t * TRI + TRI)); continue; }
    const [gx, gy, gz] = g.n, sg = (Math.abs(gx) > 1e-3 ? gx : Math.abs(gy) > 1e-3 ? gy : gz) < 0 ? -1 : 1, cn = [gx * sg, gy * sg, gz * sg];   // same push direction on both sides
    const tri0 = out.length, nsum = new Map();
    for (const loop of loops) {
      const n = loop.length, cum = [0]; let per = 0;
      for (let i = 0; i < n; i++) { const a = loop[i], b = loop[(i + 1) % n]; per += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); cum.push(per); }
      if (per < 1e-5) continue;
      const C = new Float32Array(STRIDE); for (let i = 0; i < n; i++) { const w = (cum[i + 1] - cum[i] + (i ? cum[i] - cum[i - 1] : cum[n] - cum[n - 1])) / (2 * per); for (let k = 0; k < STRIDE; k++) C[k] += loop[i][k] * w; }
      let rad = 0; for (const v of loop) rad = Math.max(rad, Math.hypot(v[0] - C[0], v[1] - C[1], v[2] - C[2]));
      const K = Math.max(1, Math.min(6, Math.ceil(rad / (.04 * scale)))), M = Math.max(8, Math.min(64, Math.round(per / (.035 * scale)))), amp = Math.min(.045 * scale, .12 * rad) * amount;
      const at = (t) => { t = (t % 1 + 1) % 1 * per; let i = 0; while (i < n - 1 && cum[i + 1] < t) i++; const a = loop[i], b = loop[(i + 1) % n], f = (t - cum[i]) / Math.max(1e-9, cum[i + 1] - cum[i]), v = new Float32Array(STRIDE); for (let k = 0; k < STRIDE; k++) v[k] = a[k] + (b[k] - a[k]) * f; return v; };
      const push = (v, r) => { const f = Math.min(1, (1 - r) / .45), fade = f * f * (3 - 2 * f), h = breakNoise(v[0] * freq, v[1] * freq, v[2] * freq) * amp * fade; for (let k = 0; k < 3; k++) { v[k] += cn[k] * h; v[9 + k] += cn[k] * h; } v[7] = 2; return v; };
      // rings from the outline in toward the centre: the outline itself is untouched, inner rings are coarser
      const rings = [{ pts: loop.map((v) => { const c = Float32Array.from(v); c[7] = 2; return c; }), t: cum.slice(0, n).map((x) => x / per) }];
      for (let k = 1; k < K; k++) { const r = (K - k) / K, pts = [], t = []; for (let j = 0; j < M; j++) { const b = at(j / M), v = new Float32Array(STRIDE); for (let c = 0; c < STRIDE; c++) v[c] = C[c] + (b[c] - C[c]) * r; pts.push(push(v, r)); t.push(j / M); } rings.push({ pts, t }); }
      const centre = push(Float32Array.from(C), 0);
      const stitch = (A, B) => {   // join two closed rings by walking both in step
        const na = A.pts.length, nb = B.pts.length; let i = 0, j = 0;
        while (i < na || j < nb) {
          const ta = i + 1 <= na ? (i + 1 < na ? A.t[i + 1] : 1) : 2, tb = j + 1 <= nb ? (j + 1 < nb ? B.t[j + 1] : 1) : 2;
          if (ta <= tb && i < na) { out.push([A.pts[i % na], A.pts[(i + 1) % na], B.pts[j % nb]]); i++; } else { out.push([A.pts[i % na], B.pts[(j + 1) % nb], B.pts[j % nb]]); j++; }
        }
      };
      for (let k = 0; k + 1 < rings.length; k++) stitch(rings[k], rings[k + 1]);
      const last = rings[rings.length - 1].pts; for (let j = 0; j < last.length; j++) out.push([last[j], last[(j + 1) % last.length], centre]);
    }
    // smooth normals across the facet, so it reads as rough stone and not tiny flat chips
    for (let k = tri0; k < out.length; k++) {
      const [a, b, c] = out[k], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      const fn = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      for (const v of out[k]) { const key = q(v[0]) + ',' + q(v[1]) + ',' + q(v[2]); const acc = nsum.get(key); if (acc) { acc[0] += fn[0]; acc[1] += fn[1]; acc[2] += fn[2]; } else nsum.set(key, fn.slice()); }
    }
    for (let k = tri0; k < out.length; k++) out[k] = out[k].map((v) => { const c = Float32Array.from(v), acc = nsum.get(q(v[0]) + ',' + q(v[1]) + ',' + q(v[2])), l = Math.hypot(...acc) || 1; c[3] = acc[0] / l; c[4] = acc[1] / l; c[5] = acc[2] / l; return c; });
  }
  const soup = new Float32Array(out.length * TRI);
  out.forEach((t, k) => { if (t.length === 3 && t[0].length === STRIDE) { soup.set(t[0], k * TRI); soup.set(t[1], k * TRI + STRIDE); soup.set(t[2], k * TRI + 2 * STRIDE); } else soup.set(t, k * TRI); });
  return { soup, nTri: out.length };
}
export function fracture(m, sites, opts = {}) {
  const cells = [];
  for (let i = 0; i < sites.length; i++) {
    let c = m; const a = sites[i];
    for (let j = 0; j < sites.length && c; j++) {
      if (j === i) continue; const b = sites[j], n = v3.sub(b, a), l = v3.len(n); if (l < 1e-6) continue;
      c = clipSoup(c, n[0] / l, n[1] / l, n[2] / l, (v3.dot(b, b) - v3.dot(a, a)) / (2 * l));
    }
    if (c) for (const part of splitParts(c)) if (part.nTri >= 4) cells.push(part);
  }
  return opts.rough ? cells.map((c) => roughenFaces(c, opts.scale || 1, opts.rough)) : cells;
}

const DIRS = (() => { const d = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) d.push(v3.norm([x, y, z])); const r = makeRng(5); for (let i = 0; i < 22; i++) d.push(r.unitVec()); return d; })();
const HDIRS = Array.from({ length: 128 }, (_, i) => { const y = 1 - 2 * (i + .5) / 128, r = Math.sqrt(1 - y * y), a = i * 2.39996323; return [Math.cos(a) * r, y, Math.sin(a) * r]; });   // for the hull: denser than DIRS
/* volume, centre of mass, size and ground-contact points of a closed soup */
export function measure(m) {
  const s = m.soup; let vol = 0, cx = 0, cy = 0, cz = 0;
  for (let t = 0; t < m.nTri; t++) {
    const o = t * TRI, p = o + STRIDE, r = p + STRIDE, ax = s[o], ay = s[o + 1], az = s[o + 2], bx = s[p], by = s[p + 1], bz = s[p + 2], qx = s[r], qy = s[r + 1], qz = s[r + 2];
    const v = (ax * (by * qz - bz * qy) + ay * (bz * qx - bx * qz) + az * (bx * qy - by * qx)) / 6;
    vol += v; cx += v * (ax + bx + qx) * .25; cy += v * (ay + by + qy) * .25; cz += v * (az + bz + qz) * .25;
  }
  let com;
  if (Math.abs(vol) > 1e-12) com = [cx / vol, cy / vol, cz / vol];
  else { com = [0, 0, 0]; for (let i = 0; i < m.nTri * 3; i++) { com[0] += s[i * STRIDE]; com[1] += s[i * STRIDE + 1]; com[2] += s[i * STRIDE + 2]; } com = v3.mul(com, 1 / (m.nTri * 3)); }
  const best = DIRS.map(() => -1e9), bi = DIRS.map(() => 0), hb = new Float64Array(128).fill(-1e9), hi = new Int32Array(128); let rad = 0;
  for (let i = 0; i < m.nTri * 3; i++) {
    const o = i * STRIDE, x = s[o] - com[0], y = s[o + 1] - com[1], z = s[o + 2] - com[2]; rad = Math.max(rad, x * x + y * y + z * z);
    for (let k = 0; k < DIRS.length; k++) { const d = x * DIRS[k][0] + y * DIRS[k][1] + z * DIRS[k][2]; if (d > best[k]) { best[k] = d; bi[k] = i; } }
    for (let k = 0; k < 128; k++) { const d = x * HDIRS[k][0] + y * HDIRS[k][1] + z * HDIRS[k][2]; if (d > hb[k]) { hb[k] = d; hi[k] = i; } }
  }
  const supports = [...new Set(bi)].map((i) => [s[i * STRIDE] - com[0], s[i * STRIDE + 1] - com[1], s[i * STRIDE + 2] - com[2]]);
  vol = Math.abs(vol);
  return { vol, com, rad: Math.sqrt(rad), req: Math.cbrt(Math.max(vol, 1e-9) * .2387), supports, kdop: Float32Array.from(best), hull: coverHull(convexHull([...new Set([...bi, ...hi])].map((i) => [s[i * STRIDE] - com[0], s[i * STRIDE + 1] - com[1], s[i * STRIDE + 2] - com[2]])), s, m.nTri * 3, com) };
}
/* push each hull face out just far enough that the whole piece is inside it (the hull is built from a sample of points) */
function coverHull(H, s, nV, com) {
  if (!H) return H; const n = H.n, d = H.d, F = d.length;
  for (let i = 0; i < nV; i++) { const x = s[i * STRIDE] - com[0], y = s[i * STRIDE + 1] - com[1], z = s[i * STRIDE + 2] - com[2]; for (let k = 0; k < F; k++) { const e = n[k * 3] * x + n[k * 3 + 1] * y + n[k * 3 + 2] * z; if (e > d[k]) d[k] = e; } }
  return H;
}
/* convex hull of a few dozen points (incremental), as face planes: normals and offsets. null if the points are flat. */
export function convexHull(P) {
  const n = P.length; if (n < 4) return null;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let size = 0; for (const p of P) size = Math.max(size, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])); const eps = 1e-6 * Math.max(size, 1e-3);
  // a starting tetrahedron from well-spread points
  let i0 = 0, i1 = -1, i2 = -1, i3 = -1, best = 0;
  for (let i = 1; i < n; i++) { const d = dt(sub(P[i], P[i0]), sub(P[i], P[i0])); if (d > best) { best = d; i1 = i; } } if (i1 < 0) return null;
  best = 0; for (let i = 0; i < n; i++) { const c = cr(sub(P[i1], P[i0]), sub(P[i], P[i0])), d = dt(c, c); if (d > best) { best = d; i2 = i; } } if (i2 < 0 || best < eps * eps) return null;
  const nrm0 = cr(sub(P[i1], P[i0]), sub(P[i2], P[i0])); best = 0;
  for (let i = 0; i < n; i++) { const d = Math.abs(dt(nrm0, sub(P[i], P[i0]))); if (d > best) { best = d; i3 = i; } } if (i3 < 0 || best < eps * Math.sqrt(dt(nrm0, nrm0))) return null;
  const C = [(P[i0][0] + P[i1][0] + P[i2][0] + P[i3][0]) / 4, (P[i0][1] + P[i1][1] + P[i2][1] + P[i3][1]) / 4, (P[i0][2] + P[i1][2] + P[i2][2] + P[i3][2]) / 4];
  const face = (a, b, c) => { let nn = cr(sub(P[b], P[a]), sub(P[c], P[a])); const l = Math.hypot(...nn) || 1; nn = [nn[0] / l, nn[1] / l, nn[2] / l]; if (dt(nn, sub(C, P[a])) > 0) { nn = [-nn[0], -nn[1], -nn[2]]; [b, c] = [c, b]; } return { v: [a, b, c], n: nn, d: dt(nn, P[a]) }; };
  let faces = [face(i0, i1, i2), face(i0, i1, i3), face(i0, i2, i3), face(i1, i2, i3)];
  for (let i = 0; i < n; i++) {
    if (i === i0 || i === i1 || i === i2 || i === i3) continue;
    const p = P[i], vis = faces.filter((f) => dt(f.n, p) - f.d > eps); if (!vis.length) continue;
    const edges = new Map(); for (const f of vis) for (let k = 0; k < 3; k++) { const a = f.v[k], b = f.v[(k + 1) % 3], key = a + ',' + b, rev = b + ',' + a; if (edges.has(rev)) edges.delete(rev); else edges.set(key, [a, b]); }
    faces = faces.filter((f) => !vis.includes(f));
    for (const [a, b] of edges.values()) faces.push(face(a, b, i));
  }
  const nrm = new Float32Array(faces.length * 3), d = new Float32Array(faces.length), vs = new Set();
  faces.forEach((f, k) => { nrm[k * 3] = f.n[0]; nrm[k * 3 + 1] = f.n[1]; nrm[k * 3 + 2] = f.n[2]; d[k] = f.d; for (const v of f.v) vs.add(v); });
  return { n: nrm, d, v: [...vs].map((i) => P[i]) };   // v: the hull's corners, used as contact points against other pieces
}
/* fracture sites inside a piece: most cluster round the hit so shards are small there and big far away */
export function pickSites(m, com, hit, count, seed, focus = .6) {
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
export function growCrack(seed, reach, arms = 5) {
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
export function stampCracks(faces, N, hit, segs, widthPx, strength, ch = 0, stride = 1) {
  const dir = v3.norm(hit), T = v3.perp(dir), B = v3.cross(dir, T), R = v3.len(hit), texel = R * 2 / N;
  for (const sg of segs) {
    const len = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]), steps = Math.max(1, Math.ceil(len / (texel * .5))), rad = Math.max(.6, widthPx * sg[4]), R2 = rad * 1.3 + 1.5, ir = Math.ceil(R2 + 1);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, x = sg[0] + (sg[2] - sg[0]) * t, y = sg[1] + (sg[3] - sg[1]) * t;
      const [f, s, tt] = cubeST(hit[0] + T[0] * x + B[0] * y, hit[1] + T[1] * x + B[1] * y, hit[2] + T[2] * x + B[2] * y);
      const px = s * N - .5, py = tt * N - .5, x0 = Math.round(px), y0 = Math.round(py), F = faces[f];
      for (let j = -ir; j <= ir; j++) for (let i = -ir; i <= ir; i++) {
        const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
        // a distance ramp, not a drawn line: the shader cuts it at a level, so edges come out sharp and smooth at any zoom
        const d = Math.hypot(X - px, Y - py) / R2; if (d >= 1) continue;
        const v = strength * 255 * (1 - d) | 0, o = (Y * N + X) * stride + ch; if (v > F[o]) F[o] = v;
      }
    }
  }
}

/* ---------- rigid bodies: scalar inertia, contact points against the ground plane y = 0 ---------- */
const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
export const quatRotate = qrot;
export function makeBody(meas, pos, q, density = 2600) {
  const mass = Math.max(meas.vol, 1e-7) * density;
  return { pos: pos.slice(), q: q.slice(), vel: [0, 0, 0], om: [0, 0, 0], invM: 1 / mass, invI: 1 / (.4 * mass * meas.req * meas.req), mass, req: meas.req, rad: meas.rad, supports: meas.supports, kdop: meas.kdop, hull: meas.hull, asleep: false, still: 0 };
}
export function applyImpulse(b, at, J) {
  if (b.anchored) return;   // part of the mountain: does not move
  const r = v3.sub(at, b.pos), t = v3.cross(r, J);
  b.vel = v3.add(b.vel, v3.mul(J, b.invM)); b.om = v3.add(b.om, v3.mul(t, b.invI)); b.asleep = false; b.still = 0; b.age = 0;
}
export function stepBodies(bodies, dt, g = 9.81) {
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
  // with a convex hull (most pieces) its face planes are used instead: a tight fit, so piles rest touching, not floating
  const frame = new Map(), F = (b) => { let f = frame.get(b); if (!f) { const H = b.hull; f = H ? { n: Array.from({ length: H.d.length }, (_, k) => qrot(b.q, [H.n[k * 3], H.n[k * 3 + 1], H.n[k * 3 + 2]])), d: H.d } : { n: DIRS.map((d) => qrot(b.q, d)), d: b.kdop }; f.p = (b.hull ? b.hull.v : b.supports).map((r) => qrot(b.q, r)); frame.set(b, f); } return f; };
  const inv = (b) => (b.anchored ? 0 : b.invM), invI = (b) => (b.anchored ? 0 : b.invI);
  const contact = (A, B) => {
    const fa = F(A), fb = F(B);
    for (const r of fa.p) {
      const px = A.pos[0] + r[0], py = A.pos[1] + r[1], pz = A.pos[2] + r[2], qx = px - B.pos[0], qy = py - B.pos[1], qz = pz - B.pos[2];
      let pen = 1e9, kn = -1;
      for (let k = 0; k < fb.n.length; k++) { const n = fb.n[k], d = fb.d[k] - (n[0] * qx + n[1] * qy + n[2] * qz); if (d < 0) { kn = -1; break; } if (d < pen) { pen = d; kn = k; } }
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
