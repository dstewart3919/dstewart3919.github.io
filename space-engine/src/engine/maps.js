/* Getting a world's maps ready without holding up the picture.
     heights   the height map is read in a worker (maps.worker.js), or here where that cannot be done
     feed      a colour map is handed to the graphics chip in strips, one a frame, instead of all at once. The strips
               are cut out of the unpacked picture away from the page */
import { Budget } from './budget.js';
import * as THREE from 'three';
import { loadImage, imagePixels, loadTex } from './world.js';

export const nextFrame = () =>
  new Promise(f => {
    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        f();
      }
    };
    requestAnimationFrame(go);
    setTimeout(go, 60);
  }); // a hidden page has no frames

async function here(url) {
  const im = await loadImage(url),
    w = im.naturalWidth,
    h = im.naturalHeight,
    px = imagePixels(im),
    E = new Uint16Array(w * h);
  for (let i = 0; i < E.length; i++) E[i] = px[i * 4] * 256 + px[i * 4 + 1];
  return { E, w, h };
}

export const info = { worker: 0, page: 0, strips: 0, whole: 0 }; // how the maps came in, for tests

export function heights(url) {
  return new Promise((ok, no) => {
    let W = null,
      over = false;
    const back = () => {
      if (over) return;
      over = true;
      if (W) W.terminate();
      info.page++;
      here(url).then(ok, no);
    };
    try {
      if (typeof OffscreenCanvas === 'undefined') {
        back();
        return;
      }
      W = new Worker(new URL('./maps.worker.js', import.meta.url), { type: 'module' });
      W.onerror = back;
      W.onmessage = e => {
        if (over) return;
        if (e.data.failed) {
          back();
          return;
        }
        over = true;
        W.terminate();
        info.worker++;
        ok(e.data);
      };
      W.postMessage({ url: new URL(url, document.baseURI).href });
      setTimeout(back, 20000);
    } catch (e) {
      back();
    }
  });
}

/** t: a texture from loadTex (world.js). Afterwards it is on the chip and three.js only binds it */
export async function feed(r, t, STRIP = 256) {
  const mips = t.generateMipmaps;
  const im = t.image,
    gl = r.getContext();
  if (!(typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || r.properties.get(t).__webglInit) {
    info.whole++;
    return t;
  }
  const W = im.width,
    H = im.height,
    levels = mips ? Math.floor(Math.log2(Math.max(W, H))) + 1 : 1;
  let id = null;
  const bind = () => {
    r.state.activeTexture(gl.TEXTURE0);
    r.state.bindTexture(gl.TEXTURE_2D, id);
  };
  try {
    const cut = [];
    id = gl.createTexture();
    bind();
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, W, H);
    const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
    P(gl.TEXTURE_WRAP_S, t.wrapS === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    P(gl.TEXTURE_WRAP_T, t.wrapT === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    P(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    P(gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an && t.anisotropy > 1)
      gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(t.anisotropy, r.capabilities.getMaxAnisotropy()));
    for (let y = 0; y < H; y += STRIP)
      cut.push(createImageBitmap(im, 0, y, W, Math.min(STRIP, H - y), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    for (let i = 0; i < cut.length; i++) {
      const s = await cut[i];
      await nextFrame();
      await Budget.turn('strip');
      bind();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * STRIP, gl.RGBA, gl.UNSIGNED_BYTE, s);
      s.close();
    }
    await nextFrame();
    if (mips) await Budget.turn('mips');
    bind();
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    Object.assign(r.properties.get(t), { __webglTexture: id, __webglInit: true, __version: t.version });
    info.strips++;
    await nextFrame();
  } catch (e) {
    if (id) gl.deleteTexture(id);
    r.state.reset();
    info.whole++;
  } // handed over whole when it is first drawn, as before
  return t;
}

export const Chip = { r: null }; // the renderer (main.js)

/** a picture that is wanted some time later: { value } for a shader, an empty one until the real one is on the chip.
    It goes over in strips, so that it can come in the middle of a flight (v115) */
export function later(url, flip = false, look = () => {}) {
  const u = { value: new THREE.Texture() };
  loadTex(url, flip)
    .then(t => (look(t), Chip.r ? feed(Chip.r, t) : t))
    .then(t => (u.value = t))
    .catch(e => console.warn('picture', url, e));
  return u;
}
