/* =====================================================================
   Predator Engine · renderer · GL state cache (renderer/pe_glstate.js): class GLStateCache (GLS).
   Every pass sets the GL state it needs (blend, depth, cull, viewport, program, vertex array, framebuffer, textures, uniforms) without knowing what the pass
   before it left. That keeps passes independent: a system can be changed, moved or switched off without breaking the next one. The cost is calls that change
   nothing: about one call in eight per frame sets a value that is already set. This cache sits under all of them, on the page's one WebGL context: a call that
   would set a value already in place is dropped before it reaches the driver, so passes stay independent and the redundant calls cost nothing.
   Cached: enable/disable per capability; depth mask and function; cull face; front face; blend function and equation; colour mask; viewport; scissor; clear
   colour; pixel store; the program; the vertex array; the draw and read framebuffers; the active texture unit and the texture bound on each unit; and uniform
   values, per program, for scalars, vectors and 4x4 matrices of up to 64 numbers.
   Safe by construction: it only ever skips a call whose value it saw set on the same context. Deleting a bound object clears it from the cache; relinking a
   program forgets its uniforms; uniform locations are made unique per program and name, so two lookups of one uniform share one cache entry.
   GLS.stats()       calls made and calls skipped since the last stats(), per frame
   GLS.on(false)     switch it off (puts the context's own methods back); setting "glCache"
   ===================================================================== */
const GLS_CAPS = ['enable', 'disable', 'depthMask', 'depthFunc', 'cullFace', 'frontFace', 'blendFunc', 'blendFuncSeparate', 'blendEquation', 'blendEquationSeparate', 'colorMask', 'viewport', 'scissor', 'clearColor', 'pixelStorei',
  'useProgram', 'bindVertexArray', 'bindFramebuffer', 'activeTexture', 'bindTexture', 'deleteTexture', 'deleteFramebuffer', 'deleteVertexArray', 'linkProgram', 'deleteProgram', 'getUniformLocation',
  'uniform1f', 'uniform1i', 'uniform1ui', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform2i', 'uniform3i', 'uniform4i', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv', 'uniform1iv', 'uniform2iv', 'uniform3iv', 'uniform4iv', 'uniformMatrix3fv', 'uniformMatrix4fv'];
class GLStateCache extends PESystem {
  static key = 'glstate';
  static needs = [];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('renderer.glstate', { label: 'GL state cache: drops calls that change nothing', file: 'renderer/pe_glstate.js', groups: ['Lens (engine)'] });
    this.ctx = null;
    this.orig = null;
    this.made = 0;
    this.skip = 0;
    this.f0 = 0;
    this.nProg = 0;
    this.nTex = 0;
    this.nVao = 0;
    this.nFb = 0;
    this.nUni = 0;
    this.reset();
  } /* v185: binds that reached the driver, by kind */
  reset() {
    this.cap = {};
    this.st = {};
    this.unit = undefined;
    this.tex = {};
    this.pl = new WeakMap();
    this.fb = { d: undefined, r: undefined };
    this.prog = undefined;
    this.vao = undefined;
    this.uv = new WeakMap();
    this.lp = new WeakMap();
    this.locs = new WeakMap();
  }
  init(R) {
    const S = this;
    this.R = R;
    this.on(true);
    Predator.step('renderer.glstate', 'GL state cache on or off', function (dt, t, P) {
      const want = P.glCache !== false;
      if (want !== !!S.orig)
        S.on(want);
    }, 9);
    Predator.define({ passTileHints(X) {
        S.hints(X);
      } });
    Predator.pass({ fn: 'passTileHints', sys: 'renderer.glstate', label: 'tile hints: depth and the deferred layers are not kept', reads: 'g', makes: '', at: 995 });
    R.commands.on('glcache', v => {
      if (v !== undefined)
        GE.set({ glCache: !/^(0|off|false)$/i.test(String(v)) });
      return S.stats();
    }, 'glcache [on|off]: the GL state cache and how many calls it saves');
    GE.glcache = () => this.stats();
  }
  /* dispose and reload: the context gets its own calls back first (the new instance puts the cache on again) */
  disposeGL() {
    this.on(false);
  }
  /* the scene's depth (cleared again next frame) and the deferred layers (cleared at pass 85) are not needed after the frame: invalidating them saves a phone GPU writing them to memory */
  hints(X) {
    const g = X.g, P = X.P || {};
    if (!g || !g.fb || P.tileHints === false || !gl.invalidateFramebuffer)
      return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, g.fb);
    const a = [gl.DEPTH_ATTACHMENT];
    if (g.T && g.T.length >= 3)
      a.push(gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, a);
    this.hinted = (this.hinted || 0) + 1;
  }
  /* the colour mask as last set, or null when the cache is off or has not seen one (then the driver has to be asked) */
  colorMaskNow() {
    return this.orig && this.st.colorMask || null;
  }
  stats() {
    const G = this.R && this.R.engine, n = Math.max(1, (G && G.frameN || 0) - this.f0), r = { on: !!this.orig, frames: n, callsPerFrame: Math.round(this.made / n), skippedPerFrame: Math.round(this.skip / n), programBinds: +(this.nProg / n).toFixed(1), textureBinds: +(this.nTex / n).toFixed(1), vertexArrayBinds: +(this.nVao / n).toFixed(1), framebufferBinds: +(this.nFb / n).toFixed(1), uniformSets: +(this.nUni / n).toFixed(1) };
    this.made = this.skip = 0;
    this.nProg = this.nTex = this.nVao = this.nFb = this.nUni = 0;
    this.f0 = G && G.frameN || 0;
    return r;
  }
  on(want) {
    const g = typeof gl !== 'undefined' ? gl : null;
    if (!g)
      return;
    if (!want) {
      if (this.orig) {
        for (const k in this.orig)
          delete g[k];
        this.orig = null;
      }
      return;
    } /* the methods were own properties on the context: deleting them brings back the prototype's */
    if (this.orig)
      return;
    this.reset();
    this.ctx = g;
    const o = this.orig = {}, S = this;
    for (const k of GLS_CAPS)
      o[k] = g[k].bind(g);
    const same = (a, b) => {
      if (a === undefined || a.length !== b.length)
        return false;
      for (let i = 0; i < b.length; i++)
        if (a[i] !== b[i])
          return false;
      return true;
    };
    const st = (k, call) => function (...a) {
      if (same(S.st[k], a)) {
        S.skip++;
        return;
      }
      S.st[k] = a;
      S.made++;
      return call(...a);
    };
    g.enable = c => {
      if (S.cap[c] === true) {
        S.skip++;
        return;
      }
      S.cap[c] = true;
      S.made++;
      o.enable(c);
    };
    g.disable = c => {
      if (S.cap[c] === false) {
        S.skip++;
        return;
      }
      S.cap[c] = false;
      S.made++;
      o.disable(c);
    };
    for (const k of ['depthMask', 'depthFunc', 'cullFace', 'frontFace', 'colorMask', 'viewport', 'scissor', 'clearColor'])
      g[k] = st(k, o[k]);
    g.blendFunc = (s, d) => g.blendFuncSeparate(s, d, s, d);
    g.blendFuncSeparate = st('blend', o.blendFuncSeparate);
    g.blendEquation = m => g.blendEquationSeparate(m, m);
    g.blendEquationSeparate = st('beq', o.blendEquationSeparate);
    g.pixelStorei = (p, v) => {
      const k = 'ps' + p;
      if (S.st[k] === v) {
        S.skip++;
        return;
      }
      S.st[k] = v;
      S.made++;
      o.pixelStorei(p, v);
    };
    g.useProgram = p => {
      p = p || null;
      if (S.prog === p) {
        S.skip++;
        return;
      }
      S.prog = p;
      S.made++;
      S.nProg++;
      o.useProgram(p);
    };
    g.bindVertexArray = v => {
      v = v || null;
      if (S.vao === v) {
        S.skip++;
        return;
      }
      S.vao = v;
      S.made++;
      S.nVao++;
      o.bindVertexArray(v);
    };
    g.bindFramebuffer = (t, f) => {
      f = f || null;
      const d = t !== g.READ_FRAMEBUFFER, r = t !== g.DRAW_FRAMEBUFFER;
      if ((!d || S.fb.d === f) && (!r || S.fb.r === f)) {
        S.skip++;
        return;
      }
      if (d)
        S.fb.d = f;
      if (r)
        S.fb.r = f;
      S.made++;
      S.nFb++;
      o.bindFramebuffer(t, f);
    };
    g.activeTexture = u => {
      if (S.unit === u) {
        S.skip++;
        return;
      }
      S.unit = u;
      S.made++;
      o.activeTexture(u);
    };
    g.bindTexture = (t, x) => {
      x = x || null;
      if (S.unit === undefined) {
        S.made++;
        S.nTex++;
        return o.bindTexture(t, x);
      }
      const m = S.tex[S.unit] || (S.tex[S.unit] = {});
      if (m[t] === x) {
        S.skip++;
        return;
      }
      m[t] = x;
      S.made++;
      S.nTex++;
      o.bindTexture(t, x);
    };
    g.deleteTexture = x => {
      for (const u in S.tex) {
        const m = S.tex[u];
        for (const t in m)
          if (m[t] === x)
            m[t] = null;
      }
      o.deleteTexture(x);
    };
    g.deleteFramebuffer = f => {
      if (S.fb.d === f)
        S.fb.d = null;
      if (S.fb.r === f)
        S.fb.r = null;
      o.deleteFramebuffer(f);
    };
    g.deleteVertexArray = v => {
      if (S.vao === v)
        S.vao = null;
      o.deleteVertexArray(v);
    };
    g.deleteProgram = p => {
      S.locs.delete(p);
      o.deleteProgram(p);
    }; /* a deleted program that is current stays in use until another is chosen: the cache keeps it */
    g.linkProgram = p => {
      S.locs.delete(p);
      o.linkProgram(p);
    }; /* relinking resets the program's uniforms: its locations are looked up again, with empty caches */
    g.getUniformLocation = (p, n) => {
      let m = S.locs.get(p);
      if (!m)
        S.locs.set(p, m = new Map());
      if (m.has(n))
        return m.get(n);
      const l = o.getUniformLocation(p, n);
      m.set(n, l);
      if (l) {
        S.lp.set(l, p);
        let q = S.pl.get(p);
        if (!q)
          S.pl.set(p, q = []);
        q.push(l);
      }
      return l;
    };
    const forget = () => {
      const q = S.prog && S.pl.get(S.prog);
      if (q)
        for (const l of q)
          S.uv.delete(l);
    }; /* a location the cache never saw (looked up before it was on) sets a uniform of the current program: forget that program's values */
    /* uniforms: the value set on a location is kept; the same value again is dropped. Only when the location's program is the current one (otherwise the call is a GL error and changes nothing) */
    const uni = (k, vec) => function (l, ...a) {
      if (!l || S.lp.get(l) !== S.prog) {
        if (l && !S.lp.has(l))
          forget();
        S.made++;
        return o[k](l, ...a);
      }
      let v;
      if (vec) {
        if (a.length !== 1) {
          S.uv.delete(l);
          S.made++;
          return o[k](l, ...a);
        }
        v = a[0];
        if (!v || v.length > 64) {
          S.uv.delete(l);
          S.made++;
          return o[k](l, ...a);
        }
      }
      else
        v = a;
      const c = S.uv.get(l);
      if (c && same(c, v)) {
        S.skip++;
        return;
      }
      if (c && c.length === v.length) {
        for (let i = 0; i < v.length; i++)
          c[i] = v[i];
      }
      else
        S.uv.set(l, vec ? Array.from(v) : v);
      S.made++;
      S.nUni++;
      return o[k](l, ...a);
    }; /* v185: the kept copy is written over, not made new */
    for (const k of ['uniform1f', 'uniform1i', 'uniform1ui', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform2i', 'uniform3i', 'uniform4i'])
      g[k] = uni(k, false);
    for (const k of ['uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv', 'uniform1iv', 'uniform2iv', 'uniform3iv', 'uniform4iv'])
      g[k] = uni(k, true);
    /* matrices: the transpose flag sits between the location and the data, so they get their own small wrapper */
    for (const k of ['uniformMatrix3fv', 'uniformMatrix4fv'])
      g[k] = (l, tr, v, ...x) => {
        if (tr || x.length || !l || !v || v.length > 64 || S.lp.get(l) !== S.prog) {
          if (l) {
            S.uv.delete(l);
            if (!S.lp.has(l))
              forget();
          }
          S.made++;
          return o[k](l, tr, v, ...x);
        }
        const c = S.uv.get(l);
        if (c && same(c, v)) {
          S.skip++;
          return;
        }
        if (c && c.length === v.length) {
          for (let i = 0; i < v.length; i++)
            c[i] = v[i];
        }
        else
          S.uv.set(l, Array.from(v));
        S.made++;
        S.nUni++;
        return o[k](l, tr, v);
      };
    if (g.canvas && !this._lost) {
      this._lost = 1;
      g.canvas.addEventListener('webglcontextrestored', () => {
        if (this.orig) {
          this.reset();
        }
      });
    }
  }
}
