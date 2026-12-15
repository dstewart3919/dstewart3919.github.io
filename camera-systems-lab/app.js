import * as THREE from 'three';
import { buildTrack, buildScene, JUMP_S } from './track.js';
import { makeSurfaces } from './surfaces.js';
import { CARS, loadCar, CarSim, drawDash } from './car.js';
import { makeRigs, remount } from './cams.js';
import { addGameRigs, remountGame, Trauma } from './gamecams.js';
import { PostFX } from './postfx.js';
{
const $ = s => document.querySelector(s), D2R = Math.PI / 180, cl = (x, a, b) => x < a ? a : x > b ? b : x;
const coarse = matchMedia('(pointer:coarse)').matches, hi = !coarse;
const GROUPS = ['Attached', 'Follow', 'Game', 'Cinematic', 'Track', 'Auto'], GROUP_LABEL = { Attached: 'On car', Follow: 'Follow', Game: 'Game', Cinematic: 'Cinematic', Track: 'Track', Auto: 'Auto' };

/* ------------------------------------------------------------------ state, remembered in this browser */
const STORE = 'camlab-v1';
const S = { cam: 'director', pip: 'mirror', pipOn: false, grid: 0, cut: 'blend', blend: 1, speed: 1, slow: false, shake: 1, jumpSlo: true, car: 'supercar', group: 'Auto', rig: false, paused: false, tune: false, sel: null, kit: true, water: 0, fx: true };
let saved = {}; try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { saved = {}; }
for (const k of ['cam', 'pip', 'pipOn', 'grid', 'cut', 'blend', 'speed', 'shake', 'jumpSlo', 'car', 'group', 'kit', 'water', 'fx']) if (k in saved && typeof saved[k] === typeof S[k]) S[k] = saved[k];
if (!CARS.some(c => c.id === S.car)) S.car = 'supercar';
let saveT = 0;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { try { const o = {}; for (const k of ['cam', 'pip', 'pipOn', 'grid', 'cut', 'blend', 'speed', 'shake', 'jumpSlo', 'car', 'group', 'kit', 'water', 'fx']) o[k] = S[k]; saved.rv = o.rv = rigVals(); localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) { /* storage unavailable */ } }, 400); }

/* ------------------------------------------------------------------ renderer, sky, light */
const canvas = $('#gl'), stage = $('#stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#lmsg').textContent = 'WebGL 2 is not available in this browser.'; throw e; }
const PR = Math.min(devicePixelRatio, coarse ? 1.5 : 2);
renderer.setPixelRatio(PR); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 5000);
const SUN = new THREE.Vector3(-.62, 0, .78).normalize().multiplyScalar(Math.cos(27 * D2R)); SUN.y = Math.sin(27 * D2R);
const HOR = new THREE.Color(.58, .66, .76);
const FSUN = new THREE.Color(1, .92, .8).multiplyScalar(2.6), FAMB = new THREE.Color(.36, .44, .56), FGND = new THREE.Color(.16, .19, .14);   // light for the waterfall shaders
scene.fog = new THREE.FogExp2(HOR.clone().multiplyScalar(.92), .00042);
const skyU = { sunDir: { value: SUN }, top: { value: new THREE.Color(.07, .2, .52) }, hor: { value: HOR }, gnd: { value: new THREE.Color(.3, .33, .32) }, sunCol: { value: new THREE.Color(1, .84, .62) }, time: { value: 0 } };
const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `uniform vec3 sunDir, top, hor, gnd, sunCol; uniform float time; varying vec3 vDir;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, t = 0.0; for(int i = 0; i < 5; i++){ t += a * n(p); p = p * 2.07 + 3.1; a *= .5; } return t; }
  void main(){ vec3 d = normalize(vDir); float el = d.y;
    vec3 c = mix(hor, top, pow(clamp(el, 0.0, 1.0), .48));
    float sd = max(dot(d, sunDir), 0.0);
    c += sunCol * (pow(sd, 6.0) * .22 + pow(sd, 48.0) * .45);
    if(el > 0.0){ vec2 p = d.xz / (el + .09) * .55 + vec2(time * .004, 0.0); float cv = fbm(p * 1.3);
      float cm = smoothstep(.5, .78, cv) * smoothstep(0.0, .18, el); vec3 cc = mix(vec3(.82, .84, .88), vec3(1.25, 1.17, 1.05), pow(sd, 3.0)) * (.75 + .35 * smoothstep(.5, .8, cv));
      c = mix(c, cc, cm * .78); }
    c += sunCol * smoothstep(.9994, .9997, sd) * 14.0;
    if(el < 0.0) c = mix(hor * .96, gnd, smoothstep(0.0, -.25, el));
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
{ const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), sm = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); es.add(sm); scene.environment = pm.fromScene(es, 0, .1, 100).texture; pm.dispose(); }
const sun = new THREE.DirectionalLight(0xfff1dc, 3.3); sun.castShadow = true; scene.add(sun, sun.target);
const SH = hi ? 2048 : 1024, SR = 42; sun.shadow.mapSize.set(SH, SH); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 400 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
scene.add(new THREE.HemisphereLight(0xbcd2ee, 0x3c4a2e, .35));
const cubeRT = new THREE.WebGLCubeRenderTarget(hi ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(.4, 3000, cubeRT); scene.add(cubeCam);

/* ------------------------------------------------------------------ loading */
const prog = { surf: 0, car: 0, msg: '' };
function setP(k, f, msg) { prog[k] = f; if (msg) prog.msg = msg; const t = prog.surf * .5 + prog.car * .44 + (prog.scene || 0) * .06; $('#bar i').style.width = (t * 100).toFixed(1) + '%'; $('#lmsg').textContent = prog.msg; }
let T, built, car, sim, rigs, C;
async function boot() {
  setP('surf', .01, 'Laying out the circuit');
  T = buildTrack();
  const def = CARS.find(c => c.id === S.car);
  const carP = loadCar(def, (f, m) => setP('car', f, m));
  const M = await makeSurfaces(renderer, (f, m) => setP('surf', f, m), hi);
  setP('scene', .5, 'Planting trees, building towers');
  await new Promise(r => setTimeout(r, 0));
  built = buildScene(T, M, { trees: hi ? 2400 : 1300, env: scene.environment }); built.falls.setStyle(S.water); scene.add(built.root); prog.scene = 1;
  car = await carP; setP('car', 1, 'Rigging the cameras');
  sim = new CarSim(T); sim.attach(car); scene.add(car.group); car.setEnv(cubeRT.texture);
  rigs = makeRigs(car.K); addGameRigs(rigs, car.K); restoreRigs(saved.rv);
  sim.on(onEvent);
  C = { sim, car, T, t: 0, shakeK: S.shake, jolt: 0, trauma: new Trauma(), aiming: false, ground: (x, z) => T.ground(x, z), floor: (p, m) => { const g = T.ground(p.x, p.z) + m; if (p.y < g) p.y = g; } };
  step(0); for (const r of rigs.list) r.reset && r.reset(C);
  buildUI(); resize(); setCam(S.cam, true);
  renderer.compile(scene, camera);
  $('#loader').remove(); window.camlab.ready = true; requestAnimationFrame(loop);
}
// a small console handle, also used for testing with the draw loop stopped
window.camlab = {
  cam: id => setCam(id, true), jump: () => teleport(JUMP_S - 300), teleport: s => teleport(s), spin: () => sim.triggerSpin(),
  manual(on) { manual = on; if (!on) { last = performance.now(); requestAnimationFrame(loop); } },
  advance(sec, dt = 1 / 30) { for (let t = 0; t < sec - 1e-6; t += dt) step(dt); }, frame: (dt = 1 / 60) => tick(dt),
  hit: () => C.trauma.hit(), recoil: () => C.trauma.recoil(), aim: on => { C.aiming = on; }, get C() { return C; },
  water: k => { S.water = k; built.falls.setStyle(k); }, get falls() { return T.falls; },
  get sim() { return sim; }, get rigs() { return rigs; }, get car() { return car; }, scene, sun, renderer, S, set: o => { Object.assign(S, o); syncTools(); resize(); }, ready: false,
};
boot().catch(e => { console.error(e); $('#lmsg').textContent = 'Could not start: ' + (e && e.message || e); });

/* ------------------------------------------------------------------ rig values */
function rigVals() { const o = {}; if (!rigs) return saved.rv || {}; for (const r of rigs.list) o[(r.kind === 'mount' ? car.def.id + ':' : '') + r.id] = { ...r.v }; return Object.assign({}, saved.rv || {}, o); }
function restoreRigs(rv) {
  if (!rv || typeof rv !== 'object') return;
  for (const r of rigs.list) { const v = rv[(r.kind === 'mount' ? car.def.id + ':' : '') + r.id]; if (!v) continue; for (const p of r.params) if (typeof v[p.k] === 'number' && isFinite(v[p.k])) r.v[p.k] = cl(v[p.k], p.min, p.max); }
}

/* ------------------------------------------------------------------ events */
const flashEl = $('#flash'); let flashT = 0;
function flash(t, s = 2.2) { flashEl.textContent = t; flashEl.classList.add('on'); flashT = s; }
function onEvent(type, d) {
  if (type === 'land') C.trauma.add(Math.min(.85, .15 + (d.impact || 0) * .07)); else if (type === 'spin') C.trauma.add(.4); else if (type === 'jump') C.trauma.add(.15);
  for (const r of rigs.list) if (r.event) r.event(type, d);
  if (type === 'jump') flash('Airborne', 1.2);
  if (type === 'land') { dust(); flash('Jump · ' + d.airtime.toFixed(1) + ' s in the air · ' + d.height.toFixed(1) + ' m high'); C.jolt = Math.min(1.4, .35 + d.impact * .12); }
  if (type === 'spin') flash('Spin out');
  if (type === 'lap') flash('Lap ' + (d.lap + 1) + ' · last ' + fmtT(d.time), 1.8);
}
const fmtT = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');

/* ------------------------------------------------------------------ switching */
let pgm = null, blendT = 9, prevPose = null;
const shown = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 };
function setCam(id, instant) {
  const r = rigs.by[id] || rigs.by.chase;
  if (pgm && !instant && r !== pgm) { prevPose = { pos: shown.pos.clone(), quat: shown.quat.clone(), fov: shown.fov }; blendT = S.cut === 'blend' ? 0 : 9; } else blendT = 9;
  pgm = r; S.cam = r.id; if (r.group !== S.group) { S.group = r.group; renderTabs(); }
  if (!S.rig) S.sel = null;
  renderChips(); renderTune(); persist();
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/* ------------------------------------------------------------------ simulation step */
let slowK = 1;
function step(dt) {
  const live = pgm && (pgm.id === 'director' ? pgm.sub : pgm), camK = live && live.timeK || 1;   // bullet time asks the clock to slow down
  const target = (S.slow ? .5 : 1) * (S.jumpSlo && sim.air && sim.airShown ? .32 : 1) * camK; slowK += (target - slowK) * Math.min(1, dt * 5);
  const ds = S.paused ? 0 : dt * S.speed * slowK, n = Math.max(1, Math.ceil(ds / (1 / 90))), h = ds / n;
  for (let i = 0; i < n; i++) sim.step(h);
  if (!ds) sim.place(0);
  sim.apply(car); car.group.updateMatrixWorld(true);
  const nn = T.nearest(sim.pos.x, sim.pos.z, 1); C.trauma.update(ds, sim, !nn || Math.abs(nn.d) < 6.3);   // off the tarmac: kerbs and grass shake
  C.t += ds; built.falls.update(C.t, SUN, FSUN, FAMB, FGND); C.shakeK = S.shake; C.jolt = Math.max(0, C.jolt - ds * 2.2);
  for (const r of rigs.list) r.update(ds, C);
  return ds;
}

/* ------------------------------------------------------------------ per-view setup and rendering */
const camModels = () => ({ heli: built.dyn.heli, rail: built.dyn.pod, drone: built.dyn.drone });
const _w = new THREE.Vector3();
function prepare(r, pos) {
  car.setInterior(!!r.interior);
  let near = false; for (const m of car.mirrors) { _w.copy(m.center); _w.y -= car.K.bodyY; car.bones.body.localToWorld(_w); if (_w.distanceTo(pos) < 3) near = true; }
  car.setMirrorsLive(near);
  const cm = camModels(), id = r.id === 'director' ? r.sub && r.sub.id : r.id;
  for (const k in cm) cm[k].visible = S.kit && k !== id && cm[k].position.distanceTo(pos) > 5;      // never fill a frame with camera hardware
  const d = built.dyn, tv = rigs.by.tv; d.tvHeads.forEach((h, i) => h.visible = !(id === 'tv' && tv.cur === i)); d.dollyCart.userData.head.visible = id !== 'dolly';
}
let post = null;
function renderView(r, pose, x, y, w, h, program = false, fx = false) {
  if (w < 2 || h < 2) return;
  if (program && S.rig) camera.layers.enable(1); else camera.layers.disable(1);
  camera.position.copy(pose.pos); camera.quaternion.copy(pose.quat); camera.fov = pose.fov; camera.near = r.near || .1; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  prepare(r, pose.pos); sky.position.copy(camera.position);
  const live = r.id === 'director' ? r.sub : r;
  if (fx && live) { post = post || new PostFX(renderer, hi); post.render(scene, camera, x, y, w, h, live.fx || { vig: .18 }, C.trauma, C.t); return; }
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
  renderer.render(scene, camera);
}
const poseOf = r => ({ pos: r.pos, quat: r.quat, fov: r.fov });
let frame = 0, last = performance.now(), fpsT = 0, fpsN = 0, fps = 60, manual = false;
function loop(now) {
  if (manual) return;
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  fpsT += dt; fpsN++; if (fpsT > 1) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  tick(dt);
}
function tick(dt) {
  frame++;
  const ds = step(dt);
  skyU.time.value = C.t;
  // program pose, with a blend after a cut
  blendT += dt;
  const live = poseOf(pgm);
  if (prevPose && blendT < S.blend) { const e = ease(blendT / S.blend); shown.pos.lerpVectors(prevPose.pos, live.pos, e); shown.quat.slerpQuaternions(prevPose.quat, live.quat, e); shown.fov = prevPose.fov + (live.fov - prevPose.fov) * e; }
  else { shown.pos.copy(live.pos); shown.quat.copy(live.quat); shown.fov = live.fov; }
  props(); smoke(ds, dt);
  // sun and shadow box follow the car, snapped to shadow texels
  const tx = SR * 2 / SH; sun.target.position.set(Math.round(sim.pos.x / tx) * tx, sim.pos.y, Math.round(sim.pos.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(SUN, 160);
  sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true;
  // reflections round the car
  if (frame % (hi ? 3 : 6) === 1) { cubeCam.position.copy(sim.pos).addScaledVector(sim.up, .8); sky.position.copy(cubeCam.position); car.group.visible = false; renderer.setScissorTest(false); cubeCam.update(renderer, scene); car.group.visible = true; }
  const Wd = stage.clientWidth, Hd = stage.clientHeight;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, Wd, Hd);
  if (S.grid) {
    const cells = gridCells(), cols = S.grid === 2 ? 2 : 3, rows = Math.ceil(cells.length / cols), cw = Wd / cols, ch = Hd / rows;
    cells.forEach((id, k) => { const r = rigs.by[id], cx = k % cols, cy = Math.floor(k / cols); renderView(r, r === pgm ? shown : poseOf(r), Math.floor(cx * cw), Math.floor(Hd - (cy + 1) * ch), Math.floor(cw) - 1, Math.floor(ch) - 1); });
  } else {
    renderView(pgm, shown, 0, 0, Wd, Hd, true, S.fx);
    if (S.pipOn) { const p = pipRect(), r = rigs.by[S.pip]; if (r) renderView(r, poseOf(r), p.x, Hd - p.y - p.h, p.w, p.h); }
  }
  car.setInterior(false);
  hud(dt);
}
function gridCells() {
  const nine = ['chase', 'loose', 'left', 'mirror', 'cockpit', 'wheel', 'rail', 'tv', 'heli'], four = [S.cam, S.pip, 'rail', 'mirror', 'chase', 'cockpit'];
  const base = S.grid === 2 ? four : nine; const out = [S.cam]; for (const id of base) if (!out.includes(id) && rigs.by[id]) out.push(id);
  return out.slice(0, S.grid === 2 ? 4 : 9);
}
function pipRect() { const Wd = stage.clientWidth, Hd = stage.clientHeight, sw = $('#switcher').offsetHeight; const w = Math.round(Math.min(Wd * (Wd < 600 ? .5 : .32), 400)), h = Math.round(w * 9 / 16); return { x: Wd - w - 12, y: Hd - sw - h - 8, w, h }; }

/* ------------------------------------------------------------------ tyre smoke and landing dust */
const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const puffs = Array.from({ length: hi ? 90 : 50 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; scene.add(sp); return { sp, life: 1, max: 1, vel: new THREE.Vector3(), s0: 1, s1: 3, a: .5 }; });
let puffI = 0, smokeAcc = 0;
function puff(p, col, s0, s1, life, a, vel) { const q = puffs[puffI++ % puffs.length]; q.sp.position.copy(p); q.sp.material.color.setHex(col); q.s0 = s0; q.s1 = s1; q.max = life; q.life = 0; q.a = a; q.vel.copy(vel); q.sp.visible = true; }
const _p = new THREE.Vector3(), _pv = new THREE.Vector3();
function smoke(ds, dt) {
  if (sim.smoke > .12 && ds > 0) {
    smokeAcc += ds * 38 * sim.smoke;
    while (smokeAcc > 1) { smokeAcc--; for (const k of ['wheel.RL', 'wheel.RR']) { car.bones[k].getWorldPosition(_p); _p.y -= .2; _pv.set((Math.random() - .5) * 1.5, .6 + Math.random() * .8, (Math.random() - .5) * 1.5); puff(_p, 0xe9e9e6, .8, 4.5, 1.8 + Math.random(), .55, _pv); } }
  }
  for (const q of puffs) {
    if (!q.sp.visible) continue; q.life += ds; const u = q.life / q.max; if (u >= 1) { q.sp.visible = false; continue; }
    q.sp.position.addScaledVector(q.vel, ds); q.vel.multiplyScalar(Math.exp(-ds * 1.2)); q.sp.scale.setScalar(q.s0 + (q.s1 - q.s0) * Math.sqrt(u)); q.sp.material.opacity = q.a * (1 - u) * Math.min(1, u * 8);
  }
}
function dust() { for (const k of ['wheel.FL', 'wheel.FR', 'wheel.RL', 'wheel.RR']) for (let i = 0; i < 3; i++) { car.bones[k].getWorldPosition(_p); _p.y -= .25; _pv.set((Math.random() - .5) * 4, .4 + Math.random() * 1.2, (Math.random() - .5) * 4).addScaledVector(sim.vel, .35); puff(_p, 0xb9ab92, .6, 3.2, 1.2 + Math.random() * .8, .5, _pv); } }

/* ------------------------------------------------------------------ the physical camera hardware in the world */
const _t = new THREE.Vector3();
function props() {
  const d = built.dyn, P = sim.pos, active = pgm.id === 'director' ? pgm.sub && pgm.sub.id : pgm.id;
  _t.copy(P); _t.y += .6;
  const tv = rigs.by.tv; d.tvHeads.forEach((h, i) => { h.lookAt(_t); h.userData.tally.material.color.setHex(active === 'tv' && tv.cur === i ? 0xff2a1c : 0x3a0c0a); });
  const dl = rigs.by.dolly; d.dollyCart.position.copy(dl.cart); d.dollyCart.userData.head.lookAt(_t);
  d.pod.position.copy(rigs.by.rail.pos); d.pod.position.y += .2; d.pod.userData.head.lookAt(_t);
  d.drone.position.copy(rigs.by.drone.pos); d.drone.position.y += .12; d.drone.rotation.set(0, rigs.by.drone.yaw || 0, 0);
  const hr = rigs.by.heli; d.heli.position.copy(hr.pos); d.heli.position.y += 1.2; d.heli.lookAt(P.x, d.heli.position.y, P.z); d.heli.userData.rotor.rotation.y += .9;
  d.railLine.visible = S.rig;
  gizmos();
}
let giz = null;
function gizmos() {
  if (!S.rig) { if (giz) giz.visible = false; return; }
  if (!giz || giz.parent !== car.bones.body) {
    if (giz) giz.parent && giz.parent.remove(giz);
    giz = new THREE.Group(); car.bones.body.add(giz);
    const g = new THREE.BufferGeometry(), a = .3, b = .17, z = .42, pts = [0, 0, 0, -a, b, -z, 0, 0, 0, a, b, -z, 0, 0, 0, a, -b, -z, 0, 0, 0, -a, -b, -z, -a, b, -z, a, b, -z, a, b, -z, a, -b, -z, a, -b, -z, -a, -b, -z, -a, -b, -z, -a, b, -z, -.1, b + .03, -z, .1, b + .03, -z, .1, b + .03, -z, 0, b + .13, -z, 0, b + .13, -z, -.1, b + .03, -z];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    for (const r of rigs.list) if (r.kind === 'mount') { const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })); l.renderOrder = 9; l.userData.id = r.id; l.layers.set(1); giz.add(l); }
  }
  giz.visible = true;
  for (const l of giz.children) { const r = rigs.by[l.userData.id]; r.local(l.position, l.quaternion); l.position.y -= car.K.bodyY; l.material.color.setHex(S.sel === r.id ? 0x34d058 : 0xffffff); }
}

/* ------------------------------------------------------------------ HUD */
const map = $('#map'), mctx = map.getContext('2d'); let mapBase = null, mapX = null;
function buildMap() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.X[i]); x1 = Math.max(x1, T.X[i]); z0 = Math.min(z0, T.Z[i]); z1 = Math.max(z1, T.Z[i]); }
  const pad = 16, k = Math.min((map.width - 2 * pad) / (x1 - x0), (map.height - 2 * pad) / (z1 - z0)), ox = (map.width - (x1 - x0) * k) / 2, oz = (map.height - (z1 - z0) * k) / 2;
  mapX = (x, z) => [ox + (x - x0) * k, oz + (z - z0) * k];
  mapBase = document.createElement('canvas'); mapBase.width = map.width; mapBase.height = map.height; const g = mapBase.getContext('2d');
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.beginPath();
  for (let i = 0; i <= T.n; i += 3) { const [x, y] = mapX(T.X[i % T.n], T.Z[i % T.n]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.5)'; for (const c of T.tv) { const [x, y] = mapX(c.base.x, c.base.z); g.fillRect(x - 2, y - 2, 4, 4); }
  const [jx, jy] = mapX(T.X[JUMP_S], T.Z[JUMP_S]); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(jx, jy, 4, 0, 7); g.fill();
}
let hudLast = {};
function setText(id, t) { if (hudLast[id] !== t) { hudLast[id] = t; $('#' + id).textContent = t; } }
function hud(dt) {
  if (flashT > 0) { flashT -= dt || .016; if (flashT <= 0) flashEl.classList.remove('on'); }
  const r = pgm.id === 'director' ? pgm.sub : pgm, n = rigs.list.indexOf(pgm) + 1;
  setText('camNo', String(n).padStart(2, '0'));
  setText('camName', pgm.id === 'director' ? 'Director · ' + (r ? r.name : '') : pgm.name + (pgm.id === 'tv' && pgm.label ? ' · ' + pgm.label : ''));
  const lb = rigs.by.left; let hint = (r || pgm).hint;
  if ((r || pgm).id === 'left') hint = lb.state === 'dropped' ? 'Left behind: holding position, zooming after the car' : lb.state === 'recover' ? 'Catching up' : 'Following: waiting for a jump or a spin';
  setText('camHint', GROUP_LABEL[pgm.group] + ' · ' + hint);
  const kmh = sim.v * 3.6; setText('spd', String(Math.round(kmh)));
  setText('lap', 'Lap ' + (sim.lap + 1) + ' · ' + fmtT(sim.lapT) + (S.paused ? ' · paused' : slowK < .9 ? ' · slow motion' : ''));
  const inside = id => rigs.by[id] && (rigs.by[id].interior || (id === 'director' && pgm.sub && pgm.sub.interior));
  if (inside(S.cam) || (S.pipOn && inside(S.pip)) || (S.grid && gridCells().some(inside))) { const g = [0, 62, 104, 142, 176, 206, 400], gi = g.findIndex(x => kmh < x); const gear = Math.max(1, gi), lo = g[gear - 1], hi2 = g[gear]; drawDash(car, kmh, gear, cl((kmh - lo) / (hi2 - lo) * .75 + .22, 0, 1)); }
  if (!mapBase) buildMap();
  mctx.clearRect(0, 0, map.width, map.height); mctx.drawImage(mapBase, 0, 0);
  const vp = pgm.id === 'director' ? pgm.sub || pgm : pgm;
  if (vp.kind === 'world' || vp.kind === 'chase' || vp.kind === 'orbit') {
    const [cx, cy] = mapX(shown.pos.x, shown.pos.z); _t.set(0, 0, -1).applyQuaternion(shown.quat); const a = Math.atan2(_t.z, _t.x);
    mctx.fillStyle = 'rgba(52,208,88,.35)'; mctx.beginPath(); mctx.moveTo(cx, cy); mctx.arc(cx, cy, 26, a - shown.fov * D2R * .6, a + shown.fov * D2R * .6); mctx.closePath(); mctx.fill();
    mctx.fillStyle = '#34d058'; mctx.beginPath(); mctx.arc(cx, cy, 4, 0, 7); mctx.fill();
  }
  if (S.rig) { mctx.strokeStyle = 'rgba(255,210,63,.7)'; mctx.lineWidth = 1.5; mctx.setLineDash([4, 3]); mctx.beginPath(); for (let s = 0; s <= T.L; s += 12) { T.rail(s, _t); const [x, y] = mapX(_t.x, _t.z); s ? mctx.lineTo(x, y) : mctx.moveTo(x, y); } mctx.stroke(); mctx.setLineDash([]); }
  const [px, py] = mapX(sim.pos.x, sim.pos.z); mctx.fillStyle = '#ff3b30'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(px, py, 6, 0, 7); mctx.fill(); mctx.stroke();
  // grid labels, PiP frame and mount tags
  const gl = $('#gridLabels'); $('#cam').hidden = $('#info').hidden = !!S.grid;
  if (S.grid) {
    const cells = gridCells(), Wd = stage.clientWidth, Hd = stage.clientHeight, cols = S.grid === 2 ? 2 : 3, rows = Math.ceil(cells.length / cols), cw = Wd / cols, ch = Hd / rows, key = cells.join() + Wd + 'x' + Hd;
    if (gl.dataset.key !== key) {
      gl.dataset.key = key; gl.innerHTML = '';
      cells.forEach((id, k) => { const d = document.createElement('div'); d.style.cssText = `left:${(k % cols) * cw}px;top:${Math.floor(k / cols) * ch}px;width:${cw}px;height:${ch}px`; d.className = id === S.cam ? 'pgm' : ''; const s = document.createElement('span'); s.textContent = String(rigs.list.indexOf(rigs.by[id]) + 1).padStart(2, '0') + ' ' + rigs.by[id].name; d.appendChild(s); d.onclick = () => { S.grid = 0; syncTools(); resize(); setCam(id, true); }; gl.appendChild(d); });
    }
  } else if (gl.dataset.key) { gl.dataset.key = ''; gl.innerHTML = ''; }
  const pb = $('#pipBox');
  if (S.pipOn && !S.grid) { const p = pipRect(); pb.style.cssText = `display:block;left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px`; setText('pipName', 'PVW · ' + (rigs.by[S.pip] ? rigs.by[S.pip].name : '')); }
  else pb.style.display = 'none';
  tags();
}
const tagsEl = $('#tags');
function tags() {
  if (!S.rig || S.grid) { if (tagsEl.childElementCount) tagsEl.innerHTML = ''; return; }
  if (tagsEl.childElementCount !== giz.children.length) { tagsEl.innerHTML = ''; for (const l of giz.children) { const b = document.createElement('b'); b.textContent = rigs.by[l.userData.id].name; b.onclick = () => selectMount(l.userData.id); tagsEl.appendChild(b); } }
  camera.position.copy(shown.pos); camera.quaternion.copy(shown.quat); camera.fov = shown.fov; camera.aspect = stage.clientWidth / stage.clientHeight; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  giz.children.forEach((l, k) => { const el = tagsEl.children[k]; l.getWorldPosition(_t).project(camera); const vis = _t.z < 1 && Math.abs(_t.x) < 1.1 && Math.abs(_t.y) < 1.1; el.style.display = vis ? '' : 'none'; if (vis) { el.style.left = ((_t.x + 1) / 2 * stage.clientWidth) + 'px'; el.style.top = ((1 - _t.y) / 2 * stage.clientHeight) + 'px'; } el.className = S.sel === l.userData.id ? 'sel' : ''; });
}
function selectMount(id) { S.sel = id; S.pip = id; S.pipOn = true; syncTools(); renderChips(); renderTune(); persist(); }

/* ------------------------------------------------------------------ UI */
function buildUI() {
  renderTabs(); renderChips(); syncTools();
  $('#sCar').innerHTML = CARS.map(c => `<option value="${c.id}">${c.name}</option>`).join(''); $('#sCar').value = S.car;
  $('#sPip').innerHTML = rigs.list.filter(r => r.id !== 'director').map(r => `<option value="${r.id}">${r.name}</option>`).join(''); $('#sPip').value = S.pip;
  const slider = (id, out, get, set, fmt) => { const i = $(id), o = $(out); i.value = get(); o.textContent = fmt(+i.value); i.oninput = () => { set(+i.value); o.textContent = fmt(+i.value); persist(); }; };
  slider('#rBlend', '#oBlend', () => S.blend, v => S.blend = v, v => v.toFixed(1) + ' s');
  slider('#rSpeed', '#oSpeed', () => S.speed, v => S.speed = v, v => v.toFixed(2) + '×');
  slider('#rShake', '#oShake', () => S.shake, v => S.shake = v, v => v.toFixed(2) + '×');
  $('#segCut').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.cut = b.dataset.cut; syncTools(); persist(); };
  $('#sPip').onchange = e => { S.pip = e.target.value; S.pipOn = true; syncTools(); renderChips(); persist(); };
  $('#sCar').onchange = e => switchCar(e.target.value);
  $('#bHit').onclick = () => C.trauma.hit(); $('#bRecoil').onclick = () => C.trauma.recoil();
  $('#bAim').onclick = () => { C.aiming = !C.aiming; $('#bAim').setAttribute('aria-pressed', String(C.aiming)); };
  $('#bFx').onclick = () => { S.fx = !S.fx; $('#bFx').setAttribute('aria-pressed', String(S.fx)); persist(); }; $('#bFx').setAttribute('aria-pressed', String(S.fx));
  const syncWater = () => document.querySelectorAll('#segWater button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.w === S.water)));
  document.querySelectorAll('#segWater button').forEach(b => b.onclick = () => { S.water = +b.dataset.w; built.falls.setStyle(S.water); syncWater(); persist(); }); syncWater();
  $('#bSkipFalls').onclick = () => { teleport(T.fallsCam ? T.fallsCam.s - 160 : 200); if (S.cam !== 'fallsTV' && S.cam !== 'flyby') setCam('fallsTV'); flash('The waterfalls', 1.4); };
  $('#bPlay').onclick = () => { S.paused = !S.paused; syncTools(); };
  $('#bSlow').onclick = () => { S.slow = !S.slow; syncTools(); };
  $('#bPip').onclick = () => { S.pipOn = !S.pipOn; if (S.pipOn) S.grid = 0; syncTools(); renderChips(); persist(); };
  $('#bGrid').onclick = () => { S.grid = S.grid === 0 ? 2 : S.grid === 2 ? 3 : 0; syncTools(); resize(); persist(); };
  $('#bTune').onclick = () => { S.tune = !S.tune; syncTools(); resize(); };
  $('#bClose').onclick = () => { S.tune = false; syncTools(); resize(); };
  $('#bReset').onclick = () => { const r = tuneTarget(); r.resetParams(); if (r.reset) r.reset(C); renderTune(); persist(); };
  $('#bRig').onclick = () => { S.rig = !S.rig; if (S.rig) { if (pgm.kind === 'mount' || pgm.id === 'director') setCam('orbit'); selectMount(S.sel || 'mirror'); } else { S.sel = null; renderTune(); } syncTools(); };
  $('#bSpin').onclick = () => { sim.triggerSpin(); flash('Spin out at the next corner', 1.6); };
  $('#bDrop').onclick = () => { rigs.by.left.drop('manual'); if (pgm.id !== 'left') setCam('left'); flash('Camera dropped', 1.4); };
  $('#bJumpSlo').onclick = () => { S.jumpSlo = !S.jumpSlo; syncTools(); persist(); };
  $('#bKit').onclick = () => { S.kit = !S.kit; syncTools(); persist(); };
  $('#bToJump').onclick = () => teleport(JUMP_S - 300);
  $('#bCopy').onclick = async () => { const txt = JSON.stringify({ car: car.def.id, cameras: rigVals() }, null, 1); try { await navigator.clipboard.writeText(txt); flash('Camera settings copied', 1.6); } catch (e) { const t = $('#tPaste'); t.hidden = false; t.value = txt; t.select(); flash('Select and copy the text below', 2); } };
  $('#bPaste').onclick = () => { const t = $('#tPaste'); t.hidden = !t.hidden; $('#bApply').hidden = t.hidden; if (!t.hidden) { t.value = ''; t.focus(); } };
  $('#bApply').onclick = () => { try { const o = JSON.parse($('#tPaste').value); restoreRigs(o.cameras || o); renderTune(); persist(); flash('Settings applied', 1.4); } catch (e) { flash('That is not camera settings JSON', 2); } };
  $('#bAll').onclick = () => { for (const r of rigs.list) { r.resetParams(); r.reset && r.reset(C); } renderTune(); persist(); flash('All cameras reset', 1.4); };
  $('#pipBox').onclick = () => { const a = S.cam; setCam(S.pip); S.pip = a; $('#sPip').value = a; renderChips(); persist(); };
  addEventListener('keydown', key);
  // orbit input
  const pts = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointerup', e => { pts.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    const o = orbitRig(); if (!o) return;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) o.input(0, 0, -(d - pinch) * .006); pinch = d; }
    else o.input(dx, dy, 0);
  });
  canvas.addEventListener('wheel', e => { const o = orbitRig(); if (!o) return; e.preventDefault(); o.input(0, 0, e.deltaY * .0012); }, { passive: false });
  new ResizeObserver(resize).observe(stage);
}
const orbitRig = () => (pgm && (pgm.kind === 'orbit' || pgm.kind === 'game') ? pgm : null);   // orbit and the game cameras' free look take the drag
function key(e) {
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  const L = rigs.list, i = L.indexOf(pgm);
  if (e.key === 'ArrowRight') setCam(L[(i + 1) % L.length].id);
  else if (e.key === 'ArrowLeft') setCam(L[(i - 1 + L.length) % L.length].id);
  else if (e.key === ' ') { S.paused = !S.paused; syncTools(); }
  else if (e.key === 's' || e.key === 'S') $('#bSlow').click();
  else if (e.key === 'p' || e.key === 'P') $('#bPip').click();
  else if (e.key === 'g' || e.key === 'G') $('#bGrid').click();
  else if (e.key === 't' || e.key === 'T') $('#bTune').click();
  else if (e.key === 'x' || e.key === 'X') $('#bSpin').click();
  else if (e.key === 'd' || e.key === 'D') $('#bDrop').click();
  else if (e.key === 'j' || e.key === 'J') $('#bToJump').click();
  else if (e.key === 'h' || e.key === 'H') $('#bHit').click();
  else if (e.key === 'r' || e.key === 'R') $('#bRecoil').click();
  else if (e.key === 'a' || e.key === 'A') $('#bAim').click();
  else if (e.key === 'f' || e.key === 'F') $('#bFx').click();
  else if (/^[1-9]$/.test(e.key)) { const g = L.filter(r => r.group === S.group)[+e.key - 1]; if (g) setCam(g.id); }
  else return;
  e.preventDefault();
}
function renderTabs() {
  const g = $('#groups'); g.innerHTML = '';
  for (const name of GROUPS) { const b = document.createElement('button'); b.className = 'tab'; b.role = 'tab'; b.textContent = GROUP_LABEL[name]; b.setAttribute('aria-selected', String(S.group === name)); b.onclick = () => { S.group = name; renderTabs(); renderChips(); persist(); }; g.appendChild(b); }
}
function renderChips() {
  const host = $('#chips'); host.innerHTML = '';
  rigs.list.forEach((r, k) => {
    if (r.group !== S.group) return;
    const b = document.createElement('button'); b.className = 'chip' + (r === pgm ? ' pgm' : '') + (S.pipOn && S.pip === r.id ? ' pvw' : ''); b.setAttribute('aria-pressed', String(r === pgm));
    b.innerHTML = '<span class="n"></span><span class="t"></span>'; b.querySelector('.n').textContent = String(k + 1).padStart(2, '0'); b.querySelector('.t').textContent = r.name; b.title = r.hint;
    b.onclick = () => { if (r === pgm) { S.tune = true; syncTools(); resize(); } else setCam(r.id); };
    host.appendChild(b);
  });
  const a = host.querySelector('.pgm'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function syncTools() {
  const set = (id, on) => $(id).setAttribute('aria-pressed', String(!!on));
  set('#bSlow', S.slow); set('#bPip', S.pipOn && !S.grid); set('#bGrid', S.grid); set('#bTune', S.tune); set('#bRig', S.rig); set('#bJumpSlo', S.jumpSlo); set('#bKit', S.kit);
  $('#bGrid').title = S.grid === 2 ? 'Multi-view: 2×2 (G for 3×3)' : S.grid === 3 ? 'Multi-view: 3×3 (G to close)' : 'Multi-view wall (G)';
  $('#bPlay').innerHTML = S.paused ? '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'; $('#bPlay').setAttribute('aria-label', S.paused ? 'Play' : 'Pause');
  $('#panel').classList.toggle('open', S.tune);
  for (const b of $('#segCut').children) b.setAttribute('aria-pressed', String(b.dataset.cut === S.cut));
}
const tuneTarget = () => (S.rig && S.sel && rigs.by[S.sel]) || (pgm.id === 'director' ? pgm : pgm);
function renderTune() {
  const r = tuneTarget(), host = $('#pParams');
  $('#pTitle').textContent = 'Tune · ' + r.name; $('#pCamH').textContent = (S.rig && S.sel ? 'Selected mount · ' : 'Live camera · ') + GROUP_LABEL[r.group]; $('#pCamHint').textContent = r.hint;
  host.innerHTML = '';
  for (const p of r.params) {
    const row = document.createElement('label'), id = 'p_' + r.id + '_' + p.k; row.className = 'sl'; row.htmlFor = id;
    row.innerHTML = `<span></span><output></output><input type="range" id="${id}" min="${p.min}" max="${p.max}" step="${p.step}">`;
    row.querySelector('span').textContent = p.label; const inp = row.querySelector('input'), out = row.querySelector('output');
    const fmt = v => (p.step >= 1 ? v.toFixed(0) : p.step >= .1 ? v.toFixed(1) : v.toFixed(2)) + (p.unit ? ' ' + p.unit : '');
    inp.value = r.v[p.k]; out.textContent = fmt(r.v[p.k]);
    inp.oninput = () => { r.v[p.k] = +inp.value; out.textContent = fmt(+inp.value); persist(); };
    host.appendChild(row);
  }
}
function teleport(s) {
  sim.reset(((s % T.L) + T.L) % T.L); sim.attach(car); step(0); for (const r of rigs.list) r.reset && r.reset(C); blendT = 9;
}
async function switchCar(id) {
  if (id === car.def.id) return; const def = CARS.find(c => c.id === id); if (!def) return;
  flash('Loading ' + def.name + '…', 30);
  try {
    saved.rv = rigVals(); persist(); const next = await loadCar(def, (f, m) => setText('camHint', m));
    scene.remove(car.group); car.dispose(); car = next; scene.add(car.group); car.setEnv(cubeRT.texture); sim.attach(car); C.car = car; giz = null;
    remount(rigs, car.K); remountGame(rigs, car.K); restoreRigs(saved.rv); S.car = id; persist(); renderTune(); flash(def.name, 1.4);
  } catch (e) { console.error(e); flash('Could not load ' + def.name, 3); $('#sCar').value = car.def.id; }
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(S.grid === 3 ? Math.min(PR, 1.25) : PR); renderer.setSize(w, h, false);
}
}
