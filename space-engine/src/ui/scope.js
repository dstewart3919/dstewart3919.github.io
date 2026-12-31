/* The telescope. Everything in the sky is at its true size, so from here the planets are points of light and the Moon
   is as small as it really is. Pinch (or use the wheel) to look closer, up to 400 times; tap a name in the sky to turn
   to it. The ship is out of the picture while you look, and goes on flying. */
import * as THREE from 'three';
import { V3, eye, state, clamp } from '../engine/world.js';

const MOST = 400;

const q = new THREE.Quaternion(),
  want = new THREE.Quaternion(),
  _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  _u = new V3(),
  _d = new V3(),
  O = new V3(),
  X = new V3(1, 0, 0),
  Y = new V3(0, 1, 0);

export const Scope = {
  z: 1,
  to: 1,
  w: null,
  ox: 0,
  oy: 0,
  // z: how many times closer now, to: where it is heading, w: the world it is held on (or 'sun'), ox, oy: how far off
  // its middle you have dragged, k: 0 the ship's own view .. 1 the telescope's
  k: 0,
  get on() {
    return this.to > 1.02 || this.z > 1.05;
  },
  /** turn to a world. z: how close */
  at(w, z) {
    this.w = w;
    this.ox = this.oy = 0;
    this.to = clamp(z, 1, MOST);
  },
  pinch(f) {
    this.to = clamp(this.to * f, 1, MOST);
    if (this.to < 1.03) {
      this.to = 1;
    }
  },
  close() {
    this.to = 1;
  },
  drag(dx, dy, h, fov) {
    const r = (2 * Math.tan((fov * Math.PI) / 360)) / h;
    if (this.w) {
      this.ox += dx * r;
      this.oy += dy * r;
    } else {
      q.multiply(_q.setFromAxisAngle(Y, dx * r))
        .multiply(_q.setFromAxisAngle(X, dy * r))
        .normalize();
    }
  },
  /** camera: already placed as the ship would have it. place: where a world is drawn (nav.js) */
  update(dt, camera, up, base) {
    if (state.mode !== 'flight') {
      this.z = this.to = 1;
      this.w = null;
      this.k = 0;
      state.zoom = 1;
      return;
    }
    const was = this.k;
    this.z = Math.exp(Math.log(this.z) + (Math.log(this.to) - Math.log(this.z)) * (1 - Math.exp(-dt * 4.5)));
    if (this.to === 1 && this.z < 1.01) {
      this.z = 1;
    }
    const on = this.to > 1.02;
    this.k = clamp(this.k + (on ? dt * 2.2 : -dt * 2.2), 0, 1);
    if (!was && on) q.copy(camera.quaternion);
    if (!this.k) {
      this.w = null;
      state.zoom = 1;
      return;
    }
    if (this.w) {
      const c = this.w === 'sun' ? _d.copy(eye).add(base.sun) : _d.copy(this.w.C);
      c.sub(eye).normalize();
      _u.copy(up);
      if (Math.abs(_u.dot(c)) > 0.98) _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
      want
        .setFromRotationMatrix(_m.lookAt(O, c, _u))
        .multiply(_q.setFromAxisAngle(Y, this.ox))
        .multiply(_q.setFromAxisAngle(X, this.oy));
      const a = q.angleTo(want);
      q.slerp(want, a < 0.02 / this.z ? 1 : 1 - Math.exp(-dt * 7));
    }
    const e = this.k * this.k * (3 - 2 * this.k);
    camera.quaternion.slerp(q, e);
    state.zoom = this.z;
    state.look.set(0, 0, -1).applyQuaternion(camera.quaternion);
  },
  /** the sky has turned under it */
  carried(d) {
    if (this.k && !this.w) q.premultiply(d);
  },
};
