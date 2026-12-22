/* =====================================================================
   Predator Engine · core · object pools (core/pe_pool.js): class PEPool, and the system that keeps them, PoolSystem (Pools). v185.
   Short-lived things (shots, crater debris, the small vectors a physics step makes and throws away) used to be made new each time and left for the garbage
   collector, which then stops the frame now and then to clear them. A pool hands back one that was used before.
   Two kinds:
   a pool      Pools.make(name,make,reset,cap) -> PEPool.   pool.get() an object (a used one if there is one), pool.put(o) hand it back when it is done.
         reset(o) is run when it is handed back; cap is how many spare ones are kept. Putting the same object back twice is ignored.
   scratch     values that live no longer than the frame, taken in a row and all given back at once when the next frame starts (nothing to hand back):
           Pools.v3(x,y,z) -> [x,y,z]      Pools.xyz(x,y,z) -> {x,y,z}      Pools.v4(x,y,z,w)      Pools.f32(n) -> Float32Array(n) (n = 3, 4, 6, 9 or 16)
         Never keep a scratch value past the frame (copy it instead).
   Setting "pooling" (group Performance) off: every get() and every scratch value is made new, as before v185 (the old behaviour, for comparison).
   Who uses it (v185): shots and crater debris records (collision/physics.js, terrain/destruct.js); the ball physics step's vectors and box queries
   (collision/ball_pool.js, physics.js); the rock pieces' step (rocks/piece_step.js keeps its work arrays on each body); the GL state cache's kept uniform values.
   Pools.stats()   per pool: made, reused, live, spare; scratch: taken a frame, the most taken in one frame, made new a frame
   Pools.line()    the Report line        Command: pools        GE.pools()
   ===================================================================== */
class PEPool {
  constructor(name, make, reset, cap) {
    this.name = name;
    this.make = make;
    this.reset = reset || null;
    this.cap = cap || 256;
    this.free = [];
    this.made = 0;
    this.reused = 0;
    this.live = 0;
    this.back = 0;
    this.lost = 0;
  }
  get() {
    let o;
    if (this.free.length && PEPool.on) {
      o = this.free.pop();
      o.__free = false;
      this.reused++;
    }
    else {
      o = this.make();
      this.made++;
    }
    this.live++;
    return o;
  }
  put(o) {
    if (!o || o.__free)
      return false;
    this.live = Math.max(0, this.live - 1);
    this.back++;
    if (!PEPool.on || this.free.length >= this.cap) {
      this.lost++;
      return false;
    }
    if (this.reset)
      this.reset(o);
    o.__free = true;
    this.free.push(o);
    return true;
  }
  stats() {
    return { made: this.made, reused: this.reused, live: this.live, spare: this.free.length, handedBack: this.back };
  }
}
PEPool.on = true;
/* scratch: one growing row per shape, an index that goes back to 0 each frame */
class PEScratch {
  constructor(make) {
    this.make = make;
    this.a = [];
    this.i = 0;
    this.peak = 0;
    this.grown = 0;
  }
  next() {
    if (!PEPool.on) {
      this.grown++;
      this.i++;
      return this.make();
    }
    const a = this.a;
    if (this.i >= a.length) {
      a.push(this.make());
      this.grown++;
    }
    return a[this.i++];
  }
  reset() {
    if (this.i > this.peak)
      this.peak = this.i;
    const n = this.i;
    this.i = 0;
    return n;
  }
}
class PoolSystem extends PESystem {
  static key = 'pools';
  static needs = [];
  constructor() {
    super('core.pools', { label: 'Object pools: short-lived objects reused instead of made new', file: 'core/pe_pool.js', groups: ['Performance'] });
    this.pools = new Map();
    this.frames = 0;
    this.taken = 0;
    this.f0 = 0;
    this.t0 = 0;
    this.g0 = 0;
    this.sV3 = new PEScratch(() => [0, 0, 0]);
    this.sV4 = new PEScratch(() => [0, 0, 0, 0]);
    this.sXyz = new PEScratch(() => ({ x: 0, y: 0, z: 0 }));
    this.sF = {};
    this.rows = [this.sV3, this.sV4, this.sXyz];
  }
  make(name, make, reset, cap) {
    let p = this.pools.get(name);
    if (!p) {
      p = new PEPool(name, make, reset, cap);
      this.pools.set(name, p);
    }
    return p;
  }
  pool(name) {
    return this.pools.get(name) || null;
  }
  v3(x, y, z) {
    const o = this.sV3.next();
    o[0] = x;
    o[1] = y;
    o[2] = z;
    return o;
  }
  v4(x, y, z, w) {
    const o = this.sV4.next();
    o[0] = x;
    o[1] = y;
    o[2] = z;
    o[3] = w;
    return o;
  }
  xyz(x, y, z) {
    const o = this.sXyz.next();
    o.x = x;
    o.y = y;
    o.z = z;
    return o;
  }
  f32(n) {
    let s = this.sF[n];
    if (!s) {
      s = this.sF[n] = new PEScratch(() => new Float32Array(n));
      this.rows.push(s);
    }
    return s.next();
  }
  /* the frame starts: every scratch value is free again */
  frame(P) {
    PEPool.on = !P || P.pooling !== false;
    let n = 0;
    for (const s of this.rows)
      n += s.reset();
    this.taken += n;
    this.frames++;
  }
  grown() {
    let g = 0;
    for (const s of this.rows)
      g += s.grown;
    return g;
  }
  stats() {
    const n = Math.max(1, this.frames - this.f0), g = this.grown(), by = {};
    for (const p of this.pools.values())
      by[p.name] = p.stats();
    const r = { on: PEPool.on, frames: n, pools: by, scratch: { takenPerFrame: Math.round((this.taken - this.t0) / n), madeNewPerFrame: +((g - this.g0) / n).toFixed(2), peakInAFrame: this.rows.reduce((a, s) => a + s.peak, 0), kept: this.rows.reduce((a, s) => a + s.a.length, 0) } };
    this.f0 = this.frames;
    this.t0 = this.taken;
    this.g0 = g;
    return r;
  }
  line() {
    let made = 0, re = 0, live = 0;
    for (const p of this.pools.values()) {
      made += p.made;
      re += p.reused;
      live += p.live;
    }
    const n = Math.max(1, this.frames), g = this.grown();
    return `pools: ${PEPool.on ? 'on' : 'off (everything made new)'} · ${this.pools.size} pools (${[...this.pools.values()].map(p => `${p.name} ${p.live} live/${p.free.length} spare, ${p.made} made, ${p.reused} reused`).join('; ') || 'none'}) · scratch ${Math.round(this.taken / n)} values a frame, ${this.rows.reduce((a, s) => a + s.a.length, 0)} kept, ${g} ever made`;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.step('core.pools', 'pools: the frame\'s scratch values are free again', function (dt, t, P) {
      S.frame(P);
    }, 1);
    R.commands.on('pools', () => this.stats(), 'pools: object pools and scratch values (made, reused, live, spare)');
    if (typeof GE !== 'undefined')
      GE.pools = () => this.stats();
  }
}
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { pooling: { v: true, label: 'Object pools: reuse short-lived objects (off: make each new, as before v185)' } });
