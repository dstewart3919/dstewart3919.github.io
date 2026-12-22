/* =====================================================================
   Predator Engine · core · one global wind (core/pe_wind.js): class WindField (Wind). v175.
   Worked out once a frame and read by everything that moves with the air: the wind direction and speed settings (wind, windSpeed, in the Ocean group, which the
   waves, the sea, foam drift and plant sway already used) plus gusts (gustK: slow swells of the speed, from two out-of-step waves of noise; 0 = steady).
   Wind.now = { deg, speed, base, gust, x, z }   speed in m/s with the gust in it; x, z the unit direction the air moves toward (cos, sin of deg, as the sea uses)
   Wind.cloudX       the clouds' drift so far, added up each frame (a change of speed never makes them jump)
   Who reads it (each keeps its own old numbers as an option, setting in brackets):
   clouds drift with it (cloudWindSrc: Global wind / Own: 30 units a second toward 0.336 rad, the old way)
   weather blows with it (wxWindSrc: Global wind / Own: its 'Wind from' angle); its strength still comes from each weather's own wind times Wind (×)
   plants, sea and foam: their wind strength (wk) now carries the gusts
   Left for later: a moving gust map (gusts that differ place to place) and a wind-map skin on the globe.
   ===================================================================== */
class WindField extends PESystem {
  static key = 'wind';
  static needs = [];
  static persist = ['cloudX']; /* the clouds' drift is kept across reload */
  constructor() {
    super('core.wind', { label: 'One global wind: direction, speed and gusts, read by clouds, weather, sea and plants', file: 'core/pe_wind.js', groups: ['Ocean'] });
    this.now = { deg: 40, speed: 14, base: 14, gust: 1, x: 1, z: 0 };
    this.cloudX = 0;
  }
  init(R) {
    const S = this;
    this.R = R;
    Predator.step('core.wind', 'global wind: direction, speed, gusts, cloud drift', function (dt, t, P) {
      S.tick(Math.min(dt || 0, .1), R.engine.time || 0, P);
    }, 6);
    GE.wind = () => ({ ...this.now, cloudX: +this.cloudX.toFixed(1) });
  }
  tick(dt, t, P) {
    const deg = P.wind ?? 40, base = P.windSpeed ?? 14, gk = P.gustK ?? .25, g = 1 + gk * (Math.sin(t * .21) * .5 + Math.sin(t * .53 + 1.7) * .3 + Math.sin(t * 1.37 + 4.1) * .2) * Math.min(1, base / 6); /* gusts: three waves out of step */
    const r = deg * Math.PI / 180, sp = Math.max(0, base * g);
    this.now = { deg, speed: sp, base, gust: g, x: Math.cos(r), z: Math.sin(r) };
    this.cloudX += dt * sp * 3 * (P.cloudDrift ?? 1);
  } /* 30 cloud units a second at 10 m/s, as before */
  /* the old fixed drift, kept as an option */
  cloudOwn(t) {
    return t * 30;
  }
  line() {
    const w = this.now;
    return `wind: ${w.deg}° at ${w.speed.toFixed(1)} m/s (base ${w.base}, gust ×${w.gust.toFixed(2)}) · clouds ${state.game_engine && state.game_engine.fx.cloudWindSrc === 'Own (old fixed drift)' ? 'own drift' : 'with the wind'} · weather ${state.game_engine && state.game_engine.fx.wxWindSrc === 'Own (Wind from angle)' ? 'own angle' : 'with the wind'}`;
  }
}
