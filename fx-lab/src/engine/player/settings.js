/* Predator Engine · player · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Player & physics" group of the panel */
const GE_SET_PLAYER_PHYSICS = { gravity: [18, 1, 40, .5, 'Gravity (m/s\u00b2)'], shotSpeed: [34, 5, 90, 1, 'Shot speed (m/s)'], shotSize: [.45, .15, 2.5, .05, 'Shot radius (m)'], shotBounce: [.55, 0, .95, .01, 'Shot bounce'],
  prints: { v: true, label: 'Footprints in soft ground (deep in wet sand, mud and snow; faint on dirt and grass; none on rock, roads and ice)' }, printDepth: { v: 1, min: .2, max: 3, step: .05, label: 'Footprints: depth (\u00d7)', when: P => P.prints !== false },
  printSize: { v: 1.5, min: .5, max: 3, step: .05, label: 'Footprints: size (\u00d7; 1 = the old 29 cm boot)', when: P => P.prints !== false },
  printShow: { v: 2, min: .5, max: 4, step: .1, label: 'Footprints: contrast (\u00d7; 1 = the old look)', when: P => P.prints !== false },
  printSettle: { v: true, label: 'Footprints settle (dry sand slumps, mud oozes, water seeps into deep prints)', when: P => P.prints !== false }, printRes: { v: GE_PRINT_RES[1], options: GE_PRINT_RES, label: 'Footprints: detail (map size and how far round the player)', when: P => P.prints !== false, keep: true },
  floaters: { v: true, label: 'Floating objects (3 giant, the rest small)' }, playHud: { v: true, label: 'Show buckets and physics in the read-out', keep: true } };
