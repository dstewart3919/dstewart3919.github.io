/* =====================================================================
   Predator Engine · renderer · texture size cap (renderer/pe_texcap.js): class TexCapSystem (TexCap). v185.
   A phone's GPU has a largest texture size (gl.MAX_TEXTURE_SIZE: 4096 on many, 2048 on some old ones). A texture or render target asked for above it
   is simply not made: the pass that draws into it draws nothing and everything that reads it reads black. This file makes that impossible, for every
   system at once, without the systems knowing:
   the cap      the device's own limit, or a smaller one: the setting "Texture size cap" (device limit, by tier, or a fixed size) or the link
          (index.html?texcap=2048#game_engine, in force from the first texture on, which is how a small phone is tested on a big GPU)
   clamped      a texture, texture array, cube map or render buffer asked for above the cap is made smaller instead, halved until it fits (2x, 4x ...).
          The shadow atlas, the impostor atlases, the hole mask, the light map and the material arrays all pass through here.
   drawing      a framebuffer on a clamped texture has its viewport and scissor scaled by the same factor, so a pass that draws "0,0,4096,4096" fills the
          2048 texture exactly: atlases keep their layout (every tile is halved in place), nothing is cropped
   uploads      pixels given for a clamped texture are shrunk on the way in (averaged for colour, nearest for one- and two-channel data and for
          integer or half-float data, so ids and masks stay ids and masks); pictures are drawn smaller first; a compressed texture drops its
          biggest mip levels (it must come with smaller ones: one that does not is listed as "could not be clamped")
   reading      readPixels and blitFramebuffer on a clamped target are scaled the same way; readPixels hands back the size that was asked for
   the limit    gl.getParameter(MAX_TEXTURE_SIZE) answers with the cap, so code that sizes itself from the limit already fits
   Shaders read textures by 0..1 coordinates or ask textureSize(), so they see the smaller texture without change.
   A system that would rather pick its own smaller size asks peCap(n) (n or the cap, whichever is smaller) before it allocates.
   Nothing here costs anything until something is clamped: each hook is one comparison on calls that make or resize textures.
   Report line "texture size cap": the cap, where it comes from, and every clamped texture (from -> to, what asked for it, how many).
   TexCap.report() / GE.texcap()   the same as data        command: texcap [size|off]   a cap for textures made from now on
   This file is the hooks and loads early (before anything makes a texture); the system, its setting and its Report line are in renderer/pe_texcap_sys.js.
   ===================================================================== */
const PE_TEXCAP = { real: 0, real3: 0, forced: 0, cap: 0, why: 'device limit', n: 0, list: new Map(), bad: new Map(), tex: new WeakMap(), fb: new WeakMap(), cur: null, curR: null, sh: 0, vp: [0, 0, 0, 0], sc: [0, 0, 0, 0], vpSet: false, scSet: false, o: {}, biggest: 0 };
/* n, or the cap if that is smaller */
function peCap(n) {
  const c = PE_TEXCAP.cap;
  return c && n > c ? c : n;
}
(function () {
  if (typeof gl === 'undefined' || !gl || typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext))
    return;
  const C = PE_TEXCAP, P = WebGL2RenderingContext.prototype, G = gl, o = C.o;
  if (P.__peTexCap)
    return;
  P.__peTexCap = true;
  for (const k of ['getParameter', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'texSubImage3D', 'texStorage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D',
    'renderbufferStorage', 'renderbufferStorageMultisample', 'framebufferTexture2D', 'framebufferTextureLayer', 'bindFramebuffer', 'viewport', 'scissor', 'readPixels', 'blitFramebuffer'])
    o[k] = P[k];
  C.real = o.getParameter.call(G, G.MAX_TEXTURE_SIZE) || 4096;
  C.real3 = o.getParameter.call(G, G.MAX_3D_TEXTURE_SIZE) || 256;
  C.realCube = o.getParameter.call(G, G.MAX_CUBE_MAP_TEXTURE_SIZE) || C.real;
  C.realRb = o.getParameter.call(G, G.MAX_RENDERBUFFER_SIZE) || C.real;
  const m = typeof location !== 'undefined' ? String(location.hash + '&' + location.search).match(/[#&?]texcap=(\d+)/) : null;
  C.forced = m ? Math.max(64, +m[1]) : 0;
  C.cap = C.forced ? Math.min(C.real, C.forced) : C.real;
  if (C.forced)
    C.why = 'forced by the link (texcap=' + C.forced + ')';
  const BIND = {};
  BIND[G.TEXTURE_2D] = G.TEXTURE_BINDING_2D;
  BIND[G.TEXTURE_2D_ARRAY] = G.TEXTURE_BINDING_2D_ARRAY;
  BIND[G.TEXTURE_3D] = G.TEXTURE_BINDING_3D;
  BIND[G.TEXTURE_CUBE_MAP] = G.TEXTURE_BINDING_CUBE_MAP;
  for (let f = 0; f < 6; f++)
    BIND[G.TEXTURE_CUBE_MAP_POSITIVE_X + f] = G.TEXTURE_BINDING_CUBE_MAP;
  const KIND = {};
  KIND[G.TEXTURE_2D] = 'texture';
  KIND[G.TEXTURE_2D_ARRAY] = 'texture array';
  KIND[G.TEXTURE_3D] = '3D texture';
  KIND[G.TEXTURE_CUBE_MAP] = 'cube map';
  for (let f = 0; f < 6; f++)
    KIND[G.TEXTURE_CUBE_MAP_POSITIVE_X + f] = 'cube map';
  const bound = t => {
    const b = BIND[t];
    return b ? o.getParameter.call(G, b) : null;
  };
  const capOf = t => KIND[t] === 'cube map' ? Math.min(C.cap, C.realCube) : C.cap;
  const shift = (w, h, cap) => {
    let k = 0;
    while ((Math.max(w, h) >> k) > cap)
      k++;
    return k;
  };
  const dn = (v, s) => Math.max(1, v >> s);
  /* who asked: the first named callers above the allocation helpers */
  const SKIP = /texImage|texStorage|renderbufferStorage|compressedTex|^fbo$|^dfbo$|^w$|^note$|^fail$|^who$|^info$|^comp$|^geRT$|RenderTargetManager|TextureManager|^Array\.|^anonymous|^eval|forEach|^new Promise/;
  const who = () => {
    const st = String(new Error().stack || '').split('\n').slice(2), out = [];
    for (const l of st) {
      const mm = l.match(/^\s*at (?:async )?([^\s(]+) \(/) || l.match(/^([^@\s]+)@/);
      if (!mm)
        continue;
      const n = mm[1].replace(/^(HTML\w+|WebGL2RenderingContext)\./, '');
      if (SKIP.test(n) || n.startsWith('P.') || n[0] === '<')
        continue;
      out.push(n);
      if (out.length >= 3)
        break;
    }
    return out.join(' < ') || '(top level)';
  };
  const note = (kind, w, h, k, extra) => {
    C.n++;
    const key = kind + ' ' + w + 'x' + h + (extra || '') + ' -> ' + dn(w, k) + 'x' + dn(h, k) + ' (' + who() + ')', e = C.list.get(key);
    if (e)
      e.n++;
    else if (C.list.size < 64)
      C.list.set(key, { n: 1 });
  };
  const fail = (what) => {
    const key = what + ' (' + who() + ')', e = C.bad.get(key);
    if (e)
      e.n++;
    else if (C.bad.size < 32)
      C.bad.set(key, { n: 1 });
  };
  /* ---------- shrinking pixels on the way in ---------- */
  const COMPS = {};
  COMPS[G.RED] = 1;
  COMPS[G.RED_INTEGER] = 1;
  COMPS[G.DEPTH_COMPONENT] = 1;
  COMPS[G.LUMINANCE] = 1;
  COMPS[G.ALPHA] = 1;
  COMPS[G.RG] = 2;
  COMPS[G.RG_INTEGER] = 2;
  COMPS[G.LUMINANCE_ALPHA] = 2;
  COMPS[G.RGB] = 3;
  COMPS[G.RGB_INTEGER] = 3;
  COMPS[G.RGBA] = 4;
  COMPS[G.RGBA_INTEGER] = 4;
  const INTF = new Set([G.RED_INTEGER, G.RG_INTEGER, G.RGB_INTEGER, G.RGBA_INTEGER]);
  /* src: w x h x d pixels; returns (w>>s) x (h>>s) x d of the same array type. Rows are padded to the unpack alignment as GL reads and expects them. */
  const down = (src, off, w, h, d, s, format, type) => {
    if (!src || !ArrayBuffer.isView(src))
      return null;
    if (src instanceof DataView)
      return null;
    const packed = type === G.UNSIGNED_SHORT_5_6_5 || type === G.UNSIGNED_SHORT_4_4_4_4 || type === G.UNSIGNED_SHORT_5_5_5_1 || type === G.UNSIGNED_INT_2_10_10_10_REV || type === G.UNSIGNED_INT_10F_11F_11F_REV || type === G.UNSIGNED_INT_5_9_9_9_REV || type === G.UNSIGNED_INT_24_8;
    const nc = packed ? 1 : (COMPS[format] || 4), bpe = src.BYTES_PER_ELEMENT, al = o.getParameter.call(G, G.UNPACK_ALIGNMENT) || 4, f = 1 << s, nw = dn(w, s), nh = dn(h, s);
    const rowE = r => Math.ceil(r * nc * bpe / al) * al / bpe, sr = rowE(w), dr = rowE(nw), out = new src.constructor(dr * nh * d);
    const avg = !packed && !INTF.has(format) && nc >= 3 && (type === G.UNSIGNED_BYTE || type === G.FLOAT), fx = Math.min(f, w), fy = Math.min(f, h), inv = 1 / (fx * fy);
    for (let z = 0; z < d; z++) {
      const so = off + z * sr * h, dO = z * dr * nh;
      for (let y = 0; y < nh; y++)
        for (let x = 0; x < nw; x++) {
          const di = dO + y * dr + x * nc, sx = x * f, sy = y * f;
          if (avg) {
            for (let c = 0; c < nc; c++) {
              let a = 0;
              for (let j = 0; j < fy; j++) {
                const row = so + (sy + j) * sr + sx * nc + c;
                for (let i = 0; i < fx; i++)
                  a += src[row + i * nc];
              }
              out[di + c] = a * inv;
            }
          }
          else {
            const si = so + sy * sr + sx * nc;
            for (let c = 0; c < nc; c++)
              out[di + c] = src[si + c];
          }
        }
    }
    return out;
  };
  /* a picture (image, canvas, video frame, ImageData, ImageBitmap) drawn smaller */
  const dimsOf = s => s ? [s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 0, s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 0] : [0, 0];
  const small = (s, w, h, k) => {
    const c = document.createElement('canvas');
    c.width = dn(w, k);
    c.height = dn(h, k);
    const x = c.getContext('2d');
    if (typeof ImageData !== 'undefined' && s instanceof ImageData) {
      const t = document.createElement('canvas');
      t.width = w;
      t.height = h;
      t.getContext('2d').putImageData(s, 0, 0);
      s = t;
    }
    x.drawImage(s, 0, 0, c.width, c.height);
    return c;
  };
  const isView = v => v && ArrayBuffer.isView(v);
  const info = (target, make, k, w, h) => {
    const t = bound(target);
    if (!t)
      return null;
    if (make) {
      if (k)
        C.tex.set(t, { k, w, h });
      else if (C.tex.has(t))
        C.tex.delete(t);
      return k ? C.tex.get(t) : null;
    }
    return C.tex.get(t) || null;
  };
  const mine = c => c === G;
  /* ---------- making textures ---------- */
  P.texImage2D = function (...a) {
    if (!mine(this))
      return o.texImage2D.apply(this, a);
    const lvl = a[1];
    let w, h, src = null;
    if (a.length === 6) {
      src = a[5];
      [w, h] = dimsOf(src);
    }
    else {
      w = a[3];
      h = a[4];
    }
    if (w > C.biggest)
      C.biggest = w;
    if (h > C.biggest)
      C.biggest = h;
    let k = 0, I = null;
    if (lvl === 0) {
      k = shift(w, h, capOf(a[0]));
      if (k || C.n) {
        I = info(a[0], true, k, w, h);
        if (k)
          note(KIND[a[0]] || 'texture', w, h, k);
      }
    }
    else if (C.n) {
      I = info(a[0]);
      k = I ? I.k : 0;
    }
    if (!k)
      return o.texImage2D.apply(this, a);
    if (lvl >= k) {
      a[1] = lvl - k;
      return o.texImage2D.apply(this, a);
    } /* a mip level that already fits: it becomes the new top (or a lower level) as it is */
    const s = k - lvl;
    a[1] = 0;
    if (a.length === 6) {
      a[5] = small(src, w, h, s);
      return o.texImage2D.apply(this, a);
    }
    if (isView(a[8])) {
      const d = down(a[8], a[9] || 0, w, h, 1, s, a[6], a[7]);
      if (!d) {
        fail('texture ' + w + 'x' + h + ': pixels of a kind that cannot be shrunk');
        return;
      }
      a[8] = d;
      a.length = 9;
    }
    else if (a[8] && typeof a[8] === 'object') {
      a[8] = small(a[8], w, h, s);
    }
    a[3] = dn(w, s);
    a[4] = dn(h, s);
    return o.texImage2D.apply(this, a);
  };
  P.texSubImage2D = function (...a) {
    if (!C.n || !mine(this))
      return o.texSubImage2D.apply(this, a);
    const I = info(a[0]);
    if (!I)
      return o.texSubImage2D.apply(this, a);
    const lvl = a[1], k = I.k;
    if (lvl >= k) {
      a[1] = lvl - k;
      return o.texSubImage2D.apply(this, a);
    }
    const s = k - lvl;
    a[1] = 0;
    a[2] >>= s;
    a[3] >>= s;
    if (a.length === 7) {
      const [w, h] = dimsOf(a[6]);
      a[6] = small(a[6], w, h, s);
      return o.texSubImage2D.apply(this, a);
    }
    const w = a[4], h = a[5];
    if (isView(a[8])) {
      const d = down(a[8], a[9] || 0, w, h, 1, s, a[6], a[7]);
      if (!d) {
        fail('texture update ' + w + 'x' + h + ': pixels of a kind that cannot be shrunk');
        return;
      }
      a[8] = d;
      a.length = 9;
    }
    else if (a[8] && typeof a[8] === 'object')
      a[8] = small(a[8], w, h, s);
    a[4] = dn(w, s);
    a[5] = dn(h, s);
    return o.texSubImage2D.apply(this, a);
  };
  P.texStorage2D = function (target, levels, internal, w, h) {
    if (!mine(this))
      return o.texStorage2D.call(this, target, levels, internal, w, h);
    if (w > C.biggest)
      C.biggest = w;
    if (h > C.biggest)
      C.biggest = h;
    const k = shift(w, h, capOf(target));
    if (k || C.n)
      info(target, true, k, w, h);
    if (!k)
      return o.texStorage2D.call(this, target, levels, internal, w, h);
    note(KIND[target] || 'texture', w, h, k);
    const nw = dn(w, k), nh = dn(h, k);
    return o.texStorage2D.call(this, target, Math.max(1, Math.min(levels - k, Math.floor(Math.log2(Math.max(nw, nh))) + 1)), internal, nw, nh);
  };
  const tooDeep = (target, d) => {
    if (target === G.TEXTURE_3D && d > C.real3) {
      fail('3D texture ' + d + ' deep: over the device\'s 3D limit ' + C.real3);
      return true;
    }
    return false;
  };
  P.texStorage3D = function (target, levels, internal, w, h, d) {
    if (!mine(this))
      return o.texStorage3D.call(this, target, levels, internal, w, h, d);
    if (w > C.biggest)
      C.biggest = w;
    if (h > C.biggest)
      C.biggest = h;
    const is3 = target === G.TEXTURE_3D, k = is3 ? 0 : shift(w, h, capOf(target));
    if (is3 && (Math.max(w, h) > Math.min(C.real3, C.cap) || tooDeep(target, d)))
      fail('3D texture ' + w + 'x' + h + 'x' + d + ': 3D textures are not clamped');
    if (k || C.n)
      info(target, true, k, w, h);
    if (!k)
      return o.texStorage3D.call(this, target, levels, internal, w, h, d);
    note(KIND[target] || 'texture array', w, h, k, 'x' + d);
    const nw = dn(w, k), nh = dn(h, k);
    return o.texStorage3D.call(this, target, Math.max(1, Math.min(levels - k, Math.floor(Math.log2(Math.max(nw, nh))) + 1)), internal, nw, nh, d);
  };
  P.texImage3D = function (...a) {
    if (!mine(this))
      return o.texImage3D.apply(this, a);
    const lvl = a[1], w = a[3], h = a[4], d = a[5], is3 = a[0] === G.TEXTURE_3D;
    if (w > C.biggest)
      C.biggest = w;
    if (h > C.biggest)
      C.biggest = h;
    let k = 0, I = null;
    if (lvl === 0) {
      k = is3 ? 0 : shift(w, h, capOf(a[0]));
      if (is3 && Math.max(w, h) > Math.min(C.real3, C.cap))
        fail('3D texture ' + w + 'x' + h + 'x' + d + ': 3D textures are not clamped');
      if (k || C.n) {
        I = info(a[0], true, k, w, h);
        if (k)
          note(KIND[a[0]] || 'texture array', w, h, k, 'x' + d);
      }
    }
    else if (C.n) {
      I = info(a[0]);
      k = I ? I.k : 0;
    }
    if (!k)
      return o.texImage3D.apply(this, a);
    if (lvl >= k) {
      a[1] = lvl - k;
      return o.texImage3D.apply(this, a);
    }
    const s = k - lvl;
    a[1] = 0;
    if (isView(a[9])) {
      const q = down(a[9], a[10] || 0, w, h, d, s, a[7], a[8]);
      if (!q) {
        fail('texture array ' + w + 'x' + h + ': pixels of a kind that cannot be shrunk');
        return;
      }
      a[9] = q;
      a.length = 10;
    }
    else if (a[9] && typeof a[9] === 'object')
      a[9] = small(a[9], w, h, s);
    a[3] = dn(w, s);
    a[4] = dn(h, s);
    return o.texImage3D.apply(this, a);
  };
  P.texSubImage3D = function (...a) {
    if (!C.n || !mine(this))
      return o.texSubImage3D.apply(this, a);
    const I = info(a[0]);
    if (!I)
      return o.texSubImage3D.apply(this, a);
    const lvl = a[1], k = I.k;
    if (lvl >= k) {
      a[1] = lvl - k;
      return o.texSubImage3D.apply(this, a);
    }
    const s = k - lvl, w = a[5], h = a[6], d = a[7];
    a[1] = 0;
    a[2] >>= s;
    a[3] >>= s;
    if (isView(a[10])) {
      const q = down(a[10], a[11] || 0, w, h, d, s, a[8], a[9]);
      if (!q) {
        fail('texture array update ' + w + 'x' + h + ': pixels of a kind that cannot be shrunk');
        return;
      }
      a[10] = q;
      a.length = 11;
    }
    else if (a[10] && typeof a[10] === 'object')
      a[10] = small(a[10], w, h, s);
    a[5] = dn(w, s);
    a[6] = dn(h, s);
    return o.texSubImage3D.apply(this, a);
  };
  /* compressed blocks cannot be shrunk here: the levels that are too big are left out and the first one that fits becomes the top */
  const comp = (name, sub, three) => {
    P[name] = function (...a) {
      if (!mine(this))
        return o[name].apply(this, a);
      const lvl = a[1];
      let k = 0, I = null;
      if (!sub) {
        const w = a[3], h = a[4];
        if (w > C.biggest)
          C.biggest = w;
        if (h > C.biggest)
          C.biggest = h;
        if (lvl === 0) {
          k = shift(w, h, capOf(a[0]));
          if (k || C.n) {
            I = info(a[0], true, k, w, h);
            if (k) {
              I.comp = true;
              I.got = false;
              I.name = w + 'x' + h;
              note('compressed ' + (KIND[a[0]] || 'texture'), w, h, k);
              C.comp = (C.comp || []);
              C.comp.push(I);
            }
          }
        }
        else if (C.n) {
          I = info(a[0]);
          k = I ? I.k : 0;
        }
      }
      else if (C.n) {
        I = info(a[0]);
        k = I ? I.k : 0;
      }
      if (!k)
        return o[name].apply(this, a);
      if (lvl < k)
        return; /* too big: left out */
      if (I)
        I.got = true;
      a[1] = lvl - k;
      return o[name].apply(this, a);
    };
  };
  comp('compressedTexImage2D', false);
  comp('compressedTexSubImage2D', true);
  comp('compressedTexImage3D', false);
  comp('compressedTexSubImage3D', true);
  /* ---------- render buffers and framebuffers ---------- */
  P.renderbufferStorage = function (target, internal, w, h) {
    if (!mine(this))
      return o.renderbufferStorage.call(this, target, internal, w, h);
    const k = shift(w, h, Math.min(C.cap, C.realRb));
    if (k)
      note('render buffer', w, h, k);
    return o.renderbufferStorage.call(this, target, internal, dn(w, k), dn(h, k));
  };
  P.renderbufferStorageMultisample = function (target, n, internal, w, h) {
    if (!mine(this))
      return o.renderbufferStorageMultisample.call(this, target, n, internal, w, h);
    const k = shift(w, h, Math.min(C.cap, C.realRb));
    if (k)
      note('render buffer', w, h, k);
    return o.renderbufferStorageMultisample.call(this, target, n, internal, dn(w, k), dn(h, k));
  };
  const apply = () => {
    const s = C.sh, v = C.vp, c = C.sc;
    if (C.vpSet)
      o.viewport.call(G, v[0] >> s, v[1] >> s, dn(v[2], s), dn(v[3], s));
    if (C.scSet)
      o.scissor.call(G, c[0] >> s, c[1] >> s, dn(c[2], s), dn(c[3], s));
  };
  const fbOf = t => t === G.READ_FRAMEBUFFER ? C.curR : C.cur;
  /* a framebuffer on a clamped texture remembers by how much; a mip level asked for moves down with the texture's levels */
  const attach = (target, att, tex, level) => {
    const I = tex ? C.tex.get(tex) : null, k = I ? I.k : 0, f = fbOf(target), s = Math.max(0, k - level);
    if (f && (s || (att === G.COLOR_ATTACHMENT0 && C.fb.has(f)))) {
      C.fb.set(f, s);
      if (f === C.cur && C.sh !== s) {
        C.sh = s;
        apply();
      }
    }
    return Math.max(0, level - k);
  };
  P.framebufferTexture2D = function (target, att, textarget, tex, level) {
    if (!C.n || !mine(this))
      return o.framebufferTexture2D.call(this, target, att, textarget, tex, level);
    return o.framebufferTexture2D.call(this, target, att, textarget, tex, attach(target, att, tex, level || 0));
  };
  P.framebufferTextureLayer = function (target, att, tex, level, layer) {
    if (!C.n || !mine(this))
      return o.framebufferTextureLayer.call(this, target, att, tex, level, layer);
    return o.framebufferTextureLayer.call(this, target, att, tex, attach(target, att, tex, level || 0), layer);
  };
  P.bindFramebuffer = function (target, fb) {
    o.bindFramebuffer.call(this, target, fb);
    if (!mine(this))
      return;
    fb = fb || null;
    if (target !== G.READ_FRAMEBUFFER)
      C.cur = fb;
    if (target !== G.DRAW_FRAMEBUFFER)
      C.curR = fb;
    if (C.n && target !== G.READ_FRAMEBUFFER) {
      const s = fb ? (C.fb.get(fb) || 0) : 0;
      if (s !== C.sh) {
        C.sh = s;
        apply();
      }
    }
  };
  P.viewport = function (x, y, w, h) {
    if (!mine(this))
      return o.viewport.call(this, x, y, w, h);
    const v = C.vp;
    v[0] = x;
    v[1] = y;
    v[2] = w;
    v[3] = h;
    C.vpSet = true;
    const s = C.sh;
    if (s)
      o.viewport.call(this, x >> s, y >> s, dn(w, s), dn(h, s));
    else
      o.viewport.call(this, x, y, w, h);
  };
  P.scissor = function (x, y, w, h) {
    if (!mine(this))
      return o.scissor.call(this, x, y, w, h);
    const v = C.sc;
    v[0] = x;
    v[1] = y;
    v[2] = w;
    v[3] = h;
    C.scSet = true;
    const s = C.sh;
    if (s)
      o.scissor.call(this, x >> s, y >> s, dn(w, s), dn(h, s));
    else
      o.scissor.call(this, x, y, w, h);
  };
  /* reading back from a clamped target: read the smaller area and spread it over the array that was asked for (nearest) */
  P.readPixels = function (...a) {
    if (!C.n || !mine(this))
      return o.readPixels.apply(this, a);
    const s = C.curR ? (C.fb.get(C.curR) || 0) : 0;
    if (!s)
      return o.readPixels.apply(this, a);
    const [x, y, w, h, format, type, dst] = a, off = a[7] || 0, nw = dn(w, s), nh = dn(h, s);
    if (!isView(dst)) {
      a[0] = x >> s;
      a[1] = y >> s;
      a[2] = nw;
      a[3] = nh;
      return o.readPixels.apply(this, a);
    }
    const nc = COMPS[format] || 4, tmp = new dst.constructor(nw * nh * nc);
    const al = o.getParameter.call(G, G.PACK_ALIGNMENT);
    if (al !== 1)
      this.pixelStorei(G.PACK_ALIGNMENT, 1);
    o.readPixels.call(this, x >> s, y >> s, nw, nh, format, type, tmp);
    if (al !== 1)
      this.pixelStorei(G.PACK_ALIGNMENT, al);
    const rowE = Math.ceil(w * nc * dst.BYTES_PER_ELEMENT / al) * al / dst.BYTES_PER_ELEMENT;
    for (let j = 0; j < h; j++) {
      const sj = Math.min(nh - 1, j >> s);
      for (let i = 0; i < w; i++) {
        const si = (sj * nw + Math.min(nw - 1, i >> s)) * nc, di = off + j * rowE + i * nc;
        for (let c = 0; c < nc; c++)
          dst[di + c] = tmp[si + c];
      }
    }
  };
  P.blitFramebuffer = function (a0, a1, a2, a3, b0, b1, b2, b3, mask, filter) {
    if (!C.n || !mine(this))
      return o.blitFramebuffer.call(this, a0, a1, a2, a3, b0, b1, b2, b3, mask, filter);
    const r = C.curR ? (C.fb.get(C.curR) || 0) : 0, d = C.cur ? (C.fb.get(C.cur) || 0) : 0;
    return o.blitFramebuffer.call(this, a0 >> r, a1 >> r, Math.max((a0 >> r) + 1, a2 >> r), Math.max((a1 >> r) + 1, a3 >> r), b0 >> d, b1 >> d, Math.max((b0 >> d) + 1, b2 >> d), Math.max((b1 >> d) + 1, b3 >> d), mask, filter);
  };
  P.getParameter = function (p) {
    if (C.sh && mine(this)) {
      if (p === G.VIEWPORT && C.vpSet)
        return new Int32Array(C.vp);
      if (p === G.SCISSOR_BOX && C.scSet)
        return new Int32Array(C.sc);
    } /* on a clamped target the viewport reads back as it was asked for */
    if (mine(this) && C.cap < C.real) {
      if (p === G.MAX_TEXTURE_SIZE)
        return C.cap;
      if (p === G.MAX_CUBE_MAP_TEXTURE_SIZE)
        return Math.min(C.cap, C.realCube);
      if (p === G.MAX_RENDERBUFFER_SIZE)
        return Math.min(C.cap, C.realRb);
    }
    return o.getParameter.call(this, p);
  };
})();
