/* =====================================================================
   Predator Engine · core · live reload for systems made of parts (core/pe_reload_parts.js). v192.  @after engine/core/pe_gl_own.js
   `reload water` (GE.reload('water')) works for the ten systems spread over several files (terrain, water, roads, physics, camera, player, effects, gui, frame,
   renderer) as it does for the ones that are a class:
   - every file of the system is fetched and compiled first; a syntax error or a missing file changes nothing;
   - its steps, passes, hooks and other registrations go out, the files run again, and the new ones go back to the old places in the frame (a class reload does
     the same); what another file signed in for the system stays;
   - the methods are swapped on the living system. Its state stays where it is (its fields, the world, its textures), so the scene goes on from the same frame;
   - passes the file gives the engine (Predator.define) go in under the hooks other systems have over them; a step or pass it signs in for another system takes
     the place of that system's old one.
   If the new code throws while it runs, everything is put back as it was. Which files a system has is read from engine/core/interfaces.json.
   Not swapped: constants another file copied when it loaded; a top-level let keeps its value (page state), as in a class reload.
   ===================================================================== */
{
  const part0 = PECore.prototype.part, reload0 = PECore.prototype.reload;
  const LISTS = ['steps', 'jobs', 'passes', 'busyFns', 'freshFns', 'flagFns', 'uni'], nameOf = e => e.name ?? e.fn2 ?? (typeof e.fn === 'string' ? e.fn : e.label ?? null);
  PECore.prototype.part = function (sys, def) {
    if (!this.reloading)
      return part0.call(this, sys, def);
    const s = this.systems.get(sys), G = this.R.engine;
    for (const [k, f] of Object.entries(def.methods))
      s[k] = f;
    const nf = (def.fields || []).filter(f => !Object.getOwnPropertyDescriptor(G, f) || !Object.getOwnPropertyDescriptor(G, f).get);
    for (const f of nf)
      if (f in G)
        s[f] = G[f]; /* a field the new code took over from the engine: its value comes along */
    this.expose(G, s, Object.fromEntries(nf.map(f => [f, f])), Object.fromEntries(Object.keys(def.methods).map(m => [m, m])));
  };
  PECore.prototype.sysFiles = async function (name) {
    if (!this.fileMap)
      for (const base of [this.srcBase(), 'src/engine/']) {
        try {
          const r = await fetch(base + 'core/interfaces.json?r=' + Date.now(), { cache: 'no-store' });
          if (r.ok) {
            this.fileMap = Object.fromEntries((await r.json()).systems.map(s => [s.name, s.files.map(f => f.replace(/^engine\//, ''))]));
            this._srcBase = base;
            break;
          }
        }
        catch (e) { }
      }
    return this.fileMap && this.fileMap[name];
  };
  /* what a system has signed in, before its code runs again */
  PECore.prototype.reloadOpen = function (s) {
    const key = s.constructor.key || s.name, S = { name: s.name, reads: [], key, old: {}, init: new Set((s._regs || []).map(r => r.e)), nodes: {}, tops: {}, fns: {} };
    for (const l of LISTS)
      S.old[l] = (this[l] || []).slice();
    for (const k in this.hooks || {}) {
      S.tops[k] = this.hooks[k];
      S.fns[k] = this.R.engine[k];
      for (let n = this.hooks[k]; n; n = n.below)
        if (!n.dead && (n.sys === s.name || n.sys === key)) {
          S.nodes[k] = n;
          break;
        }
    }
    return this.reloading = S;
  };
  /* its code has run: everything new goes to the place of what it stands for. Steps, passes and the rest that another file signed in for this system (the ones
     not signed in again, and not from its init) are put back; a hook takes its old place in the chain, under the ones that were above it. */
  PECore.prototype.reloadClose = function (s, S) {
    this.reloading = null;
    for (const l of LISTS) {
      const L = this[l], old = S.old[l];
      if (!L)
        continue;
      const was = new Set(old), place = new Map(old.map((e, i) => [e, i])), used = new Set();
      for (const e of L.filter(e => !was.has(e))) {
        const o = old.find(x => !used.has(x) && x.sys.name === e.sys.name && (nameOf(x) != null ? nameOf(x) === nameOf(e) : String(x.fn) === String(e.fn))) ||
          old.find(x => !used.has(x) && x.sys === s && nameOf(x) == null && nameOf(e) == null && x.stage === e.stage && !L.includes(x));
        if (!o) {
          place.set(e, 1e6);
          continue;
        }
        used.add(o);
        place.set(e, place.get(o));
        const i = L.indexOf(o);
        if (i >= 0)
          L.splice(i, 1); /* another system's old entry, now replaced */
      }
      for (const o of old)
        if (o.sys === s && !used.has(o) && !L.includes(o) && !S.init.has(o))
          L.push(o);
      const r = e => e.at ?? e.stage ?? 0;
      L.sort((a, b) => r(a) - r(b) || place.get(a) - place.get(b));
    }
    for (const [l, f] of [['steps', 'steps'], ['jobs', 'jobs'], ['passes', 'passes']])
      s[f] = this[l].filter(e => e.sys === s).map(e => e.name || e.label || e.fn);
    const G = this.R.engine;
    for (const k in S.nodes) {
      const o = S.nodes[k];
      let n = this.hooks[k];
      while (n && !(n !== o && !n.dead && (n.sys === s.name || n.sys === S.key)))
        n = n.below;
      if (!n)
        continue;
      const fn = n.fn;
      this.unhook(k, n);
      o.dead = false;
      o.fn = fn;
      for (const [q, c] of S.reads)
        if (q === k)
          c.at = o.below || c.at;
      if (!S.tops[k].dead) {
        this.hooks[k] = S.tops[k];
        G[k] = S.tops[k].fn;
      }
      (s._regs || (s._regs = [])).push({ kind: 'hook', e: k, undo: () => this.unhook(k, o) });
    }
  };
  PECore.prototype.reload = async function (name) {
    const s = this.find(name);
    if (!s || !(this.parts && this.parts[s.name])) {
      if (!s)
        return reload0.call(this, name);
      this.reloadStart = () => this.reloadOpen(s);
      const r = await reload0.call(this, name);
      this.reloadStart = null;
      return r;
    }
    const files = await this.sysFiles(s.name);
    if (!files || !files.length)
      return { error: s.name + ': its list of files (engine/core/interfaces.json) is not on this page' };
    const t0 = performance.now(), run = [], shared = [];
    let bytes = 0;
    for (const f of files) {
      const r = await fetch(this.srcBase() + f + '?r=' + Date.now(), { cache: 'no-store' });
      if (!r.ok)
        return { error: 'fetch ' + f + ': ' + r.status, changed: false };
      let src = await r.text();
      bytes += src.length;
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
      run.push(src);
    }
    let go;
    try {
      go = new Function('CREDITS', run.join('\n;\n'));
    }
    catch (e) {
      return { error: 'compile: ' + e.message, changed: false };
    } /* compiled before anything is touched */
    const G = this.R.engine, meth = {}, regs = s._regs, own = { steps: s.steps, jobs: s.jobs, passes: s.passes }, S = this.reloadOpen(s);
    for (const d of this.parts[s.name])
      for (const k of Object.keys(d.methods))
        meth[k] = s[k];
    this.unregister(s);
    let err = null;
    this.owner = s;
    try {
      go([['', []]]);
      this.glWatch(s);
    }
    catch (e) {
      err = e;
    }
    finally {
      this.owner = null;
    }
    if (err) { /* as it was */
      this.reloading = null;
      for (const l of LISTS)
        if (this[l])
          this[l].splice(0, this[l].length, ...S.old[l]);
      Object.assign(s, meth, own);
      s._regs = regs;
      for (const k in S.tops) {
        this.hooks[k] = S.tops[k];
        G[k] = S.fns[k];
      }
      this.glWatch(s);
      return { error: 'reload ' + s.name + ': ' + (err.message || err), changed: false, files };
    }
    this.reloadClose(s, S);
    if (G.events)
      G.events.emit('system.reloaded', { name: s.name, ok: true });
    return { reloaded: s.name, files, bytes, shared, ms: Math.round(performance.now() - t0), kept: 'its state', steps: s.steps.length, passes: s.passes.length };
  };
}
