/* =====================================================================
   Game Engine · clock, seeded random numbers and repeatable frames.
   Every system reads the time from GameEngine.now() and random numbers from geRnd(), never from the browser directly, so a frame can be drawn again
   exactly: the same clock, the same seed, the same pixels. That is what bookmark shots and the render farm (ge_bookmarks.js) stand on.
   now()            milliseconds: the real clock, or the stepped one while frames are being drawn by hand
   rnd() / geRnd()  the next number in [0,1) from the engine's generator; seed(n) restarts it
   busy(P)          what is still being built ([] when the scene is finished); each system reports its own (Predator.busyIf)
   capBegin(o)      take over the clock: hold the page's loop, start time, frame count, seed and every frame-to-frame memory from a known state
   capFrame()       draw one frame with the fixed time step        capEnd()   give the clock back and put the scene's own time back
   ===================================================================== */
const geRnd = () => GameEngine.rnd();
Object.assign(GameEngine, {
  now() {
    return this.cap ? this.cap.clock : performance.now();
  },
  seed(n) {
    this.rs0 = (n == null ? 0x2545f491 : n) >>> 0;
    return this.rs0;
  },
  rnd() {
    let t = this.rs0 = ((this.rs0 ?? 0x2545f491) + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }, /* mulberry32 */
  /* what is still being made: every system names its own unfinished work (Predator.busyIf). A shot waits for this to come back empty, so two runs draw the same finished scene. */
  busy(P) {
    return Predator.busy(this, P || state.game_engine.fx);
  },
  /* A repeatable shot: the clock, frame count, seed and physics clock start from known values, and every system forgets its frame-to-frame memory
     (Predator.freshIf: each system's own list, next to its code). The fields in Predator.keep are put back afterwards. */
  capBegin(o = {}) {
    if (this.cap)
      this.capEnd();
    const P = state.game_engine.fx, keep = {};
    for (const k of Predator.kept)
      keep[k] = this[k];
    this.cap = { keep, hour: P.hour, autoOrbit: P.autoOrbit, simT: FXHost.clock(), clock: 1e6, dt: o.dt || 1 / 30, n: 0 };
    FXHost.hold(true);
    P.autoOrbit = 0;
    this.time = o.t ?? 60;
    this.frameN = 0;
    this.seed(o.seed ?? 1);
    FXHost.clock(this.time);
    Predator.fresh(this);
    return this.cap;
  },
  capFrame() {
    const C = this.cap;
    if (!C)
      return;
    C.clock += C.dt * 1000;
    C.n++;
    FXHost.step(C.dt);
  },
  capEnd() {
    const C = this.cap;
    if (!C)
      return;
    const P = state.game_engine.fx;
    this.cap = null;
    Predator.fresh(this);
    for (const k of Predator.kept)
      this[k] = C.keep[k]; /* systems start their frame memory again; the kept fields get their own values back */
    if (!P.dayRun)
      P.hour = C.hour;
    P.autoOrbit = C.autoOrbit;
    FXHost.clock(C.simT);
    FXHost.hold(false);
  },
});
Predator.keep('core', ['time', 'frameN', 'rs0']);
Predator.busyIf('core', function (P) {
  return this.setAt && performance.now() - this.setAt < 450 ? 'settings changing' : null;
});
/* the frame's clock: the world is built on the first frame; time, the frame count and the time of day move on */
Predator.step('core', 'clock', function (dt, t, P) {
  if (!this.H)
    this.build(P);
  this.time += dt;
  this.ot += dt * P.autoOrbit;
  this.frameN++;
  this.lastDt = dt;
  if (P.dayRun)
    P.hour = (P.hour + dt * P.daySpeed) % 24;
}, 20);
