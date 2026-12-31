/* Places worth flying to on the world one is at, for the "Fly to…" panel (nav.js). The autopilot takes the ship there
   (pilot.js: 'place'): up, round the world, and down again to a height from which it can be seen. */
import { V3 } from '../engine/world.js';
import { VOLCANOES } from '../ground/volcanoes.js';
import { VOLCANO_OFF } from '../engine/settings.js';

// name, what is there, latitude, longitude, how high over the sea to end up (km), how far off (km)
const EARTH = [
  ['Grand Canyon', 'cut by the Colorado', 36.1, -112.1, 4.6, 6],
  ['Himalaya', 'round Mount Everest', 27.98, 86.92, 15.2, 12],
  ['The Alps', 'round the Matterhorn', 45.976, 7.658, 8.2, 9],
  ['Amazon', 'the river and its forest', -3.3, -60.2, 1.6, 8],
  ['Sahara', 'a sea of dunes', 24.5, 6.5, 2.2, 6],
  ['Bahamas', 'reefs and shallows', 24.2, -76.4, 1.2, 6],
  ['Fjords of Norway', 'mountains in the sea', 61.9, 6.6, 3.4, 9],
];

// the volcanoes at work, by what makes each worth the trip
const FIRE = {
  Kilauea: 'lava runs into the sea',
  Etna: 'three rivers of lava',
  Stromboli: 'an island on fire',
  Klyuchevskaya: 'the tallest in Siberia',
  Nyiragongo: 'a lake of lava',
  Mayon: 'the perfect cone',
};

const place = (name, note, la, lo, high, off) => {
  const a = la / 57.29578,
    o = lo / 57.29578;
  return { name, note, up: new V3(Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)), high, off, fire: false };
};

// name, what is there, latitude, longitude, how high over the ground there to end up, how far off (true km)
const OTHERS = {
  moon: [
    ['Tycho', 'a crater with a peak', -43.3, -11.2, 6, 45],
    ['Copernicus', 'walls in terraces', 9.6, -20.1, 5, 45],
    ['Sea of Tranquility', 'Apollo 11 landed here', 0.67, 23.47, 2, 9],
    ['Apennines', 'mountains round a sea of lava', 18.9, -3.7, 5, 40],
    ['South pole', 'ice in the shadows', -88.5, 0, 5, 30],
  ],
  mars: [
    ['Olympus Mons', 'the tallest volcano there is', 18.65, -133.8, 7, 55],
    ['Valles Marineris', 'a canyon as long as a continent', -9.8, -70, 3.5, 30],
    ['Gale crater', 'Curiosity drives here', -5.4, 137.8, 4, 40],
    ['Jezero', 'a lake that dried up', 18.4, 77.5, 2.5, 20],
    ['Hellas', 'the deepest basin', -42.4, 70.5, 4, 30],
    ['North pole', 'ice in layers', 86, 0, 3, 30],
  ],
  venus: [
    ['Maat Mons', 'lava on the move', 0.6, -165.4, 2.4, 9, 1],
    ['Idunn Mons', 'glows at night', -46.2, -145.4, 2.4, 9, 1],
    ['Gula Mons', 'rivers of lava', 21.9, -0.9, 2.4, 9, 1],
    ['Maxwell Montes', 'higher than Everest', 65.2, 3.3, 3, 25],
    ['Aphrodite', 'crumpled highlands', -6, 100, 2.5, 14],
  ],
  mercury: [
    ['Caloris', 'a basin 1,500 km wide', 30.5, 170, 4, 30],
    ['Hun Kal', 'where its map begins', -0.6, -20, 2.5, 14],
  ],
  ceres: [['Occator', 'bright salt', 19.8, -120.7, 3, 30]],
};

export const PLACES = {
  ...Object.fromEntries(
    Object.entries(OTHERS).map(([w, L]) => [
      w,
      L.filter(q => !q[6] || !VOLCANO_OFF).map(([name, note, la, lo, high, off, fire]) =>
        Object.assign(place(name, note, la, lo, 0, off), { fire: !!fire, above: high }),
      ),
    ]),
  ),
  earth: [
    ...(VOLCANO_OFF
      ? []
      : Object.keys(FIRE).map(n => {
          const v = VOLCANOES.find(q => q.name === n),
            p = place(n, FIRE[n], v.la, v.lo, v.top + (v.shield ? 2 : 1.5), v.shield ? 8 : 6.5);
          p.fire = true;
          return p;
        })),
    ...EARTH.map(a => place(...a)),
  ],
};

/** the places on a world. One of another sun has none on any map: its volcanoes are found when it is painted */
export const placesOf = w =>
  PLACES[w.name] ||
  (w.name === 'exo' && w.ground && w.ground.volc && !VOLCANO_OFF
    ? w.ground.volc.list.map(v =>
        Object.assign(place(v.name, v.does > 2 ? 'rivers of lava' : 'a lake of lava', v.la, v.lo, 0, 8), {
          fire: true,
          above: v.shield ? 2.2 : 1.6,
        }),
      )
    : null);
