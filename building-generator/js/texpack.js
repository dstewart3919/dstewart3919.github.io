/* GPU texture packing, run inside the texture workers (loaded with importScripts): mip chains, safe step distances for the
   parallax, and block compression to BC1/BC3/BC4/BC5 (desktop) or ETC2/EAC (phones). Rows run bottom up, like the maps. */
const PK = (() => {
  /* ---------- the four colours nearest a block: principal axis, then one least-squares pass ---------- */
  const R = new Float32Array(16), G = new Float32Array(16), B = new Float32Array(16);
  const to565 = (r, g, b) => ((Math.max(0, Math.min(31, r * 31 / 255 + .5)) | 0) << 11) | ((Math.max(0, Math.min(63, g * 63 / 255 + .5)) | 0) << 5) | (Math.max(0, Math.min(31, b * 31 / 255 + .5)) | 0);
  /* flat blocks: the pair of ends whose one-third mix lands closest, or 5-6 bit rounding would tint plain greys */
  const pairs = (bits) => { const m = (1 << bits) - 1, x = (v) => bits === 5 ? (v << 3) | (v >> 2) : (v << 2) | (v >> 4), T = new Uint16Array(256); for (let v = 0; v < 256; v++) { let b = 1e9; for (let a = Math.max(0, (v * m / 255 | 0) - 2); a <= Math.min(m, (v * m / 255 | 0) + 3); a++) for (let c = Math.max(0, a - 4); c <= Math.min(m, a + 4); c++) { const e = Math.abs((2 * x(a) + x(c)) / 3 - v) + Math.abs(a - c) * .02; if (e < b) { b = e; T[v] = (a << 8) | c; } } } return T; }, P5 = pairs(5), P6 = pairs(6);
  const flat1 = (r, g, b, d, o) => { const x = P5[r], y = P6[g], z = P5[b]; let c0 = ((x >> 8) << 11) | ((y >> 8) << 5) | (z >> 8), c1 = ((x & 255) << 11) | ((y & 255) << 5) | (z & 255), k = 0xaa; if (c0 < c1) { const t = c0; c0 = c1; c1 = t; k = 0xff; } if (c0 === c1) k = 0; d[o] = c0 & 255; d[o + 1] = c0 >> 8; d[o + 2] = c1 & 255; d[o + 3] = c1 >> 8; d[o + 4] = d[o + 5] = d[o + 6] = d[o + 7] = k; };
  function bc1(d, o) {
    let mr = 0, mg = 0, mb = 0; for (let i = 0; i < 16; i++) { mr += R[i]; mg += G[i]; mb += B[i]; } mr /= 16; mg /= 16; mb /= 16; let a = 0, b = 0, c = 0, e = 0, f = 0, g = 0; for (let i = 0; i < 16; i++) { const x = R[i] - mr, y = G[i] - mg, z = B[i] - mb; a += x * x; b += x * y; c += x * z; e += y * y; f += y * z; g += z * z; }
    let c0, c1; if (a + e + g < 60) { flat1(Math.round(mr), Math.round(mg), Math.round(mb), d, o); return; } {
      let x = a + b + c, y = b + e + f, z = c + f + g; if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-3) { x = 1; y = .9; z = .8; } for (let k = 0; k < 3; k++) { const m = 1 / Math.max(Math.abs(x), Math.abs(y), Math.abs(z), 1e-9), X = x * m, Y = y * m, Z = z * m; x = a * X + b * Y + c * Z; y = b * X + e * Y + f * Z; z = c * X + f * Y + g * Z; } const l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
      let lo = 1e9, hi = -1e9; for (let i = 0; i < 16; i++) { const t = (R[i] - mr) * x + (G[i] - mg) * y + (B[i] - mb) * z; if (t < lo) lo = t; if (t > hi) hi = t; } const pad = (hi - lo) / 32, H = hi - pad, L = lo + pad, s = 3 / Math.max(H - L, 1e-6);
      let aa = 0, ab = 0, bb = 0, ar = 0, ag = 0, ab_ = 0, br = 0, bg = 0, bb_ = 0; for (let i = 0; i < 16; i++) { const t = (R[i] - mr) * x + (G[i] - mg) * y + (B[i] - mb) * z, q = Math.max(0, Math.min(3, Math.round((t - L) * s))) / 3, w = 1 - q; aa += w * w; ab += w * q; bb += q * q; ar += w * R[i]; ag += w * G[i]; ab_ += w * B[i]; br += q * R[i]; bg += q * G[i]; bb_ += q * B[i]; }
      const det = aa * bb - ab * ab; if (Math.abs(det) > 1e-4) { const k = 1 / det; c1 = to565((ar * bb - br * ab) * k, (ag * bb - bg * ab) * k, (ab_ * bb - bb_ * ab) * k); c0 = to565((br * aa - ar * ab) * k, (bg * aa - ag * ab) * k, (bb_ * aa - ab_ * ab) * k); } else { c0 = to565(mr + x * H, mg + y * H, mb + z * H); c1 = to565(mr + x * L, mg + y * L, mb + z * L); }
    }
    if (c0 < c1) { const t = c0; c0 = c1; c1 = t; } let bits = 0; if (c0 !== c1) {
      const r0 = (c0 >> 11) * 255 / 31, g0 = ((c0 >> 5) & 63) * 255 / 63, b0 = (c0 & 31) * 255 / 31, r1 = (c1 >> 11) * 255 / 31, g1 = ((c1 >> 5) & 63) * 255 / 63, b1 = (c1 & 31) * 255 / 31, dr = r1 - r0, dg = g1 - g0, db = b1 - b0, k = 3 / (dr * dr + dg * dg + db * db); for (let i = 15; i >= 0; i--) { let t = Math.round(((R[i] - r0) * dr + (G[i] - g0) * dg + (B[i] - b0) * db) * k); t = t < 0 ? 0 : t > 3 ? 3 : t; bits = (bits << 2) | (t === 0 ? 0 : t === 3 ? 1 : t + 1); } }
    d[o] = c0 & 255; d[o + 1] = c0 >> 8; d[o + 2] = c1 & 255; d[o + 3] = c1 >> 8; d[o + 4] = bits & 255; d[o + 5] = (bits >>> 8) & 255; d[o + 6] = (bits >>> 16) & 255; d[o + 7] = bits >>> 24;
  }
  /* one channel in eight steps between two ends */
  function bc4(v, d, o) {
    let lo = 255, hi = 0; for (let i = 0; i < 16; i++) { const x = v[i]; if (x < lo) lo = x; if (x > hi) hi = x; } d[o] = hi; d[o + 1] = lo; if (hi === lo) { d.fill(0, o + 2, o + 8); return; } const k = 7 / (hi - lo); let acc = 0, n = 0, q = o + 2; for (let i = 0; i < 16; i++) { const t = ((hi - v[i]) * k + .5) | 0; acc |= (t === 0 ? 0 : t === 7 ? 1 : t + 1) << n; n += 3; while (n >= 8) { d[q++] = acc & 255; acc >>= 8; n -= 8; } }
  }
  /* ---------- ETC2 colour (the ETC1 subset) and EAC single channels ---------- */
  const TB = [2, 5, 9, 13, 18, 24, 33, 47], TL = [8, 17, 29, 42, 60, 80, 106, 183], sub = [new Uint8Array(16), new Uint8Array(16)]; for (let i = 0; i < 16; i++) { sub[0][i] = (i & 3) > 1 ? 1 : 0; sub[1][i] = i > 7 ? 1 : 0; }
  const cw = [0, 0], best = new Uint8Array(16), tmp = new Uint8Array(16), DV = new Float32Array(16);
  const EV = (flip, half, r, g, b) => {                      // best brightness table for one half block: returns the error and leaves the picks in tmp
    let mx = 0, lim = 1e18, tab = 0; const S = sub[flip]; for (let i = 0; i < 16; i++) if (S[i] === half) { const v = (R[i] - r) * .3 + (G[i] - g) * .59 + (B[i] - b) * .11; DV[i] = v; const a = v < 0 ? -v : v; if (a > mx) mx = a; } let t0 = 0; while (t0 < 7 && TL[t0] < mx * .8) t0++;
    for (let t = Math.max(0, t0 - 2); t <= t0; t++) { const m = (TB[t] + TL[t]) / 2; let er = 0; for (let i = 0; i < 16; i++) if (S[i] === half) { const v = DV[i], a = v < 0 ? -v : v, q = a - (a < m ? TB[t] : TL[t]); er += q * q; } if (er < lim) { lim = er; tab = t; } }
    const m = (TB[tab] + TL[tab]) / 2; for (let i = 0; i < 16; i++) if (S[i] === half) { const v = DV[i]; tmp[i] = (v < 0 ? 2 : 0) + ((v < 0 ? -v : v) < m ? 0 : 1); } cw[half] = tab; return lim;
  };
  const c5 = (v) => Math.max(0, Math.min(31, v * 31 / 255 + .5)) | 0, x5 = (v) => (v << 3) | (v >> 2), c4 = (v) => Math.max(0, Math.min(15, v * 15 / 255 + .5)) | 0;
  const planar = (r, g, b, d, o) => {                        // one even colour at 6-7-6 bits
    const q = (v, m) => Math.max(0, Math.min(m, Math.round(v * m / 255))), R6 = q(r, 63), G7 = q(g, 127), B6 = q(b, 63); let b0 = (R6 << 1) | (G7 >> 6), b1 = ((G7 & 63) << 1) | (B6 >> 5); const over = (v) => { const x = v >> 3, y = (v & 7) > 3 ? (v & 7) - 8 : v & 7; return x + y < 0 || x + y > 31; }; if (over(b0)) b0 |= 128; if (over(b1)) b1 |= 128;
    const xx = (B6 >> 3) & 3, lo = B6 & 7, yy = lo >> 1; const b2 = xx + yy >= 4 ? 0xe0 | (xx << 3) | yy : (xx << 3) | 4 | yy, b3 = ((lo & 1) << 7) | ((R6 >> 1) << 2) | 2 | (R6 & 1); d[o] = b0; d[o + 1] = b1; d[o + 2] = b2; d[o + 3] = b3; d[o + 4] = (G7 << 1) | (B6 >> 5); d[o + 5] = ((B6 & 31) << 3) | (R6 >> 3); d[o + 6] = ((R6 & 7) << 5) | (G7 >> 2); d[o + 7] = ((G7 & 3) << 6) | B6;
  };
  function etc(d, o) {
    { let r = 0, g = 0, b = 0, v = 0; for (let i = 0; i < 16; i++) { r += R[i]; g += G[i]; b += B[i]; } r /= 16; g /= 16; b /= 16; for (let i = 0; i < 16; i++) v += (R[i] - r) ** 2 + (G[i] - g) ** 2 + (B[i] - b) ** 2; if (v < 60) { planar(r, g, b, d, o); return; } }
    let be = 1e18, H0 = 0, H1 = 0, H2 = 0, H3 = 0; for (let fl = 0; fl < 2; fl++) {
      const S = sub[fl], s = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 16; i++) { const k = S[i] * 3; s[k] += R[i]; s[k + 1] += G[i]; s[k + 2] += B[i]; } for (let i = 0; i < 6; i++) s[i] /= 8; const a = [c5(s[0]), c5(s[1]), c5(s[2])], b = [c5(s[3]), c5(s[4]), c5(s[5])], dd = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dif = dd.every((v) => v >= -4 && v <= 3); let h0, h1, h2, e;
      if (dif) { e = EV(fl, 0, x5(a[0]), x5(a[1]), x5(a[2])) + EV(fl, 1, x5(b[0]), x5(b[1]), x5(b[2])); h0 = (a[0] << 3) | (dd[0] & 7); h1 = (a[1] << 3) | (dd[1] & 7); h2 = (a[2] << 3) | (dd[2] & 7); } else { const p = s.map(c4); e = EV(fl, 0, p[0] * 17, p[1] * 17, p[2] * 17) + EV(fl, 1, p[3] * 17, p[4] * 17, p[5] * 17); h0 = (p[0] << 4) | p[3]; h1 = (p[1] << 4) | p[4]; h2 = (p[2] << 4) | p[5]; }
      if (e < be) { be = e; H0 = h0; H1 = h1; H2 = h2; H3 = (cw[0] << 5) | (cw[1] << 2) | (dif ? 2 : 0) | fl; best.set(tmp); }
    }
    let ms = 0, ls = 0; for (let i = 0; i < 16; i++) { const k = (i & 3) * 4 + (i >> 2), q = best[i]; ms |= (q >> 1) << k; ls |= (q & 1) << k; } d[o] = H0; d[o + 1] = H1; d[o + 2] = H2; d[o + 3] = H3; d[o + 4] = ms >> 8; d[o + 5] = ms & 255; d[o + 6] = ls >> 8; d[o + 7] = ls & 255;
  }
  const EM = [[-3, -6, -9, -15, 2, 5, 8, 14], [-3, -7, -10, -13, 2, 6, 9, 12], [-2, -5, -8, -13, 1, 4, 7, 12], [-2, -4, -6, -13, 1, 3, 5, 12], [-3, -6, -8, -12, 2, 5, 7, 11], [-3, -7, -9, -11, 2, 6, 8, 10], [-4, -7, -8, -11, 3, 6, 7, 10], [-3, -5, -8, -11, 2, 4, 7, 10], [-2, -6, -8, -10, 1, 5, 7, 9], [-2, -5, -8, -10, 1, 4, 7, 9], [-2, -4, -8, -10, 1, 3, 7, 9], [-2, -5, -7, -10, 1, 4, 6, 9], [-3, -4, -7, -10, 2, 3, 6, 9], [-1, -2, -3, -10, 0, 1, 2, 9], [-4, -6, -8, -9, 3, 5, 7, 8], [-3, -5, -7, -9, 2, 4, 6, 8]], TRY = [0, 2, 5, 11, 13, 15];
  function eac(v, d, o) {
    let lo = 255, hi = 0; for (let i = 0; i < 16; i++) { const x = v[i]; if (x < lo) lo = x; if (x > hi) hi = x; } if (hi === lo) { d[o] = lo; d[o + 1] = (1 << 4) | 13; const P = 4; let n = 0, acc = 0, q = o + 2; for (let i = 0; i < 16; i++) { acc = (acc << 3) | P; n += 3; while (n >= 8) { n -= 8; d[q++] = (acc >> n) & 255; acc &= (1 << n) - 1; } } return; }
    let be = 1e18, bb = 0, bm = 1, bt = 0; for (const t of TRY) { const M = EM[t], sp = M[7] - M[3], m = Math.max(1, Math.min(15, Math.round((hi - lo) / sp))), b = Math.max(0, Math.min(255, Math.round((hi + lo) / 2 - (M[7] + M[3]) / 2 * m))); let e = 0; for (let i = 0; i < 16; i++) { let q = 1e9; for (let k = 0; k < 8; k++) { let w = b + M[k] * m; w = w < 0 ? 0 : w > 255 ? 255 : w; const z = Math.abs(w - v[i]); if (z < q) q = z; } e += q * q; if (e >= be) break; } if (e < be) { be = e; bb = b; bm = m; bt = t; } }
    d[o] = bb; d[o + 1] = (bm << 4) | bt; const M = EM[bt]; let n = 0, acc = 0, q = o + 2; for (let i = 0; i < 16; i++) { const x = v[(i & 3) * 4 + (i >> 2)]; let z = 1e9, j = 0; for (let k = 0; k < 8; k++) { let w = bb + M[k] * bm; w = w < 0 ? 0 : w > 255 ? 255 : w; const y = Math.abs(w - x); if (y < z) { z = y; j = k; } } acc = (acc << 3) | j; n += 3; while (n >= 8) { n -= 8; d[q++] = (acc >> n) & 255; acc &= (1 << n) - 1; } }
  }
  const V = new Uint8Array(16);
  /* kind: 'rgb' 'rgba' 'rg'. src has ch channels. etcFam picks the phone formats */
  function level(src, ch, w, h, kind, etcFam) {
    const bx = Math.max(1, w + 3 >> 2), by = Math.max(1, h + 3 >> 2), bs = kind === 'rgb' ? 8 : 16, d = new Uint8Array(bx * by * bs), px = new Int32Array(16), one = etcFam ? eac : bc4, col = etcFam ? etc : bc1; let o = 0;
    for (let y = 0; y < by; y++) for (let x = 0; x < bx; x++) {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) px[j * 4 + i] = (Math.min(h - 1, y * 4 + j) * w + Math.min(w - 1, x * 4 + i)) * ch;
      if (kind === 'rg') { for (let i = 0; i < 16; i++) V[i] = src[px[i]]; one(V, d, o); for (let i = 0; i < 16; i++) V[i] = src[px[i] + 1]; one(V, d, o + 8); o += 16; continue; }
      if (kind === 'rgba') { for (let i = 0; i < 16; i++) V[i] = src[px[i] + 3]; one(V, d, o); o += 8; } for (let i = 0; i < 16; i++) { const p = px[i]; R[i] = src[p]; G[i] = src[p + 1]; B[i] = src[p + 2]; } col(d, o); o += 8;
    } return d;
  }
  const SQ = Float32Array.from({ length: 256 }, (_, i) => i * i);
  function half(s, ch, w, h, srgb, low) {                    // next mip: colours average as light, step distances keep to the safe side
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), d = new Uint8Array(W * H * ch), ax = w > 1 ? ch : 0, ay = h > 1 ? w * ch : 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = ((h > 1 ? y * 2 : 0) * w + (w > 1 ? x * 2 : 0)) * ch, o = (y * W + x) * ch; for (let k = 0; k < ch; k++) { const a = s[p + k], b = s[p + ax + k], c = s[p + ay + k], e = s[p + ax + ay + k]; d[o + k] = srgb && k < 3 ? Math.sqrt((SQ[a] + SQ[b] + SQ[c] + SQ[e]) / 4) + .5 : low === k ? Math.min(a, b, c, e) * .5 + (a + b + c + e) * .125 : (a + b + c + e + 2) >> 2; } } return [d, W, H];
  }
  function chain(src, ch, w, h, kind, fam, srgb, low) { const L = []; let s = src; for (;;) { L.push({ data: fam ? level(s, ch, w, h, kind, fam === 'etc') : s, width: w, height: h }); if (w === 1 && h === 1) break; [s, w, h] = half(s, ch, w, h, srgb, low); } return L; }
  /* ---------- safe step distances: from each point, the widest upward cone that touches nothing. In metres per full relief,
     stored as sqrt(c / (8 * relief)). Found with a pyramid of highest points, so it is quick and never too wide ---------- */
  function cones(h, Nx, Ny, W, H, lo, rg, wrap, most = 1.2e6) {
    let nx = Nx, ny = Ny, F = 1; while (nx * ny > most && nx > 32 && ny > 32) { nx >>= 1; ny >>= 1; F *= 2; } const n = nx * ny, top = new Float32Array(n), bot = new Float32Array(n); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let a = -1, b = 2; for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { const v = (h[(y * F + j) * Nx + x * F + i] - lo) / rg; if (v > a) a = v; if (v < b) b = v; } top[y * nx + x] = a; bot[y * nx + x] = b; }
    const P = [[top, nx, ny]]; while (P[P.length - 1][1] > 1 || P[P.length - 1][2] > 1) { const [s, w, q] = P[P.length - 1], ww = Math.max(1, w >> 1), qq = Math.max(1, q >> 1), d = new Float32Array(ww * qq); for (let y = 0; y < q; y++) for (let x = 0; x < w; x++) { const o = Math.min(qq - 1, y >> (q > 1 ? 1 : 0)) * ww + Math.min(ww - 1, x >> (w > 1 ? 1 : 0)); if (s[y * w + x] > d[o]) d[o] = s[y * w + x]; } P.push([d, ww, qq]); }
    const cap = 8 * rg, out = new Uint8Array(n), px = W / nx, py = H / ny; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const b = bot[y * nx + x]; let c = cap; if (b < .999) { const X = (x + .5) * px, Y = (y + .5) * py; for (let l = 0; l < P.length; l++) { const [d, w, q] = P[l], sx = W / w, sy = H / q, cx = Math.min(w - 1, (x * w / nx) | 0), cy = Math.min(q - 1, (y * q / ny) | 0); if (l > 1 && Math.min(sx, sy) * .5 > c * (1 - b)) break;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; let u = cx + i, v = cy + j; if (wrap) { u = (u + w) % w; v = (v + q) % q; } else if (u < 0 || v < 0 || u >= w || v >= q) continue; const e = d[v * w + u] - b; if (e <= .004) continue; const dx = i < 0 ? X - cx * sx : i > 0 ? (cx + 1) * sx - X : 0, dy = j < 0 ? Y - cy * sy : j > 0 ? (cy + 1) * sy - Y : 0, r = Math.hypot(dx, dy) / e; if (r < c) c = r; } } }
      out[y * nx + x] = Math.sqrt(c / cap) * 255; }
    return { d: out, w: nx, h: ny, F };
  }
  return { chain, cones, level };
})();
