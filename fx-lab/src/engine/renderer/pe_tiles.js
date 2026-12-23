/* =====================================================================
   Predator Engine · renderer · no wasted loads on a tile GPU (renderer/pe_tiles.js): class TileLoadSystem (TileLoad). v193.
   A phone's GPU draws in small tiles kept in fast memory. When a pass starts drawing into a buffer, the buffer's old picture is first copied from main memory into
   the tiles, even when the pass is about to cover every pixel. A full-screen pass that covers everything says so here (invalidateFramebuffer just before it
   draws), so that copy is skipped. The picture is the same: only what was going to be overwritten is given up.
   Which passes  the page's pass(program,uniforms,target) while the engine is on screen, with blending and the scissor off, and a shader that never discards.
                 A pass that blends (the bloom's way up) keeps what is there. Also the sky's draws at the start of the scene.
   Also          the deferred normal and colour layers, after the last pass that reads them, are given up at the end of the frame (renderer/pe_glstate.js, v124).
   Setting tileLoads (group Performance). TileLoad.stats(): passes that skipped the load and passes that could not. Report line. Command: tileloads.
   Cost: one GL call a pass; on a desktop GPU it does nothing.
   ===================================================================== */
class TileLoadSystem extends PESystem {
  static key = 'tileLoad';
  static needs = [];
  static uses = ['glstate', 'commands'];
  static persist = ['wrapped'];
  constructor() {
    super('renderer.tileLoad', { label: 'Tile loads skipped: full-screen passes do not read back what they cover', file: 'renderer/pe_tiles.js', groups: ['Performance'] });
    this.wrapped = false;
    this.live = false;
    this.did = 0;
    this.kept = 0;
    this.f0 = 0;
    this.safe = new WeakMap();
    this.last = null;
  }
  init(R) {
    this.R = R;
    this.C0 = [gl.COLOR_ATTACHMENT0];
    this.CD = [gl.COLOR];
    if (!this.wrapped)
      this.wrap();
    const S = this;
    for (const k of ['render', 'ownPost']) { /* the frame, and the engine's post chain the page asks for after it */
      const f = R.core.hook(k);
      R.core.hook(k, function (a, P) {
        S.live = P.tileLoads !== false && !!gl.invalidateFramebuffer;
        try {
          return f.apply(this, arguments);
        }
        finally {
          S.live = false;
        }
      });
    }
    if (R.commands)
      R.commands.on('tileloads', () => this.stats(), 'tileloads: full-screen passes that skipped loading what they cover, per frame');
  }
  /* the page's pass(), once: outside the engine's own frame it is exactly the page's */
  wrap() {
    const S = this, p0 = pass;
    this.wrapped = true;
    pass = function (P, uni, t) {
      if (!S.live || !S.covers(P, t))
        return p0(P, uni, t);
      use(P, uni);
      target(t);
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, t ? S.C0 : S.CD);
      S.did++;
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  covers(P, t) {
    const c = this.R.glstate && this.R.glstate.orig ? this.R.glstate.cap : null, on = k => c && c[k] !== undefined ? c[k] : gl.isEnabled(k);
    let ok = this.safe.get(P);
    if (ok === undefined) { /* once a program: does its shader ever leave a pixel out? */
      ok = false;
      try {
        ok = !!P.p && !gl.getAttachedShaders(P.p).some(s => /\bdiscard\b/.test((gl.getShaderSource(s) || '').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')));
      }
      catch (e) { }
      this.safe.set(P, ok);
    }
    ok = ok && !on(gl.BLEND) && !on(gl.SCISSOR_TEST) && !(on(gl.DEPTH_TEST) && !(t && t.texel)); /* a plain target (fbo) has no depth to fail against */
    if (!ok)
      this.kept++;
    return ok;
  }
  stats() {
    const f = this.R.core.frameN, n = Math.max(1, f - this.f0), r = { on: typeof state === 'undefined' || state.game_engine.fx.tileLoads !== false, skippedPerFrame: +(this.did / n).toFixed(1), keptPerFrame: +(this.kept / n).toFixed(1) };
    if (n > 5) {
      this.did = this.kept = 0;
      this.f0 = f;
      this.last = r;
    }
    return this.last || r;
  }
  line() {
    const s = this.stats();
    return `tile loads: ${s.on ? `${s.skippedPerFrame} full-screen passes a frame start without loading the old picture, ${s.keptPerFrame} need it` : 'off'}`;
  }
}
Predator.auto(TileLoadSystem, 'TileLoad');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { tileLoads: { v: true, label: 'Phone GPUs: full-screen passes do not load what they are about to cover' },
  vegPack: { v: true, label: 'Plants: packed vertices, about a third less to read (plants grown from now on; off = 32-bit floats)' } });
