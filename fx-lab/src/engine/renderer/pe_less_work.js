/* =====================================================================
   Predator Engine · renderer · the same picture for less work (renderer/pe_less_work.js): class LessWorkSystem (LessWork). v211.  @after engine/renderer/pe_hidden.js
   Small savings inside other systems' shaders, found with tools/probe, each with its switch here. It only hands the switches to the shaders (uLw).
   cliffTop    ground: the texture laid on from above is not read on faces so steep that it hardly shows
   mistTap     waterfalls: one filtered shadow lookup for a puff of mist instead of nine
   simSeen     the wave simulation rests while no water is on screen (used in water/sea_fft.js)
   Settings (group Performance): cliffTop, mistTap, simSeen.
   ===================================================================== */
class LessWorkSystem extends PESystem {
  static key = 'lessWork';
  static needs = [];
  constructor() {
    super('renderer.lessWork', { label: 'The same picture for less work', file: 'renderer/pe_less_work.js', groups: ['Performance'] });
    this.v = [0, 0, 0, 0];
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.uniforms('renderer.lessWork', 1, X => {
      const P = X.P;
      S.v = [P.cliffTop === false ? 0 : 1, P.mistTap === false ? 0 : 1, 0, 0];
      return { uLw: S.v };
    });
  }
  line() {
    return 'less work: cliffs ' + (this.v[0] ? 'on' : 'off') + ', mist ' + (this.v[1] ? 'on' : 'off');
  }
}
Predator.auto(LessWorkSystem, 'LessWork');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { cliffTop: { v: true, label: 'Cliffs: skip the texture from above where it hardly shows (off = read everywhere)' },
  simSeen: { v: true, label: 'Wave simulation: rests while no water is on screen (not with the FFT ocean; off = always runs)' },
  mistTap: { v: true, label: 'Waterfall mist: one shadow lookup a puff (off = nine)' } });
