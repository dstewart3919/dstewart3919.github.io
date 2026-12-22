/* =====================================================================
   Predator Engine · system switches (for debugging) and the sky's colour controls.
   One checkbox per system, in the panel's first group. Off, that system stops drawing, so a problem can be narrowed down by switching systems off one at a
   time. With every switch on, nothing here changes a pixel.
   How: once per frame the settings are looked at through sysView(P): a switched-off system reads as its own setting turned off (plants: off, weather: Off,
   shadows: 0 cascades, clouds: no cover ...). Systems with no setting of their own (terrain, roads, water, planet, objects, the effect object) are skipped
   where they are drawn (the passes in ge_render.js ask P.onTerrain and so on). v140: a switched-off system's own update steps stop too (Predator.pauseIf, below), so
   with every box off nothing of theirs runs; switching back on carries on from where it stopped.
   ===================================================================== */
const GE_SWITCH = [['onTerrain', 'Terrain (the land)'], ['onRoads', 'Roads'], ['onWater', 'Water (sea, lakes, rivers)'], ['onFalls', 'Waterfalls'], ['onPlanet', 'Planet and space'], ['onPlants', 'Plants'], ['onProps', 'Rocks and props'],
  ['onObjects', 'Objects (shapes, shots, the player)'], ['onEffect', 'Effect object'], ['onCar', 'Car'], ['onBoat', 'Boat'], ['onPrints', 'Footprints'], ['onClouds', 'Clouds (off = a clear sky)'], ['onWeather', 'Weather'], ['onShadows', 'Shadows'],
  ['onShafts', 'Light shafts and spot lights'], ['onFlare', 'Lens flare'], ['onWildlife', 'Birds, bats and fish'], ['onPost', 'Post effects (bloom, light rays)']]; /* v140: wildlife and post effects get boxes too */
GameEngine.schema = { 'Systems on / off (debugging)': Object.fromEntries(GE_SWITCH.map(([k, l]) => [k, { v: true, label: l }])), ...GameEngine.schema };
Object.assign(GameEngine.schema['Sky & light'], { skyTop: { type: 'color', v: '#ffffff', label: 'Sky colour: tint at the top' }, skyHorizon: { type: 'color', v: '#ffffff', label: 'Sky colour: tint at the horizon' }, skyGain: [1, 0, 3, .05, 'Sky brightness (×)'] });
Object.assign(GameEngine, {
  /* the frame's settings with switched-off systems reading as off */
  sysView(P) {
    let Q = null;
    const set = (k, v) => {
      if (!Q)
        Q = Object.create(P);
      Q[k] = v;
    };
    if (P.onPlants === false)
      set('plants', false);
    if (P.onProps === false)
      set('props', false);
    if (P.onPrints === false)
      set('prints', false);
    if (P.onWeather === false)
      set('weather', 'Off');
    if (P.onShafts === false) {
      set('shafts', GE_SHAFTS[0]);
      set('spot', GE_SPOTS[0]);
    }
    if (P.onFlare === false)
      set('flare', GE_FLARES[0]);
    if (P.onCar === false)
      set('car', false);
    if (P.onFalls === false)
      set('falls', false);
    if (P.onShadows === false)
      set('cascades', 0);
    if (P.onClouds === false) {
      set('coverage', 0);
      set('cloudShadow', 0);
    }
    if (P.onWater === false)
      set('planar', false);
    return Q || P;
  },
  /* the sky's two tints, times its brightness: [top, horizon], each r g b */
  skyTints(P) {
    const g = P.skyGain ?? 1, a = hex2lin(P.skyTop || '#ffffff'), b = hex2lin(P.skyHorizon || '#ffffff');
    return [a.map(v => v * g), b.map(v => v * g)];
  },
});
{
  const on = k => P => P[k] !== false;
  for (const [s, k] of [['water', 'onWater'], ['water.spray', 'onWater'], ['water.wake', 'onWater'], ['water.ocean', 'onWater'], ['effects', 'onEffect'], ['vehicles', 'onCar'], ['water.boat', 'onBoat']])
    Predator.pauseIf(s, P => P[k] === false);
  Predator.system('terrain', { isOn: on('onTerrain') });
  Predator.system('water', { isOn: on('onWater') });
}
