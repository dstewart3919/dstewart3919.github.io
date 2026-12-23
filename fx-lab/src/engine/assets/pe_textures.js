/* =====================================================================
   Predator Engine · texture manager (assets/pe_textures.js): class TextureManager (TexMgr). What every texture on the GPU costs, and one way to make and free one.
   Tracking: from the moment this file loads, every texture and render buffer the page's WebGL context sizes is counted, whoever made it (the engine, the
   effect library, the WebGPU bridge): texImage2D/3D, texStorage2D/3D, compressed uploads, copyTexImage2D, generateMipmap, renderbufferStorage, and the
   deletes. The size comes from the format and the dimensions (each mip level, cube face and layer; mipmaps made by generateMipmap add a third), so the
   totals are what the driver has to keep, not an estimate from the settings. A texture the page drops without deleting is taken off when the browser
   collects it. Grouped by a label: TexMgr.tag(tex,'ground layers') names one; unnamed ones are grouped by kind, size and format.
   TexMgr.create(name,{w,h,depth,target:'2d'|'array'|'3d',internal,format,type,data,filter,wrap,mips}) -> {tex,w,h,name,bytes,free()}   a managed texture
   TexMgr.free(texOrHandle)   delete it (and take it off the books)
   TexMgr.tag(tex,name)     name a texture made elsewhere (one-line hooks in the systems that own big textures)
   TexMgr.bytesOf(internal,type,format)   bytes per pixel of a format
   TexMgr.stats() / line()    alive, MB, by kind, made/deleted/collected, the biggest groups; GE.textures()
   Setting Resources: texture tracking (on by default; off, the calls go straight through and the totals stop).
   ===================================================================== */
const GE_TXM = (() => {
  const C = typeof WebGL2RenderingContext !== 'undefined' ? WebGL2RenderingContext : null;
  if (!C)
    return null;
  const B = {};
  const put = (names, b) => {
    for (const n of names)
      if (C[n] !== undefined)
        B[C[n]] = b;
  };
  put(['R8', 'R8I', 'R8UI', 'R8_SNORM', 'ALPHA', 'LUMINANCE', 'STENCIL_INDEX8'], 1);
  put(['RG8', 'RG8I', 'RG8UI', 'RG8_SNORM', 'R16F', 'R16I', 'R16UI', 'LUMINANCE_ALPHA', 'DEPTH_COMPONENT16', 'RGB565', 'RGBA4', 'RGB5_A1'], 2);
  put(['RGB8', 'SRGB8', 'RGB8I', 'RGB8UI', 'RGB8_SNORM', 'RGBA8', 'SRGB8_ALPHA8', 'RGBA8I', 'RGBA8UI', 'RGBA8_SNORM', 'RG16F', 'RG16I', 'RG16UI', 'R32F', 'R32I', 'R32UI', 'R11F_G11F_B10F', 'RGB9_E5', 'RGB10_A2', 'RGB10_A2UI', 'DEPTH_COMPONENT24', 'DEPTH24_STENCIL8', 'DEPTH_COMPONENT32F', 'DEPTH_STENCIL', 'DEPTH_COMPONENT'], 4);
  put(['RGB16F', 'RGB16I', 'RGB16UI', 'RGBA16F', 'RGBA16I', 'RGBA16UI', 'RG32F', 'RG32I', 'RG32UI', 'DEPTH32F_STENCIL8'], 8);
  put(['RGB32F', 'RGB32I', 'RGB32UI', 'RGBA32F', 'RGBA32I', 'RGBA32UI'], 16);
  const N = {};
  for (const n of ['RGBA8', 'SRGB8_ALPHA8', 'RGBA16F', 'RGBA32F', 'R8', 'RG8', 'R16F', 'RG16F', 'R32F', 'RG32F', 'RGB8', 'RGB16F', 'RGB32F', 'R11F_G11F_B10F', 'RGB10_A2', 'DEPTH_COMPONENT16', 'DEPTH_COMPONENT24', 'DEPTH24_STENCIL8', 'DEPTH_COMPONENT32F', 'R32UI', 'RG32UI', 'RGBA32UI', 'RGBA8UI', 'R16UI', 'RGBA', 'RGB', 'LUMINANCE', 'ALPHA'])
    if (C[n] !== undefined)
      N[C[n]] = n;
  const KIND = {};
  KIND[C.TEXTURE_2D] = '2d';
  KIND[C.TEXTURE_3D] = '3d';
  KIND[C.TEXTURE_2D_ARRAY] = 'array';
  for (let f = 0; f < 6; f++)
    KIND[C.TEXTURE_CUBE_MAP_POSITIVE_X + f] = 'cube';
  KIND[C.TEXTURE_CUBE_MAP] = 'cube';
  const BIND = {};
  BIND[C.TEXTURE_2D] = C.TEXTURE_BINDING_2D;
  BIND[C.TEXTURE_3D] = C.TEXTURE_BINDING_3D;
  BIND[C.TEXTURE_2D_ARRAY] = C.TEXTURE_BINDING_2D_ARRAY;
  BIND[C.TEXTURE_CUBE_MAP] = C.TEXTURE_BINDING_CUBE_MAP;
  for (let f = 0; f < 6; f++)
    BIND[C.TEXTURE_CUBE_MAP_POSITIVE_X + f] = C.TEXTURE_BINDING_CUBE_MAP;
  return { C, B, N, KIND, BIND };
})();
class TextureManager extends PESystem {
  static key = 'textures';
  static needs = [];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('assets.textures', { label: 'Texture manager: every texture and render buffer on the GPU, counted', file: 'assets/pe_textures.js', groups: ['Resources'] });
    this.on = true;
    this.rec = new WeakMap();
    this.grp = new Map();
    this.total = 0;
    this.alive = 0;
    this.made = 0;
    this.deleted = 0;
    this.collected = 0;
    this.kinds = { '2d': 0, cube: 0, '3d': 0, array: 0, rb: 0 };
    this.managed = new Set();
    this.reg = typeof FinalizationRegistry !== 'undefined' ? new FinalizationRegistry(r => {
      if (r.bytes || r.counted) {
        this.collected++;
        this.drop(r);
      }
    }) : null;
    this.hook();
  }
  init(R) {
    this.R = R;
    Predator.step('assets.textures', 'texture manager: tracking setting', (dt, t, P) => {
      this.on = P.texTrack !== false;
    }, 6);
    R.commands.on('textures', () => this.stats(), 'textures: every texture and render buffer on the GPU: how many, MB, by kind, the biggest groups');
    GE.textures = () => this.stats();
  }
  bytesOf(internal, type, format) {
    const X = GE_TXM;
    let b = X.B[internal];
    if (b !== undefined && internal !== X.C.RGBA && internal !== X.C.RGB && internal !== X.C.LUMINANCE && internal !== X.C.ALPHA && internal !== X.C.LUMINANCE_ALPHA)
      return b;
    const C = X.C, ch = internal === C.RGBA || internal === C.RGB ? 4 : internal === C.LUMINANCE_ALPHA ? 2 : 1, per = type === C.FLOAT ? 4 : type === C.HALF_FLOAT ? 2 : type === C.UNSIGNED_SHORT_5_6_5 || type === C.UNSIGNED_SHORT_4_4_4_4 || type === C.UNSIGNED_SHORT_5_5_5_1 ? (.5) : 1;
    return Math.max(1, ch * per);
  }
  /* ---------- the books ---------- */
  get(obj, kind) {
    let r = this.rec.get(obj);
    if (!r) {
      r = { kind, lv: new Map(), bytes: 0, w: 0, h: 0, d: 1, fmt: 0, mip: false, store: false, label: '', group: '', counted: true };
      this.rec.set(obj, r);
      this.alive++;
      this.made++;
      if (this.reg)
        this.reg.register(obj, r, r);
    }
    else if (kind && r.kind !== kind)
      r.kind = kind;
    return r;
  }
  groupKey(r) {
    return r.label || (r.kind + ' ' + r.w + 'x' + r.h + (r.d > 1 ? 'x' + r.d : '') + ' ' + (GE_TXM.N[r.fmt] || ('0x' + (r.fmt || 0).toString(16))));
  }
  settle(r) {
    let base = 0, sum = 0, hasUp = false;
    for (const [k, b] of r.lv) {
      sum += b;
      if (k.startsWith('0:'))
        base += b;
      else
        hasUp = true;
    }
    const bytes = Math.round(sum + (r.mip && !r.store && !hasUp ? base / 3 : 0)), g = this.groupKey(r);
    if (r.group && this.grp.has(r.group)) {
      const G = this.grp.get(r.group);
      G.bytes -= r.bytes;
      G.n--;
      if (G.n <= 0)
        this.grp.delete(r.group);
    }
    if (r.kind && this.kinds[r.kind] !== undefined)
      this.kinds[r.kind] += bytes - r.bytes;
    this.total += bytes - r.bytes;
    r.bytes = bytes;
    r.group = g;
    let G = this.grp.get(g);
    if (!G)
      this.grp.set(g, G = { bytes: 0, n: 0 });
    G.bytes += bytes;
    G.n++;
  }
  drop(r) {
    if (!r.counted)
      return;
    r.counted = false;
    this.alive--;
    if (r.group && this.grp.has(r.group)) {
      const G = this.grp.get(r.group);
      G.bytes -= r.bytes;
      G.n--;
      if (G.n <= 0)
        this.grp.delete(r.group);
    }
    if (this.kinds[r.kind] !== undefined)
      this.kinds[r.kind] -= r.bytes;
    this.total -= r.bytes;
    r.bytes = 0;
  }
  bound(ctx, target) {
    const b = GE_TXM.BIND[target];
    return b ? ctx.getParameter(b) : null;
  }
  sized(ctx, target, level, internal, w, h, d, bytes, layerKey) {
    const t = this.bound(ctx, target);
    if (!t)
      return;
    const X = GE_TXM, r = this.get(t, X.KIND[target] || '2d');
    if (level === 0) {
      r.w = w;
      r.h = h;
      r.d = d || 1;
      r.fmt = internal;
    }
    r.lv.set(level + ':' + (layerKey || 0), bytes);
    this.settle(r);
  }
  /* ---------- the hooks (on the WebGL2 prototype, so they sit under every wrapper put on the context later, the GL state cache's included) ---------- */
  hook() {
    const X = GE_TXM;
    if (!X || X.C.prototype.__geTxm)
      return;
    const P = X.C.prototype, S = this, C = X.C;
    P.__geTxm = true;
    const mine = ctx => S.on && typeof gl !== 'undefined' && ctx === gl;
    const wrap = (name, fn) => {
      const o = P[name];
      if (typeof o !== 'function')
        return;
      P[name] = function () {
        const r = o.apply(this, arguments);
        if (mine(this))
          try {
            fn(this, arguments);
          }
          catch (e) { }
        return r;
      };
    };
    const dims = s => s ? [s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 0, s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 0] : [0, 0];
    wrap('texImage2D', (c, a) => {
      let w, h, fmt, type;
      if (a.length === 6) {
        [w, h] = dims(a[5]);
        fmt = a[3];
        type = a[4];
      }
      else {
        w = a[3];
        h = a[4];
        fmt = a[6];
        type = a[7];
      }
      const face = a[0] >= C.TEXTURE_CUBE_MAP_POSITIVE_X && a[0] <= C.TEXTURE_CUBE_MAP_POSITIVE_X + 5 ? a[0] - C.TEXTURE_CUBE_MAP_POSITIVE_X : 0;
      S.sized(c, a[0], a[1], a[2], w, h, 1, w * h * S.bytesOf(a[2], type, fmt), face);
    });
    wrap('texImage3D', (c, a) => {
      const w = a[3], h = a[4], d = a[5];
      S.sized(c, a[0], a[1], a[2], w, h, d, w * h * d * S.bytesOf(a[2], a[8], a[7]));
    });
    wrap('texStorage2D', (c, a) => {
      const t = S.bound(c, a[0]);
      if (!t)
        return;
      const r = S.get(t, X.KIND[a[0]] || '2d'), faces = a[0] === C.TEXTURE_CUBE_MAP ? 6 : 1, bp = S.bytesOf(a[2]);
      r.w = a[3];
      r.h = a[4];
      r.d = 1;
      r.fmt = a[2];
      r.store = true;
      r.lv.clear();
      for (let l = 0, w = a[3], h = a[4]; l < a[1]; l++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1))
        r.lv.set(l + ':0', w * h * bp * faces);
      S.settle(r);
    });
    wrap('texStorage3D', (c, a) => {
      const t = S.bound(c, a[0]);
      if (!t)
        return;
      const r = S.get(t, X.KIND[a[0]] || '3d'), bp = S.bytesOf(a[2]), arr = a[0] === C.TEXTURE_2D_ARRAY;
      r.w = a[3];
      r.h = a[4];
      r.d = a[5];
      r.fmt = a[2];
      r.store = true;
      r.lv.clear();
      for (let l = 0, w = a[3], h = a[4], d = a[5]; l < a[1]; l++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1), d = arr ? d : Math.max(1, d >> 1))
        r.lv.set(l + ':0', w * h * d * bp);
      S.settle(r);
    });
    const cbytes = v => typeof v === 'number' ? v : v && v.byteLength || 0;
    wrap('compressedTexImage2D', (c, a) => {
      const face = a[0] >= C.TEXTURE_CUBE_MAP_POSITIVE_X && a[0] <= C.TEXTURE_CUBE_MAP_POSITIVE_X + 5 ? a[0] - C.TEXTURE_CUBE_MAP_POSITIVE_X : 0;
      S.sized(c, a[0], a[1], a[2], a[3], a[4], 1, (a.length > 8 && a[8] ? a[8] : cbytes(a[6])), face);
    });
    wrap('compressedTexImage3D', (c, a) => {
      S.sized(c, a[0], a[1], a[2], a[3], a[4], a[5], cbytes(a[7]));
    });
    wrap('copyTexImage2D', (c, a) => {
      S.sized(c, a[0], a[1], a[2], a[5], a[6], 1, a[5] * a[6] * S.bytesOf(a[2], C.UNSIGNED_BYTE, C.RGBA));
    });
    wrap('generateMipmap', (c, a) => {
      const t = S.bound(c, a[0]);
      if (!t)
        return;
      const r = S.rec.get(t);
      if (r && !r.mip) {
        r.mip = true;
        S.settle(r);
      }
    });
    wrap('renderbufferStorage', (c, a) => {
      const rb = c.getParameter(C.RENDERBUFFER_BINDING);
      if (!rb)
        return;
      const r = S.get(rb, 'rb');
      r.w = a[2];
      r.h = a[3];
      r.fmt = a[1];
      r.lv.set('0:0', a[2] * a[3] * S.bytesOf(a[1]));
      S.settle(r);
    });
    wrap('renderbufferStorageMultisample', (c, a) => {
      const rb = c.getParameter(C.RENDERBUFFER_BINDING);
      if (!rb)
        return;
      const r = S.get(rb, 'rb');
      r.w = a[3];
      r.h = a[4];
      r.fmt = a[2];
      r.lv.set('0:0', a[3] * a[4] * S.bytesOf(a[2]) * Math.max(1, a[1]));
      S.settle(r);
    });
    const del = (name) => {
      const o = P[name];
      P[name] = function (obj) {
        if (obj && mine(this)) {
          const r = S.rec.get(obj);
          if (r && r.counted) {
            S.deleted++;
            S.drop(r);
            if (S.reg)
              S.reg.unregister(r);
          }
          S.managed.delete(obj);
        }
        return o.apply(this, arguments);
      };
    };
    del('deleteTexture');
    del('deleteRenderbuffer');
  }
  /* ---------- making and freeing ---------- */
  create(name, o = {}) {
    const C = GE_TXM.C, T = o.target === 'array' ? C.TEXTURE_2D_ARRAY : o.target === '3d' ? C.TEXTURE_3D : C.TEXTURE_2D, w = o.w || 1, h = o.h || 1, d = o.depth || 1, internal = o.internal || gl.RGBA8, format = o.format || gl.RGBA, type = o.type || gl.UNSIGNED_BYTE;
    const t = gl.createTexture();
    gl.bindTexture(T, t);
    const flt = o.filter || gl.LINEAR, wrap = o.wrap || gl.CLAMP_TO_EDGE;
    if (T === C.TEXTURE_2D)
      gl.texImage2D(T, 0, internal, w, h, 0, format, type, o.data || null);
    else
      gl.texImage3D(T, 0, internal, w, h, d, 0, format, type, o.data || null);
    if (o.mips) {
      gl.generateMipmap(T);
      gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    else
      gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, flt);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, flt === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap);
    gl.bindTexture(T, null);
    this.tag(t, name);
    this.managed.add(t);
    const S = this, r = this.rec.get(t);
    return { tex: t, w, h, depth: d, name, arr: T === C.TEXTURE_2D_ARRAY, d3: T === C.TEXTURE_3D, get bytes() {
        return r ? r.bytes : 0;
      }, free() {
        S.free(t);
      } };
  }
  free(t) {
    const tex = t && t.tex ? t.tex : t;
    if (tex)
      gl.deleteTexture(tex);
  }
  tag(t, name) {
    const r = t && this.rec.get(t);
    if (!r) {
      if (t) {
        const n = this.get(t, '2d');
        n.label = name;
      }
      return;
    }
    if (r.label !== name) {
      r.label = name;
      this.settle(r);
    }
  }
  stats() {
    const mb = b => +(b / 1048576).toFixed(2), top = [...this.grp.entries()].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 8).map(([g, v]) => ({ group: g, n: v.n, mb: mb(v.bytes) }));
    return { tracking: this.on, alive: this.alive, mb: mb(this.total), byKind: Object.fromEntries(Object.entries(this.kinds).map(([k, v]) => [k, mb(v)])), made: this.made, deleted: this.deleted, collected: this.collected, managed: this.managed.size, biggest: top };
  }
  line() {
    const s = this.stats(), k = s.byKind;
    return `textures (texture manager): ${s.alive} alive · ${s.mb} MB (2D ${k['2d']}, arrays ${k.array}, 3D ${k['3d']}, cube ${k.cube}, render buffers ${k.rb}) · made ${s.made}, deleted ${s.deleted}, collected ${s.collected} · managed ${s.managed} · biggest: ${s.biggest.slice(0, 4).map(b => b.group + (b.n > 1 ? ' x' + b.n : '') + ' ' + b.mb + ' MB').join(', ')}${s.tracking ? '' : ' · tracking OFF'}`;
  }
}
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { texTrack: { v: true, label: 'Texture tracking: count every texture and render buffer on the GPU (Report line "textures")' } });
