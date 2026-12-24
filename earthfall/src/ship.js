// The Obsidian Dagger (model from rig-motion-lab) and how it flies.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { R, V3, eye, sunDir, sunDir as sunNow, state, clamp, lerp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from './world.js';
import { EARTH, WORLDS, worldAt } from './worlds.js';
import { Light, sunShare } from './light.js';
import { makeThrust } from './thrust.js';
import * as Mach from './mach.js';
import * as Shed from './shed.js';
import * as Feel from './feel.js';
import { makeEntry, heatHull } from './entry.js';
import { Jump } from './jump.js';
import { makeCockpit } from './cockpit.js';
import * as Ice from './ringrocks.js';
import * as Belt from './belt.js';
import * as Trails from './trails.js';
import { Lamp } from './skyfall.js';
import * as Glare from './glare.js';

export const scene = new THREE.Scene(); // drawn after the atmosphere, so the ship is never hazed over
const sunLight = new THREE.DirectionalLight(0xfff2e0, 3.2), fill = new THREE.HemisphereLight(0x6f8fc0, 0x20242c, 0.9), blaze = new THREE.DirectionalLight(0xffffff, 0); /* blaze: the light of whatever burns near it */ const _bc = new V3(), _bd = new V3();
scene.add(sunLight, sunLight.target, fill, blaze, blaze.target, Feel.bounce, Feel.bounce.target, Feel.hull, Feel.loose);
const holder = new THREE.Group(), tilt = new THREE.Group(); holder.add(tilt); scene.add(holder);
const M = 0.001; // model metres -> km

const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: LOG_PARS_V + `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `varying vec2 vP; uniform float uK; void main(){ ` + LOG_F + ` float r=length(vP), a=atan(vP.y,vP.x), w=0.06+0.12*uK, n=0.75+0.25*sin(a*9.0+uK*4.0)*sin(a*23.0-uK*7.0), k=exp(-pow((r-0.82)/w,2.0))*(r<0.82 ? 1.0 : exp(-(r-0.82)*18.0))*n*(1.0-uK)*(1.0-uK)*smoothstep(0.0,0.08,uK)*0.6; if(k<0.003) discard; gl_FragColor=vec4(vec3(0.88,0.93,1.0)*k,k); }`,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); ring.frustumCulled = false; ring.visible = false; ring.renderOrder = 9; let ringT = 9;
let ext, pit; const _q3 = new THREE.Quaternion(), _eu = new THREE.Euler();
let jets, entry, skin; // engines (thrust.js), re-entry fire and the glow of the hull (entry.js)

export const Ship = {
  pos: new V3(), q: new THREE.Quaternion(), f: new V3(), u: new V3(), r: new V3(),
  speed: 0, throttle: 0, boost: false, alt: 0, heat: 0, landed: true,
  stick: { x: 0, y: 0 }, auto: null, // 'launch' | 'return' | null
  at: EARTH, camPos: new V3(), camQ: new THREE.Quaternion(), push: 0, trail: null, fell: 0, boom: 0, inside: false, lookX: 0, lookY: 0, lookT: 9, /* inside: the pilot's seat. lookX, lookY: looking around, radians; lookT: seconds since the last drag */ burn: 0.35, swell: 1, soot: 0, toss: null, /* thrown about by a blast (blast) */ drift: 0, /* the throttle it is left with after a jump, so it never hangs quite still */ came: {}, hard: false, scuff: 0, /* how scratched the glass is, 0 to 1: each knock adds to it, and it clears in half a minute (main.js) */ glow: 0, belly: 0, bank: 0, pitchVis: 0, ready: false,

  async init(onProgress) {
    const g = await new GLTFLoader().loadAsync('assets/dagger.glb'); onProgress();
    const model = g.scene; model.scale.setScalar(M); model.rotation.y = NOSE_TURN;
    model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 0.6; } } });
    tilt.add(model); this.model = model;
    jets = makeThrust(0.35); { const g = new THREE.Group(); g.scale.copy(model.scale); g.rotation.copy(model.rotation); entry = makeEntry('ship'); skin = heatHull(model); g.add(jets, entry.mesh); ext = new THREE.Group(); Mach.mask(model); ext.add(model, g, ring, Mach.group); tilt.add(ext); pit = makeCockpit(); holder.add(pit.root, Shed.group); } // beside the model, not in it: the fleet's copies get their own
    this.reset(); this.ready = true;
  },
  reset() {
    this.at = EARTH; const up = EARTH.home;
    this.pos.copy(up).multiplyScalar(R + EARTH.groundAt(up) + gear(this.at));
    // face roughly toward the sun so it is in view at the start
    const fwd = new V3().copy(sunDir).addScaledVector(up, -sunDir.dot(up)).normalize().applyAxisAngle(up, -0.5);
    this.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(), fwd, up));
    this.speed = 0; this.throttle = 0; this.landed = true; this.auto = null; this.heat = 0; this.glow = 0; this.axes(); this.snapCamera();
  },
  /** its world has moved by d and turned by th, a quaternion (clock.js): go with it. from: where the world's middle was */
  carried(w, from, d, th) { for (const p of [this.pos, this.camPos]) p.sub(from).applyQuaternion(th).add(from).add(d); this.q.premultiply(th).normalize(); this.camQ.premultiply(th); this.axes(); },
  axes() { this.f.set(0, 0, -1).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q); this.r.set(1, 0, 0).applyQuaternion(this.q); },
  /** top speed grows with altitude, so the same throttle works on the deck and between worlds (km/s) */
  vmax(alt) { return clamp(0.16 + 0.085 * alt + 0.00004 * alt * alt, 0.16, 30000 + 60000 * sstep(4e5, 6e6, alt)); },

  /* Holes through a world. Distance to the ground means nothing in there (the wall is always close), so a shaft has its own rules:
     a speed that suits its length, walls the ship slides along, and a light hand that keeps it on the middle line when the stick is let go.
     The rules begin a little way out from each mouth. Returns null, or where the ship is in the nearest shaft, in the world's own units. */
  sh: null,
  findShaft(w) {
    if (w.state.phase === 'gone' || !w.Deform.tunnels.length) return null; const p = new V3().copy(this.pos).sub(w.C).divideScalar(w.s), r = p.length(), x = r - R; if (x > 1500) return null; let best = null, bd = 1e9;
    for (const c of w.Deform.tunnels) { const ax = w.outw(new V3(c.x, c.y, c.z)), o = w.outw(new V3(c.ox || 0, c.oy || 0, c.oz || 0)), k = p.clone().sub(o).dot(ax), side = p.clone().sub(o).addScaledVector(ax, -k), d = side.length(), L = Math.sqrt(Math.max(0, R * R - o.lengthSq())), core = !!c.core, inside = Math.abs(k) < L && x < 0;
      const held = this.sh && this.sh.c === c && this.sh.inside; if (inside ? !(held || d < c.rho) || (core && k > c.s1 + c.rho) : d > c.rho * 0.9 + Math.max(0, x) * 0.4 || (core && k > 0) || k * k < L * L * 0.25) continue;
      const score = d - (held ? 1e6 : 0); if (score < bd) { bd = score; best = { c, ax, o, k, side, d, L, core, inside, x, len: core ? c.s1 + L : 2 * L }; } }
    return best; },
  /** the way on: along the shaft, or to the middle of its mouth from outside */
  shaftWay(sh, out) { const go = Math.sign(this.f.dot(sh.ax)) || 1; if (sh.inside) return out.copy(sh.ax).multiplyScalar(go).addScaledVector(sh.side, -0.5 / sh.c.rho).normalize();
    const m = Math.sign(sh.k), inward = -m; if (this.f.dot(sh.ax) * inward < 0) return null; return out.copy(sh.o).addScaledVector(sh.ax, m * sh.L * 0.97).sub(_e.copy(sh.o).addScaledVector(sh.ax, sh.k).add(sh.side)).normalize(); },
  /** stay in the tube: slide along the wall, stop above the core */
  holdInShaft(sh, w) {
    const p = _e.copy(this.pos).sub(w.C).divideScalar(w.s), k = p.clone().sub(sh.o).dot(sh.ax), side = p.clone().sub(sh.o).addScaledVector(sh.ax, -k), d = side.length(), lim = sh.c.rho * 0.72; if (Math.abs(k) > sh.L) return; let kk = k, hit = false;
    if (d > lim) { side.multiplyScalar(lim / d); hit = true; const n = side.clone().normalize(), into = this.f.dot(n); if (into > 0) { _a.copy(this.f).addScaledVector(n, -into); if (_a.lengthSq() < 0.05) _a.copy(sh.ax); this.q.premultiply(_q.setFromUnitVectors(this.f, _a.normalize())).normalize(); this.axes(); this.speed *= 0.97; } }
    if (sh.core && k > sh.c.s1 - 170) { kk = sh.c.s1 - 170; hit = true; if (this.f.dot(sh.ax) > 0) this.speed = 0; }
    if (hit) this.pos.copy(sh.o).addScaledVector(sh.ax, kk).add(side).multiplyScalar(w.s).add(w.C); },

  update(dt) {
    const w = this.at = worldAt(this.pos), altitude = p => w.altitude(p), gone = w.state.phase === 'gone', up = upAt(w, this.pos, _up); this.alt = altitude(this.pos);
    const sh = this.sh = this.findShaft(w); if ((gone || (sh && sh.inside)) && this.landed) this.landed = false; // the ground went from under it
    if (Jump.on) { // the jump drive has the ship
      this.landed = false; this.auto = null; this.throttle = Jump.phase === 'out' ? this.drift : 0; this.heat *= Math.exp(-dt * 3); this.push = 1 + 3 * Jump.push; const out = Jump.phase === 'out';
      if (Jump.phase === 'charge') { this.turnTo(Jump.aim || Jump.to.C, dt); this.speed += (Math.min(Math.max(this.alt, 40) * 0.6, 4000) * Jump.push - this.speed) * Math.min(1, dt * 3); this.pos.addScaledVector(this.f, this.speed * dt); }
      else if (out) { this.speed = Math.max(this.vmax(Math.max(0, this.alt)) * this.drift, this.speed * Math.exp(-dt / 1.1)); this.pos.addScaledVector(this.f, this.speed * dt); }
      this.bank += (0.10 * Math.sin(state.t * 1.3) * Jump.push - this.bank) * Math.min(1, dt * 2); this.pitchVis += (0.03 * Math.sin(state.t * 1.9) * Jump.push - this.pitchVis) * Math.min(1, dt * 2); this.alt = altitude(this.pos); this.followCamera(dt, up); return; }
    this.belt = w.belt && Belt.on() && !gone; if (this.rock) { if (this.auto) { this.throttle = 0.4; this.auto = this.auto === 'rock' ? null : this.auto; } if (Belt.stand(this, dt, this.throttle)) { this.push = 0; this.heat = 0; this.alt = altitude(this.pos); this.followCamera(dt, _up.copy(this.u)); return; } }
    if (this.auto === 'rock') { this.throttle = 0; if (!this.belt || !this.aimRock) this.auto = null; else { Belt.settle(this, dt, this.aimRock); this.alt = altitude(this.pos); this.followCamera(dt, up); return; } }
    this.push = 0; let yaw = -this.stick.x, pitch = this.stick.y, thr = this.throttle, boost = this.boost;
    if (this.auto === 'land') { // straight down onto the pad, levelling out
      const lv = _a.copy(this.f).addScaledVector(up, -this.f.dot(up)).normalize(); this.q.premultiply(_q.setFromUnitVectors(this.f, _b.copy(this.f).lerp(lv, Math.min(1, dt * 2)).normalize())).normalize(); this.axes(); { const l = _a.copy(up).addScaledVector(this.f, -up.dot(this.f)).normalize(), roll = Math.atan2(_b.crossVectors(this.u, l).dot(this.f), this.u.dot(l)); this.q.premultiply(_q.setFromAxisAngle(this.f, roll * Math.min(1, 2.5 * dt))).normalize(); this.axes(); }
      this.speed *= Math.exp(-dt * 3); this.pos.addScaledVector(this.f, this.speed * dt).addScaledVector(up, -Math.min(this.alt - gear(this.at), Math.max(0.004, (this.at.star ? Math.min((this.alt - gear(this.at)) * 0.45 + 2, 1.2e5) : this.alt * 0.9)) * dt));
      this.alt = altitude(this.pos); this.throttle = 0; this.heat *= 0.9; this.push = this.alt > gear(this.at) + 0.002 ? 0.75 : 0; // braking on its engines
      if (this.alt <= gear(this.at) + 0.0005) { this.landed = true; this.auto = null; this.speed = 0; }
      this.followCamera(dt, up); return;
    }
    if (this.auto) ({ yaw, pitch, thr, boost } = this.autopilot(up, dt));
    if (this.landed) { if (thr > 0.05) this.landed = false; else { this.speed = 0; if (!gone && Math.abs(this.alt - gear(this.at)) > 0.0005) { this.pos.addScaledVector(up, gear(this.at) - this.alt); this.alt = gear(this.at); } /* the ground can move under a parked ship */ this.axes(); this.followCamera(dt, up); return; } }
    this.push = thr * (boost ? 3 : 1); this.hard = !!boost && thr > 0.05;
    // steer
    const rate = lerp(0.9, 0.5, sstep(50, 2000, this.alt));
    this.q.multiply(_q.setFromAxisAngle(_Y, yaw * rate * dt)).multiply(_q.setFromAxisAngle(_X, pitch * rate * 0.85 * dt));
    this.axes();
    if (sh && !this.auto && Math.abs(yaw) < 0.06 && Math.abs(pitch) < 0.06) { const to = this.shaftWay(sh, _a); if (to) { const a = Math.acos(clamp(this.f.dot(to), -1, 1)); if (a > 1e-4 && a < (sh.inside ? 1.5 : 0.6)) { _q.setFromUnitVectors(this.f, to); _q2.identity().slerp(_q, Math.min(1, dt * (sh.inside ? 1.6 : 0.8) / a)); this.q.premultiply(_q2).normalize(); this.axes(); } } }
    if ((this.alt < (w.belt ? 260 : Math.max(3000, w.R * 0.4)) || this.auto === 'return') && !(sh && sh.inside)) { // keep the planet "down"
      const level = _a.copy(up).addScaledVector(this.f, -up.dot(this.f));
      if (level.lengthSq() > 0.01) { level.normalize(); const roll = Math.atan2(_b.crossVectors(this.u, level).dot(this.f), this.u.dot(level)); this.q.premultiply(_q.setFromAxisAngle(this.f, roll * Math.min(1, 2.5 * dt))); }
    }
    if (!this.auto && !this.ice && !(this.belt && Belt.thick(this.pos) > 0.05) && !(sh && sh.inside)) Feel.pull(dt, this, 1 - Math.min(1, Math.hypot(yaw, pitch) * 1.6), thr); else Feel.Feel.sling += (1 - Feel.Feel.sling) * Math.min(1, dt * 0.5);
    this.q.normalize(); this.axes();
    this.bank += (yaw * 0.6 - this.bank) * Math.min(1, dt * 3); this.pitchVis += (pitch * 0.12 - this.pitchVis) * Math.min(1, dt * 3);
    // speed
    let top = this.vmax(Math.max(0, this.alt)), most = 1e9; const ice = !this.auto && w.rings ? Ice.by(this.pos) : null; this.ice = ice !== null && Math.abs(ice) < 6 && w.state.phase !== 'gone'; if (ice !== null) { top = Math.min(top, 0.5 + Math.abs(ice) * 0.35 + ice * ice * 0.002); if (this.speed > top * 3) this.speed += (top * 3 - this.speed) * Math.min(1, dt * 4); } // near the rings, height over the ice sets the pace
    if (this.belt && !this.auto && this.alt > 60) { const k = Belt.thick(this.pos), near = Belt.room(this.pos), pace = (1.2 + Math.min(14, near * 0.22)) * (boost ? 2.2 : 1); top = top + (Math.min(top, pace) - top) * Math.min(1, k * 3); if (this.speed > top * 3) this.speed += (top * 3 - this.speed) * Math.min(1, dt * 4); } // among the rocks: the closer they are the slower
    if (sh && Math.abs(this.f.dot(sh.ax)) > 0.5) { top = Math.max(top, clamp(sh.len / (sh.core ? 12 : 20), 60, 550) * w.s); if (sh.core && this.f.dot(sh.ax) > 0) most = (Math.max(0, sh.c.s1 - 170 - sh.k) * 0.8 + 1) * w.s; } // through a shaft in about 20 s, 7 with boost; easing off above the core
    const target = Math.min(most, thr * top * (boost ? 3 : 1) * Feel.Feel.sling); if (this.speed > most) this.speed = most;
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * (target > this.speed ? 0.9 : 1.6)));
    this.pos.addScaledVector(this.f, this.speed * dt); if (this.ice) { const hit = Ice.bump(this.pos, 0.022); if (hit) { if (state.t - (this.hitT || -9) > 0.7) { this.struck = hit; this.speed *= 0.55; } this.hitT = state.t; } /* one knock, then it slides along */ }
    if (this.belt) { const hit = Belt.bump(this.pos, 0.022); if (hit) { if (state.t - (this.hitT || -9) > 0.7) { this.struck = Math.min(0.3, hit); this.speed *= 0.45; } this.hitT = state.t; } }
    // ground: skim, and settle when slow
    if (sh && sh.inside) this.holdInShaft(sh, w);
    this.alt = altitude(this.pos);
    if (this.alt < gear(this.at) && !(sh && sh.inside)) {
      this.pos.addScaledVector(up, gear(this.at) - this.alt); this.alt = gear(this.at);
      if (this.f.dot(up) < 0) { const lv = _a.copy(this.f).addScaledVector(up, -this.f.dot(up)).normalize(); this.q.premultiply(_q.setFromUnitVectors(this.f, lv)); this.axes(); }
      if (thr < 0.05 && this.speed < 0.05) { this.landed = true; this.speed = 0; }
    }
    // re-entry heating: fast and deep in the air
    const air = w.air ? Math.exp(-Math.max(0, this.alt) * 5 / w.air.km) : 0, want = clamp((this.speed - 1.6) / 5, 0, 1) * clamp(air * 6, 0, 1) * (w.air && this.alt < w.air.km && !(sh && sh.inside) ? 1 : 0);
    this.heat += (want - this.heat) * Math.min(1, dt * 1.5);
    if (this.heat > 0.12) { if (!this.trail) this.trail = Trails.open({ w: 0.035, grow: 0.018, life: 40, step: 0.12 }); this.trail.add(this.pos, this.heat); state.shake = Math.max(state.shake, 0.30 * this.heat * this.heat); this.fell = Math.max(this.fell, this.heat); } // buffeting, and a line across the sky
    else { if (this.trail) { this.trail.end(); this.trail = null; } if (this.fell > 0.4 && this.speed < 0.36 && w.air && this.alt < 40) this.boom = 1; this.fell = this.boom ? 0 : this.fell; if (this.alt > w.R * 0.1) this.fell = 0; } // slow again: the shock it was pushing runs on ahead (boom, taken by main.js)
    this.followCamera(dt, up);
  },
  /** the world the autopilot is making for, if it is flying between them */
  /** come out of a jump: over the sunlit side, with the world ahead and a little below */
arrive(w, spot) { const sunDir = w.star || w.far ? sunNow : w.outw(w.sun, new V3()); // towards the sun from there, not from here
    if (spot === 'rings') { // among the ice, over the bright middle ring, on the sunlit side, with the planet off to one side
      const n = w.pole, side = Math.sign(sunDir.dot(n)) || 1, o = _a.copy(sunDir).addScaledVector(n, -sunDir.dot(n)).normalize().applyAxisAngle(n, 0.9), r = w.R * 1.80, along = _b.crossVectors(n, o).normalize(), ahead = _d.copy(along).addScaledVector(o, -2.0).addScaledVector(n, -0.05 * side).normalize(); this.pos.copy(w.C).addScaledVector(o, r).addScaledVector(n, 2.4 * side); this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, _c.copy(n).multiplyScalar(side))); this.axes(); this.at = w; this.sh = null; this.auto = null; this.landed = false; this.throttle = 0.25; this.speed = 2; this.heat = this.glow = 0; this.alt = w.altitude(this.pos); this.lookX = this.lookY = 0; this.snapCamera(); return; }
    this.rock = null; Belt.leave(); if (spot === 'belt') { const n = w.outw(_a.copy(w.sun).applyAxisAngle(_Z, 1.15).normalize(), new V3()), along = new V3().crossVectors(w.pole, n).normalize(), ahead = _d.copy(along).addScaledVector(n, -0.55).normalize(); this.pos.copy(w.C).addScaledVector(n, w.R * 7).addScaledVector(along, -w.R * 3); this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, w.pole)); this.axes(); this.at = w; this.sh = null; this.auto = null; this.landed = false; this.throttle = 0.35; this.speed = 1.5; this.heat = this.glow = 0; this.alt = w.altitude(this.pos); this.lookX = this.lookY = 0; this.snapCamera(); return; }
    light(w); const n = _a.copy(w.star || w.far || w.small ? w.outw(w.from || w.home, _b) : w.home).normalize(), pole = w.pole, north = _c; if (w === EARTH) { n.multiplyScalar(0.75).addScaledVector(sunDir, 0.75).normalize(); n.z += 0.14; n.normalize(); }
    else if (!w.star && !w.far && !w.small) { n.copy(w.sun).applyAxisAngle(_Z, w.gas ? 1.05 : 0.95); n.z = clamp(n.z * 0.7, -0.7, 0.7) + (w.rings ? 0.24 * (Math.sign(w.sun.z) || 1) : 0.14); w.outw(n.normalize(), n); } // over the lit side, a little round from noon
    north.copy(pole).addScaledVector(n, -pole.dot(n)); if (north.lengthSq() < 1e-4) north.set(1, 0, 0).addScaledVector(n, -n.x); north.normalize(); // north is up, so the bands of a giant lie level
    this.pos.copy(w.C).addScaledVector(n, w.R * (w.small ? 6.5 : w.far ? w.out || 1.12 : w.star ? 3.3 * Math.max(w.G0 || 1, w.G) : w.rings ? 4.4 : 2.5)); const ahead = _d.copy(n).negate().addScaledVector(north, w.rings ? 0.10 : 0.24).normalize(); this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, north)); this.axes(); this.at = w; this.sh = null; this.auto = null; this.landed = false; this.throttle = w.far ? 0.35 : 0; this.speed = w.far ? w.pace || 9e4 : w.R * 0.16; if (!w.far) this.comeIn(w, spot, sunDir, n, north); this.heat = this.glow = 0; this.alt = w.altitude(this.pos); this.lookX = this.lookY = 0; this.snapCamera(); },
  /* The way in. A jump ends in motion: the ship comes out far back, still going fast, brakes, and is left drifting. Each jump to a world picks the next of its views:
       rise    the night side ahead, the sun (at the Moon: the Earth) coming up over its edge        skim    fast and low along the edge of day, the world filling one side
       night   low over the dark side, towards the dawn                                             rings   just over the rings of a world that has them, straight at it
       day     over the lit side, as it always was. Asked for by name, or with no choice at all (undefined), it is always this one */
  comeIn(w, spot, sun, n, north) { const o = w.R, plain = w.star || w.small || w.state.phase === 'gone' || spot !== null, rim = new V3(), to = new V3().copy(sun), P = new V3(); let way = 'day', go = w.small ? 3 : 1.7;
    if (!plain) { const L = w.name === 'moon' ? ['rise', 'skim', 'night', 'day'] : w.rings ? ['rings', 'rise', 'day', 'skim'] : w.name === 'earth' ? ['rise', 'night', 'day', 'skim'] : w.gas ? ['skim', 'rise', 'day', 'night'] : ['rise', 'skim', 'day', 'night'], c = this.came[w.name] || 0; this.came[w.name] = c + 1; way = L[c % 4]; }
    if (way === 'rise') { if (w.name === 'moon' && EARTH.state.phase !== 'gone') to.copy(EARTH.C).sub(w.C).normalize(); /* round the side of the edge where a little daylight still shows */ rim.copy(w.pole).addScaledVector(to, -w.pole.dot(to)); if (w.name === 'moon') rim.copy(sun).addScaledVector(to, -sun.dot(to)); if (rim.lengthSq() < 0.02) rim.copy(north); rim.normalize(); go = 2.3; P.copy(w.C).addScaledVector(to, -1.55 * o).addScaledVector(rim, 1.19 * o); const f = _d.copy(to).addScaledVector(rim, 0.075).normalize(); this.q.setFromRotationMatrix(_m.lookAt(new V3(), f, rim)); }
    else if (way === 'night' || way === 'skim') { const a = way === 'night' ? 2.10 : 1.25, h = way === 'night' ? 1.30 : 1.42; rim.copy(w.pole).addScaledVector(sun, -w.pole.dot(sun)).normalize(); const side = new V3().crossVectors(rim, sun).normalize(), out = side.clone().multiplyScalar(Math.sin(a)).addScaledVector(sun, Math.cos(a)).addScaledVector(rim, 0.22).normalize(), f = new V3().copy(way === 'night' ? sun : rim).addScaledVector(out, -(way === 'night' ? sun : rim).dot(out)).normalize(); go = 1.5; P.copy(w.C).addScaledVector(out, h * o); f.addScaledVector(out, -0.16).normalize(); this.q.setFromRotationMatrix(_m.lookAt(new V3(), f, out)); }
    else if (way === 'rings') { const up = Math.sign(sun.dot(w.pole)) || 1, out = new V3().copy(sun).addScaledVector(w.pole, -sun.dot(w.pole)).normalize().applyAxisAngle(w.pole, 0.75); go = 1.6; P.copy(w.C).addScaledVector(out, 2.75 * o).addScaledVector(w.pole, 0.20 * up * o); const f = out.clone().negate().addScaledVector(w.pole, 0.02 * up).addScaledVector(new V3().crossVectors(w.pole, out), 0.16).normalize(); this.q.setFromRotationMatrix(_m.lookAt(new V3(), f, w.pole.clone().multiplyScalar(up))); }
    else P.copy(this.pos); this.way = way; this.axes(); this.pos.copy(P); this.alt = w.altitude(P); this.drift = clamp(0.012 * o / this.vmax(Math.max(1, this.alt)), 0.002, 0.3); this.throttle = this.drift; const v = Math.min(go * o, 2.6e5); this.speed = v; this.pos.addScaledVector(this.f, -v * 1.015); },
  /** the front of an exploding world has reached the ship. k 0..1: how hard. away: from it. push: how fast it is flung, km/s */
  blast(k, away, push) { if (!this.inside) this.toss = { t: 0, T: 2.2 + 3.2 * k, k, turns: Math.sign(this.r.dot(away) || 1) * Math.max(1, Math.round(2.4 * k)), away: away.clone(), push }; else this.toss = { t: 0, T: 2.2 + 2.4 * k, k: k * 0.5, turns: Math.sign(this.r.dot(away) || 1), away: away.clone(), push }; this.landed = false; this.glow = Math.max(this.glow, 0.45 + 0.5 * k); this.soot = Math.max(this.soot, 0.35 + 0.65 * k); this.scuff = Math.min(1, this.scuff + 0.7 * k); Shed.caught(0.4 + 0.6 * k, away); },
  /** turn towards a point, for the jump */
  turnTo(p, dt, rate = 2.2, clear = true) { const d = _a.copy(p).sub(this.pos).normalize(), rel = _b.copy(this.at.C).sub(this.pos), along = rel.dot(d); if (clear && along > 0 && rel.lengthSq() - along * along < (this.at.R * 1.02) ** 2) d.addScaledVector(rel.normalize(), -1.2).normalize(); const a = Math.acos(clamp(this.f.dot(d), -1, 1)); if (a > 1e-4) { if (a > 3.1) _q.setFromAxisAngle(this.u, 1); else _q.setFromUnitVectors(this.f, d); _q2.identity().slerp(_q, Math.min(1, dt * rate / a)); this.q.premultiply(_q2).normalize(); this.axes(); } return a; },
  goal() { return this.auto ? WORLDS.find(w => w.name === this.auto) : undefined; },
  autopilot(up, dt) {
    const alt = this.alt, elev = Math.asin(clamp(this.f.dot(up), -1, 1)), sh = this.sh;
    if (sh && (sh.inside || sh.x < 60)) { // first get out of the hole, by the nearer end
      const d = _a.copy(sh.ax).multiplyScalar(sh.core || sh.k < 0 ? -1 : 1), a = Math.acos(clamp(this.f.dot(d), -1, 1)); if (a > 3) _b.copy(this.u); else _b.copy(d); _q.setFromUnitVectors(this.f, _b); _q2.identity().slerp(_q, Math.min(1, dt * 1.5 / Math.max(a, 1e-3))); this.q.premultiply(_q2).normalize(); this.axes(); this.throttle = a < 0.5 ? 1 : 0; return { yaw: 0, pitch: 0, thr: this.throttle, boost: false }; }
    let wantElev = 0, thr = 1, boost = true, yaw = 0;
    if (this.auto === 'launch') {
      const o = Math.max(1, this.at.s * 0.8); wantElev = alt < 0.3 ? 0.2 : alt < 120 * o ? 0.6 : lerp(0.6, 0.0, sstep(120 * o, 400 * o, alt));
      if (alt > 420 * o) { this.auto = null; this.throttle = 0; thr = 0; boost = false; }
    } else if (this.goal()) { // to another world: climb clear, turn to it, slow down as it nears
      const T = this.goal(), w = this.at, to = _a.copy(T.C).sub(this.pos), near = T.altitude(this.pos); boost = false;
      if (w !== T && alt < 250) { wantElev = alt < 0.3 ? 0.2 : 0.7; boost = true; }
      else { const d = to.normalize(), c = _b.copy(w.C).sub(this.pos), along = c.dot(d); if (w !== T && along > 0 && c.lengthSq() - along * along < (w.R * 1.15) ** 2) d.addScaledVector(up, 1.4).normalize(); // the world being left is in the way: go round
        const a = Math.acos(clamp(this.f.dot(d), -1, 1)); if (a > 1e-4) { _q.setFromUnitVectors(this.f, d); _q2.identity().slerp(_q, Math.min(1, dt * 0.9 / a)); this.q.premultiply(_q2).normalize(); this.axes(); }
        const v = this.vmax(alt); boost = a < 0.5 && near > T.R * 8; thr = a > 0.5 ? 0.15 : clamp(near * 0.45 / v / (boost ? 3 : 1), 0, 1); this.throttle = thr;
        if (near < T.R * 0.8) { this.auto = null; this.throttle = 0; this.speed = Math.min(this.speed, 60); return { yaw: 0, pitch: 0, thr: 0, boost: false }; }
        return { yaw: 0, pitch: 0, thr, boost }; }
    } else {
      const home = this.at.outw(this.at.home), ang = Math.acos(clamp(up.dot(home), -1, 1)), arc = ang * this.at.R;
      // heading: turn toward home along the ground
      const flat = _b.copy(home).addScaledVector(up, -home.dot(up)); const fl = _c.copy(this.f).addScaledVector(up, -this.f.dot(up));
      if (flat.lengthSq() > 1e-10 && fl.lengthSq() > 1e-6) { flat.normalize(); fl.normalize(); yaw = clamp(Math.atan2(_d.crossVectors(fl, flat).dot(up), fl.dot(flat)) * 2.5, -1, 1); }
      // glide slope: hold a height that shrinks with the distance left
      const wantAlt = clamp(arc * 0.22, 0.05, 1200 * Math.max(1, this.at.s)) + (arc < 3 ? 0 : 0.15);
      wantElev = clamp((wantAlt - alt) / Math.max(alt * 0.9, 0.4), -1.0, 0.6);
      if (Math.abs(yaw) > 0.6 && alt < 2) wantElev = Math.max(wantElev, 0.05);
      boost = arc > 6; thr = arc < 2 ? clamp(arc / 2, 0.15, 1) : 1; { const far = Math.hypot(arc, alt), top = this.vmax(alt) * (boost ? 3 : 1); if (far > 3) thr = Math.min(thr, Math.max(0.12, far * 0.11) / top); } // on a giant it would otherwise be past the place before it had turned
      if (arc < 0.4 + alt * (this.at.small || this.at.star ? 0.6 : 0.15) && alt < (this.at.star ? 1e7 : this.at.small ? 900 : 45)) this.auto = 'land';
    }
    if (this.auto) this.throttle = thr;
    return { yaw, pitch: clamp((wantElev - elev) * 3, -1, 1), thr, boost };
  },
  followCamera(dt, up) {
    holder.position.subVectors(this.pos, eye); holder.quaternion.copy(this.q);
    this.belly += ((this.f.dot(up) < 0.12 ? 0.27 * Math.min(1, this.heat * 1.6) : 0) - this.belly) * (1 - Math.exp(-dt * 1.2)); // coming down through the fire it holds its nose up and takes the heat on its belly
    tilt.rotation.set(this.pitchVis + this.belly, 0, -this.bank * 0.7, 'YXZ');
    if (this.toss) { const T = this.toss; T.t += dt; const u = T.t / T.T; if (u >= 1) this.toss = null; else { const e = 1 - (1 - u) ** 2.6, l = (1 - u) ** 2; tilt.rotation.z += T.turns * 6.2831853 * e; tilt.rotation.x += Math.sin(T.t * 4.3 + 0.4) * 0.75 * T.k * l; tilt.rotation.y += Math.sin(T.t * 3.1) * 0.55 * T.k * l; this.pos.addScaledVector(T.away, T.push * Math.exp(-T.t / 0.9) * dt); } } // the hull tumbles, the eye only sways with it
    const sp = clamp(this.speed / Math.max(this.vmax(Math.max(this.alt, 0)), 0.01), 0, 3);
    
    // engines, eased so they spool up and down
    this.burn += ((this.landed ? 0.3 : 0.42 + 1.25 * Math.min(1, this.push) + 0.6 * Math.max(0, this.push - 1)) - this.burn) * (1 - Math.exp(-dt * 6)); // the flame is the throttle: a glow at zero, full length at full, longest on boost
    if (this.alt < 1.2 && holder.visible) Lamp.ship(_c.copy(this.pos).addScaledVector(this.f, -0.05).addScaledVector(this.u, 0.004), 0.0011 * this.burn * this.burn); else Lamp.ship(this.pos, 0);
    ringT += dt; ring.visible = ringT < 1.5; if (ring.visible) { const q = ringT / 1.5; ring.scale.setScalar(0.03 + 0.55 * Math.pow(q, 0.7)); ring.position.set(0, 0, -0.03 + 0.12 * q); ring.material.uniforms.uK.value = q; }
    this.swell += ((this.hard && !this.landed ? 2 : 1) - this.swell) * (1 - Math.exp(-dt * 5)); // on boost the flame's particles are twice the size
    if (jets) { Shed.update(dt, this); jets.power(this.burn, this.swell, Shed.Shed.thin); entry.set(this.heat); entry.bend(Math.tan(this.belly)); this.glow += (this.heat - this.glow) * (1 - Math.exp(-dt * (this.heat > this.glow ? 0.9 : 0.16))); this.soot *= Math.exp(-dt / 45); skin(Math.max(this.glow, 0.62 * Shed.Shed.sun), this.soot); } // the skin heats behind the air and stays hot after it
    // looking around: after a while it drifts back to straight ahead
    this.lookT += dt; if (this.lookT > 3.5 || Jump.phase === 'charge') { const k = Math.exp(-dt * 2.2); this.lookX *= k; this.lookY *= k; if (Math.abs(this.lookX) + Math.abs(this.lookY) < 0.002) this.lookX = this.lookY = 0; }
    const w = this.at, seat = this.inside; pit.root.visible = seat && holder.visible; ext.visible = !seat;
    if (seat) { // the pilot's head, just behind the glass
      this.camPos.copy(this.pos).addScaledVector(this.f, 0.024).addScaledVector(this.u, 0.006); _q.copy(this.q).multiply(tilt.quaternion); this.camQ.copy(_q).multiply(_q2.setFromEuler(_eu.set(-0.05 + this.lookY, this.lookX, 0, 'YXZ')));
      pit.root.position.copy(this.camPos).sub(this.pos).applyQuaternion(_q3.copy(this.q).invert()); pit.root.quaternion.copy(tilt.quaternion); const lvl = _a.copy(this.at.C).sub(this.pos).normalize().negate(), roll = Math.atan2(-this.r.dot(lvl), this.u.dot(lvl)) - (-this.bank * 0.7), pit_ = Math.asin(clamp(this.f.dot(lvl), -1, 1)) + this.pitchVis; this.face = { roll, pitch: -pit_ * 2.9 };
    } else {
    // chase camera
    const leap = Jump.phase === 'charge' ? 0.24 * Math.pow(Jump.push, 5) : Jump.phase === 'tunnel' ? 0.24 * Math.exp(-Jump.t * 1.6) : Jump.phase === 'out' ? -0.05 * Math.sin(Math.min(1, Jump.t / 1.9) * Math.PI) : 0; // the ship leaps ahead as it goes in, and falls back towards you as it comes out
    const back = 0.19 + (Jump.on ? 0.02 : sp * 0.03) + leap + this.glow * 0.05, want = _a.copy(this.pos).addScaledVector(this.f, -back).addScaledVector(this.u, 0.05 + this.glow * 0.035); // a little further out in the fire, to see it
    const k = 1 - Math.exp(-dt * 9); this.camPos.lerp(want, this.landed || dt === 0 ? 1 : 1); // rigid follow keeps the ship steady at any speed
    if (this.lookX || this.lookY) { _e.copy(want).sub(this.pos).applyAxisAngle(this.u, this.lookX).applyAxisAngle(_d.copy(this.r).applyAxisAngle(this.u, this.lookX), this.lookY); want.copy(this.pos).add(_e); this.camPos.copy(want); this.camQ.setFromRotationMatrix(_m.lookAt(want, _b.copy(this.pos), this.u)); } else
    this.camQ.slerp(_q.setFromRotationMatrix(_m.lookAt(want, _b.copy(this.pos).addScaledVector(this.f, 0.6), this.u)), k);
    const ca = w.state.phase === 'gone' ? 1 : w.altitude(this.camPos); if (ca < 0.004 && !(this.sh && this.sh.inside)) this.camPos.addScaledVector(up, 0.004 - ca);
    }
    // sunlight on the hull: off in the planet's shadow
    const rel = _c.copy(this.pos).sub(w.C), b = rel.dot(sunDir), c = rel.lengthSq() - w.R * w.R, inShadow = b < 0 && b * b - c > 0 && w.state.phase !== 'gone' && !w.star && !w.far;
    { const c = w.far ? w.lamp || FAR_LIGHT : Light.col, k = Math.max(c.x, c.y, c.z, 1e-4); sunLight.color.setRGB(c.x / k, c.y / k * 0.9, c.z / k * 0.78); sunLight.intensity += ((inShadow ? 0.05 : 3.2 * Math.min(k, 2.4) * (0.02 + 0.98 * sunShare(w, w.toLocal(this.pos, _e), w.sun))) - sunLight.intensity) * 0.1; }
    sunLight.position.copy(holder.position).addScaledVector(sunDir, 10); sunLight.target.position.copy(holder.position);
    { Glare.on(this.pos, _bc, _bd); const L = Lamp.U.uLpC.value[1], P = Lamp.U.uLpP.value[1]; if (L.z > 0) { _d.set(P.x, P.y, P.z).add(eye).sub(this.pos); const E = 1 / (_d.lengthSq() + P.w); if (L.x * E > _bc.x) { _bc.copy(L).multiplyScalar(E); _bd.copy(_d).normalize(); } } const m = Math.max(_bc.x, _bc.y, _bc.z); blaze.intensity = Math.min(1.5, m) * 3.2; if (m > 0) blaze.color.setRGB(_bc.x / m, _bc.y / m, _bc.z / m); blaze.position.copy(holder.position).addScaledVector(_bd, 10); blaze.target.position.copy(holder.position); }
    fill.intensity = this.alt < 60 ? 0.9 : 0.35; fill.color.setHex(0x6f8fc0); fill.groundColor.setHex(0x20242c); if (w.name === 'pulsar') { fill.intensity = 0.30 + 0.35 * w.beat; fill.color.setRGB(0.40, 0.45, 1); fill.groundColor.setRGB(0.18, 0.12, 0.35); } else if (w.far) { fill.intensity = 1.5; fill.color.setRGB(0.95, 0.42, 0.40); fill.groundColor.setRGB(0.20, 0.42, 0.50); } if (w.star && w.state.phase === 'alive') { const k = 1 - sstep(2e5, 4e6, this.alt); fill.intensity = 0.35 + 2.4 * k; fill.color.setRGB(0.44 + 0.5 * k, 0.56 - 0.2 * k, 0.75 - 0.65 * k); fill.groundColor.setRGB(0.13 + 0.85 * k, 0.14 + 0.2 * k, 0.17 - 0.1 * k); } if (Jump.on) { const g = Jump.glow; fill.intensity = 0.35 + 2.6 * g.k; fill.color.setRGB(0.3 + g.r, 0.3 + g.g, 0.3 + g.b); fill.groundColor.setRGB(g.r * 0.8, g.g * 0.8, g.b * 0.8); sunLight.intensity *= 1 - 0.9 * Math.min(1, g.k); } // in the tunnel its light is all there is
    if (Jump.on) { Feel.bounce.intensity = 0; fill.position.set(0, 1, 0); } else Feel.planetlight(this, holder.position, fill);
  },
  /** put the model where the ship is, relative to the camera (call after the camera has moved) */
  anchor() { holder.position.subVectors(this.pos, eye); holder.quaternion.copy(this.q); sunLight.position.copy(holder.position).addScaledVector(sunDir, 10); sunLight.target.position.copy(holder.position); },
  /** the ground may have changed under the ship (damage from destroy mode): sit on it, or stay clear of it */
  reground() { const up = upAt(this.at, this.pos, _up), a = this.at.altitude(this.pos); if (this.landed || a < gear(this.at)) this.pos.addScaledVector(up, gear(this.at) - a); this.snapCamera(); },
  snapCamera() { this.axes(); if (this.inside && pit) { this.followCamera(0, upAt(this.at, this.pos, _up)); return; } this.camPos.copy(this.pos).addScaledVector(this.f, -0.19).addScaledVector(this.u, 0.05); this.camQ.setFromRotationMatrix(_m.lookAt(this.camPos, _b.copy(this.pos).addScaledVector(this.f, 0.6), this.u)); },
  /** draw the fire of re-entry once, out of sight, so its shaders are ready before they are needed (main.js, warmUp) */
  async warm(renderer, cam, rt) { const seen = holder.visible, was = renderer.getRenderTarget(); holder.visible = true; entry.set(1); renderer.setRenderTarget(rt); const built = Promise.all([renderer.compileAsync(scene, cam), renderer.compileAsync(Mach.bends, cam)]); entry.set(this.heat); holder.visible = seen; renderer.setRenderTarget(was); try { await built; } catch (e) { /* built when first needed */ }
    const on = holder.visible; holder.visible = true; entry.set(1); const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(t); entry.set(this.heat); holder.visible = on; },
  /** put the bending cones where the ship is, just before the picture is drawn */
  bendAt(camera) { ext.updateWorldMatrix(true, false); Mach.place(ext, camera); },
  /** a ring of vapour leaves the ship as it falls back under the speed of sound */
  vapour() { ringT = 0; },
  /** the cockpit's screens (main.js knows what they should say) */
  dash(dt, d) { if (pit.root.visible) pit.update(dt, d, this.face ? this.face.roll : 0, this.face ? this.face.pitch : 0); },
  setVisible(v) { holder.visible = v; },
  /** where am I? a short label for the HUD */
  regime() { const a = this.alt, sh = this.sh; if (sh && sh.inside) return sh.core && sh.c.s1 - sh.k < 200 ? 'At the core' : 'In a shaft'; if (this.ice) return "In Saturn's rings"; if (this.auto === 'rock') return 'Autopilot: landing on a rock'; if (this.rock) return 'Riding an asteroid'; if (this.belt && Belt.thick(this.pos) > 0.3) return 'In the asteroid belt'; if (this.at.name === 'pulsar') return a < 40 ? 'Skimming a dead star' : a < 6000 ? 'Among the field lines' : 'In the wind of the pulsar'; if (this.at.far) return this.pos.distanceTo(this.at.C) < this.at.R * 0.42 ? 'In the heart of the nebula' : 'Inside the nebula'; if (this.at.star && this.at.state.phase !== 'alive') return this.at.state.phase === 'gone' ? 'Where ' + this.at.the + ' was' : 'Running from ' + this.at.the; if (this.at.star) { const n = this.at.the, k = Math.max(0.05, this.at.G); return this.landed ? 'Floating over ' + n : a < 13000 ? 'Among the jets of ' + n : a < 2e5 * k ? 'Low over ' + n : a < 3e6 * k ? 'In the corona of ' + n : 'Deep space'; } if (this.at !== EARTH) return this.landed ? (this.at.gas ? 'Floating over ' + this.at.title : 'Landed on ' + this.at.the) : a < 100 ? this.at.title + (this.at.air && a > 12 ? ', in the haze' : ', low pass') : a < this.at.R * 3.6 ? this.at.title + ' orbit' : 'Deep space'; return this.landed ? 'Landed' : a < 12 ? 'Troposphere' : a < 50 ? 'Stratosphere' : a < 100 ? 'Mesosphere' : a < 160 ? 'Kármán line' : a < 2000 ? 'Low orbit' : a < 36000 ? 'High orbit' : 'Deep space'; }
};
/** where to land: somewhere in daylight. The Earth keeps New York, whatever the hour; the others have a few places worth seeing, and if none of them has the sun up, a spot that does */
/** which way is up. On half a world, it goes by that half (slice.js) */
function upAt(w, p, out) { return w.cut && w.cut.on ? w.cut.up(p, out) : out.copy(p).sub(w.C).normalize(); }
function light(w) { if (w === EARTH || w.star || w.far || w.small) return; let best = null, bh = 0.22; for (const p of w.pads) { const h = Math.min(0.8, p.dot(w.sun)); if (h > bh) { bh = h; best = p; } } if (w.sys && w.awake && !w.gas) { let bl = null, bs = -9; for (let i = 0; i < 90; i++) { const d = _e.randomDirection(), h = d.dot(w.sun); if (h < 0.35 || Math.abs(d.z) > 0.75 || w.ground.isSea(d)) continue; const s = -Math.abs(h - 0.65) - (w.ground.isSea(_d.copy(d).addScaledVector(_c.randomDirection(), 0.01).normalize()) ? 0 : 0.2); if (s > bs) { bs = s; bl = d.clone(); } } if (bl) { w.home.copy(bl); return; } } if (best && !w.sys) w.home.copy(best); else { w.home.copy(w.sun).applyAxisAngle(_Z, 0.75); w.home.z = clamp(w.home.z, -0.8, 0.8); w.home.normalize(); } }
const NOSE_TURN = Math.PI; // set after checking which way the model's nose points
const GEAR = 0.006, gear = w => (w.floor || GEAR); // over a giant there is nothing to stand on: the ship floats this high above its clouds
const FAR_LIGHT = new V3(0.62, 0.74, 1);
const _Z = new V3(0, 0, 1), _up = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _X = new V3(1, 0, 0), _Y = new V3(0, 1, 0);
