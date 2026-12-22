/* Predator Engine · decals · from ge_render.js (split by system in v99) */
Object.assign(GameEngine, {
  /* pass 'footprints' (decals) */
  passFootprints(X) {
    const { P } = X;
    this.prTick(P, Math.min(this.lastDt || .016, .1));
    this.pm('footprints');
  }
});
