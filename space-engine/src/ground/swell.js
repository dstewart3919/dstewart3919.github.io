/* The waves of the open sea, worked out ahead of time. The spectrum is the one of the Sea State Ocean app (JONSWAP with
   the Donelan-Banner spread), and so is the way from it to a surface by fast Fourier transform, with its crests drawn
   together and foam where they fold over. There it is done on the graphics chip for every picture; here once, in the
   worker, as a short film that runs in a loop: every wave's speed is rounded so that it comes out whole. A phone then
   only has to look things up.
   Three layers, one for the large waves, one for the middle and one for the ripples. No graphics library in here. */
export const N = 128, // cells across a layer
  FRAMES = 32,
  // across (m), how long the film is (s), the shortest wave in it (m)
  LAYERS = [
    { L: 1600, T: 32, short: 90 },
    { L: 400, T: 16, short: 24 },
    { L: 100, T: 8, short: 3.2, more: 1.7 }, // more: the breeze's own ripples on top
  ];

const G = 9.81,
  PEAK = 9.5, // s: the waves that carry the most
  HIGH = 4.2, // m: height of the higher third. Large for a fine day, as all of the coast here is larger than life
  FOLD = 1.15; // how far the crests are drawn together

const jonswap = (w, wp) => {
  const s = w <= wp ? 0.07 : 0.09;
  return ((G * G) / w ** 5) * Math.exp(-1.25 * (wp / w) ** 4) * 3.3 ** Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp));
};

function spread(th, w, wp) {
  const r = w / wp,
    b = r < 0.95 ? 2.61 * r ** 1.3 : r < 1.6 ? 2.28 * r ** -0.65 : 10 ** (-0.4 + 0.8393 * Math.exp(-0.567 * Math.log(r * r))),
    c = Math.cosh(b * th);
  return b / (2 * Math.tanh(b * Math.PI)) / (c * c);
}

// one row or column of a transform, in place: re, im at o, o + s, ...
const rev = new Uint8Array(N),
  cs = new Float64Array(N / 2),
  sn = new Float64Array(N / 2);
for (let i = 0; i < N; i++) for (let b = 1, r = N >> 1; b < N; b <<= 1, r >>= 1) if (i & b) rev[i] |= r;

for (let i = 0; i < N / 2; i++) {
  cs[i] = Math.cos((2 * Math.PI * i) / N);
  sn[i] = Math.sin((2 * Math.PI * i) / N);
}

const tr = new Float64Array(N),
  ti = new Float64Array(N);

function line(re, im, o, s) {
  for (let i = 0; i < N; i++) {
    tr[rev[i]] = re[o + i * s];
    ti[rev[i]] = im[o + i * s];
  }
  for (let h = 1; h < N; h <<= 1)
    for (let k = 0, q = N / (2 * h); k < h; k++) {
      const c = cs[k * q],
        d = sn[k * q];
      for (let i = k; i < N; i += 2 * h) {
        const j = i + h,
          x = tr[j] * c - ti[j] * d,
          y = tr[j] * d + ti[j] * c;
        tr[j] = tr[i] - x;
        ti[j] = ti[i] - y;
        tr[i] += x;
        ti[i] += y;
      }
    }
  for (let i = 0; i < N; i++) {
    re[o + i * s] = tr[i];
    im[o + i * s] = ti[i];
  }
}

const both = (re, im) => {
  for (let j = 0; j < N; j++) line(re, im, j * N, 1);
  for (let i = 0; i < N; i++) line(re, im, i, N);
};

/** the film of one layer. a: sideways x, up, sideways z, foam; b: tilt x, tilt z, tilt squared, foam. All 0..255;
    move, tilt: what 255 stands for (m, and steepness), with 128 in the middle */
export function film(c) {
  const { L, T, short, more = 1 } = LAYERS[c],
    dk = (2 * Math.PI) / L,
    kmin = c ? (2 * Math.PI) / LAYERS[c - 1].short : 0,
    kmax = (2 * Math.PI) / short,
    wp = (2 * Math.PI) / PEAK,
    n2 = N * N;
  let m0 = 0;
  for (let w = 0.2; w < 6; w += 0.01) m0 += jonswap(w, wp) * 0.01;
  const alpha = (HIGH / 4) ** 2 / m0;
  let seed = 7919 * (c + 1);
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const hr = new Float64Array(n2),
    hi = new Float64Array(n2),
    om = new Float64Array(n2),
    kx = new Float64Array(n2),
    kz = new Float64Array(n2);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const q = j * N + i,
        x = (i < N / 2 ? i : i - N) * dk,
        z = (j < N / 2 ? j : j - N) * dk,
        k = Math.hypot(x, z),
        g1 = gauss(),
        g2 = gauss();
      kx[q] = x;
      kz[q] = z;
      if (k <= Math.max(kmin, 1e-6) || k > kmax || i === N / 2 || j === N / 2) continue;
      const w = Math.sqrt(G * k),
        a = Math.sqrt((alpha * jonswap(w, wp) * spread(Math.atan2(z, x), w, wp) * G) / (2 * w) / k) * dk * 0.5 * more;
      om[q] = Math.max(1, Math.round((w * T) / (2 * Math.PI))) * ((2 * Math.PI) / T);
      hr[q] = g1 * a;
      hi[q] = g2 * a;
    }
  const F = [0, 1, 2].map(() => [new Float64Array(n2), new Float64Array(n2)]),
    raw = [];
  let move = 1e-6,
    s2 = 0;
  for (let f = 0; f < FRAMES; f++) {
    const t = (f / FRAMES) * T;
    for (let q = 0; q < n2; q++) {
      const i = q & (N - 1),
        j = q >> 7,
        p = ((N - j) & (N - 1)) * N + ((N - i) & (N - 1)),
        C = Math.cos(om[q] * t),
        S = Math.sin(om[q] * t),
        C2 = Math.cos(om[p] * t),
        S2 = Math.sin(om[p] * t),
        // h(k) at this time: what runs along k, and the mirror of what runs against it
        a = hr[q] * C + hi[q] * S + hr[p] * C2 + hi[p] * S2,
        b = hi[q] * C - hr[q] * S - (hi[p] * C2 - hr[p] * S2),
        k = Math.hypot(kx[q], kz[q]) || 1,
        x = kx[q],
        z = kz[q];
      // two real fields to a transform: A + iB. Height h, sideways i k/|k| h (towards the crests), tilt i k h
      F[0][0][q] = a - (a * x) / k;
      F[0][1][q] = b - (b * x) / k;
      F[1][0][q] = (-b * z) / k - a * x;
      F[1][1][q] = (a * z) / k - b * x;
      F[2][0][q] = -b * z;
      F[2][1][q] = a * z;
    }
    for (const [re, im] of F) both(re, im);
    const o = { h: Float32Array.from(F[0][0]), x: Float32Array.from(F[0][1]), z: Float32Array.from(F[1][0]) };
    o.sx = Float32Array.from(F[1][1]);
    o.sz = Float32Array.from(F[2][0]);
    for (let q = 0; q < n2; q++) {
      move = Math.max(move, Math.abs(o.h[q]), Math.abs(o.x[q]) * FOLD, Math.abs(o.z[q]) * FOLD);
      s2 += o.sx[q] ** 2 + o.sz[q] ** 2;
    }
    raw.push(o);
  }
  const tilt = 3.6 * Math.sqrt(s2 / (FRAMES * n2 * 2)) + 1e-6,
    A = new Uint8Array(n2 * 4 * FRAMES),
    Bb = new Uint8Array(n2 * 4 * FRAMES),
    foam = new Float32Array(n2),
    cell = L / N,
    enc = (v, m) => Math.max(0, Math.min(255, Math.round(128 + (127 * v) / m)));
  for (let f = -8; f < FRAMES; f++) {
    // a few frames ahead of the start, so that the foam is there when it comes round
    const o = raw[(f + FRAMES) % FRAMES];
    for (let j = 0, q = 0; j < N; j++)
      for (let i = 0; i < N; i++, q++) {
        const e = j * N + ((i + 1) & (N - 1)),
          w = j * N + ((i + N - 1) & (N - 1)),
          n = ((j + 1) & (N - 1)) * N + i,
          s = ((j + N - 1) & (N - 1)) * N + i,
          d = FOLD / (2 * cell),
          xx = 1 + (o.x[e] - o.x[w]) * d,
          zz = 1 + (o.z[n] - o.z[s]) * d,
          xz = (o.x[n] - o.x[s]) * d,
          J = xx * zz - xz * xz;
        foam[q] = Math.max(
          foam[q] * Math.exp(((-T / FRAMES) * 1.1) / (1 + 2 * (2 - c))),
          Math.min(1, Math.max(0, [0.935, 0.895, 0.72][c] - J) * 7),
        );
        if (f < 0) continue;
        const k = (f * n2 + q) * 4;
        A[k] = enc(o.x[q] * FOLD, move);
        A[k + 1] = enc(o.h[q], move);
        A[k + 2] = enc(o.z[q] * FOLD, move);
        A[k + 3] = foam[q] * 255;
        Bb[k] = enc(o.sx[q], tilt);
        Bb[k + 1] = enc(o.sz[q], tilt);
        Bb[k + 2] = Math.min(255, ((o.sx[q] ** 2 + o.sz[q] ** 2) / (tilt * tilt)) * 255);
        Bb[k + 3] = foam[q] * 255;
      }
  }
  return { c, a: A, b: Bb, move, tilt };
}
