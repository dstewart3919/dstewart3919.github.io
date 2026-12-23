/* =====================================================================
   Predator Engine · weather · constants, shader text and helpers of ge_weather.js that other systems use (weather/ge_weather_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_weather.js.
   ===================================================================== */
const GE_WX = {
  'Rain': { kind: 0, n: 7000, box: 16, fall: 9, wind: 2, size: .02, len: .55, col: [.8, .86, .95, .5], haze: 3, sun: .55 },
  'Storm': { kind: 0, n: 11000, box: 16, fall: 12, wind: 7, size: .024, len: .75, col: [.78, .84, .94, .55], haze: 6, sun: .3, flash: 1 },
  'Hail': { kind: 2, n: 3000, box: 16, fall: 14, wind: 3, size: .03, len: 0, col: [.92, .95, 1, .9], haze: 3, sun: .5 },
  'Snow': { kind: 1, n: 7000, box: 22, fall: 1.1, wind: .8, size: .035, len: 0, col: [1, 1, 1, .85], haze: 3, sun: .75 },
  'Blizzard': { kind: 1, n: 12000, box: 18, fall: 2.2, wind: 9, size: .03, len: 0, col: [.95, .97, 1, .8], haze: 9, sun: .45 },
  'Sandstorm': { kind: 3, n: 12000, box: 20, fall: .4, wind: 11, size: .018, len: .1, col: [.78, .6, .38, .6], haze: 11, sun: .5, fog: [.75, .58, .38] },
  'Ash and fire': { kind: 1, n: 6000, box: 22, fall: .7, wind: 1.5, size: .03, len: 0, col: [.25, .22, .2, .8], haze: 5, sun: .55, fog: [.45, .3, .22], glow: .12 }
};
const GE_WX_LIST = ['Off', ...Object.keys(GE_WX)], GE_WX_MODE = ['Global', 'Regional (follows the clouds)'];
