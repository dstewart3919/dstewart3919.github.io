/* Predator Engine · terrain · from ge_world.js (split by system in v99) */
/* terrain's update steps: put the height map together again when it changed; apply the climate when its settings changed */
Predator.step('terrain', 'compose heights', function (dt, t, P) {
  if (this.tSig !== (!!P.baseWater) + '|' + P.oceanDepth || this.dT) {
    this.composeT(P);
    this.wake();
    this.dScatter = this.time + .4;
  }
}, 30);
Predator.step('terrain', 'climate', function (dt, t, P) {
  {
    const cs = [P.seaTemp, P.lapse, P.tempVar, P.rain, P.rainShadow, P.wind, P.beachH].join('|');
    if (cs !== this.cSig) {
      if (this.cSig && P.autoClimate) {
        this.dClim = this.time + .4;
        this.climPl = true;
      }
      this.cSig = cs;
    }
  }
  if (this.dClim && this.time > this.dClim && this.TMP) {
    this.dClim = 0;
    this.applyClimate(P, !!this.climPl);
    this.climPl = false;
  }
}, 50);
Predator.busyIf('terrain', function (P) {
  return this.genJob ? 'world (erosion on a worker)' : !this.H || !this.HW ? 'world' : this.dT ? 'terrain' : this.dClim ? 'climate' : (+P.macroRes || 0) && (!(this.mac && this.mac.ok) || this.macDirty) ? 'ground bake' : null;
});
