/* =====================================================================
   Predator Engine · render-target manager (assets/pe_targets.js): class RenderTargetManager (RTMgr). Off-screen pictures (framebuffer + texture), pooled.
   Tracking: every render target the page makes with fbo() (or dfbo(), which makes two) is counted from the moment this file loads: how many are alive and
   their memory, and each one's texture is labelled "render targets" in the texture manager. dispose() takes it off the books.
   Pool: RTMgr.get(w,h,opts) gives a target of that size and format (opts as fbo(): fmt, filter). Its dispose() hands it back to the pool instead of
   deleting it, and the next get() of the same size and format, from any pass, takes it again, cleared to zero (as a new one is), instead of making a
   new one. Targets nobody has asked for again within the idle time are deleted, oldest first, and the pool never holds more than its memory cap. This saves
   the delete-and-make each time the scene's size changes (dynamic resolution, a resized window, the render scale): going back to a size reuses its targets.
   Moved onto it (one call each, low risk: each remakes its target when the size changes): the emissive layer, the deferred light layer, SSAO's two
   targets and its audit copy, TAA's three, the waterfall lens. geRT(w,h,o) is the call: the pool when the manager is on, plain fbo() otherwise.
   RTMgr.get(w,h,opts) / release(t)   take and give back      RTMgr.stats() / line()   alive, MB, pooled, reused; GE.targets()
   Settings Resources: render-target pool (on; off = every get makes a new one and dispose deletes it, as before), idle seconds, pool cap (MB).
   ===================================================================== */
class RenderTargetManager extends PESystem {
  static key = 'targets';
  static needs = [];
  static uses = ['textures', 'commands', 'memory']; /* asked for when they are there */
  constructor() {
    super('assets.targets', { label: 'Render-target manager: every fbo counted, a pool reused across passes by size and format', file: 'assets/pe_targets.js', groups: ['Resources'] });
    this.pool = true;
    this.idle = 10;
    this.capMB = 96;
    this.free = new Map();
    this.live = 0;
    this.bytes = 0;
    this.made = 0;
    this.disposed = 0;
    this.collected = 0;
    this.inUse = 0;
    this.pooledN = 0;
    this.pooledB = 0;
    this.reused = 0;
    this.poolMade = 0;
    this.trimmed = 0;
    this.tAcc = 0;
    this.reg = typeof FinalizationRegistry !== 'undefined' ? new FinalizationRegistry(r => {
      if (!r.gone) {
        r.gone = true;
        this.live--;
        this.bytes -= r.b;
        this.collected++;
      }
    }) : null;
    this.hook();
  }
  init(R) {
    this.R = R;
    Predator.step('assets.targets', 'render-target pool: settings, idle targets deleted', (dt, t, P) => this.step(dt, P), 7);
    R.commands.on('targets', () => this.stats(), 'targets: render targets alive, their memory, the pool (held, reused, trimmed)');
    GE.targets = () => this.stats();
  }
  /* the format fbo() really uses (32-bit float falls back to 16 where it cannot be smoothed) */
  fmtOf(o = {}) {
    let f = o.fmt || (typeof HALF !== 'undefined' ? HALF : { internal: gl.RGBA16F, type: gl.HALF_FLOAT });
    const filter = o.filter ?? gl.LINEAR;
    if (f.type === gl.FLOAT && filter !== gl.NEAREST && typeof EXT_TFL !== 'undefined' && !EXT_TFL && typeof HALF !== 'undefined')
      f = HALF;
    return { f, filter };
  }
  sizeOf(w, h, o) {
    const { f } = this.fmtOf(o);
    return w * h * (this.R.textures ? this.R.textures.bytesOf(f.internal, f.type, gl.RGBA) : 8);
  }
  hook() {
    if (typeof fbo !== 'function' || fbo.__geRT)
      return;
    const f0 = fbo, S = this;
    const w = function (W, H, o) {
      const t = f0(W, H, o);
      try {
        S.seen(t, W, H, o);
      }
      catch (e) { }
      return t;
    };
    w.__geRT = true;
    fbo = w;
  } /* the page's one fbo(): every caller goes through it at call time */
  seen(t, w, h, o) {
    const r = { b: this.sizeOf(w, h, o), gone: false };
    t.__rt = r;
    this.live++;
    this.made++;
    this.bytes += r.b;
    if (this.reg)
      this.reg.register(t, r, r);
    if (this.R.textures)
      this.R.textures.tag(t.tex, 'render targets');
    const d = t.dispose, S = this;
    t.dispose = function () {
      if (!r.gone) {
        r.gone = true;
        S.live--;
        S.bytes -= r.b;
        S.disposed++;
        if (S.reg)
          S.reg.unregister(r);
      }
      return d.apply(this, arguments);
    };
  }
  key(w, h, o) {
    const { f, filter } = this.fmtOf(o);
    return w + 'x' + h + '|' + f.internal + '|' + f.type + '|' + filter;
  }
  get(w, h, o = {}) {
    if (!this.pool)
      return fbo(w, h, o);
    const k = this.key(w, h, o), L = this.free.get(k);
    if (L && L.length) {
      const e = L.pop();
      this.pooledN--;
      this.pooledB -= e.t.__rt.b;
      this.inUse++;
      this.reused++;
      e.t.__pooled = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, e.t.fb);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return e.t;
    } /* as fbo() leaves a new one: bound, cleared */
    const t = fbo(w, h, o), kill = t.dispose, S = this;
    t.__kill = kill;
    t.__key = k;
    t.__pooled = false;
    this.inUse++;
    this.poolMade++;
    t.dispose = function () {
      S.release(t);
    };
    return t;
  }
  release(t) {
    if (!t || t.__pooled)
      return;
    this.inUse--;
    if (!this.pool) {
      t.__kill.call(t);
      return;
    }
    t.__pooled = true;
    let L = this.free.get(t.__key);
    if (!L)
      this.free.set(t.__key, L = []);
    L.push({ t, at: performance.now() });
    this.pooledN++;
    this.pooledB += t.__rt.b;
    this.trim(false);
  }
  trim(all) {
    const now = performance.now(), idle = this.idle * 1000, cap = this.capMB * 1048576;
    const ents = [];
    for (const [k, L] of this.free)
      for (const e of L)
        ents.push({ k, e });
    ents.sort((a, b) => a.e.at - b.e.at);
    let b = this.pooledB;
    for (const { k, e } of ents) {
      if (!all && now - e.at < idle && b <= cap)
        continue;
      const L = this.free.get(k), i = L.indexOf(e);
      if (i >= 0)
        L.splice(i, 1);
      if (!L.length)
        this.free.delete(k);
      this.pooledN--;
      this.pooledB -= e.t.__rt.b;
      b = this.pooledB;
      e.t.__kill.call(e.t);
      this.trimmed++;
    }
  }
  step(dt, P) {
    const on = P.rtPool !== false;
    const spare = this.R.memory && !this.R.memory.tight(); /* v199: with memory to spare a target is never deleted for lying idle: making it again costs a stall */
    this.idle = spare ? 1e9 : P.rtIdle ?? 10;
    this.capMB = spare ? Math.max(P.rtPoolMB ?? 96, 256) : P.rtPoolMB ?? 96;
    if (!on && this.pool) {
      this.pool = false;
      this.trim(true);
    }
    else if (on)
      this.pool = true;
    this.tAcc += dt;
    if (this.tAcc > 1) {
      this.tAcc = 0;
      if (this.pooledN)
        this.trim(false);
    }
  }
  stats() {
    const mb = b => +(b / 1048576).toFixed(2);
    return { pool: this.pool, alive: this.live, mb: mb(this.bytes), made: this.made, disposed: this.disposed, collected: this.collected, fromPool: { inUse: this.inUse, held: this.pooledN, heldMB: mb(this.pooledB), reused: this.reused, made: this.poolMade, trimmed: this.trimmed, keys: [...this.free.keys()] } };
  }
  line() {
    const s = this.stats(), p = s.fromPool;
    return `render targets (render-target manager): ${s.alive} alive · ${s.mb} MB · made ${s.made}, disposed ${s.disposed}, collected ${s.collected} · pool ${s.pool ? 'on' : 'OFF'}: ${p.inUse} in use, ${p.held} held (${p.heldMB} MB), ${p.reused} reused, ${p.trimmed} trimmed`;
  }
}
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { rtPool: { v: true, label: 'Render-target pool: targets given back are reused by the next pass that asks for the same size and format (off: made and deleted each time, as before)' },
  rtIdle: [10, 1, 120, 1, 'Render-target pool: when memory runs low, delete a held target after (s)'], rtPoolMB: [96, 0, 1024, 8, 'Render-target pool: most memory held when it runs low (MB)'] });
