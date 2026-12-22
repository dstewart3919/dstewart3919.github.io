/* Predator Engine · car camera rigs: the follow rigs (chase, loose, left behind, orbit, helicopter, drone) (camera/rigs_follow.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* ---------- follow ---------- */
class GRChase extends GRRig {
  constructor(id, name, hint, d) {
    super(id, name, 'Follow', hint, [GRP('dist', 'Distance', 2, 30, .1, d.dist, 'm'), GRP('height', 'Height', .3, 12, .05, d.h, 'm'), GRP('lag', 'Stiffness', .5, 12, .1, d.lag),
      GRP('yawLag', 'Swing follow', .3, 10, .1, d.yawLag), GRP('ahead', 'Look ahead', 0, 20, .5, d.ahead, 'm'), GRP('fov', 'Field of view', 20, 100, 1, d.fov, '°'), GRP('speedFov', 'Speed widening', 0, 25, 1, d.sf, '°'), GRP('shake', 'Shake', 0, 2, .05, d.shake)]);
    this.yaw = 0;
    this.fl = new GRFollow();
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.kind = 'chase';
  }
  want(C) {
    const s = C.sim;
    return gr.ad(gr.ad(s.pos, grYaw(this.yaw), -this.v.dist), GR_UP, this.v.height);
  }
  aimAt(C) {
    const s = C.sim;
    return gr.ad(gr.ad(s.pos, GR_UP, .85), grYaw(s.heading), this.v.ahead);
  }
  reset(C) {
    this.yaw = C.sim.heading;
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
    this.aim = this.aimAt(C);
    this.a.snap(C.sim.pos, this.aim);
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.yaw = s.heading - grWrap(s.heading - this.yaw) * Math.exp(-v.yawLag * dt);
    this.pos = C.floor(this.fl.go(C, this.want(C), v.lag * 1.6, 1, v.lag, .8, dt), .45);
    this.aim = this.a.go(C, this.aimAt(C), 12, 1, 7, .9, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, v.shake * .25 * (s.v / 56) * C.shakeK + C.jolt * .6, C.t, 9, 4.2);
    this.fov = v.fov + v.speedFov * (s.v / 56);
  }
}
/* the loose, wild chase: an under-damped yaw that swings wide in corners, overshooting springs, handheld shake, a Dutch tilt */
class GRLoose extends GRRig {
  constructor() {
    super('loose', 'Loose chase', 'Follow', 'A wild, under-damped chase: swings wide, overshoots, shakes, tilts', [GRP('dist', 'Distance', 2, 25, .1, 7.2, 'm'), GRP('height', 'Height', .3, 10, .05, 2.1, 'm'), GRP('loose', 'Looseness', .2, 3, .05, 1),
      GRP('over', 'Overshoot', 0, 1, .02, .62), GRP('swing', 'Corner swing', 0, 3, .05, 1), GRP('shake', 'Handheld shake', 0, 3, .05, 1), GRP('tilt', 'Dutch tilt', 0, 3, .05, 1), GRP('fov', 'Field of view', 20, 110, 1, 66, '°'), GRP('punch', 'FOV punch', 0, 30, 1, 12, '°')]);
    this.yaw = 0;
    this.yawV = 0;
    this.fl = new GRFollow();
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.rollA = 0;
    this.rollAV = 0;
    this.fovS = 66;
    this.fovSV = 0;
    this.kind = 'chase';
  }
  want(C) {
    const v = this.v, s = C.sim, d = grYaw(this.yaw);
    let o = gr.ad(gr.ad(s.pos, d, -v.dist - s.v * .05 * v.loose), GR_UP, v.height + .25 * grNoise(C.t * .7, 3));
    return gr.ad(o, [d[2], 0, -d[0]], -s.accLat * .16 * v.swing);
  }
  reset(C) {
    this.yaw = C.sim.heading;
    this.yawV = 0;
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
    this.aim = gr.ad(C.sim.pos, GR_UP, .75);
    this.a.snap(C.sim.pos, this.aim);
  }
  update(dt, C) {
    const v = this.v, s = C.sim, z = 1 - v.over * .82, w = 1.9 / v.loose;
    const o = { y: grWrap(this.yaw - s.heading), yV: this.yawV };
    grSpring1(o, 'y', 0, w, z, dt);
    this.yaw = s.heading + o.y;
    this.yawV = o.yV;
    this.pos = C.floor(this.fl.go(C, this.want(C), 2.8 / v.loose, z * 1.05, 2.4 / v.loose, z, dt), .4);
    this.aim = this.a.go(C, gr.ad(s.pos, GR_UP, .75), 4.4 / Math.sqrt(v.loose), .55, 3.4, .6, dt);
    grLook(this, this.pos, this.aim);
    const ro = { r: this.rollA, rV: this.rollAV };
    grSpring1(ro, 'r', clamp(-s.accLat * .012 * v.tilt, -.3, .3), 3, .45, dt);
    this.rollA = ro.r;
    this.rollAV = ro.rV;
    this.u = gr.rot(this.u, this.f, -this.rollA);
    const sp = s.v / 56;
    grShake(this, (v.shake * (.35 + 1.5 * sp * sp) + C.jolt * 2.5) * C.shakeK, C.t, 2.3, 7.7);
    grShake(this, v.shake * .25 * sp * C.shakeK, C.t, 17, 2.2);
    const fo = { f: this.fovS, fV: this.fovSV };
    grSpring1(fo, 'f', v.fov + v.punch * (.55 * sp + .45 * clamp(s.accLong / 6, -1, 1)), 4, .4, dt);
    this.fovS = fo.f;
    this.fovSV = fo.fV;
    this.fov = this.fovS;
  }
}
/* the camera that gets left behind: follows like a chase, detaches on a jump or a spin, holds its ground and zooms after the car, then catches up */
class GRLeft extends GRRig {
  constructor() {
    super('left', 'Left behind', 'Follow', 'Chases until a jump or a spin, then stays put and zooms after the car', [GRP('dist', 'Distance', 2, 25, .1, 6.6, 'm'), GRP('height', 'Height', .3, 10, .05, 2, 'm'), GRP('drift', 'Momentum', 0, 1.5, .05, .3),
      GRP('hold', 'Hold after landing', 0, 4, .1, 1.1, 's'), GRP('zoom', 'Zoom in', 0, 1, .05, .85), GRP('recover', 'Catch-up speed', .3, 5, .1, 1.5), GRP('fov', 'Field of view', 20, 100, 1, 60, '°')]);
    this.yaw = 0;
    this.fl = new GRFollow();
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.wv = [0, 0, 0];
    this.state = 'follow';
    this.timer = 0;
    this.k = 1;
    this.kind = 'chase';
    this.fovS = 60;
    this.lastVel = [0, 0, 0];
  }
  want(C) {
    return gr.ad(gr.ad(C.sim.pos, grYaw(this.yaw), -this.v.dist), GR_UP, this.v.height);
  }
  reset(C) {
    this.yaw = C.sim.heading;
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
    this.aim = gr.ad(C.sim.pos, GR_UP, .7);
    this.a.snap(C.sim.pos, this.aim);
    this.state = 'follow';
    this.fovS = this.v.fov;
  }
  drop() {
    if (this.state === 'dropped')
      return;
    this.state = 'dropped';
    this.timer = 0;
    this.ended = false;
    this.wv = gr.mul(this.lastVel, .6);
  }
  event(t) {
    if (t === 'jump' || t === 'spin')
      this.drop();
    if ((t === 'land' || t === 'spinEnd') && this.state === 'dropped') {
      this.ended = true;
      this.timer = 0;
    }
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.timer += dt;
    this.yaw = s.heading - grWrap(s.heading - this.yaw) * Math.exp(-3 * dt);
    const before = this.pos.slice();
    if (this.state === 'dropped') {
      this.wv = gr.mul(this.wv, Math.exp(-dt / Math.max(.05, v.drift * .8)));
      this.pos = gr.ad(this.pos, this.wv, dt);
      if ((this.ended && this.timer > v.hold) || (!this.ended && this.timer > 9)) {
        this.state = 'recover';
        this.timer = 0;
        this.k = .2;
        this.fl.snap(s.pos, this.pos);
      }
    }
    else if (this.state === 'recover') {
      this.k = Math.min(4.2, this.k + dt * v.recover * 2.2);
      const w = this.want(C);
      this.pos = this.fl.go(C, w, this.k * 1.4, 1, this.k, .9, dt);
      if (gr.len(gr.sub(this.pos, w)) < .5)
        this.state = 'follow';
    }
    else
      this.pos = this.fl.go(C, this.want(C), 6, 1, 4, .8, dt);
    this.pos = C.floor(this.pos, .45);
    if (dt > 0)
      this.lastVel = gr.mul(gr.sub(this.pos, before), 1 / dt);
    this.aim = this.a.go(C, gr.ad(s.pos, GR_UP, .7), this.state === 'dropped' ? 7 : 14, .9, 7, .9, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, (.12 + C.jolt * .8) * C.shakeK, C.t, 3, 5.5);
    const d = gr.len(gr.sub(this.pos, s.pos)), zf = this.state === 'follow' ? v.fov : v.fov + (grFrame(d, 6.5, .5) - v.fov) * v.zoom;
    this.fovS += (Math.min(v.fov, zf) - this.fovS) * Math.min(1, dt * 3.5);
    this.fov = this.fovS;
  }
}
class GROrbit extends GRRig {
  constructor() {
    super('orbit', 'Orbit', 'Follow', 'Drag to circle the car, pinch to zoom', [GRP('dist', 'Distance', 2, 40, .1, 8, 'm'), GRP('el', 'Elevation', -5, 85, 1, 14, '°'), GRP('spin', 'Auto-rotate', -30, 30, 1, 8, '°/s'), GRP('fov', 'Field of view', 15, 100, 1, 50, '°'), GRP('carRel', 'Turn with car', 0, 1, 1, 1)]);
    this.az = 2.4;
    this.idle = 9;
    this.kind = 'orbit';
  }
  input(dx, dy, dz) {
    this.az -= dx * .008;
    this.v.el = clamp(this.v.el + dy * .3, -5, 85);
    this.v.dist = clamp(this.v.dist * Math.exp(dz), 2, 40);
    this.idle = 0;
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.idle += dt;
    if (this.idle > 2.5)
      this.az += v.spin * GR_D2R * dt;
    const a = (v.carRel ? s.heading + Math.PI : 0) + this.az, e = v.el * GR_D2R, aim = gr.ad(s.pos, s.u, .65);
    this.pos = C.floor(gr.ad(aim, [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], v.dist), .25);
    grLook(this, this.pos, aim);
    this.fov = v.fov;
  }
}
class GRHeli extends GRRig {
  constructor() {
    super('heli', 'Helicopter', 'Follow', 'High, wide and slow: a long lens from a circling helicopter', [GRP('radius', 'Radius', 20, 200, 1, 72, 'm'), GRP('height', 'Altitude', 10, 150, 1, 30, 'm'), GRP('orbit', 'Orbit speed', -12, 12, .5, 3.5, '°/s'), GRP('frame', 'Car size in frame', .05, .8, .01, .2), GRP('lag', 'Lag', .2, 3, .05, .7)]);
    this.az = 1;
    this.fl = new GRFollow();
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.fovS = 20;
  }
  want(C) {
    return gr.add(C.sim.pos, [Math.cos(this.az) * this.v.radius, this.v.height + 2 * grNoise(C.t * .3, 1), Math.sin(this.az) * this.v.radius]);
  }
  reset(C) {
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
    this.aim = C.sim.pos.slice();
    this.a.snap(C.sim.pos, this.aim);
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.az += v.orbit * GR_D2R * dt;
    this.pos = C.floor(this.fl.go(C, this.want(C), v.lag, 1, v.lag, 1, dt), 12);
    this.aim = this.a.go(C, s.pos, 5, .9, 4, .9, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, .22 * C.shakeK, C.t, 1.1, 8.8);
    this.fovS += (grFrame(gr.len(gr.sub(this.pos, s.pos)), 5, v.frame) - this.fovS) * Math.min(1, dt * 2);
    this.fov = this.fovS;
  }
}
class GRDrone extends GRRig {
  constructor() {
    super('drone', 'FPV drone', 'Follow', 'A racing drone chasing low, banking hard through the turns', [GRP('dist', 'Distance', 2, 25, .1, 8.5, 'm'), GRP('height', 'Height', .5, 15, .1, 2.6, 'm'), GRP('bank', 'Bank', 0, 3, .05, 1), GRP('tilt', 'Nose-down tilt', 0, 40, 1, 12, '°'), GRP('fov', 'Field of view', 60, 130, 1, 104, '°'), GRP('lag', 'Stiffness', .5, 8, .1, 2.4)]);
    this.yaw = 0;
    this.rollA = 0;
    this.fl = new GRFollow();
  }
  want(C) {
    return gr.ad(gr.ad(C.sim.pos, grYaw(this.yaw), -this.v.dist), GR_UP, this.v.height + .8 * Math.sin(C.t * .5));
  }
  reset(C) {
    this.yaw = C.sim.heading;
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.yaw = s.heading - grWrap(s.heading - this.yaw) * Math.exp(-2.6 * dt);
    this.pos = C.floor(this.fl.go(C, this.want(C), v.lag, .75, v.lag, .7, dt), .8);
    grLook(this, this.pos, gr.ad(gr.ad(s.pos, grYaw(s.heading), 9), GR_UP, .4));
    this.rollA += (clamp(-s.yawRate * .55 * v.bank, -.6, .6) - this.rollA) * Math.min(1, dt * 4);
    const r = gr.nrm(gr.crs(this.f, this.u)), tl = -v.tilt * GR_D2R * .3;
    this.f = gr.rot(this.f, r, tl);
    this.u = gr.rot(this.u, r, tl);
    this.u = gr.rot(this.u, this.f, -this.rollA);
    grShake(this, (.35 + s.v / 56) * C.shakeK, C.t, 6, 3.3);
    this.fov = v.fov;
  }
}
