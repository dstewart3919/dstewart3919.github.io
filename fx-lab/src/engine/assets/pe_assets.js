/* =====================================================================
   Predator Engine · asset manager (assets/pe_assets.js): class AssetSystem (Assets). One place that fetches, unpacks, decodes and caches what the engine loads.
   Every asset is one entry in one cache, under one key (its address, or a name): its kind, state (loading, ready, failed), bytes, how long it took and how many
   users hold it (reference count). Asking twice gives the same promise: nothing is fetched or decoded twice.
   Assets.load(kind,src,opts)  the one async loader -> Promise of the asset. Kinds:
    'packed'   a Rig & Motion Lab pack (one quoted base64 string of deflated bytes: the cars, the boat) -> ArrayBuffer
    'model'    a model: a pack (.js) or a binary glTF (.glb) read by the model system (Models.glb) -> the reader's object {json, bin, acc, clips, ...}
    'json'     a JSON file (the effect bundles cv/<top>.pack.json go through here)
    'image'    a picture from an address or a data: URL -> a decoded <img> (the effect library's sprite and texture blobs: quarks, three-particles,
           Effekseer, sprite library; the falling leaves)
    'inflate'  base64 text of gzip or deflate bytes -> Uint8Array (the Effekseer pack)
    'buffer' / 'text'   any other file
   Assets.packed(src) / model(src) / json(src) / image(src) / inflate(key,b64,format)   the same, by name
   Assets.bitmap(bytes|Blob,mime,opts)  picture bytes -> Promise of an ImageBitmap, unflipped and unpremultiplied (model textures; opts override)
   Assets.acquire(key) / release(key)   one more or one fewer user. With the setting Assets: unused = Free, an entry nobody holds is dropped (and its
                      GPU part freed); Keep (default, the old behaviour) keeps everything once loaded.
   Assets.pack(name,{kind,total})       a progress handle for something the engine makes itself in steps: .set(done,total,bytes). The ground's texture layers
                      (GameEngine.tx, one layer a frame) are the pack 'ground layers'.
   Assets.progress()                    for a loading screen: {pending, done, total, frac, bytes, what}; Predator.busy() shows "assets 3/5 (60%)"
   Assets.bundles()                     the effect library's embedded data blobs (quarks, three-particles, Effekseer, sprites, wind), their size and
                      how many of their pictures have been decoded
   Assets.report() / line()             every entry; one line for the Report
   Needs: nothing (works before init too, so the effect library can call it). Says on the event bus: asset.fetched {src,bytes}, asset.failed {src,why}.
   ===================================================================== */
/* the embedded blobs, read without eval (each name may be missing in a build without the library) */
const GE_ASSET_GET = { QK_DATA: () => typeof QK_DATA !== 'undefined' ? QK_DATA : undefined, QK_EDITOR: () => typeof QK_EDITOR !== 'undefined' ? QK_EDITOR : undefined, QK_TEX: () => typeof QK_TEX !== 'undefined' ? QK_TEX : undefined,
  QK_LEAF: () => typeof QK_LEAF !== 'undefined' ? QK_LEAF : undefined, TP_EX: () => typeof TP_EX !== 'undefined' ? TP_EX : undefined, TP_TEX: () => typeof TP_TEX !== 'undefined' ? TP_TEX : undefined, EFK_PACK: () => typeof EFK_PACK !== 'undefined' ? EFK_PACK : undefined,
  EFK_TEX: () => typeof EFK_TEX !== 'undefined' ? EFK_TEX : undefined, SPRITE_TEX: () => typeof SPRITE_TEX !== 'undefined' ? SPRITE_TEX : undefined, KENNEY_NAMES: () => typeof KENNEY_NAMES !== 'undefined' ? KENNEY_NAMES : undefined,
  SUZANNE: () => typeof SUZANNE !== 'undefined' ? SUZANNE : undefined, WIND_DATA: () => typeof WIND_DATA !== 'undefined' ? WIND_DATA : undefined };
const GE_ASSET_BUNDLES = { quarks: ['QK_DATA', 'QK_EDITOR', 'QK_TEX', 'QK_LEAF'], 'three-particles': ['TP_EX', 'TP_TEX'], effekseer: ['EFK_PACK', 'EFK_TEX'], sprites: ['SPRITE_TEX', 'KENNEY_NAMES', 'SUZANNE'], wind: ['WIND_DATA'] };
class AssetSystem extends PESystem {
  static key = 'assets';
  static needs = ['events', 'texcomp'];
  static uses = ['textures', 'models', 'commands']; /* asked for when they are there */
  constructor() {
    super('assets', { label: 'Asset manager: one loader, one cache, reference counts, progress', file: 'assets/pe_assets.js', groups: ['Resources'] });
    this.cache = new Map();
    this.info = new Map();
    this.loading = 0;
    this.started = 0;
    this.finished = 0;
    this.bytesIn = 0;
    this.bitmaps = 0;
    this.freed = 0;
    this.policy = 'Keep';
    this.imgOwner = new Map();
  }
  init(R) {
    this.R = R;
    R.core.busyIf('assets', () => {
      const p = this.progress();
      return p.pending ? `assets ${p.done}/${p.total} (${Math.round(p.frac * 100)}%)` : '';
    });
    if (typeof GE_EVENTS !== 'undefined')
      for (const e of ['asset.failed'])
        if (!GE_EVENTS.includes(e))
          GE_EVENTS.push(e);
    Predator.step('assets', 'asset manager: the unused-asset policy is read', (dt, t, P) => {
      const pol = P.assetUnused === 'Free' ? 'Free' : 'Keep';
      if (pol !== this.policy) {
        this.policy = pol;
        if (pol === 'Free')
          this.sweep();
      }
    }, 5);
    this.groundPack(R.engine);
    this.bundles();
    R.commands.on('assets', a => a === 'bundles' ? this.bundles() : a === 'progress' ? this.progress() : this.report(), 'assets [bundles|progress]: every asset the manager holds (kind, state, bytes, users, ms)');
    Object.assign(GE, { /* GE.assets(): every asset the manager has fetched */ assets: () => this.report(), assetProgress: () => this.progress(), assetBundles: () => this.bundles() });
  }
  /* the ground's texture layers (materials/render.js texStep, one layer a frame): one texture pack here, with its progress and size; its two arrays named in the texture manager */
  groundPack(G) {
    if (!G || typeof this.R.texcomp.texStep !== 'function')
      return;
    const ts = this.R.core.hook('texStep'), S = this, gp = { done: 0, total: 0 };
    let pk = null;
    this.R.core.hook('texStep', function (P) {
      const r = ts.call(this, P), X = this.tx;
      if (X && X.queue && X.res) {
        const q = X.queue.length;
        if (r) {
          if (gp.done >= gp.total) {
            gp.done = 0;
            gp.total = 0;
          }
          gp.done++;
          gp.total = Math.max(gp.total, gp.done + q);
        }
        else if (!q)
          gp.done = gp.total;
        if (S.R.textures) {
          if (this.matT)
            S.R.textures.tag(this.matT, 'ground layers (albedo, height)');
          if (this.matT2)
            S.R.textures.tag(this.matT2, 'ground layers (normal, roughness, occlusion)');
        }
        (pk || (pk = S.pack('ground layers', { kind: 'texture pack', total: GE_NL }))).set(gp.done, gp.total, Math.round(X.res * X.res * 4 * GE_NL * 2 * 4 / 3));
      }
      return r;
    });
  }
  say(name, d) {
    const E = this.R && this.R.events;
    if (E)
      E.emit(name, d);
  }
  /* ---------- the one loader ---------- */
  load(kind, src, opts = {}) {
    const key = opts.key || src;
    let I = this.info.get(key);
    if (I && this.cache.has(key)) {
      I.refs++;
      return this.cache.get(key);
    }
    I = { key, src: typeof src === 'string' && src.startsWith('data:') ? src.slice(0, 40) + '…' : src, kind: opts.label || kind, bytes: 0, got: 0, size: 0, state: 'loading', refs: 1, ms: 0, t0: performance.now(), free: null, value: null };
    if (!this.loading) {
      this.rs = 0;
      this.rf = 0;
    }
    this.info.set(key, I);
    this.loading++;
    this.started++;
    this.rs++;
    const p = (async () => {
      try {
        const v = await this.fetchKind(kind, src, I, opts);
        I.state = 'ready';
        I.value = v;
        I.ms = +(performance.now() - I.t0).toFixed(1);
        this.bytesIn += I.bytes;
        if (kind !== 'image')
          this.say('asset.fetched', { src: String(I.src), bytes: I.bytes });
        return v;
      }
      catch (e) {
        I.state = 'failed';
        I.why = String(e && e.message || e).slice(0, 120);
        this.cache.delete(key);
        this.say('asset.failed', { src: String(I.src), why: I.why });
        throw e;
      }
      finally {
        this.loading--;
        this.finished++;
        this.rf++;
      }
    })();
    this.cache.set(key, p);
    return p;
  }
  async fetchKind(kind, src, I, opts) {
    if (kind === 'image')
      return this.decodeImage(src, I);
    if (kind === 'inflate') {
      const s = atob(src), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++)
        u[i] = s.charCodeAt(i);
      const out = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream(opts.format || 'gzip'))).arrayBuffer());
      I.bytes = out.byteLength;
      return out;
    }
    if (kind === 'model') {
      const buf = /\.glb(\?|$)/i.test(src) ? await this.load('buffer', src) : await this.load('packed', src);
      const M = (this.R.models ? this.R.models : this.R.models).glb(buf);
      M.src = src;
      I.bytes = buf.byteLength;
      I.clips = (M.clips || []).length;
      return M;
    }
    const r = await fetch(src);
    if (!r.ok)
      throw new Error(src + ' ' + r.status);
    if (kind === 'json') {
      const t = await this.readText(r, I);
      I.bytes = t.length;
      return JSON.parse(t);
    }
    if (kind === 'text') {
      const t = await this.readText(r, I);
      I.bytes = t.length;
      return t;
    }
    if (kind === 'buffer') {
      const b = await r.arrayBuffer();
      I.bytes = b.byteLength;
      return b;
    }
    if (kind === 'packed') {
      if (typeof DecompressionStream === 'undefined')
        throw new Error('this browser cannot unpack the model');
      const txt = await this.readText(r, I), b64 = txt.slice(txt.indexOf('"') + 1, txt.lastIndexOf('"')), s = atob(b64), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++)
        u[i] = s.charCodeAt(i);
      const buf = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
      I.bytes = buf.byteLength;
      return buf;
    }
    throw new Error('unknown asset kind ' + kind);
  }
  /* text read in chunks, so the progress counts bytes as they arrive */
  async readText(r, I) {
    I.size = +(r.headers.get('content-length') || 0);
    if (!r.body || !r.body.getReader)
      return r.text();
    const rd = r.body.getReader(), parts = [];
    for (;;) {
      const { done, value } = await rd.read();
      if (done)
        break;
      parts.push(value);
      I.got += value.byteLength;
    }
    const all = new Uint8Array(I.got);
    let o = 0;
    for (const p of parts) {
      all.set(p, o);
      o += p.byteLength;
    }
    return new TextDecoder().decode(all);
  }
  decodeImage(src, I) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        I.bytes = (im.naturalWidth * im.naturalHeight * 4) || 0;
        I.dims = im.naturalWidth + 'x' + im.naturalHeight;
        res(im);
      };
      im.onerror = () => rej(new Error('picture could not be decoded'));
      im.src = src;
    });
  }
  /* ---------- by name ---------- */
  packed(src) {
    return this.load('packed', src, { label: 'packed model' });
  }
  model(src) {
    return this.load('model', src, { key: 'model:' + src, label: 'model (glTF)' });
  }
  json(src, label) {
    return this.load('json', src, { label: label || 'json' });
  }
  image(src, label) {
    const k = this.imgOwner.get(src);
    return this.load('image', src, { label: label || k || 'picture' });
  }
  inflate(key, b64, format) {
    return this.load('inflate', b64, { key, format, label: 'packed data (' + (format || 'gzip') + ')' });
  }
  bitmap(bytes, mime, opts) {
    this.bitmaps++;
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime || 'image/webp' });
    return createImageBitmap(blob, opts || { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(blob));
  }
  /* ---------- users ---------- */
  acquire(key) {
    const I = this.info.get(key);
    if (I)
      I.refs++;
    return I ? I.refs : 0;
  }
  release(key) {
    const I = this.info.get(key);
    if (!I)
      return 0;
    I.refs = Math.max(0, I.refs - 1);
    if (!I.refs && this.policy === 'Free')
      this.drop(key);
    return I.refs;
  }
  drop(key) {
    const I = this.info.get(key);
    if (!I || I.state === 'loading')
      return false;
    try {
      if (I.free)
        I.free(I.value);
    }
    catch (e) { }
    this.cache.delete(key);
    this.info.delete(key);
    this.freed++;
    return true;
  }
  sweep() {
    let n = 0;
    for (const [k, I] of [...this.info])
      if (!I.refs && I.kind !== 'texture pack' && this.drop(k))
        n++;
    return n;
  }
  /* ---------- something made in steps (a texture pack) ---------- */
  pack(name, o = {}) {
    const key = 'pack:' + name;
    let I = this.info.get(key);
    if (!I) {
      I = { key, src: name, kind: o.kind || 'texture pack', bytes: 0, done: 0, total: o.total || 0, state: 'loading', refs: 1, ms: 0, t0: performance.now() };
      this.info.set(key, I);
    }
    const S = this;
    return { set(done, total, bytes) {
        if (total !== undefined)
          I.total = total;
        I.done = done;
        if (bytes !== undefined)
          I.bytes = bytes;
        const st = I.done >= I.total ? 'ready' : 'loading';
        if (st === 'loading' && I.state === 'ready')
          I.t0 = performance.now();
        if (st === 'ready' && I.state !== 'ready')
          I.ms = +(performance.now() - I.t0).toFixed(1);
        I.state = st;
        return I;
      }, info: I };
  }
  /* ---------- for a loading screen ---------- */
  progress() {
    let pending = this.loading, done = this.loading ? this.rf : 0, total = this.loading ? this.rs : 0, got = 0, size = 0;
    const what = [];
    for (const I of this.info.values()) {
      if (I.state !== 'loading')
        continue;
      if (I.kind === 'texture pack') {
        pending++;
        total += I.total;
        done += I.done;
        what.push(I.src + ' ' + I.done + '/' + I.total);
      }
      else {
        got += I.got || 0;
        size += I.size || 0;
        what.push(String(I.src));
      }
    }
    if (!pending)
      return { pending: 0, done: this.finished, total: this.started, frac: 1, bytes: this.bytesIn, what: [] };
    const part = size ? Math.min(.99, got / size) : 0;
    return { pending, done, total, frac: Math.max(0, Math.min(1, (done + part) / Math.max(1, total))), bytes: this.bytesIn + got, what: what.slice(0, 4) };
  }
  /* ---------- the effect library's data blobs ---------- */
  bundles() {
    const out = [];
    for (const [name, parts] of Object.entries(GE_ASSET_BUNDLES)) {
      let bytes = 0, pics = 0, decoded = 0, have = [];
      for (const g of parts) {
        const v = GE_ASSET_GET[g] && GE_ASSET_GET[g]();
        if (v === undefined)
          continue;
        have.push(g);
        const walk = (x, d) => {
          if (typeof x === 'string') {
            bytes += x.length;
            if (/^(A\|)?data:image\//.test(x)) {
              pics++;
              const s = x.startsWith('A|') ? x.slice(2) : x;
              if (!this.imgOwner.has(s))
                this.imgOwner.set(s, 'effect picture (' + name + ')');
              if (this.info.has(s) && this.info.get(s).state === 'ready')
                decoded++;
            }
          }
          else if (x && typeof x === 'object' && d < 3)
            for (const k in x)
              walk(x[k], d + 1);
        };
        walk(v, 0);
      }
      out.push({ bundle: name, parts: have, mb: +(bytes / 1048576).toFixed(2), pictures: pics, decoded });
    }
    return this.bundleList = out;
  }
  report() {
    return [...this.info.values()].map(i => {
      const o = { ...i };
      delete o.value;
      delete o.free;
      delete o.t0;
      return o;
    });
  }
  line() {
    let n = 0, ready = 0, failed = 0, bytes = 0, refs = 0;
    const kinds = {};
    for (const I of this.info.values()) {
      n++;
      if (I.state === 'ready')
        ready++;
      if (I.state === 'failed')
        failed++;
      bytes += I.bytes || 0;
      refs += I.refs || 0;
      kinds[I.kind] = (kinds[I.kind] || 0) + 1;
    }
    const p = this.progress(), B = this.bundles();
    return `assets (asset manager): ${n} in the cache (${ready} ready, ${failed} failed${p.pending ? ', ' + p.pending + ' loading ' + Math.round(p.frac * 100) + '%' : ''}) · ${(bytes / 1048576).toFixed(1)} MB · ${refs} users · ${Object.entries(kinds).map(([k, v]) => k + ' ' + v).join(', ') || 'none yet'} · unused: ${this.policy}${this.freed ? ' (' + this.freed + ' freed)' : ''} · effect bundles ${B.map(b => b.bundle + ' ' + b.mb + ' MB' + (b.pictures ? ' (' + b.decoded + '/' + b.pictures + ' pictures decoded)' : '')).join(', ')}`;
  }
}
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { assetUnused: { v: 'Keep', options: ['Keep', 'Free'], label: 'Assets: unused (Keep = everything stays once loaded, as before; Free = dropped when nobody holds it)' } });
