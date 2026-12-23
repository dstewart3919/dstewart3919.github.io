/* =====================================================================
   Predator Engine · renderer · the post audit and the merge switches (renderer/pe_post_audit.js): class PostAuditSystem (PostAudit). v181.
   What it does: measures, pass by pass, every step that blurs or lays one picture over another (bloom, light rays, the clouds' upscale chain, glows, lens,
   ambient occlusion and its blur, deferred lights, anti-aliasing, the final pass and the final combine), so the ones that give the same result can be
   done together. The findings are written up in engine/renderer/POST_AUDIT.md.
   How it times: while an audit runs (GE.postAudit(frames) or the command postAudit), every frame pass is wrapped; before and after each one the GPU is made to
   finish (a one-pixel read), and the time is put against that pass. Steps inside a pass call gePA('label') to split their own time out. The numbers are
   wall-clock time with the GPU drained after every step, so they add up to more than a normal frame; they are for comparing passes, not for the frame rate.
   Nothing is wrapped and nothing waits until an audit is asked for; afterwards the wrappers stay but only check one flag.
   The merge switches (group Lens (engine)), each keeping the old way as an option:
   taaDirect     anti-aliasing: the resolve writes the history and the picture in one pass (two colour targets), instead of resolving and then copying.
   fallLensMerge water on the lens at a waterfall: drawn inside the bloom's bright pass and the final combine (the same bend and tint), instead of its own
           full-screen pass before them.
   aoMerge       ambient occlusion and the deferred lights' compose: one full-screen pass adds the lights and darkens by the occlusion together
           ((scene + lights) x occlusion, by blending), instead of one pass for each.
   bloomSkip     no bloom chain at all when bloom, light rays and heat haze are all 0 (the picture is the same: nothing would be added).
   lensDirtK     new look, default 0: dirt on the lens lit by the bloom's widest level (every bright light, not just the sun), in the final combine; no pass.
   ===================================================================== */
Object.assign(GameEngine.schema['Lens (engine)'], {
  taaDirect: { v: GE_PA_TAA[1], options: GE_PA_TAA, label: 'Anti-aliasing: resolve and copy, or one pass that writes both' },
  fallLensMerge: { v: GE_PA_FALL[1], options: GE_PA_FALL, label: 'Water on the lens: its own pass, or inside the bloom and final combine' },
  aoMerge: { v: GE_PA_AO[1], options: GE_PA_AO, label: 'Ambient occlusion and deferred lights: a pass each, or one pass' },
  bloomSkip: { v: true, label: 'Skip the bloom chain when bloom, rays and haze are all 0' },
  lensDirtK: [0, 0, 2, .05, 'Lens dirt lit by every bright light (from the bloom)']
});
class PostAuditSystem extends PESystem {
  static key = 'postAudit';
  static needs = ['renderer'];
  static uses = ['ssao', 'fallLens', 'post', 'commands']; /* asked for when they are there */
  constructor() {
    super('renderer.postAudit', { label: 'Post audit: time every blur and combine pass; the merge switches', file: 'renderer/pe_post_audit.js', groups: ['Lens (engine)'] });
    this.on = false;
    this.acc = {};
    this.order = [];
    this.t0 = 0;
    this.frames = 0;
    this.want = 0;
    this.done = null;
    this.wrapped = false;
    this.last = null;
  }
  init(R) {
    this.R = R;
    this.R.renderer.postAudit = this;
    let fr = 0;
    Predator.step(this.name, 'post audit: wrap the passes once (they then only check one flag)', () => {
      if (!this.wrapped && ++fr > 2)
        this.wrap();
    }, 99);
    GE.postAudit = (n) => this.run(n);
    GE.postBench = (n) => this.bench(n);
    R.commands.on('postAudit', (a) => {
      this.run(+a || 20).then(r => console.log(r));
      return 'auditing';
    }, 'time every blur and combine pass for N frames (GE.postAudit(n) gives the table)');
  }
  sync() {
    const d = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), r = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), pb = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
    if (pb)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.px || (this.px = new Uint8Array(4)));
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r);
    if (pb)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
  }
  lap(lab) {
    this.sync();
    const now = performance.now();
    if (!(lab in this.acc)) {
      this.acc[lab] = 0;
      this.order.push(lab);
    }
    this.acc[lab] += now - this.t0;
    this.t0 = now;
  }
  wrap() {
    if (this.wrapped)
      return;
    this.wrapped = true;
    const A = this;
    for (const p of Predator.passes) {
      const f = this.R.core.hook(p.fn);
      if (typeof f !== 'function' || f.at.fn._pa)
        continue;
      const lab = p.label || p.fn;
      const w = function (X) {
        if (!A.on)
          return f.call(this, X);
        A.lap('(between passes)');
        const r = f.call(this, X);
        A.lap(lab);
        return r;
      };
      w._pa = 1;
      this.R.core.hook(p.fn, w, this.name);
    }
    for (const [fn, lab] of [['taaResolve', 'anti-aliasing (TAA): copy to the picture'], ['aeStep', 'auto exposure meter']]) {
      const f = this.R.core.hook(fn);
      if (typeof f !== 'function' || f.at.fn._pa)
        continue;
      const w = function (...a) {
        if (!A.on)
          return f.apply(this, a);
        A.lap('final pass');
        const r = f.apply(this, a);
        A.lap(lab);
        return r;
      };
      w._pa = 1;
      this.R.core.hook(fn, w, this.name);
    }
    if (typeof CloudSurf !== 'undefined' && CloudSurf.draw && !CloudSurf.draw._pa) {
      const f = CloudSurf.draw;
      const w = function (fb, W, H) {
        if (!A.on)
          return f.call(this, fb, W, H);
        A.lap('clouds (volumetric sky)');
        const r = f.call(this, fb, W, H);
        A.lap('clouds: draw into ' + W + 'x' + H);
        return r;
      };
      w._pa = 1;
      CloudSurf.draw = w;
    }
    const op = this.R.core.hook('ownPost');
    if (op && !op._pa) {
      const w = function (...a) {
        A.postArgs = a;
        if (!A.on)
          return op.apply(this, a);
        A.lap('(page, between frame and post)');
        const r = op.apply(this, a);
        A.lap('post: final combine (tone map, grade, vignette, grain, lens dirt)');
        A.frame();
        return r;
      };
      w._pa = 1;
      this.R.core.hook('ownPost', w, this.name);
    }
  }
  frame() {
    this.csI = 0;
    if (++this.frames >= this.want) {
      this.on = false;
      const n = this.frames, rows = this.order.filter(k => !/^\(/.test(k)).map(k => [k, +(this.acc[k] / n).toFixed(2)]);
      const tot = rows.reduce((a, b) => a + b[1], 0);
      this.last = { frames: n, rows, total: +tot.toFixed(2), size: [rw, rh] };
      const d = this.done;
      this.done = null;
      if (d)
        d(this.last);
    }
  }
  run(n = 20) {
    this.wrap();
    return new Promise(res => {
      this.acc = {};
      this.order = [];
      this.frames = 0;
      this.want = n;
      this.csI = 0;
      this.done = res;
      this.sync();
      this.t0 = performance.now();
      this.on = true;
    });
  }
  /* the merged passes against their old ways, each run n times in a row between two drains (less noise than one frame's laps on a busy machine).
     Uses the last frame's context (Predator.lastX) and the last post call; returns ms per run for old and new. GE.postBench(n). */
  bench(n = 30) {
    this.wrap();
    const G = GameEngine, X = Predator.lastX, out = {}, P0 = X && X.P;
    if (!X || !P0)
      return { error: 'no frame yet' };
    const time = (f) => {
      this.sync();
      const t0 = performance.now();
      for (let i = 0; i < n; i++)
        f();
      this.sync();
      return (performance.now() - t0) / n;
    };
    const pair = (name, old, neu) => {
      const a = [], b = [];
      for (let r = 0; r < 2; r++) {
        a.push(time(old));
        b.push(time(neu));
      }
      out[name] = { old: +Math.min(...a).toFixed(3), merged: +Math.min(...b).toFixed(3) };
    };
    if (this.R.renderer.taa && this.R.renderer.taa.cur && X.out && X.scT) {
      const run = v => () => {
        const P = { ...P0, taaDirect: v };
        this.R.renderer.taaResolve(P, X.eye, X.cam, X.zoom, X.aspect, X.scT, X.out);
      };
      pair('TAA resolve (+copy)', run(GE_PA_TAA[0]), run(GE_PA_TAA[1]));
    }
    if (this.R.ssao && this.R.ssao.p && X.g && X.geoOn && this.R.ssao.want(P0)) {
      const g = X.g;
      if (!this.bL || this.bL.w !== g.w || this.bL.h !== g.h) {
        if (this.bL)
          this.bL.dispose();
        this.bL = geRT(g.w, g.h, { fmt: HALF, filter: gl.NEAREST });
      }
      const cmp = this.cmpP || (this.cmpP = geProgram(GED_CMP)), L = this.bL;
      const old = () => {
        this.R.ssao.pendL = null;
        target(g);
        if (g.T.length >= 3)
          gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.colorMask(true, true, true, false);
        geUse(cmp, { uL: { tex: L.tex } });
        gl.bindVertexArray(quadVAO);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.colorMask(true, true, true, true);
        gl.disable(gl.BLEND);
        this.R.ssao.draw(G, X);
      };
      const neu = () => {
        this.R.ssao.pendL = L;
        this.R.ssao.draw(G, X);
      };
      pair('deferred compose + occlusion apply (with the occlusion and its blur)', old, neu);
      gl.enable(gl.DEPTH_TEST);
    }
    const pa = this.postArgs;
    if (pa && this.R.fallLens && this.R.post) {
      const k0 = this.R.fallLens.k, s0 = this.R.fallLens.sheet;
      this.R.fallLens.k = 1;
      this.R.fallLens.sheet = 1;
      const run = v => () => this.R.post.run(pa[0], { ...pa[1], fallLensMerge: v }, pa[2], pa[3]);
      pair('post chain with water on the lens', run(GE_PA_FALL[0]), run(GE_PA_FALL[1]));
      this.R.fallLens.k = k0;
      this.R.fallLens.sheet = s0;
      const run2 = v => () => this.R.post.run(pa[0], { ...pa[1], bloom: 0, rays: 0, haze: 0, lensDirtK: 0, bloomSkip: v }, pa[2], pa[3]);
      pair('post chain with bloom, rays and haze at 0', run2(false), run2(true));
    }
    this.lastBench = { n, size: [rw, rh], ...out };
    return this.lastBench;
  }
  line() {
    const L = this.last;
    if (!L)
      return 'post audit: not run (GE.postAudit(20))';
    const top = L.rows.slice().sort((a, b) => b[1] - a[1]).slice(0, 6).map(r => r[0] + ' ' + r[1]).join(' · ');
    const B = this.lastBench;
    return `post audit (${L.frames} frames, drained GPU, ms): ${top} · total ${L.total}` + (B ? ` · bench (ms per run, old/merged): ` + Object.entries(B).filter(([k]) => k !== 'n' && k !== 'size').map(([k, v]) => k + ' ' + v.old + '/' + v.merged).join(' · ') : '');
  }
}
