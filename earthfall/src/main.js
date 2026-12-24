// Earthfall: take off, fly to space, come back, and (in destroy mode) blow the planet up.
import { noiseInfo } from './noise.js';
import { squashInfo, _test as squashTest } from './squash.js';
import * as THREE from 'three';
import { FLAT, LATE, R, MOBILE, V3, eye, sunDir, sunPos, state, clamp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from './world.js';
import { EARTH, MOON, COMET, SUN, NEBULA, CERES, PULSAR, EXO, EXOG, Sys, hereabouts, setWorlds, WORLDS, placeSun, sunView, up as made, setup as setupWorlds } from './worlds.js';
import * as Orbs from './orbs.js';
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
import * as Ice from './ringrocks.js';
import * as Belt from './belt.js';
import * as Storms from './storms.js';
import * as Comet from './comet.js';
import * as Terra from './terra.js';
import * as Star from './star.js';
import * as Mach from './mach.js';
import * as Feel from './feel.js';
import { Storm, cloud as stormCloud } from './skyglow.js';
import { Zoom, Veil, hand as handOf, toMap, fromMap, bind as bindZoom, MIN as NEAREST } from './zoom.js';
import * as Shed from './shed.js';
import * as Swift from './swift.js';
import * as Glare from './glare.js';
import * as Neb from './nebula.js';
import * as Pulsar from './pulsar.js';
import { Light } from './light.js';
import { Clock, step as turnClock, nextEclipse, nextSun, runTo, hour, share, date, nowT } from './clock.js';
import { Scope } from './scope.js';
import * as Stars from './stars.js';
import * as Exo from './exo.js';
import * as Galaxy from './galaxy.js';
import * as Wx from './spaceweather.js';
import { MOONWARD } from './terrain.js';

let aim = EARTH; // the world that strike view looks at
const here = () => (state.mode === 'flight' ? Ship.at : aim);

const $ = id => document.getElementById(id);
const MANUAL = !!window.__efManual; // tests step the clock themselves
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass does its own tone mapping
const camera = new THREE.PerspectiveCamera(58, 1, 0.0008, 6e8); FLAT.flatFC.value = 2 / Math.log2(6e8 + 1);
const world = new THREE.Scene();

// stars and the Milky Way, drawn behind everything
const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { ...Swift.U, uDeep: { value: 0 }, uZ: { value: 1 }, uK: { value: 1 }, uT: { value: 0 }, uTw: { value: 0 }, tMw: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) } },
  vertexShader: LOG_PARS_V + `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + Swift.REL_GLSL + `varying vec3 vD; uniform float uK, uT, uTw, uZ, uDeep; uniform sampler2D tMw; float gSh=1.0;
float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
// one star at most in a cell: most are faint, a few are bright; hot blue ones and cool orange ones. Near the ground they twinkle
vec3 stars(vec3 d, float s, float thr, float big){ vec3 p=d*s, i=floor(p), f=fract(p)-0.5; float r=h3(i); if(r<thr) return vec3(0.0); vec3 o=(vec3(h3(i+17.3),h3(i+42.7),h3(i+91.1))-0.5)*0.62; float dd=length(f-o)/s*900.0*uZ/gSh, m=pow(h3(i+5.7),7.0), t=h3(i+63.9);
  vec3 c=t<0.5 ? mix(vec3(0.62,0.74,1.0),vec3(1.0),t*2.0) : mix(vec3(1.0),vec3(1.0,0.66,0.38),(t-0.5)*2.0); float tw=1.0-uTw*0.55*(0.5+0.5*sin(uT*(5.0+9.0*t)+t*60.0)); return c*(0.16+5.0*m*big)*tw*(exp(-dd*dd*1.4)+0.05*m*big*exp(-dd*0.9)); }
void main(){ ` + LOG_F + ` vec3 d=normalize(vD); if(uRel.w>0.0){ gSh=relShift(d); d=relBend(d,-uRel.w); } const mat3 T=mat3(-0.0548756,0.4941094,-0.8676661, -0.8734371,-0.4448296,-0.1980764, -0.4838350,0.7469822,0.4559838); vec3 g=T*d;                // where the galaxy truly lies: its middle in Sagittarius
  vec3 mw=textureLod(tMw,vec2(0.5-atan(g.y,g.x)/6.2831853,0.5-asin(clamp(g.z,-1.0,1.0))/3.14159265),0.0).rgb; mw=mix(mw,vec3(0.87,0.80,0.85)*(0.96+0.16*exp(-(g.y*g.y*30.0+g.z*g.z*90.0))),smoothstep(0.72,0.92,mw.g)*step(0.0,g.x)); /* the picture is burnt out round the middle: shape it into a glow */ float band=exp(-g.z*g.z*14.0);
  vec3 c=stars(d,46.0,0.95,0.45)*0.7+stars(d,95.0,0.90,0.4)*0.7+stars(d,210.0,1.0-0.03-0.22*band,0.3)*0.55; c+=pow(mw,vec3(1.5))*vec3(0.62,0.58,0.58)*0.26+vec3(0.013,0.012,0.017)*band; if(uDeep>0.01){ /* the eye has opened: fainter stars come out, and the galaxy shows its structure */ vec3 m2=pow(mw,vec3(2.1)); c+=uDeep*(stars(d,150.0,0.80,0.10)*0.55+stars(d,300.0,1.0-0.10-0.34*band,0.12)*0.62+m2*vec3(0.80,0.66,0.62)*0.42); c*=1.0+0.25*uDeep; } if(uRel.w>0.0) c*=relTint(gSh); gl_FragColor=vec4(c*uK,1.0); }` }));
sky.renderOrder = -10; sky.frustumCulled = false; const named = Stars.sky(); sky.add(named);
Storm.tip = () => tip('A storm has left the sun. Watch the poles of the Earth when it arrives.'); Storm.erupt = d => Sun.erupt(SUN.inw ? SUN.inw(d.clone()) : d, 1.5);
world.add(stormCloud, sky, Sun.group, Trails.mesh, Skyfall.group, Wash.mesh, Orbs.group, Ice.group, Belt.group, Belt.grain, Storms.group, Comet.group, SUN.end.group, Star.Front.group, Neb.group, Pulsar.group, Wx.group); front.add(Wx.hull);

const fx = { sunAngR: 0.04, rays: 1, flare: 1, heat: 0, exposure: 1 };
let scale = 1, fov = 58;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, MOBILE ? 1.25 : 1.5) * scale, w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = fov = w < h ? 72 : 58; camera.updateProjectionMatrix();
  Post.resize(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
}
addEventListener('resize', () => { if (MANUAL) resize(); else resized = true; }); // the browser's bars coming and going, or the phone turned: at the next frame

/* ---------- controls ---------- */
const keys = {};
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; if (e.key === 'l') auto('launch'); if (e.key === 'r') auto('return'); if (e.key === 'm') setMode(state.mode === 'flight' ? 'strike' : 'flight'); if (e.key === 'f' && state.mode === 'flight') fireFromShip(); if (e.key === 'c' && state.mode === 'flight') $('bView').click(); });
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
/** the comet, sent into a world: make that world first, then let go */
async function steer(w) { if (!w.awake) { tip('Setting course for ' + w.the + '…'); try { await w.raise(); } catch (e) { tip('Could not load ' + w.the + '. Check the connection and try again.'); return; } } if (state.mode !== 'flight' || Jump.on) return; Jump.wait = null; if (Comet.steer(w, Ship)) { syncAuto(); tip('The comet is on course for ' + w.the + '. You let go just before it hits.'); } else tip('There is nothing left of ' + w.the + ' to hit.'); }
Star.events.fall = p => Sound.boom(0.35 + 0.45 * p, 3.5, 0.5, 0.1); Star.events.burst = () => { for (const [l, q, d, t] of [[1, 7, 0.2, 0], [0.8, 6, 0.45, 0.7], [0.6, 7, 0.6, 1.8]]) Sound.boom(l, q, d, t); const w = here(); w.Waves.pulse(w.toLocal(_up.copy(sunPos), _e2).clone(), 1.3); };
Star.pair.events.touch = () => { Sound.boom(0.9, 5, 0.4, 0); Sound.boom(0.6, 6, 0.6, 0.6); };
Star.events.fed = k => tip('It grows: ' + (k * 100).toFixed(k < 0.1 ? 1 : 0) + '% bigger than it was.');
Star.Front.events.reach = w => tip('The blast has reached ' + w.the + '. It is losing its air.');
Neb.Live.events.bang = (p, r) => { NEBULA.Waves.pulse(p.clone().multiplyScalar(R), 1.15); state.shake = Math.max(state.shake, 0.6); Sound.boom(0.7, 6, 0.55, 0.15); };
Star.events.eat = w => tip(w.title + ' is gone.');
Comet.events.hit = (w, dir) => { if (w.star) { Sun.erupt(dir, 1.6); state.shake = 1; Sound.boom(0.9, 4, 0.6, 1); } };
Nav.more.line = () => (Comet.steering() ? Comet.steering().title + ' ' + Nav.fmtKm(Nav.far(Comet.steering())) : Comet.riding(Ship) ? Comet.line() : '');
/** an asteroid sent at a world: push it off, jump after it, and be there when it lands */
let thrown = null; async function hurl(w) { const on = Ship.rock, r = on || Belt.pick(Ship.pos, Ship.f, 8, 40); if (!r || state.mode !== 'flight' || Jump.on || thrown) { tip('No rock near enough. Fly in among the bigger ones.'); return; }
  const km = r.P.S[r.i * 4 + 3] * 2; if (on) { Belt.leave(); Ship.rock = null; Ship.landed = false; Ship.pos.addScaledVector(Ship.u, 0.02); } Ship.auto = null; Ship.throttle = 0; tip('A rock ' + Math.round(km) + ' km across is on its way to ' + w.the + '. Jumping after it.'); thrown = { w, r, km, t: 0, off: on ? 2.6 : 0, up: Ship.u.clone(), went: false };
  try { if (!w.awake) await w.raise(); } catch (e) { thrown = null; tip('Could not load ' + w.the + '. Check the connection and try again.'); } }
function follow(dt) { const T = thrown; if (!T) return; if (T.off > 0) { T.off -= dt; Ship.speed = 0; Ship.pos.addScaledVector(T.up, T.km * 0.62 * dt * Math.sin(Math.PI * clamp(T.off / 2.6, 0, 1)) * 1.4); Ship.turnTo(Belt.placeOf(T.r, _up), dt, 1.6, false); return; } /* get clear of it first */ if (!T.sent) { T.sent = true; const p = Belt.placeOf(T.r, new V3()); if (!Belt.throwOne(T.r, T.w.C.clone().sub(p).normalize())) { thrown = null; return; } } T.t += dt; if (!T.went) { if (T.t < 4.2 || !T.w.awake) { const p = Belt.sentAt(_up); if (p && T.t < 4.2) Ship.turnTo(p, dt, 1.6, false); return; } T.went = true; Jump.spot = 'day'; Jump.start(T.w, Ship.at); return; } if (Jump.on) return; if (Ship.at !== T.w) { thrown = null; return; } if (T.hit === undefined) { T.hit = 0; const w = T.w, d = w.toLocal(Ship.pos, new V3()).normalize(), side = w.inw(Ship.r).addScaledVector(d, -w.inw(Ship.r).dot(d)).normalize(), at = d.clone().addScaledVector(side, 0.34).normalize(), kms = T.km / w.s; if (w.state.phase === 'alive' || w.state.phase === 'cracking') w.end.Weapons.asteroid(at, w.star ? undefined : at.clone().multiplyScalar(6371 * 2.4).addScaledVector(side, 6371 * 1.2), w.star ? undefined : clamp(kms, 3, 420), clamp(0.05 * Math.pow(kms / 30, 1.3), 0.004, 0.9)); Sound.whoosh(0.2, 2.2); } thrown = null; }
/** to another star. to: 'rock', 'gas' or 'star' */
function goStar(star, to) { if (state.mode !== 'flight' || Jump.on) return; const P = Exo.plan(star); if (Sys.star === star) { leap('jump', to === 'gas' ? EXOG : to === 'star' ? SUN : EXO, null); return; } Exo.prepare(P); const w = to === 'gas' ? EXOG : to === 'star' ? SUN : EXO; leap('jump', w, null, P); }
/** in the middle of the tunnel: the scene is moved to where the ship comes out */
function landfall(w, spot) { if (Jump.next) { Exo.enter(Jump.next, renderer); setWorlds(Clock.jd, Clock.nod); } else if (Sys.star && !hereabouts(w)) { Exo.leave(); setWorlds(Clock.jd, Clock.nod); } Jump.next = Jump.aim = null; for (const q of WORLDS) q.track(); Ship.arrive(w, spot); state.shake = 0; }
let milky = null; bindZoom(Ship);
const odd = w => !!w.far || w === COMET || !!Sys.star; // places that are not on the map as worlds: there the map simply opens
const mapHooks = { plan: Exo.plan, go(t, to) { swap = null; Galaxy.close(); Zoom.reset(); wasOut = false; if (state.mode !== 'flight') setMode('flight'); $('hud').hidden = false; if (t.kind === 'star') goStar(t.s, to || 'rock'); else go('jump', t.w); } };
function openMap() { if (Jump.on || state.mode !== 'flight') return; $('dest').hidden = true; Scope.close(); Zoom.reset(); Galaxy.open(Ship.at, milky, mapHooks); $('map').classList.remove('near'); wasOut = false; Galaxy.Map.from = null; Galaxy.Map.home = false; $('hud').hidden = true; hush(); }
const hush = () => Sound.update({ fly: 0, burn: 0, landed: true, air: 0, wind: 0, heat: 0, beam: null, fire: 0, crack: 0, jump: null, push: 0 });
/** the button: pull back from the ship until the planets are in view */
function pullBack() { if (Jump.on || state.mode !== 'flight') return; $('dest').hidden = true; Scope.close(); if (odd(Ship.at)) { swap = openMap; return; } Zoom.hand = false; Zoom.start(9.75); }
/** from the real thing to the map, from the same place and looking the same way. strike: you came from strike view */
function toTheMap(w, strike) { const M = Galaxy.Map, to = strike ? Math.max(handOf(w) + 0.35, M.next || 0) : Zoom.to, hand = strike || Zoom.hand, v = eye.clone().sub(w.C), S = Math.log10(v.length()); if (odd(w)) { if (!strike) openMap(); else { Galaxy.open(w, milky, mapHooks); M.from = 'strike'; $('hud').hidden = true; } return; } $('dest').hidden = true; Galaxy.open(w, milky, mapHooks); M.from = strike ? 'strike' : null; M.home = false; M.S = S; M.to = Math.max(to, S + 0.02); M.hand = hand; Galaxy.lookFrom(toMap(v.normalize())); if (!strike) { Zoom.S = S; } $('hud').hidden = true; $('map').classList.remove('near'); wasOut = false; hush(); }
/** on the map, closing in on a world: near enough, it becomes the real one. Your own from the ship's view, any other from strike view */
let wanted = null; function inwards() { const M = Galaxy.Map, f = M.focus; if (!M.on || !f || f.kind !== 'world' || swap) return; const w = f.w, H = handOf(w) - 0.02; if (M.to > H) return; const mineToo = w === Ship.at && M.from !== 'strike'; if (Sys.star && !(mineToo && odd(w))) { M.to = Math.max(M.to, 9.3); return; }
  if (!w.awake) { M.S = Math.max(M.S, H); if (wanted !== w) { wanted = w; tip('Loading ' + w.the + '…'); w.raise().catch(() => { wanted = null; M.to = H + 0.6; tip('Could not load ' + w.the + '. Check the connection and try again.'); }); } return; } wanted = null;
  if (M.S > H || M.C.distanceTo(f.p) > w.R * 0.5) { if (M.S < H) M.S = H; return; }
  const S = M.S, to = M.to, dir = fromMap(Galaxy.from(new V3())); swap = () => { Galaxy.close(); if (mineToo) { Zoom.to = to; Zoom.hand = !M.home; Zoom.back(S, dir); pulled(); return; } Zoom.reset(); if (state.mode !== 'strike') setMode('strike'); look(w); const o = w.end.orbit, l = w.inw(dir.clone()); o.yaw = Math.atan2(l.y, l.x); o.pitch = clamp(Math.asin(clamp(l.z, -1, 1)), -1.4, 1.4); o.dist = Math.pow(10, S) / w.s; dive = { w, to: R * clamp(Math.pow(10, to) / w.R, 3.4, 60) }; wasOut = false; $('hud').hidden = false; tip('Drag to turn, tap ' + w.the + ' to fire. Pull back out for the map.'); }; }
let dive = null; // strike view, coming in from the map
function homewards() { const M = Galaxy.Map; if (!M.on) { Zoom.hand = false; Zoom.to = NEAREST; return; } const at = M.from === 'strike' ? aim : Ship.at; if (odd(at) || M.home) { M.home = false; swap = () => { Galaxy.close(); Zoom.reset(); wasOut = false; $('hud').hidden = false; }; return; } Galaxy.choose(null); M.home = true; M.focus = Galaxy.debug.things.find(t => t.w === at) || Galaxy.mineNow(); M.want.copy(M.focus.p); M.to = M.from === 'strike' ? Math.log10(at.R * 3.4) : NEAREST; M.hand = true; }
/** the map's buttons are there as soon as you pull back; the ship's go */
let wasOut = false; function pulled() { const out = Zoom.on && Zoom.S > -0.1; if (out) { Galaxy.across(2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * Math.pow(10, Zoom.S)); const r = $('mapZoom'); if (document.activeElement !== r) r.value = String(Math.round((Zoom.to - NEAREST) / 19.07 * 1000)); } if (out === wasOut) return; wasOut = out; $('map').hidden = !out; $('map').classList.toggle('near', out); $('hud').hidden = out; if (out) $('mapCard').hidden = true; }
const zoomBy = f => { if (Galaxy.Map.on) { Galaxy.Map.home = false; Galaxy.zoom(f); } else Zoom.pinch(f); }, dragBy = (x, y) => { if (Galaxy.Map.on) Galaxy.drag(x, y); else Zoom.drag(x, y); };
function go(kind, w, spot = null) { if (state.mode !== 'flight' || Jump.on) return; if (w.far) { tip('Setting course for ' + w.the + '…'); (w === NEBULA ? Neb.load() : Promise.resolve()).then(() => { if (state.mode === 'flight' && !Jump.on) leap(kind, w, spot); }, () => tip('Could not load ' + w.the + '. Check the connection and try again.')); return; } leap(kind, w, spot); }
function leap(kind, w, spot, next = null) { Jump.spot = spot; Jump.next = next; Jump.name = next ? next.star.name : null; Jump.aim = next ? next.star.dir.clone().applyAxisAngle(new V3(0, 0, 1), Clock.skyAngle).multiplyScalar(1e13) : null; if (kind === 'fly') { Jump.wait = null; if (Ship.auto !== w.name) auto(w.name); return; }
  if (Ship.landed || Ship.alt < clear(Ship.at)) { Jump.wait = w; if (Ship.auto !== 'launch') auto('launch'); tip('Climbing clear of ' + Ship.at.the + ', then jumping to ' + (Jump.name || w.the) + '.'); } else Jump.start(w, Ship.at); }
function auto(kind) { if (state.mode !== 'flight' || Jump.on) return; if (Ship.at.far) { tip('There is nothing to land on here. Jump back from the Fly to… panel.'); return; } if (kind !== 'launch') Jump.wait = null; Ship.auto = Ship.auto === kind ? null : kind; if (Ship.auto) Ship.landed = false; syncAuto(); }
function syncAuto() { const nearIt = state.mode === 'flight' && Ship.at === COMET && COMET.state.phase === 'alive' && !Jump.on && !Jump.wait && !Comet.steering() && Ship.alt < 5000; if ($('bSteer').hidden === nearIt) $('bSteer').hidden = !nearIt; { const no = state.mode !== 'flight' || !!Ship.at.star || (!!Ship.at.far && Ship.at !== NEBULA); if ($('bFire').hidden !== no) $('bFire').hidden = no; const nt = !!Sys.star || state.mode === 'flight' && !!Ship.at.far; if ($('bTime').hidden !== nt) { $('bTime').hidden = nt; if (nt) $('time').hidden = true; } if (Ship.at.star && !Ship.auto) Ship.at.home.copy(Ship.pos).sub(Ship.at.C).normalize(); /* over the sun it comes down where it is */ } $('bWorld').classList.toggle('on', state.mode === 'flight' && !!(Ship.goal() || Jump.wait || Jump.on)); $('hud').classList.toggle('jumping', Jump.on); { const b = state.mode === 'flight' && !!Ship.belt && Belt.thick(Ship.pos) > 0.2 && !Jump.on && !Jump.wait && !Ship.goal(); if ($('bRocks').hidden === b) $('bRocks').hidden = !b; $('bRock').textContent = Ship.auto === 'rock' ? 'Never mind' : Ship.rock ? 'Lift off' : 'Land on a rock'; } $('bLaunch').classList.toggle('on', Ship.auto === 'launch'); $('bReturn').classList.toggle('on', Ship.auto === 'return' || Ship.auto === 'land'); }
function readInput(dt) {
  const k = keys, x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), y = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
  if (x || y || k.shift || k.control) { Ship.auto = Ship.auto && !(x || y) ? Ship.auto : null; }
  Ship.stick.x = clamp(touchStick.x + x, -1, 1); Ship.stick.y = clamp(touchStick.y + y, -1, 1);
  if (k.shift) Ship.throttle = Math.min(1, Ship.throttle + dt * 0.6); if (k.control || k.z) Ship.throttle = Math.max(0, Ship.throttle - dt * 0.8);
  if (!MOBILE) Ship.boost = !!k[' '];
}
// strike view: the same world from orbit. Drag to turn, pinch to zoom, tap or hold the Earth to fire.
let cutA = null; const cutLine = (a, b) => { const l = $('cutline'); l.hidden = !a; if (!a) return; const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy); l.style.width = n + 'px'; l.style.transform = `translate(${a.x}px,${a.y}px) rotate(${Math.atan2(dy, dx)}rad)`; };
const STARONLY = ['throwstar', 'throwearth', 'throwjupiter'];
let weapon = 'asteroid', pointerDir = null, holding = false; const HOLD = w => ['laser', 'powerful', 'mega', 'cryo', 'arc'].includes(w); // held down and dragged
const ptrs = new Map(); let pinch = 0, moved = 0;
function screenDir(x, y) { const nx = (x / innerWidth) * 2 - 1, ny = 1 - (y / innerHeight) * 2, t = Math.tan((camera.fov * Math.PI) / 360); return new V3(nx * t * camera.aspect, ny * t, -1).normalize().applyQuaternion(camera.quaternion); }
/* in flight, dragging the picture looks around */
let gaze = null, out = 1; // out: pinching together with nothing left to zoom out of opens the map
canvas.addEventListener('pointerdown', e => { if (state.mode === 'flight') { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2) { gaze = null; pinch = 0; } else if (ptrs.size === 1) gaze = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); return; } if (state.mode !== 'strike') return; canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (weapon === 'slice' && aim.state.phase !== 'gone') { cutA = ptrs.size === 1 ? { x: e.clientX, y: e.clientY } : null; cutLine(null); if (cutA) return; } holding = ptrs.size === 1; pointerDir = aim.end.pick(aim.eye, screenDir(e.clientX, e.clientY)); });
canvas.addEventListener('pointermove', e => { if (state.mode === 'flight' && ptrs.size === 2 && ptrs.has(e.pointerId)) { const p = ptrs.get(e.pointerId); p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()], d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); if (pinch && !Jump.on) { const f = Math.pow(d / pinch, 1.7); if (Galaxy.Map.on || Zoom.on || (!Scope.on && f < 1 && !Ship.at.far)) zoomBy(Math.pow(f, 1.3)); else if (!Scope.on && f < 1) { out *= f; if (out < 0.42) { out = 1; ptrs.clear(); swap = openMap; return; } } else { out = 1; Scope.pinch(f); } } pinch = d; return; } if (gaze && e.pointerId === gaze.id && Scope.on) { Scope.drag(e.clientX - gaze.x, e.clientY - gaze.y, innerHeight, camera.fov); gaze.x = e.clientX; gaze.y = e.clientY; return; } if (gaze && e.pointerId === gaze.id) { const k = Ship.inside ? 0.0042 : 0.0062, s = Ship.inside ? 1 : -1; Ship.lookX = clamp(Ship.lookX + (e.clientX - gaze.x) * k * (Ship.inside ? 1 : s), Ship.inside ? -2.4 : -6.4, Ship.inside ? 2.4 : 6.4); Ship.lookY = clamp(Ship.lookY + (e.clientY - gaze.y) * k * (Ship.inside ? 1 : -1), -1.2, 1.2); gaze.x = e.clientX; gaze.y = e.clientY; Ship.lookT = 0; return; } const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (cutA && ptrs.size === 1) { cutLine(cutA, p); return; }
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) { dive = null; aim.end.orbit.dist *= pinch / d; } pinch = d; holding = false; if (weapon === 'slice') { aim.end.orbit.yaw -= dx * 0.003; aim.end.orbit.pitch += dy * 0.003; } return; }
  moved += Math.abs(dx) + Math.abs(dy);
  if (HOLD(weapon) && pointerDir) { pointerDir = aim.end.pick(aim.eye, screenDir(e.clientX, e.clientY)); return; }
  if (moved > 8) { aim.end.orbit.yaw -= dx * 0.005; aim.end.orbit.pitch += dy * 0.005; holding = false; } });
const pUp = e => { if (state.mode === 'flight') { ptrs.delete(e.pointerId); pinch = 0; if (gaze && e.pointerId === gaze.id) gaze = null; return; } if (!ptrs.delete(e.pointerId)) return; pinch = 0; if (cutA) { const a = cutA; cutA = null; cutLine(null); holding = false; pointerDir = null; if (e.type !== 'pointerup') return; if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 50) tip('Draw a line right across ' + aim.the + ' to cut it in two.'); else if (aim.state.phase === 'cut') tip('It is already cut. Wait for the halves to come back.'); else if (!(aim.end.slicer.sound = k => { if (k === 'cut') Sound.whoosh(0.25, 1.4); else if (k === 'open') { Sound.boom(0.7, 6, 0.35, 0); Sound.boom(0.4, 8, 0.6, 1.5); } else for (const [l, q, d, t] of [[1, 7, 0.15, 0], [0.8, 6, 0.4, 0.5], [0.5, 8, 0.6, 1.6]]) Sound.boom(l, q, d, t); }, aim.end.slicer).start(aim.eye, screenDir(a.x, a.y), screenDir(e.clientX, e.clientY))) tip('Draw the line across the middle of ' + aim.the + '.'); return; }
  if (state.mode === 'strike' && aim.state.phase === 'gone' && moved < 9) { const h = aim.end.pickPiece(aim.eye, screenDir(e.clientX, e.clientY)); if (h && !HOLD(weapon)) aim.end.shootPiece(h, weapon === 'moon' ? 420 : weapon === 'meteor' ? 90 : 190); }
  else if (state.mode === 'strike' && moved < 9 && pointerDir && !HOLD(weapon)) { aim.end.Weapons[weapon](pointerDir); Sound.whoosh(0.16, 1.6); }
  holding = false; pointerDir = null; };
canvas.addEventListener('pointerup', pUp); canvas.addEventListener('pointercancel', pUp);
canvas.addEventListener('wheel', e => { if (state.mode === 'flight' && !Jump.on) { const f = Math.exp(-e.deltaY * 0.0016); if (Zoom.on || (!Scope.on && f < 1 && !odd(Ship.at))) zoomBy(f); else Scope.pinch(f); } if (state.mode === 'strike') { dive = null; aim.end.orbit.dist *= Math.exp(e.deltaY * 0.001); } }, { passive: true });

/** fire from the ship at the ground it is pointing at (or the ground ahead, if it is pointing at the sky) */
function fireFromShip() {
  if (Ship.belt && !(Ship.alt < 60)) { const r = Belt.aim(Ship.pos, Ship.f); if (r) { Belt.shoot(Ship, r); return; } }
  if (Ship.at === NEBULA) { Neb.Live.shoot(_e2.copy(Ship.pos).sub(NEBULA.C).divideScalar(NEBULA.R), Ship.f); return; }
  const w = Ship.at, s = w.s, D = w.end; if (w.state.phase !== 'alive' || w.star) return;
  const o = w.toLocal(Ship.pos, new V3()), f = Ship.f, at = D.pick(o, f); // the ground as it is now, so you can fire down into a hole
  const target = at ? at.multiplyScalar(R + w.ground.groundAt(at)) : o.clone().addScaledVector(f, Math.max(20, Ship.alt * 6) / s);
  const from = o.clone().addScaledVector(Ship.u, 0.02 / s).addScaledVector(f, 0.1 / s), far = from.distanceTo(target) * s > 2500;
  if (far) D.Weapons.asteroid(target.normalize(), from, 60 / s); else D.Weapons.asteroid(target.normalize(), from, (1.2 + Math.random() * 0.8) / s, 0.004);
}
/* ----- making worlds over ----- */
function terraShow() { const w = aim, T = w.want; $('terraName').textContent = 'Terraform ' + w.title; for (const i of $('terra').querySelectorAll('input')) i.value = Math.round(T[i.dataset.k] * 100); $('terra').querySelector('[data-m=live]').textContent = w === EARTH ? 'Heal it' : 'Bring it to life'; $('lifeRow').hidden = w === EARTH; $('seaName').textContent = w === EARTH ? 'Sea rise' : 'Sea'; }
/* ----- time ----- */
function timeText() { const w = here(), up = w.eye.clone().normalize(), h = hour(w, up), m = Math.floor(h * 60); $('tNow').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); $('tDay').textContent = date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: w === EARTH ? 'America/New_York' : 'UTC' }) + ', ' + (state.mode === 'flight' ? 'where you are' : 'below you'); for (const b of $('tRate').children) b.classList.toggle('on', +b.dataset.r === Clock.rate); }
function timeTo(what) { if (Clock.to) return; const w = here(), up = w.eye.clone().normalize(); if (w.far) { tip('The sun is too far away to tell the time by here.'); return; } if (what === 'now') { Clock.nod = 0; Clock.rate = 1; runTo(nowT(), 3, null); tip('This is the sky as it is right now.'); timeText(); return; }
  if (what === 'eclipse') { if (w !== EARTH) { tip('Eclipses are seen from the Earth. Go back there and try again.'); return; } const e = nextEclipse(up); if (!e) { tip('The sun never gets high enough here for an eclipse. Try nearer the equator.'); return; } const lead = 0.030; Clock.rate = 1; runTo(e.t - lead, 5, () => { Clock.show = true; if (state.mode === 'flight') Scope.at('sun', 24); timeText(); }); Clock.to.nod = e.nod; Clock.to.nod0 = Clock.nod; tip((state.mode === 'flight' ? 'Here it comes: the Moon will slide across the sun. ' : 'Watch the shadow of the Moon cross the ground. ') + 'A true new moon, its path nudged so that the shadow passes over you.'); }
  else { runTo(nextSun(w, up, what === 'noon' ? 2 : what === 'night' ? -2 : 0.02, what === 'rise'), 4, null); if (Clock.rate > 1) Clock.rate = 1; }
  timeText(); }
function setMode(m) {
  if (Jump.on) return;
  state.mode = m; const fl = m === 'flight';
  for (const id of ['bView', 'auto', 'stick', 'thr', 'boost', 'read', 'bFire']) $(id).hidden = !fl;
  $('weap').hidden = $('integ').hidden = fl; if (!fl) { const b = $('wrow').querySelector('.on'), w = $('wrow'); w.scrollLeft = b.offsetLeft - w.offsetLeft - (w.clientWidth - b.offsetWidth) / 2; } $('bMode').textContent = fl ? 'Strike view' : 'Flight view';
  if (!fl) { look(Ship.at.far ? EARTH : Ship.at); } $('dest').hidden = $('time').hidden = $('terra').hidden = true; $('bTime').classList.toggle('low', !fl); $('hud').classList.toggle('strike', !fl); names();
  tip(fl ? (MOBILE ? 'Left stick steers. Slide the throttle up to take off, or tap Launch to orbit. Fire drops a rock where you point. Drag to look around.' : 'W/S pitch, A/D turn, Shift/Ctrl throttle, Space boost, F fire, C cockpit, drag to look around. L launches to orbit, R returns and lands.') : 'Same world, seen from orbit. Drag to turn, pinch to zoom, tap ' + aim.the + ' to fire. The green dot is your ship.');
}
/** point strike view at a world, from over the ship if the ship is there */
async function look(w) { if (!w.awake) { tip('Loading ' + w.the + '…'); try { await w.raise(); } catch (e) { tip('Could not load ' + w.the + '. Check the connection and try again.'); return; } if (state.mode === 'flight') return; w.ground.settle(); }
  made().forEach(q => q.end.Weapons.laser(null)); SUN.end.Weapons.laser(null); aim = w; for (const b of $('wrow').children) b.hidden = w.star ? !Star.works(b.dataset.w) : STARONLY.includes(b.dataset.w) || (b.dataset.w === 'burnsky' && !w.air); if (weapon === 'burnsky' && !w.star && !w.air) { weapon = 'asteroid'; for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === weapon); } if (!w.star && STARONLY.includes(weapon)) { weapon = 'asteroid'; for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === weapon); } if (w.star && !Star.works(weapon)) { weapon = 'asteroid'; for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === weapon); } if (Ship.at === w) w.end.startOrbitFrom(w.toLocal(Ship.pos, new V3())); else if (!w.seen) { w.end.startOrbitFrom(w.first ? EARTH.home : (w.star ? w.C.clone().negate() : w.sun.clone().applyAxisAngle(new V3(0, 0, 1), -1.1))); if (!w.star) w.end.orbit.dist = R * 3.4; } w.seen = true; $('terra').hidden = true; names(); }
function names() { const w = here(); $('bWorld').textContent = state.mode === 'flight' ? 'Fly to…' : 'Other worlds'; $('bWorld').classList.toggle('low', state.mode !== 'flight'); $('integ').firstChild.nodeValue = w.title + ' integrity'; $('bRebuild').textContent = 'Rebuild ' + w.title; $('bTerra').hidden = state.mode === 'flight' || !Terra.can(w); }
let tipT = 0; function tip(s) { const t = $('tip'); t.textContent = s; t.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => (t.style.opacity = 0), 9000); }
function fmtAlt(a) { if (a >= 1e6) return (a / 1e6).toFixed(a < 1e7 ? 2 : 1) + 'M km'; return a < 1 ? Math.max(0, Math.round(a * 1000)) + ' m' : a < 100 ? a.toFixed(1) + ' km' : Math.round(a).toLocaleString() + ' km'; }
function fmtSpd(v) { if (v > 30000) return (v / 299792 * 100).toFixed(0) + '% light speed'; return v < 1 ? Math.round(v * 3600).toLocaleString() + ' km/h' : v < 1000 ? v.toFixed(1) + ' km/s' : Math.round(v).toLocaleString() + ' km/s'; }
let hudAcc = 0, shown = null;
function hud(dt) {
  hudAcc += dt; if (hudAcc < 0.1) return; hudAcc = 0; syncAuto(); if (!$('time').hidden) timeText(); const w = here(); if (w !== shown) { shown = w; names(); }
  $('integ').firstElementChild.firstElementChild.style.width = w.state.integ * 100 + '%'; $('bRebuild').hidden = w.state.phase === 'alive' && !w.Deform.list.length;
  if (state.mode === 'flight') { $('read').classList.toggle('long', Ship.alt > 99999 || Ship.speed > 9999); $('alt').textContent = Ship.sh && Ship.sh.inside ? '-' + fmtAlt(-Ship.sh.x * Ship.at.s) : fmtAlt(Ship.alt); /* in a shaft: how deep */ $('spd').textContent = fmtSpd(Ship.speed); $('far').textContent = Nav.line(); if (Jump.phase === 'tunnel' || Ship.at === NEBULA) $('alt').textContent = '–'; if (Jump.on) $('spd').textContent = Jump.phase === 'charge' ? fmtSpd(Ship.speed) : Jump.phase === 'tunnel' ? 'Hyperspace' : fmtSpd(Ship.speed); $('regime').textContent = Jump.on ? (Jump.phase === 'charge' ? 'Jump drive: charging' : Jump.phase === 'tunnel' ? 'Jumping to ' + (Jump.name || Jump.to.the) : 'Arriving at ' + Jump.to.the) : Jump.wait ? 'Climbing, then jumping' : Ship.goal() ? 'Autopilot: flying to ' + Ship.goal().the : Comet.steering() ? 'On the way to ' + Comet.steering().the : Ship.auto ? (Ship.auto === 'launch' ? 'Autopilot: climbing to orbit' : Ship.auto === 'land' ? 'Autopilot: landing' : 'Autopilot: returning home') : (Wx.now.note && !Ship.landed ? Wx.now.note : Ship.regime()); $('thr').lastElementChild.style.height = Ship.throttle * 100 + '%'; }
}

/* ---------- frame ---------- */
function step(dt) { tookDt = dt;
  state.t += dt; Weather.update(dt); Skyfall.Lamp.begin();
  // one world: the ship keeps flying and rocks keep falling whichever camera is in use
  if (state.mode === 'flight') readInput(dt);
  if (Jump.wait) { if (Ship.auto !== 'launch' && Ship.alt < clear(Ship.at)) Jump.wait = null; else if (Ship.alt >= clear(Ship.at)) { const w = Jump.wait; Ship.auto = null; Jump.start(w, Ship.at); } } // taking the stick calls it off
  if (Jump.on) { Jump.update(dt, landfall, () => Ship.at.awake && Ship.at.ground.ready()); if (Jump.phase === 'charge') state.shake = Math.max(state.shake, 0.55 * Jump.push); else if (Jump.phase === 'tunnel') state.shake = Math.max(state.shake, 0.10 + 0.6 * Math.exp(-Jump.t * 3)); else if (Jump.phase === 'out' && !Jump.rang) { Jump.rang = true; state.shake = 0.8; const w = Ship.at; w.Waves.pulse(w.toLocal(_up.copy(Ship.pos).addScaledVector(Ship.f, 2), _e2).clone(), 0.9); } if (Jump.phase !== 'out') Jump.rang = false; }
  { const a0 = Clock.skyAngle, dT = turnClock(dt, Ship, state.mode === 'flight' ? null : { w: aim, orbit: aim.end.orbit }, Comet); MOONWARD.copy(MOON.C).normalize(); sky.rotation.z = Clock.skyAngle; if (dT) Scope.carried(_q.setFromAxisAngle(_e2.set(0, 0, 1), Clock.skyAngle - a0)); if (Math.abs(dT) > 2e-4) Weather.hurry(dT, dt); }
  for (const w of made()) if (w.cut) w.cut.tick(dt); follow(dt); Comet.carry(dt, Ship, Jump.on && Jump.phase !== 'out'); Ship.update(dt); { const p = Comet.watch(); if (p) Ship.turnTo(p, dt, 1.2, false); }
  if (state.mode === 'flight') { eye.copy(Ship.camPos); camera.quaternion.copy(Ship.camQ); if (Jump.on && Zoom.on) Zoom.reset(); if (Zoom.update(dt, camera, Ship)) swap = () => toTheMap(Ship.at, false); pulled(); }
  else { const D = aim.end; if (dive && dive.w === aim) { D.orbit.dist = Math.exp(Math.log(D.orbit.dist) + (Math.log(dive.to) - Math.log(D.orbit.dist)) * (1 - Math.exp(-dt * 2.4))); if (Math.abs(D.orbit.dist / dive.to - 1) < 0.02) dive = null; } else dive = null; if (!dive && !swap && aim.state.phase !== 'cut' && !(aim.star && aim.state.phase !== 'alive') && D.orbit.dist > R * 109 * (aim.star ? Math.max(1, aim.G) : 1) && !Jump.on) { const w = aim; swap = () => toTheMap(w, true); } D.cameraUpdate(camera); camera.updateMatrixWorld(); if (HOLD(weapon) && aim.state.phase === 'gone') { const q = holding && [...ptrs.values()][0]; D.beamPiece(q ? D.pickPiece(aim.eye, screenDir(q.x, q.y)) : null, dt, camera, weapon); }
    else if (HOLD(weapon)) D.Weapons.laser(holding ? pointerDir : null, dt, camera, weapon); else D.Weapons.laser(null); }
  Ship.anchor();
  for (const w of WORLDS) { w.track(); w.watched = state.mode !== 'flight' && w === aim; } for (const w of made()) { w.end.showShip(Ship.pos, state.mode !== 'flight' && w === aim && Ship.at === w); w.end.update(dt, camera); } Star.update(dt, camera, Ship, here()); Glare.update(dt); // both worlds go on, whichever you are looking at
  if (state.shake > 0.001) camera.quaternion.multiply(_q.setFromEuler(_e.set((Math.random() - 0.5) * 0.012 * state.shake, (Math.random() - 0.5) * 0.012 * state.shake, 0)));
  Swift.update(dt, Ship, sky); if (Jump.on) Scope.close(); Scope.update(dt, camera, _up.copy(eye).sub(here().C).normalize(), { sun: sunDir }); { const z = Scope.z > 1.03; if ($('bScope').hidden === z) $('bScope').hidden = !z; if (z) { const t = 'Zoom ' + (Scope.z < 10 ? Scope.z.toFixed(1) : Math.round(Scope.z)) + '×'; if ($('bScope').firstChild.nodeValue !== t) $('bScope').firstChild.nodeValue = t; } Ship.setVisible(state.mode === 'flight' ? Scope.z < 1.25 && Zoom.S < 2.7 : true); }
  { let want = fov + (state.mode === 'flight' ? 30 * Jump.push * Jump.push + 9 * (Feel.Feel.sling - 1) : 0); if (Zoom.on) want += ((innerWidth < innerHeight ? 62 : 48) - want) * sstep(1.5, handOf(Ship.at), Zoom.S); else if (state.mode !== 'flight' && !aim.star) want += ((innerWidth < innerHeight ? 62 : 48) - want) * sstep(20, 100, aim.end.orbit.dist / R); if (state.zoom > 1) want = Math.atan(Math.tan(want * Math.PI / 360) / state.zoom) * 360 / Math.PI; if (Math.abs(camera.fov - want) > want * 1e-4) { camera.fov = want; camera.updateProjectionMatrix(); } } // the view stretches as the drive pulls
  camera.position.set(0, 0, 0); camera.updateMatrixWorld(true); for (const w of made()) Nav.place(w); Orbs.update(Nav.swell, Ship.at.far && state.mode === 'flight'); { const g = Ship.at, near = Jump.to || Ship.goal() || g; for (const w of [g, near]) if (!w.awake && !w.coming && w !== failed) w.raise().catch(() => { failed = w; setTimeout(() => (failed = null), 8000); }); } // a world is made when you set off for it
  Terra.update(dt, here(), w => { if (Ship.at === w && state.mode === 'flight' && !Ship.landed) return; if (Ship.at === w) Ship.reground(); });
  { const h = here(); for (const w of made()) if (w.ground.group.visible || w === h) w.ground.update(w === h ? (Jump.full ? 14 : MOBILE ? 4 : 6) : 0.5); } Tiles.update();
  { const fl = state.mode === 'flight', w = Ship.at, look = _e2.set(0, 0, -1).applyQuaternion(camera.quaternion); Skyfall.update(dt, w, Ship.alt, look, fl && !Jump.on); Skyfall.hits(dt, (k, km, d) => { if (fl && !Jump.on) { state.shake = Math.max(state.shake, 1.1 * k); } const out = !fl, loud = out ? clamp(0.25 + km / 500, 0.25, 0.9) : clamp(k * 1.3, 0.05, 1); if (!Jump.on) Sound.boom(loud, clamp(1.2 + Math.log10(1 + km * 4) * 1.3, 1.2, 5), out ? 0.62 : clamp(Math.log10(1 + d) * 0.38, 0.05, 0.85)); }, !fl);
    if (w.awake) Storms.update(dt, w, Ship, fl); if (w.state.phase !== 'gone') Ice.update(dt); else Ice.group.visible = false; Belt.update(dt, !!here().far || !!Sys.star); Ship.scuff = Math.max(0, Ship.scuff - dt / 28); if (Ship.struck) { const s = Ship.struck; Ship.scuff = Math.min(1, Ship.scuff + 0.5); Ship.struck = 0; state.shake = Math.max(state.shake, 0.9); Sound.boom(clamp(0.25 + s * 2, 0.25, 0.8), 0.8, 0.35); }
    Storm.update(dt, !Sys.star && !w.far && SUN.state.phase === 'alive' && !Jump.on); Wx.now.gale = Storm.k; Wx.update(dt, Ship, w, fl, Jump.on ? (Jump.full ? 'full' : 'on') : false, 1 / (renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360)), Math.max(Belt.on() ? 0.6 : 0, w === COMET ? 1 : 0)); Wash.update(dt, Ship, fl ? Ship.burn : 0, Ship.alt, 0.006); Trails.update(innerHeight * 0.5 / Math.tan(camera.fov * Math.PI / 360));
    for (const q of made()) { if (q.star || q.far) continue; if (q.state.phase !== 'gone') { q.front = 0; continue; } if (q.front === undefined) q.front = 1e9; if (q.front > 9) continue; q.front += dt; /* seconds since it burst */ const d = Ship.pos.distanceTo(q.C) / q.R; if (q.front < 9 && 1 + q.front * 0.95 >= d) { q.front = 1e9; if (fl && !Jump.on) { const k = clamp(1.12 - d / 9, 0.12, 1) * (q.air || q.gas ? 1 : 0.7); Ship.blast(k, _e2.copy(Ship.pos).sub(q.C).normalize().clone(), q.R * 0.30 * k); state.shake = Math.max(state.shake, 1.0 + 1.1 * k); q.Waves.pulse(new V3(0, 0, 0), 0.9 * k); Sound.boom(0.35 + 0.6 * k, 3.4, q.air ? 0.72 : 0.9, 0); } } }
    { const inAir = fl && w.air && w.state.phase !== 'gone' && !Jump.on ? Math.exp(-Math.max(0, Ship.alt) / (w === EARTH ? 16 : 11)) * w.state.atmoK * (w.airK ?? 1) : 0, bang = Mach.update(dt, Ship, inAir > 0.05 ? Math.min(1, inAir * 1.25) : 0, Math.min(1, Math.max(Light.col.x, Light.col.z)) * sstep(-0.12, 0.2, w.eye.clone().normalize().dot(w.sun)), camera.aspect, Ship.inside); if (inAir > 0.05) Ship.boom = 0; /* mach.js cracks at the crossing itself; the older one is for air too thin for a cone */ if (bang) { Sound.sonic(); Ship.vapour(); state.shake = Math.max(state.shake, 0.75 * Math.min(1, inAir * 1.5)); w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.30 + 0.35 * inAir); } }
    if (Ship.boom) { Ship.boom = 0; if (fl) { Sound.sonic(); Ship.vapour(); state.shake = Math.max(state.shake, 0.6); w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.5); } } }
  { const w = here(), a = Math.max(0, (w.eye.length() - R) * w.s), air = w.air ? Math.min(1, Math.exp(-a / 30) * w.state.atmoK * (w.airK ?? 1) * 1.3) : 0; Comet.update(dt, camera, renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360), air * sstep(-0.22, 0.15, w.eye.clone().normalize().dot(w.sun))); }
  { const away = here().far; Comet.group.visible = !away && !Sys.star; if (here() === NEBULA) { Neb.Live.update(dt, _e2.copy(state.mode === 'flight' ? Ship.pos : eye).sub(NEBULA.C).divideScalar(NEBULA.R), Ship.f); NEBULA.Waves.update(dt); } Neb.update(here(), renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360)); { const u = 1 / (renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360)); Pulsar.update(here(), dt, camera, u); PULSAR.beat = Pulsar.now.k; PULSAR.lamp.set(0.50, 0.62, 1).multiplyScalar(0.35 + 1.5 * Pulsar.now.k); named.visible = !away && !Sys.star; } if (!away && Jump.to === NEBULA) Neb.load().catch(() => {}); }
  { const px = renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360); sunView.least = 1.3 / px; } placeSun(here()); Sun.update(dt, renderer.domElement.height);
  // stars fade in daylight air; the flare and rays follow how much sun reaches the lens
  for (const w of WORLDS) w.track(); const lit = Math.max(Light.col.x, Light.col.y, Light.col.z), seen = share(here(), eye); /* how much sunlight there is here: less in an eclipse, none once the sun is dead */
  const sw = here(), alt = Math.max(0, (sw.eye.length() - R) * sw.s), air = sw.air ? Math.exp(-alt / 30) * sw.state.atmoK * (sw.airK ?? 1) : 0, bright = Math.min(1, lit) * (0.04 + 0.96 * seen), day = sstep(-0.1, 0.2, sw.eye.clone().normalize().dot(sw.sun)) * bright;
  sky.material.uniforms.uK.value = 1 - 0.985 * Math.min(1, air * 1.4) * sstep(-0.32, 0.02, sw.eye.clone().normalize().dot(sw.sun)) * sstep(0.02, 0.5, bright); sky.material.uniforms.uT.value = state.t % 1000; sky.material.uniforms.uTw.value = air; sky.material.uniforms.uZ.value = state.zoom; { const fl = state.mode === 'flight', out = sw.air && sw.state.phase !== 'gone' ? sstep(sw.air.km * 0.6, sw.air.km * 1.6, alt) : 1; Feel.update(dt, Ship, sw, out, fl && !Zoom.on, renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360), _up.set(0, 0, -1).applyQuaternion(camera.quaternion), seen * Math.min(1, lit), Jump.on); const night = sw.air ? Math.max(out, 1 - sstep(-0.30, -0.10, sw.eye.clone().normalize().dot(sw.sun))) : 1; sky.material.uniforms.uDeep.value = Feel.Feel.dark * night * (1 - Sun.near); sky.material.uniforms.uK.value *= 1 - 0.30 * (Feel.Feel.glare || 0) * out; }
  fx.dirt = state.dirty ? 1 : state.mode === 'flight' ? Math.min(1, Ship.scuff) : 0; fx.sunAngR = Sun.size; fx.flare = fx.rays = (1 - sstep(0.10, 0.32, Sun.size * (state.zoom > 1 ? Math.pow(state.zoom, 0.8) : 1))) * (SUN.state.phase === 'gone' ? Math.exp(-Star.debug.t / 2) : 1) * (sw.far ? 0.5 : 1); fx.heat = state.mode === 'flight' ? Ship.heat * 0.3 : 0;
  const facing = Math.max(0, _up.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(_e2.subVectors(sunPos, eye).normalize()));
  fx.air = air; fx.dim = sw.far || SUN.state.phase === 'gone' ? 0 : 1; fx.hot = state.mode === 'flight' && !Jump.full ? Shed.Shed.sun * (Ship.inside ? 0.6 : 1) : 0;
  fx.exposure = (1.0 - 0.25 * air * day + 0.9 * (1 - day) * Math.exp(-alt / 200) * (sw.air ? 1 : sw.star || sw.far ? 0 : 0.4)) * (state.mode === 'flight' ? 1 - 0.42 * Storms.now.wind : 1) / (1 + Math.pow(Math.min(fx.sunAngR, 0.06) * 11 * facing, 2)); fx.exposure += (1 - fx.exposure) * Sun.near; sky.material.uniforms.uK.value *= 1 - 0.86 * Sun.near; { const u = named.material.uniforms, s = sky.material.uniforms; u.uK.value = s.uK.value; u.uT.value = s.uT.value; u.uTw.value = air; u.uPx.value = renderer.domElement.height / 844; Orbs.points(camera, s.uK.value, renderer.domElement.height); } // the eye adapts near the sun, and the stars go out
  for (const w of made()) { w.Lava.update(dt, renderer); w.Sea.update(dt, renderer); }
  if (state.mode === 'flight' && Ship.inside) { const w = Nav.target(); Ship.dash(dt, { alt: fmtAlt(Ship.alt), spd: Jump.phase === 'tunnel' ? 'Hyper' : fmtSpd(Ship.speed), regime: Ship.regime(), target: w ? w.title : '', dist: w ? Nav.fmtKm(Nav.far(w)) : '', burn: Ship.burn, heat: Ship.glow, ship: Ship, jump: Jump.on }); }
  hud(dt); Nav.draw(camera, dt); hear();
}
/* what there is to hear right now (sound.js) */
let heard = 'alive', heardAt = null;
function hear() { const w = here(), fl = state.mode === 'flight', a = fl && w.air && w.state.phase !== 'gone' ? Math.exp(-Math.max(0, Ship.alt) / (w === EARTH ? 14 : 9)) * (w === EARTH ? 1 : 0.55) : 0, ph = w.state.phase, B = { laser: 1, powerful: 0.8, mega: 0.6, cryo: 1.7, arc: 1.3 };
  if (w !== heardAt) { heardAt = w; heard = ph; } if (ph !== heard) { if (ph === 'gone' && !w.air && !w.gas && !w.star) Sound.boom(0.55, 6, 0.97, 0); /* no air: one dull blow through the hull */ else if (ph === 'gone') for (const [l, s, d, t] of [[1, 5.5, 0.3, 0], [0.7, 4, 0.55, 0.5], [0.6, 5, 0.6, 1.3], [0.45, 5, 0.7, 2.6]]) Sound.boom(l, s, d, t); heard = ph; }
  Sound.update({ fly: fl ? 1 : 0, burn: Ship.burn, landed: Ship.landed, air: fl ? a : 0, wind: Math.max(a * clamp(Ship.speed / 1.2, 0, 1), fl ? Storms.now.wind * 1.3 : 0), heat: fl ? Math.max(Ship.heat, 0.4 * Shed.Shed.sun) : 0, beam: !fl && holding && pointerDir && HOLD(weapon) ? B[weapon] : null, fire: w.far ? 0 : w.star && ph === 'gone' ? 0 : w.star ? 0.75 * (1 - sstep(1e4, 2.5e6, Ship.alt)) : ph === 'alive' ? clamp(w.Fire.burning * 2, 0, 0.5) * (fl ? 0.4 : 1) : ph === 'cracking' ? (w.air || w.gas || w.star ? 0.6 : 0.05) : 0, crack: ph === 'cracking' ? (0.25 + 0.75 * w.state.crack) * (w.air || w.gas || w.star ? 1 : 0.22) : 0, jump: Jump.phase, push: Jump.push }); }
PULSAR.lamp = new V3(1, 1, 1); PULSAR.beat = 0; Pulsar.events.beat = l => Sound.boom(l * 0.55, 0.5, 0.72);
Wx.events.tick = l => Sound.tick(l); Wx.events.ping = l => { Sound.tick(0.35 * l, rand01()); Ship.scuff = Math.min(1, Ship.scuff + 0.05 * l); }; Wx.events.tip = s => tip(s); const rand01 = () => 0.1 + 0.9 * Math.random();
Storms.events.thunder = d => Sound.boom(clamp(9 / d, 0.10, 0.6), 3.6, clamp(d / 90, 0.25, 0.75), Math.min(7, d / 12));
Skyfall.events.bang = d => Sound.boom(clamp(26 / d, 0.08, 0.6), 3.4, 0.6, Math.min(6, d / 22));
const _up = new V3(), _e2 = new V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
let swap = null, tookDt = 1 / 60; const scaleNow = () => Galaxy.Map.on ? Galaxy.Map.S : state.mode === 'flight' ? Zoom.S : Math.log10(aim.end.orbit.dist * aim.s);
function after(dt) { Veil.draw(renderer, scaleNow(), dt); if (swap) { const f = swap; swap = null; Veil.take(renderer, scaleNow()); f(); } } // changing from one view to the other happens between two pictures: the last one is kept and melts away
function render() { Post.render(world, front, camera, fx, here()); after(tookDt); }
/* Changing the resolution wipes the canvas, so it is only ever done at the start of a frame, right before the picture is drawn again. Done after drawing, it shows as one black frame. */
let last = 0, resized = false;
/* Resolution against frame rate on slow devices. Two things it must not do: go up and down for ever (each time going up fails, the next try waits twice as long), and blur the
   picture for nothing: in low power mode a phone holds every page to 30 frames a second, and fewer pixels do not help. So after each step down it checks that the step paid off */
const pace = { slow: 0, fast: 0, sum: 0, n: 0, wait: 400, since: 1e9, was: 0, limit: 0.03,
  /** how long the last frame took, s. True: change size before the next one */
  tick(dt) {
    this.sum += dt; this.n++; this.since++; if (dt > this.limit) { this.slow++; this.fast = 0; } else { if (dt < 0.019) this.fast++; this.slow = Math.max(0, this.slow - 1); }
    if (this.was && this.since === 32 && scale < 0.75) { const now = this.sum / this.n, was = this.was; this.was = 0; if (was > 0.031 && was < 0.0365 && now > was * 0.94) { this.limit = 0.042; this.slow = 0; scale = Math.min(1, scale / 0.7225); return true; } } // two steps down and no quicker: it is held at 30. Take the pixels back
    if (this.slow > 40 && scale > 0.55) { this.was = this.was || this.sum / this.n; if (this.since < 900) this.wait = Math.min(12000, this.wait * 2); scale *= 0.85; this.reset(); return true; }
    if (this.fast > this.wait && scale < 1) { this.was = 0; scale = Math.min(1, scale / 0.9); this.reset(); return true; }
    if (this.n > 240) { this.sum *= 0.5; this.n *= 0.5; } return false; },
  reset() { this.slow = this.fast = this.sum = this.n = this.since = 0; } };
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000 || 0.016, dt = Math.min(0.05, raw); last = now;
  if (raw < 0.5 && !Galaxy.Map.on && pace.tick(raw)) resized = true; // a long gap is the page coming back, not a slow frame
  if (resized) { resized = false; resize(); }
  if (Galaxy.Map.on) mapFrame(dt); else { step(dt); render(); }
}
function mapFrame(dt) { Galaxy.update(dt, innerWidth, innerHeight, renderer.getPixelRatio()); inwards(dt); Galaxy.render(renderer); after(dt); }

/* Shaders for everything that comes later (lava, waves, blasts, the pieces of a broken world) are built in the first seconds of play: on
   the driver's own threads where the browser can, then drawn once at 8 x 8 pixels, one thing a frame, so none of them stalls the picture later. */
async function warmUp(w, all) {
  const nap = () => new Promise(f => setTimeout(f, 30)), rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); rt.depthTexture = new THREE.DepthTexture(8, 8); rt.depthTexture.type = THREE.UnsignedIntType; // the same formats as the real picture, or the driver would build it all again
  const cam = new THREE.PerspectiveCamera(50, 1, 0.01, camera.far); cam.position.z = 5; cam.updateMatrixWorld();
  {
    const sc = new THREE.Scene(), kit = w.end.warmKit(); sc.add(kit, new THREE.DirectionalLight()); await nap();
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const built = renderer.compileAsync(sc, cam); renderer.setRenderTarget(was); try { await built; } catch (e) { /* it will be built when it is first needed, as before */ }
    for (const o of kit.children) o.visible = false; for (const o of [...kit.children]) { o.visible = true; const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(t); o.visible = false; await nap(); }
    kit.children[0].visible = true; Shadow.warm(renderer, sc); w.end.warmDone(); await nap(); w.Lava.warm(renderer); await nap(); w.Sea.warm(renderer); await nap();
  }
  if (w.rings || w.name === 'mars' || w.name === 'venus') { const sc = new THREE.Scene(); sc.add(new THREE.DirectionalLight()); const g = w.rings ? Ice.warm() : Storms.group; g.traverse(o => { if (o.isMesh) { const q = new THREE.Mesh(o.geometry, o.material); q.frustumCulled = false; sc.add(q); } }); const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const b = renderer.compileAsync(sc, cam); renderer.setRenderTarget(t); try { await b; } catch (e) { /* later */ } }
  if (all) { const sc = new THREE.Scene(); sc.add(new THREE.DirectionalLight()); for (const m of [Trails.mesh, Wash.mesh]) { const q = new THREE.Mesh(m.geometry, m.material); q.frustumCulled = false; sc.add(q); } const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(t); await nap();
    const k = new THREE.Scene(), all_ = new THREE.PerspectiveCamera().copy(cam); all_.layers.enableAll(); const sunny = new THREE.Scene(); sunny.add(new THREE.DirectionalLight()); /* the late layer is drawn without lights, and the number of lights is part of a shader */ const kit = Star.kit().map(m => { const q = new THREE.Mesh(m.geometry, m.material); q.frustumCulled = false; (m.layers.isEnabled(LATE.LAYER) ? k : sunny).add(q); return q; }); renderer.setRenderTarget(rt); const b = Promise.all([renderer.compileAsync(k, all_), renderer.compileAsync(sunny, all_)]); renderer.setRenderTarget(t); try { await b; } catch (e) { /* later */ }
    for (const q of kit) q.visible = false; for (const q of kit) { q.visible = true; const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(q.parent, all_); renderer.setRenderTarget(was); q.visible = false; await nap(); }
    const was = renderer.getRenderTarget(); Post.warm(rt); Sun.bake(renderer, true); renderer.setRenderTarget(was); await nap(); }
  if (all) await Ship.warm(renderer, cam, rt);
  rt.dispose();
}
/** the same for a world made later: nothing it can do should stall the picture the first time. Not awaited in the middle of a jump */
let warming = Promise.resolve(); const warmWorld = w => { warming = warming.then(() => window.__ef && window.__ef.warm).then(() => warmUp(w, false)).catch(e => console.warn('warm-up', e)); return Promise.resolve(); };
let failed = null;
async function start() {
  let done = 0; const total = 9, tick = () => { $('bar').firstElementChild.style.width = (++done / total) * 100 + '%'; };
  try {
    setupWorlds({ renderer, scene: world, end: makeDestroy, warm: w => warmWorld(w) }); const got = Promise.all([EARTH.raise(tick), Sun.init(tick), Ship.init(tick), Orbs.init()]); const [{ cloud }] = await got;
    Post.ring = Star.Front.Front; Post.bendShip = c => Ship.bendAt(c); Post.shadeShip = c => { if (state.mode !== 'flight' || Ship.inside || Scope.z > 1.25 || Zoom.S > 2) return false; Ship.bendAt(c); return true; }; Post.init(renderer, cloud); resize();
  } catch (err) { $('loadMsg').textContent = 'Could not start: ' + err.message; console.error(err); return; }
  bindStick();
  $('bMode').onclick = () => setMode(state.mode === 'flight' ? 'strike' : 'flight');
  $('bView').onclick = () => { Ship.inside = !Ship.inside; Ship.lookX = Ship.lookY = 0; $('bView').textContent = Ship.inside ? 'Outside' : 'Cockpit'; if (!Jump.on) Ship.snapCamera(); };
  $('bFire').onclick = () => { fireFromShip(); Sound.whoosh(0.22, 1.0); };
  { const b = $('bSound'), show = () => { b.classList.toggle('mute', Sound.muted); b.setAttribute('aria-label', Sound.muted ? 'Sound is off' : 'Sound is on'); b.setAttribute('aria-pressed', String(!Sound.muted)); }; b.onclick = () => { Sound.toggle(); show(); }; show(); }
  $('weap').addEventListener('click', e => { const w = e.target.dataset.w; if (!w) return; weapon = w; if (w === 'throwstar') { const k = new THREE.Scene(); for (const m of Star.warmPair()) { const q = new THREE.Mesh(m.geometry, m.material); k.add(q); } renderer.compileAsync(k, camera).catch(() => {}); tip('Tap ' + aim.the + ' to throw another star at it.'); } if (w === 'slice') tip('Draw a line across ' + aim.the + ' to cut it in two. Use two fingers to turn or zoom.'); for (const b of $('weap').querySelectorAll('[data-w]')) b.classList.toggle('on', b === e.target); });
  $('bRebuild').onclick = () => { const w = here(); w.end.rebuild(); Terra.reset(w); if (Ship.at === w) Ship.reground(); };
  $('bTime').onclick = () => { const t = $('time'); t.hidden = !t.hidden; $('dest').hidden = true; $('bTime').setAttribute('aria-expanded', String(!t.hidden)); timeText(); }; $('tClose').onclick = () => { $('time').hidden = true; }; $('tRate').onclick = e => { if (e.target.dataset.r !== undefined) { Clock.rate = +e.target.dataset.r; timeText(); } }; $('time').addEventListener('click', e => { if (e.target.dataset.t) { timeTo(e.target.dataset.t); $('time').hidden = true; } });
  $('bTerra').onclick = () => { const t = $('terra'); t.hidden = !t.hidden; $('time').hidden = $('dest').hidden = true; if (!t.hidden) terraShow(); }; $('terraClose').onclick = () => { $('terra').hidden = true; }; $('terra').addEventListener('input', e => { if (e.target.dataset.k) aim.want[e.target.dataset.k] = e.target.value / 100; }); $('terra').addEventListener('click', e => { const m = e.target.dataset.m; if (m) { Terra.make(aim, m); terraShow(); } });
  Belt.events.boom = (l, s) => Sound.boom(l, s, 0.45); $('bRock').onclick = () => { if (Ship.rock) { Ship.throttle = 0.3; return; } if (Ship.auto === 'rock') { Ship.auto = null; return; } const r = Belt.pick(Ship.pos, Ship.f); if (!r) { tip('No rock near enough. Fly in among the bigger ones.'); return; } Ship.aimRock = r; Ship.auto = 'rock'; syncAuto(); };
  $('bThrow').onclick = () => Nav.panel($('dest').hidden, (k, w) => hurl(w), CERES, true, true);
  $('bSteer').onclick = () => Nav.panel($('dest').hidden, (k, w) => steer(w), COMET, true, true);
  $('bWorld').onclick = () => { if (state.mode === 'flight' && (Ship.goal() || Jump.wait)) { Jump.wait = null; auto(Ship.auto); } else Nav.panel($('dest').hidden, state.mode === 'flight' ? go : (k, w) => look(w), state.mode === 'flight' ? Ship.at : aim, state.mode === 'flight'); };
  $('bScope').onclick = () => Scope.close(); $('tags').addEventListener('click', e => { const t = e.target.closest('.tag'), w = t && WORLDS.find(q => q.title === t.dataset.w); if (w && !Jump.on) { const near = eye.distanceTo(w.C) / w.R; Scope.at(w, clamp(near * 0.16 * Math.tan(fov * Math.PI / 360), 3, 400)); tip('Pinch to zoom, drag to look round. Tap Zoom to go back.'); } });
  { const b = $('bLens'), show = () => { b.textContent = state.dirty ? 'Lens: dirty' : 'Lens: clean'; b.setAttribute('aria-pressed', String(state.dirty)); }; b.onclick = () => { state.dirty = !state.dirty; try { localStorage.setItem('earthfall-lens', state.dirty ? 'dirty' : 'clean'); } catch (e) { /* not kept */ } show(); }; show(); }
  { const b = $('bFields'), show = () => { b.textContent = state.fields ? 'Magnetic fields: on' : 'Magnetic fields: off'; b.setAttribute('aria-pressed', String(state.fields)); }; b.onclick = () => { state.fields = !state.fields; try { localStorage.setItem('earthfall-fields', state.fields ? 'on' : 'off'); } catch (e) { /* not kept */ } show(); }; show(); }
  { const b = $('bBig'), show = () => { b.textContent = state.big ? 'Larger than life' : 'True size'; b.setAttribute('aria-pressed', String(state.big)); }; b.onclick = () => { state.big = !state.big; try { localStorage.setItem('earthfall-sky', state.big ? 'big' : 'true'); } catch (e) { /* not kept */ } show(); }; show(); }
  { const el = $('mapDrag'), P = new globalThis.Map(); let d0 = 0, m = 0; el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) m = 0; d0 = 0; Galaxy.Map.held = true; }); el.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; m += Math.abs(dx) + Math.abs(dy); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); if (d0) zoomBy(Math.pow(d / d0, 2.2)); d0 = d; m = 99; return; } dragBy(dx, dy); });
    const up = e => { if (!P.delete(e.pointerId)) return; d0 = 0; if (!P.size) Galaxy.Map.held = false; if (m < 9 && !P.size && e.type === 'pointerup' && Galaxy.Map.on) Galaxy.choose(Galaxy.hit(e.clientX, e.clientY)); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => zoomBy(Math.exp(-e.deltaY * 0.003)), { passive: true });
    $('mapZoom').addEventListener('input', e => { const S = NEAREST + e.target.value / 1000 * 19.07; if (Galaxy.Map.on) { Galaxy.Map.home = false; const f = Galaxy.Map.focus; Galaxy.view(f && f.kind === 'world' ? S : Math.max(4.8, S)); Galaxy.Map.held = true; } else { Zoom.hand = true; Zoom.start(S); } }); $('mapZoom').addEventListener('change', () => { Galaxy.Map.held = false; }); $('mapClose').onclick = homewards; $('mapSteps').addEventListener('click', e => { const s = e.target.dataset.s; if (s && !Galaxy.Map.on) { Zoom.hand = false; Zoom.start(+s); } else if (s) { Galaxy.Map.home = false; Galaxy.choose(null); Galaxy.view(+s, +s > 17 ? null : Galaxy.find('Sun')); } }); $('mapFind').addEventListener('change', e => { const t = Galaxy.find(e.target.value); if (t) { Galaxy.view(t.kind === 'star' ? 14.2 : t.kind === 'far' ? 15.6 : t.kind === 'hole' ? Galaxy.CLOSE : 9, t); Galaxy.choose(t); e.target.blur(); } }); $('destMap').onclick = pullBack; }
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
  setMode('flight'); eye.copy(Ship.camPos); WORLDS.forEach(w => w.track()); EARTH.ground.settle();
  $('hud').hidden = false; $('load').style.opacity = 0; setTimeout(() => ($('load').hidden = true), 900);
  const Destroy = EARTH.end, Earth = EARTH.ground, Deform = EARTH.Deform;
  window.__ef = { Storm, Feel, Zoom, Veil, pullBack, homewards, zoomBy, Shed, Swift, Mach, Sound, Wx, visit(name, to) { const P = Exo.plan(Stars.STARS.find(s => s.name === name)); Exo.prepare(P); const w = to === 'gas' ? EXOG : to === 'star' ? SUN : EXO; return w.raise().then(() => { Jump.next = P; landfall(w); return JSON.stringify([w.title, P.size, P.au, P.kind]); }); }, landfall, Galaxy, Exo, Sys, goStar, openMap, mapFrame, Belt, hurl, Scope, Star, Neb, Terra, Clock, timeTo, Light, share, Sun, Comet, steer, noiseInfo, squashInfo, squashTest, Post, renderer, V3, THREE, eye, camera, WORLDS, look, here, face(target) { Ship.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(Ship.pos, target, Ship.pos.clone().sub(Ship.at.C).normalize())); Ship.snapCamera(); },
    place(lat, lon, alt, w = EARTH) { const d = new V3(Math.cos(lat * Math.PI / 180) * Math.cos(lon * Math.PI / 180), Math.cos(lat * Math.PI / 180) * Math.sin(lon * Math.PI / 180), Math.sin(lat * Math.PI / 180)); const h = w.R + w.groundAt(d) + alt; Ship.pos.copy(w.outw(d)).multiplyScalar(h).add(w.C); Ship.at = w; Ship.landed = false; Ship.speed = 0; Ship.snapCamera(); },
    step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }, render, settle: () => { WORLDS.forEach(w => w.track()); made().forEach(w => w.ground.settle()); }, raise: async i => { await WORLDS[i].raise(); WORLDS[i].track(); WORLDS[i].ground.settle(); }, Ship, state, Destroy, Earth, Post, fx, setMode, auto, go, Jump, Nav, Skyfall, Trails, Ice, Storms, Sound, makeSound, sunPos, fire: (w, d) => here().end.Weapons[w](d || here().eye.clone().normalize()), fireFromShip, Deform,
    info: () => ({ alt: Ship.alt, spd: Ship.speed, regime: Ship.regime(), auto: Ship.auto, landed: Ship.landed, patches: here().ground.stats.patches, building: here().ground.stats.building, phase: here().state.phase, integ: here().state.integ, vis: Post.vis }) };
  window.__ef.warm = new Promise(f => setTimeout(() => warmUp(EARTH, true).catch(e => console.warn('warm-up', e)).then(f), 600));
  window.__ef.warm.then(() => { new THREE.TextureLoader().load('assets/milkyway.webp', t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; sky.material.uniforms.tMw.value = milky = t; }); if (!MANUAL) setTimeout(() => MOON.raise().catch(() => {}), 1500); }); // once you are flying: the galaxy, then the Moon
  if (!MANUAL) requestAnimationFrame(frame);
}
start();
