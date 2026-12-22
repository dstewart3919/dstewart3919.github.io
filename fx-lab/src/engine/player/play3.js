/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* hooks into the engine: the play layer rides on its update, input, world generation and read-out */
/* Which controls show: a control that cannot do anything in the current mode is hidden (road settings without a road tool, brush settings with a camera tool, and so on).
   Rules are by setting name; the panel is re-checked when one of the settings they read changes or the panel is rebuilt. */
const GE_WHEN = { wxMode: P => P.weather !== 'Off', wxDensity: P => P.weather !== 'Off', wxWind: P => P.weather !== 'Off', wxDir: P => P.weather !== 'Off' && P.wxWindSrc === 'Own (Wind from angle)', wxWindSrc: P => P.weather !== 'Off', wxHaze: P => P.weather !== 'Off', shaftI: P => P.shafts !== GE_SHAFTS[0], shaftG: P => P.shafts !== GE_SHAFTS[0], shaftSteps: P => P.shafts === GE_SHAFTS[2], shaftDist: P => P.shafts === GE_SHAFTS[2],
  spotPower: P => P.spot !== GE_SPOTS[0], spotAngle: P => P.spot !== GE_SPOTS[0], spotFog: P => GE_SPOTS.indexOf(P.spot) > 1, spotDust: P => GE_SPOTS.indexOf(P.spot) > 1, spotRange: P => GE_SPOTS.indexOf(P.spot) > 1, gobo: P => P.spot === GE_SPOTS[3], goboSpin: P => P.spot === GE_SPOTS[3],
  atmRayleigh: P => P.sky === GE_SKY[2], atmMie: P => P.sky === GE_SKY[2], atmMieG: P => P.sky === GE_SKY[2], atmSun: P => P.sky === GE_SKY[2], brushR: P => GE_TOOLS.indexOf(P.tool) > 1, brushS: P => GE_TOOLS.indexOf(P.tool) > 1, paintMat: P => P.tool === 'Paint material', roadType: P => /road/i.test(P.tool), roadW: P => /road/i.test(P.tool),
  ioMax: P => P.ioMap === GE_IO[0], daySpeed: P => !!P.dayRun, macroNear: P => P.macroRes !== 'Off', rootSize: P => !!P.roots, talus: P => P.thermal > 0 && P.erosion > 0, thermal: P => P.erosion > 0, reliefRes: P => P.erosion > 0,
  cloudQ: P => P.sky === GE_SKY[0], cloudMarch: P => P.sky === GE_SKY[0], cloudRise: P => P.sky === GE_SKY[0], oceanDepth: P => !!P.baseWater };
const GE_WHEN_GROUP = { 'Player & physics': P => P.camMode !== GE_CAM[0] && P.camMode !== GE_CAM[6] };
/* Each rule is written into its setting's schema entry as `when`, so the schema is the one place that says what a control is and when it shows.
   A new control can carry `when:P=>...` directly in the schema; this table only exists because the older entries are short arrays. */
for (const g in GameEngine.schema)
  for (const k in GameEngine.schema[g])
    if (GE_WHEN[k]) {
      const d = GameEngine.schema[g][k];
      GameEngine.schema[g][k] = Array.isArray(d) ? { v: d[0], min: d[1], max: d[2], step: d[3], label: d[4], when: GE_WHEN[k] } : { ...d, when: GE_WHEN[k] };
    }
