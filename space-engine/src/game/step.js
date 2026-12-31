/* One step of the game: everything that moves, in order. */
import { makeSharp } from '../ground/sharp.js';
import { R, MOBILE, V3, eye, sunDir, sunPos, state, clamp, sstep } from '../engine/world.js';
import { EARTH, MOON, COMET, SUN, NEBULA, PULSAR, Sys, hereabouts, WORLDS, placeSun, sunView, up as made } from '../worlds/worlds.js';
import * as Orbs from '../worlds/orbs.js';
import { Weather } from '../air/weather.js';
import * as Sun from '../sun/sun.js';
import { Ship, scene as front } from '../ship/ship.js';
import { Tiles } from '../ground/tiles.js';
import { Jump } from '../jump/jump.js';
import * as Rift from '../jump/rift.js';
import * as Orphans from '../worlds/orphans.js';
import * as Depths from '../ship/depths.js';
import * as Glass from '../picture/lens.js';
import { Wade } from '../ship/wade.js';
import * as SunDive from '../sun/sundive.js';
import * as Plunge from '../deep/plunge.js';
import * as Edge from '../deep/edge.js';
import * as Deep from '../deep/deepsky.js';
import * as Nav from '../ui/nav.js';
import * as Trails from '../air/trails.js';
import * as Skyfall from '../air/skyfall.js';
import * as Wash from '../ship/wash.js';
import { Sound } from '../ui/sound.js';
import * as Ice from '../worlds/ringrocks.js';
import * as Belt from '../worlds/belt.js';
import * as Storms from '../air/storms.js';
import * as Comet from '../worlds/comet.js';
import * as Terra from '../worlds/terra.js';
import * as Star from '../sun/star.js';
import * as Mach from '../ship/mach.js';
import * as Feel from '../ship/feel.js';
import { Storm } from '../air/skyglow.js';
import { Zoom, hand as handOf } from '../map/zoom.js';
import * as Shed from '../ship/shed.js';
import * as Swift from '../jump/swift.js';
import * as Glare from '../destroy/glare.js';
import * as Neb from '../deep/nebula.js';
import * as Pulsar from '../deep/pulsar.js';
import { Light } from '../engine/light.js';
import { Clock, step as turnClock, share } from '../worlds/clock.js';
import { Scope } from '../ui/scope.js';
import * as Wx from '../deep/spaceweather.js';
import { MOONWARD } from '../ground/terrain.js';
import { play } from './play.js';
import { readInput, HOLD, holding, ptrs, screenDir, pointerDir } from './input.js';
import * as Blasters from '../ship/blaster.js';
import * as Countdown from '../ui/countdown.js';
import { clear, syncAuto, fit, landfall, follow, toTheMap, pulled } from './travel.js';
import { tip, fmtAlt, fmtSpd, hud } from './panels.js';
import { _up, _e2, sky, snow, _q, camera, here, _e, $, fov, renderer, named, fx, _shd } from './stage.js';
import { hear } from './events.js';

/** the mark where the blasters point */
function aimMark(show) {
  const m = $('aim');
  if (show) {
    const p = _up.copy(Blasters.Blaster.aimAt).sub(eye).applyMatrix4(camera.matrixWorldInverse);
    show = p.z < 0;
    if (show) {
      p.applyMatrix4(camera.projectionMatrix);
      m.style.transform = `translate(${((p.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - p.y * 0.5) * innerHeight).toFixed(1)}px)`;
      m.classList.toggle('lock', Blasters.Blaster.locked);
    }
  }
  if (m.hidden === show) m.hidden = !show;
}

/* ---------- frame ---------- */
export function step(dt) {
  play.tookDt = dt;
  state.t += dt;
  Weather.update(dt);
  Skyfall.Lamp.begin();
  // one world: the ship keeps flying and rocks keep falling whichever camera is in use
  if (state.mode === 'flight') readInput(dt);
  if (Jump.wait) {
    if (Ship.auto !== 'launch' && Ship.alt < clear(Ship.at)) Jump.wait = null;
    else if (Ship.alt >= clear(Ship.at)) {
      const w = Jump.wait;
      Ship.auto = null;
      Jump.held = (Jump.held || 0) + dt;
      if (w === play.failed) {
        Jump.wait = null;
        tip('Could not load ' + w.the + '. Check the connection and try again.');
        syncAuto();
      } else if (fit(w) || (w.awake && Jump.held > 25)) Jump.start(w, Ship.at);
    }
  } // taking the stick calls it off
  if (Jump.on) {
    Jump.update(dt, landfall, () => Ship.at.awake && Ship.at.ground.ready());
    if (Jump.phase === 'charge') {
      state.shake = Math.max(state.shake, 0.55 * Jump.push);
      if (Jump.t > 2.8 && !Jump.went) {
        // gone: the ripple it leaves
        Jump.went = true;
        const w = Ship.at,
          p = w.toLocal(_up.copy(Ship.camPos).addScaledVector(Ship.f, 1.7), _e2).clone();
        w.Waves.pulse(p, 1.25);
        w.Waves.pulse(p, 0.7, 0.28);
        Sound.boom(0.8, 3, 0.7, 0);
        state.shake = 1;
      }
      if (Jump.t < 1) Jump.went = false;
    } else if (Jump.phase === 'tunnel') state.shake = Math.max(state.shake, 0.1 + 0.6 * Math.exp(-Jump.t * 3));
    else if (Jump.phase === 'out' && !Jump.rang) {
      Jump.rang = true;
      state.shake = 0.6;
      const w = Ship.at;
      w.Waves.pulse(w.toLocal(_up.copy(Ship.pos).addScaledVector(Ship.f, 2), _e2).clone(), 0.55);
      Rift.leave(Ship.pos.clone(), Ship.u, clamp(Ship.speed * 0.13, 1, 4e5), Jump.U.uTint.value, Jump.U.uFrom.value);
    }
    if (Jump.phase !== 'out') Jump.rang = false;
  }
  {
    const a0 = Clock.skyAngle;
    Orphans.update(dt, (Clock.rate * dt) / 86400);
    const dT = turnClock(dt, Ship, state.mode === 'flight' ? null : { w: play.aim, orbit: play.aim.end.orbit }, Comet);
    MOONWARD.copy(MOON.C).normalize();
    sky.rotation.z = Clock.skyAngle;
    if (dT) Scope.carried(_q.setFromAxisAngle(_e2.set(0, 0, 1), Clock.skyAngle - a0));
    if (Math.abs(dT) > 2e-4) Weather.hurry(dT, dt);
  }
  for (const w of made()) if (w.cut) w.cut.tick(dt);
  follow(dt);
  Comet.carry(dt, Ship, Jump.on && Jump.phase !== 'out');
  Ship.update(dt);
  {
    const p = Comet.watch();
    if (p) Ship.turnTo(p, dt, 1.2, false);
  }
  if (state.mode === 'flight') {
    eye.copy(Ship.camPos);
    camera.quaternion.copy(Ship.camQ);
    if (Jump.on && Zoom.on) Zoom.reset();
    if (Zoom.update(dt, camera, Ship)) play.swap = () => toTheMap(Ship.at, false);
    pulled();
  } else {
    const D = play.aim.end;
    if (play.dive && play.dive.w === play.aim) {
      D.orbit.dist = Math.exp(Math.log(D.orbit.dist) + (Math.log(play.dive.to) - Math.log(D.orbit.dist)) * (1 - Math.exp(-dt * 2.4)));
      if (Math.abs(D.orbit.dist / play.dive.to - 1) < 0.02) play.dive = null;
    } else play.dive = null;
    if (
      !play.dive &&
      !play.swap &&
      play.aim.state.phase !== 'cut' &&
      !(play.aim.star && play.aim.state.phase !== 'alive') &&
      D.orbit.dist > R * 109 * (play.aim.star ? Math.max(1, play.aim.G) : 1) &&
      !Jump.on
    ) {
      const w = play.aim;
      play.swap = () => toTheMap(w, true);
    }
    D.cameraUpdate(camera);
    camera.updateMatrixWorld();
    if (HOLD(play.weapon) && play.aim.state.phase === 'gone') {
      const q = holding && [...ptrs.values()][0];
      D.beamPiece(q ? D.pickPiece(play.aim.eye, screenDir(q.x, q.y)) : null, dt, camera, play.weapon);
    } else if (HOLD(play.weapon)) D.Weapons.laser(holding ? pointerDir : null, dt, camera, play.weapon);
    else D.Weapons.laser(null);
  }
  Ship.anchor();
  for (const w of WORLDS) {
    w.track();
    w.watched = state.mode !== 'flight' && w === play.aim;
  }
  for (const w of made()) {
    w.end.showShip(Ship.pos, state.mode !== 'flight' && w === play.aim && Ship.at === w);
    w.end.update(dt, camera);
  }
  Star.update(dt, camera, Ship, here());
  Glare.update(dt); // both worlds go on, whichever you are looking at
  if (state.shake > 0.001)
    camera.quaternion.multiply(
      _q.setFromEuler(_e.set((Math.random() - 0.5) * 0.012 * state.shake, (Math.random() - 0.5) * 0.012 * state.shake, 0)),
    );
  Swift.update(dt, Ship, sky);
  if (Jump.on) Scope.close();
  Scope.update(dt, camera, _up.copy(eye).sub(here().C).normalize(), { sun: sunDir });
  {
    const z = Scope.z > 1.03;
    if ($('bScope').hidden === z) $('bScope').hidden = !z;
    if (z) {
      const t = 'Zoom ' + (Scope.z < 10 ? Scope.z.toFixed(1) : Math.round(Scope.z)) + '×';
      if ($('bScope').firstChild.nodeValue !== t) $('bScope').firstChild.nodeValue = t;
    }
    // 0.08 km long: from further it is a small part of a pixel
    Ship.setVisible(state.mode === 'flight' ? Scope.z < 1.25 && Zoom.S < 2.7 : Ship.pos.distanceTo(eye) < 1500);
  }
  {
    let want =
      fov + (state.mode === 'flight' ? 30 * Jump.push * Jump.push + 9 * (Feel.Feel.sling - 1) + (Ship.inside ? 0.5 : 1) * Ship.fovK : 0);
    if (Zoom.on) want += ((innerWidth < innerHeight ? 62 : 48) - want) * sstep(1.5, handOf(Ship.at), Zoom.S);
    else if (state.mode !== 'flight' && !play.aim.star)
      want += ((innerWidth < innerHeight ? 62 : 48) - want) * sstep(20, 100, play.aim.end.orbit.dist / R);
    if (state.zoom > 1) want = (Math.atan(Math.tan((want * Math.PI) / 360) / state.zoom) * 360) / Math.PI;
    if (Math.abs(camera.fov - want) > want * 1e-4) {
      camera.fov = want;
      camera.updateProjectionMatrix();
    }
  } // the view stretches as the drive pulls
  camera.position.set(0, 0, 0);
  camera.updateMatrixWorld(true);
  if (Jump.on) {
    const p = _up.copy(Ship.f).multiplyScalar(1e4).applyMatrix4(camera.matrixWorldInverse),
      m = Jump.U.uMid.value;
    if (p.z < -1e3)
      (p.applyMatrix4(camera.projectionMatrix), m.set(clamp(p.x * 0.5 + 0.5, 0.05, 0.95), clamp(p.y * 0.5 + 0.5, 0.05, 0.95)));
  } // the tunnel runs the way the ship is going
  Rift.update(dt, Jump, Ship, camera, state.mode === 'flight');
  {
    const fl = state.mode === 'flight',
      can = fl && !Jump.on && Zoom.S < 2.7,
      px = 1 / (innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 * camera.projectionMatrix.elements[5]);
    Blasters.update(dt, can, px, Sound);
    aimMark(can && Blasters.Blaster.idle < 2);
    Countdown.update(dt, fl, clear, fit, () => Sound.tick(0.32, 0.35));
  }
  Depths.update(dt, Ship, camera, state.mode === 'flight');
  SunDive.update(dt, Ship, camera, state.mode === 'flight');
  if (state.mode === 'flight') Plunge.draw(camera, Ship);
  Edge.update(dt, here(), Ship, camera, state.mode === 'flight');
  for (const w of made()) Nav.place(w);
  Orbs.update(Nav.swell, Ship.at.far && state.mode === 'flight');
  {
    const g = Ship.at,
      near = Jump.to || Jump.wait || Ship.goal() || g;
    for (const w of [g, near])
      if (!w.awake && !w.coming && w !== play.failed)
        w.raise().catch(() => {
          play.failed = w;
          setTimeout(() => (play.failed = null), 8000);
        });
  } // a world is made when you set off for it
  Terra.update(dt, here(), w => {
    if (Ship.at === w && state.mode === 'flight' && !Ship.landed) return;
    if (Ship.at === w) Ship.reground();
  });
  {
    const h = here();
    if (EARTH.Surf) {
      const f = Glass.update(dt, EARTH.eye, camera.quaternion, camera, state.mode === 'flight' && Ship.at === EARTH && !Jump.on && Wade.on);
      EARTH.ground.U.uSub.value = f < 1 ? 1 : 0; // its floor is drawn as soon as any of the picture is under water
    }
    for (const w of made()) if (w.ground.group.visible || w === h) w.ground.update(w === h ? (Jump.full ? 14 : MOBILE ? 4 : 6) : 0.5);
  }
  Tiles.update();
  {
    const fl = state.mode === 'flight',
      w = Ship.at,
      look = _e2.set(0, 0, -1).applyQuaternion(camera.quaternion);
    Skyfall.update(dt, w, Ship.alt, look, fl && !Jump.on);
    Skyfall.hits(
      dt,
      (k, km, d) => {
        if (fl && !Jump.on) {
          state.shake = Math.max(state.shake, 1.1 * k);
        }
        const out = !fl,
          loud = out ? clamp(0.25 + km / 500, 0.25, 0.9) : clamp(k * 1.3, 0.05, 1);
        if (!Jump.on)
          Sound.boom(loud, clamp(1.2 + Math.log10(1 + km * 4) * 1.3, 1.2, 5), out ? 0.62 : clamp(Math.log10(1 + d) * 0.38, 0.05, 0.85));
      },
      !fl,
    );
    if (w.awake) Storms.update(dt, w, Ship, fl);
    if (w.state.phase !== 'gone') Ice.update(dt);
    else Ice.group.visible = false;
    Belt.update(dt, !!here().far || !!Sys.star);
    Ship.scuff = Math.max(0, Ship.scuff - dt / 28);
    if (Ship.struck) {
      const s = Ship.struck;
      Ship.scuff = Math.min(1, Ship.scuff + 0.5);
      Ship.struck = 0;
      state.shake = Math.max(state.shake, 0.9);
      Sound.boom(clamp(0.25 + s * 2, 0.25, 0.8), 0.8, 0.35);
    }
    Storm.update(dt, !Sys.star && !w.far && SUN.state.phase === 'alive' && !Jump.on);
    Wx.now.gale = Storm.k;
    Wx.update(
      dt,
      Ship,
      w,
      fl,
      Jump.on ? (Jump.full ? 'full' : 'on') : false,
      1 / ((renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360)),
      Math.max(Belt.on() ? 0.6 : 0, w === COMET ? 1 : 0),
    );
    Wash.update(dt, Ship, fl && !Ship.sub ? Ship.burn : 0, Ship.alt, 0.006);
    fx.ship = Ship.sub ? Ship : null;
    Trails.update((innerHeight * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
    for (const q of made()) {
      if (q.star || q.far) continue;
      if (q.state.phase !== 'gone') {
        q.front = 0;
        continue;
      }
      if (q.front === undefined) q.front = 1e9;
      if (q.front > 9) continue;
      q.front += dt; // seconds since it burst
      const d = Ship.pos.distanceTo(q.C) / q.R;
      if (q.front < 9 && 1 + q.front * 0.95 >= d) {
        q.front = 1e9;
        if (fl && !Jump.on) {
          const k = clamp(1.12 - d / 9, 0.12, 1) * (q.air || q.gas ? 1 : 0.7);
          Ship.blast(k, _e2.copy(Ship.pos).sub(q.C).normalize().clone(), q.R * 0.3 * k);
          state.shake = Math.max(state.shake, 1.0 + 1.1 * k);
          q.Waves.pulse(new V3(0, 0, 0), 0.9 * k);
          Sound.boom(0.35 + 0.6 * k, 3.4, q.air ? 0.72 : 0.9, 0);
        }
      }
    }
    {
      const inAir =
          fl && w.air && w.state.phase !== 'gone' && !Jump.on
            ? Math.exp(-Math.max(0, Ship.alt) / (w === EARTH ? 16 : 11)) * w.state.atmoK * (w.airK ?? 1)
            : 0,
        bang = Mach.update(
          dt,
          Ship,
          inAir > 0.05 && !Ship.under ? Math.min(1, inAir * 1.25) : 0,
          Math.min(1, Math.max(Light.col.x, Light.col.z)) * sstep(-0.12, 0.2, w.eye.clone().normalize().dot(w.sun)),
          camera.aspect,
          Ship.inside,
        );
      if (inAir > 0.05) Ship.boom = 0; // mach.js cracks at the crossing itself; the older one is for air too thin for a cone
      if (bang) {
        Sound.sonic();
        Ship.vapour();
        state.shake = Math.max(state.shake, 0.75 * Math.min(1, inAir * 1.5));
        w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.3 + 0.35 * inAir);
      }
    }
    if (Ship.boom) {
      Ship.boom = 0;
      if (fl) {
        Sound.sonic();
        Ship.vapour();
        state.shake = Math.max(state.shake, 0.6);
        w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.5);
      }
    }
  }
  {
    const w = here(),
      a = Math.max(0, (w.eye.length() - R) * w.s),
      air = w.air ? Math.min(1, Math.exp(-a / 30) * w.state.atmoK * (w.airK ?? 1) * 1.3) : 0;
    Comet.update(
      dt,
      camera,
      (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360),
      air * sstep(-0.22, 0.15, w.eye.clone().normalize().dot(w.sun)),
    );
  }
  Deep.Ignite.update(dt);
  {
    const w = here();
    if (w.ball && w.deep !== 'hole') {
      // the hole has its own rules (plunge.js)
      const d = _e2.copy(Ship.pos).sub(w.C),
        l = d.length(),
        lo = w.R * w.ball * 1.06;
      if (l < lo) Ship.pos.copy(w.C).addScaledVector(d.divideScalar(l || 1), lo);
    }
  } /* a brown dwarf is a ball of gas you cannot fly into (yet) */
  {
    const away = here().far;
    Comet.group.visible = !away && !Sys.star;
    if (here() === NEBULA) {
      Neb.Live.update(
        dt,
        _e2
          .copy(state.mode === 'flight' ? Ship.pos : eye)
          .sub(NEBULA.C)
          .divideScalar(NEBULA.R),
        Ship.f,
      );
      NEBULA.Waves.update(dt);
    }
    Neb.update(here(), (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
    {
      const u = 1 / ((renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
      Pulsar.update(here(), dt, camera, u);
      PULSAR.beat = Pulsar.now.k;
      PULSAR.lamp.set(0.5, 0.62, 1).multiplyScalar(0.35 + 1.5 * Pulsar.now.k);
      named.visible = !away && !Sys.star;
    }
    if (!away && Jump.to === NEBULA) Neb.load().catch(() => {});
  }
  {
    const px = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    sunView.least = 1.3 / px;
  }
  placeSun(here());
  Sun.update(dt, renderer.domElement.height);
  // stars fade in daylight air; the flare and rays follow how much sun reaches the lens
  for (const w of WORLDS) w.track();
  const lit = Math.max(Light.col.x, Light.col.y, Light.col.z),
    seen = share(here(), eye); /* how much sunlight there is here: less in an eclipse, none once the sun is dead */
  const sw = here(),
    alt = Math.max(0, (sw.eye.length() - R) * sw.s),
    air = sw.air ? Math.exp(-alt / 30) * sw.state.atmoK * (sw.airK ?? 1) : 0,
    bright = Math.min(1, lit) * (0.04 + 0.96 * seen),
    day = sstep(-0.1, 0.2, sw.eye.clone().normalize().dot(sw.sun)) * bright;
  sky.material.uniforms.uK.value =
    1 - 0.985 * Math.min(1, air * 1.4) * sstep(-0.32, 0.02, sw.eye.clone().normalize().dot(sw.sun)) * sstep(0.02, 0.5, bright);
  if (sw.deep === 'out') sky.material.uniforms.uK.value *= 0.05;
  if (sw.deep === 'hole') sky.material.uniforms.uK.value = 0; // its own bent sky is drawn in post
  // above the galaxy there are almost no stars round you
  sky.material.uniforms.uT.value = state.t % 1000;
  sky.material.uniforms.uTw.value = air;
  sky.material.uniforms.uZ.value = state.zoom;
  {
    const fl = state.mode === 'flight',
      out = sw.air && sw.state.phase !== 'gone' ? sstep(sw.air.km * 0.6, sw.air.km * 1.6, alt) : 1;
    Feel.update(
      dt,
      Ship,
      sw,
      out,
      fl && !Zoom.on,
      (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360),
      _up.set(0, 0, -1).applyQuaternion(camera.quaternion),
      seen * Math.min(1, lit),
      Jump.on,
    );
    const night = sw.air ? Math.max(out, 1 - sstep(-0.3, -0.1, sw.eye.clone().normalize().dot(sw.sun))) : 1;
    sky.material.uniforms.uDeep.value = Feel.Feel.dark * night * (1 - Sun.near);
    sky.material.uniforms.uK.value *= 1 - 0.3 * (Feel.Feel.glare || 0) * out;
  }
  fx.dirt = state.dirty ? 1 : state.mode === 'flight' ? Math.min(1, Ship.scuff) : 0;
  fx.sunAngR = Sun.size;
  fx.flare = fx.rays =
    (1 - sstep(0.1, 0.32, Sun.size * (state.zoom > 1 ? Math.pow(state.zoom, 0.8) : 1))) *
    (SUN.state.phase === 'gone' ? Math.exp(-Star.debug.t / 2) : 1) *
    (sw.far ? 0.5 : 1);
  fx.heat = state.mode === 'flight' ? Ship.heat * 0.3 : 0;
  const facing = Math.max(0, _up.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(_e2.subVectors(sunPos, eye).normalize()));
  fx.air = air;
  if (Depths.now.k > 0) {
    fx.flare *= 1 - Depths.now.k;
    fx.rays *= 1 - Depths.now.k;
  }
  fx.dim = sw.far || SUN.state.phase === 'gone' ? 0 : 1;
  fx.hot = state.mode === 'flight' && !Jump.full ? Shed.Shed.sun * (Ship.inside ? 0.6 : 1) * (1 - Depths.now.k) : 0;
  fx.exposure =
    ((1.0 - 0.25 * air * day + 0.9 * (1 - day) * Math.exp(-alt / 200) * (sw.air ? 1 : sw.star || sw.far ? 0 : 0.4)) *
      (state.mode === 'flight' ? 1 - 0.42 * Storms.now.wind : 1)) /
    (1 + Math.pow(Math.min(fx.sunAngR, 0.06) * 11 * facing, 2));
  fx.exposure += (1 - fx.exposure) * Math.max(Sun.near, Depths.now.as ? Depths.now.k : 0);
  sky.material.uniforms.uK.value *= 1 - 0.86 * Sun.near;
  {
    const u = named.material.uniforms,
      s = sky.material.uniforms;
    u.uK.value = s.uK.value;
    u.uT.value = s.uT.value;
    u.uTw.value = air;
    u.uPx.value = renderer.domElement.height / 844;
    Orbs.points(camera, s.uK.value, renderer.domElement.height);
  } // the eye adapts near the sun, and the stars go out
  for (const w of made()) {
    if (w !== here() && w.eye.length() > w.R * 80) continue; // too far off to see: its lava and waves wait
    w.Lava.update(dt, renderer);
    w.Sea.update(dt, renderer);
    if (w.River) w.River.update();
    if (w.Volcano) w.Volcano.update(dt, renderer);
    if (w.Surf)
      w.Surf.update(
        dt,
        renderer,
        w.ground.calmSea(),
        state.mode === 'flight' && Ship.at === w && !Jump.on ? Ship : null,
        _e2.copy(w.sun).transformDirection(camera.matrixWorldInverse),
      );
  }
  // drawn with the ship, so that it can stand before it
  if (EARTH.Surf && !EARTH.Surf.fx.Spume.mesh.parent) front.add(EARTH.Surf.fx.Spume.mesh);
  if (EARTH.Surf) snow.update(here() === EARTH && EARTH.Surf.deep > 0, EARTH.eye, renderer.domElement.height);
  if (EARTH.ground && EARTH.ground.U.tDay.value) {
    if (!play.Sharp) play.Sharp = makeSharp(renderer, EARTH.ground.U);
    const e = EARTH.eye,
      l = e.length();
    play.Sharp.update(
      _shd.copy(e).divideScalar(l || 1),
      l - EARTH.R,
      state.sharp && EARTH.state.phase === 'alive' && !Jump.on && hereabouts(EARTH),
    );
  }
  if (state.mode === 'flight' && Ship.inside) {
    const w = Nav.target();
    Ship.dash(dt, {
      alt: fmtAlt(Ship.alt),
      spd: Jump.phase === 'tunnel' ? 'Hyper' : fmtSpd(Ship.speed),
      regime: Ship.regime(),
      target: w ? w.title : '',
      dist: w ? Nav.fmtKm(Nav.far(w)) : '',
      burn: Ship.burn,
      heat: Ship.glow,
      ship: Ship,
      jump: Jump.on,
    });
  }
  hud(dt);
  Nav.draw(camera, dt);
  hear();
}
