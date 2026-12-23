/* =====================================================================
   Predator Engine · core · interfaces, the reach check, dispose and live reload (core/pe_iface.js). v183.
   A system talks to the rest through a stated interface, so it can be lifted into another project, built and tested alone, and swapped while the scene runs.
   provides   its key in R and its methods; small read-only views of state it owns that others need often: Predator.iface(key,{...}) puts them on the system
        (R.terrain.heightAt(x,z), R.terrain.size, R.terrain.heights, R.water.seaBase); the core's clock is R.core.time and R.core.frameN
   needs      static needs=[...]; Predator.wire stops the load when one is missing
   frame      what a pass needs from the frame (camera, sun, matrices, buffers, shadow map, culling results) comes in the frame context X; Predator.frame() is the
        last frame's X between frames; Predator.frameDoc says what each field is and who puts it there (engine/core/INTERFACES.md has the table)
   What is still reached past the interfaces is listed by tools/pe_interfaces.cjs (static scan, engine/core/INTERFACES.md) and, while the scene runs, by the reach
   check: put ?pecheck before the # in the address (split/index.html?pecheck#game_engine) or set localStorage.peCheck='1'; each system's init is then handed a recording R whose engine is a
   proxy, and the command `interfaces` (GE.interfaces()) lists, per system, the R keys it used that it did not declare and the engine names it touched,
   with who owns each. Off (the default) nothing is wrapped: R and the engine object are the real ones.
   Registrations are owned: while a system's init runs (and while its file is evaluated again by reload) the steps, jobs, passes, busy and fresh hooks,
   pauses, shared uniforms, shader flags, commands, event subscriptions and object-flag kinds it signs in are noted against it. dispose() (the default on
   every system) takes them all out again, plus anything signed in under its name, then calls the system's own disposeGL() (its meshes and textures) and
   deletes the shader programs it names in static programs=[...] (keys of the engine's program cache), so they are compiled again from the new text;
   last, everything else it made on the GPU is freed (core/pe_gl_own.js: each GL object is noted against the system that made it).
   Live reload: `reload <system>` (GE.reload(name)) fetches the system's source files again (its file field, from engine/ next to the page: the split build
   serves them from the same folder; the dev server, tools/ge_server.cjs, and python's http.server from the build folder both do), compiles them first
   (a syntax error changes nothing), disposes the old instance, runs the file again in its own scope (its constants and class are new; the page's are left),
   makes the new instance, keeps the old object (so the global, R.<key> and every forwarder keep pointing at it) and gives it the new class, copies the fields
   in static persist=[...], and runs init with the same R. Steps and passes go back to their old places in the frame. Settings are in the settings state
   and are kept as they are. A top-level let in the file (page state such as PE_DEBUG) stays the page's one variable. Limits: code in other files that copied one
   of the file's constants or functions keeps the old one; a constructor that hooks the outside world with its own `this` (wrapping gl, as the texture
   manager does) is not supported; Systems made of parts
   reload through core/pe_reload_parts.js.
   ===================================================================== */
PECore.prototype.iface = function (key, def) {
  (this.ifaces || (this.ifaces = [])).push({ key, def });
  return def;
};
PECore.prototype.frame = function () {
  return this.lastX || null;
};
/* the core's own interface: the clock */
Object.defineProperties(PECore.prototype, { time: { get() {
      return this.R.engine.time;
    }, configurable: true }, frameN: { get() {
      return this.R.engine.frameN;
    }, configurable: true } });
/* the frame context X: each field, what it is, and the pass that puts it there (core.frame unless said) */
PECore.prototype.frameDoc = {
  out: 'the target to draw the finished frame into {w,h,fb}', P: 'the settings for this frame (switched-off systems and the play view applied)', t: 'the page clock (s)', P0: 'the settings as the page gave them',
  N: 'height-map cells per side (GE_N)', D: 'degrees to radians', w: 'render width (px, after dynamic resolution)', h: 'render height (px)', RF: 'the reflection helpers (FXR.refl)',
  sunUp: 'the sun is above the horizon', L: 'the light direction (sun, or moon at night)', sunC: 'sun colour', skyT: 'sky colour at the top', skyH: 'sky colour at the horizon', gnd: 'ground bounce colour', cloud: 'cloud colour',
  ambS: 'sky ambient', ambG: 'ground ambient', fogC: 'fog colour', eye: 'camera position (map coordinates)', fov: 'field of view (rad)', aspect: 'width / height', zoom: '1 / tan(fov/2)',
  PN: 'the camera on the planet (null when the world is flat)', V: 'view matrix', cam: 'camera basis {ro,f,r,u}', alt: 'height above the planet', Rp: 'planet radius', volK: 'volumetric clouds share (1 low, 0 in space)',
  atmK: 'atmosphere share', geoOn: 'the island geometry is drawn', geoK: '1 geometry, .5 geometry over its painted copy, 0 painted only', agl0: 'camera height above the ground', Pm: 'projection (jittered by TAA)', VP: 'view-projection',
  F: 'the director\'s frame budget: what to draw at what detail this frame, the culling counters (draws)',
  SM: 'shadow maps: the cascades and their matrices (lighting)', skyMode: '0 cloud engine, 1 skybox (sky)', csR: 'the cloud engine\'s result (sky)', HW2: 'heights for the sky pass (sky)', ck: 'cloud cover (sky)', cwind: 'cloud wind (sky)', wk: 'wind (sky)',
  NC: 'plant culling: the visible cells this frame (vegetation)', csm: 'cascade matrices for the plant shadows (vegetation)', stride: 'plant instance stride (vegetation)', view: 'the map view in use (vegetation)',
  usePl: 'the planar reflection is used this frame (water)', LV: 'live water on (renderer)', BL: 'the blend state (renderer)', UW: 'the camera is under water (renderer)', U: 'the shared uniform block every scene shader reads (renderer, from Predator.uniforms)',
  buf: 'the frame\'s shared buffers {scene (colour, depth, deferred layers), sky (the sky/cloud target), fin (the final target), mirror (the planar reflection), atlas (the shadow atlas: sun cascades and the spot tile), env (the sky cube)} (core.frame, after sizing)',
  ents: 'the entity lists {visible, near, updates} (entities.manager, the entity culling pass)', SU: 'the spot light\'s uniforms (lighting)',
  world: 'the solid world pass list (renderer)', g: 'the scene buffer: colour, depth and the deferred layers (planet may put the planet\'s own)', scT: 'the planet\'s scattering texture (planet)'
};
/* ---------- wire: interfaces on, registrations tracked, the reach check (called by Predator.wire before any init) ---------- */
PECore.prototype.wireHook = function (R) {
  const C = this;
  for (const { key, def } of this.ifaces || []) {
    const T = R[key];
    if (!T)
      throw new Error('interface for ' + key + ': no system with that key');
    for (const n of Object.getOwnPropertyNames(def)) {
      if (n in T)
        throw new Error('interface ' + key + '.' + n + ' clashes with a name the system has');
      const d = Object.getOwnPropertyDescriptor(def, n);
      d.enumerable = false;
      d.configurable = true;
      Object.defineProperty(T, n, d);
      (T.provides || (T.provides = [])).push(n);
    }
  }
  /* registrations noted against the system whose init (or reload) is running */
  const note = (kind, e, undo) => {
    const o = C.owner;
    if (o)
      (o._regs || (o._regs = [])).push({ kind, e, undo });
    return e;
  };
  if (!this._tracked) {
    this._tracked = true;
    for (const [m, list] of [['step', 'steps'], ['job', 'jobs'], ['pass', 'passes']]) {
      const f = this[m];
      this[m] = function (...a) {
        const e = f.apply(this, a);
        return note(list, e);
      };
    }
    for (const [m, list] of [['busyIf', 'busyFns'], ['freshIf', 'freshFns']]) {
      const f = this[m];
      this[m] = function (...a) {
        f.apply(this, a);
        note(list, this[list][this[list].length - 1]);
      };
    }
    const fu = this.uniforms;
    this.uniforms = function (...a) {
      const r = fu.apply(this, a);
      note('uni', this.uni.find(u => u.fn === r));
      return r;
    };
    const ff = this.flag;
    this.flag = function (...a) {
      const r = ff.apply(this, a);
      note('flagFns', this.flagFns[this.flagFns.length - 1]);
      return r;
    };
    const fp = this.pauseIf;
    this.pauseIf = function (sys, fn) {
      fp.call(this, sys, fn);
      note('pause', sys, () => {
        if (this.pauses[sys] === fn)
          delete this.pauses[sys];
      });
    };
    const fx = this.expose;
    this.expose = function (host, sys, fields = {}, methods = {}) {
      const ow = this.exposedBy || (this.exposedBy = {});
      for (const k of Object.keys(fields).concat(Object.keys(methods)))
        ow[k] = sys && sys.name;
      return fx.call(this, host, sys, fields, methods);
    };
    if (R.commands) {
      const on = R.commands.on;
      R.commands.on = function (name, fn, help) {
        const off = on.call(this, name, fn, help);
        note('cmd', name, () => {
          const c = this.cmds.get(name);
          if (c && c.fn === fn)
            this.cmds.delete(name);
        });
        return off;
      };
    }
    if (R.events) {
      const on = R.events.on;
      R.events.on = function (name, fn) {
        const off = on.call(this, name, fn);
        note('event', name, off);
        return off;
      };
    }
    if (typeof ObjFlags !== 'undefined' && ObjFlags.kind) {
      const k0 = ObjFlags.kind;
      ObjFlags.kind = function (name, def) {
        const r = k0.call(this, name, def);
        const rec = this.kinds && this.kinds.get && this.kinds.get(name);
        note('objflags', name, () => {
          if (this.kinds.get(name) === rec)
            this.kinds.delete(name);
        });
        return r;
      };
    }
  }
  this.check = PE_CHECK;
  this.reach = {};
  if (R.commands) {
    R.commands.on('glowners', () => C.glOwned(), 'glowners: GL objects alive by the system that made them (dispose and reload free a system\'s own)');
    R.commands.on('interfaces', w => C.interfaces(w), 'interfaces [system]: each system\'s needs, interface and (with ?pecheck) what it touched past them while running');
    R.commands.on('reload', n => C.reload(n), 'reload system: fetch the system\'s source again and swap it in while the scene runs (its settings and kept state stay)');
  }
  if (typeof GE !== 'undefined') {
    GE.glOwners = () => C.glOwned();
    GE.interfaces = w => C.interfaces(w);
    GE.reload = n => C.reload(n);
  }
};
const PE_CHECK = (() => {
  try {
    return /[?&#]pecheck\b/.test(location.href) || localStorage.getItem('peCheck') === '1';
  }
  catch (e) {
    return false;
  }
})();
/* the R one system's init is handed: the real one, or (reach check on) a recording copy */
PECore.prototype.rFor = function (s, R) {
  if (!this.check)
    return R;
  const me = s.name, rec = this.reach[me] || (this.reach[me] = { eng: {}, r: {} }), bound = new WeakMap(), eng = R.engine;
  const ep = new Proxy(eng, { get(t, k) {
      const v = t[k];
      if (typeof k === 'string')
        rec.eng[k] = (rec.eng[k] || 0) + 1;
      if (typeof v === 'function') {
        let b = bound.get(v);
        if (!b) {
          b = v.bind(t);
          bound.set(v, b);
        }
        return b;
      }
      return v;
    },
    set(t, k, v) {
      if (typeof k === 'string')
        rec.eng[k + ' (write)'] = (rec.eng[k + ' (write)'] || 0) + 1;
      t[k] = v;
      return true;
    } });
  return new Proxy(R, { get(t, k) {
      if (k === 'engine')
        return ep;
      if (typeof k === 'string')
        rec.r[k] = (rec.r[k] || 0) + 1;
      return t[k];
    } });
};
/* what each system states and (check on) what it touched */
PECore.prototype.interfaces = function (only) {
  const out = [], ow = this.exposedBy || {};
  for (const s of this.made || []) {
    if (only && s.name !== only && s.constructor.key !== only)
      continue;
    const key = s.constructor.key || s.name, rec = this.reach[s.name], needs = s.constructor.needs || [];
    const e = { system: s.name, key, needs, provides: { methods: Object.getOwnPropertyNames(Object.getPrototypeOf(s)).filter(n => n !== 'constructor' && n[0] !== '_'), iface: s.provides || [] } };
    if (rec) {
      e.undeclared = Object.keys(rec.r).filter(k => !needs.includes(k) && !['core', 'engine', 'gl', key].includes(k) && this.R[k] && this.R[k] !== s);
      const r = {};
      for (const [k, n] of Object.entries(rec.eng)) {
        const b = k.replace(/ \(write\)$/, '');
        const o = ow[b] || 'engine';
        if (o === s.name)
          continue;
        (r[o] || (r[o] = {}))[k] = n;
      }
      e.reaches = r;
      e.reachCount = Object.values(r).reduce((a, o) => a + Object.values(o).reduce((x, y) => x + y, 0), 0);
    }
    out.push(e);
  }
  return { check: !!this.check, how: this.check ? 'recorded while running' : 'add ?pecheck to the address to record what each system touches; engine/core/INTERFACES.md has the static list', systems: out };
};
/* ---------- dispose: everything a system signed in, out again ---------- */
PECore.prototype.unregister = function (s) {
  const gone = { steps: [], jobs: [], passes: [] }, rm = (list, e) => {
    const L = this[list];
    if (!L)
      return;
    const i = L.indexOf(e);
    if (i >= 0) {
      if (gone[list])
        gone[list].push({ e, i, at: e.at });
      L.splice(i, 1);
    }
  };
  for (const r of s._regs || []) {
    if (r.undo)
      r.undo();
    else if (r.kind === 'uni') {
      const i = this.uni.indexOf(r.e);
      if (i >= 0)
        this.uni.splice(i, 1);
    }
    else
      rm(r.kind, r.e);
  }
  for (const list of ['steps', 'jobs', 'passes', 'busyFns', 'freshFns', 'flagFns', 'uni'])
    if (this[list])
      for (const e of this[list].slice())
        if (e.sys === s)
          rm(list, e);
  if (this.pauses)
    delete this.pauses[s.name];
  s._regs = [];
  s.steps = [];
  s.jobs = [];
  s.passes = [];
  return gone;
};
PESystem.prototype.dispose = function (keep) {
  const gone = Predator.unregister(this);
  if (typeof this.disposeGL === 'function')
    try {
      this.disposeGL();
    }
    catch (e) {
      console.warn('disposeGL', this.name, e);
    }
  const G = typeof GameEngine !== 'undefined' ? GameEngine : null;
  for (const k of this.constructor.programs || []) {
    const p = G && G.p && G.p[k];
    if (!p)
      continue;
    const done = new Set();
    for (const c of [p, ...Object.values(p.cache || {})])
      if (c && c.p && !done.has(c.p)) {
        done.add(c.p);
        gl.deleteProgram(c.p);
      }
    delete G.p[k];
  }
  gone.gl = Predator.glFree ? Predator.glFree(this, keep) : null; /* everything it made on the GPU (core/pe_gl_own.js) */
  return gone;
};
/* ---------- live reload ---------- */
PECore.prototype.srcBase = function () {
  if (this._srcBase)
    return this._srcBase;
  try {
    return /\/split\/[^/]*$/.test(location.pathname) ? '../engine/' : 'engine/';
  }
  catch (e) {
    return 'engine/';
  }
}; /* the published site keeps the sources under src/engine/: found on the first reload */
PECore.prototype.find = function (n) {
  for (const s of this.made || [])
    if (s.name === n || s.constructor.key === n || s.constructor.name === n)
      return s;
  if (typeof window !== 'undefined' && window[n] instanceof PESystem)
    return window[n];
  try {
    const g = (0, eval)(n);
    if (g instanceof PESystem)
      return g;
  }
  catch (e) { }
  return null;
};
PECore.prototype.reload = async function (name) {
  const s = this.find(name);
  if (!s)
    return { error: 'no system "' + name + '"' };
  const Old = s.constructor, cls = Old.name;
  if (Old === PESystem || !/^class /.test(Function.prototype.toString.call(Old)) || (this.parts && this.parts[s.name]))
    return { error: s.name + ' is made of parts (old form): reload works on system classes' };
  const files = String(s.file || '').split(/\s*,\s*/).filter(Boolean).map(f => f.replace(/^engine\//, ''));
  if (!files.length)
    return { error: s.name + ' names no file' };
  const t0 = performance.now();
  let src = '';
  /* the file field names the files from the engine folder (rocks/ge_rocks.js) or only by name (pe_spatial.js): the manifest says where they are */
  if (!this.manifest)
    for (const base of [this.srcBase(), 'src/engine/']) {
      try {
        const m = await fetch(base + 'manifest.json?r=' + Date.now(), { cache: 'no-store' });
        if (m.ok) {
          this.manifest = (await m.json()).map(e => e.file.replace(/^engine\//, ''));
          this._srcBase = base;
          break;
        }
      }
      catch (e) { }
    }
  for (let i = 0; i < files.length; i++) {
    const f = files[i], hit = this.manifest && (this.manifest.find(m => m === f) || this.manifest.find(m => m.endsWith('/' + f)));
    if (hit)
      files[i] = hit;
  }
  for (const f of files) {
    const r = await fetch(this.srcBase() + f + '?r=' + Date.now(), { cache: 'no-store' });
    if (!r.ok)
      return { error: 'fetch ' + f + ': ' + r.status };
    src += await r.text() + '\n';
  }
  /* a file's top-level let is page state (a switch, a counter): it stays the page's one variable, not a fresh copy inside the new code; consts, functions and
     classes are code and come from the new text */
  const shared = [];
  src = src.replace(/^let\s+([A-Za-z_$][\w$]*)\s*=/gm, (m, n) => {
    let g = false;
    try {
      g = (0, eval)('typeof ' + n) !== 'undefined';
    }
    catch (e) { }
    if (!g)
      return m;
    shared.push(n);
    return 'if(0) ' + n + '=';
  });
  let run;
  try {
    run = new Function(src + '\n;return typeof ' + cls + '!=="undefined"?' + cls + ':undefined;');
  }
  catch (e) {
    return { error: 'compile: ' + e.message, changed: false };
  } /* compiled before anything is touched */
  const keep = {};
  for (const k of Old.persist || [])
    keep[k] = s[k];
  const before = { steps: this.steps.filter(e => e.sys === s).length, passes: this.passes.filter(e => e.sys === s).length };
  const open = this.reloadStart ? this.reloadStart() : null;
  const gone = s.dispose(this.glHeld ? this.glHeld(s, keep) : null); /* what the engine or another system still uses stays */
  this.owner = s;
  let Cls, err = null;
  try {
    Cls = run();
    if (typeof Cls !== 'function')
      throw new Error('the file did not define ' + cls);
    const fresh = new Cls();
    for (const k of Object.keys(s).concat(s._glw || []))
      delete s[k];
    Object.assign(s, fresh);
    s.R = this.R;
    Object.setPrototypeOf(s, Cls.prototype);
    for (const k of Cls.persist || Old.persist || [])
      if (k in keep)
        s[k] = keep[k];
    if (this.publishOn)
      this.publishOn(s, s.constructor.key || s.name);
    for (const f of this.ifaces || [])
      if (f.key === Cls.key)
        for (const n of Object.getOwnPropertyNames(f.def))
          Object.defineProperty(s, n, { ...Object.getOwnPropertyDescriptor(f.def, n), enumerable: false, configurable: true });
    if (this.glWatch)
      this.glWatch(s);
    if (s.init)
      s.init(this.rFor(s, this.R));
  }
  catch (e) {
    err = e;
  }
  finally {
    this.owner = null;
  }
  /* steps, passes and hooks back in their old places in the frame (core/pe_reload_parts.js) */
  if (open)
    this.reloadClose(s, open);
  const after = { steps: this.steps.filter(e => e.sys === s).length, passes: this.passes.filter(e => e.sys === s).length };
  if (typeof GameEngine !== 'undefined' && GameEngine.events)
    GameEngine.events.emit('system.reloaded', { name: s.name, ok: !err });
  return err ? { error: 'reload ' + s.name + ': ' + (err && err.message || err), files } : { reloaded: s.name, files, bytes: src.length, shared, ms: Math.round(performance.now() - t0), kept: Object.keys(keep), freed: gone.gl, before, after };
};
