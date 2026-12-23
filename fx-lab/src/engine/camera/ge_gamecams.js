/* =====================================================================
   Predator Engine · game cameras, cinematic moves, shared shake and screen effects (the rest of the Camera Systems Lab: its gamecams.js and postfx.js)
   Game       3rd person and 1st person cameras built the way games build them. Both: attach strength (a soft spring arm up to a camera welded to the car),
        free look by dragging that re-centres on its own, aim zoom. 3rd person: separate position and rotation stiffness, a yaw dead zone, look-ahead,
        shoulder offset, ground collision (pulls in fast, eases out), speed pull-back and speed FOV. 1st person: the driver's head leans and nods with
        the g-forces, looks into turns, bobs with the road, dips on landings, steadies the horizon and kicks the FOV on acceleration.
   Cinematic  crane (jib), whip pan, dolly zoom (vertigo), bullet time (slows the whole scene while circling the car), tracking car, flyover reveal. Letterboxed.
   Shake      one trauma value shared by every camera (0–1, shake follows trauma², so small knocks stay small): landings, spins, kerbs and grass, Hit and
        Recoil add to it and it drains on its own; each game camera scales it.
   Screen     each camera asks for its own speed blur, colour fringe, vignette, grain and letterbox (rig.fx); the hit flash comes from the trauma. The page's
        post pass draws them (cur.camFx); nothing changes in the picture when the car cameras are off or Screen effects is off.
   Budget: eight more small rig updates a frame while the car cameras are on; the screen effects add ten texture reads per pixel only while a camera asks for blur or fringe.
   ===================================================================== */
const GG_SPD = 56, GG_BARS = .11;
const ggSS = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}, ggEase = t => t * t * (3 - 2 * t);
/* turn a rig's view the way three.js turns a camera by an Euler 'YXZ': yaw round its up, then pitch round its right (+ looks up), then roll round its forward */
function ggTurn(o, yaw, pitch, roll) {
  if (yaw)
    o.f = gr.rot(o.f, o.u, yaw);
  const r = gr.nrm(gr.crs(o.f, o.u));
  if (pitch) {
    o.f = gr.rot(o.f, r, pitch);
    o.u = gr.rot(o.u, r, pitch);
  }
  if (roll)
    o.u = gr.rot(o.u, o.f, -roll);
  o.f = gr.nrm(o.f);
  o.u = gr.nrm(o.u);
}
/* ---------- the shared shake ---------- */
class GGTrauma {
  constructor() {
    this.t = 0;
    this.kick = 0;
    this.kickV = 0;
    this.flash = 0;
    this.flashC = [1, 1, 1];
  }
  add(x) {
    this.t = Math.min(1, this.t + x);
  }
  hit(x = .55) {
    this.add(x);
    this.flash = Math.max(this.flash, .55);
    this.flashC = [1, .25, .2];
  }
  recoil(x = 1) {
    this.kickV += 9 * x;
    this.add(.18 * x);
  } /* a sharp pitch kick that springs back (degrees) */
  update(dt, sim, onRoad) {
    const s = sim.v / GG_SPD;
    this.t = Math.max(0, this.t - dt * .9);
    if (!sim.air)
      this.t = Math.max(this.t, .1 * s * s); /* speed rumble keeps a floor under it */
    if (onRoad === false && sim.v > 8 && !sim.air)
      this.add(dt * .9); /* off the tarmac: kerbs and grass */
    grSpring1(this, 'kick', 0, 14, .55, dt);
    this.flash = Math.max(0, this.flash - dt * 2.4);
  }
  /* on a rig: rotation (degrees at full trauma) and a little movement (metres at full trauma) in the camera's own axes */
  apply(r, t, k, deg = 6, m = .08, f = 17) {
    const a = this.t * this.t * k;
    if (a > 0) {
      ggTurn(r, grNoise(t * f, 7) * deg * a * GR_D2R, grNoise(t * f, 1) * deg * a * GR_D2R, grNoise(t * f, 13) * deg * .6 * a * GR_D2R);
      const rt = gr.nrm(gr.crs(r.f, r.u)), x = grNoise(t * f * .8, 3) * m * a, y = grNoise(t * f * .8, 5) * m * a, z = grNoise(t * f * .8, 11) * m * a;
      r.pos = gr.ad(gr.ad(gr.ad(r.pos, rt, x), r.u, y), r.f, -z);
    }
    if (this.kick)
      ggTurn(r, 0, this.kick * GR_D2R, 0);
  }
}
/* free look by dragging: yaw and pitch offsets that drift back to centre after a pause */
class GGLook {
  constructor() {
    this.yaw = 0;
    this.pitch = 0;
    this.idle = 9;
  }
  input(dx, dy) {
    this.yaw -= dx * .006;
    this.pitch = clamp(this.pitch - dy * .004, -1, 1);
    this.idle = 0;
  }
  update(dt, delay) {
    this.idle += dt;
    if (this.idle > delay) {
      const k = Math.min(1, dt * 3.2);
      this.yaw = grWrap(this.yaw) * (1 - k);
      this.pitch *= 1 - k;
    }
  }
}
/* ---------- game · third person ---------- */
class GGTps extends GRRig {
  constructor() {
    super('tps', '3rd person', 'Game', 'A game’s third-person camera: attach strength, dead zone, look-ahead, shoulder, collision, free look (drag), aim zoom', [
      GRP('attach', 'Attach strength (0 spring arm → 1 welded)', 0, 1, .01, .3), GRP('dist', 'Distance', 2, 15, .1, 5.6, 'm'), GRP('height', 'Height', .3, 5, .05, 1.65, 'm'), GRP('shoulder', 'Shoulder offset', -2, 2, .05, .55, 'm'),
      GRP('posK', 'Position stiffness', .5, 20, .1, 5), GRP('rotK', 'Rotation stiffness', .5, 20, .1, 7), GRP('dead', 'Yaw dead zone', 0, 30, .5, 4, '°'), GRP('lead', 'Look-ahead', 0, 1.5, .05, .35, 's'),
      GRP('collide', 'Collision (pull in at the ground)', 0, 1, 1, 1), GRP('pull', 'Speed pull-back', 0, 6, .1, 2.2, 'm'), GRP('fov', 'Field of view', 30, 110, 1, 66, '°'), GRP('speedFov', 'Speed FOV', 0, 30, 1, 10, '°'),
      GRP('aimFov', 'Aim zoom FOV', 10, 60, 1, 42, '°'), GRP('recenter', 'Free-look re-centre after', .2, 6, .1, 1.5, 's'), GRP('trauma', 'Shake (× trauma)', 0, 2, .05, 1), GRP('blur', 'Speed blur', 0, 2, .05, .8)
    ]);
    this.kind = 'game';
    this.yaw = 0;
    this.yawV = 0;
    this.fl = new GRFollow();
    this.lk = new GGLook();
    this.col = 1;
    this.aimK = 0;
    this.aim = [0, 0, 0];
    this.fx = {};
  }
  input(dx, dy) {
    this.lk.input(dx, dy);
  }
  want(C, yaw = this.yaw) {
    const v = this.v, s = C.sim, d = (v.dist + v.pull * s.v / GG_SPD) * this.col * (1 - .25 * this.aimK), f = grYaw(yaw + this.lk.yaw), left = [f[2], 0, -f[0]];
    return gr.ad(gr.ad(gr.ad(s.pos, f, -d * Math.cos(this.lk.pitch * .6)), GR_UP, v.height + d * Math.sin(this.lk.pitch * .6)), left, -v.shoulder * (1 + this.aimK * .5));
  }
  reset(C) {
    this.yaw = C.sim.heading;
    this.yawV = 0;
    this.col = 1;
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.lk.update(dt, v.recenter);
    this.aimK += ((C.aiming ? 1 : 0) - this.aimK) * Math.min(1, dt * 8);
    /* rotation follow with a dead zone: only the part of the heading change beyond the zone pulls the camera round */
    let err = grWrap(s.heading - this.yaw);
    const dz = v.dead * GR_D2R;
    err = Math.abs(err) <= dz ? 0 : err - Math.sign(err) * dz;
    const o = { y: 0, yV: this.yawV };
    grSpring1(o, 'y', err, v.rotK, 1, dt);
    this.yaw += o.y;
    this.yawV = o.yV;
    const soft = this.fl.go(C, this.want(C), v.posK, .95, v.posK * .8, .9, dt), rigid = this.want(C, s.heading);
    this.pos = gr.lerp(soft, rigid, v.attach * v.attach);
    this.aim = gr.ad(gr.ad(s.pos, GR_UP, 1.1), s.vel, v.lead);
    const ad = gr.sub(this.aim, s.pos);
    if (gr.len(ad) > 14)
      this.aim = gr.ad(s.pos, gr.nrm(ad), 14);
    /* collision: march from the car to the camera; if the ground cuts the line, pull in fast and ease back out slowly */
    const a = gr.ad(s.pos, GR_UP, 1);
    let hit = 1;
    if (v.collide)
      for (let i = 1; i <= 12; i++) {
        const w = gr.lerp(a, this.pos, i / 12);
        if (w[1] < C.ground(w) + .35) {
          hit = Math.max(.25, (i - 1) / 12);
          break;
        }
      }
    this.col += (hit - this.col) * Math.min(1, dt * (hit < this.col ? 14 : 1.6));
    if (hit < 1)
      this.pos = gr.lerp(a, this.pos, hit);
    C.floor(this.pos, .3);
    grLook(this, this.pos, this.aim);
    C.trauma.apply(this, C.t, v.trauma * C.shakeK);
    const sp = s.v / GG_SPD;
    this.fov = v.fov + v.speedFov * sp + (v.aimFov - v.fov) * this.aimK;
    this.fx = { blur: v.blur * sp * sp * .7, vig: .22 + .25 * this.aimK, ca: .25 * C.trauma.t + .15 * sp * sp * v.blur };
  }
}
/* ---------- game · first person (the driver's head) ---------- */
class GGFps extends GRRig {
  constructor(K) {
    super('fps', '1st person', 'Game', 'The driver’s head: g-force lean and nod, look into the turn, road bob, landing dip, horizon steadying, free look (drag), aim zoom', [
      GRP('attach', 'Attach strength (head stiffness)', 0, 1, .01, .55), GRP('g', 'G-force head motion', 0, 3, .05, 1), GRP('turn', 'Look into the turn', 0, 3, .05, 1), GRP('bob', 'Road bob', 0, 3, .05, .7),
      GRP('dip', 'Landing dip', 0, 3, .05, 1), GRP('level', 'Horizon steadying', 0, 1, .01, .45), GRP('fov', 'Field of view', 40, 120, 1, 76, '°'), GRP('kick', 'Acceleration FOV kick', 0, 20, .5, 7, '°'),
      GRP('aimFov', 'Aim zoom FOV', 10, 60, 1, 38, '°'), GRP('recenter', 'Free-look re-centre after', .2, 6, .1, 1.2, 's'), GRP('trauma', 'Shake (× trauma)', 0, 2, .05, 1), GRP('blur', 'Speed blur', 0, 2, .05, .5)
    ], { interior: true });
    this.kind = 'game';
    this.K = K;
    this.h = [0, 0, 0];
    this.hV = [0, 0, 0];
    this.lk = new GGLook();
    this.yawL = 0;
    this.aimK = 0;
    this.kickF = 0;
    this.fx = {};
  }
  setK(K) {
    this.K = K;
  }
  input(dx, dy) {
    this.lk.input(dx, dy);
  }
  event(type, d) {
    if (type === 'land' && d)
      this.hV[1] -= Math.min(3.5, (d.impact || 4) * .3) * this.v.dip;
  } /* the engine's own land event (with the impact) calls this; the plain one does not */
  reset() {
    this.h = [0, 0, 0];
    this.hV = [0, 0, 0];
  }
  update(dt, C) {
    const v = this.v, s = C.sim, K = this.K, B = C.body;
    this.lk.update(dt, v.recenter);
    this.aimK += ((C.aiming ? 1 : 0) - this.aimK) * Math.min(1, dt * 8);
    /* the head on its neck, in the car's own frame (+x left, +z forward): pushed against the g-forces and sprung back, stiffer the more it is attached */
    const w = 3 + 16 * v.attach, g = v.g * .012, sp = s.v / GG_SPD, bob = v.bob * (s.air ? 0 : 1) * (.004 + .012 * sp) * (grNoise(C.t * 9, 3) + .5 * Math.sin(C.t * 23));
    grSpringV(this.h, this.hV, [-s.accLat * g, -Math.abs(s.accLong) * g * .25 + bob, -s.accLong * g], w, .6, dt);
    this.pos = GM.pt(B, gr.add(K.eye, this.h));
    this.f = gr.nrm(GM.dir(B, [0, 0, 1]));
    this.u = gr.nrm(GM.dir(B, [0, 1, 0]));
    /* where the eyes point: the car's forward, turned into the bend, nodded by braking, rolled with the lean; then steadied toward a level horizon */
    this.yawL += (clamp(s.yawRate * .32 * v.turn, -.5, .5) - this.yawL) * Math.min(1, dt * 4);
    ggTurn(this, this.yawL + this.lk.yaw, clamp(-s.accLong * .006 * v.g, -.12, .12) + this.lk.pitch, clamp(s.accLat * .006 * v.g, -.15, .15));
    if (v.level > 0) {
      const o = {};
      grLook(o, this.pos, gr.add(this.pos, this.f));
      this.u = gr.nrm(gr.lerp(this.u, o.u, v.level));
    }
    C.trauma.apply(this, C.t, v.trauma * C.shakeK * .8, 5, .02, 19);
    this.kickF += (clamp(s.accLong / 6, 0, 1) - this.kickF) * Math.min(1, dt * 3);
    this.fov = v.fov + v.kick * this.kickF + 6 * sp * sp + (v.aimFov - v.fov) * this.aimK;
    this.fx = { blur: v.blur * sp * sp * .8, vig: .3 + .2 * this.aimK, ca: .3 * C.trauma.t };
  }
}
/* ---------- cinematic ---------- */
/* a spot on the track ahead of the car, on the outside of the bend there (+1 = the car's left); how far the car is past a spot (+ = past) */
const ggAhead = (C, ahead) => {
  const T = C.T, s = (C.sim.s + ahead) % T.L, k = C.kAt(s);
  return { s, side: k > 0 ? -1 : 1 };
};
const ggPast = (C, s) => {
  const L = C.T.L;
  let d = C.sim.s - s;
  d = ((d % L) + L) % L;
  if (d > L / 2)
    d -= L;
  return d;
};
class GGCrane extends GRRig {
  constructor() {
    super('crane', 'Crane (jib)', 'Cinematic', 'A jib arm beside the track rises and swings as the car passes, from road level to a high look down the road', [
      GRP('ahead', 'Set up ahead', 60, 300, 5, 140, 'm'), GRP('reach', 'Boom height', 4, 30, .5, 16, 'm'), GRP('off', 'Distance from the road', 6, 30, .5, 12, 'm'), GRP('frame', 'Car size in frame', .08, .7, .01, .26)
    ]);
    this.spot = null;
    this.aim = [0, 0, 0];
    this.fovS = 40;
    this.fx = { bars: GG_BARS, vig: .3 };
  }
  reset(C) {
    this.spot = ggAhead(C, this.v.ahead);
    this.cut = true;
    this.cutNow = true;
  }
  update(dt, C) {
    if (!this.spot || ggPast(C, this.spot.s) > 70)
      this.reset(C);
    const d = ggPast(C, this.spot.s), k = ggSS(-80, 50, d), v = this.v;
    const p = C.surf(this.spot.s + clamp(-d * .12, -7, 7), this.spot.side * (v.off + 3 * k), 0);
    p[1] = Math.max(p[1], C.ground(p)) + 1.2 + (v.reach - 1.2) * k;
    this.pos = p;
    this.aim = gr.lerp(this.aim, gr.ad(C.sim.pos, GR_UP, .6), this.cut ? 1 : Math.min(1, dt * 6));
    grLook(this, this.pos, this.aim);
    const f = grFrame(gr.len(gr.sub(this.pos, C.sim.pos)), 5, v.frame);
    this.fovS += (f - this.fovS) * Math.min(1, dt * (this.cut ? 99 : 2));
    this.fov = clamp(this.fovS, 8, 80);
    this.cut = false;
  }
}
class GGWhip extends GRRig {
  constructor() {
    super('whip', 'Whip pan', 'Cinematic', 'A tripod at the roadside holds on the approach, then whips round after the car as it flashes past, overshooting', [
      GRP('ahead', 'Set up ahead', 60, 300, 5, 150, 'm'), GRP('off', 'Distance from the road', 3, 15, .5, 5.5, 'm'), GRP('fov', 'Lens (field of view)', 10, 70, 1, 30, '°'), GRP('snap', 'Whip speed', 4, 30, .5, 16), GRP('over', 'Overshoot', 0, .9, .01, .45)
    ]);
    this.spot = null;
    this.aim = [0, 0, 0];
    this.aimV = [0, 0, 0];
    this.fx = { bars: GG_BARS, vig: .3 };
  }
  reset(C) {
    const T = C.T;
    this.spot = ggAhead(C, this.v.ahead);
    const p = C.surf(this.spot.s, this.spot.side * (T.road.w / 2 + this.v.off), 0);
    p[1] = C.ground(p) + 1.9;
    this.pos = p; /* 1.9 m (the lab's 1.25 m sat in this world's roadside grass) */
    this.aim = C.surf((this.spot.s - 60 + T.L) % T.L, 0, .6);
    this.aimV = [0, 0, 0];
    this.cutNow = true;
  }
  update(dt, C) {
    if (!this.spot || ggPast(C, this.spot.s) > 60)
      this.reset(C);
    const near = Math.abs(ggPast(C, this.spot.s)) < 28, v = this.v;
    grSpringV(this.aim, this.aimV, gr.ad(C.sim.pos, GR_UP, .6), near ? v.snap : 2.2, near ? 1 - v.over : 1, dt);
    grLook(this, this.pos, this.aim);
    this.fov = v.fov;
    const sw = gr.len(this.aimV) / Math.max(1, gr.len(gr.sub(this.pos, this.aim))); /* how fast the camera turns (rad/s): motion blur */
    this.fx = { bars: GG_BARS, vig: .3, blur: clamp(sw * .12, 0, 1.4) };
  }
}
class GGVertigo extends GRRig {
  constructor() {
    super('vertigo', 'Dolly zoom', 'Cinematic', 'Vertigo: the camera pulls back as the lens zooms in, so the car stays the same size while the world stretches behind it', [
      GRP('near', 'Closest', 3, 15, .5, 5, 'm'), GRP('far', 'Furthest', 15, 80, 1, 34, 'm'), GRP('period', 'Cycle', 3, 16, .5, 8, 's'), GRP('frame', 'Car size in frame', .15, .9, .01, .46), GRP('height', 'Height', .3, 5, .05, 1.2, 'm')
    ]);
    this.ph = 0;
    this.yaw = 0;
    this.fx = { bars: GG_BARS, vig: .35 };
  }
  reset(C) {
    this.ph = 0;
    this.yaw = C.sim.heading;
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.ph = (this.ph + dt / v.period) % 1;
    const e = ggEase(.5 - .5 * Math.cos(this.ph * Math.PI * 2)), d = v.near + (v.far - v.near) * e;
    this.yaw = s.heading - grWrap(s.heading - this.yaw) * Math.exp(-4 * dt);
    this.pos = C.floor(gr.ad(gr.ad(s.pos, grYaw(this.yaw), -d), GR_UP, v.height), .3);
    grLook(this, this.pos, gr.ad(s.pos, GR_UP, .55));
    this.fov = grFrame(gr.len(gr.sub(this.pos, s.pos)), 4.6, v.frame);
  }
}
class GGBullet extends GRRig {
  constructor() {
    super('bullet', 'Bullet time', 'Cinematic', 'Time slows to a crawl while the camera circles the car low, then speeds back up', [
      GRP('radius', 'Radius', 3, 15, .1, 6.5, 'm'), GRP('height', 'Height', .2, 5, .05, .8, 'm'), GRP('turn', 'Turns per shot', .25, 2, .05, 1), GRP('slow', 'Time scale', .05, 1, .01, .22), GRP('shot', 'Shot length (real time)', 2, 12, .5, 6, 's'), GRP('fov', 'Field of view', 20, 90, 1, 46, '°')
    ]);
    this.a = 0;
    this.t = 0;
    this.timeK = 1;
    this.fx = { bars: GG_BARS, vig: .4 };
  }
  reset() {
    this.t = 0;
    this.a = 0;
  }
  update(dt, C) {
    const v = this.v, s = C.sim, real = dt / Math.max(.02, this.timeK);
    this.t = (this.t + real) % v.shot;
    const u = this.t / v.shot;
    this.timeK = 1 - (1 - v.slow) * ggSS(0, .18, u) * ggSS(1, .82, u); /* ramps down, holds, ramps back up (the engine scales its time step by this) */
    this.a = s.heading + Math.PI * .7 + u * v.turn * Math.PI * 2;
    this.pos = C.floor([s.pos[0] + Math.sin(this.a) * v.radius, s.pos[1] + v.height, s.pos[2] + Math.cos(this.a) * v.radius], .2);
    grLook(this, this.pos, gr.ad(s.pos, GR_UP, .5));
    this.fov = v.fov;
    this.fx = { bars: GG_BARS, vig: .4, ca: .25 * (1 - this.timeK) };
  }
}
class GGTracking extends GRRig {
  constructor() {
    super('tracking', 'Tracking car', 'Cinematic', 'A camera car drives alongside at road level, drifting from the rear quarter to the front quarter and back', [
      GRP('side', 'Beside (+ left)', -9, 9, .1, -4.8, 'm'), GRP('swing', 'Rear to front drift', 0, 12, .1, 6, 'm'), GRP('period', 'Drift period', 4, 30, .5, 11, 's'), GRP('height', 'Height', .3, 4, .05, .85, 'm'),
      GRP('fov', 'Field of view', 15, 90, 1, 38, '°'), GRP('lag', 'Driver smoothness', .5, 8, .1, 2.2), GRP('shake', 'Car shake', 0, 2, .05, .6)
    ]);
    this.fl = new GRFollow();
    this.ph = 0;
    this.fx = { bars: GG_BARS, vig: .3 };
  }
  want(C) {
    const s = C.sim, f = grYaw(s.heading), left = [f[2], 0, -f[0]];
    return gr.ad(gr.ad(gr.ad(s.pos, left, this.v.side), f, this.v.swing * Math.sin(this.ph)), GR_UP, this.v.height);
  }
  reset(C) {
    this.pos = this.want(C);
    this.fl.snap(C.sim.pos, this.pos);
  }
  update(dt, C) {
    const v = this.v;
    this.ph += dt * Math.PI * 2 / v.period;
    this.pos = C.floor(this.fl.go(C, this.want(C), v.lag, .9, v.lag, .9, dt), .3);
    grLook(this, this.pos, gr.ad(C.sim.pos, GR_UP, .5));
    ggTurn(this, grNoise(C.t * 3, 5) * .25 * v.shake * GR_D2R, grNoise(C.t * 3, 2) * .25 * v.shake * GR_D2R, grNoise(C.t * 2, 8) * .3 * v.shake * GR_D2R);
    this.fov = v.fov;
  }
}
class GGReveal extends GRRig {
  constructor() {
    super('reveal', 'Flyover reveal', 'Cinematic', 'Starts high, looking straight down on the car, then descends and tilts into a chase behind it', [
      GRP('high', 'Start height', 20, 200, 1, 85, 'm'), GRP('shot', 'Shot length', 3, 16, .5, 8, 's'), GRP('end', 'End distance behind', 3, 20, .5, 7.5, 'm'), GRP('fov', 'Field of view', 20, 90, 1, 55, '°')
    ]);
    this.t = 0;
    this.fx = { bars: GG_BARS, vig: .3 };
  }
  reset() {
    this.t = 0;
    this.cutNow = true;
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    this.t += dt;
    if (this.t > v.shot + 1.5)
      this.reset(C);
    const e = ggEase(clamp(this.t / v.shot, 0, 1)), f = grYaw(s.heading);
    const a = gr.ad(gr.ad(s.pos, f, 6), GR_UP, v.high), b = gr.ad(gr.ad(s.pos, f, -v.end), GR_UP, 2.2);
    this.pos = C.floor(gr.lerp(a, b, e), .5); /* from above and a little ahead, down to behind */
    grLook(this, this.pos, gr.ad(gr.ad(s.pos, f, 9 * e), GR_UP, .6 * e), e < .02 ? f : GR_UP);
    this.fov = v.fov;
  }
}
/* rig ids for the panel names that follow the 27 in GE_RIG_NAMES (ge_core.js) */
const GG_IDS = ['tps', 'fps', 'crane', 'whip', 'vertigo', 'bullet', 'tracking', 'reveal'];
{
  const G = GameEngine, rb = G.rigsBuild, rr = Predator.hook('rigsRemount'), ru = G.rigsUpdate, ro = G.rigOverlay, ptr = Predator.hook('pointer'), up = G.update;
  G.rigsBuild = function () {
    rb.call(this);
    const K = this.car.K, add = [new GGTps(), new GGFps(K), new GGCrane(), new GGWhip(), new GGVertigo(), new GGBullet(), new GGTracking(), new GGReveal()];
    for (const r of add) {
      this.rigs.list.push(r);
      this.rigs.by[r.id] = r;
    }
    this.rigs.by.director.extra = [['crane', .9], ['whip', .8], ['vertigo', .6], ['tracking', 1], ['reveal', .5]]; /* bullet time slows the whole scene: only when chosen */
    if (!this._ggSub) {
      this._ggSub = true;
      const E = this.events, tr = () => this.rigCtx && this.rigCtx.trauma;
      E.on('vehicle.land', d => {
        const T = tr();
        if (T)
          T.add(Math.min(.85, .15 + ((d && d.impact) || 0) * .07));
        if (this.rigs && this.rigs.by.fps)
          this.rigs.by.fps.event('land', d || {});
      });
      E.on('vehicle.spin', () => {
        const T = tr();
        if (T)
          T.add(.4);
      });
      E.on('vehicle.jump', () => {
        const T = tr();
        if (T)
          T.add(.15);
      });
    }
  };
  Predator.hook('rigsRemount', function () {
    rr.call(this);
    if (this.rigs && this.rigs.by.fps)
      this.rigs.by.fps.setK(this.car.K);
  });
  G.rigsUpdate = function (dt, P) {
    if (!this.carOn) {
      this.timeK = 1;
      this.camFx = null;
      return ru.call(this, dt, P);
    }
    const C = this.rigCtx || (this.rigCtx = {}), S = this.carSim, T = this.trk;
    if (!C.trauma) {
      C.trauma = new GGTrauma();
      C.aiming = false;
    }
    C.surf = (s, side, h) => {
      const a = this.tYaw(s);
      return [this.tf(T.X, s) + Math.cos(a) * side, this.tf(T.Y, s) + h, this.tf(T.Z, s) - Math.sin(a) * side];
    }; /* a point on the track: s along, side to the car's left, h up */
    C.kAt = s => this.tf(T.kD, s);
    if (S)
      C.trauma.update(dt, S, Math.abs(S.slide || 0) < T.road.w / 2 + .6);
    ru.call(this, dt, P);
    const R = this.rigCur, L = R && (R.kind === 'director' ? R.sub : R);
    if (L && L !== R && L.cutNow) {
      L.cutNow = false;
      this.rigCutNow(R);
    } /* a cinematic move that sets up again under the director is a cut */
    this.timeK = L && L.timeK || 1;
    const fx = P.camFx !== false && L && L.fx, tr = C.trauma;
    this.camFx = fx || tr.flash > 0 ? { blur: fx && fx.blur || 0, ca: fx && fx.ca || 0, vig: fx && fx.vig || 0, grain: fx ? (fx.grain ?? .35) : 0, bars: fx && fx.bars || 0, flash: tr.flash, flashC: tr.flashC } : null;
    if (this.ggAim) {
      const on = !!(L && L.kind === 'game');
      if (on !== this.ggAim.on) {
        this.ggAim.on = on;
        this.ggAim.style.display = on ? 'flex' : 'none';
      }
      this.ggAim.style.background = C.aiming ? 'rgba(255,59,48,.75)' : 'rgba(14,15,18,.62)';
    }
  };
  /* the on-screen bar gains Hit, Recoil and (on a game camera) Aim */
  G.rigOverlay = function (on) {
    ro.call(this, on);
    this.ggAim = null;
    if (!on || !this.rigEl)
      return;
    const root = this.rigEl.root, P = state.game_engine.fx;
    const pill = 'position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;border-radius:999px;background:rgba(14,15,18,.62);border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;font:600 13px system-ui,sans-serif;';
    const btn = (css, label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = pill + css;
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
      root.appendChild(b);
      return b;
    };
    btn('left:14px;bottom:178px;height:40px;padding:0 14px;', 'Hit', () => GE.hit());
    btn('left:72px;bottom:178px;height:40px;padding:0 14px;', 'Recoil', () => GE.recoil());
    this.ggAim = btn('right:14px;bottom:226px;height:46px;padding:0 16px;display:none;', 'Aim', () => GE.aim());
    this.ggAim.on = false;
  };
  /* dragging on a game camera is free look */
  Predator.hook('pointer', function (e, P) {
    if (P && P.camMode === GE_CAM[4] && this.rigCur && this.rigCur.kind === 'game') {
      if (!e.first)
        this.rigCur.input(e.dx * 900, -e.dy * 400);
      return;
    }
    return ptr.call(this, e, P);
  });
  /* bullet time: the whole scene runs on the slowed clock */
  G.update = function (dt, t, P) {
    return up.call(this, dt * (this.timeK || 1), t, P);
  };
  G.timeK = 1;
  Predator.give('camFx', null);
}
Object.assign(GE, {
  /* GE.hit() a hit: shake and a red flash · GE.recoil() a sharp pitch kick · GE.aim(on) aim zoom on the game cameras (no argument: toggle) · GE.trauma() the shared shake now */
  hit(x) {
    const C = GameEngine.rigCtx;
    if (C && C.trauma)
      C.trauma.hit(x);
    return !!C;
  }, recoil(x) {
    const C = GameEngine.rigCtx;
    if (C && C.trauma)
      C.trauma.recoil(x);
    return !!C;
  },
  aim(on) {
    const C = GameEngine.rigCtx;
    if (!C)
      return false;
    C.aiming = on == null ? !C.aiming : !!on;
    return C.aiming;
  }, trauma() {
    const C = GameEngine.rigCtx;
    return C && C.trauma ? +C.trauma.t.toFixed(3) : 0;
  }
});
