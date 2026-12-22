/* =====================================================================
   Predator Engine · water system · sea state (sea_state.js): the physics of a wind-driven sea on the CPU, with no drawing in it.
   From the wind speed or a chosen Beaufort force it gives everything the wave simulation (sea_fft.js) and the sea's shaders need: the spectrum's peak and level
   (JONSWAP wind sea + swell, Donelan-Banner spreading), the significant wave height, the slope variance of each wave layer (the glitter's roughness), the foam
   thresholds per force, and the rescale that makes the two large wave layers as high as the spectrum says. Ported from sea-state-ocean (after NVIDIA WaveWorks).
   SeaState.force(P)            Beaufort force 0-12: the Sea state slider, or from the wind speed (U10 = 0.836·B^1.5) when the slider is at -1
   SeaState.name(B)             'Fresh breeze' ...
   SeaState.params(sim,B,wa)    the sea for force B and wind direction wa (sim: the simulation's size and its fixed noise, for the rescale)
   ===================================================================== */
const GO_G = 9.81, GO_LC = [500, 68, 9.4], GO_KMIN = [2 * Math.PI / 500, 2 * Math.PI * 6 / 68, 2 * Math.PI * 6 / 9.4, 0], GO_KMAX = [2 * Math.PI * 6 / 68, 2 * Math.PI * 6 / 9.4, 1e9, 0], GO_REPEAT = 400;
function goJonswap(w, wp, alpha) {
  if (w <= 0)
    return 0;
  const s = w <= wp ? .07 : .09, r = Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp));
  return alpha * GO_G * GO_G / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * Math.pow(3.3, r);
}
function goInteg(f, a, b, n) {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++)
    s += f(a + (i + .5) * h);
  return s * h;
}
const GO_SWS = 14, GO_SWN = 1 / goInteg(t => Math.pow(Math.max(Math.cos(t * .5), 0), 2 * GO_SWS), -Math.PI, Math.PI, 2000), GO_SWWP = 2 * Math.PI / 11.5, GO_SWU = goInteg(w => goJonswap(w, GO_SWWP, 1), .05, 6, 1500);
const goWrap = a => {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0)
    a += 2 * Math.PI;
  return a - Math.PI;
};
function goSpread(th, w, wp) {
  const r = w / wp;
  let b;
  if (r < .95)
    b = 2.61 * r ** 1.3;
  else if (r < 1.6)
    b = 2.28 * r ** -.65;
  else
    b = 10 ** (-.4 + .8393 * Math.exp(-.567 * Math.log(r * r)));
  const ch = Math.cosh(b * th);
  return b / (2 * Math.tanh(b * Math.PI)) / (ch * ch);
}
function goPsi(kx, kz, wp, alpha, swA, wa) {
  const kl = Math.hypot(kx, kz), w = Math.sqrt(GO_G * kl), ang = Math.atan2(kz, kx);
  let S = goJonswap(w, wp, alpha) * goSpread(goWrap(ang - wa), w, wp);
  S += goJonswap(w, GO_SWWP, swA) * GO_SWN * Math.pow(Math.max(Math.cos(goWrap(ang - wa - .6) * .5), 0), 2 * GO_SWS);
  return S * (GO_G / (2 * w)) / kl * Math.exp(-kl * kl * 1e-4);
}
const GO_KF = [9, 6, 4, 2.6, 2.1, 1.8, 1.6, 1.45, 1.3, 1.15, 1, .85, .7]; /* whitecap amount per Beaufort force */
const GO_NAMES = ['Calm', 'Light air', 'Light breeze', 'Gentle breeze', 'Moderate breeze', 'Fresh breeze', 'Strong breeze', 'Near gale', 'Gale', 'Strong gale', 'Storm', 'Violent storm', 'Hurricane'];
class SeaState {
  static force(P) {
    const f = +P.seaForce;
    return f >= 0 ? clamp(f, 0, 12) : clamp(Math.pow(Math.max(P.windSpeed ?? 8, 0) / .836, 2 / 3), 0, 12);
  }
  static name(B) {
    return GO_NAMES[clamp(Math.round(B), 0, 12)];
  }
  /* the realised wave height of the two large layers, rescaled to the spectrum (the noise is fixed, so this is cached per force and wind) */
  static amp(O, B, wp, alpha, swA, wa) {
    const key = B + ':' + O.N + ':' + wa.toFixed(3);
    if (O.ampC.has(key))
      return O.ampC.get(key);
    const N = O.N, nz = O.nz, out = [1, 1, 1, 1];
    for (let c = 0; c < 2; c++) {
      const dk = 2 * Math.PI / GO_LC[c], nmax = Math.min(N / 2 - 1, Math.ceil(GO_KMAX[c] / dk));
      let real = 0;
      for (let iz = -nmax; iz <= nmax; iz++)
        for (let ix = -nmax; ix <= nmax; ix++) {
          const kx = ix * dk, kz = iz * dk, kl = Math.hypot(kx, kz);
          if (kl < GO_KMIN[c] || kl >= GO_KMAX[c])
            continue;
          const i = ((c * N + (iz + N) % N) * N + (ix + N) % N) * 4;
          real += (nz[i] * nz[i] + nz[i + 1] * nz[i + 1]) * goPsi(kx, kz, wp, alpha, swA, wa) * dk * dk * .25;
        }
      real *= 2;
      const target = goInteg(w => goJonswap(w, wp, alpha) + goJonswap(w, GO_SWWP, swA), Math.sqrt(GO_G * GO_KMIN[c]), Math.sqrt(GO_G * GO_KMAX[c]), 800);
      out[c] = real > 0 ? clamp(Math.sqrt(target / real), .6, 2.2) : 1;
    }
    O.ampC.set(key, out);
    return out;
  }
  /* the sea state for force B: spectrum peak and level, swell, significant wave height, slope variance per layer, foam thresholds, the quick caustics' strength */
  static params(O, B, wa) {
    const F = 300e3, pr = b => {
      const U = Math.max(.5, .836 * Math.pow(b, 1.5));
      return { U, wp: Math.max(22 * Math.pow(GO_G * GO_G / (U * F), 1 / 3), .855 * GO_G / U), alpha: .076 * Math.pow(U * U / (F * GO_G), .22), swA: ((.55 + .04 * b) / 4) ** 2 / GO_SWU };
    };
    const q = pr(B), S = w => goJonswap(w, q.wp, q.alpha) + goJonswap(w, GO_SWWP, q.swA), m0 = goInteg(w => goJonswap(w, q.wp, q.alpha), .05, 40, 2500), Hs = 4 * Math.sqrt(m0 + ((.55 + .04 * B) / 4) ** 2);
    const nyq = Math.PI * O.N / GO_LC[2], band = [[GO_KMIN[0], GO_KMAX[0]], [GO_KMIN[1], GO_KMAX[1]], [GO_KMIN[2], nyq]];
    const sv = band.map(([a, b]) => goInteg(w => (w ** 4 / (GO_G * GO_G)) * S(w), Math.sqrt(GO_G * a), Math.sqrt(GO_G * b), 600)), lap = band.map(([a, b]) => Math.sqrt(goInteg(w => (w ** 8 / GO_G ** 4) * S(w), Math.sqrt(GO_G * a), Math.sqrt(GO_G * b), 600)));
    const b0 = Math.floor(B), b1 = Math.min(12, b0 + 1), f = B - b0, pa = b => {
      const r = pr(b);
      return SeaState.amp(O, b, r.wp, r.alpha, r.swA, wa);
    }, A0 = pa(b0), A1 = pa(b1), amp = A0.map((v, i) => v + (A1[i] - v) * f);
    const lambda = 1.15 - .03 * Math.max(B - 5, 0), bi = Math.min(11, b0), kf = GO_KF[bi] + (GO_KF[bi + 1] - GO_KF[bi]) * (B - bi), sj = sv.map((v, c) => lambda * Math.sqrt(v) * (c < 2 ? amp[c] : 1));
    return { B, ...q, Hs, sv, lap, amp, lambda, foamC: sj.map(sg => [1 - kf * sg, 4.5 / Math.max(sg, .02), Math.LN2 / (1.1 + 2.2 * B / 12), 0]), causK: [Math.min(.45 / Math.max(lap[2], 1e-3), 1.5), Math.min(.45 / Math.max(lap[1], 1e-3), 6)],
      /* for the sea bed's caustics: x = the surface's rms curvature per rad/m of the shortest wave counted; y, z turn a cut-off wavenumber into a mip level of the 68 m and 9.4 m
         layers; w = how hard the waves kept at each depth should focus (rms of s * curvature) */
      causP: [Math.max(Math.hypot(lap[1] * amp[1], lap[2]) / nyq, 2e-3), Math.log2(4 * O.N / GO_LC[1]), Math.log2(4 * O.N / GO_LC[2]), .85] };
  }
}
