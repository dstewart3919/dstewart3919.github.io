// Lens flare ghosts traced through real lens designs.
// Each surface: radius of curvature, distance to the next surface, glass index after it, half diameter (millimetres). r 0 is the iris.
const DESIGNS = [
  { n: 'Double Gauss', N: 2, s: [[29.475, 3.76, 1.67, 12.6], [84.83, 0.12, 1, 12.6], [19.275, 4.025, 1.67, 11.5], [40.77, 3.275, 1.699, 11.5], [12.75, 5.705, 1, 9], [0, 4.5, 1, 8.55], [-14.495, 1.18, 1.603, 8.5], [40.77, 6.065, 1.658, 10], [-20.385, 0.19, 1, 10], [437.065, 3.22, 1.717, 10], [-39.73, 0, 1, 10]] },
  { n: 'Triplet', N: 5, s: [[22.01359, 3.258956, 1.62041, 9.5], [-435.76044, 6.007551, 1, 9.5], [-22.21328, 0.999975, 1.62004, 5], [20.29192, 0.6, 1, 5], [0, 4.150409, 1, 4.6], [79.6836, 2.952076, 1.62041, 7.5], [-18.39533, 0, 1, 7.5]] },
];
const refr = (r, n1, n2) => { r[1] = (n1 * r[1] - r[0] * (n2 - n1) / (r[2] || 1e9)) / n2; };
// follow one near-axis ray [height, slope] through the lens; with i and j it bounces back off surface i, then forward again off surface j
function traceRay(L, x, u, i, j, disp = 0) {
  const S = L.s, idx = k => (k < 0 ? 1 : S[k][2] === 1 ? 1 : S[k][2] + disp); let stop = null, r = [x, u, 0];
  const go = (a, b) => { // left to right, refracting at a..b
    for (let k = a; k <= b; k++) { if (S[k][0] === 0) stop = r[0]; else { r[2] = S[k][0]; refr(r, idx(k - 1), idx(k)); } r[0] += r[1] * S[k][1]; } };
  if (i === undefined) { go(0, S.length - 1); return { x: r[0], u: r[1], stop }; }
  go(0, i - 1); r[1] = -r[1] - 2 * r[0] / S[i][0];
  for (let k = i - 1; k > j; k--) { r[0] -= r[1] * S[k][1]; if (S[k][0] !== 0) { r[2] = S[k][0]; refr(r, idx(k), idx(k - 1)); } } r[0] -= r[1] * S[j][1];
  r[1] = -r[1] - 2 * r[0] / S[j][0]; r[0] += r[1] * S[j][1]; go(j + 1, S.length - 1); return { x: r[0], u: r[1], stop };
}
function lensGhosts(L) {
  const a = traceRay(L, 1, 0), f = -1 / a.u, bfd = -a.x / a.u, st = L.s.findIndex(q => q[0] === 0), out = [];
  for (let i = 1; i < L.s.length; i++) for (let j = 0; j < i; j++) {
    if (i === st || j === st || (i > st) !== (j > st)) continue; // light that crosses the iris three times is lost
    const ch = [-0.009, 0, 0.012].map(d => { const p = traceRay(L, 1, 0, i, j, d), q = traceRay(L, 0, 1, i, j, d), m0 = p.x + p.u * bfd, m1 = q.x + q.u * bfd; return { pos: (m1 - m0 * q.stop / p.stop) / f, size: Math.abs(m0 / p.stop), cpos: m1 / f, csize: Math.abs(m0) }; });
    const n = k => { const b = k ? (L.s[k - 1][2]) : 1, c = L.s[k][2]; return ((c - b) / (c + b)) ** 2; };
    out.push({ i, j, ch, R: n(i) * n(j), m0: ch[1].csize, H: L.s[0][3], stopR: L.s[st][3], f });
  }
  return { f, bfd, list: out };
}
DESIGNS.forEach(L => { L.g = lensGhosts(L); });
