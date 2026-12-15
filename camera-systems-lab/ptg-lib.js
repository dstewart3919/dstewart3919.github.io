"use strict";
/* Trimmed from the Parallax Texture Generator material library (dstewart3919.github.io/parallax-texture-generator):
   only the pieces this lab uses, the asphalt road, lawn, wildflower meadow and gravel, plus the map post-processing. Runs in workers. */
let Y0 = 0, Y1 = 0;                       // row range this worker fills
/* ---------- maths and noise ---------- */
const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
function hash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function rng(s) { let a = (Math.imul(s, 2654435761) >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* periodic value noise: lattice period px by py */
function vn(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const nz = (u, v, p, s) => vn(u * p, v * p, p, p, s);
function fbm(u, v, p, o, s) { let a = .5, t = 0, n = 0, f = p; for (let i = 0; i < o; i++) { t += a * vn(u * f, v * f, f, f, s + i * 131); n += a; a *= .5; f *= 2; } return t / n; }
/* periodic Voronoi; results in V1 (nearest), V2 (second), VID (cell id), VCX/VCY (cell centre) */
let V1 = 0, V2 = 0, VID = 0, VCX = 0, VCY = 0;
function cells(n, s, j) { const p = new Float32Array(n * n * 2); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 2; p[k] = x + .5 + (hash(x, y, s) - .5) * j; p[k + 1] = y + .5 + (hash(x, y, s + 77) - .5) * j; } return { n, p }; }
function vor(C, u, v, ay = 1, ax = 1) {
  const n = C.n, x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), RI = ay > 1 ? 2 : 1, RJ = ax > 1 ? 2 : 1;
  V1 = V2 = 1e9;
  for (let dj = -RJ; dj <= RJ; dj++) for (let di = -RI; di <= RI; di++) {
    const ci = xi + di, cj = yi + dj, wi = ((ci % n) + n) % n, wj = ((cj % n) + n) % n, k = (wj * n + wi) * 2;
    const px = C.p[k] + ci - wi, py = C.p[k + 1] + cj - wj, dx = (px - x) * ax, dy = (py - y) * ay, d = Math.sqrt(dx * dx + dy * dy);
    if (d < V1) { V2 = V1; V1 = d; VID = wj * n + wi; VCX = px; VCY = py; } else if (d < V2) V2 = d;
  }
}

/* ---------- colour helpers (o is the texel being written) ---------- */
function rgb(o, r, g, b) { o.r = r; o.g = g; o.b = b; }
function col(o, c, k) { o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k; }
function grey(o, v) { o.r = o.g = o.b = v; }
function shade(o, k) { o.r *= k; o.g *= k; o.b *= k; }
function lift(o, a) { o.r += a; o.g += a; o.b += a; }
function mixc(o, c, t) { if (t > 0) { o.r += (c[0] - o.r) * t; o.g += (c[1] - o.g) * t; o.b += (c[2] - o.b) * t; } }
function mixv(o, r, g, b, t) { if (t > 0) { o.r += (r - o.r) * t; o.g += (g - o.g) * t; o.b += (b - o.b) * t; } }
const pick = (p, h) => p[Math.min(p.length - 1, Math.floor(h * p.length))];
const WHITE = [.86, .86, .82], YEL = [.92, .66, .1], ZEB = [.88, .88, .85], RUST = [.38, .21, .12], MOSS = [.2, .3, .1], KERB = [1, .99, .96], GRASS = [.22, .3, .12];
function weeds(o, u, v, s, t) { if (t <= 0) return; const bl = nz(u, v, 256, s + 7); o.h += t * (.06 + .06 * bl); mixv(o, .2 * (.7 + .6 * bl), .32 * (.7 + .6 * bl), .1, t); }

/* ---------- registry ---------- */
const GROUPS = ['Roads and tracks', 'Paths and paving', 'Walls and roofs', 'Industrial', 'Dirt and mud', 'Grass', 'Sand', 'Snow', 'Ice', 'Swamp', 'Forest floor', 'Interior', 'Fabric and leather', 'Rock and lava', 'Organic and fantasy', 'From a photo'];
const REG = {}, META = [];
function def(id, meta, setup) { REG[id] = setup; META.push(Object.assign({ id }, meta)); }
function G(N) { const n = (Y1 - Y0) * N; return { N, alb: new Float32Array(n * 3), h: new Float32Array(n), r: new Float32Array(n) }; }
function run(id, N, P, s) {
  const px = REG[id](P, s, N), M = G(N), o = { r: 0, g: 0, b: 0, h: 0, ro: .9 };
  for (let y = Y0; y < Y1; y++) {
    const v = y / N; let i = (y - Y0) * N;
    for (let x = 0; x < N; x++, i++) {
      o.ro = .9; px(x / N, v, o);
      M.alb[i * 3] = o.r; M.alb[i * 3 + 1] = o.g; M.alb[i * 3 + 2] = o.b; M.h[i] = o.h; M.r[i] = cl(o.ro, .03, 1);
    }
  }
  return M;
}

/* ---------- shared road pieces ---------- */
let FLAT = false;   // lab addition: when set, the road layout is drawn over smooth asphalt and the grain comes from 'asphaltgrain' on a finer tile
function asphalt(u, v, s, o) {
  if (FLAT) { const g = fbm(u, v, 6, 5, s); o.h = .72 + .03 * (g - .5); const t = .2 + .04 * (g - .5); rgb(o, t, t * .99, t * 1.02); o.ro = .9; return; }
  const g = fbm(u, v, 6, 5, s), fn = fbm(u, v, 48, 3, s + 9), ag = nz(u, v, 192, s + 5), ag2 = nz(u, v, 96, s + 6);
  o.h = .72 + .06 * (g - .5) + .025 * (fn - .5) + (ag > .7 ? .03 * (ag - .7) / .3 : 0) + (ag2 > .75 ? .02 * (ag2 - .75) / .25 : 0);
  const t = .17 + .07 * g - .03 * fn + (ag > .74 ? .16 * (ag - .74) / .26 : 0); rgb(o, t, t * .99, t * 1.02); o.ro = .9;
}
function kerb(o, u, v, s, dd) {
  const top = ss(0, .012, dd), ch = fbm(u, v, 24, 4, s + 40);
  o.h = .78 + .17 * top + .015 * ch; col(o, KERB, .55 + .12 * fbm(u, v, 10, 4, s + 41) - .06 * ch); o.ro = .8;
  if (Math.abs(((v * 4) % 1) - .5) > .49) { o.h -= .05 * top; shade(o, .6); }
}
/* block cracking everywhere plus alligator cracking where wp (wheel path) is high */
function crackMask(cB, cA, u, v, s, amt, wp) {
  if (amt <= 0) return 0;
  const wob = fbm(u, v, 20, 3, s + 3); vor(cB, u, v);
  let ck = ss(.03, .006, (V2 - V1) + (wob - .5) * .06) * ss(.75, .85, fbm(u, v, 4, 3, s + 4) + amt * .6);
  if (wp > .05) { vor(cA, u, v); ck = Math.max(ck, ss(.07, .015, V2 - V1) * ss(.25, .6, wp * amt * 1.6) * (.5 + .5 * ss(.3, .6, wob))); }
  return ck;
}
function applyCrack(o, ck) { if (ck > 0) { o.h -= .22 * ck; shade(o, 1 - .75 * ck); o.ro += (.95 - o.ro) * ck; } }
function paint(o, pa, c, u, v, s, wear, hgt = .015) {
  if (pa <= 0) return; pa *= ss(wear * .65 - .08, wear * .65 + .08, fbm(u, v, 40, 4, s)); if (pa <= 0) return;
  mixc(o, c, pa); o.h += hgt * pa; o.ro += (.5 - o.ro) * pa;
}
const lineAt = (x, c, w) => ss(w + .003, w - .001, Math.abs(x - c));
function holesOf(R, n) { const a = []; for (let k = 0; k < n; k++) a.push([.22 + .56 * R(), R(), .025 + .045 * R()]); return a; }
function potholes(o, u, v, s, holes) {
  if (!holes.length) return; const n = fbm(u, v, 16, 3, s + 30);
  for (const p of holes) {
    let dx = u - p[0], dy = v - p[1]; dy -= Math.round(dy);
    const q = Math.sqrt(dx * dx + dy * dy) / (p[2] * (.7 + .6 * n)); if (q >= 1.25) continue;
    const bw = ss(1, .7, q), gr = nz(u, v, 160, s + 31), gc = .26 + .14 * gr;
    o.h = mix(o.h, .22 + .08 * gr + .1 * q * q, bw); mixv(o, gc * 1.05, gc * .97, gc * .86, bw); o.ro = mix(o.ro, .95, bw);
    const rim = ss(.95, 1.05, q) * ss(1.25, 1.05, q); o.h -= .04 * rim; shade(o, 1 - .4 * rim);
  }
}
function drain(o, ru, v) {
  const lu = ru / .08, lv = (v - .8) / .1, fr = Math.min(lu, 1 - lu, lv, 1 - lv);
  if (fr < .12) { o.h = .74; grey(o, .2); o.ro = .55; return; }
  const sl = ((lv - .12) / .76 * 7) % 1;
  if (sl > .25 && sl < .75 && lu > .18 && lu < .82) { o.h = .06; grey(o, .03); o.ro = .9; } else { o.h = .735; rgb(o, .22, .2, .19); o.ro = .5; }
}
/* straight-ahead arrow, pointing away from the viewer on the right-hand lanes */
function arrowMask(ru, v, L) {
  const li = Math.min(L - 1, Math.floor(ru * L)), lx = (ru * L - li) - .5, up = L === 1 || li >= L / 2, ly = up ? (.34 - v) / .2 : (v - .14) / .2;
  if (ly < 0 || ly > 1) return 0;
  const ax = Math.abs(lx), shaft = ss(.05, .038, ax) * ss(.64, .62, ly) * ss(0, .015, ly), hw = .17 * (1 - ly) / .42, head = ss(-.01, .01, hw - ax) * ss(.565, .585, ly);
  return Math.max(shaft, head);
}
function roadPx(P, s) {
  const R = rng(s), cB = cells(5, s + 11, .9), cA = cells(26, s + 12, .9), L = P.lanes | 0, curb = P.curb === 'curb', e0 = curb ? .07 : 0, e1 = 1 - e0;
  const holes = holesOf(R, Math.round((P.potholes || 0) * 5)), pat = [], ex = P.extras || 'none', arrows = ex === 'arrows' || ex === 'both', rumble = ex === 'rumble' || ex === 'both', dashes = P.dashes || 2;
  for (let k = 0; k < Math.round((P.patches || 0) * 3); k++) { const x0 = .14 + .45 * R(); pat.push([x0, x0 + .12 + .22 * R(), R(), .15 + .3 * R()]); }
  return (u, v, o) => {
    asphalt(u, v, s, o);
    if (u < e0 || u > e1) { kerb(o, u, v, s, u < e0 ? e0 - u : u - e1); return; }
    const ru = (u - e0) / (e1 - e0), li = Math.min(L - 1, Math.floor(ru * L)), d = ru * L - li - .5;
    const wp = Math.exp(-(((Math.abs(d) - .25) / .075) ** 2)), oil = Math.exp(-((d / .07) ** 2));
    o.h -= P.wear * .05 * wp; shade(o, 1 - .35 * P.wear * oil * (.6 + .8 * fbm(u, v, 12, 3, s + 7))); lift(o, .04 * P.wear * wp); o.ro -= .3 * P.wear * wp;
    if (curb) o.h -= .05 * ss(.05, 0, Math.min(ru, 1 - ru));
    for (const p of pat) {
      let dy = v - p[2]; dy -= Math.floor(dy);
      if (u > p[0] && u < p[1] && dy < p[3]) { const ed = Math.min(u - p[0], p[1] - u, dy, p[3] - dy); rgb(o, o.r * .62 + .02, o.g * .62 + .02, o.b * .64 + .02); o.h += .012; o.ro = .82; if (ed < .006) { o.h += .008; grey(o, .05); o.ro = .35; } }
    }
    if (rumble && ((ru > .045 && ru < .085) || (ru > .915 && ru < .955))) { const f = (v * 64) % 1, gm = ss(.3, .4, f) * ss(.9, .8, f); o.h -= .045 * gm; shade(o, 1 - .2 * gm); }
    const ck = crackMask(cB, cA, u, v, s, P.cracks, wp); applyCrack(o, ck);
    let pa = Math.max(lineAt(ru, .03, .008), lineAt(ru, .97, .008)), pc = WHITE;
    if (!(P.band && v > P.band[0] - .1 && v < P.band[1] + .1)) {
      for (let k = 1; k < L; k++) {
        const c = k / L, center = L % 2 === 0 && k === L / 2; let m, cc = WHITE;
        if (center && P.style === 'double') { m = Math.max(lineAt(ru, c - .012, .0055), lineAt(ru, c + .012, .0055)); cc = YEL; }
        else { const f = (v * dashes) % 1, on = (center && P.style === 'solid') ? 1 : ss(.5, .49, f) * ss(0, .01, f); m = lineAt(ru, c, .007) * on; }
        if (m > pa) { pa = m; pc = cc; }
      }
      if (arrows) { const m = arrowMask(ru, v, L); if (m > pa) { pa = m; pc = WHITE; } }
    }
    paint(o, pa * (1 - ck), pc, u, v, s + 20, P.wear);
    potholes(o, u, v, s, holes);
    if (P.drain && ru < .08 && v > .8 && v < .9) drain(o, ru, v);
  };
}

def('road', { name: 'Asphalt road', g: 0, look: { depth: .035, puddle: .32, tile: 1.6 },
  p: [['lanes', 'Lanes', 1, 4, 1, 2], ['dashes', 'Dashes per tile', 1, 6, 1, 2], ['wear', 'Wear', 0, 1, .01, .4], ['cracks', 'Cracks', 0, 1, .01, .45], ['potholes', 'Potholes', 0, 1, .01, .4], ['patches', 'Repair patches', 0, 1, .01, .35]],
  sel: [['style', 'Centre line', [['double', 'Double yellow'], ['dashed', 'Dashed'], ['solid', 'Solid']]], ['curb', 'Edges', [['curb', 'Kerbs and gutter'], ['none', 'Open shoulder']]], ['extras', 'Extras', [['none', 'None'], ['arrows', 'Lane arrows'], ['rumble', 'Rumble strips'], ['both', 'Both']]]] },
  (P, s) => roadPx(P, s));
/* lab additions: the road layout for an 11 m tile over a smooth base, and the asphalt grain alone for a 1.6 m tile */
def('roadmacro', { name: 'Road layout, smooth base', g: 0, p: [], sel: [] }, (P, s) => { const px = roadPx(P, s); return (u, v, o) => { FLAT = true; px(u, v, o); FLAT = false; }; });
def('asphaltgrain', { name: 'Asphalt grain', g: 0, p: [], sel: [] }, (P, s) => (u, v, o) => asphalt(u, v, s, o));
const GRAV = { grey: [[.46, .46, .45], [.36, .36, .37], [.56, .55, .53], [.29, .29, .31]], beige: [[.62, .55, .44], [.53, .46, .37], [.7, .64, .54], [.46, .41, .35]], mixed: [[.56, .46, .36], [.43, .43, .45], [.64, .6, .52], [.36, .31, .29], [.52, .37, .31]] };
def('gravel', { name: 'Gravel path', g: 1, look: { depth: .06, puddle: .12, tile: 1 },
  p: [['size', 'Stones across', 10, 40, 1, 20], ['round', 'Roundness', .3, 1.5, .01, .7], ['sand', 'Sand fill', 0, 1, .01, .3]],
  sel: [['color', 'Stone colour', [['grey', 'Grey'], ['beige', 'Beige'], ['mixed', 'Mixed']]]] },
  (P, s) => {
    const n = P.size | 0, A = cells(n, s, 1), B = cells(n * 2, s + 5, 1), pal = GRAV[P.color];
    return (u, v, o) => {
      vor(A, u, v); const a = Math.pow(ss(0, .45, (V2 - V1) * .5), P.round) * (.75 + .4 * hash(VID, 2, s)), ia = VID;
      vor(B, u, v); const b = Math.pow(ss(0, .45, (V2 - V1) * .5), P.round) * (.55 + .35 * hash(VID, 2, s + 1)), ib = VID + 99999;
      const top = Math.max(a, b), id = a >= b ? ia : ib, sd = .15 + .4 * P.sand + .04 * fbm(u, v, 48, 3, s + 4), sh = .12 + .75 * top + .04 * (fbm(u, v, 64, 2, s + 6) - .5);
      if (sh >= sd) { col(o, pick(pal, hash(id, 3, s)), .8 + .4 * nz(u, v, 128, s + id % 13) + .15 * top); o.h = sh; o.ro = .8 - .2 * top; }
      else { const t = .8 + .3 * nz(u, v, 256, s + 8); rgb(o, .55 * t, .49 * t, .4 * t); o.h = sd; o.ro = .97; }
    };
  });
const ridged = (u, v, p, o, s) => 1 - Math.abs(2 * fbm(u, v, p, o, s) - 1);
/* grass tuft: blades radiating from a Voronoi cell centre */
let TID = 0, THR = 0, TR = 0;
function tuft(C, u, v, s, k) {
  vor(C, u, v); const n = C.n, dx = u * n - VCX, dy = v * n - VCY, r = Math.hypot(dx, dy) / .8, a = Math.atan2(dy, dx), hr = hash(VID, 9, s);
  TID = VID; THR = hr; TR = r;
  return Math.max(0, 1 - r) * (.3 + .7 * Math.pow(Math.abs(Math.sin(a * k * .5 + hr * 20 + r * 4 * (hr - .5))), 4));
}
let GID = 0, GR_R = 1;
function grassOver(o, u, v, s, Ls, cover, cg, ct, k = 9) {
  if (cover <= .01) return 0; let best = 0, hr = 0;
  for (let i = 0; i < Ls.length; i++) { const t = tuft(Ls[i], u, v, s + i * 17, k) * (1 - .12 * i); if (t > best) { best = t; hr = THR; GID = TID + i * 7919; GR_R = TR; } }
  const ug = cover * .7 * ss(.2, .5, fbm(u, v, 6, 3, s + 61)), gl = (cg[0] + cg[1] + cg[2]) / 3, fine = .8 + .4 * nz(u, v, 384, s + 62);
  mixv(o, mix(cg[0], gl, .3) * .55 * fine, mix(cg[1], gl, .3) * .55 * fine, mix(cg[2], gl, .3) * .5 * fine, ug);
  const g = best * cover; if (g < .02) return 0;
  const tn = (.72 + .5 * hr) * fine, cv = ss(0, .12, g);
  mixv(o, mix(cg[0], gl, .25) * tn, mix(cg[1], gl, .25) * tn, mix(cg[2], gl, .25) * tn, cv); mixc(o, ct, ss(.55, 1, best) * .55 * cv);
  o.h = Math.max(o.h, .5 + .42 * g); o.ro = mix(o.ro, .8, cv); return g;
}
/* soil base */
/* earth(): three-tone palette blended by macro + mid noise, then micro grain and speckle (calibrated on scanned ground) */
function earth(o, u, v, s, P3, grain) {
  const m = fbm(u, v, 2, 4, s + 101), md = fbm(u, v, 8, 4, s + 102), g1 = nz(u, v, 256, s + 103), g2 = nz(u, v, 128, s + 104), t = cl(.5 + 1.1 * (m - .5) + .7 * (md - .5), 0, 1);
  const lo = t < .5, a = lo ? t * 2 : (t - .5) * 2, A = lo ? P3[0] : P3[1], B = lo ? P3[1] : P3[2], k = 1 + grain * (.25 * (g1 - .5) + .12 * (g2 - .5));
  rgb(o, mix(A[0], B[0], a) * k, mix(A[1], B[1], a) * k, mix(A[2], B[2], a) * k);
  if (g1 > .93) lift(o, .05 * grain); else if (g1 < .06) shade(o, 1 - .25 * grain);
  return t;
}
const SOILC = { tan: [[.4, .34, .26], [.53, .45, .35], [.64, .56, .45]], dark: [[.17, .13, .1], [.26, .2, .15], [.35, .29, .22]], brown: [[.28, .21, .15], [.39, .3, .22], [.5, .41, .31]], red: [[.38, .2, .12], [.52, .3, .19], [.62, .4, .27]], grey: [[.34, .32, .29], [.46, .44, .4], [.58, .56, .51]] };
function soil(o, u, v, s, c) { const g = fbm(u, v, 4, 5, s), d = fbm(u, v, 24, 4, s + 1), gr = nz(u, v, 256, s + 2); earth(o, u, v, s, c, 1); o.h = .45 + .14 * (g - .5) + .04 * (d - .5) + .01 * (gr - .5); shade(o, .9 + .2 * d); o.ro = .95; return g; }
def('lawn', { name: 'Lawn', g: 5, look: { depth: .04, puddle: 0, tile: 1 },
  p: [['density', 'Density', 0, 1, .01, .9], ['dry', 'Dryness', 0, 1, .01, .15], ['stripes', 'Mowing stripes', 0, 1, .01, .4]] },
  (P, s) => { const L = [cells(16, s + 1, 1), cells(24, s + 2, 1), cells(34, s + 3, 1)], cg = [mix(.26, .5, P.dry), mix(.38, .44, P.dry), mix(.12, .22, P.dry)], ct = [mix(.46, .72, P.dry), mix(.54, .64, P.dry), mix(.24, .38, P.dry)];
    return (u, v, o) => { soil(o, u, v, s, SOILC.brown); grassOver(o, u, v, s, L, P.density * ss(.15, .35, fbm(u, v, 8, 3, s + 4) + .15), cg, ct); shade(o, 1 - .14 * P.stripes * ((Math.floor(u * 4) & 1) ? 1 : 0)); }; });

const FLW = [[.95, .95, .92], [.95, .8, .15], [.6, .35, .75], [.85, .2, .2]];
def('meadow', { name: 'Wildflower meadow', g: 5, look: { depth: .06, puddle: 0, tile: 1.2 },
  p: [['flowers', 'Flowers', 0, 1, .01, .5], ['density', 'Density', 0, 1, .01, .85]] },
  (P, s) => { const L = [cells(8, s + 1, 1), cells(12, s + 2, 1), cells(17, s + 3, 1)], cg = [.22, .32, .11], ct = [.42, .5, .2];
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.dark); const g = grassOver(o, u, v, s, L, P.density, cg, ct, 7);
      if (g > .4 && GR_R < .16 && hash(GID, 7, s) < P.flowers * .35) { const f = ss(.16, .1, GR_R); mixc(o, pick(FLW, hash(GID, 8, s)), f); o.h += .04 * f; o.ro = mix(o.ro, .6, f); }
    }; });
function boxH(a, o, N, r) { const w = 2 * r + 1; for (let y = 0; y < N; y++) { const b = y * N; let s = 0; for (let k = -r; k <= r; k++) s += a[b + ((k % N) + N) % N]; for (let x = 0; x < N; x++) { o[b + x] = s / w; s += a[b + (x + r + 1) % N] - a[b + (((x - r) % N) + N) % N]; } } }
function boxV(a, o, N, r) { const w = 2 * r + 1; for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += a[(((k % N) + N) % N) * N + x]; for (let y = 0; y < N; y++) { o[y * N + x] = s / w; s += a[((y + r + 1) % N) * N + x] - a[((((y - r) % N) + N) % N) * N + x]; } } }
function blur(a, N, r) { r = Math.min(Math.max(1, Math.round(r)), (N >> 1) - 1); const b = a.slice(), t = new Float32Array(N * N); for (let p = 0; p < 2; p++) { boxH(b, t, N, r); boxV(t, b, N, r); } return b; }
function pnorm(h) { const sm = []; for (let i = 0; i < h.length; i += 7) sm.push(h[i]); sm.sort((a, b) => a - b); const lo = sm[Math.floor(sm.length * .005)], hi = sm[Math.floor(sm.length * .995)], k = hi > lo ? 1 / (hi - lo) : 1; for (let i = 0; i < h.length; i++) h[i] = cl((h[i] - lo) * k, 0, 1); }
/* tangent-space normals (OpenGL, green up) from a height field; D is height range in UV units */
function normals(h, N, D) {
  const o = new Uint8Array(N * N * 4), s = D * N / 8;
  for (let y = 0; y < N; y++) {
    const ym = ((y - 1 + N) % N) * N, y0 = y * N, yp = ((y + 1) % N) * N;
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N, xp = (x + 1) % N;
      const dx = (h[ym + xp] + 2 * h[y0 + xp] + h[yp + xp]) - (h[ym + xm] + 2 * h[y0 + xm] + h[yp + xm]), dy = (h[yp + xm] + 2 * h[yp + x] + h[yp + xp]) - (h[ym + xm] + 2 * h[ym + x] + h[ym + xp]);
      const nx = -dx * s, ny = dy * s, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = (y0 + x) * 4;
      o[k] = (nx * il * .5 + .5) * 255; o[k + 1] = (ny * il * .5 + .5) * 255; o[k + 2] = (il * .5 + .5) * 255; o[k + 3] = 255;
    }
  }
  return o;
}
function occlusion(h, N) { const occ = new Float32Array(N * N); for (const [r, w] of [[N / 256, .6], [N / 96, .9], [N / 40, 1.1], [N / 16, 1.2]]) { const b = blur(h, N, r); for (let i = 0; i < N * N; i++) { const d = b[i] - h[i]; if (d > 0) occ[i] += d * w; } } return occ; }
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function toHalf(v) { f32[0] = v; const x = u32[0], sg = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff; if (e <= 0) { if (e < -10) return sg; return sg | ((m | 0x800000) >>> (14 - e)); } if (e >= 31) return sg | 0x7c00; return sg | (e << 10) | (m >>> 13); }
function hmips(h, N) {
  let cur = new Float32Array(N * N); for (let y = 0; y < N; y++) cur.set(h.subarray(y * N, y * N + N), (N - 1 - y) * N);
  const lv = []; let n = N;
  for (;;) { const hf = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) hf[i] = toHalf(cur[i]); lv.push(hf); if (n === 1) break; const m = n >> 1, nx = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const a = 2 * y * n + 2 * x; nx[y * m + x] = (cur[a] + cur[a + 1] + cur[a + n] + cur[a + n + 1]) * .25; } cur = nx; n = m; }
  return lv;
}

self.onmessage = e => {
  const m = e.data;
  try {
    if (m.type === 'gen') { Y0 = m.y0; Y1 = m.y1; const M = run(m.preset, m.N, m.P, m.seed); postMessage({ id: m.id, alb: M.alb, h: M.h, r: M.r }, [M.alb.buffer, M.h.buffer, M.r.buffer]); return; }
    if (m.type === 'post') { const occ = occlusion(m.h, m.N), nrm = normals(m.h, m.N, m.D), mips = hmips(m.h, m.N); postMessage({ id: m.id, occ, nrm, mips }, [occ.buffer, nrm.buffer, ...mips.map(a => a.buffer)]); return; }
  } catch (err) { postMessage({ id: m.id, error: String((err && err.message) || err) }); }
};
