/* Space Engine: take off, fly to space, come back, and blow worlds up. This file only starts it; src/README.md says
   where everything is. */
import * as THREE from 'three';
import { eye, loadTex, state } from './engine/world.js';
import { EARTH, MOON, WORLDS, setup as setupWorlds } from './worlds/worlds.js';
import * as Orbs from './worlds/orbs.js';
import * as Sun from './sun/sun.js';
import { Post } from './picture/post.js';
import { Ship, scene as front } from './ship/ship.js';
import { makeDestroy } from './destroy/destroy.js';
import * as Star from './sun/star.js';
import { Zoom } from './map/zoom.js';
import { Scope } from './ui/scope.js';
import { play } from './game/play.js';
import { $, renderer, world, resize, sky, MANUAL } from './game/stage.js';
import { warmWorld, warmUp, fitOut, firstLook, quiet, primeAll } from './game/warm.js';
import { bindStick } from './game/input.js';
import { wireButtons } from './game/buttons.js';
import { setMode } from './game/panels.js';
import { testHooks } from './game/hooks.js';
import { frame, render } from './game/draw.js';
import { step } from './game/step.js';
import { Chip, feed, nextFrame } from './engine/maps.js';
import { rest } from './ground/atlas.js';

async function start() {
  let done = 0;
  const total = 14, // 10 pictures and models, then the four steps below
    tick = () => {
      $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, ++done / total)})`;
    },
    say = async t => {
      $('loadMsg').textContent = t;
      tick();
      await nextFrame();
    };
  Chip.r = renderer;
  try {
    setupWorlds({ renderer, scene: world, end: makeDestroy, warm: w => warmWorld(w) });
    const got = Promise.all([EARTH.raise(tick), Sun.init(tick), Ship.init(tick), Orbs.init()]);
    world.add(...EARTH.lamps);
    Post.ring = Star.Front.Front;
    Post.bendShip = c => Ship.bendAt(c);
    Post.shadeShip = c => {
      if (state.mode !== 'flight' || Ship.inside || Scope.z > 1.25 || Zoom.S > 2) return false;
      Ship.bendAt(c);
      return true;
    };
    Post.shipBox = c => (Ship.inside ? Post.ALL : Ship.box(c));
    Post.init(renderer, null);
    resize();
    /* the shaders need no pictures: they are built while those come in. The ground's four are drawn once as well, the
       ones for damaged ground too: a first drawing holds the picture for a moment, and the first hit would show it */
    const dressed = firstLook([world], EARTH, false)
      .then(() => fitOut(EARTH))
      .catch(e => console.warn('ground', e));
    const [{ cloud }] = await got;
    Post.uA.tCloudMap.value = cloud;
    await say('Laying out the ground…');
    await dressed;
  } catch (err) {
    $('loadMsg').textContent = 'Could not start: ' + err.message;
    console.error(err);
    return;
  }
  bindStick();
  wireButtons();
  setMode('flight');
  eye.copy(Ship.camPos);
  WORLDS.forEach(w => w.track());
  await EARTH.ground.settleSoon();
  await say('Getting the engines ready…');
  if (!MANUAL) step(0.001); // puts everything where it belongs, so that what is in sight is known
  await firstLook([world, front], EARTH);
  await say('Ready');
  if (!MANUAL) {
    // the first picture is always the slowest: it is drawn before the curtain goes up
    render();
    await nextFrame();
  }
  tick();
  $('hud').hidden = false;
  $('load').style.opacity = 0;
  setTimeout(() => ($('load').hidden = true), 900);
  testHooks();
  rest(renderer).catch(e => console.warn('rock', e)); // dug earth and broken rock: nobody sees them before the first hit
  window.__ef.warm = new Promise(f =>
    setTimeout(
      () =>
        warmUp(EARTH, true)
          .catch(e => console.warn('warm-up', e))
          .then(() => {
            EARTH.fit = EARTH.kitted = true; // or a jump home would sit 25 s at 'Plotting the jump'
            f();
          }),
      600,
    ),
  );
  window.__ef.warm.then(() => {
    loadTex('assets/milkyway.webp')
      .then(t => {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        t.wrapS = THREE.RepeatWrapping;
        return feed(renderer, t);
      })
      .then(t => (sky.material.uniforms.tMw.value = play.milky = t))
      .catch(e => console.warn('milky way', e));
    if (!MANUAL)
      setTimeout(
        () =>
          quiet()
            .then(() => MOON.raise())
            .catch(() => {})
            .then(primeAll),
        1500,
      );
  }); // once you are flying: the galaxy, then the Moon
  if (!MANUAL) requestAnimationFrame(frame);
}

start();
