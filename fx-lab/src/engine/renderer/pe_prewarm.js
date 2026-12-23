/* =====================================================================
   Predator Engine · renderer · shader pre-warm (renderer/pe_prewarm.js): class ShaderPrewarm (Prewarm). No hitch the first time a feature turns on.
   A program is compiled again, with some of its code left out, while a feature is off for the whole frame (GE_VF: NOSPOT, NOLAMP, GBUF, PRINTS ...). Turning
   a feature on or off (the first lamp at dusk, the flashlight, the deferred layers) used to compile those copies on the spot, in the middle of a frame: a hitch.
   This system compiles them ahead of time, while nothing else is going on: for every program it has seen, the copies one switch away from the current flags.
   It uses the browser's parallel compile (KHR_parallel_shader_compile) where there is one: a copy is started, and only asked whether it linked once the driver
   says it is done, a few frames later, so the frame never waits. Two copies are started per frame, at most eight in flight.
   Copies are keyed with their flags in sorted order (geVFKey), so a copy made here is the one geUse picks later. Setting prewarm; command prewarm.
   ===================================================================== */
const GE_PREWARM_FLAGS = ['NOLAMP', 'NOSPOT', 'GBUF', 'PRINTS'];
class ShaderPrewarm extends PESystem {
  static key = 'prewarm';
  static needs = [];
  static uses = ['commands', 'deferred', 'tiers']; /* asked for when they are there */
  constructor() {
    super('renderer.prewarm', { label: 'Shader pre-warm: feature copies compiled ahead, in parallel', file: 'renderer/pe_prewarm.js', groups: ['Lens (engine)'] });
    this.progs = [];
    this.q = [];
    this.fly = [];
    this.done = 0;
    this.failed = 0;
    this.seen = new Set();
    this.ext = undefined;
    this.vf = null;
    this.wait = 3;
  }
  init(R) {
    this.R = R;
    const S = this;
    const g0 = geProgram;
    geProgram = function (fs, vs) {
      const P = g0(fs, vs);
      S.progs.push(P);
      return P;
    }; /* every program made from now on is known here */
    Predator.step('renderer.prewarm', 'shader pre-warm: compile feature copies ahead', function (dt, t, P) {
      S.frame(this, P, dt);
    }, 990);
    R.commands.on('prewarm', () => this.report(), 'shader copies compiled ahead: queued, in flight, done');
    GE.prewarm = () => this.report();
  }
  /* the flag sets one switch away from now (GBUF only where the deferred layers could come on) */
  near() {
    const cur = new Set(GE_VF.split(',').filter(Boolean)), out = [];
    const D = this.R.deferred, gb = !!(D && (D.active || /High|Super/.test(this.R.tiers && this.R.tiers.now || '')));
    for (const f of GE_PREWARM_FLAGS) {
      if (f === 'GBUF' && !gb)
        continue;
      const s = new Set(cur);
      if (s.has(f))
        s.delete(f);
      else
        s.add(f);
      out.push(s);
    }
    return out;
  }
  frame(G, P, dt) {
    if (P.prewarm === false || typeof GE_VF === 'undefined')
      return;
    if (this.ext === undefined)
      this.ext = gl.getExtension('KHR_parallel_shader_compile') || null;
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    } /* not in the first seconds: the world is still being built */
    if (GE_VF !== this.vf) {
      this.vf = GE_VF;
      const sets = this.near();
      for (const P0 of this.progs) {
        if (!P0._src)
          continue;
        if (!P0._fl)
          geVFKey(P0);
        for (const s of sets) {
          const K = [...s].filter(f => P0._fl.has(f)).sort().join(','), id = P0.cache && (P0.cache[K] ? 1 : 0);
          if (id || this.seen.has(P0) && P0._pw && P0._pw.has(K))
            continue;
          (P0._pw || (P0._pw = new Set())).add(K);
          this.seen.add(P0);
          this.q.push({ P: P0, K });
        }
      }
    }
    /* finish what the driver has done */
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i];
      f.age++;
      const ready = this.ext ? gl.getProgramParameter(f.p, this.ext.COMPLETION_STATUS_KHR) : f.age > 2;
      if (!ready)
        continue;
      this.fly.splice(i, 1);
      this.finish(f);
    }
    /* start up to two more */
    for (let n = 0; n < 2 && this.q.length && this.fly.length < 8; n++) {
      const j = this.q.shift();
      if (j.P.cache && j.P.cache[j.K])
        continue;
      this.begin(j);
    }
  }
  begin(j) {
    const d = j.K.split(',').filter(Boolean).map(f => '#define GE_' + f + '\n').join(''), ins = s => /^#version[^\n]*\n/.test(s) ? s.replace(/^(#version[^\n]*\n)/, '$1' + d) : s;
    const mk = (t, src) => {
      const s = gl.createShader(t);
      gl.shaderSource(s, ins(src));
      gl.compileShader(s);
      return s;
    };
    const vs = mk(gl.VERTEX_SHADER, j.P._src[1]), fs = mk(gl.FRAGMENT_SHADER, j.P._src[0]), p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aData');
    gl.linkProgram(p);
    this.fly.push({ ...j, p, vs, fs, age: 0, t0: performance.now() });
  }
  finish(f) {
    const ok = gl.getProgramParameter(f.p, gl.LINK_STATUS);
    gl.deleteShader(f.vs);
    gl.deleteShader(f.fs);
    if (!ok || (f.P.cache && f.P.cache[f.K])) {
      if (!ok)
        this.failed++;
      gl.deleteProgram(f.p);
      return;
    }
    const u = {}, n = gl.getProgramParameter(f.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const inf = gl.getActiveUniform(f.p, i);
      u[inf.name.replace('[0]', '')] = gl.getUniformLocation(f.p, inf.name);
    }
    f.P.cache[f.K] = { p: f.p, u };
    this.done++;
  }
  report() {
    return { programs: this.progs.length, queued: this.q.length, inFlight: this.fly.length, done: this.done, failed: this.failed, parallel: !!this.ext, flags: GE_VF };
  }
}
