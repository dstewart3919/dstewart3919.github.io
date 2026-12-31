/* One stack of 512 x 512 pictures for everything the ground is made of. A phone lets a shader use 16 pictures at once,
   and the ground needs nearly all of them; a stack counts as one, however many layers it has. In order:
     the game's own six and the Material Manager's   assets/ground.webp, matkit2.webp  before the start
     woods, bush and fields from above               assets/cover.webp                 before the start
     more of the Material Manager's                  assets/matkit3.webp               just after it
     dug earth, the Terrain Destruction System's     assets/dirt.webp                  just after it (DIRT)
     broken rock and lava, rock-smasher's            assets/rock.webp                  just after it (ROCK_AT)
   Nothing but the graphics card keeps a copy. */
import * as THREE from 'three';
import { KIT, FIRST_FILE } from '../engine/matkit_data.js';
import { DUG } from './dirt_data.js';
import { loadImage, imagePixels } from '../engine/world.js';
import { nextFrame } from '../engine/maps.js';

const ROCKS = 8,
  S = 512,
  ONE = S * S * 4;

export const COVER = 6 + Object.keys(KIT).length, // where each group starts
  DIRT = COVER + 4,
  ROCK_AT = DIRT + Object.keys(DUG).length,
  DEPTH = ROCK_AT + ROCKS;

/** where a kind of dug earth lies in the stack, and its average colour */
export const dug = name => ({ layer: DIRT + Object.keys(DUG).indexOf(name), mean: DUG[name] });

export const Atlas = { value: null }; // the uniform every shader shares

{
  // a tiny stand-in until the pictures are in
  const t = new THREE.DataArrayTexture(new Uint8Array(DEPTH * 4).fill(90), 1, 1, DEPTH);
  t.needsUpdate = true;
  Atlas.value = t;
}

/* three.js sends single layers if they are named (layerUpdates) and cuts each out of the picture's data. The data here
   is only the group that has just come in, so its layers are counted from where that group starts */
const window_ = (px, first) => ({ BYTES_PER_ELEMENT: 1, subarray: (a, b) => px.subarray(a - first * ONE, b - first * ONE) });

function send(t, px, first) {
  t.image.data = window_(px, first);
  for (let i = 0; i < px.length / ONE; i++) t.addLayerUpdate(first + i);
  t.needsUpdate = true;
}

/** px: the pixels of the groups the start needs */
export function begin(px) {
  const t = new THREE.DataArrayTexture(null, S, S, DEPTH);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.onUpdate = () => (t.image.data = null); // it is on the card now
  send(t, px, 0);
  Atlas.value = t;
}

/** another group, before the start is over */
export function also(px, first, renderer) {
  renderer.initTexture(Atlas.value); // the one before it has to be on the card first
  send(Atlas.value, px, first);
}

let coming = null;

/** what nobody can see before the first hit. Called when the start is over */
export const rest = renderer =>
  (coming ||= (async () => {
    for (const [url, first] of [
      ['assets/matkit3.webp', 6 + FIRST_FILE],
      ['assets/dirt.webp', DIRT],
      ['assets/rock.webp', ROCK_AT],
    ]) {
      const px = imagePixels(await loadImage(url));
      await nextFrame();
      send(Atlas.value, new Uint8Array(px.buffer), first);
      renderer.initTexture(Atlas.value);
      await nextFrame();
    }
  })());
