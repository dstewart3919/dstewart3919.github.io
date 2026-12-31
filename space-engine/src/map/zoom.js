/* One pull-back from right behind the ship to the whole galaxy. S is how far you are from the ship: the power of ten,
   in km (-0.7 is the seat behind it, 5.8 the Earth as a dot, 18 the Milky Way).
   Up to hand(world) the real world is on the screen, seen from further and further off (this file moves the eye).
   There, with the world only a few pixels wide, the star map (galaxy.js) takes over from exactly the same place,
   looking the same way; the last picture of the one melts into the first of the other (Veil). Coming back in is the
   same, the other way round. */
import * as THREE from 'three';
import { R, V3, eye, clamp, sstep, state } from '../engine/world.js';
import { Clock } from '../worlds/clock.js';
import * as Orb from '../worlds/orbits.js';

export const MIN = -0.72,
  MAX = 18.35,
  FARR = 110;
export const hand = w => Math.log10(FARR * w.R * (w.star ? Math.max(1, w.G || 1) : 1));

const Z = new V3(0, 0, 1),
  _m = new THREE.Matrix4(),
  O = new V3(),
  t1 = new V3(),
  t2 = new V3(),
  q = new THREE.Quaternion(),
  dir = new V3(),
  up = new V3(),
  at = new V3(),
  near = new V3();

const swing = (out, a, b, k) => {
  const c = clamp(a.dot(b), -1, 1),
    w = Math.acos(c);
  if (w < 1e-4) return out.copy(b);
  if (w > 3.1)
    return out
      .copy(a)
      .lerp(t2.set(b.y, -b.x, b.z).normalize(), k < 0.5 ? k * 2 : 2 - k * 2)
      .normalize();
  const s = Math.sin(w),
    A = Math.sin((1 - k) * w) / s,
    B = Math.sin(k * w) / s;
  return out.set(a.x * A + b.x * B, a.y * A + b.y * B, a.z * A + b.z * B).normalize();
};

/** the map's own up, in the open: north of the planets' plane. The map's directions are the still frame's (orbits.js),
    the scene turns with the Earth */
const mapUp = out => out.set(Orb.POLE.x, Orb.POLE.y, Orb.POLE.z).applyAxisAngle(Z, -Orb.turn(Clock.jd));
export const toMap = v => v.applyAxisAngle(Z, Orb.turn(Clock.jd)),
  fromMap = v => v.applyAxisAngle(Z, -Orb.turn(Clock.jd));

export const Zoom = {
  S: MIN,
  to: MIN,
  v: 0,
  on: false,
  hand: false,
  far: new V3(),
  aimed: false,
  seat: false, // far: which way the eye lies from the world's middle when far out
  start(S) {
    if (!this.on) {
      this.on = true;
      this.S = Ship_.S0;
      this.v = 0;
      this.aimed = false;
      this.seat = Ship_.s.inside;
      Ship_.s.inside = false;
    }
    this.to = clamp(S, MIN, MAX);
  },
  pinch(f) {
    this.hand = true;
    this.start((this.on ? this.to : MIN) - Math.log10(f) * 1.25);
  },
  reset() {
    if (this.on && this.seat) {
      Ship_.s.inside = true;
    }
    this.on = this.aimed = false;
    this.S = this.to = MIN;
    this.v = 0;
  },
  /** back from the map: from is the way the eye lies, in the open */
  back(S, from) {
    if (!this.on) {
      this.seat = Ship_.s.inside;
      Ship_.s.inside = false;
    }
    this.on = true;
    this.S = S;
    this.to = Math.min(this.to, S - 0.01);
    this.v = 0;
    this.far.copy(from);
    this.aimed = true;
  },
  drag(dx, dy) {
    this.ox = (this.ox || 0) - dx * 0.006;
    this.oy = clamp((this.oy || 0) + dy * 0.006, -1.2, 1.2);
  },
  /** put the eye where it belongs. Returns true once it is time for the map */
  update(dt, camera, S) {
    if (!this.on) return false;
    const w = S.at,
      H = hand(w),
      top = this.hand ? 7 : 2.7,
      want = clamp((this.to - this.S) * (this.hand ? 6 : 1.7), -top, top);
    this.v += (want - this.v) * (1 - Math.exp(-dt * (this.hand ? 16 : 3.2)));
    this.S += this.v * dt;
    if (this.to <= MIN && this.S < MIN + 0.012) {
      this.reset();
      this.ox = this.oy = 0;
      return false;
    }
    this.S = Math.max(MIN, this.S);
    at.copy(S.pos).sub(w.C);
    const r = at.length(),
      n = at.divideScalar(r || 1),
      x = this.S,
      S1 = Math.min(H - 0.7, Math.log10(2.6 * w.R));
    near.copy(S.camPos).sub(S.pos);
    const d0 = near.length();
    near.divideScalar(d0);
    const d = Math.pow(10, x) * (1 + (d0 / 0.19055 - 1) * (1 - sstep(MIN, 0.6, x))),
      a = sstep(S1, H, x);
    if (!this.aimed) {
      this.far.copy(n);
    }
    const b = sstep(-0.45, Math.min(1.5, S1), x);
    swing(dir, near, n, b);
    if (a > 0) swing(dir, n, this.far, a);
    mapUp(t1);
    up.copy(S.u).lerp(S.f, b);
    if (up.lengthSq() < 0.01) up.copy(S.f);
    up.normalize();
    const c = sstep(Math.max(1.6, S1 - 1.6), H - 0.15, x);
    up.lerp(t1.addScaledVector(up, 0.02), c).normalize();
    if (this.ox || this.oy) {
      if (!this.to || this.to <= MIN) {
        const k = Math.exp(-dt * 2);
        this.ox *= k;
        this.oy *= k;
      }
      dir.applyAxisAngle(up, this.ox || 0);
      t2.crossVectors(up, dir).normalize();
      dir.applyAxisAngle(t2, -(this.oy || 0) * (x < 1.5 ? 0.4 : 1));
    }
    if (a > 0) {
      eye.copy(w.C).addScaledVector(dir, r + d);
      at.copy(w.C);
    } else {
      eye.copy(S.pos).addScaledVector(dir, d);
      at.copy(S.pos).addScaledVector(S.f, 0.6 * (1 - sstep(MIN, 0.4, x)));
    }
    if (x < 3 && w.state.phase !== 'gone') {
      const h = w.altitude(eye),
        lo = Math.min(0.02, d * 0.1);
      if (h < lo) eye.addScaledVector(n, lo - h);
    }
    t2.copy(at).sub(eye).normalize();
    if (Math.abs(up.dot(t2)) > 0.995) up.addScaledVector(S.r, 0.2);
    q.setFromRotationMatrix(_m.lookAt(O, t2, up));
    const k = sstep(MIN, MIN + 0.45, x);
    if (k < 1) camera.quaternion.copy(S.camQ).slerp(q, k);
    else camera.quaternion.copy(q);
    return x >= H;
  },
};

const Ship_ = { s: null, S0: MIN };
export const bind = s => {
  Ship_.s = s;
};

/* the last picture of the view you are leaving, kept for half a second: it fades into the new one */
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { t: { value: null }, uK: { value: 0 }, uZ: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader:
      'uniform sampler2D t; uniform float uK, uZ; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)/uZ+0.5; gl_FragColor=vec4(texture2D(t,p).rgb,uK); }',
  }),
);

quad.frustumCulled = false;
const stage = new THREE.Scene(),
  flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  size = new THREE.Vector2();
stage.add(quad);

export const Veil = {
  k: 0,
  tex: null,
  S0: 0,
  last: 0,
  /** right after a picture has been drawn: keep it */
  take(r, S) {
    r.setRenderTarget(null);
    r.getDrawingBufferSize(size);
    if (!this.tex || this.tex.image.width !== size.x || this.tex.image.height !== size.y) {
      if (this.tex) this.tex.dispose();
      this.tex = new THREE.FramebufferTexture(size.x, size.y);
      this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    }
    r.copyFramebufferToTexture(this.tex);
    this.k = 1;
    this.S0 = S;
    this.last = state.now || 0;
  },
  draw(r, S, dt) {
    if (this.k <= 0) return;
    this.k = Math.max(0, this.k - dt / 0.4);
    if (this.k <= 0) return;
    const U = quad.material.uniforms;
    U.t.value = this.tex;
    U.uK.value = this.k * this.k * (3 - 2 * this.k);
    U.uZ.value = 1; // the stars do not move as you pull back, and the world is only a dot: nothing to scale
    const a = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.render(stage, flat);
    r.autoClear = a;
  },
};

void R;
