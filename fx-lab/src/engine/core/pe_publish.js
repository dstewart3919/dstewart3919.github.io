/* =====================================================================
   Predator Engine · core · published names and hooks (core/pe_publish.js). v192.  @after engine/core/pe_iface.js
   Predator.publish(key,{fields,methods,own})   the names system R.<key> gives the others, stated in core/pe_published.js
       fields   state the system owns: read as R.<key>.name; the few that others may set can be set the same way
       methods  calls: R.<key>.name(...); undefined while the engine has no such method (an optional one), so a caller can test for it first
       own      fields and methods the system's own object has already; naming them makes them part of the interface
       'new:old' gives an engine name a clearer or a free one
     A published name reads the engine's (or the system's) current value every time, so nothing changes when it replaces a direct reach.
   Predator.hook(name)        the engine method as it is now, to call from a replacement (undefined when there is none)
   Predator.hook(name,fn)     put fn in its place (or give an optional method the engine asks for). A hook belongs to the system whose init is running;
       dispose and reload take it out again, wherever it is in the chain: the ones above it then call the one below it
   Predator.give(name,value)  a value a system hands to the engine under an engine name
   R exists from the first make(): a system can use this.R in any method, and code outside a class can use Predator.R.<key>.
   ===================================================================== */
PECore.prototype.publish = function (key, def) {
  const P = this.published || (this.published = {}), e = P[key] || (P[key] = { fields: [], methods: [], own: [] });
  for (const k of ['fields', 'methods', 'own'])
    for (const line of def[k] || [])
      e[k].push(...line.split(/\s+/).filter(Boolean));
  return e;
};
/* put a system's published names on it (called by make, and again by reload) */
PECore.prototype.publishOn = function (T, key) {
  const D = (this.published || {})[key], C = this;
  if (!D || !T)
    return;
  const list = T.provides || (T.provides = []);
  const pair = s => {
    const i = s.indexOf(':');
    return i < 0 ? [s, s] : [s.slice(0, i), s.slice(i + 1)];
  };
  for (const s of D.fields) {
    const [now, old] = pair(s);
    list.includes(now) || list.push(now);
    if (now in T)
      continue; /* the system's own field: the engine's old name reads and writes it (Predator.expose) */
    const get = () => C.R.engine[old];
    get.published = true;
    Object.defineProperty(T, now, { get, set(v) {
        C.R.engine[old] = v;
      }, enumerable: false, configurable: true });
  }
  for (const s of D.methods) {
    const [now, old] = pair(s);
    list.includes(now) || list.push(now);
    if (now in T)
      continue;
    const call = function (...a) {
      return C.R.engine[old](...a);
    };
    Object.defineProperty(T, now, { get() {
        return typeof C.R.engine[old] === 'function' ? call : undefined;
      }, enumerable: false, configurable: true });
  }
  for (const s of D.own)
    list.includes(s) || list.push(s);
};
/* R from the first system on */
{
  const make0 = PECore.prototype.make, wire0 = PECore.prototype.wire;
  const ready = C => {
    if (!C.R) {
      C.R = { core: C, engine: typeof GameEngine !== 'undefined' ? GameEngine : null, gl: typeof gl !== 'undefined' ? gl : null };
      C.publishOn(C, 'core');
    }
    return C.R;
  };
  PECore.prototype.make = function (Cls) {
    const R = ready(this), s = make0.call(this, Cls), key = s.constructor.key || s.name;
    R[key] = s;
    s.R = R;
    this.publishOn(s, key);
    return s;
  };
  /* a field the system turns out to keep itself (exposed under the published name): its own field is the published name then */
  const expose0 = PECore.prototype.expose;
  PECore.prototype.expose = function (host, sys, fields = {}, methods = {}) {
    for (const now of Object.values(fields)) {
      const d = sys && Object.getOwnPropertyDescriptor(sys, now);
      if (d && d.get && d.get.published)
        delete sys[now];
    }
    return expose0.call(this, host, sys, fields, methods);
  };
  PECore.prototype.wire = function (engine) {
    ready(this).engine = engine;
    return wire0.call(this, engine);
  };
}
/* ---------- hooks: a chain per engine method ---------- */
PECore.prototype.hook = function (name, fn, sys) {
  const H = this.hooks || (this.hooks = {}), G = typeof GameEngine !== 'undefined' ? GameEngine : this.R.engine;
  let top = H[name];
  if (!top || top.fn !== G[name])
    top = H[name] = { fn: G[name], below: null, dead: false, sys: null }; /* what the engine has now (someone may have set it directly) */
  if (arguments.length === 1) {
    if (typeof top.fn !== 'function')
      return undefined;
    const call = function () {
      let n = call.at;
      while (n.dead && n.below)
        n = n.below;
      return n.fn.apply(this, arguments); /* everything it was given: taaResolve takes seven */
    };
    call.at = top;
    if (this.reloading)
      this.reloading.reads.push([name, call]);
    return call;
  }
  if (fn && fn.at) { /* putting back what hook(name) gave: everything above it goes */
    for (let n = top; n && n !== fn.at; n = n.below)
      n.dead = true;
    H[name] = fn.at;
    G[name] = fn.at.fn;
    return fn;
  }
  const n = { fn, below: top, dead: false, sys: sys || (this.owner && this.owner.name) || null };
  H[name] = n;
  G[name] = fn;
  const o = this.owner || (sys && (this.made || []).find(s => s.name === sys)); /* put in later (on the first frame): the system's too */
  if (o)
    (o._regs || (o._regs = [])).push({ kind: 'hook', e: name, undo: () => this.unhook(name, n) });
  return fn;
};
/* engine methods a file gives (its passes): defined again by reload, they go in under the hooks others have put over them */
PECore.prototype.define = function (methods) {
  const G = GameEngine, H = this.hooks || {};
  for (const [k, f] of Object.entries(methods)) {
    let n = H[k];
    if (!n || n.fn !== G[k]) {
      G[k] = f;
      continue;
    }
    while (n.below)
      n = n.below;
    n.fn = f;
    if (n === H[k])
      G[k] = f;
  }
};
PECore.prototype.unhook = function (name, n) {
  const G = this.R.engine, H = this.hooks;
  if (n.dead)
    return;
  n.dead = true;
  if (H[name] === n && G[name] === n.fn) {
    let b = n.below;
    while (b && b.dead && b.below)
      b = b.below;
    H[name] = b;
    G[name] = b ? b.fn : undefined;
  }
};
/* buttons for the settings panel: [label or a function that gives it, what it does] */
PECore.prototype.button = function (...list) {
  const G = GameEngine, L = G.buttons || (G.buttons = []);
  for (const b of list) {
    const i = this.reloading ? L.findIndex(o => String(o[0]) === String(b[0])) : -1;
    if (i >= 0)
      L[i] = b; /* reload: the same button, its new code */
    else
      L.push(b);
  }
};
PECore.prototype.give = function (name, v) {
  return this.R && this.R.engine ? this.R.engine[name] = v : GameEngine[name] = v;
};
