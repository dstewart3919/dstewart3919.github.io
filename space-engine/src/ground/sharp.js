// Sharper Earth: NASA's Blue Marble at up to 1.2 km a pixel, streamed for the region under the camera only, over the
// built-in map
// (about 10 km a pixel). The tiles are ordinary web-map tiles (z/x/y, Mercator) from a public package on a CDN;
// nothing is added
// to the download. They are laid into one square texture, the window, that follows the camera and changes level with
// height.
// Where a tile has not arrived, or with no network at all, the built-in map shows as before. state.sharp turns it off.
import { Budget } from '../engine/budget.js';
import * as THREE from 'three';
import { MOBILE, clamp } from '../engine/world.js';

const URL = 'https://cdn.jsdelivr.net/npm/@freetiler/nasa-bluemarble@1.0.17/tiles/';

const N = MOBILE ? 8 : 12,
  PX = 256,
  SIZE = N * PX,
  KEEP = MOBILE ? 110 : 220,
  PUTS = MOBILE ? 3 : 6; // tiles a side; decoded tiles kept; tiles laid in per frame

const _c = new THREE.Color();

export function makeSharp(renderer, U) {
  // The window lives on the graphics card only (two of them, used in turn). Moving it slides what is already there
  // across in one draw and
  // clears the rest there: nothing is cleared in memory and sent again (that was 16 to 36 MB each move, and a stall),
  // and tiles are laid in
  // a few a frame instead of all at once.
  const mk = () =>
    new THREE.WebGLRenderTarget(SIZE, SIZE, {
      depthBuffer: false,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
  let rt = mk(),
    spare = mk();
  const slide = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { t: { value: null }, o: { value: new THREE.Vector2() } },
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        toneMapped: false,
        vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
        fragmentShader:
          'uniform sampler2D t; uniform vec2 o; varying vec2 v; void main(){ vec2 q=v+o; gl_FragColor=(q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0)?vec4(0.0):texture2D(t,q); }',
      }),
    ),
    stage = new THREE.Scene(),
    eye = new THREE.Camera();
  slide.frustumCulled = false;
  stage.add(slide);
  /** into the spare window: the old one moved by (dx, dy) tiles, or nothing at all (wipe). Then the two change places */
  const turn = (dx, dy, wipeAll) => {
    const was = renderer.getRenderTarget(),
      a = renderer.getClearAlpha();
    renderer.getClearColor(_c);
    renderer.setRenderTarget(spare);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    if (!wipeAll) {
      slide.material.uniforms.t.value = rt.texture;
      slide.material.uniforms.o.value.set(dx / N, dy / N);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(stage, eye);
      renderer.autoClear = auto;
    }
    renderer.setClearColor(_c, a);
    renderer.setRenderTarget(was);
    const t = rt;
    rt = spare;
    spare = t;
    U.tSharp.value = rt.texture;
  };
  turn(0, 0, true);
  turn(0, 0, false); /* both made, and the little slide shader built, before anything is flying */
  const cache = new Map(),
    asked = new Set(),
    have = new Set(),
    info = { got: 0, failed: 0, z: 0, moved: 0, slid: 0, laid: 0 };
  let z = -1,
    x0 = 0,
    y0 = 0,
    busy = 0,
    dead = 0,
    shown = 0,
    live = false;
  const queue = [];
  let todo = [];
  const put = (t, x, y) => {
    const i = (((x - x0) % (1 << z)) + (1 << z)) % (1 << z),
      j = y - y0;
    if (i >= N || j < 0 || j >= N) return;
    // straight to the graphics card. three.js's own copyTextureToTexture asks it five questions first, and each answer
    // waits until everything drawn so far is done
    const gl = renderer.getContext();
    if (!renderer.properties.get(rt.texture).__webglTexture) renderer.initRenderTarget(rt);
    renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(rt.texture).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, i * PX, j * PX, gl.RGBA, gl.UNSIGNED_BYTE, t.image);
    renderer.state.unbindTexture();
    have.add(z + '/' + x + '/' + y);
    U.uShC.value.laid = ++info.laid; // the painted land takes note (landcache.js)
  };
  function pump() {
    while (busy < 6 && queue.length) {
      const q = queue.shift(),
        key = q.z + '/' + q.x + '/' + q.y;
      if (q.z !== z) {
        asked.delete(key);
        continue;
      }
      busy++;
      fetch(URL + key + '.jpeg')
        .then(r => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then(b => createImageBitmap(b))
        .then(bm => {
          const t = new THREE.Texture(bm);
          t.flipY = false;
          t.generateMipmaps = false;
          t.minFilter = t.magFilter = THREE.LinearFilter;
          t.needsUpdate = true;
          cache.set(key, t);
          info.got++;
          if (cache.size > KEEP) {
            const old = cache.keys().next().value,
              o = cache.get(old);
            todo = todo.filter(q => q.t !== o);
            if (o.image && o.image.close) o.image.close();
            o.dispose();
            cache.delete(old);
            asked.delete(old);
          }
          if (q.z === z) todo.push({ t, z: q.z, x: q.x, y: q.y });
        })
        .catch(() => {
          info.failed++;
          asked.delete(key);
          if (++dead > 12) dead = 1e9; /* no network: stop asking */
        })
        .finally(() => {
          busy--;
          pump();
        });
    }
  }
  return {
    info,
    get tex() {
      return rt.texture;
    },
    /** dir: unit vector from the Earth's middle to the camera, in the Earth's own frame. alt: km above the ground. on:
        draw it? */
    update(dir, alt, on) {
      /* the level changes a little later on the way up than on the way down, so that holding a height near a step does
         not swap windows over and over */
      const want =
        on && dead < 1e8 && alt < (live ? 9900 : 9000)
          ? alt < (live && z === 7 ? 990 : 900)
            ? 7
            : alt < (live && z >= 6 ? 2860 : 2600)
              ? 6
              : 5
          : -1;
      shown += ((want < 0 ? 0 : 1) - shown) * 0.08;
      U.uShC.value.w = shown < 0.003 ? 0 : shown;
      if (want < 0) {
        live = false;
        return;
      }
      const n = 1 << want,
        la = clamp(Math.asin(clamp(dir.z, -1, 1)), -1.46, 1.46),
        mx = Math.atan2(dir.y, dir.x) / (2 * Math.PI) + 0.5,
        my = 0.5 - Math.log(Math.tan(Math.PI / 4 + la / 2)) / (2 * Math.PI);
      const tx = Math.floor(mx * n - N / 2 + 0.5),
        ty = clamp(Math.floor(my * n - N / 2 + 0.5), 0, Math.max(0, n - N)),
        dx = ((tx - x0 + n * 1.5) % n) - n / 2,
        dy = ty - y0;
      if (want !== z || Math.abs(dx) > N / 4 || Math.abs(dy) > N / 4) {
        // a new window: slide across what is already here (same level) or start clean, lay in what is kept, ask for the rest
        // from the middle out
        const same = want === z && Math.abs(dx) < N && Math.abs(dy) < N;
        turn(dx, dy, !same);
        if (same) info.slid++;
        else have.clear();
        z = want;
        x0 = ((tx % n) + n) % n;
        y0 = ty;
        info.z = z;
        info.moved++;
        queue.length = 0;
        todo = [];
        const need = [],
          lay = [];
        for (let j = 0; j < N; j++)
          for (let i = 0; i < N; i++) {
            const x = (x0 + i) % n,
              y = y0 + j;
            if (y >= n) continue;
            const key = z + '/' + x + '/' + y,
              t = cache.get(key),
              d = (i - N / 2 + 0.5) ** 2 + (j - N / 2 + 0.5) ** 2;
            if (have.has(key)) continue;
            if (t) lay.push({ t, z, x, y, d });
            else if (!asked.has(key)) {
              asked.add(key);
              need.push({ z, x, y, d });
            }
          }
        if (same)
          for (const key of [...have]) {
            const [, x, y] = key.split('/').map(Number),
              i = (((x - x0) % n) + n) % n,
              j = y - y0;
            if (i >= N || j < 0 || j >= N) have.delete(key);
          } /* slid off the edge */
        lay.sort((a, b) => a.d - b.d);
        todo = lay;
        need.sort((a, b) => a.d - b.d).forEach(q => queue.push(q));
        pump();
      }
      live = true;
      for (let k = 0; k < PUTS && todo.length && Budget.take('tile'); k++) {
        const q = todo.shift();
        if (q.z === z) put(q.t, q.x, q.y);
        else k--;
      }
      U.uShC.value.set(x0 / n, y0 / n, N / n, U.uShC.value.w);
    },
  };
}
