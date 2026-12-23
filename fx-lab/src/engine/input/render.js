/* Predator Engine · input · from ge_render.js (split by system in v99) */
class InputSystem extends PESystem {
  static key = 'input';
  static needs = ['frame', 'camera', 'terrain', 'roads', 'vegetation'];
  static uses = ['propsMap']; /* asked for when they are there */
  static persist = ['brush']; /* the brush's place is kept across reload */
  constructor() {
    super('input', { label: 'Input and controls', file: 'input/render.js', groups: [] });
    this.brush = null;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "brush": "brush" }, { "pointer": "pointer", "pointerUp": "pointerUp" });
  }
  pointer(e, P) {
    const ti = GE_TOOLS.indexOf(P.tool);
    if (ti === 0) {
      let o = P.orbit - e.dx * 3;
      if (o > 3.14)
        o -= 6.28;
      if (o < -3.14)
        o += 6.28;
      P.orbit = o;
      P.pitch = clamp(P.pitch - e.dy * 60, 4, 85);
      return ['orbit', 'pitch'];
    }
    if (ti === 1) {
      if (!this.R.frame.cam)
        return;
      const k = P.camDist * 1.1, r = this.R.frame.cam.r, a = P.orbit + this.R.camera.ot, fx = -Math.sin(a), fz = -Math.cos(a);
      P.tx = clamp(P.tx - (r[0] * e.dx * this.R.frame.aspect + fx * e.dy) * k, -900, 900);
      P.tz = clamp(P.tz - (r[2] * e.dx * this.R.frame.aspect + fz * e.dy) * k, -900, 900);
      return ['tx', 'tz'];
    }
    const hit = this.R.terrain.pick(e);
    if (!hit)
      return;
    this.brush = [hit.x, hit.z, this.R.core.time];
    if (this.R.propsMap && this.R.propsMap.dab(P.tool, hit, P, !!e.first))
      return []; /* v181: the props map's paint tools (props/props_map.js) */
    this.R.terrain.dab(ti, hit, P, !!e.first);
    return [];
  }
  pointerUp() {
    if (this.R.terrain.draft) {
      const d = this.R.terrain.draft, P = state.game_engine.fx;
      this.R.terrain.draft = null;
      if (d.pts.length > 1 && this.R.terrain.H) {
        this.R.roads.roadAdd(P, d.pts, Math.max(0, GE_ROADS.indexOf(P.roadType)), P.roadW, false);
        this.R.roads.roadMesh();
        this.R.terrain.dT = true;
        this.R.terrain.dPl = true;
        this.R.vegetation.dScatter = this.R.core.time + .2;
      }
    }
    if (this.R.vegetation.dScatter != null)
      this.R.vegetation.dScatter = Math.min(this.R.vegetation.dScatter, this.R.core.time + .05);
  }
}
Predator.forward('input', { "pointer": "pointer", "pointerUp": "pointerUp" }); /* the engine's old method names, usable from load (see Predator.forward) */
