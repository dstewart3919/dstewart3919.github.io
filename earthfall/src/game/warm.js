/* Building shaders before they are needed, so that nothing stalls when it first appears. */
import * as THREE from 'three';
import { LATE, state } from '../engine/world.js';
import { JUPITER, MARS, VENUS, SATURN, MERCURY } from '../worlds/worlds.js';
import * as Shadow from '../engine/shadow.js';
import * as Sun from '../sun/sun.js';
import { Post } from '../picture/post.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Rift from '../jump/rift.js';
import * as Trails from '../air/trails.js';
import * as Wash from '../ship/wash.js';
import * as Ice from '../worlds/ringrocks.js';
import * as Storms from '../air/storms.js';
import * as Star from '../sun/star.js';
import * as Galaxy from '../map/galaxy.js';
import { renderer, here, camera, world } from './stage.js';

/* Shaders for everything that comes later (lava, waves, blasts, the pieces of a broken world) are built in the first
   seconds of play: on the driver's own threads where the browser can, then drawn once at 8 x 8 pixels, one thing a
   frame, so none of them stalls the picture later. */
/** build the shaders of everything in a group, seen or not, without drawing any of it. Things on the late layer are
    drawn without lights, and the number of lights is part of a shader */
async function buildAll(groups, rt, cam) {
  const lit = new THREE.Scene(),
    late = new THREE.Scene(),
    any = new THREE.PerspectiveCamera().copy(cam),
    had = new Set();
  any.layers.enableAll();
  lit.add(new THREE.DirectionalLight());
  for (const g of groups)
    g.traverse(o => {
      if (!o.material || !o.geometry || o.isInstancedMesh || o.isSprite) return;
      for (const m of [].concat(o.material)) {
        if (had.has(m)) continue;
        had.add(m);
        (o.layers.isEnabled(LATE.LAYER) && !o.layers.isEnabled(0) ? late : lit).add(
          o.isPoints ? new THREE.Points(o.geometry, m) : new THREE.Mesh(o.geometry, m),
        );
      }
    });
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  const b = Promise.all([renderer.compileAsync(lit, any), renderer.compileAsync(late, any)]);
  renderer.setRenderTarget(was);
  try {
    await b;
  } catch (e) {
    /* built when first needed */
  }
}

/* When shaders may be built. Building one can hold the picture for a moment, and that only shows when the picture is
   moving. So (v74):
   - worlds built ahead of need (primeAll, the Moon's weapons) are built only while the picture is at rest: landed with
     the engines off, or looking on with nothing going off, and no touch for two seconds. Take off and it stops after
     the piece in hand; land or pause and it goes on;
   - a world you are jumping to has everything built while the jump is being plotted, before the tunnel, not after you
     arrive;
   - never in the tunnel. state.primeAlways puts the first rule back as it was (any time outside a jump). */
let lastInput = 0;

for (const k of ['pointerdown', 'pointerup', 'keydown', 'wheel'])
  addEventListener(
    k,
    () => {
      lastInput = performance.now();
    },
    { capture: true, passive: true },
  );

addEventListener(
  'pointermove',
  e => {
    if (e.buttons || e.pointerType === 'touch') lastInput = performance.now();
  },
  { capture: true, passive: true },
);

const still = () =>
  performance.now() - lastInput > 2000 &&
  !Galaxy.Map.on &&
  (state.mode === 'flight'
    ? Ship.landed && !Ship.auto
    : (() => {
        const h = here();
        return !h.awake || (h.state.phase === 'alive' && !h.end.busy && state.shake < 0.02);
      })());

const calm = w =>
  !Jump.on &&
  !document.hidden &&
  (Jump.wait ? Jump.wait === w : state.primeAlways || still() || (!!w && (w === Ship.at || w === Ship.goal())));

const pause = async w => {
  while (!calm(w)) await new Promise(f => setTimeout(f, 200));
};

export async function warmUp(w, all, early = false) {
  if (w.warmed) {
    await w.warmed;
    await pause(w);
    w.Lava.warm(renderer);
    await new Promise(f => setTimeout(f, 30));
    await pause(w);
    w.Sea.warm(renderer);
    w.kitted = true;
    return;
  }
  let done;
  w.warmed = new Promise(f => (done = f));
  try {
    await warmParts(w, all, early);
  } finally {
    done();
    if (!early) w.kitted = true;
  }
} // early: only the shaders. kitted: nothing is left to build for it

async function warmParts(w, all, early) {
  const nap = async () => {
      await new Promise(f => setTimeout(f, 30));
      if (!all) await pause(w);
    },
    rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  rt.depthTexture = new THREE.DepthTexture(8, 8);
  rt.depthTexture.type = THREE.UnsignedIntType; // the same formats as the real picture, or the driver would build it all again
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, camera.far);
  cam.position.z = 5;
  cam.updateMatrixWorld();
  if (!all) await pause(w); // a world you are jumping to: now, while the jump is plotted. One built ahead of need: at the next quiet moment
  {
    const sc = new THREE.Scene(),
      kit = w.end.warmKit();
    sc.add(kit, new THREE.DirectionalLight());
    await nap();
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    const built = renderer.compileAsync(sc, cam);
    renderer.setRenderTarget(was);
    try {
      await built;
    } catch (e) {
      /* it will be built when it is first needed, as before */
    }
    for (const o of kit.children) o.visible = false;
    for (const o of [...kit.children]) {
      o.visible = true;
      const t = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(sc, cam);
      renderer.setRenderTarget(t);
      o.visible = false;
      await nap();
    }
    await buildAll(all ? [w.end.group, world] : [w.end.group], rt, cam);
    await nap();
    kit.children[0].visible = true;
    Shadow.warm(renderer, sc);
    w.end.warmDone();
    await nap();
    if (!early) {
      w.Lava.warm(renderer);
      await nap();
      w.Sea.warm(renderer);
      await nap();
    }
  }
  if (w.rings || w.name === 'mars' || w.name === 'venus') {
    const sc = new THREE.Scene();
    sc.add(new THREE.DirectionalLight());
    const g = w.rings ? Ice.warm() : Storms.group;
    g.traverse(o => {
      if (o.isMesh) {
        const q = new THREE.Mesh(o.geometry, o.material);
        q.frustumCulled = false;
        sc.add(q);
      }
    });
    const t = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    const b = renderer.compileAsync(sc, cam);
    renderer.setRenderTarget(t);
    try {
      await b;
    } catch (e) {
      /* later */
    }
  }
  if (all) {
    const sc = new THREE.Scene();
    sc.add(new THREE.DirectionalLight());
    for (const m of [Trails.mesh, Wash.mesh]) {
      const q = new THREE.Mesh(m.geometry, m.material);
      q.frustumCulled = false;
      sc.add(q);
    }
    const t = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(sc, cam);
    renderer.setRenderTarget(t);
    await nap();
    const k = new THREE.Scene(),
      all_ = new THREE.PerspectiveCamera().copy(cam);
    all_.layers.enableAll();
    const sunny = new THREE.Scene();
    sunny.add(new THREE.DirectionalLight()); // the late layer is drawn without lights, and the number of lights is part of a shader
    const kit = [...Star.kit(), ...Rift.kit()].map(m => {
      const q = new THREE.Mesh(m.geometry, m.material);
      q.frustumCulled = false;
      (m.layers.isEnabled(LATE.LAYER) ? k : sunny).add(q);
      return q;
    });
    renderer.setRenderTarget(rt);
    const b = Promise.all([renderer.compileAsync(k, all_), renderer.compileAsync(sunny, all_)]);
    renderer.setRenderTarget(t);
    try {
      await b;
    } catch (e) {
      /* later */
    }
    for (const q of kit) q.visible = false;
    for (const q of kit) {
      q.visible = true;
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(q.parent, all_);
      renderer.setRenderTarget(was);
      q.visible = false;
      await nap();
    }
    const was = renderer.getRenderTarget();
    Post.warm(rt);
    Sun.bake(renderer, true);
    renderer.setRenderTarget(was);
    await nap();
  }
  if (all) await Ship.warm(renderer, cam, rt);
  rt.dispose();
}

/** the same for a world made later: nothing it can do should stall the picture the first time. Not awaited in the
    middle of a jump */
/** the ground's own shaders, off to one side of everything else that is being built: what a jump waits for */
export async function fitOut(w, early = false) {
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  rt.depthTexture = new THREE.DepthTexture(8, 8);
  rt.depthTexture.type = THREE.UnsignedIntType;
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, camera.far);
  cam.position.z = 5;
  cam.updateMatrixWorld();
  const sc = new THREE.Scene(),
    g = new THREE.PlaneGeometry(1, 1),
    L = [...(w.ground.slim || []), w.ground.material, w.ground.quick].map(m => {
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      sc.add(o);
      return o;
    });
  sc.add(new THREE.DirectionalLight());
  const on = () => {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    return () => renderer.setRenderTarget(was);
  };
  if (early) await pause(w);
  let back = on();
  const b = renderer.compileAsync(sc, cam);
  back();
  try {
    await b;
  } catch (e) {
    /* built when first needed */
  }
  for (const o of L) {
    if (early) await pause(w);
    for (const q of L) q.visible = q === o;
    back = on();
    renderer.render(sc, cam);
    back();
    await new Promise(f => setTimeout(f, 40));
  } // drawn once, eight pixels wide, so the maps and the program are truly there
  rt.dispose();
  g.dispose();
  if (!early) w.fit = true;
}

let warming = Promise.resolve();

export const warmWorld = w => {
  fitOut(w).catch(() => {
    w.fit = true;
  });
  Promise.resolve(window.__ef && window.__ef.warm)
    .then(() => warmUp(w, false))
    .catch(e => {
      w.kitted = true;
      console.warn('warm-up', e);
    }); // not queued behind worlds being built ahead of need: those may be waiting for a quiet moment
  return Promise.resolve();
};

/* Worlds of one kind share their shaders. One of each kind has them built in the background while you play, in quiet
   moments and one at a time, so that setting off for any of them later does not stall the picture */
export const quiet = () =>
  new Promise(f => {
    const look = () => (calm(null) && !Galaxy.Map.on ? f() : setTimeout(look, state.primeAlways ? 4000 : 500));
    setTimeout(look, state.primeAlways ? 2500 : 300);
  });

export async function primeAll() {
  for (const w of [JUPITER, MARS, VENUS, SATURN, MERCURY]) {
    await quiet();
    if (w.coming || !w.prime()) continue;
    warming = warming
      .then(() => fitOut(w, true))
      .then(() => warmUp(w, false, true))
      .catch(e => console.warn('early warm-up', e));
    await warming;
  }
}
