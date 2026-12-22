/* =====================================================================
   Predator Engine · water · the water's interface (water/water_iface.js). v183.
   What other systems read from the water, through R.water instead of the engine object:
   R.water.seaBase   the base of the map is sea (true) or land (false): the engine's baseWater
   ===================================================================== */
Predator.iface('water', {
  get seaBase() {
    return this.baseWater;
  }
});
