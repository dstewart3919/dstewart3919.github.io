/* Where everything really is. Orbits of the planets: E. M. Standish (JPL), "Approximate positions of the planets",
   table 1, good to a small fraction of a degree from 1800 to 2050.
   Ceres: JPL elements for epoch 2461000.5. The Moon: the largest terms of its motion, good to about a third of a
   degree. How each world is tilted and spins: IAU poles and rates.
   Two frames: "still" (J2000 equator: x to the spring point, z to the Earth's north pole) and "ours", which turns with
   the Earth, so that New York never moves (world.js). All pure arithmetic. */
import { asked } from '../engine/settings.js';

export const AU = 1.495978707e8;

const D = Math.PI / 180,
  EPS = 23.43928 * D,
  CE = Math.cos(EPS),
  SE = Math.sin(EPS);

/* a (AU), e, inclination, mean longitude, longitude of perihelion, of the node (degrees), then how much each changes
   in a century */
const EL = {
  mercury: [
    0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175,
    0.16047689, -0.12534081,
  ],
  venus: [
    0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729,
    0.00268329, -0.27769418,
  ],
  earth: [
    1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0,
  ],
  mars: [
    1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499,
    0.44441088, -0.29257343,
  ],
  jupiter: [
    5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775,
    0.21252668, 0.20469106,
  ],
  saturn: [
    9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201,
    -0.41897216, -0.28867794,
  ],
  uranus: [
    19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785,
    0.40805281, 0.04240589,
  ],
  neptune: [
    30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325,
    -0.32241464, -0.00508664,
  ],
};

{
  const n = 0.9856076686 / Math.pow(2.7656, 1.5),
    M0 = 231.54 - n * (2461000.5 - 2451545),
    w = 73.3,
    O = 80.25;
  EL.ceres = [2.7656, 0.07958, 10.588, M0 + w + O, w + O, O, 0, 0, 0, n * 36525, 0, 0];
}

/* pole (right ascension, declination), where the prime meridian stood at J2000, degrees it turns a day */
const AX = {
  mercury: [281.01, 61.414, 329.5469, 6.1385025],
  venus: [272.76, 67.16, 160.2, -1.4813688],
  mars: [317.68143, 52.8865, 176.63, 350.89198226],
  jupiter: [268.056595, 64.495303, 284.95, 870.536],
  saturn: [40.589, 83.537, 38.9, 810.7939024],
  uranus: [257.311, -15.175, 203.81, -501.1600928],
  neptune: [299.36, 43.46, 253.18, 536.3128492],
  ceres: [291.418, 66.764, 170.65, 952.1532635],
};

/** degrees a day a world turns among the stars */
export const spinRate = k => (k === 'earth' ? 360.98564736629 : k === 'moon' ? 13.17636 : AX[k] ? AX[k][3] : 0);
export const has = k => !!EL[k];
export const semi = k => EL[k][0];

const eq = (x, y, z, o) => {
  o.x = x;
  o.y = y * CE - z * SE;
  o.z = y * SE + z * CE;
  return o;
}; // from the plane of the Earth's orbit to its equator

/** from the sun, km, still frame. k: which world, jd: Julian date. nu: instead of the date, a point on its path
    (radians of eccentric anomaly) */
export const adrift = {
  sun: 0,
  moonAt: 0,
  v: {},
  d: Object.fromEntries(
    ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'ceres', 'moon'].map(k => [k, { x: 0, y: 0, z: 0 }]),
  ),
}; // worlds that have lost what they went round (orphans.js): since when, which way they were going, how far they have gone, km, still frame

export function around(k, jd, o, E0, still = false) {
  if (adrift.sun && !still && E0 === undefined) jd = adrift.sun;
  const T = (jd - 2451545) / 36525,
    q = EL[k],
    v = i => q[i] + q[i + 6] * T,
    a = v(0),
    e = v(1),
    I = v(2) * D,
    wb = v(4),
    O = v(5) * D,
    w = (wb - v(5)) * D;
  let E = E0;
  if (E === undefined) {
    let M = ((v(3) - wb) % 360) * D;
    E = M + e * Math.sin(M);
    for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const x = a * (Math.cos(E) - e),
    y = a * Math.sqrt(1 - e * e) * Math.sin(E),
    cw = Math.cos(w),
    sw = Math.sin(w),
    cO = Math.cos(O),
    sO = Math.sin(O),
    cI = Math.cos(I),
    sI = Math.sin(I);
  eq(
    (cw * cO - sw * sO * cI) * x + (-sw * cO - cw * sO * cI) * y,
    (cw * sO + sw * cO * cI) * x + (-sw * sO + cw * cO * cI) * y,
    sw * sI * x + cw * sI * y,
    o,
  );
  o.x *= AU;
  o.y *= AU;
  o.z *= AU;
  if (E0 === undefined && !still) {
    const d = adrift.d[k];
    o.x += d.x;
    o.y += d.y;
    o.z += d.z;
  }
  return o;
}

/** the Moon from the Earth, km, still frame */
export function moon(jd, o, still = false) {
  if (adrift.moonAt && !still) jd = adrift.moonAt;
  const d = jd - 2451545,
    L = 218.316 + 13.17639648 * d,
    M = (134.963 + 13.06499295 * d) * D,
    F = (93.272 + 13.22935024 * d) * D,
    S = (357.529 + 0.98560028 * d) * D,
    E = (297.85 + 12.19074912 * d) * D,
    s = Math.sin,
    c = Math.cos;
  const lo = (L + 6.289 * s(M) + 1.274 * s(2 * E - M) + 0.658 * s(2 * E) + 0.214 * s(2 * M) - 0.186 * s(S) - 0.114 * s(2 * F)) * D,
    la = (5.128 * s(F) + 0.281 * s(M + F) + 0.278 * s(M - F) + 0.173 * s(2 * E - F)) * D,
    r = 385001 - 20905 * c(M) - 3699 * c(2 * E - M) - 2956 * c(2 * E) - 570 * c(2 * M);
  eq(r * c(la) * c(lo), r * c(la) * s(lo), r * s(la), o);
  if (!still) {
    const q = adrift.d.moon;
    o.x += q.x;
    o.y += q.y;
    o.z += q.z;
  }
  return o;
}

/** how far round the Earth has turned at a date, radians: "ours" is "still" turned back by this about z */
export const spun = { earth: 0 }; // how much further than it should the Earth has been turned (ruin.js), radians
export const turn = jd => ((((280.46061837 + 360.98564736629 * (jd - 2451545)) % 360) + 360) % 360) * D + spun.earth;
export const POLE = eq(0, 0, 1, {}); // straight up from the plane of the Earth's orbit, still frame

/** how a world stands, as angles: [turn about z, tilt about x, spin about z], still frame */
export const stand = (k, jd) => {
  const [ra, dec, w0, w1] = AX[k];
  return [(ra + 90) * D, (90 - dec) * D, ((w0 + w1 * (jd - 2451545)) % 360) * D];
};

/* the start: today, with the sun where it stands at two in the afternoon in New York */
const now = (() => {
  try {
    const q = asked('date');
    if (q) {
      const t = Date.parse(q + 'T12:00:00Z');
      if (t) return t;
    }
  } catch (e) {
    /* no address to read */
  }
  return Date.now();
})();

export const jdOf = ms => ms / 86400000 + 2440587.5,
  msOf = jd => (jd - 2440587.5) * 86400000;

export const START = (() => {
  const noon = Math.floor(jdOf(now) - 0.21 + 0.5) - 0.5 + 0.7056; // mean noon there, universal time
  const s = {};
  let jd = noon + 2 / 24;
  for (let i = 0; i < 4; i++) {
    around('earth', jd, s);
    const lon = Math.atan2(-s.y, -s.x) - turn(jd),
      h = ((((((-73.9665 * D - lon) * 12) / Math.PI) % 24) + 36) % 24) - 12;
    jd += (2 - h) / 24;
  }
  return jd;
})();
