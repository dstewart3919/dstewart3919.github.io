/* =====================================================================
   Predator Engine · core · who owns what on the GPU (core/pe_gl_own.js). v192.  @after engine/core/pe_published.js
   Every texture, buffer, vertex array, framebuffer, renderbuffer, render target and shader program is noted against the system whose code made it, so
   dispose() (and with it `reload`) gives back everything a system made without a list kept by hand.
   How it knows    a system's methods that make GL objects (their text has gl.create..., geRT, fbo, geProgram or one of the shared mesh and buffer helpers) are
                   wrapped once, when the system is made: while one runs, what is made is that system's. During init everything made is the system's too.
   What is noted   the object only, held weakly: an object the system lets go of is collected as before. Render targets are noted as the handle, so freeing one
                   gives it back to the shared pool; one the pool hands to another system becomes that system's.
   What is not     objects made outside any system's method (the page's own, a promise that finishes later) are counted as "no system" and never freed here;
                   the shared 1x1 stand-in textures (FXR.refl) belong to nobody.
   Predator.own(x,sys)     note a GL object, a render target or a program by hand (for one made after an await); returns x
   Predator.glFree(sys,keep)   free all a system owns, except what `keep` holds (reload's kept fields); returns the counts
   Predator.glOwned()      counts per system. Command: glowners. GE.glOwners(). A line in the Report.
   Cost: one small wrapper on the methods that make things; nothing on drawing.
   ===================================================================== */
const PE_GL_MAKES = /\bgl\.create(?:Texture|Buffer|VertexArray|Framebuffer|Renderbuffer)\b|\b(?:geRT|fbo|dfbo|geProgram|program|frag|geOrbTexC)\(|\bFXR\.[\w.]*\b(?:shadowAtlas|rawTex|gbuffer|mesh|planar|cube|cascades)\(/;
const PE_GL_KINDS = { Texture: 'textures', Buffer: 'buffers', VertexArray: 'vertex arrays', Framebuffer: 'framebuffers', Renderbuffer: 'renderbuffers' };
const PE_WREF = typeof WeakRef !== 'undefined' ? WeakRef : class {
  constructor(o) {
    this.o = o;
  }
  deref() {
    return this.o;
  }
};
PECore.prototype.glNote = function (x, kind, sys) {
  const s = sys || this.cur || this.owner || null, W = this.glWho || (this.glWho = new WeakMap()), old = W.get(x);
  if (old) {
    if (old.s === s)
      return x;
    if (old.s)
      old.s._gl.delete(old);
    else
      this.glLoose--;
  }
  const e = { s, kind, ref: null };
  W.set(x, e);
  if (!s) {
    this.glLoose = (this.glLoose || 0) + 1;
    return x;
  }
  e.ref = new PE_WREF(x);
  const L = s._gl || (Object.defineProperty(s, '_gl', { value: new Set(), configurable: true }), s._gl);
  L.add(e);
  if (L.size > (s._gl.lim || 256)) { /* let go of what has been collected */
    for (const q of L)
      if (!q.ref.deref())
        L.delete(q);
    L.lim = Math.max(256, L.size * 2);
  }
  return x;
};
PECore.prototype.glForget = function (x) {
  const e = this.glWho && this.glWho.get(x);
  if (!e)
    return;
  this.glWho.delete(x);
  if (e.s)
    e.s._gl.delete(e);
  else
    this.glLoose--;
};
PECore.prototype.own = function (x, sys) {
  if (!x)
    return x;
  const n = Object.prototype.toString.call(x).slice(8, -1), k = /^WebGL(\w+?)(?:Object)?$/.exec(n);
  return this.glNote(x, k && PE_GL_KINDS[k[1]] ? k[1] : x.fb && x.dispose ? 'target' : x.u && 'p' in x ? 'program' : 'thing', sys);
};
/* wrap the methods of one system that make GL objects (make and reload call it) */
PECore.prototype.glWatch = function (s) {
  const C = this, seen = new Set(['constructor']);
  for (const k of s._glw || [])
    delete s[k];
  const done = [];
  const put = (k, f) => {
    if (typeof f !== 'function' || f.glw || !PE_GL_MAKES.test(Function.prototype.toString.call(f)))
      return;
    const w = function (...a) {
      const was = C.cur;
      C.cur = s;
      try {
        return f.apply(this, a);
      }
      finally {
        C.cur = was;
      }
    };
    w.glw = f;
    const own = Object.prototype.hasOwnProperty.call(s, k);
    Object.defineProperty(s, k, { value: w, writable: true, configurable: true, enumerable: own });
    if (!own)
      done.push(k);
  };
  for (const k of Object.keys(s)) {
    seen.add(k);
    put(k, s[k]);
  }
  for (let P = Object.getPrototypeOf(s); P && P !== PESystem.prototype && P !== Object.prototype; P = Object.getPrototypeOf(P))
    for (const k of Object.getOwnPropertyNames(P)) {
      if (seen.has(k))
        continue;
      seen.add(k);
      const d = Object.getOwnPropertyDescriptor(P, k);
      if (d && typeof d.value === 'function')
        put(k, d.value);
    }
  Object.defineProperty(s, '_glw', { value: done, configurable: true });
};
/* the GL things inside a value: the fields reload keeps, and the engine's own state, which stays when a system's code is swapped */
PECore.prototype.glInside = function (v, out = new Set(), depth = 7, seen = new Set()) {
  if (!v || typeof v !== 'object' || depth < 0 || seen.has(v) || ArrayBuffer.isView(v) || v instanceof PESystem || v instanceof PECore || typeof Node !== 'undefined' && v instanceof Node || Array.isArray(v) && typeof v[0] === 'number')
    return out;
  seen.add(v);
  if (this.glWho && this.glWho.has(v))
    out.add(v);
  if (/^\[object WebGL/.test(Object.prototype.toString.call(v)))
    return out;
  if (v instanceof Map || v instanceof Set) {
    for (const x of v.values())
      this.glInside(x, out, depth - 1, seen);
    return out;
  }
  for (const k of Object.keys(v)) {
    const d = Object.getOwnPropertyDescriptor(v, k);
    if (d && 'value' in d)
      this.glInside(d.value, out, depth - 1, seen);
  }
  return out;
};
/* what must live on when s's code is swapped: its kept fields, the engine's state, and what other systems hold */
PECore.prototype.glHeld = function (s, keep) {
  const out = new Set(), seen = new Set();
  this.glInside(keep, out, 14, seen);
  this.glInside(this.R.engine, out, 14, seen);
  for (const o of this.made || [])
    if (o !== s)
      for (const k of Object.keys(o))
        this.glInside(o[k], out, 14, seen);
  return out;
};
PECore.prototype.glFree = function (s, keep) {
  const L = s._gl, n = {};
  if (!L)
    return n;
  const G = this.R && this.R.engine, del = p => {
    if (p)
      gl.deleteProgram(p);
  };
  for (const e of [...L]) {
    const x = e.ref.deref();
    if (x && keep && keep.has(x))
      continue;
    L.delete(e);
    if (!x)
      continue;
    this.glWho.delete(x);
    n[e.kind] = (n[e.kind] || 0) + 1;
    try {
      if (e.kind === 'target')
        x.dispose();
      else if (e.kind === 'program') {
        const S = new Set([x.p, ...Object.values(x.cache || {}).map(c => c && c.p)]);
        S.forEach(del);
        x.gone = true;
        for (const k in (G && G.p) || {}) {
          const d = Object.getOwnPropertyDescriptor(G.p, k);
          if (d && d.value === x)
            delete G.p[k];
        }
      }
      else if (gl['delete' + e.kind])
        gl['delete' + e.kind](x);
    }
    catch (err) {
      console.warn('glFree', s.name, e.kind, err);
    }
  }
  return n;
};
PECore.prototype.glOwned = function () {
  const out = {};
  let all = 0;
  for (const s of this.made || []) {
    if (!s._gl)
      continue;
    const n = {};
    let t = 0;
    for (const e of s._gl) {
      const x = e.ref.deref();
      if (!x || e.kind !== 'target' && e.kind !== 'program' && gl['is' + e.kind] && !gl['is' + e.kind](x) || x.__pooled || x.__rt && x.__rt.gone) {
        s._gl.delete(e);
        continue;
      }
      const k = PE_GL_KINDS[e.kind] || e.kind + 's';
      n[k] = (n[k] || 0) + 1;
      t++;
    }
    if (t) {
      out[s.name] = n;
      all += t;
    }
  }
  return { systems: out, owned: all, madeOutsideAnySystem: this.glLoose || 0 };
};
/* ---------- in place from load on ---------- */
{
  const make0 = PECore.prototype.make;
  PECore.prototype.make = function (Cls) {
    const s = make0.call(this, Cls);
    this.glWatch(s);
    return s;
  };
  const quiet = f => function (...a) { /* what is made inside belongs to the handle, or to nobody */
    const c = Predator.cur, o = Predator.owner, q = Predator.glQuiet;
    Predator.glQuiet = true;
    try {
      return f.apply(this, a);
    }
    finally {
      Predator.glQuiet = q;
      Predator.cur = c;
      Predator.owner = o;
    }
  };
  if (typeof gl !== 'undefined' && gl)
    for (const k of Object.keys(PE_GL_KINDS)) {
      const f = gl['create' + k];
      if (typeof f !== 'function')
        continue;
      gl['create' + k] = function () {
        const x = f.call(gl);
        return x && !Predator.glQuiet ? Predator.glNote(x, k) : x;
      };
    }
  if (typeof fbo === 'function') {
    const f = quiet(fbo);
    fbo = function (w, h, o) {
      return Predator.glNote(f(w, h, o), 'target');
    };
  }
  if (typeof program === 'function') {
    const f = program;
    program = function (...a) {
      const q = f(...a);
      if (q && q.p) { /* v197: its array, cube and shadow samplers start on units of their own (gePark, core/core_shaders.js) */
        const was = gl.getParameter(gl.CURRENT_PROGRAM);
        gl.useProgram(q.p);
        gePark(q.p);
        gl.useProgram(was);
      }
      return Predator.glNote(q, 'program');
    };
  }
  if (typeof FXR !== 'undefined' && FXR.refl)
    for (const k of ['dummy2D', 'dummyCube'])
      if (FXR.refl[k])
        FXR.refl[k] = quiet(FXR.refl[k]);
}
