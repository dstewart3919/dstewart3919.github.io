/* The materials the ground is made of, by name, in one place. Names are those of the user's Material Manager
   ('stone.rock_face'); 'own.*' are the six the game had before. A world says what it is made of with four names
   (SETS), and the ground's shader gets their numbers, so nothing about a world is written into shader text.
     flat    what covers level ground, and grows where a world has life
     rock    what shows on slopes
     snow    on heights and near the poles
     drift   sand, dust or regolith: the whole surface of a world without air
     patch   a second drift that takes turns with the first in ragged patches, so neither is seen to repeat
     ice     frozen seas, and what the cold beam leaves
   To add one: name it in tools/matkit.py, run that, and use it here. */
import * as THREE from 'three';
import { KIT } from './matkit_data.js';
import { MATS_OLD } from './settings.js';

const OWN = {
  'own.moss': { layer: 0, mean: 0.045 },
  'own.cliff': { layer: 1, mean: 0.027 },
  'own.snow': { layer: 2, mean: 0.594 },
  'own.dunes': { layer: 3, mean: 0.19 },
  'own.scoria': { layer: 4, mean: 0.19 },
  'own.lava': { layer: 5, mean: 0.022 },
};

const RELIEF = { 'ground.grass': 0.14 }; // blades of grass are not stones: 1 is a material's full relief
export const MATERIALS = { ...OWN, ...KIT };

const old = drift => ({ flat: 'own.moss', rock: 'own.cliff', snow: 'own.snow', drift, patch: null, ice: 'own.snow' });

// flat, rock, snow, drift, patch, ice
const made = (flat, rock, snow, drift, patch, ice) => ({ flat, rock, snow, drift, patch, ice });

const SETS = {
  earth: made('ground.grass', 'stone.rock_face', 'own.snow', 'own.dunes', 'ground.desert_pavement', 'ice.ice'),
  grey: made('ground.grass', 'stone.rock_face', 'own.snow', 'ground.moon', 'own.scoria', 'ice.ice'), // the Moon, Mercury, Ceres
  mars: made('ground.grass', 'ground.sandstone_face', 'own.snow', 'own.dunes', 'ground.desert_pavement', 'ice.ice'),
  // flat slabs, as the landers saw
  venus: made('ground.grass', 'stone.basalt_cliff', 'own.snow', 'ground.desert_pavement', 'own.dunes', 'ice.ice'),
  comet: old('own.scoria'), // its plates and seams are in its own map
};

/** what a world is made of. cfg: as given to makeWorld() (worlds.js) */
export function setOf(cfg) {
  if (MATS_OLD) return old(cfg.airless && !cfg.dusty ? 'own.scoria' : 'own.dunes');
  return SETS[cfg.made || cfg.name] || (!cfg.airless ? SETS.earth : cfg.dusty ? SETS.mars : SETS.grey);
}

/** the numbers of a set, for the shader: uMl layers of flat, rock, snow, drift. uMm: mean brightness of flat, rock and
    drift, and the layer of the ice. uMp: layer and brightness of the patches; a layer below 0 is none. Then how much
    of its relief the level ground shows */
export function numbers(set) {
  const m = k => MATERIALS[set[k]];
  return {
    uMl: { value: new THREE.Vector4(m('flat').layer, m('rock').layer, m('snow').layer, m('drift').layer) },
    uMm: { value: new THREE.Vector4(m('flat').mean, m('rock').mean, m('drift').mean, m('ice').layer) },
    uMp: {
      value: set.patch
        ? new THREE.Vector3(m('patch').layer, m('patch').mean, RELIEF[set.flat] ?? 1)
        : new THREE.Vector3(-1, 1, RELIEF[set.flat] ?? 1),
    },
  };
}
