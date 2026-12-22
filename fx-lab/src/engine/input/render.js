/* Predator Engine · input · from ge_render.js (split by system in v99) */
class InputSystem extends PESystem {
  static key = 'input';
  static needs = [];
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
      if (!this.G.cam)
        return;
      const k = P.camDist * 1.1, r = this.G.cam.r, a = P.orbit + this.G.ot, fx = -Math.sin(a), fz = -Math.cos(a);
      P.tx = clamp(P.tx - (r[0] * e.dx * this.G.aspect + fx * e.dy) * k, -900, 900);
      P.tz = clamp(P.tz - (r[2] * e.dx * this.G.aspect + fz * e.dy) * k, -900, 900);
      return ['tx', 'tz'];
    }
    const hit = this.G.pick(e);
    if (!hit)
      return;
    this.brush = [hit.x, hit.z, this.R.core.time];
    if (typeof PropsMap !== 'undefined' && PropsMap.dab(P.tool, hit, P, !!e.first))
      return []; /* v181: the props map's paint tools (props/props_map.js) */
    this.G.dab(ti, hit, P, !!e.first);
    return [];
  }
  pointerUp() {
    if (this.G.draft) {
      const d = this.G.draft, P = state.game_engine.fx;
      this.G.draft = null;
      if (d.pts.length > 1 && this.G.H) {
        this.G.roadAdd(P, d.pts, Math.max(0, GE_ROADS.indexOf(P.roadType)), P.roadW, false);
        this.G.roadMesh();
        this.G.dT = true;
        this.G.dPl = true;
        this.G.dScatter = this.R.core.time + .2;
      }
    }
    if (this.G.dScatter != null)
      this.G.dScatter = Math.min(this.G.dScatter, this.R.core.time + .05);
  }
}
Predator.forward('input', { "pointer": "pointer", "pointerUp": "pointerUp" }); /* the engine's old method names, usable from load (see Predator.forward) */
