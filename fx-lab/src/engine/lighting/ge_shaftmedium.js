/* =====================================================================
   Predator Engine · lighting · what the volumetric light shafts travel through (lighting/ge_shaftmedium.js): class ShaftMediumSystem (ShaftMedium).
   What it does: the volumetric shafts (lighting/ge_lights.js, 'Volumetric (shadow map)') march each view ray through the sun's shadow cascades, so hills, trees
   and objects cut rays. Today they march a fixed thin haze. This setting ties them to the real medium:
   Fixed haze (today)        as before
   Fog-tied                  the haze's own density (setting fog, weather, the haze height) sets how much light each step scatters and how fast the ray is
                 dimmed, so thick fog gives short, strong shafts behind every hill and tree and a clear day only faint ones
   Under water               with the camera under the sea or a lake: the march goes through the water instead, the sun reaching each step dimmed by the
                 water above it (the water's own absorption, per colour) and along the way back to the eye, scattered forward, still cut by the
                 cascades (the boat, rocks, the island's slopes cast shadow shafts), and broken up by the waves above (setting shaftWaves)
   Fog-tied + under water    both
   The under-water shafts are added after the final pass's water absorption (so they are not dimmed twice). Costs nothing more than the shafts already cost.
   Settings shaftMedium, shaftFogK, shaftWaterK, shaftWaves; command shaftmedium; a line in the Report.
   ===================================================================== */
const GE_SHMED = ['Fixed haze (today)', 'Fog-tied', 'Under water', 'Fog-tied + under water'];
class ShaftMediumSystem extends PESystem {
  static key = 'shaftMedium';
  static needs = ['water'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('lighting.shaftMedium', { label: 'Light shafts in fog and under water (marching the shadow cascades)', file: 'lighting/ge_shaftmedium.js', groups: ['Light shafts and spot lights'] });
    this.under = false;
    this.on = false;
  }
  isOn(P) {
    return this.mode(P) > 0;
  }
  mode(P) {
    return Math.max(0, GE_SHMED.indexOf(P && P.shaftMedium));
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.flag('lighting.shaftMedium', (U, X) => this.on ? 'SHMED' : '');
    Predator.uniforms('lighting.shaftMedium', 2, X => this.uniforms(X));
    R.commands.on('shaftmedium', () => ({ mode: GE_SHMED[this.mode(state.game_engine.fx)], on: this.on, underWater: this.under }), 'light shafts: the medium they march (fog, water)');
  }
  /* also decides, for lxU in ge_lights.js, whether the shafts are added after the water absorption this frame (camera under water) */
  uniforms(X) {
    const P = X.P, m = this.mode(P), vol = GE_SHAFTS.indexOf(P.shafts) === 2 && P.onShafts !== false;
    this.on = m > 0 && vol;
    const uw = this.R.water.uw, wat = (m === 2 || m === 3);
    this.under = !!(this.on && wat && uw && uw.under && uw.mode > 0);
    if (!this.on)
      return null;
    return { uShM: [m === 1 || m === 3 ? (P.shaftFogK ?? 1) : 0, wat ? 1 : 0, P.shaftWaves ?? .7, P.shaftWaterK ?? 1] };
  }
  line() {
    const P = state.game_engine.fx;
    return `shaft medium: ${GE_SHMED[this.mode(P)]}${this.on ? '' : ' (needs volumetric shafts)'}${this.under ? ' · under water now' : ''}`;
  }
}
GameEngine.schema['Light shafts and spot lights'] = Object.assign(GameEngine.schema['Light shafts and spot lights'] || {}, {
  shaftMedium: { v: GE_SHMED[0], options: GE_SHMED, label: 'Volumetric shafts: through the real fog, and under water (march the shadow cascades)', when: P => P.shafts === GE_SHAFTS[2] },
  shaftFogK: { v: 1, min: 0, max: 4, step: .05, label: 'Fog-tied shafts: strength (\u00d7)', when: P => P.shaftMedium === GE_SHMED[1] || P.shaftMedium === GE_SHMED[3] },
  shaftWaterK: { v: 1, min: 0, max: 4, step: .05, label: 'Under-water shafts: strength (\u00d7)', when: P => P.shaftMedium === GE_SHMED[2] || P.shaftMedium === GE_SHMED[3] },
  shaftWaves: { v: .7, min: 0, max: 1, step: .05, label: 'Under-water shafts: broken up by the waves', when: P => P.shaftMedium === GE_SHMED[2] || P.shaftMedium === GE_SHMED[3] }
});
