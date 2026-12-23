/* =====================================================================
   Predator Engine · entities · the changed set (entities/pe_changed.js): class ChangedSetSystem (Changed). v185.
   One list a frame, made by the entity manager (entities/pe_entity_mgr.js): every entity that was spawned, moved, turned, changed state or went away this
   frame, with the box it was in before and the box it is in now. Systems that keep something built from the scene (collision trees, shadow maps, the walking
   map's moving obstacles, light probes, the baked light map) ask this list instead of each looking at every object, or at none: they do work only where
   something changed, and nothing when the list is empty.
   How it is filled: each entity is a node of the scene graph (core/pe_scene_graph.js). The entity manager reads a moving entity's place from its owner and
   hands it to the graph; the graph works out again only the nodes whose place differs from last frame, and their children. Those nodes are the "moved" part
   of the set. Entities made or dropped this frame are the "spawned" and "gone" parts; one that was dropped and made again at the same place in the same frame
   (an owner that rebuilt its list) cancels out and is not reported. A source may also say that a record turns on the spot (turns) or carries a small state
   number (ver: a lamp's brightness step); state numbers of still entities are looked at a few each frame, in turn.
   Changed.list            the entities changed this frame; each has e.chg (bits: 1 spawned, 2 moved, 4 gone, 8 state, 16 turned), e.mn/e.mx (its box now)
               and e.omn/e.omx (its box before)
   Changed.n / Changed.box the count and the box round all of it ([x0,y0,z0,x1,y1,z1]; null when empty)
   Changed.subscribe(name,fn)  fn(set,P) is run once a frame when the set is not empty; it returns how many things it did (for the report)
   Changed.has(kinds,bits)     how many of the set are of these kinds (array) with any of these bits
   Changed.refit(layer,ids?)   a spatial layer whose boxes were changed in place: its tree's boxes are fitted again (no rebuild, nothing made new)
   Who reacts (v185), each a small hook in its own file and a setting in group Scene:
   shadows     lighting/render.js: a far sun-shadow cascade (baked until the sun or the camera moves, v138) is drawn again when a shadow caster changed
         inside that cascade's box, at most every few frames ("shadowChangedEvery" x the cascade's number). Setting shadowChanged.
   nav         nav/nav_dynamic.js: the moving obstacles are stamped again only when a rock piece, a moving object or the car moved since the last stamp.
   probes      lighting/ge_probes.js: a blocker (floating object, rock) that appeared, went or moved makes only the probes round its box bake again
         (it used to be the whole island, up to a second later); a layer rebuilt with the same boxes bakes nothing.
   light map   lighting/pe_lightmap.js: the baked lamp map compares its lamps again only when a lamp changed state or the light lists changed size
         (and every 30 frames, as a safety net).
   collision   the entity manager's spatial layer: a still entity moved with EntityMgr.move gets its box and the tree fitted again instead of a rebuild.
   Report line: Changed.line() (how many changed, who reacted). Command: changed.
   ===================================================================== */
const GE_CHG = { SPAWN: 1, MOVE: 2, GONE: 4, STATE: 8, TURN: 16 };
GameEngine.schema.Scene = Object.assign(GameEngine.schema.Scene || {}, { changedSet: { v: true, label: 'Changed set: systems update only for objects that changed (off: each system as before v185)' },
  shadowChanged: { v: true, label: 'Shadows: a far cascade is drawn again when a shadow caster changed inside its box' }, shadowChangedEvery: [4, 1, 60, 1, 'Shadows: frames between such redraws (x the cascade\u2019s number)'],
  navChanged: { v: true, label: 'Navigation: moving obstacles stamped again only when one moved' }, probesChanged: { v: true, label: 'Light probes: bake again only round a blocker that changed' },
  lightMapChanged: { v: true, label: 'Light map: compare the lamps again only when one changed' } });
class ChangedSetSystem extends PESystem {
  static key = 'changed';
  static needs = ['nav'];
  static uses = ['sceneGraph', 'log', 'probes', 'spatial', 'entityMgr', 'commands', 'lights']; /* asked for when they are there */
  constructor() {
    super('entities.changed', { label: 'Changed set: what moved, appeared or went this frame, and which systems reacted', file: 'entities/pe_changed.js', groups: ['Scene'] });
    this.list = [];
    this.n = 0;
    this.box = null;
    this._box = [0, 0, 0, 0, 0, 0];
    this.spawned = [];
    this.goneL = [];
    this.subs = [];
    this.frames = 0;
    this.tot = { n: 0, spawn: 0, move: 0, gone: 0, state: 0, turn: 0, cancelled: 0 };
    this.last = { n: 0, spawn: 0, move: 0, gone: 0, state: 0, turn: 0 };
    this.react = {};
    this.skip = {};
    this.lastReact = '';
    this.verAt = 0;
    this.navDirty = 1;
    this.navGen = -1;
    this.navSig = '';
    this.lampDirty = 1;
    this.lmN = -1;
    this.lmSig = 0;
    this.lmFrame = 0;
    this.probeAnn = 0;
    this.csAt = [0, 0, 0, 0];
    this.on = true;
    this.cm = new Map();
  }
  count(k, n) {
    this.react[k] = (this.react[k] || 0) + (n === undefined ? 1 : n);
  }
  skipped(k) {
    this.skip[k] = (this.skip[k] || 0) + 1;
  }
  subscribe(name, fn, label) {
    this.subs.push({ name, fn, label: label || name });
  }
  /* ---- filled by the entity manager ---- */
  begin(P) {
    this.on = !P || P.changedSet !== false;
    this.who();
    for (const e of this.list)
      e.chg = 0;
    this.list.length = 0;
  } /* spawned and gone are kept until end(): a script may add or remove between frames */
  /* who reacted to the set that is now over (the passes of that frame have run) */
  who() {
    const R = this.react, B = this.reactB || (this.reactB = {});
    let w = '';
    for (const k in R) {
      const d = R[k] - (B[k] || 0);
      if (d > 0)
        w += (w ? ', ' : '') + k + ' ' + d;
      B[k] = R[k];
    }
    if (this.at !== undefined)
      this.lastReact = w;
  }
  node(e) {
    if (e.node === undefined || e.node < 0)
      e.node = this.R.sceneGraph ? this.R.sceneGraph.add(-1, e) : -1;
    return e.node;
  }
  spawn(e) {
    e.chg = GE_CHG.SPAWN;
    e.omn = [0, 0, 0];
    e.omx = [0, 0, 0];
    e.pmn = [0, 0, 0];
    e.pmx = [0, 0, 0];
    e.ver = undefined;
    this.node(e);
    this.spawned.push(e);
  }
  gone(e) {
    if (this.R.sceneGraph && e.node >= 0) {
      this.R.sceneGraph.remove(e.node);
      e.node = -1;
    }
    if (e.chg & GE_CHG.SPAWN) {
      const i = this.spawned.indexOf(e);
      if (i >= 0)
        this.spawned.splice(i, 1);
      e.chg = 0;
      return;
    }
    e.chg = GE_CHG.GONE;
    this.goneL.push(e);
  }
  /* an entity whose place was just read from its owner: the graph says whether it differs from last frame */
  track(e) {
    if (!this.R.sceneGraph)
      return;
    const G = this.R.sceneGraph, id = e.node;
    if (id === undefined || id < 0)
      return;
    if (e.par !== undefined && e.par >= 0)
      return; /* a child: its place comes from its parent (follow) */
    G.setPos(id, e.pos[0], e.pos[1], e.pos[2]);
    const s = e.src;
    if (s && s.turns && s.turns(e.rec)) {
      G.touch(id);
      e.trn = true;
    }
    else
      e.trn = false;
  }
  /* state numbers of still entities, a few each frame in turn */
  scan(EM, n) {
    const L = EM.stat, m = L.length;
    if (!m)
      return;
    for (let k = 0; k < n && k < m; k++) {
      const e = L[(this.verAt++) % m], s = e.src;
      if (!s || !s.ver)
        continue;
      const v = s.ver(e.rec);
      if (e.ver !== undefined && v !== e.ver && !e.chg) {
        e.chg = GE_CHG.STATE;
        this.list.push(e);
      }
      e.ver = v;
    }
  }
  /* ---- the frame's set is complete: cancel pairs, work out boxes, tell the subscribers ---- */
  end(EM, P) {
    this.frames++;
    const C = GE_CHG, L = this.list, G = this.R.sceneGraph ? this.R.sceneGraph : null, st = this.last;
    st.n = st.spawn = st.move = st.gone = st.state = st.turn = 0;
    if (G) {
      G.update(P);
      for (let q = 0; q < G.nChanged; q++) {
        const e = G.tags[G.changed[q]];
        if (!e || e.chg & C.SPAWN || e.chg & C.GONE)
          continue;
        if (e.par !== undefined && e.par >= 0 && EM) {
          G.worldPos(e.node, e.pos);
          EM.read(e);
        } /* a child follows its parent */
        const moved = e.pmn[0] !== e.mn[0] || e.pmn[1] !== e.mn[1] || e.pmn[2] !== e.mn[2] || e.pmx[0] !== e.mx[0] || e.pmx[1] !== e.mx[1] || e.pmx[2] !== e.mx[2];
        const bit = moved ? C.MOVE : (e.trn ? C.TURN : 0);
        if (!bit)
          continue;
        if (!e.chg)
          L.push(e);
        e.chg |= bit;
      }
    }
    /* dropped and made again at the same place: the owner rebuilt its list; nothing changed */
    if (this.goneL.length && this.spawned.length) {
      const cm = this.cm;
      cm.clear();
      const key = e => e.kind + '|' + Math.round(e.pos[0] * 20) + '|' + Math.round(e.pos[1] * 20) + '|' + Math.round(e.pos[2] * 20) + '|' + Math.round(e.r * 20) + '|' + (e.static ? 1 : 0) + (e.castShadow ? 1 : 0) + (e.collide ? 1 : 0);
      for (const e of this.goneL) {
        const k = key(e), a = cm.get(k);
        if (a)
          a.push(e);
        else
          cm.set(k, [e]);
      }
      for (let i = this.spawned.length - 1; i >= 0; i--) {
        const e = this.spawned[i], a = cm.get(key(e));
        if (a && a.length) {
          const o = a.pop();
          o.chg = 0;
          e.chg = 0;
          e.ver = o.ver;
          this.spawned.splice(i, 1);
          this.tot.cancelled++;
          for (let k = 0; k < 3; k++) {
            e.pmn[k] = e.mn[k];
            e.pmx[k] = e.mx[k];
          }
        }
      }
      for (let i = this.goneL.length - 1; i >= 0; i--)
        if (!this.goneL[i].chg)
          this.goneL.splice(i, 1);
    }
    for (const e of this.spawned)
      L.push(e);
    for (const e of this.goneL)
      L.push(e);
    let b = null;
    for (const e of L) {
      const c = e.chg;
      if (c & C.SPAWN) {
        st.spawn++;
        for (let k = 0; k < 3; k++) {
          e.omn[k] = e.mn[k];
          e.omx[k] = e.mx[k];
        }
      }
      else if (c & C.GONE) {
        st.gone++;
        if (!e.omn) {
          e.omn = [0, 0, 0];
          e.omx = [0, 0, 0];
        }
        for (let k = 0; k < 3; k++) {
          e.omn[k] = e.mn[k];
          e.omx[k] = e.mx[k];
        }
      }
      else {
        if (c & C.MOVE)
          st.move++;
        else if (c & C.TURN)
          st.turn++;
        if (c & C.STATE)
          st.state++;
        for (let k = 0; k < 3; k++) {
          e.omn[k] = e.pmn[k];
          e.omx[k] = e.pmx[k];
        }
      }
      if (e.pmn)
        for (let k = 0; k < 3; k++) {
          e.pmn[k] = e.mn[k];
          e.pmx[k] = e.mx[k];
        }
      if (!b) {
        b = this._box;
        b[0] = b[1] = b[2] = 1e30;
        b[3] = b[4] = b[5] = -1e30;
      }
      for (let k = 0; k < 3; k++) {
        const lo = Math.min(e.mn[k], e.omn[k]), hi = Math.max(e.mx[k], e.omx[k]);
        if (lo < b[k])
          b[k] = lo;
        if (hi > b[k + 3])
          b[k + 3] = hi;
      }
    }
    st.n = L.length;
    this.n = L.length;
    this.box = b;
    const T = this.tot;
    T.n += st.n;
    T.spawn += st.spawn;
    T.move += st.move;
    T.gone += st.gone;
    T.state += st.state;
    T.turn += st.turn;
    if (L.length && this.on) {
      this.own(EM, P);
      for (const s of this.subs) {
        let r = 0;
        try {
          r = s.fn(this, P) || 0;
        }
        catch (err) {
          r = 0;
          if (this.R.log)
            this.R.log.add('changed set: ' + s.name, String(err && err.message || err));
        }
        if (r)
          this.count(s.name, r);
      }
    }
    this.spawned.length = 0;
    this.goneL.length = 0;
    this.at = this.R.core.frameN || 0;
  }
  /* the set is this frame's (the entity manager ran): otherwise every system does its work as before */
  fresh() {
    const f = this.R.core.frameN || 0;
    return this.on && this.at !== undefined && f - this.at <= 1 && f >= this.at;
  }
  has(kinds, bits) {
    let n = 0;
    for (const e of this.list)
      if ((e.chg & bits) && (!kinds || kinds.includes(e.kind)))
        n++;
    return n;
  }
  /* ---- the built-in reactions that need no pass of their own ---- */
  own(EM, P) {
    const C = GE_CHG;
    if (this.has(GE_CHG_NAV, C.SPAWN | C.MOVE | C.GONE))
      this.navDirty++;
    if (this.has(GE_CHG_LAMP, C.SPAWN | C.GONE | C.STATE | C.MOVE))
      this.lampDirty++;
    /* light probes: only the probes round a blocker that appeared, went or moved */
    if (P.probesChanged !== false && this.R.probes && this.R.probes.ready && this.R.probes.want(P) && P.probeObjects !== false) {
      let n = 0;
      for (const e of this.list) {
        if (!GE_CHG_BLOCK.includes(e.kind))
          continue;
        const c = e.chg;
        if (!(c & (C.SPAWN | C.GONE)) && !(e.static && (c & C.MOVE)))
          continue; /* a moving object's box in the collision layer already covers its whole path */
        this.R.probes.dirty(Math.min(e.mn[0], e.omn[0]), Math.min(e.mn[2], e.omn[2]), Math.max(e.mx[0], e.omx[0]), Math.max(e.mx[2], e.omx[2]));
        n++;
      }
      if (n) {
        this.probeAnn += n;
        this.count('probes', n);
      }
    }
  }
  /* shadows: must cascade i be drawn again? A caster changed inside its box, and the cascade's turn has come */
  cascade(i, csm, P, frame) {
    if (!this.fresh() || P.shadowChanged === false || !this.n || i < 1)
      return false;
    const M = csm && csm.mats && csm.mats[i];
    if (!M)
      return false;
    const every = Math.max(1, Math.round(P.shadowChangedEvery ?? 4)) * i;
    if (frame - this.csAt[i] < every && frame >= this.csAt[i])
      return false;
    const sx = Math.hypot(M[0], M[4], M[8]), sy = Math.hypot(M[1], M[5], M[9]);
    let hit = false;
    for (const e of this.list) {
      if (e.castShadow === false)
        continue;
      for (let pass = 0; pass < 2 && !hit; pass++) {
        const mn = pass ? e.omn : e.mn, mx = pass ? e.omx : e.mx, cx = (mn[0] + mx[0]) * .5, cy = (mn[1] + mx[1]) * .5, cz = (mn[2] + mx[2]) * .5, r = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) * .5;
        const x = M[0] * cx + M[4] * cy + M[8] * cz + M[12], y = M[1] * cx + M[5] * cy + M[9] * cz + M[13];
        if (Math.abs(x) <= 1 + r * sx && Math.abs(y) <= 1 + r * sy)
          hit = true;
      }
      if (hit)
        break;
    }
    if (!hit)
      return false;
    this.csAt[i] = frame;
    this.count('shadows');
    return true;
  }
  /* nav: nothing that is stamped on the walking map moved since the last stamp */
  navStill(N, P) {
    if (!this.fresh() || P.navChanged === false)
      return false;
    const sig = (P.navClear ?? .35) + '|' + (P.navDynCar !== false) + '|' + (N.N && N.N.g ? N.N.g.n : 0), movers = this.R.nav.navMovers && this.R.nav.navMovers.length;
    if (movers || this.navDirty || N.gen !== this.navGen || sig !== this.navSig || N.g !== N.N.g) {
      this.navDirty = 0;
      this.navGen = N.gen + 1;
      this.navSig = sig;
      this.count('nav');
      return false;
    }
    this.skipped('nav');
    return true;
  }
  /* light map: the lamps are the same as when it last compared them */
  lightsStill(LM, P) {
    if (!this.fresh() || P.lightMapChanged === false)
      return false;
    const M = LM.R.lights;
    let n = M.kept.size, s = 0;
    for (const L of M.statics.values()) {
      n += L.length;
      if (L.length) {
        const l = L[0];
        s += l.c[0] + l.c[1] * 3 + l.r * 7 + l.p[0];
      }
    }
    const f = this.frames, now = performance.now(), ch = this.lampDirty || n !== this.lmN || s !== this.lmSig;
    if (ch)
      this.lmHold = now + 400; /* the map bakes at most 4 times a second: it goes on comparing until that has passed */
    if (ch || now < (this.lmHold || 0) || f - this.lmFrame >= 30 || M.kept.size) {
      this.lampDirty = 0;
      this.lmN = n;
      this.lmSig = s;
      if (f - this.lmFrame >= 30 || ch)
        this.lmFrame = f;
      this.count('light map');
      return false;
    }
    this.skipped('light map');
    return true;
  }
  /* light probes: the blockers' layers changed, but every change was already handed over box by box (or the layers were rebuilt with the same boxes) */
  probesKnown(Pr, s, P) {
    if (!this.fresh() || (P && P.probesChanged === false) || typeof Pr.sigV !== 'string')
      return false;
    const a = String(Pr.sigV).split('|'), b = String(s).split('|');
    if (a[0] !== b[0] || a.length !== b.length)
      return false;
    let same = true;
    for (let i = 1; i < a.length; i++)
      if (a[i].split(':')[0] !== b[i].split(':')[0])
        same = false;
    if (!same && !this.probeAnn)
      return false;
    this.probeAnn = 0;
    Pr.sigV = s;
    this.skipped('probes');
    return true;
  }
  /* a spatial layer whose boxes (layer.B) were changed in place: every tree node's box is fitted again, leaves first. No sort, nothing made new. */
  refit(name) {
    const l = this.R.spatial ? this.R.spatial.layer(name) : null, T = l && l.tree;
    if (!T || !T.nn)
      return false;
    const { B, nb, L, R, F, C, idx } = T;
    for (let k = T.nn - 1; k >= 0; k--) {
      const o = k * 6;
      if (L[k] < 0) {
        let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30;
        for (let q = F[k]; q < F[k] + C[k]; q++) {
          const i = idx[q] * 6;
          if (B[i] < x0)
            x0 = B[i];
          if (B[i + 1] < y0)
            y0 = B[i + 1];
          if (B[i + 2] < z0)
            z0 = B[i + 2];
          if (B[i + 3] > x1)
            x1 = B[i + 3];
          if (B[i + 4] > y1)
            y1 = B[i + 4];
          if (B[i + 5] > z1)
            z1 = B[i + 5];
        }
        nb[o] = x0;
        nb[o + 1] = y0;
        nb[o + 2] = z0;
        nb[o + 3] = x1;
        nb[o + 4] = y1;
        nb[o + 5] = z1;
      }
      else {
        const a = L[k] * 6, b = R[k] * 6;
        nb[o] = Math.min(nb[a], nb[b]);
        nb[o + 1] = Math.min(nb[a + 1], nb[b + 1]);
        nb[o + 2] = Math.min(nb[a + 2], nb[b + 2]);
        nb[o + 3] = Math.max(nb[a + 3], nb[b + 3]);
        nb[o + 4] = Math.max(nb[a + 4], nb[b + 4]);
        nb[o + 5] = Math.max(nb[a + 5], nb[b + 5]);
      }
    }
    l.refits = (l.refits || 0) + 1;
    return true;
  }
  /* collision: a still entity moved by EntityMgr.move: its box in the 'entity' layer and the tree are fitted again (true), or the layer must be rebuilt (false) */
  refitEntity(EM, e) {
    if (!this.on || EM.layerDirty)
      return false;
    const i = EM.stat.indexOf(e), l = this.R.spatial.layer('entity');
    if (i < 0 || !l.B || l.n !== EM.stat.length)
      return false;
    const B = l.B, o = i * 6;
    B[o] = e.mn[0];
    B[o + 1] = e.mn[1];
    B[o + 2] = e.mn[2];
    B[o + 3] = e.mx[0];
    B[o + 4] = e.mx[1];
    B[o + 5] = e.mx[2];
    if (!this.refit('entity'))
      return false;
    if (e.node >= 0 && this.R.sceneGraph)
      this.R.sceneGraph.setPos(e.node, e.pos[0], e.pos[1], e.pos[2]);
    this.count('collision');
    return true;
  }
  stats() {
    const f = Math.max(1, this.frames), T = this.tot;
    return { on: this.on, lastFrame: { ...this.last }, reactedTheFrameBefore: this.lastReact || 'nobody', perFrame: { changed: +(T.n / f).toFixed(2), spawned: +(T.spawn / f).toFixed(3), moved: +(T.move / f).toFixed(2), turned: +(T.turn / f).toFixed(2), gone: +(T.gone / f).toFixed(3), state: +(T.state / f).toFixed(3) },
      cancelledRebuilds: T.cancelled, reactions: { ...this.react }, skipped: { ...this.skip }, frames: this.frames, subscribers: this.subs.map(s => s.name) };
  }
  line() {
    const s = this.last, R = Object.entries(this.react).map(([k, v]) => k + ' ' + v).join(', ') || 'none', K = Object.entries(this.skip).map(([k, v]) => k + ' ' + v).join(', ') || 'none', tot = this.R.entityMgr ? this.R.entityMgr.stat.length + this.R.entityMgr.dyn.length : 0;
    return `changed set: ${this.on ? 'on' : 'off'} · last frame ${s.n} of ${tot} entities changed (${s.spawn} spawned, ${s.move} moved, ${s.turn} turned, ${s.gone} gone, ${s.state} state) · reacted the frame before: ${this.lastReact || 'nobody'} · reactions so far: ${R} · work skipped because nothing changed: ${K} · ${this.tot.cancelled} rebuilt-in-place records ignored`;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.freshIf(this.name, function () {
      S.csAt.fill(0);
      S.navDirty = 1;
      S.lampDirty = 1;
      S.lmFrame = -1e9;
    }); /* a repeatable shot: every system does its work once more */
    R.commands.on('changed', () => this.stats(), 'changed: what changed last frame (spawned, moved, gone), which systems reacted and what was skipped');
    if (typeof GE !== 'undefined')
      GE.changed = () => this.stats();
  }
}
const GE_CHG_NAV = ['piece', 'floating', 'car', 'effect'], GE_CHG_LAMP = ['lamp'], GE_CHG_BLOCK = ['floating', 'effect', 'rock'];
