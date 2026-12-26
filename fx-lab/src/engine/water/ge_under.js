/* =====================================================================
   Game Engine · under water and the waterline (after sea-state-ocean), for every sea model. Each frame: is the camera under water, could the waterline cross the lens
   (then the final pass decides it per pixel, at a lens plane 0.9 m ahead), how wet the lens is after surfacing, and the light under water: the colour scattered in the
   water and the sun's direction after refraction. The shading is in the water shader (its underside: Snell's window), the ground shader (sunlight dimmed by the
   water above) and the final pass (absorption, scattering, light shafts, the meniscus band, drops).
   ===================================================================== */
Predator.part('water', { fields: ["uw"], methods: {
    /* the analytic sea's height at x,z (the same seven waves as geWave in GE_WAVES), for the camera and the physics */
    waveJS(x, z, P, t) {
      const wk = (P.windSpeed ?? 10) / 10, D = Math.PI / 180;
      let h = 0, a = P.waveH * wk, L = P.waveL;
      for (let i = 0; i < 7; i++) {
        const ang = P.wind * D + ((i * .618) % 1 - .5) * 1.9, k = 6.2832 / L, ph = (Math.cos(ang) * x + Math.sin(ang) * z) * k - Math.sqrt(9.8 * k) * t + i * 2.4, sn = .5 + .5 * Math.sin(ph);
        h += a * (2 * Math.pow(sn, 1.7) - 1);
        a *= .72;
        L *= .63;
      }
      return h;
    },
    uwU(P, eye) {
      const S = this.uw || (this.uw = { under: false, wetT: -99 }), lvl = this.G.stillWaterAt ? this.G.stillWaterAt(eye[0], eye[2]) : this.G.waterAt(eye[0], eye[2]);
      if (!(lvl > -1e6)) {
        S.under = false;
        S.mode = 0;
        return { uUW: [0, 0, 0, 0] };
      }
      const sea = !!(this.baseWater && lvl === 0), fft = P.seaModel === GE_SEAS[1] && this.R.sea.oc && this.R.sea.oc.SP, k = sea ? 1 : 0, wk = (P.windSpeed ?? 10) / 10, amp = k * (fft ? this.R.sea.oc.SP.Hs * .9 : P.waveH * wk * 1.7);
      const hc = lvl + (k && this.G.seaWave ? this.G.seaWave(eye[0], eye[2]) : 0), half = this.R.terrain.size / 2, flat = sea && !fft && Math.max(Math.abs(eye[0]), Math.abs(eye[2])) > half, under = flat ? eye[1] < lvl - (S.under ? .02 : .06) : S.under ? eye[1] < hc + .04 : eye[1] < hc - .08; /* with a little hysteresis, as the example has; past the map the sea is flat, so the water is as high as it says there. v210: 8 cm under, not 60: in between, the sea past the map was still drawn as seen from above */
      if (S.under && !under)
        S.wetT = this.R.core.time;
      S.under = under;
      const near = Math.abs(eye[1] - lvl) < amp + 1.3, wet = under ? 0 : clamp(1 - (this.R.core.time - S.wetT) / 5, 0, 1), mode = near ? 2 : under ? 1 : 0;
      S.mode = mode;
      if (!mode && !wet)
        return { uUW: [0, lvl, k, 0] };
      /* the light under water (the example's computeLight, scaled to this engine's sun) */
      const L = this.R.frame.sunL || [0, 1, 0], sc = this.R.frame.sunCol || [1, 1, 1], am = this.R.frame.ambS || [.3, .4, .6], sinEl = Math.max(L[1], .02), Lin = [0, 1, 2].map(c => sc[c] * sinEl * .5 + am[c] * 1.2), tint = [.03, .25, .32];
      const ce = Math.sqrt(Math.max(0, 1 - L[1] * L[1])), st = ce / 1.333, ct = Math.sqrt(1 - st * st), hl = Math.hypot(L[0], L[2]) || 1;
      return { uUW: [mode, lvl, k, wet * .85], uUWc: Lin.map((v, c) => v * tint[c]), uUWs: [.3, .056, .043], uUWr: [L[0] / hl * st, ct, L[2] / hl * st] };
    }
  } });
/* v142: the under-water uniforms as a provider of the shared block (stage 1.5: after the sea's own, before the lamps), then the FFT ocean's under-water light, then the beach run-up */
Predator.uniforms('water', 1.5, function (X) {
  return this.uwU(X.P, X.eye);
});
Predator.uniforms('water.ocean', 1.5, function (X) {
  const { P, L, sunC, ambS, geoOn } = X;
  return (Predator.R.ocean && geoOn && Predator.R.ocean.active(P)) ? Predator.R.ocean.light(L, sunC, ambS) : { uOcOn: 0, uAnime: 0 };
});
Predator.uniforms('water', 3, function (X) {
  const sw = this.swashU(X.P, X.wk, X.D), st = Predator.R.waterState, f = st ? st.coast() : 0;
  return { uSw: f > 0 ? [sw[0] * (1 - f), sw[1], sw[2], sw[3]] : sw }; /* v198: no waves run up a frozen shore */
});
