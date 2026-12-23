/* =====================================================================
   Predator Engine · assets · every picture is compressed once and kept (assets/pe_tex_save.js): class TexSaveSystem (TexSave). v196.  @after engine/core/pe_heavy_jobs.js
   A picture put on the GPU as plain RGBA takes 4 bytes a pixel. The GPU can read block-compressed ones (ETC2 on phones, DXT on desktops: 1/4 of the memory with
   transparency, 1/8 without). Nothing has to be made ready beforehand (no KTX2 files, no transcoder): the picture is shown as it is at once, turned into the
   device's own format on a worker thread, and swapped in. The result is kept in the browser's storage (IndexedDB), so the next visit does not work it out again.
   Any picture  the upload calls are watched while the engine runs, so whoever makes a texture (a model, a leaf atlas, a bark, something added next year) gets this
        without asking. The compressed levels go into the SAME texture object, so nobody has to be told.
   Which        2D textures with colour in 8 bits, at least 128 x 128, given as a picture or as bytes, with mip levels, left alone for some seconds. Never: anything drawn
        into (shadows, reflections, atlases drawn on the GPU), anything that keeps changing, and on desktops sizes that are not a multiple of 4 (DXT cannot).
   Quality      the levels are read back from the GPU, so they are the ones it was showing. Normal maps are recognised and stay as they are (block compression bends
        their directions; setting texSaveNormals). A picture that comes out too different (under 30 dB) stays as it is, and that is remembered too.
   Written to   a texture that is changed or drawn into after it was compressed is first turned back into a plain one, by itself, then compressed again later.
   The ground   its material layers were compressed on every visit (materials/ge_texcomp.js); they are now kept too (same bytes). So are the full-size barks, which take
        a worker 2 to 3 seconds each to paint (vegetation/ge_plants.js).
   Storage      one database, the least used goes first over the limit (setting texSaveMB). The key is a fingerprint of the picture itself, so a changed picture is a new
        one. No storage (a private window), or cleared: worked out again, nothing breaks.
   TexSave.keep(key, make)   any slow result kept the same way: make() -> a promise, run only when it is not in storage
   TexSave.report()    what was converted, left alone and why, MB before and after       command: texsave [clear]
   Settings (Resources): texSave, texSaveDisk, texSaveNormals, texSaveMB. Worker jobs: jobTexSave. Switched off, textures made from then on stay plain.
   Not yet: texture arrays the plants are merged into (one of their three layers is a normal map).
   ===================================================================== */
const GE_TEXSAVE_DB = 'predator-textures';
/* storage, for the worker and the page alike (self-contained). One index record: key -> [last used, bytes] */
const GE_TEXSAVE_STORE = function () {
  let dbp = null;
  const open = name => dbp || (dbp = new Promise((ok, no) => {
    if (typeof indexedDB === 'undefined')
      return no(new Error('no storage'));
    const q = indexedDB.open(name, 1);
    q.onupgradeneeded = () => q.result.createObjectStore('t');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
    q.onblocked = () => no(new Error('storage blocked'));
  }));
  const get = (name, key) => open(name).then(db => new Promise(ok => {
    const r = db.transaction('t').objectStore('t').get(key);
    r.onsuccess = () => ok(r.result || null);
    r.onerror = () => ok(null);
  })).catch(() => null);
  const put = (name, key, value, bytes, max) => open(name).then(db => new Promise(ok => {
    const tx = db.transaction('t', 'readwrite'), st = tx.objectStore('t'), ix = st.get('_index');
    ix.onsuccess = () => {
      const I = ix.result || {};
      I[key] = [Date.now(), bytes];
      let sum = 0;
      for (const k in I)
        sum += I[k][1];
      for (const k of Object.keys(I).sort((a, b) => I[a][0] - I[b][0])) {
        if (sum <= max || k === key)
          break;
        sum -= I[k][1];
        delete I[k];
        st.delete(k);
      }
      st.put(value, key);
      st.put(I, '_index');
    };
    tx.oncomplete = () => ok(true);
    tx.onerror = tx.onabort = () => ok(false);
  })).catch(() => false);
  /* what was found is marked as used, all of it in one go and after the reading (a write in between makes every read wait) */
  const used = (name, keys) => keys.length && open(name).then(db => {
    const st = db.transaction('t', 'readwrite').objectStore('t'), ix = st.get('_index');
    ix.onsuccess = () => {
      const I = ix.result || {};
      for (const k of keys)
        if (I[k])
          I[k][0] = Date.now();
      st.put(I, '_index');
    };
  }).catch(() => 0);
  return { get, put, used };
};
/* the job: d = {levels:[bytes...], w, h, srgb, fmt, normals, db, max} -> {how:'rgb'|'rgba'|'keep', why, data:[bytes...], hit, db}; or {layers,w,h,fmt,mips} (the ground) */
const GE_TEXSAVE_JOB = function (S, encode, etcRGB, blockETC, bc3, down) {
  const hash = (A, salt) => {
    const u = new Uint32Array(A.buffer, A.byteOffset, A.byteLength >> 2);
    let a = 2166136261, b = 0x9e3779b9 ^ u.length;
    for (let i = 0; i < u.length; i++) {
      const x = u[i];
      a = Math.imul(a ^ x, 16777619);
      b = Math.imul(b ^ x ^ (b >>> 15), 0x2c1b3c6d);
    }
    return salt + (a >>> 0).toString(36) + (b >>> 0).toString(36);
  };
  const size = L => L.reduce((a, x) => a + x.byteLength, 0);
  /* colour only: 8 bytes a block; the error comes back with it */
  const rgb = (src, w, h, fmt, st) => {
    const bw = Math.max(1, Math.ceil(w / 4)), bh = Math.max(1, Math.ceil(h / 4)), out = new Uint8Array(bw * bh * 8), px = new Uint8Array(64), t = new Uint8Array(16);
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const o = (y * bw + x) * 8;
        if (fmt === 'etc') {
          blockETC(src, w, h, x, y, px);
          st.e += etcRGB(px, out, o);
        }
        else {
          st.e += bc3(src, w, h, x, y, t, 0);
          out.set(t.subarray(8), o);
        }
      }
    return out;
  };
  const one = async (d) => {
    const L = d.levels, key = hash(L[0], 'p1|' + [d.w, d.h, d.srgb ? 1 : 0, d.fmt, d.normals ? 1 : 0, L.length].join('|') + '|');
    const old = d.db && await S.get(d.db, key);
    if (old) {
      S.used(d.db, [key]);
      return { ...old, hit: true };
    }
    const A = L[0], n = A.length / 4;
    let opaque = true, unit = 0, blue = 0, seen = 0;
    for (let i = 0; i < A.length; i += 4) {
      if (A[i + 3] !== 255)
        opaque = false;
      const x = A[i] / 127.5 - 1, y = A[i + 1] / 127.5 - 1, z = A[i + 2] / 127.5 - 1, l = x * x + y * y + z * z;
      seen++;
      blue += z;
      if (l > .8 && l < 1.2 && z > 0)
        unit++;
    }
    let r;
    if (!d.normals && unit > seen * .9 && blue > seen * .6)
      r = { how: 'keep', why: 'normal map' };
    else {
      const st = { e: 0 }, top = rgb(A, d.w, d.h, d.fmt, st), db = 10 * Math.log10(255 * 255 * 3 * n / Math.max(st.e, 1));
      if (db < 30)
        r = { how: 'keep', why: 'would show', q: db };
      else {
        const data = [];
        let w = d.w, h = d.h;
        for (let l = 0; l < L.length; l++) {
          data.push(opaque ? l ? rgb(L[l], w, h, d.fmt, st) : top : encode(L[l], w, h, d.fmt));
          w = Math.max(1, w >> 1);
          h = Math.max(1, h >> 1);
        }
        r = { how: opaque ? 'rgb' : 'rgba', data, q: db };
      }
    }
    if (d.db)
      await S.put(d.db, key, r, size(r.data || []) + 200, d.max); /* before the bytes are handed over */
    return r;
  };
  const layers = async (d) => {
    const res = [], found = [];
    for (const L of d.layers) {
      const key = hash(L, 'g1|' + [d.w, d.h, d.fmt, d.mips ? 1 : 0].join('|') + '|'), old = d.db && await S.get(d.db, key);
      if (old) {
        res.push(old);
        found.push(key);
        continue;
      }
      let s = L, W = d.w, H = d.h;
      const lv = [];
      for (;;) {
        lv.push(encode(s, W, H, d.fmt));
        if (!d.mips || (W === 1 && H === 1))
          break;
        [s, W, H] = down(s, W, H);
      }
      if (d.db)
        await S.put(d.db, key, lv, size(lv), d.max);
      res.push(lv);
    }
    if (found.length)
      S.used(d.db, found);
    return res;
  };
  return d => d.layers ? layers(d) : one(d);
};
class TexSaveSystem extends PESystem {
  static key = 'texSave';
  static needs = ['texcomp'];
  static uses = ['workers', 'heavyJobs', 'commands', 'core'];
  static persist = ['recs', 'all', 'st', 'glf'];
  constructor() {
    super('assets.texSave', { label: 'Pictures: compressed once for this device and kept in the browser', file: 'assets/pe_tex_save.js', groups: ['Resources'] });
    this.recs = new WeakMap(); /* texture -> what is known of it */
    this.all = new Set();
    this.job = null;
    this.mine = false;
    this.glf = null;
    this.st = { done: 0, hits: 0, kept: 0, back: 0, before: 0, after: 0, why: {}, made: 0, found: 0 };
    this.P = {};
    TexSaveSystem.now = this;
    this.hook();
  }
  init(R) {
    this.R = R;
    TexSaveSystem.now = this;
    Predator.step('assets.texSave', 'pictures that have been left alone for a while are compressed, one at a time', (dt, t, P) => {
      this.P = P;
      this.tick(P);
    });
    if (R.commands)
      R.commands.on('texsave', a => a === 'clear' ? this.clear() : this.report(), 'texsave [clear]: pictures compressed for this device and kept in the browser: how many, MB before and after; clear empties the storage');
  }
  on(P) {
    return (P || this.P).texSave !== false;
  }
  db(P) {
    return (P || this.P).texSaveDisk !== false ? GE_TEXSAVE_DB : null;
  }
  max() {
    return (this.P.texSaveMB || 160) * 1048576;
  }
  /* ---------- the watch on the upload calls (put in once; it asks for the system of the day, so a reload keeps it) ---------- */
  hook() {
    const C = typeof WebGL2RenderingContext !== 'undefined' ? WebGL2RenderingContext : null, P = C && C.prototype;
    if (!P || P.__geTexSave)
      return;
    P.__geTexSave = true;
    const live = c => {
      const S = TexSaveSystem.now;
      return S && !S.mine && typeof gl !== 'undefined' && c === gl ? S : null;
    }, bound = (c, target) => target === C.TEXTURE_2D ? c.getParameter(C.TEXTURE_BINDING_2D) : null;
    const wrap = (n, fn) => {
      const o = P[n];
      P[n] = function () {
        const S = live(this);
        if (S)
          fn(S, this, arguments);
        return o.apply(this, arguments);
      };
    };
    wrap('texImage2D', (S, c, a) => {
      if (a[0] !== C.TEXTURE_2D)
        return;
      const t = bound(c, a[0]);
      if (!t)
        return;
      const src = a.length === 6 ? a[5] : a[8], fmt = a.length === 6 ? a[3] : a[6], type = a.length === 6 ? a[4] : a[7];
      let r = S.recs.get(t);
      if (a[1]) { /* its own mip levels: left alone */
        if (r && !r.conv)
          r.never = true;
        else if (r)
          S.plain(t, r);
        return;
      }
      const ok = src && typeof src === 'object' && fmt === C.RGBA && type === C.UNSIGNED_BYTE && (a[2] === C.RGBA || a[2] === C.RGBA8 || a[2] === C.SRGB8_ALPHA8) && typeof cur !== 'undefined' && cur === GameEngine;
      if (!r && !ok)
        return;
      if (!r)
        S.recs.set(t, r = { n: 0 });
      if (r.conv) /* given a new picture: it is a plain texture again */
        S.off(r);
      r.n++;
      r.at = performance.now();
      r.ok = !!ok;
      r.mip = false;
      if (ok) {
        r.w = a.length === 6 ? src.naturalWidth || src.videoWidth || src.width : a[3];
        r.h = a.length === 6 ? src.naturalHeight || src.videoHeight || src.height : a[4];
        r.srgb = a[2] === C.SRGB8_ALPHA8;
        r.base = a[2];
        r.tex = typeof WeakRef !== 'undefined' ? new WeakRef(t) : { deref: () => t };
        if (src.videoWidth || r.n > 6)
          r.never = true; /* it keeps changing */
        S.all.add(r);
      }
    });
    wrap('generateMipmap', (S, c, a) => {
      const t = bound(c, a[0]), r = t && S.recs.get(t);
      if (!r)
        return;
      if (r.conv)
        S.plain(t, r);
      r.mip = true;
      r.n += .01;
      r.at = performance.now();
    });
    const write = (S, c, a) => {
      const t = bound(c, a[0]), r = t && S.recs.get(t);
      if (!r)
        return;
      if (r.conv)
        S.plain(t, r);
      r.n++;
      r.at = performance.now();
      if (r.n > 6)
        r.never = true;
    };
    for (const n of ['texSubImage2D', 'copyTexSubImage2D', 'copyTexImage2D'])
      wrap(n, write);
    wrap('texStorage2D', (S, c, a) => {
      const t = bound(c, a[0]), r = t && S.recs.get(t);
      if (r)
        r.never = true;
    });
    wrap('framebufferTexture2D', (S, c, a) => {
      const t = a[3], r = t && S.recs.get(t);
      if (!r)
        return;
      if (r.conv)
        S.plain(t, r); /* read or drawn: only a plain one can be attached */
      r.at = performance.now();
      r.n += .01;
      if (a[0] !== C.READ_FRAMEBUFFER)
        r.never = true;
    });
    wrap('deleteTexture', (S, c, a) => {
      const r = a[0] && S.recs.get(a[0]);
      if (r) {
        if (r.conv)
          S.off(r);
        r.gone = true;
        S.all.delete(r);
        S.recs.delete(a[0]);
      }
    });
  }
  off(r) {
    this.st.done--;
    this.st.before -= r.conv[0];
    this.st.after -= r.conv[1];
    r.conv = null;
  }
  /* a compressed texture turned back into a plain one with the same picture, in the middle of whatever the caller is doing: everything touched is put back */
  plain(t, r) {
    this.mine = true;
    const g = k => gl.getParameter(k), at = g(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const s = { b: g(gl.TEXTURE_BINDING_2D), p: g(gl.CURRENT_PROGRAM), v: g(gl.VERTEX_ARRAY_BINDING), d: g(gl.DRAW_FRAMEBUFFER_BINDING), q: g(gl.READ_FRAMEBUFFER_BINDING), vp: g(gl.VIEWPORT), cm: g(gl.COLOR_WRITEMASK) }, caps = [gl.BLEND, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.CULL_FACE, gl.STENCIL_TEST].filter(k => gl.isEnabled(k));
    const min = (gl.bindTexture(gl.TEXTURE_2D, t), gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER)), tmp = gl.createTexture(), fb = gl.createFramebuffer();
    try {
      if (!this.copyP) {
        const mk = (k, src) => {
          const o = gl.createShader(k);
          gl.shaderSource(o, src);
          gl.compileShader(o);
          return o;
        }, p = this.copyP = gl.createProgram();
        gl.attachShader(p, mk(gl.VERTEX_SHADER, `#version 300 es
          void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`));
        gl.attachShader(p, mk(gl.FRAGMENT_SHADER, `#version 300 es
          precision highp float; uniform sampler2D u; out vec4 o; void main(){ o=texelFetch(u,ivec2(gl_FragCoord.xy),0); }`));
        gl.linkProgram(p);
        this.copyV = gl.createVertexArray();
      }
      for (const k of caps)
        gl.disable(k);
      gl.colorMask(true, true, true, true);
      gl.bindTexture(gl.TEXTURE_2D, tmp);
      gl.texStorage2D(gl.TEXTURE_2D, 1, r.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, r.w, r.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmp, 0);
      gl.viewport(0, 0, r.w, r.h);
      gl.useProgram(this.copyP);
      gl.uniform1i(gl.getUniformLocation(this.copyP, 'u'), 0);
      gl.bindVertexArray(this.copyV);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, r.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, 0, 0, r.w, r.h, 0);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    finally {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.d);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.q);
      gl.deleteFramebuffer(fb);
      gl.useProgram(s.p);
      gl.bindVertexArray(s.v);
      gl.viewport(...s.vp);
      gl.colorMask(...s.cm);
      for (const k of caps)
        gl.enable(k);
      gl.bindTexture(gl.TEXTURE_2D, s.b);
      gl.activeTexture(at);
      gl.deleteTexture(tmp);
      this.mine = false;
    }
    this.off(r);
    this.st.back++;
    r.at = performance.now();
  }
  /* ---------- one picture at a time: read back, worker, swapped in ---------- */
  formats() {
    if (this.glf)
      return this.glf;
    const T = this.R.texcomp.tcInit(), F = { fmt: T.fmt };
    if (T.fmt === 'etc') {
      const e = gl.getExtension('WEBGL_compressed_texture_etc');
      Object.assign(F, { rgb: e.COMPRESSED_RGB8_ETC2, rgba: e.COMPRESSED_RGBA8_ETC2_EAC, rgbS: e.COMPRESSED_SRGB8_ETC2, rgbaS: e.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC });
    }
    else if (T.fmt === 'bc3') {
      const e = gl.getExtension('WEBGL_compressed_texture_s3tc'), s = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb') || {};
      Object.assign(F, { rgb: e.COMPRESSED_RGB_S3TC_DXT1_EXT, rgba: e.COMPRESSED_RGBA_S3TC_DXT5_EXT, rgbS: s.COMPRESSED_SRGB_S3TC_DXT1_EXT, rgbaS: s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT });
    }
    return this.glf = F;
  }
  fits(r, F) {
    return r.ok && r.mip && !r.never && !r.gone && !r.conv && r.said !== r.n && Math.min(r.w, r.h) >= 128 && Math.max(r.w, r.h) <= (typeof PE_TEXCAP !== 'undefined' && PE_TEXCAP.cap || 4096) && (F.fmt === 'etc' || !(r.w % 4 || r.h % 4)) && F[r.srgb ? 'rgbaS' : 'rgba'];
  }
  tick(P) {
    const J = this.job;
    if (J) {
      if (J.sync)
        this.landed(J);
      return;
    }
    if (!this.on(P) || !this.all.size || !(this.nextT <= performance.now() || this.nextT === undefined))
      return;
    this.nextT = performance.now() + 400;
    const C = this.R.core;
    if (C.busyNow && C.busyNow(P).length) { /* while the world is made its textures still come and go */
      this.calm = performance.now();
      return;
    }
    if (performance.now() - (this.calm || 0) < 3000)
      return;
    const F = this.formats();
    if (!F.fmt)
      return;
    for (const r of this.all) {
      const t = r.tex.deref();
      if (!t) {
        this.all.delete(r);
        continue;
      }
      if (this.fits(r, F) && performance.now() - r.at > 5000)
        return this.read(t, r);
    }
  }
  /* every level read back into one buffer, without waiting for it */
  read(t, r) {
    const J = { t, r, n: r.n, lv: [], bytes: 0 }, fb = gl.createFramebuffer();
    for (let w = r.w, h = r.h;; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) {
      J.lv.push([w, h, J.bytes]);
      J.bytes += w * h * 4;
      if (w === 1 && h === 1)
        break;
    }
    this.mine = true;
    J.pbo = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, J.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, J.bytes, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    let ok = true;
    J.lv.forEach(([w, h, at], l) => {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, l);
      if (!l && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        ok = false;
      if (ok)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, at);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.mine = false;
    if (!ok) {
      r.never = true;
      gl.deleteBuffer(J.pbo);
      return;
    }
    J.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.job = J;
  }
  landed(J) {
    const s = gl.clientWaitSync(J.sync, 0, 0);
    if (s === gl.TIMEOUT_EXPIRED)
      return;
    gl.deleteSync(J.sync);
    J.sync = null;
    const A = new Uint8Array(J.bytes), r = J.r;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, J.pbo);
    if (s !== gl.WAIT_FAILED)
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, A);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteBuffer(J.pbo);
    if (s === gl.WAIT_FAILED || r.gone || r.n !== J.n) {
      this.job = null;
      return;
    }
    const levels = J.lv.map(([w, h, at]) => A.slice(at, at + w * h * 4));
    this.run({ levels, w: r.w, h: r.h, srgb: r.srgb, fmt: this.glf.fmt, normals: !!this.P.texSaveNormals, db: this.db(), max: this.max() }, levels.map(x => x.buffer)).then(q => this.apply(J, q), e => {
      this.st.err = String(e && e.message || e).slice(0, 160);
      r.said = r.n;
    }).then(() => this.job = null);
  }
  source() {
    /* the ground's encoder, whose colour half now also says how far off it was (the bytes are the same) */
    const E = GE_TC_WORKER.slice(0, GE_TC_WORKER.indexOf('onmessage=')).replace('out[o+6]=lsb>>8&255; out[o+7]=lsb&255; }', 'out[o+6]=lsb>>8&255; out[o+7]=lsb&255; return best.err; }').replace('let bits=0;\n', 'let bits=0, er=0;\n').replace('if(e<be){ be=e; bk=k; } } bits|=', 'if(e<be){ be=e; bk=k; } } er+=be; bits|=').replace('out[o+15]=bits>>>24&255; }', 'out[o+15]=bits>>>24&255; return er; }');
    return '(()=>{ ' + E + '\n return (' + GE_TEXSAVE_JOB.toString() + ')((' + GE_TEXSAVE_STORE.toString() + ')(),encode,etcRGB,blockETC,bc3,down); })()';
  }
  run(d, transfer, opt) {
    const H = this.R.heavyJobs, W = this.R.workers;
    if (H && H.on('jobTexSave')) {
      if (!this.sent) {
        this.sent = true;
        W.define('texSave', this.source());
      }
      const t = performance.now(), q = W.run('texSave', d, transfer, opt || { pri: 'background', tag: 'texsave' });
      return q.then(r => {
        H.count('texSave', 'worker', 0, q.info ? q.info.ms : performance.now() - t);
        return r;
      });
    }
    if (!this.here)
      this.here = new Function('return ' + this.source())();
    const t = performance.now();
    return Promise.resolve(this.here(d)).then(r => {
      if (H)
        H.count('texSave', 'main', performance.now() - t);
      return r;
    });
  }
  apply(J, q) {
    const r = J.r, S = this.st;
    if (r.gone || r.never || r.n !== J.n || !this.on() || !gl.isTexture(J.t))
      return;
    if (q.hit)
      S.hits++;
    r.q = q.q;
    if (q.how === 'keep') {
      r.said = r.n;
      r.why = q.why;
      S.kept++;
      S.why[q.why] = (S.why[q.why] || 0) + 1;
      return;
    }
    const f = this.glf[q.how + (r.srgb ? 'S' : '')];
    this.mine = true;
    gl.activeTexture(gl.TEXTURE0);
    const b = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, J.t);
    let sum = 0;
    J.lv.forEach(([w, h], l) => {
      gl.compressedTexImage2D(gl.TEXTURE_2D, l, f, w, h, 0, q.data[l]);
      sum += q.data[l].byteLength;
    });
    gl.bindTexture(gl.TEXTURE_2D, b);
    this.mine = false;
    r.conv = [J.bytes, sum];
    r.how = q.how;
    S.done++;
    S.before += J.bytes;
    S.after += sum;
  }
  /* the ground's layers through the same store (materials/ge_texcomp.js); null = it does its own */
  layers(d) {
    return this.on() && this.db() && this.R.heavyJobs && this.R.heavyJobs.on('jobTexSave') ? this.run({ ...d, db: this.db(), max: this.max() }, undefined, { pri: 'normal', tag: 'texsave.ground' }) : null;
  }
  /* a slow result kept in the same storage */
  async keep(key, make) {
    if (!this.on() || !this.db())
      return make();
    const S = this.store || (this.store = GE_TEXSAVE_STORE()), old = await S.get(GE_TEXSAVE_DB, 'k1|' + key), size = v => v ? ArrayBuffer.isView(v) ? v.byteLength : typeof v === 'object' ? Object.values(v).reduce((a, x) => a + size(x), 0) : 8 : 0;
    if (old) {
      this.st.found++;
      S.used(GE_TEXSAVE_DB, ['k1|' + key]);
      return old;
    }
    const v = await make();
    this.st.made++;
    S.put(GE_TEXSAVE_DB, 'k1|' + key, v, size(v), this.max());
    return v;
  }
  clear() {
    return new Promise(ok => {
      const q = indexedDB.open(GE_TEXSAVE_DB, 1);
      q.onupgradeneeded = () => q.result.createObjectStore('t');
      q.onerror = () => ok('no storage');
      q.onsuccess = () => {
        const tx = q.result.transaction('t', 'readwrite');
        tx.objectStore('t').clear();
        tx.oncomplete = () => {
          q.result.close();
          ok('the storage is empty');
        };
      };
    });
  }
  report() {
    const S = this.st, mb = x => +(x / 1048576).toFixed(1), L = [...this.all];
    return { on: this.on(), format: this.glf && this.glf.fmt || 'none yet', compressed: S.done, fromStorage: S.hits, mbBefore: mb(S.before), mbAfter: mb(S.after), leftAsTheyAre: S.why, turnedBack: S.back, waiting: this.glf ? L.filter(r => this.fits(r, this.glf)).length : L.length, slowResults: { made: S.made, found: S.found }, error: S.err,
      pictures: L.map(r => r.w + 'x' + r.h + (r.srgb ? ' sRGB' : '') + ': ' + (r.conv ? r.how + ' ' + r.q.toFixed(1) + ' dB' : r.never ? 'drawn into or changing' : r.said === r.n ? r.why + (r.q ? ' ' + r.q.toFixed(1) + ' dB' : '') : r.mip ? 'plain' : 'no mip levels')) };
  }
  line() {
    const S = this.st, mb = x => (x / 1048576).toFixed(1);
    return this.on() ? `pictures: ${S.done} compressed (${mb(S.before)} to ${mb(S.after)} MB), ${S.hits} of them from the browser's storage, ${S.kept} left as they are${S.err ? ', error: ' + S.err : ''}` : 'pictures: compression off';
  }
}
Predator.auto(TexSaveSystem, 'TexSave');
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { texSave: { v: true, label: 'Pictures: compress every texture for this device once it has loaded (a quarter of the memory or less)', keep: true },
  texSaveDisk: { v: true, label: 'Pictures: keep the compressed ones in the browser, so the next visit does not work them out again', keep: true },
  texSaveNormals: { v: false, label: 'Pictures: compress normal maps too (less memory, coarser relief)', keep: true },
  texSaveMB: { v: 160, min: 32, max: 512, step: 32, label: 'Pictures: most storage to use in the browser (MB)', keep: true } });
GameEngine.schema['Worker jobs'] = Object.assign(GameEngine.schema['Worker jobs'] || {}, { jobTexSave: { v: GE_JOB_WHERE[0], options: GE_JOB_WHERE, label: 'Compressing pictures' } });
