/* =====================================================================
   Predator Engine · renderer · the emissive layer (renderer/pe_emissive.js): class EmissiveLayer (Emissive). v180.
   One layer for every light-giving surface, fed by the same draws that put those surfaces on screen, and blurred by the one bloom chain the post step already has.
   How: a half-float texture the size of the scene is attached to the scene buffer and to the water/finish buffer as their fourth colour target (slot 3). It is
   cleared once a frame. A draw whose shader gives off light (it includes GE_EMIT_GLSL and hands the light over with geEm(colour, alpha)) turns slot 3 on for itself only,
   through the shared geUse(); every other draw leaves the layer alone, so it costs nothing for them. The bloom's bright pass (renderer/pe_post.js) then
   takes, per pixel, the brighter of the scene's bright part and this layer, so a glow that is not quite bright enough to pass the threshold still blooms, and one
   that is bright on screen is not counted twice. One blur, one combine, whatever the number of sources.
   Sources now: the effect objects (their glow, gEm), car and boat emissive parts (lamps, brake lights, the boat's glowing hardware: the models' emissive maps),
   the street lamps' bulbs, the light manager's glows (lamps and buoys); v181: emissive materials (materials/pe_emissive_mat.js: rocks, sea stacks, ground layers) and the glints. Anything new that glows: include GE_EMIT_GLSL and call geEm() on every path that writes o0.
   Setting bloomSource (group Lens (engine)): Bright pixels (the old way, the layer is not made), Emissive layer only, Both (default; with nothing glowing the
   picture is the same as before). emissiveK scales the layer. Command: emissive.
   ===================================================================== */
const GE_EMIT_GLSL = `
#ifdef GE_EMIT
  layout(location=3) out vec4 oE;
  void geEm(vec3 c,float a){ oE=vec4(max(c,vec3(0.)),a); }
#else
  void geEm(vec3 c,float a){}
#endif
`;
const GE_BLOOM_SRC = ['Bright pixels (old)', 'Emissive layer only', 'Both (the brighter of the two)'];
class EmissiveLayer extends PESystem {
  static key = 'emissive';
  static needs = [];
  constructor() {
    super('renderer.emissive', { label: 'Emissive layer: every glowing surface in one layer for the one bloom chain', file: 'renderer/pe_emissive.js', groups: ['Lens (engine)'] });
    this.active = false;
    this.T = null;
    this.w = 0;
    this.h = 0;
    this.att = new Set();
    this.draws = 0;
    this.srcs = new Set();
    this.depth = 0;
    this.save = [];
    this.onNow = false;
    this.onFb = null;
  }
  want(P) {
    return (P.bloomSource || GE_BLOOM_SRC[2]) !== GE_BLOOM_SRC[0] && (P.bloom ?? .5) > 0 && !(typeof state !== 'undefined' && state.game_engine && state.game_engine.fx && state.game_engine.fx.onPost === false);
  }
  init(R) {
    this.R = R;
    const S = this, G = this.G = R.engine;
    Predator.flag(this.name, () => this.active ? 'EMIT' : '');
    Predator.step(this.name, 'emissive layer on or off by the bloom settings', (dt, t, P) => {
      S.active = S.want(P);
      S.P = P;
    }, 9);
    Object.assign(GameEngine, { passEmClear(X) {
        S.clear(X);
      } });
    Object.assign(GameEngine, { passEmOff() {
        S.off();
      } });
    for (const at of [100.7, 101.1, 102.1, 103, 106.1, 107, 140, 198])
      Predator.pass({ fn: 'passEmOff', sys: this.name, label: 'emissive layer: slot off', reads: '', makes: '', at });
    window.GE_EMHOOK = P => {
      if (S.live)
        S.sync(P);
    };
    Predator.pass({ fn: 'passEmClear', sys: this.name, label: 'emissive layer: attach and clear', reads: 'g fin', makes: '', at: 84 });
    GameEngine.emissive = this;
    R.commands.on('emissive', () => this.report(), 'emissive layer: on, size, which draws wrote to it');
    GE.emissive = () => this.report();
  }
  /* the layer attached as colour target 3 of the scene buffer and the finish buffer (they share one depth buffer and one size) */
  clear(X) {
    const g = X.g || X.buf.scene, fin = X.buf.fin;
    this.off();
    this.draws = 0;
    this.srcs.clear();
    if (!this.active || !g) {
      this.live = false;
      return;
    }
    const w = g.w, h = g.h;
    if (!this.T || this.w !== w || this.h !== h) {
      if (this.T)
        this.T.dispose();
      this.T = geRT(w, h, { fmt: HALF, filter: gl.LINEAR });
      this.w = w;
      this.h = h;
      this.att.clear();
    }
    for (const f of [g, fin]) {
      if (!f || !f.fb)
        continue;
      if (!this.att.has(f.fb)) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT3, gl.TEXTURE_2D, this.T.tex, 0);
        this.att.add(f.fb);
      }
    }
    if (this.att.size > 8) {
      this.att = new Set([g.fb, fin && fin.fb].filter(Boolean));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, g.fb);
    const keep = this.bufs();
    gl.drawBuffers([gl.NONE, gl.NONE, gl.NONE, gl.COLOR_ATTACHMENT3]);
    gl.clearBufferfv(gl.COLOR, 3, new Float32Array(4));
    gl.drawBuffers(keep);
    this.live = true;
  }
  bufs() {
    const b = [];
    for (let i = 0; i < 4; i++) {
      const v = gl.getParameter(gl.DRAW_BUFFER0 + i);
      b.push(v);
    }
    while (b.length > 1 && b[b.length - 1] === gl.NONE)
      b.pop();
    return b;
  }
  /* every engine shader passes through here (geUse): a program that hands over light (its source has GE_EMIT) turns slot 3 on, keeping the slots on now
     (the deferred layers); any other program turns it off again, so no draw that does not write the layer can touch it. Only on the buffers the layer is attached to. */
  sync(P) {
    if (!this.live || !P || !P._src)
      return;
    const em = P._em ?? (P._em = /GE_EMIT/.test(P._src[0]));
    if (em === this.onNow)
      return;
    if (!em) {
      this.off();
      return;
    }
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    if (!this.att.has(fb))
      return;
    this.save = this.bufs();
    const b = this.save.slice();
    while (b.length < 3)
      b.push(gl.NONE);
    b[3] = gl.COLOR_ATTACHMENT3;
    gl.drawBuffers(b);
    this.onNow = true;
    this.onFb = fb;
    this.draws++;
    this.srcs.add(P._tag || P._emName || (P._emName = [['uOrbT', 'effect object'], ['uCore', 'effect strips'], ['uLampC', 'street lamps'], ['uCabin', 'car'], ['uBaseCol', 'boat'], ['exp(-r2*5.)', 'light glows']].find(x => P._src[0].includes(x[0]))?.[1] || 'glowing surface'));
  }
  /* slot 3 off on the buffer it was turned on for (called by sync, and after each glowing pass) */
  off() {
    if (!this.onNow)
      return;
    this.onNow = false;
    const cur = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    if (cur !== this.onFb)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.onFb);
    gl.drawBuffers(this.save);
    if (cur !== this.onFb)
      gl.bindFramebuffer(gl.FRAMEBUFFER, cur);
  }
  /* name a glowing program for the Report */
  tag(P, name) {
    if (P && !P._tag)
      P._tag = name;
    return P;
  }
  /* for the bloom's bright pass: the layer, or null when it was not made this frame */
  tex() {
    return this.live && this.T ? this.T : null;
  }
  mode(P) {
    return Math.max(0, GE_BLOOM_SRC.indexOf(P.bloomSource || GE_BLOOM_SRC[2]));
  }
  report() {
    return { on: this.active, live: !!this.live, size: this.T ? [this.w, this.h] : null, mode: (this.P && this.P.bloomSource) || GE_BLOOM_SRC[2], draws: this.draws, sources: [...this.srcs] };
  }
  line() {
    return `emissive layer: ${this.live ? `on (${this.w}x${this.h} half float) · ${this.draws} glowing draws (${[...this.srcs].join(', ') || 'none'})` : 'off'} · bloom from ${(this.P && this.P.bloomSource) || GE_BLOOM_SRC[2]}`;
  }
}
