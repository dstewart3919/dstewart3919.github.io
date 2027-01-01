/* window.__ef: what the tests and the browser's console can reach. */
import { Predator } from '../engine/predator.js';
import { Budget } from '../engine/budget.js';
import { makeBookmarks } from '../engine/bookmarks.js';
import { noiseInfo } from '../engine/noise.js';
import { squashInfo, _test as squashTest } from '../engine/squash.js';
import * as THREE from 'three';
import { V3, eye, sunPos, state } from '../engine/world.js';
import { EARTH, SUN, EXO, EXOG, Sys, WORLDS, up as made } from '../worlds/worlds.js';
import * as Sun from '../sun/sun.js';
import { Post } from '../picture/post.js';
import { info as airInfo } from '../air/airtable.js';
import { Ship, scene as front } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Rift from '../jump/rift.js';
import { info as mapInfo } from '../engine/maps.js';
import * as Depths from '../ship/depths.js';
import * as SunDive from '../sun/sundive.js';
import * as Plunge from '../deep/plunge.js';
import * as Skip from '../ship/skip.js';
import * as Edge from '../deep/edge.js';
import * as Nav from '../ui/nav.js';
import * as Trails from '../air/trails.js';
import * as Blasters from '../ship/blaster.js';
import * as Countdown from '../ui/countdown.js';
import * as Skyfall from '../air/skyfall.js';
import { Sound, makeSound } from '../ui/sound.js';
import * as Ice from '../worlds/ringrocks.js';
import * as Belt from '../worlds/belt.js';
import * as Storms from '../air/storms.js';
import * as Comet from '../worlds/comet.js';
import * as Terra from '../worlds/terra.js';
import * as Star from '../sun/star.js';
import * as Mach from '../ship/mach.js';
import * as Feel from '../ship/feel.js';
import { Storm } from '../air/skyglow.js';
import { Zoom, Veil } from '../map/zoom.js';
import * as Shed from '../ship/shed.js';
import * as Swift from '../jump/swift.js';
import * as Neb from '../deep/nebula.js';
import { Light } from '../engine/light.js';
import * as LandCache from '../ground/landcache.js';
import * as LandShade from '../ground/landshade.js';
import { Clock, share } from '../worlds/clock.js';
import { Scope } from '../ui/scope.js';
import * as Stars from '../worlds/stars.js';
import * as Exo from '../worlds/exo.js';
import * as Galaxy from '../map/galaxy.js';
import * as Wx from '../deep/spaceweather.js';
import { play } from './play.js';
import { here, renderer, camera, fx, world } from './stage.js';
import { primeAll } from './warm.js';
import { fit, pullBack, homewards, zoomBy, landfall, goStar, openMap, hurl, steer, auto, go } from './travel.js';
import { mapFrame, render } from './draw.js';
import { timeTo, look, setMode } from './panels.js';
import { step } from './step.js';
import { fireFromShip } from './input.js';

/** window.__ef: what the tests and the browser's console can reach (test/README.md) */
export function testHooks() {
  const Destroy = EARTH.end,
    Earth = EARTH.ground,
    Deform = EARTH.Deform;
  window.__ef = {
    get Sharp() {
      return play.Sharp;
    },
    airInfo,
    view: makeBookmarks(here),
    primeAll,
    fit,
    mapInfo,
    Depths,
    SunDive,
    Plunge,
    Skip,
    Edge,
    Rift,
    Storm,
    Feel,
    Zoom,
    Veil,
    pullBack,
    homewards,
    zoomBy,
    Shed,
    Swift,
    Mach,
    Wx,
    visit(name, to) {
      const P = Exo.plan(Stars.STARS.find(s => s.name === name));
      Exo.prepare(P);
      const w = to === 'gas' ? EXOG : to === 'star' ? SUN : EXO;
      return w.raise().then(() => {
        Jump.next = P;
        landfall(w);
        return JSON.stringify([w.title, P.size, P.au, P.kind]);
      });
    },
    landfall,
    Galaxy,
    Exo,
    Sys,
    goStar,
    openMap,
    mapFrame,
    Belt,
    hurl,
    Scope,
    Star,
    Neb,
    Terra,
    Clock,
    timeTo,
    Light,
    share,
    Sun,
    Comet,
    steer,
    noiseInfo,
    squashInfo,
    squashTest,
    renderer,
    V3,
    THREE,
    eye,
    camera,
    WORLDS,
    look,
    here,
    face(target) {
      Ship.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(Ship.pos, target, Ship.pos.clone().sub(Ship.at.C).normalize()));
      Ship.snapCamera();
    },
    place(lat, lon, alt, w = EARTH) {
      const d = new V3(
        Math.cos((lat * Math.PI) / 180) * Math.cos((lon * Math.PI) / 180),
        Math.cos((lat * Math.PI) / 180) * Math.sin((lon * Math.PI) / 180),
        Math.sin((lat * Math.PI) / 180),
      );
      const h = w.R + w.groundAt(d) + alt;
      Ship.pos.copy(w.outw(d)).multiplyScalar(h).add(w.C);
      Ship.at = w;
      Ship.landed = false;
      Ship.speed = 0;
      Ship.snapCamera();
    },
    step(n = 1, dt = 1 / 60) {
      for (let i = 0; i < n; i++) {
        step(dt);
        Budget.serve();
      }
    },
    render,
    Budget,
    LandShade,
    LandCache,
    Predator,
    report: () => Predator.report(state), // every system in its own words
    settle: () => {
      WORLDS.forEach(w => w.track());
      made().forEach(w => w.ground.settle());
    },
    raise: async i => {
      await WORLDS[i].raise();
      WORLDS[i].track();
      WORLDS[i].ground.settle();
    },
    Ship,
    state,
    Destroy,
    Earth,
    Post,
    fx,
    world,
    front,
    setMode,
    auto,
    go,
    Jump,
    Blasters,
    Countdown,
    Nav,
    Skyfall,
    Trails,
    Ice,
    Storms,
    Sound,
    makeSound,
    sunPos,
    fire: (w, d) => here().end.Weapons[w](d || here().eye.clone().normalize()),
    fireFromShip,
    Deform,
    info: () => ({
      alt: Ship.alt,
      spd: Ship.speed,
      regime: Ship.regime(),
      auto: Ship.auto,
      landed: Ship.landed,
      patches: here().ground.stats.patches,
      building: here().ground.stats.building,
      phase: here().state.phase,
      integ: here().state.integ,
      vis: Post.vis,
    }),
  };
}
