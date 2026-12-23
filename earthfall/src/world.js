// Shared constants and state. Units are kilometres. World space is Earth-centred (z = north pole).
// Everything is drawn relative to the camera (`eye`), so the planet stays precise at ground level.
import * as THREE from 'three';
import { R, clamp } from './num.js';
export { R, clamp };

export const ATMO_TOP = 100; // height of the atmosphere shell
export const SUN_DIST = 1.5e6; // closer and bigger than the real sun so it can be flown to
export const SUN_R = 6.2e4;
export { HEIGHT_EXAG } from './num.js'; // vertical exaggeration of terrain
export const HOME = { lat: 40.7812, lon: -73.9665 }; // Central Park, New York
export const MOBILE = matchMedia('(pointer:coarse)').matches || innerWidth < 720;

export const V3 = THREE.Vector3;
export const eye = new V3(); // camera position in world space
export const sunDir = new V3(); // unit vector from Earth to the sun
export const sunPos = new V3();

export const state = {
  mode: 'flight', // 'flight' | 'destroy'
  t: 0, // seconds since start
  integ: 1, // Earth's integrity 0..1
  phase: 'alive', // 'alive' | 'cracking' | 'gone'
  crack: 0, // 0..1 glowing cracks
  atmoK: 1, // atmosphere strength (fades when the planet is destroyed)
  shake: 0
};

export function llToDir(latDeg, lonDeg, out = new V3()) {
  const la = (latDeg * Math.PI) / 180, lo = (lonDeg * Math.PI) / 180;
  return out.set(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la));
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

// sun sits about 28 degrees above the home horizon, to the west: late-afternoon light
{
  const up = llToDir(HOME.lat, HOME.lon), north = new V3(0, 0, 1);
  const east = new V3().crossVectors(north, up).normalize();
  const el = (28 * Math.PI) / 180;
  sunDir.copy(up).multiplyScalar(Math.sin(el)).addScaledVector(east, -Math.cos(el) * 0.94)
    .addScaledVector(new V3().crossVectors(up, east), -Math.cos(el) * 0.34).normalize();
  sunPos.copy(sunDir).multiplyScalar(SUN_DIST);
}

// three.js logarithmic depth, for hand-written shaders
export const LOG_PARS_V = '#include <common>\n#include <logdepthbuf_pars_vertex>\n';
export const LOG_V = '\n#include <logdepthbuf_vertex>\n';
export const LOG_PARS_F = '\n#include <logdepthbuf_pars_fragment>\n';
export const LOG_F = '\n#include <logdepthbuf_fragment>\n';

export function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('could not load ' + url)); im.src = url; });
}
export function imagePixels(im, w = im.naturalWidth, h = im.naturalHeight) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}
// small tiling value-noise volume, shared by clouds and other shaders
export function noiseVolume(N = 32) {
  const base = new Float32Array(N * N * N);
  for (let i = 0; i < base.length; i++) base[i] = Math.random();
  const at = (x, y, z) => base[((z & (N - 1)) * N + (y & (N - 1))) * N + (x & (N - 1))];
  const smooth = (x, y, z, s) => { // trilinear value noise at cell size s
    const fx = x / s, fy = y / s, fz = z / s, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    let tx = fx - ix, ty = fy - iy, tz = fz - iz; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty); tz = tz * tz * (3 - 2 * tz);
    const m = N / s, w = v => ((v % m) + m) % m * s;
    const c = (a, b, d) => at(w(ix + a), w(iy + b), w(iz + d));
    return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), tx), lerp(c(0, 1, 0), c(1, 1, 0), tx), ty), lerp(lerp(c(0, 0, 1), c(1, 0, 1), tx), lerp(c(0, 1, 1), c(1, 1, 1), tx), ty), tz);
  };
  const out = new Uint8Array(N * N * N);
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++)
    out[i] = 255 * clamp(smooth(x, y, z, 8) * 0.55 + smooth(x, y, z, 4) * 0.3 + smooth(x, y, z, 2) * 0.15, 0, 1);
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
// additive glow that leaves the picture's alpha alone: alpha carries how much light molten rock gives off (pom.js, post.js)
export const GLOW = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** Beams and other hard light are drawn after the air and the clouds (post.js), or the haze would swallow them at the edge of the atmosphere.
    They sit on this layer, and look the ground's depth up themselves. */
export const LATE = { LAYER: 5, U: { tSceneD: { value: null }, uSceneP: { value: new THREE.Vector3() } } }; // uSceneP: 1/width, 1/height, 1 while the late pass runs
