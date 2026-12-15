// Every camera system in the lab. Each rig is updated every frame (so cutting to one is always seamless) and writes
// pos, quat and fov. Mounts ride the car's body; follow rigs are springs; track rigs live in the world.
import * as THREE from 'three';
import { JUMP_S } from './track.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const D2R = Math.PI / 180, cl = (x, a, b) => x < a ? a : x > b ? b : x, WUP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _v = V(), _v2 = V(), _v3 = V(), _w1 = V(), _w2 = V(), _q = Q(), _e = new THREE.Euler();
function look(pos, target, up, out) { _m.lookAt(pos, target, up); return out.setFromRotationMatrix(_m); }
function springV(x, vel, target, w, z, dt) {                         // damped spring on a vector, sub-stepped for stability
  const n = Math.max(1, Math.ceil(dt * w * 2)), h = dt / n;
  for (let i = 0; i < n; i++) { _v.subVectors(x, target).multiplyScalar(-w * w).addScaledVector(vel, -2 * z * w); vel.addScaledVector(_v, h); x.addScaledVector(vel, h); }
}
function spring1(o, k, target, w, z, dt) { const n = Math.max(1, Math.ceil(dt * w * 2)), h = dt / n; for (let i = 0; i < n; i++) { const a = -w * w * (o[k] - target) - 2 * z * w * o[k + 'V']; o[k + 'V'] += a * h; o[k] += o[k + 'V'] * h; } }
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
function noise(t, s) { return Math.sin(t * 1.13 + s) * .5 + Math.sin(t * 2.71 + s * 1.7) * .3 + Math.sin(t * 5.93 + s * 2.3) * .2; }
function shake(q, amp, t, f, seed) {                                  // small rotation, amp in degrees
  if (amp <= 0) return q;
  _e.set(noise(t * f, seed) * amp * D2R, noise(t * f, seed + 9) * amp * D2R, noise(t * f, seed + 21) * amp * .5 * D2R, 'YXZ');
  return q.multiply(_q.setFromEuler(_e));
}
function frameFov(dist, size, frac) { return cl(2 * Math.atan(size / (2 * Math.max(dist, .1) * frac)) / D2R, 5, 100); }
const dirYaw = (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw));

/* ------------------------------------------------------------------ rig base */
class Rig {
  constructor(id, name, group, hint, params, extra = {}) {
    this.id = id; this.name = name; this.group = group; this.hint = hint; this.params = params; this.v = {}; this.def = {};
    for (const p of params) this.v[p.k] = this.def[p.k] = p.d;
    this.pos = V(); this.quat = Q(); this.fov = 60; this.near = .1; this.interior = false; this.near_mirror = false; Object.assign(this, extra);
  }
  resetParams() { Object.assign(this.v, this.def); }
  reset() {}
}
const P = (k, label, min, max, step, d, unit = '') => ({ k, label, min, max, step, d, unit });

/* ------------------------------------------------------------------ mounts (rigid on the body) */
export function mountDefs(K) {
  const L = K.mirrorL, aim = (from, to) => { const d = new THREE.Vector3().subVectors(to, from); return [Math.atan2(d.x, d.z) / D2R, Math.atan2(d.y, Math.hypot(d.x, d.z)) / D2R]; };
  const mc = new THREE.Vector3(L.x + .13, L.y - .05, L.z - .42), [mYaw, mPitch] = aim(mc, L);
  const wc = new THREE.Vector3(K.track + .56, .3, K.frontZ - .78), [wYaw, wPitch] = aim(wc, new THREE.Vector3(K.track, K.wheelR, K.frontZ));
  const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
  return [
    ['bumper', 'Bumper', 'Low on the nose, looking down the road', [0, .3, K.noseZ + .04], [0, -1.5, 0], 76, .2],
    ['splitter', 'Splitter', 'A hand’s width off the tarmac under the nose', [0, .13, K.noseZ + .08], [0, 1, 0], 84, .25],
    ['hood', 'Hood', 'On the bonnet, the classic racing view', [0, K.hoodY + .07, K.hoodZ], [0, -4, 0], 70, .15],
    ['cockpit', 'Cockpit', 'Driver’s eye, through the glass, mirrors live', [K.eye.x, K.eye.y, K.eye.z], [0, -5, 0], 74, .15, { interior: true }],
    ['roof', 'Roof', 'Above the cabin, looking ahead', [0, K.roofTop + .09, K.roofZ], [0, -7, 0], 74, .2],
    ['sideF', 'Side · forward', 'On the rocker panel: the flank and the road ahead', [K.halfW + .1, .48, K.rearZ + .45], [-4, 0, 0], 78, .25],
    ['sideB', 'Side · back', 'On the door, looking back past the rear wheel', [K.halfW + .1, .52, K.frontZ - .2], [184, -2, 0], 78, .25],
    ['mirror', 'Mirror', 'Low on the door, looking up at the wing mirror', [mc.x, mc.y, mc.z], [mYaw, mPitch, 0], 34, .2, { near_mirror: true }],
    ['wheel', 'Wheel', 'Outside the front wheel: steering, spin, kerbs', [wc.x, wc.y, wc.z], [wYaw, wPitch, 0], 62, .3],
    ['rear', 'Rear', 'Reversing camera on the tail', [0, .5, K.tailZ - .04], [180, -10, 0], 86, .2],
    ['wing', 'Wing', 'On the rear wing, over the engine and roof', [0, K.wingY + .1, K.wingZ + .1], [0, -8, 0], 76, .2],
    ['nosePole', 'Front pole', 'On a pole ahead of the nose, looking back at the cabin', [0, 1.05, K.noseZ + 1.8], [180, -10, 0], 58, .3],
    ['tailPole', 'Tail pole', 'Rigid pole behind: no lag, the car never moves in frame', [0, 1.8, K.tailZ - 3.6], [0, -10, 0], 62, .25],
  ].map(([id, name, hint, p, r, fov, sh, ex]) => ({ id, name, hint, p: p.map(r2), r: r.map(r1), fov, sh, ex: ex || {} }));
}
class Mount extends Rig {
  constructor(m) {
    super(m.id, m.name, 'Attached', m.hint, [
      P('x', 'Across (+ left)', -3, 3, .01, m.p[0], 'm'), P('y', 'Height', -.2, 3, .01, m.p[1], 'm'), P('z', 'Along (+ fwd)', -8, 6, .01, m.p[2], 'm'),
      P('yaw', 'Yaw', -180, 180, 1, m.r[0] > 180 ? m.r[0] - 360 : m.r[0], '°'), P('pitch', 'Pitch', -60, 60, .5, m.r[1], '°'), P('roll', 'Roll', -45, 45, .5, m.r[2], '°'),
      P('fov', 'Field of view', 10, 110, 1, m.fov, '°'), P('shake', 'Vibration', 0, 2, .05, m.sh), P('gimbal', 'Horizon lock', 0, 1, .05, 0)], m.ex);
    this.near = this.interior ? .05 : .03; this.kind = 'mount';
  }
  local(outPos, outQuat) {                                              // mount in body space
    const v = this.v; outPos.set(v.x, v.y, v.z);
    outQuat.setFromEuler(_e.set(v.pitch * D2R, Math.PI + v.yaw * D2R, v.roll * D2R, 'YXZ')); return outPos;
  }
  update(dt, C) {
    const body = C.car.bones.body, K = C.car.K; this.local(_v2, this.quat);
    _v2.y -= K.bodyY; this.pos.copy(_v2).applyMatrix4(body.matrixWorld);
    body.getWorldQuaternion(_q); this.quat.premultiply(_q);
    if (this.v.gimbal > 0) {                                           // pull the horizon level
      _v.set(0, 0, -1).applyQuaternion(this.quat); _v3.copy(_v).add(this.pos); look(this.pos, _v3, WUP, _q); this.quat.slerp(_q, this.v.gimbal);
    }
    const sp = C.sim.v / 56, a = (this.v.shake * (.05 + .28 * sp * sp) + C.jolt * 1.2) * C.shakeK;
    shake(this.quat, a, C.t, 23, this.id.length * 3.1);
    this.fov = this.v.fov;
  }
}

/* ------------------------------------------------------------------ follow rigs */
// Spring helpers that live in the car's frame. Horizontal offsets from the car are sprung, so speed itself adds no lag;
// height is sprung in world space but told how fast the road is climbing, so only jumps and bumps make it trail.
function springT(o, k, target, tv, w, z, dt) { const n = Math.max(1, Math.ceil(dt * w * 2)), h = dt / n; for (let i = 0; i < n; i++) { const a = -w * w * (o[k] - target) - 2 * z * w * (o[k + 'V'] - tv); o[k + 'V'] += a * h; o[k] += o[k + 'V'] * h; } }
class Follow {
  constructor() { this.off = V(); this.offV = V(); this.y = 0; this.yV = 0; }
  snap(c, desired) { this.off.subVectors(desired, c); this.off.y = 0; this.offV.set(0, 0, 0); this.y = desired.y; this.yV = 0; return this; }
  go(C, desired, w, z, wy, zy, dt, out) {
    const c = C.sim.pos; _v3.subVectors(desired, c); _v3.y = 0; springV(this.off, this.offV, _v3, w, z, dt);
    springT(this, 'y', desired.y, C.sim.air ? 0 : C.sim.vy, wy, zy, dt);
    return out.copy(c).add(this.off).setY(this.y);
  }
}
class Chase extends Rig {
  constructor(id, name, hint, d) {
    super(id, name, 'Follow', hint, [P('dist', 'Distance', 2, 30, .1, d.dist, 'm'), P('height', 'Height', .3, 12, .05, d.h, 'm'), P('lag', 'Stiffness', .5, 12, .1, d.lag),
      P('yawLag', 'Swing follow', .3, 10, .1, d.yawLag), P('ahead', 'Look ahead', 0, 20, .5, d.ahead, 'm'), P('fov', 'Field of view', 20, 100, 1, d.fov, '°'), P('speedFov', 'Speed widening', 0, 25, 1, d.sf, '°'),
      P('shake', 'Shake', 0, 2, .05, d.shake)]);
    this.yaw = 0; this.f = new Follow(); this.a = new Follow(); this.aim = V(); this.kind = 'chase';
  }
  want(C, out) { dirYaw(this.yaw, _v2); return out.copy(C.sim.pos).addScaledVector(_v2, -this.v.dist).addScaledVector(WUP, this.v.height); }
  aimAt(C, out) { dirYaw(C.sim.heading, _v2); return out.copy(C.sim.pos).addScaledVector(WUP, .85).addScaledVector(_v2, this.v.ahead); }
  reset(C) { this.yaw = C.sim.heading; this.f.snap(C.sim.pos, this.want(C, this.pos)); this.a.snap(C.sim.pos, this.aimAt(C, this.aim)); }
  update(dt, C) {
    const v = this.v, sim = C.sim;
    this.yaw = sim.heading - wrapA(sim.heading - this.yaw) * Math.exp(-v.yawLag * dt);
    this.f.go(C, this.want(C, _w1), v.lag * 1.6, 1, v.lag, .8, dt, this.pos); C.floor(this.pos, .45);
    this.a.go(C, this.aimAt(C, _w1), 12, 1, 7, .9, dt, this.aim);
    look(this.pos, this.aim, WUP, this.quat); shake(this.quat, v.shake * .25 * (sim.v / 56) * C.shakeK + C.jolt * .6, C.t, 9, 4.2);
    this.fov = v.fov + v.speedFov * (sim.v / 56);
  }
}
// the loose, wild chase: an under-damped yaw that swings wide in corners, overshooting springs, handheld shake, a Dutch tilt
class Loose extends Rig {
  constructor() {
    super('loose', 'Loose chase', 'Follow', 'A wild, under-damped chase: swings wide, overshoots, shakes, tilts', [
      P('dist', 'Distance', 2, 25, .1, 7.2, 'm'), P('height', 'Height', .3, 10, .05, 2.1, 'm'), P('loose', 'Looseness', .2, 3, .05, 1),
      P('over', 'Overshoot', 0, 1, .02, .62), P('swing', 'Corner swing', 0, 3, .05, 1), P('shake', 'Handheld shake', 0, 3, .05, 1),
      P('tilt', 'Dutch tilt', 0, 3, .05, 1), P('fov', 'Field of view', 20, 110, 1, 66, '°'), P('punch', 'FOV punch', 0, 30, 1, 12, '°')]);
    this.yaw = 0; this.yawV = 0; this.f = new Follow(); this.a = new Follow(); this.aim = V(); this.rollA = 0; this.rollAV = 0; this.fovS = 66; this.fovSV = 0; this.kind = 'chase';
  }
  want(C, out) {
    const v = this.v, sim = C.sim; dirYaw(this.yaw, _v2); out.copy(sim.pos).addScaledVector(_v2, -v.dist - sim.v * .05 * v.loose).addScaledVector(WUP, v.height + .25 * noise(C.t * .7, 3));
    return out.addScaledVector(_v.set(_v2.z, 0, -_v2.x), -sim.accLat * .16 * v.swing);            // swings to the outside of the corner
  }
  reset(C) { this.yaw = C.sim.heading; this.yawV = 0; this.f.snap(C.sim.pos, this.want(C, this.pos)); this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos).addScaledVector(WUP, .75)); }
  update(dt, C) {
    const v = this.v, sim = C.sim, z = 1 - v.over * .82, w = 1.9 / v.loose;
    const o = { y: wrapA(this.yaw - sim.heading), yV: this.yawV }; spring1(o, 'y', 0, w, z, dt); this.yaw = sim.heading + o.y; this.yawV = o.yV;
    this.f.go(C, this.want(C, _w1), 2.8 / v.loose, z * 1.05, 2.4 / v.loose, z, dt, this.pos); C.floor(this.pos, .4);
    _w1.copy(sim.pos).addScaledVector(WUP, .75); this.a.go(C, _w1, 4.4 / Math.sqrt(v.loose), .55, 3.4, .6, dt, this.aim);
    look(this.pos, this.aim, WUP, this.quat);
    const ro = { r: this.rollA, rV: this.rollAV }; spring1(ro, 'r', cl(-sim.accLat * .012 * v.tilt, -.3, .3), 3, .45, dt); this.rollA = ro.r; this.rollAV = ro.rV;
    this.quat.multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), this.rollA));
    const sp = sim.v / 56; shake(this.quat, (v.shake * (.35 + 1.5 * sp * sp) + C.jolt * 2.5) * C.shakeK, C.t, 2.3, 7.7); shake(this.quat, v.shake * .25 * sp * C.shakeK, C.t, 17, 2.2);
    const fo = { f: this.fovS, fV: this.fovSV }; spring1(fo, 'f', v.fov + v.punch * (.55 * sp + .45 * cl(sim.accLong / 6, -1, 1)), 4, .4, dt); this.fovS = fo.f; this.fovSV = fo.fV;
    this.fov = this.fovS;
  }
}
// the camera that gets left behind: follows like a chase, detaches on a jump or a spin, holds its ground and zooms after the car
class LeftBehind extends Rig {
  constructor() {
    super('left', 'Left behind', 'Follow', 'Chases until a jump or a spin, then stays put and zooms after the car', [
      P('dist', 'Distance', 2, 25, .1, 6.6, 'm'), P('height', 'Height', .3, 10, .05, 2.0, 'm'), P('drift', 'Momentum', 0, 1.5, .05, .3),
      P('hold', 'Hold after landing', 0, 4, .1, 1.1, 's'), P('zoom', 'Zoom in', 0, 1, .05, .85), P('recover', 'Catch-up speed', .3, 5, .1, 1.5),
      P('fov', 'Field of view', 20, 100, 1, 60, '°')]);
    this.yaw = 0; this.f = new Follow(); this.a = new Follow(); this.aim = V(); this.wv = V(); this.state = 'follow'; this.timer = 0; this.k = 1; this.kind = 'chase'; this.fovS = 60;
  }
  want(C, out) { dirYaw(this.yaw, _v2); return out.copy(C.sim.pos).addScaledVector(_v2, -this.v.dist).addScaledVector(WUP, this.v.height); }
  reset(C) { this.yaw = C.sim.heading; this.f.snap(C.sim.pos, this.want(C, this.pos)); this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos).addScaledVector(WUP, .7)); this.state = 'follow'; this.fovS = this.v.fov; }
  drop(reason) { if (this.state === 'dropped') return; this.state = 'dropped'; this.timer = 0; this.reason = reason; this.ended = false; this.wv.copy(this.lastVel || _v.set(0, 0, 0)); }
  event(type) {
    if (type === 'jump' || type === 'spin') this.drop(type);
    if ((type === 'land' || type === 'spinEnd') && this.state === 'dropped') { this.ended = true; this.timer = 0; }
  }
  update(dt, C) {
    const v = this.v, sim = C.sim; this.timer += dt;
    this.yaw = sim.heading - wrapA(sim.heading - this.yaw) * Math.exp(-3 * dt);
    const before = _w2.copy(this.pos);
    if (this.state === 'dropped') {
      this.wv.multiplyScalar(Math.exp(-dt / Math.max(.05, v.drift * .8)));        // keep a little momentum, then stop dead
      this.pos.addScaledVector(this.wv, dt);
      if ((this.ended && this.timer > v.hold) || (!this.ended && this.timer > 9)) { this.state = 'recover'; this.timer = 0; this.k = .2; this.f.snap(sim.pos, this.pos); }
    } else if (this.state === 'recover') {
      this.k = Math.min(4.2, this.k + dt * v.recover * 2.2); this.f.go(C, this.want(C, _w1), this.k * 1.4, 1, this.k, .9, dt, this.pos);
      if (this.pos.distanceTo(_w1) < .5) this.state = 'follow';
    } else this.f.go(C, this.want(C, _w1), 6, 1, 4, .8, dt, this.pos);
    C.floor(this.pos, .45);
    if (dt > 0) this.lastVel = (this.lastVel || V()).subVectors(this.pos, before).divideScalar(dt);
    _w1.copy(sim.pos).addScaledVector(WUP, .7); this.a.go(C, _w1, this.state === 'dropped' ? 7 : 14, .9, 7, .9, dt, this.aim);
    look(this.pos, this.aim, WUP, this.quat); shake(this.quat, (.12 + C.jolt * .8) * C.shakeK, C.t, 3, 5.5);
    const dist = this.pos.distanceTo(sim.pos), zf = this.state === 'follow' ? v.fov : v.fov + (frameFov(dist, 6.5, .5) - v.fov) * v.zoom;
    this.fovS += (Math.min(v.fov, zf) - this.fovS) * Math.min(1, dt * 3.5); this.fov = this.fovS;
  }
}
class Orbit extends Rig {
  constructor(id = 'orbit', name = 'Orbit', hint = 'Drag to circle the car, pinch or scroll to zoom', group = 'Follow') {
    super(id, name, group, hint, [P('dist', 'Distance', 2, 40, .1, 8, 'm'), P('el', 'Elevation', -5, 85, 1, 14, '°'), P('spin', 'Auto-rotate', -30, 30, 1, 8, '°/s'),
      P('fov', 'Field of view', 15, 100, 1, 50, '°'), P('carRel', 'Turn with car', 0, 1, 1, 1)]);
    this.az = 2.4; this.idle = 9; this.aim = V(); this.kind = 'orbit';
  }
  input(dx, dy, dz) { this.az -= dx * .008; this.v.el = cl(this.v.el + dy * .3, -5, 85); this.v.dist = cl(this.v.dist * Math.exp(dz), 2, 40); this.idle = 0; }
  update(dt, C) {
    const v = this.v, sim = C.sim; this.idle += dt; if (this.idle > 2.5) this.az += v.spin * D2R * dt;
    const base = v.carRel ? sim.heading + Math.PI : 0, a = base + this.az, e = v.el * D2R;
    this.aim.copy(sim.pos).addScaledVector(sim.up, .65);
    this.pos.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(v.dist).add(this.aim); C.floor(this.pos, .25);
    look(this.pos, this.aim, WUP, this.quat); this.fov = v.fov;
  }
}
class Heli extends Rig {
  constructor() {
    super('heli', 'Helicopter', 'Follow', 'High, wide and slow: a long lens from a circling helicopter', [P('radius', 'Radius', 20, 200, 1, 72, 'm'), P('height', 'Altitude', 10, 150, 1, 30, 'm'),
      P('orbit', 'Orbit speed', -12, 12, .5, 3.5, '°/s'), P('frame', 'Car size in frame', .05, .8, .01, .2), P('lag', 'Lag', .2, 3, .05, .7)]);
    this.az = 1; this.f = new Follow(); this.a = new Follow(); this.aim = V(); this.kind = 'world'; this.fovS = 20;
  }
  want(C, out) { return out.copy(C.sim.pos).add(_v.set(Math.cos(this.az) * this.v.radius, this.v.height + 2 * noise(C.t * .3, 1), Math.sin(this.az) * this.v.radius)); }
  reset(C) { this.f.snap(C.sim.pos, this.want(C, this.pos)); this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos)); }
  update(dt, C) {
    const v = this.v, sim = C.sim; this.az += v.orbit * D2R * dt;
    this.f.go(C, this.want(C, _w1), v.lag, 1, v.lag, 1, dt, this.pos); C.floor(this.pos, 12);
    this.a.go(C, sim.pos, 5, .9, 4, .9, dt, this.aim);
    look(this.pos, this.aim, WUP, this.quat); shake(this.quat, .22 * C.shakeK, C.t, 1.1, 8.8);
    this.fovS += (frameFov(this.pos.distanceTo(sim.pos), 5, v.frame) - this.fovS) * Math.min(1, dt * 2); this.fov = this.fovS;
  }
}
class Drone extends Rig {
  constructor() {
    super('drone', 'FPV drone', 'Follow', 'A racing drone chasing low, banking hard through the turns', [P('dist', 'Distance', 2, 25, .1, 8.5, 'm'), P('height', 'Height', .5, 15, .1, 2.6, 'm'),
      P('bank', 'Bank', 0, 3, .05, 1), P('tilt', 'Nose-down tilt', 0, 40, 1, 12, '°'), P('fov', 'Field of view', 60, 130, 1, 104, '°'), P('lag', 'Stiffness', .5, 8, .1, 2.4)]);
    this.yaw = 0; this.rollA = 0; this.f = new Follow(); this.kind = 'world';
  }
  want(C, out) { return out.copy(C.sim.pos).addScaledVector(dirYaw(this.yaw, _v2), -this.v.dist).addScaledVector(WUP, this.v.height + .8 * Math.sin(C.t * .5)); }
  reset(C) { this.yaw = C.sim.heading; this.f.snap(C.sim.pos, this.want(C, this.pos)); }
  update(dt, C) {
    const v = this.v, sim = C.sim;
    this.yaw = sim.heading - wrapA(sim.heading - this.yaw) * Math.exp(-2.6 * dt);
    this.f.go(C, this.want(C, _w1), v.lag, .75, v.lag, .7, dt, this.pos); C.floor(this.pos, .8);
    _w1.copy(sim.pos).addScaledVector(dirYaw(sim.heading, _v3), 9).addScaledVector(WUP, .4); look(this.pos, _w1, WUP, this.quat);
    this.rollA += (cl(-sim.yawRate * .55 * v.bank, -.6, .6) - this.rollA) * Math.min(1, dt * 4);
    this.quat.multiply(_q.setFromEuler(_e.set(-v.tilt * D2R * .3, 0, this.rollA)));
    shake(this.quat, (.35 + sim.v / 56) * C.shakeK, C.t, 6, 3.3); this.fov = v.fov;
  }
}

/* ------------------------------------------------------------------ track rigs */
class Rail extends Rig {
  constructor() {
    super('rail', 'Fly on rail', 'Track', 'A flying camera on a fixed rail round the circuit: leads, trails and swoops', [
      P('lead', 'Lead / trail swing', 0, 120, 1, 42, 'm'), P('period', 'Swing period', 4, 40, .5, 15, 's'), P('bias', 'Offset along rail', -80, 80, 1, 6, 'm'),
      P('frame', 'Car size in frame', .08, .9, .01, .3), P('lag', 'Smoothing', .5, 8, .1, 2.6)]);
    this.a = new Follow(); this.aim = V(); this.kind = 'world'; this.fovS = 40; this.du = 0; this.duV = 0;
  }
  reset(C) { this.du = this.v.bias; this.duV = 0; C.T.rail(C.sim.s + this.du, this.pos); this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos)); }
  update(dt, C) {
    const v = this.v, sim = C.sim; spring1(this, 'du', v.bias + v.lead * Math.sin(2 * Math.PI * C.t / v.period), v.lag, 1, dt);
    this.u = sim.s + this.du; C.T.rail(this.u, this.pos);
    this.a.go(C, sim.pos, 9, .9, 7, .9, dt, this.aim); look(this.pos, this.aim, WUP, this.quat); shake(this.quat, .15 * C.shakeK, C.t, 1.6, 6.1);
    this.fovS += (frameFov(this.pos.distanceTo(sim.pos), 5, v.frame) - this.fovS) * Math.min(1, dt * 3); this.fov = cl(this.fovS, 8, 95);
  }
}
class TV extends Rig {
  constructor() {
    super('tv', 'Trackside TV', 'Track', 'Broadcast towers round the circuit: auto-cut to the next one, operator pan and zoom', [
      P('frame', 'Car size in frame', .08, .9, .01, .33), P('pan', 'Operator speed', 1, 12, .1, 4.5), P('reach', 'Cut ahead', 60, 300, 5, 170, 'm'), P('shake', 'Handheld', 0, 2, .05, .35)]);
    this.cur = -1; this.a = new Follow(); this.aim = V(); this.kind = 'world'; this.fovS = 30; this.held = 0;
  }
  pick(C) {
    const T = C.T, s = C.sim.s; let best = -1, bd = 1e9;
    for (let i = 0; i < T.tv.length; i++) { let ds = T.tv[i].s - s; ds = ((ds % T.L) + T.L) % T.L; if (ds > T.L - 70) ds -= T.L; if (ds > -40 && ds < this.v.reach && ds < bd) { bd = ds; best = i; } }
    if (best < 0) { let dmin = 1e9; T.tv.forEach((c, i) => { const d = c.eye.distanceTo(C.sim.pos); if (d < dmin) { dmin = d; best = i; } }); }
    return best;
  }
  reset(C) { this.cur = this.pick(C); this.held = 0; this.pos.copy(C.T.tv[this.cur].eye); this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos)); }
  update(dt, C) {
    const T = C.T, sim = C.sim; this.held += dt;
    let ds = this.cur >= 0 ? T.tv[this.cur].s - sim.s : -999; ds = ((ds % T.L) + T.L) % T.L; if (ds > T.L - 70) ds -= T.L;
    if (this.cur < 0 || (ds < -45 && this.held > 1.2) || ds > this.v.reach + 80) { const n = this.pick(C); if (n !== this.cur) { this.cur = n; this.held = 0; this.a.snap(sim.pos, sim.pos); this.cut = true; } }
    this.pos.copy(T.tv[this.cur].eye);
    _w1.copy(sim.pos).addScaledVector(sim.vel, -.05); _w1.y += .5; this.a.go(C, _w1, this.v.pan, .8, this.v.pan, .8, dt, this.aim);
    look(this.pos, this.aim, WUP, this.quat); shake(this.quat, this.v.shake * .3 * C.shakeK, C.t, 2.2, this.cur * 1.7);
    const f = frameFov(this.pos.distanceTo(this.aim), 5, this.v.frame); this.fovS += (f - this.fovS) * Math.min(1, dt * (this.cut ? 99 : 2.5)); this.cut = false; this.fov = cl(this.fovS, 3, 80);
    this.label = 'Tower ' + (this.cur + 1);
  }
}
class Dolly extends Rig {
  constructor() {
    super('dolly', 'Dolly rail', 'Track', 'A camera cart on rails beside the main straight, racing the car', [P('lead', 'Lead', -1, 1.5, .05, .25, 's'), P('lag', 'Cart smoothing', .5, 8, .1, 2.2),
      P('frame', 'Car size in frame', .1, 1, .01, .42), P('h', 'Camera height', .5, 4, .05, 1.45, 'm')]);
    this.t = 0; this.dt_ = 0; this.dt_V = 0; this.a = new Follow(); this.aim = V(); this.kind = 'world'; this.fovS = 40; this.cart = V();
  }
  carT(C) { const D = C.T.dolly; _v.subVectors(D.b, D.a); return _v2.subVectors(C.sim.pos, D.a).dot(_v) / _v.lengthSq(); }
  reset(C) { this.dt_ = 0; this.dt_V = 0; this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos)); }
  update(dt, C) {
    const D = C.T.dolly, len = D.a.distanceTo(D.b);
    spring1(this, 'dt_', C.sim.v * this.v.lead / len, this.v.lag, .95, dt);
    this.t = cl(this.carT(C) + this.dt_, 0, 1);
    this.pos.lerpVectors(D.a, D.b, this.t); this.cart.copy(this.pos); this.pos.y += this.v.h;
    this.a.go(C, C.sim.pos, 10, .9, 8, .9, dt, this.aim); look(this.pos, this.aim, WUP, this.quat); shake(this.quat, (.12 + C.sim.v / 56 * .12) * C.shakeK, C.t, 9, 1.4);
    this.fovS += (frameFov(this.pos.distanceTo(C.sim.pos), 5, this.v.frame) - this.fovS) * Math.min(1, dt * 3); this.fov = cl(this.fovS, 6, 80);
  }
}
class Top extends Rig {
  constructor() {
    super('top', 'Top down', 'Track', 'Straight down from above, turning with the car', [P('h', 'Height', 8, 300, 1, 55, 'm'), P('turn', 'Turn with car', 0, 1, 1, 1), P('fov', 'Field of view', 10, 90, 1, 40, '°')]);
    this.f = new Follow(); this.kind = 'world';
  }
  reset(C) { this.f.snap(C.sim.pos, this.pos.copy(C.sim.pos).setY(C.sim.pos.y + this.v.h)); }
  update(dt, C) {
    _w1.copy(C.sim.pos).addScaledVector(C.sim.vel, .2); _w1.y += this.v.h; this.f.go(C, _w1, 3.5, 1, 3, 1, dt, this.pos);
    const up = this.v.turn ? dirYaw(C.sim.heading, _v3) : _v3.set(0, 0, -1); _v.copy(this.pos); _v.y -= 10; look(this.pos, _v, up, this.quat); this.fov = this.v.fov;
  }
}

/* ------------------------------------------------------------------ the waterfalls: a backdrop tower and a flyby (ported from the Predator Engine rigs) */
class FallsTV extends Rig {
  constructor() {
    super('fallsTV', 'Falls backdrop', 'Track', 'A tower across the straight frames the car against the waterfalls as it passes', [P('frame', 'Car size in frame', .05, .6, .01, .1), P('lift', 'Aim above the car', 0, 20, .5, 7, 'm'), P('pan', 'Operator speed', 1, 12, .1, 3.5), P('h', 'Tower height', 1, 30, .5, 4, 'm'), P('shake', 'Handheld', 0, 2, .05, .25)]);
    this.a = new Follow(); this.aim = V(); this.kind = 'world'; this.fovS = 30;
  }
  reset(C) { this.a.snap(C.sim.pos, this.aim.copy(C.sim.pos)); this.cut = true; }
  update(dt, C) {
    const E = C.T.fallsCam; if (!E) return; this.pos.copy(E.eye); this.pos.y = E.eye.y - 4 + this.v.h;
    _w1.copy(C.sim.pos); _w1.y += .6 + this.v.lift; this.a.go(C, _w1, this.v.pan, .85, this.v.pan, .85, dt, this.aim);   // aimed a little above the car, so the falls fill the top of the frame look(this.pos, this.aim, WUP, this.quat); shake(this.quat, this.v.shake * .3 * C.shakeK, C.t, 2, 3.3);
    const f = frameFov(this.pos.distanceTo(C.sim.pos), 5, this.v.frame); this.fovS += (f - this.fovS) * Math.min(1, dt * (this.cut ? 99 : 2)); this.cut = false; this.fov = cl(this.fovS, 6, 75);
  }
}
class Flyby extends Rig {
  constructor() {
    super('flyby', 'Waterfall flyby', 'Auto', 'Flies its own shots past every waterfall: push in, rise past the lip, cross the face', [P('shot', 'Shot length', 3, 16, .5, 7, 's'), P('dist', 'Distance (× fall height)', .6, 3, .05, 1.3), P('fov', 'Field of view', 25, 90, 1, 52, '°')]);
    this.t = 0; this.k = 0; this.kind = 'world'; this.a = V(); this.b = V(); this.ta = V();
  }
  reset() { this.t = 0; }
  update(dt, C) {
    const L = C.T.falls || [], v = this.v; this.t += dt; if (!L.length) return;
    if (this.t > v.shot) { this.t = 0; this.k++; this.cut = true; }
    const n = L.length * 3, i = this.k % n, F = L[Math.floor(i / 3)], sh = i % 3, u = this.t / v.shot, e = u * u * (3 - 2 * u), H = F.h, D = H * v.dist, o = F.dir, sd = _v3.set(-o.z, 0, o.x);
    const mid = _w2.copy(F.lip); mid.y -= H * .45;
    if (sh === 0) { this.a.copy(F.base).addScaledVector(o, D * 1.9).setY(F.base.y + H * .28); this.b.copy(F.base).addScaledVector(o, D * .95).setY(F.base.y + H * .42); this.ta.copy(mid); }
    else if (sh === 1) { this.a.copy(F.base).addScaledVector(o, D * .8).setY(F.base.y + 3); this.b.copy(F.lip).addScaledVector(o, D * .55); this.b.y += H * .35; this.ta.lerpVectors(mid, F.lip, e); }
    else { _v.copy(F.base).addScaledVector(o, D * 1.05); _v.y += H * .5; this.a.copy(_v).addScaledVector(sd, -H * .9); this.b.copy(_v).addScaledVector(sd, H * .9); this.ta.copy(mid); }
    this.pos.lerpVectors(this.a, this.b, e); C.floor(this.pos, 2.5); look(this.pos, this.ta, WUP, this.quat); shake(this.quat, .12 * C.shakeK, C.t, 1.3, 2.7); this.fov = v.fov;
    this.label = ['Push in', 'Rise past the lip', 'Across the face'][sh] + ' · fall ' + (Math.floor(i / 3) + 1);
  }
}

/* ------------------------------------------------------------------ the director: cuts between everything */
class Director extends Rig {
  constructor(rigs) {
    super('director', 'Director', 'Auto', 'Cuts between all the cameras on its own: dolly on the straight, the falls backdrop past the waterfalls, the left-behind camera for the jump', [P('shot', 'Shot length', 2, 12, .5, 4.6, 's'), P('variety', 'Variety', 0, 1, .05, .7)]);
    this.rigs = rigs; this.sub = null; this.t = 0; this.len = 4; this.kind = 'director'; this.lastIds = [];
  }
  choose(C, force) {
    const s = C.sim.s, pool = [['chase', 1], ['loose', 1.6], ['sideF', .7], ['sideB', .6], ['mirror', .6], ['wheel', .7], ['hood', .5], ['cockpit', .8], ['bumper', .6],
      ['nosePole', .5], ['rail', 1.3], ['tv', 1.2], ['heli', .7], ['drone', 1], ['splitter', .4], ['wing', .4], ['chaseFar', .5], ...(this.extra || [])];   // extra: the cinematic modes (gamecams.js)
    let id;
    if (force) id = force;
    else if (C.T.fallsCam && Math.abs(s - C.T.fallsCam.s + 70) < 60 && !this.lastIds.includes('fallsTV')) id = 'fallsTV';   // coming up to the falls: the backdrop tower
    else if (s > 60 && s < 330) id = Math.random() < .55 ? 'dolly' : 'tv';
    else {
      const cand = pool.filter(([k]) => !this.lastIds.includes(k)), tot = cand.reduce((a, b) => a + b[1], 0); let r = Math.random() * tot;
      for (const [k, w] of cand) { r -= w; if (r <= 0) { id = k; break; } }
      id = id || 'chase';
    }
    this.lastIds.push(id); if (this.lastIds.length > 4) this.lastIds.shift();
    this.sub = this.rigs[id]; this.t = 0; this.len = this.v.shot * (1 + (Math.random() - .5) * this.v.variety) * (id === 'fallsTV' ? 1.5 : 1); if (id === 'fallsTV') this.sub.reset(C);
    this.cut = true;
  }
  event(type) { if (type === 'spin') this.pending = 'left'; }
  update(dt, C) {
    this.t += dt; const s = C.sim.s;
    const nearJump = s > JUMP_S - 130 && s < JUMP_S - 25;
    if (this.pending) { this.choose(C, this.pending); this.pending = null; this.len = 5; }
    else if (!this.sub) this.choose(C);
    else if (nearJump && this.sub.id !== 'left') { if (this.rigs.left.state !== 'dropped') this.rigs.left.reset(C); this.choose(C, 'left'); this.len = 6.5; }
    else if (this.t > this.len && !(this.sub.id === 'left' && this.rigs.left.state !== 'follow')) this.choose(C);
    else if (this.sub.id === 'dolly' && (s > 420 || s < 30)) this.choose(C);
    else if (this.sub.id === 'fallsTV' && C.T.fallsCam && s > C.T.fallsCam.s + 90) this.choose(C);
    const r = this.sub; this.pos.copy(r.pos); this.quat.copy(r.quat); this.fov = r.fov; this.interior = r.interior; this.near = r.near; this.near_mirror = r.near_mirror;
  }
}

/* ------------------------------------------------------------------ the set */
// shared with gamecams.js (the game cameras and the cinematic modes)
export { Rig, P, Follow, look, springV, spring1, springT, noise, shake, frameFov, dirYaw, wrapA, cl, D2R, WUP };

export function makeRigs(K) {
  const list = [];
  for (const m of mountDefs(K)) list.push(new Mount(m));
  list.push(new Chase('chase', 'Chase', 'The standard third-person spring arm', { dist: 6.2, h: 1.9, lag: 4.2, yawLag: 3.5, ahead: 3, fov: 62, sf: 9, shake: .4 }));
  list.push(new Chase('chaseFar', 'Far chase', 'Further back and higher, steadier', { dist: 12.5, h: 3.8, lag: 2.6, yawLag: 2.2, ahead: 6, fov: 52, sf: 5, shake: .25 }));
  list.push(new Loose(), new LeftBehind(), new Drone(), new Heli(), new Orbit());
  list.push(new Rail(), new TV(), new Dolly(), new Top(), new FallsTV(), new Flyby());
  const by = {}; list.forEach(r => by[r.id] = r);
  const dir = new Director(by); list.push(dir); by.director = dir;
  return { list, by };
}
export function remount(rigs, K) {                                    // new car: move the mounts to the new body, keep tuning of everything else
  for (const m of mountDefs(K)) { const r = rigs.by[m.id]; const fresh = new Mount(m); r.def = fresh.def; r.params = fresh.params; Object.assign(r.v, fresh.def); }
}
