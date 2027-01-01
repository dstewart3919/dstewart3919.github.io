/* The end of a world, and how a hit lands. One of these per world (makeDestroy; worlds.js asks for it). An impact adds
   a crater to the world's one record of damage (deform.js); the ground rebuilds around it, and it is there from orbit
   and from the ship alike, because there is only one planet. The weapons themselves are in weapons.js, and what
   everything is made of in looks.js. */
import { Dirt } from './dirt.js';
import { makeCrust } from './crust.js';
import { makeWeapons } from './weapons.js';
import { SUNW, glow, beamGeo, makeRockMat, rockGeo, makeDiskMat, makeChunkMats } from './looks.js';
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, rand, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, GLOW, LATE, V4 } from '../engine/world.js';
import { Ship } from '../ship/ship.js';
import { makeThrust } from '../ship/thrust.js';
import { makeEntry } from '../ship/entry.js';
import { hit as felt } from '../air/skyfall.js';
import { makeCollide } from './collide.js';
import { makeSlice } from './slice.js';
import { soften } from '../ground/gasfx.js';
import { clone as cloneModel } from 'three/addons/utils/SkeletonUtils.js';
import { makeCore } from './core.js';
import { makeCutter } from './cutter.js';
import { makeSmoke } from './smoke.js';
import { makeBillow } from './billow.js';
import { soilOf } from './blastfx.js';
import { makeDoom } from './doom.js';
import { makeSkyglow } from '../air/skyglow.js';
import { makeRuin } from './ruin.js';
import { makeAntipode } from './antipode.js';
import { makeFreeze } from './freeze.js';
import { makeVacuum } from './vacuum.js';
import { makePeel } from './peel.js';
import { makeEmbers } from './embers.js';
import { makeEnergy } from './energy.js';
import { makeBlast } from './blast.js';
import { RAYS, makeRay, setRay, layRay } from './beams.js';
import { STRIKE_OLD, SPLASH_OLD } from '../engine/settings.js';
import { LAYER } from '../engine/shadow.js';
import { dent, ballHitsMesh, rayHitsMesh, Debris, Dust } from './shards.js';
import { tRock } from '../ground/pom.js';
import { STRIDE } from '../vendor/rock-smasher/js/rock.js';

export function makeDestroy(B) {
  const { eye, state, Deform, Fire, Weather, Lava } = B,
    Earth = B.ground,
    Core = makeCore(eye),
    Cutter = makeCutter(B),
    Smoke = makeSmoke(B),
    Billow = makeBillow(B.eye),
    Puff = makeBillow(B.eye, MOBILE ? 260 : 460, soilOf(B), 0.9), // dirt, dust and spray of the blasters' hits
    Embers = makeEmbers(B.eye),
    Energy = makeEnergy(B.eye),
    TOP = R + B.top; // Earth: the ground of this world, whichever it is

  const group = new THREE.Group();
  group.scale.setScalar(B.s); // lives in the world scene; positions are camera-relative
  // the comet is a slab far wider than its smallest radius: the strike camera must stand that much further off
  const TALL = B.name === 'comet' ? 3 : 1;
  const orbit = { yaw: 0, pitch: 0.3, dist: R * 3.4 * TALL, q: new THREE.Quaternion() };
  const _a = new V3(),
    _b = new V3(),
    _m = new THREE.Matrix4();
  const items = []; // things in flight: { update(dt) -> false when done }
  const rel = (obj, p) => obj.position.subVectors(p, eye);

  const rockMat = makeRockMat(),
    diskMat = makeDiskMat();
  const light = new THREE.DirectionalLight(0xfff0dd, 3);
  // hung in the scene itself (main.js), never hidden with the Earth: when the number of lights changes, three.js
  // builds every shader again
  if (B.first) B.lamps = [light, light.target, new THREE.AmbientLight(0x334466, 0.6)];

  const camQ = new THREE.Quaternion();
  function cameraUpdate(camera) {
    orbit.pitch = clamp(orbit.pitch, -1.45, 1.45);
    orbit.dist = clamp(orbit.dist, R * 1.25, R * 118); /* further out the star map takes over (main.js) */
    const cp = Math.cos(orbit.pitch);
    _a.set(Math.cos(orbit.yaw) * cp, Math.sin(orbit.yaw) * cp, Math.sin(orbit.pitch)).multiplyScalar(orbit.dist);
    if (TALL > 1) {
      // close in to a little above the slab itself, wherever you are round it
      const l = Math.max(orbit.dist, R * 1.3 + Earth.groundAt(_b.copy(_a).normalize()));
      orbit.dist = l;
      _a.setLength(l);
    }
    B.setEye(_a);
    camera.quaternion.setFromRotationMatrix(_m.lookAt(_a, _b.set(0, 0, 0), _b.set(0, 0, 1)));
    camQ.copy(camera.quaternion);
    if (!B.first) camera.quaternion.premultiply(B.Q);
  }
  function startOrbitFrom(p) {
    const d = p.clone().normalize();
    orbit.yaw = Math.atan2(d.y, d.x) + 0.5;
    orbit.pitch = clamp(Math.asin(d.z) * 0.6 + 0.15, -1, 1);
    orbit.dist = R * 3.4 * TALL;
  }
  /** point on the Earth under a screen ray (unit direction), or null */
  const groundR = (x, y, z) => R + Earth.heightAt(x, y, z, 0.05);
  /** where a ray meets the ground as it is now, holes and all: a direction from the planet's middle, or null */
  /** fine: the least step, km. From close to the ground the usual one goes straight through a ridge */
  function pick(origin, dir, fine = 6) {
    dir = B.inw(dir);
    if (state.phase === 'gone' || state.phase === 'cut') return null;
    const top = TOP,
      b = origin.dot(dir),
      h = b * b - origin.lengthSq() + top * top;
    if (h < 0) return null;
    const far = -b + Math.sqrt(h);
    let t = Math.max(0, -b - Math.sqrt(h)),
      last = t;
    if (far < 0) return null;
    const p = new V3(),
      above = t => {
        p.copy(origin).addScaledVector(dir, t);
        const r = p.length() || 1;
        return r - groundR(p.x / r, p.y / r, p.z / r);
      };
    for (let i = 0; i < (fine < 6 ? 700 : 260) && t <= far; i++) {
      const h = above(t);
      if (h <= 0) {
        let lo = last,
          hi = t;
        for (let k = 0; k < 10; k++) {
          const m = (lo + hi) / 2;
          if (above(m) > 0) lo = m;
          else hi = m;
        }
        above(hi);
        return p.normalize();
      }
      last = t;
      t += Math.max(fine, fine < 6 ? t * 0.004 : 0, h * 0.35);
    }
    return null;
  }
  /** a ball of radius r at p against the ground: the direction where it touches, or null. Its middle and six points
    round it are tested, so a rock clips the rim or the wall of a hole on its way down */
  function touch(p, r) {
    const l = p.length();
    if (l - r > TOP && !shields.length) return null;
    _t0.copy(p).divideScalar(l);
    if (shields.length && shielded(_t0) && l - r < SHIELD_R) return _t0.clone();
    if (l - r > TOP) return null;
    if (l - r * 0.6 < R + Earth.groundAt(_t0)) return _t0.clone();
    _t1.set(_t0.y, -_t0.x, 0.1).cross(_t0).normalize();
    for (let k = 0; k < 6; k++) {
      _t2
        .copy(_t1)
        .applyAxisAngle(_t0, k * 1.0472)
        .multiplyScalar(r * 0.8)
        .add(p);
      const q = _t2.length();
      _t2.divideScalar(q);
      if (q < R + Earth.groundAt(_t2)) return _t2.clone();
    }
    return null;
  }
  const _t0 = new V3(),
    _t1 = new V3(),
    _t2 = new V3();
  const gnd = dir => dir.clone().multiplyScalar(R + Earth.groundAt(dir)); // the point on the ground in a direction, as the ground is now
  /** where a beam from `from` aimed at the ground under `dir` really ends: the floor of whatever has been dug there.
      Down a hole that goes right through, it carries on until it meets a wall or comes out the far side */
  function beamEnd(from, dir) {
    const p = gnd(dir);
    if (!Deform.tunnels.length || Deform.inTunnel(_be.copy(p).setLength(Math.min(p.length(), R * 0.5))) < 0) return p;
    const d = p.clone().sub(from).normalize(),
      q = p.clone();
    for (let i = 0; i < 260; i++) {
      q.addScaledVector(d, 60);
      const l = q.length();
      if (l > R + 200) return q.addScaledVector(d, R * 5);
      if (Deform.inTunnel(q) >= 0) continue;
      if (l < R + Earth.groundAt(_be.copy(q).divideScalar(l))) return q;
    }
    return q;
  }
  /** can a beam get from a to b without going through ground? */
  function clearWay(a, b) {
    const len = a.distanceTo(b);
    for (let i = 1; i <= 34; i++) {
      const back = 40 + (i / 34) ** 1.6 * Math.min(len, R * 2.2);
      if (back >= len) break;
      _be.copy(b).lerp(a, back / len);
      const l = _be.length();
      if (l > TOP) continue;
      if (Deform.inTunnel(_be) >= 0) continue;
      if (l < R + Earth.groundAt(_be.divideScalar(l)) - 25) return false;
    }
    return true;
  }
  const _be = new V3(),
    _bf = new V3();
  const HOMEW = B; // in the beams, B is the beam

  const HEALTH = 5; // how much punishment the planet takes (1 = the old amount)
  // fire eats the ground (fire.js) and the one deformation record hands that to the terrain and the ship
  if (!B.gas) Deform.extra = (x, y, z, lo, la) => Fire.meltAt(x, y, z, lo, la);
  if (B.gas) soften(B);
  else
    Fire.onMelt = (dir, ang, mark) => {
      Deform.melted = true;
      Deform.maxCut = Math.max(Deform.maxCut, 120);
      Earth.sink(_a.set(dir.x, dir.y, dir.z), ang, mark);
    };
  function hurt(amount, dir = hitDir) {
    if (state.phase !== 'alive') return;
    if (Freeze.brittle) {
      Freeze.hit(dir, amount);
      return;
    } // frozen through: it does not wear down, it breaks
    state.integ = Math.max(0, state.integ - amount / HEALTH);
    if (state.integ < 1e-6) {
      state.integ = 0;
      state.phase = 'cracking';
      crackT = -(ignite = 5.2 * (1 - 0.5 * Math.min(1, Fire.burning)));
      Fire.eat = false;
      if (!plan) planFracture();
    }
  }
  /** a shockwave over the ground (waves.js): size is how far it runs, km. from: where it starts. k: how strong */
  function shock(dir, size, col = [1, 0.42, 0.1], k = 0.8, from = size * 0.1) {
    B.Waves.hit(dir, from / R, Math.min(3.0, size / R), k, col, 1);
  }
  /** the blast as it reaches the camera: a ripple across the whole screen, by how big the hit is and how near it is */
  function boom(dir, km, extra = 1) {
    const p = gnd(dir),
      near = Math.max(p.distanceTo(eye) - km, km * 0.5),
      hidden = p.dot(_a.copy(eye).sub(p)) < 0 ? 0.45 : 1;
    B.Waves.pulse(p, Math.min(1.05, Math.pow((km / near) * 7.5, 0.6)) * (km / near < 0.004 ? 0 : 1) * extra * hidden);
  }
  /** fire and soot thrown up by a hit (billow.js) */
  function fireball(dir, size) {
    Billow.hit(gnd(dir), dir, size, clamp(0.55 + size / 900, 0.55, 1.5));
  }
  /** something hit the ground: dig the crater, scorch the surroundings, flash, shake */
  /** What a big hit throws out comes down again in lines: rays of scorched ground with chains of small craters along
      them, as round
    Tycho and Copernicus on the Moon. Rays are uneven: some long, some short, a gap or two. Returns how many craters it
    added. */
  const _e1 = new V3(),
    _e2 = new V3(),
    _ep = new V3();
  function ejecta(at, radiusKm) {
    _e1.set(0.31, 0.74, 0.59).cross(at);
    if (_e1.lengthSq() < 1e-4) _e1.set(1, 0, 0).cross(at);
    _e1.normalize();
    _e2.crossVectors(at, _e1);
    const rays = 5 + Math.floor(rand(0, 4)),
      a0 = radiusKm / R,
      turn = rand(0, 6.283);
    let n = 0;
    for (let i = 0; i < rays; i++) {
      const b = turn + ((i + rand(-0.32, 0.32)) * 6.283) / rays,
        len = rand(2.6, 5.0),
        cx = Math.cos(b),
        sx = Math.sin(b),
        spot = k => {
          const a = Math.min(a0 * k, 1.5);
          return _ep
            .copy(at)
            .multiplyScalar(Math.cos(a))
            .addScaledVector(_e1, cx * Math.sin(a))
            .addScaledVector(_e2, sx * Math.sin(a))
            .normalize();
        };
      for (let k = 1.25; k < len; k += 0.3)
        // the scorched streak
        Earth.scarAt(spot(k + rand(-0.05, 0.05)), radiusKm * rand(0.22, 0.34) * (1 - (0.5 * k) / len), 0, 0.9 * (1 - (0.6 * k) / len));
      for (let k = rand(1.7, 2.2); k < len; k += rand(0.55, 0.95)) {
        const r2 = radiusKm * rand(0.11, 0.2) * (1 - (0.45 * k) / len),
          p = spot(k).clone();
        if (shielded(p)) continue;
        Deform.add(p, r2, r2 * 0.3, state.t).sea = Earth.isSea(p);
        Earth.scarAt(p, r2 * 1.5, 0.55, 1);
        n++;
      }
    } // the scar is what shows from orbit, where the ground's mesh is too coarse for a hole this small; close up the hole is real
    return n;
  }
  function impactAt(dir, radiusKm, damage, depthKm = radiusKm * 0.2, gouge = false, quiet = false) {
    if (Freeze.brittle && radiusKm > 30 && !shielded(dir)) {
      Freeze.hit(dir, 1);
      return;
    }
    if (shielded(dir)) {
      shieldHit(dir);
      return;
    }
    if (state.phase === 'gone') return;
    hitDir.copy(dir);
    let at = dir;
    felt(B, dir, radiusKm * 0.5);
    Earth.blackout(dir, clamp(radiusKm * 7 + 450, 500, 4200)); // the lights go out far round it
    if (gouge) {
      // ground already torn open: this one rips out a bite beside the last, wider rather than deeper
      const floor = Deform.sample(dir.x, dir.y, dir.z, _hs).cut;
      if (floor > 250) {
        at = side(dir, (radiusKm * rand(0.45, 0.8)) / R);
        radiusKm *= rand(0.7, 1.05);
        depthKm *= clamp(1 - floor / 5200, 0.05, 1);
      }
    }
    const c = Deform.add(at, radiusKm, depthKm, state.t, false, gouge);
    if (!gouge && !c.through && Deform.sample(dir.x, dir.y, dir.z, _hs).cut > R * 0.95) Deform.dig(c, R * 2, state.t);
    c.sea = Earth.isSea(dir); // the last of the way: it comes out the other side
    if (c.through && !c.tube) {
      c.tube = true;
      Earth.addTunnel(c);
    }
    // the ground round the hole sags into it, and these dents add up
    if (radiusKm > 30) Deform.mold(at, radiusKm * 2.2, depthKm * 0.35, state.t).sea = c.sea;
    let spray = 0;
    if (!gouge && !quiet && !B.gas && radiusKm >= 150 && radiusKm <= 1000 && !c.through && Deform.list.length < 420)
      spray = ejecta(at, radiusKm);
    B.Sea.hit(at, radiusKm);
    // seen from low down: water stands up kilometres high
    if (c.sea && !SPLASH_OLD && B.Surf && radiusKm < 90 && B.eye.length() - R < 60 + radiusKm * 40) B.Surf.fx.big(at, radiusKm);
    if (!quiet && radiusKm > 20) {
      // white-hot drops, flung out in curves that fall back round the hole
      const sp = 520 * Math.pow(radiusKm / 100, 0.42);
      Energy.spark(gnd(at), at, Math.min(150, 16 + radiusKm * 0.2), sp, {
        size: clamp(9 + radiusKm * 0.035, 9, 34),
        life: 1.9,
        wide: 1.05,
        g: sp * 0.9,
      });
      if (!STRIKE_OLD) {
        // the instant of the hit: a ragged star of white heat, there and gone, never bigger than its own crater's sweep
        const p = gnd(at).addScaledVector(at, radiusKm * 0.4),
          big = clamp(radiusKm * 4.2, 260, 3000),
          seed = Math.random();
        let t = 0;
        items.push({
          update(dt) {
            t += dt / 0.42;
            if (t >= 1) return false;
            const k = (1 - t) * (1 - t);
            Energy.flare(0, p, big * (0.45 + 0.55 * Math.sqrt(t)), [1, 0.42, 0.08], k, 0, seed);
            Energy.flare(0, p, big * 0.5 * (0.5 + 0.5 * t), [1, 0.75, 0.35], k, 0, seed + 0.4);
          },
        });
      }
    }
    if (radiusKm > 0.8) B.Lava.hit(at, radiusKm, gouge ? 1.2 : 1);
    Earth.invalidate(at, (radiusKm * (radiusKm > 545 || spray ? 5.3 : 3.7)) / R);
    Fire.ignite(dir, Math.max(0.03, (radiusKm * 1.5) / R), 1, state.t); // the crater and its rim catch at once
    if (gouge)
      // the planet cracker sets half the planet alight, sea and all
      Fire.bleed(at, (radiusKm * 1.3) / R, 1.5, state.t, { fuel: 4, sea: true, tau: 11 });
    else if (radiusKm > 25)
      // from there it bleeds outwards, further the bigger the hit
      Fire.bleed(at, (radiusKm * 1.3) / R, 0.05 + (radiusKm * 3.6) / R, state.t, { fuel: 1.5 + radiusKm / 400, tau: 5 + radiusKm / 130 });
    if (radiusKm > 30) {
      Earth.scarAt(dir, radiusKm, 1, 1);
      Earth.scarAt(dir, radiusKm * 2.2, 0.35, 0.5);
    } // the orbit-scale mark
    if (radiusKm > 640 && !quiet) Anti.start(dir, radiusKm); // the shock goes on through the world, and comes out on the far side
    fireball(dir, radiusKm * 1.3);
    shock(dir, gouge ? R * 3 : radiusKm * 9, undefined, gouge ? 1.3 : clamp(0.45 + radiusKm / 700, 0, 1.1), radiusKm * 0.8);
    Weather.hit(dir, radiusKm);
    boom(dir, radiusKm);
    if (B.gas) {
      for (let k = 0; k < 14; k++) {
        const d = _b.randomDirection().addScaledVector(dir, 0.9).normalize();
        Billow.add(
          _a.copy(gnd(dir)).addScaledVector(d, radiusKm * 0.5),
          _e.copy(d).multiplyScalar(rand(160, 620)),
          radiusKm * 0.12,
          radiusKm * rand(0.25, 0.6),
          rand(1.6, 3.6),
          rand(0.35, 0.9),
          1.1,
          rand(0.5, 1.3),
        );
      }
    } else if (radiusKm > 30 && state.phase === 'alive') {
      const D = rubble(),
        n = Math.min(MOBILE ? 14 : 26, 6 + radiusKm / 25); // blocks of crust thrown out of the hole
      for (let k = 0; k < n; k++) {
        const d = _b.randomDirection().addScaledVector(dir, 1.1).normalize();
        D.spawn(
          _a
            .copy(dir)
            .multiplyScalar(R + 20 + Math.max(-R * 0.9, Earth.groundAt(dir)))
            .addScaledVector(d, radiusKm * 0.5),
          _e.copy(d).multiplyScalar(rand(90, 330)),
          Math.min(210, radiusKm * rand(0.07, 0.24)),
          1,
        );
      }
    }
    const near = clamp(1 - (eye.distanceTo(gnd(dir)) - radiusKm) / (radiusKm * 40 + 200), 0, 1); // how much the camera feels it
    state.shake = Math.max(state.shake, 0.7 * near);
    hurt(damage);
  }

  // w: beam width, r: radius on the ground (km), dig: narrow bore, mold: the wide dent round it (km/s)
  const BEAMS = {
    laser: { col: [6, 1.2, 0.5], w: 1, r: 150, dig: 1100, mold: 130, fire: 0.06, hurt: 0.02 },
    powerful: { col: [6, 3, 0.7], w: 1.9, r: 250, dig: 1300, mold: 210, fire: 0.09, hurt: 0.033 },
    mega: { col: [6, 4, 1.6], w: 3.2, r: 380, dig: 1500, mold: 300, fire: 0.13, hurt: 0.05 },
    cryo: { col: [1.6, 4, 6], w: 1.4, r: 170, dig: 0, mold: 70, cold: true, hurt: 0.01 },
    arc: { col: [1.8, 3, 6], w: 0.8, r: 90, dig: 0, mold: 420, fire: 0.04, hurt: 0.02, jag: 0.09 },
  };
  // shields: one over the whole planet, or domes over a patch. While one is up, nothing you fire there reaches the
  // ground
  const SHIELD_R = R * 1.06,
    shields = [];
  const shielded = dir => shields.some(s => !s.dir || s.dir.dot(dir) > s.cos);
  function shieldHit(dir) {
    const at = dir.clone().multiplyScalar(SHIELD_R * 1.002);
    Energy.spark(at, dir, 26, 900, { col: [0.35, 0.8, 1], cold: true, size: 13, life: 0.8, wide: 1.6 });
    for (let i = 0; i < 3; i++) Energy.crawl(dir, SHIELD_R * 1.003, 0.16, 12, [0.35, 0.8, 1], 0.4, SHIELD_R * 1.003);
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), glow(1.2, 3.4, 5));
    m.quaternion.setFromUnitVectors(new V3(0, 0, 1), dir);
    group.add(m);
    const p = dir.clone().multiplyScalar(SHIELD_R * 1.004);
    let t = 0;
    items.push({
      update(dt) {
        t += dt / 0.9;
        m.scale.setScalar(900 * (0.15 + t));
        rel(m, p);
        m.material.uniforms.uK.value = (1 - t) * (1 - t);
        if (t >= 1) {
          group.remove(m);
          return false;
        }
      },
    });
  }
  function raiseShield(dir, ang, secs, col) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 40, 0, Math.PI * 2, 0, ang),
      new THREE.ShaderMaterial({
        uniforms: { uK: { value: 0 }, uCol: { value: new V3(...col) }, uT: { value: 0 }, uEdge: { value: ang } },
        transparent: true,
        depthWrite: false,
        ...GLOW,
        side: THREE.FrontSide,
        vertexShader:
          LOG_PARS_V +
          `
varying vec3 vP, vN, vV;
void main(){
  vP=position;
  vN=normalMatrix*normal;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `uniform float uK, uT, uEdge; uniform vec3 uCol; varying vec3 vP, vN, vV; void main(){ ` +
          LOG_F +
          ` float f=1.0-abs(dot(normalize(vN),normalize(vV))), th=acos(clamp(normalize(vP).y,-1.0,1.0));
  float bands=smoothstep(0.9,1.0,abs(sin(th*26.0-uT*1.5)))*0.12, edge=uEdge<3.0 ? smoothstep(uEdge-0.05,uEdge,th) : 0.0;
  gl_FragColor=vec4(uCol*(0.05+pow(f,3.0)*0.8+bands+edge)*uK,1.0);
  }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    if (dir) m.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir);
    group.add(m);
    const S = { dir: dir && dir.clone(), cos: Math.cos(ang) };
    shields.push(S);
    let t = 0;
    items.push({
      update(dt) {
        t += dt;
        m.position.copy(eye).negate();
        m.scale.setScalar(SHIELD_R);
        m.material.uniforms.uT.value = t;
        m.material.uniforms.uK.value = Math.min(1, t * 2, Math.max(0, (secs - t) / 1.5));
        if (t > secs || state.phase !== 'alive') {
          shields.splice(shields.indexOf(S), 1);
          group.remove(m);
          return false;
        }
      },
    });
  }
  // a jagged bolt between two points, for the ion storm and the plasma orb
  function bolt(a, b, w, col, life, o) {
    if (!STRIKE_OLD) {
      const top = Math.max(...col);
      return Energy.bolt(
        a,
        b,
        w,
        col.map(v => v / top),
        life,
        o,
      );
    }
    const g = new THREE.Group(),
      n = 9,
      pts = [],
      d = b.clone().sub(a),
      L = d.length();
    for (let i = 0; i <= n; i++)
      pts.push(
        a
          .clone()
          .addScaledVector(d, i / n)
          .addScaledVector(new V3().randomDirection(), i && i < n ? L * 0.06 : 0),
      );
    const mat = glow(...col);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(cyl, mat),
        v = pts[i + 1].clone().sub(pts[i]),
        l = v.length();
      m.frustumCulled = false;
      m.position.copy(pts[i]).addScaledVector(v, 0.5).sub(a);
      m.quaternion.setFromUnitVectors(new V3(0, 1, 0), v.normalize());
      m.scale.set(w, l, w);
      g.add(m);
    }
    group.add(g);
    let t = 0;
    items.push({
      update(dt) {
        t += dt / life;
        rel(g, a);
        mat.uniforms.uK.value = (1 - t) * (0.6 + 0.4 * Math.random());
        if (t >= 1) {
          group.remove(g);
          return false;
        }
      },
    });
  }
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  // a ship of the fleet: the Dagger model on its own node, sized in km
  function craft(km) {
    if (!Ship.model) return null;
    const n = new THREE.Group(),
      m = cloneModel(Ship.model);
    m.traverse(o => {
      o.frustumCulled = false;
    });
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m),
      s = box.getSize(new V3());
    n.add(m);
    m.position.set(0, 0, 0);
    n.scale.setScalar(km / Math.max(s.x, s.y, s.z));
    m.add(makeThrust(1.6, 1));
    group.add(n);
    return n;
  }
  const _hs = { cut: 0, rim: 0, burn: 0, r: 0 };
  const crackCrust = makeCrust({
    Earth,
    Deform,
    Fire,
    Cutter,
    state,
    items,
    shielded,
    shieldHit,
    impactAt,
    planFracture,
    get plan() {
      return plan;
    },
    get iced() {
      return iced;
    },
  });
  const side = (dir, ang) => {
    const a = new V3().randomDirection().cross(dir).normalize();
    return dir.clone().applyAxisAngle(a, ang);
  }; // a point that far away, any way round
  const later = (s, fn) =>
    items.push({
      update(dt) {
        if ((s -= dt) > 0) return;
        fn();
        return false;
      },
    });
  /** set the fire of re-entry round a falling body: where it is, which way it goes, how big, how hot */
  function ablaze(f, p, v, size, k) {
    f.set(k);
    if (k <= 0.015) return;
    rel(f.mesh, p);
    f.mesh.quaternion.setFromUnitVectors(_ez, v);
    f.mesh.scale.setScalar(size);
  }
  const _ez = new V3(0, 0, 1);
  const Weapons = makeWeapons({
    Energy,
    bite2,
    rockMat,
    group,
    B,
    Earth,
    items,
    _a,
    rel,
    _b,
    ablaze,
    eye,
    struck,
    state,
    touch,
    impactAt,
    BEAMS,
    shielded,
    gnd,
    _bf,
    camQ,
    orbit,
    clearWay,
    SHIELD_R,
    beamEnd,
    shieldHit,
    HOMEW,
    shock,
    Deform,
    Lava,
    Fire,
    Weather,
    hurt,
    later,
    fireball,
    diskMat,
    _hs,
    rubble,
    boom,
    side,
    Billow,
    bolt,
    craft,
    _be,
    shields,
    raiseShield,
    Core,
    planFracture,
    crackCrust,
    get hitDir() {
      return hitDir;
    },
    get ball() {
      return ball;
    },
    get smash() {
      return smash;
    },
    get Freeze() {
      return Freeze;
    },
    get Peel() {
      return Peel;
    },
    get Ruin() {
      return Ruin;
    },
    get _e() {
      return _e;
    },
    get _c() {
      return _c;
    },
    get _d() {
      return _d;
    },
    get plan() {
      return plan;
    },
  });

  /* ---------- the end ---------- */
  const ball = new THREE.SphereGeometry(1, 48, 32);
  /** the end of a world: burning gas bursts out through the gaps between the pieces, first in jets and then in rolling
      billows that turn to smoke */
  function startBlast() {
    if (iced) {
      B.Waves.pulse(_a.set(0, 0, 0), 0.8);
      return;
    }
    if (COLD) {
      B.Waves.pulse(_a.set(0, 0, 0), 0.45);
      return;
    } // nothing burns there: the dust says it all
    _a.set(0, 0, 0);
    B.Waves.pulse(_a, 1.5);
    B.Waves.pulse(_a, 1.0, 0.5); // two ripples, one after the other
    const gap = new V3(),
      p = new V3(),
      v = new V3(),
      big = MOBILE ? 50 : 84;
    let t = 0,
      due = big;
    const vent = (from, sp, jet, delay) => {
      if (!chunks || !chunks.length) return;
      const A = chunks[(Math.random() * chunks.length) | 0];
      let best = null,
        bd = -2;
      gap.copy(A.off).normalize(); // a gap: halfway between a piece and one of its neighbours
      for (let k = 0; k < 7; k++) {
        const C = chunks[(Math.random() * chunks.length) | 0];
        if (C === A) continue;
        const d = v.copy(C.off).normalize().dot(gap);
        if (d > bd && d < 0.995) {
          bd = d;
          best = C;
        }
      }
      if (best) gap.add(v.copy(best.off).normalize()).normalize();
      gap.addScaledVector(v.randomDirection(), 0.12).normalize();
      p.copy(gap).multiplyScalar(R * from);
      v.copy(gap).multiplyScalar(R * sp);
      if (jet) Billow.add(p, v, R * 0.05, R * rand(0.13, 0.22), rand(1.3, 2.4), rand(0.95, 1.25), rand(1.6, 2.8), 1.1, delay);
      else Billow.add(p, v, R * rand(0.07, 0.12), R * rand(0.24, 0.42), rand(2.2, 4.6), rand(0.75, 1.1), 0, 1.3, delay);
    };
    for (let i = 0; i < big; i++) vent(rand(0.8, 1.0), i & 1 ? rand(0.9, 1.7) : rand(0.35, 0.8), i & 1, rand(0, 0.35));
    items.push({
      update(dt) {
        t += dt;
        due += dt * (MOBILE ? 16 : 28) * Math.exp(-t / 2.2);
        while (due >= big + 1) {
          due -= 1;
          vent(rand(0.35, 0.85), rand(0.2, 0.7), Math.random() < 0.35, 0);
        }
        if (t > 7) return false;
      },
    }); // then what is left inside goes on burning off
  }
  // where the ship is, for the strike view: a green dot that stays the same size on screen
  const marker = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x4dff88 }));
  marker.visible = false;
  group.add(marker);
  function showShip(where, on) {
    marker.visible = on;
    if (!on) return;
    const pos = B.toLocal(where, _c);
    marker.position.subVectors(pos, eye);
    marker.scale.setScalar(marker.position.length() * 0.008 * (1 + 0.25 * Math.sin(state.t * 5)));
  }
  const Doom = makeDoom(B, group),
    COLD = Doom.cold,
    END = 9.2;
  if (B.solid) B.Lava.hit = () => {}; // no lava wells up from a wound
  Earth.U.uCold.value = COLD ? 1 : 0; // END: the cracks open for five seconds, then it heaves and holds together a little longer
  let iced = false; // it is breaking as ice does (freeze.js)
  let ignite = 5.2,
    crackT = 0, // seconds the fire takes to run round the world; crackT counts up to 0 while it does, then the cracks open
    chunks = null,
    core = null,
    goneT = 0,
    debris = null;
  const FAR = R * 22,
    SOLID = B.solid, // the comet: rock right through. No core is left, nothing pulls the pieces back and nothing eats them
    HEART = SOLID ? 0 : Core.CORE_R,
    GM = SOLID ? 0 : 7.5e8,
    MAX_PIECES = MOBILE ? 105 : 220,
    _c = new V3(); // the core's pull, km3/s2: slow pieces fall back, fast ones escape
  function rubble() {
    if (!debris) {
      debris = new Debris(group, Earth.U.tGround, SUNW, eye);
      debris.iced = iced;
      debris.onEnd = i => {
        if (dust) dust.puff(_d.fromArray(debris.p, i * 3), _e.fromArray(debris.v, i * 3).multiplyScalar(0.8), debris.size[i] * 3.2);
      }; // a loose rock ends as dust too, or as a spark in the core
      debris.onSwallow = i => {
        if (state.phase !== 'gone' || debris.size[i] < 50) return;
        _d.fromArray(debris.p, i * 3);
        for (let k = 0; k < 2; k++)
          Embers.add(
            _d,
            _e.copy(_d).normalize().multiplyScalar(rand(80, 420)).addScaledVector(_c.randomDirection(), 200),
            rand(28, 60),
            rand(0.8, 2.2),
          );
      };
    }
    return debris;
  }
  /* How a piece ends. One that falls into the core is eaten from the side that touches it, in about a second, in fire.
     One that is left to itself crumbles to dust, small ones first. The largest few are left, so there is still
     something to fly through. */
  const KEEP = 7,
    ends = { core: 0, dust: 0 };
  function doom(P, secs, hot, dir) {
    if (P.doom) return;
    ends[hot > 0.5 ? 'core' : 'dust']++;
    P.splitAt = 1e9;
    P.doom = { t: 0, k: 0, secs, hot, spit: 0, dir: dir.clone(), D: V4() };
  }
  function lastOf(P) {
    let bigger = 0;
    for (const Q of chunks) if (Q !== P && !Q.doom && Q.rad >= P.rad) bigger++;
    return bigger < KEEP;
  }
  /** false once it is gone */
  function eaten(P, dt) {
    const d = P.doom;
    d.t += dt;
    d.k = d.t / d.secs;
    if (d.k >= 1) return false;
    if (d.k > 0.35) P.m.layers.disable(LAYER); // no shadow any more
    if (d.hot > 0.5) d.dir.copy(P.off).normalize().negate();
    const l = _w
      .copy(d.dir)
      .applyQuaternion(_qi.copy(P.m.quaternion).invert())
      .multiplyScalar(R / P.rad);
    d.D.set(l.x, l.y, l.z, l.dot(P.c));
    P.m.scale.setScalar(1 - 0.22 * d.k * d.k);
    d.spit += dt * (d.hot > 0.5 ? 16 : 26) * clamp(P.rad / 1500, 0.5, 2);
    while (d.spit >= 1) {
      d.spit -= 1;
      const k = ((Math.random() * P.nv) | 0) * 3;
      _w.set(P.pos[k], P.pos[k + 1], P.pos[k + 2]).applyQuaternion(P.m.quaternion);
      const out = _w2.copy(_w).normalize();
      _w.add(P.off);
      if (d.hot > 0.5) {
        const n = _d.copy(P.off).normalize();
        if (_w.dot(n) > Core.CORE_R + P.rad * 0.7) continue;
        _w.setLength(Math.max(_w.length(), Core.CORE_R * 1.01)); // where it meets the core
        Billow.add(
          _w,
          _e.copy(n).multiplyScalar(rand(150, 520)).addScaledVector(_c.randomDirection(), 260),
          P.rad * 0.1,
          P.rad * rand(0.22, 0.42) + 60,
          rand(0.7, 1.5),
          rand(0.8, 1.15),
          Math.random() < 0.4 ? 1.3 : 0,
          1.6,
        );
        for (let i = 0; i < 3; i++)
          Embers.add(
            _w,
            _e.copy(n).multiplyScalar(rand(120, 700)).addScaledVector(_c.randomDirection(), 300),
            rand(32, 80),
            rand(1.4, 3.6),
          );
      } else {
        dust.puff(_w, _e.copy(P.v).addScaledVector(out, rand(20, 110)), P.rad * rand(0.16, 0.3) + 60);
        if (crumbs && Math.random() < 0.5)
          crumbs.spawn(
            _w,
            _e.copy(P.v).addScaledVector(out, rand(30, 160)).addScaledVector(_c.randomDirection(), 40),
            rand(18, 70),
            Math.max(0, 0.6 - goneT / 14),
            rand(0.6, 1.6),
          );
      }
    }
    return true;
  }
  /** each piece shares one material, so what is its own is set just before it is drawn */
  function dress() {
    const d = this.userData.P.doom,
      near = eye.distanceTo(this.userData.P.off) < this.userData.P.rad * 1.6;
    this.material = d || near || Deform.tunnels.length ? chunkMat : chunkQuick; // from the next frame on
    const U = chunkMat.uniforms,
      k = d ? Math.max(1e-4, d.k) : 0;
    if (U.uGone.value === k) return;
    U.uGone.value = k;
    if (d) {
      U.uGoneHot.value = d.hot;
      U.uGoneD.value.copy(d.D);
    }
    chunkMat.uniformsNeedUpdate = chunkQuick.uniformsNeedUpdate = true;
  }
  function shatter(P) {
    if (P.doom) return;
    if (P.gen < 5 && P.part.nTri > 24 && chunks.length < MAX_PIECES) {
      P.kidSites = P.gen < 2 ? P.kidSites : null;
      P.splitAt = 0;
    }
  }
  function burst(at, n, vel, count, heat) {
    // rubble thrown from a point of impact
    for (let k = 0; k < count; k++) {
      const d = new V3().randomDirection().addScaledVector(n, 0.3).normalize();
      debris.spawn(_d.copy(at).addScaledVector(d, 40), _e.copy(vel).addScaledVector(d, rand(40, 220)), rand(40, 170), heat, rand(3.5, 10));
    }
  }
  const _d = new V3(),
    _e = new V3();
  const { chunkMat, chunkQuick } = makeChunkMats(Earth);
  /* The planet breaks the way rock-smasher breaks a rock (its fracture code, unmodified): Voronoi sites crowd
   round the point of impact, so shards are small there and big far away; and the first big pieces go on
   breaking as they fly apart. */
  let hitDir = new V3(1, 0, 0);
  const N1 = 20,
    N2 = 100;
  /** wear a piece down at a point (km, piece space) and remember it, so it is still there when the piece breaks */
  function bite(P, at, rr, depth) {
    if (!dent(P, at, rr, depth)) return false;
    P.dents.push({ at: at.clone().divideScalar(R).add(P.c), rr, depth });
    if (P.dents.length > 40) P.dents.shift();
    return true;
  }
  /** the same at a point in the world: the nearest bit of the piece's surface gives way */
  const _qi = new THREE.Quaternion(),
    _w = new V3(),
    _w2 = new V3();
  const toPiece = (P, p, out) => out.copy(p).sub(P.off).applyQuaternion(_qi.copy(P.m.quaternion).invert());
  function biteAt(P, p, rr, depth) {
    toPiece(P, p, _w);
    if (ballHitsMesh(P, _w, rr * 2, _w2)) bite(P, _w2, rr, depth);
  }
  /** a projectile against the wreckage: ball against triangles. It gouges the piece, knocks it, and breaks it. True if
      it hit */
  function struck(p, r, v, power) {
    if (!chunks || state.phase !== 'gone') return false;
    for (const P of chunks) {
      if (P.doom || P.off.distanceTo(p) > P.rad + r) continue;
      toPiece(P, p, _w);
      if (!ballHitsMesh(P, _w, r, _w2)) continue;
      const at = _w2.clone(),
        world = at.clone().applyQuaternion(P.m.quaternion).add(P.off),
        n = world.clone().sub(P.off).normalize();
      bite(P, at, Math.max(500, power * 3), Math.min(P.rad * 0.35, power * 1.6));
      P.v.addScaledVector(v, 90 + power * 0.6);
      P.w = Math.min(1.2, P.w + 0.2);
      burst(world, n, P.v, 12, 1);
      flashAt(world, Math.min(900, 200 + power * 2));
      for (let i = 0; i < 5; i++)
        dust.puff(world, _e.copy(P.v).addScaledVector(n, rand(30, 160)).addScaledVector(_d.randomDirection(), 60), rand(150, 320));
      if (power > 90) shatter(P);
      return true;
    }
    return false;
  }
  /** which piece is under the finger, and where: a point in the world, or null */
  function pickPiece(origin, dir) {
    dir = B.inw(dir);
    if (!chunks) return null;
    let best = Infinity;
    const ray = new THREE.Ray();
    for (const P of chunks) {
      if (P.doom) continue;
      _w.copy(P.off).sub(origin);
      const k = _w.dot(dir);
      if (k < 0 || _w.lengthSq() - k * k > P.rad * P.rad) continue;
      toPiece(P, origin, ray.origin);
      ray.direction.copy(dir).applyQuaternion(_qi);
      const d = rayHitsMesh(P, ray);
      if (d < best) {
        best = d;
        best_.P = P;
      }
    }
    return best < Infinity ? { P: best_.P, at: origin.clone().addScaledVector(dir, best) } : null;
  }
  const best_ = { P: null };
  /** fire at a piece of the wreckage: a rock from beside the camera, led to where the piece will be */
  function shootPiece(hit, size = 160) {
    const m = new THREE.Mesh(rockGeo(), rockMat.clone());
    m.material.uniforms.tRock = tRock;
    m.material.uniforms.uSun = SUNW;
    m.material.uniforms.uHot.value = 0.6;
    m.frustumCulled = false;
    m.scale.setScalar(size);
    group.add(m);
    const T = 1.1,
      p = eye.clone().addScaledVector(new V3().randomDirection(), 700).addScaledVector(_a.copy(hit.at).sub(eye).normalize(), 900),
      v = hit.at.clone().addScaledVector(hit.P.v, T).sub(p).divideScalar(T),
      vn = v.clone().normalize();
    let t = 0;
    m.material.uniforms.uVel.value.copy(vn);
    items.push({
      update(dt) {
        t += dt;
        let hitIt = false;
        const n = Math.max(1, Math.ceil((v.length() * dt) / (size * 1.5)));
        for (let i = 0; i < n && !hitIt; i++) {
          p.addScaledVector(v, dt / n);
          hitIt = struck(p, size, vn, size);
        }
        rel(m, p);
        m.rotateX(dt * 3);
        if (hitIt || t > 4) {
          group.remove(m);
          m.material.dispose();
          return false;
        }
      },
    });
  }
  /** the place where a beam bites, for this step: tongues of hot gas, a spray of sparks, a glow. n: out of the ground */
  let spit2 = 0;
  function bite2(p, n, kind, dt) {
    const K = BEAMS[kind],
      Y = RAYS[kind],
      size = 280 + K.r * (K.cold ? 2.0 : 2.8),
      at = _bite.copy(p).addScaledVector(n, K.r * 0.25);
    Energy.flare(0, at, size * (0.92 + 0.16 * Math.random()), Y.col, 1, 0, 0.13);
    Energy.flare(0, at, size * 0.55, Y.col2, 0.9, 0, 0.61);
    if (K.cold)
      for (let i = 0; i < 2; i++) {
        const far = (state.t * 0.55 + i * 0.5) % 1;
        Energy.flare(4, at, size * (1.1 + 1.6 * far), [0.45, 0.8, 1], 0.4, far, i * 0.37);
      }
    spit2 += dt * (K.cold ? 60 : 110 + 40 * K.w);
    const m = Math.floor(spit2),
      v = 1000 + K.r * 3;
    spit2 -= m;
    if (!m) return;
    if (K.cold) Energy.spark(at, n, m, v * 0.8, { col: [0.7, 0.93, 1], cold: true, size: 14, life: 1.4, wide: 1.3, g: v * 0.5 });
    else if (kind === 'arc') Energy.spark(at, n, m, v * 1.2, { col: [0.55, 0.7, 1], cold: true, size: 13, life: 0.7, wide: 1.5 });
    else Energy.spark(at, n, m, v, { col: Y.col2, size: 13 + 4 * K.w, life: 1.5, wide: 0.8, g: v * 0.8 });
  }
  const _bite = new V3();
  /** a beam held on a piece: it eats in, and now and then the piece gives */
  function burnPiece(hit, dt) {
    if (!hit) return;
    hit.P.burnT = (hit.P.burnT || 0) + dt;
    hit.P.bAcc = (hit.P.bAcc || 0) + dt;
    if (hit.P.bAcc < 0.1) return;
    hit.P.bAcc = 0;
    biteAt(hit.P, hit.at, 520, 70);
    dust.puff(hit.at, hit.P.v, 160);
    if (Math.random() < 0.3) burst(hit.at, _d.copy(hit.at).sub(hit.P.off).normalize(), hit.P.v, 2, 1);
    if (hit.P.burnT > 2.2) {
      hit.P.burnT = 0;
      shatter(hit.P);
    }
  }
  function beamPiece(hit, dt, camera, kind) {
    const B = Weapons.beam;
    if (!hit) {
      if (B) B.visible = false;
      return;
    }
    if (!B) {
      Weapons.laser(new V3(1, 0, 0), 0, camera, kind);
      return;
    }
    const K = BEAMS[kind],
      from = eye.clone().addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.25),
      d = hit.at.clone().sub(from),
      bw = 34 * K.w;
    layRay(setRay(B, kind), from, hit.at, bw, 1, eye, state.t);
    bite2(hit.at, d.normalize().negate(), kind, dt);
    burnPiece(hit, dt * K.w);
  }
  /* wear: pieces crumble as they go. Each crumb leaves a small bite behind it, and within a second or two is dust */
  let dust = null,
    crumbs = null,
    wear = 0;
  function crumble(dt) {
    wear += dt * (MOBILE ? 135 : 210) * (0.2 + Math.exp(-goneT / 18));
    let bites = MOBILE ? 3 : 5,
      n = Math.min(5, wear | 0);
    wear = Math.min(wear - n, 5);
    while (n-- > 0 && chunks.length) {
      let P = chunks[(Math.random() * chunks.length) | 0];
      const Q = chunks[(Math.random() * chunks.length) | 0];
      if (Q.rad > P.rad) P = Q;
      if (P.doom) continue;
      let k = 0,
        far = -1;
      for (let i = 0; i < 3; i++) {
        const q = ((Math.random() * P.nv) | 0) * 3,
          d = P.pos[q] ** 2 + P.pos[q + 1] ** 2 + P.pos[q + 2] ** 2;
        if (d > far) {
          far = d;
          k = q;
        }
      } // corners and edges go first
      const at = _w.set(P.pos[k], P.pos[k + 1], P.pos[k + 2]).clone(),
        size = rand(22, 80),
        out = _d.copy(at).normalize().applyQuaternion(P.m.quaternion),
        world = _e.copy(at).applyQuaternion(P.m.quaternion).add(P.off);
      crumbs.spawn(
        world,
        _c.copy(P.v).addScaledVector(out, rand(25, 130)).addScaledVector(_b.randomDirection(), 30),
        size,
        Math.max(0, 0.7 - goneT / 14),
        rand(0.7, 1.9),
      );
      if (Math.random() < 0.5) dust.puff(world, _c, size * 3);
      if (bites-- > 0) bite(P, at, Math.max(380, P.rad * rand(0.14, 0.3)), P.rad * rand(0.03, 0.085) + 15);
    }
    crumbs.update(dt, GM, HEART * 0.97);
    dust.update(dt);
  }
  function pieceFromSoup(part, parent) {
    const J = part.jag,
      nv = J.nv,
      c = new V3(J.c.x, J.c.y, J.c.z),
      rest = new V3(J.rest.x, J.rest.y, J.rest.z),
      uv = J.uv;
    part.jag = null; // made by cut.js
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(J.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(J.nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aSkin', new THREE.BufferAttribute(J.skin, 1));
    g.setAttribute('aQ', new THREE.BufferAttribute(J.q, 3));
    g.setAttribute('aBurn', new THREE.BufferAttribute(J.burn, 1));
    g.setAttribute('aTall', new THREE.BufferAttribute(J.tall, 1));
    const m = new THREE.Mesh(g, chunkMat);
    m.frustumCulled = false;
    m.layers.enable(LAYER);
    group.add(m);
    const P = {
      m,
      part,
      c,
      rest,
      off: new V3(),
      v: new V3(),
      spin: new V3().randomDirection(),
      w: rand(0.05, 0.4),
      gen: parent ? parent.gen + 1 : 1,
      splitAt: 1e9,
      rad: J.rad,
      pos: J.pos,
      nv,
      shed: Math.random(),
      safe: 0,
      dents: [],
    };
    if (parent) {
      P.safe = goneT + 0.8; // a child starts where it sat inside its parent, and is pushed off from the parent's middle
      m.quaternion.copy(parent.m.quaternion);
      const d = c.clone().sub(parent.c).multiplyScalar(R).applyQuaternion(parent.m.quaternion);
      P.off.copy(parent.off).add(d);
      P.v.copy(parent.v).addScaledVector(d.normalize(), rand(60, 260));
      P.w = parent.w * rand(0.8, 2.2);
    } else {
      P.off.copy(c).multiplyScalar(R);
      const out = rest.clone().normalize(),
        facing = Math.max(0, out.dot(hitDir));
      P.v
        .copy(out)
        .multiplyScalar(rand(500, 1500) * (0.35 + rest.length()) * (1 + facing))
        .addScaledVector(new V3().randomDirection(), 220);
    }
    if (parent)
      for (const D of parent.dents) {
        const at = D.at.clone().sub(c).multiplyScalar(R);
        if (at.length() < P.rad + D.rr) bite(P, at, D.rr, D.depth);
      } // the wear on the parent stays on its pieces
    m.position.subVectors(P.off, eye);
    m.userData.P = P;
    m.onBeforeRender = dress;
    g.boundingSphere = new THREE.Sphere(new V3(), P.rad * 1.1);
    m.frustumCulled = !!parent; // the first ones must reach the graphics card before they show // in place from its first frame
    P.dieAt = goneT + (2.2 + (34 * P.rad) / R) * rand(0.7, 1.35);
    if (P.gen < 3 && part.nTri > (P.gen === 1 ? 30 : 160)) {
      P.splitAt = goneT + (P.gen === 1 ? rand(0.4, 2.2) : rand(1.2, 3.6));
      if (P.gen > 1) askKids(P);
    }
    return P;
  }
  /* The break-up is decided the moment the planet starts to fail, not when it bursts. The same Voronoi sites
   are handed to the terrain shader, which draws the glowing cracks exactly where the pieces will part:
   wide cracks between the first pieces, finer ones where those pieces will break again.
   The pattern is repeatable (the same fatal hit gives the same cracks) but never uniform: sites crowd round
   the hit, so cells are small there and large on the far side, and each piece breaks its own way. */
  let plan = null,
    flooding = null;
  const EDGE = MOBILE ? 0.27 : 0.18,
    // how coarse the pieces are, in planet radii: the roughness you see comes from parallax, not from triangles
    FINE = MOBILE ? 0.065 : 0.045;
  function planFracture() {
    const base = new THREE.IcosahedronGeometry(1, MOBILE ? 4 : 6),
      bp = base.attributes.position.array,
      nTri = bp.length / 9,
      soup = new Float32Array(nTri * 3 * STRIDE);
    base.dispose();
    for (let v = 0; v < nTri * 3; v++) {
      const x = bp[v * 3],
        y = bp[v * 3 + 1],
        z = bp[v * 3 + 2];
      soup.set([x, y, z, x, y, z, 0, 0, 0, x, y, z], v * STRIDE);
    } // last three: where the point sits in the whole planet
    const seed =
      1 +
      // from where the fatal hit landed
      (((Math.round(hitDir.x * 40) * 73856093) ^ (Math.round(hitDir.y * 40) * 19349663) ^ (Math.round(hitDir.z * 40) * 83492791)) % 99991);
    plan = { sites: null, kidsOf: null, open: new Set(), idle: [], parts: null, jags: null, ver: -1, asked: -1, wait: 0 };
    Cutter.run(
      'plan',
      { soup, nTri, hit: hitDir.clone().multiplyScalar(0.92).toArray(), seed, n1: Math.min(N1, MOBILE ? 18 : 20), n2: N2, per: 5 },
      r => {
        if (!plan) return;
        plan.parts = r.parts;
        plan.sites = r.sites;
        plan.kidsOf = r.sites.map((_, i) => r.kids.filter(q => q[3] === i));
        const U = Earth.U;
        r.sites.forEach((q, i) => U.uS1.value[i].set(q[0], q[1], q[2]));
        [...r.kids].sort((p, q) => p[3] - q[3]).forEach((q, i) => U.uS2.value[i].set(q[0], q[1], q[2], q[3]));
        let at = 0;
        for (let i = 0; i < 20; i++) {
          U.uKid.value[i * 2] = at;
          at += r.kids.filter(q => q[3] === i).length;
          U.uKid.value[i * 2 + 1] = at;
        }
        U.uN1.value = r.sites.length;
      },
    ); // sorted by piece, so the shader looks only at the sites of the piece it is in
  }
  // The pieces are cut from the planet as it stands, damage and all, while the cracks open; if it is hit again meanwhile
  // they are
  // cut again. The burst waits for a set that is up to date, so nothing changes shape at that moment.
  function prepare(dt) {
    Cutter.tick();
    if (!plan) planFracture();
    if (!plan.parts) return;
    plan.wait -= dt;
    if (plan.asked === Deform.version || plan.wait > 0) return;
    const ver = (plan.asked = Deform.version);
    plan.wait = 0.4;
    Cutter.sync();
    Cutter.run('build', { parts: plan.parts.map(p => ({ soup: p.soup, nTri: p.nTri })), edge: EDGE, fine: FINE }, jags => {
      if (plan) {
        dropAhead();
        plan.jags = jags;
        plan.ver = ver;
      }
    });
  }
  /* While the cracks open, the first pieces are put together one a frame and sent to the graphics card, drawing
     nothing yet, and so is everything else the burst needs. The burst itself then only has to switch them on. */
  function dropAhead() {
    if (plan && plan.ahead)
      plan.ahead.forEach(P => {
        if (P) {
          group.remove(P.m);
          P.m.geometry.dispose();
        }
      });
    if (plan) plan.ahead = [];
  }
  function makePiece(i) {
    const p = plan.parts[i];
    if (!plan.jags[i]) return null;
    p.jag = plan.jags[i];
    const P = pieceFromSoup(p, null);
    P.kidSites = p.kidSites;
    askKids(P);
    return P;
  }
  function ahead() {
    if (!plan || !plan.jags || plan.ver !== Deform.version) return;
    if (!plan.ahead) plan.ahead = [];
    if (plan.ahead.length < plan.parts.length) {
      const P = makePiece(plan.ahead.length);
      if (P) {
        P.m.geometry.setDrawRange(0, 0);
        P.m.position.copy(P.off).sub(eye);
      }
      plan.ahead.push(P);
    } else if (!debris) rubble();
    else if (!dust) {
      dust = new Dust(group, SUNW, eye, B.s);
    } else if (!crumbs) makeCrumbs();
  }
  function makeCrumbs() {
    crumbs = new Debris(group, Earth.U.tGround, SUNW, eye, MOBILE ? 200 : 400);
    crumbs.iced = iced;
    crumbs.onEnd = i => dust.puff(_d.fromArray(crumbs.p, i * 3), _e.fromArray(crumbs.v, i * 3).multiplyScalar(0.7), crumbs.size[i] * 5);
  } // a crumb ends as a puff of dust
  const ending = () => (iced ? 2.9 : END),
    ready = () => plan && plan.jags && (plan.ver === Deform.version || crackT > ending() + 1.6);
  function buildChunks() {
    const A = plan.ahead || [];
    plan.ahead = null;
    return plan.parts
      .map((p, i) => {
        if (i < A.length) {
          if (A[i]) {
            A[i].m.geometry.setDrawRange(0, Infinity);
            A[i].m.frustumCulled = true;
          }
          return A[i];
        }
        return makePiece(i);
      })
      .filter(Boolean);
  }
  /** have a piece's own pieces cut ahead of time, so they are there when it breaks */
  function askKids(P) {
    if (P.asked) return;
    P.asked = true;
    Cutter.run('split', { soup: P.part.soup, nTri: P.part.nTri, c: P.c.toArray(), kidSites: P.kidSites, edge: EDGE, fine: FINE }, kids => {
      P.kids = kids;
    });
  }
  function splitPiece(P) {
    if (P.kids.length < 2) return [P];
    group.remove(P.m);
    P.m.geometry.dispose();
    flashAt(P.off, R * 0.12 * Math.cbrt(P.part.nTri / 200));
    return P.kids.map(p => pieceFromSoup(p, P));
  }
  function flashAt(off, size) {
    if (COLD || iced) {
      if (dust) dust.puff(off, _a.copy(off).normalize().multiplyScalar(60), size * 1.6);
      return;
    }
    Billow.crack(off, _a.copy(off).normalize(), size);
  } // burning gas where a piece breaks
  /** while the fire runs round the world: flames leap along its front, and embers rise off everything already burning */
  let spit = 0,
    waft = 0;
  const _s1 = new V3(),
    _s2 = new V3();
  function burnUp(dt) {
    if (COLD || iced) return;
    const k = 1 + crackT / ignite;
    if (k < 1) {
      spit += dt * (MOBILE ? 17 : 30);
      while (spit >= 1) {
        spit -= 1;
        const a = clamp((k - rand(0.04, 0.16)) / 0.74, 0.02, 1) * Math.PI,
          n = side(hitDir, a); // on the front, all round it
        Billow.add(
          _s1.copy(gnd(n)).addScaledVector(n, 60),
          _s2.copy(n).multiplyScalar(rand(180, 520)).addScaledVector(_d.randomDirection(), 160),
          110,
          rand(330, 620),
          rand(1.1, 2.1),
          rand(0.7, 1.05),
          Math.random() < 0.5 ? 1.1 : 0,
          1.2,
        );
      }
    }
    waft += dt * (MOBILE ? 80 : 200) * clamp(k, 0, 1);
    while (waft >= 1) {
      waft -= 1;
      const n = _s1.randomDirection();
      if (n.angleTo(hitDir) > k * Math.PI * 1.2) continue;
      _s2.copy(n).multiplyScalar(rand(90, 420)).addScaledVector(_d.randomDirection(), 120);
      Embers.add(n.multiplyScalar(R + 20 + Earth.groundAt(n)), _s2, rand(38, 95), rand(2.2, 5));
    }
  }
  /** and off the hot skin of the pieces, for as long as it stays hot */
  function shedEmbers(dt) {
    if (COLD || iced) return;
    const heat = Math.exp(-goneT / 16);
    if (heat < 0.03 || !chunks.length) return;
    waft = Math.min(40, waft + dt * (MOBILE ? 130 : 330) * heat);
    while (waft >= 1) {
      waft -= 1;
      const c = chunks[(Math.random() * chunks.length) | 0],
        k = ((Math.random() * c.nv) | 0) * 3;
      _s1.set(c.pos[k], c.pos[k + 1], c.pos[k + 2]).applyQuaternion(c.m.quaternion);
      _s2.copy(_s1).normalize().multiplyScalar(rand(40, 260)).addScaledVector(_d.randomDirection(), 130).add(c.v);
      Embers.add(_s1.add(c.off), _s2, rand(32, 92), rand(2.5, 6.5));
    }
  }
  function update(dt, camera) {
    state.shake = Math.max(0, state.shake - dt * 1.2);
    Skyglow.update(dt);
    Earth.lamps(dt);
    if (!B.gas) Vacuum.update(dt, PX(camera), Ship.at === B && state.mode === 'flight');
    for (let i = items.length - 1; i >= 0; i--) if (items[i].update(dt) === false) items.splice(i, 1);
    light.position.copy(B.sun).multiplyScalar(10);
    Core.tick(dt);
    B.Waves.update(dt);
    if (B.Gas) B.Gas.update(dt);
    Earth.coolScars(dt);
    Earth.setHeat(Deform.list, state.t);
    if (state.phase !== 'gone') Fire.update(dt, state.t);
    else Fire.fade(dt);
    Earth.settleDirt(dt);
    Billow.update(dt, camera);
    Puff.update(dt, camera);
    Blast.update(dt, camera);
    Energy.update(dt, 1 / PX(camera));
    Earth.thaw(dt);
    Embers.update(dt, state.t, innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 * camera.projectionMatrix.elements[5] * B.s);
    if (state.phase === 'alive') flooding = Deform.flood(dt);
    if (flooding) for (const c of flooding) Earth.invalidate(_a.set(c.x, c.y, c.z), c.a * 2.2);
    for (const c of group.children) if (c.material && c.material.userData.late) c.layers.set(LATE.LAYER);
    Smoke.update(dt, camera, innerHeight * Math.min(devicePixelRatio, 1.5), flooding);
    flooding = null;
    if (debris && state.phase !== 'gone') debris.update(dt, 4e8, groundR); // rubble thrown up by impacts falls back
    if (state.phase === 'cracking') {
      if (iced) {
        if ((plan && plan.parts) || crackT > 0) {
          if (!crackT) Glass();
          crackT += dt;
        }
        state.crack = clamp(0.02 + crackT / 2.4, 0, 1);
        Freeze.ring(crackT);
        prepare(dt);
        ahead();
        state.shake = Math.max(state.shake, 0.25 + 0.4 * state.crack);
      } else {
        crackT += dt;
        state.crack = clamp(crackT / 5, 0, 1);
        prepare(dt);
        ahead();
        if (!COLD) Fire.engulf(clamp(1 + crackT / ignite, 0, 1), state.t, false, hitDir);
        state.shake = Math.max(state.shake, state.crack * (COLD ? 0.5 : 0.8), 0.12);
        burnUp(dt);
        {
          const held = clamp((crackT - (END - 0.75)) / 0.6, 0, 1),
            swell = clamp(crackT / 2.5, 0, 1) * (1 - held);
          Earth.U.uHeave.value = (COLD ? 34 : 105) * swell * swell * (0.35 + 0.65 * clamp((crackT - 3) / 4, 0, 1));
          state.shake *= 1 - 0.7 * held; // it holds its breath
          Doom.before(state.t, clamp(1 + crackT / ignite, 0, 1), state.crack, held, plan && plan.sites, PX(camera));
          if (B.air) state.atmoK = Math.min(state.atmoK, 1 - 0.55 * state.crack);
        }
      }
      if (crackT > ending() && ready()) {
        Earth.U.uHeave.value = 0;
        if (!COLD && !iced) {
          Fire.engulf(1, state.t, true, hitDir);
          Fire.upload();
        }
        state.phase = 'gone';
        goneT = 0;
        chunks = buildChunks();
        rubble();
        if (!dust) dust = new Dust(group, SUNW, eye, B.s);
        if (!crumbs) makeCrumbs();
        if (COLD || iced) for (const c of chunks) c.v.multiplyScalar(iced ? 0.5 : 0.62);
        dust.m.material.uniforms.uIce.value = iced ? 1 : 0;
        if (iced) for (const c of chunks) c.w *= 1.8;
        Ruin.throwPieces(chunks);
        B.wreck = { g: 0, chunks, flash: Doom.flash, cold: COLD || iced, solid: SOLID };
        if (!SOLID) Core.start(group);
        core = true;
        startBlast();
      }
    }
    if (state.phase === 'gone') {
      goneT += dt;
      if (B.wreck) {
        B.wreck.g = goneT;
        B.wreck.chunks = chunks;
      }
      if (iced) Freeze.after(state.t, goneT, PX(camera));
      else Doom.after(state.t, dt, goneT, chunks, PX(camera));
      state.atmoK = Math.min(state.atmoK, Math.max(0, 1 - goneT / 1.5));
      const hot = iced ? 0 : Math.max(0, 1 - goneT / 14) * (SOLID ? 0.08 : COLD ? 0.3 : 1);
      chunkMat.uniforms.uHot.value = hot;
      chunkMat.uniforms.uWarm.value = iced ? 0 : 0.05 + 0.95 * Math.exp(-goneT / 32) * (COLD ? 0.3 : 1);
      if (SOLID) chunkMat.uniforms.uWarm.value = 0;
      {
        const c = iced ? 0 : clamp((goneT - 5) / 45, 0, 1);
        chunkMat.uniforms.uSkinCool.value = SOLID ? 0 : c * c * (3 - 2 * c);
      }
      chunkMat.uniforms.uCrack.value = goneT < 14 ? Math.max(0, 1 - goneT / 14) : 0;
      Cutter.tick();
      let split = 0; // at most one piece breaks per frame, to keep the frame rate
      for (let i = chunks.length - 1; i >= 0; i--) {
        const c = chunks[i];
        if (c.doom) {
          if (!eaten(c, dt)) {
            group.remove(c.m);
            c.m.geometry.dispose();
            chunks.splice(i, 1);
          }
          continue;
        }
        if (goneT > c.dieAt && !split) {
          if (c.v.dot(c.off) < -30 * c.off.length() && c.off.length() < R * (c.rad > R * 0.2 ? 5 : 1.9))
            c.dieAt = goneT + 1; /* on its way down: the core will have it */
          else if (lastOf(c)) c.dieAt = goneT + 5;
          else if (c.splitAt > 1e8 || c.rad < R * 0.16) doom(c, rand(1.5, 2.7), 0.22, _a.randomDirection());
          else c.dieAt = goneT + 1;
          if (c.doom) continue;
        }
        if (goneT > c.splitAt && !c.kids) askKids(c);
        else if (goneT > c.splitAt && !split) {
          split = 1;
          const kids = splitPiece(c);
          if (kids[0] !== c) {
            chunks.splice(i, 1, ...kids);
            continue;
          }
          c.splitAt = 1e9;
        }
        // the pieces that break by themselves leave room for those that break by hitting something
        if (c.splitAt > 0 && c.splitAt < 1e8 && chunks.length >= MAX_PIECES * 0.6) c.splitAt = 1e9;
        if (c.off.lengthSq() > FAR * FAR) {
          group.remove(c.m);
          c.m.geometry.dispose();
          chunks.splice(i, 1);
        }
      } // long gone
      const sdt = dt * Math.min(1, 0.15 + goneT * 0.5);
      for (const c of chunks) {
        // the core's pull, then the core itself
        const r = c.off.length(),
          n = _a.copy(c.off).divideScalar(r || 1),
          reach = HEART + c.rad * 0.4;
        if (GM) c.v.addScaledVector(n, (-GM / Math.max(r * r, Core.CORE_R * Core.CORE_R)) * sdt);
        const vn = c.v.dot(n);
        if (!SOLID && goneT > 1.2 && r < reach && vn < 0) {
          if (!(c.doom && c.doom.hot > 0.5)) {
            const secs = clamp((c.rad / R) * 2.6, 0.45, 1.5);
            if (c.doom) {
              const k = c.doom.k;
              c.doom = null;
              doom(c, secs, 1, n);
              c.doom.t = k * secs;
            } else doom(c, secs, 1, n); // the core takes it
            c.v.addScaledVector(n, -vn - Math.min(-vn, (c.rad * 0.9) / secs));
            burst(_b.copy(n).multiplyScalar(Core.CORE_R * 1.02), n, _e.set(0, 0, 0), 5, 1);
            Billow.crack(_b.copy(n).multiplyScalar(Core.CORE_R), n, clamp(c.rad * 0.35, 120, 900), 1.4);
          } else c.v.addScaledVector(n, -vn * Math.min(1, dt * 1.5)); // sinking in as it burns
        }
        c.off.addScaledVector(c.v, sdt);
        c.m.position.subVectors(c.off, eye);
        c.m.rotateOnAxis(c.spin, c.w * dt);
        // it goes on shedding small rocks from its surface, fast at first and then a trickle
        if (c.doom) continue;
        c.shed += dt * (c.rad / R) * 2.6 * (0.15 + Math.exp(-goneT / 12));
        while (c.shed >= 1) {
          c.shed -= 1;
          const k = ((Math.random() * c.nv) | 0) * 3;
          _a.set(c.pos[k], c.pos[k + 1], c.pos[k + 2]).applyQuaternion(c.m.quaternion);
          const out = _b.copy(_a).normalize();
          _a.add(c.off);
          debris.spawn(
            _a,
            _c.copy(c.v).addScaledVector(out, rand(15, 90)),
            rand(45, 190) * (Math.random() < 0.1 ? 2.2 : 1),
            hot * 0.5,
            rand(4, 12),
          );
        }
      }
      // pieces that run into each other bounce, throw off rubble, and break again
      if (goneT > 1.2)
        for (let i = 0; i < chunks.length; i++) {
          const A = chunks[i];
          if (A.safe > goneT || A.doom) continue;
          for (let j = i + 1; j < chunks.length; j++) {
            const B = chunks[j];
            if (B.safe > goneT || B.doom) continue;
            const rr = (A.rad + B.rad) * 0.5,
              d = _a.subVectors(A.off, B.off),
              l2 = d.lengthSq();
            if (l2 > rr * rr) continue;
            const n = d.divideScalar(Math.sqrt(l2) || 1),
              vr = _b.subVectors(A.v, B.v).dot(n);
            if (vr > -25) continue; // only when closing
            const ma = A.rad ** 3,
              mb = B.rad ** 3,
              J = (-1.35 * vr) / (1 / ma + 1 / mb);
            A.v.addScaledVector(n, J / ma);
            B.v.addScaledVector(n, -J / mb);
            const at = _c.copy(B.off).addScaledVector(n, B.rad * 0.5);
            burst(at, n, _b.copy(A.v).add(B.v).multiplyScalar(0.5), Math.min(12, 3 + -vr / 40), hot * 0.6);
            flashAt(at.clone(), Math.min(A.rad, B.rad) * 0.22);
            biteAt(A, at, A.rad * 0.4, A.rad * 0.09);
            biteAt(B, at, B.rad * 0.4, B.rad * 0.09);
            dust.puff(at, _b, 260);
            A.safe = B.safe = goneT + 0.8;
            shatter(ma < mb ? A : B);
            if (vr < -150) shatter(ma < mb ? B : A);
            A.w = Math.min(1.2, A.w + rand(0, 0.3));
            B.w = Math.min(1.2, B.w + rand(0, 0.3));
            break;
          }
        }
      debris.update(sdt, GM, HEART * 0.97);
      crumble(sdt);
      Core.update(goneT + (iced ? 90 : COLD ? 24 : 0), dt);
      shedEmbers(dt); // the heart of a small cold world has all but set already
    }
  }
  /** the planet was destroyed in destroy mode: leave its wreckage for the flight view */
  function blowUp() {
    if (state.phase === 'gone') return;
    state.integ = 0;
    state.phase = 'cracking';
    crackT = END + 0.1;
  }
  const PX = camera => innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 * camera.projectionMatrix.elements[5];
  const stats = () => ({
    pieces: chunks ? chunks.length : 0,
    tris: chunks ? chunks.reduce((n, c) => n + c.nv / 3, 0) : 0,
    debris: debris ? debris.live : 0,
    cutOn: Cutter.where,
    ends,
  });
  group.add(Smoke.mesh, Billow.mesh, Puff.mesh, Embers.mesh, ...Energy.meshes);
  const Blast = makeBlast({
    B,
    group,
    Earth,
    Deform,
    Energy,
    Billow,
    Puff,
    state,
    items,
    gnd,
    shielded,
    shieldHit,
    hurt,
    burnPiece,
    rubble,
    aim: d => hitDir.copy(d),
  });
  const smash = makeCollide({
    B,
    group,
    items,
    rel,
    eye,
    state,
    hurt,
    shock: (d, s, k) => shock(d, s, undefined, k),
    boom,
    Billow,
    Embers,
    Fire,
    orbit,
    wound(dir, r, depth) {
      hitDir.copy(dir);
      felt(B, dir, r);
      Deform.add(dir, r, depth, state.t, false, true);
      Deform.mold(dir, Math.min(2600, r * 1.9), depth * 0.35, state.t);
      B.Lava.hit(dir, r, 1.3);
      Earth.invalidate(dir, (r * 5.3) / R);
      Earth.scarAt(dir, r, 1, 1);
      Weather.hit(dir, r * 1.2);
      Fire.ignite(dir, (r * 1.4) / R, 2, state.t);
    },
    slay(dir) {
      hitDir.copy(dir);
      state.integ = 1e-6;
      hurt(1);
    },
  });
  const slicer = makeSlice({
    Ship,
    B,
    group,
    items,
    eye,
    state,
    orbit,
    Earth,
    Deform,
    Fire,
    Billow,
    Embers,
    Weather,
    hurt,
    rubble,
    makeRay,
    layRay,
    Energy,
    camQ: () => camQ,
    watched: () => B.watched,
    shock: (d, s, k) => shock(d, s, undefined, k),
    pulse: (d, k) => B.Waves.pulse(gnd(d), k),
    hit(d) {
      hitDir.copy(d);
    },
  });
  /** the comet, steered into this world (comet.js). rk: its radius in true km */
  function cometHit(dir, rk) {
    const r = clamp((rk / B.s) * 9, 380, 1450);
    if (shielded(dir)) {
      shieldHit(dir);
      return;
    }
    impactAt(dir, r, 0.42, r * 0.55);
    shock(dir, R * 3, undefined, 1.4);
    Fire.bleed(dir, 0.5, 2.6, state.t, { fuel: 4, sea: true, tau: 14 });
    state.shake = 1.6;
  }
  /** a sound like glass, out of many small ones (main.js) */
  const Glass = () => {
    if (Freeze.crackle) Freeze.crackle();
  };
  const Anti = makeAntipode({
    B,
    items,
    state,
    orbit,
    Deform,
    Billow,
    Embers,
    Fire,
    ground: Earth.U,
    rubble,
    at: gnd,
    isSea: d => Earth.isSea(d),
    scar: Earth.scarAt,
    remake: Earth.invalidate,
    blow: (d, r, dmg, depth) => impactAt(d, r, dmg, depth, false, true),
  });
  const Freeze = (B.Freeze = makeFreeze({
    B,
    group,
    items,
    state,
    Fire,
    ground: Earth.U,
    set() {
      B.Lava.clear();
      Earth.blackout(hitDir, 1);
    },
    shatter(d) {
      hitDir.copy(d);
      iced = B.iced = true;
      plan = null;
      Fire.quench(d, 3.3, 1);
      if (debris) debris.iced = true;
      if (crumbs) crumbs.iced = true;
      state.integ = 0;
      state.phase = 'cracking';
      crackT = 0;
      ignite = 0.001;
      planFracture();
      shock(d, R * 3, [0.6, 0.85, 1.1], 1.2);
      B.Waves.pulse(gnd(d), 1.2);
      state.shake = 1.2;
    },
  }));
  const Peel = B.gas
    ? makePeel({
        B,
        group,
        items,
        state,
        orbit,
        Earth,
        Ship,
        Billow,
        Embers,
        hurt() {
          state.integ = Math.max(0.1, state.integ - 0.19);
        },
      })
    : null;
  const Vacuum = (B.Vacuum = makeVacuum({ B, group, state, ground: Earth.U, isSea: d => Earth.isSea(d) }));
  const Skyglow = makeSkyglow(B, group);
  const Ruin = makeRuin({
    B,
    group,
    items,
    state,
    orbit,
    HEALTH,
    ground: Earth.U,
    now: () => state.t,
    px: () => (innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5) / Math.tan(0.52),
    hurt,
    die(d) {
      hitDir.copy(d);
      Fire.order = null;
      state.integ = 1e-6;
      hurt(1);
    },
    close(d) {
      shock(d, R * 3, [1, 0.5, 0.15], 1.3);
      B.Waves.pulse(gnd(d), 1.1);
      state.shake = Math.max(state.shake, 1.3);
      if (B.closed) B.closed();
      for (let k = 0; k < (MOBILE ? 26 : 44); k++) {
        const v = new V3().randomDirection().multiplyScalar(0.55).addScaledVector(d, 1).normalize();
        Billow.add(
          gnd(d).clone().addScaledVector(d, 60),
          v.multiplyScalar(rand(500, 1900)),
          160,
          rand(420, 900),
          rand(1.6, 3.4),
          rand(0.9, 1.25),
          k & 1 ? 1.8 : 0,
          1.3,
          rand(0, 0.35),
        );
      }
    },
    ship(da, w) {
      if (Ship.at === B && Ship.alt < 60 && w > 0.35 && !Ship.toss) Ship.blast(0.9, Ship.pos.clone().sub(B.C).normalize(), B.R * 0.12);
    },
  });
  Ruin.parts;
  Doom.parts;
  Freeze.part;
  if (Peel) Peel.part;
  if (!B.gas) Vacuum.parts;
  const fixtures = new Set(group.children); // what is always there; everything else in the group belongs to a weapon or an effect
  function rebuild() {
    slicer.clear();
    items.length = 0;
    shields.length = 0;
    Weapons.beam = null; // whatever is still falling, burning or flying is called off
    if (chunks) {
      chunks.forEach(c => {
        group.remove(c.m);
        c.m.geometry.dispose();
      });
      chunks = null;
    }
    if (core) {
      Core.stop(group);
      core = null;
    }
    if (debris) {
      debris.dispose();
      debris = null;
    }
    if (crumbs) {
      crumbs.dispose();
      crumbs = null;
    }
    Anti.clear();
    if (Peel) Peel.clear();
    Freeze.clear();
    Vacuum.clear();
    iced = B.iced = false;
    Doom.clear();
    Ruin.clear();
    Skyglow.clear();
    Earth.blackout(null);
    B.wreck = null;
    Earth.U.uHeave.value = 0;
    dropAhead();
    if (dust) {
      dust.dispose();
      dust = null;
    }
    Billow.clear();
    Puff.clear();
    Embers.clear();
    Energy.clear();
    Earth.noIce();
    plan = null;
    Cutter.cancel();
    Earth.U.uN1.value = 0;
    state.integ = 1;
    state.phase = 'alive';
    state.crack = 0;
    state.atmoK = 1;
    Weather.clear();
    Smoke.clear();
    Earth.restore();
    for (const c of [...group.children]) if (!fixtures.has(c)) group.remove(c);
  }
  /** one of everything that is only drawn once something has been hit, or once the world has burst. main.js draws them
      once, out of sight, soon after the start: the graphics card builds a shader the first time it is used, and that
      would freeze the picture at the worst moment */
  let kit = null;
  function fires() {
    const f = makeEntry('ball'),
      l = [];
    f.set(1);
    f.mesh.traverse(o => o.isMesh && l.push(o));
    return l;
  }
  function warmKit() {
    kit = new THREE.Group();
    const tiny = new THREE.BufferGeometry();
    for (const [n, k] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
      ['aSkin', 1],
      ['aQ', 3],
      ['aBurn', 1],
      ['aTall', 1],
    ])
      tiny.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k).fill(0.5), k));
    const add = (g, m) => {
      const o = new THREE.Mesh(g, m);
      o.layers.enable(LAYER);
      kit.add(o);
    };
    add(tiny, chunkMat);
    add(tiny, chunkQuick);
    add(tiny, Earth.quick);
    add(Billow.mesh.geometry, Billow.mesh.material);
    kit.add(new THREE.Points(tiny, Embers.mesh.material));
    add(ball, diskMat);
    add(ball, glow(1, 1, 1));
    add(ball, rockMat);
    for (const k of ['ship', 'ball']) {
      const f = makeEntry(k);
      f.set(1);
      f.mesh.traverse(o => o.layers.enable(LAYER));
      kit.add(f.mesh);
    }
    add(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), glow(1, 1, 1));
    add(beamGeo, makeRay('laser').material);
    for (const m of Energy.meshes) add(m.geometry, m.material);
    // what a small craft's shots throw: one shared set, so only the first world builds it
    if (Earth.Fields)
      for (const m of Dirt.make(Earth.U.tGround, Earth.U.tWn).children) {
        m.geometry.instanceCount ||= 1; // a piece of no size
        add(m.geometry, m.material);
      }
    if (Peel) {
      const o = new THREE.Mesh(Peel.part.geometry, Peel.part.material);
      kit.add(o);
    }
    slicer.warm(kit);
    new Debris(kit, Earth.U.tGround, SUNW, eye);
    new Dust(kit, SUNW, eye, B.s);
    Core.start(kit);
    kit.traverse(o => {
      o.frustumCulled = false;
    });
    return kit;
  }
  const warmDone = () => Core.stop(kit); // the rest stays, unseen, so the shaders are not thrown away
  return {
    slicer,
    fullMat: chunkMat,
    warmKit,
    /** what the hits of the ship's own guns are made of (warm.js) */
    small: () => [
      ...fires(),
      Smoke.mesh,
      Embers.mesh,
      Billow.mesh,
      Puff.mesh,
      ...Energy.meshes,
      ...(Earth.Fields ? Dirt.make(Earth.U.tGround, Earth.U.tWn).children : []),
    ],
    warmDone,
    get busy() {
      return items.length > 0 || shields.length > 0 || !!Weapons.beam;
    }, // something is falling, burning or firing here
    group,
    orbit,
    cameraUpdate,
    startOrbitFrom,
    pick,
    impactAt,
    cometHit,
    Weapons,
    showShip,
    pickPiece,
    shootPiece,
    blast: Blast,
    burnPiece,
    beamPiece,
    update,
    blowUp,
    stats,
    rebuild,
  };
}
