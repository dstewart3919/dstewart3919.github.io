/* =====================================================================
   Predator Engine · terrain · the terrain's interface (terrain/terrain_iface.js). v183.
   What other systems read from the land, through R.terrain instead of the engine object (so a system that needs only these can run on any height field,
   for example a flat one in a test build, tools/build_one.py):
   R.terrain.heightAt(x,z)   ground height at a world point (the engine's hAt, including a streamed world's chunks when streaming is on)
   R.terrain.size            the map's side in metres (the engine's S)
   R.terrain.heights         the height map, GE_N x GE_N floats, row by row (the engine's HW)
   They read the engine's current values each time, so nothing changes when they are used in place of the old names.
   ===================================================================== */
Predator.iface('terrain', {
  heightAt(x, z) {
    return this.G.hAt(x, z);
  },
  get size() {
    return this.G.S;
  },
  get heights() {
    return this.G.HW;
  }
});
