/* =====================================================================
   Predator Engine · renderer · colour grading and colour-blind help (renderer/pe_grade.js): class ColourGrade (Grade).
   A look-up table, baked once whenever the choice changes and applied by the page's post pass after tone mapping (as display colour, where a grade belongs):
   32 x 32 x 32 colours laid out as 32 slices side by side in one 1024 x 32 texture, read with smoothing inside a slice and blended between slices.
   grade   None, Teal and orange, Warm film, Cool night, Bleach bypass, Sepia, Vivid           gradeK  how much of it (0..1)
   cblind  Off, or help for protanopia, deuteranopia or tritanopia: the colours that eye confuses are worked out with Machado's simulation, and the
       difference is moved into the channels it still sees (daltonizing). Baked into the same table, after the grade.
   The post pass reads GameEngine.grade = {tex, k} (null when off). Needs: tiers (nothing heavy). Cost: one texture read per pixel when on; the bake is 32,768
   colours in JS, about 5 ms, only when a setting changes.
   ===================================================================== */
class ColourGrade extends PESystem {
  static key = 'grade';
  static needs = ['renderer'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('renderer.grade', { label: 'Colour grade and colour-blind help', file: 'renderer/pe_grade.js', groups: ['Lens (engine)'], isOn: P => P.grade !== GE_GRADES[0] || P.cblind !== GE_CBLIND[0] });
    this.tex = null;
    this.sig = '';
    this.bakes = 0;
  }
  init(R) {
    this.R = R;
    const C = this;
    Predator.step('renderer.grade', 'colour grade: bake the table when the choice changes', function (dt, t, P) {
      C.frame(this, P);
    }, 107);
    R.commands.on('grade', (g, k) => GE.set(k != null ? { grade: g, gradeK: +k } : { grade: g }), 'grade <look> [strength]: the colour grade');
    R.commands.on('cblind', m => GE.set({ cblind: m }), 'cblind <mode>: colour-blind help');
    GE.grade = () => ({ grade: state.game_engine.fx.grade, cblind: state.game_engine.fx.cblind, bakes: this.bakes, on: !!this.R.renderer.gradeLut });
  }
  frame(G, P) {
    const gi = GE_GRADES.indexOf(P.grade), ci = GE_CBLIND.indexOf(P.cblind);
    if (gi <= 0 && ci <= 0) {
      this.R.renderer.gradeLut = null;
      return;
    }
    const sig = gi + ':' + ci;
    if (sig !== this.sig || !this.tex) {
      this.bake(gi, ci);
      this.sig = sig;
    }
    this.R.renderer.gradeLut = { tex: this.tex, k: gi > 0 ? (P.gradeK ?? 1) : 1 };
  }
  /* one display colour through the grade, then the colour-blind shift */
  look(c, gi) {
    const L = x => .2126 * x[0] + .7152 * x[1] + .0722 * x[2], sat = (x, s) => {
      const l = L(x);
      return x.map(v => l + (v - l) * s);
    }, con = (x, k, p = .5) => x.map(v => p + (v - p) * k), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), l = L(c);
    switch (gi) {
      case 1: {
        const sh = [.86, 1.02, 1.1], hi = [1.12, .98, .84], t = Math.min(1, Math.max(0, (l - .15) / .7));
        return sat(c.map((v, i) => v * (sh[i] + (hi[i] - sh[i]) * t)), 1.12);
      } /* teal shadows, orange highlights */
      case 2: return con(c.map((v, i) => v * [1.07, 1, .88][i]), .9, .45).map(v => .03 + v * .96); /* warm, softer, the blacks lifted */
      case 3: return sat(c.map((v, i) => v * [.84, .95, 1.14][i] * .95), .78); /* blue and quieter */
      case 4: return con(mix(c, [l, l, l], .45), 1.22); /* half the colour left, harder contrast */
      case 5: return mix(c, [l * 1.08, l * .88, l * .68], .88); /* old photograph */
      case 6: return con(sat(c, 1.3), 1.08); /* stronger colour */
    }
    return c;
  }
  shift(c, ci) {
    if (ci <= 0)
      return c;
    const M = [null, [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]], [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]], [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .3039]]][ci];
    const lin = c.map(v => Math.pow(Math.max(v, 0), 2.2)), s = M.map(r => r[0] * lin[0] + r[1] * lin[1] + r[2] * lin[2]), e = lin.map((v, i) => v - s[i]), o = [lin[0], lin[1] + .7 * e[0] + e[1], lin[2] + .7 * e[0] + e[2]];
    return o.map(v => Math.pow(Math.min(Math.max(v, 0), 1), 1 / 2.2));
  }
  bake(gi, ci) {
    const N = 32, px = new Uint8Array(N * N * N * 4);
    for (let b = 0; b < N; b++)
      for (let g = 0; g < N; g++)
        for (let r = 0; r < N; r++) {
          let c = [r / (N - 1), g / (N - 1), b / (N - 1)];
          c = this.shift(this.look(c, gi), ci);
          const o = (g * N * N + b * N + r) * 4;
          for (let k = 0; k < 3; k++)
            px[o + k] = Math.round(Math.min(Math.max(c[k], 0), 1) * 255);
          px[o + 3] = 255;
        }
    if (!this.tex) {
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N * N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.bakes++;
  }
}
