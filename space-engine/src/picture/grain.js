/* The grain that hides the steps of a march: gas in deep space, the inside of a giant and of the sun, the dust in a
   wreck. (Not the Earth's clouds: in flight their grain shows as specks. Nor the sun's jets: no gain.) Each pixel
   starts its steps a little further on than its neighbours. Up to v123 that pattern stood still, so what it missed it
   missed in every frame. Now it is another one each frame, for 16 frames, made so that each of them is even over the
   picture and each pixel gets even values over time (spatiotemporal blue noise: tools/make_grain.py). tsr.js puts the
   frames together, so the same look takes fewer steps.
   It stands still where nothing puts the frames together (tsr = off), and with localStorage space-engine-grain =
   still, which also brings back the old number of steps. */
import * as THREE from 'three';
import { GRAIN_STILL, TSR_OFF } from '../engine/settings.js';

export const ON = !GRAIN_STILL && !TSR_OFF;
const N = 64,
  D = new Uint8Array(16 * N * N);

// until the real one is in: the usual formula, moved on from frame to frame
for (let f = 0; f < 16; f++)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      D[((f >> 2) * N + y) * 4 * N + (f & 3) * N + x] =
        (((52.9829189 * (((x + f * 5.588) * 0.06711056 + (y + f * 5.588) * 0.00583715) % 1)) % 1) * 256) | 0;

const t = new THREE.DataTexture(D, 4 * N, 4 * N, THREE.RedFormat, THREE.UnsignedByteType);
t.needsUpdate = true;

if (ON)
  fetch('assets/grain.bin')
    .then(r => (r.ok ? r.arrayBuffer() : null))
    .then(b => {
      if (!b || b.byteLength !== D.length) return;
      D.set(new Uint8Array(b));
      t.needsUpdate = true;
    })
    .catch(() => 0);

/** goes into the uniforms of every material that uses grain() */
export const U = { tGr: { value: t }, uGrF: { value: new THREE.Vector2() } };
/** how many steps a march needs: fewer once the grain moves */
export const steps = (n, k = 0.6) => (ON ? Math.round(n * k) : n);
let n = 0;

/** once a frame, before the world is drawn */
export const next = () => {
  n = (n + 1) & 15;
  U.uGrF.value.set((n & 3) * N, (n >> 2) * N);
};

export const GLSL = ON
  ? `uniform sampler2D tGr; uniform vec2 uGrF;
float grain(){ return texelFetch(tGr,(ivec2(gl_FragCoord.xy)&63)+ivec2(uGrF),0).r+0.002; }
`
  : `float grain(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); }
`;
