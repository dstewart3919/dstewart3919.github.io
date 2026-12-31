/* The volcanoes, world by world: where they stand, how high, and what they are doing. The terrain generator
   (height.js) builds each its cone or shield and its crater out of this, and then lets the rain cut gullies into it
   like into any other mountain; volcano.js puts the lava in, plume.js the smoke. Also the way a flow of lava takes
   down the mountain, and its mesh. Used on the page and in the worker alike: no graphics library in here. Lengths km. */
import { R, HEIGHT_EXAG, clamp } from '../engine/num.js';

/* name, latitude, longitude, height (m), kind (0 a steep cone, 1 a broad shield), what it does: 0 nothing, 1 it
   steams, 2 a lake of lava, 3 it erupts: lava runs down it. All real; what they do is what they are known for, not
   today's news.
   Last, where the ground is too flat to say: which way the lava goes, degrees from east, all the way to the sea */
const EARTH = [
  ['Kilauea', 19.41, -155.287, 1240, 1, 3, -62],
  ['Mauna Loa', 19.475, -155.6, 4169, 1, 1],
  ['Mauna Kea', 19.82, -155.47, 4207, 1, 0],
  ['Etna', 37.75, 14.995, 3357, 0, 3],
  ['Stromboli', 38.79, 15.213, 924, 0, 3],
  ['Vesuvius', 40.821, 14.426, 1281, 0, 1],
  ['Teide', 28.272, -16.642, 3715, 0, 0],
  ['Cumbre Vieja', 28.57, -17.84, 1949, 0, 3],
  ['Pico do Fogo', 14.95, -24.35, 2829, 0, 1],
  ['Mount Cameroon', 4.203, 9.17, 4040, 0, 1],
  ['Hekla', 63.983, -19.7, 1491, 0, 1],
  ['Fagradalsfjall', 63.9, -22.27, 385, 1, 3],
  ['Eyjafjallajokull', 63.63, -19.62, 1651, 1, 1],
  ['Bardarbunga', 64.64, -17.53, 2009, 1, 3],
  ['Fuji', 35.361, 138.728, 3776, 0, 0],
  ['Sakurajima', 31.585, 130.657, 1117, 0, 1],
  ['Aso', 32.884, 131.104, 1592, 1, 1],
  ['Klyuchevskaya', 56.056, 160.642, 4750, 0, 3],
  ['Kronotsky', 54.753, 160.533, 3528, 0, 0],
  ['Avachinsky', 53.256, 158.836, 2741, 0, 1],
  ['Shiveluch', 56.653, 161.36, 3283, 0, 1],
  ['Mayon', 13.257, 123.685, 2462, 0, 3],
  ['Pinatubo', 15.13, 120.35, 1486, 0, 0],
  ['Krakatoa', -6.102, 105.423, 813, 0, 2],
  ['Merapi', -7.54, 110.446, 2910, 0, 3],
  ['Semeru', -8.108, 112.922, 3676, 0, 1],
  ['Tambora', -8.247, 117.993, 2850, 0, 0],
  ['Agung', -8.343, 115.508, 3031, 0, 1],
  ['Rinjani', -8.42, 116.47, 3726, 0, 0],
  ['Ulawun', -5.05, 151.33, 2334, 0, 1],
  ['Manam', -4.08, 145.037, 1807, 0, 3],
  ['Yasur', -19.532, 169.447, 361, 0, 3],
  ['Ambrym', -16.25, 168.12, 1334, 1, 2],
  ['Ruapehu', -39.28, 175.57, 2797, 0, 1],
  ['Taranaki', -39.297, 174.063, 2518, 0, 0],
  ['Ngauruhoe', -39.157, 175.632, 2291, 0, 0],
  ['Erebus', -77.53, 167.17, 3794, 0, 2],
  ['Piton de la Fournaise', -21.244, 55.708, 2632, 1, 3],
  ['Nyiragongo', -1.52, 29.25, 3470, 0, 2],
  ['Nyamuragira', -1.408, 29.2, 3058, 1, 3],
  ['Kilimanjaro', -3.067, 37.355, 5895, 0, 0],
  ['Ol Doinyo Lengai', -2.764, 35.914, 2962, 0, 1],
  ['Erta Ale', 13.6, 40.67, 613, 1, 2],
  ['Ararat', 39.702, 44.299, 5137, 0, 0],
  ['Damavand', 35.955, 52.109, 5610, 0, 1],
  ['Elbrus', 43.35, 42.445, 5642, 0, 0],
  ['Shishaldin', 54.756, -163.97, 2857, 0, 3],
  ['Pavlof', 55.417, -161.894, 2519, 0, 3],
  ['Redoubt', 60.485, -152.742, 3108, 0, 1],
  ['Mount Rainier', 46.853, -121.76, 4392, 0, 0],
  ['Mount St. Helens', 46.2, -122.18, 2549, 0, 1],
  ['Mount Hood', 45.374, -121.695, 3429, 0, 0],
  ['Mount Baker', 48.777, -121.813, 3286, 0, 1],
  ['Mount Shasta', 41.409, -122.194, 4322, 0, 0],
  ['Popocatepetl', 19.023, -98.622, 5426, 0, 3],
  ['Pico de Orizaba', 19.03, -97.268, 5636, 0, 0],
  ['Colima', 19.514, -103.62, 3850, 0, 1],
  ['Fuego', 14.473, -90.88, 3763, 0, 3],
  ['Pacaya', 14.381, -90.601, 2552, 0, 3],
  ['Masaya', 11.984, -86.161, 635, 1, 2],
  ['Arenal', 10.463, -84.703, 1670, 0, 1],
  ['Cotopaxi', -0.677, -78.436, 5897, 0, 1],
  ['Tungurahua', -1.467, -78.442, 5023, 0, 1],
  ['Sangay', -2.005, -78.341, 5286, 0, 3],
  ['Chimborazo', -1.464, -78.815, 6263, 0, 0],
  ['El Misti', -16.294, -71.409, 5822, 0, 0],
  ['Sabancaya', -15.787, -71.857, 5960, 0, 1],
  ['Villarrica', -39.42, -71.93, 2847, 0, 2],
  ['Osorno', -41.105, -72.493, 2652, 0, 0],
  ['Fernandina', -0.37, -91.55, 1476, 1, 3],
  ['Wolf', 0.02, -91.35, 1710, 1, 1],
  ['Soufriere Hills', 16.72, -62.18, 915, 0, 1],
  ['Mount Pelee', 14.809, -61.165, 1397, 0, 0],
];

/* Other worlds: here the height is how far it rises over what the map has at the place, and the last is how wide its
   crater is, km true. Venus: at Maat Mons and Idunn Mons there are signs of lava within the last years. Mars: all of
   them went out long ago, but their calderas are as large as a country */
const OTHERS = {
  venus: [
    ['Maat Mons', 0.6, -165.4, 1900, 1, 3],
    ['Idunn Mons', -46.2, -145.4, 1500, 1, 3],
    ['Sapas Mons', 8.6, -171.6, 1300, 1, 2],
    ['Gula Mons', 21.9, -0.9, 1400, 1, 3],
    ['Sif Mons', 22, -7.6, 1300, 1, 1],
    ['Theia Mons', 22.7, -79, 1500, 1, 3],
  ],
  mars: [
    ['Olympus Mons', 18.65, -133.8, 500, 1, 0, 34],
    ['Ascraeus Mons', 11.92, -104.08, 400, 1, 0, 22],
    ['Pavonis Mons', 1.48, -112.96, 400, 1, 0, 23],
    ['Arsia Mons', -8.35, -120.09, 300, 1, 0, 52],
    ['Elysium Mons', 25.02, 147.21, 400, 1, 0, 7],
  ],
};

const D = Math.PI / 180,
  s3 = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  rnd = (i, k) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

/** one volcano. up, e, n: its place and which way east and north are. top: km as drawn. base: how far its foot reaches,
    crater: how wide its crater is, deep: how deep. notch: where its rim is lowest */
const made = ([name, la, lo, m, shield, does, to], i) => {
  const a = la * D,
    o = lo * D,
    top = (m / 1000) * HEIGHT_EXAG,
    small = m < 1000 ? 0.75 : 1;
  return {
    i,
    name,
    la,
    lo,
    m,
    shield,
    does,
    up: [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)],
    e: [-Math.sin(o), Math.cos(o), 0],
    n: [-Math.sin(a) * Math.cos(o), -Math.sin(a) * Math.sin(o), Math.cos(a)],
    top,
    base: shield ? 9 + top * 2.6 : 3.4 + top * 1.75,
    crater: (shield ? 0.95 : 0.42 + 0.3 * rnd(i, 1)) * small,
    deep: (shield ? 0.13 : 0.16 + 0.1 * rnd(i, 2)) * small,
    notch: to !== undefined ? to * D : rnd(i, 3) * 6.2832,
    to,
  };
};

export const VOLCANOES = EARTH.map(made);

// small islands that are nothing but a volcano, too small for the map of the coasts: how far their shore is, km
const ISLES = [
  ['Stromboli', 2.5],
  ['Krakatoa', 3.2],
].map(([n, r]) => [VOLCANOES.find(v => v.name === n).up, r]);

export function isle(x, y, z, d) {
  for (const [u, r] of ISLES) {
    const c = x * u[0] + y * u[1] + z * u[2];
    if (c > 0.99997) d = Math.max(d, r - R * Math.sqrt(Math.max(0, 2 - 2 * c)));
  }
  return d;
}

const NU = 180, // squares of two degrees
  sorted = list => {
    const grid = new Map();
    for (const v of list) {
      const r = v.base / R / D,
        c = Math.max(0.1, Math.cos(v.la * D));
      for (let j = Math.floor((v.la - r + 90) / 2); j <= Math.floor((v.la + r + 90) / 2); j++)
        for (let i = Math.floor((v.lo - r / c + 180) / 2); i <= Math.floor((v.lo + r / c + 180) / 2); i++) {
          const k = j * NU + (((i % NU) + NU) % NU);
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(v);
        }
    }
    return grid;
  };

/** the volcanoes of a world that is not the Earth. s: its size against the Earth's */
function others(world, s) {
  const T = 1 / s;
  return (OTHERS[world] || []).map(([name, la, lo, m, shield, does, wide], i) => {
    const v = made([name, la, lo, m, shield, does], i);
    v.rise = v.top * T; // top is known when the map is there: settle()
    if (wide) {
      v.crater = wide * T;
      v.base = wide * 2.1 * T;
      v.deep = 2.3 * HEIGHT_EXAG * T;
    } else v.base = 9 + v.rise * 3;
    return v;
  });
}

/** what cone() found. f: how much of the ground here is the volcano's, 0..1. r: km from its middle */
export const at = { v: null, f: 0, r: 0, x: 0, y: 0 };

/** the volcanoes of one world. world: 'earth' or the kind of its ground (dry.js) */
export function makeVolcanoes(world, s) {
  const own = {
    list: world === 'earth' ? VOLCANOES : others(world, s),
    ver: 0, // goes up when they are no longer where they were: the map of a world of another sun is painted anew
    cone,
    crater,
    /** the map is there. map(x, y, z): its height, the world's own km */
    settle(map) {
      if (world === 'earth') return;
      if (world === 'exo') own.list = found(map, s);
      for (const v of own.list) v.top = map(...v.up) + v.rise;
      grid = sorted(own.list);
      own.ver++;
    },
  };
  let grid = sorted(own.list);

  /** the height of a volcano's flank, over ground that the map has at km. G: the slope, brought up to date.
      noise: erode.js's */
  function cone(x, y, z, lo, la, km, G, noise) {
    at.v = null;
    at.f = 0;
    const L = grid.get(Math.floor((la / D + 90) / 2) * NU + (Math.floor((lo / D + 180) / 2) % NU));
    if (!L) return km;
    for (const v of L) {
      const u = v.up,
        dx = x - u[0],
        dy = y - u[1],
        dz = z - u[2],
        a = (dx * v.e[0] + dy * v.e[1]) * R,
        b = (dx * v.n[0] + dy * v.n[1] + dz * v.n[2]) * R,
        r = Math.sqrt(a * a + b * b);
      if (r > v.base * 1.2) continue;
      // no two sides of it are alike
      const w = noise(x * 900 + v.i, y * 900, z * 900),
        B = v.base * (1 + 0.16 * w),
        q = Math.min(1, Math.max(0, r - v.crater) / (B - v.crater)),
        p = v.shield ? 1.55 : 2.5,
        f = Math.pow(1 - q, p),
        tall = Math.max(v.top - km, v.shield ? 0.12 : 0.3); // the map has rounded its top off
      if (f >= at.f) {
        at.v = v;
        at.f = f;
        at.r = r;
        at.x = a;
        at.y = b;
      }
      const s = r > v.crater && q < 1 ? (tall * p * Math.pow(1 - q, p - 1)) / (B - v.crater) / Math.max(r, 0.01) : 0,
        k = 1 - f;
      G.x = G.x * k - s * (a * v.e[0] + b * v.n[0]);
      G.y = G.y * k - s * (a * v.e[1] + b * v.n[1]);
      G.z = G.z * k - s * b * v.n[2];
      km += tall * f;
    }
    return km;
  }

  /** its crater, last of all: h is the ground's height with everything on it */
  function crater(h, noise, x, y, z) {
    const v = at.v;
    if (!v || at.r > v.crater * 1.9) return h;
    const n = v.crater > 2 ? R / v.crater : 11000, // a caldera's rim has larger bays in it
      w = noise(x * n, y * n, z * n) * 0.62 + noise(x * n * 3.1, y * n * 3.1, z * n * 3.1) * 0.28,
      r = at.r * (1 + 0.24 * w),
      c = v.crater,
      a = Math.atan2(at.y, at.x) - v.notch,
      gap = Math.max(0, Math.cos(a)) ** 7, // where the lava gets out
      // the rim stands level all round, however the hillside under it lies
      rim = v.top + 0.05 * w - (v.does ? gap * v.deep * 0.86 : 0);
    h = h + (rim - h) * (1 - s3(c * 1.05, c * (1.85 - 0.6 * gap), r));
    const floor = v.top - v.deep;
    if (r < c) h = Math.min(h, floor + (h - floor) * (0.12 * s3(c * 0.55, c * 0.72, r) + 0.88 * s3(c * 0.72, c * 1.0, r)));
    return h;
  }
  return own;
}

/** a world of another sun: on the highest ground of its map, well apart */
function found(map, s) {
  const L = [];
  for (let i = 0; i < 900; i++) {
    const z = 1.6 * rnd(i, 21) - 0.8,
      o = 6.2832 * rnd(i, 22) - 3.1416,
      c = Math.sqrt(1 - z * z),
      u = [c * Math.cos(o), c * Math.sin(o), z];
    L.push([map(...u), u, Math.asin(z) / D, o / D]);
  }
  L.sort((a, b) => b[0] - a[0]);
  const out = [];
  for (const [h, u, la, lo] of L) {
    if (out.length > 4 || h < 0.4) break;
    if (out.some(v => v.up[0] * u[0] + v.up[1] * u[1] + v.up[2] * u[2] > 0.93)) continue;
    const i = out.length,
      v = made(['Volcano ' + (i + 1), la, lo, i % 2 ? 1600 : 2400, i % 2, i === 2 ? 2 : 3], i + 3);
    v.i = i;
    v.rise = v.top / s;
    v.base = (v.shield ? 9 : 4.5) + v.rise * (v.shield ? 3 : 1.9);
    out.push(v);
  }
  return out;
}

/* ---------- the way of the lava, and its mesh ---------- */
const ACROSS = 9;

/** height(x, y, z, cell): the ground. shore(x, y, z): km to the sea, + on land. For a volcano that erupts or has a
    lake. low: nothing lies lower than this, where there is a sea.
    Positions are from v.up * R. Of every corner of the mesh:
      lav  across -1..1 | km along (in the lake: from its middle) | half the breadth, km | how much heat it has left
           0..1
      kin  how steep | 0 a flow, 1 the lake | how much is there, 0 at the ends */
export function lavaOf(v, height, shore, low = 0) {
  const pos = [],
    lav = [],
    kin = [],
    idx = [],
    ends = [],
    P = [0, 0, 0],
    place = (a, b) => {
      let l = 0;
      for (let k = 0; k < 3; k++) {
        P[k] = v.up[k] + (v.e[k] * a + v.n[k] * b) / R;
        l += P[k] * P[k];
      }
      l = Math.sqrt(l);
      for (let k = 0; k < 3; k++) P[k] /= l;
      return P;
    },
    ground = (a, b, cell) => (place(a, b), height(P[0], P[1], P[2], cell)),
    put = (a, b, h, l, k) => {
      place(a, b);
      for (let q = 0; q < 3; q++) pos.push(P[q] * (R + h) - v.up[q] * R);
      lav.push(...l);
      kin.push(...k);
    };
  // the lake
  const lake = v.top - v.deep + 0.03,
    rl = v.crater * 0.74;
  {
    const n = 40,
      m = 5;
    put(0, 0, lake, [0, 0, rl, 1], [0, 1, 1]);
    for (let j = 1; j <= m; j++)
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 6.2832,
          r = (rl * j) / m;
        put(Math.cos(t) * r, Math.sin(t) * r, lake, [j / m, r, rl, 1], [0, 1, 1]);
        const a = j === 1 ? 0 : 1 + (j - 2) * n + i,
          a1 = j === 1 ? 0 : 1 + (j - 2) * n + ((i + 1) % n),
          b = 1 + (j - 1) * n + i,
          b1 = 1 + (j - 1) * n + ((i + 1) % n);
        idx.push(a, b, b1);
        if (j > 1) idx.push(a, b1, a1);
      }
  }
  if (v.does < 3) return { pos, lav, kin, idx, ends, lake };
  // the flows: out of the notch, and out of a crack or two lower down
  const from = [[v.notch, v.crater * 0.72, 1]];
  for (let i = 0; i < 2; i++)
    from.push([v.notch + (i ? -1 : 1) * (0.55 + 1.5 * rnd(v.i, 5 + i)), v.crater * 1.5 + v.base * (0.05 + 0.12 * rnd(v.i, 9 + i)), 0.75]);
  for (const [f, [t0, r0, big]] of from.entries()) {
    let a = Math.cos(t0) * r0,
      b = Math.sin(t0) * r0,
      da = Math.cos(t0),
      db = Math.sin(t0);
    const way = [],
      step = 0.06,
      long = v.to !== undefined ? 34 : v.base * (0.75 + 0.5 * rnd(v.i, 13 + f)) * big + 2.5,
      wide = v.shield ? 0.3 : 0.09; // how broad a stretch of ground it feels: a shield's small hollows it fills and runs over
    let sea = false;
    for (let s = 0; s < long; s += step) {
      const e = wide,
        c = wide * 0.7,
        h = ground(a, b, c),
        ga = (ground(a + e, b, c) - ground(a - e, b, c)) / (2 * e),
        gb = (ground(a, b + e, c) - ground(a, b - e, c)) / (2 * e),
        g = Math.hypot(ga, gb);
      // out of the crater it cannot be drawn back in
      const out = Math.hypot(a, b) || 1,
        away = s < 1 ? 1.2 : 0.12;
      let wa = (-ga / (g + 0.03)) * 1.1 + (a / out) * away,
        wb = (-gb / (g + 0.03)) * 1.1 + (b / out) * away;
      if (v.to !== undefined) {
        wa = wa * 0.7 + Math.cos(v.notch + (f - 1) * 0.12) * 0.75;
        wb = wb * 0.7 + Math.sin(v.notch + (f - 1) * 0.12) * 0.75;
      }
      da = da * 0.72 + wa * 0.28;
      db = db * 0.72 + wb * 0.28;
      const l = Math.hypot(da, db) || 1;
      da /= l;
      db /= l;
      way.push({ a, b, s, da, db, steep: g, h });
      place(a, b);
      if (shore && shore(P[0], P[1], P[2]) < -0.05) {
        sea = true;
        break;
      }
      a += da * step;
      b += db * step;
      // round and round in a hollow: it has come to rest
      if (way.length > 34) {
        const i = way.findIndex((p, k) => k < way.length - 24 && Math.abs(p.a - a) + Math.abs(p.b - b) < 0.35);
        if (i >= 0) {
          way.length = Math.max(12, i);
          break;
        }
      }
    }
    const n = way.length,
      end = way[n - 1].s;
    if (n < 12) continue;
    // laid straighter than it was felt out
    for (let k = 0; k < 3; k++)
      for (let i = 1; i < n - 1; i++) {
        way[i].a = (way[i - 1].a + way[i].a * 2 + way[i + 1].a) / 4;
        way[i].b = (way[i - 1].b + way[i].b * 2 + way[i + 1].b) / 4;
      }
    const b0 = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const p = way[i],
        q0 = way[Math.max(0, i - 1)],
        q1 = way[Math.min(n - 1, i + 1)],
        l = Math.hypot(q1.a - q0.a, q1.b - q0.b) || 1,
        sa = -(q1.b - q0.b) / l,
        sb = (q1.a - q0.a) / l,
        t = p.s / end,
        // broad where the ground is flat, a stream where it is steep; a round tongue at the end
        half =
          (0.055 + 0.13 * t * (1 - s3(0.15, 0.6, p.steep)) + 0.03 * Math.sin(p.s * 2.1 + f)) *
          big *
          (sea ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(t, 9))) + 0.05),
        heat = clamp(1.02 - t * (sea ? 0.45 : 0.8), 0, 1);
      for (let j = 0; j < ACROSS; j++) {
        const u = (j / (ACROSS - 1)) * 2 - 1,
          w = u * half * 1.15,
          h = ground(p.a + sa * w, p.b + sb * w, 0.03);
        put(
          p.a + sa * w,
          p.b + sb * w,
          Math.max(h, low) + 0.002 + 0.015 * Math.sqrt(Math.max(0, 1 - u * u)),
          [u * 1.15, p.s + f * 31, half, heat],
          [p.steep, 0, s3(0, 0.25, p.s)],
        );
        if (i && j) {
          const k = b0 + i * ACROSS + j;
          idx.push(k - ACROSS - 1, k, k - 1, k - ACROSS - 1, k - ACROSS, k);
        }
      }
    }
    const e = way[n - 1];
    ends.push({ a: e.a, b: e.b, h: Math.max(low, e.h), sea });
  }
  return { pos, lav, kin, idx, ends, lake };
}
