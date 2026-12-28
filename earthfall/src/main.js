/* Earthfall: take off, fly to space, come back, and blow worlds up. This file only starts it; src/README.md says where
   everything is. */
import * as THREE from 'three';
import { eye, state } from './engine/world.js';
import { EARTH, MOON, WORLDS, setup as setupWorlds } from './worlds/worlds.js';
import * as Orbs from './worlds/orbs.js';
import * as Sun from './sun/sun.js';
import { Post } from './picture/post.js';
import { Ship } from './ship/ship.js';
import { makeDestroy } from './destroy/destroy.js';
import * as Star from './sun/star.js';
import { Zoom } from './map/zoom.js';
import { Scope } from './ui/scope.js';
import { play } from './game/play.js';
import { $, renderer, world, resize, sky, MANUAL } from './game/stage.js';
import { warmWorld, warmUp, fitOut, quiet, primeAll } from './game/warm.js';
import { bindStick } from './game/input.js';
import { wireButtons } from './game/buttons.js';
import { setMode } from './game/panels.js';
import { testHooks } from './game/hooks.js';
import { frame } from './game/draw.js';

async function start() {
  let done = 0;
  const total = 9,
    tick = () => {
      $('bar').firstElementChild.style.width = (++done / total) * 100 + '%';
    };
  try {
    setupWorlds({ renderer, scene: world, end: makeDestroy, warm: w => warmWorld(w) });
    const got = Promise.all([EARTH.raise(tick), Sun.init(tick), Ship.init(tick), Orbs.init()]);
    const [{ cloud }] = await got;
    world.add(...EARTH.lamps);
    Post.ring = Star.Front.Front;
    Post.bendShip = c => Ship.bendAt(c);
    Post.shadeShip = c => {
      if (state.mode !== 'flight' || Ship.inside || Scope.z > 1.25 || Zoom.S > 2) return false;
      Ship.bendAt(c);
      return true;
    };
    Post.init(renderer, cloud);
    resize();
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
  EARTH.ground.settle();
  $('hud').hidden = false;
  $('load').style.opacity = 0;
  setTimeout(() => ($('load').hidden = true), 900);
  testHooks();
  window.__ef.warm = new Promise(f =>
    setTimeout(
      () =>
        fitOut(EARTH) // all four ground shaders drawn once: the first hit changes the ground from the short ones to the full ones
          .catch(e => console.warn('ground', e))
          .then(() => warmUp(EARTH, true))
          .catch(e => console.warn('warm-up', e))
          .then(() => {
            EARTH.fit = EARTH.kitted = true; // or a jump home would sit 25 s at 'Plotting the jump'
            f();
          }),
      600,
    ),
  );
  window.__ef.warm.then(() => {
    new THREE.TextureLoader().load('assets/milkyway.webp', t => {
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.wrapS = THREE.RepeatWrapping;
      sky.material.uniforms.tMw.value = play.milky = t;
    });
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
