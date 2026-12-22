/* Predator Engine · car camera rigs: maths helpers, the follow spring, the rig base class and the car-mounted rigs (camera/rigs_lib.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GR_D2R = Math.PI / 180, GR_UP = [0, 1, 0];
const gr = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], ad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  len: a => Math.hypot(a[0], a[1], a[2]), nrm: a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }, crs: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  rot: (v, ax, an) => {
    const c = Math.cos(an), s = Math.sin(an), d = ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2], x = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]];
    return [v[0] * c + x[0] * s + ax[0] * d * (1 - c), v[1] * c + x[1] * s + ax[1] * d * (1 - c), v[2] * c + x[2] * s + ax[2] * d * (1 - c)];
  } };
const grLook = (o, pos, ta, up = GR_UP) => {
  const f = gr.nrm(gr.sub(ta, pos));
  let r = gr.crs(f, up);
  if (gr.len(r) < 1e-4)
    r = gr.crs(f, [0, 0, 1]);
  r = gr.nrm(r);
  o.f = f;
  o.u = gr.crs(r, f);
};
const grNoise = (t, s) => Math.sin(t * 1.13 + s) * .5 + Math.sin(t * 2.71 + s * 1.7) * .3 + Math.sin(t * 5.93 + s * 2.3) * .2;
/* small rotation (degrees) about the rig's own axes: yaw round up, pitch round right, roll round forward */
function grShake(o, amp, t, fr, sd) {
  if (amp <= 0)
    return;
  const r = gr.nrm(gr.crs(o.f, o.u)), y = grNoise(t * fr, sd + 9) * amp * GR_D2R, p = grNoise(t * fr, sd) * amp * GR_D2R, rl = grNoise(t * fr, sd + 21) * amp * .5 * GR_D2R;
  o.f = gr.rot(gr.rot(o.f, o.u, y), r, p);
  o.u = gr.rot(gr.rot(o.u, r, p), o.f, rl);
}
const grFrame = (dist, size, frac) => clamp(2 * Math.atan(size / (2 * Math.max(dist, .1) * frac)) / GR_D2R, 5, 100);
const grYaw = y => [Math.sin(y), 0, Math.cos(y)];
const grWrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function grSpring1(o, k, t, w, z, dt, tv = 0) {
  const n = Math.max(1, Math.ceil(dt * w * 2)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const a = -w * w * (o[k] - t) - 2 * z * w * (o[k + 'V'] - tv);
    o[k + 'V'] += a * h;
    o[k] += o[k + 'V'] * h;
  }
}
function grSpringV(x, v, t, w, z, dt) {
  const n = Math.max(1, Math.ceil(dt * w * 2)), h = dt / n;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++) {
      const a = -w * w * (x[c] - t[c]) - 2 * z * w * v[c];
      v[c] += a * h;
      x[c] += v[c] * h;
    }
}
/* horizontal offsets from the car are sprung (so speed alone adds no lag); height is sprung in the world but told how fast the road climbs, so only jumps and bumps make it trail */
class GRFollow {
  constructor() {
    this.off = [0, 0, 0];
    this.offV = [0, 0, 0];
    this.y = 0;
    this.yV = 0;
  }
  snap(c, d) {
    this.off = [d[0] - c[0], 0, d[2] - c[2]];
    this.offV = [0, 0, 0];
    this.y = d[1];
    this.yV = 0;
    return this;
  }
  go(C, d, w, z, wy, zy, dt) {
    const c = C.sim.pos;
    grSpringV(this.off, this.offV, [d[0] - c[0], 0, d[2] - c[2]], w, z, dt);
    grSpring1(this, 'y', d[1], wy, zy, dt, C.sim.air ? 0 : C.sim.vy);
    return [c[0] + this.off[0], this.y, c[2] + this.off[2]];
  }
}
const GRP = (k, label, min, max, step, d, unit = '') => ({ k, label, min, max, step, d, unit });
class GRRig {
  constructor(id, name, group, hint, params, extra = {}) {
    this.id = id;
    this.name = name;
    this.group = group;
    this.hint = hint;
    this.params = params;
    this.v = {};
    this.def = {};
    for (const p of params)
      this.v[p.k] = this.def[p.k] = p.d;
    this.pos = [0, 0, 0];
    this.f = [0, 0, 1];
    this.u = [0, 1, 0];
    this.fov = 60;
    this.interior = false;
    this.kind = 'world';
    Object.assign(this, extra);
  }
  reset() { }
  event() { }
}
/* ---------- attached ---------- */
function grMountDefs(K) {
  const L = K.mirrorL, aim = (a, b) => {
    const d = gr.sub(b, a);
    return [Math.atan2(d[0], d[2]) / GR_D2R, Math.atan2(d[1], Math.hypot(d[0], d[2])) / GR_D2R];
  };
  const mc = [L[0] + .13, L[1] - .05, L[2] - .42], [mY, mP] = aim(mc, L), wc = [K.track + .56, .3, K.frontZ - .78], [wY, wP] = aim(wc, [K.track, K.wheelR, K.frontZ]);
  return [['bumper', 'Bumper', 'Low on the nose, looking down the road', [0, .3, K.noseZ + .04], [0, -1.5, 0], 76, .2], ['splitter', 'Splitter', 'A hand’s width off the tarmac under the nose', [0, .13, K.noseZ + .08], [0, 1, 0], 84, .25],
    ['hood', 'Hood', 'On the bonnet, the classic racing view', [0, K.hoodY + .07, K.hoodZ], [0, -4, 0], 70, .15], ['cockpit', 'Cockpit', 'Driver’s eye, through the glass', K.eye.slice(), [0, -5, 0], 74, .15, { interior: true }],
    ['roof', 'Roof', 'Above the cabin, looking ahead', [0, K.roofTop + .09, K.roofZ], [0, -7, 0], 74, .2], ['sideF', 'Side · forward', 'On the rocker panel: the flank and the road ahead', [K.halfW + .1, .48, K.rearZ + .45], [-4, 0, 0], 78, .25],
    ['sideB', 'Side · back', 'On the door, looking back past the rear wheel', [K.halfW + .1, .52, K.frontZ - .2], [184, -2, 0], 78, .25], ['mirror', 'Mirror', 'Low on the door, looking up at the wing mirror', mc, [mY, mP, 0], 34, .2],
    ['wheel', 'Wheel', 'Outside the front wheel: steering, spin, kerbs', wc, [wY, wP, 0], 62, .3], ['rear', 'Rear', 'Reversing camera on the tail', [0, .5, K.tailZ - .04], [180, -10, 0], 86, .2],
    ['wing', 'Wing', 'On the rear wing, over the engine and roof', [0, K.wingY + .1, K.wingZ + .1], [0, -8, 0], 76, .2], ['nosePole', 'Front pole', 'On a pole ahead of the nose, looking back at the cabin', [0, 1.05, K.noseZ + 1.8], [180, -10, 0], 58, .3],
    ['tailPole', 'Tail pole', 'Rigid pole behind: no lag, the car never moves in frame', [0, 1.8, K.tailZ - 3.6], [0, -10, 0], 62, .25]];
}
class GRMount extends GRRig {
  constructor(m) {
    const [id, name, hint, p, r, fov, sh, ex] = m;
    super(id, name, 'Attached', hint, [GRP('x', 'Across (+ left)', -3, 3, .01, +p[0].toFixed(2), 'm'), GRP('y', 'Height', -.2, 3, .01, +p[1].toFixed(2), 'm'), GRP('z', 'Along (+ forward)', -8, 6, .01, +p[2].toFixed(2), 'm'),
      GRP('yaw', 'Yaw', -180, 180, 1, Math.round(r[0] > 180 ? r[0] - 360 : r[0]), '°'), GRP('pitch', 'Pitch', -60, 60, .5, +r[1].toFixed(1), '°'), GRP('roll', 'Roll', -45, 45, .5, r[2], '°'),
      GRP('fov', 'Field of view', 10, 110, 1, fov, '°'), GRP('shake', 'Vibration', 0, 2, .05, sh), GRP('gimbal', 'Horizon lock', 0, 1, .05, 0)], ex || {});
    this.kind = 'mount';
  }
  update(dt, C) {
    const v = this.v, B = C.body, cy = Math.cos((180 + v.yaw) * GR_D2R), sy = Math.sin((180 + v.yaw) * GR_D2R), cp = Math.cos(v.pitch * GR_D2R), sp = Math.sin(v.pitch * GR_D2R), cr = Math.cos(v.roll * GR_D2R), sr = Math.sin(v.roll * GR_D2R);
    /* R = Ry(180+yaw) Rx(pitch) Rz(roll); a camera looks down its -Z */
    const fL = [-cp * sy, sp, -cp * cy], uL = [-sr * cy + cr * sp * sy, cr * cp, sr * sy + cr * sp * cy];
    this.pos = GM.pt(B, [v.x, v.y, v.z]);
    this.f = gr.nrm(GM.dir(B, fL));
    this.u = gr.nrm(GM.dir(B, uL));
    if (v.gimbal > 0) {
      const o = {};
      grLook(o, this.pos, gr.add(this.pos, this.f));
      this.u = gr.nrm(gr.lerp(this.u, o.u, v.gimbal));
    }
    const s = C.sim.v / 56;
    grShake(this, (v.shake * (.05 + .28 * s * s) + C.jolt * 1.2) * C.shakeK, C.t, 23, this.id.length * 3.1);
    this.fov = v.fov;
  }
}
