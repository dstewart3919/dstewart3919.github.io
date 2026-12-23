/* =====================================================================
   Predator Engine · core: systems, the step list, the job list and the pass list.
   The engine is a small core plus systems. A system does one job. It signs in here with its name, the settings groups it owns and the tier settings it reads,
   and hands the core the update steps it runs each frame, the background jobs it has and the render passes it draws. The core runs them:
   update   every step, in order (input, simulation, world upkeep, effects, player, GUI, events), then at most one background job
   render   every pass, in order, sharing one frame context X (camera, sun, matrices, culling results, the uniform block)
   Nothing else calls a step or a pass, so the order of a frame is written in one place and a system can be read, timed, switched or moved on its own.
   Predator.system('water',{label,groups,tier,file})   sign a system in (or get it back, adding to what it declared)
   Predator.step('water','simulate',fn,40)             an update step fn(dt,t,P), run with `this` = the engine; the number is its place in the frame
   Predator.job('materials','ground textures',fn,10)   a background job fn(P): the first one that returns true is the frame's one job
   Predator.pass({fn,sys,label,reads,makes,at})        a render pass: the engine method fn(X), what it reads from X and what it puts there
   Predator.busyIf('water',fn)                         fn(P) names what the system is still building (or returns nothing): Predator.busy() is the whole list
   Predator.freshIf('lighting',fn)                     fn() forgets the system's frame-to-frame memory (history buffers, cached bands), for a repeatable shot
   Predator.keep('core',['time','frameN'])             engine fields saved before a repeatable shot and put back after it
   Predator.expose(engine,system,{old:'new'},{...})    old engine names kept working for a system that has moved its state into its own class
   Predator.part('water',{fields,methods})           one file's share of a system spread over several files (made by partClass in main.js)
   Predator.uniforms('lights',2,X=>({...}))             the system's share of the shared uniform block U, built in passSetup at stage 1, 2 or 3 (its old place in U)
   Predator.flag('lights',(U,X)=>'NOLAMP'|'')          a shader feature flag the system turns on for the frame (GE_VF: its code is compiled out or in)
   Predator.uniformReport()                            which system gives which shared uniforms (GE.uniforms())
   Predator.report(P)                                  every system with its steps, jobs, passes, and (debug on) the time its steps and jobs took last frame
   State: systems written since v90 keep their own (PESystem subclasses). The older ones still keep theirs on the one engine object; engine/SYSTEMS.md
   (tools/ge_owners.cjs) lists what each owns and who else reaches into it, and each release moves one system's state behind its own class.
   ===================================================================== */
const PE_VERSION = '179'; /* stamped by tools/release.py */
class PESystem {
  constructor(name, def = {}) {
    this.name = name;
    this.label = name;
    this.groups = [];
    this.tier = [];
    this.file = '';
    this.steps = [];
    this.jobs = [];
    this.passes = [];
    this.ms = 0;
    this.msPass = 0;
    this.declare(def);
  }
  declare(def) {
    if (def.label)
      this.label = def.label;
    if (def.file)
      this.file = def.file;
    if (def.groups)
      this.groups = [...new Set([...this.groups, ...def.groups])];
    if (def.tier)
      this.tier = [...new Set([...this.tier, ...def.tier])];
    if (def.isOn)
      this.isOn = def.isOn;
    return this;
  }
  isOn(P) {
    return true;
  } /* whether the system has anything switched on (for the report; a system's passes still decide for themselves what to draw) */
}
class PECore {
  constructor() {
    this.systems = new Map();
    this.steps = [];
    this.jobs = [];
    this.passes = [];
    this.busyFns = [];
    this.freshFns = [];
    this.kept = [];
    this.lastJob = null;
    this.jobMs = 0;
  }
  system(name, def) {
    let s = this.systems.get(name);
    if (!s) {
      s = def instanceof PESystem ? def : new PESystem(name, def || {});
      this.systems.set(name, s);
    }
    else if (def && !(def instanceof PESystem))
      s.declare(def);
    return s;
  }
  _add(list, e) {
    list.push(e);
    list.sort((a, b) => a.at - b.at);
    return e;
  }
  /* shared uniforms: each system hands over its own part of the block every pass reads; the renderer only merges them (stage = place in the block, later wins) */
  uniforms(sys, stage, fn) {
    const u = (this.uni || (this.uni = []));
    u.push({ sys: this.system(sys), stage, fn, ks: new Set() });
    u.sort((a, b) => a.stage - b.stage);
    return fn;
  }
  shared(host, X, stage) {
    const out = {};
    if (this.uni)
      for (const u of this.uni) {
        if (u.stage !== stage)
          continue;
        const r = u.fn.call(host, X);
        if (r) {
          Object.assign(out, r);
          for (const k in r)
            u.ks.add(k);
        }
      }
    return out;
  }
  flag(sys, fn) {
    (this.flagFns || (this.flagFns = [])).push({ sys: this.system(sys), fn });
    return fn;
  }
  flags(host, U, X) {
    const o = [];
    if (this.flagFns)
      for (const f of this.flagFns) {
        const v = f.fn.call(host, U, X);
        if (v)
          o.push(v);
      }
    return o;
  }
  uniformReport() {
    return { uniforms: (this.uni || []).map(u => ({ system: u.sys.name, stage: u.stage, uniforms: [...u.ks] })), flags: (this.flagFns || []).map(f => f.sys.name) };
  }
  step(sys, name, fn, at) {
    const s = this.system(sys);
    s.steps.push(name);
    return this._add(this.steps, { sys: s, name, fn, at: at ?? (this.steps.length + 1) * 10 });
  }
  job(sys, name, fn, at) {
    const s = this.system(sys);
    s.jobs.push(name);
    return this._add(this.jobs, { sys: s, name, fn, at: at ?? (this.jobs.length + 1) * 10 });
  }
  pass(def) {
    const s = this.system(def.sys);
    s.passes.push(def.label || def.fn);
    return this._add(this.passes, { ...def, sys: s, at: def.at ?? (this.passes.length + 1) * 10 });
  }
  /* one update: every step in order. Timed per system only while the debug switch is on. */
  /* v140: a system's update steps are skipped while fn(P) says it is switched off (the debug boxes) */
  pauseIf(sys, fn) {
    (this.pauses || (this.pauses = {}))[sys] = fn;
  }
  paused(e, P) {
    const f = this.pauses && this.pauses[e.sys.name];
    return !!(f && f(P));
  }
  update(host, dt, t, P) {
    if (typeof PE_DEBUG !== 'undefined' && PE_DEBUG) {
      for (const s of this.systems.values())
        s.ms = 0;
      for (const e of this.steps) {
        if (this.paused(e, P))
          continue;
        this.jobMs = 0;
        const t0 = performance.now();
        e.fn.call(host, dt, t, P);
        e.sys.ms += performance.now() - t0 - this.jobMs;
      }
    }
    else
      for (const e of this.steps) {
        if (!this.paused(e, P))
          e.fn.call(host, dt, t, P);
      }
  }
  /* at most one background job a frame: the first whose fn does some work. Its time goes to its own system, not to the core. */
  runJob(host, P) {
    const dbg = typeof PE_DEBUG !== 'undefined' && PE_DEBUG;
    for (const j of this.jobs) {
      const t0 = dbg ? performance.now() : 0, did = j.fn.call(host, P);
      if (dbg) {
        const d = performance.now() - t0;
        j.sys.ms += d;
        this.jobMs += d;
      }
      if (did)
        return this.lastJob = j;
    }
    return this.lastJob = null;
  }
  busyIf(sys, fn) {
    this.busyFns.push({ sys: this.system(sys), fn });
  }
  freshIf(sys, fn) {
    this.freshFns.push({ sys: this.system(sys), fn });
  }
  keep(sys, names) {
    this.system(sys);
    this.kept.push(...names);
  }
  busy(host, P) {
    const why = [];
    for (const b of this.busyFns) {
      const w = b.fn.call(host, P);
      if (w)
        why.push(w);
    }
    return why;
  }
  fresh(host) {
    for (const f of this.freshFns)
      f.fn.call(host);
  }
  /* The standard form (engine/README.md): engine/main.js makes every system in one list with make(), then wire() hands each one R (every system by its key, the
     scheduler, the old engine object, gl) in init(R). A system reaches the others only through R, so what it depends on is written in one place. */
  /* a system spread over several files: each file adds its part, Predator.part('water',{fields:[...],methods:{...}}). make() puts the methods on the system;
     wire() keeps the engine's old names working for them and for the fields (read and written through to the system). The fields start undefined, as before. */
  part(sys, def) {
    const P = this.parts || (this.parts = {});
    (P[sys] || (P[sys] = [])).push(def);
    this.forward(sys, Object.fromEntries(Object.keys(def.methods).map(m => [m, m])));
  }
  /* the class for a system made only of parts */
  partClass(name, key, uses = []) {
    return class extends PESystem {
      static key = key;
      static needs = [];
      static uses = uses; /* the systems its parts reach through R */
      constructor() {
        super(name, {});
      }
    };
  }
  make(Cls) {
    const s = new Cls(), old = this.systems.get(s.name);
    for (const d of (this.parts && this.parts[s.name]) || [])
      for (const [k, f] of Object.entries(d.methods))
        s[k] = f;
    if (old && old !== s) { /* steps or passes were signed in under this name before the system itself was made: they are its own */
      s.steps.push(...old.steps);
      s.jobs.push(...old.jobs);
      s.passes.push(...old.passes);
      s.groups = [...new Set([...s.groups, ...old.groups])];
      if (s.label === s.name && old.label)
        s.label = old.label;
      if (!s.file && old.file)
        s.file = old.file;
      if (Object.prototype.hasOwnProperty.call(old, 'isOn') && s.isOn === PESystem.prototype.isOn)
        s.isOn = old.isOn;
      for (const L of [this.steps, this.jobs, this.passes, this.busyFns, this.freshFns])
        for (const e of L)
          if (e.sys === old)
            e.sys = s;
    }
    this.systems.set(s.name, s);
    (this.made || (this.made = [])).push(s);
    return s;
  }
  wire(engine) {
    const R = this.R = Object.assign(this.R || {}, { core: this, engine, gl: typeof gl !== 'undefined' ? gl : null }); /* R is there from the first make() (core/pe_publish.js) */
    for (const s of this.made || [])
      R[s.constructor.key || s.name] = s;
    for (const s of this.made || []) {
      const P = this.parts && this.parts[s.name];
      if (!P)
        continue;
      s.R = R;
      s.G = engine;
      for (const d of P)
        this.expose(engine, s, Object.fromEntries((d.fields || []).map(f => [f, f])), Object.fromEntries(Object.keys(d.methods).map(m => [m, m])));
    }
    if (this.wireHook)
      this.wireHook(R); /* v183: interfaces (Predator.iface), owned registrations, the reach check (core/pe_iface.js) */
    for (const s of this.made || []) {
      for (const n of s.constructor.needs || [])
        if (!R[n])
          throw new Error('system ' + s.name + ' needs ' + n + ', which engine/main.js has not made');
      this.owner = s;
      try {
        if (s.init)
          s.init(this.rFor ? this.rFor(s, R) : R);
      }
      finally {
        this.owner = null;
      }
    }
    return R;
  }
  /* a system that keeps its own state: the engine's old names for its fields and methods go on working, read and written through to the system */
  expose(host, sys, fields = {}, methods = {}) {
    for (const [old, now] of Object.entries(fields))
      Object.defineProperty(host, old, { get() {
          return sys[now];
        }, set(v) {
          sys[now] = v;
        }, configurable: true, enumerable: true });
    for (const [old, now] of Object.entries(methods))
      if (!Object.prototype.hasOwnProperty.call(host, old))
        host[old] = (...a) => sys[now](...a);
  } /* a forwarder (or a wrapper put round it at load) is already there: keep it */
  /* at load, for each method a system took over: the engine's old name forwards to the system once it is made. Code that keeps or wraps an engine method at load
     (const sct=G.scatter; G.scatter=function(P){ sct.call(this,P); ... }) keeps working; expose() then leaves that name alone. */
  forward(sys, methods) {
    const self = this;
    for (const [old, now] of Object.entries(methods))
      GameEngine[old] = function (...a) {
        const s = self.systems.get(sys);
        return s[now](...a);
      };
  }
  /* glCheck > 0 (the report asked): that many frames, note for each pass its draw calls, triangles and any GL error straight after it */
  /* v178: two engines, one world. In WebGPU mode (the tab Game Engine (WebGPU), PE_API 'gpu') the shared frameSetup runs (simulation, camera, light), the WebGPU
     engine (engine-gpu/) draws, and the shared frameEnd runs; until it is loaded and running, or where there is no WebGPU, the WebGL passes draw as usual. */
  renderGpu(host, X) {
    host.frameSetup(X);
    const E = typeof GpuEngine !== 'undefined' ? GpuEngine : null;
    if (!E) {
      if (typeof PE_loadGpu === 'function')
        PE_loadGpu();
    }
    else if (!E.ready && !E.opening && E.why === 'not started')
      E.start();
    if (E && E.draw(host, X)) {
      host.frameEnd(X);
      return;
    }
    if (E)
      E.show(false);
    for (const p of this.passes)
      if (p.fn !== 'frameSetup')
        host[p.fn](X);
  }
  render(host, X) {
    this.lastX = X;
    if (typeof PE_API !== 'undefined' && PE_API === 'gpu')
      return this.renderGpu(host, X);
    if (typeof GpuEngine !== 'undefined' && GpuEngine.cv && GpuEngine.cv.style.display !== 'none')
      GpuEngine.show(false);
    if (this.glCheck > 0) {
      this.glCheck--;
      const log = [];
      while (gl.getError())
        ;
      for (const p of this.passes) {
        const K = gl.__ge, c0 = K ? K.c : 0, t0 = K ? K.t : 0;
        host[p.fn](X);
        const K2 = gl.__ge, e = gl.getError();
        log.push({ name: p.label || p.fn, calls: Math.max(0, (K2 ? K2.c : 0) - c0), tris: Math.max(0, (K2 ? K2.t : 0) - t0), err: e, px: this.probe ? this.probe(host, X, p) : null });
      }
      this.passLog = log;
      return;
    }
    for (const p of this.passes)
      host[p.fn](X);
  }
  report(P) {
    const out = [];
    for (const s of this.systems.values())
      out.push({ system: s.name, label: s.label, file: s.file, on: !!s.isOn(P), ownState: s.constructor !== PESystem, settings: s.groups, tierSettings: s.tier, steps: s.steps, jobs: s.jobs, passes: s.passes, stepMs: +s.ms.toFixed(2) });
    return { systems: out, order: { update: this.steps.map(e => e.sys.name + ': ' + e.name), jobs: this.jobs.map(e => e.sys.name + ': ' + e.name), render: this.passes.map(p => p.sys.name + ': ' + (p.label || p.fn)) }, lastJob: this.lastJob ? this.lastJob.sys.name + ': ' + this.lastJob.name : null };
  }
}
const Predator = new PECore();
/* the systems that exist today, in the order of the design's system map; each file adds its steps, jobs and passes below its own code */
Predator.system('core', { label: 'Core: frame scheduler, clock, seeds', file: 'pe_core.js, ge_clock.js, ge_core.js', groups: ['Performance'] });
Predator.system('player', { label: 'Player and character controller', file: 'new_effects67.js', groups: ['Player & physics'], isOn: P => GE_CAM.indexOf(P.camMode) === 1 || GE_CAM.indexOf(P.camMode) === 2 });
Predator.system('camera', { label: 'Camera', file: 'ge_bookmarks.js, new_effects67.js', groups: ['Camera'] });
Predator.system('renderer', { label: 'Renderer', file: 'ge_render.js, ge_taa.js, ge_exposure.js', groups: ['Lens (engine)'] });
Predator.system('effects', { label: 'Effects and particles', file: 'ge_orbfx.js', groups: ['Effect object'], isOn: P => P.onEffect !== false && (typeof GE_ORBFX_OFF === 'undefined' || P.orbFx !== GE_ORBFX_OFF) });
Predator.system('terrain', { label: 'Terrain', file: 'ge_world.js', groups: ['Tool', 'World', 'Erosion & relief', 'Mapping rules', 'Climate'] });
Predator.system('water', { label: 'Terrain: water, ice and lava', file: 'ge_water.js, sea_state.js, sea_fft.js, ge_under.js', groups: ['Water'] });
Predator.system('physics', { label: 'Collision and physics', file: 'new_effects66.js, new_effects67.js', groups: ['Player & physics'] });
Predator.system('gui', { label: 'GUI', file: 'new_effects67.js' });
/* the engine's update is the core's step list; the frame's one background job runs between world upkeep and plant placing, where it always has */
GameEngine.update = function (dt, t, P) {
  Predator.update(this, dt, t, P);
};
Predator.step('core', 'one background job', function (dt, t, P) {
  Predator.runJob(this, P);
}, 70);
