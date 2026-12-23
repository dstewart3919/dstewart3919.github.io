/* =====================================================================
   Predator Engine · renderer · overdraw view (renderer/pe_overdraw.js): class OverdrawView (Overdraw). v174.
   A debug view of fill cost: how many times each pixel on screen is shaded in a frame. With the setting "overdrawView" on, every engine draw call is drawn a second time
   into a small counting buffer, with the same shader and state, its hidden switch uGE_OD (core/core_shaders.js geODWrap) set so it adds one to the pixel (and still discards where the original discards, so alpha-tested leaves count only where they are kept). Red channel: see-through draws (blending on:
   particles, smoke, clouds, glass, water, glows); green channel: every draw. Depth is not tested in the count, so a hidden opaque pixel counts too: for opaque
   geometry this is an upper bound (a phone's tile GPU drops most of those), for see-through draws it is the real cost.
   Off-screen draws are not counted: a draw whose viewport is not the screen's shape (shadow maps, sky cube faces, bakes) is left out.
   Shown over the picture as a heat map: 1 blue, 2 cyan, 4 green, 8 yellow, 16 red, 32 and more white. The Report gets the mean and the worst pixel.
   Programs not made with geProgram are not counted, except the cloud layer's (CloudSurf.prog wraps its shaders too, v175). Command: overdraw [off|see|all].
   ===================================================================== */
class OverdrawView extends PESystem {
  static key = 'overdraw';
  static needs = [];
  static persist = ['wrapped', 'dA', 'dE', 'dAI', 'dEI'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('renderer.overdraw', { label: 'Overdraw view: how many times each pixel is shaded (debug)', file: 'renderer/pe_overdraw.js', groups: ['Lens (engine)'] });
    this.mode = 0;
    this.fb = null;
    this.tex = null;
    this.W = 0;
    this.H = 0;
    this.frame = -1;
    this.inDup = false;
    this.stat = null;
    this.locs = new WeakMap();
  }
  /* the context's draw calls, wrapped once for the page (reload keeps them: they call through to this object) */
  wrap() {
    const S = this;
    this.wrapped = true;
    const g = gl;
    this.dA = g.drawArrays.bind(g);
    this.dE = g.drawElements.bind(g);
    this.dAI = g.drawArraysInstanced.bind(g);
    this.dEI = g.drawElementsInstanced.bind(g);
    g.drawArrays = function (m, f, c) {
      S.dA(m, f, c);
      if (S.mode)
        S.dup(() => S.dA(m, f, c));
    };
    g.drawElements = function (m, c, t, o) {
      S.dE(m, c, t, o);
      if (S.mode)
        S.dup(() => S.dE(m, c, t, o));
    };
    g.drawArraysInstanced = function (m, f, c, n) {
      S.dAI(m, f, c, n);
      if (S.mode)
        S.dup(() => S.dAI(m, f, c, n));
    };
    g.drawElementsInstanced = function (m, c, t, o, n) {
      S.dEI(m, c, t, o, n);
      if (S.mode)
        S.dup(() => S.dEI(m, c, t, o, n));
    };
    const md = g.getExtension('WEBGL_multi_draw');
    if (md) {
      for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) {
        if (!md[k])
          continue;
        const o = md[k].bind(md); /* the terrain's draws */
        md[k] = function (...a) {
          o(...a);
          if (S.mode)
            S.dup(() => o(...a));
        };
      }
    }
  }
  init(R) {
    const S = this;
    this.R = R;
    if (!this.wrapped)
      this.wrap();
    Predator.step('renderer.overdraw', 'overdraw view on or off', function (dt, t, P) {
      const m = P.overdrawView === 'See-through draws' ? 1 : P.overdrawView === 'Every draw' ? 2 : 0;
      if (m !== S.mode) {
        S.mode = m;
        if (!m)
          S.free();
      }
    }, 8);
    Predator.step('renderer.overdraw', 'half precision groups (v175)', function (dt, t, P) {
      for (const k of ['halfGround', 'halfPlants', 'halfWater', 'halfPost'])
        GE_HALF[k] = P[k] === true;
    }, 8); /* read by geUse (core/core_shaders.js) */
    Predator.define({ passOverdraw(X) {
        S.show(X);
      } });
    Predator.pass({ fn: 'passOverdraw', sys: 'renderer.overdraw', label: 'overdraw view (debug)', reads: 'out', makes: '', at: 997 });
    R.commands.on('overdraw', v => {
      if (v !== undefined)
        GE.set({ overdrawView: /^s/i.test(v) ? 'See-through draws' : /^(a|e)/i.test(v) ? 'Every draw' : 'Off' });
      return S.stat || { mode: S.mode };
    }, 'overdraw [off|see|all]: heat map of how many times each pixel is shaded');
    GE.overdraw = v => R.commands.run('overdraw' + (v ? ' ' + v : ''));
  }
  free() {
    if (this.fb) {
      gl.deleteFramebuffer(this.fb);
      gl.deleteTexture(this.tex);
    }
    this.fb = this.tex = null;
    this.W = this.H = 0;
    this.stat = null;
  }
  target() {
    const tb = gl.getParameter(gl.TEXTURE_BINDING_2D), W = Math.max(16, gl.drawingBufferWidth >> 1), H = Math.max(16, gl.drawingBufferHeight >> 1);
    if (this.fb && W === this.W && H === this.H)
      return;
    this.free();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.bindTexture(gl.TEXTURE_2D, tb);
    this.W = W;
    this.H = H;
  } /* the bound texture put back */
  dup(draw) {
    if (this.inDup)
      return;
    const prog = gl.getParameter(gl.CURRENT_PROGRAM);
    if (!prog)
      return;
    let loc = this.locs.get(prog);
    if (loc === undefined) {
      loc = gl.getUniformLocation(prog, 'uGE_OD');
      this.locs.set(prog, loc);
    }
    if (!loc)
      return; /* only engine shaders carry the switch */
    const vp = gl.getParameter(gl.VIEWPORT), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight;
    if (!vp[2] || !vp[3] || Math.abs(vp[2] / vp[3] - bw / bh) > .02 * bw / bh)
      return; /* off-screen: shadow maps, cube faces, bakes */
    const blend = gl.isEnabled(gl.BLEND);
    if (this.mode === 1 && !blend)
      return;
    this.inDup = true;
    const rfb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (this.R.core.frameN !== this.frame) {
      this.frame = this.R.core.frameN;
      this.target();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      gl.viewport(0, 0, this.W, this.H);
      gl.colorMask(true, true, true, true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    const sF = gl.getParameter(gl.BLEND_SRC_RGB), dF = gl.getParameter(gl.BLEND_DST_RGB), sA = gl.getParameter(gl.BLEND_SRC_ALPHA), dA = gl.getParameter(gl.BLEND_DST_ALPHA), eq = gl.getParameter(gl.BLEND_EQUATION_RGB), eqA = gl.getParameter(gl.BLEND_EQUATION_ALPHA), dt = gl.isEnabled(gl.DEPTH_TEST), dm = gl.getParameter(gl.DEPTH_WRITEMASK), cm = gl.getParameter(gl.COLOR_WRITEMASK);
    try {
      gl.uniform1f(loc, 1);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb);
      gl.viewport(0, 0, this.W, this.H);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.colorMask(blend, true, false, false);
      draw();
    } /* the same draw, same shader and state, now writing one count a pixel */
    finally {
      gl.uniform1f(loc, 0);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rfb);
      gl.viewport(vp[0], vp[1], vp[2], vp[3]);
      if (!blend)
        gl.disable(gl.BLEND);
      gl.blendEquationSeparate(eq, eqA);
      gl.blendFuncSeparate(sF, dF, sA, dA);
      if (dt)
        gl.enable(gl.DEPTH_TEST);
      gl.depthMask(dm);
      gl.colorMask(cm[0], cm[1], cm[2], cm[3]);
      this.inDup = false;
    }
  }
  show(X) {
    if (!this.mode || !this.fb)
      return;
    if (!this.prog)
      this.prog = program(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform float uCh;
      vec3 heat(float n){ if(n<.5) return vec3(0.); float l=log2(n); vec3 c=l<1.?mix(vec3(0.,.1,.6),vec3(0.,.8,1.),l):l<2.?mix(vec3(0.,.8,1.),vec3(.1,.9,.1),l-1.):l<3.?mix(vec3(.1,.9,.1),vec3(1.,.9,0.),l-2.):l<4.?mix(vec3(1.,.9,0.),vec3(1.,.1,0.),l-3.):mix(vec3(1.,.1,0.),vec3(1.),min(l-4.,1.)); return c; }
      void main(){ vec4 c=texture(uC,vUv); float n=floor((uCh>.5?c.r:c.g)*255.+.5); o=vec4(heat(n),n<.5?0.:.88); }`);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.colorMask(true, true, true, true);
    this.inDup = true;
    pass(this.prog, { uC: { tex: this.tex }, uCh: this.mode === 1 ? 1 : 0 }, X.out);
    this.inDup = false;
    gl.disable(gl.BLEND); /* over the frame's own output */
    /* twice a second: mean and worst count, for the Report */
    if (!this.statT || performance.now() - this.statT > 500) {
      this.statT = performance.now();
      const px = new Uint8Array(this.W * this.H * 4);
      const r0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb);
      gl.readPixels(0, 0, this.W, this.H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r0);
      let sr = 0, sg = 0, mr = 0, mg = 0, n = this.W * this.H;
      for (let i = 0; i < px.length; i += 4) {
        sr += px[i];
        sg += px[i + 1];
        if (px[i] > mr)
          mr = px[i];
        if (px[i + 1] > mg)
          mg = px[i + 1];
      }
      this.stat = { seeMean: +(sr / n).toFixed(2), seeMax: mr, allMean: +(sg / n).toFixed(2), allMax: mg };
    }
  }
  line() {
    const s = this.stat;
    return s ? `overdraw: see-through draws ${s.seeMean} a pixel on average, ${s.seeMax} at worst · every draw ${s.allMean} on average, ${s.allMax} at worst (depth not tested, so opaque counts are an upper bound)` : '';
  }
}
