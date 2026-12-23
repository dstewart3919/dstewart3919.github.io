/* =====================================================================
   Predator Engine · event bus. Systems never call each other directly: they publish events here, and any system that cares subscribes.
   Queued by default: emit() stores the event, and flush() hands the queue out at one fixed point in each frame (the end of update,
   after the simulation and before rendering), so events always arrive in the same order. {now:true} delivers at once.
   Every event is stamped with the frame it was emitted in, and the last 256 are kept: GE.events() reads them, and replay will.
   Payloads (all positions in metres, world space):
   footstep        {at:[x,y,z], code, layer, ground, speed}   code = the terrain layer id under the foot, layer = its name,
                                ground = what a footprint there is made of (null on rock, road, ice)
   impact          {at, normal, codes, force}
   shot            {origin:[x,y,z], dir:[x,y,z], speed, n}
   splash          {at, size}
   material.change {entity, from, to}
   weather.change  {from, to, mode}
   time.change     {hour, from, running}   once per whole hour, or when the hour is moved
   state.change    {machine, from, to}     machine: 'camera' | 'player'
   entity.added    {id, kind}   entity.removed {id}
   asset.loaded    {id}
   tier.change     {tier, auto, why, gpu}
   vehicle.jump    {at, speed}   vehicle.land {at, airtime, height, impact}   vehicle.spin {at, speed}   vehicle.spinEnd {at}   vehicle.lap {lap, time}
   camera.cut      {rig, label}   a car camera rig cut (ge_cams.js)
   terrainChanged  {x0, z0, x1, z1}   the height map changed inside this world box at run time (GameEngine.terrainChanged, terrain/destruct.js)
   ===================================================================== */
/* the debug switch (top left of the page, or GE.debug()): off, no debugging feature runs (read-outs, the event log, profiling read-out);
   error catching is not behind it. Remembered per browser. */
let PE_DEBUG = (() => {
  try {
    return localStorage.getItem('pe_debug') === '1';
  }
  catch (e) {
    return false;
  }
})();
const GE_EVENTS = ['footstep', 'impact', 'shot', 'splash', 'material.change', 'weather.change', 'time.change', 'state.change', 'entity.added', 'entity.removed', 'asset.loaded', 'tier.change', 'vehicle.jump', 'vehicle.land', 'vehicle.spin', 'vehicle.spinEnd', 'vehicle.lap', 'camera.cut', 'boat.hit', 'asset.fetched', 'cmd.run', 'terrainChanged'];
class EventSystem extends PESystem {
  static key = 'events';
  static needs = [];
  static uses = ['log', 'player']; /* asked for when they are there */
  static persist = ['subs', 'q', 'log', 'count', 'warned', 'W', 'frame']; /* kept across reload <system> (core/pe_iface.js) */
  constructor() {
    super('events', { label: 'Event system', file: 'events/ge_events.js' });
    this.subs = new Map();
    this.q = [];
    this.log = [];
    this.count = {};
    this.frame = 0;
    this.warned = new Set();
    this.W = {};
  }
  /* made first in engine/main.js, so every other system's init can subscribe through R.events (the old engine object keeps its name for it: GameEngine.events) */
  init(R) {
    this.R = R;
    const G = R.engine;
    G.events = this;
    R.core.step('events', 'watch and hand out', (dt, t, P) => {
      this.watch(P, G);
      this.flush(this.R.core.frameN);
    }, 120);
  }
  on(name, fn) {
    this.known(name);
    let a = this.subs.get(name);
    if (!a)
      this.subs.set(name, a = []);
    a.push(fn);
    return () => this.off(name, fn);
  }
  off(name, fn) {
    const a = this.subs.get(name);
    if (a) {
      const i = a.indexOf(fn);
      if (i >= 0)
        a.splice(i, 1);
    }
  }
  emit(name, data, o) {
    this.known(name);
    const e = { name, frame: this.frame, data: data || {} };
    if (o && o.now)
      this.deliver(e);
    else
      this.q.push(e);
  }
  flush(frame) {
    const q = this.q;
    this.q = [];
    for (const e of q)
      this.deliver(e);
    this.frame = frame;
  }
  deliver(e) {
    if (PE_DEBUG) {
      this.log.push(e);
      if (this.log.length > 256)
        this.log.splice(0, this.log.length - 256);
      this.count[e.name] = (this.count[e.name] || 0) + 1;
    } /* the log is a debugging feature */
    const a = this.subs.get(e.name);
    if (a)
      for (const fn of a.slice()) {
        try {
          fn(e.data, e);
        }
        catch (err) {
          console.error('event ' + e.name, err);
        }
      }
  }
  known(name) {
    if (!GE_EVENTS.includes(name) && !this.warned.has(name)) {
      this.warned.add(name);
      console.warn('Predator Engine: "' + name + '" is not in the event list (GE_EVENTS)');
    }
  }
  recent(n = 32, name) {
    const l = name ? this.log.filter(e => e.name === name) : this.log;
    return l.slice(-n);
  }
  /* settings and states that publish events when they change: the hour, the weather, the camera mode and the player's state.
     The first frame only records them, so a page load publishes nothing. */
  watch(P, G) {
    const W = this.W, E = this, Y = this.R.player && this.R.player.ply;
    {
      const hr = P.hour, hf = Math.floor(hr);
      if (W.hr != null && (hf !== W.hf || Math.abs(hr - W.hr) > .25))
        E.emit('time.change', { hour: +hr.toFixed(2), from: +W.hr.toFixed(2), running: !!P.dayRun });
      if (W.hr == null || hf !== W.hf || Math.abs(hr - W.hr) > .25)
        W.hf = hf;
      W.hr = hr;
    }
    {
      const wx = P.weather + '|' + P.wxMode;
      if (W.wx != null && wx !== W.wx)
        E.emit('weather.change', { from: W.wxName, to: P.weather, mode: P.wxMode });
      W.wx = wx;
      W.wxName = P.weather;
    }
    if (W.cam != null && P.camMode !== W.cam)
      E.emit('state.change', { machine: 'camera', from: W.cam, to: P.camMode });
    W.cam = P.camMode;
    {
      const st = !(Y && Y.on) ? 'off' : Y.swim ? 'swim' : 'walk';
      if (W.ply != null && st !== W.ply)
        E.emit('state.change', { machine: 'player', from: W.ply, to: st });
      W.ply = st;
    }
  }
}
GameEngine.setDebug = function (on) {
  PE_DEBUG = !!on;
  try {
    localStorage.setItem('pe_debug', PE_DEBUG ? '1' : '0');
  }
  catch (e) { }
  const cb = typeof document !== 'undefined' && document.getElementById('dbg');
  if (cb)
    cb.checked = PE_DEBUG;
  if (!PE_DEBUG)
    this.stat = '';
  if (Predator.R.log)
    Predator.R.log.badge();
  return PE_DEBUG;
};
