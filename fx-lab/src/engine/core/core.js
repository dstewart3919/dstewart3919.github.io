/* Predator Engine · core · from ge_core.js (split by system in v99) */
/* the core shader programs by name, filled by each system's shaders.js and built at the engine's init (core2.js) */
const GE_PROG={};
/* GAME ENGINE 1/5 — constants, schema, presets, buttons, and init() with every shader program. */
/* =====================================================================
   v43 — GAME ENGINE (replaces Render Lab as the second top-level mode). A small-scale terrain editor that doubles as
   the engine sandbox: FX Lab's best pieces working together on one world.
   THE WORLD IS A SET OF 2D MAPS (256², all paintable, importable and exportable as images):
     height     metres above the base. "Base is water": the base is an ocean floor oceanDepth below sea level, so anything
                pushed higher than oceanDepth is above sea level. "Base is land": the base is ground level, no sea.
     materials  one id per cell: 0 Auto (the mapping rules decide) · 1 beach · 2 grass · 3 forest floor · 4 rock · 5 snow · 6 dirt · 7 seabed
     springs    where water is added on land (lakes, rivers, waterfalls come from the simulation, not from drawing)
     plants     density per type: conifers, broadleaf trees, bushes, sea plants (placeholder meshes); grass tufts follow the grass material
   WATER — hybrid. One depth field covers sea, lakes, rivers and waterfalls:
     LIVE   a shallow-water simulation (virtual pipes, Mei et al. 2007): flux between cells from the water-surface difference,
            depth update, velocity, foam; the sea is a fixed-level boundary (cells below sea level connected to the map edge).
     BAKED  when the depth stops changing the simulation stops: depth and velocity stay as a flow map (ripples and foam still
            scroll along it), the water level is read back for plant placement, and the cost drops to zero sim passes.
            Any edit of terrain, water or springs wakes it.
     SHORELINE a blurred wet mask gives distance to the water's edge on both sides, split into sea shore and fresh-water bank:
            it drives wet sand / wet rock, beach and bank materials, shore foam and the Shoreline view.
   RENDER  sky: the Cloud Lab engine (Cloud Surfing, volumetric) or a fast procedural skybox · shadows: FXR cascaded shadow
     maps with PCF (terrain + plants) · water: refraction with depth absorption, sky reflection, planar reflection of the
     land on the sea (FXR.refl), wind waves on the sea that calm in the shallows, flow-mapped ripples and foam, caustics.
   ===================================================================== */
