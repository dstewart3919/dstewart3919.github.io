// Game cameras and cinematic modes.
//  Game       3rd person and 1st person cameras as a game would build them: attach strength (from a soft spring arm to a camera welded to the car),
//             separate position and rotation stiffness, a yaw dead zone, look-ahead along the velocity, a shoulder offset, collision with the ground
//             (the arm pulls in fast and eases back out), speed pull-back and FOV, free look by dragging that re-centres on its own, aim zoom; in first
//             person the head rides the g-forces (leans into corners, nods on braking), looks into the turn, bobs with the road, dips on landings, and
//             the horizon can be steadied the way a real neck does.
//  Cinematic  six moves: crane (jib), whip pan, dolly zoom (vertigo), bullet-time orbit, tracking car, flyover reveal. Letterboxed.
//  Shake      one trauma value shared by every camera (0–1; shake = trauma², so small knocks stay small): landings, spin-outs, kerbs, hits and
//             recoil add to it, it drains on its own, and each camera scales it. The screen effects (postfx.js) read the same frame.
import * as THREE from 'three';
import { W as ROAD_W } from './track.js';
import { Rig, P, Follow, look, springV, spring1, noise, frameFov, dirYaw, wrapA, cl, D2R, WUP } from './cams.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _v = V(), _v2 = V(), _v3 = V(), _w = V(), _q = Q(), _q2 = Q(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => t * t * (3 - 2 * t);
const SPD = 56;                                                        // the car's top speed (m/s), for "fraction of top speed"

/* ------------------------------------------------------------------ trauma: the shared shake */
export class Trauma {
  constructor() { this.t = 0; this.kick = 0; this.kickV = 0; this.flash = 0; this.flashCol = new THREE.Color(1, 1, 1); }
  add(x) { this.t = Math.min(1, this.t + x); }
  hit(x = .55) { this.add(x); this.flash = Math.max(this.flash, .55); this.flashCol.setRGB(1, .25, .2); }
  recoil(x = 1) { this.kickV += 9 * x; this.add(.18 * x); }                 // a sharp pitch kick that springs back (degrees)
  update(dt, sim, onRoad) {
    const s = sim.v / SPD; this.t = Math.max(0, this.t - dt * .9);
    if (!sim.air) this.t = Math.max(this.t, .1 * s * s);                    // speed rumble keeps a floor under it
    if (onRoad === false && sim.v > 8 && !sim.air) this.add(dt * .9);       // off the tarmac: kerbs and grass
    spring1(this, 'kick', 0, 14, .55, dt); this.flash = Math.max(0, this.flash - dt * 2.4);
  }
  // apply to a rig: rotation (degrees at full trauma) and a little translation (metres at full trauma)
  apply(r, t, k, deg = 6, m = .08, f = 17) {
    const a = this.t * this.t * k; if (a > 0) {
      _e.set(noise(t * f, 1) * deg * a * D2R, noise(t * f, 7) * deg * a * D2R, noise(t * f, 13) * deg * .6 * a * D2R, 'YXZ'); r.quat.multiply(_q.setFromEuler(_e));
      _v.set(noise(t * f * .8, 3), noise(t * f * .8, 5), noise(t * f * .8, 11)).multiplyScalar(m * a).applyQuaternion(r.quat); r.pos.add(_v);
    }
    if (this.kick) r.quat.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), this.kick * D2R));
  }
}

/* free look by dragging: yaw and pitch offsets that drift back to centre after a pause */
class FreeLook {
  constructor() { this.yaw = 0; this.pitch = 0; this.idle = 9; }
  input(dx, dy) { this.yaw -= dx * .006; this.pitch = cl(this.pitch - dy * .004, -1, 1); this.idle = 0; }
  update(dt, delay) { this.idle += dt; if (this.idle > delay) { const k = Math.min(1, dt * 3.2); this.yaw = wrapA(this.yaw) * (1 - k); this.pitch *= 1 - k; } }
}

/* ------------------------------------------------------------------ game · third person */
class GameTPS extends Rig {
  constructor() {
    super('tps', '3rd person', 'Game', 'A game’s third-person camera: attach strength, dead zone, look-ahead, shoulder, collision, free look (drag), aim zoom', [
      P('attach', 'Attach strength (0 spring arm → 1 welded)', 0, 1, .01, .3), P('dist', 'Distance', 2, 15, .1, 5.6, 'm'), P('height', 'Height', .3, 5, .05, 1.65, 'm'), P('shoulder', 'Shoulder offset', -2, 2, .05, .55, 'm'),
      P('posK', 'Position stiffness', .5, 20, .1, 5), P('rotK', 'Rotation stiffness', .5, 20, .1, 7), P('dead', 'Yaw dead zone', 0, 30, .5, 4, '°'), P('lead', 'Look-ahead', 0, 1.5, .05, .35, 's'),
      P('collide', 'Collision (pull in at the ground)', 0, 1, 1, 1), P('pull', 'Speed pull-back', 0, 6, .1, 2.2, 'm'), P('fov', 'Field of view', 30, 110, 1, 66, '°'), P('speedFov', 'Speed FOV', 0, 30, 1, 10, '°'),
      P('aimFov', 'Aim zoom FOV', 10, 60, 1, 42, '°'), P('recenter', 'Free-look re-centre after', .2, 6, .1, 1.5, 's'), P('trauma', 'Shake (× trauma)', 0, 2, .05, 1), P('blur', 'Speed blur', 0, 2, .05, .8)]);
    this.kind = 'game'; this.yaw = 0; this.yawV = 0; this.f = new Follow(); this.lk = new FreeLook(); this.col = 1; this.aimK = 0; this.aim = V(); this.fx = {};
  }
  input(dx, dy) { this.lk.input(dx, dy); }
  reset(C) { this.yaw = C.sim.heading; this.yawV = 0; this.want(C, this.pos); this.f.snap(C.sim.pos, this.pos); this.col = 1; }
  want(C, out, yaw = this.yaw) { const v = this.v, sim = C.sim, d = (v.dist + v.pull * sim.v / SPD) * this.col * (1 - .25 * this.aimK);
    dirYaw(yaw + this.lk.yaw, _v2); _v3.set(_v2.z, 0, -_v2.x);   // _v3: the camera's left
    return out.copy(sim.pos).addScaledVector(_v2, -d * Math.cos(this.lk.pitch * .6)).addScaledVector(WUP, v.height + d * Math.sin(this.lk.pitch * .6)).addScaledVector(_v3, -v.shoulder * (1 + this.aimK * .5)); }
  update(dt, C) {
    const v = this.v, sim = C.sim; this.lk.update(dt, v.recenter); this.aimK += ((C.aiming ? 1 : 0) - this.aimK) * Math.min(1, dt * 8);
    // rotation follow with a dead zone: only the part of the heading change beyond the zone pulls the camera round
    let err = wrapA(sim.heading - this.yaw); const dz = v.dead * D2R; err = Math.abs(err) <= dz ? 0 : err - Math.sign(err) * dz;
    const o = { y: 0, yV: this.yawV }; spring1(o, 'y', err, v.rotK, 1, dt); this.yaw += o.y; this.yawV = o.yV;
    const soft = this.f.go(C, this.want(C, _w), v.posK, .95, v.posK * .8, .9, dt, V());
    const rigid = this.want(C, V(), sim.heading); this.pos.lerpVectors(soft, rigid, v.attach * v.attach);
    // collision: march from the car to the camera; if the ground cuts the line, pull in fast; ease back out slowly
    this.aim.copy(sim.pos).addScaledVector(WUP, 1.1).addScaledVector(sim.vel, v.lead); if (this.aim.distanceTo(sim.pos) > 14) this.aim.sub(sim.pos).setLength(14).add(sim.pos);
    let hit = 1; if (v.collide) { const a = _v.copy(sim.pos).addScaledVector(WUP, 1); for (let i = 1; i <= 12; i++) { const t = i / 12; _w.lerpVectors(a, this.pos, t); if (_w.y < C.ground(_w.x, _w.z) + .35) { hit = Math.max(.25, (i - 1) / 12); break; } } }
    this.col += (hit - this.col) * Math.min(1, dt * (hit < this.col ? 14 : 1.6)); if (hit < 1) this.pos.lerpVectors(_v.copy(sim.pos).addScaledVector(WUP, 1), this.pos, hit);
    C.floor(this.pos, .3);
    look(this.pos, this.aim, WUP, this.quat); if (this.lk.yaw || this.lk.pitch) { /* free look turns the view as well as the arm */ }
    C.trauma.apply(this, C.t, v.trauma * C.shakeK);
    this.fov = v.fov + v.speedFov * sim.v / SPD + (v.aimFov - v.fov) * this.aimK;
    const s = sim.v / SPD; this.fx = { blur: v.blur * s * s * .7, vig: .22 + .25 * this.aimK, ca: .25 * C.trauma.t + .15 * s * s * v.blur };
  }
}

/* ------------------------------------------------------------------ game · first person (the driver's head) */
class GameFPS extends Rig {
  constructor(K) {
    super('fps', '1st person', 'Game', 'The driver’s head: g-force lean and nod, look into the turn, road bob, landing dip, horizon steadying, free look (drag), aim zoom', [
      P('attach', 'Attach strength (head stiffness)', 0, 1, .01, .55), P('g', 'G-force head motion', 0, 3, .05, 1), P('turn', 'Look into the turn', 0, 3, .05, 1), P('bob', 'Road bob', 0, 3, .05, .7),
      P('dip', 'Landing dip', 0, 3, .05, 1), P('level', 'Horizon steadying', 0, 1, .01, .45), P('fov', 'Field of view', 40, 120, 1, 76, '°'), P('kick', 'Acceleration FOV kick', 0, 20, .5, 7, '°'),
      P('aimFov', 'Aim zoom FOV', 10, 60, 1, 38, '°'), P('recenter', 'Free-look re-centre after', .2, 6, .1, 1.2, 's'), P('trauma', 'Shake (× trauma)', 0, 2, .05, 1), P('blur', 'Speed blur', 0, 2, .05, .5)],
      { interior: true, near: .04 });
    this.kind = 'game'; this.K = K; this.h = V(); this.hV = V(); this.lk = new FreeLook(); this.yawL = 0; this.aimK = 0; this.kickF = 0; this.fx = {};
  }
  setK(K) { this.K = K; }
  input(dx, dy) { this.lk.input(dx, dy); }
  event(type, d) { if (type === 'land') this.hV.y -= Math.min(3.5, (d.impact || 4) * .3) * this.v.dip; }
  reset() { this.h.set(0, 0, 0); this.hV.set(0, 0, 0); }
  update(dt, C) {
    const v = this.v, sim = C.sim, K = this.K, body = C.car.bones.body; this.lk.update(dt, v.recenter); this.aimK += ((C.aiming ? 1 : 0) - this.aimK) * Math.min(1, dt * 8);
    // the head on its neck: pushed against the g-forces (car-local: +x left, +z forward), sprung back; stiffer the more it is attached
    const w = 3 + 16 * v.attach, g = v.g * .012; _v.set(-sim.accLat * g, -Math.abs(sim.accLong) * g * .25, -sim.accLong * g);
    const s = sim.v / SPD, bob = v.bob * (sim.air ? 0 : 1) * (.004 + .012 * s) * (noise(C.t * 9, 3) + .5 * Math.sin(C.t * 23));
    _v.y += bob; springV(this.h, this.hV, _v, w, .6, dt);
    _w.copy(K.eye).add(this.h); _w.y -= K.bodyY; this.pos.copy(_w).applyMatrix4(body.matrixWorld);
    // where the eyes point: the car's forward, turned into the bend, nodded by braking, rolled with the lean; then steadied toward a level horizon
    body.getWorldQuaternion(this.quat).multiply(_q.setFromAxisAngle(WUP, Math.PI));                // camera looks down -z; the car forward is +z
    this.yawL += (cl(sim.yawRate * .32 * v.turn, -.5, .5) - this.yawL) * Math.min(1, dt * 4);
    _e.set(cl(-sim.accLong * .006 * v.g, -.12, .12) + this.lk.pitch, this.yawL + this.lk.yaw, cl(sim.accLat * .006 * v.g, -.15, .15), 'YXZ'); this.quat.multiply(_q.setFromEuler(_e));
    if (v.level > 0) { _v.set(0, 0, -1).applyQuaternion(this.quat); look(this.pos, _v2.copy(this.pos).add(_v), WUP, _q2); this.quat.slerp(_q2, v.level); }
    C.trauma.apply(this, C.t, v.trauma * C.shakeK * .8, 5, .02, 19);
    this.kickF += (cl(sim.accLong / 6, 0, 1) - this.kickF) * Math.min(1, dt * 3);
    this.fov = v.fov + v.kick * this.kickF + 6 * s * s + (v.aimFov - v.fov) * this.aimK;
    this.fx = { blur: v.blur * s * s * .8, vig: .3 + .2 * this.aimK, ca: .3 * C.trauma.t };
  }
}

/* ------------------------------------------------------------------ cinematic */
const BARS = .11;                                                     // letterbox: 2.39:1 on a 16:9 screen is about 12% top and bottom
// a spot on the track ahead of the car (s), on the outside (+1 left) or inside of the bend there
function spotAhead(C, ahead) { const T = C.T, s = (C.sim.s + ahead) % T.L, k = T.f(T.kD, s); return { s, side: k > 0 ? -1 : 1 }; }
function trackD(C, s) { const L = C.T.L; let d = C.sim.s - s; d = ((d % L) + L) % L; if (d > L / 2) d -= L; return d; }   // + : the car is past the spot

class Crane extends Rig {
  constructor() { super('crane', 'Crane (jib)', 'Cinematic', 'A jib arm beside the track rises and swings as the car passes, from road level to a high look down the road', [
    P('ahead', 'Set up ahead', 60, 300, 5, 140, 'm'), P('reach', 'Boom height', 4, 30, .5, 16, 'm'), P('off', 'Distance from the road', 6, 30, .5, 12, 'm'), P('frame', 'Car size in frame', .08, .7, .01, .26)]);
    this.kind = 'world'; this.spot = null; this.aim = V(); this.fovS = 40; this.fx = { bars: BARS, vig: .3 };
  }
  reset(C) { this.spot = spotAhead(C, this.v.ahead); this.cut = true; }
  update(dt, C) {
    if (!this.spot || trackD(C, this.spot.s) > 70) this.reset(C); const d = trackD(C, this.spot.s), k = ss(-80, 50, d), T = C.T;
    T.surf(this.spot.s + cl(-d * .12, -7, 7), this.spot.side * (this.v.off + 3 * k), 0, this.pos); this.pos.y = Math.max(this.pos.y, C.ground(this.pos.x, this.pos.z)) + 1.2 + (this.v.reach - 1.2) * k;
    this.aim.lerp(_v.copy(C.sim.pos).addScaledVector(WUP, .6), this.cut ? 1 : Math.min(1, dt * 6)); look(this.pos, this.aim, WUP, this.quat);
    const f = frameFov(this.pos.distanceTo(C.sim.pos), 5, this.v.frame); this.fovS += (f - this.fovS) * Math.min(1, dt * (this.cut ? 99 : 2)); this.fov = cl(this.fovS, 8, 80); this.cut = false;
  }
}
class WhipPan extends Rig {
  constructor() { super('whip', 'Whip pan', 'Cinematic', 'A tripod at the roadside holds on the approach, then whips round after the car as it flashes past, overshooting', [
    P('ahead', 'Set up ahead', 60, 300, 5, 150, 'm'), P('off', 'Distance from the road', 3, 15, .5, 5.5, 'm'), P('fov', 'Lens (field of view)', 10, 70, 1, 30, '°'), P('snap', 'Whip speed', 4, 30, .5, 16), P('over', 'Overshoot', 0, .9, .01, .45)]);
    this.kind = 'world'; this.spot = null; this.aim = V(); this.aimV = V(); this.fx = { bars: BARS, vig: .3 };
  }
  reset(C) { this.spot = spotAhead(C, this.v.ahead); const T = C.T; T.surf(this.spot.s, this.spot.side * (ROAD_W / 2 + this.v.off), 0, this.pos); this.pos.y = C.ground(this.pos.x, this.pos.z) + 1.25;
    T.surf((this.spot.s - 60 + T.L) % T.L, 0, .6, this.aim); this.aimV.set(0, 0, 0); this.cut = true; }
  update(dt, C) {
    if (!this.spot || trackD(C, this.spot.s) > 60) this.reset(C); const d = trackD(C, this.spot.s), near = Math.abs(d) < 28;
    const w = near ? this.v.snap : 2.2, z = near ? 1 - this.v.over : 1; _v.copy(C.sim.pos).addScaledVector(WUP, .6); springV(this.aim, this.aimV, _v, w, z, dt);
    look(this.pos, this.aim, WUP, this.quat); this.fov = this.v.fov; this.cut = false;
    const sw = this.aimV.length() / Math.max(1, this.pos.distanceTo(this.aim));                      // how fast the camera turns (rad/s): motion blur
    this.fx = { bars: BARS, vig: .3, blur: cl(sw * .12, 0, 1.4) };
  }
}
class DollyZoom extends Rig {
  constructor() { super('vertigo', 'Dolly zoom', 'Cinematic', 'Vertigo: the camera pulls back as the lens zooms in, so the car stays the same size while the world stretches behind it', [
    P('near', 'Closest', 3, 15, .5, 5, 'm'), P('far', 'Furthest', 15, 80, 1, 34, 'm'), P('period', 'Cycle', 3, 16, .5, 8, 's'), P('frame', 'Car size in frame', .15, .9, .01, .46), P('height', 'Height', .3, 5, .05, 1.2, 'm')]);
    this.kind = 'world'; this.ph = 0; this.yaw = 0; this.fx = { bars: BARS, vig: .35 };
  }
  reset(C) { this.ph = 0; this.yaw = C.sim.heading; }
  update(dt, C) {
    const v = this.v, sim = C.sim; this.ph = (this.ph + dt / v.period) % 1; const e = ease(.5 - .5 * Math.cos(this.ph * Math.PI * 2)), d = v.near + (v.far - v.near) * e;
    this.yaw = sim.heading - wrapA(sim.heading - this.yaw) * Math.exp(-4 * dt); dirYaw(this.yaw, _v2);
    this.pos.copy(sim.pos).addScaledVector(_v2, -d).addScaledVector(WUP, v.height); C.floor(this.pos, .3);
    look(this.pos, _v.copy(sim.pos).addScaledVector(WUP, .55), WUP, this.quat); this.fov = frameFov(this.pos.distanceTo(sim.pos), 4.6, v.frame);
  }
}
class BulletTime extends Rig {
  constructor() { super('bullet', 'Bullet time', 'Cinematic', 'Time slows to a crawl while the camera circles the car low, then speeds back up', [
    P('radius', 'Radius', 3, 15, .1, 6.5, 'm'), P('height', 'Height', .2, 5, .05, .8, 'm'), P('turn', 'Turns per shot', .25, 2, .05, 1), P('slow', 'Time scale', .05, 1, .01, .22), P('shot', 'Shot length (real time)', 2, 12, .5, 6, 's'), P('fov', 'Field of view', 20, 90, 1, 46, '°')]);
    this.kind = 'world'; this.a = 0; this.t = 0; this.timeK = 1; this.fx = { bars: BARS, vig: .4 };
  }
  reset() { this.t = 0; this.a = 0; }
  update(dt, C) {
    const v = this.v, sim = C.sim, real = dt / Math.max(.02, this.timeK); this.t = (this.t + real) % v.shot; const u = this.t / v.shot;
    this.timeK = 1 - (1 - v.slow) * ss(0, .18, u) * ss(1, .82, u);          // ramps down, holds, ramps back up (the app scales time by this)
    this.a = sim.heading + Math.PI * .7 + u * v.turn * Math.PI * 2;
    this.pos.set(Math.sin(this.a) * v.radius, v.height, Math.cos(this.a) * v.radius).add(sim.pos); C.floor(this.pos, .2);
    look(this.pos, _v.copy(sim.pos).addScaledVector(WUP, .5), WUP, this.quat); this.fov = v.fov; this.fx = { bars: BARS, vig: .4, ca: .25 * (1 - this.timeK) };
  }
}
class Tracking extends Rig {
  constructor() { super('tracking', 'Tracking car', 'Cinematic', 'A camera car drives alongside at road level, drifting from the rear quarter to the front quarter and back', [
    P('side', 'Beside (+ left)', -9, 9, .1, -4.8, 'm'), P('swing', 'Rear to front drift', 0, 12, .1, 6, 'm'), P('period', 'Drift period', 4, 30, .5, 11, 's'), P('height', 'Height', .3, 4, .05, .85, 'm'),
    P('fov', 'Field of view', 15, 90, 1, 38, '°'), P('lag', 'Driver smoothness', .5, 8, .1, 2.2), P('shake', 'Car shake', 0, 2, .05, .6)]);
    this.kind = 'world'; this.f = new Follow(); this.ph = 0; this.fx = { bars: BARS, vig: .3 };
  }
  want(C, out) { const sim = C.sim; dirYaw(sim.heading, _v2); _v3.set(_v2.z, 0, -_v2.x); return out.copy(sim.pos).addScaledVector(_v3, this.v.side).addScaledVector(_v2, this.v.swing * Math.sin(this.ph)).addScaledVector(WUP, this.v.height); }
  reset(C) { this.f.snap(C.sim.pos, this.want(C, this.pos)); }
  update(dt, C) {
    this.ph += dt * Math.PI * 2 / this.v.period; this.pos.copy(this.f.go(C, this.want(C, _w), this.v.lag, .9, this.v.lag, .9, dt, _v)); C.floor(this.pos, .3);
    look(this.pos, _v.copy(C.sim.pos).addScaledVector(WUP, .5), WUP, this.quat);
    _e.set(noise(C.t * 3, 2) * .25 * this.v.shake * D2R, noise(C.t * 3, 5) * .25 * this.v.shake * D2R, noise(C.t * 2, 8) * .3 * this.v.shake * D2R, 'YXZ'); this.quat.multiply(_q.setFromEuler(_e)); this.fov = this.v.fov;
  }
}
class Reveal extends Rig {
  constructor() { super('reveal', 'Flyover reveal', 'Cinematic', 'Starts high, looking straight down on the car, then descends and tilts into a chase behind it', [
    P('high', 'Start height', 20, 200, 1, 85, 'm'), P('shot', 'Shot length', 3, 16, .5, 8, 's'), P('end', 'End distance behind', 3, 20, .5, 7.5, 'm'), P('fov', 'Field of view', 20, 90, 1, 55, '°')]);
    this.kind = 'world'; this.t = 0; this.fx = { bars: BARS, vig: .3 };
  }
  reset() { this.t = 0; this.cut = true; }
  update(dt, C) {
    const v = this.v, sim = C.sim; this.t += dt; if (this.t > v.shot + 1.5) this.reset(C); const e = ease(cl(this.t / v.shot, 0, 1));
    dirYaw(sim.heading, _v2); _v.copy(sim.pos).addScaledVector(_v2, 6).addScaledVector(WUP, v.high);                           // above, a little ahead
    _w.copy(sim.pos).addScaledVector(_v2, -v.end).addScaledVector(WUP, 2.2); this.pos.lerpVectors(_v, _w, e); C.floor(this.pos, .5);
    _v3.copy(sim.pos).addScaledVector(_v2, 9 * e).addScaledVector(WUP, .6 * e);
    _m.lookAt(this.pos, _v3, e < .02 ? _v2 : WUP); this.quat.setFromRotationMatrix(_m); this.fov = v.fov; this.cut = false;
  }
}

/* ------------------------------------------------------------------ registration */
export function addGameRigs(rigs, K) {
  const add = [new GameTPS(), new GameFPS(K), new Crane(), new WhipPan(), new DollyZoom(), new BulletTime(), new Tracking(), new Reveal()];
  const di = rigs.list.indexOf(rigs.by.director); rigs.list.splice(di, 0, ...add); for (const r of add) rigs.by[r.id] = r;
  rigs.by.director.extra = [['crane', .9], ['whip', .8], ['vertigo', .6], ['tracking', 1], ['reveal', .5]];   // bullet time slows the whole scene: only on request
  return add;
}
export function remountGame(rigs, K) { if (rigs.by.fps) rigs.by.fps.setK(K); }
