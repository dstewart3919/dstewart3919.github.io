/* Building texture worker. Loads the Parallax Texture Generator library, then adds materials made for buildings.
   The library's materials are square tiles with heights from 0 to 1. The ones here work in metres: every
   coordinate, joint width and relief depth is a real size, and a tile can be any width and height.
   Each material: B[id] = (P, seed) => pixel(x, y, o), x right and y up in metres, writing
     o.r o.g o.b  colour (sRGB 0..1)     o.h  height in metres above the wall plane
     o.ro roughness   o.m metal   o.gl  0 wall, .5 opaque glass, 1 clear glass   o.em  glow   o.a  coverage (cut-outs) */
importScripts('../vendor/parallax-texture-generator/lib.js', './texpack.js');

const TAU = Math.PI * 2, B = {};
let EJ = 1, MS = 0;                                  // for the close-up finishes: distance inside the current unit, its random number, stone trim
let W = 1, H = 1, PW = .01;                                  // tile size, and metres per texel
const frac = (x) => x - Math.floor(x);
/* fast tiling value noise: same idea as the library's vn(), but with table lookups in place of hashing */
const BGP = new Uint16Array(4096), BGV = new Float32Array(4096); { const r = rng(4242), a = Array.from({ length: 2048 }, (_, i) => i); for (let i = 2047; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } for (let i = 0; i < 4096; i++) { BGP[i] = a[i & 2047]; BGV[i] = i < 2048 ? r() : BGV[i & 2047]; } }
function vq(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; let x0 = xi % px, y0 = yi % py; if (x0 < 0) x0 += px; if (y0 < 0) y0 += py; const x1 = x0 + 1 === px ? 0 : x0 + 1, y1 = y0 + 1 === py ? 0 : y0 + 1;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = BGP[(x0 + s) & 2047], b = BGP[(x1 + s) & 2047], q = y0 & 2047, w = y1 & 2047, A = BGV[a + q], B2 = BGV[b + q], C = BGV[a + w], D = BGV[b + w]; return A + (B2 - A) * u + (C - A) * v + (A - B2 - C + D) * u * v;
}
/* tiling fractal noise with a frequency in cycles per metre; octaves too fine for the texture are left out */
function mf(x, y, f, oc, s) {
  let a = .5, t = 0, n = 0;
  for (let i = 0; i < oc; i++) { if (i && f * PW > .6) break; const px = Math.max(1, Math.round(W * f)), py = Math.max(1, Math.round(H * f)); t += a * vq(x / W * px, y / H * py, px, py, s + i * 131); n += a; a *= .5; f *= 2; }
  return t / n;
}
const m2 = (x, y, fx, fy, s) => { const px = Math.max(1, Math.round(W * fx)), py = Math.max(1, Math.round(H * fy)); return vq(x / W * px, y / H * py, px, py, s); };   // one octave, stretched
const edge = (d) => ss(-PW * .6, PW * .6, d);                // antialiased inside test for a distance in metres
const wrapN = (i, n) => ((i % n) + n) % n;
const reset = (o) => { o.h = 0; o.ro = .85; o.m = 0; o.gl = 0; o.em = 0; o.a = 1; };

/* ---------- lettering: drawn once to a small canvas, then sampled as a mask ---------- */
const TEXT = new Map();
function textMask(str, asp, font) {
  const key = str + '|' + asp.toFixed(2) + '|' + font; if (TEXT.has(key)) return TEXT.get(key);
  const h = 256, w = Math.max(64, Math.min(3072, Math.round(h * asp))); let d = null;
  try {
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const fam = font === 'serif' ? 'Georgia, "Times New Roman", serif' : '"Arial Narrow", Arial, Helvetica, sans-serif'; let px = 240; g.font = `700 ${px}px ${fam}`;
    const mw = g.measureText(str).width; if (mw > w * .94) px *= w * .94 / mw; g.font = `700 ${px}px ${fam}`; g.fillText(str, w / 2, h / 2 + px * .355);
    const im = g.getImageData(0, 0, w, h).data; d = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) d[i] = im[i * 4 + 3];
  } catch (e) { d = null; }                                  // no OffscreenCanvas: signs stay blank
  const f = !d ? () => 0 : (u, v) => { if (u <= 0 || v <= 0 || u >= 1 || v >= 1) return 0; const x = u * w - .5, y = (1 - v) * h - .5, x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), a = x - x0, b = y - y0; return ((d[y0 * w + x0] * (1 - a) + d[y0 * w + x1] * a) * (1 - b) + (d[y1 * w + x0] * (1 - a) + d[y1 * w + x1] * a) * b) / 255; };
  TEXT.set(key, f); return f;
}

/* =====================================================================
   Wall finishes: FIN[kind](spec, seed) => (x, y, o)
   ===================================================================== */
const FIN = {
  brick(w, s) {
    const rows = 2 * Math.max(1, Math.round(H / .15)), rh = H / rows, n = Math.max(1, Math.round(W / .225)), bw = W / n, jw = Math.max(.011, PW * 1.05), k = Math.min(1, .35 + .65 * .011 / jw), pal = w.pal, jc = w.jc || [.5, .48, .44];
    return (x, y, o) => {
      const r = Math.floor(y / rh), fy = y - r * rh, xx = x - (r & 1 ? bw * .5 : 0), c = Math.floor(xx / bw), fx = xx - c * bw, id = wrapN(c, n), hr = hash(id, r, s), h2 = hash(id, r, s + 1);
      const e = Math.min(fx, bw - fx, fy, rh - fy) - jw * .5, m = ss(-PW * .5, PW * .5 + .004, e), g = mf(x, y, 9, 4, s + 3); EJ = e; EI = h2;
      col(o, pick(pal, hr), (.8 + .34 * g) * (.84 + .3 * h2)); const mt = .82 + .3 * mf(x, y, 20, 2, s + 4), q = (1 - m) * k; mixv(o, jc[0] * mt, jc[1] * mt, jc[2] * mt, q);
      o.h = -.014 * (1 - m) + .008 * (hr - .5) * m + .004 * (g - .5); o.ro = .86 + .08 * (1 - m);
    };
  },
  siding(w, s) {
    const rows = Math.max(1, Math.round(H / (w.lap || .16))), rh = H / rows, c = w.col;
    return (x, y, o) => {
      const r = Math.floor(y / rh), f = y / rh - r, hr = hash(r, 1, s), g = m2(x + hr * 9, y, 3, 170, s + 2), jx = hash(r, 2, s) * W, dj = Math.abs(x - jx); EJ = f * rh; EI = hash(r, 4, s);
      col(o, c, (.9 + .12 * g) * (.95 + .1 * hr) * (1 - .42 * ss(1 - Math.max(.09, PW * 1.2 / rh), 1, f))); o.h = .02 * (1 - f) + .003 * (g - .5) + .005 * (hr - .5); if (dj < Math.max(.003, PW * .5)) { shade(o, .7); o.h -= .006; } o.ro = .62;
    };
  },
  batten(w, s) {
    const n = Math.max(1, Math.round(W / (w.pitch || .3))), p = W / n, c = w.col;
    return (x, y, o) => {
      const i = Math.floor(x / p), fx = x - i * p, d = .025 - Math.abs(fx - p / 2), b = edge(d), hr = hash(i, 3, s), g = m2(x, y + hr * 7, 130, 1.4, s + 2), k = m2(x, y, 14, 1.1, s + 6); EI = hr;
      col(o, c, (.76 + .34 * g) * (.86 + .24 * hr) * (.86 + .24 * k) * (1 - .3 * ss(.012, 0, Math.abs(d)) * (1 - b))); o.h = .022 * b + .002 * (g - .5); o.ro = .82;
    };
  },
  stucco(w, s) {
    const c = w.col; return (x, y, o) => { const a = mf(x, y, 1.1, 4, s), f = mf(x, y, 45, 3, s + 1), l = ss(.94, .99, 1 - Math.abs(2 * mf(x + .3 * a, y, .9, 4, s + 5) - 1)) * ss(.5, .7, mf(x, y, .6, 2, s + 6)); col(o, c, .84 + .2 * a + .1 * (f - .5)); shade(o, 1 - .28 * l); o.h = .008 * (f - .5) + .009 * (a - .5) - .007 * l; o.ro = .92; };
  },
  concrete(w, s) {
    const nx = Math.max(1, Math.round(W / (w.pw || 3))), ny = Math.max(1, Math.round(H / (w.ph || 1.8))), pw = W / nx, ph = H / ny, jw = Math.max(.014, PW), c = w.col, ties = w.ties !== false;
    return (x, y, o) => {
      const i = Math.floor(x / pw), j = Math.floor(y / ph), fx = x - i * pw, fy = y - j * ph, hr = hash(wrapN(i, nx), wrapN(j, ny), s), a = mf(x, y, .8, 5, s + 1), f = mf(x, y, 22, 3, s + 2), pit = nz(x / W, y / H, Math.max(8, Math.round(W * 26)), s + 3);
      col(o, c, .8 + .26 * a + .08 * (f - .5) + .08 * (hr - .5)); o.h = .005 * (f - .5) + .007 * (hr - .5) + .009 * (a - .5); o.ro = .88;
      if (pit > .93) { o.h -= .008; shade(o, .82); }
      const d = Math.min(fx, pw - fx, fy, ph - fy), jn = 1 - edge(d - jw * .5); EJ = d - jw * .5; EI = hr; o.h -= .017 * jn; shade(o, 1 - .42 * jn);
      if (ties) { const tx = Math.abs(fx - pw * .5) - pw * .25, ty = Math.abs(fy - ph * .5) - ph * .25, q = edge(.022 - Math.hypot(tx, ty)); o.h -= .022 * q; shade(o, 1 - .5 * q); }
    };
  },
  stone(w, s) {
    const bh0 = w.bh || .45, rows = 2 * Math.max(1, Math.round(H / bh0 / 2)), rh = H / rows, n = Math.max(1, Math.round(W / (w.bw || .9))), bw = W / n, c = w.col, ru = w.rustic || 0, jw = ru ? .03 : Math.max(.008, PW * .8);
    return (x, y, o) => {
      const r = Math.floor(y / rh), fy = y - r * rh, xx = x - (r & 1 ? bw * .5 : 0), q = Math.floor(xx / bw), fx = xx - q * bw, id = wrapN(q, n), hr = hash(id, r, s), e = Math.min(fx, bw - fx, fy, rh - fy) - jw * .5, m = edge(e), a = mf(x, y, 1.6, 5, s + 1), f = mf(x, y, 30, 2, s + 2); EJ = e; EI = hash(id, r, s + 5);
      col(o, c, (.8 + .24 * a + .07 * (f - .5)) * (.92 + .16 * hr)); shade(o, 1 - (ru ? .5 : .34) * (1 - m)); o.h = -(ru ? .035 : .013) * (1 - (ru ? ss(0, .03, e) : ss(-.002, .007, e))) + .005 * (f - .5) + .009 * (hr - .5) * m + .006 * (a - .5) + (ru ? .012 * (mf(x, y, 5, 3, s + 7) - .5) * m : 0); o.ro = .84;
    };
  },
  metal(w, s) {                                              // flat composite panels with open joints
    const nx = Math.max(1, Math.round(W / (w.pw || 1.5))), ny = Math.max(1, Math.round(H / (w.ph || 1.2))), pw = W / nx, ph = H / ny, jw = Math.max(.012, PW), c = w.col, mt = w.m == null ? .85 : w.m, ro = w.ro == null ? .38 : w.ro;
    return (x, y, o) => {
      const i = Math.floor(x / pw), j = Math.floor(y / ph), fx = x - i * pw, fy = y - j * ph, hr = hash(wrapN(i, nx), wrapN(j, ny), s), ed = Math.min(fx, pw - fx, fy, ph - fy) - jw * .5, e = edge(ed), br = m2(x, y, 6, 190, s + 1), a = mf(x, y, .9, 4, s + 2);
      col(o, c, (.9 + .14 * hr + .05 * (br - .5)) * (.94 + .1 * a)); shade(o, .3 + .7 * e); o.h = -.019 * (1 - e) + .005 * (hr - .5) + .006 * ss(0, .3, ed) + .004 * (a - .5); o.m = mt * e; o.ro = ro + .1 * (a - .5) + .5 * (1 - e);
    };
  },
  ribbed(w, s) {                                             // trapezoid sheet: vertical, or horizontal with hz
    const L = w.hz ? H : W, n = Math.max(1, Math.round(L / (w.pitch || .3))), p = L / n, dp = w.dep || .035, sh = Math.max(1, Math.round(W / 6)), c = w.col, ru = w.rust || 0, wd = w.top || .3;
    return (x, y, o) => {
      const t = w.hz ? y : x, i = Math.floor(t / p), f = Math.abs(t / p - i - .5) * 2, k = ss(1 - wd, 1 - wd - .22, 1 - f), a = mf(x, y, .5, 4, s + 1), g = m2(x, y, w.hz ? 1 : 5, w.hz ? 5 : .7, s + 2);
      col(o, c, (.88 + .16 * a) * (.9 + .14 * k) * (.92 + .14 * g)); o.h = dp * (k - 1); o.m = w.m == null ? .25 : w.m; o.ro = .46 + .12 * a;
      const lap = 1 - edge(Math.abs(frac(x / (W / sh)) * (W / sh)) - Math.max(.006, PW * .7)); shade(o, 1 - .35 * lap);
      if (!w.hz) { const ry = frac(y / 1.2 + .5) * 1.2 - .6, d = Math.hypot(t - (i + .5) * p, ry), q = edge(.012 - d) * (k < .5 ? 1 : 0); o.h += .006 * q; shade(o, 1 - .5 * q); }
      rust(o, x, y, s + 9, ru);
    };
  },
  tile(w, s) {
    const nx = Math.max(1, Math.round(W / (w.pw || .3))), ny = 2 * Math.max(1, Math.round(H / (w.ph || .15) / 2)), pw = W / nx, ph = H / ny, jw = Math.max(.006, PW * .8), c = w.col;
    return (x, y, o) => { const j = Math.floor(y / ph), xx = x - (w.bond && j & 1 ? pw * .5 : 0), i = Math.floor(xx / pw), fx = xx - i * pw, fy = y - j * ph, hr = hash(wrapN(i, nx), wrapN(j, ny), s), d = Math.min(fx, pw - fx, fy, ph - fy) - jw * .5, e = edge(d); EJ = d; EI = hr; col(o, c, .82 + .3 * hr); mixv(o, .55, .54, .5, 1 - e); o.h = -.007 * (1 - ss(-.001, .003, d)) + .0025 * (hr - .5); o.ro = mix(.9, .18 + .1 * hr, e); };
  },
  plain(w, s) { const c = w.col, wood = !w.m, jx = (.2 + .6 * hash(3, 5, s)) * W; return (x, y, o) => { const a = mf(x, y, 1.4, 4, s), f = mf(x, y, 40, 2, s + 1); col(o, c, .9 + .12 * a + .05 * (f - .5)); o.h = .0015 * (f - .5) + .004 * (a - .5); if (wood) { const g = m2(x, y, 3, 75, s + 2), j = ss(Math.max(.004, PW), 0, Math.abs(x - jx)); o.h += .004 * (g - .5) - .006 * j; shade(o, (1 + .07 * (g - .5)) * (1 - .4 * j)); } o.ro = w.ro == null ? .7 : w.ro; o.m = w.m || 0; }; },
};
function rust(o, x, y, s, amt) {
  if (amt <= 0) return;
  const p = ss(.76 - .34 * amt, .82 - .34 * amt, mf(x, y, 1.1, 5, s) * .62 + mf(x, y, 5, 4, s + 6) * .38), dr = amt * ss(.66, .9, m2(x, y, 9, .55, s + 1)) * ss(.4, .7, mf(x, y, .7, 2, s + 2)), k = Math.min(1, p + .6 * dr); if (k <= 0) return;
  const n = .55 + .9 * mf(x, y, 24, 3, s + 3); mixv(o, .36 * n, .19 * n, .1 * n, k * .92); o.ro = mix(o.ro, .95, k); o.m *= 1 - k; o.h += .005 * p * (n - .85);
}
const fin = (w, s) => FIN[w.kind](w, s);

/* =====================================================================
   Elevation: a wall finish plus bands, piers and a list of fittings (windows, doors, shutters, signs, pipes...)
   A repeating facade is an elevation whose fittings repeat bay by bay; a shop or house front is a single one.
   ===================================================================== */
const FIT = {
  /* window: arch, frame, reveal depth, panes nx by ny, sash, sill, lintel, surround, blinds, and a lit chance for the glow map */
  win(t, x, y, o, s) {
    const lx = x - t.cx, ly = y - t.cy, hw = t.w / 2, hh = t.h / 2, ax = Math.abs(lx); let d;
    if (t.arch) { const r = t.arch === 2 ? hw * 1.9 : hw, ay = hh - (r - Math.sqrt(Math.max(0, r * r - hw * hw))), cy = hh - r; d = Math.min(hw - ax, ly + hh); if (ly > (t.arch === 2 ? ay : cy)) d = Math.min(d, r - Math.hypot(lx, ly - cy)); } else d = Math.min(hw - ax, hh - Math.abs(ly));
    if (d <= -PW * .6) {
      if (t.sur && d > -t.sur && ly > -hh - .001) { const q = Math.min(-d, t.sur + d); col(o, t.tc, .94 + .06 * mf(x, y, 20, 2, s)); o.h = .03 + .012 * ss(0, .03, q); o.ro = .8; o.m = 0; MS = 1; EJ = q; return; }
      if (t.lin && ly > hh && ly < hh + t.lin && ax < hw + .12) {
        const q = Math.min(ly - hh, hh + t.lin - ly, hw + .12 - ax);
        if (t.lk === 'soldier') { const p = .075, i = Math.floor(lx / p), f = lx / p - i, e = Math.min(f, 1 - f) * p - Math.max(.005, PW * .5); shade(o, .86 + .24 * hash(i, 5, s)); if (e < 0) shade(o, 1.12); o.h = e < 0 ? -.008 : .004; } else { col(o, t.tc, .9 + .1 * mf(x, y, 12, 3, s)); o.h = .015 * ss(0, .015, q); o.ro = .82; o.m = 0; MS = 1; EJ = q; }
        return;
      }
      if (t.sill && ly < -hh && ly > -hh - .09 && ax < hw + .09) { const q = Math.min(-hh - ly, ly + hh + .09, hw + .09 - ax); col(o, t.tc, .88 + .12 * mf(x, y, 14, 3, s)); o.h = .045 * ss(0, .012, q); o.ro = .8; o.m = 0; MS = 1; EJ = q; return; }
      if (t.sill && ly < -hh && ax < hw + .1) { const dn = -hh - .09 - ly, k = ss(1.1, .05, dn) * (.35 + .65 * ss(.35, .75, m2(x, y, 11, .4, s + 21))) * (t.st || 0); shade(o, 1 - .42 * k); if (dn < .04) shade(o, .72); }
      return;
    }
    const rev = t.rev, fw = t.fw, c = t.fc, id = t.id | 0, inn = ss(0, PW * 1.6, d); let h = -rev * inn;
    // frame, mullions, sash
    const gw = t.w - 2 * fw, gh = t.h - 2 * fw, gx = lx + hw - fw, gy = ly + hh - fw, mw = Math.max(t.mw || .025, PW * .55), px = gw / t.nx, py = gh / t.ny; let g = d - fw;
    const up = t.sash && gy > gh * .5; if (t.sash) g = Math.min(g, Math.abs(gy - gh * .5) - mw * 1.1);
    const mx = Math.abs(gx - Math.round(gx / px) * px), my = Math.abs(gy - Math.round(gy / py) * py), ix = Math.round(gx / px), iy = Math.round(gy / py);
    if (t.nx > 1 && ix > 0 && ix < t.nx) g = Math.min(g, mx - mw); if (t.ny > 1 && iy > 0 && iy < t.ny) g = Math.min(g, my - mw * (t.tran && iy === t.ny - 1 ? 1.6 : 1));
    const k = edge(g), pi = Math.floor(gx / px), dust = mf(x, y, 5, 3, s + 31);
    const fr = c[0] * (.92 + .1 * dust), fg = c[1] * (.92 + .1 * dust), fb = c[2] * (.92 + .1 * dust); o.m = t.fm || 0; o.ro = t.fm ? .4 : .5; rgb(o, fr, fg, fb);
    h += (up ? .025 : 0) * inn; h += .008 * ss(0, .015, -g) * inn;
    if (k > 0) {
      const hr = hash(id, 11, s), bl = t.bl || 0, drop = hr < bl ? .15 + .8 * hash(id, 12, s) : 0, vy = gy / gh, lit = hash(id, 13, s) < (t.lit || 0) ? 1 : 0;
      let r = .055 + .05 * vy, q = .07 + .06 * vy, b = .085 + .075 * vy;                // what plain engines show: a dark room under a paler sky reflection
      if (t.tint) { r = r * .5 + t.tint[0] * .3; q = q * .5 + t.tint[1] * .3; b = b * .5 + t.tint[2] * .3; }
      const rm = ss(.55, .0, Math.abs(vy - .3)) * .03 * hash(id + pi, 14, s); r += rm; q += rm * .9; b += rm * .8; let em = lit * .75;
      if (t.stain) { const cx = gx * 7, cy = gy * 6 + .4 * Math.sin(gx * 9), a = Math.floor(cx + .5 * (Math.floor(cy) & 1)), b2 = Math.floor(cy), hq = hash(a, b2, s + id), q0 = [[.55, .1, .1], [.1, .2, .55], [.72, .52, .12], [.12, .42, .24], [.42, .16, .46], [.62, .66, .6]][Math.floor(hq * 6) % 6], ld = Math.min(frac(cx + .5 * (b2 & 1)), 1 - frac(cx + .5 * (b2 & 1)), frac(cy), 1 - frac(cy)) < .07; const z = ld ? .12 : .75 + .5 * hash(a, b2, s + 3); rgb(o, mix(fr, ld ? .06 : q0[0] * z, k), mix(fg, ld ? .06 : q0[1] * z, k), mix(fb, ld ? .06 : q0[2] * z, k)); o.em = ld ? 0 : .5 * k; o.gl = .45 * k; o.ro = mix(o.ro, .18, k); o.m *= 1 - k; o.h = h - .03 * k + (ld ? .008 * k : 0); return; }
      if (lit) { const w = .5 + .5 * vy; r = .72 * w + .1; q = .56 * w + .07; b = .34 * w + .04; }
      if (vy > 1 - drop) { const f = frac(gy / .05), l = .52 + .16 * ss(0, .5, f) * ss(1, .5, f); r = l * 1.02; q = l * .98; b = l * .88; em = lit * .45; }
      o.r = mix(fr, r, k); o.g = mix(fg, q, k); o.b = mix(fb, b, k); o.em = em * k; o.gl = k; o.ro = mix(o.ro, .05 + .08 * ss(.5, .8, dust) * (t.st || .3), k); o.m *= 1 - k; h -= .03 * k;
    }
    o.h = h;
  },
  /* opaque glass or flat panel set into the wall */
  span(t, x, y, o, s) { const d = Math.min(t.w / 2 - Math.abs(x - t.cx), t.h / 2 - Math.abs(y - t.cy)), k = edge(d); if (k <= 0) return; const n = mf(x, y, 2, 3, s + 5), v = (y - t.cy) / t.h + .5, c = t.c, q = .85 + .15 * n + .1 * v; mixv(o, c[0] * q, c[1] * q, c[2] * q, k); o.h = mix(o.h, t.dh || 0, k); o.gl = mix(o.gl, t.g == null ? .5 : t.g, k); o.ro = mix(o.ro, t.ro == null ? .08 : t.ro, k); o.m = mix(o.m, t.m || 0, k); if (t.chev) { const z = Math.abs(frac((y - Math.abs(x - t.cx)) / .5) - .5); o.h += .04 * ss(.12, .3, z) * k; } if (t.grid) { const e = edge(Math.min(frac((x - t.cx) / t.grid) * t.grid, frac((y - t.cy) / t.grid) * t.grid) - Math.max(.008, PW * .6)); shade(o, mix(1, .5 + .5 * e, k)); o.h -= .012 * (1 - e) * k; } },
  /* hinged door: raised panels, optional glazed top, frame, handle, step */
  door(t, x, y, o, s) {
    const lx = x - t.cx, ly = y - t.cy, hw = t.w / 2, hh = t.h / 2, fw = .09, d = Math.min(hw - Math.abs(lx), hh - ly); if (ly < -hh || d < -.0001) return;
    if (d < fw) { col(o, t.fc, .96); o.h = .02 * edge(d); o.ro = .6; o.m = 0; return; }
    const dw = t.w - 2 * fw, dh = t.h - fw, n = t.n || 1, lw = dw / n, xx = lx + dw / 2, li = Math.min(n - 1, Math.floor(xx / lw)), px = xx - li * lw, py = ly + hh, sp = Math.min(px, lw - px); col(o, t.c, .92 + .1 * mf(x, y, 7, 3, s)); o.ro = .42; o.m = t.m || 0; o.h = -(t.rev || .1);
    if (n > 1 && sp < Math.max(.006, PW * .6)) { shade(o, .4); return; }
    const ga = t.glass || 0, st = .11;
    if (t.full) { const g = Math.min(sp, py - .22, dh - py) - .055, k = edge(g); if (k > 0) { mixv(o, .1, .12, .14, k); o.gl = k; o.ro = mix(o.ro, .05, k); o.h -= .02 * k; o.m *= 1 - k; } const hx = li < n / 2 ? lw - px : px, q = edge(.02 - Math.abs(hx - .11)) * edge(.35 - Math.abs(py - 1.1)); if (q > 0) { mixv(o, .75, .75, .74, q); o.h += .05 * q; o.m = q; o.ro = .25; o.gl *= 1 - q; } return; }
    const rows = t.rows || 3, cols = t.cols || 2, cw = (lw - st) / cols, ch = (dh - st) / rows, ci = Math.floor((px - st / 2) / cw), cj = Math.floor((py - st / 2) / ch), ux = px - st / 2 - ci * cw, uy = py - st / 2 - cj * ch, e = Math.min(ux, cw - ux, uy, ch - uy) - st / 2;
    if (e > -PW && ci >= 0 && ci < cols && cj >= 0 && cj < rows) { if (cj >= rows - ga) { const k = edge(e); mixv(o, .12, .14, .16, k); o.gl = k; o.ro = mix(o.ro, .05, k); o.h -= .015 * k; } else { o.h += -.016 * edge(e) + .016 * ss(.015, .05, e); shade(o, 1 - .3 * ss(.02, 0, Math.abs(e))); } }
    const q = edge(.032 - Math.hypot(lw - px - .07, py - 1.02)); if (q > 0) { mixv(o, .72, .6, .34, q); o.h += .05 * q; o.m = q; o.ro = .3; o.gl *= 1 - q; }
  },
  /* sectional or roller shutter door */
  roll(t, x, y, o, s) {
    const lx = x - t.cx, ly = y - t.cy, hw = t.w / 2, hh = t.h / 2, d = Math.min(hw - Math.abs(lx), hh - ly); if (d <= 0 || ly < -hh) return;
    const fw = .1; if (d < fw) { col(o, t.fc, .9 + .1 * mf(x, y, 8, 2, s)); o.h = .015; o.ro = .55; o.m = .3; if (t.haz && Math.abs(lx) > hw - fw && ly < -hh + 1.2) { const z = frac((x + y) / .24) < .5; rgb(o, z ? .8 : .06, z ? .6 : .06, z ? .05 : .06); } return; }
    const py = ly + hh, p = t.p || .1, i = Math.floor(py / p), f = py / p - i, gn = mf(x, y, 1.4, 4, s + 3); col(o, t.c, (.84 + .2 * gn) * (.96 + .08 * hash(i, 3, s))); o.m = .35; o.ro = .48; o.h = -.1;
    if (p < .2) { o.h += .018 * Math.sin(Math.PI * f); shade(o, .78 + .24 * Math.sin(Math.PI * f)); } else { const e = Math.min(f, 1 - f) * p; o.h += .012 * ss(0, .02, e); shade(o, .6 + .4 * edge(e - .008)); const nx = Math.max(2, Math.round((t.w - .2) / 1.1)), cx = frac((lx + hw - fw) / ((t.w - .2) / nx)), wx = (t.w - .2) / nx, q = Math.min(Math.min(cx, 1 - cx) * wx - .12, e - .1); if (q > -.03 && i !== t.wr) { o.h -= .008 * ss(-.03, 0, q); } if (i === t.wr) { const k = edge(q); mixv(o, .1, .12, .14, k); o.gl = k; o.ro = mix(o.ro, .06, k); o.m *= 1 - k; } }
    if (py < .14) { grey(o, .1); o.ro = .9; o.m = 0; o.h += .02; }
    shade(o, 1 - .3 * ss(.9, .1, py) * ss(.35, .7, gn)); const dn = 1 - ss(0, .3, d - fw); shade(o, 1 - .3 * dn);
  },
  louv(t, x, y, o, s) { const d = Math.min(t.w / 2 - Math.abs(x - t.cx), t.h / 2 - Math.abs(y - t.cy)); if (d <= 0) return; if (d < .05) { col(o, t.c, .95); o.h = .02 * edge(d); o.m = .5; o.ro = .5; return; } const f = frac((y - t.cy) / (t.p || .09)); col(o, t.c, .22 + .8 * ss(1, .25, f)); o.h = -.07 + .07 * (1 - f); o.m = .5; o.ro = .5; o.gl = 0; o.em = 0; },
  pipe(t, x, y, o, s) { const dx = x - t.cx, r = t.w / 2; if (Math.abs(y - t.cy) > t.h / 2 || Math.abs(dx) > r + .02) return; const br = Math.abs(frac((y - t.cy) / 1.8 + .5) - .5) * 1.8 < .03; if (Math.abs(dx) > r && !br) return; const q = Math.sqrt(Math.max(0, 1 - (dx / (r + .02)) ** 2)); col(o, t.c, .8 + .2 * q); o.h = .02 + r * q + (br ? .012 : 0); o.ro = .5; o.m = .3; o.gl = 0; },
  sign(t, x, y, o, s) {
    const lx = x - t.cx, ly = y - t.cy, d = Math.min(t.w / 2 - Math.abs(lx), t.h / 2 - Math.abs(ly)); if (d <= 0) return; const e = Math.min(.05, t.h * .06); if (d < e) { col(o, t.tc, .8); o.h = t.dh; o.ro = .5; o.m = 0; o.gl = 0; return; }
    col(o, t.c, .92 + .1 * mf(x, y, 3, 3, s)); o.h = t.dh - .012; o.ro = .5; o.m = 0; o.gl = 0; o.em = (t.em || 0) * .25;
    if (t.text) { const pw = t.w - e * 4, ph = (t.h - e * 4) * (t.ts || .8), k = t.tm(lx / pw + .5, ly / ph + .5); if (k > 0) { mixc(o, t.tc, k); o.h += .025 * k; o.em = Math.max(o.em, (t.em || 0) * k); } }
  },
  fan(t, x, y, o, s) { const lx = x - t.cx, ly = y - t.cy, r = Math.hypot(lx, ly), R = t.w / 2; if (r > R) return; const e = R - r; if (e < .05) { col(o, t.c, .9); o.h = .04; return; } const a = Math.atan2(ly, lx), g = Math.min(Math.abs(frac(r / .06) - .5) * .06, 1), bl = ss(.2, .35, Math.abs(frac(a / TAU * 5 + r * .4) - .5)); grey(o, .05 + .08 * bl); o.h = -.12 + .05 * bl; if (g < .008 || Math.abs(frac(a / TAU * 8) - .5) * r < .02 || r < .1) { grey(o, .45); o.h = .02; o.m = .6; } o.ro = .5; },
  /* raised or sunk rectangle in another finish */
  panel(t, x, y, o, s) { const d = Math.min(t.w / 2 - Math.abs(x - t.cx), t.h / 2 - Math.abs(y - t.cy)); if (d <= 0) return; t.f(x, y, o); o.h += (t.dh || 0) * ss(0, Math.max(t.bev || .012, PW), d); shade(o, 1 - .25 * ss(.03, 0, d)); },
};
const CELLS = 40, NONE = []; function itemsAt(T, x, y) { return T.grid[Math.min(CELLS - 1, Math.floor(y / H * CELLS)) * CELLS + Math.min(CELLS - 1, Math.floor(x / W * CELLS))] || NONE; }   // the fittings that can reach this point
B.elev = (P, s) => {
  const f = fin(P.wall, s), G = CELLS, IT = { list: [], grid: Array.from({ length: G * G }, () => null) }, seenF = new Map(), finOf = (w, q) => { const k = JSON.stringify(w) + q; if (!seenF.has(k)) seenF.set(k, fin(w, q)); return seenF.get(k); }, band = (P.bands || []).map((b) => ({ ...b, f: b.wall ? fin(b.wall, s + 7) : null, mk: b.wall ? micro(b.wall.kind) : null })), cols = (P.cols || []).map((b) => ({ ...b, f: b.wall ? fin(b.wall, s + 8) : null, mk: b.wall ? micro(b.wall.kind) : null })), mw = micro(P.wall.kind), mp = micro('plain'), ms = /brick|stone|stucco|concrete/.test(P.wall.kind) ? micro('stone') : mp, dirt = P.dirt == null ? .4 : P.dirt;
  for (const it of P.items || []) {
    const t = { ...it, f: it.wall ? finOf(it.wall, s + 9) : null }, mx = Math.max(.2, t.sur || 0), my = t.sill ? 1.3 : .1, up = Math.max(.02, t.lin || 0, t.sur || 0);
    const x0 = Math.max(0, Math.floor((t.cx - t.w / 2 - mx) / W * G)), x1 = Math.min(G - 1, Math.floor((t.cx + t.w / 2 + mx) / W * G)), y0 = Math.max(0, Math.floor((t.cy - t.h / 2 - my) / H * G)), y1 = Math.min(G - 1, Math.floor((t.cy + t.h / 2 + up) / H * G));
    if (t.text) { const e = Math.min(.05, t.h * .06); t.tm = textMask(t.text, (t.w - e * 4) / ((t.h - e * 4) * (t.ts || .8)), t.font); } delete t.wall; t.x0 = x0; t.x1 = x1; t.y0 = y0; t.y1 = y1; IT.list.push(t);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) (IT.grid[j * G + i] ||= []).push(t);
  }
  return (x, y, o) => {
    reset(o); EJ = 1; EI = .7; MS = 0; WEAR = dirt; f(x, y, o); let mk = mw;
    if (dirt > 0) { const k = dirt * ss(.42, .85, m2(x, y, 3.2, .22, s + 41) * .6 + mf(x, y, .6, 3, s + 42) * .5); shade(o, 1 - .32 * k); o.ro = Math.min(1, o.ro + .15 * k); if (P.base) { const b = ss(1.1, 0, y + .5 * (mf(x, y, 1.5, 3, s + 43) - .5)); shade(o, 1 - .38 * b * dirt); } }
    for (const b of cols) { const d = Math.min(x - b.x0, b.x1 - x); if (d > 0) { if (b.f) { b.f(x, y, o); mk = b.mk; } else EJ = Math.min(EJ, d); o.h += b.dh * ss(0, Math.max(b.bev || .015, PW), d); shade(o, 1 - .12 * ss(.05, 0, d)); if (b.flute) { const g = Math.abs(frac(d / b.flute) - .5) * 2; o.h -= .03 * (1 - g); shade(o, .82 + .18 * g); } } }
    for (const b of band) {
      const d = Math.min(y - b.y0, b.y1 - y);
      if (d > 0) { const sx = b.over === false && inCol(cols, x); if (!sx) { if (b.f) { b.f(x, y, o); mk = b.mk; } else EJ = Math.min(EJ, d); let q = b.dh * ss(0, Math.max(b.bev || .015, PW), d); if (b.den && y < b.y0 + (b.y1 - b.y0) * .5) { const z = frac(x / b.den); if (z > .55) { q *= .35; shade(o, .72); } } o.h += q; } }
      else if (b.dh > .02 && y < b.y0 && y > b.y0 - .5) shade(o, 1 - .22 * dirt * ss(.5, 0, b.y0 - y) * (.4 + .6 * m2(x, y, 9, .5, s + 44)));
    }
    let on = false; for (const t of itemsAt(IT, x, y)) { const h0 = o.h, r0 = o.r; FIT[t.t](t, x, y, o, s); if (o.h !== h0 || (o.r !== r0 && t.t !== 'win')) on = true; }
    if (mw) { const z = on ? (MS ? ms : mp) : mk; if (z) z(x, y, o); }
  };
};
const inCol = (cols, x) => { for (const c of cols) if (x > c.x0 && x < c.x1) return true; return false; };

/* =====================================================================
   Structural and industrial materials
   ===================================================================== */
/* cast concrete: lift lines, vertical ribs, water stains, painted bands (stacks) */
B.conc = (P, s) => {
  const f = fin({ kind: 'concrete', col: P.col, pw: P.pw || 3, ph: P.ph || 1.5, ties: P.ties }, s), rn = P.ribs ? Math.max(1, Math.round(W / P.ribs)) : 0, st = P.stain == null ? .5 : P.stain, bands = P.bands || [];
  return (x, y, o) => {
    reset(o); f(x, y, o);
    if (rn) { const q = Math.abs(frac(x / W * rn) - .5) * 2, k = ss(.62, .8, q); o.h += (P.ribd || .08) * k; shade(o, .86 + .14 * k); }
    const a = m2(x, y, 1.6, .12, s + 5), b = m2(x, y, 5, .3, s + 6), k = st * ss(.35, .8, a * .65 + b * .45); shade(o, 1 - .42 * k); mixv(o, .3, .25, .2, .18 * k);
    const e = st * ss(.72, .85, mf(x, y, .9, 4, s + 7)) * ss(.5, .8, b); mixv(o, .74, .73, .7, .5 * e);
    for (const c of bands) if (y > c.y0 && y < c.y1) { const w = ss(.3, .42, mf(x, y, 5, 4, s + 8) + .3 - .3 * (P.wear || .3)); mixc(o, c.c, w * .96); o.ro = mix(o.ro, .55, w); }
  };
};
/* painted steel plate: weld seams or rivets, rust, stripes, lettering. The tile usually wraps the whole tank or tower */
B.paint = (P, s) => {
  const nx = Math.max(1, Math.round(W / (P.pw || 3))), ny = Math.max(1, Math.round(H / (P.ph || 1.8))), pw = W / nx, ph = H / ny, c1 = P.col, c2 = P.c2 || c1, st = P.stripe || 'none', n = P.n || 4, ru = P.rust == null ? .25 : P.rust, tx = P.text ? P.text : null;
  const smooth = P.seams === false, cloth = P.skin === 'weave'; let tm = null, tw = 0, th = 0, reps = P.reps || 2; if (tx) { th = P.th || H * .3; tw = Math.min(W / reps * .82, th * Math.max(1, tx.length) * .62); tm = textMask(tx, tw / th, 'sans'); }
  return (x, y, o) => {
    reset(o); const j = Math.floor(y / ph), xx = x - (j & 1 ? pw * .5 : 0), i = Math.floor(xx / pw), fx = xx - i * pw, fy = y - j * ph, hr = hash(wrapN(i, nx), j, s), a = mf(x, y, .7, 4, s + 1), d = Math.min(fx, pw - fx, fy, ph - fy);
    let k = 0; if (st === 'bands') k = edge(Math.abs(frac(y / H * n / 2) - .25) < .25 ? Math.min(frac(y / H * n / 2), .5 - frac(y / H * n / 2)) * H / n * 2 : -1); else if (st === 'spiral') { const q = frac(x / W * n / 2 + y / H * n / 2 * (P.turn || 1)); k = edge(Math.min(q, .5 - q) * W / n * 2); } else if (st === 'check') { const q = (Math.floor(x / W * n * 2) + Math.floor(y / H * n)) & 1; k = q; } else if (st === 'top') k = edge(y - H * (P.at || .7)); else if (st === 'mid') k = edge(H * .12 - Math.abs(y - H * .5));
    const t = (.9 + .12 * a) * (.97 + .06 * hr); rgb(o, mix(c1[0], c2[0], k) * t, mix(c1[1], c2[1], k) * t, mix(c1[2], c2[2], k) * t); o.ro = .4 + .15 * a; o.m = P.m || 0; o.h = .003 * (a - .5) + .002 * (hr - .5); if (!smooth) o.h += .009 * (1 - fy / ph) + .01 * (mf(x, y, 1.3, 3, s + 17) - .5) + .004 * (hr - .5); if (cloth) { const u = Math.abs(frac(x / .3) - .5) * 2; o.h += .012 * u * u + .006 * (m2(x, y, 5, 1.2, s + 19) - .5); o.ro = .9; }
    if (tm) { const u = frac(x / W * reps + .5) * W / reps, q = tm((u - W / reps / 2) / tw + .5, (y - H * (P.ty || .5)) / th + .5); mixc(o, P.tc || [.1, .14, .24], q); }
    if (!smooth) { if (P.rivet) { const z = d < .09; if (z) { o.h += .008 * edge(.075 - d); const along = Math.min(fx, pw - fx) < Math.min(fy, ph - fy) ? y : x, r = Math.hypot(d - .038, (frac(along / .11) - .5) * .11), q = ss(.018, .006, r); o.h += .01 * q; shade(o, 1 + .08 * q); } } else { const q = ss(.016, .002, d); o.h += .008 * q; shade(o, 1 - .14 * q); } }
    const sm = ss(.12, 0, d) * .35; rust(o, x, y, s + 5, ru * (1 + sm)); const dk = (P.dirt == null ? .35 : P.dirt) * ss(.45, .85, m2(x, y, 4, .25, s + 11) * .7 + .4 * a); shade(o, 1 - .28 * dk);
  };
};
/* flat roof: rolled membrane or gravel ballast with patches and puddle stains */
B.roofing = (P, s) => {
  const gr = P.kind === 'gravel', c = P.col, n = Math.max(1, Math.round(W / 1)), sw = W / n, C = cells(Math.max(8, Math.round(W * 9)), s + 1, 1), R = rng(s), pt = Array.from({ length: P.patch == null ? 4 : P.patch }, () => [R() * W * .8, R() * H * .8, .4 + 1.4 * R(), .4 + 1.2 * R(), R()]);
  return (x, y, o) => {
    reset(o); const a = mf(x, y, .35, 5, s + 2), f = mf(x, y, 24, 3, s + 3);
    if (gr) { vor(C, x / W, y / H); const e = (V2 - V1) * .5, q = ss(0, .35, e); col(o, c, (.6 + .55 * hash(VID, 1, s)) * (.55 + .5 * q)); o.h = .025 * q + .01 * hash(VID, 2, s) - .02; o.ro = .95; } else { const i = Math.floor(x / sw), fx = x - i * sw, l = ss(.07, .05, fx); col(o, c, .84 + .2 * a + .1 * (f - .5) + .04 * hash(i, 1, s)); const bl = spot(x, y, .8, s + 21, .34); o.h = .013 * l + .004 * f + .009 * (a - .5) + .02 * ss(0, 1, bl); shade(o, 1 + .08 * bl); const q = 1 - edge(Math.abs(fx - .06) - Math.max(.008, PW * .5)); shade(o, 1 - .3 * q); o.ro = .8; }
    for (const p of pt) { const d = Math.min(x - p[0], p[0] + p[2] - x, y - p[1], p[1] + p[3] - y); if (d > 0) { const q = edge(d); mixv(o, c[0] * (.5 + .7 * p[4]), c[1] * (.5 + .7 * p[4]), c[2] * (.52 + .7 * p[4]), q * .9); o.h = mix(o.h, .019, q); if (d < .06) shade(o, .72); o.ro = .75; } }
    const w = ss(.5, .36, a), ring = ss(.03, .0, Math.abs(a - .44)); shade(o, 1 - .24 * w - .16 * ring); o.ro -= .25 * w;
  };
};
/* round timber (poles, tanks) and weathered planks */
B.wood = (P, s) => {
  const c = P.col, k = P.kind, n = Math.max(1, Math.round(W / (P.pw || .14))), bw = W / n, hoops = P.hoop ? Math.max(1, Math.round(H / P.hoop)) : 0;
  return (x, y, o) => {
    reset(o); const i = k === 'pole' ? 0 : Math.floor(x / bw), hr = hash(i, 1, s), f = Math.max(24, 60 / Math.max(W, .5)), g = m2(x, y + hr * 5, f, .8, s + 2), g2 = m2(x, y + hr * 3, f * 2.6, 1.6, s + 3), a = mf(x, y, .8, 4, s + 4), ck = ss(.86, .95, m2(x, y, 22, .5, s + 5));
    col(o, c, (.66 + .34 * g + .2 * g2) * (.86 + .24 * hr) * (.86 + .24 * a)); shade(o, 1 - .6 * ck); o.h = .007 * g + .003 * g2 - .02 * ck + (k === 'pole' ? .012 * (a - .5) : .007 * (hr - .5)); o.ro = .86;
    if (k !== 'pole') { const d = Math.min(x - i * bw, bw - x + i * bw), e = edge(d - Math.max(.004, PW * .6)); shade(o, .4 + .6 * e); o.h -= .02 * (1 - ss(0, .012, d)); }
    if (hoops) { const y1 = Math.abs(frac(y / H * hoops) - .5) * H / hoops, q = edge(.03 - y1); if (q > 0) { mixv(o, .3, .28, .27, q); o.h = mix(o.h, .02, q); o.m = .7 * q; o.ro = mix(o.ro, .55, q); } }
  };
};
B.steel = (P, s) => { const c = P.col, C = cells(Math.max(6, Math.round(W * 22)), s + 1, 1); return (x, y, o) => { reset(o); vor(C, x / W, y / H); const a = mf(x, y, 1.6, 4, s + 2); col(o, c, .8 + .16 * hash(VID, 1, s) * (P.sp == null ? 1 : P.sp) + .22 * a); o.m = P.m == null ? .7 : P.m; o.ro = .42 + .2 * a; const bd = ss(.011, .002, Math.abs(y - H * .5)); o.h = .006 * (a - .5) + .003 * (mf(x, y, 7, 3, s + 5) - .5) + .005 * bd * (.7 + .3 * Math.sin(x * 520)); shade(o, 1 - .12 * bd); rust(o, x, y, s + 3, P.rust || 0); }; };
B.glow = (P) => (x, y, o) => { reset(o); col(o, P.col, 1); o.em = 1; o.ro = .4; };
B.insul = (P, s) => { const n = P.n || 6, c = P.col; return (x, y, o) => { reset(o); const f = frac(y / H * n), q = Math.pow(ss(0, .75, f) * ss(1, .8, f), .7); col(o, c, .45 + .65 * q); o.h = .05 * (q - 1); o.ro = .14; }; };
/* parking deck: bays both sides of an aisle, x along the row, y across it (5 m bay, 6 m aisle, 5 m bay) */
B.deck = (P, s) => {
  const bw = 2.5, conc = P.kind !== 'asphalt', cB = cells(6, s + 11, .9), cA = cells(20, s + 12, .9), lc = P.yellow ? YEL : WHITE;
  return (x, y, o) => {
    reset(o); const u = x / W, v = y / H, a = mf(x, y, .4, 5, s), f = mf(x, y, 18, 3, s + 1);
    if (conc) { grey(o, .4 + .14 * a + .06 * (f - .5)); o.g *= .99; o.b *= .96; o.h = .004 * f + .005 * (a - .5) + .003 * (m2(x, y, 2.2, 95, s + 14) - .5); o.ro = .72; const j = Math.min(Math.abs(frac(x / 5) - .5) * 5, Math.abs(frac(y / (H / 2)) - .5) * H / 2), q = 1 - edge(j - Math.max(.008, PW * .5)); o.h -= .018 * q; shade(o, 1 - .5 * q); } else { asphalt(u, v, s, o); o.h = (o.h - .72) * .13; o.m = o.gl = o.em = 0; o.a = 1; }
    const dv = Math.min(y, H - y), k = Math.floor(x / bw), fx = x - k * bw, row = y < H / 2 ? 0 : 1, tr = Math.exp(-(((Math.abs(Math.abs(y - H / 2) - 1.5) - .75) / .28) ** 2)); shade(o, 1 - .2 * tr * (.5 + a)); o.ro -= .1 * tr;
    if (hash(k, row, s) < .6) { const q = ss(.55, .1, Math.hypot(fx - bw / 2 + .3 * (hash(k, row, s + 1) - .5), (dv - 2.6) * .8) * (.7 + .6 * mf(x, y, 3, 3, s + 5))); shade(o, 1 - .5 * q); o.ro = mix(o.ro, .35, q); }
    const ck = crackMask(cB, cA, u, v, s, P.cracks || .3, 0); if (ck > 0) { o.h -= .022 * ck; shade(o, 1 - .6 * ck); }
    let p = 0; if (dv < 5) p = edge(.05 - Math.min(fx, bw - fx)); const ay = y - H / 2 + (x < W / 2 ? 1.5 : -1.5), dir = x < W / 2 ? 1 : -1, lx = (frac(x / W * 2) - .5) * W / 2 * dir;
    if (Math.abs(ay) < .5 && Math.abs(lx) < .9) p = Math.max(p, lx < .1 ? edge(.07 - Math.abs(ay)) : edge((.9 - lx) * .5 - Math.abs(ay)));
    if (p > 0) { p *= ss(.25, .4, mf(x, y, 6, 4, s + 9)); mixc(o, lc, p * .9); o.h += .002 * p; o.ro = mix(o.ro, .5, p); }
    if (P.stops !== false && dv > .55 && dv < .72 && fx > .4 && fx < bw - .4) { const q = ss(0, .04, Math.min(dv - .55, .72 - dv, fx - .4, bw - .4 - fx)); col(o, KERB, .5 + .12 * q); o.h = .1 * q; o.ro = .85; }
  };
};
/* road for the street scene: 2 lanes, x across, y along */
B.street = (P, s) => { const cB = cells(6, s + 11, .9), cA = cells(24, s + 12, .9); return (x, y, o) => { reset(o); const u = x / W, v = y / H; asphalt(u, v, s, o); o.h = (o.h - .72) * .13; o.m = o.gl = o.em = 0; o.a = 1; const ck = crackMask(cB, cA, u, v, s, .35, .3); if (ck > 0) { o.h -= .024 * ck; shade(o, 1 - .6 * ck); } if (P.plain) { shade(o, .84 + .3 * mf(x, y, .5, 4, s + 2)); o.ro -= .1; return; } const d = Math.abs(x - W / 2), e = Math.min(x, W - x); let p = edge(.06 - Math.abs(d - .12)), c = YEL; const q = edge(.06 - Math.abs(e - .35)); if (q > p) { p = q; c = WHITE; } p *= ss(.28, .42, mf(x, y, 6, 4, s + 9)); mixc(o, c, p * .9); }; };

/* ---------- broken insides ---------- */
/* a cut through a building with floors: slabs with bent bars, partition walls, rooms with their own wallpaper. Two floors a tile */
B.section = (P, s) => {
  const fh = H / 2, nr = Math.max(2, Math.round(W / 3.4)), rw = W / nr, C = cells(Math.max(8, Math.round(W * 5)), s + 4, 1), wp = [[.52, .47, .38], [.4, .46, .47], [.56, .42, .34], [.5, .5, .46], [.38, .42, .34], [.58, .54, .46]];
  return (x, y, o) => {
    reset(o); const j = Math.min(1, Math.floor(y / fh)), fy = y - j * fh, n = mf(x, y, 2.2, 4, s), e = mf(x, y, 7, 3, s + 1), i = Math.floor(x / rw), fx = x - i * rw, id = hash(i, j, s + 2), sl = .3 + .16 * (n - .5), wl = .1 + .12 * (e - .5), f = mf(x, y, 26, 3, s + 3), up = fh - fy;
    if (fy < sl) { vor(C, x / W, y / H, W / H < 1.5 ? 1 : 2); const st = ss(.05, .2, (V2 - V1) * .5) * hash(VID, 1, s); grey(o, .4 + .12 * f + .1 * st); o.g *= .985; o.b *= .95; o.h = -.05 * e + .03 * st; o.ro = .95; const b = Math.abs(frac(x / .42 + hash(i, 3, s)) - .5) * .42, r = Math.hypot(b, fy - sl * .32); if (r < .02) { rgb(o, .3, .17, .1); o.h = .04; o.ro = .8; } return; }
    const d = Math.min(fx, rw - fx), q = d < wl && id > .12; if (q) { const pl = Math.abs(d - wl * .5) > wl * .22; pl ? rgb(o, .66 * (.8 + .3 * f), .64 * (.8 + .3 * f), .59 * (.8 + .3 * f)) : rgb(o, .42 * (.6 + .6 * f), .22 * (.6 + .6 * f), .15 * (.6 + .6 * f)); o.h = -.04 - .08 * e; o.ro = .93; return; }
    const w = pick(wp, id), v = (fy - sl) / (fh - sl), k = (.32 + .3 * v) * (.75 + .3 * n) * ss(0, .5, d - wl + .12); rgb(o, w[0] * k, w[1] * k, w[2] * k); o.h = -.62; o.ro = .95;
    if (up < .3 + .1 * e) { o.h = -.3; rgb(o, .2 * k + .06, .2 * k + .06, .2 * k + .06); if (Math.abs(up - .2) < .07) { rgb(o, .34, .35, .36); o.m = .5; o.h = -.12; } }
    const fu = hash(Math.floor(fx * 1.1), i + j * 9, s + 6); if (fu > .45 && fy - sl < .5 + .9 * fu && fu < .9) { rgb(o, .2 * (.6 + fu), .14 * (.6 + fu), .1 * (.6 + fu)); shade(o, .6 + .6 * f); o.h = -.36; }
    if (id < .3 && Math.abs(frac(fx / rw * 2 + .3) - .5) * rw < .42 && fy - sl < 2.05) { rgb(o, .3, .22, .15); o.h = -.52; }
    const cb = hash(i, j + 5, s); if (cb > .6 && Math.abs(fx - rw * cb * .7 - .06 * Math.sin(y * 5 + cb * 9)) < .014 && up < 1.3) { grey(o, .06); o.h = -.1; }
  };
};
/* snapped concrete and masonry: stones in the paste, rusty bar ends */
B.rubble = (P, s) => { const A = cells(Math.round(W * 7), s, 1), D = cells(Math.round(W * 17), s + 1, 1), c = P.col || [.5, .49, .46]; return (x, y, o) => { reset(o); const n = mf(x, y, .9, 5, s + 2), f = mf(x, y, 18, 3, s + 3); vor(A, x / W, y / H); const a = ss(.04, .22, (V2 - V1) * .5) * (hash(VID, 1, s) > .45 ? 1 : 0), ha = hash(VID, 2, s), cx = VCX, cy = VCY; vor(D, x / W, y / H); const b = ss(.05, .25, (V2 - V1) * .5) * (hash(VID, 1, s + 1) > .5 ? 1 : 0); col(o, c, .72 + .4 * n + .12 * (f - .5)); mixv(o, .4 + .22 * ha, .38 + .2 * ha, .35 + .16 * ha, .75 * a); shade(o, 1 - .12 * b); o.h = .16 * (n - .5) + .035 * a + .012 * b + .01 * f; o.ro = .96; if (ha > .93) { const r = Math.hypot(x / W * A.n - cx, y / H * A.n - cy) * W / A.n; if (r < .03) { rgb(o, .34, .18, .1); o.h += .05; o.ro = .8; } } }; };
/* stadium seating: rows of tip-up seats on stepped terraces, two tones, aisles */
B.seats = (P, s) => { const rows = Math.round(H / .8), rh = H / rows, n = Math.round(W / .5), sw = W / n, c1 = P.col, c2 = P.c2 || P.col; return (x, y, o) => { reset(o); const r = Math.floor(y / rh), fy = y - r * rh, i = Math.floor(x / sw), fx = x - i * sw, a = mf(x, y, 1.2, 4, s), aisle = x < 1.1; grey(o, .46 + .16 * a); o.h = -.3 * (1 - fy / rh) - .02; o.ro = .9; if (fy < .08) { shade(o, .5); o.h -= .12; } if (aisle) { const st = frac(y / rh * 2); shade(o, .75 + .4 * st); if (st > .9) { rgb(o, .7, .58, .12); } o.h = -.2 * (1 - st); return; } const d = Math.min(fx, sw - fx) - .03, e = Math.min(fy - .2, .72 - fy), k = edge(Math.min(d, e)); if (k > 0) { const c = hash(i >> 1, r, s) < .12 || ((i + r * 3) % 40) < (P.pat || 0) ? c2 : c1, q = (.72 + .4 * ss(.2, .7, fy)) * (.93 + .14 * hash(i, r, s)); mixv(o, c[0] * q, c[1] * q, c[2] * q, k); o.h = mix(o.h, .02 - .14 * ss(.45, .2, fy) + .05 * ss(0, .08, d), k); o.ro = mix(o.ro, .42, k); } }; };
/* a marked pitch: the tile is the whole field */
B.pitch = (P, s) => { const ln = (a, w = .07) => edge(w - Math.abs(a)); return (x, y, o) => { reset(o); const X = x - W / 2, Y = y - H / 2, ax = Math.abs(X), ay = Math.abs(Y), hw = W / 2 - 4, hh = H / 2 - 4, st = Math.floor(x / (W / 18)) & 1, a = mf(x, y, 1.1, 5, s), b = mf(x, y, 14, 3, s + 1); rgb(o, .2, .36, .12); shade(o, (st ? 1.12 : .92) * (.8 + .3 * a + .2 * b)); o.h = .02 * b; o.ro = .95; let p = 0; if (ax < hw + .1 && ay < hh + .1) { p = Math.max(ln(ax - hw), ln(ay - hh), ln(X), ln(Math.hypot(X, Y) - 9.15), edge(.15 - Math.hypot(X, Y))); const g = hw - ax; if (g < 16.6 && ay < 20.25) p = Math.max(p, ln(g - 16.5), ln(ay - 20.15)); if (g < 5.6 && ay < 9.3) p = Math.max(p, ln(g - 5.5), ln(ay - 9.16)); p = Math.max(p, edge(.12 - Math.hypot(g - 11, ay))); } mixv(o, .86, .87, .84, p * .92); }; };
/* solar panel: dark cells, fine silver lines, aluminium edge. One panel a tile */
B.solar = (P, s) => { const nx = 6, ny = 10; return (x, y, o) => { reset(o); const d = Math.min(x, W - x, y, H - y); if (d < .03) { grey(o, .62); o.h = 0; o.m = .7; o.ro = .4; return; } const u = (x - .035) / (W - .07) * nx, v = (y - .035) / (H - .07) * ny, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, hr = hash(i, j, s), cw = (W - .07) / nx, ch = (H - .07) / ny, g = Math.min(Math.min(fu, 1 - fu) * cw, Math.min(fv, 1 - fv) * ch), cut = Math.min(fu, 1 - fu) * cw + Math.min(fv, 1 - fv) * ch; rgb(o, .035 + .012 * hr, .055 + .02 * hr, .13 + .05 * hr); if (g < .0035 || cut < .018) rgb(o, .5, .52, .55); else if (Math.abs(frac(fu * 3) - .5) * cw / 3 < .0018) grey(o, .55); else if (Math.abs(frac(fv * 34) - .5) < .07) lift(o, .035); o.h = -.022; o.gl = .5; o.ro = .07 + .06 * mf(x, y, 3, 3, s); }; };
/* open water: overlapping ripples, dark below, glossy */
B.water = (P, s) => { const c = P.col || [.07, .16, .17]; return (x, y, o) => { reset(o); const a = mf(x, y, .35, 4, s), b = mf(x + .6 * a, y, 1.4, 4, s + 1), r = 1 - Math.abs(2 * b - 1); col(o, c, .8 + .5 * a); o.h = .1 * a + .07 * r; o.ro = .07; if (P.foam) { const f = P.foam * ss(.62, .8, mf(x, y, 1.1, 5, s + 2)); mixv(o, .8, .84, .84, f); o.ro = mix(o.ro, .8, f); } }; };

importScripts('./closeup.js');                               // close-up finishes for every material

/* =====================================================================
   Cut-outs: railings, lattice, ladders, mesh. Coverage in o.a, bar thickness from a union of line distances
   ===================================================================== */
const segD = (x, y, a, b, c, d) => { const vx = c - a, vy = d - b, t = cl(((x - a) * vx + (y - b) * vy) / (vx * vx + vy * vy), 0, 1); return Math.hypot(x - a - vx * t, y - b - vy * t); };
B.cut = (P, s) => {
  const c = P.col, k = P.kind, bars = [], th = P.th || .02, hz = (y, t = th) => bars.push([0, y, W, y, t]), vt = (x, t = th) => { bars.push([x, 0, x, H, t]); };
  if (k === 'rail' || k === 'cable' || k === 'picket') { hz(H - .03, .03); if (k !== 'picket') hz(.12); else hz(.1, .02); vt(0, .028); vt(W, .028); if (k === 'rail') hz(H * .55); if (k === 'cable') for (let i = 1; i < 6; i++) hz(.12 + (H - .2) * i / 6, .008); if (k === 'picket') { const n = Math.round(W / .12); for (let i = 1; i < n; i++) bars.push([W * i / n, .1, W * i / n, H, .01]); } }
  if (k === 'lattice') { const n = P.n || 1, t = P.th || .06; vt(t * .7, t); vt(W - t * .7, t); for (let i = 0; i < n; i++) { const a = H * i / n, b = H * (i + 1) / n; bars.push([0, a, W, b, t * .7], [W, a, 0, b, t * .7]); hz(a, t * .7); } hz(H, t * .7); }
  if (k === 'truss') { const n = P.n || 4, t = P.th || .06; hz(t, t); hz(H - t, t); for (let i = 0; i < n; i++) { const a = W * i / n, b = W * (i + .5) / n, e = W * (i + 1) / n; bars.push([a, 0, b, H, t * .7], [b, H, e, 0, t * .7]); } }
  if (k === 'ladder') { vt(.03, .025); vt(W - .03, .025); const n = Math.max(1, Math.round(H / .3)); for (let i = 0; i < n; i++) hz((i + .5) * H / n, .014); }
  if (k === 'stair') { vt(.03, .03); vt(W - .03, .03); const n = Math.max(1, Math.round(H / .25)); for (let i = 0; i < n; i++) hz((i + .5) * H / n, .07); }
  if (k === 'fence') { hz(H - .03, .03); hz(.05, .02); vt(0, .035); vt(W, .035); }
  return (x, y, o) => {
    reset(o); let d = -1, sh = 0; for (const b of bars) { const q = b[4] - segD(x, y, b[0], b[1], b[2], b[3]); if (q > d) { d = q; sh = b[4]; } }
    if (k === 'fence') { const g = .06, a = Math.abs(frac((x + y) / g) - .5) * g, b = Math.abs(frac((x - y) / g) - .5) * g, q = Math.max(.006, PW * .55) - Math.min(a, b) * .707; if (q > d) { d = q; sh = .01; } }
    o.a = edge(d); const r = sh ? Math.max(0, 1 - d / sh) : 1, a = mf(x, y, 3, 3, s); col(o, c, .84 + .2 * a); o.h = .02 * Math.sqrt(Math.max(0, 1 - r * r)); o.m = P.m == null ? .5 : P.m; o.ro = .5; rust(o, x, y, s + 3, P.rust || 0);
  };
};

/* =====================================================================
   Job protocol: 'gen' fills a band of rows (row 0 is the bottom), 'post' makes normals, occlusion and packed maps
   ===================================================================== */
/* the painter for one job: sets the tile size and returns (x, y) => fills o. The graphics-card version (glsl.js) is written from this same code */
function painter(m, o) {
  KH = m.micro == null ? 1 : m.micro; BIG = m.def === 'skin' ? 0 : 1; WEAR = m.P && (m.P.wear ?? m.P.rust ?? m.P.dirt) || .4; Y0 = m.y0; Y1 = m.y1;
  const { Nx, Ny, win } = m; W = m.W; H = m.H; PW = Math.max((win ? win[2] : W) / Nx, (win ? win[3] : H) / Ny); const lib = !B[m.def], mk = micro(m.def !== 'skin' && m.P && m.P.skin || (m.def === 'deck' && m.P.kind === 'asphalt' ? 'street' : m.def));
  if (lib) { const f = REG[m.def](m.P, m.seed, Ny), depth = m.depth, metal = m.metal || 0; return (x, y) => { o.ro = .9; f(x / W, 1 - y / H - 1e-7, o); o.h *= depth; o.m = metal; o.gl = o.em = 0; o.a = 1; if (mk) mk(x, y, o); }; }
  const f = B[m.def](m.P, m.seed); return m.def === 'elev' || !mk ? (x, y) => f(x, y, o) : (x, y) => { f(x, y, o); mk(x, y, o); };
}
/*#end-of-painting*/
function gen(m) {
  const { Nx, Ny, y0, y1, win } = m, n = (y1 - y0) * Nx, alb = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), h = new Float32Array(n), o = { r: 0, g: 0, b: 0, h: 0, ro: .9, m: 0, gl: 0, em: 0, a: 1 }, px = painter(m, o);
  const ox = win ? win[0] : 0, oy = win ? win[1] : 0, sw = win ? win[2] : W, sh = win ? win[3] : H, c8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + .5) | 0;
  for (let j = y0, i = 0; j < y1; j++) { let y = oy + (j + .5) / Ny * sh; if (win) y -= Math.floor(y / H) * H; for (let k = 0; k < Nx; k++, i++) { let x = ox + (k + .5) / Nx * sw; if (win) x -= Math.floor(x / W) * W; px(x, y); const q = i * 4; alb[q] = c8(o.r); alb[q + 1] = c8(o.g); alb[q + 2] = c8(o.b); alb[q + 3] = c8(m.cut ? o.a : o.em); mat[q] = 255; mat[q + 1] = c8(cl(o.ro, .03, 1)); mat[q + 2] = c8(o.m); mat[q + 3] = c8(o.gl); h[i] = o.h; } }
  return { alb, mat, h };
}
function boxR(a, b, Nx, Ny, r, wr) {                         // separable box blur; wr says how indices past the edge are treated
  const w = 2 * r + 1, t = new Float32Array(a.length), IX = new Int32Array(Nx + w + 1), IY = new Int32Array(Ny + w + 1); for (let i = 0; i < IX.length; i++) IX[i] = wr(i - r, Nx); for (let i = 0; i < IY.length; i++) IY[i] = wr(i - r, Ny) * Nx; const k = 1 / w;
  for (let y = 0; y < Ny; y++) { const q = y * Nx; let s = 0; for (let i = 0; i < w; i++) s += a[q + IX[i]]; for (let x = 0; x < Nx; x++) { t[q + x] = s * k; s += a[q + IX[x + w]] - a[q + IX[x]]; } }
  const S = new Float64Array(Nx); for (let i = 0; i < w; i++) { const q = IY[i]; for (let x = 0; x < Nx; x++) S[x] += t[q + x]; } for (let y = 0; y < Ny; y++) { const q = y * Nx, p = IY[y + w], m = IY[y]; for (let x = 0; x < Nx; x++) { b[q + x] = S[x] * k; S[x] += t[p + x] - t[m + x]; } }
}
/* rain runs down from whatever sticks out of the wall: sills, bands, lintels. Worked out from the relief itself, coarse, and
   shared with the close-up patches so both carry the same streaks */
function runoff(h, Nx, Ny, seed) {
  const w = Math.min(Nx, 384), q = Math.min(Ny, 384), g = new Float32Array(w * q), fx = Nx / w, fy = Ny / q; for (let y = 0; y < q; y++) for (let x = 0; x < w; x++) g[y * w + x] = h[Math.floor((y + .5) * fy) * Nx + Math.floor((x + .5) * fx)];
  const dy = H / q, k = Math.max(1, Math.round(.05 / dy)), out = new Uint8Array(w * q), fall = Math.exp(-dy / 1.05), pw = PW; PW = 1e-4; for (let x = 0; x < w; x++) {
    const X = (x + .5) / w * W, a = ss(.42, .78, .6 * mf(X, .37, 7, 2, seed + 61) + .4 * mf(X, .11, 1.3, 2, seed + 62)), b = mf(X, .73, 2.1, 2, seed + 63); let L = 0; for (let i = 0; i < q * 2; i++) { const y = q - 1 - i % q, up = g[((y + k) % q) * w + x], d = up - g[y * w + x]; if (d > .018) L = Math.max(L, Math.min(1, d * 9 + .15)); else if (d < -.018) L *= .25; L *= fall * (.94 + .06 * b); if (i >= q) out[y * w + x] = Math.min(1, L * (.25 + .95 * a)) * 255; } }
  PW = pw; return { w, h: q, d: out };
}
function weather(m, run, amt) {                               // darken and roughen along the streaks; glass and metal keep most of their shine
  const { alb, mat, Nx, Ny, win } = m, ox = win ? win[0] : 0, oy = win ? win[1] : 0, sw = win ? win[2] : m.W, sh = win ? win[3] : m.H, D = run.d, w = run.w, q = run.h; for (let y = 0; y < Ny; y++) { let v = (oy + (y + .5) / Ny * sh) / m.H * q - .5; v = ((v % q) + q) % q; const j = v | 0, fy = v - j, j1 = (j + 1) % q; for (let x = 0; x < Nx; x++) {
    let u = (ox + (x + .5) / Nx * sw) / m.W * w - .5; u = ((u % w) + w) % w; const i = u | 0, fx = u - i, i1 = (i + 1) % w, a = D[j * w + i], b = D[j * w + i1], c = D[j1 * w + i], e = D[j1 * w + i1], t = (a + (b - a) * fx + (c + (e - c) * fx - a - (b - a) * fx) * fy) / 255 * amt; if (t < .004) continue; const o = (y * Nx + x) * 4, g = mat[o + 3] > 100 ? .25 : 1, k = t * g;
    alb[o] *= 1 - .5 * k; alb[o + 1] *= 1 - .52 * k; alb[o + 2] *= 1 - .57 * k; mat[o + 1] = Math.min(255, mat[o + 1] + 26 * k); } }
}
/* a light copy of the heights, for building real geometry */
function shrink(nrm, Nx, Ny) { const w = Math.min(Nx, 512), h = Math.min(Ny, 512), d = new Uint8Array(w * h), a = Nx / w, b = Ny / h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = nrm[(Math.floor((y + .5) * b) * Nx + Math.floor((x + .5) * a)) * 4 + 3]; return { w, h, d }; }
/* small previews for the panel */
function previews(alb, nrm, mat, Nx, Ny, m, size = 96) {
  const span = Math.min(m.W, m.H, 6), P = {}, K = ['albedo', 'normal', 'height', 'spec', 'rough']; for (const k of K) P[k] = new Uint8ClampedArray(size * size * 4); const F = Math.max(.04, m.refl || .05) * 255; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const sx = Math.min(Nx - 1, Math.floor((x + .5) / size * span / m.W * Nx)), sy = Math.min(Ny - 1, Math.floor((1 - (y + .5) / size) * span / m.H * Ny)), i = (sy * Nx + sx) * 4, o = (y * size + x) * 4, me = mat[i + 2] / 255, gl = mat[i + 3] > 80; for (let k = 0; k < 3; k++) { P.albedo[o + k] = alb[i + k]; P.normal[o + k] = nrm[i + k]; P.height[o + k] = nrm[i + 3]; P.rough[o + k] = mat[i + 1]; P.spec[o + k] = 1.7 * (gl ? F : 10 + (alb[i + k] - 10) * me); } const A = m.cut ? alb[i + 3] : 255; for (const k of K) P[k][o + 3] = A; } return P;
}
/* everything the viewer samples, packed: colour + glow, normal xy, height + safe step, the material channels */
function pack(m, nrm, mat, cone) {
  const { alb, Nx, Ny, fam } = m, n = Nx * Ny, rg = new Uint8Array(n * 2), hc = new Uint8Array(n * 2), sh = Math.log2(cone.F); let e = false, g = false; for (let y = 0, i = 0; y < Ny; y++) for (let x = 0; x < Nx; x++, i++) { rg[i * 2] = nrm[i * 4]; rg[i * 2 + 1] = nrm[i * 4 + 1]; hc[i * 2] = nrm[i * 4 + 3]; hc[i * 2 + 1] = cone.d[(y >> sh) * cone.w + (x >> sh)]; if (alb[i * 4 + 3]) e = true; if (mat[i * 4 + 3] > 3) g = true; }
  if (m.split) return { hasE: e, hasG: g, alb, mat, rg, hc };            // large tiles: the four maps are compressed side by side
  return { hasE: e, hasG: g, maps: { alb: PK.chain(alb, 4, Nx, Ny, e || m.cut ? 'rgba' : 'rgb', fam, true), nrm: PK.chain(rg, 2, Nx, Ny, 'rg', fam), dep: PK.chain(hc, 2, Nx, Ny, 'rg', m.win ? null : fam, false, 1), mat: PK.chain(mat, 4, Nx, Ny, g ? 'rgba' : 'rgb', fam) } };
}
/* a close-up patch: heights keep far more precision (half floats, not limited to the tile's range) so relief of a tenth of a millimetre still counts */
const HFV = new Float32Array(1), HIV = new Uint32Array(HFV.buffer); const half16 = (v) => { HFV[0] = v; const b = HIV[0], e = ((b >> 23) & 255) - 112, s = (b >> 16) & 0x8000; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | ((b >> 13) & 1023); };
function packFine(m, nrm, mat, h, lo, rg) {
  const { alb, Nx, Ny, win } = m, n = Nx * Ny, nx = Nx >> 1, ny = Ny >> 1, q = new Float32Array(nx * ny), two = new Uint8Array(n * 2); let e = false, g = false; for (let i = 0; i < n; i++) { two[i * 2] = nrm[i * 4]; two[i * 2 + 1] = nrm[i * 4 + 1]; if (alb[i * 4 + 3]) e = true; if (mat[i * 4 + 3] > 3) g = true; } for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = (y * 2) * Nx + x * 2; q[y * nx + x] = (h[o] + h[o + 1] + h[o + Nx] + h[o + Nx + 1]) / 4; }
  const c = PK.cones(q, nx, ny, win[2], win[3], lo, rg, false, 3e5), L = []; let H0 = new Float32Array(nx * ny * 2), w = nx, z = ny; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * nx + x; H0[i * 2] = (q[i] - lo) / rg; H0[i * 2 + 1] = c.d[Math.min(c.h - 1, Math.floor(y / c.F)) * c.w + Math.min(c.w - 1, Math.floor(x / c.F))] / 255; }
  for (;;) { const d = new Uint16Array(w * z * 2); for (let i = 0; i < d.length; i++) d[i] = half16(H0[i]); L.push({ data: d, width: w, height: z }); if (w === 1 && z === 1) break; const W2 = Math.max(1, w >> 1), Z2 = Math.max(1, z >> 1), o = new Float32Array(W2 * Z2 * 2); for (let y = 0; y < Z2; y++) for (let x = 0; x < W2; x++) for (let k = 0; k < 2; k++) { const a = (y * 2 * w + x * 2) * 2 + k; o[(y * W2 + x) * 2 + k] = (H0[a] + H0[a + 2] + H0[a + w * 2] + H0[a + w * 2 + 2]) / 4; } H0 = o; w = W2; z = Z2; }
  return { hasE: e, hasG: g, dep: L, alb, mat, two };   // colour, normals and material are then compressed side by side
}
function post(m) {
  W = m.W; H = m.H;
  const { h, Nx, Ny, mat, win } = m, n = Nx * Ny, dx = (win ? win[2] : m.W) / Nx, dy = (win ? win[3] : m.H) / Ny, nrm = new Uint8Array(n * 4); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const v = h[i]; if (v < lo) lo = v; if (v > hi) hi = v; } if (win || m.fix) { lo = m.lo; hi = m.hi; } const wr = win ? (i, k) => (i < 0 ? 0 : i >= k ? k - 1 : i) : wrapN; const rg = Math.max(hi - lo, 1e-4), kx = 1 / (8 * dx), ky = 1 / (8 * dy);
  for (let y = 0; y < Ny; y++) {
    const a = wr(y - 1, Ny) * Nx, b = y * Nx, c = wr(y + 1, Ny) * Nx;
    for (let x = 0; x < Nx; x++) {
      const l = x ? x - 1 : wr(-1, Nx), r = x < Nx - 1 ? x + 1 : wr(Nx, Nx), gx = (h[a + r] + 2 * h[b + r] + h[c + r] - h[a + l] - 2 * h[b + l] - h[c + l]) * kx, gy = (h[c + l] + 2 * h[c + x] + h[c + r] - h[a + l] - 2 * h[a + x] - h[a + r]) * ky;
      const nx = cl(-gx, -2.5, 2.5), ny = cl(-gy, -2.5, 2.5), q = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (b + x) * 4; nrm[i] = (nx * q * .5 + .5) * 255 + .5; nrm[i + 1] = (ny * q * .5 + .5) * 255 + .5; nrm[i + 2] = (q * .5 + .5) * 255 + .5; nrm[i + 3] = cl((h[b + x] - lo) / rg, 0, 1) * 255 + .5;
    }
  }
  // occlusion: how far a point sits below its neighbourhood, compared at a few real distances
  // for a close-up patch this is worked out at half size, which is plenty for shading that is several pixels wide
  const ds = win ? 2 : 1, ox = Nx / ds, oy = Ny / ds, on = ox * oy; let hs = h; if (ds > 1) { hs = new Float32Array(on); for (let y = 0; y < oy; y++) for (let x = 0; x < ox; x++) { const o = y * 2 * Nx + x * 2; hs[y * ox + x] = (h[o] + h[o + 1] + h[o + Nx] + h[o + Nx + 1]) * .25; } }
  const occ = new Float32Array(on), bl = new Float32Array(on), px = Math.min(dx, dy) * ds; for (const [r, w] of [...(win ? [[.0016, .75], [.006, .8]] : []), [.03, .9], [.1, .8], [.3, .7], [.7, .45]]) { const R = Math.min(Math.round(r / px), (Math.min(ox, oy) >> 1) - 1); if (R < 1 || (win && r > .11)) continue; boxR(hs, bl, ox, oy, R, wr); for (let i = 0; i < on; i++) { const d = bl[i] - hs[i]; if (d > 0) occ[i] += w * Math.min(1, d / r); } }
  const amb = m.amb == null ? 1 : m.amb; if (ds === 1) for (let i = 0; i < n; i++) mat[i * 4] = Math.max(.18, 1 - .85 * occ[i]) * amb * 255; else for (let y = 0; y < Ny; y++) { const j = (y >> 1) * ox, j1 = Math.min(oy - 1, (y >> 1) + (y & 1)) * ox; for (let x = 0; x < Nx; x++) { const u = x >> 1, u1 = Math.min(ox - 1, u + (x & 1)); mat[(y * Nx + x) * 4] = Math.max(.18, 1 - .2125 * (occ[j + u] + occ[j + u1] + occ[j1 + u] + occ[j1 + u1])) * amb * 255; } }
  let h16 = null; if (m.h16) { h16 = new Uint16Array(n); for (let i = 0; i < n; i++) h16[i] = (h[i] - lo) / rg * 65535; }
  let run = m.run; const amt = m.stain || 0; if (amt > 0) { run = run || runoff(h, Nx, Ny, m.seed || 1); weather(m, run, amt); }
  if (m.pack && win) return { lo, hi, run, ...packFine(m, nrm, mat, h, lo, rg) };
  const cone = m.pack || m.cone ? PK.cones(h, Nx, Ny, win ? win[2] : m.W, win ? win[3] : m.H, lo, rg, !win, m.pack ? (n > 3e5 ? 3e5 : 7e4) : 1.2e6) : null;
  const rel = !win && !m.cut ? shrink(nrm, Nx, Ny) : null;
  if (m.pack) return { lo, hi, run, rel, thumbs: win ? null : previews(m.alb, nrm, mat, Nx, Ny, m), ...pack(m, nrm, mat, cone) };
  return { alb: m.alb, nrm, mat, lo, hi, h16, run, rel, cone: cone && { d: cone.d, w: cone.w, h: cone.h } };
}
/* a ready-made texture (starters.js): four small pictures back into colour, material and relief */
let UCV = null; async function unpack(m) { const n = m.w * m.h, P = []; UCV ||= new OffscreenCanvas(m.w, m.h); if (UCV.width !== m.w || UCV.height !== m.h) { UCV.width = m.w; UCV.height = m.h; } const g = UCV.getContext('2d', { willReadFrequently: true }); g.globalCompositeOperation = 'copy'; for (const b of m.img) { const im = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); g.drawImage(im, 0, 0); im.close(); P.push(g.getImageData(0, 0, m.w, m.h).data); } const [a, b, c, d] = P, alb = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), h = new Float32Array(n); for (let i = 0, q = 0; i < n; i++, q += 4) { alb[q] = a[q]; alb[q + 1] = a[q + 1]; alb[q + 2] = a[q + 2]; alb[q + 3] = d[q + 1]; mat[q] = 255; mat[q + 1] = b[q]; mat[q + 2] = c[q + 2]; mat[q + 3] = d[q]; h[i] = m.lo + (c[q] * 256 + c[q + 1]) * m.st; } return { alb, mat, h }; }
self.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.type === 'meta') postMessage({ id: m.id, presets: META, biomes: BIOMES });
    else if (m.type === 'gen') { const r = gen(m); postMessage({ id: m.id, ...r }, [r.alb.buffer, r.mat.buffer, r.h.buffer]); }
    else if (m.type === 'unpack') unpack(m).then((r) => postMessage({ id: m.id, ...r }, [r.alb.buffer, r.mat.buffer, r.h.buffer]), (x) => postMessage({ id: m.id, error: String(x) }));
    else if (m.type === 'chain') { const L = PK.chain(m.src, m.ch, m.w, m.h, m.kind, m.fam, m.srgb, m.cone); postMessage({ id: m.id, L }, [...new Set(L.map((l) => l.data.buffer))]); }
    else if (m.type === 'post') { const r = post(m), t = m.pack && m.win ? [...r.dep.map((l) => l.data.buffer), r.alb.buffer, r.mat.buffer, r.two.buffer] : m.pack && m.split ? [r.alb.buffer, r.mat.buffer, r.rg.buffer, r.hc.buffer] : m.pack ? [...new Set(Object.values(r.maps).flatMap((L) => L.map((l) => l.data.buffer)))] : [r.nrm.buffer, r.mat.buffer, r.alb.buffer]; if (r.h16) t.push(r.h16.buffer); postMessage({ id: m.id, ...r }, t); }
  } catch (err) { postMessage({ id: m.id, error: String((err && err.stack) || err) }); }
};
