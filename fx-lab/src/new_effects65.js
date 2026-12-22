/* Parallax Texture Generator material library (github.com/dstewart3919/dstewart3919.github.io/tree/main/parallax-texture-generator) — its worker script, unchanged, run on the main thread by tools/mkptg.py */
const PTG_MAKE=function(self,postMessage){
"use strict";
/* =====================================================================
   Material library. Runs inside Web Workers.
   Every material is registered with def(id, meta, setup):
     meta  : name, group, preview look and the UI schema (sliders p, choices sel)
     setup : (params, seed, N) => pixel(u, v, o)
   pixel() writes colour (o.r, o.g, o.b, sRGB 0..1), height (o.h) and
   roughness (o.ro) for one texel. u runs across, v runs down; every
   material must tile seamlessly in both directions.
   ===================================================================== */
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
function asphalt(u, v, s, o) {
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

/* =====================================================================
   Roads and tracks
   ===================================================================== */
def('road', { name: 'Asphalt road', g: 0, look: { depth: .035, puddle: .32, tile: 1.6 },
  p: [['lanes', 'Lanes', 1, 4, 1, 2], ['dashes', 'Dashes per tile', 1, 6, 1, 2], ['wear', 'Wear', 0, 1, .01, .4], ['cracks', 'Cracks', 0, 1, .01, .45], ['potholes', 'Potholes', 0, 1, .01, .4], ['patches', 'Repair patches', 0, 1, .01, .35]],
  sel: [['style', 'Centre line', [['double', 'Double yellow'], ['dashed', 'Dashed'], ['solid', 'Solid']]], ['curb', 'Edges', [['curb', 'Kerbs and gutter'], ['none', 'Open shoulder']]], ['extras', 'Extras', [['none', 'None'], ['arrows', 'Lane arrows'], ['rumble', 'Rumble strips'], ['both', 'Both']]]] },
  (P, s) => roadPx(P, s));

def('zebra', { name: 'Zebra crossing', g: 0, look: { depth: .035, puddle: .28, tile: 1.6 },
  p: [['stripes', 'Stripes', 6, 14, 1, 9], ['wear', 'Wear', 0, 1, .01, .35], ['cracks', 'Cracks', 0, 1, .01, .3]],
  sel: [['style', 'Style', [['continental', 'Continental'], ['ladder', 'Ladder']]], ['stop', 'Stop lines', [['yes', 'Yes'], ['no', 'No']]], ['drain', 'Drain grate', [['yes', 'Yes'], ['no', 'No']]]] },
  (P, s) => {
    const b0 = .3, b1 = .7, e0 = .07, e1 = .93, nb = P.stripes | 0;
    const road = roadPx({ lanes: 2, dashes: 2, wear: P.wear, cracks: P.cracks, style: 'double', curb: 'curb', band: [b0, b1], drain: P.drain === 'yes' }, s);
    return (u, v, o) => {
      road(u, v, o); if (u < e0 || u > e1) return;
      const ru = (u - e0) / (e1 - e0); let pa = 0;
      if (v > b0 + .03 && v < b1 - .03 && ru > .035 && ru < .965) { const f = ((ru - .035) / .93 * nb) % 1; pa = ss(.02, .04, f) * ss(.6, .58, f); }
      if (P.style === 'ladder' && ru > .035 && ru < .965 && ((v > b0 + .03 && v < b0 + .05) || (v > b1 - .05 && v < b1 - .03))) pa = 1;
      if (P.stop === 'yes') { if (ru > .04 && ru < .49 && v > b0 - .085 && v < b0 - .06) pa = 1; if (ru > .51 && ru < .96 && v > b1 + .06 && v < b1 + .085) pa = 1; }
      if (pa > 0) { const d = ru * 2 - Math.floor(ru * 2) - .5, wp = Math.exp(-(((Math.abs(d) - .25) / .075) ** 2)); paint(o, pa * (1 - .4 * P.wear * wp), ZEB, u, v, s + 21, P.wear, .018); }
    };
  });

def('parking', { name: 'Parking lot', g: 0, look: { depth: .03, puddle: .22, tile: 2.2 },
  p: [['stalls', 'Bays per tile', 2, 5, 1, 3], ['wear', 'Wear', 0, 1, .01, .35], ['cracks', 'Cracks', 0, 1, .01, .3], ['oil', 'Oil stains', 0, 1, .01, .5]],
  sel: [['angle', 'Bay angle', [['0', 'Straight'], ['30', '30°'], ['45', '45°']]], ['line', 'Lines', [['white', 'White'], ['yellow', 'Yellow']]], ['stops', 'Wheel stops', [['yes', 'Yes'], ['no', 'No']]]] },
  (P, s) => {
    const n = P.stalls | 0, an = (+P.angle) * Math.PI / 180, t = Math.tan(an), ca = Math.cos(an), cB = cells(5, s + 11, .9), cA = cells(26, s + 12, .9), lc = P.line === 'yellow' ? YEL : WHITE;
    return (u, v, o) => {
      asphalt(u, v, s, o);
      const top = v < .5, dv = top ? v : 1 - v, su = u - dv * t, k = Math.floor(su * n), fs = su * n - k, kw = ((k % n) + n) % n, row = top ? 0 : 1, hr = hash(kw, row, s);
      const ais = ss(.3, .45, dv); shade(o, 1 - .18 * P.wear * ais * fbm(u, v, 10, 3, s + 7)); o.ro -= .15 * P.wear * ais;
      if (hr < P.oil) {
        const ox = (fs - .5) / n * ca, oy = dv - .2 - .04 * hash(kw, row, s + 1), rr = (.035 + .03 * hash(kw, row, s + 2)) * (.75 + .5 * fbm(u, v, 24, 3, s + 9));
        const m = ss(rr, rr * .4, Math.hypot(ox * 1.4, oy)); shade(o, 1 - .6 * m); o.ro = mix(o.ro, .3, m);
      }
      const ck = crackMask(cB, cA, u, v, s, P.cracks, 0); applyCrack(o, ck);
      let pa = ss(.0075, .0045, dv);
      if (dv < .42) pa = Math.max(pa, ss(.0075, .0045, Math.min(fs, 1 - fs) / n * ca) * ss(.42, .41, dv));
      paint(o, pa * (1 - ck), lc, u, v, s + 20, P.wear);
      if (P.stops === 'yes' && dv > .045 && dv < .08 && fs > .2 && fs < .8) {
        const e = Math.min(dv - .045, .08 - dv, (fs - .2) / n * ca, (.8 - fs) / n * ca), b = ss(0, .008, e);
        o.h = Math.max(o.h, .72 + .22 * b); col(o, KERB, (.5 + .1 * fbm(u, v, 32, 3, s + 13)) * (.85 + .15 * b)); o.ro = .85;
      }
    };
  });

def('snowroad', { name: 'Snowy road', g: 0, look: { depth: .06, puddle: 0, tile: 1.8 },
  p: [['lanes', 'Lanes', 1, 2, 1, 2], ['snow', 'Snow depth', 0, 1, .01, .6], ['melt', 'Melted tracks', 0, 1, .01, .5], ['wander', 'Track wander', 0, 1, .01, .5]] },
  (P, s) => {
    const L = P.lanes | 0;
    return (u, v, o) => {
      asphalt(u, v, s, o); shade(o, .6); const ah = o.h, ar = o.r, ag = o.g, ab = o.b;
      const mw = P.wander * (.025 * Math.sin(2 * Math.PI * v * 2 + s) + .012 * Math.sin(2 * Math.PI * v * 3 + 1.7 * s));
      let tr = 0, td = 1;
      for (let li = 0; li < L; li++) { const c = (li + .5) / L; for (let q = -1; q <= 1; q += 2) { const dd = Math.abs(u - (c + q * .22 / L + mw)), m = Math.exp(-((dd / (.03 + .02 / L)) ** 2)); if (m > tr) { tr = m; td = dd; } } }
      const sn = fbm(u, v, 8, 5, s + 3), fine = fbm(u, v, 64, 3, s + 4), bank = ss(.13, .02, Math.min(u, 1 - u) + (sn - .5) * .04);
      const inT = ss(.25, .7, tr), ex = ss(.5, .8, tr * (.5 + .9 * P.melt) + (fine - .5) * .35) * (1 - bank);
      const tread = ss(.3, .2, Math.abs(((v * 44 + td * 30) % 1) - .5)) * inT * (1 - ex) * (1 - P.melt);
      const snowH = .62 + .22 * P.snow + .05 * (sn - .5) + .02 * (fine - .5) + .3 * bank * (.7 + .6 * sn), packH = .5 + .06 * P.snow + .025 * tread;
      o.h = mix(mix(snowH, packH, inT), .38 + .5 * (ah - .72), ex);
      const sc = .9 + .08 * fine; rgb(o, .86 * sc, .89 * sc, .93 * sc); o.ro = .72;
      mixv(o, .63, .64, .65, inT * .85); o.ro = mix(o.ro, .45, inT);
      const sl = inT * ss(.2, .6, ex + .3 * P.melt) * (1 - ex); mixv(o, .42, .4, .37, sl * .8); o.ro = mix(o.ro, .25, sl);
      mixv(o, ar, ag, ab, ex); o.ro = mix(o.ro, .14, ex);
      mixv(o, .62, .6, .57, .35 * bank * ss(.4, .7, fbm(u, v, 16, 3, s + 6)));
    };
  });

def('manhole', { name: 'Manhole cover', g: 0, look: { depth: .04, puddle: .15, tile: 1.4 },
  p: [['radius', 'Cover size', .15, .32, .01, .24], ['rust', 'Rust', 0, 1, .01, .35], ['wear', 'Polished wear', 0, 1, .01, .5], ['cracks', 'Cracks around it', 0, 1, .01, .4]],
  sel: [['pattern', 'Cover pattern', [['grid', 'Diamond grid'], ['rings', 'Rings and spokes'], ['drain', 'Slotted drain']]], ['collar', 'Collar', [['round', 'Round'], ['square', 'Square']]]] },
  (P, s) => {
    const R0 = P.radius, cB = cells(5, s + 11, .9), cA = cells(26, s + 12, .9), sq = P.collar === 'square', cr = R0 + .07;
    return (u, v, o) => {
      asphalt(u, v, s, o);
      const dx = u - .5, dy = v - .5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), cd = sq ? Math.max(Math.abs(dx), Math.abs(dy)) : r;
      if (cd >= cr) { applyCrack(o, crackMask(cB, cA, u, v, s, P.cracks, ss(cr + .15, cr, cd))); return; }
      const n = fbm(u, v, 24, 4, s + 2); col(o, KERB, .46 + .1 * n); o.h = .715 + .01 * n; o.ro = .85;
      if (cd > cr - .006) { o.h -= .06; grey(o, .08); o.ro = .9; }
      if (r >= R0 + .03) return;
      const rn = fbm(u, v, 48, 3, s + 5); let hh, raised = 0;
      if (r >= R0) { hh = .735 + .01 * rn; raised = .6; }
      else {
        const lr = r / R0; hh = .69;
        if (lr > .92) { hh = .705; raised = .8; }
        else if (P.pattern === 'grid') { const k = 11, c = .7071, X = (dx - dy) * c / R0 * k, Y = (dx + dy) * c / R0 * k, fx = X - Math.floor(X) - .5, fy = Y - Math.floor(Y) - .5, st = ss(.36, .28, Math.max(Math.abs(fx), Math.abs(fy))); hh += .025 * st; raised = st; }
        else if (P.pattern === 'rings') { const rg = ss(.3, .2, Math.abs(((lr * 7) % 1) - .5)), sp = ss(.06, .03, Math.abs(((a / (2 * Math.PI) * 12 + 12) % 1) - .5) * lr), m = Math.max(rg, lr > .2 ? sp : 0); hh += .025 * m; raised = m; }
        else { const ring = (lr * 5) % 1, seg = (a / (2 * Math.PI) * 16 + 16) % 1; if (lr > .15 && ring > .3 && ring < .72 && seg > .14 && seg < .86) { hh = .08; raised = -1; } }
        if (Math.min(Math.hypot(dx - .62 * R0, dy), Math.hypot(dx + .62 * R0, dy)) < .012) { hh = .3; raised = -1; }
      }
      o.h = hh;
      if (raised < 0) { grey(o, .03); o.ro = .9; return; }
      const c = .2 + .05 * rn + .16 * raised * P.wear; rgb(o, c, c * .97, c * .95); o.ro = .5 - .25 * raised * P.wear;
      const rs = P.rust * (1 - raised * .7) * ss(.35, .65, fbm(u, v, 16, 4, s + 9)); mixc(o, RUST, rs * .8); o.ro += (.9 - o.ro) * rs;
    };
  });

def('rail', { name: 'Railway track', g: 0, look: { depth: .09, puddle: 0, tile: 2 },
  p: [['sleepers', 'Sleepers per tile', 3, 8, 1, 5], ['rust', 'Rust', 0, 1, .01, .5], ['weeds', 'Weeds', 0, 1, .01, .3]],
  sel: [['sleeper', 'Sleepers', [['wood', 'Timber'], ['concrete', 'Concrete']]]] },
  (P, s) => {
    const C = cells(44, s + 3, .95), K = P.sleepers | 0, conc = P.sleeper === 'concrete', RA = .36, RB = .64;
    return (u, v, o) => {
      vor(C, u, v);
      const e = (V2 - V1) * .5, hr = hash(VID, 1, s), st = Math.pow(ss(0, .28, e), .6), ed = Math.min(u, 1 - u), tn = (.42 + .24 * hr) * (.62 + .38 * st);
      o.h = .28 + .22 * st + .08 * (hr - .5) + .12 * ss(0, .16, ed); rgb(o, tn * 1.03, tn, tn * .93); o.ro = .92;
      mixc(o, RUST, P.rust * .5 * ss(.2, 0, Math.min(Math.abs(u - RA), Math.abs(u - RB))));
      weeds(o, u, v, s, P.weeds * ss(.52, .66, fbm(u, v, 6, 4, s + 9)) * (ed < .16 ? 1 : .35));
      const sv = (v * K) % 1, sk = Math.floor(v * K), sw = .36, jx = (hash(sk % K, 2, s) - .5) * .02;
      if (sv < sw && u > .15 + jx && u < .85 + jx) {
        const b = ss(0, .006, Math.min(sv, sw - sv) / K) * ss(0, .006, Math.min(u - .15 - jx, .85 + jx - u));
        if (conc) { const n = fbm(u, v, 32, 4, s + 11); o.h = .5 + .14 * b + .01 * n; col(o, KERB, .5 + .08 * n); o.ro = .85; }
        else { const gr = vn(u * 6, v * K * 40, 6, K * 40, s + sk % K), rg = .5 + .5 * Math.sin((v * K * 3 + gr * 2 + hash(sk % K, 3, s) * 9) * 12); o.h = .5 + .12 * b + .02 * rg - .06 * ss(.93, .99, gr); const c = .7 + .2 * rg + .2 * gr; rgb(o, .3 * c, .22 * c, .16 * c); mixv(o, .32, .3, .28, P.rust * .4); o.ro = .88; }
        for (let q = 0; q < 2; q++) { const dx = Math.abs(u - (q ? RB : RA)); if (dx < .045 && sv > .06 && sv < sw - .06) { o.h = Math.max(o.h, .66); rgb(o, .2, .16, .13); o.ro = .7; if (dx > .03 && dx < .04) { o.h = .7; grey(o, .25); } } }
      }
      for (let q = 0; q < 2; q++) {
        const dx = Math.abs(u - (q ? RB : RA)); if (dx >= .026) continue;
        if (dx >= .011) { o.h = Math.max(o.h, .72); const rc = .75 + .5 * fbm(u, v, 24, 3, s + 13); rgb(o, .34 * rc, .2 * rc, .12 * rc); mixv(o, .3, .29, .28, 1 - P.rust); o.ro = .85; }
        else { o.h = 1 - .05 * (dx / .011) ** 2; if (dx < .0075) { rgb(o, .68, .68, .66); o.ro = .18; } else { rgb(o, .36, .24, .16); o.ro = .75; } }
      }
    };
  });

def('dirt', { name: 'Dirt track', g: 0, look: { depth: .07, puddle: .28, tile: 1.8 },
  p: [['ruts', 'Rut depth', 0, 1, .01, .65], ['gravel', 'Gravel', 0, 1, .01, .5], ['grass', 'Grass strip', 0, 1, .01, .7]] },
  (P, s) => {
    const C = cells(36, s + 5, .9);
    return (u, v, o) => {
      const g = fbm(u, v, 4, 5, s), d = fbm(u, v, 32, 4, s + 1); o.h = .55 + .2 * (g - .5) + .05 * (d - .5);
      let rm = 0; const mx = .025 * Math.sin(2 * Math.PI * v * 2 + s) + .012 * Math.sin(2 * Math.PI * v * 5 + 1.3 * s);
      for (let q = 0; q < 2; q++) { const dx = u - ((q ? .7 : .3) + mx), m = Math.exp(-((dx / .055) ** 2)), f = (v * 36 + Math.abs(dx) * 14) % 1; o.h += -P.ruts * .28 * m + .03 * P.ruts * m * ss(.3, .15, Math.abs(f - .5)); if (m > rm) rm = m; }
      const gn = fbm(u, v, 16, 3, s + 3), gm = Math.max(ss(.075, .035, Math.abs(u - .5) + (gn - .5) * .06), ss(.08, .04, Math.min(u, 1 - u) + (gn - .5) * .05)) * P.grass * ss(.3, .45, gn + .1);
      const tn = .8 + .4 * d; rgb(o, .4 * tn, .3 * tn, .2 * tn); o.ro = .95; const wet = rm * P.ruts * .35; shade(o, 1 - wet); o.ro -= wet * .4;
      vor(C, u, v); const st = hash(VID, 4, s) < P.gravel * .7 ? ss(.05, .25, (V2 - V1) * .5) * (1 - gm) : 0, sc = .35 + .2 * hash(VID, 5, s);
      o.h += .07 * st; mixv(o, sc, sc * .95, sc * .9, st);
      if (gm > 0) { const bl = nz(u, v, 256, s + 7); o.h += gm * (.08 + .07 * bl); mixv(o, .22 * (.7 + .6 * bl), .34 * (.7 + .6 * bl), .1, gm); o.ro = mix(o.ro, .9, gm); }
    };
  });

/* =====================================================================
   Paths and paving
   ===================================================================== */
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

const STONE = [[.42, .41, .4], [.5, .42, .34], [.36, .38, .42], [.29, .28, .28], [.47, .45, .41]];
function stonesPx(P, s, wall) {
  const n = P.count | 0, C = cells(n, s, P.jitter), ay = wall ? 1.9 : 1, g = P.gap;
  return (u, v, o) => {
    vor(C, u, v, ay);
    const e = (V2 - V1) * .5, id = VID, hr = hash(id, 1, s), h2 = hash(id, 2, s), h3 = hash(id, 3, s), sf = fbm(u, v, 24, 4, s + 5);
    const dome = Math.pow(ss(g * .5, g * .5 + .35, e), wall ? .3 : .5), tilt = ((u * n - VCX) * (h2 - .5) + (v * n - VCY) * (h3 - .5)) * .12;
    const st = .45 + .4 * dome + .12 * (hr - .5) + tilt + .07 * (sf - .5), mo = (wall ? .05 : .12) + .08 * fbm(u, v, 64, 3, s + 6), m = ss(g * .5 - .005, g * .5 + .025, e + (sf - .5) * .04);
    const pc = pick(STONE, hr), tn = .75 + .5 * fbm(u, v, 32, 4, s + (id % 7)), sp = nz(u, v, 256, s + 9) > .8 ? .08 : 0, pol = .08 * dome * P.wear, mt = .8 + .4 * fbm(u, v, 48, 3, s + 12);
    rgb(o, mix((wall ? .34 : .46) * mt, pc[0] * tn + sp + pol, m), mix((wall ? .33 : .41) * mt, pc[1] * tn + sp + pol, m), mix((wall ? .31 : .33) * mt, pc[2] * tn + sp + pol, m));
    const ms = P.moss * ss(.42, .58, fbm(u, v, 8, 4, s + 50)) * (1 - ss(g * .5, g * .5 + .09, e)); mixc(o, MOSS, ms);
    o.h = mix(mo, st, m) + .03 * ms; o.ro = mix(.95, .85 - .35 * P.wear * dome, m);
  };
}
def('cobble', { name: 'Cobblestone', g: 1, look: { depth: .06, puddle: .18, tile: 1.4 },
  p: [['count', 'Stones across', 6, 22, 1, 12], ['jitter', 'Irregularity', 0, 1, .01, .7], ['gap', 'Joint width', .04, .3, .01, .12], ['wear', 'Polish', 0, 1, .01, .5], ['moss', 'Moss', 0, 1, .01, .35]] },
  (P, s) => stonesPx(P, s, false));

const BRICK = { clay: [[.55, .24, .16], [.62, .3, .2], [.48, .2, .15], [.58, .33, .24]], charcoal: [[.25, .25, .26], [.32, .31, .3], [.2, .2, .21], [.38, .37, .35]], mixed: [[.55, .3, .2], [.42, .4, .37], [.6, .5, .36], [.3, .28, .27]] };
def('pavers', { name: 'Brick pavers', g: 1, look: { depth: .04, puddle: .12, tile: 1.3 },
  p: [['units', 'Size (units per tile)', 4, 24, 4, 12], ['joint', 'Joint width', .02, .3, .01, .1], ['bevel', 'Bevel', .02, .4, .01, .12], ['wear', 'Chipping', 0, 1, .01, .35], ['weeds', 'Weeds', 0, 1, .01, .25]],
  sel: [['pattern', 'Pattern', [['herring', 'Herringbone'], ['running', 'Running bond'], ['basket', 'Basket weave']]], ['color', 'Colour', [['clay', 'Clay'], ['charcoal', 'Charcoal'], ['mixed', 'Mixed']]]] },
  (P, s) => {
    const K = P.units | 0, j = P.joint * .5, pal = BRICK[P.color];
    return (u, v, o) => {
      const px = u * K, py = v * K; let ox, oy, w = 2, h = 1;
      if (P.pattern === 'running') { const row = Math.floor(py), off = row & 1; ox = Math.floor((px - off) / 2) * 2 + off; oy = row; }
      else if (P.pattern === 'herring') { const cx = Math.floor(px), cy = Math.floor(py), c = (((cx + cy) % 4) + 4) % 4; if (c === 0) { ox = cx; oy = cy; } else if (c === 1) { ox = cx - 1; oy = cy; } else if (c === 2) { ox = cx; oy = cy; w = 1; h = 2; } else { ox = cx; oy = cy - 1; w = 1; h = 2; } }
      else { const bx = Math.floor(px / 2), by = Math.floor(py / 2); if ((bx + by) & 1) { ox = bx * 2; oy = by * 2 + Math.floor(py - by * 2); } else { ox = bx * 2 + Math.floor(px - bx * 2); oy = by * 2; w = 1; h = 2; } }
      const e = Math.min(px - ox, ox + w - px, py - oy, oy + h - py), hr = hash(((ox % K) + K) % K, ((oy % K) + K) % K, s), ch = fbm(u, v, K * 4, 3, s + 8);
      const e2 = e - j - (ch - .5) * .1 * P.wear - (ch > .7 ? .05 * P.wear : 0), sf = fbm(u, v, 64, 3, s + 3);
      if (e2 < 0) { const mt = .85 + .3 * sf; rgb(o, .5 * mt, .47 * mt, .42 * mt); mixv(o, .18, .3, .08, P.weeds * ss(.5, .62, fbm(u, v, 6, 4, s + 60))); o.h = .15 + .06 * fbm(u, v, 48, 3, s + 4); o.ro = .95; return; }
      const b = Math.pow(ss(0, P.bevel, e2), .6); col(o, pick(pal, hr), (.78 + .44 * fbm(u, v, 24, 4, s + Math.floor(hr * 97))) * (1 - .25 * (1 - b)));
      o.h = .35 + .5 * b + .06 * (hr - .5) + .05 * (sf - .5); o.ro = .8;
    };
  });

const HEXC = { concrete: [[.55, .54, .52], [.48, .47, .46], [.6, .58, .55], [.42, .41, .41]], terracotta: [[.62, .34, .22], [.55, .3, .2], [.68, .42, .28], [.5, .36, .28]], slate: [[.27, .3, .34], [.22, .24, .27], [.33, .35, .38], [.3, .29, .3]] };
def('hex', { name: 'Hex pavers', g: 1, look: { depth: .045, puddle: .1, tile: 1.5 },
  p: [['joint', 'Joint width', .02, .2, .005, .06], ['bevel', 'Bevel', .02, .4, .01, .07], ['uneven', 'Uneven setting', 0, 1, .01, .4], ['moss', 'Moss', 0, 1, .01, .25]],
  sel: [['size', 'Size', [['large', 'Large'], ['medium', 'Medium'], ['small', 'Small']]], ['color', 'Colour', [['concrete', 'Concrete'], ['terracotta', 'Terracotta'], ['slate', 'Slate']]]] },
  (P, s) => {
    const CR = P.size === 'large' ? [5, 6] : P.size === 'small' ? [12, 14] : [7, 8], C = CR[0], R = CR[1], W = 1.7320508, TX = C * W, TY = R * 1.5, pal = HEXC[P.color];
    return (u, v, o) => {
      const X = u * TX, Y = v * TY, j0 = Math.floor(Y / 1.5); let bd = 1e9, bx = 0, by = 0, bi = 0, bj = 0;
      for (let dj = -1; dj <= 1; dj++) { const j = j0 + dj, off = (j & 1) * .5, cy = (j + .5) * 1.5, i0 = Math.floor(X / W - off); for (let di = -1; di <= 1; di++) { const ii = i0 + di, cx = (ii + .5 + off) * W, d = (X - cx) ** 2 + (Y - cy) ** 2; if (d < bd) { bd = d; bx = cx; by = cy; bi = ii; bj = j; } } }
      const qx = Math.abs(X - bx), qy = Math.abs(Y - by), ed = .866 - Math.max(qx, .5 * qx + .866 * qy), hr = hash(((bi % C) + C) % C, ((bj % R) + R) % R, s), sf = fbm(u, v, 48, 3, s + 2);
      const e2 = ed - P.joint + (sf - .5) * .03;
      if (e2 < 0) { const mt = .8 + .3 * sf; rgb(o, .42 * mt, .4 * mt, .36 * mt); mixc(o, GRASS, P.moss * ss(.45, .6, fbm(u, v, 6, 4, s + 9))); o.h = .12 + .06 * fbm(u, v, 64, 3, s + 3); o.ro = .95; return; }
      const b = Math.pow(ss(0, P.bevel, e2), .6); col(o, pick(pal, hr), (.8 + .4 * fbm(u, v, 20, 4, s + Math.floor(hr * 61))) * (1 - .2 * (1 - b)));
      o.h = .4 + .45 * b + (hr - .5) * .12 * P.uneven + .04 * (sf - .5); o.ro = .82;
    };
  });

def('slabs', { name: 'Sidewalk slabs', g: 1, look: { depth: .03, puddle: .08, tile: 1.6 },
  p: [['slabs', 'Slabs per tile', 1, 4, 1, 2], ['heave', 'Heaved slabs', 0, 1, .01, .4], ['cracks', 'Cracked slabs', 0, 1, .01, .3], ['stains', 'Stains', 0, 1, .01, .5]] },
  (P, s) => {
    const n = P.slabs | 0, C = cells(n * 2, s + 3, .9);
    return (u, v, o) => {
      const px = u * n, py = v * n, ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy, ed = Math.min(fx, 1 - fx, fy, 1 - fy) / n;
      const hr = hash(ix, iy, s), h2 = hash(ix, iy, s + 1), h3 = hash(ix, iy, s + 2), gr = ss(.004, .0015, ed), band = ss(.022, .014, ed);
      const br = vn(u * 12, v * 256, 12, 256, s + 5), tilt = P.heave * (((fx - .5) * (h2 - .5) + (fy - .5) * (h3 - .5)) * .15 + (hr - .5) * .08);
      const c = .47 + .07 * (hr - .5) + .06 * (fbm(u, v, 8, 4, s + 7) - .5) + .03 * band - .06 * (br - .5) * (1 - band);
      rgb(o, c, c * .99, c * .96); shade(o, 1 - .3 * ss(.6, .7, fbm(u, v, 6, 4, s + 9)) * P.stains);
      vor(C, u, v); const ck = hash(VID, 7, s) < P.cracks ? ss(.035, .008, (V2 - V1) + (fbm(u, v, 24, 2, s + 8) - .5) * .05) * (1 - band) : 0;
      o.h = .7 + tilt + .012 * (br - .5) * (1 - band) - .25 * gr + .01 * (fbm(u, v, 32, 3, s + 6) - .5) - .15 * ck;
      shade(o, (1 - .6 * ck) * (1 - .5 * gr)); o.ro = .85 - .12 * band;
    };
  });

const TACT = { yellow: [.86, .66, .1], red: [.55, .25, .2], grey: [.56, .55, .53] };
def('tactile', { name: 'Tactile paving', g: 1, look: { depth: .035, puddle: .05, tile: .9 },
  p: [['slabs', 'Slabs per tile', 1, 2, 1, 2], ['dots', 'Studs per row', 4, 8, 1, 6], ['dirt', 'Dirt', 0, 1, .01, .3]],
  sel: [['style', 'Pattern', [['dots', 'Warning studs'], ['bars', 'Guidance bars']]], ['color', 'Colour', [['yellow', 'Yellow'], ['grey', 'Grey'], ['red', 'Red']]]] },
  (P, s) => {
    const k = P.slabs | 0, d = P.dots | 0, c0 = TACT[P.color], m = .07;
    return (u, v, o) => {
      const sx = u * k, sy = v * k, fx = sx - Math.floor(sx), fy = sy - Math.floor(sy), jt = ss(.004, .0015, Math.min(fx, 1 - fx, fy, 1 - fy) / k);
      let bump = 0;
      if (fx > m && fx < 1 - m && fy > m && fy < 1 - m) {
        const lx = (fx - m) / (1 - 2 * m) * d, ly = (fy - m) / (1 - 2 * m) * d, cx = Math.floor(lx) + .5, cy = Math.floor(ly) + .5;
        if (P.style === 'dots') bump = ss(.36, .27, Math.hypot(lx - cx, ly - cy)); else { const yy = ly / d; bump = ss(.2, .13, Math.abs(lx - cx)) * ss(0, .03, yy) * ss(1, .97, yy); }
      }
      const sf = fbm(u, v, 32, 3, s), hr = hash(Math.floor(sx), Math.floor(sy), s);
      col(o, c0, (.88 + .15 * sf + .08 * (hr - .5)) * (1 + .1 * bump * (1 - P.dirt)));
      mixv(o, .22, .2, .17, P.dirt * ss(.38, .62, fbm(u, v, 8, 4, s + 5)) * (1 - .8 * bump)); shade(o, 1 - .6 * jt);
      o.h = .45 + .28 * Math.sqrt(bump) - .3 * jt + .012 * (sf - .5); o.ro = .8 - .2 * bump * (1 - P.dirt);
    };
  });

def('grasspave', { name: 'Grass pavers', g: 1, look: { depth: .07, puddle: .12, tile: 1.4 },
  p: [['cells', 'Openings per tile', 4, 10, 1, 6], ['grass', 'Grass', 0, 1, .01, .7], ['wear', 'Dirt on concrete', 0, 1, .01, .3]],
  sel: [['hole', 'Openings', [['square', 'Square'], ['round', 'Round']]]] },
  (P, s) => {
    const k = P.cells | 0, rnd = P.hole === 'round';
    return (u, v, o) => {
      const X = u * k, Y = v * k, fx = X - Math.floor(X) - .5, fy = Y - Math.floor(Y) - .5, e = rnd ? .31 - Math.hypot(fx, fy) : .29 - Math.max(Math.abs(fx), Math.abs(fy));
      const bx = (X / 2) % 1, by = (Y / 2) % 1, jt = ss(.004, .0015, Math.min(bx, 1 - bx, by, 1 - by) * 2 / k);
      const n = fbm(u, v, 24, 4, s), gr = P.grass * ss(.25, .45, fbm(u, v, 8, 4, s + 3));
      if (e <= 0) {
        const b = ss(0, .05, -e); o.h = .42 + .3 * Math.sqrt(b) - .2 * jt + .01 * (n - .5); col(o, KERB, .44 + .1 * n);
        shade(o, (1 - .25 * P.wear * ss(.4, .7, fbm(u, v, 10, 3, s + 5))) * (1 - .5 * jt)); mixc(o, GRASS, gr * ss(.03, 0, -e) * .6); o.ro = .85; return;
      }
      o.h = .3 + .04 * fbm(u, v, 48, 3, s + 6); rgb(o, .3, .22, .15); shade(o, .8 + .4 * n); o.ro = .95;
      const g = Math.min(1, gr * 1.4) * (.7 + .3 * ss(0, .05, e)); if (g > 0) { const bl = nz(u, v, 256, s + 7); o.h += g * (.2 + .14 * bl); mixv(o, .22 * (.7 + .6 * bl), .38 * (.7 + .6 * bl), .1, g); o.ro = .9; }
    };
  });

const WOOD = { oak: [.55, .38, .22], teak: [.45, .27, .15], grey: [.5, .48, .45] }, NAILX = [.22, .78];
def('planks', { name: 'Wood boardwalk', g: 1, look: { depth: .045, puddle: .06, tile: 1.6 },
  p: [['boards', 'Boards per tile', 3, 10, 1, 6], ['weather', 'Weathering', 0, 1, .01, .4], ['rust', 'Nail rust', 0, 1, .01, .4]],
  sel: [['wood', 'Wood', [['oak', 'Oak'], ['teak', 'Teak'], ['grey', 'Silvered']]]] },
  (P, s) => {
    const nb = P.boards | 0, wc = WOOD[P.wood], wt = P.weather * .8, c0 = mix(wc[0], .52, wt), c1 = mix(wc[1], .5, wt), c2 = mix(wc[2], .47, wt);
    return (u, v, o) => {
      const bx = u * nb, b = Math.floor(bx), fx = bx - b, bw = ((b % nb) + nb) % nb, sv = v * 2 + hash(bw, 1, s), sg = Math.floor(sv), fy = sv - sg, sid = bw * 2 + (((sg % 2) + 2) % 2), hr = hash(sid, 3, s);
      const gx = Math.min(fx, 1 - fx) / nb, gy = Math.min(fy, 1 - fy) / 2;
      if (gx < .0035 || gy < .002) { rgb(o, .04, .035, .03); o.h = .08; o.ro = .95; return; }
      const gr = vn(u * nb * 14, v * 3, nb * 14, 3, s + sid), rg = .5 + .5 * Math.sin((fx * 2.4 + 1.6 * vn(u * nb * 2, v * 5, nb * 2, 5, s + sid * 3)) * 16 + hr * 40);
      let hh = .62 + .05 * Math.sin(Math.PI * fx) + (.015 + .05 * P.weather) * (rg - .5) + .02 * (gr - .5); hh = .3 + (hh - .3) * Math.sqrt(ss(.0035, .007, gx) * ss(.002, .005, gy));
      const tn = .75 + .35 * rg + .15 * (hr - .5) + .1 * gr; rgb(o, c0 * tn, c1 * tn, c2 * tn); o.ro = .72 + .18 * P.weather;
      for (let k = 0; k < 3; k++) {
        let dy = v - (k + .5) / 3; dy -= Math.round(dy);
        for (let q = 0; q < 2; q++) { const dx = (fx - NAILX[q]) / nb, r = Math.hypot(dx, dy); if (r < .0045) { hh -= .02; grey(o, .12); o.ro = .4; } else if (Math.abs(dx) < .003 && dy > 0 && dy < .035) mixv(o, .35, .18, .08, P.rust * (1 - dy / .035) * .7); }
      }
      o.h = hh;
    };
  });

const FT = { white: [[.86, .86, .84], [.83, .83, .81], [.88, .87, .85]], terracotta: [[.66, .36, .22], [.6, .32, .2], [.7, .4, .26]], slate: [[.26, .28, .3], [.3, .31, .33], [.22, .24, .26]], green: [[.2, .4, .33], [.22, .44, .36], [.18, .36, .3]] }, DARKT = [.08, .08, .09], LIGHTT = [.85, .84, .8];
def('tiles', { name: 'Floor tiles', g: 1, look: { depth: .025, puddle: .04, tile: 1.2 },
  p: [['tiles', 'Tiles per row', 2, 12, 1, 6], ['grout', 'Grout width', .02, .15, .005, .05], ['uneven', 'Uneven tiles', 0, 1, .01, .3], ['dirt', 'Dirt and chips', 0, 1, .01, .3]],
  sel: [['style', 'Layout', [['plain', 'Grid'], ['checker', 'Checker'], ['offset', 'Offset']]], ['color', 'Colour', [['white', 'White'], ['terracotta', 'Terracotta'], ['slate', 'Slate'], ['green', 'Green']]], ['finish', 'Finish', [['glazed', 'Glazed'], ['matte', 'Matte']]]] },
  (P, s) => {
    const n = P.tiles | 0, g = P.grout * .5, pal = FT[P.color], glz = P.finish === 'glazed', alt = P.color === 'white' ? DARKT : LIGHTT;
    return (u, v, o) => {
      const Y = v * n, iy = Math.floor(Y); let X = u * n; if (P.style === 'offset') X += (iy & 1) * .5;
      const ix = Math.floor(X), fx = X - ix, fy = Y - iy, iw = ((ix % n) + n) % n, hr = hash(iw, iy, s);
      const cn = Math.hypot(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)), chip = hash(iw, iy, s + 3) < P.dirt * .5 ? ss(.09, .05, cn) : 0, e = Math.min(fx, 1 - fx, fy, 1 - fy) - g - chip * .06;
      if (e < 0) { const n2 = fbm(u, v, 64, 3, s + 4); grey(o, .52 + .1 * n2); shade(o, 1 - .5 * P.dirt * ss(.3, .7, fbm(u, v, 12, 3, s + 5))); o.h = .2 + .04 * n2; o.ro = .95; return; }
      const b = ss(0, .035, e), pc = (P.style === 'checker' && ((ix + iy) & 1)) ? alt : pick(pal, hr);
      col(o, pc, (.92 + .1 * fbm(u, v, 8, 3, s + Math.floor(hr * 40))) * (1 - .12 * (1 - b))); shade(o, 1 - .2 * P.dirt * (1 - b));
      o.h = .64 + .22 * Math.sqrt(b) + P.uneven * (.08 * (hr - .5) + .06 * (fx - .5) * (hash(iw, iy, s + 1) - .5)); o.ro = glz ? .1 + .15 * P.dirt : .7;
    };
  });

/* =====================================================================
   Walls and roofs
   ===================================================================== */
const BRW = { red: [[.55, .24, .16], [.6, .28, .18], [.48, .2, .14], [.52, .27, .2], [.42, .18, .13]], brown: [[.42, .27, .18], [.5, .33, .22], [.36, .24, .17], [.46, .3, .2]], yellow: [[.72, .6, .42], [.66, .55, .38], [.6, .5, .36], [.7, .62, .48]], white: [[.85, .84, .8], [.82, .81, .78], [.88, .87, .84]] };
def('brickwall', { name: 'Brick wall', g: 2, look: { depth: .05, puddle: 0, tile: 1.2 },
  p: [['bricks', 'Bricks per row', 2, 8, 1, 4], ['joint', 'Mortar joint', .04, .2, .005, .09], ['wear', 'Chipped edges', 0, 1, .01, .3], ['soot', 'Soot streaks', 0, 1, .01, .3], ['salt', 'Efflorescence', 0, 1, .01, .2]],
  sel: [['bond', 'Bond', [['running', 'Stretcher'], ['flemish', 'Flemish'], ['stack', 'Stack']]], ['color', 'Brick', [['red', 'Red'], ['brown', 'Brown'], ['yellow', 'London stock'], ['white', 'Painted white']]]] },
  (P, s) => {
    const C = P.bricks | 0, bond = P.bond, W = bond === 'flemish' ? 3 * C : 2 * C, R = Math.max(2, Math.round(W * .75) * 2), rh = W / R, j = P.joint * .5, pal = BRW[P.color], W2 = W * 2;
    return (u, v, o) => {
      const px = u * W, yr = v * R, row = Math.floor(yr), py = (yr - row) * rh; let ox, w = 2;
      if (bond === 'running') { const off = row & 1; ox = Math.floor((px - off) / 2) * 2 + off; }
      else if (bond === 'stack') ox = Math.floor(px / 2) * 2;
      else { const off = (row & 1) * 1.5, q = px - off, per = Math.floor(q / 3), f = q - per * 3; if (f < 2) ox = per * 3 + off; else { ox = per * 3 + 2 + off; w = 1; } }
      const id = ((Math.round(ox * 2) % W2) + W2) % W2, hr = hash(id, row, s), ch = fbm(u, v, W * 3, 3, s + 8);
      const e = Math.min(px - ox, ox + w - px, py, rh - py) - j - (ch - .5) * .06 * P.wear - (ch > .72 ? .05 * P.wear : 0);
      if (e < 0) { const mt = .8 + .3 * fbm(u, v, 64, 3, s + 4); rgb(o, .56 * mt, .54 * mt, .5 * mt); o.h = .18 + .05 * fbm(u, v, 48, 3, s + 5); o.ro = .95; }
      else {
        const b = Math.pow(ss(0, .07, e), .5), pit = nz(u, v, 256, s + 6) > .86 ? 1 : 0;
        col(o, pick(pal, hr), (.8 + .4 * fbm(u, v, 24, 4, s + Math.floor(hr * 97))) * (1 - .2 * (1 - b)) * (1 - .25 * pit));
        o.h = .6 + .3 * b + .05 * (hr - .5) + .03 * (fbm(u, v, 64, 3, s + 3) - .5) + ((px - ox) / w - .5) * (hash(id, row, s + 1) - .5) * .08 - .03 * pit; o.ro = .86;
      }
      shade(o, 1 - .45 * P.soot * ss(.45, .75, vn(u * W * 2, v * 2, W * 2, 2, s + 9)));
      const ef = P.salt * ss(.55, .68, fbm(u, v, 6, 4, s + 11)); mixv(o, .86, .85, .82, ef * .7); o.ro = mix(o.ro, .97, ef);
    };
  });

def('wall', { name: 'Stone wall', g: 2, look: { depth: .08, puddle: 0, tile: 1.5 },
  p: [['count', 'Stones across', 4, 14, 1, 7], ['jitter', 'Irregularity', 0, 1, .01, .85], ['gap', 'Mortar width', .06, .4, .01, .16], ['wear', 'Weathering', 0, 1, .01, .2], ['moss', 'Moss', 0, 1, .01, .2]] },
  (P, s) => stonesPx(P, s, true));

const TERRA = [[.62, .32, .2], [.55, .28, .18], [.5, .36, .28], [.66, .4, .26], [.42, .3, .26]];
def('roof', { name: 'Clay roof tiles', g: 2, look: { depth: .08, puddle: 0, tile: 1.4 },
  p: [['cols', 'Tile columns', 3, 8, 1, 5], ['rows', 'Tile rows', 3, 10, 1, 7], ['mess', 'Misalignment', 0, 1, .01, .3], ['moss', 'Moss and lichen', 0, 1, .01, .35]] },
  (P, s) => {
    const C = (P.cols | 0) * 2, R = P.rows | 0;
    return (u, v, o) => {
      const px = u * C, cc = Math.floor(px), fx = px - cc, py = v * R + (hash(cc, 0, s) - .5) * P.mess * .4, row = Math.floor(py), fy = py - row, hr = hash(cc, ((row % R) + R) % R, s), cap = (cc & 1) === 0;
      const q = 2 * fx - 1, pr = Math.sqrt(Math.max(0, 1 - q * q));
      o.h = (cap ? .38 + .45 * pr + .14 * fy : .08 + .22 * q * q + .1 * fy) + .02 * ss(.9, 1, fy) + .03 * (fbm(u, v, 48, 3, s + 4) - .5);
      col(o, pick(TERRA, hr), (.8 + .4 * fbm(u, v, 16, 4, s + Math.floor(hr * 50))) * (cap ? 1 : .84) * (1 - .25 * ss(.9, 1, fy)) * (.85 + .3 * vn(u * C * 6, v * 2, C * 6, 2, s + 9)));
      const ms = P.moss * ss(.48, .62, fbm(u, v, 6, 4, s + 7)) * (cap ? ss(.35, 0, fy) + .2 : .8); mixv(o, .2, .27, .09, ms);
      if (P.moss > 0 && nz(u, v, 128, s + 11) > .82) { o.r += .12 * P.moss; o.g += .1 * P.moss; }
      o.h += .03 * ms; o.ro = .75 + .2 * ms;
    };
  });

const SHG = { charcoal: [.2, .2, .21], brown: [.33, .24, .18], slate: [.3, .33, .36], red: [.42, .18, .14], green: [.22, .3, .24] };
def('shingles', { name: 'Asphalt shingles', g: 2, look: { depth: .05, puddle: 0, tile: 1.4 },
  p: [['rows', 'Courses per tile', 6, 14, 1, 9], ['tabs', 'Tabs per course', 3, 8, 1, 4], ['streak', 'Algae streaks', 0, 1, .01, .35], ['wear', 'Granule loss', 0, 1, .01, .2]],
  sel: [['color', 'Colour', [['charcoal', 'Charcoal'], ['brown', 'Brown'], ['slate', 'Slate'], ['red', 'Red'], ['green', 'Green']]]] },
  (P, s) => {
    const R = P.rows | 0, T = P.tabs | 0, base = SHG[P.color];
    return (u, v, o) => {
      const py = v * R, row = Math.floor(py), fy = py - row, px = u * T - (row & 1) * .5, tab = Math.floor(px), fx = px - tab, hr = hash(((tab % T) + T) % T, row, s);
      let hh = .35 + .3 * fy + .02 * ss(.93, 1, fy); const g = nz(u, v, 256, s + 3), g2 = nz(u, v, 128, s + 4);
      col(o, base, (.7 + .5 * g) * (.85 + .3 * hr) * (1 - .2 * ss(.9, 1, fy))); if (g2 > .85) lift(o, .08);
      if (Math.min(fx, 1 - fx) / T < .0035 && fy > .42) { hh -= .14; shade(o, .45); }
      shade(o, 1 - .55 * P.streak * ss(.5, .72, vn(u * T * 4, v * 2, T * 4, 2, s + 9)));
      const wr = P.wear * ss(.68, .78, fbm(u, v, 24, 4, s + 5)); mixv(o, .12, .12, .12, wr);
      o.h = hh - .02 * wr + .015 * (g - .5); o.ro = .88 - .25 * wr;
    };
  });

const CORR = { galv: [.62, .64, .66], red: [.5, .14, .1], blue: [.18, .3, .45], green: [.2, .35, .25] };
def('corrugated', { name: 'Corrugated metal', g: 2, look: { depth: .05, puddle: 0, tile: 1.2 },
  p: [['waves', 'Corrugations per tile', 6, 24, 1, 12], ['sheets', 'Sheets per tile', 1, 4, 1, 2], ['rust', 'Rust', 0, 1, .01, .35]],
  sel: [['finish', 'Finish', [['galv', 'Galvanised'], ['red', 'Barn red'], ['blue', 'Blue'], ['green', 'Green']]]] },
  (P, s) => {
    const n = P.waves | 0, rows = P.sheets | 0, base = CORR[P.finish], galv = P.finish === 'galv';
    return (u, v, o) => {
      const ph = u * n, f = ph - Math.floor(ph), prof = .5 - .5 * Math.cos(2 * Math.PI * f), sy = v * rows, fy = sy - Math.floor(sy), wi = ((Math.floor(ph) % n) + n) % n;
      let hh = .15 + .7 * prof + .05 * fy - (fy > .985 ? .02 : 0);
      col(o, base, (galv ? .82 + .3 * vn(u * 48, v * 48, 48, 48, s + 2) : .9 + .1 * fbm(u, v, 16, 3, s + 3)) * (.9 + .15 * prof)); o.ro = galv ? .35 : .55;
      if ((wi & 1) === 0) { const d = Math.hypot((f - .5) / n, (fy - .94) / rows); if (d < .006) { hh += .05 * Math.sqrt(1 - (d / .006) ** 2); grey(o, .3); o.ro = .4; } }
      const rs = Math.min(1, P.rust * (ss(.62 - .3 * P.rust, .7 - .3 * P.rust, fbm(u, v, 4, 5, s + 5)) + .8 * ss(.75, .9, vn(u * n * 3, v * 3, n * 3, 3, s + 6)) * ss(.2, .8, fy)));
      if (rs > 0) { const rn = .6 + .8 * fbm(u, v, 64, 3, s + 8); mixv(o, .4 * rn, .2 * rn, .1 * rn, rs); o.ro += (.9 - o.ro) * rs; hh += .01 * rs * (rn - 1); }
      o.h = hh;
    };
  });

/* =====================================================================
   Industrial and terrain
   ===================================================================== */
def('plate', { name: 'Diamond plate', g: 3, look: { depth: .03, puddle: 0, tile: .8 },
  p: [['lugs', 'Lugs per row', 5, 14, 1, 8], ['wear', 'Worn lugs', 0, 1, .01, .45], ['rust', 'Rust', 0, 1, .01, .3]] },
  (P, s) => {
    const K = P.lugs | 0;
    return (u, v, o) => {
      const X = u * K, Y = v * K, ix = Math.floor(X), iy = Math.floor(Y), lx = X - ix - .5, ly = Y - iy - .5, al = ((ix + iy) & 1) ? 1 : -1, a = (lx + al * ly) * .7071, b = (ly - al * lx) * .7071;
      const bump = ss(1, .5, Math.sqrt((a / .36) ** 2 + (b / .085) ** 2)), n = fbm(u, v, 8, 4, s);
      const sc = ss(.86, .94, vn(u * 400, v * 5, 400, 5, s + 3)) * .5 + ss(.9, .96, vn(u * 6, v * 380, 6, 380, s + 4)) * .5;
      const rm = P.rust > 0 ? ss(.7 - .25 * P.rust, .76 - .25 * P.rust, fbm(u, v, 4, 5, s + 5)) : 0, rn = fbm(u, v, 64, 3, s + 6), st = .36 + .1 * (n - .5) + .1 * sc * (1 - rm) + .14 * P.wear * bump;
      rgb(o, st, st * 1.01, st * 1.04); o.ro = .42 - .25 * P.wear * bump + .1 * (1 - sc);
      const rc = .6 + .8 * rn; mixv(o, .4 * rc, .2 * rc, .1 * rc, rm); o.ro += (.92 - o.ro) * rm;
      o.h = .4 + .42 * Math.sqrt(bump) + .01 * (n - .5) + .012 * rm * (rn - .5);
    };
  });

def('grating', { name: 'Bar grating', g: 3, look: { depth: .12, puddle: 0, tile: 1 },
  p: [['bars', 'Bearing bars per tile', 8, 24, 1, 14], ['rods', 'Cross rods per tile', 2, 10, 1, 4], ['rust', 'Rust', 0, 1, .01, .25]],
  sel: [['finish', 'Finish', [['galv', 'Galvanised'], ['painted', 'Safety yellow'], ['rusted', 'Bare steel']]], ['serrated', 'Serrated bars', [['no', 'No'], ['yes', 'Yes']]]] },
  (P, s) => {
    const nb = P.bars | 0, nr = P.rods | 0, fin = P.finish, ser = P.serrated === 'yes', base = fin === 'painted' ? [.8, .6, .12] : fin === 'rusted' ? [.36, .3, .27] : [.6, .62, .63], bt = .1 / nb, rt = .0045;
    return (u, v, o) => {
      const fb = (u * nb) % 1, db = Math.min(fb, 1 - fb) / nb, fr = (v * nr) % 1, dr = Math.min(fr, 1 - fr) / nr, gn = fbm(u, v, 12, 4, s + 2);
      o.h = .03 * gn; const gk = .7 + .6 * gn; rgb(o, .11 * gk, .1 * gk, .09 * gk); o.ro = .9;
      let metal = 0, top = 0;
      if (dr < rt) { o.h = .84 + .04 * (1 - (dr / rt) ** 2); metal = 1; top = .4; }
      if (db < bt) { let hh = 1 - .02 * (db / bt) ** 2; if (ser) { const sf = (v * nb * 5) % 1; hh -= .07 * ss(.35, .5, sf) * ss(.65, .5, sf); } o.h = hh; metal = 1; top = 1 - db / bt; }
      if (!metal) return;
      col(o, base, .85 + .25 * nz(u, v, 64, s + 4) * (fin === 'galv' ? 1 : .3) + .12 * top); o.ro = fin === 'galv' ? .35 : fin === 'painted' ? .55 : .7;
      const rs = P.rust * ss(.55, .75, fbm(u, v, 24, 3, s + 5) + .2 * (1 - top)); mixc(o, RUST, rs); o.ro += (.9 - o.ro) * rs;
    };
  });

const SCI = { gunmetal: [.3, .32, .35], white: [.72, .73, .74], military: [.33, .35, .26] };
def('scifi', { name: 'Sci-fi panels', g: 3, look: { depth: .05, puddle: 0, tile: 1.6 },
  p: [['levels', 'Subdivision', 3, 7, 1, 5], ['wear', 'Edge wear', 0, 1, .01, .3]],
  sel: [['palette', 'Finish', [['gunmetal', 'Gunmetal'], ['white', 'White'], ['military', 'Olive']]]] },
  (P, s) => {
    const R = rng(s), rects = [], g = 1 / 32, base = SCI[P.palette];
    const leaf = (a, b, c, d) => rects.push({ x0: a, y0: b, x1: c, y1: d, lv: R(), kind: R(), tone: R(), cx: [a + .016, c - .016], cy: [b + .016, d - .016] });
    const split = (x0, y0, x1, y1, d) => {
      const w = x1 - x0, h = y1 - y0;
      if (d >= P.levels || (d > 1 && R() < .15) || (w < .1 && h < .1)) { leaf(x0, y0, x1, y1); return; }
      if (w > h * 1.25 || (h <= w * 1.25 && R() < .5)) { const q = Math.round((x0 + w * (.3 + .4 * R())) / g) * g; if (q <= x0 + g || q >= x1 - g) { leaf(x0, y0, x1, y1); return; } split(x0, y0, q, y1, d + 1); split(q, y0, x1, y1, d + 1); }
      else { const q = Math.round((y0 + h * (.3 + .4 * R())) / g) * g; if (q <= y0 + g || q >= y1 - g) { leaf(x0, y0, x1, y1); return; } split(x0, y0, x1, q, d + 1); split(x0, q, x1, y1, d + 1); }
    };
    split(0, 0, 1, 1, 0);
    return (u, v, o) => {
      let r = rects[0]; for (const q of rects) if (u >= q.x0 && u < q.x1 && v >= q.y0 && v < q.y1) { r = q; break; }
      const ed = Math.min(u - r.x0, r.x1 - u, v - r.y0, r.y1 - v), bev = ss(.0045, .012, ed), w = r.x1 - r.x0, h = r.y1 - r.y0, inner = ed > .035 && w > .12 && h > .12;
      let hh = .08 + (.34 + .14 * Math.floor(r.lv * 3)) * bev, tone = (.85 + .3 * r.tone) * (.92 + .16 * fbm(u, v, 16, 3, s)); o.ro = .5;
      if (inner && r.kind < .3) hh -= .07 * ss(0, .008, ed - .035);
      if (inner && r.kind > .72) { const f = ((w > h ? u : v) * 48) % 1; if (f > .3 && f < .7) { hh -= .14 * ss(.3, .36, f) * ss(.7, .64, f); tone *= .35; } }
      col(o, base, tone);
      if (r.tone > .9 && inner) { if (((u + v) * 36) % 1 < .5) rgb(o, .85, .62, .08); else grey(o, .06); }
      if (r.tone < .05 && inner) { rgb(o, .25, .85, .8); o.ro = .1; }
      if (w > .05 && h > .05) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const d = Math.hypot(u - r.cx[a], v - r.cy[b]); if (d < .006) { hh += .03 * Math.sqrt(1 - (d / .006) ** 2); grey(o, .5 * tone); o.ro = .35; } }
      const wr = P.wear * ss(.012, 0, ed) * ss(.5, .7, fbm(u, v, 64, 3, s + 5)); mixv(o, .75, .75, .75, wr); o.ro -= .2 * wr;
      shade(o, 1 - .6 * ss(.006, .002, ed)); o.h = hh;
    };
  });

def('mud', { name: 'Dried mud', g: 4, look: { depth: .06, puddle: .2, tile: 1.4 },
  p: [['plates', 'Plates across', 4, 14, 1, 7], ['crack', 'Crack width', .04, .3, .01, .12], ['curl', 'Curled edges', 0, 1, .01, .5], ['dry', 'Dryness', 0, 1, .01, .75]] },
  (P, s) => {
    const n = P.plates | 0, C = cells(n, s, .95), F = cells(n * 3, s + 9, .95), cw = P.crack * .5;
    return (u, v, o) => {
      const w = fbm(u, v, 24, 3, s + 1); vor(C, u, v);
      const e = (V2 - V1) * .5 + (w - .5) * .05, hr = hash(VID, 1, s), pl = ss(cw, cw + .04, e), curl = P.curl * .25 * ss(.3, cw, e);
      let hh = .08 + pl * (.55 + curl + .06 * (hr - .5) + .03 * (fbm(u, v, 32, 3, s + 2) - .5));
      vor(F, u, v); const fc = ss(.03, .008, (V2 - V1) * .5 + (w - .5) * .02) * pl * (hash(VID, 2, s) < .55 ? 1 : 0); hh -= .12 * fc;
      const dry = P.dry, t = .85 + .3 * fbm(u, v, 16, 4, s + 3); rgb(o, (.38 + .24 * dry) * t, (.28 + .22 * dry) * t, (.2 + .16 * dry) * t);
      shade(o, 1 - .7 * Math.min(1, (1 - pl) + fc * .7)); const salt = dry * ss(.2, .05, e - cw) * pl * .35; o.r += salt; o.g += salt; o.b += salt * .9;
      o.h = hh; o.ro = .95 - .25 * (1 - dry);
    };
  });

const SANDC = { beach: [.76, .66, .5], desert: [.78, .52, .32], black: [.2, .19, .19] };
def('sand', { name: 'Sand ripples', g: 6, look: { depth: .05, puddle: .1, tile: 1.6 },
  p: [['ripples', 'Ripples per tile', 6, 30, 1, 14], ['warp', 'Meander', 0, 1, .01, .5], ['debris', 'Shells and pebbles', 0, 1, .01, .3], ['wet', 'Wetness', 0, 1, .01, 0]],
  sel: [['sand', 'Sand', [['beach', 'Beach'], ['desert', 'Desert'], ['black', 'Volcanic']]]] },
  (P, s) => {
    const k = P.ripples | 0, C = cells(30, s + 5, 1), base = SANDC[P.sand];
    return (u, v, o) => {
      const w = (fbm(u, v, 3, 4, s) - .5) * P.warp * 1.6 + (fbm(u, v, 7, 3, s + 1) - .5) * .25 * P.warp, ph = v * k + w * k * .35, f = ph - Math.floor(ph);
      const prof = f < .72 ? ss(0, .72, f) : ss(1, .72, f), amp = .6 + .4 * fbm(u, v, 4, 3, s + 2), gn = nz(u, v, 256, s + 4);
      let hh = .3 + .35 * prof * amp + .08 * (fbm(u, v, 6, 4, s + 3) - .5) + .015 * (gn - .5);
      col(o, base, (.86 + .12 * prof + .1 * (gn - .5)) * (1 - .12 * (1 - prof))); o.ro = .95;
      vor(C, u, v);
      if (hash(VID, 1, s) < P.debris * .3) { const m = ss(.08, .22, (V2 - V1) * .5); if (m > 0) { hh += .08 * m; if (hash(VID, 2, s) < .5) mixv(o, .88, .82, .76, m); else mixv(o, .25, .24, .23, m); o.ro = mix(o.ro, .6, m); } }
      shade(o, 1 - .4 * P.wet); o.ro = mix(o.ro, .35, P.wet); o.h = hh;
    };
  });

const ROCK = { sandstone: [[.66, .48, .33], [.58, .4, .27], [.72, .56, .4], [.52, .36, .25]], granite: [[.5, .49, .48], [.42, .41, .41], [.58, .56, .54], [.36, .36, .37]], basalt: [[.2, .2, .21], [.26, .25, .25], [.16, .16, .17], [.3, .28, .27]], limestone: [[.72, .7, .64], [.66, .64, .58], [.78, .76, .7], [.6, .58, .52]] };
def('cliff', { name: 'Cliff strata', g: 13, look: { depth: .1, puddle: 0, tile: 2 },
  p: [['layers', 'Layers per tile', 4, 16, 1, 8], ['warp', 'Folding', 0, 1, .01, .5], ['cracks', 'Vertical joints', 0, 1, .01, .5], ['streaks', 'Dark streaks', 0, 1, .01, .3]],
  sel: [['rock', 'Rock', [['sandstone', 'Sandstone'], ['granite', 'Granite'], ['basalt', 'Basalt'], ['limestone', 'Limestone']]]] },
  (P, s) => {
    const n = P.layers | 0, C = cells(5 + Math.round(4 * P.cracks), s + 5, .9), pal = ROCK[P.rock];
    return (u, v, o) => {
      const lp = v * n + P.warp * n * .7 * (fbm(u, v, 3, 4, s) - .5), k = Math.floor(lp), fl = lp - k, hd = hash(((k % n) + n) % n, 1, s), prof = Math.pow(Math.sin(Math.PI * fl), .5), er = fbm(u, v, 16, 5, s + 2);
      let hh = .2 + .4 * (.35 + .65 * hd) * prof + .18 * (er - .5) * (1.2 - hd);
      vor(C, u, v, 1, 2.5); const ck = P.cracks * ss(.06, .012, (V2 - V1) * .5 + (er - .5) * .03); hh -= .3 * ck;
      col(o, pick(pal, hd), (.72 + .5 * er) * (.85 + .25 * prof)); shade(o, (1 - .6 * ck) * (1 - .35 * P.streaks * ss(.55, .8, vn(u * 14, v * 2, 14, 2, s + 7))));
      o.h = hh; o.ro = .92;
    };
  });


/* =====================================================================
   Batch 4: ten more materials
   ===================================================================== */
def('mudroad', { name: 'Muddy ruts', g: 0, look: { depth: .08, puddle: .35, tile: 1.6 },
  p: [['ruts', 'Rut depth', 0, 1, .01, .7], ['tracks', 'Tyre tracks', 1, 4, 1, 2], ['tread', 'Tread marks', 0, 1, .01, .6], ['wet', 'Wetness', 0, 1, .01, .5], ['stones', 'Stones', 0, 1, .01, .3]] },
  (P, s) => {
    const C = cells(28, s + 5, .9), T = P.tracks | 0;
    return (u, v, o) => {
      const g = fbm(u, v, 4, 5, s), d = fbm(u, v, 24, 4, s + 1); let h = .6 + .12 * (g - .5) + .04 * (d - .5), rm = 0;
      for (let k = 0; k < T; k++) {
        const c = (k + .5) / T, dx = u - (c + .03 * Math.sin(2 * Math.PI * v * (1 + k % 2) + s + k * 1.7)), w = .035 + .02 * hash(k, 1, s);
        const m = Math.exp(-((dx / w) ** 2)), ridge = Math.exp(-(((Math.abs(dx) - w * 1.4) / (w * .45)) ** 2)), f = (v * 40 + Math.abs(dx) * 12 + k * .3) % 1;
        h += -P.ruts * .3 * m + P.ruts * .08 * ridge + P.tread * .03 * m * ss(.3, .15, Math.abs(f - .5)); if (m > rm) rm = m;
      }
      const tn = .75 + .4 * d; rgb(o, .33 * tn, .25 * tn, .17 * tn); const wt = P.wet * (.4 + .6 * rm); shade(o, 1 - .45 * wt); o.ro = mix(.95, .3, wt);
      vor(C, u, v);
      if (hash(VID, 4, s) < P.stones * .5) { const st = ss(.06, .22, (V2 - V1) * .5) * (1 - rm); if (st > 0) { h += .06 * st; const sc = .38 + .15 * hash(VID, 5, s); mixv(o, sc, sc * .96, sc * .9, st); o.ro = mix(o.ro, .7, st); } }
      o.h = h;
    };
  });

const PQ = { oak: [.6, .42, .25], walnut: [.36, .23, .15], maple: [.74, .6, .42] };
def('parquet', { name: 'Parquet floor', g: 1, look: { depth: .015, puddle: 0, tile: 1 },
  p: [['units', 'Size (units per tile)', 4, 16, 4, 8], ['wear', 'Wear and scratches', 0, 1, .01, .3], ['gloss', 'Varnish', 0, 1, .01, .6]],
  sel: [['pattern', 'Pattern', [['herring', 'Herringbone'], ['basket', 'Basket weave']]], ['wood', 'Wood', [['oak', 'Oak'], ['walnut', 'Walnut'], ['maple', 'Maple']]]] },
  (P, s) => {
    const K = P.units | 0, wc = PQ[P.wood];
    return (u, v, o) => {
      const px = u * K, py = v * K; let ox, oy, w = 2, hh = 1;
      if (P.pattern === 'herring') { const cx = Math.floor(px), cy = Math.floor(py), c = (((cx + cy) % 4) + 4) % 4; if (c === 0) { ox = cx; oy = cy; } else if (c === 1) { ox = cx - 1; oy = cy; } else if (c === 2) { ox = cx; oy = cy; w = 1; hh = 2; } else { ox = cx; oy = cy - 1; w = 1; hh = 2; } }
      else { const bx = Math.floor(px / 2), by = Math.floor(py / 2); if ((bx + by) & 1) { ox = bx * 2; oy = by * 2 + Math.floor(py - by * 2); } else { ox = bx * 2 + Math.floor(px - bx * 2); oy = by * 2; w = 1; hh = 2; } }
      const horiz = w > hh, along = horiz ? px - ox : py - oy, across = horiz ? py - oy : px - ox, hr = hash(((ox % K) + K) % K, ((oy % K) + K) % K, s);
      const e = Math.min(px - ox, ox + w - px, py - oy, oy + hh - py);
      if (e < .02) { rgb(o, .08, .06, .04); o.h = .5; o.ro = .9; return; }
      const gr = vn(along * 3 + hr * 30, across * 24, 1024, 1024, s), rings = .5 + .5 * Math.sin((across * 5 + gr * 1.5 + hr * 20) * 7);
      const tn = .8 + .22 * rings + .12 * (hr - .5) + .08 * (gr - .5); col(o, wc, tn);
      const sc = P.wear * ss(.9, .97, vn(u * 300, v * 7, 300, 7, s + 3)) * .6 + P.wear * .3 * ss(.5, .8, fbm(u, v, 6, 3, s + 4));
      lift(o, .06 * sc); o.h = .7 + .03 * ss(.02, .05, e) + .008 * (rings - .5) - .01 * sc; o.ro = mix(.7, .15, P.gloss) + .4 * sc;
    };
  });

const PEB = [[.55, .53, .5], [.4, .4, .42], [.68, .65, .6], [.5, .42, .36], [.32, .3, .3], [.6, .5, .42]];
def('pebbles', { name: 'River pebbles', g: 1, look: { depth: .07, puddle: .25, tile: 1 },
  p: [['count', 'Pebbles across', 6, 24, 1, 12], ['gap', 'Gaps', .05, .4, .01, .15], ['wet', 'Wetness', 0, 1, .01, .3]],
  sel: [['fill', 'Between stones', [['sand', 'Sand'], ['mortar', 'Mortar'], ['dark', 'Dark gaps']]]] },
  (P, s) => {
    const n = P.count | 0, C = cells(n, s, .85), g = P.gap * .5, fH = P.fill === 'sand' ? .2 : P.fill === 'mortar' ? .32 : .05, fc = P.fill === 'sand' ? [.6, .53, .42] : P.fill === 'mortar' ? [.55, .54, .52] : [.07, .07, .07];
    return (u, v, o) => {
      vor(C, u, v);
      const e = (V2 - V1) * .5, id = VID, hr = hash(id, 1, s), dome = Math.sqrt(ss(g, g + .3, e)), m = ss(g - .005, g + .015, e);
      const pc = pick(PEB, hr), tn = .85 + .25 * fbm(u, v, 16, 3, s + id % 9), vein = hr > .7 ? ss(.025, .01, Math.abs(vn(u * n * 3 + hr * 7, v * n * 3, n * 3, n * 3, s + 3) - .5)) : 0;
      const ft = .85 + .3 * nz(u, v, 192, s + 4);
      rgb(o, mix(fc[0] * ft, pc[0] * tn, m), mix(fc[1] * ft, pc[1] * tn, m), mix(fc[2] * ft, pc[2] * tn, m)); mixv(o, .9, .88, .85, vein * m * .8);
      shade(o, 1 - .35 * P.wet); o.h = mix(fH + .03 * (ft - 1), .3 + .6 * dome + .08 * (hr - .5), m); o.ro = mix(.95, mix(.6, .12, P.wet), m);
    };
  });

def('cmu', { name: 'Concrete blocks', g: 2, look: { depth: .04, puddle: 0, tile: 1.6 },
  p: [['blocks', 'Blocks per row', 2, 6, 1, 3], ['joint', 'Mortar joint', .03, .15, .005, .06], ['stains', 'Stains', 0, 1, .01, .3]],
  sel: [['face', 'Face', [['smooth', 'Smooth'], ['split', 'Split face'], ['painted', 'Painted']]]] },
  (P, s) => {
    const C = P.blocks | 0, W = 2 * C, R = W, j = P.joint * .5, painted = P.face === 'painted';
    return (u, v, o) => {
      const px = u * W, row = Math.floor(v * R), py = v * R - row, off = row & 1, bx = Math.floor((px - off) / 2), ox = bx * 2 + off, id = ((bx % C) + C) % C, hr = hash(id, row, s);
      const e = Math.min(px - ox, ox + 2 - px, py, 1 - py) - j;
      if (e < 0) { const mt = .8 + .3 * fbm(u, v, 64, 3, s + 4); grey(o, (painted ? .7 : .64) * mt); o.b *= .95; o.h = .18 + .04 * fbm(u, v, 48, 3, s + 5); o.ro = .95; }
      else {
        const b = ss(0, .04, e), pores = nz(u, v, 384, s + 3), fb = fbm(u, v, 32, 4, s + 4); let h = .7 + .12 * Math.sqrt(b);
        if (P.face === 'split') h += .14 * (fbm(u, v, 24, 5, s + Math.floor(hr * 50)) - .5) * b;
        const pit = !painted && pores > .8 ? 1 : 0; h -= .03 * pit;
        const c = painted ? .82 + .03 * (fb - .5) : .44 + .1 * (hr - .5) + .08 * (fb - .5); rgb(o, c, c * .99, c * .97); shade(o, 1 - .3 * pit); o.ro = painted ? .6 : .92; o.h = h;
      }
      shade(o, 1 - .3 * P.stains * ss(.55, .75, vn(u * W, v * 2, W, 2, s + 9)) * (.5 + .5 * v));
    };
  });

const SLATE = [[.26, .28, .32], [.3, .3, .34], [.22, .24, .27], [.33, .31, .33], [.28, .3, .3]];
def('slate', { name: 'Slate roof', g: 2, look: { depth: .05, puddle: 0, tile: 1.4 },
  p: [['rows', 'Courses per tile', 4, 12, 1, 7], ['cols', 'Slates per course', 3, 10, 1, 5], ['mess', 'Irregularity', 0, 1, .01, .4], ['moss', 'Lichen', 0, 1, .01, .2]],
  sel: [['shape', 'Shape', [['rect', 'Rectangular'], ['fish', 'Fish scale']]]] },
  (P, s) => {
    const R = P.rows | 0, C = P.cols | 0;
    return (u, v, o) => {
      const py = v * R, row = Math.floor(py), fy0 = py - row, px = u * C - (row & 1) * .5, ci = Math.floor(px), fx = px - ci, cw = ((ci % C) + C) % C, rw = ((row % R) + R) % R;
      let edge = 1 - .06 * P.mess * hash(cw, rw, s + 2); if (P.shape === 'fish') { const q = 2 * fx - 1; edge = .62 + .38 * Math.sqrt(Math.max(0, 1 - q * q)); }
      let r = row, f = fy0, x = fx, cc = cw;
      if (fy0 > edge) { r = row + 1; const px2 = u * C - (r & 1) * .5, c2 = Math.floor(px2); x = px2 - c2; cc = ((c2 % C) + C) % C; f = (fy0 - edge) * .5; }
      const h2 = hash(cc, ((r % R) + R) % R, s), tilt = (x - .5) * (hash(cc, r, s + 3) - .5) * .1 * P.mess;
      let h = .3 + .45 * f + .04 * (h2 - .5) + tilt + .02 * (fbm(u, v, 48, 3, s + 3) - .5);
      col(o, pick(SLATE, h2), .85 + .3 * fbm(u, v, 24, 4, s + Math.floor(h2 * 40))); o.ro = .55;
      if (Math.min(x, 1 - x) / C < .003) { h -= .1; shade(o, .4); }
      const li = P.moss * (ss(.55, .7, fbm(u, v, 8, 4, s + 7)) * .7 + (nz(u, v, 96, s + 8) > .86 ? .6 : 0)); mixv(o, .62, .62, .45, Math.min(1, li)); o.ro = mix(o.ro, .9, li);
      o.h = h;
    };
  });

const STU = { white: [.84, .82, .78], cream: [.86, .78, .6], terracotta: [.72, .45, .32], grey: [.62, .62, .6] };
def('stucco', { name: 'Stucco plaster', g: 2, look: { depth: .03, puddle: 0, tile: 1.2 },
  p: [['scale', 'Texture scale', 4, 24, 1, 10], ['relief', 'Relief', 0, 1, .01, .6], ['cracks', 'Cracks', 0, 1, .01, .2], ['dirt', 'Grime', 0, 1, .01, .25]],
  sel: [['finish', 'Finish', [['knock', 'Knockdown'], ['sand', 'Sand float'], ['swirl', 'Swirl']]], ['color', 'Colour', [['white', 'White'], ['cream', 'Cream'], ['terracotta', 'Terracotta'], ['grey', 'Grey']]]] },
  (P, s) => {
    const k = P.scale | 0, cB = cells(4, s + 11, .9), cA = cells(20, s + 12, .9), SW = cells(k, s + 4, 1), base = STU[P.color];
    return (u, v, o) => {
      const f = fbm(u, v, k, 4, s), gr = nz(u, v, 256, s + 3); let h;
      if (P.finish === 'knock') h = .4 + .3 * ss(.5, .56, f) * (1 + .3 * (fbm(u, v, k * 4, 2, s + 2) - .5));
      else if (P.finish === 'sand') h = .5 + .25 * (gr - .5) + .15 * (f - .5);
      else { vor(SW, u, v); h = .5 + .2 * Math.sin(V1 * 55 + hash(VID, 1, s) * 6) * ss(0, .3, V1) * ss(.9, .5, V1) + .05 * (f - .5); }
      h = mix(.5, h, P.relief * 1.5) + .03 * (gr - .5);
      col(o, base, .92 + .15 * (h - .5) + .05 * (gr - .5));
      const ck = crackMask(cB, cA, u, v, s, P.cracks, 0); h -= .25 * ck; shade(o, 1 - .6 * ck);
      shade(o, 1 - .35 * P.dirt * ss(.5, .75, vn(u * 6, v * 2, 6, 2, s + 9)) * (.4 + .6 * v)); o.ro = .92; o.h = h;
    };
  });

def('formwork', { name: 'Board-formed concrete', g: 2, look: { depth: .03, puddle: 0, tile: 2 },
  p: [['boards', 'Boards per tile', 4, 16, 1, 10], ['ties', 'Tie holes per row', 2, 6, 1, 3], ['pits', 'Air pockets', 0, 1, .01, .4], ['stains', 'Water stains', 0, 1, .01, .3]] },
  (P, s) => {
    const nb = P.boards | 0, T = P.ties | 0;
    return (u, v, o) => {
      const py = v * nb, b = Math.floor(py), fy = py - b, hb = hash(((b % nb) + nb) % nb, 0, s), grain = vn(u * 4 + hb * 13, v * nb * 30, 4, nb * 30, s + b % 7);
      let h = .6 + .02 * (hb - .5) + .012 * (grain - .5) + .006 * Math.sin((u * 3 + grain * .5 + hb * 10) * 40);
      h += .015 * ss(.03, 0, Math.min(fy, 1 - fy)) + .015 * ss(.004, 0, Math.min(u, 1 - u));
      const c = .6 + .11 * (hb - .5) + .06 * (grain - .5); rgb(o, c, c * .99, c * .96); shade(o, 1 - .25 * ss(.06, 0, Math.min(fy, 1 - fy))); o.ro = .9;
      const fu = (u * T) % 1 - .5, fv = (v * 2) % 1 - .5, d = Math.hypot(fu / T, fv / 2);
      if (d < .02) { const hole = ss(.018, .007, d); h -= .35 * hole; shade(o, 1 - .7 * hole); if (d > .015) h += .01; }
      const pit = nz(u, v, 192, s + 5) > 1 - .12 * P.pits ? 1 : 0; h -= .04 * pit; shade(o, 1 - .4 * pit);
      shade(o, 1 - .3 * P.stains * Math.max(ss(.5, .75, vn(u * 12, v * 2, 12, 2, s + 9)), ss(.025, 0, Math.abs(fu / T)) * (fv > 0 ? ss(.5, 0, fv) : 0)));
      o.h = h;
    };
  });

def('logs', { name: 'Log cabin wall', g: 2, look: { depth: .1, puddle: 0, tile: 2 },
  p: [['logs', 'Logs per tile', 3, 10, 1, 5], ['weather', 'Weathering', 0, 1, .01, .4], ['checks', 'Cracks along logs', 0, 1, .01, .4]],
  sel: [['chink', 'Gaps', [['chinking', 'White chinking'], ['tight', 'Tight fit']]]] },
  (P, s) => {
    const R = P.logs | 0, ck = P.chink === 'chinking', wt = P.weather * .8;
    return (u, v, o) => {
      const py = v * R, r = Math.floor(py), rw = ((r % R) + R) % R, fy = py - r, hr = hash(rw, 0, s), wob = .04 * (vn(u * 3, rw, 3, 1024, s) - .5);
      const q = (fy - .5 + wob) * 2 / (ck ? .86 : .98), prof = Math.sqrt(Math.max(0, 1 - q * q));
      if (prof < .05) { if (ck) { grey(o, .8 * (.9 + .1 * fbm(u, v, 32, 3, s + 2))); o.b *= .92; o.h = .32; o.ro = .9; } else { rgb(o, .06, .04, .03); o.h = .08; o.ro = .95; } return; }
      const grain = vn(u * 3 + hr * 9, fy * 40, 3, 1024, s + rw), rings = .5 + .5 * Math.sin((fy * 8 + grain * 2) * 6);
      const cy = .3 + .4 * hash(rw, 2, s), dd = Math.abs(fy - cy - .02 * (vn(u * 6, rw, 6, 1024, s + 4) - .5)), ckm = P.checks * ss(.012, .003, dd) * ss(.4, .6, vn(u * 4, rw, 4, 1024, s + 5));
      const tn = .8 + .2 * rings + .15 * (grain - .5) + .1 * (hr - .5); rgb(o, mix(.5, .5, wt) * tn, mix(.34, .48, wt) * tn, mix(.2, .44, wt) * tn); shade(o, (1 - .7 * ckm) * (.75 + .25 * prof));
      o.h = .3 + .6 * prof + .015 * (rings - .5) - .08 * ckm; o.ro = .82 + .1 * P.weather;
    };
  });

const RIV = { naval: [.42, .45, .48], green: [.24, .32, .26], black: [.12, .12, .13], bare: [.5, .48, .46] };
def('rivets', { name: 'Riveted steel', g: 3, look: { depth: .03, puddle: 0, tile: 1.4 },
  p: [['plates', 'Plates per tile', 1, 4, 1, 2], ['rivets', 'Rivets per edge', 4, 16, 1, 10], ['rust', 'Rust', 0, 1, .01, .4]],
  sel: [['paint', 'Paint', [['naval', 'Naval grey'], ['green', 'Green'], ['black', 'Black'], ['bare', 'Bare steel']]]] },
  (P, s) => {
    const n = P.plates | 0, rv = P.rivets | 0, base = RIV[P.paint], bare = P.paint === 'bare', ins = .05;
    return (u, v, o) => {
      const px = u * n, py = v * n, ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy, hr = hash(ix, iy, s);
      let h = .5 + .06 * fx + .04 * fy + .02 * (hr - .5) + .01 * (fbm(u, v, 16, 3, s) - .5);
      if (Math.min(fx, 1 - fx, fy, 1 - fy) / n < .002) h -= .06;
      const ty = ((fy * rv) % 1 - .5) / rv, tx = ((fx * rv) % 1 - .5) / rv;
      const rd = Math.min(Math.hypot(fx - ins, ty), Math.hypot(1 - ins - fx, ty), Math.hypot(tx, fy - ins), Math.hypot(tx, 1 - ins - fy));
      col(o, base, .9 + .15 * fbm(u, v, 24, 3, s + 3)); o.ro = bare ? .35 : .5;
      if (rd < .02) { h += .06 * Math.sqrt(1 - (rd / .02) ** 2); lift(o, .05); }
      const rs = Math.min(1, P.rust * (ss(.06, .02, rd) * .8 + ss(.75, .9, vn(u * n * rv, v * 3, n * rv, 3, s + 6)) * ss(.1, .4, fy) * .7 + ss(.65 - .3 * P.rust, .72 - .3 * P.rust, fbm(u, v, 4, 5, s + 5))));
      if (rs > 0) { const rn = .6 + .8 * fbm(u, v, 64, 3, s + 8); mixv(o, .4 * rn, .2 * rn, .1 * rn, rs); o.ro += (.9 - o.ro) * rs; h += .008 * rs * (rn - 1); }
      o.h = h;
    };
  });

const ICE = { blue: [.18, .32, .42], clear: [.06, .1, .13], white: [.55, .62, .68] };
def('ice', { name: 'Cracked ice', g: 8, look: { depth: .03, puddle: 0, tile: 1.6 },
  p: [['cracks', 'Cracks', 0, 1, .01, .6], ['snow', 'Snow dusting', 0, 1, .01, .35], ['bubbles', 'Bubbles', 0, 1, .01, .4]],
  sel: [['tint', 'Ice', [['blue', 'Lake blue'], ['clear', 'Clear dark'], ['white', 'Milky']]]] },
  (P, s) => {
    const C1 = cells(5, s + 3, .9), C2 = cells(14, s + 4, .9), C3 = cells(40, s + 6, 1), base = ICE[P.tint];
    return (u, v, o) => {
      const d = fbm(u, v, 4, 4, s); col(o, base, .8 + .3 * d); o.ro = .06; let h = .6 + .02 * (d - .5);
      vor(C1, u, v); let ck = ss(.02, .004, V2 - V1 + (fbm(u, v, 24, 3, s + 1) - .5) * .03);
      vor(C2, u, v); ck = Math.max(ck, .7 * ss(.012, .003, V2 - V1) * ss(.4, .6, fbm(u, v, 6, 3, s + 2))); ck *= P.cracks;
      mixv(o, .85, .9, .95, ck * .85); h -= .05 * ck; o.ro += .3 * ck;
      vor(C3, u, v); if (hash(VID, 1, s) < P.bubbles * .4) mixv(o, .8, .86, .9, ss(.12, .05, V1) * .6);
      const sn = P.snow * ss(.55, .7, fbm(u, v, 6, 5, s + 8) + (nz(u, v, 64, s + 9) - .5) * .15);
      if (sn > 0) { mixv(o, .9, .92, .95, sn); h += .08 * sn; o.ro = mix(o.ro, .8, sn); }
      o.h = h;
    };
  });


/* =====================================================================
   Natural ground: dirt, grass, sand, snow, ice, swamp, forest floor
   ===================================================================== */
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
function scatter(C, u, v, s, o, amt, sz, lf = .08) { vor(C, u, v); if (hash(VID, 4, s) >= amt) return 0; const st = ss(.04, sz, (V2 - V1) * .5); if (st > 0) { o.h += lf * st; const sc = .35 + .25 * hash(VID, 5, s); mixv(o, sc * 1.02, sc, sc * .94, st); o.ro = mix(o.ro, .75, st); } return st; }
/* angular rocks that sit on top of whatever is below */
function rocks(C, u, v, s, o, amt, base) {
  vor(C, u, v); if (hash(VID, 4, s) >= amt) return 0;
  const st = Math.pow(ss(.02, .25, (V2 - V1) * .5), .35); if (st <= 0) return 0;
  const hr = hash(VID, 5, s), rh = base + .35 * st + .1 * (hr - .5) + .03 * (fbm(u, v, 48, 3, s + 9) - .5);
  if (rh <= o.h) return 0; o.h = rh; const t = .32 + .25 * hr; rgb(o, t * 1.02, t, t * .95); shade(o, .85 + .3 * fbm(u, v, 32, 3, s + VID % 11)); o.ro = .85; return st;
}
/* trail of left/right prints walking down the tile (K even) */
let PT = 0;
function prints(u, v, K, s, sc, cx0 = .5) {
  let best = 0; PT = 0;
  for (let k = 0; k < K; k++) {
    const side = (k & 1) ? 1 : -1, cy = (k + .5) / K, cx = cx0 + side * .035 * sc + .015 * Math.sin(k * 1.7 + s), an = .1 * side, ca = Math.cos(an), sa = Math.sin(an);
    const dx = u - cx; let dy = v - cy; dy -= Math.round(dy);
    const x = (dx * ca - dy * sa) / sc, y = (dx * sa + dy * ca) / sc;
    const m = Math.max(ss(1.1, .75, (x / .022) ** 2 + ((y + .014) / .034) ** 2), ss(1.1, .75, (x / .018) ** 2 + ((y - .034) / .018) ** 2));
    if (m > best) { best = m; PT = ss(.2, .6, Math.abs(Math.sin(y * 420))); }
  }
  return best;
}
/* leaf: rotated pointed ellipse inside a Voronoi cell */
let LV = 0, LID = 0;
function leaf(C, u, v, s, size, dens) {
  vor(C, u, v); LID = VID; LV = 0; if (hash(VID, 6, s) >= dens) return 0;
  const n = C.n, dx = u * n - VCX, dy = v * n - VCY, an = hash(VID, 3, s) * 6.283, c = Math.cos(an), sn = Math.sin(an), x = (dx * c + dy * sn) / size, y = (-dx * sn + dy * c) / size, w = .4 * (1 - x * x) * (1 + .3 * x);
  if (Math.abs(x) >= 1 || Math.abs(y) >= w) return 0;
  LV = ss(.035, 0, Math.abs(y)); return ss(0, .06, w - Math.abs(y));
}
/* stick: a rotated thin segment in a cell (needles, reeds, chips) */
let NID = 0, NX = 0;
function stick(C, u, v, s, len, wid) {
  vor(C, u, v); const n = C.n, dx = u * n - VCX, dy = v * n - VCY, an = hash(VID, 3, s) * 3.1416, c = Math.cos(an), sn = Math.sin(an), x = dx * c + dy * sn, y = -dx * sn + dy * c;
  NID = VID; NX = x / len; return ss(wid, wid * .4, Math.abs(y)) * ss(len, len * .85, Math.abs(x));
}
function water(o, u, v, s) { const d = fbm(u, v, 6, 4, s + 20); rgb(o, .06 + .04 * d, .08 + .05 * d, .05 + .02 * d); o.h = .08 + .04 * d; o.ro = .1; }

/* ---------------- Dirt ---------------- */
def('footpath', { name: 'Footpath', g: 4, look: { depth: .04, puddle: .15, tile: 1.4 },
  p: [['pebbles', 'Pebbles', 0, 1, .01, .4], ['packed', 'Packed centre', 0, 1, .01, .6], ['prints', 'Footprints', 0, 1, .01, .4]] },
  (P, s) => { const C = cells(40, s + 5, .9), C2 = cells(14, s + 6, .9);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.tan);
      const pk = P.packed * ss(.28, .18, Math.abs(u - .5) + (fbm(u, v, 8, 3, s + 3) - .5) * .08); o.h = mix(o.h, .48, pk * .7); lift(o, .05 * pk); o.ro -= .1 * pk;
      const pm = prints(u, v, 8, s, 1) * P.prints; o.h -= .04 * pm * (1 - .3 * PT); shade(o, 1 - .15 * pm);
      scatter(C, u, v, s, o, P.pebbles * .6, .22, .06); scatter(C2, u, v, s + 3, o, P.pebbles * .25 * (1 - pk), .3, .12);
    }; });

def('ploughed', { name: 'Ploughed field', g: 4, look: { depth: .08, puddle: .2, tile: 2 },
  p: [['rows', 'Furrows per tile', 4, 20, 1, 10], ['clods', 'Clods', 0, 1, .01, .6], ['moist', 'Moisture', 0, 1, .01, .4]] },
  (P, s) => { const k = P.rows | 0, C = cells(k * 4, s + 5, .9);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.dark);
      const ph = u * k + (fbm(u, v, 2, 3, s + 7) - .5) * .6, prof = .5 + .5 * Math.cos(2 * Math.PI * ph);
      o.h = .3 + .38 * prof + .3 * (o.h - .45);
      vor(C, u, v); const cl = ss(.05, .3, (V2 - V1) * .5) * ss(.3, .8, prof) * P.clods * (hash(VID, 2, s) < .7 ? 1 : 0); o.h += .1 * cl; lift(o, .04 * cl);
      const wt = P.moist * (1 - prof); shade(o, 1 - .35 * wt); o.ro = mix(.95, .5, wt);
    }; });

def('rocky', { name: 'Rocky soil', g: 4, look: { depth: .07, puddle: .1, tile: 1.5 },
  p: [['rocks', 'Rocks', 0, 1, .01, .6], ['size', 'Rock size', .5, 2, .01, 1]] },
  (P, s) => { const C1 = cells(Math.max(3, Math.round(8 / P.size)), s + 5, .9), C2 = cells(Math.max(6, Math.round(20 / P.size)), s + 6, .9), C3 = cells(60, s + 7, 1);
    return (u, v, o) => { soil(o, u, v, s, SOILC.grey); rocks(C1, u, v, s, o, P.rocks * .7, .45); rocks(C2, u, v, s + 1, o, P.rocks * .8, .42); scatter(C3, u, v, s + 2, o, P.rocks * .5, .2, .05); }; });

def('clay', { name: 'Red clay', g: 4, look: { depth: .05, puddle: .3, tile: 1.6 },
  p: [['puddles', 'Puddle hollows', 0, 1, .01, .5], ['cracks', 'Drying cracks', 0, 1, .01, .4], ['tracks', 'Tyre tracks', 0, 1, .01, .3]] },
  (P, s) => { const C = cells(10, s + 5, .95);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.red); const b = fbm(u, v, 3, 4, s + 3); o.h -= .35 * P.puddles * ss(.45, .3, b);
      const dry = ss(.4, .6, b); vor(C, u, v); const ck = P.cracks * dry * ss(.03, .008, (V2 - V1) * .5 + (fbm(u, v, 24, 3, s + 4) - .5) * .03); o.h -= .1 * ck; shade(o, 1 - .5 * ck);
      for (let q = 0; q < 2; q++) { const dx = u - (q ? .65 : .35), m = Math.exp(-((dx / .03) ** 2)) * P.tracks, f = (v * 40 + Math.abs(dx) * 10) % 1; o.h -= .12 * m - .02 * m * ss(.3, .15, Math.abs(f - .5)); }
      shade(o, 1 - .3 * (1 - dry)); o.ro = mix(.95, .4, 1 - dry);
    }; });

def('trampled', { name: 'Trampled mud', g: 4, look: { depth: .06, puddle: .3, tile: 1.4 },
  p: [['prints', 'Boot prints', 0, 1, .01, .7], ['wet', 'Wetness', 0, 1, .01, .6]] },
  (P, s) => (u, v, o) => {
    soil(o, u, v, s, SOILC.brown); shade(o, .75); let pm = 0, pt = 0;
    for (let t = 0; t < 3; t++) { const m = prints(u, v, 6 + 2 * t, s + t * 31, .9 + .15 * t, .2 + .3 * t + .04 * Math.sin(2 * Math.PI * v + t)); if (m > pm) { pm = m; pt = PT; } }
    pm *= P.prints; o.h += -.12 * pm + .03 * pm * pt; shade(o, 1 - .35 * P.wet * (.5 + .5 * pm)); o.ro = mix(.95, .25, P.wet * (.4 + .6 * pm));
  });

/* ---------------- Grass ---------------- */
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

def('savanna', { name: 'Dry grassland', g: 5, look: { depth: .05, puddle: 0, tile: 1.4 },
  p: [['cover', 'Grass cover', 0, 1, .01, .7], ['pebbles', 'Pebbles', 0, 1, .01, .3]] },
  (P, s) => { const L = [cells(10, s + 1, 1), cells(15, s + 2, 1)], C = cells(40, s + 6, .9), cg = [.55, .48, .25], ct = [.82, .74, .47];
    return (u, v, o) => { soil(o, u, v, s, SOILC.tan); scatter(C, u, v, s, o, P.pebbles * .5, .2, .05); grassOver(o, u, v, s, L, P.cover * ss(.3, .55, fbm(u, v, 5, 4, s + 4) + .1), cg, ct, 6); }; });

def('patchy', { name: 'Patchy grass', g: 5, look: { depth: .045, puddle: .12, tile: 1.4 },
  p: [['grass', 'Grass amount', 0, 1, .01, .6], ['path', 'Worn path', 0, 1, .01, .5]] },
  (P, s) => { const L = [cells(14, s + 1, 1), cells(21, s + 2, 1)], cg = [.22, .4, .13], ct = [.52, .6, .26];
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.brown); const pw = P.path * ss(.2, .08, Math.abs(u - .5) + (fbm(u, v, 6, 3, s + 5) - .5) * .1); o.h = mix(o.h, .44, pw * .6); lift(o, .03 * pw);
      grassOver(o, u, v, s, L, ss(.62 - .3 * P.grass, .78 - .3 * P.grass, fbm(u, v, 4, 5, s + 4)) * (1 - pw), cg, ct);
    }; });

def('grassrocks', { name: 'Grass with rocks', g: 5, look: { depth: .07, puddle: 0, tile: 1.6 },
  p: [['rocks', 'Rocks', 0, 1, .01, .5], ['size', 'Rock size', .5, 2, .01, 1], ['moss', 'Moss on rocks', 0, 1, .01, .4]] },
  (P, s) => { const L = [cells(16, s + 1, 1), cells(24, s + 2, 1)], R = cells(Math.max(3, Math.round(7 / P.size)), s + 8, .9), cg = [.2, .4, .12], ct = [.5, .62, .25];
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.brown); grassOver(o, u, v, s, L, .9, cg, ct);
      const st = rocks(R, u, v, s, o, P.rocks * .8, .55); if (st > 0) mixc(o, MOSS, P.moss * ss(.5, .2, st) * ss(.4, .6, fbm(u, v, 16, 3, s + 9)));
    }; });

/* ---------------- Sand ---------------- */
const SANDT = { beach: [.76, .66, .5], desert: [.8, .58, .36], white: [.88, .85, .78], dark: [.42, .38, .33] };
function sandBase(o, u, v, s, c) { const gn = nz(u, v, 256, s + 4), d = fbm(u, v, 6, 4, s + 3), m = fbm(u, v, 2, 4, s + 9), gl = (c[0] + c[1] + c[2]) / 3; rgb(o, mix(c[0], gl, .25), mix(c[1], gl, .25), mix(c[2], gl, .25)); shade(o, .86 + .14 * (m - .5) * 2 + .08 * (d - .5) + .12 * (gn - .5)); if (gn > .94) lift(o, .04); else if (gn < .05) shade(o, .85); o.h = .45 + .1 * (d - .5) + .012 * (gn - .5); o.ro = .95; return d; }
const SHELL = [[.92, .88, .82], [.9, .72, .66], [.75, .7, .62]];
def('wetbeach', { name: 'Wet beach', g: 6, look: { depth: .035, puddle: .15, tile: 1.6 },
  p: [['wet', 'Wetness', 0, 1, .01, .6], ['shells', 'Shells', 0, 1, .01, .35], ['rills', 'Backwash rills', 0, 1, .01, .5]] },
  (P, s) => { const C = cells(36, s + 7, .9);
    return (u, v, o) => {
      sandBase(o, u, v, s, SANDT.beach); const wt = P.wet * ss(.3, .7, fbm(u, v, 2, 3, s + 5));
      const r = ridged(u, v, 8, 4, s + 6), rl = ss(.9, .97, r) * P.rills * (.3 + .7 * wt); o.h -= .06 * rl;
      for (let k = 0; k < 3; k++) { let dy = v - (k + .3) / 3 - .03 * Math.sin(2 * Math.PI * u * 2 + k); dy -= Math.round(dy); const ln = ss(.008, .002, Math.abs(dy)) * ss(.4, .6, nz(u, v, 128, s + k)); shade(o, 1 - .5 * ln); o.h += .01 * ln; }
      shade(o, 1 - .35 * wt); o.ro = mix(.95, .2, wt);
      vor(C, u, v); if (hash(VID, 4, s) < P.shells * .4) { const m = ss(.08, .2, (V2 - V1) * .5); if (m > 0) { mixc(o, pick(SHELL, hash(VID, 5, s)), m); o.h += .05 * m * (.6 + .4 * Math.abs(Math.sin((u * 36 - VCX) * 60))); o.ro = mix(o.ro, .5, m); } }
    }; });

def('dunes', { name: 'Desert dunes', g: 6, look: { depth: .08, puddle: 0, tile: 3 },
  p: [['dune', 'Dune height', 0, 1, .01, .7], ['ripples', 'Wind ripples', 0, 1, .01, .6]] },
  (P, s) => (u, v, o) => {
    sandBase(o, u, v, s, SANDT.desert);
    const ph = v * 2 + .35 * (fbm(u, v, 2, 3, s) - .5), f = ph - Math.floor(ph), big = f < .78 ? ss(0, .78, f) : ss(1, .78, f);
    const rp = v * 36 + 3 * (fbm(u, v, 4, 3, s + 1) - .5), fr = rp - Math.floor(rp), rip = (fr < .7 ? fr / .7 : (1 - fr) / .3) * (f < .78 ? 1 : .2);
    o.h = .2 + .6 * P.dune * big + .05 * P.ripples * rip + .02 * (o.h - .45); shade(o, .85 + .2 * big - .06 * P.ripples * (1 - rip));
  });

def('sandprints', { name: 'Footprints in sand', g: 6, look: { depth: .05, puddle: 0, tile: 1.4 },
  p: [['trails', 'Trails', 1, 3, 1, 2], ['wind', 'Wind softening', 0, 1, .01, .3]] },
  (P, s) => { const T = P.trails | 0;
    return (u, v, o) => {
      sandBase(o, u, v, s, SANDT.beach); let pm = 0, rim = 0;
      for (let t = 0; t < T; t++) { const cx = (t + .5) / T + .05 * Math.sin(2 * Math.PI * v + t), m = prints(u, v, 8, s + t * 13, 1, cx), pt = PT, mo = prints(u, v, 8, s + t * 13, 1.35, cx); if (m > pm) pm = m * (1 - .4 * P.wind * pt); rim = Math.max(rim, mo - m); }
      o.h += -.14 * pm * (1 - .5 * P.wind) + .04 * rim * (1 - P.wind); shade(o, 1 - .12 * pm);
    }; });

def('seaweed', { name: 'Seaweed shore', g: 6, look: { depth: .045, puddle: .12, tile: 1.4 },
  p: [['weed', 'Seaweed', 0, 1, .01, .5], ['pebbles', 'Pebbles', 0, 1, .01, .4]] },
  (P, s) => { const C = cells(30, s + 7, .9);
    return (u, v, o) => {
      sandBase(o, u, v, s, SANDT.dark); scatter(C, u, v, s, o, P.pebbles * .5, .25, .07);
      const sw = ss(.93, .985, ridged(u, v, 5, 4, s + 7)) * ss(.55 - .3 * P.weed, .7 - .3 * P.weed, fbm(u, v, 3, 4, s + 8));
      if (sw > 0) { const t = .7 + .5 * nz(u, v, 128, s + 9); mixv(o, .16 * t, .2 * t, .08 * t, sw); o.h += .05 * sw; o.ro = mix(o.ro, .2, sw); }
      shade(o, 1 - .2 * ss(.3, .7, fbm(u, v, 3, 3, s + 5)));
    }; });

def('desertpave', { name: 'Desert pavement', g: 6, look: { depth: .04, puddle: 0, tile: 1 },
  p: [['density', 'Stone density', 0, 1, .01, .7], ['varnish', 'Desert varnish', 0, 1, .01, .6]] },
  (P, s) => { const C = cells(22, s + 5, .9);
    return (u, v, o) => {
      sandBase(o, u, v, s, SANDT.desert); vor(C, u, v); if (hash(VID, 4, s) >= P.density) return;
      const st = Math.pow(ss(.03, .18, (V2 - V1) * .5), .25); if (st <= 0) return;
      const hr = hash(VID, 5, s), t = mix(.55, .2, P.varnish * (.6 + .4 * hr)); mixv(o, t * 1.15, t * .85, t * .65, st); o.h += .06 * st; o.ro = mix(o.ro, .45 - .2 * P.varnish, st);
    }; });

/* ---------------- Snow ---------------- */
function snowBase(o, u, v, s, amp) { const d = fbm(u, v, 4, 5, s), f = fbm(u, v, 32, 3, s + 1), sp = nz(u, v, 256, s + 2), t = .9 + .05 * (f - .5); rgb(o, .85 * t, .9 * t, .95 * t); o.h = .55 + .2 * amp * (d - .5) + .025 * (f - .5); mixv(o, .7, .79, .9, ss(.55, .3, o.h) * .5); o.ro = .7; return sp; }
def('powder', { name: 'Fresh powder', g: 7, look: { depth: .05, puddle: 0, tile: 2 },
  p: [['drift', 'Drifts', 0, 1, .01, .6], ['sparkle', 'Sparkle', 0, 1, .01, .5]] },
  (P, s) => (u, v, o) => { const sp = snowBase(o, u, v, s, 1 + 2 * P.drift); if (sp > 1 - .08 * P.sparkle) { lift(o, .08); o.ro = .1; } });

def('snowprints', { name: 'Footprints in snow', g: 7, look: { depth: .08, puddle: 0, tile: 1.4 },
  p: [['trails', 'Trails', 1, 3, 1, 2], ['depth', 'Print depth', 0, 1, .01, .7]] },
  (P, s) => { const T = P.trails | 0;
    return (u, v, o) => {
      snowBase(o, u, v, s, 1); let pm = 0, rim = 0;
      for (let t = 0; t < T; t++) { const cx = (t + .5) / T + .04 * Math.sin(2 * Math.PI * v * 2 + t * 2), m = prints(u, v, 8, s + t * 17, 1.1, cx), mo = prints(u, v, 8, s + t * 17, 1.45, cx); pm = Math.max(pm, m); rim = Math.max(rim, mo - m); }
      const cr = nz(u, v, 192, s + 5); o.h += -.35 * P.depth * pm + .06 * rim * (.6 + .8 * cr); mixv(o, .62, .68, .78, pm * .7); o.ro = mix(o.ro, .45, pm);
    }; });

def('sastrugi', { name: 'Wind-carved snow', g: 7, look: { depth: .08, puddle: 0, tile: 2 },
  p: [['ridges', 'Ridges per tile', 8, 40, 1, 20], ['strength', 'Ridge strength', 0, 1, .01, .7]] },
  (P, s) => { const k = P.ridges | 0;
    return (u, v, o) => {
      snowBase(o, u, v, s, 1); const n = vn(u * 4 + 1.5 * fbm(u, v, 3, 3, s + 3), v * k, 4, k, s + 4), r = Math.pow(1 - Math.abs(2 * n - 1), 3);
      o.h += .35 * P.strength * (r - .3); shade(o, .94 + .06 * r);
    }; });

def('melting', { name: 'Melting snow', g: 7, look: { depth: .05, puddle: .2, tile: 1.6 },
  p: [['melt', 'Melt', 0, 1, .01, .5], ['wet', 'Slush', 0, 1, .01, .5]] },
  (P, s) => { const L = [cells(14, s + 1, 1)], cg = [.4, .36, .2], ct = [.6, .55, .35];
    return (u, v, o) => {
      const m = .35 + .4 * P.melt, n = fbm(u, v, 4, 5, s + 3) + .1 * (nz(u, v, 64, s + 4) - .5), cov = ss(m - .04, m + .04, n);
      soil(o, u, v, s, SOILC.brown); shade(o, .8); o.ro = .4; grassOver(o, u, v, s, L, .7, cg, ct); const gh = o.h, gr = o.r, gg = o.g, gb = o.b, gro = o.ro;
      snowBase(o, u, v, s, 1); o.h = mix(gh * .8, o.h + .05, cov); rgb(o, mix(gr, o.r, cov), mix(gg, o.g, cov), mix(gb, o.b, cov)); o.ro = mix(gro, .7, cov);
      const edge = ss(0, .5, cov) * ss(1, .5, cov) * P.wet; mixv(o, .55, .58, .6, edge * .8); o.ro = mix(o.ro, .15, edge);
    }; });

def('skitracks', { name: 'Ski tracks', g: 7, look: { depth: .04, puddle: 0, tile: 1.6 },
  p: [['tracks', 'Tracks', 1, 4, 1, 2], ['poles', 'Pole holes', 0, 1, .01, .7]] },
  (P, s) => { const T = P.tracks | 0;
    return (u, v, o) => {
      snowBase(o, u, v, s, .6); let g = 0, ph = 0;
      for (let t = 0; t < T; t++) {
        const c = (t + .5) / T + .06 / T * Math.sin(2 * Math.PI * v * (t + 1) + t);
        for (let q = -1; q <= 1; q += 2) g = Math.max(g, ss(.008, .004, Math.abs(u - c - q * .013)));
        for (let q = -1; q <= 1; q += 2) { let dy = (v * 8 + (q > 0 ? .5 : 0) + t * .3) % 1 - .5; ph = Math.max(ph, ss(.007, .003, Math.hypot(u - c - q * .045, dy / 8))); }
      }
      o.h -= .12 * g + .25 * ph * P.poles; mixv(o, .7, .76, .86, g * .6 + ph * P.poles * .5); o.ro = mix(o.ro, .3, g);
    }; });

/* ---------------- Ice ---------------- */
function iceBase(o, u, v, s, c) { const d = fbm(u, v, 4, 4, s); col(o, c, .8 + .3 * d); o.ro = .05; o.h = .6 + .015 * (d - .5); return d; }
const GLA = [.25, .5, .65], FROSTB = [.1, .13, .16], RINK = [.84, .88, .92], AUT = [[.55, .36, .17], [.62, .47, .22], [.44, .29, .15], [.52, .44, .22], [.4, .33, .2]], ICE_DARK = [.08, .1, .12];
def('frozenleaves', { name: 'Frozen leaves', g: 8, look: { depth: .02, puddle: 0, tile: 1 },
  p: [['leaves', 'Leaves', 0, 1, .01, .6], ['frost', 'Frost', 0, 1, .01, .3]] },
  (P, s) => { const L1 = cells(6, s + 1, .9), L2 = cells(9, s + 2, .9), B = cells(40, s + 6, 1);
    return (u, v, o) => {
      iceBase(o, u, v, s, ICE_DARK);
      let m = leaf(L2, u, v, s + 2, .6, P.leaves), id = LID, vv = LV; const m1 = leaf(L1, u, v, s + 1, .55, P.leaves * .8); if (m1 > 0) { m = m1; id = LID; vv = LV; }
      if (m > 0) { const c = pick(AUT, hash(id, 5, s)); mixv(o, c[0] * .5, c[1] * .55, c[2] * .65, m * .9); lift(o, .05 * vv * m); }
      vor(B, u, v); if (hash(VID, 1, s) < .3) mixv(o, .7, .76, .8, ss(.12, .05, V1) * .5);
      const fr = P.frost * ss(.55, .7, fbm(u, v, 6, 5, s + 8)); mixv(o, .85, .88, .92, fr * .8); o.ro = mix(o.ro, .7, fr); o.h += .03 * fr * nz(u, v, 192, s + 9);
    }; });

def('glacier', { name: 'Glacier ice', g: 8, look: { depth: .07, puddle: 0, tile: 2 },
  p: [['crevasses', 'Crevasses', 0, 1, .01, .3], ['dirt', 'Dirt bands', 0, 1, .01, .5]] },
  (P, s) => { const C = cells(5, s + 3, .9);
    return (u, v, o) => {
      const d = iceBase(o, u, v, s, GLA); o.ro = .35; o.h = .6 + .1 * (fbm(u, v, 8, 4, s + 1) - .5);
      const band = P.dirt * ss(.65, .9, Math.abs(Math.sin(2 * Math.PI * (v * 5 + .4 * fbm(u, v, 2, 3, s + 4))))) * (.5 + .5 * nz(u, v, 64, s + 5)); mixv(o, .3, .29, .27, band * .8);
      vor(C, u, v, 3); const cv = P.crevasses * (hash(VID, 2, s) < .6 ? 1 : .2) * ss(.05, .012, (V2 - V1) * .5 + (fbm(u, v, 16, 3, s + 6) - .5) * .04); o.h -= .5 * cv; mixv(o, .05, .2, .35, cv); lift(o, .05 * (1 - cv) * d);
    }; });

def('hoarfrost', { name: 'Hoarfrost', g: 8, look: { depth: .03, puddle: 0, tile: .8 },
  p: [['cover', 'Coverage', 0, 1, .01, .6], ['size', 'Crystal size', 4, 24, 1, 10]] },
  (P, s) => { const k = P.size | 0;
    return (u, v, o) => {
      iceBase(o, u, v, s, FROSTB); const cov = ss(.55 - .4 * P.cover, .7 - .4 * P.cover, fbm(u, v, 3, 4, s + 3));
      const f = Math.max(ss(.88, .97, ridged(u, v, k, 3, s + 4)), .8 * ss(.9, .98, ridged(u, v, k * 2, 3, s + 5)), .6 * ss(.92, .99, ridged(u, v, k * 4, 2, s + 6))) * cov;
      mixv(o, .88, .92, .96, f); o.h += .2 * f; o.ro = mix(o.ro, .6, f);
    }; });

def('blackice', { name: 'Black ice road', g: 8, look: { depth: .03, puddle: 0, tile: 1.6 },
  p: [['cover', 'Ice cover', 0, 1, .01, .6], ['rime', 'White rime', 0, 1, .01, .4]] },
  (P, s) => (u, v, o) => {
    asphalt(u, v, s, o); const m = P.cover * ss(.4, .55, fbm(u, v, 4, 4, s + 3) + (P.cover - .5) * .3);
    o.h = mix(o.h, .74 + .005 * fbm(u, v, 32, 2, s + 4), m * .85); shade(o, 1 - .25 * m); o.ro = mix(o.ro, .04, m);
    const e = P.rime * ss(0, .3, m) * ss(.6, .3, m) * ss(.4, .7, nz(u, v, 128, s + 5)); mixv(o, .8, .84, .88, e); o.ro = mix(o.ro, .7, e);
  });

def('rink', { name: 'Ice rink', g: 8, look: { depth: .01, puddle: 0, tile: 2 },
  p: [['scratches', 'Skate scratches', 0, 1, .01, .6]], sel: [['marks', 'Rink lines', [['yes', 'Yes'], ['no', 'No']]]] },
  (P, s) => (u, v, o) => {
    const d = iceBase(o, u, v, s, RINK); o.ro = .08;
    if (P.marks === 'yes') { const rl = ss(.012, .008, Math.abs(v - .5)), bl = Math.max(ss(.015, .011, Math.abs(v - .2)), ss(.015, .011, Math.abs(v - .8))); mixv(o, .75, .12, .12, rl * .85); mixv(o, .12, .25, .65, bl * .85); }
    const sc = Math.max(ss(.92, .99, vn(u * 3 + d, v * 260, 3, 260, s + 4)), ss(.93, .99, vn(u * 220, v * 3 + d, 220, 3, s + 5)), ss(.95, .995, vn((u + v) * 4, (u - v) * 150, 4, 150, s + 6))) * P.scratches * ss(.3, .6, fbm(u, v, 3, 3, s + 7));
    mixv(o, .95, .96, .97, sc * .8); o.h -= .015 * sc; o.ro = mix(o.ro, .45, sc);
  });

/* ---------------- Swamp ---------------- */
def('lilypads', { name: 'Lily pads', g: 9, look: { depth: .03, puddle: .3, tile: 1.6 },
  p: [['pads', 'Pads', 0, 1, .01, .6], ['flowers', 'Flowers', 0, 1, .01, .3]] },
  (P, s) => { const C = cells(7, s + 3, .85);
    return (u, v, o) => {
      water(o, u, v, s); vor(C, u, v);
      const n = C.n, dx = u * n - VCX, dy = v * n - VCY, r = Math.hypot(dx, dy), hr = hash(VID, 2, s), R = .32 * (.7 + .5 * hr);
      if (hash(VID, 1, s) < P.pads && r < R) {
        let da = Math.atan2(dy, dx) - hash(VID, 3, s) * 6.283; da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > .12 * (1 - r / R * .3)) {
          const edge = ss(R, R * .9, r), vein = ss(.04, 0, Math.abs(Math.sin(Math.atan2(dy, dx) * 9))) * ss(.2, .6, r / R);
          rgb(o, .2, .38, .12); shade(o, .85 + .3 * fbm(u, v, 24, 3, s + 4)); lift(o, .04 * vein); mixv(o, .45, .42, .15, (1 - edge) * .6 + .3 * ss(.55, .75, fbm(u, v, 8, 3, s + VID % 9)));
          o.h = .4 + .02 * (r / R); o.ro = .35;
          if (hash(VID, 4, s) < P.flowers * .5 && r < R * .3) { const pet = ss(.4, .8, Math.abs(Math.cos(Math.atan2(dy, dx) * 4))) * ss(R * .3, R * .1, r); mixv(o, .95, .7, .8, Math.max(pet, ss(R * .08, R * .03, r))); if (r < R * .05) rgb(o, .95, .8, .2); o.h += .06 * ss(R * .3, 0, r); o.ro = .6; }
        }
      }
    }; });

def('duckweed', { name: 'Duckweed pond', g: 9, look: { depth: .02, puddle: .3, tile: 1.2 },
  p: [['cover', 'Duckweed cover', 0, 1, .01, .7], ['algae', 'Algae strands', 0, 1, .01, .4]] },
  (P, s) => (u, v, o) => {
    water(o, u, v, s); const cov = ss(.55 - .4 * P.cover, .62 - .4 * P.cover, fbm(u, v, 5, 5, s + 3));
    const al = P.algae * ss(.9, .97, ridged(u, v, 6, 4, s + 6)); if (al > 0) { mixv(o, .25, .3, .1, al); o.h = Math.max(o.h, .32 * al); o.ro = mix(o.ro, .4, al); }
    const dot = ss(.35, .5, nz(u, v, 256, s + 4)) * cov; if (dot > 0) { const t = .8 + .4 * nz(u, v, 128, s + 5); mixv(o, .35 * t, .55 * t, .14 * t, dot); o.h = Math.max(o.h, .33 * dot + .01); o.ro = mix(o.ro, .5, dot); }
  });

def('peatbog', { name: 'Peat bog', g: 9, look: { depth: .07, puddle: .28, tile: 1.6 },
  p: [['hummocks', 'Hummocks', 0, 1, .01, .6], ['red', 'Red sphagnum', 0, 1, .01, .5]] },
  (P, s) => (u, v, o) => {
    const b = fbm(u, v, 4, 5, s), hm = ss(.5 - .25 * P.hummocks, .7 - .2 * P.hummocks, b), fz = nz(u, v, 256, s + 2);
    water(o, u, v, s); if (hm <= 0) return;
    const m = fbm(u, v, 10, 4, s + 3), red = P.red * ss(.45, .6, m), t = .75 + .35 * fz;
    rgb(o, mix(.34, .5, red) * t, mix(.42, .2, red) * t, mix(.14, .14, red) * t); mixv(o, .55, .45, .2, .4 * ss(.55, .7, fbm(u, v, 6, 3, s + 4)));
    o.h = mix(o.h, .32 + .45 * hm + .04 * (fz - .5), ss(0, .15, hm)); o.ro = .85; shade(o, mix(.5, 1, ss(0, .3, hm)));
  });

def('reedbed', { name: 'Reed bed', g: 9, look: { depth: .06, puddle: .3, tile: 1.2 },
  p: [['density', 'Reed density', 0, 1, .01, .6], ['fallen', 'Fallen reeds', 0, 1, .01, .5]] },
  (P, s) => { const D = cells(46, s + 3, 1), F = cells(10, s + 4, .9);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.dark); o.h -= .12 * ss(.5, .3, fbm(u, v, 3, 4, s + 6)); o.ro = .5;
      const fm = stick(F, u, v, s, .48, .035) * (hash(NID, 2, s) < P.fallen ? 1 : 0); if (fm > 0) { mixv(o, .62, .55, .35, fm); o.h = Math.max(o.h, .45 + .05 * fm); o.ro = mix(o.ro, .6, fm); }
      vor(D, u, v); if (hash(VID, 1, s) < P.density) { const st = ss(.22, .14, V1); if (st > 0) { const t = .8 + .4 * hash(VID, 2, s); mixv(o, .45 * t, .5 * t, .25 * t, st); o.h = Math.max(o.h, .6 + .3 * st); o.ro = mix(o.ro, .55, st); } }
    }; });

def('swamproots', { name: 'Swamp roots', g: 9, look: { depth: .08, puddle: .3, tile: 1.6 },
  p: [['roots', 'Roots', 0, 1, .01, .6], ['algae', 'Algae and moss', 0, 1, .01, .5]] },
  (P, s) => (u, v, o) => {
    soil(o, u, v, s, SOILC.dark); o.h -= .2 * ss(.55, .35, fbm(u, v, 3, 4, s + 6)); o.ro = .35;
    const wu = u + .06 * (fbm(u, v, 3, 3, s + 7) - .5), wv = v + .06 * (fbm(u, v, 3, 3, s + 8) - .5), r = ridged(wu, wv, 4, 3, s + 9), w = ss(.94 - .1 * P.roots, .99 - .08 * P.roots, r);
    if (w > 0) { const b = .7 + .5 * vn(u * 64, v * 64, 64, 64, s + 10); o.h = Math.max(o.h, .4 + .35 * Math.sqrt(w)); mixv(o, .3 * b, .25 * b, .2 * b, ss(0, .3, w)); o.ro = mix(o.ro, .85, w);
      mixv(o, .25, .38, .12, P.algae * w * ss(.45, .65, fbm(u, v, 12, 3, s + 11))); }
  });

/* ---------------- Forest floor ---------------- */
const LEAFP = { autumn: AUT, brown: [[.4, .28, .17], [.32, .22, .14], [.5, .36, .22]], green: [[.3, .4, .15], [.38, .45, .18], [.25, .33, .12]] };
def('leaflitter', { name: 'Leaf litter', g: 10, look: { depth: .04, puddle: 0, tile: 1 },
  p: [['cover', 'Leaf cover', 0, 1, .01, .85], ['twigs', 'Twigs', 0, 1, .01, .4]], sel: [['season', 'Leaves', [['autumn', 'Autumn'], ['brown', 'Dead brown'], ['green', 'Fresh green']]]] },
  (P, s) => { const Ls = [cells(9, s + 1, .9), cells(13, s + 2, .9), cells(18, s + 3, .9)], pal = LEAFP[P.season], T = cells(5, s + 7, .9);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.dark);
      for (let i = 0; i < 3; i++) { const m = leaf(Ls[i], u, v, s + i * 5, .6, P.cover); if (m > 0) { const c = pick(pal, hash(LID, 5, s + i)), t = .75 + .35 * fbm(u, v, 24, 3, s + LID % 13); mixv(o, c[0] * t, c[1] * t, c[2] * t, m); lift(o, .05 * LV * m); o.h = mix(o.h, .5 + .06 * (3 - i) + .02 * nz(u, v, 64, s + LID % 7), m); o.ro = mix(o.ro, .7, m); } }
      const tw = stick(T, u, v, s, .45, .02) * (hash(NID, 2, s) < P.twigs ? 1 : 0); if (tw > 0) { mixv(o, .3, .22, .15, tw); o.h = Math.max(o.h, .7 + .05 * tw); }
    }; });

def('pineneedles', { name: 'Pine needles', g: 10, look: { depth: .035, puddle: 0, tile: .8 },
  p: [['needles', 'Needle density', 0, 1, .01, .8], ['cones', 'Pine cones', 0, 1, .01, .3]] },
  (P, s) => { const Ns = [cells(13, s + 1, 1), cells(17, s + 2, 1), cells(22, s + 3, 1), cells(28, s + 4, 1), cells(35, s + 5, 1)], CC = cells(5, s + 8, .8);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.brown); shade(o, .7);
      for (let i = 0; i < 5; i++) { const m = stick(Ns[i], u, v, s + i, .49, .055) * (hash(NID, 2, s + i) < P.needles ? 1 : 0); if (m > 0) { const t = .65 + .5 * hash(NID, 4, s + i), gy = hash(NID, 6, s + i) < .3 ? .35 : 0; mixv(o, mix(.52, .42, gy) * t, mix(.3, .36, gy) * t, mix(.15, .28, gy) * t, m); o.h = mix(o.h, .5 + .035 * (5 - i), m); o.ro = mix(o.ro, .6, m); } }
      vor(CC, u, v); if (hash(VID, 1, s) < P.cones) {
        const n = CC.n, dx = u * n - VCX, dy = v * n - VCY, an = hash(VID, 3, s) * 6.283, c = Math.cos(an), sn = Math.sin(an), x = (dx * c + dy * sn) / .26, y = (-dx * sn + dy * c) / .14, r = x * x + y * y;
        if (r < 1) { const sc = Math.abs(Math.sin(x * 9 + Math.abs(y) * 6)), m = ss(1, .8, r); mixv(o, .35 * (.6 + .5 * sc), .22 * (.6 + .5 * sc), .12, m); o.h = Math.max(o.h, .55 + .35 * Math.sqrt(1 - r) + .04 * sc); o.ro = .8; }
      }
    }; });

def('treeroots', { name: 'Tree roots', g: 10, look: { depth: .09, puddle: 0, tile: 1.6 },
  p: [['roots', 'Roots', 0, 1, .01, .6], ['moss', 'Moss on roots', 0, 1, .01, .4], ['leaves', 'Leaf bits', 0, 1, .01, .4]] },
  (P, s) => { const Ls = cells(14, s + 2, .9);
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.dark); const m = leaf(Ls, u, v, s + 2, .55, P.leaves); if (m > 0) { const c = pick(LEAFP.brown, hash(LID, 5, s)); mixc(o, c, m); o.h += .02 * m; }
      let w = 0;
      for (let k = 0; k < 2; k++) { const wu = u + .08 * (fbm(u, v, 2, 3, s + 7 + k) - .5), wv = v + .08 * (fbm(u, v, 2, 3, s + 9 + k) - .5); w = Math.max(w, ss(.965 - .04 * P.roots, .992 - .02 * P.roots, ridged(wu, wv, 2 + k, 2, s + 11 + k)) * (k ? .75 : 1)); }
      if (w > 0) { const b = .7 + .5 * vn(u * 48, v * 160, 48, 160, s + 12); o.h = Math.max(o.h, .45 + .45 * Math.sqrt(w)); mixv(o, .36 * b, .29 * b, .23 * b, ss(0, .25, w)); o.ro = mix(o.ro, .85, w); mixc(o, MOSS, P.moss * ss(.5, 1, w) * ss(.45, .62, fbm(u, v, 10, 3, s + 13))); }
    }; });

def('mosscarpet', { name: 'Moss carpet', g: 10, look: { depth: .06, puddle: 0, tile: 1 },
  p: [['size', 'Cushions across', 4, 20, 1, 9], ['stones', 'Stones', 0, 1, .01, .25]] },
  (P, s) => { const C = cells(P.size | 0, s + 3, .9), S2 = cells(Math.max(3, (P.size | 0) >> 1), s + 6, .9);
    return (u, v, o) => {
      vor(C, u, v); const e = (V2 - V1) * .5, hr = hash(VID, 1, s), dome = Math.sqrt(ss(0, .4, e)), fz = nz(u, v, 256, s + 2), t = (.65 + .45 * fz) * (.75 + .3 * dome);
      rgb(o, mix(.22, .42, hr * .7) * t, mix(.4, .45, hr) * t, mix(.1, .16, hr) * t); o.h = .3 + .45 * dome + .05 * (fz - .5); o.ro = .9;
      rocks(S2, u, v, s + 4, o, P.stones * .6, .5);
    }; });

const MUL = { natural: [.45, .3, .18], red: [.5, .2, .12], black: [.16, .14, .12] };
def('mulch', { name: 'Bark mulch', g: 10, look: { depth: .05, puddle: 0, tile: .8 },
  p: [['size', 'Chip size', .5, 2, .01, 1]], sel: [['color', 'Colour', [['natural', 'Natural'], ['red', 'Red'], ['black', 'Black']]]] },
  (P, s) => { const k = 1 / P.size, Cs = [cells(Math.round(14 * k), s + 1, 1), cells(Math.round(20 * k), s + 2, 1), cells(Math.round(28 * k), s + 3, 1)], c = MUL[P.color];
    return (u, v, o) => {
      soil(o, u, v, s, SOILC.dark); shade(o, .6);
      for (let i = 0; i < 3; i++) { const m = stick(Cs[i], u, v, s + i, .46, .16); if (m > 0) { const fib = .7 + .5 * Math.abs(Math.sin(NX * 3 + hash(NID, 4, s + i) * 40 + 30 * (vn(u * 96, v * 96, 96, 96, s + i) - .5))), t = (.75 + .4 * hash(NID, 5, s + i)) * fib; mixv(o, c[0] * t, c[1] * t, c[2] * t, m); o.h = mix(o.h, .5 + .1 * (3 - i) + .03 * fib, m); o.ro = mix(o.ro, .85, m); } }
    }; });


/* =====================================================================
   Batch 6: 30 more materials (urban, interior, fabric, rock, organic)
   ===================================================================== */
const BLK = [.07, .07, .07], TMP = { r: 0, g: 0, b: 0, h: 0, ro: 0 };
let HED = 0, HI = 0, HJ = 0, HDX = 0, HDY = 0;
function hexAt(X, Y) {
  const W = 1.7320508, j0 = Math.floor(Y / 1.5); let bd = 1e9, bx = 0, by = 0;
  for (let dj = -1; dj <= 1; dj++) { const j = j0 + dj, off = (j & 1) * .5, cy = (j + .5) * 1.5, i0 = Math.floor(X / W - off); for (let di = -1; di <= 1; di++) { const ii = i0 + di, cx = (ii + .5 + off) * W, d = (X - cx) ** 2 + (Y - cy) ** 2; if (d < bd) { bd = d; bx = cx; by = cy; HI = ii; HJ = j; } } }
  HDX = X - bx; HDY = Y - by; const qx = Math.abs(HDX), qy = Math.abs(HDY); HED = .866 - Math.max(qx, .5 * qx + .866 * qy);
}
const HEXCR = { large: [5, 6], medium: [7, 8], small: [12, 14] };

/* ---------------- Roads ---------------- */
def('tramtrack', { name: 'Tram tracks', g: 0, look: { depth: .05, puddle: .2, tile: 1.6 },
  p: [['count', 'Setts across', 8, 22, 1, 14], ['rust', 'Rail rust', 0, 1, .01, .3], ['moss', 'Moss', 0, 1, .01, .2]] },
  (P, s) => { const st = stonesPx({ count: P.count, jitter: .35, gap: .1, wear: .6, moss: P.moss }, s, false);
    return (u, v, o) => {
      st(u, v, o);
      for (let q = 0; q < 2; q++) {
        const c = q ? .62 : .38, dx = u - c, ad = Math.abs(dx), inner = q ? -dx : dx; if (ad >= .03) continue;
        if (ad < .012) { o.h = .84 - .01 * (ad / .012) ** 2; const top = ad < .009; if (top) { rgb(o, .62, .62, .6); o.ro = .2; } else { rgb(o, .35, .27, .2); o.ro = .7; } mixc(o, RUST, P.rust * (top ? .1 : .6) * ss(.4, .6, fbm(u, v, 16, 3, s + 8))); }
        else if (inner > 0 && inner < .022) { o.h = .2; grey(o, .05); o.ro = .9; }
        else { asphalt(u, v, s, o); o.h = .8; }
      }
    }; });

def('speedbump', { name: 'Speed bump', g: 0, look: { depth: .07, puddle: .15, tile: 1.6 },
  p: [['height', 'Bump height', 0, 1, .01, .7], ['wear', 'Paint wear', 0, 1, .01, .35]],
  sel: [['paint', 'Stripes', [['yellow', 'Yellow and black'], ['white', 'White chevrons']]]] },
  (P, s) => { const cB = cells(5, s + 11, .9), cA = cells(26, s + 12, .9);
    return (u, v, o) => {
      asphalt(u, v, s, o); applyCrack(o, crackMask(cB, cA, u, v, s, .3, 0));
      const t = cl((v - .35) / .3, 0, 1), hump = Math.sin(Math.PI * t), on = ss(.35, .37, v) * ss(.65, .63, v); o.h += .3 * P.height * hump;
      if (on > 0) {
        if (P.paint === 'yellow') { const f = (u * 8 + v * 2) % 1; if (f < .5) paint(o, on, YEL, u, v, s + 20, P.wear); else { mixc(o, BLK, on * .7); o.ro = mix(o.ro, .5, on); } }
        else { const f = (u * 6 + Math.abs(v - .5) * 4) % 1; paint(o, on * ss(.1, .14, f) * ss(.5, .46, f), WHITE, u, v, s + 20, P.wear); }
      }
    }; });

def('brickroad', { name: 'Brick street', g: 0, look: { depth: .045, puddle: .2, tile: 1.4 },
  p: [['units', 'Size (units per tile)', 8, 24, 4, 12], ['wear', 'Wear', 0, 1, .01, .5], ['patches', 'Asphalt patches', 0, 1, .01, .35]] },
  (P, s) => { const br = REG.pavers({ units: P.units, joint: .08, bevel: .1, wear: P.wear, weeds: .2, pattern: 'running', color: 'clay' }, s);
    return (u, v, o) => {
      br(u, v, o); lift(o, -.05 * P.wear * ss(.4, .7, fbm(u, v, 6, 3, s + 5))); o.ro -= .25 * P.wear * ss(.5, .7, o.h);
      const pm = P.patches > 0 ? ss(.7 - .12 * P.patches, .73 - .12 * P.patches, fbm(u, v, 3, 4, s + 9)) : 0;
      if (pm > 0) { asphalt(u, v, s + 3, TMP); rgb(o, mix(o.r, TMP.r * .85, pm), mix(o.g, TMP.g * .85, pm), mix(o.b, TMP.b * .85, pm)); o.h = mix(o.h, .78 + .3 * (TMP.h - .72), pm); o.ro = mix(o.ro, .9, pm); if (pm < .9 && pm > .1) { grey(o, .06); o.ro = .4; } }
    }; });

def('gravelroad', { name: 'Gravel road', g: 0, look: { depth: .06, puddle: .25, tile: 1.8 },
  p: [['ruts', 'Rut depth', 0, 1, .01, .6], ['grass', 'Centre grass', 0, 1, .01, .5]] },
  (P, s) => { const gr = REG.gravel({ size: 26, round: .7, sand: .35, color: 'mixed' }, s), L = [cells(14, s + 1, 1), cells(20, s + 2, 1)], cg = [.22, .4, .13], ct = [.5, .6, .26];
    return (u, v, o) => {
      gr(u, v, o); let rm = 0; for (let q = 0; q < 2; q++) rm = Math.max(rm, Math.exp(-(((u - (q ? .68 : .32) - .02 * Math.sin(2 * Math.PI * v * 2 + q)) / .06) ** 2)));
      rm *= P.ruts; o.h = mix(o.h, .3 + .15 * (o.h - .5), rm * .8); mixv(o, .5, .45, .36, rm * .6); o.ro = mix(o.ro, .8, rm);
      grassOver(o, u, v, s, L, P.grass * ss(.08, .03, Math.abs(u - .5) + (fbm(u, v, 8, 3, s + 4) - .5) * .05), cg, ct);
    }; });

def('concreteroad', { name: 'Concrete highway', g: 0, look: { depth: .03, puddle: .15, tile: 2 },
  p: [['slabs', 'Slabs per tile', 1, 4, 1, 2], ['seal', 'Joint sealant', 0, 1, .01, .6], ['cracks', 'Cracks', 0, 1, .01, .3], ['stains', 'Tyre and oil stains', 0, 1, .01, .4]] },
  (P, s) => { const n = P.slabs | 0, cB = cells(5, s + 11, .9), cA = cells(26, s + 12, .9);
    return (u, v, o) => {
      const iy = Math.floor(v * n), fy = v * n - iy, ix = u < .5 ? 0 : 1, hr = hash(ix, iy, s), d = Math.min(Math.abs(u - .5), Math.min(u, 1 - u), Math.min(fy, 1 - fy) / n);
      const c = .56 + .06 * (hr - .5) + .05 * (fbm(u, v, 8, 4, s + 2) - .5), tine = .5 + .5 * Math.sin(v * 2 * Math.PI * 180);
      rgb(o, c, c * .99, c * .96); o.h = .7 + .01 * tine + .015 * (hr - .5) + .01 * (fbm(u, v, 32, 3, s + 3) - .5); o.ro = .85;
      for (let q = 0; q < 2; q++) { const wp = Math.exp(-(((Math.abs(u - (q ? .75 : .25)) - .1) / .04) ** 2)); shade(o, 1 - .18 * P.stains * wp * ss(.3, .7, fbm(u, v, 4, 3, s + 5 + q))); }
      shade(o, 1 - .3 * P.stains * ss(.65, .75, fbm(u, v, 6, 4, s + 9)));
      const jt = ss(.004, .0015, d); o.h -= .2 * jt; shade(o, 1 - .5 * jt);
      const sl = P.seal * ss(.009 + .006 * fbm(u, v, 24, 3, s + 6), .003, d); if (sl > 0) { mixc(o, BLK, sl); o.ro = mix(o.ro, .3, sl); o.h = mix(o.h, .69, sl * .5); }
      applyCrack(o, crackMask(cB, cA, u, v, s, P.cracks, 0) * ss(.005, .02, d));
    }; });

/* ---------------- Paving and walls ---------------- */
const FLAG = [[.55, .47, .38], [.48, .45, .42], [.62, .56, .46], [.4, .38, .37], [.58, .44, .34]];
def('flagstone', { name: 'Flagstone path', g: 1, look: { depth: .05, puddle: .15, tile: 1.6 },
  p: [['count', 'Stones across', 3, 10, 1, 5], ['gap', 'Joint width', .04, .3, .01, .12]],
  sel: [['fill', 'Joints', [['grass', 'Grass'], ['gravel', 'Gravel'], ['mortar', 'Mortar']]]] },
  (P, s) => { const C = cells(P.count | 0, s, 1), G = cells(40, s + 4, .9), L = [cells(16, s + 1, 1), cells(24, s + 2, 1)], cg = [.2, .4, .12], ct = [.5, .62, .25], g = P.gap * .5;
    return (u, v, o) => {
      vor(C, u, v); const e = (V2 - V1) * .5 + (fbm(u, v, 16, 3, s + 5) - .5) * .03, id = VID, hr = hash(id, 1, s), m = ss(g - .005, g + .015, e);
      if (m < 1) {
        if (P.fill === 'mortar') { grey(o, .5 + .1 * fbm(u, v, 48, 3, s + 6)); o.h = .3; o.ro = .95; }
        else { soil(o, u, v, s, SOILC.brown); o.h = .3 + .3 * (o.h - .45); if (P.fill === 'grass') grassOver(o, u, v, s, L, .9, cg, ct); else scatter(G, u, v, s, o, .8, .25, .1); }
      }
      if (m > 0) { const flat = Math.pow(ss(g, g + .1, e), .25), t = .8 + .35 * fbm(u, v, 24, 4, s + id % 9); TMP.h = .55 + .2 * flat + .06 * (hr - .5) + .02 * (fbm(u, v, 48, 3, s + 7) - .5); rgb(o, mix(o.r, pick(FLAG, hr)[0] * t, m), mix(o.g, pick(FLAG, hr)[1] * t, m), mix(o.b, pick(FLAG, hr)[2] * t, m)); o.h = mix(o.h, TMP.h, m); o.ro = mix(o.ro, .8, m); }
    }; });

def('ashlar', { name: 'Castle stonework', g: 2, look: { depth: .06, puddle: 0, tile: 2 },
  p: [['rows', 'Courses per tile', 3, 10, 1, 5], ['wear', 'Weathering', 0, 1, .01, .4], ['moss', 'Moss', 0, 1, .01, .25], ['soot', 'Streaks', 0, 1, .01, .3]] },
  (P, s) => {
    const R = P.rows | 0, rr = rng(s), rows = [];
    for (let r = 0; r < R; r++) { const b = [0]; let x = 0; while (x < 1) { x += .14 + .2 * rr(); if (x > .9) x = 1; b.push(Math.min(1, x)); } rows.push({ b, off: rr() }); }
    return (u, v, o) => {
      const py = v * R, r = Math.floor(py), fy = py - r, row = rows[r], uu = (u + row.off) % 1; let k = 1; while (k < row.b.length - 1 && uu >= row.b[k]) k++;
      const x0 = row.b[k - 1], x1 = row.b[k], hr = hash(k, r, s), ch = fbm(u, v, 24, 3, s + 8), e = Math.min(Math.min(uu - x0, x1 - uu) * R, fy, 1 - fy) - .05 - (ch - .5) * .08 * P.wear;
      if (e < 0) { const mt = .8 + .3 * fbm(u, v, 64, 3, s + 4); grey(o, .42 * mt); o.h = .15; o.ro = .95; mixc(o, MOSS, P.moss * ss(.45, .6, fbm(u, v, 8, 4, s + 50))); }
      else {
        const b = Math.pow(ss(0, .1, e), .5), tool = .5 + .5 * Math.sin((uu * R + fy) * 70 + hr * 9), t = (.78 + .3 * fbm(u, v, 20, 4, s + k * 3 + r)) * (1 - .15 * (1 - b));
        rgb(o, .58 * t, .55 * t, .5 * t); shade(o, .9 + .2 * hr); o.h = .55 + .3 * b + .04 * (hr - .5) + .05 * (fbm(u, v, 32, 4, s + 9) - .5) * (.5 + P.wear) + .008 * tool * (1 - P.wear); o.ro = .88;
        mixc(o, MOSS, P.moss * ss(.6, .75, fbm(u, v, 8, 4, s + 50)) * ss(.6, .2, fy));
      }
      shade(o, 1 - .4 * P.soot * ss(.5, .8, vn(u * 10, v * 2, 10, 2, s + 9)));
    }; });

/* ---------------- Industrial ---------------- */
def('perforated', { name: 'Perforated metal', g: 3, look: { depth: .08, puddle: 0, tile: .8 },
  p: [['holes', 'Holes per row', 6, 30, 1, 14], ['size', 'Hole size', .2, .8, .01, .5], ['rust', 'Rust', 0, 1, .01, .15]],
  sel: [['shape', 'Holes', [['round', 'Round'], ['square', 'Square'], ['slot', 'Slots']]], ['finish', 'Finish', [['steel', 'Steel'], ['black', 'Black paint'], ['blue', 'Blue paint']]]] },
  (P, s) => { const k = P.holes | 0, base = P.finish === 'black' ? [.1, .1, .11] : P.finish === 'blue' ? [.15, .28, .5] : [.58, .6, .62];
    return (u, v, o) => {
      const Y = v * k, iy = Math.floor(Y), X = u * k + (iy & 1) * .5, fx = X - Math.floor(X) - .5, fy = Y - iy - .5, r = P.size * .5;
      const d = P.shape === 'round' ? Math.hypot(fx, fy) - r : P.shape === 'square' ? Math.max(Math.abs(fx), Math.abs(fy)) - r * .9 : Math.max(Math.abs(fx) - r * .35, Math.abs(fy) - r * 1.1);
      if (d < 0) { const g = fbm(u, v, 8, 3, s + 2); rgb(o, .05 * g, .05 * g, .05 * g); o.h = .02; o.ro = .9; return; }
      col(o, base, .9 + .1 * nz(u, v, 128, s + 3) + .1 * ss(.03, 0, d)); o.h = .85 - .04 * ss(.025, 0, d); o.ro = P.finish === 'steel' ? .35 : .5;
      const rs = P.rust * ss(.5, .7, fbm(u, v, 6, 4, s + 5) + .3 * ss(.04, 0, d)); mixc(o, RUST, rs); o.ro += (.9 - o.ro) * rs;
    }; });

def('welded', { name: 'Welded steel', g: 3, look: { depth: .025, puddle: 0, tile: 1.2 },
  p: [['panels', 'Panels per tile', 1, 4, 1, 2], ['heat', 'Heat tint', 0, 1, .01, .6], ['dirt', 'Grime', 0, 1, .01, .2]] },
  (P, s) => { const n = P.panels | 0;
    return (u, v, o) => {
      const px = u * n, py = v * n, ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy, alt = (ix + iy) & 1;
      const br = alt ? vn(u * 512, v * 3, 512, 3, s + ix) : vn(u * 3, v * 512, 3, 512, s + iy), c = .58 + .1 * (br - .5) + .04 * (hash(ix, iy, s) - .5);
      rgb(o, c, c * 1.01, c * 1.03); o.h = .6 + .004 * br; o.ro = .3;
      const ed = Math.min(fx, 1 - fx, fy, 1 - fy) / n, along = Math.min(fx, 1 - fx) < Math.min(fy, 1 - fy) ? v : u;
      const bead = ss(.009, .003, ed); if (bead > 0) { const rip = .5 + .5 * Math.sin(along * 2 * Math.PI * 160); o.h += .08 * Math.sqrt(bead) * (.85 + .15 * rip); rgb(o, .42 + .1 * rip, .4 + .1 * rip, .38 + .08 * rip); o.ro = .5; }
      const ht = P.heat * ss(.035, .009, ed) * (1 - bead); if (ht > 0) { const k = ss(.035, .012, ed); mixv(o, mix(.7, .3, k), mix(.58, .32, k), mix(.3, .62, k), ht * .8); }
      shade(o, 1 - .3 * P.dirt * ss(.5, .75, fbm(u, v, 5, 4, s + 9)));
    }; });

def('circuit', { name: 'Circuit board', g: 3, look: { depth: .02, puddle: 0, tile: .6 },
  p: [['grid', 'Grid', 12, 48, 1, 24], ['traces', 'Trace density', 0, 1, .01, .45], ['chips', 'Chips', 0, 1, .01, .5]],
  sel: [['mask', 'Solder mask', [['green', 'Green'], ['blue', 'Blue'], ['black', 'Black'], ['red', 'Red']]]] },
  (P, s) => {
    const G = P.grid | 0, M2 = { green: [.08, .3, .14], blue: [.06, .16, .38], black: [.06, .07, .07], red: [.38, .06, .06] }[P.mask], tr = [M2[0] * 1.8 + .05, M2[1] * 1.8 + .05, M2[2] * 1.8 + .05];
    const conn = (x, y, d) => hash(((x % G) + G) % G, ((y % G) + G) % G, s + d) < P.traces ? 1 : 0, R = rng(s + 3), chips = [];
    for (let k = 0; k < Math.round(P.chips * 5); k++) { const w = (3 + Math.floor(R() * 5)) / G, h = (2 + Math.floor(R() * 3)) / G, x = Math.floor(R() * (1 - w) * G) / G, y = Math.floor(R() * (1 - h) * G) / G; chips.push([x, y, x + w, y + h]); }
    return (u, v, o) => {
      const X = u * G, Y = v * G, cx = Math.floor(X), cy = Math.floor(Y), fx = X - cx - .5, fy = Y - cy - .5, n = nz(u, v, 128, s + 9);
      col(o, M2, .85 + .2 * n); o.h = .5; o.ro = .3;
      for (const c of chips) {
        if (u >= c[0] && u < c[2] && v >= c[1] && v < c[3]) { const e = Math.min(u - c[0], c[2] - u, v - c[1], c[3] - v) * G; if (e > .25) { grey(o, .07 + .02 * n); o.h = .9; o.ro = .45; if (Math.hypot(u - c[0] - .4 / G, v - c[1] - .4 / G) * G < .12) { grey(o, .2); o.h = .87; } } else { const pin = ss(.25, .2, Math.abs(((u * G * 2) % 1) - .5)); if (pin > 0 && (v - c[1] < .25 / G || c[3] - v < .25 / G)) { rgb(o, .75, .75, .72); o.h = .6; o.ro = .2; } } return; }
      }
      const Rr = conn(cx, cy, 0), Ll = conn(cx - 1, cy, 0), Dd = conn(cx, cy, 1), Uu = conn(cx, cy - 1, 1), deg = Rr + Ll + Dd + Uu, r = Math.hypot(fx, fy), w = .1;
      let t = (Math.abs(fy) < w && ((fx >= 0 && Rr) || (fx <= 0 && Ll))) || (Math.abs(fx) < w && ((fy >= 0 && Dd) || (fy <= 0 && Uu))) ? 1 : 0;
      if (t) { col(o, tr, .9 + .2 * n); o.h = .54; o.ro = .25; }
      if ((deg === 1 && r < .24) || (deg === 0 && hash(cx, cy, s + 5) < .12 && r < .2)) { rgb(o, .82, .66, .3); o.h = .56; o.ro = .15; if (r < .08) { grey(o, .04); o.h = .1; } }
    }; });

def('hazard', { name: 'Hazard floor', g: 3, look: { depth: .02, puddle: .1, tile: 1.6 },
  p: [['band', 'Stripe band width', .05, .4, .01, .18], ['wear', 'Wear', 0, 1, .01, .45], ['scuffs', 'Tyre scuffs', 0, 1, .01, .5]] },
  (P, s) => (u, v, o) => {
    const c = .5 + .06 * fbm(u, v, 8, 4, s + 2) + .03 * (nz(u, v, 192, s + 3) - .5); rgb(o, c, c * .99, c * .96); o.h = .6 + .01 * fbm(u, v, 32, 3, s + 4); o.ro = .8;
    const on = ss(P.band * .5 + .004, P.band * .5, Math.abs(u - .5)); if (on > 0) { const f = (u * 10 + v * 10) % 1; if (f < .5) paint(o, on, YEL, u, v, s + 20, P.wear, .01); else { mixc(o, BLK, on * ss(P.wear * .65 - .08, P.wear * .65 + .08, fbm(u, v, 40, 4, s + 21))); } }
    const sc = P.scuffs * ss(.9, .97, ridged(u, v, 3, 3, s + 7)) * ss(.4, .6, fbm(u, v, 4, 3, s + 8)); shade(o, 1 - .55 * sc); o.ro = mix(o.ro, .55, sc);
  });

def('tyre', { name: 'Tyre tread', g: 3, look: { depth: .07, puddle: 0, tile: .8 },
  p: [['wear', 'Wear', 0, 1, .01, .3]], sel: [['tread', 'Tread', [['road', 'Road'], ['offroad', 'Off-road'], ['tractor', 'Tractor']]]] },
  (P, s) => (u, v, o) => {
    const n = nz(u, v, 256, s + 2); grey(o, .07 + .03 * n); o.ro = .75; let up = 1;
    if (P.tread === 'road') { for (const g of [.2, .4, .6, .8]) if (Math.abs(u - g) < .018) up = 0; const z = (v * 24 + .15 * Math.abs(((u * 20) % 2) - 1)) % 1; if (up && z < .06 && u > .05 && u < .95) up = .35; }
    else if (P.tread === 'offroad') { const z = (v * 8 + Math.abs(u - .5) * 1.6) % 1, side = u < .5 ? 0 : .5, z2 = (v * 8 + side + Math.abs(u - .5) * 1.6) % 1; up = (Math.abs(u - .5) < .06 ? z2 < .5 : z < .45) ? 1 : 0; }
    else { const z = (v * 6 + (u < .5 ? (.5 - u) : (u - .5)) * 2.4 + (u < .5 ? .5 : 0)) % 1; up = z < .32 && Math.abs(u - .5) > .03 ? 1 : 0; }
    o.h = .2 + .7 * up - .15 * P.wear * up + .01 * n; if (up < 1) shade(o, .6); else lift(o, .04 * P.wear);
  });

/* ---------------- Interior ---------------- */
const CARP = { red: [.5, .1, .1], blue: [.12, .2, .42], beige: [.66, .58, .46], grey: [.4, .4, .42], green: [.16, .32, .2] };
def('carpet', { name: 'Carpet', g: 11, look: { depth: .03, puddle: 0, tile: .8 },
  p: [['pile', 'Pile depth', 0, 1, .01, .6], ['scale', 'Pattern scale', 2, 12, 1, 4], ['wear', 'Traffic wear', 0, 1, .01, .2]],
  sel: [['pattern', 'Pattern', [['plain', 'Plain'], ['stripes', 'Stripes'], ['diamond', 'Diamonds'], ['tile', 'Carpet tiles']]], ['color', 'Colour', [['red', 'Red'], ['blue', 'Blue'], ['beige', 'Beige'], ['grey', 'Grey'], ['green', 'Green']]]] },
  (P, s) => { const c = CARP[P.color], k = P.scale | 0;
    return (u, v, o) => {
      const loop = nz(u, v, 384, s + 1), tuft = nz(u, v, 192, s + 2); let alt = 0;
      if (P.pattern === 'stripes') alt = ((v * k * 2) % 1) < .3 ? 1 : 0;
      else if (P.pattern === 'diamond') { const fx = (u * k) % 1 - .5, fy = (v * k) % 1 - .5, d = Math.abs(fx) + Math.abs(fy); alt = (d < .3 ? 1 : 0) + (Math.abs(d - .42) < .04 ? .6 : 0); }
      else if (P.pattern === 'tile') { const ix = Math.floor(u * k), iy = Math.floor(v * k); alt = (ix + iy) & 1 ? .4 : 0; if (Math.min((u * k) % 1, 1 - (u * k) % 1, (v * k) % 1, 1 - (v * k) % 1) < .012) alt = 1.5; }
      const t = (.75 + .3 * loop + .1 * (fbm(u, v, 6, 3, s + 3) - .5)) * (1 - .35 * Math.min(alt, 1)); col(o, c, t); if (alt > 0 && P.pattern === 'diamond') mixv(o, .8, .7, .4, ss(.5, 1, alt) * .7);
      const wr = P.wear * ss(.4, .7, fbm(u, v, 3, 3, s + 4)); lift(o, .06 * wr);
      o.h = .5 + (.02 + .3 * P.pile) * (.6 * loop + .4 * tuft - .5) * (1 - .6 * wr) - .05 * Math.min(alt, 1) * (P.pattern === 'tile' ? 0 : 1); o.ro = .97;
    }; });

const TZC = [[.85, .84, .8], [.3, .3, .32], [.7, .35, .25], [.55, .6, .5], [.9, .82, .6], [.15, .2, .35]];
def('terrazzo', { name: 'Terrazzo', g: 11, look: { depth: .008, puddle: 0, tile: .8 },
  p: [['chips', 'Chip density', 0, 1, .01, .7], ['size', 'Chip size', .5, 2, .01, 1], ['strips', 'Brass strips per tile', 0, 4, 1, 1]],
  sel: [['base', 'Base', [['white', 'White'], ['grey', 'Grey'], ['pink', 'Pink']]]] },
  (P, s) => { const k = 1 / P.size, Cs = [cells(Math.round(10 * k), s + 1, 1), cells(Math.round(18 * k), s + 2, 1), cells(Math.round(32 * k), s + 3, 1)], b = { white: [.86, .85, .82], grey: [.55, .55, .55], pink: [.84, .72, .68] }[P.base], ns = P.strips | 0;
    return (u, v, o) => {
      col(o, b, .95 + .06 * (fbm(u, v, 12, 3, s) - .5)); o.h = .6 + .004 * nz(u, v, 256, s + 9); o.ro = .12;
      for (let i = 0; i < 3; i++) { vor(Cs[i], u, v); if (hash(VID, 4, s + i) < P.chips * (.5 + .2 * i)) { const m = ss(.04, .1, (V2 - V1) * .5); if (m > 0) { mixc(o, pick(TZC, hash(VID, 5, s + i)), m); o.h -= .003 * m; } } }
      if (ns > 0) { const d = Math.min(((u * ns) % 1), 1 - ((u * ns) % 1), ((v * ns) % 1), 1 - ((v * ns) % 1)) / ns; const st = ss(.003, .0015, d); if (st > 0) { mixv(o, .75, .6, .3, st); o.ro = mix(o.ro, .25, st); o.h += .012 * st; } }
    }; });

const MARB = { white: [[.9, .89, .86], [.45, .45, .48]], black: [[.1, .1, .11], [.85, .82, .75]], green: [[.15, .3, .22], [.8, .85, .8]], rose: [[.85, .7, .66], [.55, .35, .32]] };
def('marble', { name: 'Marble', g: 11, look: { depth: .01, puddle: 0, tile: 1.2 },
  p: [['tiles', 'Tiles per row (1 = slab)', 1, 6, 1, 2], ['veins', 'Veining', 0, 1, .01, .6]],
  sel: [['color', 'Stone', [['white', 'Carrara white'], ['black', 'Nero black'], ['green', 'Verde green'], ['rose', 'Rosa']]]] },
  (P, s) => { const [bc, vc] = MARB[P.color], n = P.tiles | 0;
    return (u, v, o) => {
      const ix = Math.floor(u * n), iy = Math.floor(v * n), off = hash(ix, iy, s) * 3, wu = u + .25 * (fbm(u, v, 3, 5, s + 1) - .5), wv = v + .25 * (fbm(u, v, 3, 5, s + 2) - .5);
      const vn1 = ss(.9, .985, ridged(wu + off, wv, 2, 5, s + 3)), vn2 = .5 * ss(.94, .99, ridged(wu, wv + off, 5, 4, s + 4)), cloud = fbm(u, v, 4, 5, s + 5);
      col(o, bc, .92 + .12 * (cloud - .5)); mixc(o, vc, Math.min(1, (vn1 + vn2) * P.veins)); o.h = .6 + .003 * (cloud - .5) - .004 * vn1 * P.veins; o.ro = .08;
      if (n > 1) { const d = Math.min((u * n) % 1, 1 - (u * n) % 1, (v * n) % 1, 1 - (v * n) % 1) / n, gr = ss(.0025, .001, d); o.h -= .2 * gr; mixv(o, .7, .69, .66, gr); o.ro = mix(o.ro, .9, gr); }
    }; });

const MOS = { pool: [[.1, .45, .65], [.15, .55, .72], [.08, .38, .58], [.3, .65, .8]], warm: [[.75, .45, .2], [.65, .3, .15], [.85, .65, .35], [.55, .4, .3]], mixed: [[.8, .2, .2], [.2, .45, .7], [.9, .75, .2], [.25, .6, .3], [.9, .9, .88]], gold: [[.85, .65, .25], [.7, .55, .2], [.95, .8, .4], [.4, .3, .15]] };
def('mosaic', { name: 'Mosaic tiles', g: 11, look: { depth: .02, puddle: 0, tile: .8 },
  p: [['tiles', 'Tesserae per row', 16, 64, 1, 32], ['grout', 'Grout', .04, .25, .01, .1], ['wave', 'Wave pattern', 0, 1, .01, .5]],
  sel: [['palette', 'Palette', [['pool', 'Pool blue'], ['warm', 'Warm earth'], ['mixed', 'Mixed'], ['gold', 'Gold glass']]]] },
  (P, s) => { const n = P.tiles | 0, pal = MOS[P.palette];
    return (u, v, o) => {
      const ix = Math.floor(u * n), iy = Math.floor(v * n), fx = u * n - ix, fy = v * n - iy, hr = hash(ix, iy, s), e = Math.min(fx, 1 - fx, fy, 1 - fy) - P.grout * .5;
      if (e < 0) { grey(o, .78 + .05 * nz(u, v, 256, s + 2)); o.h = .3; o.ro = .9; return; }
      const wv = .5 + .5 * Math.sin(2 * Math.PI * ((ix + .5) / n * 2 + (iy + .5) / n + .2 * Math.sin(2 * Math.PI * (iy + .5) / n * 2))), idx = mix(hr, wv, P.wave);
      col(o, pick(pal, idx), .85 + .25 * hash(ix, iy, s + 1)); o.h = .55 + .1 * Math.sqrt(ss(0, .12, e)) + .02 * (hr - .5); o.ro = P.palette === 'gold' ? .1 : .2;
    }; });

const FB = { oak: [.62, .45, .28], walnut: [.36, .24, .16], pine: [.72, .56, .36], grey: [.55, .52, .48] };
def('floorboards', { name: 'Floorboards', g: 11, look: { depth: .015, puddle: 0, tile: 1.4 },
  p: [['boards', 'Boards per tile', 4, 16, 1, 8], ['gloss', 'Varnish', 0, 1, .01, .5], ['wear', 'Wear', 0, 1, .01, .25]],
  sel: [['wood', 'Wood', [['oak', 'Oak'], ['walnut', 'Walnut'], ['pine', 'Pine'], ['grey', 'Grey wash']]]] },
  (P, s) => { const nb = P.boards | 0, wc = FB[P.wood];
    return (u, v, o) => {
      const py = v * nb, b = Math.floor(py), fy = py - b, bw = ((b % nb) + nb) % nb, sx = u * 2 + hash(bw, 1, s), sg = Math.floor(sx), fx = sx - sg, sid = bw * 3 + (((sg % 2) + 2) % 2), hr = hash(sid, 2, s);
      if (Math.min(fy, 1 - fy) / nb < .0025 || Math.min(fx, 1 - fx) / 2 < .0015) { rgb(o, .06, .04, .03); o.h = .4; o.ro = .9; return; }
      const gr = vn(u * 3, v * nb * 30 + hr * 7, 3, nb * 30, s + sid), rg = .5 + .5 * Math.sin((fy * 3 + gr * 1.5 + hr * 20) * 8);
      col(o, wc, .78 + .24 * rg + .14 * (hr - .5) + .08 * (gr - .5)); o.h = .62 + .006 * rg; o.ro = mix(.7, .15, P.gloss);
      for (let k = 0; k < 3; k++) { let dx = u - (k + .5) / 3; dx -= Math.round(dx); for (const q of [.25, .75]) if (Math.hypot(dx, (fy - q) / nb) < .0035) { grey(o, .15); o.ro = .4; } }
      const w = P.wear * ss(.45, .75, fbm(u, v, 4, 3, s + 5)); lift(o, .07 * w); o.ro = mix(o.ro, .75, w);
    }; });

def('rubberfloor', { name: 'Rubber flooring', g: 11, look: { depth: .03, puddle: 0, tile: .6 },
  p: [['studs', 'Studs per row', 4, 16, 1, 8], ['dirt', 'Scuffs', 0, 1, .01, .3]],
  sel: [['style', 'Pattern', [['coin', 'Coin studs'], ['ribbed', 'Ribbed'], ['diamond', 'Diamond']]], ['color', 'Colour', [['black', 'Black'], ['grey', 'Grey'], ['blue', 'Blue']]]] },
  (P, s) => { const k = P.studs | 0, c = { black: [.09, .09, .1], grey: [.32, .33, .35], blue: [.12, .2, .38] }[P.color];
    return (u, v, o) => {
      const fx = (u * k) % 1 - .5, fy = (v * k) % 1 - .5; let m = 0;
      if (P.style === 'coin') m = ss(.3, .27, Math.hypot(fx, fy)); else if (P.style === 'ribbed') m = ss(.22, .18, Math.abs(fy)); else m = ss(.3, .26, Math.abs(fx) + Math.abs(fy));
      col(o, c, .9 + .15 * nz(u, v, 256, s + 2) + .08 * m); o.h = .45 + .25 * m; o.ro = .7 - .15 * m;
      const sc = P.dirt * ss(.92, .98, ridged(u, v, 4, 3, s + 5)); mixv(o, .45, .45, .45, sc * .5);
    }; });

/* ---------------- Fabric and leather ---------------- */
const FAB = { jute: [.62, .5, .32], denim: [.18, .27, .45], canvas: [.75, .7, .6], wool: [.45, .2, .18] };
def('burlap', { name: 'Woven fabric', g: 12, look: { depth: .03, puddle: 0, tile: .4 },
  p: [['threads', 'Threads per tile', 8, 48, 1, 20], ['fuzz', 'Fibre fuzz', 0, 1, .01, .5], ['gaps', 'Open weave', 0, 1, .01, .4]],
  sel: [['weave', 'Weave', [['plain', 'Plain'], ['twill', 'Twill']]], ['cloth', 'Cloth', [['jute', 'Burlap'], ['denim', 'Denim'], ['canvas', 'Canvas'], ['wool', 'Wool']]]] },
  (P, s) => { const k = P.threads | 0, c = FAB[P.cloth];
    return (u, v, o) => {
      const X = u * k, Y = v * k, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, warpTop = P.weave === 'plain' ? ((ix + iy) & 1) === 0 : (((ix - iy) % 4 + 4) % 4) < 2;
      const gp = .5 - .32 * P.gaps, wx = ss(gp, gp - .1, Math.abs(fx - .5)), wy = ss(gp, gp - .1, Math.abs(fy - .5));
      const pw = Math.sin(Math.PI * fx), pf = Math.sin(Math.PI * fy), fz = P.fuzz * (nz(u, v, 384, s + 2) - .5);
      let h, t;
      if (warpTop) { h = wx > .05 ? .45 + .35 * pw * wx * (.75 + .25 * pf) : wy > .05 ? .3 + .25 * pf * wy : 0; t = wx > .05 ? 1 : .8; }
      else { h = wy > .05 ? .45 + .35 * pf * wy * (.75 + .25 * pw) : wx > .05 ? .3 + .25 * pw * wx : 0; t = wy > .05 ? .92 : .8; }
      if (h === 0) { col(o, c, .25); o.h = .02; o.ro = .95; return; }
      const strand = .5 + .5 * Math.sin((warpTop ? fy : fx) * 18 + (warpTop ? fx : fy) * 4);
      col(o, c, t * (.75 + .25 * strand + .3 * fz) * (.85 + .15 * h)); o.h = h + .04 * fz; o.ro = .95;
    }; });

const LTH = { brown: [.36, .2, .11], black: [.07, .065, .06], tan: [.62, .42, .25], red: [.42, .08, .07] };
def('leather', { name: 'Leather', g: 12, look: { depth: .02, puddle: 0, tile: .5 },
  p: [['grain', 'Grain size', 20, 90, 1, 50], ['wear', 'Wear', 0, 1, .01, .3]],
  sel: [['color', 'Colour', [['brown', 'Brown'], ['black', 'Black'], ['tan', 'Tan'], ['red', 'Oxblood']]], ['stitch', 'Stitched seam', [['yes', 'Yes'], ['no', 'No']]]] },
  (P, s) => { const C = cells(P.grain | 0, s, .9), c = LTH[P.color];
    return (u, v, o) => {
      vor(C, u, v); const e = (V2 - V1) * .5, dome = Math.sqrt(ss(0, .3, e)), crease = ss(.04, .01, e), big = fbm(u, v, 4, 4, s + 2);
      const wr = P.wear * dome * ss(.4, .7, big); col(o, c, (.8 + .25 * dome) * (1 - .3 * crease)); mixv(o, c[0] * 1.8 + .1, c[1] * 1.8 + .08, c[2] * 1.8 + .05, wr * .6);
      o.h = .5 + .12 * dome - .06 * crease + .05 * (big - .5); o.ro = .55 - .2 * dome * (1 - P.wear);
      if (P.stitch === 'yes') { const d = Math.abs(u - .1); if (d < .008) { o.h -= .03; shade(o, .7); const sf = (v * 40) % 1; if (sf > .15 && sf < .75 && d < .004) { rgb(o, .85, .78, .6); o.h = .6; o.ro = .7; } } }
    }; });

const QLT = { velvet: [.35, .06, .12], leather: [.3, .17, .1], cream: [.85, .8, .7], navy: [.08, .12, .28] };
def('quilted', { name: 'Quilted upholstery', g: 12, look: { depth: .07, puddle: 0, tile: .8 },
  p: [['size', 'Diamonds per tile', 2, 10, 1, 4], ['puff', 'Puffiness', 0, 1, .01, .7]],
  sel: [['fabric', 'Fabric', [['velvet', 'Velvet'], ['leather', 'Leather'], ['cream', 'Cream'], ['navy', 'Navy']]], ['buttons', 'Buttons', [['yes', 'Yes'], ['no', 'No']]]] },
  (P, s) => { const k = P.size | 0, c = QLT[P.fabric];
    return (u, v, o) => {
      const X = (u + v) * k, Y = (u - v) * k, fx = X - Math.floor(X), fy = Y - Math.floor(Y), qx = 2 * fx - 1, qy = 2 * fy - 1, pil = (1 - qx * qx) * (1 - qy * qy);
      const fold = ss(.15, 0, Math.min(fx, 1 - fx, fy, 1 - fy)), sheen = P.fabric === 'velvet' ? .7 + .5 * nz(u, v, 256, s + 2) : P.fabric === 'leather' ? .85 + .2 * nz(u, v, 192, s + 3) : .9 + .1 * nz(u, v, 256, s + 2);
      col(o, c, sheen * (.6 + .5 * Math.sqrt(pil))); o.h = .25 + .6 * P.puff * Math.sqrt(pil) - .05 * fold; o.ro = P.fabric === 'leather' ? .45 : .9;
      if (P.buttons === 'yes') { const d = Math.hypot(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)) / k; if (d < .012) { const b = Math.sqrt(1 - (d / .012) ** 2); col(o, c, .7 + .3 * b); o.h = .2 + .12 * b; o.ro = .4; } }
    }; });

/* ---------------- Rock and lava ---------------- */
def('lava', { name: 'Lava flow', g: 13, look: { depth: .06, puddle: 0, tile: 1.6 },
  p: [['plates', 'Crust plates', 4, 16, 1, 8], ['glow', 'Glowing cracks', 0, 1, .01, .6], ['ropes', 'Ropy folds', 0, 1, .01, .5]], sel: [['style', 'Style', [['flow', 'Flowing streaks'], ['plates', 'Cooling plates']]]] },
  (P, s) => { const C = cells(P.plates | 0, s, .9);
    return (u, v, o) => {
      if (P.style === 'flow') {
        const w1 = fbm(u, v, 2, 4, s + 11), w2 = fbm(u, v, 2, 4, s + 12), wu = u + .35 * (w1 - .5), wv = v + .35 * (w2 - .5), st = fbm(wu, wv, 3, 5, s + 13), sk = vn(wu * 4 + 2 * st, wv * 40 + 6 * st, 4, 40, s + 14);
        const hot = ss(.62 - .3 * P.glow, .8 - .2 * P.glow, sk * .6 + st * .7) * P.glow, t = .09 + .07 * fbm(u, v, 32, 3, s + 3);
        rgb(o, t * 1.1, t, t * 1.05); const k = ss(.3, 1, hot); mixv(o, mix(.85, 1, k), mix(.22, .7, k), mix(.03, .18, k), hot);
        o.h = .55 + .25 * (sk - .5) * (1 - hot) + .1 * P.ropes * (st - .5) - .25 * hot; o.ro = mix(.75, .3, hot); return;
      }
      vor(C, u, v); const n = C.n, e = (V2 - V1) * .5 + (fbm(u, v, 20, 3, s + 1) - .5) * .06, r = Math.hypot(u * n - VCX, v * n - VCY), rope = .5 + .5 * Math.sin(r * 40 + fbm(u, v, 8, 3, s + 2) * 6);
      const crust = ss(.02, .08, e), t = .1 + .08 * fbm(u, v, 32, 3, s + 3); rgb(o, t * 1.1, t, t * .95); o.h = .3 + .45 * crust + .05 * P.ropes * rope * crust; o.ro = .75;
      const gl = P.glow * (1 - crust); if (gl > 0) { const k = ss(0, .6, 1 - e / .08); mixv(o, mix(.9, 1, k), mix(.25, .75, k), mix(.02, .2, k), gl); o.ro = mix(o.ro, .3, gl); }
      lift(o, .04 * ss(.6, .8, nz(u, v, 128, s + 4)) * crust);
    }; });

def('rockface', { name: 'Granite rock face', g: 13, look: { depth: .1, puddle: 0, tile: 2.5 },
  p: [['fractures', 'Fractures', 0, 1, .01, .5], ['lichen', 'Lichen', 0, 1, .01, .3]], sel: [['rock', 'Rock', [['granite', 'Granite'], ['sandstone', 'Sandstone'], ['basalt', 'Basalt'], ['limestone', 'Limestone']]]] },
  (P, s) => { const C1 = cells(4, s + 1, .9), C2 = cells(9, s + 2, .9), pal = ROCK[P.rock];
    return (u, v, o) => {
      vor(C1, u, v); const id1 = VID, f1 = ss(.02, .1, (V2 - V1) * .5), pl1 = (u * 4 - VCX) * (hash(id1, 2, s) - .5) + (v * 4 - VCY) * (hash(id1, 3, s) - .5);
      vor(C2, u, v); const f2 = ss(.01, .06, (V2 - V1) * .5), pl2 = (u * 9 - VCX) * (hash(VID, 2, s) - .5) + (v * 9 - VCY) * (hash(VID, 3, s) - .5);
      const er = fbm(u, v, 16, 5, s + 4), fr = mix(1, f1 * (.6 + .4 * f2), P.fractures);
      o.h = .45 + .25 * pl1 + .1 * pl2 + .12 * (er - .5) - .3 * (1 - fr); col(o, pick(pal, hash(id1, 4, s)), (.75 + .4 * er) * (.6 + .4 * fr)); o.ro = .9;
      const sp = nz(u, v, 256, s + 5); if (P.rock === 'granite') lift(o, sp > .85 ? .12 : sp < .15 ? -.1 : 0);
      const lc = P.lichen * ss(.6, .72, fbm(u, v, 8, 4, s + 6)) * fr; mixv(o, .7, .72, .45, lc * .8); mixv(o, .8, .55, .15, lc * ss(.7, .8, nz(u, v, 64, s + 7)));
    }; });

def('scoria', { name: 'Volcanic scoria', g: 13, look: { depth: .06, puddle: 0, tile: .8 },
  p: [['pores', 'Porosity', 0, 1, .01, .6], ['size', 'Pore size', 10, 50, 1, 24]], sel: [['color', 'Colour', [['red', 'Red'], ['black', 'Black']]]] },
  (P, s) => { const C = cells(P.size | 0, s, 1), C2 = cells((P.size | 0) * 2, s + 1, 1), c = P.color === 'red' ? [.42, .16, .1] : [.12, .11, .11];
    return (u, v, o) => {
      const b = fbm(u, v, 4, 5, s + 2); col(o, c, .8 + .4 * b); o.h = .5 + .25 * (b - .5); o.ro = .95;
      vor(C, u, v); if (hash(VID, 1, s) < P.pores) { const p = ss(.35, .15, V1); o.h -= .3 * p; shade(o, 1 - .7 * p); }
      vor(C2, u, v); if (hash(VID, 1, s + 1) < P.pores) { const p = ss(.3, .12, V1); o.h -= .15 * p; shade(o, 1 - .5 * p); }
    }; });

const CRY = { amethyst: [.45, .25, .6], quartz: [.85, .85, .88], emerald: [.1, .55, .3], citrine: [.85, .6, .2] };
def('crystals', { name: 'Crystal cluster', g: 13, look: { depth: .1, puddle: 0, tile: .8 },
  p: [['size', 'Crystals across', 4, 20, 1, 9], ['height', 'Point height', 0, 1, .01, .8]], sel: [['gem', 'Crystal', [['amethyst', 'Amethyst'], ['quartz', 'Quartz'], ['emerald', 'Emerald'], ['citrine', 'Citrine']]]] },
  (P, s) => { const C = cells(P.size | 0, s, .8), c = CRY[P.gem];
    return (u, v, o) => {
      vor(C, u, v); const n = C.n, dx = u * n - VCX, dy = v * n - VCY, a0 = hash(VID, 2, s) * 1.047; let hd = 0;
      for (let k = 0; k < 6; k++) { const a = a0 + k * 1.0472; hd = Math.max(hd, dx * Math.cos(a) + dy * Math.sin(a)); }
      const R = .45 + .2 * hash(VID, 3, s), pt = Math.max(0, 1 - hd / R), facet = .5 + .5 * Math.cos(6 * Math.atan2(dy, dx) - 6 * a0);
      o.h = .15 + .8 * P.height * pt * (.7 + .3 * hash(VID, 4, s)); col(o, c, (.5 + .6 * pt) * (.85 + .15 * facet)); o.ro = .08;
      if (pt <= 0.02) { const g = .3 + .2 * fbm(u, v, 32, 3, s + 5); rgb(o, g, g * .95, g * .9); o.ro = .9; }
    }; });

def('seafloor', { name: 'Sea floor', g: 13, look: { depth: .06, puddle: 0, tile: 1.6 },
  p: [['coral', 'Coral', 0, 1, .01, .5], ['rocks', 'Rocks', 0, 1, .01, .4], ['algae', 'Algae', 0, 1, .01, .5]] },
  (P, s) => { const R = cells(6, s + 3, .9), Sh = cells(30, s + 4, .9);
    return (u, v, o) => {
      sandBase(o, u, v, s, SANDT.white); const rp = (v * 20 + 2 * fbm(u, v, 3, 3, s + 1)) % 1; o.h += .04 * rp;
      scatter(Sh, u, v, s + 5, o, .25, .15, .03);
      const st = rocks(R, u, v, s, o, P.rocks * .7, .5); if (st > 0) mixv(o, .25, .4, .18, P.algae * ss(.4, .6, fbm(u, v, 12, 3, s + 6)));
      const co = P.coral * ss(.9, .97, ridged(u, v, 6, 4, s + 7)) * ss(.5, .62, fbm(u, v, 3, 4, s + 8)); if (co > 0) { const hue = hash(Math.floor(fbm(u, v, 3, 2, s + 9) * 7), 1, s); mixv(o, mix(.9, .95, hue), mix(.4, .6, hue), mix(.45, .25, hue), co); o.h = Math.max(o.h, .6 + .3 * co); o.ro = .8; }
      mixv(o, .3, .55, .6, .15);
    }; });

/* ---------------- Organic and fantasy ---------------- */
const SCL = { green: [.2, .45, .2], red: [.6, .12, .08], gold: [.75, .55, .15], black: [.08, .09, .1] };
def('scales', { name: 'Dragon scales', g: 14, look: { depth: .06, puddle: 0, tile: .8 },
  p: [['rows', 'Rows per tile', 4, 16, 1, 8], ['shine', 'Shine', 0, 1, .01, .6]], sel: [['color', 'Colour', [['green', 'Green'], ['red', 'Red'], ['gold', 'Gold'], ['black', 'Black']]]] },
  (P, s) => { const R = P.rows | 0, C = R, c = SCL[P.color];
    return (u, v, o) => {
      const py = v * R, row = Math.floor(py), fy0 = py - row, px = u * C - (row & 1) * .5, ci = Math.floor(px), fx = px - ci, q = 2 * fx - 1, edge = .55 + .45 * Math.sqrt(Math.max(0, 1 - q * q));
      let f = fy0, x = fx, cc = ci, r = row; if (fy0 > edge) { r = row + 1; const p2 = u * C - (r & 1) * .5; cc = Math.floor(p2); x = p2 - cc; f = (fy0 - edge) * .4; }
      const hr = hash(((cc % C) + C) % C, ((r % R) + R) % R, s), ridge = ss(.12, 0, Math.abs(x - .5)) * f;
      o.h = .25 + .55 * f + .08 * ridge; col(o, c, (.55 + .6 * f) * (.85 + .3 * hr)); lift(o, .12 * ridge * P.shine); o.ro = mix(.6, .15, P.shine);
      o.r *= .9 + .2 * hash(cc, r, s + 1); o.b *= .9 + .2 * hash(cc, r, s + 2);
    }; });

def('bark', { name: 'Tree bark', g: 14, look: { depth: .1, puddle: 0, tile: 1 },
  p: [['furrows', 'Furrows across', 3, 14, 1, 7], ['depth', 'Furrow depth', 0, 1, .01, .7], ['lichen', 'Lichen and moss', 0, 1, .01, .12]], sel: [['tree', 'Tree', [['oak', 'Oak'], ['pine', 'Pine'], ['birch', 'Birch']]]] },
  (P, s) => { const k = P.furrows | 0, C = cells(k, s + 3, .9);
    return (u, v, o) => {
      if (P.tree === 'birch') {
        const b = fbm(u, v, 4, 4, s); grey(o, .82 + .08 * b); o.b *= .97; o.h = .6 + .05 * (b - .5); o.ro = .6;
        const len = ss(.88, .95, vn(u * 6, v * 90, 6, 90, s + 2)); shade(o, 1 - .7 * len); o.h -= .04 * len;
        const pat = ss(.62, .7, fbm(u, v, 3, 5, s + 3)); mixv(o, .1, .1, .1, pat * .9); o.h -= .03 * pat;
      } else {
        const wu = u + .04 * (fbm(u, v, 2, 3, s + 1) - .5), n = vn(wu * k, v * 3, k, 3, s + 2), rd = 1 - Math.abs(2 * n - 1);
        let h = .25 + .6 * Math.pow(rd, .6) * P.depth + .25 * (1 - P.depth);
        if (P.tree === 'pine') { vor(C, u, v, 1, 3.5); h = mix(h, .4 + .5 * ss(.02, .1, (V2 - V1) * .5), .7); }
        else h -= .25 * ss(.94, .99, ridged(u, v * 4 % 1, 6, 2, s + 5)) * rd;
        const t = .8 + .25 * fbm(u, v, 24, 3, s + 4); if (P.tree === 'pine') rgb(o, .45 * t, .26 * t, .16 * t); else rgb(o, .32 * t, .26 * t, .2 * t);
        shade(o, .3 + .85 * h); o.h = h; o.ro = .92;
      }
      const lc = P.lichen * ss(.55, .7, fbm(u, v, 6, 4, s + 9)); mixv(o, .55, .62, .35, lc); o.h += .02 * lc;
    }; });

def('honeycomb', { name: 'Honeycomb', g: 14, look: { depth: .08, puddle: 0, tile: .8 },
  p: [['capped', 'Capped cells', 0, 1, .01, .5], ['wall', 'Wall thickness', .04, .2, .01, .08]], sel: [['size', 'Cell size', [['large', 'Large'], ['medium', 'Medium'], ['small', 'Small']]]] },
  (P, s) => { const CR = HEXCR[P.size], C = CR[0], R = CR[1], TX = C * 1.7320508, TY = R * 1.5;
    return (u, v, o) => {
      hexAt(u * TX, v * TY); const hr = hash(((HI % C) + C) % C, ((HJ % R) + R) % R, s), cap = hr < P.capped, e = HED - P.wall;
      if (e < 0) { rgb(o, .88, .72, .35); o.h = .85 + .05 * ss(-P.wall, 0, e); o.ro = .4; return; }
      if (cap) { const d = Math.sqrt(ss(0, .3, e)); rgb(o, .9, .78, .45); shade(o, .85 + .2 * d); o.h = .72 + .06 * d + .01 * nz(u, v, 192, s + 2); o.ro = .55; }
      else { const d = ss(0, .25, e); rgb(o, .75, .38, .05); shade(o, .55 + .35 * (1 - d)); o.h = .3 - .1 * d; o.ro = .05; }
    }; });

def('organic', { name: 'Alien flesh', g: 14, look: { depth: .07, puddle: 0, tile: 1 },
  p: [['veins', 'Veins', 0, 1, .01, .6], ['pores', 'Pores', 0, 1, .01, .4]], sel: [['tone', 'Tone', [['flesh', 'Flesh'], ['toxic', 'Toxic green'], ['void', 'Void purple']]]] },
  (P, s) => { const C = cells(40, s + 4, 1), base = { flesh: [.62, .28, .26], toxic: [.35, .5, .15], void: [.3, .12, .38] }[P.tone], vc = { flesh: [.45, .05, .08], toxic: [.8, .9, .2], void: [.75, .3, .95] }[P.tone];
    return (u, v, o) => {
      const b = fbm(u, v, 5, 5, s), bulge = ss(.35, .75, b); col(o, base, .7 + .5 * bulge); o.h = .3 + .45 * bulge; o.ro = .25;
      const wu = u + .08 * (fbm(u, v, 3, 3, s + 1) - .5), wv = v + .08 * (fbm(u, v, 3, 3, s + 2) - .5), vn1 = ss(.92, .985, ridged(wu, wv, 4, 4, s + 3)) * P.veins;
      if (vn1 > 0) { mixc(o, vc, vn1 * .85); o.h += .06 * vn1; }
      vor(C, u, v); if (hash(VID, 1, s) < P.pores * .6) { const p = ss(.2, .08, V1); o.h -= .08 * p; shade(o, 1 - .6 * p); }
    }; });


/* =====================================================================
   Batch 7: gaps found while reviewing the reference library
   ===================================================================== */
const PAINTC = { blue: [.24, .36, .5], green: [.28, .44, .34], white: [.84, .84, .8], red: [.62, .14, .12], yellow: [.85, .65, .15] };
def('chippedpaint', { name: 'Chipped paint', g: 2, look: { depth: .02, puddle: 0, tile: 1 },
  p: [['chip', 'Paint loss', 0, 1, .01, .4], ['flakes', 'Flake scale', 2, 16, 1, 8], ['grime', 'Grime', 0, 1, .01, .3]],
  sel: [['base', 'Under the paint', [['wood', 'Wood boards'], ['plaster', 'Plaster'], ['metal', 'Rusty metal'], ['brick', 'Brick']]], ['color', 'Paint', [['blue', 'Blue'], ['green', 'Green'], ['white', 'White'], ['red', 'Red'], ['yellow', 'Yellow']]]] },
  (P, s) => {
    const k = P.flakes | 0, pc = PAINTC[P.color], br = P.base === 'brick' ? REG.brickwall({ bricks: 4, joint: .09, wear: .3, soot: 0, salt: 0, bond: 'running', color: 'red' }, s) : null, C = cells(k * 6, s + 9, .9);
    return (u, v, o) => {
      if (P.base === 'wood') { const b = u * 6, fx = b - Math.floor(b), gr = vn(u * 6 * 14, v * 3, 84, 3, s + Math.floor(b)), t = .55 + .3 * gr; rgb(o, .5 * t, .43 * t, .34 * t); o.h = .5 + .02 * (gr - .5); if (Math.min(fx, 1 - fx) < .02) { o.h = .3; shade(o, .4); } }
      else if (P.base === 'plaster') { earth(o, u, v, s, SOILC.grey, .6); o.h = .5 + .03 * (fbm(u, v, 16, 3, s + 2) - .5); }
      else if (P.base === 'metal') { const rn = .6 + .8 * fbm(u, v, 32, 4, s + 2); rgb(o, .4 * rn, .2 * rn, .1 * rn); o.h = .5 + .02 * (rn - 1); }
      else br(u, v, o);
      o.ro = .9; const bh = o.h;
      const n = fbm(u, v, k, 5, s + 7) + .15 * (nz(u, v, 64, s + 8) - .5), th = .66 - .35 * P.chip, lost = ss(th - .015, th + .015, n);
      if (lost < 1) {
        const brush = vn(u * 3, v * 90, 3, 90, s + 4), edge = ss(th - .05, th - .01, n), fade = .9 + .12 * fbm(u, v, 6, 3, s + 5);
        vor(C, u, v); const crk = ss(.03, .008, V2 - V1) * .5;
        const pr = pc[0] * fade * (1 + .05 * (brush - .5)), pg = pc[1] * fade * (1 + .05 * (brush - .5)), pb = pc[2] * fade * (1 + .05 * (brush - .5));
        rgb(o, mix(pr, o.r, lost), mix(pg, o.g, lost), mix(pb, o.b, lost)); shade(o, 1 - .35 * crk * (1 - lost));
        o.h = mix(Math.max(bh, .55) + .02 + .006 * brush + .02 * edge - .01 * crk, bh, lost); o.ro = mix(.45, .9, lost); lift(o, .05 * edge * (1 - lost));
      }
      shade(o, 1 - .4 * P.grime * ss(.5, .8, vn(u * 8, v * 2, 8, 2, s + 11)) * (.4 + .6 * v));
    };
  });

def('fancobble', { name: 'Fan cobblestones', g: 1, look: { depth: .05, puddle: .15, tile: 1.8 },
  p: [['fans', 'Fans across', 2, 6, 1, 3], ['rings', 'Rings per fan', 4, 12, 1, 7], ['gap', 'Joint width', .02, .2, .01, .08], ['moss', 'Moss', 0, 1, .01, .2]] },
  (P, s) => {
    const K = P.fans | 0, RN = P.rings | 0, rho = 1.25;
    return (u, v, o) => {
      const X = u * K, Y = v * K, j0 = Math.floor(Y); let bj = -99, bi = 0, br = 9, ba = 0;
      for (let j = j0; j <= j0 + 1; j++) { const off = (j & 1) * .5, cy = j + 1, i0 = Math.floor(X - off); for (let i = i0 - 1; i <= i0 + 1; i++) { const dx = X - (i + .5 + off), dy = cy - Y, r = Math.hypot(dx, dy); if (dy >= 0 && r < rho && (j > bj || (j === bj && r < br))) { bj = j; bi = i; br = r; ba = Math.atan2(dy, dx); } } }
      const rr = br / rho * RN, ring = Math.floor(rr), fr = rr - ring, rad = Math.max(.5, ring + .5) / RN * rho, nseg = Math.max(1, Math.round(Math.PI * rad * RN / rho * 1.1)), fa = ba / Math.PI * nseg, seg = Math.floor(fa), fs = fa - seg;
      const e = Math.min(Math.min(fr, 1 - fr) / RN * rho, Math.min(fs, 1 - fs) * Math.PI * rad / nseg) * K, id = (((bi % K) + K) % K) * 977 + (((bj % K) + K) % K) * 131 + ring * 17 + seg, hr = hash(id, 1, s), g = P.gap * .1;
      const sf = fbm(u, v, 24, 4, s + 5), m = ss(g, g + .02, e / K * 2 + (sf - .5) * .01);
      const pc = pick(STONE, hr), tn = .75 + .45 * fbm(u, v, 32, 3, s + id % 11);
      rgb(o, mix(.42, pc[0] * tn, m), mix(.38, pc[1] * tn, m), mix(.32, pc[2] * tn, m)); mixc(o, MOSS, P.moss * (1 - m) * ss(.4, .6, fbm(u, v, 8, 4, s + 50)));
      o.h = mix(.15, .55 + .3 * Math.sqrt(ss(g, g + .08, e / K * 2)) + .06 * (hr - .5), m); o.ro = mix(.95, .7, m);
    };
  });

def('interlock', { name: 'Interlocking pavers', g: 1, look: { depth: .04, puddle: .1, tile: 1.3 },
  p: [['units', 'Pavers per row', 2, 8, 1, 4], ['joint', 'Joint width', .02, .15, .005, .05], ['wear', 'Wear', 0, 1, .01, .3]],
  sel: [['color', 'Colour', [['grey', 'Grey'], ['red', 'Red'], ['mixed', 'Mixed'], ['charcoal', 'Charcoal']]]] },
  (P, s) => {
    const K = P.units | 0, R = K * 2, pal = { grey: [[.55, .54, .52], [.5, .49, .47], [.6, .58, .55]], red: [[.55, .3, .22], [.5, .27, .2], [.6, .35, .26]], mixed: [[.55, .3, .22], [.5, .49, .47], [.4, .38, .36], [.6, .5, .4]], charcoal: [[.25, .25, .26], [.3, .3, .3], [.22, .22, .23]] }[P.color];
    const tri = x => { const f = x - Math.floor(x); return Math.abs(f - .5) * 2 - .5; };
    return (u, v, o) => {
      const px = u * K, pyr = v * R + .22 * tri(px * 4), row = Math.floor(pyr), fy = pyr - row, off = (row & 1) * .5, pxx = px - off + .1 * tri(v * R * 2), bx = Math.floor(pxx), fx = pxx - bx;
      const e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy) - P.joint, hr = hash(((bx % K) + K) % K, ((row % R) + R) % R, s), sf = fbm(u, v, 48, 3, s + 3);
      if (e < 0) { grey(o, .45 + .1 * sf); o.h = .15; o.ro = .95; mixc(o, GRASS, .3 * ss(.5, .65, fbm(u, v, 6, 3, s + 7))); return; }
      const b = Math.pow(ss(0, .12, e), .6); col(o, pick(pal, hr), (.85 + .25 * fbm(u, v, 24, 3, s + Math.floor(hr * 50))) * (1 - .15 * (1 - b)) * (1 - .12 * P.wear * ss(.4, .7, fbm(u, v, 4, 3, s + 5))));
      o.h = .4 + .45 * b + .04 * (hr - .5) + .03 * (sf - .5); o.ro = .85;
    };
  });

def('thatch', { name: 'Thatched roof', g: 2, look: { depth: .08, puddle: 0, tile: 1.6 },
  p: [['rows', 'Courses per tile', 3, 10, 1, 5], ['age', 'Age', 0, 1, .01, .4], ['moss', 'Moss', 0, 1, .01, .3]] },
  (P, s) => {
    const R = P.rows | 0;
    return (u, v, o) => {
      const py = v * R + .25 * (fbm(u, v, 3, 3, s) - .5), row = Math.floor(py), fy = py - row, st = vn(u * 260, v * R * 4, 260, R * 4, s + (row & 7)), st2 = vn(u * 520, v * R * 8, 520, R * 8, s + 3), endc = .9 + .08 * (nz(u, v, 128, s + 4) - .5);
      let h = .25 + .5 * fy + .14 * (st - .5) + .05 * (st2 - .5); if (fy > endc) h -= .2;
      const t = .75 + .5 * st, aged = P.age; rgb(o, mix(.74, .42, aged) * t, mix(.6, .38, aged) * t, mix(.36, .31, aged) * t); shade(o, (.6 + .5 * fy) * (st < .3 ? .7 : 1));
      const ms = P.moss * ss(.5, .65, fbm(u, v, 6, 4, s + 7)) * (1 - fy * .6); mixv(o, .3, .36, .15, ms); h += .03 * ms; o.h = h; o.ro = .95;
    };
  });

const SIDC = { raw: [.55, .42, .3], white: [.85, .84, .8], red: [.52, .13, .1], grey: [.45, .44, .42], blue: [.32, .45, .58] };
def('siding', { name: 'Wood siding', g: 2, look: { depth: .022, puddle: 0, tile: 1.6 },
  p: [['boards', 'Boards per tile', 4, 16, 1, 8], ['weather', 'Weathering', 0, 1, .01, .4], ['peel', 'Peeling paint', 0, 1, .01, .2]],
  sel: [['style', 'Style', [['clap', 'Clapboard'], ['shake', 'Cedar shakes'], ['batten', 'Board and batten']]], ['color', 'Finish', [['raw', 'Raw wood'], ['white', 'White paint'], ['red', 'Barn red'], ['grey', 'Grey stain'], ['blue', 'Blue']]]] },
  (P, s) => {
    const n = P.boards | 0, fc = SIDC[P.color], painted = P.color !== 'raw';
    return (u, v, o) => {
      let h, gr, along;
      if (P.style === 'batten') { const bx = u * n, b = Math.floor(bx), fx = bx - b; gr = vn(u * n * 3, v * 2 * 1, n * 3, 2, s + b); h = .5 + .02 * (gr - .5); if (Math.abs(fx - .5) > .42) h = .75 + .03 * Math.cos((fx - .5) * 20); along = v; }
      else if (P.style === 'shake') { const py = v * n, r = Math.floor(py), fy = py - r, px = u * n * .8 + hash(r, 1, s), c = Math.floor(px + .3 * hash(Math.floor(px), r, s)), fx = px - Math.floor(px); gr = vn(u * 120, v * n * 2, 120, n * 2, s + r); h = .3 + .45 * fy + .06 * (hash(c, r, s + 2) - .5) + .04 * (gr - .5); if (Math.min(fx, 1 - fx) < .03) h -= .12; along = v; }
      else { const py = v * n, r = Math.floor(py), fy = py - r; gr = vn(u * 3, v * n * 24, 3, n * 24, s + r); h = .35 + .4 * fy + .01 * (gr - .5); along = u; }
      const t = .82 + .25 * gr; col(o, painted ? fc : SIDC.raw, t * (painted ? .97 : 1)); o.ro = painted ? .55 : .85;
      const wt = P.weather * ss(.35, .7, fbm(u, v, 5, 4, s + 5)); mixv(o, .45, .44, .42, wt * (painted ? .35 : .7)); o.ro = mix(o.ro, .9, wt);
      if (painted && P.peel > 0) { const pl = ss(.66 - .3 * P.peel, .68 - .3 * P.peel, fbm(u, v, 10, 5, s + 9)); mixv(o, .5 * (.8 + .3 * gr), .42 * (.8 + .3 * gr), .33 * (.8 + .3 * gr), pl); h -= .01 * pl; o.ro = mix(o.ro, .9, pl); }
      shade(o, .72 + .36 * cl(h * 1.4 - .1, 0, 1)); o.h = h;
    };
  });

def('facade', { name: 'Building facade', g: 2, look: { depth: .04, puddle: 0, tile: 3 },
  p: [['floors', 'Floors per tile', 2, 8, 1, 4], ['windows', 'Windows per floor', 2, 8, 1, 4], ['size', 'Window size', .3, .8, .01, .55], ['lit', 'Lit windows', 0, 1, .01, .25]],
  sel: [['wall', 'Wall', [['concrete', 'Concrete'], ['brick', 'Brick'], ['stucco', 'Stucco'], ['glass', 'Glass curtain wall']]], ['frame', 'Frames', [['white', 'White'], ['dark', 'Dark'], ['metal', 'Metal']]]] },
  (P, s) => {
    const F = P.floors | 0, Wn = P.windows | 0, br = P.wall === 'brick' ? REG.brickwall({ bricks: Wn * 3, joint: .09, wear: .2, soot: .25, salt: 0, bond: 'running', color: 'red' }, s) : null, fr = { white: [.85, .85, .82], dark: [.12, .12, .13], metal: [.55, .57, .6] }[P.frame], glass = P.wall === 'glass';
    return (u, v, o) => {
      const fx = (u * Wn) % 1, fy = (v * F) % 1, ix = Math.floor(u * Wn), iy = Math.floor(v * F), hr = hash(ix, iy, s);
      if (br) br(u, v, o); else if (P.wall === 'stucco') { earth(o, u, v, s, [[.66, .6, .52], [.75, .7, .62], [.82, .78, .7]], .6); o.h = .6; o.ro = .9; } else { earth(o, u, v, s, SOILC.grey, .5); lift(o, .08); o.h = .6; o.ro = .85; if (Math.abs(fx - .5) > .49 || fy < .01) { o.h = .55; shade(o, .7); } }
      const hw = P.size * .5, wy0 = glass ? .03 : .18, wy1 = glass ? .97 : wy0 + P.size * .9, inX = Math.abs(fx - .5) < (glass ? .48 : hw), inY = fy > wy0 && fy < wy1;
      if (!glass && fy < .035) { shade(o, .85); o.h = .66; }
      if (inX && inY) {
        const ex = Math.min((glass ? .48 : hw) - Math.abs(fx - .5), fy - wy0, wy1 - fy), frame = ex < .03, mull = !glass && Math.abs(fx - .5) < .012;
        if (frame || mull) { col(o, fr, .95); o.h = .52; o.ro = .4; }
        else { const lit = hash(ix, iy, s + 5) < P.lit, g = (fy - wy0) / (wy1 - wy0); if (lit) rgb(o, .9, .72, .42); else rgb(o, .12 + .1 * g + .05 * hr, .16 + .12 * g + .05 * hr, .22 + .14 * g + .05 * hr); o.h = .38; o.ro = lit ? .6 : .05; }
      } else if (!glass && inX && fy >= wy1 && fy < wy1 + .035) { col(o, fr, .8); o.h = .72; o.ro = .7; }
    };
  });

def('mossycliff', { name: 'Mossy cliff', g: 13, look: { depth: .1, puddle: 0, tile: 2.5 },
  p: [['moss', 'Moss', 0, 1, .01, .6], ['grass', 'Grass in cracks', 0, 1, .01, .4]] },
  (P, s) => {
    const rf = REG.rockface({ fractures: .6, lichen: .2, rock: 'granite' }, s), L = [cells(18, s + 1, 1), cells(26, s + 2, 1)], cg = [.26, .36, .12], ct = [.48, .54, .24];
    return (u, v, o) => {
      rf(u, v, o); const low = ss(.45, .25, o.h), m = P.moss * ss(.45, .62, fbm(u, v, 6, 4, s + 3) + .3 * low);
      if (m > 0) { const t = .7 + .5 * nz(u, v, 192, s + 4); mixv(o, .27 * t, .33 * t, .13 * t, m); o.h += .03 * m; o.ro = mix(o.ro, .95, m); }
      grassOver(o, u, v, s, L, P.grass * low, cg, ct);
    };
  });

const MOONC = { grey: [[.3, .3, .3], [.45, .45, .44], [.58, .57, .55]], mars: [[.36, .2, .12], [.55, .32, .2], [.68, .44, .3]], dark: [[.12, .12, .12], [.2, .2, .2], [.3, .3, .29]] };
def('moon', { name: 'Moon and planet surface', g: 13, look: { depth: .08, puddle: 0, tile: 3 },
  p: [['craters', 'Craters', 0, 1, .01, .6], ['size', 'Crater size', .5, 2, .01, 1], ['rays', 'Ejecta brightness', 0, 1, .01, .4]],
  sel: [['tone', 'Surface', [['grey', 'Lunar grey'], ['mars', 'Mars red'], ['dark', 'Dark basalt']]]] },
  (P, s) => {
    const sz = P.size, L = [cells(Math.max(2, Math.round(3 / sz)), s + 1, .9), cells(Math.max(3, Math.round(7 / sz)), s + 2, .9), cells(Math.max(6, Math.round(16 / sz)), s + 3, .9), cells(Math.max(12, Math.round(36 / sz)), s + 4, .9)], pal = MOONC[P.tone];
    return (u, v, o) => {
      earth(o, u, v, s, pal, .7); let h = .55 + .1 * (fbm(u, v, 4, 5, s + 5) - .5) + .01 * (nz(u, v, 256, s + 6) - .5);
      for (let k = 0; k < 4; k++) {
        vor(L[k], u, v); if (hash(VID, 1, s + k) >= P.craters * (.45 + .15 * k)) continue;
        const R = .32 * (.6 + .6 * hash(VID, 2, s + k)), x = V1 / R; if (x >= 1.7) continue;
        const dep = .3 - .06 * k, bowl = x < 1 ? -(1 - x * x) : 0, rim = Math.exp(-(((x - 1) / .18) ** 2)); h += dep * (bowl * .8 + rim * .35); shade(o, 1 - .35 * (x < 1 ? (1 - x) * (1 - x) : 0) * (k < 3 ? 1 : .6)); lift(o, .1 * rim);
        const ang = Math.atan2(v * L[k].n - VCY, u * L[k].n - VCX), ray = P.rays * ss(1.7, 1, x) * (x > 1 ? Math.pow(Math.abs(Math.sin(ang * (5 + 4 * hash(VID, 3, s + k)))), 6) : 0) * (k < 2 ? 1 : .5); lift(o, .12 * ray); if (x < 1) shade(o, 1 - .12 * (1 - x));
      }
      o.h = h; o.ro = .95;
    };
  });

const GRAN = { pink: [[.62, .48, .44], [.78, .6, .55], [.85, .82, .8], [.08, .08, .08]], grey: [[.6, .6, .6], [.85, .85, .84], [.4, .4, .42], [.06, .06, .06]], black: [[.07, .07, .08], [.12, .12, .13], [.45, .45, .5], [.75, .72, .6]], gold: [[.72, .6, .38], [.82, .72, .5], [.5, .4, .3], [.12, .1, .08]] };
def('granite', { name: 'Polished granite', g: 11, look: { depth: .005, puddle: 0, tile: .8 },
  p: [['grain', 'Crystals across', 10, 60, 1, 28], ['polish', 'Polish', 0, 1, .01, .8]],
  sel: [['stone', 'Stone', [['grey', 'Salt and pepper'], ['pink', 'Pink'], ['black', 'Black galaxy'], ['gold', 'Gold']]]] },
  (P, s) => {
    const g = P.grain | 0, C1 = cells(g, s + 1, 1), C2 = cells(Math.round(g * 1.6), s + 2, 1), C3 = cells(Math.round(g * 2.6), s + 3, 1), pal = GRAN[P.stone];
    return (u, v, o) => {
      vor(C1, u, v); col(o, pal[0], .85 + .3 * hash(VID, 1, s)); let e = (V2 - V1) * .5;
      vor(C2, u, v); if (hash(VID, 1, s + 1) < .45) { const m = ss(.03, .1, (V2 - V1) * .5); mixc(o, pal[hash(VID, 2, s) < .6 ? 1 : 2], m); }
      vor(C3, u, v); if (hash(VID, 1, s + 2) < .3) { const m = ss(.05, .15, (V2 - V1) * .5); mixc(o, pal[3], m); if (P.stone === 'black') lift(o, .08 * m); }
      o.h = .6 + .004 * nz(u, v, 256, s + 4) - .004 * ss(.04, 0, e); o.ro = mix(.6, .04, P.polish);
    };
  });

const TRAV = { travertine: [[.78, .7, .58], [.68, .6, .48], [.86, .8, .7], [.6, .5, .38]], onyx: [[.9, .82, .6], [.75, .55, .3], [.95, .92, .82], [.55, .38, .2]], agate: [[.55, .3, .25], [.8, .65, .55], [.35, .2, .2], [.9, .85, .8]] };
def('travertine', { name: 'Travertine and onyx', g: 11, look: { depth: .015, puddle: 0, tile: 1.2 },
  p: [['bands', 'Bands per tile', 4, 30, 1, 14], ['warp', 'Swirl', 0, 1, .01, .5], ['pores', 'Pores', 0, 1, .01, .4], ['tiles', 'Tiles per row (1 = slab)', 1, 4, 1, 2]],
  sel: [['stone', 'Stone', [['travertine', 'Travertine'], ['onyx', 'Honey onyx'], ['agate', 'Red agate']]]] },
  (P, s) => {
    const pal = TRAV[P.stone], k = P.bands | 0, C = cells(40, s + 6, 1), n = P.tiles | 0;
    return (u, v, o) => {
      const w = P.warp * (fbm(u, v, 2, 5, s + 1) - .5) * 2, ph = v * k + w * k * .25 + .3 * (fbm(u, v, 6, 3, s + 2) - .5), f = ph - Math.floor(ph), bi = ((Math.floor(ph) % k) + k) % k, hr = hash(bi, 1, s), fine = .5 + .5 * Math.sin(ph * 2 * Math.PI * 5);
      col(o, pick(pal, hr), .9 + .12 * fine + .08 * (fbm(u, v, 24, 3, s + 3) - .5)); mixc(o, pal[(Math.floor(hr * 4) + 1) % 4], ss(.85, 1, f) * .6);
      let h = .6 + .003 * fine; o.ro = .15;
      if (P.stone === 'travertine') { vor(C, u, v, 2.5); if (hash(VID, 1, s) < P.pores * .4) { const p = ss(.2, .08, V1); h -= .1 * p; shade(o, 1 - .5 * p); o.ro = mix(o.ro, .9, p); } }
      if (n > 1) { const d = Math.min((u * n) % 1, 1 - (u * n) % 1, (v * n) % 1, 1 - (v * n) % 1) / n, gr = ss(.0025, .001, d); h -= .2 * gr; mixv(o, .7, .67, .6, gr); }
      o.h = h;
    };
  });

const SETTS = { royal: [[[.62, .08, .1], 8], [[.06, .1, .3], 4], [[.06, .25, .12], 6], [[.9, .8, .2], 1], [[.06, .1, .3], 4]], black: [[[.72, .1, .1], 6], [[.06, .06, .06], 6]], forest: [[[.08, .25, .12], 8], [[.05, .1, .25], 6], [[.06, .06, .06], 2], [[.88, .82, .4], 1]], gingham: [[[.92, .92, .9], 4], [[.7, .12, .12], 4]], blue: [[[.92, .92, .9], 4], [[.15, .28, .62], 4]] };
const settCol = (st, p) => { let tot = 0; for (const a of st) tot += a[1]; let x = ((p % tot) + tot) % tot; for (const a of st) { if (x < a[1]) return a[0]; x -= a[1]; } return st[0][0]; };
def('plaid', { name: 'Plaid and gingham', g: 12, look: { depth: .02, puddle: 0, tile: .6 },
  p: [['repeat', 'Pattern repeats', 1, 4, 1, 2], ['fuzz', 'Wool fuzz', 0, 1, .01, .4]],
  sel: [['sett', 'Pattern', [['royal', 'Royal tartan'], ['black', 'Buffalo check'], ['forest', 'Forest tartan'], ['gingham', 'Red gingham'], ['blue', 'Blue gingham']]]] },
  (P, s) => {
    const st = SETTS[P.sett]; let tot = 0; for (const a of st) tot += a[1]; const k = tot * (P.repeat | 0) * (P.sett === 'gingham' || P.sett === 'blue' ? 1 : 2), twill = !(P.sett === 'gingham' || P.sett === 'blue');
    return (u, v, o) => {
      const X = u * k * 2, Y = v * k * 2, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, top = twill ? (((ix - iy) % 4 + 4) % 4) < 2 : ((ix + iy) & 1) === 0;
      const c = top ? settCol(st, ix >> 1) : settCol(st, iy >> 1), pr = top ? Math.sin(Math.PI * fx) : Math.sin(Math.PI * fy), fz = P.fuzz * (nz(u, v, 384, s + 2) - .5);
      col(o, c, (.78 + .25 * pr + .3 * fz)); o.h = .45 + .25 * pr + .05 * fz; o.ro = .95;
    };
  });

def('wicker', { name: 'Wicker and rattan', g: 12, look: { depth: .05, puddle: 0, tile: .6 },
  p: [['strands', 'Strands per tile', 4, 20, 1, 8], ['gap', 'Gaps', 0, 1, .01, .3]],
  sel: [['weave', 'Weave', [['basket', 'Basket'], ['plain', 'Plain'], ['herring', 'Diagonal']]], ['tone', 'Tone', [['natural', 'Natural'], ['dark', 'Dark stained'], ['white', 'White painted']]]] },
  (P, s) => {
    const k = P.strands | 0, c = { natural: [.68, .52, .32], dark: [.32, .2, .12], white: [.86, .84, .78] }[P.tone];
    return (u, v, o) => {
      const X = u * k, Y = v * k, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy;
      const top = P.weave === 'basket' ? (((ix >> 1) + (iy >> 1)) & 1) === 0 : P.weave === 'plain' ? ((ix + iy) & 1) === 0 : (((ix + iy) % 4 + 4) % 4) < 2;
      const gp = .5 - .1 * P.gap, wx = ss(gp, gp - .06, Math.abs(fx - .5)), wy = ss(gp, gp - .06, Math.abs(fy - .5));
      const lane = top ? wx : wy; if (lane < .05 && (top ? wy : wx) < .05) { col(o, c, .15); o.h = .05; o.ro = .9; return; }
      const across = top ? fx : fy, along = top ? fy : fx, ridge = .5 + .5 * Math.sin(across * Math.PI * 6), bend = Math.sin(Math.PI * along);
      col(o, c, (.75 + .2 * ridge + .1 * bend) * (.9 + .2 * nz(u, v, 256, s + 2))); o.h = .4 + .3 * bend * lane + .04 * ridge; o.ro = P.tone === 'white' ? .5 : .6;
    };
  });

def('fracturedice', { name: 'Fractured ice', g: 8, look: { depth: .03, puddle: 0, tile: 1.2 },
  p: [['cells', 'Fragments across', 3, 14, 1, 7], ['glow', 'Fracture brightness', 0, 1, .01, .7], ['depth', 'Depth darkness', 0, 1, .01, .5]],
  sel: [['tint', 'Tint', [['grey', 'Grey'], ['teal', 'Teal'], ['blue', 'Blue']]]] },
  (P, s) => {
    const C = cells(P.cells | 0, s, .95), C2 = cells((P.cells | 0) * 3, s + 1, .95), base = { grey: [.25, .28, .3], teal: [.16, .3, .28], blue: [.2, .32, .45] }[P.tint];
    return (u, v, o) => {
      vor(C, u, v); const e = V2 - V1, hr = hash(VID, 1, s); vor(C2, u, v); const e2 = V2 - V1;
      const glow = P.glow * (Math.exp(-e / .06) + .45 * Math.exp(-e2 / .04)), d = fbm(u, v, 6, 4, s + 2), inner = 1 - P.depth * (.5 + .5 * (1 - Math.min(1, e * 3)));
      col(o, base, (.8 + .4 * hr) * inner * (.85 + .3 * d)); mixv(o, .9, .95, .97, Math.min(1, glow)); o.h = .6 - .03 * Math.exp(-e / .02) + .01 * (d - .5); o.ro = .05 + .25 * Math.min(1, glow);
    };
  });

/* =====================================================================
   Biome catalogue (drives the category dropdown)
   ===================================================================== */
const BIOMES = [
  ['Snow', ['powder', 'snowprints', 'sastrugi', 'melting', 'skitracks', 'snowroad']],
  ['Ice and water', ['ice', 'fracturedice', 'frozenleaves', 'glacier', 'hoarfrost', 'blackice', 'rink']],
  ['Desert', ['dunes', 'desertpave', 'sand', 'mud', 'clay']],
  ['Beach and coast', ['wetbeach', 'sandprints', 'seaweed', 'pebbles', 'seafloor']],
  ['Grass and meadow', ['lawn', 'meadow', 'savanna', 'patchy', 'grassrocks', 'grasspave']],
  ['Forest', ['leaflitter', 'pineneedles', 'treeroots', 'mosscarpet', 'mulch', 'bark']],
  ['Swamp', ['lilypads', 'duckweed', 'peatbog', 'reedbed', 'swamproots', 'trampled']],
  ['Dirt and farmland', ['footpath', 'ploughed', 'rocky', 'dirt', 'mudroad', 'gravelroad']],
  ['Rock and mountain', ['cliff', 'rockface', 'mossycliff', 'scoria', 'lava', 'crystals', 'moon', 'gravel']],
  ['Roads', ['road', 'zebra', 'parking', 'manhole', 'speedbump', 'brickroad', 'concreteroad', 'tramtrack', 'rail']],
  ['Paving', ['cobble', 'fancobble', 'pavers', 'interlock', 'hex', 'slabs', 'tactile', 'flagstone', 'planks']],
  ['Walls', ['brickwall', 'wall', 'ashlar', 'cmu', 'stucco', 'formwork', 'logs', 'chippedpaint', 'siding', 'facade']],
  ['Roofs', ['roof', 'shingles', 'slate', 'thatch', 'corrugated']],
  ['Floors and interior', ['tiles', 'parquet', 'floorboards', 'carpet', 'terrazzo', 'marble', 'granite', 'travertine', 'mosaic', 'rubberfloor']],
  ['Industrial', ['plate', 'grating', 'perforated', 'welded', 'rivets', 'circuit', 'hazard', 'tyre', 'scifi']],
  ['Fabric and leather', ['burlap', 'plaid', 'leather', 'quilted', 'wicker']],
  ['Organic and fantasy', ['scales', 'honeycomb', 'organic']],
  ['From a photo', ['image']]];
/* how much crevice shading to bake into the colour map, per biome (scanned textures carry it) */
const CAVITY = { Snow: .25, 'Ice and water': .15, Desert: .4, 'Beach and coast': .4, 'Grass and meadow': .5, Forest: .55, Swamp: .45, 'Dirt and farmland': .5, 'Rock and mountain': .5, Roads: .3, Paving: .4, Walls: .35, Roofs: .4, 'Floors and interior': .1, Industrial: .25, 'Fabric and leather': .3, 'Organic and fantasy': .35, 'From a photo': 0 };

/* =====================================================================
   Photo input (not a procedural preset; handled separately)
   ===================================================================== */
META.push({ id: 'image', name: 'Your image', g: 15, look: { depth: .05, puddle: 0, tile: 1.5 },
  p: [['fine', 'Fine detail', 0, 1.5, .01, .6], ['mid', 'Medium detail', 0, 1.5, .01, .9], ['large', 'Large shapes', 0, 1.5, .01, .5], ['smooth', 'Smoothing', 0, 6, .1, 1], ['curve', 'Height curve', .4, 2.5, .01, 1], ['rough', 'Roughness', 0, 1, .01, .75]],
  sel: [['src', 'Height from', [['albedo', 'Colour photo'], ['normal', 'Normal map'], ['height', 'Height map']]], ['invert', 'Invert height', [['no', 'No'], ['yes', 'Yes']]], ['seam', 'Make seamless', [['no', 'No'], ['yes', 'Yes']]], ['nfmt', 'Uploaded normal is', [['gl', 'OpenGL (Y+)'], ['dx', 'DirectX (Y−)']]]] });

/* ---------- image processing ---------- */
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
function fft1(re, im, n, inv) {
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(a), wi = Math.sin(a), hl = len >> 1; for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < hl; k++) { const p = i + k, q = p + hl, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function fft2(re, im, N, inv) {
  const r = new Float64Array(N), m = new Float64Array(N);
  for (let y = 0; y < N; y++) { const o = y * N; for (let x = 0; x < N; x++) { r[x] = re[o + x]; m[x] = im[o + x]; } fft1(r, m, N, inv); for (let x = 0; x < N; x++) { re[o + x] = r[x]; im[o + x] = m[x]; } }
  for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) { r[y] = re[y * N + x]; m[y] = im[y * N + x]; } fft1(r, m, N, inv); for (let y = 0; y < N; y++) { re[y * N + x] = r[y]; im[y * N + x] = m[y]; } }
}
/* Frankot–Chellappa: least-squares integrable height from a (GL, green-up) normal map */
function heightFromNormals(nm, N) {
  const T = N * N, pr = new Float64Array(T), pi = new Float64Array(T), qr = new Float64Array(T), qi = new Float64Array(T);
  for (let i = 0; i < T; i++) { const nx = nm[i * 4] / 127.5 - 1, ny = nm[i * 4 + 1] / 127.5 - 1, nzz = Math.max(.05, nm[i * 4 + 2] / 127.5 - 1); pr[i] = -nx / nzz; qr[i] = ny / nzz; }
  fft2(pr, pi, N, false); fft2(qr, qi, N, false);
  for (let y = 0; y < N; y++) { const wy = 2 * Math.PI * (y < N / 2 ? y : y - N) / N; for (let x = 0; x < N; x++) { const wx = 2 * Math.PI * (x < N / 2 ? x : x - N) / N, d = wx * wx + wy * wy, i = y * N + x; if (d === 0) { pr[i] = pi[i] = 0; continue; } const re = (wx * pi[i] + wy * qi[i]) / d, im = -(wx * pr[i] + wy * qr[i]) / d; pr[i] = re; pi[i] = im; } }
  fft2(pr, pi, N, true); const h = new Float32Array(T); for (let i = 0; i < T; i++) h[i] = pr[i]; pnorm(h); return h;
}
function seamless(a, N, ch) { const o = new Float32Array(a.length), hN = N >> 1; for (let y = 0; y < N; y++) { const ey = ss(.25, .5, Math.abs(y / N - .5)); for (let x = 0; x < N; x++) { const ex = ss(.25, .5, Math.abs(x / N - .5)), w = 1 - (1 - ex) * (1 - ey), i = y * N + x, j = ((y + hN) % N) * N + (x + hN) % N; for (let c = 0; c < ch; c++) o[i * ch + c] = a[i * ch + c] * (1 - w) + a[j * ch + c] * w; } } return o; }
function genImage(N, P, px, seed, roadP) {
  Y0 = 0; Y1 = N; const M = px.alb ? G(N) : run('road', N, roadP, seed);
  if (px.alb) { const d = px.alb; for (let i = 0; i < N * N; i++) { M.alb[i * 3] = d[i * 4] / 255; M.alb[i * 3 + 1] = d[i * 4 + 1] / 255; M.alb[i * 3 + 2] = d[i * 4 + 2] / 255; } }
  if (P.seam === 'yes') M.alb = seamless(M.alb, N, 3);
  const flipN = d => { const nm = new Uint8Array(d); if (P.nfmt === 'dx') for (let i = 0; i < N * N; i++) nm[i * 4 + 1] = 255 - nm[i * 4 + 1]; return nm; };
  let h;
  if (P.src === 'normal' && px.nrm) { M.nup = flipN(px.nrm); h = heightFromNormals(M.nup, N); }
  else if (P.src === 'height' && px.hgt) { const d = px.hgt; h = new Float32Array(N * N); for (let i = 0; i < N * N; i++) h[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; if (P.seam === 'yes') h = seamless(h, N, 1); }
  else {
    const Lm = new Float32Array(N * N); for (let i = 0; i < N * N; i++) Lm[i] = .299 * M.alb[i * 3] + .587 * M.alb[i * 3 + 1] + .114 * M.alb[i * 3 + 2];
    const b1 = blur(Lm, N, N / 512), b2 = blur(Lm, N, N / 96), b3 = blur(Lm, N, N / 24), b4 = blur(Lm, N, N / 6); h = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) h[i] = P.fine * (b1[i] - b2[i]) * 2 + P.mid * (b2[i] - b3[i]) + P.large * (b3[i] - b4[i]);
  }
  if (P.smooth > 0) h = blur(h, N, P.smooth * N / 512); if (P.invert === 'yes') for (let i = 0; i < h.length; i++) h[i] = -h[i];
  pnorm(h); for (let i = 0; i < h.length; i++) h[i] = Math.pow(h[i], P.curve); M.h = h;
  if (px.nrm && P.src !== 'normal') M.nup = flipN(px.nrm);
  for (let i = 0; i < N * N; i++) M.r[i] = cl(P.rough + .15 * (.5 - h[i]), 0, 1); M.img = true; return M;
}
/* half-float mip chain, rows flipped for upload */
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function toHalf(v) { f32[0] = v; const x = u32[0], sg = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff; if (e <= 0) { if (e < -10) return sg; return sg | ((m | 0x800000) >>> (14 - e)); } if (e >= 31) return sg | 0x7c00; return sg | (e << 10) | (m >>> 13); }
function hmips(h, N) {
  let cur = new Float32Array(N * N); for (let y = 0; y < N; y++) cur.set(h.subarray(y * N, y * N + N), (N - 1 - y) * N);
  const lv = []; let n = N;
  for (;;) { const hf = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) hf[i] = toHalf(cur[i]); lv.push(hf); if (n === 1) break; const m = n >> 1, nx = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const a = 2 * y * n + 2 * x; nx[y * m + x] = (cur[a] + cur[a + 1] + cur[a + n] + cur[a + n + 1]) * .25; } cur = nx; n = m; }
  return lv;
}

/* ---------- message protocol ---------- */
self.onmessage = e => {
  const m = e.data;
  try {
    if (m.type === 'meta') { postMessage({ id: m.id, groups: GROUPS, presets: META, biomes: BIOMES, cavity: CAVITY }); return; }
    if (m.type === 'gen') {
      let M; if (m.preset === 'image') M = genImage(m.N, m.P, m.px, m.seed, m.roadP); else { Y0 = m.y0; Y1 = m.y1; M = run(m.preset, m.N, m.P, m.seed); }
      const tr = [M.alb.buffer, M.h.buffer, M.r.buffer]; if (M.nup) tr.push(M.nup.buffer);
      postMessage({ id: m.id, alb: M.alb, h: M.h, r: M.r, nup: M.nup || null, img: !!M.img }, tr); return;
    }
    if (m.type === 'post') { const occ = occlusion(m.h, m.N), nrm = m.nup ? null : normals(m.h, m.N, m.D), mips = hmips(m.h, m.N), tr = [occ.buffer, ...mips.map(a => a.buffer)]; if (nrm) tr.push(nrm.buffer); postMessage({ id: m.id, occ, nrm, mips }, tr); return; }
    if (m.type === 'nrm') { const nrm = normals(m.h, m.N, m.D); postMessage({ id: m.id, nrm }, [nrm.buffer]); }
  } catch (err) { postMessage({ id: m.id, error: String((err && err.message) || err) }); }
};

;return { GROUPS, META, defaults(id){ const p=META.find(m=>m.id===id), o={}; if(!p) return o; for(const a of p.p||[]) o[a[0]]=a[5]; for(const a of p.sel||[]) o[a[0]]=a[2][0][0]; return o; },
  gen(id,N,seed){ Y0=0; Y1=N; return run(id,N,this.defaults(id),seed); }, post(h,N,D){ return { occ:occlusion(h,N), nrm:normals(h,N,D) }; } }; };
const PTG=PTG_MAKE({},function(){});   /* v187: the library is a named function, so its source can be shipped to a worker thread (ground texture layers: engine/core/pe_bg_jobs.js) */
