// The Obsidian Dagger (model from rig-motion-lab) and how it flies.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { R, V3, eye, sunDir, state, clamp, lerp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from './world.js';
import { EARTH, WORLDS, worldAt } from './worlds.js';
import { makeThrust } from './thrust.js';
import { makeEntry, heatHull } from './entry.js';
import { Jump } from './jump.js';
import * as Trails from './trails.js';
import { Lamp } from './skyfall.js';

export const scene = new THREE.Scene(); // drawn after the atmosphere, so the ship is never hazed over
const sunLight = new THREE.DirectionalLight(0xfff2e0, 3.2), fill = new THREE.HemisphereLight(0x6f8fc0, 0x20242c, 0.9);
scene.add(sunLight, sunLight.target, fill);
const holder = new THREE.Group(), tilt = new THREE.Group(); holder.add(tilt); scene.add(holder);
const M = 0.001; // model metres -> km

const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: LOG_PARS_V + `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `varying vec2 vP; uniform float uK; void main(){ ` + LOG_F + ` float r=length(vP), a=atan(vP.y,vP.x), w=0.06+0.12*uK, n=0.75+0.25*sin(a*9.0+uK*4.0)*sin(a*23.0-uK*7.0), k=exp(-pow((r-0.82)/w,2.0))*(r<0.82 ? 1.0 : exp(-(r-0.82)*18.0))*n*(1.0-uK)*(1.0-uK)*smoothstep(0.0,0.08,uK)*0.6; if(k<0.003) discard; gl_FragColor=vec4(vec3(0.88,0.93,1.0)*k,k); }`,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); ring.frustumCulled = false; ring.visible = false; ring.renderOrder = 9; let ringT = 9;
let jets, entry, skin; // engines (thrust.js), re-entry fire and the glow of the hull (entry.js)

export const Ship = {
  pos: new V3(), q: new THREE.Quaternion(), f: new V3(), u: new V3(), r: new V3(),
  speed: 0, throttle: 0, boost: false, alt: 0, heat: 0, landed: true,
  stick: { x: 0, y: 0 }, auto: null, // 'launch' | 'return' | null
  at: EARTH, camPos: new V3(), camQ: new THREE.Quaternion(), push: 0, trail: null, fell: 0, boom: 0, burn: 0.35, glow: 0, belly: 0, bank: 0, pitchVis: 0, ready: false,

  async init(onProgress) {
    const g = await new GLTFLoader().loadAsync('assets/dagger.glb'); onProgress();
    const model = g.scene; model.scale.setScalar(M); model.rotation.y = NOSE_TURN;
    model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 0.6; } } });
    tilt.add(model); this.model = model;
    jets = makeThrust(0.35); { const g = new THREE.Group(); g.scale.copy(model.scale); g.rotation.copy(model.rotation); entry = makeEntry('ship'); skin = heatHull(model); g.add(jets, entry.mesh); tilt.add(g, ring); } // beside the model, not in it: the fleet's copies get their own
    this.reset(); this.ready = true;
  },
  reset() {
    this.at = EARTH; const up = EARTH.home;
    this.pos.copy(up).multiplyScalar(R + EARTH.groundAt(up) + GEAR);
    // face roughly toward the sun so it is in view at the start
    const fwd = new V3().copy(sunDir).addScaledVector(up, -sunDir.dot(up)).normalize().applyAxisAngle(up, -0.5);
    this.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(), fwd, up));
    this.speed = 0; this.throttle = 0; this.landed = true; this.auto = null; this.heat = 0; this.glow = 0; this.axes(); this.snapCamera();
  },
  axes() { this.f.set(0, 0, -1).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q); this.r.set(1, 0, 0).applyQuaternion(this.q); },
  /** top speed grows with altitude, so the same throttle works on the deck and between worlds (km/s) */
  vmax(alt) { return clamp(0.16 + 0.085 * alt + 0.00004 * alt * alt, 0.16, 30000 + 60000 * sstep(4e5, 6e6, alt)); },

  /* Holes through a world. Distance to the ground means nothing in there (the wall is always close), so a shaft has its own rules:
     a speed that suits its length, walls the ship slides along, and a light hand that keeps it on the middle line when the stick is let go.
     The rules begin a little way out from each mouth. Returns null, or where the ship is in the nearest shaft, in the world's own units. */
  sh: null,
  findShaft(w) {
    if (w.state.phase === 'gone' || !w.Deform.tunnels.length) return null; const p = w.toLocal(this.pos, new V3()), r = p.length(), x = r - R; if (x > 1500) return null; let best = null, bd = 1e9;
    for (const c of w.Deform.tunnels) { const ax = new V3(c.x, c.y, c.z), o = new V3(c.ox || 0, c.oy || 0, c.oz || 0), k = p.clone().sub(o).dot(ax), side = p.clone().sub(o).addScaledVector(ax, -k), d = side.length(), L = Math.sqrt(Math.max(0, R * R - o.lengthSq())), core = !!c.core, inside = Math.abs(k) < L && x < 0;
      const held = this.sh && this.sh.c === c && this.sh.inside; if (inside ? !(held || d < c.rho) || (core && k > c.s1 + c.rho) : d > c.rho * 0.9 + Math.max(0, x) * 0.4 || (core && k > 0) || k * k < L * L * 0.25) continue;
      const score = d - (held ? 1e6 : 0); if (score < bd) { bd = score; best = { c, ax, o, k, side, d, L, core, inside, x, len: core ? c.s1 + L : 2 * L }; } }
    return best; },
  /** the way on: along the shaft, or to the middle of its mouth from outside */
  shaftWay(sh, out) { const go = Math.sign(this.f.dot(sh.ax)) || 1; if (sh.inside) return out.copy(sh.ax).multiplyScalar(go).addScaledVector(sh.side, -0.5 / sh.c.rho).normalize();
    const m = Math.sign(sh.k), inward = -m; if (this.f.dot(sh.ax) * inward < 0) return null; return out.copy(sh.o).addScaledVector(sh.ax, m * sh.L * 0.97).sub(_e.copy(sh.o).addScaledVector(sh.ax, sh.k).add(sh.side)).normalize(); },
  /** stay in the tube: slide along the wall, stop above the core */
  holdInShaft(sh, w) {
    const p = w.toLocal(this.pos, _e), k = p.clone().sub(sh.o).dot(sh.ax), side = p.clone().sub(sh.o).addScaledVector(sh.ax, -k), d = side.length(), lim = sh.c.rho * 0.72; if (Math.abs(k) > sh.L) return; let kk = k, hit = false;
    if (d > lim) { side.multiplyScalar(lim / d); hit = true; const n = side.clone().normalize(), into = this.f.dot(n); if (into > 0) { _a.copy(this.f).addScaledVector(n, -into); if (_a.lengthSq() < 0.05) _a.copy(sh.ax); this.q.premultiply(_q.setFromUnitVectors(this.f, _a.normalize())).normalize(); this.axes(); this.speed *= 0.97; } }
    if (sh.core && k > sh.c.s1 - 170) { kk = sh.c.s1 - 170; hit = true; if (this.f.dot(sh.ax) > 0) this.speed = 0; }
    if (hit) w.toWorld(p.copy(sh.o).addScaledVector(sh.ax, kk).add(side), this.pos); },

  update(dt) {
    const w = this.at = worldAt(this.pos), altitude = p => w.altitude(p), gone = w.state.phase === 'gone', up = _up.copy(this.pos).sub(w.C).normalize(); this.alt = altitude(this.pos);
    const sh = this.sh = this.findShaft(w); if ((gone || (sh && sh.inside)) && this.landed) this.landed = false; // the ground went from under it
    if (Jump.on) { // the jump drive has the ship
      this.landed = false; this.auto = null; this.throttle = 0; this.heat *= Math.exp(-dt * 3); this.push = 1 + 3 * Jump.push; const out = Jump.phase === 'out';
      if (Jump.phase === 'charge') { this.turnTo(Jump.to.C, dt); this.speed += (Math.min(Math.max(this.alt, 40) * 0.6, 4000) * Jump.push - this.speed) * Math.min(1, dt * 3); this.pos.addScaledVector(this.f, this.speed * dt); }
      else if (out) { this.speed *= Math.exp(-dt * 0.7); this.pos.addScaledVector(this.f, this.speed * dt); }
      this.bank += (0.10 * Math.sin(state.t * 1.3) * Jump.push - this.bank) * Math.min(1, dt * 2); this.pitchVis += (0.03 * Math.sin(state.t * 1.9) * Jump.push - this.pitchVis) * Math.min(1, dt * 2); this.alt = altitude(this.pos); this.followCamera(dt, up); return; }
    this.push = 0; let yaw = -this.stick.x, pitch = this.stick.y, thr = this.throttle, boost = this.boost;
    if (this.auto === 'land') { // straight down onto the pad, levelling out
      const lv = _a.copy(this.f).addScaledVector(up, -this.f.dot(up)).normalize(); this.q.premultiply(_q.setFromUnitVectors(this.f, _b.copy(this.f).lerp(lv, Math.min(1, dt * 2)).normalize())).normalize(); this.axes();
      this.speed *= Math.exp(-dt * 3); this.pos.addScaledVector(this.f, this.speed * dt).addScaledVector(up, -Math.min(this.alt - GEAR, Math.max(0.004, this.alt * 0.9) * dt));
      this.alt = altitude(this.pos); this.throttle = 0; this.heat *= 0.9; this.push = this.alt > GEAR + 0.002 ? 0.75 : 0; // braking on its engines
      if (this.alt <= GEAR + 0.0005) { this.landed = true; this.auto = null; this.speed = 0; }
      this.followCamera(dt, up); return;
    }
    if (this.auto) ({ yaw, pitch, thr, boost } = this.autopilot(up, dt));
    if (this.landed) { if (thr > 0.05) this.landed = false; else { this.speed = 0; if (!gone && Math.abs(this.alt - GEAR) > 0.0005) { this.pos.addScaledVector(up, GEAR - this.alt); this.alt = GEAR; } /* the ground can move under a parked ship */ this.axes(); this.followCamera(dt, up); return; } }
    this.push = thr * (boost ? 3 : 1);
    // steer
    const rate = lerp(0.9, 0.5, sstep(50, 2000, this.alt));
    this.q.multiply(_q.setFromAxisAngle(_Y, yaw * rate * dt)).multiply(_q.setFromAxisAngle(_X, pitch * rate * 0.85 * dt));
    this.axes();
    if (sh && !this.auto && Math.abs(yaw) < 0.06 && Math.abs(pitch) < 0.06) { const to = this.shaftWay(sh, _a); if (to) { const a = Math.acos(clamp(this.f.dot(to), -1, 1)); if (a > 1e-4 && a < (sh.inside ? 1.5 : 0.6)) { _q.setFromUnitVectors(this.f, to); _q2.identity().slerp(_q, Math.min(1, dt * (sh.inside ? 1.6 : 0.8) / a)); this.q.premultiply(_q2).normalize(); this.axes(); } } }
    if (this.alt < 3000 && !(sh && sh.inside)) { // keep the planet "down"
      const level = _a.copy(up).addScaledVector(this.f, -up.dot(this.f));
      if (level.lengthSq() > 0.01) { level.normalize(); const roll = Math.atan2(_b.crossVectors(this.u, level).dot(this.f), this.u.dot(level)); this.q.premultiply(_q.setFromAxisAngle(this.f, roll * Math.min(1, 2.5 * dt))); }
    }
    this.q.normalize(); this.axes();
    this.bank += (yaw * 0.6 - this.bank) * Math.min(1, dt * 3); this.pitchVis += (pitch * 0.12 - this.pitchVis) * Math.min(1, dt * 3);
    // speed
    let top = this.vmax(Math.max(0, this.alt)), most = 1e9;
    if (sh && Math.abs(this.f.dot(sh.ax)) > 0.5) { top = Math.max(top, clamp(sh.len / (sh.core ? 12 : 20), 60, 550) * w.s); if (sh.core && this.f.dot(sh.ax) > 0) most = (Math.max(0, sh.c.s1 - 170 - sh.k) * 0.8 + 1) * w.s; } // through a shaft in about 20 s, 7 with boost; easing off above the core
    const target = Math.min(most, thr * top * (boost ? 3 : 1)); if (this.speed > most) this.speed = most;
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * (target > this.speed ? 0.9 : 1.6)));
    this.pos.addScaledVector(this.f, this.speed * dt);
    // ground: skim, and settle when slow
    if (sh && sh.inside) this.holdInShaft(sh, w);
    this.alt = altitude(this.pos);
    if (this.alt < GEAR && !(sh && sh.inside)) {
      this.pos.addScaledVector(up, GEAR - this.alt); this.alt = GEAR;
      if (this.f.dot(up) < 0) { const lv = _a.copy(this.f).addScaledVector(up, -this.f.dot(up)).normalize(); this.q.premultiply(_q.setFromUnitVectors(this.f, lv)); this.axes(); }
      if (thr < 0.05 && this.speed < 0.05) { this.landed = true; this.speed = 0; }
    }
    // re-entry heating: fast and deep in the air
    const air = Math.exp(-Math.max(0, this.alt) / 22), want = clamp((this.speed - 1.6) / 5, 0, 1) * clamp(air * 6, 0, 1) * (w.air && this.alt < w.air.km && !(sh && sh.inside) ? 1 : 0);
    this.heat += (want - this.heat) * Math.min(1, dt * 1.5);
    if (this.heat > 0.12) { if (!this.trail) this.trail = Trails.open({ w: 0.035, grow: 0.018, life: 40, step: 0.12 }); this.trail.add(this.pos, this.heat); state.shake = Math.max(state.shake, 0.30 * this.heat * this.heat); this.fell = Math.max(this.fell, this.heat); } // buffeting, and a line across the sky
    else { if (this.trail) { this.trail.end(); this.trail = null; } if (this.fell > 0.4 && this.speed < 0.36 && w.air && this.alt < 40) this.boom = 1; this.fell = this.boom ? 0 : this.fell; if (this.alt > w.R * 0.1) this.fell = 0; } // slow again: the shock it was pushing runs on ahead (boom, taken by main.js)
    this.followCamera(dt, up);
  },
  /** the world the autopilot is making for, if it is flying between them */
  /** come out of a jump: over the sunlit side, with the world ahead and a little below */
  arrive(w) {
    const n = _a.copy(w.from || w.home).normalize().multiplyScalar(0.75).addScaledVector(sunDir, 0.75).normalize(), side = _b.crossVectors(sunDir, n).lengthSq() < 0.01 ? _b.set(0, 0, 1) : _b.crossVectors(sunDir, n).normalize(); n.applyAxisAngle(side, 0.2);
    this.pos.copy(w.C).addScaledVector(n, w.R * 2.5); const up = _c.copy(n), ahead = _d.copy(n).negate().addScaledVector(_e.crossVectors(side, n), 0.0).normalize(), tilt_ = _e.crossVectors(n, side).normalize();
    ahead.addScaledVector(tilt_, 0.24).normalize(); this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, tilt_)); this.axes(); this.at = w; this.sh = null; this.auto = null; this.landed = false; this.throttle = 0; this.speed = w.R * 0.16; this.heat = this.glow = 0; this.alt = w.altitude(this.pos); this.snapCamera(); },
  /** turn towards a point, for the jump */
  turnTo(p, dt, rate = 2.2) { const d = _a.copy(p).sub(this.pos).normalize(), rel = _b.copy(this.at.C).sub(this.pos), along = rel.dot(d); if (along > 0 && rel.lengthSq() - along * along < (this.at.R * 1.02) ** 2) d.addScaledVector(rel.normalize(), -1.2).normalize(); const a = Math.acos(clamp(this.f.dot(d), -1, 1)); if (a > 1e-4) { if (a > 3.1) _q.setFromAxisAngle(this.u, 1); else _q.setFromUnitVectors(this.f, d); _q2.identity().slerp(_q, Math.min(1, dt * rate / a)); this.q.premultiply(_q2).normalize(); this.axes(); } return a; },
  goal() { return WORLDS.find(w => w.name === this.auto); },
  autopilot(up, dt) {
    const alt = this.alt, elev = Math.asin(clamp(this.f.dot(up), -1, 1)), sh = this.sh;
    if (sh && (sh.inside || sh.x < 60)) { // first get out of the hole, by the nearer end
      const d = _a.copy(sh.ax).multiplyScalar(sh.core || sh.k < 0 ? -1 : 1), a = Math.acos(clamp(this.f.dot(d), -1, 1)); if (a > 3) _b.copy(this.u); else _b.copy(d); _q.setFromUnitVectors(this.f, _b); _q2.identity().slerp(_q, Math.min(1, dt * 1.5 / Math.max(a, 1e-3))); this.q.premultiply(_q2).normalize(); this.axes(); this.throttle = a < 0.5 ? 1 : 0; return { yaw: 0, pitch: 0, thr: this.throttle, boost: false }; }
    let wantElev = 0, thr = 1, boost = true, yaw = 0;
    if (this.auto === 'launch') {
      wantElev = alt < 0.3 ? 0.2 : alt < 120 ? 0.6 : lerp(0.6, 0.0, sstep(120, 400, alt));
      if (alt > 420) { this.auto = null; this.throttle = 0; thr = 0; boost = false; }
    } else if (this.goal()) { // to another world: climb clear, turn to it, slow down as it nears
      const T = this.goal(), w = this.at, to = _a.copy(T.C).sub(this.pos), near = T.altitude(this.pos); boost = false;
      if (w !== T && alt < 250) { wantElev = alt < 0.3 ? 0.2 : 0.7; boost = true; }
      else { const d = to.normalize(), c = _b.copy(w.C).sub(this.pos), along = c.dot(d); if (w !== T && along > 0 && c.lengthSq() - along * along < (w.R * 1.15) ** 2) d.addScaledVector(up, 1.4).normalize(); // the world being left is in the way: go round
        const a = Math.acos(clamp(this.f.dot(d), -1, 1)); if (a > 1e-4) { _q.setFromUnitVectors(this.f, d); _q2.identity().slerp(_q, Math.min(1, dt * 0.9 / a)); this.q.premultiply(_q2).normalize(); this.axes(); }
        const v = this.vmax(alt); boost = a < 0.5 && near > T.R * 8; thr = a > 0.5 ? 0.15 : clamp(near * 0.45 / v / (boost ? 3 : 1), 0, 1); this.throttle = thr;
        if (near < T.R * 0.8) { this.auto = null; this.throttle = 0; this.speed = Math.min(this.speed, 60); return { yaw: 0, pitch: 0, thr: 0, boost: false }; }
        return { yaw: 0, pitch: 0, thr, boost }; }
    } else {
      const home = this.at.home, ang = Math.acos(clamp(up.dot(home), -1, 1)), arc = ang * this.at.R;
      // heading: turn toward home along the ground
      const flat = _b.copy(home).addScaledVector(up, -home.dot(up)); const fl = _c.copy(this.f).addScaledVector(up, -this.f.dot(up));
      if (flat.lengthSq() > 1e-10 && fl.lengthSq() > 1e-6) { flat.normalize(); fl.normalize(); yaw = clamp(Math.atan2(_d.crossVectors(fl, flat).dot(up), fl.dot(flat)) * 2.5, -1, 1); }
      // glide slope: hold a height that shrinks with the distance left
      const wantAlt = clamp(arc * 0.22, 0.05, 1200) + (arc < 3 ? 0 : 0.15);
      wantElev = clamp((wantAlt - alt) / Math.max(alt * 0.9, 0.4), -1.0, 0.6);
      if (Math.abs(yaw) > 0.6 && alt < 2) wantElev = Math.max(wantElev, 0.05);
      boost = arc > 6; thr = arc < 2 ? clamp(arc / 2, 0.15, 1) : 1;
      if (arc < 0.4 && alt < 0.8) this.auto = 'land';
    }
    if (this.auto) this.throttle = thr;
    return { yaw, pitch: clamp((wantElev - elev) * 3, -1, 1), thr, boost };
  },
  followCamera(dt, up) {
    holder.position.subVectors(this.pos, eye); holder.quaternion.copy(this.q);
    this.belly += ((this.f.dot(up) < 0.12 ? 0.27 * Math.min(1, this.heat * 1.6) : 0) - this.belly) * (1 - Math.exp(-dt * 1.2)); // coming down through the fire it holds its nose up and takes the heat on its belly
    tilt.rotation.set(this.pitchVis + this.belly, 0, -this.bank * 0.7, 'YXZ');
    const sp = clamp(this.speed / Math.max(this.vmax(Math.max(this.alt, 0)), 0.01), 0, 3);
    
    // engines, eased so they spool up and down
    this.burn += ((this.landed ? 0.3 : 0.42 + 1.25 * Math.min(1, this.push) + 0.6 * Math.max(0, this.push - 1)) - this.burn) * (1 - Math.exp(-dt * 6)); // the flame is the throttle: a glow at zero, full length at full, longest on boost
    if (this.alt < 1.2 && holder.visible) Lamp.ship(_c.copy(this.pos).addScaledVector(this.f, -0.05).addScaledVector(this.u, 0.004), 0.0011 * this.burn * this.burn); else Lamp.ship(this.pos, 0);
    ringT += dt; ring.visible = ringT < 1.5; if (ring.visible) { const q = ringT / 1.5; ring.scale.setScalar(0.03 + 0.55 * Math.pow(q, 0.7)); ring.position.set(0, 0, -0.03 + 0.12 * q); ring.material.uniforms.uK.value = q; }
    if (jets) { jets.power(this.burn); entry.set(this.heat); entry.bend(Math.tan(this.belly)); this.glow += (this.heat - this.glow) * (1 - Math.exp(-dt * (this.heat > this.glow ? 0.9 : 0.16))); skin(this.glow); } // the skin heats behind the air and stays hot after it
    // chase camera
    const back = 0.19 + sp * 0.03 + this.glow * 0.05, want = _a.copy(this.pos).addScaledVector(this.f, -back).addScaledVector(this.u, 0.05 + this.glow * 0.035); // a little further out in the fire, to see it
    const k = 1 - Math.exp(-dt * 9); this.camPos.lerp(want, this.landed || dt === 0 ? 1 : 1); // rigid follow keeps the ship steady at any speed
    this.camQ.slerp(_q.setFromRotationMatrix(_m.lookAt(want, _b.copy(this.pos).addScaledVector(this.f, 0.6), this.u)), k);
    const w = this.at, ca = w.state.phase === 'gone' ? 1 : w.altitude(this.camPos); if (ca < 0.004 && !(this.sh && this.sh.inside)) this.camPos.addScaledVector(up, 0.004 - ca);
    // sunlight on the hull: off in the planet's shadow
    const rel = _c.copy(this.pos).sub(w.C), b = rel.dot(sunDir), c = rel.lengthSq() - w.R * w.R, inShadow = b < 0 && b * b - c > 0 && w.state.phase !== 'gone';
    sunLight.intensity += ((inShadow ? 0.05 : 3.2) - sunLight.intensity) * 0.1;
    sunLight.position.copy(holder.position).addScaledVector(sunDir, 10); sunLight.target.position.copy(holder.position);
    fill.intensity = this.alt < 60 ? 0.9 : 0.35;
  },
  /** put the model where the ship is, relative to the camera (call after the camera has moved) */
  anchor() { holder.position.subVectors(this.pos, eye); holder.quaternion.copy(this.q); sunLight.position.copy(holder.position).addScaledVector(sunDir, 10); sunLight.target.position.copy(holder.position); },
  /** the ground may have changed under the ship (damage from destroy mode): sit on it, or stay clear of it */
  reground() { const up = _up.copy(this.pos).sub(this.at.C).normalize(), a = this.at.altitude(this.pos); if (this.landed || a < GEAR) this.pos.addScaledVector(up, GEAR - a); this.snapCamera(); },
  snapCamera() { this.axes(); this.camPos.copy(this.pos).addScaledVector(this.f, -0.19).addScaledVector(this.u, 0.05); this.camQ.setFromRotationMatrix(_m.lookAt(this.camPos, _b.copy(this.pos).addScaledVector(this.f, 0.6), this.u)); },
  /** draw the fire of re-entry once, out of sight, so its shaders are ready before they are needed (main.js, warmUp) */
  async warm(renderer, cam, rt) { const seen = holder.visible, was = renderer.getRenderTarget(); holder.visible = true; entry.set(1); renderer.setRenderTarget(rt); const built = renderer.compileAsync(scene, cam); entry.set(this.heat); holder.visible = seen; renderer.setRenderTarget(was); try { await built; } catch (e) { /* built when first needed */ }
    const on = holder.visible; holder.visible = true; entry.set(1); const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(t); entry.set(this.heat); holder.visible = on; },
  /** a ring of vapour leaves the ship as it falls back under the speed of sound */
  vapour() { ringT = 0; },
  setVisible(v) { holder.visible = v; },
  /** where am I? a short label for the HUD */
  regime() { const a = this.alt, sh = this.sh; if (sh && sh.inside) return sh.core && sh.c.s1 - sh.k < 200 ? 'At the core' : 'In a shaft'; if (this.at !== EARTH) return this.landed ? 'Landed on ' + this.at.the : a < 100 ? this.at.title + (this.at.air && a > 12 ? ', in the haze' : ', low pass') : a < 8000 ? this.at.title + ' orbit' : 'Deep space'; return this.landed ? 'Landed' : a < 12 ? 'Troposphere' : a < 50 ? 'Stratosphere' : a < 100 ? 'Mesosphere' : a < 160 ? 'Kármán line' : a < 2000 ? 'Low orbit' : a < 36000 ? 'High orbit' : 'Deep space'; }
};
const NOSE_TURN = Math.PI; // set after checking which way the model's nose points
const GEAR = 0.006;
const _up = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _X = new V3(1, 0, 0), _Y = new V3(0, 1, 0);
