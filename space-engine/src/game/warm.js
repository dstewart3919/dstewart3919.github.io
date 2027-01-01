/* Building shaders before they are needed, so that nothing stalls when it first appears. */
import { Budget } from '../engine/budget.js';
import * as Guns from '../ship/blaster.js';
import { practice as digFirst } from '../ground/fields.js';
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
import { renderer, here, camera, world, MANUAL } from './stage.js';
import { nextFrame } from '../engine/maps.js';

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
  await gently(lit, rt, any);
  await gently(late, rt, any);
}

const met = new WeakSet();

/** learn each new shader's inputs now, a few at a time. The graphics library asks for them at the first use otherwise,
    and every such question waits for all the drawing in the queue before it (v106) */
async function meet() {
  let t = performance.now();
  for (const p of [...renderer.info.programs]) {
    if (met.has(p)) continue;
    met.add(p);
    p.getUniforms();
    p.getAttributes();
    if (performance.now() - t > 10) {
      await nextFrame();
      t = performance.now();
    }
  }
}

/** let the picture run between two pieces of work, for longer after a heavy one (v106) */
export async function breathe() {
  const t = performance.now();
  await nextFrame();
  const took = performance.now() - t;
  if (took > 50) await new Promise(f => setTimeout(f, Math.min(120, took)));
}

/** build the shaders of a scene one after another. All at once, as up to v105, the graphics chip's own queue is full
    for seconds on a phone and the picture stands still, however patient the page is */
/* the pieces of a broken world wear the ground's whole shader: the first drawing of one holds the picture for up to a
   second. They are left for a moment when nothing moves (v106) */
const huge = o => !MANUAL && o.material && (o.material.fragmentShader || '').length > 60000;

async function atRest(list, sc, w) {
  const rt = new THREE.WebGLRenderTarget(8, 8, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType),
    }),
    cam = new THREE.PerspectiveCamera(50, 1, 0.01, camera.far);
  cam.position.z = 5;
  cam.updateMatrixWorld();
  for (const o of list) {
    while (!still() || w.state.phase !== 'alive') await new Promise(f => setTimeout(f, 250));
    const one = new THREE.Group();
    one.add(new THREE.Mesh(o.geometry, o.material));
    renderer.setRenderTarget(rt);
    const b = renderer.compileAsync(one, cam, sc);
    renderer.setRenderTarget(null);
    await b.catch(() => {});
    await meet();
    while (!still()) await new Promise(f => setTimeout(f, 250));
    one.children[0].frustumCulled = false;
    sc.add(one);
    renderer.setRenderTarget(rt);
    renderer.render(sc, cam);
    renderer.setRenderTarget(null);
    sc.remove(one);
    await breathe();
  }
  rt.dispose();
}

async function gently(sc, rt, cam, lights = sc, skip = []) {
  for (const o of [...sc.children]) {
    if (o.isLight || skip.includes(o)) continue;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    let b;
    try {
      b = renderer.compileAsync(o, cam, lights);
    } finally {
      renderer.setRenderTarget(was);
    }
    try {
      await b;
    } catch (e) {
      /* built when first needed */
    }
    await meet();
    await nextFrame();
  }
}

/** before the first picture: build all it needs together, behind the loading screen, where the browser does it on
    threads of its own. A first picture that has to wait for its shaders freezes the page */
export async function firstLook(scenes, w, dressed = true) {
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }),
    cam = new THREE.PerspectiveCamera().copy(camera),
    quad = new THREE.PlaneGeometry(2, 2),
    had = new Set(),
    sets = scenes.map(s => [s, new THREE.Scene()]), // each with the lamps it really has: their number is part of a shader
    late = new THREE.Scene(),
    put = (sc, o, m) => {
      if (had.has(m)) return;
      had.add(m);
      sc.add(o.isPoints ? new THREE.Points(o.geometry, m) : new THREE.Mesh(o.geometry || quad, m));
    };
  cam.layers.enableAll();
  for (const [s, mine] of sets)
    s.traverseVisible(o => {
      if (!o.material || !o.geometry || o.isInstancedMesh || o.isSprite || o.isLine) return;
      for (const m of [].concat(o.material)) put(o.layers.isEnabled(LATE.LAYER) && !o.layers.isEnabled(0) ? late : mine, o, m);
    });
  for (const m of [
    ...(w.ground.slim || []),
    ...(w.ground.paint ? [w.ground.paint] : []),
    w.ground.quick,
    w.ground.material,
    ...(w.Surf ? [w.Surf.material] : []),
    ...(w.River ? [w.River.material] : []),
    ...(w.Volcano ? [w.Volcano.material] : []),
  ])
    put(sets[0][1], {}, m);
  if (Post.uA) for (const m of Post.first()) put(late, {}, m);
  renderer.setRenderTarget(rt);
  const b = Promise.all([...sets.map(([s, mine]) => renderer.compileAsync(mine, cam, s)), renderer.compileAsync(late, cam)]);
  renderer.setRenderTarget(null);
  try {
    await Promise.race([b, new Promise(f => setTimeout(f, 12000))]);
  } catch (e) {
    /* built when first needed */
  }
  await meet();
  if (!dressed) return rt.dispose();
  // and its pictures: one at a time, not all in the middle of the first drawing
  const maps = new Set(),
    see = v => v && v.isTexture && !v.isRenderTargetTexture && v.version > 0 && maps.add(v);
  for (const m of had) {
    for (const k in m) see(m[k]);
    for (const k in m.uniforms) [].concat(m.uniforms[k].value).forEach(see);
  }
  for (const t of maps) {
    renderer.initTexture(t);
    await nextFrame();
  }
  rt.dispose();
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

const still = (ms = 2000) =>
  performance.now() - lastInput > ms &&
  !Galaxy.Map.on &&
  (state.mode === 'flight'
    ? !Ship.auto && (Ship.landed || (Ship.speed < 0.005 && !(Ship.throttle > 0.01)))
    : (() => {
        const h = here();
        return !h.awake || (h.state.phase === 'alive' && !h.end.busy && state.shake < 0.02);
      })());

/** so far up that the picture hardly moves */
const high = () => state.mode === 'flight' && Ship.alt > 150;

/* v115: low over a world and under way nothing is built any more, for that world neither. Its 116 shaders came one by
   one in the first minutes of flight, each holding the picture for a moment: a jolt every second or so, which nobody
   saw who was standing still. What flying itself and the ship's own guns need comes first, right after the start; the
   rest when you stand, hover, look on from strike view, are high up, or while a jump is plotted */
const calm = w =>
  !window.__efHold &&
  !Jump.on &&
  !document.hidden &&
  (Jump.wait
    ? Jump.wait === w || !!(w && w.first)
    : state.primeAlways ||
      still(w && w.first ? 600 : 2000) ||
      (!!w && ((w === Ship.at && (high() || TESTS())) || (w !== Ship.at && w === Ship.goal()))));

const TESTS = () => MANUAL && !window.__efPace; // tests step by themselves and wait for all of it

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

/** what flying needs, with nothing shot at yet: engines, dust, the sound barrier, re-entry, the sea beside the ship,
    the passes of the picture; and what the ship's own guns throw up. First of all, straight after the start */
async function forFlight(w, rt, cam, nap) {
  {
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
  }
  await Ship.warm(renderer, cam, rt);
  await nap();
  {
    const was = renderer.getRenderTarget();
    Post.warm(rt);
    Sun.bake(renderer, true);
    renderer.setRenderTarget(was);
    await nap();
  }
  {
    const g = new THREE.Group(),
      again = [];
    for (const m of [...w.end.small(), ...Guns.meshes, ...w.end.group.children.filter(o => o.name === 'skyglow')]) {
      const o = m.isPoints ? new THREE.Points(m.geometry, m.material) : new THREE.Mesh(m.geometry, m.material);
      o.layers.mask = m.layers.mask;
      g.add(o);
      again.push(o);
    }
    await buildAll([g], rt, cam);
    const sc = new THREE.Scene(),
      all = new THREE.PerspectiveCamera().copy(cam);
    all.layers.enableAll();
    for (const o of again) {
      o.frustumCulled = false;
      const late = o.layers.isEnabled(LATE.LAYER) && !o.layers.isEnabled(0);
      const lamp = new THREE.DirectionalLight();
      sc.add(o);
      if (!late) sc.add(lamp);
      const t = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(sc, all);
      renderer.setRenderTarget(t);
      sc.remove(o, lamp);
      await nap();
    }
    w.Lava.warm(renderer);
    await nap();
  }
  await digFirst(nap);
  if (w.Surf) {
    // its film is made by the worker
    for (let i = 0; i < 60 && !w.Surf.material.uniforms.tWa.value; i++) await new Promise(f => setTimeout(f, 100));
    w.Surf.warm(renderer);
    await nap();
  }
}

async function warmParts(w, all, early) {
  let urgent = all; // what flying needs: done without waiting for a quiet moment
  const nap = async () => {
      await breathe();
      if (!urgent) await pause(w);
      if (!still(600)) await Budget.turn('shader');
    },
    rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  rt.depthTexture = new THREE.DepthTexture(8, 8);
  rt.depthTexture.type = THREE.UnsignedIntType; // the same formats as the real picture, or the driver would build it all again
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, camera.far);
  cam.position.z = 5;
  cam.updateMatrixWorld();
  if (all) {
    await forFlight(w, rt, cam, nap);
    urgent = false;
    await pause(w);
  }
  if (!all) await pause(w); // a world you are jumping to: now, while the jump is plotted. One built ahead of need: at the next quiet moment
  {
    const sc = new THREE.Scene(),
      kit = w.end.warmKit();
    sc.add(kit, new THREE.DirectionalLight());
    await nap();
    const heavy = all ? kit.children.filter(huge) : [];
    await gently(kit, rt, cam, sc, heavy);
    for (const o of kit.children) o.visible = false;
    for (const o of [...kit.children]) {
      if (heavy.includes(o)) continue;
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
    if (!heavy.length) kit.children[0].visible = true;
    Shadow.warm(renderer, sc);
    w.end.warmDone();
    if (heavy.length) atRest(heavy, sc, w).catch(e => console.warn('pieces', e));
    await nap();
    if (!early) {
      w.Lava.warm(renderer);
      await nap();
      w.Sea.warm(renderer);
      await nap();
      if (w.Surf) w.Surf.warm(renderer);
      if (w.Volcano) w.Volcano.warm(renderer);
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
    const t = renderer.getRenderTarget();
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
  }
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
    L = [
      ...(w.ground.slim || []),
      ...(w.ground.paint ? [w.ground.paint] : []),
      w.ground.material,
      w.ground.quick,
      ...(w.Surf ? [w.Surf.material, w.Surf.below, w.Surf.fx.Spume.mesh.material] : []),
    ].map(m => {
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
    await breathe();
  } // drawn once, eight pixels wide, so the maps and the program are truly there
  w.ground.check(renderer);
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
