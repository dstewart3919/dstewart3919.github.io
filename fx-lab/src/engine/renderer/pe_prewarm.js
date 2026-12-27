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
   v199, no stop in flight: a flag that changes (a lamp in range, the lamps' baked map, a footprint) used to have every lit program build and first draw a new copy in that
   one frame: up to 15 at once, a freeze of a second on a phone. Now the copy in use stands in (hold) while the new one is built aside, and at most one new copy a frame is drawn
   for the first time. Copies likely to be needed are also drawn once ahead, a pixel each, while the camera rests. geProgramLater / geReady (core/core_shaders.js) do the
   same for a program that is only needed near something (the fine water mesh, ice, taps).
   Copies are keyed with their flags in sorted order (geVFKey), so a copy made here is the one geUse picks later. Setting prewarm; command prewarm.
   ===================================================================== */
const GE_PREWARM_FLAGS = ['NOCLOUDSH', 'NOLAMP', 'LMAP', 'PRINTS', 'NOSPOT', 'GBUF']; /* the first one first: the clouds hand over on the way to space, and every lit program changes then */
class ShaderPrewarm extends PESystem {
  static key = 'prewarm';
  static needs = [];
  static uses = ['commands', 'deferred', 'tiers', 'sky', 'groundCache', 'memory', 'player']; /* asked for when they are there */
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
    this.live = true; /* off with the setting */
    this.freshN = -1;
    this.eased = 0;
    this.warm = 0; /* copies drawn once ahead */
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
  /* a good moment: the camera has not moved for a quarter of a second (a pause is not seen then), or it is on its way up to space. v215: never in the middle of a flight. (It gave up waiting after
     20 s without a rest, so a long flight down to the ground was stopped by copies of the ground's shader nobody had asked for: that shader is the dearest there is to get ready.) Setting warmMoving: as before */
  still(X) {
    const N = this.R.core.frameN; /* v215: asked once a frame: two passes of one slow frame see the same camera, and took it for a rest */
    if (N !== this.stillN) {
      this.stillN = N;
      this.isStill = this.rests(X);
    }
    return this.isStill;
  }
  rests(X) {
    const e = X.eye, f = X.cam.f, a = this.at || (this.at = [0, 0, 0, 0, 0, 0]), now = performance.now(), d = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) + 50 * Math.hypot(f[0] - a[3], f[1] - a[4], f[2] - a[5]);
    if (d > .02) {
      this.at = [e[0], e[1], e[2], f[0], f[1], f[2]];
      this.stood = now;
    }
    const up = X.alt > (this.alt0 ?? X.alt);
    this.alt0 = X.alt;
    if (X.P.warmMoving === true)
      return now - (this.stood || now) > 250 || X.alt > 4000 || now - this.first > 20000;
    return now - (this.stood || now) > 250 || (X.alt > 4000 && up);
  }
  /* one program drawn with its other copy, before the real pass; the rest of the pass is not drawn */
  rehearse(host, k, f, X) {
    const it = this.todo[0], what = it && it.P ? it.P : it, air = k === 'passAtmosphere';
    if (air !== (what === 'air' || what === 'sky') || (it.mirror && k !== 'passWorld'))
      return;
    this.drew2 = it.now ? 0 : 2; /* the driver may only get to it a frame later */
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
        const D = {}, use = geUse, md = gl.getExtension('WEBGL_multi_draw'), M = {}, GC = this.R.groundCache, land = what === this.R.core.programs.terrain;
        /* v215: only a real draw counts. High up the ground is drawn by the cache's small shader and the full one was only set, not drawn: it was ticked off, and stopped the picture near the ground.
           The land is drawn a second time without writing depth: after the depth pass it is drawn so, and some drivers get a shader ready again for that */
        const go = (n, call) => {
          if (!live || !(n > 0))
            return;
          drew++;
          call();
          if (land && it.now && !it.mirror) {
            const w = gl.getParameter(gl.DEPTH_WRITEMASK);
            gl.depthMask(!w);
            call();
            gl.depthMask(w);
          }
        };
        let live = false;
        GE_VF = it.P ? it.vf : vf.split(',').filter(Boolean).concat('NOCLOUDSH').join(',');
        if (it.P) {
          it.v.fresh = false;
          it.v.full = true; /* the full ground shader is set every frame, also where the cache draws all of it: in use is not yet drawn */
        }
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, 1, 1);
        geUse = function (P, U) {
          live = P === what;
          if (live)
            return use(P, U);
          const other = GE_VF; /* v215: the others keep the copy they have: they are not drawn here, and asking for theirs built it on the spot */
          GE_VF = vf;
          try {
            return use(P, U);
          }
          finally {
            GE_VF = other;
          }
        };
        for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const own = Object.prototype.hasOwnProperty.call(gl, n), d = gl[n];
          D[n] = [own, d];
          gl[n] = function (...a) {
            go(/Arrays/.test(n) ? a[2] : a[1], () => d.apply(gl, a));
          };
        }
        for (const n in md || {}) /* the ground's draws */
          if (typeof md[n] === 'function') {
            M[n] = md[n];
            md[n] = function (...a) {
              go(a[a.length - 1], () => M[n].apply(md, a));
            };
          }
        const gc = land && GC ? GC.aside(false) : null; /* the land with the full shader, also where the cache would do */
        try {
          if (it.mirror) { /* the same copy for the sea's mirror picture: another kind of target, so the driver gets it ready again */
            target(X.buf.mirror);
            gl.enable(gl.DEPTH_TEST);
            X.world({ ...X.U, uClip: { i: 1 }, uClipY: .03, uPom: 0 }, true);
          }
          else
            f.call(host, X);
          if (land && !drew && k === 'passWorld') { /* no land in view (looking out to sea, or up): drawn all the same, outside the picture */
            target(it.mirror ? X.buf.mirror : X.g);
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(true);
            geUse(what, X.U);
            this.R.player.gridDraw(16, this.every || (this.every = new Uint8Array(256).fill(1)), false);
          }
          if (!drew && k === 'passWorld' && GC && what === GC.small()) { /* the same for the ground from the cache */
            target(it.mirror ? X.buf.mirror : X.g);
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(true);
            GC.draw(X.U, this.every || (this.every = new Uint8Array(256).fill(1)), 16, false, null);
          }
        }
        finally {
          if (gc !== null)
            GC.aside(gc);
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
      if (it.P)
        drew ? this.warm++ : it.v.fresh = true;
      gl.disable(gl.SCISSOR_TEST);
      Object.assign(X, keep);
      const ms = performance.now() - t0;
      this.showMs += ms;
      this.showMax = Math.max(this.showMax, ms);
      (this.shown || (this.shown = [])).push([typeof what === 'string' ? what : what._tag || 'unnamed', k, drew, +ms.toFixed(1)]);
    }
    if (it.now && !it.mirror && drew && k === 'passWorld' && X.P.planar && X.buf && X.buf.mirror && X.world) {
      it.mirror = true; /* next frame: into the mirror's picture */
      this.turn = false;
      return;
    }
    if (it.mirror || drew || k === 'passFalls' || (k === 'passWater' && !X.fin)) { /* drawn, or in none of the passes just now (nothing of it is in view) */
      this.todo.shift();
      this.turn = false; /* one a frame */
    }
  }
  /* may the copy of `have` be drawn where `want` is asked for? A light more or less, or a detail that comes a few frames late, yes; anything that changes what is written or bound, no */
  stands(have, want) {
    if (have === want)
      return true;
    const A = have.split(','), B = want.split(',');
    for (const f of A)
      if (f && !B.includes(f) && f !== 'NOLAMP' && f !== 'NOSPOT')
        return false;
    for (const f of B)
      if (f && !A.includes(f) && f !== 'NOLAMP' && f !== 'NOSPOT' && f !== 'LMAP' && f !== 'PRINTS')
        return false;
    return true;
  }
  /* geUse asks: keep the copy in use for now? (v: the wanted one, if it is built) */
  hold(P, K, v) {
    if (!this.live || P.vf === undefined || !P.p || !this.stands(P.vf, K))
      return false;
    if (!v)
      return this.want(P, K);
    if (!v.fresh)
      return false;
    if (this.freshN === this.R.core.frameN)
      return true; /* one first drawing a frame */
    this.freshN = this.R.core.frameN;
    v.fresh = false;
    this.eased++;
    return false;
  }
  /* ask for a copy to be built aside, before the others; false when that has failed */
  want(P, K) {
    if (this.live === false || (P._bad && P._bad.has(K)))
      return false;
    if (this.fly.some(f => f.P === P && f.K === K))
      return true;
    const i = this.q.findIndex(j => j.P === P && j.K === K);
    if (i !== 0) {
      if (i > 0)
        this.q.splice(i, 1);
      this.q.unshift({ P, K, now: true });
    }
    return true;
  }
  /* the flag sets one switch away from now (GBUF only where the deferred layers could come on) */
  near() {
    const cur = new Set(GE_VF.split(',').filter(Boolean)), out = [cur]; /* v215: first the flags of now, for what has not been drawn with them yet (the full ground shader seen from high up) */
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
    const s = new Set(cur); /* a lamp comes with its baked light, or goes with it */
    if (s.has('NOLAMP') !== s.has('LMAP')) {
      for (const f of ['NOLAMP', 'LMAP'])
        s.has(f) ? s.delete(f) : s.add(f);
      out.splice(3, 0, s);
    }
    return out;
  }
  frame(G, P, dt) {
    this.live = P.prewarm !== false && typeof GE_VF !== 'undefined';
    if (!this.live)
      return;
    if (this.ext === undefined)
      this.ext = gl.getExtension('KHR_parallel_shader_compile') || null;
    this.pump(true); /* what a frame is waiting for goes on, whatever else is held back */
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    } /* not in the first seconds: the world is still being built */
    if (GE_VF !== this.vf && this.vf !== null && this.held !== GE_VF) {
      this.held = GE_VF;
      this.wait = 2;
      return;
    }
    if (this.show === 1 && !this.todo.length) {
      this.show = this.after ?? 2;
      this.after = undefined;
    }
    /* v215: what this view needs comes first, one after another; of the rest, one that took long is followed by a pause (twice as long, 1.5 s at most) */
    const now = performance.now(), took = now - (this.lastF ?? now);
    this.lastF = now;
    if (this.drew2 > 0) {
      this.drew2--;
      if (took > 60 && took > 2.5 * (this.usual || took))
        this.nextAt = now + Math.min(1500, took * 2);
    }
    else if (took > 0)
      this.usual = this.usual ? this.usual * .9 + Math.min(took, this.usual * 2) * .1 : took;
    this.turn = now >= (this.nextAt ?? 0);
    if (this.show === 0 && P.spacePreload !== false && this.vf === GE_VF && !this.q.length && !this.fly.length && this.np === this.progs.length && Predator.lastX && Predator.lastX.PN && Predator.lastX.csR && Predator.lastX.fin) {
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
    this.pump(false);
    /* stage two: the copies made for this place, drawn once ahead */
    const rest = Predator.lastX ? this.still(Predator.lastX) : false;
    if (this.show !== 1 && rest && !this.q.length && !this.fly.length && P.warmDraw !== false && !(this.R.memory && this.R.memory.tight()) && Predator.lastX && Predator.lastX.fin) {
      const L = [];
      const sets = this.near(), eye = Predator.lastX.eye;
      for (const s of sets)
        for (const P0 of this.progs) {
          if (!P0._src || !P0._fl)
            continue;
          const K = [...s].filter(f => P0._fl.has(f)).sort().join(','), v = P0.cache[K];
          /* the full ground shader is by far the largest: not the copies that do not come up (from space the baked map draws the ground; lamp light comes with its lamps) */
          if (P0 === this.R.core.programs.terrain && s.has('NOCLOUDSH') && Predator.lastX.alt > 2500)
            continue; /* in space, with the planet's own clouds: the full ground is not drawn there */
          if (P0 === this.R.core.programs.terrain && s !== sets[0] && (s.has('NOCLOUDSH') !== sets[0].has('NOCLOUDSH') || (s.has('LMAP') && s.has('NOLAMP'))))
            continue;
          if (v && (v.fresh || (P0 === this.R.core.programs.terrain && !v.full)) && !(v.tried && Math.hypot(v.tried[0] - eye[0], v.tried[1] - eye[1], v.tried[2] - eye[2]) < 60) && P0.vf !== undefined && !s.has('GBUF')) {
            v.tried = [eye[0], eye[1], eye[2]]; /* not in view here: once more at the next rest somewhere else */
            L.push({ P: P0, vf: [...s].join(','), v, now: s === sets[0] }); /* now: the flags of this moment; only these also for the mirror and without depth writing (each is a copy in the driver's memory) */
          }
        }
      if (L.length) { /* v215: what a walk or a flight near the ground can ask for first (lamps, footprints), the dearest shader first; what only space needs last */
        const late = j => j.vf.includes('NOCLOUDSH') === GE_VF.includes('NOCLOUDSH') ? 0 : 1;
        L.sort((a, b) => (b.now ? 1 : 0) - (a.now ? 1 : 0) || late(a) - late(b) || b.P._src[0].length - a.P._src[0].length);
        this.after = this.show;
        this.show = 1;
        this.todo = L;
        this.first = performance.now();
      }
    }
  }
  /* finish what the driver has done, start up to two more */
  pump(urgent) {
    if (urgent) /* once a frame */
      for (let i = this.fly.length - 1; i >= 0; i--) {
        const f = this.fly[i];
        f.age++;
        if (this.ext ? !gl.getProgramParameter(f.p, this.ext.COMPLETION_STATUS_KHR) : f.age <= 2)
          continue;
        this.fly.splice(i, 1);
        this.finish(f);
      }
    for (let n = 0; n < 2 && this.q.length && this.fly.length < 8; n++) {
      if (urgent && !this.q[0].now)
        break;
      const j = this.q.shift();
      if (j.P.cache && j.P.cache[j.K])
        continue;
      this.begin(j);
    }
  }
  begin(j) {
    const half = j.K.endsWith('|HALF'), d = j.K.replace('|HALF', '').split(',').filter(Boolean).map(f => '#define GE_' + f + '\n').join(''), ins = s => /^#version[^\n]*\n/.test(s) ? s.replace(/^(#version[^\n]*\n)/, '$1' + d) : s;
    const mk = (t, src) => {
      const s = gl.createShader(t);
      gl.shaderSource(s, ins(src));
      gl.compileShader(s);
      return s;
    };
    const vs = mk(gl.VERTEX_SHADER, j.P._src[1]), fs = mk(gl.FRAGMENT_SHADER, half ? geHalfSrc(j.P._src[0]) : j.P._src[0]), p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aData');
    gl.linkProgram(p);
    this.fly.push({ ...j, p, vs, fs, age: 0, t0: performance.now() });
  }
  finish(f) {
    const ok = gl.getProgramParameter(f.p, gl.LINK_STATUS) && geTexCount(f.p) <= (gl.texLimit || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS));
    gl.deleteShader(f.vs);
    gl.deleteShader(f.fs);
    if (!ok || (f.P.cache && f.P.cache[f.K])) {
      if (!ok) {
        this.failed++;
        (f.P._bad || (f.P._bad = new Set())).add(f.K); /* geVariant makes one that fits, if it is ever needed */
      }
      gl.deleteProgram(f.p);
      return;
    }
    const u = {}, n = gl.getProgramParameter(f.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const inf = gl.getActiveUniform(f.p, i);
      u[inf.name.replace('[0]', '')] = gl.getUniformLocation(f.p, inf.name);
    }
    f.P.cache[f.K] = { p: f.p, u, fresh: true };
    this.done++;
  }
  report() {
    return { programs: this.progs.length, queued: this.q.length, inFlight: this.fly.length, done: this.done, drawnAhead: this.warm, eased: this.eased, failed: this.failed, parallel: !!this.ext, rehearsed: this.show === 2, rehearsalMs: +this.showMs.toFixed(1), rehearsalWorstFrameMs: +this.showMax.toFixed(1), flags: GE_VF };
  }
}
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { warmMoving: { v: false, label: 'Get shader copies ready also in the middle of a flight (stops the picture for a moment; off = only while the camera rests)' },
  warmDraw: { v: true, label: 'Draw likely shader copies once ahead while the camera rests, so nothing stops in flight' }, spacePreload: { v: true, label: 'Get the view from space ready after loading, so the first trip up does not stutter' } });
