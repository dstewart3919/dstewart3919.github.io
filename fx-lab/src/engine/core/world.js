/* Predator Engine · core · from ge_world.js (split by system in v99) */
Object.assign(GameEngine,{
   /* the strand and the shallows are smoothed flat: sand, not gullies */
  build(P){ const sig=[P.world,P.seed,P.span].join('|'); if(sig!==this.genSig||this.regen||!this.H){ this.genSig=sig; this.regen=false; this.generate(P); } }
});
