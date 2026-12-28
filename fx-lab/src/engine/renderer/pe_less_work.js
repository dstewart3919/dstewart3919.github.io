/* =====================================================================
   Predator Engine · renderer · the same picture for less work (renderer/pe_less_work.js): class LessWorkSystem (LessWork). v211.  @after engine/renderer/pe_hidden.js
   Small savings inside other systems' shaders, found with tools/probe, each with its switch here. It only hands the switches to the shaders (uLw).
   cliffTop    ground: the texture laid on from above is not read on faces so steep that it hardly shows
   mistTap     waterfalls: one filtered shadow lookup for a puff of mist instead of nine
   simSeen     the wave simulation rests while no water is on screen (used in water/sea_fft.js)
   v214:
   objSides    floating objects: a side's texture is read only where it makes up more than 8% of the surface (was 2%)
   rockFar     rocks: the fine bumps (16 noises a pixel) end at 45 m, where they are finer than a pixel
   mirrorTap   the sea's mirror picture: one shadow lookup (used in water/render.js)
   bloomFour   the glow's blur on the way up: four reads instead of nine (renderer/pe_post.js)
   texSlots    each texture keeps a place of its own on the card, so far fewer are put back in place each frame (geUse in core/core_shaders.js)
   v217:
   cloudCovers planet and air are not worked out behind solid cloud (planet/ge_planet.js)
   airHalf     the air seen from high up: 8 steps through it instead of 16 (planet/ge_planet.js)
   Always on, the picture being the same: final pass (clouds read only where they lie in front, sun flare and exposure once a frame), ground glints, waterfall mist.
   Settings (group Performance): cloudCovers, airHalf, cliffTop, mistTap, simSeen, objSides, rockFar, mirrorTap, bloomFour, texSlots.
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
    this.room = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) >= 32;
    const S = this;
    Predator.uniforms('renderer.lessWork', 1, X => {
      const P = X.P;
      S.v = [P.cliffTop === false ? 0 : 1, P.mistTap === false ? 0 : 1, P.objSides === false ? .02 : .08, P.rockFar === false ? 0 : 1];
      geUse.slots = P.texSlots !== false && this.room;
      return { uLw: S.v };
    });
  }
  line() {
    return 'less work: cliffs ' + (this.v[0] ? 'on' : 'off') + ', mist ' + (this.v[1] ? 'on' : 'off') + ', texture places ' + (geUse.slots ? 'kept' : 'given out anew');
  }
}
Predator.auto(LessWorkSystem, 'LessWork');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { cliffTop: { v: true, label: 'Cliffs: skip the texture from above where it hardly shows (off = read everywhere)' },
  simSeen: { v: true, label: 'Wave simulation: rests while no water is on screen (not with the FFT ocean; off = always runs)' },
  mistTap: { v: true, label: 'Waterfall mist: one shadow lookup a puff (off = nine)' },
  objSides: { v: true, label: 'Floating objects: skip a side\'s texture where it hardly shows' },
  rockFar: { v: true, label: 'Rocks: no fine bumps beyond 45 m (off = at any distance)' },
  mirrorTap: { v: true, label: 'Sea mirror picture: one shadow lookup (off = as many as the main picture)' },
  bloomFour: { v: true, label: 'Glow: four reads in the blur on the way up (off = nine)' },
  texSlots: { v: true, label: 'Textures keep their places on the card between shaders (off = placed anew each time)' },
  cloudCovers: { v: true, label: 'Planet and air: not worked out behind solid cloud' },
  airHalf: { v: true, label: 'Air seen from high up: 8 steps (off = 16)' } });
