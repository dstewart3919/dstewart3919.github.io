/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* =====================================================================
   GAME ENGINE · PLAY LAYER — buckets, player pill, physics, floating objects
   ---------------------------------------------------------------------
   BUCKETS   The world is cut into 16 x 16 ground buckets. Each has one box (its terrain, its water and its plants) in a bounding-volume
       tree (FXR.bvh). Every pass asks the tree which buckets it can see and draws only those runs of the grid: the main view, the
       mirror for the sea, each shadow cascade. Water is drawn only for buckets that hold water. Plants read the same flags.
   PHYSICS   physics-core from Roll Pit (the RP namespace: character motor, contact impulses, drag, buoyancy, rolling, materials), with a
       small solver of our own under it where Roll Pit uses Rapier: the ground is the height map, objects are exact signed-distance
       shapes (sphere, box, torus) found through a second tree, shots are rigid spheres.
   PLAYER    The Roll Pit pill. Double-tap the view (or Camera mode) to drop in and out. Stick / WASD to move, drag to look, Jump, Run,
       Shoot (20 shots at most; the oldest goes first). Pinch or wheel all the way in for first person.
   ===================================================================== */
/* IMPLEMENTATION RULE (dstewart3919, Dec 2026): everything that can be is instanced and batch drawn.
   - A thing that appears more than once has ONE mesh in memory and an instance buffer; all its copies go out in one draw call per pass.
   - Variety comes from a small set of generated variants (a few trees per type, not a new tree per tree), each variant instanced.
   - Static geometry of one kind is merged into one buffer (roads); grids are drawn as runs (terrain and water buckets).
   - A new feature that draws one call per object does not ship: give it an instance buffer first. */
const GP_R = .34, GP_HALF = .48, GP_MAX = 20, GP_H = 1 / 60, GP_DEBRIS_MAX = 24; /* debris from craters (terrain/destruct.js) rides with the shots, counted apart: shots never push it out, nor it them */
const GP_COL = [[.95, .35, .12], [.15, .55, .95], [.95, .8, .15], [.3, .8, .35], [.75, .3, .85], [.92, .92, .95]];
const P_orbOn = G => {
  const P = typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : null;
  return !!(P && P.orbFx && P.orbFx !== GE_ORBFX_OFF);
};
const GP_MATS = [4, 18, 25, 14, 17, 15]; /* materials for the objects, by terrain layer id: rock, volcanic, shore rock, desert, scree, ice */
const GP_GRIP = { 5: .5, 15: .03, 16: .7, 11: .6 };
