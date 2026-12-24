// Weapons and the end of the world. Everything here acts on the one Earth (earth.js + deform.js): an impact
// adds a crater to the deformation record, the terrain rebuilds around it, and it is there from orbit and from
// the ground alike. When integrity runs out, cracks open, then the planet bursts into rock-smasher shards.
import * as THREE from 'three';
import { R, MOBILE, V3, sunDir, clamp, rand, flat, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, GLOW, LATE } from './world.js';
import { Ship } from './ship.js';
import { makeThrust } from './thrust.js';
import { makeEntry } from './entry.js';
import { Lamp, hit as felt } from './skyfall.js';
import * as Trails from './trails.js';
import { makeCollide } from './collide.js';
import { makeSlice } from './slice.js';
import { soften } from './gasfx.js';
import { clone as cloneModel } from 'three/addons/utils/SkeletonUtils.js';
import { makeCore } from './core.js';
import { makeCutter } from './cutter.js';
import * as Jag from './jag.js';
import { makeSmoke } from './smoke.js';
import { makeBillow } from './billow.js';
import { makeDoom } from './doom.js';
import { makeSkyglow } from './skyglow.js';
import { makeRuin } from './ruin.js';
import { makeEmbers } from './embers.js';
import { S as SHADE, SHADE_V, SHADE_F, LAYER } from './shadow.js';
import { dent, ballHitsMesh, rayHitsMesh, Debris, Dust } from './shards.js';
import { ROCK_GLSL, tRock } from './pom.js';
import { STRIDE, generateRock } from './vendor/rock-smasher/js/rock.js';

const SUNW = { value: sunDir }; // for things that turn: their shaders take the light into their own frame
export function makeDestroy(B) {
const { eye, state, Deform, Fire, Weather, Lava } = B, Earth = B.ground, Core = makeCore(eye), Cutter = makeCutter(B), Smoke = makeSmoke(B), Billow = makeBillow(B.eye), Embers = makeEmbers(B.eye), TOP = R + B.top; // Earth: the ground of this world, whichever it is

const group = new THREE.Group(); group.scale.setScalar(B.s); // lives in the world scene; positions are camera-relative
const orbit = { yaw: 0, pitch: 0.3, dist: R * 3.4, q: new THREE.Quaternion() };
const _a = new V3(), _b = new V3(), _m = new THREE.Matrix4();
const items = []; // things in flight: { update(dt) -> false when done }
const rel = (obj, p) => obj.position.subVectors(p, eye);

const glow = (r, g, b) => new THREE.ShaderMaterial({ userData: { late: true }, uniforms: { ...LATE.U, uK: { value: 1 }, uCol: { value: new V3(r, g, b) } }, transparent: true, depthWrite: false, ...GLOW, side: THREE.DoubleSide,
  vertexShader: LOG_PARS_V + `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv=uv; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; gl_Position=projectionMatrix*mv; ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN, vV; void main(){ ` + LOG_F + ` if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; float f=pow(abs(dot(normalize(vN),normalize(vV))),1.5); gl_FragColor=vec4(uCol*uK*f,1.0); }` });
/** a beam: a white-hot core in a coloured sheath. It covers what is behind it instead of only adding light, so it looks the same over black space,
    bright cloud and burning ground. BEAM_W: the sheath is this much wider than the core */
const BEAM_W = 3.4, beamGeo = new THREE.CylinderGeometry(BEAM_W, BEAM_W, 1, 28, 1, true);
const beamMat = (r, g, b) => new THREE.ShaderMaterial({ userData: { late: true }, uniforms: { ...LATE.U, uK: { value: 1 }, uCol: { value: new V3(r, g, b) }, uTm: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.FrontSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: LOG_PARS_V + `varying vec3 vN, vV, vA; void main(){ vN=normalMatrix*normal; vA=(modelViewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; gl_Position=projectionMatrix*mv; ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; uniform vec3 uCol; varying vec3 vN, vV, vA; void main(){ ` + LOG_F + ` if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
    vec3 A=normalize(vA), V=normalize(vV-A*dot(vV,A)); float f=clamp(dot(normalize(vN),V),0.0,1.0), x=sqrt(1.0-f*f);          // x: how far off the axis, 0 to 1
    float k=min(uK,1.6), core=1.0-smoothstep(${(0.62 / 3.4).toFixed(3)},${(1.25 / 3.4).toFixed(3)},x), sheath=pow(1.0-x,1.7)*0.88*min(k,1.0); vec3 hue=uCol/max(uCol.r,max(uCol.g,uCol.b));
    vec3 c=hue*sheath*1.35; float a=sheath; float ca=core*min(k,1.0); c=mix(c,mix(mix(hue,vec3(1.0),0.30)*1.5,mix(hue,vec3(1.0),0.85)*2.3,1.0-smoothstep(0.0,0.24,x))*(0.7+0.4*k),ca); a=mix(a,1.0,ca); gl_FragColor=vec4(c,a); }` });
// meteors and asteroids: rock-smasher's boulder generator for the shape, parallax-tool rock for the surface
const rockMat = new THREE.ShaderMaterial({ uniforms: { tRock, uSun: SUNW, uHot: { value: 0 }, uKind: { value: 5 }, uVel: { value: new V3(0, 0, 1) } },
  vertexShader: LOG_PARS_V + `uniform vec3 uSun; varying vec3 vO, vNo, vN, vVo, vLo; void main(){ vO=position; vNo=normal; mat3 M3=mat3(modelMatrix); vN=M3*normal; vVo=(cameraPosition-(modelMatrix*vec4(position,1.0)).xyz)*M3; vLo=uSun*M3; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + ROCK_GLSL + `uniform vec3 uVel; uniform float uHot, uKind; varying vec3 vO, vNo, vN, vVo, vLo;
void main(){ ` + LOG_F + ` vec3 Vo=normalize(vVo), Lo=normalize(vLo); Rk rk=rkMat(vO,normalize(vNo),Vo,Lo,uKind,0.75,0.075); // rock-smasher material with parallax (pom.js)
  float lead=max(dot(normalize(vN),normalize(uVel)),0.0);                       // the face ploughing through the air glows
  vec3 col=rockLit(rk,Vo,Lo,uKind,clamp(0.35+uHot,0.0,1.0),0.12)+mix(vec3(2.5,0.5,0.06),vec3(4.0,2.4,1.0),lead)*pow(lead,1.5)*uHot*(0.5+0.9*(1.0-rk.h));
  gl_FragColor=vec4(col,1.0); }` });
const rockGeos = [];
function rockGeo() {
  if (!rockGeos.length) for (let i = 0; i < 4; i++) { const g = generateRock({ form: 'boulder', curve: 1, seed: 11 + i * 37, size: 2, detail: MOBILE ? 14 : 20, facets: 8 + i * 2, cut: 0.55, sharp: 0.7, lumps: 0.4, rough: 0.45, elong: 0.15 + 0.12 * i, flat: 0.15 });
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.position, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3)); b.setIndex(new THREE.BufferAttribute(g.index, 1)); rockGeos.push(b); }
  return rockGeos[(Math.random() * rockGeos.length) | 0];
}
const light = new THREE.DirectionalLight(0xfff0dd, 3); if (B.first) group.add(light, light.target, new THREE.AmbientLight(0x334466, 0.6));

const camQ = new THREE.Quaternion();
function cameraUpdate(camera) {
  orbit.pitch = clamp(orbit.pitch, -1.45, 1.45); orbit.dist = clamp(orbit.dist, R * 1.25, R * 118); /* further out the star map takes over (main.js) */
  const cp = Math.cos(orbit.pitch); _a.set(Math.cos(orbit.yaw) * cp, Math.sin(orbit.yaw) * cp, Math.sin(orbit.pitch)).multiplyScalar(orbit.dist);
  B.setEye(_a); camera.quaternion.setFromRotationMatrix(_m.lookAt(_a, _b.set(0, 0, 0), _b.set(0, 0, 1))); camQ.copy(camera.quaternion); if (!B.first) camera.quaternion.premultiply(B.Q);
}
function startOrbitFrom(p) { const d = p.clone().normalize(); orbit.yaw = Math.atan2(d.y, d.x) + 0.5; orbit.pitch = clamp(Math.asin(d.z) * 0.6 + 0.15, -1, 1); orbit.dist = R * 3.4; }
/** point on the Earth under a screen ray (unit direction), or null */
const groundR = (x, y, z) => R + Earth.heightAt(x, y, z, 0.05);
/** where a ray meets the ground as it is now, holes and all: a direction from the planet's middle, or null */
function pick(origin, dir) { dir = B.inw(dir);
  if (state.phase === 'gone' || state.phase === 'cut') return null; const top = TOP, b = origin.dot(dir), h = b * b - origin.lengthSq() + top * top; if (h < 0) return null; const far = -b + Math.sqrt(h); let t = Math.max(0, -b - Math.sqrt(h)), last = t; if (far < 0) return null;
  const p = new V3(), above = t => { p.copy(origin).addScaledVector(dir, t); const r = p.length() || 1; return r - groundR(p.x / r, p.y / r, p.z / r); };
  for (let i = 0; i < 260 && t <= far; i++) { const h = above(t); if (h <= 0) { let lo = last, hi = t; for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; if (above(m) > 0) lo = m; else hi = m; } above(hi); return p.normalize(); } last = t; t += Math.max(6, h * 0.35); }
  return null; }
/** a ball of radius r at p against the ground: the direction where it touches, or null. Its middle and six points
    round it are tested, so a rock clips the rim or the wall of a hole on its way down */
function touch(p, r) {
  const l = p.length(); if (l - r > TOP && !shields.length) return null; _t0.copy(p).divideScalar(l); if (shields.length && shielded(_t0) && l - r < SHIELD_R) return _t0.clone();
  if (l - r > TOP) return null; if (l - r * 0.6 < R + Earth.groundAt(_t0)) return _t0.clone();
  _t1.set(_t0.y, -_t0.x, 0.1).cross(_t0).normalize(); for (let k = 0; k < 6; k++) { _t2.copy(_t1).applyAxisAngle(_t0, k * 1.0472).multiplyScalar(r * 0.8).add(p); const q = _t2.length(); _t2.divideScalar(q); if (q < R + Earth.groundAt(_t2)) return _t2.clone(); }
  return null; }
const _t0 = new V3(), _t1 = new V3(), _t2 = new V3();
const gnd = dir => dir.clone().multiplyScalar(R + Earth.groundAt(dir)); // the point on the ground in a direction, as the ground is now
/** where a beam from `from` aimed at the ground under `dir` really ends: the floor of whatever has been dug there. Down a hole that goes right through, it carries on until it meets a wall or comes out the far side */
function beamEnd(from, dir) {
  const p = gnd(dir); if (!Deform.tunnels.length || Deform.inTunnel(_be.copy(p).setLength(Math.min(p.length(), R * 0.5))) < 0) return p;
  const d = p.clone().sub(from).normalize(), q = p.clone(); for (let i = 0; i < 260; i++) { q.addScaledVector(d, 60); const l = q.length(); if (l > R + 200) return q.addScaledVector(d, R * 5); if (Deform.inTunnel(q) >= 0) continue; if (l < R + Earth.groundAt(_be.copy(q).divideScalar(l))) return q; }
  return q; }
/** can a beam get from a to b without going through ground? */
function clearWay(a, b) { const len = a.distanceTo(b); for (let i = 1; i <= 34; i++) { const back = 40 + (i / 34) ** 1.6 * Math.min(len, R * 2.2); if (back >= len) break; _be.copy(b).lerp(a, back / len); const l = _be.length(); if (l > TOP) continue; if (Deform.inTunnel(_be) >= 0) continue; if (l < R + Earth.groundAt(_be.divideScalar(l)) - 25) return false; } return true; }
const _be = new V3(), _bf = new V3();
const HOMEW = B; // in the beams, B is the beam
let lift = 1; // how far below the eye a held beam starts: closer in when the rim of a deep hole is in the way

const HEALTH = 5; // how much punishment the planet takes (1 = the old amount)
// fire eats the ground (fire.js) and the one deformation record hands that to the terrain and the ship
if (!B.gas) Deform.extra = (x, y, z, lo, la) => Fire.meltAt(x, y, z, lo, la);
if (B.gas) soften(B); else Fire.onMelt = (dir, ang) => { Deform.melted = true; Deform.maxCut = Math.max(Deform.maxCut, 120); Earth.invalidate(_a.set(dir.x, dir.y, dir.z), ang); };
function hurt(amount) { if (state.phase !== 'alive') return; state.integ = Math.max(0, state.integ - amount / HEALTH); if (state.integ < 1e-6) { state.integ = 0; state.phase = 'cracking'; crackT = -(ignite = 5.2 * (1 - 0.5 * Math.min(1, Fire.burning))); Fire.eat = false; if (!plan) planFracture(); } }
/** a shockwave over the ground (waves.js): size is how far it runs, km. from: where it starts. k: how strong */
function shock(dir, size, col = [1, 0.42, 0.1], k = 0.8, from = size * 0.1) { B.Waves.hit(dir, from / R, Math.min(3.0, size / R), k, col, 1); }
/** the blast as it reaches the camera: a ripple across the whole screen, by how big the hit is and how near it is */
function boom(dir, km, extra = 1) { const p = gnd(dir), near = Math.max(p.distanceTo(eye) - km, km * 0.5), hidden = p.dot(_a.copy(eye).sub(p)) < 0 ? 0.45 : 1; B.Waves.pulse(p, Math.min(1.05, Math.pow(km / near * 7.5, 0.6)) * (km / near < 0.004 ? 0 : 1) * extra * hidden); }
/** fire and soot thrown up by a hit (billow.js) */
function fireball(dir, size) { Billow.hit(gnd(dir), dir, size, clamp(0.55 + size / 900, 0.55, 1.5)); }
/** something hit the ground: dig the crater, scorch the surroundings, flash, shake */
function impactAt(dir, radiusKm, damage, depthKm = radiusKm * 0.2, gouge = false) {
  if (shielded(dir)) { shieldHit(dir); return; }
  if (state.phase === 'gone') return;
  hitDir.copy(dir); let at = dir; felt(B, dir, radiusKm * 0.5); Earth.blackout(dir, clamp(radiusKm * 7 + 450, 500, 4200)); // the lights go out far round it
  if (gouge) { const floor = Deform.sample(dir.x, dir.y, dir.z, _hs).cut; // ground already torn open: this one rips out a bite beside the last, wider rather than deeper
    if (floor > 250) { at = side(dir, radiusKm * rand(0.45, 0.8) / R); radiusKm *= rand(0.7, 1.05); depthKm *= clamp(1 - floor / 5200, 0.05, 1); } }
  const c = Deform.add(at, radiusKm, depthKm, state.t, false, gouge); if (!gouge && !c.through && Deform.sample(dir.x, dir.y, dir.z, _hs).cut > R * 0.95) Deform.dig(c, R * 2, state.t); c.sea = Earth.isSea(dir); // the last of the way: it comes out the other side
  if (c.through && !c.tube) { c.tube = true; Earth.addTunnel(c); }
  if (radiusKm > 30) Deform.mold(at, radiusKm * 2.2, depthKm * 0.35, state.t).sea = c.sea; // the ground round the hole sags into it, and these dents add up
  B.Sea.hit(at, radiusKm); if (radiusKm > 0.8) B.Lava.hit(at, radiusKm, gouge ? 1.2 : 1); Earth.invalidate(at, (radiusKm * (radiusKm > 545 ? 5.3 : 3.7)) / R);
  Fire.ignite(dir, Math.max(0.03, (radiusKm * 1.5) / R), 1, state.t); // the crater and its rim catch at once
  if (gouge) Fire.bleed(at, radiusKm * 1.3 / R, 1.5, state.t, { fuel: 4, sea: true, tau: 11 }); // the planet cracker sets half the planet alight, sea and all
  else if (radiusKm > 25) Fire.bleed(at, radiusKm * 1.3 / R, 0.05 + radiusKm * 3.6 / R, state.t, { fuel: 1.5 + radiusKm / 400, tau: 5 + radiusKm / 130 }); // from there it bleeds outwards, further the bigger the hit
  if (radiusKm > 30) { Earth.scarAt(dir, radiusKm, 1, 1); Earth.scarAt(dir, radiusKm * 2.2, 0.35, 0.5); } // the orbit-scale mark
  fireball(dir, radiusKm * 1.3); shock(dir, gouge ? R * 3 : radiusKm * 9, undefined, gouge ? 1.3 : clamp(0.45 + radiusKm / 700, 0, 1.1), radiusKm * 0.8); Weather.hit(dir, radiusKm); boom(dir, radiusKm);
  if (B.gas) { for (let k = 0; k < 14; k++) { const d = _b.randomDirection().addScaledVector(dir, 0.9).normalize(); Billow.add(_a.copy(gnd(dir)).addScaledVector(d, radiusKm * 0.5), _e.copy(d).multiplyScalar(rand(160, 620)), radiusKm * 0.12, radiusKm * rand(0.25, 0.6), rand(1.6, 3.6), rand(0.35, 0.9), 1.1, rand(0.5, 1.3)); } }
  else if (radiusKm > 30 && state.phase === 'alive') { const D = rubble(), n = Math.min(MOBILE ? 14 : 26, 6 + radiusKm / 25); // blocks of crust thrown out of the hole
    for (let k = 0; k < n; k++) { const d = _b.randomDirection().addScaledVector(dir, 1.1).normalize(); D.spawn(_a.copy(dir).multiplyScalar(R + 20 + Math.max(-R * 0.9, Earth.groundAt(dir))).addScaledVector(d, radiusKm * 0.5), _e.copy(d).multiplyScalar(rand(90, 330)), Math.min(210, radiusKm * rand(0.07, 0.24)), 1); } }
  const near = clamp(1 - (eye.distanceTo(gnd(dir)) - radiusKm) / (radiusKm * 40 + 200), 0, 1); // how much the camera feels it
  state.shake = Math.max(state.shake, 0.7 * near); hurt(damage);
}

// w: beam width, r: radius on the ground (km), dig: narrow bore, mold: the wide dent round it (km/s)
const BEAMS = {
  laser: { col: [6, 1.2, 0.5], w: 1, r: 150, dig: 1100, mold: 130, fire: 0.06, hurt: 0.02 }, powerful: { col: [6, 3, 0.7], w: 1.9, r: 250, dig: 1300, mold: 210, fire: 0.09, hurt: 0.033 }, mega: { col: [6, 4, 1.6], w: 3.2, r: 380, dig: 1500, mold: 300, fire: 0.13, hurt: 0.05 },
  cryo: { col: [1.6, 4, 6], w: 1.4, r: 170, dig: 0, mold: 70, cold: true, hurt: 0.01 }, arc: { col: [1.8, 3, 6], w: 0.8, r: 90, dig: 0, mold: 420, fire: 0.04, hurt: 0.02, jag: 0.09 }
};
// shields: one over the whole planet, or domes over a patch. While one is up, nothing you fire there reaches the ground
const SHIELD_R = R * 1.06, shields = [];
const shielded = dir => shields.some(s => !s.dir || s.dir.dot(dir) > s.cos);
function shieldHit(dir) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), glow(1.2, 3.4, 5)); m.quaternion.setFromUnitVectors(new V3(0, 0, 1), dir); group.add(m); const p = dir.clone().multiplyScalar(SHIELD_R * 1.004); let t = 0;
  items.push({ update(dt) { t += dt / 0.9; m.scale.setScalar(900 * (0.15 + t)); rel(m, p); m.material.uniforms.uK.value = (1 - t) * (1 - t); if (t >= 1) { group.remove(m); return false; } } }); }
function raiseShield(dir, ang, secs, col) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40, 0, Math.PI * 2, 0, ang), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uCol: { value: new V3(...col) }, uT: { value: 0 }, uEdge: { value: ang } }, transparent: true, depthWrite: false, ...GLOW, side: THREE.FrontSide,
    vertexShader: LOG_PARS_V + `varying vec3 vP, vN, vV; void main(){ vP=position; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; gl_Position=projectionMatrix*mv; ` + LOG_V + `}`,
    fragmentShader: LOG_PARS_F + `uniform float uK, uT, uEdge; uniform vec3 uCol; varying vec3 vP, vN, vV; void main(){ ` + LOG_F + ` float f=1.0-abs(dot(normalize(vN),normalize(vV))), th=acos(clamp(normalize(vP).y,-1.0,1.0));
  float bands=smoothstep(0.9,1.0,abs(sin(th*26.0-uT*1.5)))*0.12, edge=uEdge<3.0 ? smoothstep(uEdge-0.05,uEdge,th) : 0.0; gl_FragColor=vec4(uCol*(0.05+pow(f,3.0)*0.8+bands+edge)*uK,1.0); }` }));
  m.frustumCulled = false; m.renderOrder = 5; if (dir) m.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir); group.add(m); const S = { dir: dir && dir.clone(), cos: Math.cos(ang) }; shields.push(S); let t = 0;
  items.push({ update(dt) { t += dt; m.position.copy(eye).negate(); m.scale.setScalar(SHIELD_R); m.material.uniforms.uT.value = t; m.material.uniforms.uK.value = Math.min(1, t * 2, Math.max(0, (secs - t) / 1.5));
    if (t > secs || state.phase !== 'alive') { shields.splice(shields.indexOf(S), 1); group.remove(m); return false; } } });
}
// a jagged bolt between two points, for the ion storm and the plasma orb
function bolt(a, b, w, col, life) { const g = new THREE.Group(), n = 9, pts = [], d = b.clone().sub(a), L = d.length(); for (let i = 0; i <= n; i++) pts.push(a.clone().addScaledVector(d, i / n).addScaledVector(new V3().randomDirection(), i && i < n ? L * 0.06 : 0));
  const mat = glow(...col); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(cyl, mat), v = pts[i + 1].clone().sub(pts[i]), l = v.length(); m.frustumCulled = false; m.position.copy(pts[i]).addScaledVector(v, 0.5).sub(a); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), v.normalize()); m.scale.set(w, l, w); g.add(m); }
  group.add(g); let t = 0; items.push({ update(dt) { t += dt / life; rel(g, a); mat.uniforms.uK.value = (1 - t) * (0.6 + 0.4 * Math.random()); if (t >= 1) { group.remove(g); return false; } } }); }
const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
// a ship of the fleet: the Dagger model on its own node, sized in km
function craft(km) { if (!Ship.model) return null; const n = new THREE.Group(), m = cloneModel(Ship.model); m.traverse(o => { o.frustumCulled = false; }); m.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(m), s = box.getSize(new V3()); n.add(m); m.position.set(0, 0, 0); n.scale.setScalar(km / Math.max(s.x, s.y, s.z)); m.add(makeThrust(1.6)); group.add(n); return n; }
const _hs = { cut: 0, rim: 0, burn: 0, r: 0 };
/* The planet cracker blows out a huge ragged crater and splits the crust round it. The fissures are not decoration: the break-up
   is planned when the first cracker charges, and they run along the planned break lines (where the nearest two fracture sites are equally
   far), fork where three pieces meet, and send thinner cracks into the pieces along the lines where those will break again. So the planet
   comes apart along the cracks you watched open. Each further shot carries them on from where they stopped. */
const keyOf = (own, a, b) => own + ':' + Math.min(a, b) + ':' + Math.max(a, b);
const setOf = own => own < 0 ? plan.sites : plan.kidsOf[own];
function near2(S, p, out) { let a = -1, b = -1, da = 1e9, db = 1e9; for (let i = 0; i < S.length; i++) { const q = S[i], d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2; if (d < da) { b = a; db = da; a = i; da = d; } else if (d < db) { b = i; db = d; } } out.a = a; out.b = b; out.da = da; return out; }
const _n1 = { a: 0, b: 0, da: 0 }, _n2 = { a: 0, b: 0, da: 0 }, _pn = new V3(), _pt = new V3(), _pj = new V3();
/** a tip on the line between pieces a and b, heading roughly along h; null if that line is already open */
function tipOn(own, a, b, p, h, left, w) { const k = keyOf(own, a, b); if (plan.open.has(k)) return null; plan.open.add(k); return { own, a, b, p: p.clone(), h: h.clone(), left, w, kid: [-1, -1] }; }
function follow(T, step) { // one step along the line, held on it
  const S = setOf(T.own), A = S[T.a], B = S[T.b]; _pn.set(A[0] - B[0], A[1] - B[1], A[2] - B[2]); const L = _pn.length() || 1e-6, c = (A[0] * A[0] + A[1] * A[1] + A[2] * A[2] - B[0] * B[0] - B[1] * B[1] - B[2] * B[2]) / (2 * L); _pn.divideScalar(L);
  _pt.crossVectors(T.p, _pn); if (_pt.lengthSq() < 1e-8) return false; _pt.normalize(); if (_pt.dot(T.h) < 0) _pt.negate(); T.h.copy(_pt); T.p.addScaledVector(_pt, step).normalize();
  for (let k = 0; k < 3; k++) { const e = T.p.dot(_pn) - c; _pj.copy(_pn).addScaledVector(T.p, -_pn.dot(T.p)); const q = _pj.lengthSq(); if (q < 1e-4) return false; T.p.addScaledVector(_pj, -e / q).normalize(); }
  return true; }
function crackCrust(dir) {
  if (shielded(dir)) { shieldHit(dir); return; } if (state.phase !== 'alive') return;
  impactAt(dir, 1400, 1.25, 2700, true); if (state.phase === 'gone') return; if (!plan) planFracture();
  const STEP = 0.0105, tips = []; let acc = 0, begun = false, waited = 0;
  const begin = () => { begun = true; const P = plan; P.idle.splice(0).forEach(T => { T.left = T.own < 0 ? rand(0.5, 0.9) : rand(0.2, 0.45); tips.push(T); }); // the ones that had stopped run on
    const across = new V3(dir.y, -dir.x, 0.05).cross(dir).normalize(), turn0 = Math.random() * 6.28, n = 7;
    for (let i = 0; i < n; i++) { const h = across.clone().applyAxisAngle(dir, turn0 + i * 6.283 / n), ax = _a.crossVectors(dir, h).normalize().clone(), p = new V3().fromArray(Jag.plan(dir.x, dir.y, dir.z, 1, [])); near2(P.sites, p, _n1); let o = _n1.a, k = near2(P.kidsOf[o], p, _n2).a; // walk out until a line is crossed
      for (let s = 0; s < 90; s++) { p.applyAxisAngle(ax, STEP).normalize(); const o2 = near2(P.sites, p, _n1).a; let hitOwn = -2, a, b;
        if (o2 !== o) { if (!P.open.has(keyOf(-1, o, o2))) { hitOwn = -1; a = o; b = o2; } o = o2; k = near2(P.kidsOf[o], p, _n2).a; }
        else if (k >= 0) { const k2 = near2(P.kidsOf[o], p, _n2).a; if (k2 !== k) { if (!P.open.has(keyOf(o, k, k2))) { hitOwn = o; a = k; b = k2; } k = k2; } }
        if (hitOwn < -1) continue; const S = setOf(hitOwn), t = _b.set(S[a][0] - S[b][0], S[a][1] - S[b][1], S[a][2] - S[b][2]).cross(p).normalize().clone(), left = hitOwn < 0 ? rand(0.55, 0.95) : rand(0.25, 0.5), w = hitOwn < 0 ? 1 : 0.6;
        const T = tipOn(hitOwn, a, b, p, t, left, w); if (T) { tips.push(T, { ...T, p: p.clone(), h: t.clone().negate(), kid: [-1, -1] }); } break; } } };
  items.push({ update(dt) { if (state.phase === 'gone' || !plan) return false; if (!plan.parts) { Cutter.tick(); return (waited += dt) < 20; } if (!begun) begin(); acc = Math.min(acc + dt * 0.5, STEP * 5); // radians a second
    while (acc >= STEP) { acc -= STEP;
      for (let i = tips.length - 1; i >= 0; i--) { const T = tips[i], S = setOf(T.own); if (!follow(T, STEP)) { tips.splice(i, 1); continue; } T.left -= STEP;
        const N = near2(S, T.p, _n1), third = N.a !== T.a && N.a !== T.b ? N.a : -1; let end = false;
        if (T.own >= 0 && near2(plan.sites, T.p, _n2).a !== T.own) end = true; // ran out of its piece
        else if (third >= 0) { end = true; for (const [x, z] of [[T.a, T.b], [T.b, T.a]]) { const q = S[z], away = _b.copy(T.p).multiplyScalar(q[0] * T.p.x + q[1] * T.p.y + q[2] * T.p.z).sub(_a.set(q[0], q[1], q[2])).normalize(); // two lines go on from where three pieces meet, each away from the piece it leaves behind
            const F = tipOn(T.own, x, third, T.p, away, T.left, T.w * (x === T.a ? 1 : 0.85)); if (F) (F.left > 0.02 ? tips : plan.idle).push(F); } }
        cut(T, STEP);
        if (T.own < 0 && !end) [T.a, T.b].forEach((o, s) => { const K = plan.kidsOf[o]; if (K.length < 2) return; const k = near2(K, T.p, _n2).a; if (T.kid[s] >= 0 && k !== T.kid[s]) { const q = plan.sites[o], F = tipOn(o, T.kid[s], k, T.p, _b.set(q[0], q[1], q[2]).sub(_a.copy(T.p).multiplyScalar(q[0] * T.p.x + q[1] * T.p.y + q[2] * T.p.z)).normalize(), rand(0.15, 0.45), T.w * 0.55); if (F) (T.left > 0.05 ? tips : plan.idle).push(F); } T.kid[s] = k; }); // a line inside one of the two pieces starts here
        if (end) tips.splice(i, 1); else if (T.left <= 0) { tips.splice(i, 1); plan.idle.push(T); } } }
    if (tips.length) state.shake = Math.max(state.shake, 0.35); return tips.length > 0; } });
}
/** open the ground at the tip of a crack: a molten trench on land, a glow through the water at sea */
function cut(T, step) {
  const thin = T.w * Math.min(1, T.left * 4 + 0.25), r = 30 + 32 * thin, p = _c1.fromArray(Jag.real(T.p.x, T.p.y, T.p.z, 1, [])); // the line as it really runs over the ground, jags and all
  const off = _c2.copy(_pn).multiplyScalar(r * 1.3 / R), wet = Earth.isSea(p) || Earth.isSea(_b.copy(p).add(off).normalize()) || Earth.isSea(_b.copy(p).sub(off).normalize());
  if (wet) { Earth.scarAt(p, r * 1.45, 0, 0, 1); return; } // water holds no trench: the split sea bed glows up through it and fades
  Deform.mold(p, r, (120 + 450 * thin) * clamp(1 - Deform.sample(p.x, p.y, p.z, _hs).cut / 4200, 0.05, 1), state.t); Earth.invalidate(p, r * 2.4 / R); Earth.scarAt(p, r * 1.5, 0.25, 0.3, 1); if (Math.random() < 0.05) Fire.ignite(p, 0.02, 0.6, state.t);
}
const _c1 = new V3(), _c2 = new V3();
const _m4 = new THREE.Matrix4(), sst = x => x * x * (3 - 2 * x);
const jitter = (dir, ang) => new V3().randomDirection().multiplyScalar(ang * Math.random()).add(dir).normalize();
const side = (dir, ang) => { const a = new V3().randomDirection().cross(dir).normalize(); return dir.clone().applyAxisAngle(a, ang); }; // a point that far away, any way round
const later = (s, fn) => items.push({ update(dt) { if ((s -= dt) > 0) return; fn(); return false; } });
// the glowing disc of matter falling into a black hole
const diskMat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, ...GLOW, side: THREE.DoubleSide, vertexShader: LOG_PARS_V + `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + `uniform float uT; varying vec2 vP; void main(){ ` + LOG_F + ` float r=length(vP), a=atan(vP.y,vP.x)+uT*2.2/(r*r+0.12)*0.35+log(r)*3.0, k=(r-0.42)/0.58, s=0.55+0.25*sin(a*3.0+r*20.0)+0.2*sin(a*5.0-r*47.0);
    gl_FragColor=vec4(mix(vec3(3.6,2.6,1.7),vec3(1.6,0.35,0.05),smoothstep(0.0,0.6,k))*s*smoothstep(0.0,0.08,k)*pow(1.0-k,1.6),1.0); }` });
/** set the fire of re-entry round a falling body: where it is, which way it goes, how big, how hot */
function ablaze(f, p, v, size, k) { f.set(k); if (k <= 0.015) return; rel(f.mesh, p); f.mesh.quaternion.setFromUnitVectors(_ez, v); f.mesh.scale.setScalar(size); }
const _ez = new V3(0, 0, 1);
const Weapons = {
  /** a small rock, for craters you can fly down and look at (about 8 km across) */
  meteor(dir, from) { this.asteroid(dir, from, rand(1.2, 2), 0.004); },
  asteroid(dir, fromPoint, sizeKm, damage = 0.07) {
    const m = new THREE.Mesh(rockGeo(), rockMat.clone()); m.material.uniforms.tRock = tRock; m.material.uniforms.uSun = SUNW; m.material.uniforms.uKind.value = [5, 5, 7, 6, 4, 1, 2, 0][(Math.random() * 8) | 0]; m.frustumCulled = false;
    const size = sizeKm || rand(160, 260), vis = size < 10 ? 0.08 : size; m.scale.setScalar(vis); group.add(m); // a meteor is drawn bigger than life so it can be seen
    const fire = makeEntry('ball'); group.add(fire.mesh); const km = size * B.s, trail = B.air ? Trails.open(size < 10 ? { w: 0.05, grow: 0.04, life: 30, step: 0.04 } : { w: km * 0.3, grow: km * 0.05, life: 14, step: 0.04 }) : null, wp = new V3();
    const side = new V3().randomDirection().cross(dir).normalize(), from = fromPoint ? fromPoint.clone() : dir.clone().multiplyScalar(R * 2.6).addScaledVector(side, R * 1.4), to = dir.clone().multiplyScalar(R + Earth.groundAt(dir)); let t = 0; const spin = new V3().randomDirection();
    items.push({ update(dt) { t += dt / 2.4; const p = _a.copy(from).lerp(to, t * t); rel(m, p); m.rotateOnAxis(spin, dt * 2); const v = _b.copy(to).sub(from).normalize();
      const hot = clamp((1.75 - p.length() / R) * 2.1, sizeKm && sizeKm < 10 ? 0.8 : 0, 1) * (B.air ? 1 : 0); /* the air is drawn thicker than life, so the fire has time to build */ m.material.uniforms.uHot.value = hot; m.material.uniforms.uVel.value.copy(v); ablaze(fire, p, v, Math.max(vis * 1.05, p.distanceTo(eye) * 0.004), hot); if (hot > 0.02) { B.toWorld(p, wp); if (trail) trail.add(wp, hot * 1.2); Lamp.sky(wp, (size < 10 ? 260 : 100 * km * km) * hot, size < 10 ? 2.5 : km * 1.5); } 
      const H = struck(p, size < 10 ? size : size * 0.9, v, size) || (state.phase !== 'gone' && touch(p, size < 10 ? size * 0.3 : size)); // it lands where it meets the ground, not where it was aimed
      if (H || t > 1.7) { group.remove(m); m.material.dispose(); fire.free(); if (trail) trail.end(); if (H === true) return false; impactAt(H || dir, size * (size > 30 ? 3.0 : 2.2), damage, size > 30 ? size * 0.85 : undefined); return false; } } });
  },
  /** hold to burn, drag to carve: call every frame with the point under the finger */
  laser(dir, dt, camera, kind = 'laser') {
    if (!this.beam) { this.beam = new THREE.Mesh(beamGeo, beamMat(6, 1.2, 0.5)); this.beam.frustumCulled = false; group.add(this.beam); }
    const B = this.beam; B.visible = !!dir; if (!dir) return;
    const K = BEAMS[kind] || BEAMS.laser; if (K.jag) dir = jitter(dir, K.jag); B.material.uniforms.uCol.value.set(...K.col);
    const stopped = shielded(dir), floor = gnd(dir), start = k => _bf.copy(eye).addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.25 * k).addScaledVector(_b.set(0.25, 0, -1).applyQuaternion(camQ), orbit.dist * 0.05);
    let want = 1; if (!stopped && floor.length() < R - 40) for (const k of [1, 0.7, 0.45, 0.25, 0.12]) { want = k; if (clearWay(start(k), floor)) break; } lift += (want - lift) * Math.min(1, dt * 8);
    const from = start(lift).clone(), hit = stopped ? dir.clone().multiplyScalar(SHIELD_R) : beamEnd(from, dir);
    const bw = (30 + 8 * Math.sin(state.t * 50)) * K.w; if (!stopped) hit.addScaledVector(_a.copy(hit).sub(from).normalize(), bw * 4); const d = hit.clone().sub(from), len = d.length(); /* it runs on a little under the ground, so the ground itself cuts it off */ B.position.copy(from).addScaledVector(d, 0.5).sub(eye); B.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); B.scale.set(bw, len, bw);
    if (state.phase === 'gone') return; if (stopped) { if (Math.random() < dt * 8) shieldHit(dir); return; }
    { const s = 420 * HOMEW.s * K.w, c = K.col, m = Math.max(...c); Lamp.sky(HOMEW.toWorld(_a.copy(dir).multiplyScalar(floor.length() + 260 * K.w), new V3()), 1.5 * s * s * (0.85 + 0.15 * Math.sin(state.t * 47)), s * 0.55, [c[0] / m, c[1] / m, c[2] / m]); } // it lights the land in its own colour
    hitDir.copy(dir); if (Math.random() < dt * 5) shock(dir, K.r * 3.3, K.col.map(v => v / 7), 0.35);
    if (K.dig) { const c = Deform.bore(dir, K.r, K.dig * dt, state.t); if (c.through && !c.tube) { c.tube = true; Earth.addTunnel(c); } }
    if (!K.cold && (this.meltT = (this.meltT || 0) - dt) < 0) { this.meltT = 0.4; Lava.hit(dir, K.r * 1.6, 0.8); Fire.bleed(dir, K.fire, K.fire * 2.4, state.t, { fuel: 1.6, tau: 6 }); }
    Deform.mold(dir, K.r * 2.6, K.mold * dt, state.t); Earth.invalidate(dir, (K.r * 4.4) / R); // dragged, it cuts a trench
    if (K.cold) Fire.quench(dir, 0.12, Math.min(1, dt * 0.4)); else { Fire.ignite(dir, K.fire, 3 * dt, state.t); Earth.scarAt(dir, K.r * 1.1, 0.5, 0.25); }
    Weather.hit(dir, K.r * 1.3, 1, true); hurt(K.hurt * dt); state.shake = Math.max(state.shake, 0.08);
  },
  /* ----- the rest of Worldshatter's arsenal, on the one Earth ----- */
  missile(dir, o = {}) {
    const m = new THREE.Mesh(ball, glow(...(o.col || [5, 2.2, 0.6]))); m.frustumCulled = false; group.add(m); m.material.uniforms.uK.value = 1; const fire = makeEntry('ball'); group.add(fire.mesh);
    const side = new V3().randomDirection().cross(dir).normalize(), from = eye.clone().multiplyScalar(0.92).addScaledVector(side, R * 0.5), to = dir.clone().multiplyScalar(R + Earth.groundAt(dir)); let t = -(o.delay || 0);
    items.push({ update(dt) { t += dt / 1.3; m.visible = t > 0; if (t <= 0) return; const p = _a.copy(from).lerp(to, t * t), sz = o.size || 40; rel(m, p); m.scale.setScalar(Math.max(o.size || 40, p.distanceTo(eye) * 0.006)); ablaze(fire, p, _b.copy(to).sub(from).normalize(), m.scale.x * 0.85, clamp((1.75 - p.length() / R) * 2.1, 0, 1) * (B.air ? 1 : 0));
      const H = struck(p, sz, _b.copy(to).sub(from).normalize(), (o.r || 260) * 0.5) || (state.phase !== 'gone' && touch(p, sz * 0.5));
      if (H || t > 1.7) { group.remove(m); fire.free(); if (H !== true) (o.hit || (d => impactAt(d, o.r || 260, o.dmg || 0.04, o.depth || 90)))(H || dir); return false; } } });
  },
  warhead(dir) { this.missile(dir, { r: 330, dmg: 0.06, depth: 130, hit: dir => { impactAt(dir, 330, 0.06, 130); Fire.ignite(dir, 0.16, 1, state.t); } }); },
  cluster(dir) { for (let i = 0; i < 8; i++) this.missile(jitter(dir, 0.085), { r: 110, dmg: 0.012, depth: 45, delay: i * 0.07, size: 24 }); },
  barrage(dir) { for (let i = 0; i < 12; i++) this.missile(jitter(dir, 0.2), { r: 150, dmg: 0.015, depth: 60, delay: i * 0.16, size: 28 }); },
  storm(dir) { for (let i = 0; i < 14; i++) later(i * 0.22, () => this.asteroid(jitter(dir, 0.3), null, rand(35, 80), 0.012)); },
  /** another world, thrown at this one (collide.js). Thrown at itself, it would be its own twin */
  throwmoon(dir) { if (state.phase === 'alive') smash(dir, { map: 'assets/moon_color.webp', r: 1737.4 }); },
  throwmars(dir) { if (state.phase === 'alive') smash(dir, { map: 'assets/mars_color.webp', r: 3389.5 }); },
  throwvenus(dir) { if (state.phase === 'alive') smash(dir, { map: 'assets/venus_color.webp', r: 6051.8 }); },
  comet(dir) { this.asteroid(dir, null, 330, 0.12); },
  moon(dir) { this.asteroid(dir, null, 900, 0.5); },
  burnsky(dir) { if (!Ruin.can) { impactAt(dir, 330, 0.06, 130); return; } this.missile(dir, { col: [5, 2.4, 1.2], size: 80, hit: d => { impactAt(d, 420, 0.05, 220); Ruin.ignite(d.clone()); } }); },
  spinapart(dir) { Ruin.spin(dir.clone()); },
  antimatter(dir) { this.missile(dir, { col: [4, 3.4, 5], size: 70, hit: dir => impactAt(dir, 750, 0.3, 650) }); },
  /** it sits on the surface and swallows the ground round it for seven seconds */
  blackhole(dir) {
    const hole = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: 0, transparent: true })), ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 1, 72, 1), diskMat); ring.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3().randomDirection().multiplyScalar(0.7).add(dir).normalize()); hole.frustumCulled = ring.frustumCulled = false; hole.renderOrder = 6; group.add(ring, hole);
    let t = 0, acc = 0; const at = new V3();
    items.push({ update(dt) { t += dt; const k = Math.min(1, t / 1.2) * Math.min(1, (7.6 - t) / 0.6), g = Deform.sample(dir.x, dir.y, dir.z, _hs).cut; at.copy(dir).multiplyScalar(R - g * 0.85 + 80);
      rel(hole, at); hole.scale.setScalar(Math.max(1, 300 * k)); rel(ring, at); ring.scale.setScalar(Math.max(1, 900 * k)); diskMat.uniforms.uT.value = t;
      if (!shielded(dir)) { Deform.mold(dir, 900, 340 * dt, state.t); hurt(0.05 * dt); Weather.hit(dir, 1100, -1, true); } state.shake = Math.max(state.shake, 0.06); acc += dt; if (acc > 0.2) { acc = 0; Earth.invalidate(dir, (900 * 1.7) / R); Earth.scarAt(dir, 700, 0.3, 0.6); if (Math.random() < 0.6) rubble().spawn(_a.copy(dir).multiplyScalar(R + 500).addScaledVector(_b.randomDirection(), 900), _e.copy(dir).multiplyScalar(-260), rand(40, 110), 0.6); }
      if (t > 7.6) { group.remove(hole, ring); shock(dir, 2600, [1, 0.6, 0.3]); boom(dir, 1000); return false; } } });
  },
  /** a healing missile: for eight seconds the ground round it closes up, fires go out and the planet gets a little strength back */
  heal(dir) {
    this.missile(dir, { col: [0.5, 4, 1.6], hit: dir => { let t = 0, acc = 0, mt = 0; const mv = new V3();
      items.push({ update(dt) { t += dt; mt -= dt; if (mt < 0 && t < 7) { mt = 0.11; const n = side(dir, rand(0, 0.26)); Billow.add(gnd(n).addScaledVector(n, rand(220, 480)), mv.copy(n).multiplyScalar(rand(10, 50)).addScaledVector(_b.randomDirection(), 50), 260, rand(560, 900), rand(2.2, 3.6), -1, 0, 0.6); } acc += dt;
        if (acc > 0.4 && state.phase === 'alive') { acc = 0; Deform.heal(dir, 0.3, 0.2); Fire.quench(dir, 0.3, 0.2); Earth.invalidate(dir, 0.42); state.integ = Math.min(1, state.integ + 0.004); }
        if (t > 8) return false; } }); } });
  },
  /** a small sun: it melts its way in, so it leaves a wide smooth basin and a continent on fire */
  star(dir) {
    const m = new THREE.Mesh(ball, glow(5, 3.4, 1.4)), fv = new V3(); let ft = 0; m.frustumCulled = false; group.add(m);
    const side = new V3().randomDirection().cross(dir).normalize(), from = dir.clone().multiplyScalar(R * 3).addScaledVector(side, R * 1.2), to = gnd(dir).addScaledVector(dir, -R * 0.06); let t = 0, acc = 0, lit = false;
    items.push({ update(dt) { t += dt; const k = Math.min(1, t / 3.2); to.copy(dir).multiplyScalar(R * 0.94 + Earth.groundAt(dir)); const p = _a.copy(from).lerp(to, k * k), sink = Math.max(0, 1 - Math.max(0, t - 3.2) / 4); rel(m, p); m.scale.setScalar(Math.max(1, 520 * sink)); ft -= dt; if (ft < 0 && sink > 0.1) { ft = 0.05; Billow.add(_b.randomDirection().multiplyScalar(380 * sink).add(p), fv.randomDirection().multiplyScalar(520 * sink), 160 * sink, 480 * sink, rand(0.7, 1.4), 1, 1.0); } // flames torn off it
      if (t > 2.6) { acc += dt; const ok = !shielded(dir); if (ok) { Deform.mold(dir, 1000, 330 * dt, state.t); hurt(0.09 * dt); if (!lit) { lit = true; Weather.hit(dir, 1000); } } state.shake = Math.max(state.shake, 0.08); if (acc > 0.2) { acc = 0; if (ok) { Earth.invalidate(dir, (1000 * 1.7) / R); Fire.ignite(dir, 0.3, 0.5, state.t); Earth.scarAt(dir, 900, 0.5, 0.4); } else shieldHit(dir); } }
      if (t > 7.2) { group.remove(m); shock(dir, 3000); boom(dir, 1000); return false; } } });
  },
  /** plasma: no crater, a smooth round scoop */
  plasma(dir) { this.missile(dir, { col: [0.8, 2.6, 6], size: 170, hit: dir => { if (state.phase === 'gone') return; if (shielded(dir)) return shieldHit(dir); Deform.mold(dir, 620, 420, state.t); Weather.hit(dir, 620); boom(dir, 500); Earth.invalidate(dir, (620 * 1.8) / R); Fire.ignite(dir, 0.1, 1, state.t); hurt(0.09); shock(dir, 2200, [0.3, 0.7, 1]);
    for (let i = 0; i < 6; i++) bolt(gnd(dir), gnd(jitter(dir, 0.25)), 14, [1, 2.4, 6], 0.7); } }); },
  /** ten seconds of lightning over a region; each strike bites out a small hollow */
  ion(dir) { for (let i = 0; i < 34; i++) later(i * 0.3 * rand(0.8, 1.1), () => { const d = jitter(dir, 0.24), stop = shielded(d); bolt(jitter(d, 0.05).multiplyScalar(R * 1.17), stop ? d.clone().multiplyScalar(SHIELD_R) : gnd(d), 11, [2.6, 1.6, 6], 0.45); if (stop) return shieldHit(d);
    Deform.mold(d, 190, 75, state.t); Weather.hit(d, 190); Earth.invalidate(d, 340 / R); Fire.ignite(d, 0.04, 0.8, state.t); hurt(0.004); }); },
  /** five Daggers in a V run across the target, bombing as they go */
  wing(dir) {
    const ax = new V3().randomDirection().cross(dir).normalize(), fwd = ax.clone().cross(dir).normalize();
    for (let i = 0; i < 5; i++) { const n = craft(260); if (!n) return; const off = (i - 2) * 0.055, lag = Math.abs(i - 2) * 0.05, base = dir.clone().addScaledVector(ax, off).normalize(); let t = 0, next = -0.32;
      items.push({ update(dt) { t += dt; const a = -0.95 + t * 0.27 - lag, d = _a.copy(base).applyAxisAngle(ax, a), p = _b.copy(d).multiplyScalar(R * 1.09), v = _c.copy(ax).cross(d).normalize(); rel(n, p); n.quaternion.setFromRotationMatrix(_m4.lookAt(_d.set(0, 0, 0), v, d));
        if (a > next && a < 0.32) { next = a + 0.105; const g = d.clone(), up = p.clone(); bolt(up, gnd(g), 9, [6, 2, 0.6], 0.35); later(0.25, () => impactAt(g, 95, 0.006, 42)); }
        if (a > 0.95) { group.remove(n); return false; } } }); }
  },
  /** a warship comes in over the target, charges, and burns a hole for six seconds */
  dread(dir) {
    const n = craft(1500); if (!n) return; const ax = new V3().randomDirection().cross(dir).normalize(), beam = new THREE.Mesh(beamGeo, beamMat(1, 4, 5)); beam.frustumCulled = false; beam.visible = false; group.add(beam); let t = 0;
    items.push({ update(dt) { t += dt; const a = t < 3 ? -1.1 * (1 - sst(t / 3)) : t > 10 ? 1.1 * Math.pow((t - 10) / 3, 2) : 0, d = _a.copy(dir).applyAxisAngle(ax, a), p = _b.copy(d).multiplyScalar(R * 1.42), v = _c.copy(ax).cross(d).normalize(); rel(n, p); n.quaternion.setFromRotationMatrix(_m4.lookAt(_d.set(0, 0, 0), v, d));
      beam.visible = t > 3.6 && t < 9.8; if (beam.visible) { const stop = shielded(dir), lo = stop ? SHIELD_R : _be.copy(beamEnd(_e.copy(dir).multiplyScalar(R * 1.4), dir)).dot(dir) - 200, w = 60 + 10 * Math.sin(t * 40); rel(beam, _e.copy(dir).multiplyScalar((lo + R * 1.4) / 2)); beam.quaternion.setFromUnitVectors(_d.set(0, 1, 0), dir); beam.scale.set(w, R * 1.4 - lo, w);
        if (stop) { if (Math.random() < dt * 6) shieldHit(dir); } else { const c = Deform.bore(dir, 260, 900 * dt, state.t); if (c.through && !c.tube) { c.tube = true; Earth.addTunnel(c); } Deform.mold(dir, 650, 170 * dt, state.t); Weather.hit(dir, 480, 1, true); Earth.invalidate(dir, 1150 / R); Fire.ignite(dir, 0.11, 3 * dt, state.t); hurt(0.05 * dt); state.shake = Math.max(state.shake, 0.06); } }
      if (t > 13) { group.remove(n, beam); return false; } } });
  },
  shield() { if (!shields.some(s => !s.dir)) raiseShield(null, Math.PI, 25, [0.5, 1.5, 2.4]); },
  dome(dir) { raiseShield(dir, 0.42, 30, [2.4, 0.8, 1.9]); },
  /** the planet cracker: a two-second charge, then everything goes */
  /* Drill beam: the cracker's beam in purple. It cuts a straight shaft along your line of sight, through every layer. A line that
     meets the core stops there, and nothing behind the core is touched; any other line comes out the far side. */
  drill(dir) {
    const RHO = 300, hit = gnd(dir), d = hit.clone().sub(eye).normalize(), o = hit.clone().addScaledVector(d, -hit.dot(d)), lim = R - RHO * 1.5; if (o.length() > lim) o.setLength(lim); // never just a scrape along the edge
    const b2 = o.lengthSq(), core = b2 < Core.CORE_R ** 2, s0 = -Math.sqrt(R * R - b2), s1 = core ? -Math.sqrt(Core.CORE_R ** 2 - b2) : -s0, at = s => o.clone().addScaledVector(d, s);
    const from = eye.clone().addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.16).addScaledVector(_b.set(1, 0, 0).applyQuaternion(camQ), orbit.dist * 0.08); // where the beam comes from: just out of view, so it does not cover the picture
    const beams = [0, 1].map(() => { const m = new THREE.Mesh(beamGeo, beamMat(1.5, 0.25, 3.0)); m.frustumCulled = false; group.add(m); return m; }), Y = new V3(0, 1, 0);
    const lay = (m, p, q, w, k) => { const v = _c1.copy(q).sub(p), len = v.length(); m.visible = len > 1 && w > 0.5; if (!m.visible) return; rel(m, _c2.copy(p).addScaledVector(v, 0.5)); m.quaternion.setFromUnitVectors(Y, v.divideScalar(len)); m.scale.set(w, len, w); m.material.uniforms.uK.value = k; };
    const entry = at(s0), CHARGE = 0.9, CUT = 0.8; let t = 0, tube = null, done = false, spark = 0;
    const mouth = (n, out) => { // the ground breaks away round each end
      const sea = Earth.isSea(n); tube.userData.c.mouths.push({ x: n.x, y: n.y, z: n.z, a: RHO / R, r: RHO, sea }); if (sea) B.Sea.hit(n, RHO); else { Deform.add(n, RHO * 1.7, RHO * 0.4, state.t, false, true).clear = true; Lava.hit(n, RHO * 1.7, 0.5); }
      Earth.invalidate(n, RHO * 6 / R); Earth.scarAt(n, RHO * 1.7, 0.8, 0.8); Fire.ignite(n, 0.075, 1, state.t); Fire.bleed(n, 0.07, 0.24, state.t, { fuel: 2 }); shock(n, RHO * 11, [0.6, 0.12, 1.1]); Weather.hit(n, RHO * 1.3); boom(n, RHO);
      const D = state.phase === 'alive' ? rubble() : null; if (D) for (let k = 0; k < (MOBILE ? 9 : 16); k++) { const q = new V3().randomDirection().addScaledVector(n, 1.2).normalize(); D.spawn(_a.copy(gnd(n)).addScaledVector(n, 30).addScaledVector(q, RHO * 0.7), _e.copy(q).multiplyScalar(rand(out ? 160 : 90, out ? 460 : 300)), rand(25, 95), 1); } };
    items.push({ update: dt => { t += dt; if (state.phase === 'gone' && !tube) { beams.forEach(m => group.remove(m)); return false; }
      if (t < CHARGE) { lay(beams[0], from, hit, 10 + 22 * t, 0.5 + 0.35 * Math.sin(t * 45)); beams[1].visible = false; return; }
      const cut = clamp((t - CHARGE) / CUT, 0, 1), fade = Math.max(0, 1 - Math.max(0, t - CHARGE - CUT - 0.5) / 0.7), w = RHO * 0.5 * fade * (1 + 0.1 * Math.sin(t * 60)), front = s0 + (s1 - s0) * cut;
      if (!tube && !done) { if (shielded(dir)) { shieldHit(dir); done = true; t = Math.max(t, CHARGE + CUT + 0.5); } // a shield stops it at the ground
        else { hitDir.copy(dir); const c = Deform.drill(o, d, RHO, s1, state.t); c.core = core ? Core.CORE_R : 0; tube = Earth.addTunnel(c); if (core) Earth.capTunnel(tube, Core.view()); Earth.reachTunnel(tube, s0); mouth(entry.clone().normalize(), false); state.shake = Math.max(state.shake, 0.6); hurt(0.5); } }
      lay(beams[0], from, tube ? entry : hit, w, 1.6 * fade);
      if (tube) { if (!done) { Earth.reachTunnel(tube, front); state.shake = Math.max(state.shake, 0.3); } lay(beams[1], entry, at(cut < 1 ? front : core ? s1 : -s0 + R * 5 * Math.min(1, (t - CHARGE - CUT) * 4)), w * 0.8, 1.6 * fade);
        if (cut >= 1 && !done) { done = true; if (B.gas) { const T = tube, m0 = entry.clone().normalize(), m1 = at(-s0).clone().normalize(); later(6, () => { Earth.closeTunnel(T); B.Gas.hit(m0, RHO * 1.6, 700); if (!core) B.Gas.hit(m1, RHO * 1.6, 700); }); } Earth.reachTunnel(tube, core ? s1 : 1e8); if (!core) mouth(at(-s0).normalize(), true); } }
      if (fade <= 0) { beams.forEach(m => { group.remove(m); m.material.dispose(); }); return false; } } });
  },
  cracker(dir) {
    if (state.phase === 'alive' && !plan && !shielded(dir)) { hitDir.copy(dir); planFracture(); } // the lines it will split along are worked out while it charges
    const m = new THREE.Mesh(beamGeo, beamMat(1.2, 6, 3.6)); m.frustumCulled = false; group.add(m);
    const hit = shielded(dir) ? dir.clone().multiplyScalar(SHIELD_R) : gnd(dir), way = dir.clone(), cam = eye.clone().sub(hit).normalize(), gap = way.angleTo(cam); if (gap < 0.6) { const ax = _a.set(0, 1, 0).applyQuaternion(camQ).clone(); way.copy(cam).applyAxisAngle(ax, -0.6); if (way.dot(dir) < 0.3) way.copy(cam).applyAxisAngle(ax, 0.6); }
    if (hit.length() < R - 40 && !clearWay(_e.copy(hit).addScaledVector(way, R * 8), hit)) { const best = way.clone(); search: for (const off of [0.42, 0.3]) for (let k = 0; k < 8; k++) { best.copy(cam).applyAxisAngle(_a.set(0, 1, 0).applyQuaternion(camQ).applyAxisAngle(cam, k * Math.PI / 4), off); if (clearWay(_e.copy(hit).addScaledVector(best, R * 8), hit)) { way.copy(best); break search; } } } // into a deep hole: come in on a line that clears the rim
    // never down the camera's own line: that would fill the screen with light
    const from = hit.clone().addScaledVector(way, R * 8), bv = new V3(), blocked = shielded(dir); let t = 0, fired = false;
    items.push({ update(dt) { t += dt; const w = t < 2 ? 12 + t * 20 : 420 * Math.max(0, 1 - (t - 2) / 1.6); if (fired && !blocked) hit.lerp(beamEnd(from, dir), Math.min(1, dt * 9)); // it follows the ground down as the crater opens
      const tip = _e.copy(hit); if (!blocked) tip.addScaledVector(bv.copy(hit).sub(from).normalize(), w * 2.5); const len = bv.copy(from).sub(tip).length(); rel(m, _a.copy(from).lerp(tip, 0.5)); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), bv.divideScalar(len)); m.scale.set(w, len, w); m.material.uniforms.uK.value = t < 2 ? 0.4 + 0.3 * Math.sin(t * 30) : 2;
      if (t >= 2 && !fired) { fired = true; crackCrust(dir); }
      if (t > 3.6) { group.remove(m); return false; } } });
  }
};

/* ---------- the end ---------- */
const ball = new THREE.SphereGeometry(1, 48, 32);
/** the end of a world: burning gas bursts out through the gaps between the pieces, first in jets and then in rolling billows that turn to smoke */
function startBlast() {
  if (COLD) { B.Waves.pulse(_a.set(0, 0, 0), 0.45); return; } // nothing burns there: the dust says it all
  _a.set(0, 0, 0); B.Waves.pulse(_a, 1.5); B.Waves.pulse(_a, 1.0, 0.5); // two ripples, one after the other
  const gap = new V3(), p = new V3(), v = new V3(), big = MOBILE ? 50 : 84; let t = 0, due = big;
  const vent = (from, sp, jet, delay) => { if (!chunks || !chunks.length) return; const A = chunks[(Math.random() * chunks.length) | 0]; let best = null, bd = -2; gap.copy(A.off).normalize(); // a gap: halfway between a piece and one of its neighbours
    for (let k = 0; k < 7; k++) { const C = chunks[(Math.random() * chunks.length) | 0]; if (C === A) continue; const d = v.copy(C.off).normalize().dot(gap); if (d > bd && d < 0.995) { bd = d; best = C; } }
    if (best) gap.add(v.copy(best.off).normalize()).normalize(); gap.addScaledVector(v.randomDirection(), 0.12).normalize(); p.copy(gap).multiplyScalar(R * from); v.copy(gap).multiplyScalar(R * sp);
    if (jet) Billow.add(p, v, R * 0.05, R * rand(0.13, 0.22), rand(1.3, 2.4), rand(0.95, 1.25), rand(1.6, 2.8), 1.1, delay); else Billow.add(p, v, R * rand(0.07, 0.12), R * rand(0.24, 0.42), rand(2.2, 4.6), rand(0.75, 1.1), 0, 1.3, delay); };
  for (let i = 0; i < big; i++) vent(rand(0.8, 1.0), i & 1 ? rand(0.9, 1.7) : rand(0.35, 0.8), i & 1, rand(0, 0.35));
  items.push({ update(dt) { t += dt; due += dt * (MOBILE ? 16 : 28) * Math.exp(-t / 2.2); while (due >= big + 1) { due -= 1; vent(rand(0.35, 0.85), rand(0.2, 0.7), Math.random() < 0.35, 0); } if (t > 7) return false; } }); // then what is left inside goes on burning off
}
// where the ship is, for the strike view: a green dot that stays the same size on screen
const marker = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x4dff88 })); marker.visible = false; group.add(marker);
function showShip(where, on) { marker.visible = on; if (!on) return; const pos = B.toLocal(where, _c); marker.position.subVectors(pos, eye); marker.scale.setScalar(marker.position.length() * 0.008 * (1 + 0.25 * Math.sin(state.t * 5))); }
const Doom = makeDoom(B, group), COLD = Doom.cold, END = 9.2; Earth.U.uCold.value = COLD ? 1 : 0; // END: the cracks open for five seconds, then it heaves and holds together a little longer
let ignite = 5.2, crackT = 0, // seconds the fire takes to run round the world; crackT counts up to 0 while it does, then the cracks open
  chunks = null, core = null, goneT = 0, debris = null;
const FAR = R * 22, GM = 7.5e8, MAX_PIECES = MOBILE ? 105 : 220, _c = new V3(); // the core's pull, km3/s2: slow pieces fall back, fast ones escape
function rubble() { if (!debris) { debris = new Debris(group, Earth.U.tGround, SUNW, eye); debris.onEnd = i => { if (dust) dust.puff(_d.fromArray(debris.p, i * 3), _e.fromArray(debris.v, i * 3).multiplyScalar(0.8), debris.size[i] * 3.2); }; // a loose rock ends as dust too, or as a spark in the core
    debris.onSwallow = i => { if (state.phase !== 'gone' || debris.size[i] < 50) return; _d.fromArray(debris.p, i * 3); for (let k = 0; k < 2; k++) Embers.add(_d, _e.copy(_d).normalize().multiplyScalar(rand(80, 420)).addScaledVector(_c.randomDirection(), 200), rand(28, 60), rand(0.8, 2.2)); }; } return debris; }
/* How a piece ends. One that falls into the core is eaten from the side that touches it, in about a second, in fire. One that is left
   to itself crumbles to dust, small ones first. The largest few are left, so there is still something to fly through. */
const KEEP = 7, ends = { core: 0, dust: 0 };
function doom(P, secs, hot, dir) { if (P.doom) return; ends[hot > 0.5 ? 'core' : 'dust']++; P.splitAt = 1e9; P.doom = { t: 0, k: 0, secs, hot, spit: 0, dir: dir.clone(), D: new THREE.Vector4() }; }
function lastOf(P) { let bigger = 0; for (const Q of chunks) if (Q !== P && !Q.doom && Q.rad >= P.rad) bigger++; return bigger < KEEP; }
/** false once it is gone */
function eaten(P, dt) { const d = P.doom; d.t += dt; d.k = d.t / d.secs; if (d.k >= 1) return false; if (d.k > 0.35) P.m.layers.disable(LAYER); // no shadow any more
  if (d.hot > 0.5) d.dir.copy(P.off).normalize().negate(); const l = _w.copy(d.dir).applyQuaternion(_qi.copy(P.m.quaternion).invert()).multiplyScalar(R / P.rad); d.D.set(l.x, l.y, l.z, l.dot(P.c));
  P.m.scale.setScalar(1 - 0.22 * d.k * d.k); d.spit += dt * (d.hot > 0.5 ? 16 : 26) * clamp(P.rad / 1500, 0.5, 2);
  while (d.spit >= 1) { d.spit -= 1; const k = ((Math.random() * P.nv) | 0) * 3; _w.set(P.pos[k], P.pos[k + 1], P.pos[k + 2]).applyQuaternion(P.m.quaternion); const out = _w2.copy(_w).normalize(); _w.add(P.off);
    if (d.hot > 0.5) { const n = _d.copy(P.off).normalize(); if (_w.dot(n) > Core.CORE_R + P.rad * 0.7) continue; _w.setLength(Math.max(_w.length(), Core.CORE_R * 1.01)); // where it meets the core
      Billow.add(_w, _e.copy(n).multiplyScalar(rand(150, 520)).addScaledVector(_c.randomDirection(), 260), P.rad * 0.10, P.rad * rand(0.22, 0.42) + 60, rand(0.7, 1.5), rand(0.8, 1.15), Math.random() < 0.4 ? 1.3 : 0, 1.6); for (let i = 0; i < 3; i++) Embers.add(_w, _e.copy(n).multiplyScalar(rand(120, 700)).addScaledVector(_c.randomDirection(), 300), rand(32, 80), rand(1.4, 3.6)); }
    else { dust.puff(_w, _e.copy(P.v).addScaledVector(out, rand(20, 110)), P.rad * rand(0.16, 0.3) + 60); if (crumbs && Math.random() < 0.5) crumbs.spawn(_w, _e.copy(P.v).addScaledVector(out, rand(30, 160)).addScaledVector(_c.randomDirection(), 40), rand(18, 70), Math.max(0, 0.6 - goneT / 14), rand(0.6, 1.6)); } }
  return true; }
/** each piece shares one material, so what is its own is set just before it is drawn */
function dress() { const d = this.userData.P.doom, near = eye.distanceTo(this.userData.P.off) < this.userData.P.rad * 1.6; this.material = d || near || Deform.tunnels.length ? chunkMat : chunkQuick; /* from the next frame on */ const U = chunkMat.uniforms, k = d ? Math.max(1e-4, d.k) : 0; if (U.uGone.value === k) return; U.uGone.value = k; if (d) { U.uGoneHot.value = d.hot; U.uGoneD.value.copy(d.D); } chunkMat.uniformsNeedUpdate = chunkQuick.uniformsNeedUpdate = true; }
function shatter(P) { if (P.doom) return; if (P.gen < 5 && P.part.nTri > 24 && chunks.length < MAX_PIECES) { P.kidSites = P.gen < 2 ? P.kidSites : null; P.splitAt = 0; } }
function burst(at, n, vel, count, heat) { // rubble thrown from a point of impact
  for (let k = 0; k < count; k++) { const d = new V3().randomDirection().addScaledVector(n, 0.3).normalize(); debris.spawn(_d.copy(at).addScaledVector(d, 40), _e.copy(vel).addScaledVector(d, rand(40, 220)), rand(40, 170), heat, rand(3.5, 10)); } }
const _d = new V3(), _e = new V3();
const chunkMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { ...Earth.U, ...SHADE, tRock, uSunW: SUNW, /* in the open, not in the world's own frame: a piece is turned back from there */ uOff: { value: new V3() }, uCrack: { value: 1 }, uHot: { value: 1 }, uWarm: { value: 1 }, uSkinCool: { value: 0 }, uGone: { value: 0 }, uGoneHot: { value: 0 }, uGoneD: { value: new THREE.Vector4() } },
  vertexShader: LOG_PARS_V + SHADE_V + `attribute float aSkin, aBurn; attribute vec3 aQ; uniform vec3 uSunW; varying vec2 vUv; varying vec3 vQ, vNo, vVo, vLo; varying float vSkin, vBurn; void main(){ vUv=uv; vSkin=aSkin; vBurn=aBurn; mat3 M3=mat3(modelMatrix); vNo=normal; vec4 wp4=modelMatrix*vec4(position,1.0); vSh=(uShM*wp4).xyz; vVo=(cameraPosition-wp4.xyz)*M3; vLo=uSunW*M3; vQ=aQ; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
  // The outside of a piece is drawn by the very shader that drew the ground (Earth.GROUND_GLSL), from the same textures,
  // fire, scars and depth of damage, so nothing changes when the planet comes apart. A piece turns, so the light is
  // turned into its own space: gSun stands in for uSun.
  fragmentShader: LOG_PARS_F + Earth.GROUND_GLSL.replace('uniform vec3 uSun, uOff;', 'uniform vec3 uOff; vec3 gSun;').replace(/\buSun\b/g, 'gSun') + `
` + SHADE_F + `
uniform float uHot, uWarm, uSkinCool, uGone, uGoneHot; uniform vec4 uGoneD; // uGone: how much of this piece has been eaten, 0 to 1. uGoneD: which side goes first (doom)
void worn(inout vec3 c, inout float g, float rim){ vec3 e=vec3(4.5,1.35,0.18)*rim*rim*uGoneHot; c=mix(c,vec3(0.17,0.14,0.12)*(0.25+max(c.g,0.0)*2.0),rim*0.6*(1.0-uGoneHot))+e; g+=e.r; }
varying vec2 vUv; varying vec3 vQ, vNo, vVo, vLo; varying float vSkin, vBurn;
void main(){ if(bored(vQ*${R}.0)) discard;
  float rim=0.0; if(uGone>0.0){ float k=0.62*(0.6*vno(vQ*11.0)+0.4*vno(vQ*34.0))+0.38*(0.5-0.5*clamp(dot(vQ,uGoneD.xyz)-uGoneD.w,-1.0,1.0)), at=mix(0.06,0.93,uGone); if(k<at) discard; rim=smoothstep(0.085,0.0,k-at); }
  ` + LOG_F + ` gSun=normalize(vLo); gShade=sunShade();   /* holes drilled through the planet go through its pieces */
  if(vSkin>0.5){ vec3 up=normalize(vQ), Vs=normalize(vVo), Ns=normalize(vNo);
    // the burning skin sets, patch by patch, into a charred crust: glowing cracks between the plates at first, then cold
    float ck=smoothstep(0.0,0.17,uSkinCool*1.2-0.55*vno(up*5.0)-0.40*vno(up*19.0)); /* narrow, as where it turns both skins are worked out */ vec3 c=vec3(0.0); float g=0.0;
    if(ck<0.996){ c=shadeGround(vUv,Ns,up,vQ*${R}.0,0.0,length(vVo),Vs,max(vSkin-1.0,0.0)*${R}.0,clamp(vBurn,0.0,1.0)); g=gEm; }
    if(ck>0.004){ gEm=0.0; Rk rk=rkMat(vQ,Ns,Vs,gSun,0.0,3.1,0.085); rk.sh*=gShade; rk.alb*=mix(1.0,0.45+0.5*vno(up*11.0),1.0-rk.hot); float ht=clamp(1.25-uSkinCool*1.45+0.35*(vno(up*7.0)-0.5),0.0,1.0)*(1.0-smoothstep(0.86,1.0,uSkinCool)); vec3 k=rockLit(rk,Vs,gSun,0.0,ht,0.05); c=mix(c,k,ck); g=mix(g,gEm,ck); }
    if(rim>0.0) worn(c,g,rim); gl_FragColor=vec4(c,1.0+g); return; }
  // fracture faces: rock-smasher materials with parallax (pom.js), in layers by depth: broken crust, basalt, plates of
  // magma crust with molten cracks, and obsidian shot through with molten veins near the core. The cracks cool from white-orange to dull bronze.
  vec3 face=vec3(0.0);
  { float depth=1.0-length(vQ), nz=vno(vQ*7.0); vec3 Vo=normalize(vVo), Lo=normalize(vLo);
    float layer=depth>0.34+0.1*nz ? 1.0 : depth>0.10+0.08*nz ? 0.0 : depth>0.035+0.03*nz ? 5.0 : 6.0;
    Rk rk=rkMat(vQ,normalize(vNo),Vo,Lo,layer,2.6,0.095); rk.sh*=gShade;   // deep relief: it stands in for the triangles the piece does not have
    float heat=clamp(uHot*1.1+uWarm*smoothstep(0.08,0.4,depth),0.0,1.0);
    face=rockLit(rk,Vo,Lo,layer,heat,0.06)+vec3(1.5,0.32,0.04)*uHot*smoothstep(0.03,0.5,depth)*(0.05+1.5*pow(1.0-rk.h,2.5))*step(0.5,layer); }   // heat stays in the hollows, so the relief shows
  if(rim>0.0) worn(face,gEm,rim); gl_FragColor=vec4(face,1.0+gEm); }`
});
const chunkQuick = flat(chunkMat); chunkQuick.fragmentShader = chunkQuick.fragmentShader.replace(/if\(bored\(vQ\*[^;]*;/, '').replace(/if\(uGone>0\.0\)\{ float k=[^\n]*\n/, '\n'); // whole pieces, seen from outside: what is hidden is not shaded (world.js: FLAT_V)
/* The planet breaks the way rock-smasher breaks a rock (its fracture code, unmodified): Voronoi sites crowd
   round the point of impact, so shards are small there and big far away; and the first big pieces go on
   breaking as they fly apart. */
let hitDir = new V3(1, 0, 0);
const N1 = 20, N2 = 100;
/** wear a piece down at a point (km, piece space) and remember it, so it is still there when the piece breaks */
function bite(P, at, rr, depth) { if (!dent(P, at, rr, depth)) return false; P.dents.push({ at: at.clone().divideScalar(R).add(P.c), rr, depth }); if (P.dents.length > 40) P.dents.shift(); return true; }
/** the same at a point in the world: the nearest bit of the piece's surface gives way */
const _qi = new THREE.Quaternion(), _w = new V3(), _w2 = new V3();
const toPiece = (P, p, out) => out.copy(p).sub(P.off).applyQuaternion(_qi.copy(P.m.quaternion).invert());
function biteAt(P, p, rr, depth) { toPiece(P, p, _w); if (ballHitsMesh(P, _w, rr * 2, _w2)) bite(P, _w2, rr, depth); }
/** a projectile against the wreckage: ball against triangles. It gouges the piece, knocks it, and breaks it. True if it hit */
function struck(p, r, v, power) {
  if (!chunks || state.phase !== 'gone') return false;
  for (const P of chunks) { if (P.doom || P.off.distanceTo(p) > P.rad + r) continue; toPiece(P, p, _w); if (!ballHitsMesh(P, _w, r, _w2)) continue;
    const at = _w2.clone(), world = at.clone().applyQuaternion(P.m.quaternion).add(P.off), n = world.clone().sub(P.off).normalize(); bite(P, at, Math.max(500, power * 3), Math.min(P.rad * 0.35, power * 1.6));
    P.v.addScaledVector(v, 90 + power * 0.6); P.w = Math.min(1.2, P.w + 0.2); burst(world, n, P.v, 12, 1); flashAt(world, Math.min(900, 200 + power * 2)); for (let i = 0; i < 5; i++) dust.puff(world, _e.copy(P.v).addScaledVector(n, rand(30, 160)).addScaledVector(_d.randomDirection(), 60), rand(150, 320)); if (power > 90) shatter(P); return true; }
  return false; }
/** which piece is under the finger, and where: a point in the world, or null */
function pickPiece(origin, dir) { dir = B.inw(dir); if (!chunks) return null; let best = Infinity; const ray = new THREE.Ray();
  for (const P of chunks) { if (P.doom) continue; _w.copy(P.off).sub(origin); const k = _w.dot(dir); if (k < 0 || _w.lengthSq() - k * k > P.rad * P.rad) continue; toPiece(P, origin, ray.origin); ray.direction.copy(dir).applyQuaternion(_qi); const d = rayHitsMesh(P, ray); if (d < best) { best = d; best_.P = P; } }
  return best < Infinity ? { P: best_.P, at: origin.clone().addScaledVector(dir, best) } : null; }
const best_ = { P: null };
/** fire at a piece of the wreckage: a rock from beside the camera, led to where the piece will be */
function shootPiece(hit, size = 160) { const m = new THREE.Mesh(rockGeo(), rockMat.clone()); m.material.uniforms.tRock = tRock; m.material.uniforms.uSun = SUNW; m.material.uniforms.uHot.value = 0.6; m.frustumCulled = false; m.scale.setScalar(size); group.add(m);
  const T = 1.1, p = eye.clone().addScaledVector(new V3().randomDirection(), 700).addScaledVector(_a.copy(hit.at).sub(eye).normalize(), 900), v = hit.at.clone().addScaledVector(hit.P.v, T).sub(p).divideScalar(T), vn = v.clone().normalize(); let t = 0; m.material.uniforms.uVel.value.copy(vn);
  items.push({ update(dt) { t += dt; let hitIt = false; const n = Math.max(1, Math.ceil(v.length() * dt / (size * 1.5))); for (let i = 0; i < n && !hitIt; i++) { p.addScaledVector(v, dt / n); hitIt = struck(p, size, vn, size); } rel(m, p); m.rotateX(dt * 3); if (hitIt || t > 4) { group.remove(m); m.material.dispose(); return false; } } }); }
/** a beam held on a piece: it eats in, and now and then the piece gives */
function burnPiece(hit, dt) { if (!hit) return; hit.P.burnT = (hit.P.burnT || 0) + dt; hit.P.bAcc = (hit.P.bAcc || 0) + dt; if (hit.P.bAcc < 0.1) return; hit.P.bAcc = 0; biteAt(hit.P, hit.at, 520, 70); dust.puff(hit.at, hit.P.v, 160); if (Math.random() < 0.3) burst(hit.at, _d.copy(hit.at).sub(hit.P.off).normalize(), hit.P.v, 2, 1); if (hit.P.burnT > 2.2) { hit.P.burnT = 0; shatter(hit.P); } }
function beamPiece(hit, dt, camera, kind) { const B = Weapons.beam; if (!hit) { if (B) B.visible = false; return; } if (!B) { Weapons.laser(new V3(1, 0, 0), 0, camera, kind); return; }
  const K = BEAMS[kind], from = eye.clone().addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.25), d = hit.at.clone().sub(from), len = d.length(), bw = 34 * K.w; B.visible = true; B.material.uniforms.uCol.value.set(...K.col); B.position.copy(from).addScaledVector(d, 0.5).sub(eye); B.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); B.scale.set(bw, len, bw); burnPiece(hit, dt * K.w); }
/* wear: pieces crumble as they go. Each crumb leaves a small bite behind it, and within a second or two is dust */
let dust = null, crumbs = null, wear = 0;
function crumble(dt) {
  wear += dt * (MOBILE ? 135 : 210) * (0.2 + Math.exp(-goneT / 18)); let bites = MOBILE ? 3 : 5, n = Math.min(5, wear | 0); wear = Math.min(wear - n, 5);
  while (n-- > 0 && chunks.length) { let P = chunks[(Math.random() * chunks.length) | 0]; const Q = chunks[(Math.random() * chunks.length) | 0]; if (Q.rad > P.rad) P = Q; if (P.doom) continue;
    let k = 0, far = -1; for (let i = 0; i < 3; i++) { const q = ((Math.random() * P.nv) | 0) * 3, d = P.pos[q] ** 2 + P.pos[q + 1] ** 2 + P.pos[q + 2] ** 2; if (d > far) { far = d; k = q; } } // corners and edges go first
    const at = _w.set(P.pos[k], P.pos[k + 1], P.pos[k + 2]).clone(), size = rand(22, 80), out = _d.copy(at).normalize().applyQuaternion(P.m.quaternion), world = _e.copy(at).applyQuaternion(P.m.quaternion).add(P.off);
    crumbs.spawn(world, _c.copy(P.v).addScaledVector(out, rand(25, 130)).addScaledVector(_b.randomDirection(), 30), size, Math.max(0, 0.7 - goneT / 14), rand(0.7, 1.9)); if (Math.random() < 0.5) dust.puff(world, _c, size * 3);
    if (bites-- > 0) bite(P, at, Math.max(380, P.rad * rand(0.14, 0.3)), P.rad * rand(0.03, 0.085) + 15); }
  crumbs.update(dt, GM, Core.CORE_R * 0.97); dust.update(dt);
}
function pieceFromSoup(part, parent) {
  const J = part.jag, nv = J.nv, c = new V3(J.c.x, J.c.y, J.c.z), rest = new V3(J.rest.x, J.rest.y, J.rest.z), uv = J.uv; part.jag = null; // made by cut.js
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(J.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(J.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSkin', new THREE.BufferAttribute(J.skin, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(J.q, 3)); g.setAttribute('aBurn', new THREE.BufferAttribute(J.burn, 1));
  const m = new THREE.Mesh(g, chunkMat); m.frustumCulled = false; m.layers.enable(LAYER); group.add(m);
  const P = { m, part, c, rest, off: new V3(), v: new V3(), spin: new V3().randomDirection(), w: rand(0.05, 0.4), gen: parent ? parent.gen + 1 : 1, splitAt: 1e9, rad: J.rad, pos: J.pos, nv, shed: Math.random(), safe: 0, dents: [] };
  if (parent) { P.safe = goneT + 0.8; // a child starts where it sat inside its parent, and is pushed off from the parent's middle
    m.quaternion.copy(parent.m.quaternion); const d = c.clone().sub(parent.c).multiplyScalar(R).applyQuaternion(parent.m.quaternion);
    P.off.copy(parent.off).add(d); P.v.copy(parent.v).addScaledVector(d.normalize(), rand(60, 260)); P.w = parent.w * rand(0.8, 2.2);
  } else { P.off.copy(c).multiplyScalar(R); const out = rest.clone().normalize(), facing = Math.max(0, out.dot(hitDir)); P.v.copy(out).multiplyScalar(rand(500, 1500) * (0.35 + rest.length()) * (1 + facing)).addScaledVector(new V3().randomDirection(), 220); }
  if (parent) for (const D of parent.dents) { const at = D.at.clone().sub(c).multiplyScalar(R); if (at.length() < P.rad + D.rr) bite(P, at, D.rr, D.depth); } // the wear on the parent stays on its pieces
  m.position.subVectors(P.off, eye); m.userData.P = P; m.onBeforeRender = dress; g.boundingSphere = new THREE.Sphere(new V3(), P.rad * 1.1); m.frustumCulled = !!parent; // the first ones must reach the graphics card before they show // in place from its first frame
  P.dieAt = goneT + (2.2 + 34 * P.rad / R) * rand(0.7, 1.35);
  if (P.gen < 3 && part.nTri > (P.gen === 1 ? 30 : 160)) { P.splitAt = goneT + (P.gen === 1 ? rand(0.4, 2.2) : rand(1.2, 3.6)); if (P.gen > 1) askKids(P); }
  return P;
}
/* The break-up is decided the moment the planet starts to fail, not when it bursts. The same Voronoi sites
   are handed to the terrain shader, which draws the glowing cracks exactly where the pieces will part:
   wide cracks between the first pieces, finer ones where those pieces will break again.
   The pattern is repeatable (the same fatal hit gives the same cracks) but never uniform: sites crowd round
   the hit, so cells are small there and large on the far side, and each piece breaks its own way. */
let plan = null, flooding = null;
const EDGE = MOBILE ? 0.27 : 0.18, FINE = MOBILE ? 0.065 : 0.045; // how coarse the pieces are, in planet radii: the roughness you see comes from parallax, not from triangles
function planFracture() {
  const base = new THREE.IcosahedronGeometry(1, MOBILE ? 4 : 6), bp = base.attributes.position.array, nTri = bp.length / 9, soup = new Float32Array(nTri * 3 * STRIDE); base.dispose();
  for (let v = 0; v < nTri * 3; v++) { const x = bp[v * 3], y = bp[v * 3 + 1], z = bp[v * 3 + 2]; soup.set([x, y, z, x, y, z, 0, 0, 0, x, y, z], v * STRIDE); } // last three: where the point sits in the whole planet
  const seed = 1 + (Math.round(hitDir.x * 40) * 73856093 ^ Math.round(hitDir.y * 40) * 19349663 ^ Math.round(hitDir.z * 40) * 83492791) % 99991; // from where the fatal hit landed
  plan = { sites: null, kidsOf: null, open: new Set(), idle: [], parts: null, jags: null, ver: -1, asked: -1, wait: 0 };
  Cutter.run('plan', { soup, nTri, hit: hitDir.clone().multiplyScalar(0.92).toArray(), seed, n1: Math.min(N1, MOBILE ? 18 : 20), n2: N2, per: 5 }, r => { if (!plan) return; plan.parts = r.parts; plan.sites = r.sites; plan.kidsOf = r.sites.map((_, i) => r.kids.filter(q => q[3] === i));
    const U = Earth.U; r.sites.forEach((q, i) => U.uS1.value[i].set(q[0], q[1], q[2])); [...r.kids].sort((p, q) => p[3] - q[3]).forEach((q, i) => U.uS2.value[i].set(q[0], q[1], q[2], q[3])); let at = 0; for (let i = 0; i < 20; i++) { U.uKid.value[i * 2] = at; at += r.kids.filter(q => q[3] === i).length; U.uKid.value[i * 2 + 1] = at; } U.uN1.value = r.sites.length; }); // sorted by piece, so the shader looks only at the sites of the piece it is in
}
// The pieces are cut from the planet as it stands, damage and all, while the cracks open; if it is hit again meanwhile they are
// cut again. The burst waits for a set that is up to date, so nothing changes shape at that moment.
function prepare(dt) { Cutter.tick(); if (!plan) planFracture(); if (!plan.parts) return; plan.wait -= dt; if (plan.asked === Deform.version || plan.wait > 0) return; const ver = plan.asked = Deform.version; plan.wait = 0.4; Cutter.sync();
  Cutter.run('build', { parts: plan.parts.map(p => ({ soup: p.soup, nTri: p.nTri })), edge: EDGE, fine: FINE }, jags => { if (plan) { dropAhead(); plan.jags = jags; plan.ver = ver; } }); }
/* While the cracks open, the first pieces are put together one a frame and sent to the graphics card, drawing nothing yet, and so is
   everything else the burst needs. The burst itself then only has to switch them on. */
function dropAhead() { if (plan && plan.ahead) plan.ahead.forEach(P => { if (P) { group.remove(P.m); P.m.geometry.dispose(); } }); if (plan) plan.ahead = []; }
function makePiece(i) { const p = plan.parts[i]; if (!plan.jags[i]) return null; p.jag = plan.jags[i]; const P = pieceFromSoup(p, null); P.kidSites = p.kidSites; askKids(P); return P; }
function ahead() { if (!plan || !plan.jags || plan.ver !== Deform.version) return; if (!plan.ahead) plan.ahead = [];
  if (plan.ahead.length < plan.parts.length) { const P = makePiece(plan.ahead.length); if (P) { P.m.geometry.setDrawRange(0, 0); P.m.position.copy(P.off).sub(eye); } plan.ahead.push(P); } else if (!debris) rubble(); else if (!dust) { dust = new Dust(group, SUNW, eye, B.s); } else if (!crumbs) makeCrumbs(); }
function makeCrumbs() { crumbs = new Debris(group, Earth.U.tGround, SUNW, eye, MOBILE ? 200 : 400); crumbs.onEnd = i => dust.puff(_d.fromArray(crumbs.p, i * 3), _e.fromArray(crumbs.v, i * 3).multiplyScalar(0.7), crumbs.size[i] * 5); } // a crumb ends as a puff of dust
const ready = () => plan && plan.jags && (plan.ver === Deform.version || crackT > END + 1.6);
function buildChunks() { const A = plan.ahead || []; plan.ahead = null; return plan.parts.map((p, i) => { if (i < A.length) { if (A[i]) { A[i].m.geometry.setDrawRange(0, Infinity); A[i].m.frustumCulled = true; } return A[i]; } return makePiece(i); }).filter(Boolean); }
/** have a piece's own pieces cut ahead of time, so they are there when it breaks */
function askKids(P) { if (P.asked) return; P.asked = true; Cutter.run('split', { soup: P.part.soup, nTri: P.part.nTri, c: P.c.toArray(), kidSites: P.kidSites, edge: EDGE, fine: FINE }, kids => { P.kids = kids; }); }
function splitPiece(P) {
  if (P.kids.length < 2) return [P];
  group.remove(P.m); P.m.geometry.dispose();
  flashAt(P.off, R * 0.12 * Math.cbrt(P.part.nTri / 200));
  return P.kids.map(p => pieceFromSoup(p, P));
}
function flashAt(off, size) { if (COLD) { if (dust) dust.puff(off, _a.copy(off).normalize().multiplyScalar(60), size * 1.6); return; } Billow.crack(off, _a.copy(off).normalize(), size); } // burning gas where a piece breaks
/** while the fire runs round the world: flames leap along its front, and embers rise off everything already burning */
let spit = 0, waft = 0; const _s1 = new V3(), _s2 = new V3();
function burnUp(dt) { if (COLD) return;
  const k = 1 + crackT / ignite;
  if (k < 1) { spit += dt * (MOBILE ? 17 : 30); while (spit >= 1) { spit -= 1; const a = clamp((k - rand(0.04, 0.16)) / 0.74, 0.02, 1) * Math.PI, n = side(hitDir, a); // on the front, all round it
      Billow.add(_s1.copy(gnd(n)).addScaledVector(n, 60), _s2.copy(n).multiplyScalar(rand(180, 520)).addScaledVector(_d.randomDirection(), 160), 110, rand(330, 620), rand(1.1, 2.1), rand(0.7, 1.05), Math.random() < 0.5 ? 1.1 : 0, 1.2); } }
  waft += dt * (MOBILE ? 80 : 200) * clamp(k, 0, 1); while (waft >= 1) { waft -= 1; const n = _s1.randomDirection(); if (n.angleTo(hitDir) > k * Math.PI * 1.2) continue; _s2.copy(n).multiplyScalar(rand(90, 420)).addScaledVector(_d.randomDirection(), 120); Embers.add(n.multiplyScalar(R + 20 + Earth.groundAt(n)), _s2, rand(38, 95), rand(2.2, 5)); } }
/** and off the hot skin of the pieces, for as long as it stays hot */
function shedEmbers(dt) { if (COLD) return;
  const heat = Math.exp(-goneT / 16); if (heat < 0.03 || !chunks.length) return; waft = Math.min(40, waft + dt * (MOBILE ? 130 : 330) * heat);
  while (waft >= 1) { waft -= 1; const c = chunks[(Math.random() * chunks.length) | 0], k = ((Math.random() * c.nv) | 0) * 3; _s1.set(c.pos[k], c.pos[k + 1], c.pos[k + 2]).applyQuaternion(c.m.quaternion); _s2.copy(_s1).normalize().multiplyScalar(rand(40, 260)).addScaledVector(_d.randomDirection(), 130).add(c.v); Embers.add(_s1.add(c.off), _s2, rand(32, 92), rand(2.5, 6.5)); } }
function update(dt, camera) {
  state.shake = Math.max(0, state.shake - dt * 1.2); Skyglow.update(dt); Earth.lamps(dt);
  for (let i = items.length - 1; i >= 0; i--) if (items[i].update(dt) === false) items.splice(i, 1);
  light.position.copy(B.sun).multiplyScalar(10); Core.tick(dt); B.Waves.update(dt); if (B.Gas) B.Gas.update(dt); Earth.coolScars(dt); Earth.setHeat(Deform.list, state.t); if (state.phase !== 'gone') Fire.update(dt, state.t); else Fire.fade(dt); Billow.update(dt, camera); Embers.update(dt, state.t, innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 * camera.projectionMatrix.elements[5] * B.s); if (state.phase === 'alive') flooding = Deform.flood(dt); if (flooding) for (const c of flooding) Earth.invalidate(_a.set(c.x, c.y, c.z), c.a * 2.2);
  for (const c of group.children) if (c.material && c.material.userData.late) c.layers.set(LATE.LAYER);
  Smoke.update(dt, camera, innerHeight * Math.min(devicePixelRatio, 1.5), flooding); flooding = null; if (debris && state.phase !== 'gone') debris.update(dt, 4e8, groundR); // rubble thrown up by impacts falls back
  if (state.phase === 'cracking') {
    crackT += dt; state.crack = clamp(crackT / 5, 0, 1); prepare(dt); ahead(); if (!COLD) Fire.engulf(clamp(1 + crackT / ignite, 0, 1), state.t, false, hitDir); state.shake = Math.max(state.shake, state.crack * (COLD ? 0.5 : 0.8), 0.12); burnUp(dt);
    { const held = clamp((crackT - (END - 0.75)) / 0.6, 0, 1), swell = clamp(crackT / 2.5, 0, 1) * (1 - held); Earth.U.uHeave.value = (COLD ? 34 : 105) * swell * swell * (0.35 + 0.65 * clamp((crackT - 3) / 4, 0, 1)); state.shake *= 1 - 0.7 * held; /* it holds its breath */ Doom.before(state.t, clamp(1 + crackT / ignite, 0, 1), state.crack, held, plan && plan.sites, PX(camera)); if (B.air) state.atmoK = Math.min(state.atmoK, 1 - 0.55 * state.crack); }
    if (crackT > END && ready()) { Earth.U.uHeave.value = 0; if (!COLD) { Fire.engulf(1, state.t, true, hitDir); Fire.upload(); } state.phase = 'gone'; goneT = 0; chunks = buildChunks(); rubble(); if (!dust) dust = new Dust(group, SUNW, eye, B.s); if (!crumbs) makeCrumbs();
      if (COLD) for (const c of chunks) c.v.multiplyScalar(0.62); Ruin.throwPieces(chunks); B.wreck = { g: 0, chunks, flash: Doom.flash, cold: COLD }; Core.start(group); core = true; startBlast(); }
  }
  if (state.phase === 'gone') {
    goneT += dt; if (B.wreck) { B.wreck.g = goneT; B.wreck.chunks = chunks; } Doom.after(state.t, dt, goneT, chunks, PX(camera)); state.atmoK = Math.min(state.atmoK, Math.max(0, 1 - goneT / 1.5)); const hot = Math.max(0, 1 - goneT / 14) * (COLD ? 0.30 : 1); chunkMat.uniforms.uHot.value = hot; chunkMat.uniforms.uWarm.value = 0.05 + 0.95 * Math.exp(-goneT / 32) * (COLD ? 0.30 : 1); { const c = clamp((goneT - 5) / 45, 0, 1); chunkMat.uniforms.uSkinCool.value = c * c * (3 - 2 * c); } chunkMat.uniforms.uCrack.value = goneT < 14 ? Math.max(0, 1 - goneT / 14) : 0;
    Cutter.tick(); let split = 0; // at most one piece breaks per frame, to keep the frame rate
    for (let i = chunks.length - 1; i >= 0; i--) { const c = chunks[i];
      if (c.doom) { if (!eaten(c, dt)) { group.remove(c.m); c.m.geometry.dispose(); chunks.splice(i, 1); } continue; }
      if (goneT > c.dieAt && !split) { if (c.v.dot(c.off) < -30 * c.off.length() && c.off.length() < R * (c.rad > R * 0.2 ? 5 : 1.9)) c.dieAt = goneT + 1; /* on its way down: the core will have it */ else if (lastOf(c)) c.dieAt = goneT + 5; else if (c.splitAt > 1e8 || c.rad < R * 0.16) doom(c, rand(1.5, 2.7), 0.22, _a.randomDirection()); else c.dieAt = goneT + 1; if (c.doom) continue; }
      if (goneT > c.splitAt && !c.kids) askKids(c); else if (goneT > c.splitAt && !split) { split = 1; const kids = splitPiece(c); if (kids[0] !== c) { chunks.splice(i, 1, ...kids); continue; } c.splitAt = 1e9; }
      if (c.splitAt > 0 && c.splitAt < 1e8 && chunks.length >= MAX_PIECES * 0.6) c.splitAt = 1e9; // the pieces that break by themselves leave room for those that break by hitting something
      if (c.off.lengthSq() > FAR * FAR) { group.remove(c.m); c.m.geometry.dispose(); chunks.splice(i, 1); } } // long gone
    const sdt = dt * Math.min(1, 0.15 + goneT * 0.5);
    for (const c of chunks) { // the core's pull, then the core itself
      const r = c.off.length(), n = _a.copy(c.off).divideScalar(r || 1), reach = Core.CORE_R + c.rad * 0.4;
      c.v.addScaledVector(n, -GM / Math.max(r * r, Core.CORE_R * Core.CORE_R) * sdt);
      const vn = c.v.dot(n);
      if (goneT > 1.2 && r < reach && vn < 0) {
        if (!(c.doom && c.doom.hot > 0.5)) { const secs = clamp(c.rad / R * 2.6, 0.45, 1.5); if (c.doom) { const k = c.doom.k; c.doom = null; doom(c, secs, 1, n); c.doom.t = k * secs; } else doom(c, secs, 1, n); // the core takes it
          c.v.addScaledVector(n, -vn - Math.min(-vn, c.rad * 0.9 / secs)); burst(_b.copy(n).multiplyScalar(Core.CORE_R * 1.02), n, _e.set(0, 0, 0), 5, 1); Billow.crack(_b.copy(n).multiplyScalar(Core.CORE_R), n, clamp(c.rad * 0.35, 120, 900), 1.4); }
        else c.v.addScaledVector(n, -vn * Math.min(1, dt * 1.5)); // sinking in as it burns
      }
      c.off.addScaledVector(c.v, sdt); c.m.position.subVectors(c.off, eye); c.m.rotateOnAxis(c.spin, c.w * dt);
      // it goes on shedding small rocks from its surface, fast at first and then a trickle
      if (c.doom) continue;
      c.shed += dt * (c.rad / R) * 2.6 * (0.15 + Math.exp(-goneT / 12));
      while (c.shed >= 1) { c.shed -= 1; const k = ((Math.random() * c.nv) | 0) * 3; _a.set(c.pos[k], c.pos[k + 1], c.pos[k + 2]).applyQuaternion(c.m.quaternion);
        const out = _b.copy(_a).normalize(); _a.add(c.off); debris.spawn(_a, _c.copy(c.v).addScaledVector(out, rand(15, 90)), rand(45, 190) * (Math.random() < 0.1 ? 2.2 : 1), hot * 0.5, rand(4, 12)); }
    }
    // pieces that run into each other bounce, throw off rubble, and break again
    if (goneT > 1.2) for (let i = 0; i < chunks.length; i++) { const A = chunks[i]; if (A.safe > goneT || A.doom) continue;
      for (let j = i + 1; j < chunks.length; j++) { const B = chunks[j]; if (B.safe > goneT || B.doom) continue;
        const rr = (A.rad + B.rad) * 0.5, d = _a.subVectors(A.off, B.off), l2 = d.lengthSq(); if (l2 > rr * rr) continue;
        const n = d.divideScalar(Math.sqrt(l2) || 1), vr = _b.subVectors(A.v, B.v).dot(n); if (vr > -25) continue; // only when closing
        const ma = A.rad ** 3, mb = B.rad ** 3, J = -1.35 * vr / (1 / ma + 1 / mb); A.v.addScaledVector(n, J / ma); B.v.addScaledVector(n, -J / mb);
        const at = _c.copy(B.off).addScaledVector(n, B.rad * 0.5); burst(at, n, _b.copy(A.v).add(B.v).multiplyScalar(0.5), Math.min(12, 3 + -vr / 40), hot * 0.6); flashAt(at.clone(), Math.min(A.rad, B.rad) * 0.22); biteAt(A, at, A.rad * 0.4, A.rad * 0.09); biteAt(B, at, B.rad * 0.4, B.rad * 0.09); dust.puff(at, _b, 260);
        A.safe = B.safe = goneT + 0.8; shatter(ma < mb ? A : B); if (vr < -150) shatter(ma < mb ? B : A); A.w = Math.min(1.2, A.w + rand(0, 0.3)); B.w = Math.min(1.2, B.w + rand(0, 0.3)); break; } }
    debris.update(sdt, GM, Core.CORE_R * 0.97); crumble(sdt);
    Core.update(goneT + (COLD ? 24 : 0), dt); shedEmbers(dt); // the heart of a small cold world has all but set already
  }
}
/** the planet was destroyed in destroy mode: leave its wreckage for the flight view */
function blowUp() { if (state.phase === 'gone') return; state.integ = 0; state.phase = 'cracking'; crackT = END + 0.1; }
const PX = camera => innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 * camera.projectionMatrix.elements[5];
const stats = () => ({ pieces: chunks ? chunks.length : 0, tris: chunks ? chunks.reduce((n, c) => n + c.nv / 3, 0) : 0, debris: debris ? debris.live : 0, cutOn: Cutter.where, ends });
group.add(Smoke.mesh, Billow.mesh, Embers.mesh);
const smash = makeCollide({ B, group, items, rel, eye, state, hurt, shock: (d, s, k) => shock(d, s, undefined, k), boom, Billow, Embers, Fire, orbit,
  wound(dir, r, depth) { hitDir.copy(dir); felt(B, dir, r); Deform.add(dir, r, depth, state.t, false, true); Deform.mold(dir, Math.min(2600, r * 1.9), depth * 0.35, state.t); B.Lava.hit(dir, r, 1.3); Earth.invalidate(dir, r * 5.3 / R); Earth.scarAt(dir, r, 1, 1); Weather.hit(dir, r * 1.2); Fire.ignite(dir, r * 1.4 / R, 2, state.t); },
  slay(dir) { hitDir.copy(dir); state.integ = 1e-6; hurt(1); } });
const slicer = makeSlice({ Ship, B, group, items, eye, state, orbit, Earth, Deform, Fire, Billow, Embers, Weather, hurt, rubble, beam: beamMatMesh, camQ: () => camQ, watched: () => B.watched, shock: (d, s, k) => shock(d, s, undefined, k), pulse: (d, k) => B.Waves.pulse(gnd(d), k), hit(d) { hitDir.copy(d); } });
function beamMatMesh(r, g, b) { const m = new THREE.Mesh(beamGeo, beamMat(r, g, b)); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; return m; }
/** the comet, steered into this world (comet.js). rk: its radius in true km */
function cometHit(dir, rk) { const r = clamp(rk / B.s * 9, 380, 1450); if (shielded(dir)) { shieldHit(dir); return; } impactAt(dir, r, 0.42, r * 0.55); shock(dir, R * 3, undefined, 1.4); Fire.bleed(dir, 0.5, 2.6, state.t, { fuel: 4, sea: true, tau: 14 }); state.shake = 1.6; }
const Skyglow = makeSkyglow(B, group); const Ruin = makeRuin({ B, group, items, state, orbit, HEALTH, ground: Earth.U, now: () => state.t, px: () => innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 / Math.tan(0.52), hurt, die(d) { hitDir.copy(d); Fire.order = null; state.integ = 1e-6; hurt(1); },
  close(d) { shock(d, R * 3, [1, 0.5, 0.15], 1.3); B.Waves.pulse(gnd(d), 1.1); state.shake = Math.max(state.shake, 1.3); if (B.closed) B.closed(); for (let k = 0; k < (MOBILE ? 26 : 44); k++) { const v = new V3().randomDirection().multiplyScalar(0.55).addScaledVector(d, 1).normalize(); Billow.add(gnd(d).clone().addScaledVector(d, 60), v.multiplyScalar(rand(500, 1900)), 160, rand(420, 900), rand(1.6, 3.4), rand(0.9, 1.25), k & 1 ? 1.8 : 0, 1.3, rand(0, 0.35)); } },
  ship(da, w) { if (Ship.at === B && Ship.alt < 60 && w > 0.35 && !Ship.toss) Ship.blast(0.9, Ship.pos.clone().sub(B.C).normalize(), B.R * 0.12); } }); Ruin.parts; Doom.parts; const fixtures = new Set(group.children); // what is always there; everything else in the group belongs to a weapon or an effect
function rebuild() {
  slicer.clear(); items.length = 0; shields.length = 0; Weapons.beam = null; // whatever is still falling, burning or flying is called off
  if (chunks) { chunks.forEach(c => { group.remove(c.m); c.m.geometry.dispose(); }); chunks = null; } if (core) { Core.stop(group); core = null; } if (debris) { debris.dispose(); debris = null; } if (crumbs) { crumbs.dispose(); crumbs = null; }
  Doom.clear(); Ruin.clear(); Skyglow.clear(); Earth.blackout(null); B.wreck = null; Earth.U.uHeave.value = 0; dropAhead(); if (dust) { dust.dispose(); dust = null; } Billow.clear(); Embers.clear(); plan = null; Cutter.cancel(); Earth.U.uN1.value = 0; state.integ = 1; state.phase = 'alive'; state.crack = 0; state.atmoK = 1; Weather.clear(); Smoke.clear(); Earth.restore();
  for (const c of [...group.children]) if (!fixtures.has(c)) group.remove(c);
}
/** one of everything that is only drawn once something has been hit, or once the world has burst. main.js draws them once, out of sight,
    soon after the start: the graphics card builds a shader the first time it is used, and that would freeze the picture at the worst moment */
let kit = null;
function warmKit() {
  kit = new THREE.Group(); const tiny = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['aSkin', 1], ['aQ', 3], ['aBurn', 1]]) tiny.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k).fill(0.5), k));
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.layers.enable(LAYER); kit.add(o); }; add(tiny, chunkMat); add(tiny, chunkQuick); add(tiny, Earth.quick); add(Billow.mesh.geometry, Billow.mesh.material); kit.add(new THREE.Points(tiny, Embers.mesh.material)); add(ball, diskMat); add(ball, glow(1, 1, 1)); add(ball, rockMat); for (const k of ['ship', 'ball']) { const f = makeEntry(k); f.set(1); f.mesh.traverse(o => o.layers.enable(LAYER)); kit.add(f.mesh); } add(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), glow(1, 1, 1)); add(beamGeo, beamMat(1, 1, 1));
  slicer.warm(kit); new Debris(kit, Earth.U.tGround, SUNW, eye); new Dust(kit, SUNW, eye, B.s); Core.start(kit); kit.traverse(o => { o.frustumCulled = false; }); return kit;
}
const warmDone = () => Core.stop(kit); // the rest stays, unseen, so the shaders are not thrown away
return { slicer, fullMat: chunkMat, warmKit, warmDone, group, orbit, cameraUpdate, startOrbitFrom, pick, impactAt, cometHit, Weapons, showShip, pickPiece, shootPiece, burnPiece, beamPiece, update, blowUp, stats, rebuild };
}
