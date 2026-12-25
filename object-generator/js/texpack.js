/* Block compression for texture sets, in plain JS, so a set stays small on the graphics chip. Two families: BC (desktop) and
   ASTC 4x4 (phones and tablets). A set becomes three pictures: colour + height (8 bits a texel), the normal's two slopes
   (8 bits) and roughness + metalness at half size (2 bits): 18 bits a texel instead of 64. */
(() => {
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/* ---------- BC ---------- */
/* one channel of a 4x4 block, eight steps between its ends (BC4, and the alpha of BC3) */
function bc4(p, c, out, o) {
  let a = 0, b = 255; for (let i = 0; i < 16; i++) { const v = p[i * 4 + c]; if (v > a) a = v; if (v < b) b = v; } out[o] = a; out[o + 1] = b; if (a === b) { for (let i = 2; i < 8; i++) out[o + i] = 0; return; }
  const s = 7 / (a - b); let lo = 0, hi = 0; for (let i = 0; i < 16; i++) { const t = ((a - p[i * 4 + c]) * s + .5) | 0, k = t === 0 ? 0 : t === 7 ? 1 : t + 1; if (i < 8) lo |= k << (i * 3); else hi |= k << ((i - 8) * 3); }
  out[o + 2] = lo; out[o + 3] = lo >> 8; out[o + 4] = lo >> 16; out[o + 5] = hi; out[o + 6] = hi >> 8; out[o + 7] = hi >> 16;
}
const ax = new Float64Array(6);
/* the two colours a block runs between: its main direction, found by a few steps of power iteration */
function ends(p) {
  let mr = 0, mg = 0, mb = 0; for (let i = 0; i < 64; i += 4) { mr += p[i]; mg += p[i + 1]; mb += p[i + 2]; } mr /= 16; mg /= 16; mb /= 16; let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0; for (let i = 0; i < 64; i += 4) { const r = p[i] - mr, g = p[i + 1] - mg, b = p[i + 2] - mb; rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b; }
  let x = 1, y = 1, z = 1; for (let k = 0; k < 4; k++) { const a = rr * x + rg * y + rb * z, b = rg * x + gg * y + gb * z, c = rb * x + gb * y + bb * z, m = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)); if (m < 1e-6) { x = y = z = .577; break; } x = a / m; y = b / m; z = c / m; } const l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l;
  let lo = 1e9, hi = -1e9; for (let i = 0; i < 64; i += 4) { const t = (p[i] - mr) * x + (p[i + 1] - mg) * y + (p[i + 2] - mb) * z; if (t < lo) lo = t; if (t > hi) hi = t; } const e = (hi - lo) / 20; lo += e; hi -= e;
  ax[0] = mr + x * hi; ax[1] = mg + y * hi; ax[2] = mb + z * hi; ax[3] = mr + x * lo; ax[4] = mg + y * lo; ax[5] = mb + z * lo;
}
const q5 = (v) => clamp(Math.round(v * 31 / 255), 0, 31), q6 = (v) => clamp(Math.round(v * 63 / 255), 0, 63);
function bc3(p, out, o) {
  bc4(p, 3, out, o); ends(p); let r0 = q5(ax[0]), g0 = q6(ax[1]), b0 = q5(ax[2]), r1 = q5(ax[3]), g1 = q6(ax[4]), b1 = q5(ax[5]), A = r0 << 11 | g0 << 5 | b0, B = r1 << 11 | g1 << 5 | b1; if (A < B) { [A, B] = [B, A]; [r0, r1] = [r1, r0]; [g0, g1] = [g1, g0]; [b0, b1] = [b1, b0]; }
  let bits = 0; if (A !== B) { const x0 = r0 * 8.226, y0 = g0 * 4.048, z0 = b0 * 8.226, dx = r1 * 8.226 - x0, dy = g1 * 4.048 - y0, dz = b1 * 8.226 - z0, k = 3 / (dx * dx + dy * dy + dz * dz); for (let i = 0; i < 16; i++) { const t = clamp((((p[i * 4] - x0) * dx + (p[i * 4 + 1] - y0) * dy + (p[i * 4 + 2] - z0) * dz) * k + .5) | 0, 0, 3); bits |= (t === 0 ? 0 : t === 3 ? 1 : t + 1) << (i * 2); } }
  out[o + 8] = A; out[o + 9] = A >> 8; out[o + 10] = B; out[o + 11] = B >> 8; out[o + 12] = bits; out[o + 13] = bits >> 8; out[o + 14] = bits >> 16; out[o + 15] = bits >> 24;
}
/* ---------- ASTC 4x4, two weight planes of two bits, one pair of end colours ---------- */
const U48 = new Uint8Array(48), N48 = new Uint8Array(256), TRIT = new Uint8Array(243);
for (let v = 0; v < 48; v++) { const D = v >> 4, m = v & 15, a = m & 1, b = m >> 1 & 1, c = m >> 2 & 1, d = m >> 3 & 1, A = a ? 511 : 0, B = d << 8 | c << 7 | b << 6 | d << 2 | c << 1 | b; let T = D * 22 + B; T ^= A; U48[v] = (A & 128) | (T >> 2); }
for (let i = 0; i < 256; i++) { let bd = 1e9; for (let v = 0; v < 48; v++) { const d = Math.abs(U48[v] - i); if (d < bd) { bd = d; N48[i] = v; } } }
for (let T = 255; T >= 0; T--) { const b = (i) => T >> i & 1; let C, t4, t3, t2, t1, t0; if ((T >> 2 & 7) === 7) { C = (T >> 5 & 7) << 2 | T & 3; t4 = t3 = 2; } else { C = T & 31; if ((T >> 5 & 3) === 3) { t4 = 2; t3 = b(7); } else { t4 = b(7); t3 = T >> 5 & 3; } } const c = (i) => C >> i & 1; if ((C & 3) === 3) { t2 = 2; t1 = c(4); t0 = c(3) << 1 | (c(2) & ~c(3) & 1); } else if ((C >> 2 & 3) === 3) { t2 = 2; t1 = 2; t0 = C & 3; } else { t2 = c(4); t1 = C >> 2 & 3; t0 = c(1) << 1 | (c(0) & ~c(1) & 1); } TRIT[t0 + 3 * t1 + 9 * t2 + 27 * t3 + 81 * t4] = T; }
const W = new Uint32Array(4); const put = (at, n, v) => { const i = at >> 5, s = at & 31; W[i] |= v << s; if (s + n > 32) W[i + 1] |= v >>> (32 - s); };
const flush = (out, o) => { for (let i = 0; i < 4; i++) { const v = W[i]; out[o + i * 4] = v; out[o + i * 4 + 1] = v >>> 8; out[o + i * 4 + 2] = v >>> 16; out[o + i * 4 + 3] = v >>> 24; W[i] = 0; } };
const MODE = 1090, REV = [0, 2, 1, 3], wa = new Uint8Array(16), wb = new Uint8Array(16), E = new Uint8Array(8), G = new Uint8Array(8);
const weights = () => { let a = 0, b = 0; for (let i = 0; i < 8; i++) { a |= (REV[wa[i]] << 2 | REV[wb[i]]) << (28 - i * 4); b |= (REV[wa[i + 8]] << 2 | REV[wb[i + 8]]) << (28 - i * 4); } W[3] = a; W[2] = b; };   // stored backwards from the top bit
function astc4(p, out, o) {
  ends(p); let a = 0, b = 255; for (let i = 3; i < 64; i += 4) { const v = p[i]; if (v > a) a = v; if (v < b) b = v; } for (let c = 0; c < 3; c++) { G[c * 2] = N48[clamp(Math.round(ax[c + 3]), 0, 255)]; G[c * 2 + 1] = N48[clamp(Math.round(ax[c]), 0, 255)]; } G[6] = N48[b]; G[7] = N48[a];
  for (let c = 0; c < 8; c++) E[c] = U48[G[c]]; if (E[1] + E[3] + E[5] < E[0] + E[2] + E[4]) for (let c = 0; c < 6; c += 2) { let t = G[c]; G[c] = G[c + 1]; G[c + 1] = t; t = E[c]; E[c] = E[c + 1]; E[c + 1] = t; }
  const dx = E[1] - E[0], dy = E[3] - E[2], dz = E[5] - E[4], L = dx * dx + dy * dy + dz * dz, k = L ? 3 / L : 0, da = E[7] - E[6], ka = da ? 3 / da : 0; for (let i = 0; i < 16; i++) { const j = i * 4; wa[i] = clamp((((p[j] - E[0]) * dx + (p[j + 1] - E[2]) * dy + (p[j + 2] - E[4]) * dz) * k + .5) | 0, 0, 3); wb[i] = clamp(((p[j + 3] - E[6]) * ka + .5) | 0, 0, 3); }
  weights(); W[0] = MODE | 12 << 13; let at = 17; const T0 = TRIT[(G[0] >> 4) + 3 * (G[1] >> 4) + 9 * (G[2] >> 4) + 27 * (G[3] >> 4) + 81 * (G[4] >> 4)], T1 = TRIT[(G[5] >> 4) + 3 * (G[6] >> 4) + 9 * (G[7] >> 4)], P = (n, v) => { put(at, n, v); at += n; };
  P(4, G[0] & 15); P(2, T0 & 3); P(4, G[1] & 15); P(2, T0 >> 2 & 3); P(4, G[2] & 15); P(1, T0 >> 4 & 1); P(4, G[3] & 15); P(2, T0 >> 5 & 3); P(4, G[4] & 15); P(1, T0 >> 7 & 1); P(4, G[5] & 15); P(2, T1 & 3); P(4, G[6] & 15); P(2, T1 >> 2 & 3); P(4, G[7] & 15); P(1, T1 >> 4 & 1); put(62, 2, 3); flush(out, o);
}
/* two channels, as brightness and alpha, with ends at full precision */
function astc2(p, c0, c1, out, o) {
  let a = 0, b = 255, c = 0, d = 255; for (let i = 0; i < 64; i += 4) { const v = p[i + c0], w = p[i + c1]; if (v > a) a = v; if (v < b) b = v; if (w > c) c = w; if (w < d) d = w; } const k = a > b ? 3 / (a - b) : 0, l = c > d ? 3 / (c - d) : 0; for (let i = 0; i < 16; i++) { wa[i] = ((p[i * 4 + c0] - b) * k + .5) | 0; wb[i] = ((p[i * 4 + c1] - d) * l + .5) | 0; } weights(); W[0] = MODE | 4 << 13; put(17, 8, b); put(25, 8, a); put(33, 8, d); put(41, 8, c); put(62, 2, 3); flush(out, o);
}
/* ---------- whole pictures ---------- */
const block = new Uint8Array(64);
function encode(src, N, fmt, kind) { // kind: 0 colour + height, 1 slopes, 2 roughness + metalness
  const n = Math.max(1, N >> 2), out = new Uint8Array(n * n * 16); let o = 0; for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++, o += 16) { for (let y = 0; y < 4; y++) { const Y = (by * 4 + y) % N * N; for (let x = 0; x < 4; x++) { const s = (Y + (bx * 4 + x) % N) * 4, d = (y * 4 + x) * 4; block[d] = src[s]; block[d + 1] = src[s + 1]; block[d + 2] = src[s + 2]; block[d + 3] = src[s + 3]; } }
    if (fmt === 'astc') { if (!kind) astc4(block, out, o); else astc2(block, kind === 1 ? 0 : 2, kind === 1 ? 1 : 3, out, o); } else if (!kind) bc3(block, out, o); else { bc4(block, kind === 1 ? 0 : 2, out, o); bc4(block, kind === 1 ? 1 : 3, out, o + 8); } }
  return out;
}
const half = (a, N) => { const M = N >> 1, o = new Uint8Array(M * M * 4); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const i = (y * 2 * N + x * 2) * 4, j = i + N * 4, d = (y * M + x) * 4; for (let c = 0; c < 4; c++) o[d + c] = (a[i + c] + a[i + 4 + c] + a[j + c] + a[j + 4 + c] + 2) >> 2; } return o; };
const grow = (a, N, M) => { const o = new Uint8Array(M * M * 4), k = N / M; for (let y = 0; y < M; y++) { const v = (y + .5) * k - .5, j = Math.floor(v), f = v - j, J = ((j % N) + N) % N * N, K = ((j + 1) % N + N) % N * N; for (let x = 0; x < M; x++) { const u = (x + .5) * k - .5, i = Math.floor(u), g = u - i, I = ((i % N) + N) % N, L = ((i + 1) % N + N) % N, d = (y * M + x) * 4; for (let c = 0; c < 4; c++) o[d + c] = (a[(J + I) * 4 + c] * (1 - g) + a[(J + L) * 4 + c] * g) * (1 - f) + (a[(K + I) * 4 + c] * (1 - g) + a[(K + L) * 4 + c] * g) * f + .5; } } return o; };
/** r: { A, B, N }. Returns the mip chain in the wanted format: { N, fmt, a: [...], b: [...], c: [...] }; raw keeps B whole in b. */
self.packSet = (r, fmt, M = r.N) => {
  let A = r.A, B = r.B; if (M > r.N) { A = grow(A, r.N, M); B = grow(B, r.N, M); } const o = { N: M, fmt, a: [], b: [], c: [] };
  for (let n = M; n >= 1; n >>= 1) { if (fmt === 'raw') { o.a.push(A); o.b.push(B); } else { o.a.push(encode(A, n, fmt, 0)); o.b.push(encode(B, n, fmt, 1)); if (n < M || M === 1) o.c.push(encode(B, n, fmt, 2)); } if (n > 1) { A = half(A, n); B = half(B, n); } }
  return o;
};
})();
