/* =====================================================================
   Predator Engine · simulation · fixed-step simulation, input frames, record and replay (sim/pe_fixedstep.js): class FixedStepSystem (SimStep).
   Until now every update step ran once a frame with the frame's own time step (the player, the moving objects and the shots already took whole 1/60 s
   steps inside the player step; the car, the boat and rock pieces took the frame's). This system can run the simulation apart from drawing:
   setting Simulation step   Per frame (as before, the default: nothing is wrapped differently, the pictures are the same)
                 Fixed: the simulation steps run in whole steps of 1 / rate (default 60 Hz) from an accumulator; a slow frame catches up with at
                 most "most steps in one frame" steps and the rest of the time is dropped (counted); every other step runs once a frame as before.
   which steps are simulation   PE_SIM_STEPS below: the car, the boat, the player step (player, moving objects, shots, debris), rock pieces, debris lifetime,
                 and the time of day (the hour moves in whole steps; the frame clock itself, time and the frame count, stays per frame).
                 Everything else is presentation: cameras and their smoothing, sky, weather particles, spray, the wake texture, plants, lights,
                 sound, bakes, GUI. The lake and river water simulation is a GPU pass with its own steps-per-frame setting and stays per frame.
                 SimStep.mark(system, textInLabel) adds a step; SimStep.report().steps lists every update step with its class.
   one tick                  one input frame is read (or taken from a replay) and put in place of the devices, queued world commands run, the hour moves,
                 every simulation step runs in its order with dt = the step, the devices are put back, listeners (the network) are told.
                 The simulation has its own random numbers for the tick (the engine generator and Math.random are swapped for seeded ones
                 and put back), so a frame's particles never change what the simulation draws.
   drawing between states    with "draw between the last two states" on, the player, the shots and debris, the car, the boat and the boat's chase camera
                 are drawn at last + (now - last) x (time left in the accumulator / step); the true state is put back before the next tick.
                 Rock pieces and floating objects use the latest state. A jump of more than 5 m in one tick (a respawn) is not blended.
   the pause hook            game states (core/pe_gamestate.js): while the simulation is held no time is added and no tick runs.
   Input frames: {x,z move, yaw, pit, fpp look, b bits (1 run, 2 jump, 4 shoot, 8 first person, 16 player on, 64 boat boost, 128 boat brake, 256 boat has input),
   bt,bs boat throttle and steer, m camera mode, c [[command,...args]]}. Keys, sticks and buttons are folded into one frame per tick and the simulation
   reads only that frame. Commands that change the world (crater, dig, smash, punch; SimStep.worldCommand(name) adds one) wait for the next tick and are
   part of its frame.
   Record and replay:   record start | stop | save [name] | load name | list | export        replay [name] | replay stop
   A recording holds the state at its first tick (player, motor, shots and debris, car, boat, hour, the simulation's seeds and clocks) and every input frame.
   Replay puts that state back and feeds the frames; at the end it compares the player's position and a hash of the state with the recording's.
   Recording and replay switch the fixed step on for as long as they run (the setting is not changed). Not put back by a replay: land edits, smashed rocks
   and their pieces, and the sea's wave field (read back from the GPU per frame), so runs that dig, smash or float are replayed as inputs, not guaranteed.
   v187: the analytic sea is a function of time, so with "floating things read the sea at the simulation's own time" (simSea) on, a boat run on it
   repeats exactly (the recording keeps the simulation's time). The FFT sea's read-back patch is still not put back.
   Calls: SimStep.onTick(fn(tick,h,frame,P,engine)) · SimStep.hash() · SimStep.report() · SimStep.line(). Commands: simstep, record, replay.
   Cost: Per frame: one comparison a frame. Fixed: the same steps, run 0 to n times a frame.
   ===================================================================== */
GameEngine.schema.Simulation = {
  simStep: { v: 'Per frame (as before)', options: ['Per frame (as before)', 'Fixed'], label: 'Simulation step' },
  simHz: [60, 20, 240, 10, 'Fixed step: rate (Hz)'],
  simCatch: [5, 1, 12, 1, 'Fixed step: most steps in one frame (catch-up)'],
  simLerp: { v: true, label: 'Fixed step: draw between the last two states (player, shots, car, boat)' },
  simSea: { v: false, label: 'Fixed step: floating things (boat, shots, swimmer) read the analytic sea at the simulation\'s own time, so a replay of the boat repeats exactly (off: the frame\'s time, as before; during a replay the drawn waves are then not the ones it rides)' },
  _note: 'Fixed runs the player, shots, car, boat and rock pieces in whole steps apart from drawing, with one input frame a step. Commands: record start|stop|save, replay.'
};
const PE_SIM_STEPS = [['vehicles', 'drive the car'], ['water.boat', ''], ['player', 'player, physics'], ['terrain.rocks', 'rock pieces'], ['terrain.destruct', '']]; /* [system, text in the step's label] */
const PE_SIM_CMDS = ['crater', 'dig', 'smash', 'punch']; /* commands that change the world: run at a tick, kept in its input frame */
const PE_SIM_NOOP = function () { };
/* plain data copied deep (typed arrays keep their type through JSON); functions, class instances and names that start with _ are left out */
const peSimClone = v => {
  if (v === null || typeof v !== 'object')
    return typeof v === 'function' ? undefined : v;
  if (ArrayBuffer.isView(v))
    return { __t: v.constructor.name, d: Array.from(v) };
  if (Array.isArray(v))
    return v.map(peSimClone);
  const pr = Object.getPrototypeOf(v);
  if (pr !== Object.prototype && pr !== null)
    return undefined;
  const o = {};
  for (const k in v) {
    if (k[0] === '_')
      continue;
    const c = peSimClone(v[k]);
    if (c !== undefined)
      o[k] = c;
  }
  return o;
};
const peSimThaw = v => {
  if (v === null || typeof v !== 'object')
    return v;
  if (Array.isArray(v))
    return v.map(peSimThaw);
  if (v.__t && Array.isArray(v.d))
    return new (globalThis[v.__t] || Float32Array)(v.d);
  const o = {};
  for (const k in v)
    o[k] = peSimThaw(v[k]);
  return o;
};
class FixedStepSystem extends PESystem {
  static key = 'simstep';
  static needs = ['commands', 'physics', 'player', 'camera', 'terrain'];
  static uses = ['gamestate', 'boat', 'vehicles']; /* asked for when they are there */
  constructor() {
    super('core.simstep', { label: 'Fixed-step simulation, input frames, record and replay', file: 'sim/pe_fixedstep.js', groups: ['Simulation'] });
    this.acc = 0;
    this.tick = 0;
    this.simT = 0;
    this.alpha = 1;
    this.behind = 0;
    this.on = false;
    this.force = 0;
    this.listeners = [];
    this.cmdQ = [];
    this.cmdRes = null;
    this.rec = null;
    this.play = null;
    this.last = null;
    this.lastReplay = null;
    this.stats = { frames: 0, ticks: 0, dropped: 0, max: 0, zero: 0 };
    this.seed = 0x9e3779b9;
    this.mseed = 0x85ebca6b;
    this.sims = [];
    this.lerped = [];
    this.trk = new Map();
    this.extra = [];
    this.worldCmds = new Set(PE_SIM_CMDS);
    this.dev = {};
    this.noKeys = new Set();
    this.noKeysB = new Set();
    this.P = null;
    /* Math.random for the length of a tick: mulberry32 on the simulation's own seed */
    this.mrnd = () => {
      let t = this.mseed = (this.mseed + 0x6D2B79F5) >>> 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  isOn(P) {
    return P.simStep === 'Fixed' || this.force > 0;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, core = R.core, self = this;
    /* the one hook into the scheduler: the update. Per frame, the core's own update runs untouched. */
    const orig = core.update.bind(core);
    core.update = (host, dt, t, P) => {
      self.P = P;
      if (P.simStep !== 'Fixed' && !self.force) {
        if (self.on)
          self.off(host);
        orig(host, dt, t, P);
        if (self.listeners.length)
          self.clockOnly(host, dt, P);
        return;
      }
      self.frame(core, host, dt, t, P);
    };
    core.freshIf('core.simstep', function () {
      self.unlerp(this);
      self.acc = 0;
      self.seed = 0x9e3779b9;
      self.mseed = 0x85ebca6b;
    }); /* a repeatable shot starts on a whole step with the same numbers */
    /* world commands wait for the next tick while the fixed step runs */
    const C = R.commands, run = C.run.bind(C);
    this.rawRun = run;
    C.run = (name, ...args) => {
      if (!args.length && typeof name === 'string' && /\s/.test(name.trim()))
        [name, ...args] = C.parse(name);
      if (self.on && self.worldCmds.has(name) && !self.held(G) && !self.play)
        return new Promise((ok, no) => self.cmdQ.push({ name, args, ok, no }));
      return run(name, ...args);
    };
    C.on('simstep', () => this.report(), 'simstep: the simulation step (per frame or fixed), which update steps are simulation, ticks and catch-up');
    C.on('record', (what, name) => this.record(what, name), 'record start|stop|save [name]|load name|list|export: record one input frame per simulation tick');
    C.on('replay', (name) => this.replay(name), 'replay [name|stop]: put the recording\'s first state back and play its input frames; reports the end state against the recording');
    if (typeof GE !== 'undefined') {
      GE.simstep = () => this.report();
      GE.record = (w, n) => this.record(w, n);
      GE.replay = n => this.replay(n);
    }
  }
  mark(sys, text) {
    this.extra.push([sys, text || '']);
    for (const e of this.R.core.steps)
      delete e._sim;
  }
  worldCommand(name) {
    this.worldCmds.add(name);
  }
  onTick(fn) {
    this.listeners.push(fn);
    return () => {
      const i = this.listeners.indexOf(fn);
      if (i >= 0)
        this.listeners.splice(i, 1);
    };
  }
  isSim(e) {
    if (e._sim === undefined) {
      e._sim = false;
      for (const [s, t] of PE_SIM_STEPS.concat(this.extra))
        if (e.sys.name === s && (!t || String(e.name).includes(t)))
          e._sim = true;
    }
    return e._sim;
  }
  held(host) {
    const g = this.R.gamestate;
    return !!(g && g.hold && !this.R.core.capture);
  }
  run(core, host, e, dt, t, P, dbg) {
    if (dbg) {
      core.jobMs = 0;
      const t0 = performance.now();
      e.fn.call(host, dt, t, P);
      e.sys.ms += performance.now() - t0 - core.jobMs;
    }
    else
      e.fn.call(host, dt, t, P);
  }
  /* ---------- a frame with the fixed step on ---------- */
  frame(core, host, dt, t, P) {
    const h = 1 / clamp(P.simHz || 60, 20, 240), dbg = typeof PE_DEBUG !== 'undefined' && PE_DEBUG;
    if (!this.on) {
      this.on = true;
      this.acc = h * .999999;
      this.simT = this.R.core.time || 0;
    } /* the first fixed frame takes a step whatever its length */
    this.unlerp(host);
    if (dbg)
      for (const s of core.systems.values())
        s.ms = 0;
    const S = this.sims;
    S.length = 0;
    let anchor = null;
    for (const e of core.steps)
      if (this.isSim(e)) {
        S.push(e);
        if (!anchor && e.at >= 90)
          anchor = e;
      }
    if (!anchor)
      anchor = S[0] || null; /* the ticks run where the car's step is, just before the cameras that follow */
    for (const e of core.steps) {
      if (e._sim) {
        if (e === anchor)
          this.ticks(core, host, dt, t, P, h, dbg);
        continue;
      }
      if (core.paused(e, P))
        continue;
      const hr = P.hour;
      this.run(core, host, e, dt, t, P, dbg);
      if (P.dayRun && e.name === 'clock' && e.sys.name === 'core')
        P.hour = hr;
    } /* the time of day moves in the ticks */
    if (!anchor)
      this.ticks(core, host, dt, t, P, h, dbg);
  }
  ticks(core, host, dt, t, P, h, dbg) {
    const St = this.stats;
    St.frames++;
    this.frameT = this.R.core.time || 0;
    if (this.held(host)) {
      if (P.simLerp !== false)
        this.lerp(host, this.alpha);
      return;
    }
    this.acc += dt;
    let n = Math.floor(this.acc / h + 1e-9);
    const max = Math.max(1, Math.round(P.simCatch || 5));
    if (n > max) {
      St.dropped += n - max;
      this.acc -= (n - max) * h;
      n = max;
    }
    if (n > St.max)
      St.max = n;
    if (!n)
      St.zero++;
    if (n) {
      const fly = this.R.core.hook('flyStep'), rs = this.R.physics.rs0, mr = Math.random;
      this.R.core.hook('flyStep', PE_SIM_NOOP);
      this.R.physics.rs0 = this.seed;
      Math.random = this.mrnd; /* the fly camera is a camera: it moves once a frame, below */
      const sea = !!P.simSea, ft = this.R.core.time; /* simSea: the sea's clock is the simulation's for the length of the ticks (water/sea_probe.js reads the frame's time) */
      this.inTick = true;
      try {
        for (let k = 0; k < n; k++) {
          this.behind = this.acc - (k + 1) * h;
          this.keep(host);
          if (sea)
            this.R.core.time = this.simT;
          this.one(core, host, t, P, h, dbg);
        }
      }
      finally {
        if (sea)
          this.R.core.time = ft;
        this.inTick = false;
        this.seed = this.R.physics.rs0;
        this.R.physics.rs0 = rs;
        Math.random = mr;
        this.R.core.hook('flyStep', fly);
      }
      this.acc -= n * h;
    }
    const Y = this.R.player.ply;
    if (Y && Y.fly && this.R.camera.fly && this.R.camera.flyStep)
      this.R.camera.flyStep(dt, P);
    this.alpha = clamp(this.acc / h, 0, 1);
    if (P.simLerp !== false)
      this.lerp(host, this.alpha);
  }
  one(core, host, t, P, h, dbg) {
    let fr;
    const pl = this.play;
    if (pl) {
      fr = pl.frames[pl.i++];
    }
    else {
      fr = this.sample(host, P);
      if (this.cmdQ.length) {
        fr.c = this.cmdQ.map(q => [q.name, ...q.args]);
        this.cmdRes = this.cmdQ.splice(0);
      }
    }
    this.apply(host, P, fr);
    this.yawIn = fr.yaw;
    if (fr.c)
      fr.c.forEach((c, i) => {
        const q = this.cmdRes && this.cmdRes[i];
        let p;
        try {
          p = this.rawRun(c[0], ...c.slice(1));
        }
        catch (e) {
          p = Promise.reject(e);
        }
        p.then(v => q && q.ok(v), e => q && q.no(e));
      });
    this.cmdRes = null;
    if (P.dayRun)
      P.hour = (P.hour + h * P.daySpeed) % 24;
    for (const e of this.sims)
      if (!core.paused(e, P))
        this.run(core, host, e, h, t, P, dbg);
    this.unapply(host);
    this.tick++;
    this.simT += h;
    this.stats.ticks++;
    if (this.rec)
      this.rec.frames.push(fr);
    for (const f of this.listeners)
      f(this.tick, h, fr, P, host);
    if (pl && pl.i >= pl.frames.length)
      this.playEnd(host, P);
  }
  /* per frame mode with someone listening (the network): ticks are only counted and the input frame read, nothing is simulated here */
  clockOnly(host, dt, P) {
    const h = 1 / clamp(P.simHz || 60, 20, 240);
    if (this.held(host))
      return;
    this.acc += dt;
    let n = Math.floor(this.acc / h + 1e-9);
    if (n > 5) {
      this.acc -= (n - 5) * h;
      n = 5;
    }
    for (let k = 0; k < n; k++) {
      this.behind = this.acc - (k + 1) * h;
      this.tick++;
      const fr = this.sample(host, P);
      for (const f of this.listeners)
        f(this.tick, h, fr, P, host);
    }
    this.acc -= n * h;
  }
  off(host) {
    this.unlerp(host);
    this.on = false;
    this.acc = 0;
    this.alpha = 1;
    for (const q of this.cmdQ.splice(0))
      this.rawRun(q.name, ...q.args).then(q.ok, q.no);
  }
  /* ---------- input frames ---------- */
  sample(host, P) {
    const Y = this.R.player.ply, fr = { x: 0, z: 0, yaw: 0, pit: 0, fpp: 0, b: 0, m: Math.max(0, GE_CAM.indexOf(P.camMode)) };
    if (Y) {
      const K = Y.keys;
      fr.x = clamp(Y.stick[0] + (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), -1, 1);
      fr.z = clamp(Y.stick[1] + (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), -1, 1);
      fr.yaw = Y.yaw;
      fr.pit = Y.pitch;
      fr.fpp = Y.fpPitch;
      fr.b = ((Y.run || K.has('ShiftLeft') || K.has('ShiftRight')) ? 1 : 0) | ((Y.jump || K.has('Space')) ? 2 : 0) | ((Y.fire || K.has('KeyF') || K.has('KeyE')) ? 4 : 0) | (Y.fp ? 8 : 0) | (Y.on ? 16 : 0);
    }
    const B = this.R.boat, mode = P.camMode === GE_CAM[5];
    if (B && (B.api || mode)) {
      let thr = 0, st = 0, boost = 0, brake = 0;
      const K = B.keys, D = B.drive, A = B.api;
      if (mode) {
        if (K.has('KeyW') || K.has('ArrowUp'))
          thr += 1;
        if (K.has('KeyS') || K.has('ArrowDown'))
          thr -= 1;
        if (K.has('KeyD') || K.has('ArrowRight'))
          st += 1;
        if (K.has('KeyA') || K.has('ArrowLeft'))
          st -= 1;
        thr += D.y;
        st += D.x;
        boost = (K.has('ShiftLeft') || K.has('ShiftRight') || D.boost) ? 1 : 0;
        brake = (K.has('Space') || D.brake) ? 1 : 0;
      }
      if (A) {
        thr += A.throttle || 0;
        st += A.steer || 0;
        boost = boost || A.boost ? 1 : 0;
        brake = brake || A.brake ? 1 : 0;
      }
      fr.bt = clamp(thr, -1, 1);
      fr.bs = clamp(st, -1, 1);
      fr.b |= 256 | (boost ? 64 : 0) | (brake ? 128 : 0);
    }
    return fr;
  }
  /* the frame in place of the devices for the length of the tick */
  apply(host, P, fr) {
    const Y = this.R.player.ply, A = this.dev, pl = !!this.play;
    A.Y = null;
    A.B = null;
    if (pl && fr.m !== undefined && GE_CAM[fr.m] !== undefined && P.camMode !== GE_CAM[fr.m])
      P.camMode = GE_CAM[fr.m];
    if (Y) {
      A.Y = Y;
      A.keys = Y.keys;
      A.stick = Y.stick;
      A.run = Y.run;
      A.jump = Y.jump;
      A.fire = Y.fire;
      this.noKeys.clear();
      Y.keys = this.noKeys;
      Y.stick = A.mine = [fr.x, fr.z];
      Y.run = A.r1 = !!(fr.b & 1);
      Y.jump = A.j1 = !!(fr.b & 2);
      Y.fire = A.f1 = !!(fr.b & 4);
      if (pl) {
        Y.yaw = fr.yaw;
        Y.pitch = fr.pit;
        Y.fpPitch = fr.fpp;
      }
    }
    const B = this.R.boat;
    if (B && ((fr.b & 256) || pl)) {
      A.B = B;
      A.bk = B.keys;
      A.bd = B.drive;
      A.ba = B.api;
      this.noKeysB.clear();
      B.keys = this.noKeysB;
      B.drive = { x: 0, y: 0, boost: 0, brake: 0 };
      B.api = (fr.b & 256) ? { throttle: fr.bt, steer: fr.bs, boost: !!(fr.b & 64), brake: !!(fr.b & 128) } : null;
    }
  }
  /* the devices back (a value the tick itself changed, such as the on-screen buttons being rebuilt, is kept) */
  unapply(host) {
    const A = this.dev, Y = A.Y;
    if (Y) {
      Y.keys = A.keys;
      if (Y.stick === A.mine)
        Y.stick = A.stick;
      if (Y.run === A.r1)
        Y.run = A.run;
      if (Y.jump === A.j1)
        Y.jump = A.jump;
      if (Y.fire === A.f1)
        Y.fire = A.fire;
      A.Y = null;
    }
    const B = A.B;
    if (B) {
      B.keys = A.bk;
      B.drive = A.bd;
      B.api = A.ba;
      A.B = null;
    }
  }
  /* ---------- drawing between the last two states ---------- */
  singles(host) {
    const Y = this.R.player.ply, V = this.R.vehicles, B = this.R.boat, o = this._one || (this._one = []);
    o.length = 0;
    if (Y && Y.on)
      o.push('ply', Y.pos);
    if (V && V.on && V.sim && V.sim.pos)
      o.push('car', V.sim.pos);
    if (B && B.on && B.ready) {
      o.push('boat', B.pos);
      if (B.camE)
        o.push('boatCam', B.camE);
    }
    return o;
  }
  /* before a tick: where everything is */
  keep(host) {
    const o = this.singles(host), T = this.trk, n = this.tick;
    for (let i = 0; i < o.length; i += 2) {
      let r = T.get(o[i]);
      if (!r)
        T.set(o[i], r = { _sp: [0, 0, 0], _sc: [0, 0, 0, 0, 0, 0], _spT: -1 });
      const v = o[i + 1];
      r._sp[0] = v[0];
      r._sp[1] = v[1];
      r._sp[2] = v[2];
      r._spT = n;
    }
    const A = this.R.player.balls;
    if (A)
      for (const b of A) {
        const s = b._sp || (b._sp = [0, 0, 0]);
        s[0] = b.p[0];
        s[1] = b.p[1];
        s[2] = b.p[2];
        b._spT = n;
      }
  }
  lerp(host, a) {
    const L = this.lerped;
    L.length = 0;
    if (!(a < 1))
      return;
    const n = this.tick - 1;
    const put = (r, v) => {
      if (!r._sp || r._spT !== n)
        return;
      const s = r._sp, dx = v[0] - s[0], dy = v[1] - s[1], dz = v[2] - s[2];
      if (dx * dx + dy * dy + dz * dz > 25)
        return;
      const c = r._sc || (r._sc = [0, 0, 0, 0, 0, 0]);
      c[0] = v[0];
      c[1] = v[1];
      c[2] = v[2];
      c[3] = v[0] = s[0] + dx * a;
      c[4] = v[1] = s[1] + dy * a;
      c[5] = v[2] = s[2] + dz * a;
      L.push(r, v);
    };
    const o = this.singles(host), T = this.trk;
    let boat = false, car = false;
    for (let i = 0; i < o.length; i += 2) {
      const r = T.get(o[i]);
      if (r) {
        put(r, o[i + 1]);
        if (o[i] === 'boat')
          boat = true;
        if (o[i] === 'car')
          car = true;
      }
    }
    const A = this.R.player.balls;
    if (A)
      for (const b of A)
        put(b, b.p);
    this.redraw(boat, car);
    this.lb = boat;
    this.lc = car;
  }
  /* the true state back (before the next tick, a snapshot or a hash); something moved by other code in between is left where it was put */
  unlerp(host) {
    const L = this.lerped;
    if (!L.length)
      return;
    for (let i = 0; i < L.length; i += 2) {
      const r = L[i], v = L[i + 1], c = r._sc;
      if (v[0] === c[3] && v[1] === c[4] && v[2] === c[5]) {
        v[0] = c[0];
        v[1] = c[1];
        v[2] = c[2];
      }
      else
        r._spT = -1;
    }
    L.length = 0;
    this.redraw(this.lb, this.lc);
  }
  redraw(boat, car) {
    const B = this.R.boat, V = this.R.vehicles;
    if (boat && B && B.matrices)
      B.matrices();
    if (car && V && V.car)
      V.car._t = null;
  } /* the boat's matrix and the car's joints are made from the position */
  /* ---------- state: snapshot, restore, hash ---------- */
  snap(host, P) {
    this.unlerp(host);
    const Y = this.R.player.ply, V = this.R.vehicles, B = this.R.boat, S = { cam: Math.max(0, GE_CAM.indexOf(P.camMode)), hour: P.hour, seed: this.seed, mseed: this.mseed, ptime: this.R.physics.ptime || 0, simT: this.simT };
    if (Y)
      S.ply = peSimClone({ on: Y.on, fp: Y.fp, pos: Y.pos, vel: Y.vel, yaw: Y.yaw, pitch: Y.pitch, fpPitch: Y.fpPitch, camD: Y.camD, ms: Y.ms, acc: Y.acc, shootT: Y.shootT, shots: Y.shots, swim: Y.swim, depth: Y.depth });
    S.balls = (this.R.player.balls || []).map(peSimClone);
    if (V && V.sim)
      S.car = peSimClone(V.sim);
    if (B && B.ready)
      S.boat = peSimClone({ pos: B.pos, q: B.q, v: B.v, w: B.w, throttle: B.throttle, nozzle: B.nozzle, boost: B.boost, speed: B.speed, draft: B.draft, pdraft: B.pdraft, flipT: B.flipT, slam: B.slam, sternWet: B.sternWet, wet: B.wet, aground: B.aground });
    this.relerp(host);
    return S;
  }
  restore(host, P, S) {
    this.unlerp(host);
    for (const r of this.trk.values())
      r._spT = -1;
    if (GE_CAM[S.cam] !== undefined)
      P.camMode = GE_CAM[S.cam];
    if (S.hour != null)
      P.hour = S.hour;
    this.seed = S.seed >>> 0;
    this.mseed = S.mseed >>> 0;
    this.R.physics.ptime = S.ptime;
    this.simT = S.simT;
    this.acc = 0;
    this.alpha = 1;
    const Y = this.R.player.playInit();
    this.R.player.sync(P); /* the on-screen controls settle now, not inside the first tick */
    if (S.ply) {
      const s = peSimThaw(S.ply);
      Y.spawned = true;
      Y.genN = this.R.terrain.genN;
      for (const k of ['on', 'fp', 'yaw', 'pitch', 'fpPitch', 'camD', 'acc', 'shootT', 'shots', 'swim', 'depth'])
        Y[k] = s[k];
      Y.pos = s.pos.slice();
      Y.vel = s.vel.slice();
      Y.ms = s.ms;
    }
    for (const b of this.R.player.balls || [])
      geBallFree(b);
    this.R.player.balls = (S.balls || []).map(s0 => {
      const s = peSimThaw(s0), o = geBallBody(s.p[0], s.p[1], s.p[2], s.v[0], s.v[1], s.v[2], s.w[0], s.w[1], s.w[2]);
      for (let i = 0; i < 4; i++)
        o.q[i] = s.q[i];
      for (let i = 0; i < 9; i++)
        o.R[i] = s.R[i];
      return Object.assign(s, { p: o.p, v: o.v, w: o.w, q: o.q, R: o.R, _pb: o._pb });
    });
    const V = this.R.vehicles, B = this.R.boat;
    if (S.car && V && V.trk) {
      V.sim = peSimThaw(S.car);
      if (V.car)
        V.car._t = null;
    }
    if (S.boat && B && B.ready) {
      const s = peSimThaw(S.boat);
      for (const k in s)
        B[k] = Array.isArray(s[k]) ? s[k].slice() : s[k];
      B.matrices();
    }
  }
  /* a hash of the simulation state, from the exact bits of every number (FNV-1a, two passes) */
  hash(host) {
    host = host || this.G;
    this.unlerp(host);
    const P = this.P || {}, Y = this.R.player.ply, V = this.R.vehicles, B = this.R.boat, a = [this.R.physics.ptime || 0, P.hour || 0];
    if (Y)
      a.push(Y.pos[0], Y.pos[1], Y.pos[2], Y.vel[0], Y.vel[1], Y.vel[2], this.yawIn || 0, Y.depth || 0, Y.shots || 0, Y.on ? 1 : 0); /* the yaw is an input: the last tick's, not what a device has made of it since */
    for (const b of this.R.player.balls || [])
      a.push(b.p[0], b.p[1], b.p[2], b.v[0], b.v[1], b.v[2], b.q[0], b.q[1], b.q[2], b.q[3]);
    if (V && V.on && V.sim)
      a.push(V.sim.s, V.sim.v, V.sim.y, V.sim.lap);
    if (B && B.on && B.ready)
      a.push(...B.pos, ...B.q, ...B.v, ...B.w);
    const u = new Uint8Array(new Float64Array(a).buffer);
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < u.length; i++) {
      h1 = Math.imul(h1 ^ u[i], 0x01000193);
      h2 = Math.imul(h2 ^ u[i], 0x85ebca6b) + i | 0;
    }
    this.relerp(host);
    return ('0000000' + (h1 >>> 0).toString(16)).slice(-8) + ('0000000' + (h2 >>> 0).toString(16)).slice(-8);
  }
  pos(host) {
    this.unlerp(host);
    const Y = this.R.player.ply, p = Y ? Y.pos.slice() : null;
    this.relerp(host);
    return p;
  }
  relerp(host) {
    if (!this.inTick && this.on && this.P && this.P.simLerp !== false)
      this.lerp(host, this.alpha);
  }
  /* ---------- record and replay ---------- */
  store() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    }
    catch (e) {
      return null;
    }
  }
  record(what, name) {
    const host = this.G, P = this.P;
    if (!P)
      return { refused: 'the engine has not drawn a frame yet' };
    what = String(what || 'status');
    name = String(name || 'last');
    if (what === 'start') {
      if (this.play)
        return { refused: 'a replay is running (replay stop)' };
      if (this.rec)
        return { recording: true, ticks: this.rec.frames.length };
      this.rec = { v: 1, hz: clamp(P.simHz || 60, 20, 240), made: new Date().toISOString(), init: this.snap(host, P), frames: [] };
      this.force++;
      return { recording: true, rate: this.rec.hz, fixedStep: P.simStep === 'Fixed' ? 'on (setting)' : 'on while recording' };
    }
    if (what === 'stop') {
      const r = this.rec;
      if (!r)
        return { refused: 'not recording' };
      this.rec = null;
      this.force = Math.max(0, this.force - 1);
      r.ticks = r.frames.length;
      r.endHash = this.hash(host);
      r.endPos = this.pos(host);
      this.last = r;
      return { recorded: r.ticks, seconds: +(r.ticks / r.hz).toFixed(2), endHash: r.endHash, endPos: r.endPos };
    }
    if (what === 'save') {
      const r = this.last;
      if (!r)
        return { refused: 'nothing recorded (record start, record stop)' };
      const s = JSON.stringify(r), st = this.store();
      if (!st)
        return { refused: 'no storage here', bytes: s.length };
      try {
        st.setItem('pe.rec.' + name, s);
      }
      catch (e) {
        return { refused: String(e.message || e), bytes: s.length };
      }
      return { saved: name, ticks: r.ticks, bytes: s.length };
    }
    if (what === 'load') {
      const st = this.store(), s = st && st.getItem('pe.rec.' + name);
      if (!s)
        return { refused: 'no recording "' + name + '"' };
      this.last = JSON.parse(s);
      return { loaded: name, ticks: this.last.ticks, rate: this.last.hz };
    }
    if (what === 'list') {
      const st = this.store(), out = [];
      if (st)
        for (let i = 0; i < st.length; i++) {
          const k = st.key(i);
          if (k && k.startsWith('pe.rec.'))
            out.push(k.slice(7));
        }
      return out;
    }
    if (what === 'export')
      return this.last;
    return { recording: !!this.rec, ticks: this.rec ? this.rec.frames.length : 0, last: this.last ? { ticks: this.last.ticks, endHash: this.last.endHash } : null, replaying: !!this.play };
  }
  replay(name) {
    const host = this.G, P = this.P;
    if (!P)
      return { refused: 'the engine has not drawn a frame yet' };
    if (name === 'stop') {
      if (!this.play)
        return { refused: 'no replay running' };
      this.play.frames.length = this.play.i;
      this.playEnd(host, P);
      return this.lastReplay;
    }
    if (this.rec)
      return { refused: 'recording (record stop first)' };
    if (this.play)
      return { refused: 'a replay is running (replay stop)' };
    if (name && typeof name === 'string') {
      const r = this.record('load', name);
      if (r.refused)
        return r;
    }
    else if (name && typeof name === 'object' && name.frames)
      this.last = name;
    const r = this.last;
    if (!r || !r.frames || !r.frames.length)
      return { refused: 'nothing to replay (record start, record stop)' };
    if (r.hz !== clamp(P.simHz || 60, 20, 240))
      return { refused: 'the recording was made at ' + r.hz + ' Hz; set simHz ' + r.hz };
    this.force++;
    if (!this.on) {
      this.on = true;
      this.simT = this.R.core.time || 0;
    }
    this.restore(host, P, r.init);
    return new Promise(done => {
      this.play = { frames: r.frames.slice(), i: 0, rec: r, done };
    });
  }
  playEnd(host, P) {
    const pl = this.play;
    if (!pl)
      return;
    this.play = null;
    this.force = Math.max(0, this.force - 1);
    const r = pl.rec, pos = this.pos(host), e = r.endPos, whole = pl.i >= r.frames.length;
    const out = { replayed: pl.i, of: r.frames.length, hash: this.hash(host), expected: r.endHash, pos, expectedPos: e, posError: pos && e ? Math.hypot(pos[0] - e[0], pos[1] - e[1], pos[2] - e[2]) : null };
    out.match = whole && out.hash === out.expected;
    this.lastReplay = out;
    if (this.frameT != null)
      this.simT = this.frameT; /* after a replay the simulation's clock joins the frame's again */
    pl.done(out);
  }
  report() {
    const core = this.R.core, P = this.P || {}, S = this.stats, fixed = this.isOn(P);
    return { mode: fixed ? 'Fixed' : 'Per frame (as before)', setting: P.simStep, forcedByRecordOrReplay: this.force > 0, rate: clamp(P.simHz || 60, 20, 240), tick: this.tick, ticksPerFrame: S.frames ? +(S.ticks / S.frames).toFixed(3) : 0, mostInAFrame: S.max, framesWithNoTick: S.zero, dropped: S.dropped,
      drawnBetweenStates: fixed && P.simLerp !== false, alpha: +this.alpha.toFixed(3), recording: this.rec ? this.rec.frames.length : false, replaying: this.play ? this.play.i + '/' + this.play.frames.length : false, lastReplay: this.lastReplay, worldCommands: [...this.worldCmds],
      steps: core.steps.map(e => ({ step: e.sys.name + ': ' + e.name, at: e.at, runs: this.isSim(e) ? 'simulation (fixed)' : e.sys.name === 'core' && e.name === 'clock' ? 'presentation (per frame); its time of day is simulation' : 'presentation (per frame)' })) };
  }
  line() {
    const P = this.P || {}, S = this.stats, sims = this.R.core.steps.filter(e => this.isSim(e)).length;
    if (!this.isOn(P))
      return `simulation step: per frame (as before) · ${sims} update steps would run fixed (the car, the boat, the player and shots, rock pieces, debris) · the player and shots already take 1/60 s steps inside their step` + (this.listeners.length ? ` · tick clock for the network: tick ${this.tick}` : '');
    return `simulation step: FIXED ${clamp(P.simHz || 60, 20, 240)} Hz${this.force ? ' (for the recording or replay)' : ''} · tick ${this.tick} · ${S.frames ? (S.ticks / S.frames).toFixed(2) : 0} ticks a frame (most ${S.max}, ${S.dropped} dropped in catch-up) · ${sims} steps fixed · drawn between states ${P.simLerp !== false ? 'on' : 'off'}${this.rec ? ' · RECORDING ' + this.rec.frames.length + ' frames' : ''}${this.play ? ' · REPLAY ' + this.play.i + '/' + this.play.frames.length : ''}${this.lastReplay ? ' · last replay ' + (this.lastReplay.match ? 'matched' : 'DIFFERED') + ' (' + this.lastReplay.replayed + ' ticks)' : ''}`;
  }
}
