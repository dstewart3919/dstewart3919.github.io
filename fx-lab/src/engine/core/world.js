/* Predator Engine · core · from ge_world.js (split by system in v99) */
Object.assign(GameEngine, {
  /* the strand and the shallows are smoothed flat: sand, not gullies */
  build(P) {
    const sig = [P.world, P.seed, P.span].join('|');
    if (this.genJob) {
      this.genAgain = true;
      return;
    } /* v160: a world is being built on a worker; the old one (or nothing) stays until it lands; a change meanwhile is built after it */
    if (sig !== this.genSig || this.regen || !this.H) {
      this.genSig = sig;
      this.regen = false;
      if (!this.genOnWorker(P) && !this.genFromDisk(P))
        this.generate(P);
    }
  },
  /* v160: world generation with its erosion on a worker thread (core/pe_workers.js). The generator is deterministic, so it runs twice:
     1. up to the erosion only: the land as it stands then is handed to a worker, and the generator stops there; the engine's fields are put back as they were,
      so nothing sees a half-built world;
     2. when the worker's eroded land comes back, the generator runs again from the start, and at the erosion it takes the worker's result instead of eroding.
     About half of building a world (the erosion) leaves the main thread, and the page keeps drawing meanwhile. The result is the same land, byte for byte.
     Setting genWorker (on); without workers the world is built on the main thread as before. */
  genOnWorker(P) {
    if (P.genWorker === false || typeof Workers === 'undefined' || !Workers.ok() || !this.H || !this.HW || !this.WD)
      return false; /* the first world of a session is built on the main thread: the rest of that first frame needs it (a rebuild keeps showing the old world meanwhile) */
    const G = this, eh = G.erodeHi;
    if (!G.genDef) {
      try {
        const fn = f => f.toString(), ter = '{' + Object.entries(TER).map(([k, v]) => typeof v === 'function' ? (fn(v).startsWith(k + '(') ? fn(v) : k + ':' + fn(v)) : k + ':' + JSON.stringify(v)).join(',') + '}';
        const src = `(()=>{ const GE_N=${GE_N}; const geSS=${fn(geSS)}; const geH=${fn(geH)}; const geVN=${fn(geVN)}; const geFbm=${fn(geFbm)}; const TER=${ter};
          const W={ ${fn(G.erode)}, ${fn(eh)} }; return d=>{ W.rel=null; W.erodeHi(d.P,d.E,d.seed,d.old,d.floor); return {E:d.E,rel:W.rel}; }; })()`;
        Workers.define('worldErode', src);
        G.genDef = true;
      }
      catch (e) {
        G.genDef = 'failed: ' + e.message;
        return false;
      }
    }
    if (G.genDef !== true)
      return false;
    const call = G.genDry(P);
    if (call === false)
      return false;
    if (!call) {
      G.generate(P);
      return true;
    } /* this world has no erosion step: it was built in full already, build it for real */
    /* v180: the world cache. In memory: built at once from it, no worker. On disk (Memory + disk): read first; a hit is built from it, a miss goes to the worker */
    const WC = typeof WorldCache !== 'undefined' ? WorldCache : null, ck = WC ? WC.ekey(P, call.E, call.seed, call.old, call.floor) : null;
    if (ck && WC.has(ck, P)) {
      G.generate(P);
      return true;
    }
    const Pw = { erosion: P.erosion, reliefRes: P.reliefRes, span: P.span, talus: P.talus, thermal: P.thermal }, t0 = performance.now(), sig = G.genSig;
    const again = () => {
      if (G.genAgain) {
        G.genAgain = false;
        G.build(state.game_engine.fx);
      }
    }; /* a world asked for while this one was eroding is built now */
    const work = () => Workers.run('worldErode', { P: Pw, E: call.E, seed: call.seed, old: call.old, floor: call.floor }, [call.E.buffer]).then(r => {
      G.genJob = null;
      if (G.genSig === sig) {
        G.erodeHi = function (P2, E) {
          E.set(r.E);
          this.rel = r.rel;
        };
        G.wcWorkMs = performance.now() - t0;
        try {
          G.generate(P);
        }
        finally {
          G.erodeHi = eh;
          G.wcWorkMs = 0;
        }
        G.genInfo = { erosionOnWorker: Math.round(performance.now() - t0) };
        G.dT = true;
      }
      again();
    }, e => {
      G.genJob = null;
      G.genInfo = { failed: String(e && e.message || e) };
      G.erodeHi = eh;
      G.generate(P);
      again();
    });
    if (ck && WC.diskOn(P))
      G.genJob = WC.diskGet(ck, P).then(hit => {
        if (!hit)
          return work();
        G.genJob = null;
        if (G.genSig === sig) {
          G.generate(P);
          G.genInfo = { fromDisk: Math.round(performance.now() - t0) };
          G.dT = true;
        }
        again();
      });
    else
      G.genJob = work();
    return true;
  },
  /* the dry run: the generator up to its erosion step only; the land it has then (and the step's arguments) comes back, and every engine field is put back as it was,
     so nothing sees a half-built world. null = this world has no erosion step (it was built in full, then put back); false = the generator failed */
  genDry(P) {
    const G = this, keep = {};
    for (const k of Object.keys(G))
      keep[k] = G[k];
    const macOk = G.mac ? G.mac.ok : undefined;
    const STOP = {};
    let call = null; /* the generator's wrapper also marks the baked ground stale (mac.ok): put that back too */
    const es = G.erodeStep; /* v180: the dry run stops at the erosion step (which would otherwise take a cached result and carry on) */
    G.erodeStep = function (P2, E, seed, old, floor) {
      call = { E: Float32Array.from(E), seed, old, floor };
      throw STOP;
    };
    try {
      G.generate(P);
    }
    catch (e) {
      if (e !== STOP) {
        G.erodeStep = es;
        for (const k of Object.keys(G))
          if (!(k in keep))
            delete G[k];
        Object.assign(G, keep);
        return false;
      }
    }
    G.erodeStep = es;
    for (const k of Object.keys(G))
      if (!(k in keep))
        delete G[k];
    for (const k in keep)
      if (G[k] !== keep[k])
        G[k] = keep[k];
    if (G.mac && macOk !== undefined)
      G.mac.ok = macOk;
    return call;
  },
  /* v180: no worker, world cache "Memory + disk": the disk is read before the world is built on the main thread (the old world stays meanwhile).
     Not for the first world of a session, which is needed at once */
  genFromDisk(P) {
    const G = this, WC = typeof WorldCache !== 'undefined' ? WorldCache : null;
    if (!WC || !WC.diskOn(P) || !G.H || !G.HW)
      return false;
    const call = G.genDry(P);
    if (!call)
      return false;
    const ck = WC.ekey(P, call.E, call.seed, call.old, call.floor);
    if (WC.has(ck, P))
      return false; /* in memory: the normal build takes it */
    const sig = G.genSig, t0 = performance.now();
    G.genJob = WC.diskGet(ck, P).then(hit => {
      G.genJob = null;
      if (G.genSig === sig) {
        G.generate(P);
        G.genInfo = hit ? { fromDisk: Math.round(performance.now() - t0) } : { diskMiss: true };
        G.dT = true;
      }
      if (G.genAgain) {
        G.genAgain = false;
        G.build(state.game_engine.fx);
      }
    });
    return true;
  }
});
