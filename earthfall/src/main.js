// Earthfall: take off, fly to space, come back, and (in destroy mode) blow the planet up.
import { noiseInfo } from './noise.js';
import { squashInfo, _test as squashTest } from './squash.js';
import * as THREE from 'three';
import { R, SUN_R, MOBILE, V3, eye, sunDir, sunPos, state, clamp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from './world.js';
import { EARTH, WORLDS, placeSun } from './worlds.js';
import * as Shadow from './shadow.js';
import { Weather } from './weather.js';
import * as Sun from './sun.js';
import { Post } from './post.js';
import { Ship, scene as front } from './ship.js';
import { makeDestroy } from './destroy.js';
import { Tiles } from './tiles.js';
import { Jump } from './jump.js';
import * as Nav from './nav.js';
import * as Trails from './trails.js';
import * as Skyfall from './skyfall.js';
import * as Wash from './wash.js';
import { Sound, makeSound } from './sound.js';

for (const w of WORLDS) w.end = makeDestroy(w); // weapons, damage and the end of each world
let aim = EARTH; // the world that strike view looks at
const here = () => (state.mode === 'flight' ? Ship.at : aim), other = w => WORLDS[(WORLDS.indexOf(w) + 1) % WORLDS.length];

const $ = id => document.getElementById(id);
const MANUAL = !!window.__efManual; // tests step the clock themselves
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass does its own tone mapping
const camera = new THREE.PerspectiveCamera(58, 1, 0.0008, 6e8);
const world = new THREE.Scene();

// stars and the Milky Way, drawn behind everything
const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uK: { value: 1 } },
  vertexShader: LOG_PARS_V + `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `varying vec3 vD; uniform float uK;
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 stars(vec3 d, float s, float thr){ vec3 p=d*s, i=floor(p), f=fract(p)-0.5; float r=h3(i); vec3 o=(vec3(h3(i+1.3),h3(i+2.7),h3(i+4.1))-0.5)*0.6; float dd=length(f-o);
  float b=smoothstep(thr,1.0,r); return mix(vec3(0.7,0.8,1.0),vec3(1.0,0.85,0.7),h3(i+9.0))*b*smoothstep(0.09,0.0,dd)*(0.4+2.6*h3(i+5.0)); }
void main(){ ` + LOG_F + ` vec3 d=normalize(vD); vec3 c=stars(d,90.0,0.80)+stars(d,170.0,0.72)*0.6+stars(d,40.0,0.93)*2.0;
  float band=exp(-pow(dot(d,normalize(vec3(0.35,0.2,0.9)))*3.2,2.0)); float neb=n3(d*3.0)*0.6+n3(d*7.0)*0.4;
  c+=vec3(0.10,0.11,0.16)*band*neb*neb*1.6 + stars(d,260.0,0.55)*band*0.7; gl_FragColor=vec4(c*uK,1.0); }` }));
sky.renderOrder = -10; sky.frustumCulled = false;
world.add(sky, Sun.group, Trails.mesh, Skyfall.group, Wash.mesh); for (const w of WORLDS) world.add(w.ground.group, w.end.group);

const fx = { sunAngR: 0.04, rays: 1, flare: 1, heat: 0, exposure: 1 };
let scale = 1, fov = 58;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, MOBILE ? 1.25 : 1.5) * scale, w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = fov = w < h ? 72 : 58; camera.updateProjectionMatrix();
  Post.resize(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
}
addEventListener('resize', resize);

/* ---------- controls ---------- */
const keys = {};
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; if (e.key === 'l') auto('launch'); if (e.key === 'r') auto('return'); if (e.key === 'm') setMode(state.mode === 'flight' ? 'strike' : 'flight'); if (e.key === 'f' && state.mode === 'flight') fireFromShip(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
const touchStick = { x: 0, y: 0 };
function bindStick() {
  const el = $('stick'), knob = el.firstElementChild; let id = null;
  const move = e => { const r = el.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touchStick.x = x; touchStick.y = -y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); Ship.auto = null; syncAuto(); move(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId !== id) return; id = null; touchStick.x = touchStick.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  const th = $('thr'), set = e => { const r = th.getBoundingClientRect(); Ship.throttle = clamp(1 - (e.clientY - r.top - 8) / (r.height - 16), 0, 1); Ship.auto = null; syncAuto(); };
  th.addEventListener('pointerdown', e => { th.setPointerCapture(e.pointerId); set(e); }); th.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') set(e); });
  const b = $('boost'); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); Ship.boost = true; b.classList.add('on'); });
  const off = () => { Ship.boost = false; b.classList.remove('on'); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
}
/** the panel's two ways of getting to a world: fly there on the autopilot, or jump. From low down it climbs clear of the air first */
const clear = w => (w.air ? 130 : 25);
function go(kind, w) { if (state.mode !== 'flight' || Jump.on) return; if (kind === 'fly') { Jump.wait = null; if (Ship.auto !== w.name) auto(w.name); return; }
  if (Ship.landed || Ship.alt < clear(Ship.at)) { Jump.wait = w; if (Ship.auto !== 'launch') auto('launch'); tip('Climbing clear of ' + Ship.at.the + ', then jumping to ' + w.the + '.'); } else Jump.start(w); }
function auto(kind) { if (state.mode !== 'flight' || Jump.on) return; if (kind !== 'launch') Jump.wait = null; Ship.auto = Ship.auto === kind ? null : kind; if (Ship.auto) Ship.landed = false; syncAuto(); }
function syncAuto() { $('bWorld').classList.toggle('on', state.mode === 'flight' && !!(Ship.goal() || Jump.wait || Jump.on)); $('hud').classList.toggle('jumping', Jump.on); $('bLaunch').classList.toggle('on', Ship.auto === 'launch'); $('bReturn').classList.toggle('on', Ship.auto === 'return' || Ship.auto === 'land'); }
function readInput(dt) {
  const k = keys, x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), y = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
  if (x || y || k.shift || k.control) { Ship.auto = Ship.auto && !(x || y) ? Ship.auto : null; }
  Ship.stick.x = clamp(touchStick.x + x, -1, 1); Ship.stick.y = clamp(touchStick.y + y, -1, 1);
  if (k.shift) Ship.throttle = Math.min(1, Ship.throttle + dt * 0.6); if (k.control || k.z) Ship.throttle = Math.max(0, Ship.throttle - dt * 0.8);
  if (!MOBILE) Ship.boost = !!k[' '];
}
// strike view: the same world from orbit. Drag to turn, pinch to zoom, tap or hold the Earth to fire.
let weapon = 'asteroid', pointerDir = null, holding = false; const HOLD = w => ['laser', 'powerful', 'mega', 'cryo', 'arc'].includes(w); // held down and dragged
const ptrs = new Map(); let pinch = 0, moved = 0;
function screenDir(x, y) { const nx = (x / innerWidth) * 2 - 1, ny = 1 - (y / innerHeight) * 2, t = Math.tan((camera.fov * Math.PI) / 360); return new V3(nx * t * camera.aspect, ny * t, -1).normalize().applyQuaternion(camera.quaternion); }
canvas.addEventListener('pointerdown', e => { if (state.mode !== 'strike') return; canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; holding = ptrs.size === 1; pointerDir = aim.end.pick(aim.eye, screenDir(e.clientX, e.clientY)); });
canvas.addEventListener('pointermove', e => { const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) aim.end.orbit.dist *= pinch / d; pinch = d; holding = false; return; }
  moved += Math.abs(dx) + Math.abs(dy);
  if (HOLD(weapon) && pointerDir) { pointerDir = aim.end.pick(aim.eye, screenDir(e.clientX, e.clientY)); return; }
  if (moved > 8) { aim.end.orbit.yaw -= dx * 0.005; aim.end.orbit.pitch += dy * 0.005; holding = false; } });
const pUp = e => { if (!ptrs.delete(e.pointerId)) return; pinch = 0;
  if (state.mode === 'strike' && aim.state.phase === 'gone' && moved < 9) { const h = aim.end.pickPiece(aim.eye, screenDir(e.clientX, e.clientY)); if (h && !HOLD(weapon)) aim.end.shootPiece(h, weapon === 'moon' ? 420 : weapon === 'meteor' ? 90 : 190); }
  else if (state.mode === 'strike' && moved < 9 && pointerDir && !HOLD(weapon)) { aim.end.Weapons[weapon](pointerDir); Sound.whoosh(0.16, 1.6); }
  holding = false; pointerDir = null; };
canvas.addEventListener('pointerup', pUp); canvas.addEventListener('pointercancel', pUp);
canvas.addEventListener('wheel', e => { if (state.mode === 'strike') aim.end.orbit.dist *= Math.exp(e.deltaY * 0.001); }, { passive: true });

/** fire from the ship at the ground it is pointing at (or the ground ahead, if it is pointing at the sky) */
function fireFromShip() {
  const w = Ship.at, s = w.s, D = w.end; if (w.state.phase !== 'alive') return;
  const o = w.toLocal(Ship.pos, new V3()), f = Ship.f, at = D.pick(o, f); // the ground as it is now, so you can fire down into a hole
  const target = at ? at.multiplyScalar(R + w.ground.groundAt(at)) : o.clone().addScaledVector(f, Math.max(20, Ship.alt * 6) / s);
  const from = o.clone().addScaledVector(Ship.u, 0.02 / s).addScaledVector(f, 0.1 / s), far = from.distanceTo(target) * s > 2500;
  if (far) D.Weapons.asteroid(target.normalize(), from, 60 / s); else D.Weapons.asteroid(target.normalize(), from, (1.2 + Math.random() * 0.8) / s, 0.004);
}
function setMode(m) {
  if (Jump.on) return;
  state.mode = m; const fl = m === 'flight';
  for (const id of ['auto', 'stick', 'thr', 'boost', 'read', 'bFire']) $(id).hidden = !fl;
  $('weap').hidden = $('integ').hidden = fl; if (!fl) { const b = $('wrow').querySelector('.on'), w = $('wrow'); w.scrollLeft = b.offsetLeft - w.offsetLeft - (w.clientWidth - b.offsetWidth) / 2; } $('bMode').textContent = fl ? 'Strike view' : 'Flight view';
  if (!fl) { look(Ship.at); } $('dest').hidden = true; names();
  tip(fl ? (MOBILE ? 'Left stick steers. Slide the throttle up to take off, or tap Launch to orbit. Fire drops a rock where you point.' : 'W/S pitch, A/D turn, Shift/Ctrl throttle, Space boost, F fire. L launches to orbit, R returns and lands.') : 'Same world, seen from orbit. Drag to turn, pinch to zoom, tap ' + aim.the + ' to fire. The green dot is your ship.');
}
/** point strike view at a world, from over the ship if the ship is there */
function look(w) { WORLDS.forEach(q => q.end.Weapons.laser(null)); aim = w; if (Ship.at === w) w.end.startOrbitFrom(w.toLocal(Ship.pos, new V3())); else if (!w.seen) { w.end.startOrbitFrom(w.C.lengthSq() ? w.C.clone().negate().applyAxisAngle(new V3(0, 0, 1), -0.5) : EARTH.home); w.end.orbit.dist = R * 3.4; } w.seen = true; names(); }
function names() { const w = here(), o = other(w); $('bWorld').textContent = state.mode === 'flight' ? 'Fly to…' : o.title; $('bWorld').classList.toggle('low', state.mode !== 'flight'); $('integ').firstChild.nodeValue = w.title + ' integrity'; $('bRebuild').textContent = 'Rebuild ' + w.title; }
let tipT = 0; function tip(s) { const t = $('tip'); t.textContent = s; t.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => (t.style.opacity = 0), 9000); }
function fmtAlt(a) { if (a >= 1e6) return (a / 1e6).toFixed(a < 1e7 ? 2 : 1) + 'M km'; return a < 1 ? Math.max(0, Math.round(a * 1000)) + ' m' : a < 100 ? a.toFixed(1) + ' km' : Math.round(a).toLocaleString() + ' km'; }
function fmtSpd(v) { if (v > 30000) return (v / 299792 * 100).toFixed(0) + '% light speed'; return v < 1 ? Math.round(v * 3600).toLocaleString() + ' km/h' : v < 1000 ? v.toFixed(1) + ' km/s' : Math.round(v).toLocaleString() + ' km/s'; }
let hudAcc = 0, shown = null;
function hud(dt) {
  hudAcc += dt; if (hudAcc < 0.1) return; hudAcc = 0; syncAuto(); const w = here(); if (w !== shown) { shown = w; names(); }
  $('integ').firstElementChild.firstElementChild.style.width = w.state.integ * 100 + '%'; $('bRebuild').hidden = w.state.phase === 'alive' && !w.Deform.list.length;
  if (state.mode === 'flight') { $('alt').textContent = Ship.sh && Ship.sh.inside ? '-' + fmtAlt(-Ship.sh.x * Ship.at.s) : fmtAlt(Ship.alt); /* in a shaft: how deep */ $('spd').textContent = fmtSpd(Ship.speed); $('far').textContent = Nav.line(); if (Jump.phase === 'tunnel') $('alt').textContent = '–'; if (Jump.on) $('spd').textContent = Jump.phase === 'charge' ? fmtSpd(Ship.speed) : Jump.phase === 'tunnel' ? 'Hyperspace' : fmtSpd(Ship.speed); $('regime').textContent = Jump.on ? (Jump.phase === 'charge' ? 'Jump drive: charging' : Jump.phase === 'tunnel' ? 'Jumping to ' + Jump.to.the : 'Arriving at ' + Jump.to.the) : Jump.wait ? 'Climbing, then jumping' : Ship.goal() ? 'Autopilot: flying to ' + Ship.goal().the : Ship.auto ? (Ship.auto === 'launch' ? 'Autopilot: climbing to orbit' : Ship.auto === 'land' ? 'Autopilot: landing' : 'Autopilot: returning home') : Ship.regime(); $('thr').lastElementChild.style.height = Ship.throttle * 100 + '%'; }
}

/* ---------- frame ---------- */
function step(dt) {
  state.t += dt; Weather.update(dt); Skyfall.Lamp.begin();
  // one world: the ship keeps flying and rocks keep falling whichever camera is in use
  if (state.mode === 'flight') readInput(dt);
  if (Jump.wait) { if (Ship.auto !== 'launch' && Ship.alt < clear(Ship.at)) Jump.wait = null; else if (Ship.alt >= clear(Ship.at)) { const w = Jump.wait; Ship.auto = null; Jump.start(w); } } // taking the stick calls it off
  if (Jump.on) { Jump.update(dt, w => { Ship.arrive(w); state.shake = 0; }, () => Ship.at.ground.ready()); if (Jump.phase === 'charge') state.shake = Math.max(state.shake, 0.5 * Jump.push); }
  Ship.update(dt);
  if (state.mode === 'flight') { eye.copy(Ship.camPos); camera.quaternion.copy(Ship.camQ); }
  else { const D = aim.end; D.cameraUpdate(camera); camera.updateMatrixWorld(); if (HOLD(weapon) && aim.state.phase === 'gone') { const q = holding && [...ptrs.values()][0]; D.beamPiece(q ? D.pickPiece(aim.eye, screenDir(q.x, q.y)) : null, dt, camera, weapon); }
    else if (HOLD(weapon)) D.Weapons.laser(holding ? pointerDir : null, dt, camera, weapon); else D.Weapons.laser(null); }
  Ship.anchor();
  for (const w of WORLDS) { w.track(); w.end.showShip(Ship.pos, state.mode !== 'flight' && w === aim && Ship.at === w); w.end.update(dt, camera); } // both worlds go on, whichever you are looking at
  if (state.shake > 0.001) camera.quaternion.multiply(_q.setFromEuler(_e.set((Math.random() - 0.5) * 0.012 * state.shake, (Math.random() - 0.5) * 0.012 * state.shake, 0)));
  { const want = fov + (state.mode === 'flight' ? 30 * Jump.push * Jump.push : 0); if (Math.abs(camera.fov - want) > 0.01) { camera.fov = want; camera.updateProjectionMatrix(); } } // the view stretches as the drive pulls
  camera.position.set(0, 0, 0); camera.updateMatrixWorld(true); for (const w of WORLDS) Nav.place(w);
  { const h = here(); for (const w of WORLDS) w.ground.update(w === h ? (Jump.full ? 14 : MOBILE ? 4 : 6) : 0.5); } Tiles.update();
  { const fl = state.mode === 'flight', w = Ship.at, look = _e2.set(0, 0, -1).applyQuaternion(camera.quaternion); Skyfall.update(dt, w, Ship.alt, look, fl && !Jump.on); Skyfall.hits(dt, (k, km, d) => { if (fl && !Jump.on) { state.shake = Math.max(state.shake, 1.1 * k); } const out = !fl, loud = out ? clamp(0.25 + km / 500, 0.25, 0.9) : clamp(k * 1.3, 0.05, 1); if (!Jump.on) Sound.boom(loud, clamp(1.2 + Math.log10(1 + km * 4) * 1.3, 1.2, 5), out ? 0.62 : clamp(Math.log10(1 + d) * 0.38, 0.05, 0.85)); }, !fl);
    Wash.update(dt, Ship, fl ? Ship.burn : 0, Ship.alt, 0.006); Trails.update(innerHeight * 0.5 / Math.tan(camera.fov * Math.PI / 360));
    if (Ship.boom) { Ship.boom = 0; if (fl) { Sound.sonic(); Ship.vapour(); state.shake = Math.max(state.shake, 0.6); w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.5); } } }
  placeSun(); Sun.update(dt, renderer.domElement.height);
  // stars fade in daylight air; the flare and rays follow how much sun reaches the lens
  const sw = here(), alt = Math.max(0, (sw.eye.length() - R) * sw.s), air = sw.air ? Math.exp(-alt / 30) * sw.state.atmoK : 0, day = sstep(-0.1, 0.2, sw.eye.clone().normalize().dot(sunDir));
  sky.material.uniforms.uK.value = 1 - 0.97 * air * day;
  fx.sunAngR = SUN_R / eye.distanceTo(sunPos); fx.heat = state.mode === 'flight' ? Ship.heat * 0.3 : 0;
  const facing = Math.max(0, _up.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(_e2.subVectors(sunPos, eye).normalize()));
  fx.exposure = (1.0 - 0.25 * air * day) / (1 + Math.pow(fx.sunAngR * 11 * facing, 2)); // the eye adapts near the sun
  for (const w of WORLDS) { w.Lava.update(dt, renderer); w.Sea.update(dt, renderer); }
  hud(dt); Nav.draw(camera, dt); hear();
}
/* what there is to hear right now (sound.js) */
let heard = 'alive', heardAt = null;
function hear() { const w = here(), fl = state.mode === 'flight', a = fl && w.air && w.state.phase !== 'gone' ? Math.exp(-Math.max(0, Ship.alt) / (w === EARTH ? 14 : 9)) * (w === EARTH ? 1 : 0.55) : 0, ph = w.state.phase, B = { laser: 1, powerful: 0.8, mega: 0.6, cryo: 1.7, arc: 1.3 };
  if (w !== heardAt) { heardAt = w; heard = ph; } if (ph !== heard) { if (ph === 'gone') for (const [l, s, d, t] of [[1, 5.5, 0.3, 0], [0.7, 4, 0.55, 0.5], [0.6, 5, 0.6, 1.3], [0.45, 5, 0.7, 2.6]]) Sound.boom(l, s, d, t); heard = ph; }
  Sound.update({ fly: fl ? 1 : 0, burn: Ship.burn, landed: Ship.landed, air: fl ? a : 0, wind: a * clamp(Ship.speed / 1.2, 0, 1), heat: fl ? Ship.heat : 0, beam: !fl && holding && pointerDir && HOLD(weapon) ? B[weapon] : null, fire: ph === 'alive' ? clamp(w.Fire.burning * 2, 0, 0.5) * (fl ? 0.4 : 1) : ph === 'cracking' ? 0.6 : 0, crack: ph === 'cracking' ? 0.25 + 0.75 * w.state.crack : 0, jump: Jump.phase, push: Jump.push }); }
Skyfall.events.bang = d => Sound.boom(clamp(26 / d, 0.08, 0.6), 3.4, 0.6, Math.min(6, d / 22));
const _up = new V3(), _e2 = new V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function render() { Post.render(world, front, camera, fx, here()); }
let last = 0, slow = 0, fast = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  step(dt); render();
  // trade resolution for frame rate on slow devices
  if (dt > 0.03) { slow++; fast = 0; } else if (dt < 0.019) { fast++; slow = Math.max(0, slow - 1); }
  if (slow > 40 && scale > 0.55) { scale *= 0.85; slow = 0; resize(); } else if (fast > 400 && scale < 1) { scale = Math.min(1, scale / 0.9); fast = 0; resize(); }
}

/* Shaders for everything that comes later (lava, waves, blasts, the pieces of a broken world) are built in the first seconds of play: on
   the driver's own threads where the browser can, then drawn once at 8 x 8 pixels, one thing a frame, so none of them stalls the picture later. */
async function warmUp() {
  const nap = () => new Promise(f => setTimeout(f, 30)), rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); rt.depthTexture = new THREE.DepthTexture(8, 8); rt.depthTexture.type = THREE.UnsignedIntType; // the same formats as the real picture, or the driver would build it all again
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, camera.far); cam.position.z = 5; cam.updateMatrixWorld();
  for (const w of WORLDS) {
    const sc = new THREE.Scene(), kit = w.end.warmKit(); sc.add(kit, new THREE.DirectionalLight()); await nap();
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const built = renderer.compileAsync(sc, cam); renderer.setRenderTarget(was); try { await built; } catch (e) { /* it will be built when it is first needed, as before */ }
    for (const o of kit.children) o.visible = false; for (const o of [...kit.children]) { o.visible = true; const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(t); o.visible = false; await nap(); }
    kit.children[0].visible = true; Shadow.warm(renderer, sc); w.end.warmDone(); await nap(); w.Lava.warm(renderer); await nap(); w.Sea.warm(renderer); await nap();
  }
  { const sc = new THREE.Scene(); sc.add(new THREE.DirectionalLight()); for (const m of [Trails.mesh, Wash.mesh]) { const q = new THREE.Mesh(m.geometry, m.material); q.frustumCulled = false; sc.add(q); } const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); Post.warm(rt); renderer.setRenderTarget(t); await nap(); }
  await Ship.warm(renderer, cam, rt);
  rt.dispose();
}
async function start() {
  let done = 0; const total = 11, tick = () => { $('bar').firstElementChild.style.width = (++done / total) * 100 + '%'; };
  try {
    const { cloud } = await EARTH.ground.init(tick, renderer); await Promise.all(WORLDS.filter(w => w !== EARTH).map(w => w.ground.init(tick, renderer)));
    Post.init(renderer, cloud); resize();
    await Promise.all([Sun.init(tick), Ship.init(tick)]);
  } catch (err) { $('loadMsg').textContent = 'Could not start: ' + err.message; console.error(err); return; }
  bindStick();
  $('bMode').onclick = () => setMode(state.mode === 'flight' ? 'strike' : 'flight');
  $('bFire').onclick = () => { fireFromShip(); Sound.whoosh(0.22, 1.0); };
  { const b = $('bSound'), show = () => { b.classList.toggle('mute', Sound.muted); b.setAttribute('aria-label', Sound.muted ? 'Sound is off' : 'Sound is on'); b.setAttribute('aria-pressed', String(!Sound.muted)); }; b.onclick = () => { Sound.toggle(); show(); }; show(); }
  $('weap').addEventListener('click', e => { const w = e.target.dataset.w; if (!w) return; weapon = w; for (const b of $('weap').querySelectorAll('[data-w]')) b.classList.toggle('on', b === e.target); });
  $('bRebuild').onclick = () => { const w = here(); w.end.rebuild(); if (Ship.at === w) Ship.reground(); };
  $('bWorld').onclick = () => { if (state.mode === 'flight') { if (Ship.goal() || Jump.wait) { Jump.wait = null; auto(Ship.auto); } else Nav.panel($('dest').hidden, go); } else { look(other(aim)); tip(aim.the[0].toUpperCase() + aim.the.slice(1) + ', on the same engine: real ground, and its own damage. Tap it to fire.'); } };
  $('destClose').onclick = () => Nav.panel(false); Nav.init(THREE.Quaternion);
  $('bLaunch').onclick = () => auto('launch'); $('bReturn').onclick = () => auto('return');
  // live map tiles: only where this page may reach the tile servers
  $('bMenu').onclick = async () => { $('menu').hidden = false; $('menuMsg').textContent = 'Checking the connection to the map servers…'; const ok = await Tiles.probe();
    $('menuMsg').textContent = ok ? 'Stream real terrain as you fly. Satellite and Roads need no key. For 3D cities, paste your own Google Maps key (Map Tiles API on) or your Cesium ion token. Keys stay in this browser.' : 'This page is not allowed to reach outside map servers, so the built-in Earth is used. Open the GitHub Pages copy of Earthfall to stream live maps.';
    for (const id of ['mSat', 'mRoads', 'mGoogle', 'mCesium', 'gkey', 'ckey']) $(id).disabled = !ok; };
  const live = async opt => { $('menuMsg').textContent = 'Starting…'; try { await Tiles.start({ scene: world, camera, renderer, ...opt }); $('credit').textContent = Tiles.credit; $('menu').hidden = true; } catch (err) { $('menuMsg').textContent = 'Could not start live maps: ' + err.message; } };
  $('mSat').onclick = () => live({ layer: 'satellite' }); $('mRoads').onclick = () => live({ layer: 'roads' });
  // keys belong to the player: typed here, kept only in this browser, never part of the game's files
  const KEYS = { gkey: 'earthfall-google-key', ckey: 'earthfall-cesium-token' };
  for (const id in KEYS) { try { $(id).value = localStorage.getItem(KEYS[id]) || ''; } catch (e) { /* no storage: type it each visit */ } }
  const key = id => { const v = $(id).value.trim(); try { v ? localStorage.setItem(KEYS[id], v) : localStorage.removeItem(KEYS[id]); } catch (e) { /* not saved */ } return v; };
  $('mGoogle').onclick = () => { const k = key('gkey'); if (!k) { $('menuMsg').textContent = 'Paste your Google Maps API key first.'; return; } live({ googleKey: k }); };
  $('mCesium').onclick = () => { const k = key('ckey'); if (!k) { $('menuMsg').textContent = 'Paste your Cesium ion access token first.'; return; } live({ cesiumToken: k }); };
  $('mForget').onclick = () => { for (const id in KEYS) { $(id).value = ''; key(id); } $('menuMsg').textContent = 'Saved keys removed from this browser.'; };
  $('mOff').onclick = () => { Tiles.stop(world); $('credit').textContent = ''; $('menu').hidden = true; }; $('mClose').onclick = () => ($('menu').hidden = true);
  setMode('flight'); eye.copy(Ship.camPos); WORLDS.forEach(w => { w.track(); w.ground.settle(); });
  $('hud').hidden = false; $('load').style.opacity = 0; setTimeout(() => ($('load').hidden = true), 900);
  const Destroy = EARTH.end, Earth = EARTH.ground, Deform = EARTH.Deform;
  window.__ef = { noiseInfo, squashInfo, squashTest, Post, renderer, V3, THREE, eye, camera, WORLDS, look, here, face(target) { Ship.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(Ship.pos, target, Ship.pos.clone().sub(Ship.at.C).normalize())); Ship.snapCamera(); },
    place(lat, lon, alt, w = EARTH) { const d = new V3(Math.cos(lat * Math.PI / 180) * Math.cos(lon * Math.PI / 180), Math.cos(lat * Math.PI / 180) * Math.sin(lon * Math.PI / 180), Math.sin(lat * Math.PI / 180)); Ship.pos.copy(d).multiplyScalar(w.R + w.groundAt(d) + alt).add(w.C); Ship.at = w; Ship.landed = false; Ship.speed = 0; Ship.snapCamera(); },
    step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }, render, settle: () => WORLDS.forEach(w => { w.track(); w.ground.settle(); }), Ship, state, Destroy, Earth, Post, fx, setMode, auto, go, Jump, Nav, Skyfall, Trails, Sound, makeSound, sunPos, fire: (w, d) => here().end.Weapons[w](d || here().eye.clone().normalize()), fireFromShip, Deform,
    info: () => ({ alt: Ship.alt, spd: Ship.speed, regime: Ship.regime(), auto: Ship.auto, landed: Ship.landed, patches: here().ground.stats.patches, building: here().ground.stats.building, phase: here().state.phase, integ: here().state.integ, vis: Post.vis }) };
  window.__ef.warm = new Promise(f => setTimeout(() => warmUp().catch(e => console.warn('warm-up', e)).then(f), 600));
  if (!MANUAL) requestAnimationFrame(frame);
}
start();
