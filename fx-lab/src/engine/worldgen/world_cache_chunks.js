/* Predator Engine · worldgen · the world cache's chunk part, for world streaming (worldgen/world_cache_chunks.js): part of WorldCacheSystem (worldgen/world_cache.js). Its own file since v192. */
/* the world cache's chunk part: built chunks by key, the one used longest ago dropped first (setting "World streaming: chunks kept in the cache"); on disk too
   when the cache is Memory + disk (their own index, at most 64 there) */
Object.assign(WorldCacheSystem.prototype, {
  chunkGet(k, P) {
    if (!this.on(P))
      return null;
    const M = this.cmem || (this.cmem = new Map()), e = M.get(k);
    if (e) {
      M.delete(k);
      M.set(k, e);
      this.chits = (this.chits || 0) + 1;
    }
    return e || null;
  },
  chunkPut(k, e, P) {
    if (!this.on(P))
      return;
    const M = this.cmem || (this.cmem = new Map());
    M.delete(k);
    M.set(k, e);
    const n = Math.max(4, Math.round(P.streamCacheN ?? 40));
    while (M.size > n)
      M.delete(M.keys().next().value);
    if (this.diskOn(P))
      this.idb().then(db => {
        const tx = db.transaction('w', 'readwrite'), st = tx.objectStore('w'), ix = st.get('_cindex');
        ix.onsuccess = () => {
          const I = ix.result || {};
          I[k] = Date.now();
          const ks = Object.keys(I).sort((a, b) => I[a] - I[b]);
          while (ks.length > 64) {
            const o = ks.shift();
            delete I[o];
            st.delete(o);
          }
          st.put(e, k);
          st.put(I, '_cindex');
        };
      }).catch(() => { });
  },
  chunkDisk(k, P) {
    return this.idb().then(db => new Promise(ok => {
      const r = db.transaction('w').objectStore('w').get(k);
      r.onsuccess = () => ok(r.result && r.result.H ? r.result : null);
      r.onerror = () => ok(null);
    })).catch(() => null).then(e => {
      if (e) {
        const M = this.cmem || (this.cmem = new Map());
        M.set(k, e);
      }
      return e;
    });
  },
  chunkStat() {
    let b = 0;
    const M = this.cmem || new Map();
    for (const e of M.values())
      b += e.H.byteLength + e.T.byteLength + e.K.byteLength;
    return { chunksInCache: M.size, cacheMB: +(b / 1048576).toFixed(2) };
  }
});
