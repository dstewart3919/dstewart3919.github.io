// Shared constants and state. Units are kilometres. World space is Earth-centred (z = north pole).
// Everything is drawn relative to the camera (`eye`), so the planet stays precise at ground level.
import * as THREE from 'three';
import { R, clamp } from './num.js';
import * as Orb from '../worlds/orbits.js';
import * as Switch from './settings.js';

export { R, clamp };

export const ATMO_TOP = 100; // height of the atmosphere shell
export const SUN_DIST = 1.5e6; // from afar it is drawn at this easy distance (worlds.js: placeSun)
export const SUN_KM = 695700,
  AU = Orb.AU; // the sun's true radius, and how far off it is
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
  shake: 0,
  look: new V3(0, 0, -1),
  zoom: 1, // the telescope (scope.js): how many times closer everything looks
  groundAll: Switch.GROUND_ALL, // every ground material looked up everywhere, shown or not, as up to v84 (terrain.js)
  glareRound: Switch.GLARE_ROUND, // the glare near a star presses in from every side alike, as up to v80 (post.js)
  // the ship's handling up to v77: it turns at once, goes exactly where it points, and the camera is fixed behind it
  // (ship.js)
  flightOld: Switch.FLIGHT_OLD,
  paceOld: Switch.PACE_OLD, // resolution steps: the rule up to v73 (main.js, pace)
  // build the other worlds' shaders in the background at any time, as up to v73, instead of only while the picture is
  // at rest (main.js)
  primeAlways: Switch.PRIME_ALWAYS,
  sharp: Switch.SHARP, // sharper Earth: detailed maps streamed for the region below (sharp.js)
  fields: Switch.FIELDS, // the planets' magnetic fields and the radiation in them (spaceweather.js)
  // the sun seen through a dirty lens, as it was before v56 (post.js, uDirt). A knocked ship gets one for a while
  // either way
  dirty: Switch.LENS_DIRTY,
  big: Switch.SKY_BIG, // the sun, Moon and planets drawn larger than life in the sky, as they were before v46
};

export function llToDir(latDeg, lonDeg, out = new V3()) {
  const la = (latDeg * Math.PI) / 180,
    lo = (lonDeg * Math.PI) / 180;
  return out.set(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la));
}

/** the end of a vertex shader for something endlessly far (the sky): put exactly at the far wall. Drawn after the
    worlds, with the depth test on, only the pixels that nothing covers are worked out (v91; it used to be drawn first,
    under all) */
export const AT_FAR = 'gl_Position.z=gl_Position.w;';
export const SKY_ORDER = 90; // after everything solid; what shines or is see-through always comes later still

/** four numbers for a shader, all nothing. three.js starts its own at (0, 0, 0, 1), and where the last one is a switch
    (w > 0: there is something here) that meant 'on' from the first frame, for work nobody ever saw (v91) */
export const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);

/** put a changed piece into shader text. Finding nothing to change is a mistake, and says so */
export const swap = (text, what, put) => {
  const out = text.replace(what, put);
  if (out === text) throw new Error('shader patch found nothing: ' + what);
  return out;
};

export const lerp = (a, b, t) => a + (b - a) * t;

export const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

/** where the sun truly is (orbits.js): the date is today's, the time of day two in the afternoon in New York. clock.js
    moves it on */
export const SUN_AT = new V3();

{
  const e = Orb.around('earth', Orb.START, {});
  SUN_AT.set(-e.x, -e.y, -e.z).applyAxisAngle(new V3(0, 0, 1), -Orb.turn(Orb.START));
  sunDir.copy(SUN_AT).normalize();
  sunPos.copy(sunDir).multiplyScalar(SUN_DIST);
}

// three.js logarithmic depth, for hand-written shaders
export const LOG_PARS_V = '#include <common>\n#include <logdepthbuf_pars_vertex>\n';
export const LOG_V = '\n#include <logdepthbuf_vertex>\n';
export const LOG_PARS_F = '\n#include <logdepthbuf_pars_fragment>\n';
/** The same depth, but worked out in the vertices. A shader that writes its own depth makes the graphics chip shade
    everything, even what is hidden behind something nearer. Where triangles are small against their distance the
    difference is far below a pixel, so those are drawn with this instead: vertex shader with LOG_V swapped for FLAT_V,
    fragment shader without LOG_F */
export const FLAT_V = '\ngl_Position.z=(log2(max(1e-6,1.0+gl_Position.w))*flatFC-1.0)*gl_Position.w;\n',
  FLAT = { flatFC: { value: 1 } }; // flatFC: 2 / log2(far + 1), set once (main.js)

/** a copy of a material that goes on using the same uniforms: they are not copied first, only to be thrown away */
export const twin = m => {
  const u = m.uniforms;
  m.uniforms = {};
  const q = m.clone();
  q.uniforms = m.uniforms = u;
  return q;
};

export const flat = m => {
  const q = twin(m);
  q.uniforms = Object.assign(m.uniforms, { flatFC: FLAT.flatFC });
  if (!m.vertexShader.includes(LOG_V) || !m.fragmentShader.includes(LOG_F)) throw new Error('flat');
  q.vertexShader = 'uniform float flatFC;\n' + m.vertexShader.replace(LOG_V, FLAT_V);
  q.fragmentShader = m.fragmentShader.replace(LOG_F, '\n');
  return q;
};

export const LOG_F = '\n#include <logdepthbuf_fragment>\n';

export function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('could not load ' + url));
    im.src = url;
  });
}

/** a picture for the graphics chip, unpacked away from the page: handing over a large one then takes a few ms, not a
    third of a second */
export async function loadTex(url, flip = true) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('could not load ' + url);
    const im = await createImageBitmap(await r.blob(), {
      imageOrientation: flip ? 'flipY' : 'none',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
    const t = new THREE.Texture(im);
    t.flipY = false;
    t.needsUpdate = true;
    return t;
  } catch (e) {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.flipY = flip;
    return t;
  } // an older browser
}

export function imagePixels(im, w = im.naturalWidth, h = im.naturalHeight) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}

// small tiling value-noise volume, shared by clouds and other shaders
export function noiseVolume(N = 32) {
  const base = new Float32Array(N * N * N);
  for (let i = 0; i < base.length; i++) base[i] = Math.random();
  const at = (x, y, z) => base[((z & (N - 1)) * N + (y & (N - 1))) * N + (x & (N - 1))];
  const smooth = (x, y, z, s) => {
    // trilinear value noise at cell size s
    const fx = x / s,
      fy = y / s,
      fz = z / s,
      ix = Math.floor(fx),
      iy = Math.floor(fy),
      iz = Math.floor(fz);
    let tx = fx - ix,
      ty = fy - iy,
      tz = fz - iz;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    tz = tz * tz * (3 - 2 * tz);
    const m = N / s,
      w = v => (((v % m) + m) % m) * s;
    const c = (a, b, d) => at(w(ix + a), w(iy + b), w(iz + d));
    return lerp(
      lerp(lerp(c(0, 0, 0), c(1, 0, 0), tx), lerp(c(0, 1, 0), c(1, 1, 0), tx), ty),
      lerp(lerp(c(0, 0, 1), c(1, 0, 1), tx), lerp(c(0, 1, 1), c(1, 1, 1), tx), ty),
      tz,
    );
  };
  const out = new Uint8Array(N * N * N);
  for (let z = 0, i = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++, i++)
        out[i] = 255 * clamp(smooth(x, y, z, 8) * 0.55 + smooth(x, y, z, 4) * 0.3 + smooth(x, y, z, 2) * 0.15, 0, 1);
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// additive glow that leaves the picture's alpha alone: alpha carries how much light molten rock gives off (pom.js,
// post.js)
export const GLOW = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/** Beams and other hard light are drawn after the air and the clouds (post.js), or the haze would swallow them at the
    edge of the atmosphere. They sit on this layer, and look the ground's depth up themselves. */
// uSceneP: 1/width, 1/height, 1 while the late pass runs
export const LATE = { LAYER: 5, U: { tSceneD: { value: null }, uSceneP: { value: new THREE.Vector3() } } };
/** things that hang in space by the ship's world and must go with it when it moves and turns: each is called with
    (from, d, q), where the world's middle was, how far it went, and how it turned */
export const movers = [];
