/* GAME ENGINE 3/5 — terrain compose, water simulation, bake, shore map, and the per-frame update. */
Predator.part('water', { fields: ["WD", "bakeAtStep", "bakedWhy", "baseWater", "calm", "dShore", "live", "liveN", "liveT", "peakY", "sea", "shDirty", "tSig"], methods: {
    /* world heights = base + height map; sea = cells below sea level connected to the map edge */
    composeT(P) {
      const N = GE_N, bw = !!P.baseWater, base = bw ? -P.oceanDepth : 0, HW = this.R.terrain.heights, H = this.R.terrain.H, T = this.R.core.Tbuf, OC = this.R.terrain.OC;
      this.baseWater = bw;
      this.sea = bw ? 0 : -1e4;
      this.tSig = bw + '|' + P.oceanDepth;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const c = j * N + i;
          HW[c] = base + ((i < 2 || j < 2 || i > N - 3 || j > N - 3) ? 0 : H[c]);
        }
      OC.fill(0);
      if (bw) {
        const st = [];
        const push = c => {
          if (!OC[c] && HW[c] < 0) {
            OC[c] = 1;
            st.push(c);
          }
        };
        for (let k = 0; k < N; k++) {
          push(k);
          push((N - 1) * N + k);
          push(k * N);
          push(k * N + N - 1);
        }
        while (st.length) {
          const c = st.pop(), i = c % N;
          if (i > 0)
            push(c - 1);
          if (i < N - 1)
            push(c + 1);
          if (c >= N)
            push(c - N);
          if (c < N * (N - 1))
            push(c + N);
        }
      }
      for (let c = 0; c < N * N; c++) {
        T[c * 4] = HW[c];
        T[c * 4 + 1] = this.R.terrain.ID[c];
        T[c * 4 + 2] = this.R.terrain.SRC[c];
        T[c * 4 + 3] = OC[c];
      }
      GPX.upload(this.R.vegetation.T.tex, N, N, T);
      this.R.terrain.dT = false;
      this.dShore = true;
      this.shDirty = true;
      let pk = -1e9;
      for (let c = 0; c < N * N; c++)
        if (HW[c] > pk)
          pk = HW[c];
      this.peakY = pk;
    },
    wake() {
      this.live = true;
      this.calm = 0;
      this.liveT = 0;
      this.liveN = 0;
    },
    /* the water as the world was generated: the starting pools, nothing flowing */
    waterStart() {
      const N = GE_N;
      GPX.upload(this.R.vegetation.W.read.tex, N, N, this.R.terrain.W0);
      GPX.upload(this.R.vegetation.W.write.tex, N, N, this.R.terrain.W0);
      target(this.R.core.Fl.read);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      target(this.R.core.Fl.write);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    /* A repeatable water state: start again from the generated pools and bake after exactly n simulation steps (the usual rule, 'calm, or after so many seconds',
       ends on a different step on every device). Used by the render farm so two runs draw the same rivers. n = 0 goes back to the usual rule. */
    waterFixed(n) {
      this.bakeAtStep = n | 0;
      if (!this.R.terrain.H || !this.R.terrain.W0)
        return;
      if (n) {
        this.G.waterStart();
        this.G.wake();
        this.dShore = true;
      }
    },
    /* ---------- water ---------- */
    step(P, dt) {
      const N = GE_N, U = { uT: this.R.vegetation.T, uN: { i: N }, uL: this.R.terrain.size / N, uDt: dt, uSea: this.sea, uOpen: { i: this.baseWater ? 0 : 1 } }, pr = this.R.terrain.pour && this.R.terrain.pour.n > 0 ? this.R.terrain.pour : null;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      pass(this.R.core.programs.flux, { ...U, uW: this.R.vegetation.W.read, uFl: this.R.core.Fl.read, uDamp: Math.max(0, 1 - dt * P.friction) }, this.R.core.Fl.write);
      this.R.core.Fl.swap();
      pass(this.R.core.programs.depth, { ...U, uW: this.R.vegetation.W.read, uFl: this.R.core.Fl.read, uSrc: P.springRate, uEvap: P.evap * .01, uFoamV: P.foamSpeed, uS: this.R.terrain.size, uPour: pr ? [pr.x, pr.z, pr.r, pr.a] : [0, 0, 1, 0] }, this.R.vegetation.W.write);
      this.R.vegetation.W.swap();
    },
    settle(P, n) {
      if (!this.R.terrain.H)
        return;
      for (let i = 0; i < n; i++)
        this.G.step(P, .08);
      this.dShore = true;
      this.G.wake();
    },
    drain() {
      for (const f of [this.R.vegetation.W.read, this.R.vegetation.W.write, this.R.core.Fl.read, this.R.core.Fl.write]) {
        target(f);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      this.G.wake();
      this.dShore = true;
    },
    activity() {
      pass(this.R.core.programs.act, { uA: this.R.vegetation.W.read, uB: this.R.vegetation.W.write, uT: this.R.vegetation.T, uMode: { i: 0 } }, this.R.core.A1);
      pass(this.R.core.programs.act, { uA: this.R.core.A1, uB: this.R.core.A1, uT: this.R.vegetation.T, uMode: { i: 1 } }, this.R.core.A2);
      const a = new Float32Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.R.core.A2.fb);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, a);
      return a[0];
    },
    bake(why) {
      const N = GE_N;
      if (!this.WD)
        this.WD = new Float32Array(N * N * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.R.vegetation.W.read.fb);
      gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, this.WD);
      this.R.vegetation.dScatter = 0;
      this.bakedWhy = why;
    },
    shoreMap(P) {
      pass(this.R.core.programs.shore, { uT: this.R.vegetation.T, uW: this.R.vegetation.W.read, uSrcT: this.R.vegetation.T, uDir: [1, 0], uFirst: { i: 1 }, uRad: P.shoreW }, this.R.core.Sh.write);
      this.R.core.Sh.swap();
      pass(this.R.core.programs.shore, { uT: this.R.vegetation.T, uW: this.R.vegetation.W.read, uSrcT: this.R.core.Sh.read, uDir: [0, 1], uFirst: { i: 0 }, uRad: P.shoreW }, this.R.core.Sh.write);
      this.R.core.Sh.swap();
      this.dShore = false;
    },
  } });
/* the water's update step: simulate while it is live, bake when it settles, redraw the shore map when the water moved */
Predator.step('water', 'simulate, bake, shore map', function (dt, t, P) {
  const ws = [P.springRate, P.friction, P.evap, P.waterMode].join('|');
  if (ws !== this.wSig) {
    this.wSig = ws;
    this.wake();
  }
  const mode = GE_WMODE.indexOf(P.waterMode), live = mode === 1 || (mode === 0 && this.live);
  this.simPasses = 0;
  if (live) {
    const fix = mode === 0 && this.bakeAtStep > 0, n = fix ? Math.min(48, this.bakeAtStep - this.liveN) : Math.round(P.simSteps);
    for (let i = 0; i < n; i++)
      this.step(P, .07);
    this.simPasses = n * 2;
    this.liveT += dt;
    this.liveN = (this.liveN || 0) + n;
    this.dShore = true;
    if (this.pour && this.pour.n > 0)
      this.pour.n--;
    if (fix) {
      if (this.liveN >= this.bakeAtStep) {
        this.live = false;
        this.bake('fixed ' + this.bakeAtStep + ' steps');
      }
    } /* a fixed number of steps, run as fast as they go */
    else if (mode === 0 && this.frameN % 12 === 0) {
      this.act = this.activity();
      this.calm = this.act < P.bakeThr * 1e-5 ? this.calm + 1 : 0;
      if (this.calm >= 3 || this.liveT > P.bakeAfter) {
        this.live = false;
        this.bake(this.calm >= 3 ? 'settled' : 'time limit');
      }
    }
    this.state = mode === 1 ? 'LIVE (always simulate)' : `LIVE sim · change ${(this.act * 1e5).toFixed(1)}×0.01 mm/step`;
  }
  else
    this.state = mode === 2 ? 'FROZEN' : `BAKED flow map (${this.bakedWhy || 'settled'})`;
  if (this.dShore)
    this.shoreMap(P);
}, 40);
Predator.busyIf('water', function (P) {
  return GE_WMODE.indexOf(P.waterMode) === 0 && this.live ? 'water settling' : null;
});
Predator.freshIf('water', function () {
  this.plOK = false;
}); /* the mirror is drawn again on the first frame */
