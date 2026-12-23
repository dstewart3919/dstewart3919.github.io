/* Predator Engine · water · from new_effects67.js (split by system in v99) */
Predator.part('water', { fields: [], methods: {
    /* height of the water surface over a spot, or -1e9 where it is dry */
    stillWaterAt(x, z) {
      const c = this.R.terrain.cellAt(x, z);
      if (this.baseWater && this.R.terrain.OC[c])
        return 0;
      const WD = this.WD;
      return WD && WD[c * 4] > .05 ? this.R.terrain.heights[c] + WD[c * 4] : -1e9;
    }, /* the water level without the sea's waves */
    waterAt(x, z) {
      const c = this.R.terrain.cellAt(x, z);
      if (this.baseWater && this.R.terrain.OC[c])
        return this.G.seaWave ? this.G.seaWave(x, z) : 0; /* the open sea moves with its waves (ge_props.js) */
      const WD = this.WD;
      return WD && WD[c * 4] > .05 ? this.R.terrain.heights[c] + WD[c * 4] : -1e9;
    }
  } });
