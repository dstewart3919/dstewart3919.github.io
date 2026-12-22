/* Predator Engine · worldgen · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "World" group of the panel */
const GE_SET_WORLD = { world: { v: GE_WORLDS[0], options: GE_WORLDS, label: 'Starting world', rebuild: 1 }, seed: { v: 7, min: 1, max: 99, step: 1, label: 'Seed', rebuild: 1 }, span: { v: 900, min: 200, max: 1800, step: 20, label: 'World size (m)', rebuild: 1 },
  baseWater: { v: true, label: 'Base is water (off = base is land)' }, oceanDepth: [32, 2, 120, .5, 'Ocean floor depth (m)'] };
/* the "Erosion & relief" group of the panel */
const GE_SET_EROSION_RELIEF = { erosion: { v: .35, min: 0, max: 1, step: .01, label: 'Rain erosion (0 = the old soft hills)', rebuild: 1 }, thermal: { v: .4, min: 0, max: 1, step: .01, label: 'Talus slides', rebuild: 1 }, talus: { v: 38, min: 25, max: 50, step: 1, label: 'Angle loose rock rests at (deg)', rebuild: 1 },
  reliefRes: { v: '1024', options: ['256', '512', '1024'], label: 'Finest erosion grid (cells a side)', rebuild: 1 }, relief: [1, 0, 2, .01, 'Fine relief in the shading (\u00d7)'], occlusion: [.8, 0, 1, .01, 'Shade in hollows'], scree: [.6, 0, 1.5, .01, 'Scree, worn rock and damp gullies'] };
/* the "Climate" group of the panel */
const GE_SET_CLIMATE = { seaTemp: [26, -10, 40, .5, 'Temperature at sea level (°C)'], lapse: [.3, 0, 1, .01, 'Colder with height (°C per m)'], tempVar: [4, 0, 15, .5, 'Warm and cool patches (°C)'], rain: [.55, 0, 1, .01, 'Rainfall (0 dry \u2013 1 wet)'], rainShadow: [1, 0, 3, .05, 'Wet windward slopes, dry lee (uses wind direction)'],
  autoClimate: { v: true, label: 'Re-apply biomes when these change' } };
