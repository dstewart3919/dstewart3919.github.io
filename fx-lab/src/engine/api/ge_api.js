/* =====================================================================
   Game Engine · API: one small surface for people, scripts and AI to read and change the scene without touching the code.
   window.GE (see tools/ge_api.md for the short guide):
   GE.help()                       the list below
   GE.keys('fog')                  find controls: key, group, label, type, range or options (search by words)
   GE.get(['hour','weather'])      current values (all when no keys)
   GE.set({hour:17.5, weather:'Storm'})
                   change controls: unknown keys and bad values are reported, numbers are clamped to their range, option
                   names match loosely ('storm' -> 'Storm'); controls that need a rebuild get one
   GE.camera({mode:'orbit', target:[x,z], height:0, dist:300, pitch:30, orbit:1.2})   or {look:'effect'} to frame the effect object, or {mode:'first'|'third'|'fly'}; returns the camera
   GE.addObject({kind:'sphere'|'box'|'ring', at:[x,z], height:12, size:3, color:[r,g,b], material:15, mirror:.5, spin:.2})
                   material = terrain layer id (4 rock, 14 desert, 15 ice, 17 scree, 18 volcanic, 25 shore rock); colour alone = plain colour
   GE.objects() / GE.clearObjects()
   GE.height(x,z) / GE.water(x,z)  ground and water level (m)
   GE.probe()                      numbers instead of the read-out text: fps, counts, budget, camera, weather...
   GE.prints()                     footprints: how many are in the map round the player, and what the ground under the player does with a step
   GE.profile(frames)              time each pass for N frames; resolves to {pass: ms}
   GE.scene() / GE.load(scene)     everything that differs from the defaults (and added objects), as JSON, and back
   GE.link()                       an address that opens this exact scene (#game_engine&ge=...)
   GE.events(n, name)              the last n events (all kinds, or one kind), with counts per kind and the list of kinds
   GE.on(name, fn) / GE.off(name, fn)   subscribe to an event (footstep, shot, weather.change, time.change, state.change...); on returns an off
   GE.debug(on)                    the debug switch: on, the read-outs GE.probe() reads and the event log GE.events() reads are kept; returns the state
   GE.tier()                       the quality tier in use, how it was picked, its rendering path, and the device snapshot
   GE.bookmark(name) / GE.bookmarks() / GE.goto(name)     named views: camera, time of day, weather, tier and clock (ge_bookmarks.js)
   GE.ready(ms)                    resolves when nothing is still being built
   GE.shots({views,frames})        repeatable pictures of bookmarked views: fixed clock, time step and seed; a hash of every pixel
   GE.survey(n,seed) / GE.seed(n)  n generated views over the map; restart the engine's random numbers
   GE.near([x,y,z],r,layers)       what the spatial index holds within r metres: trunks, bushes, objects, shots, world buckets (layers: a list of names; default all but buckets)
   GE.spatial()                    the spatial index's layers: boxes, tree size, rebuilds, how often asked
   GE.report() / GE.crashes() / GE.crashClear()   the device report as text (also the Report button, top left); the recorded errors; forget them
   GE.systems()                    the engine's systems and the frame's order: each system's update steps, background jobs and render passes (what each pass reads and makes)
   ===================================================================== */
const GE = {
  help() {
    return 'GE.keys(words) | GE.get(keys) | GE.set({key:value}) | GE.camera({mode,target,dist,pitch,orbit}) | GE.addObject({kind,at,height,size,color,material,mirror,spin}) | GE.objects() | GE.clearObjects() | GE.height(x,z) | GE.water(x,z) | GE.probe() | GE.prints() | GE.profile(frames) | GE.scene() | GE.load(scene) | GE.link() | GE.events(n,name) | GE.on(name,fn) | GE.off(name,fn) | GE.debug(on) | GE.tier() | GE.bookmark(name) | GE.bookmarks() | GE.goto(name) | GE.ready(ms) | GE.shots({views,frames,every,warm}) | GE.survey(n,seed) | GE.seed(n) | GE.systems() | GE.near([x,y,z],r,layers) | GE.spatial() | GE.report() | GE.crashes() | GE.crashClear()';
  },
  _defs() {
    if (this.__d)
      return this.__d;
    const D = {}, S = GameEngine.schema;
    for (const g in S)
      for (const k in S[g]) {
        if (k === '_note')
          continue;
        const d = normDef(S[g][k]);
        D[k] = { ...d, group: g };
      }
    return this.__d = D;
  },
  keys(words) {
    const D = this._defs(), rx = words ? new RegExp(String(words).split(/\s+/).join('|'), 'i') : null, out = [];
    for (const k in D) {
      const d = D[k], row = { key: k, group: d.group, label: d.label || k, type: d.type, v: d.v };
      if (d.type === 'range')
        Object.assign(row, { min: d.min, max: d.max, step: d.step });
      if (d.options)
        row.options = d.options;
      if (!rx || rx.test(k + ' ' + row.label + ' ' + d.group))
        out.push(row);
    }
    return out;
  },
  get(keys) {
    const P = state.game_engine.fx;
    if (!keys)
      return { ...P };
    const r = {};
    for (const k of [].concat(keys))
      r[k] = P[k];
    return r;
  },
  set(vals) {
    const D = this._defs(), P = state.game_engine.fx, done = [], unknown = [], fixed = {};
    let rebuild = false;
    for (const k in vals) {
      const d = D[k];
      let v = vals[k];
      if (!d) {
        unknown.push(k);
        continue;
      }
      if (d.options) {
        const m = d.options.find(o => o === v) || d.options.find(o => String(o).toLowerCase() === String(v).toLowerCase()) || d.options.find(o => String(o).toLowerCase().includes(String(v).toLowerCase()));
        if (m === undefined) {
          fixed[k] = 'no option like ' + v + ' (one of: ' + d.options.join(', ') + ')';
          continue;
        }
        if (m !== v)
          fixed[k] = m;
        v = m;
      }
      else if (d.type === 'range') {
        v = +v;
        if (!isFinite(v)) {
          fixed[k] = 'not a number';
          continue;
        }
        const c = Math.min(d.max, Math.max(d.min, v));
        if (c !== v)
          fixed[k] = c;
        v = c;
      }
      else if (d.type === 'bool')
        v = !!v;
      P[k] = v;
      done.push(k);
      if (d.rebuild)
        rebuild = true;
    }
    if (rebuild)
      GameEngine.setAt = performance.now(); /* a rebuild is on its way (busy() counts it) */
    if (typeof refresh === 'function')
      refresh(done);
    if (typeof changed === 'function')
      done.forEach(k => changed(k, D[k])); /* same path as the panel: save, and a debounced rebuild (or resize) for controls that need one */
    else if (rebuild)
      GameEngine.build(P);
    return { set: done, unknown, fixed };
  },
  camera(o = {}) {
    const P = state.game_engine.fx, D = this._defs(), modes = (D.camMode && D.camMode.options) || [], set = {};
    if (o.mode) {
      const want = { orbit: /orbit/i, first: /first/i, third: /third/i, fly: /^fly/i, free: /^free/i }[o.mode] || new RegExp(o.mode, 'i'), m = modes.find(x => want.test(x));
      if (m)
        set.camMode = m;
    }
    if (o.look === 'effect' || o.look === 'object') {
      const b = GameEngine.orb;
      if (b) {
        set.tx = b.c[0];
        set.tz = b.c[2];
        set.ty = Math.max(0, b.c[1] - Math.max(GameEngine.hAt(b.c[0], b.c[2]), 0) - 2);
        if (o.dist == null)
          set.camDist = b.s * 3.4;
        if (o.pitch == null)
          set.pitch = 8;
      }
    } /* frame the effect object */
    if (o.target) {
      set.tx = o.target[0];
      set.tz = o.target[1];
    }
    if (o.height != null)
      set.ty = o.height;
    if (o.dist != null)
      set.camDist = o.dist;
    if (o.pitch != null)
      set.pitch = o.pitch;
    if (o.orbit != null)
      set.orbit = o.orbit;
    if (Object.keys(set).length)
      this.set(set);
    const G = GameEngine;
    if (o.at && /^fly/i.test(P.camMode)) {
      const put = (n) => {
        const F = G.fly;
        if (!F) {
          if (n > 0)
            requestAnimationFrame(() => put(n - 1));
          return;
        }
        F.x = o.at[0];
        F.y = o.at[1];
        F.z = o.at[2];
        if (o.yaw != null)
          F.yaw = o.yaw;
        if (o.pitchRad != null)
          F.pitch = o.pitchRad;
        if (o.speed != null)
          F.speed = o.speed;
        F.yawV = F.pitchV = 0;
      };
      put(90);
    } /* fly camera: position (m), yaw and pitch (rad), speed (m/s) */
    return { mode: P.camMode, target: [P.tx, P.tz], height: P.ty, dist: P.camDist, pitch: P.pitch, orbit: P.orbit, eye: G.eye && G.eye.map(v => +v.toFixed(2)), forward: G.cam && G.cam.f.map(v => +v.toFixed(3)) };
  },
  addObject(o = {}) {
    if (typeof MatMgr !== 'undefined' && typeof o.material === 'string')
      o = MatMgr.apply(o);
    const G = GameEngine, kind = { sphere: 0, ball: 0, box: 1, cube: 1, ring: 2, torus: 2 }[o.kind || 'sphere'] ?? 0, at = o.at || [0, 0], s = o.size || 2;
    (G.userObjs || (G.userObjs = [])).push({ kind, x: at[0], z: at[1], height: o.height ?? s + 2, s, o: { col: o.color, mat: o.material ?? (o.color ? -1 : undefined), mir: o.mirror, w: o.spin, tilt: o.tilt, bob: o.bob, h: kind === 1 ? (o.half || [s, s, s]) : undefined, glow: o.glow } });
    G.obSig = null;
    const id = G.userObjs.length - 1;
    G.events.emit('entity.added', { id, kind: ['sphere', 'box', 'ring'][kind] });
    return id;
  },
  objects() {
    return (GameEngine.userObjs || []).map((u, i) => ({ i, kind: ['sphere', 'box', 'ring'][u.kind], at: [u.x, u.z], height: u.height, size: u.s }));
  },
  clearObjects() {
    const G = GameEngine;
    (G.userObjs || []).forEach((u, i) => G.events.emit('entity.removed', { id: i }));
    G.userObjs = [];
    G.obSig = null;
  },
  height(x, z) {
    return GameEngine.hAt(x, z);
  }, water(x, z) {
    return GameEngine.waterAt ? GameEngine.waterAt(x, z) : 0;
  },
  prints() {
    const G = GameEngine, S = G.prS, Y = G.ply, P = state.game_engine.fx, m = Y && Y.pos ? G.prGround(P, Y.pos[0], Y.pos[2]) : null;
    return { on: P.prints !== false, count: S ? S.n : 0, made: S ? S.made : 0, map: S ? S.N + ' px over ' + S.L + ' m' : null, settling: S ? S.act.length : 0, ground: m ? m.name : 'none (rock, road, ice or scree)', depthCm: m ? +(m.depth * (P.printDepth ?? 1) * 100).toFixed(1) : 0 };
  },
  probe() {
    const G = GameEngine, P = state.game_engine.fx, F = G.pf || {}, b = G.budget || {}, h = G.stat || '', n = re => {
      const m = h.match(re);
      return m ? +m[1] : null;
    };
    return { fps: Math.round(F.fps || 0), calls: b.calls, tris: b.tris, texMB: b.texMB, trees: n(/(\d+) trees/), bushes: n(/(\d+) bushes/), grass: n(/(\d+) grass clumps/), camera: this.camera(),
      weather: P.weather, sky: P.sky, hour: P.hour, effectObject: P.orbFx, taa: P.taa, texCompressed: !!(G.tx && G.tx.comp), tier: G.tierNow || null, variants: GE_VF, passTimes: G.prof && G.prof.res || null, errors: G.err || null };
  },
  profile(frames = 30) {
    const G = GameEngine;
    G.profStart();
    return new Promise(res => {
      const t = setInterval(() => {
        if (!G.prof.on) {
          clearInterval(t);
          const o = {};
          String(G.prof.res).split(' · ').forEach(s => {
            const m = s.match(/^(.*) ([\d.]+)$/);
            if (m)
              o[m[1]] = +m[2];
          });
          res(o);
        }
      }, 250);
    });
  },
  scene() {
    const D = this._defs(), P = state.game_engine.fx, fx = {};
    for (const k in D) {
      if (D[k].keep && !/^(perf|perfTarget|perfHud)$/.test(k))
        continue;
      if (JSON.stringify(P[k]) !== JSON.stringify(D[k].v))
        fx[k] = P[k];
    }
    return { fx, objects: GameEngine.userObjs || [] };
  },
  load(sc) {
    if (!sc)
      return;
    if (sc.fx)
      this.set(sc.fx);
    if (sc.objects) {
      GameEngine.userObjs = sc.objects;
      GameEngine.obSig = null;
    }
    return true;
  },
  events(n = 32, name) {
    const E = GameEngine.events;
    return { recent: E.recent(n, name).map(e => ({ name: e.name, frame: e.frame, data: e.data })), counts: { ...E.count }, kinds: GE_EVENTS };
  },
  debug(on) {
    return on === undefined ? PE_DEBUG : GameEngine.setDebug(on);
  },
  spatial() {
    return Spatial.report();
  },
  near(p, r = 10, layers) {
    const G = GameEngine;
    if (G.veg && G.veg.ch && G.colCh !== G.veg.ch)
      G.colBuild();
    const names = layers || ['trunk', 'bush', 'object', 'shot'], out = [], kinds = ['sphere', 'box', 'ring'];
    Spatial.query(Spatial.mask(...names), [p[0] - r, p[1] - r, p[2] - r], [p[0] + r, p[1] + r, p[2] + r], (layer, id, it) => {
      const L = Spatial.layer(layer), B = L.B, o = id * 6, e = { layer, id, box: [B[o], B[o + 1], B[o + 2], B[o + 3], B[o + 4], B[o + 5]].map(v => Math.abs(v) > 9e4 ? null : +v.toFixed(2)) };
      if (layer === 'trunk' || layer === 'bush') {
        const I = L.items, q = id * 4;
        e.at = [+I[q].toFixed(2), +I[q + 1].toFixed(2)];
        e.radius = +I[q + 2].toFixed(2);
        e.height = +I[q + 3].toFixed(2);
      }
      else if (layer === 'object' && it) {
        e.kind = kinds[it.kind];
        e.at = [+it.x.toFixed(1), +it.z.toFixed(1)];
        e.size = it.s;
      }
      else if (layer === 'shot' && it && it.p) {
        e.at = it.p.map(v => +v.toFixed(2));
        e.radius = it.r;
      }
      out.push(e);
    });
    return out;
  },
  systems() {
    const R = Predator.report(state.game_engine.fx);
    R.passes = Predator.passes.map(p => ({ pass: p.label || p.fn, system: p.sys.name, reads: p.reads ? p.reads.split(' ') : [], makes: p.makes ? p.makes.split(' ') : [] }));
    R.busy = GameEngine.busy();
    return R;
  },
  on(name, fn) {
    return GameEngine.events.on(name, fn);
  }, off(name, fn) {
    GameEngine.events.off(name, fn);
  },
  /* v157: a building pad, levelled automatically (terrain/render.js pad) */
  pad(x, z, r = 12, opts = {}) {
    const G = GameEngine;
    if (!G.H)
      return null;
    return G.pad(state.game_engine.fx, x, z, r, opts);
  },
  tier() {
    const G = GameEngine, P = state.game_engine.fx, K = G.tierK || {};
    return { tier: G.tierNow || null, setting: P.tier, autoPick: G.device ? G.tierPick(G.device) : null, path: K.path || null, detailBias: K.bias ?? null, groundParallax: K.pom == null ? null : K.pom ? 'occlusion' : 'offset', device: G.device || null };
  },
  link() {
    const j = JSON.stringify(this.scene()), b = btoa(unescape(encodeURIComponent(j))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.origin + location.pathname + location.search + '#game_engine&ge=' + b;
  },
  _fromLink() {
    const m = String(location.hash).match(/[&#]ge=([\w-]+)/);
    if (!m)
      return;
    try {
      const b = m[1].replace(/-/g, '+').replace(/_/g, '/');
      this.load(JSON.parse(decodeURIComponent(escape(atob(b)))));
    }
    catch (e) {
      console.warn('GE link', e);
    }
  }
};
window.GE = GE;
