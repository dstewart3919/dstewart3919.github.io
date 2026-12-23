/* =====================================================================
   Predator Engine · worldgen · the world cache (worldgen/world_cache.js): class WorldCacheSystem (WorldCache). v180.
   Building a world takes seconds, and most of that is the erosion and the relief bake. The generator gives the same world every time for the same seed and
   settings, so this cache keeps what those two steps made and hands it back when the same world is built again, instead of working it out again.
   erosion  key = a fingerprint of the land just before the erosion (so the world, its seed, size and ocean depth are all in it) plus every setting the
        erosion reads. Holds the eroded heights and the fine relief grids.
   bake     key = the erosion key plus a fingerprint of the finished land and the river map, and the beach settings. Holds the two relief textures' data
        and their 256 copies. One bake is kept with each erosion entry.
   Setting "World cache" (World group): Off (always build), Memory (default: the last few worlds; the one used longest ago goes first), Memory + disk (also
   in IndexedDB, so a world is still there after a reload. A disk read happens before the worker erodes, so a disk hit skips the worker too; the first world
   of a session, and worlds built without the worker, use the memory part only, because they are built at once). "World cache: worlds in memory" sets how many.
   The Report says hit or miss for the last build, the ms it saved, and the totals.
   WorldCache.erode(G,P,E,seed,old,floor)   the generator's erosion step, through the cache (GameEngine.erodeStep calls it)
   WorldCache.ekey / has / diskOn / diskGet  used by the worker path (core/world.js) before it sends the land to the worker
   WorldCache.bakeKey / bakeGet / bakePut / bakeHit   used by GameEngine.reliefBake
   WorldCache.clear()  empties memory and disk. Command: worldcache [clear]
   ===================================================================== */
class WorldCacheSystem extends PESystem {
  static key = 'worldCache';
  static needs = ['terrain', 'water'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('worldgen.cache', { label: 'World cache: a world built again comes from memory or disk', file: 'worldgen/world_cache.js', groups: ['World'] });
    this.mem = new Map();
    this.hits = 0;
    this.misses = 0;
    this.savedTotal = 0;
    this.last = null;
    this.dbp = null;
    this.disk = { reads: 0, hits: 0, writes: 0, err: '' };
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    R.commands.on('worldcache', a => {
      if (a === 'clear')
        this.clear();
      return this.report();
    }, 'worldcache [clear]: world cache hits, misses and ms saved; clear empties memory and disk');
    if (typeof GE !== 'undefined')
      GE.worldCache = a => {
        if (a === 'clear')
          this.clear();
        return this.report();
      };
  }
  mode(P) {
    return (P && P.worldCache) || GE_WC_MODES[1];
  }
  on(P) {
    return this.mode(P) !== GE_WC_MODES[0];
  }
  diskOn(P) {
    return this.mode(P) === GE_WC_MODES[2] && typeof indexedDB !== 'undefined';
  }
  /* two 32-bit hashes over the raw bytes (FNV-1a and a multiply-xorshift), so two different lands practically never share a key */
  hash(A) {
    if (!A)
      return '-';
    const u = new Uint32Array(A.buffer, A.byteOffset, A.byteLength >> 2);
    let a = 2166136261, b = 0x9e3779b9 ^ u.length;
    for (let i = 0; i < u.length; i++) {
      const x = u[i];
      a = Math.imul(a ^ x, 16777619);
      b = Math.imul(b ^ x ^ (b >>> 15), 0x2c1b3c6d);
    }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  ekey(P, E, seed, old, floor) {
    return 'e' + this.hash(E) + '|' + [seed, old, floor, P.erosion, P.reliefRes, P.talus, P.thermal, P.span].join('|');
  }
  has(k, P) {
    return this.on(P) && this.mem.has(k);
  }
  get(k) {
    const e = this.mem.get(k);
    if (e) {
      this.mem.delete(k);
      this.mem.set(k, e);
    }
    return e || null;
  } /* touched: now the most recently used */
  put(k, e, P) {
    this.mem.delete(k);
    this.mem.set(k, e);
    const n = Math.max(1, Math.round(P.worldCacheN ?? 3));
    while (this.mem.size > n)
      this.mem.delete(this.mem.keys().next().value);
  }
  bytes(e) {
    let b = 0;
    const add = a => {
      if (a && a.byteLength)
        b += a.byteLength;
    };
    add(e.E);
    if (e.rel)
      for (const k of ['hi', 'low', 'wear', 'dep'])
        add(e.rel[k]);
    if (e.bake) {
      add(e.bake.G);
      add(e.bake.M);
      for (const k in e.bake.relLow || {})
        add(e.bake.relLow[k]);
    }
    return b;
  }
  /* the erosion step through the cache */
  erode(G, P, E, seed, old, floor) {
    const t0 = performance.now(), k = this.ekey(P, E, seed, old, floor);
    this.R.terrain.wcKey = k;
    if (this.on(P)) {
      const e = this.get(k);
      if (e) {
        E.set(e.E);
        this.R.terrain.rel = e.rel ? { ...e.rel } : null;
        const lk = performance.now() - t0;
        this.last = { t: Date.now(), erosion: 'hit', bake: e.rel ? '?' : 'none', saved: e.ms - lk, lookup: lk };
        this.hits++;
        this.savedTotal += e.ms - lk;
        return;
      }
    }
    this.R.terrain.erodeHi(P, E, seed, old, floor);
    const ms = Math.max(performance.now() - t0, this.R.terrain.rel && this.R.terrain.rel.ms || 0, this.R.terrain.wcWorkMs || 0);
    this.last = { t: Date.now(), erosion: this.on(P) ? 'miss' : 'off', bake: this.R.terrain.rel ? '?' : 'none', saved: 0, lookup: 0, cost: ms };
    if (!this.on(P))
      return;
    this.misses++;
    this.put(k, { E: Float32Array.from(E), rel: this.R.terrain.rel ? { ...this.R.terrain.rel } : null, ms, bake: null }, P);
    this.diskLater(k, P);
  }
  /* the relief bake */
  bakeKey(G, P) {
    if (!this.R.terrain.wcKey || !this.on(P))
      return null;
    return { ek: this.R.terrain.wcKey, bk: this.hash(this.R.terrain.heights) + this.hash(this.R.terrain.RD) + '|' + P.beachH + '|' + (this.R.water.seaBase ? 1 : 0) };
  }
  bakeGet(ck, P) {
    const e = this.mem.get(ck.ek);
    return e && e.bake && e.bake.key === ck.bk ? e.bake : null;
  }
  bakeHit(ck, ms) {
    const e = this.mem.get(ck.ek), s = e && e.bake ? e.bake.ms - ms : 0;
    if (this.last) {
      this.last.bake = 'hit';
      this.last.saved += s;
      this.last.lookup += ms;
    }
    this.savedTotal += s;
  }
  bakePut(ck, b, ms, P) {
    const e = this.mem.get(ck.ek);
    if (this.last)
      this.last.bake = 'miss';
    if (!e)
      return;
    e.bake = { key: ck.bk, ...b, ms };
    this.diskLater(ck.ek, P);
  }
  /* ---------- disk (IndexedDB) ---------- */
  idb() {
    if (!this.dbp)
      this.dbp = new Promise((ok, no) => {
        try {
          const q = indexedDB.open(GE_WC_DB, 1);
          q.onupgradeneeded = () => q.result.createObjectStore('w');
          q.onsuccess = () => ok(q.result);
          q.onerror = () => no(q.error);
        }
        catch (e) {
          no(e);
        }
      });
    return this.dbp;
  }
  /* written a moment later, so the bake made in the same build goes into the same record */
  diskLater(k, P) {
    if (!this.diskOn(P))
      return;
    clearTimeout(this.dT);
    this.dT = setTimeout(() => {
      const e = this.mem.get(k);
      if (e)
        this.diskPut(k, e);
    }, 400);
  }
  diskPut(k, e) {
    this.idb().then(db => {
      const tx = db.transaction('w', 'readwrite'), st = tx.objectStore('w'), ix = st.get('_index');
      ix.onsuccess = () => {
        const I = ix.result || {};
        I[k] = Date.now();
        const ks = Object.keys(I).sort((a, b) => I[a] - I[b]);
        while (ks.length > GE_WC_DISK_MAX) {
          const o = ks.shift();
          delete I[o];
          st.delete(o);
        }
        st.put({ E: e.E, rel: e.rel, ms: e.ms, bake: e.bake }, k);
        st.put(I, '_index');
      };
      tx.oncomplete = () => this.disk.writes++;
      tx.onerror = () => this.disk.err = String(tx.error && tx.error.message || tx.error);
    })
      .catch(err => this.disk.err = String(err && err.message || err));
  }
  /* never rejects: a miss or an error gives null. A hit is put into memory, so the build that follows takes it from there */
  diskGet(k, P) {
    this.disk.reads++;
    return this.idb().then(db => new Promise(ok => {
      const r = db.transaction('w').objectStore('w').get(k);
      r.onsuccess = () => ok(r.result || null);
      r.onerror = () => ok(null);
    }))
      .catch(err => {
      this.disk.err = String(err && err.message || err);
      return null;
    }).then(e => {
      if (e && e.E) {
        this.disk.hits++;
        this.put(k, e, P);
        return e;
      }
      return null;
    });
  }
  clear() {
    this.mem.clear();
    this.hits = this.misses = 0;
    this.savedTotal = 0;
    this.last = null;
    if (this.dbp || typeof indexedDB !== 'undefined')
      this.idb().then(db => db.transaction('w', 'readwrite').objectStore('w').clear()).catch(() => { });
  }
  report() {
    let b = 0;
    for (const e of this.mem.values())
      b += this.bytes(e);
    const L = this.last;
    return { mode: this.mode(state.game_engine && state.game_engine.fx), last: L ? { erosion: L.erosion, bake: L.bake, savedMs: Math.round(L.saved), lookupMs: Math.round(L.lookup), costMs: L.cost ? Math.round(L.cost) : undefined } : null,
      hits: this.hits, misses: this.misses, savedTotalMs: Math.round(this.savedTotal), worlds: this.mem.size, mb: Math.round(b / 1048576), disk: { ...this.disk } };
  }
  line() {
    const r = this.report(), L = r.last;
    if (r.mode === GE_WC_MODES[0])
      return 'world cache: off (every world is built in full)';
    return `world cache (${r.mode}): last build ${L ? `erosion ${L.erosion}, bake ${L.bake}, ` + (L.erosion === 'hit' ? `saved ${L.savedMs} ms (lookup ${L.lookupMs} ms)` : `built in ${L.costMs} ms`) : 'none yet'} · ${r.hits} hits, ${r.misses} misses, ${r.savedTotalMs} ms saved in all · ${r.worlds} worlds in memory (${r.mb} MB)` +
      (r.mode === GE_WC_MODES[2] ? ` · disk: ${r.disk.hits}/${r.disk.reads} reads hit, ${r.disk.writes} writes${r.disk.err ? ', error: ' + r.disk.err : ''}` : '');
  }
}
Object.assign(GameEngine.schema.World, { worldCache: { v: GE_WC_MODES[1], options: GE_WC_MODES, label: 'World cache: a world built again (same seed and settings) reuses its heights and baked maps', keep: true },
  worldCacheN: { v: 3, min: 1, max: 8, step: 1, label: 'World cache: worlds kept in memory (about 35 MB each at the finest erosion grid)', keep: true } });
