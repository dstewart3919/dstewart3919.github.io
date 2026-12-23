/* =====================================================================
   Predator Engine · rocks · constants, shader text and helpers of ge_rocks.js that other systems use (rocks/ge_rocks_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_rocks.js.
   ===================================================================== */
const GE_ROCK_MIX = { 'Natural mix': ['boulder', 'boulder', 'gneiss', 'slab', 'shale', 'pebble', 'smooth', 'mtslab', 'spire', 'hoodoo'], 'Boulders': ['boulder', 'gneiss', 'diorite', 'breccia'],
  'Slabs and shale': ['slab', 'shale', 'schist', 'mtslab'], 'Spires and hoodoos': ['spire', 'hoodoo', 'tuff', 'fang'], 'Pebbles': ['pebble', 'smooth', 'pebble'] };
/* where each type may stand: height above the sea (fraction of the island's highest point), slope (0 flat .. 1 wall), how common, size range (x its size) */
const GE_ROCK_RULE = { boulder: { h: [.02, .9], s: [.12, .6], w: 1, sz: [.7, 1.6] }, gneiss: { h: [.05, .9], s: [.12, .55], w: .6, sz: [.7, 1.4] }, diorite: { h: [.05, .9], s: [.1, .55], w: .5, sz: [.7, 1.4] }, breccia: { h: [.05, .9], s: [.12, .6], w: .5, sz: [.7, 1.3] },
  slab: { h: [.15, .95], s: [.05, .35], w: .7, sz: [.8, 1.5] }, shale: { h: [.1, .9], s: [.05, .4], w: .6, sz: [.8, 1.4] }, schist: { h: [.1, .9], s: [.05, .4], w: .5, sz: [.8, 1.4] },
  spire: { h: [.45, 1], s: [0, .35], w: .15, sz: [.8, 1.6] }, hoodoo: { h: [.35, 1], s: [0, .3], w: .15, sz: [.8, 1.5] }, tuff: { h: [.35, 1], s: [0, .3], w: .15, sz: [.8, 1.4] }, fang: { h: [.3, 1], s: [.1, .5], w: .2, sz: [.8, 1.4] },
  pebble: { h: [0, .06], s: [0, .25], w: 1.2, sz: [.6, 1.4] }, smooth: { h: [0, .1], s: [0, .3], w: .8, sz: [.6, 1.3] }, mtslab: { h: [.2, 1], s: [.5, 1], w: .4, sz: [.8, 1.5] }, cliff: { h: [.2, 1], s: [.6, 1], w: .2, sz: [.7, 1.2] } };
/* the example's stone colours, by its main material for each type (linear rgb) */
const GE_ROCK_COL = { boulder: [.30, .29, .27], gneiss: [.36, .33, .30], diorite: [.42, .42, .40], breccia: [.34, .27, .22], slab: [.20, .21, .22], shale: [.17, .17, .18], schist: [.27, .27, .25],
  spire: [.17, .16, .16], hoodoo: [.55, .36, .22], tuff: [.52, .45, .36], fang: [.12, .11, .11], pebble: [.38, .36, .33], smooth: [.42, .40, .36], mtslab: [.22, .22, .23], cliff: [.30, .28, .26] };
