/* =====================================================================
   Predator Engine · renderer · shader pre-warm (renderer/pe_prewarm.js): class ShaderPrewarm (Prewarm). No hitch the first time a feature turns on.
   A program is compiled again, with some of its code left out, while a feature is off for the whole frame (GE_VF: NOSPOT, NOLAMP, GBUF, PRINTS ...). Turning
   a feature on or off (the first lamp at dusk, the flashlight, the deferred layers) used to compile those copies on the spot, in the middle of a frame: a hitch.
   This system compiles them ahead of time, while nothing else is going on: for every program it has seen, the copies one switch away from the current flags.
   It uses the browser's parallel compile (KHR_parallel_shader_compile) where there is one: a copy is started, and only asked whether it linked once the driver
   says it is done, a few frames later, so the frame never waits. Two copies are started per frame, at most eight in flight.
   v194, the way to space: about 16 km up the volumetric clouds hand over to the planet's own and every lit program switches copy at once; those copies are now
   made ahead too. A GPU driver finishes a program only when it first draws with it, so once they are ready the scene is rehearsed: for one program a frame the
   world, the water and the falls are drawn a second time with the other copy, kept to one pixel in the corner (the real drawing goes over it), and the atmosphere, first
   needed high up, is drawn once and not shown (its buffer is made then too). Setting spacePreload. It waits for a moment when the camera stands still. After the flags change, the next copies wait two seconds, so
   they do not come in the middle of the flight.
   Copies are keyed with their flags in sorted order (geVFKey), so a copy made here is the one geUse picks later. Setting prewarm; command prewarm.
   ===================================================================== */
const GE_PREWARM_FLAGS = ['NOCLOUDSH', 'NOLAMP', 'NOSPOT', 'GBUF', 'PRINTS']; /* the first one first: the clouds hand over on the way to space, and every lit program changes then */
class ShaderPrewarm extends PESystem {
  static key = 'prewarm';
  static needs = [];
  static uses = ['commands', 'deferred', 'tiers', 'sky']; /* asked for when they are there */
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
    this.np = 0;
    this.show = 0; /* the rehearsal: 0 not yet, 1 under way, 2 done */
    this.showMs = 0;
    this.showMax = 0;
    this.todo = null; /* what is left of it: one program (or pass) a frame */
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
    for (const k of ['passWorld', 'passWater', 'passFalls', 'passAtmosphere']) {
      const f = R.core.hook(k);
      if (!f)
        continue;
      R.core.hook(k, function (X) {
        if (S.show === 1 && S.turn && S.todo.length && S.still(X))
          S.rehearse(this, k, f, X);
        return f.call(this, X);
      });
    }
    R.commands.on('prewarm', () => this.report(), 'shader copies compiled ahead: queued, in flight, done');
    GE.prewarm = () => this.report();
  }
  /* a good moment: the camera has not moved for a quarter of a second (a pause is not seen then), or it is on its way up, or it has not stood still for 20 s */
  still(X) {
    const e = X.eye, f = X.cam.f, a = this.at || (this.at = [0, 0, 0, 0, 0, 0]), now = performance.now(), d = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) + 50 * Math.hypot(f[0] - a[3], f[1] - a[4], f[2] - a[5]);
    if (d > .02) {
      this.at = [e[0], e[1], e[2], f[0], f[1], f[2]];
      this.stood = now;
    }
    return now - (this.stood || now) > 250 || X.alt > 4000 || now - this.first > 20000;
  }
  /* one program drawn with its other copy, before the real pass; the rest of the pass is not drawn */
  rehearse(host, k, f, X) {
    const what = this.todo[0], air = k === 'passAtmosphere';
    if (air !== (what === 'air' || what === 'sky'))
      return;
    const t0 = performance.now(), vf = GE_VF, keep = { atmK: X.atmK, scT: X.scT, g: X.g };
    let drew = 0;
    try {
      if (what === 'sky') { /* the skybox's own cloud shadow map, used once the volumetric clouds are off */
        this.R.sky.cloudShadowU(X.P, null, X.L, X.HW2, X.ck, X.cwind);
        drew = 1;
      }
      else if (what === 'air') {
        if (X.PN && X.atmK <= .001) {
          X.atmK = .002;
          f.call(host, X);
        }
        drew = 1;
      }
      else {
        const D = {}, use = geUse, md = gl.getExtension('WEBGL_multi_draw'), M = {};
        let live = false;
        GE_VF = vf.split(',').filter(Boolean).concat('NOCLOUDSH').join(',');
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, 1, 1);
        geUse = function (P, U) {
          live = P === what;
          if (live)
            drew++;
          return use(P, U);
        };
        for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const own = Object.prototype.hasOwnProperty.call(gl, n), d = gl[n];
          D[n] = [own, d];
          gl[n] = function (...a) {
            if (live)
              d.apply(gl, a);
          };
        }
        for (const n in md || {}) /* the ground's draws */
          if (typeof md[n] === 'function') {
            M[n] = md[n];
            md[n] = function (...a) {
              if (live)
                M[n].apply(md, a);
            };
          }
        try {
          f.call(host, X);
        }
        finally {
          geUse = use;
          Object.assign(md || {}, M);
          for (const n in D)
            if (D[n][0])
              gl[n] = D[n][1];
            else
              delete gl[n];
        }
      }
    }
    catch (e) {
      console.warn('prewarm: rehearsal of ' + what, e);
      drew = 1;
    }
    finally {
      GE_VF = vf;
      gl.disable(gl.SCISSOR_TEST);
      Object.assign(X, keep);
      const ms = performance.now() - t0;
      this.showMs += ms;
      this.showMax = Math.max(this.showMax, ms);
      (this.shown || (this.shown = [])).push([typeof what === 'string' ? what : what._tag || 'unnamed', k, drew, +ms.toFixed(1)]);
    }
    if (drew || k === 'passFalls' || (k === 'passWater' && !X.fin)) { /* drawn, or in none of the passes just now (nothing of it is in view) */
      this.todo.shift();
      this.turn = false; /* one a frame */
    }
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
    if (GE_VF !== this.vf && this.vf !== null && this.held !== GE_VF) {
      this.held = GE_VF;
      this.wait = 2;
      return;
    }
    if (this.show === 1 && !this.todo.length)
      this.show = 2;
    this.turn = true;
    if (this.show === 0 && P.spacePreload !== false && this.vf === GE_VF && !this.q.length && !this.fly.length && this.np === this.progs.length && Predator.lastX && Predator.lastX.PN && Predator.lastX.csR && Predator.lastX.fin)
{
      this.show = 1; /* everything is ready: from the next frame on, one a frame */
      this.todo = this.progs.filter(p => p.cache && Object.keys(p.cache).some(K => K.includes('NOCLOUDSH'))).concat('sky', 'air');
      this.first = performance.now();
    }
    if (GE_VF !== this.vf || this.np !== this.progs.length) { /* other flags, or programs made since */
      this.np = this.progs.length;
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
    return { programs: this.progs.length, queued: this.q.length, inFlight: this.fly.length, done: this.done, failed: this.failed, parallel: !!this.ext, rehearsed: this.show === 2, rehearsalMs: +this.showMs.toFixed(1), rehearsalWorstFrameMs: +this.showMax.toFixed(1), flags: GE_VF };
  }
}
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { spacePreload: { v: true, label: 'Get the view from space ready after loading, so the first trip up does not stutter' } });
