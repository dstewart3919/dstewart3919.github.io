/* Predator Engine · camera · the double tap that steps to the next camera (camera/pe_taps.js). v191.  @after engine/camera/free_fly.js
   Two short taps on the view, without a drag, go to the next camera mode. It listens in front of every mode's own touch code, so it works the same in all of them
   (before v191 the car and the boat cameras took the touch first and the taps were never counted). With a brush or road tool selected, Orbit and free fly
   leave taps to the tool, so editing is never interrupted. The time is the touch's own (when the finger landed), not when the page got round to it: with long
   frames the two are far apart, and quick taps used to be missed. */
class TapsSystem extends PESystem {
  static key = 'taps';
  static needs = [];
  constructor() {
    super('camera.taps', { label: 'Camera: double tap to the next mode', file: 'camera/pe_taps.js', groups: [] });
    this.n = 0;
  }
  init(R) {
    geTapsInstall(R.engine, this); /* in init, so it goes on after every camera mode's own touch code (the boat adds its own in its init) */
  }
  line() {
    return `double tap: ${this.n} camera switches`;
  }
}
Predator.auto(TapsSystem, 'CamTaps');
function geTapsInstall(G, S) {
  const when = () => {
    const e = globalThis.event;
    return e && e.timeStamp > 0 ? e.timeStamp : performance.now();
  };
  const down = Predator.R.core.hook('pointer'), up = Predator.R.core.hook('pointerUp'), T = { t: 0, x: 0, y: 0, far: 0, on: false, last: -1e9, lx: 0, ly: 0 };
  Predator.R.core.hook('pointer', function (e, P) {
    if (e.first)
      Object.assign(T, { t: when(), x: e.x, y: e.y, far: 0, on: true });
    else
      T.far = Math.max(T.far, Math.hypot(e.x - T.x, e.y - T.y));
    this.ptrDown = true;
    this.ptrT = this.time;
    return down.call(this, e, P);
  });
  Predator.R.core.hook('pointerUp', function (e, P) {
    this.ptrDown = false;
    P = P || state.game_engine.fx;
    const now = when(), tap = T.on && T.far < .035 && now - T.t < 350;
    T.on = false;
    if (tap) {
      if (now - T.last < 480 && Math.hypot(T.x - T.lx, T.y - T.ly) < .18 && this.tapSwitches(P)) {
        T.last = -1e9;
        S.n++;
        this.draft = null;
        this.playCycle(P);
        return;
      }
      T.last = now;
      T.lx = T.x;
      T.ly = T.y;
    }
    return up.call(this, e, P);
  });
  Predator.R.core.hook('tapSwitches', P => !(P.camMode === GE_CAM[0] || P.camMode === GE_CAM[6]) || GE_TOOLS.indexOf(P.tool) <= 1);
}
