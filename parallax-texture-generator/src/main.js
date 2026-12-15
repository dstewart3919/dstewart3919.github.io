import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
{
const $ = s => document.querySelector(s);
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
const hud = $('#hud');

/* =====================================================================
   Worker pool. The material library (#lib) runs in every worker.
   ===================================================================== */
const WN = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
const pool = Array.from({ length: WN }, () => new Worker(URL.createObjectURL(new Blob([$('#lib').textContent], { type: 'text/javascript' }))));
const waits = new Map(); let jid = 0;
for (const w of pool) {
  w.onmessage = e => { const d = e.data, c = waits.get(d.id); if (!c) return; waits.delete(d.id); d.error ? c.rej(new Error(d.error)) : c.res(d); };
  w.onerror = e => { console.error(e); toast('Background worker failed: ' + (e.message || 'unknown error')); };
}
function call(w, msg, tr = []) { return new Promise((res, rej) => { const id = ++jid; msg.id = id; waits.set(id, { res, rej }); w.postMessage(msg, tr); }); }
$('#wcount').textContent = WN === 1 ? 'one background thread' : WN + ' background threads';

/* =====================================================================
   State: defaults, then whatever this browser saved last time
   ===================================================================== */
const STORE = 'ptg-state-v3';
const SAVED_KEYS = ['preset', 'seed', 'size', 'par', 'depth', 'minL', 'maxL', 'method', 'shadows', 'soft', 'tile', 'puddle', 'wet', 'lh', 'lspeed', 'amb', 'nstr', 'aostr', 'shape', 'nfmt', 'fade', 'adaptive', 'biome', 'cavity'];
const S = { preset: 'road', seed: 7, size: 512, par: {}, depth: .035, minL: 8, maxL: 48, method: 3, shadows: true, soft: .5, tile: 1.6, puddle: .32, wet: 0, lh: 1.6, lspeed: .5, amb: .35, nstr: 1, aostr: 1, shape: 'all', view: 0, compare: false, nfmt: 'gl', fade: 4.5, adaptive: true, biome: '', cavity: true };
let PRESETS = [], GROUPS = [], BIOMES = [], CAVITY = {}, BIO_OF = {};
const presetOf = id => PRESETS.find(p => p.id === id);
function defaultsOf(p) { const o = {}; for (const a of p.p) o[a[0]] = a[5]; for (const a of p.sel || []) o[a[0]] = a[2][0][0]; return o; }
function restore() {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { saved = null; }
  for (const p of PRESETS) S.par[p.id] = defaultsOf(p);
  if (!saved || typeof saved !== 'object') return;
  for (const k of SAVED_KEYS) if (k !== 'par' && k in saved && typeof saved[k] === typeof S[k]) S[k] = saved[k];
  if (!presetOf(S.preset)) S.preset = 'road';
  if (![512, 1024, 2048].includes(S.size)) S.size = 512;
  if (saved.par && typeof saved.par === 'object') for (const p of PRESETS) { const sp = saved.par[p.id]; if (!sp) continue; for (const k in S.par[p.id]) if (k in sp && typeof sp[k] === typeof S.par[p.id][k]) S.par[p.id][k] = sp[k]; }
}
let saveT = 0;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { try { const o = {}; for (const k of SAVED_KEYS) o[k] = S[k]; localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) { /* storage unavailable */ } }, 400); }

/* =====================================================================
   Shader
   ===================================================================== */
const POM = `// Parallax occlusion mapping with relief refinement, soft self-shadows and a mip-level fade.
// V is the tangent-space view vector (fragment to eye); depth is in UV units of one tile.
uniform sampler2D hMap; uniform float depth, minL, maxL, softK, texSize, lodLo; uniform int method;
vec2 gX, gY; float layersUsed, D, fadeK;
float hgt(vec2 uv){ return textureGrad(hMap, uv, gX, gY).r; }
void pomSetup(){                                               // fade parallax out where the height map is minified
  float lod = log2(max(length(gX), length(gY)) * texSize);
  fadeK = 1.0 - smoothstep(lodLo, lodLo + 1.5, lod); D = depth * fadeK; }
vec2 parallax(vec2 uv, vec3 V, out float dHit){
  dHit = 1.0 - hgt(uv); layersUsed = 0.0;
  if(method == 0 || D < 1e-4) return uv;
  if(method == 1){ return uv - V.xy * dHit * D; }              // offset limited
  float n = max(2.0, floor(mix(maxL, minL, clamp(V.z, 0.0, 1.0)) * mix(0.3, 1.0, fadeK)));
  float ld = 1.0 / n; vec2 dUV = V.xy / max(V.z, 0.15) * D / n;
  vec2 c = uv; float cur = 0.0; float d = dHit;
  for(int i = 0; i < 256; i++){ if(cur >= d || float(i) >= n) break; c -= dUV; d = 1.0 - hgt(c); cur += ld; layersUsed += 1.0; }
  if(method == 3){                                             // occlusion: interpolate the crossing
    vec2 pc = c + dUV; float after = d - cur; float before = (1.0 - hgt(pc)) - cur + ld;
    float w = after / (after - before + 1e-6); c = mix(c, pc, w); dHit = cur - ld * w; return c; }
  if(method == 4){                                             // relief: binary search refinement
    vec2 du = dUV; float dl = ld;
    for(int i = 0; i < 6; i++){ du *= 0.5; dl *= 0.5; d = 1.0 - hgt(c); if(cur > d){ c += du; cur -= dl; } else { c -= du; cur += dl; } } }
  dHit = cur; return c;
}
float pomShadow(vec2 uv, float h0, vec3 L){
  if(L.z <= 0.0) return 0.0;
  if(D < 1e-4) return 1.0;
  float n = floor((12.0 + 20.0 * (1.0 - L.z)) * mix(0.4, 1.0, fadeK)); float dh = (1.0 - h0) / n; if(dh < 1e-4) return 1.0;
  vec2 duv = L.xy / max(L.z, 0.15) * D * dh; vec2 p = uv + duv; float hh = h0 + dh; float s = 0.0;
  for(int i = 0; i < 40; i++){ if(float(i) >= n || s >= 1.0) break; float diff = hgt(p) - hh; if(diff > 0.0) s = max(s, diff * softK * (1.0 - float(i) / n)); p += duv; hh += dh; }
  return 1.0 - clamp(s, 0.0, 1.0);
}`;
const VS = `uniform vec2 rep; varying vec2 vUv; varying vec3 vPos; varying vec3 vNrm;
void main(){ vUv = uv * rep; vec4 mv = modelViewMatrix * vec4(position, 1.0); vPos = mv.xyz; vNrm = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`;
const FS = `uniform sampler2D albMap, nrmMap, matMap; uniform vec3 lightV, lightCol; uniform float lightPow, ambient, puddle, wetAll, split, nFlip, nScale; uniform bool shadowsOn; uniform int view, clipMode; uniform vec2 rep;
varying vec2 vUv; varying vec3 vPos; varying vec3 vNrm;
${POM}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){
  gX = dFdx(vUv); gY = dFdy(vUv); pomSetup();
  // tangent frame from screen-space derivatives (no baked tangents needed)
  vec3 N = normalize(vNrm);
  vec3 dp1 = dFdx(vPos), dp2 = dFdy(vPos);
  vec3 dp2p = cross(dp2, N), dp1p = cross(N, dp1);
  vec3 T = dp2p * gX.x + dp1p * gY.x, B = dp2p * gX.y + dp1p * gY.y;
  T -= N * dot(N, T); B -= N * dot(N, B);
  T *= inversesqrt(max(dot(T, T), 1e-20)); B *= inversesqrt(max(dot(B, B), 1e-20));
  vec3 Vv = normalize(-vPos);
  vec3 Vt = normalize(vec3(dot(Vv, T), dot(Vv, B), dot(Vv, N)));
  bool para = gl_FragCoord.x >= split;
  float dHit; vec2 uv = vUv;
  if(para) uv = parallax(vUv, Vt, dHit); else { dHit = 1.0 - hgt(vUv); layersUsed = 0.0; }
  if(para && clipMode > 0 && D > 1e-4){ if(uv.x < 0.0 || uv.x > rep.x) discard; if(clipMode == 1 && (uv.y < 0.0 || uv.y > rep.y)) discard; }
  vec3 alb = textureGrad(albMap, uv, gX, gY).rgb;
  vec3 nt = textureGrad(nrmMap, uv, gX, gY).xyz * 2.0 - 1.0; nt.y *= nFlip; nt.xy *= nScale; nt = normalize(nt);
  vec2 mt = textureGrad(matMap, uv, gX, gY).rg; float ao = mt.r, rough = mt.g;
  if(view == 1){ gl_FragColor = vec4(pow(alb, vec3(1.0/2.2)), 1.0); return; }
  if(view == 2){ gl_FragColor = vec4(vec3(hgt(uv)), 1.0); return; }
  if(view == 3){ gl_FragColor = vec4(nt * 0.5 + 0.5, 1.0); return; }
  if(view == 4){ gl_FragColor = vec4(vec3(ao), 1.0); return; }
  if(view == 5){ float t = layersUsed / maxL; gl_FragColor = vec4(mix(vec3(0.1,0.2,0.5), vec3(1.0,0.8,0.1), t) * (1.0 - step(1.0, t)) + vec3(1.0,0.2,0.1) * step(1.0, t), 1.0); return; }
  float wet = puddle > 0.0 ? smoothstep(1.0 - puddle - 0.012, 1.0 - puddle + 0.002, dHit) : 0.0;
  vec3 Nv = normalize(T * nt.x + B * nt.y + N * nt.z);
  vec3 Nw = normalize(mix(Nv, N, wet));
  alb *= mix(1.0, 0.6, wetAll) * mix(1.0, 0.42, wet);
  rough = mix(rough * mix(1.0, 0.45, wetAll), 0.03, wet);
  vec3 Lv = lightV - vPos; float dist = length(Lv); Lv /= dist;
  float NdL = max(dot(Nw, Lv), 0.0);
  float sh = 1.0;
  if(shadowsOn && para && method > 1 && NdL > 0.0){ vec3 Lt = normalize(vec3(dot(Lv, T), dot(Lv, B), dot(Lv, N))); sh = pomShadow(uv, 1.0 - dHit, Lt); }
  vec3 H = normalize(Lv + Vv); float NdH = max(dot(Nw, H), 0.0);
  float sp = mix(4.0, 900.0, pow(1.0 - rough, 3.0));
  float fr = 0.04 + 0.96 * pow(1.0 - max(dot(Nw, Vv), 0.0), 5.0);
  float spec = pow(NdH, sp) * (sp + 8.0) / 25.0 * mix(0.04, 1.0, fr) * (1.0 - rough * 0.85);
  float att = lightPow / (1.0 + 0.03 * dist * dist);
  vec3 Nw_w = (vec4(Nw, 0.0) * viewMatrix).xyz;
  vec3 R = (vec4(reflect(-Vv, Nw), 0.0) * viewMatrix).xyz;
  vec3 sky = mix(vec3(0.04, 0.045, 0.05), vec3(0.22, 0.25, 0.3), clamp(R.y * 0.7 + 0.4, 0.0, 1.0));
  vec3 amb = mix(vec3(0.09, 0.085, 0.08), vec3(0.26, 0.28, 0.32), Nw_w.y * 0.5 + 0.5) * ambient;
  vec3 col = alb * amb * ao + (alb * NdL + vec3(spec)) * sh * att * lightCol + sky * fr * pow(1.0 - rough, 2.0) * ao * 0.9;
  gl_FragColor = vec4(pow(aces(col * 1.1), vec3(1.0/2.2)), 1.0);
}`;
const U = { albMap: { value: null }, nrmMap: { value: null }, matMap: { value: null }, hMap: { value: null }, depth: { value: 0 }, minL: { value: 8 }, maxL: { value: 48 }, method: { value: 3 }, softK: { value: 12 }, texSize: { value: 512 }, lodLo: { value: 4.5 }, shadowsOn: { value: true }, lightV: { value: new THREE.Vector3() }, lightCol: { value: new THREE.Color(1, .93, .82) }, lightPow: { value: 3.2 }, ambient: { value: .35 }, puddle: { value: 0 }, wetAll: { value: 0 }, view: { value: 0 }, split: { value: 0 }, nFlip: { value: 1 }, nScale: { value: 1 } };
function syncUniforms() {
  U.depth.value = S.depth; U.minL.value = S.minL; U.maxL.value = S.maxL; U.method.value = S.method; U.shadowsOn.value = S.shadows; U.softK.value = 4 + 36 * (1 - S.soft) ** 2;
  U.lodLo.value = S.fade; U.ambient.value = S.amb; U.puddle.value = S.puddle; U.wetAll.value = S.wet; U.view.value = S.view;
}

/* =====================================================================
   Scene
   ===================================================================== */
const canvas = $('#gl'), stage = $('#stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { hud.textContent = 'WebGL 2 is not available in this browser.'; throw e; }
const coarse = matchMedia('(pointer:coarse)').matches, prMax = Math.min(devicePixelRatio, 2); let pr = coarse ? Math.min(prMax, 1.5) : prMax;
renderer.setPixelRatio(pr); renderer.setClearColor(0x1c1f22);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .05, 200), controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * .495; controls.minDistance = .6; controls.maxDistance = 30;
let dirty = true; const inval = () => { dirty = true; }; controls.addEventListener('change', inval);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x202326 })); ground.position.y = -.87; scene.add(ground);
const grid = new THREE.GridHelper(80, 80, 0x34383d, 0x292c30); grid.position.y = -.865; scene.add(grid);
const lamp = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); scene.add(lamp);
const mat = clip => new THREE.ShaderMaterial({ uniforms: { ...U, rep: { value: new THREE.Vector2(1, 1) }, clipMode: { value: clip } }, vertexShader: VS, fragmentShader: FS });
function geo(pos, uv, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; }
function pyramid(s, h) {
  const a = s / 2, B = [[-a, 0, a], [a, 0, a], [a, 0, -a], [-a, 0, -a]], A = [0, h, 0], sl = Math.hypot(h, a), pos = [], uv = [];
  for (let i = 0; i < 4; i++) { pos.push(...B[i], ...B[(i + 1) % 4], ...A); uv.push(0, 0, s, 0, s / 2, sl); }
  pos.push(...B[0], ...B[3], ...B[2], ...B[0], ...B[2], ...B[1]); uv.push(0, 0, 0, s, s, s, 0, 0, s, s, s, 0);
  return geo(pos, uv).translate(0, -.8, 0);
}
function roadLoop(a, b, w, segs) {
  const P = [];
  for (let i = 0; i < segs; i++) { const t = i / segs * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 1 + .05 * Math.sin(3 * t); P.push(new THREE.Vector3(a * k * Math.sign(c) * Math.sqrt(Math.abs(c)), 0, b * k * Math.sign(s) * Math.sqrt(Math.abs(s)))); }
  const sm = P.map((p, i) => P[(i - 1 + segs) % segs].clone().add(p.clone().multiplyScalar(2)).add(P[(i + 1) % segs]).multiplyScalar(.25));
  let len = 0; const S0 = [0]; for (let i = 1; i <= segs; i++) { len += sm[i % segs].distanceTo(sm[i - 1]); S0.push(len); }
  const tiles = Math.round(len / w), pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) { const p = sm[i % segs], t = sm[(i + 1) % segs].clone().sub(sm[(i - 1 + segs) % segs]).normalize(), sx = t.z * w / 2, sz = -t.x * w / 2, v = S0[i] / len * tiles; pos.push(p.x - sx, 0, p.z - sz, p.x + sx, 0, p.z + sz); uv.push(0, v, 1, v); }
  for (let i = 0; i < segs; i++) { const a0 = i * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
  let g = geo(pos, uv, idx); if (g.attributes.normal.getY(0) < 0) g = geo(pos, uv, idx.reverse()); return g;
}
const rnd = (x, T) => Math.max(1, Math.round(x / T));
const SHAPES = [
  ['plane', 'Plane', new THREE.PlaneGeometry(3, 3), (T, m) => [3 * m.scale.x / T, 3 * m.scale.x / T], 1],
  ['cube', 'Cube', new THREE.BoxGeometry(1.5, 1.5, 1.5), T => [1.5 / T, 1.5 / T], 0],
  ['pyramid', 'Pyramid', pyramid(1.7, 1.6), T => [1 / T, 1 / T], 0],
  ['sphere', 'Sphere', new THREE.SphereGeometry(.85, 128, 64), T => [rnd(5.34, T), rnd(2.67, T)], 0],
  ['torus', 'Torus', new THREE.TorusGeometry(.62, .27, 64, 160), T => [rnd(3.9, T), rnd(1.7, T)], 0],
  ['cylinder', 'Cylinder', new THREE.CylinderGeometry(.75, .75, 1.6, 128, 1), T => [rnd(4.71, T), 1.6 / T], 0],
  ['knot', 'Knot', new THREE.TorusKnotGeometry(.5, .17, 360, 48), T => [rnd(10.5, T), rnd(1.07, T)], 0],
  ['road', 'Road', roadLoop(7.2, 4.8, 1.6, 640), () => [1, 1], 2]];
const SH = {};
for (const [id, name, g, rep, clip] of SHAPES) { const m = new THREE.Mesh(g, mat(clip)); m.userData = { rep, name }; scene.add(m); SH[id] = m; }
const GAL = { plane: [-3.75, 0, -1.4], cube: [-1.25, 0, -1.4], pyramid: [1.25, 0, -1.4], sphere: [3.75, 0, -1.4], torus: [-2.5, 0, 1.4], cylinder: [0, 0, 1.4], knot: [2.5, 0, 1.4], road: [0, -.85, 0] };
function layout() {
  const all = S.shape === 'all';
  for (const id in SH) {
    const m = SH[id]; m.visible = all || S.shape === id; m.rotation.set(0, 0, 0); m.scale.setScalar(1);
    if (all) { m.position.set(...GAL[id]); if (id === 'plane') { m.scale.setScalar(.55); m.rotation.x = -.75; } }
    else { m.position.set(0, 0, 0); if (id === 'plane') { m.rotation.x = -Math.PI / 2; m.position.y = -.4; m.scale.setScalar(1.4); } if (id === 'road') m.position.y = -.85; }
    if (id === 'torus' || id === 'knot') m.rotation.x = all ? -.35 : -.5; if (id === 'cube') m.rotation.y = .5;
    m.material.uniforms.rep.value.set(...m.userData.rep(S.tile, m));
  }
  inval();
}
const CAMS = { all: [[0, 7.4, 10.6], [0, -.5, .4]], road: [[2.2, .05, 7.6], [-.6, -.85, 4.4]], plane: [[0, 2.3, 4.4], [0, -.5, .2]], other: [[2.4, 1.4, 3], [0, 0, 0]] };
function frameCam() { const [p, t] = CAMS[S.shape] || CAMS.other; camera.position.set(...p); controls.target.set(...t); controls.update(); inval(); }
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); setSplit(); inval(); }
new ResizeObserver(resize).observe(stage);

/* =====================================================================
   Textures
   ===================================================================== */
let M = null;
function texRGBA(d, N, srgb) { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function texH(lv, N) { const t = new THREE.DataTexture(lv[0], N, N, THREE.RedFormat, THREE.HalfFloatType); t.mipmaps = lv.map((d, k) => ({ data: d, width: Math.max(1, N >> k), height: Math.max(1, N >> k) })); t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
function flipRGBA(src, N) { const o = new Uint8Array(N * N * 4), r = N * 4; for (let y = 0; y < N; y++) o.set(src.subarray(y * r, y * r + r), (N - 1 - y) * r); return o; }
function setTex(k, t) { const o = U[k].value; U[k].value = t; if (o) o.dispose(); }
function albU8() { const N = M.N, o = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { o[i * 4] = cl(M.alb[i * 3], 0, 1) * 255; o[i * 4 + 1] = cl(M.alb[i * 3 + 1], 0, 1) * 255; o[i * 4 + 2] = cl(M.alb[i * 3 + 2], 0, 1) * 255; o[i * 4 + 3] = 255; } return o; }
function matU8() { const N = M.N, o = new Uint8Array(N * N * 4), k = 2.2 * S.aostr; for (let i = 0; i < N * N; i++) { o[i * 4] = cl(1 - M.occ[i] * k, 0, 1) * 255; o[i * 4 + 1] = cl(M.r[i], 0, 1) * 255; o[i * 4 + 3] = 255; } return o; }
function setNrmTex() { setTex('nrmMap', texRGBA(flipRGBA(M.nrm, M.N), M.N, false)); U.nScale.value = M.nup ? S.nstr : 1; drawMaps(); inval(); }
function refreshMat() { if (!M) return; M.mat = matU8(); setTex('matMap', texRGBA(flipRGBA(M.mat, M.N), M.N, false)); drawMaps(); inval(); }
async function refreshNormals() {
  if (!M) return; if (M.nup) { U.nScale.value = S.nstr; inval(); return; }
  const m = M;
  try { const r = await call(pool[0], { type: 'nrm', h: m.h.slice(), N: m.N, D: .05 * S.nstr }); if (M !== m) return; M.nrm = r.nrm; setNrmTex(); }
  catch (e) { toast('Normal update failed: ' + e.message); }
}
function apply(m) { M = m; const N = m.N; setTex('albMap', texRGBA(flipRGBA(albU8(), N), N, true)); setTex('hMap', texH(m.mips, N)); U.texSize.value = N; M.mips = null; setNrmTex(); refreshMat(); }
function norm01(h) { let lo = 1e9, hi = -1e9; for (let i = 0; i < h.length; i++) { const x = h[i]; if (x < lo) lo = x; if (x > hi) hi = x; } const k = hi > lo ? 1 / (hi - lo) : 1; for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) * k; }

/* ---------- generation: row bands in parallel, then AO/normals/mips in one worker ---------- */
const IMG = { alb: null, hgt: null, nrm: null };
const pxc = document.createElement('canvas');
function pixels(bm, N) { if (!bm) return null; pxc.width = pxc.height = N; const c = pxc.getContext('2d', { willReadFrequently: true }), s = Math.min(bm.width, bm.height); c.drawImage(bm, (bm.width - s) / 2, (bm.height - s) / 2, s, s, 0, 0, N, N); return new Uint8Array(c.getImageData(0, 0, N, N).data.buffer); }
async function generate(N, snap) {
  let parts, img = false;
  if (snap.preset === 'image') {
    const px = { alb: pixels(IMG.alb, N), hgt: pixels(IMG.hgt, N), nrm: pixels(IMG.nrm, N) }, tr = Object.values(px).filter(Boolean).map(a => a.buffer);
    parts = [[0, await call(pool[0], { type: 'gen', preset: 'image', P: snap.P, seed: snap.seed, N, px, roadP: snap.roadP }, tr)]]; img = true;
  } else {
    const k = N <= 128 ? 1 : pool.length, step = Math.ceil(N / k);
    parts = await Promise.all(pool.slice(0, k).map(async (w, j) => { const y0 = j * step, y1 = Math.min(N, y0 + step); return [y0, await call(w, { type: 'gen', preset: snap.preset, P: snap.P, seed: snap.seed, N, y0, y1 })]; }));
  }
  const m = { N, alb: new Float32Array(N * N * 3), h: new Float32Array(N * N), r: new Float32Array(N * N) };
  for (const [y0, d] of parts) { m.alb.set(d.alb, y0 * N * 3); m.h.set(d.h, y0 * N); m.r.set(d.r, y0 * N); if (d.nup) m.nup = d.nup; }
  if (!img) norm01(m.h);
  m.cav = S.cavity ? (CAVITY[BIO_OF[snap.preset]] || 0) : 0;
  const post = await call(pool[0], { type: 'post', h: m.h.slice(), N, D: .05 * S.nstr, nup: !!m.nup });
  m.occ = post.occ; m.nrm = m.nup || post.nrm; m.mips = post.mips;
  if (m.cav > 0) { const k = 2.2 * m.cav; for (let i = 0; i < N * N; i++) { const f = 1 - Math.min(.55, m.occ[i] * k); m.alb[i * 3] *= f; m.alb[i * 3 + 1] *= f; m.alb[i * 3 + 2] *= f; } }
  return m;
}
let genBusy = false, pend = null, genMs = 0, gt = 0;
function request(N) { pend = N; if (!genBusy) pump(); }
async function pump() {
  if (pend == null) return; const N = pend; pend = null; genBusy = true; status(`Building ${N} px maps…`);
  const snap = { preset: S.preset, P: structuredClone(S.par[S.preset]), seed: S.seed, roadP: structuredClone(S.par.road) }, t = performance.now();
  try { const m = await generate(N, snap); genMs = performance.now() - t; apply(m); } catch (e) { console.error(e); toast('Generation failed: ' + e.message); }
  genBusy = false; status(''); if (pend != null) pump(); else if (!thumbsDone) thumbs();
}
/* preview=true while a slider is dragged: 256 px first at large sizes */
function regen(preview) { clearTimeout(gt); persist(); if (preview && S.size >= 1024) { request(256); gt = setTimeout(() => request(S.size), 320); } else gt = setTimeout(() => request(S.size), preview ? 60 : 10); }

/* =====================================================================
   UI helpers
   ===================================================================== */
const tst = $('#toast'); let tt = 0;
function toast(m) { tst.textContent = m; tst.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => tst.classList.remove('on'), 2600); }
let stTxt = '', hudT = 0; function status(t) { stTxt = t; hudT = 0; }
let uid = 0;
function slider(host, label, min, max, step, get, set, fmt = v => v) {
  const row = document.createElement('label'), id = 'c' + (++uid); row.className = 'sl'; row.htmlFor = id;
  row.innerHTML = `<span></span><output></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}">`; row.querySelector('span').textContent = label;
  const inp = row.querySelector('input'), out = row.querySelector('output'), sync = () => { inp.value = get(); out.textContent = fmt(+inp.value); };
  inp.addEventListener('input', () => { out.textContent = fmt(+inp.value); set(+inp.value); inval(); persist(); }); sync(); host.appendChild(row); return { sync };
}
function seg(host, label, opts, get, set) {
  const w = document.createElement('div'); w.className = 'seg'; w.innerHTML = '<span></span><div role="group"></div>'; w.querySelector('span').textContent = label;
  const g = w.querySelector('div'); for (const [v, t] of opts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.v = v; g.appendChild(b); }
  const sync = () => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(get()))));
  g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.v); sync(); inval(); persist(); }); sync(); host.appendChild(w); return { sync };
}
function toggle(host, label, get, set) {
  const l = document.createElement('label'); l.className = 'tg'; l.innerHTML = '<span></span><input type="checkbox">'; l.querySelector('span').textContent = label;
  const c = l.querySelector('input'), sync = () => { c.checked = get(); }; c.addEventListener('change', () => { set(c.checked); inval(); persist(); }); sync(); host.appendChild(l); return { sync };
}
const f2 = v => v.toFixed(2), f3 = v => v.toFixed(3);

/* ---------- surface panel ---------- */
function buildParams() {
  const host = $('#params'); host.innerHTML = ''; const pr = presetOf(S.preset), P = S.par[pr.id];
  for (const [k, l, opts] of pr.sel || []) seg(host, l, opts, () => P[k], v => { P[k] = v; regen(false); });
  for (const [k, l, a, b, st] of pr.p) slider(host, l, a, b, st, () => P[k], v => { P[k] = v; regen(true); }, st >= 1 ? v => String(v) : f2);
  $('#imgsec').hidden = pr.id !== 'image'; $('#dice').hidden = pr.id === 'image';
}
const ctl = {};
function syncAll() { for (const k in ctl) ctl[k].sync(); syncUniforms(); }
function applyLook() { const L = presetOf(S.preset).look; S.depth = L.depth; S.puddle = L.puddle; S.tile = L.tile; syncAll(); layout(); }
function markPreset() { document.querySelectorAll('.pre').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === S.preset))); }
function selectPreset(id) { S.preset = id; if (BIO_OF[id] && BIO_OF[id] !== S.biome) { S.biome = BIO_OF[id]; $('#biome').value = S.biome; if (!$('#find').value) buildPresetGrid(); } markPreset(); buildParams(); applyLook(); regen(false); }
function resetPreset() { const p = presetOf(S.preset); S.par[p.id] = defaultsOf(p); buildParams(); applyLook(); regen(false); toast(p.name + ' reset to defaults'); }
const UPICON = '<span class="ph"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V7m0 0l-5 5m5-5l5 5M4 4h16"/></svg></span>';
function chip(p) { return `<button type="button" class="pre" data-id="${p.id}">${p.id === 'image' ? UPICON : '<canvas width="40" height="40"></canvas>'}<span>${p.name}</span></button>`; }
function buildBiomeSelect() {
  $('#biome').innerHTML = BIOMES.map(([n, ids]) => `<option value="${n}">${n} (${ids.length})</option>`).join('');
  if (!BIOMES.some(b => b[0] === S.biome)) S.biome = BIO_OF[S.preset] || BIOMES[0][0];
  $('#biome').value = S.biome;
}
function buildPresetGrid() {
  const q = $('#find').value.trim().toLowerCase(); let html = '';
  if (q) {
    for (const [n, ids] of BIOMES) { const list = ids.map(presetOf).filter(p => p && (p.name.toLowerCase().replace(/ /g, '').includes(q.replace(/ /g, '')) || p.name.toLowerCase().includes(q) || p.id.includes(q) || n.toLowerCase().includes(q))); if (list.length) html += `<div class="grp">${n}</div>` + list.map(chip).join(''); }
  } else { const b = BIOMES.find(x => x[0] === S.biome) || BIOMES[0]; html = b[1].map(presetOf).filter(Boolean).map(chip).join(''); }
  $('#presets').innerHTML = html; $('#nores').hidden = !!html; markPreset(); paintThumbs();
}

/* ---------- viewer panels ---------- */
function buildControls() {
  const pc = $('#pctl');
  ctl.method = seg(pc, 'Method', [['3', 'Occlusion'], ['4', 'Relief'], ['2', 'Steep'], ['1', 'Offset'], ['0', 'Normal only']], () => S.method, v => { S.method = +v; U.method.value = S.method; });
  ctl.depth = slider(pc, 'Depth (UV units)', 0, .15, .001, () => S.depth, v => { S.depth = v; U.depth.value = v; }, f3);
  ctl.minL = slider(pc, 'Steps head-on', 2, 64, 1, () => S.minL, v => { S.minL = v; U.minL.value = v; if (S.maxL < v) { S.maxL = v; U.maxL.value = v; ctl.maxL.sync(); } });
  ctl.maxL = slider(pc, 'Steps at grazing angles', 4, 160, 1, () => S.maxL, v => { S.maxL = v; U.maxL.value = v; if (S.minL > v) { S.minL = v; U.minL.value = v; ctl.minL.sync(); } });
  ctl.tile = slider(pc, 'Tile size on shapes (m)', .5, 4, .05, () => S.tile, v => { S.tile = v; layout(); }, f2);
  ctl.shadows = toggle(pc, 'Self-shadowing', () => S.shadows, v => { S.shadows = v; U.shadowsOn.value = v; });
  ctl.soft = slider(pc, 'Shadow softness', 0, 1, .01, () => S.soft, v => { S.soft = v; U.softK.value = 4 + 36 * (1 - v) ** 2; }, f2);
  ctl.compare = toggle(pc, 'Compare with normal mapping only', () => S.compare, v => { S.compare = v; setSplit(); });
  const wc = $('#wctl');
  ctl.puddle = slider(wc, 'Puddle water level', 0, .6, .01, () => S.puddle, v => { S.puddle = v; U.puddle.value = v; }, f2);
  ctl.wet = slider(wc, 'Rain wetness', 0, 1, .01, () => S.wet, v => { S.wet = v; U.wetAll.value = v; }, f2);
  ctl.lh = slider(wc, 'Lamp height', .1, 4, .05, () => S.lh, v => { S.lh = v; }, f2);
  ctl.ls = slider(wc, 'Lamp orbit speed (0 pauses rendering when idle)', 0, 2, .01, () => S.lspeed, v => { S.lspeed = v; }, f2);
  ctl.amb = slider(wc, 'Ambient light', 0, 1.5, .01, () => S.amb, v => { S.amb = v; U.ambient.value = v; }, f2);
  const fc = $('#fctl');
  ctl.fade = slider(fc, 'Parallax fade-out distance', 1, 9, .1, () => S.fade, v => { S.fade = v; U.lodLo.value = v; }, v => 'mip ' + v.toFixed(1));
  ctl.adaptive = toggle(fc, 'Adaptive render resolution', () => S.adaptive, v => { S.adaptive = v; if (!v) { pr = prMax; renderer.setPixelRatio(pr); resize(); } });
  const mc = $('#mctl');
  ctl.nstr = slider(mc, 'Normal strength', 0, 3, .01, () => S.nstr, v => { S.nstr = v; clearTimeout(ctl._n); ctl._n = setTimeout(refreshNormals, 80); }, f2);
  ctl.ao = slider(mc, 'Occlusion strength', 0, 3, .01, () => S.aostr, v => { S.aostr = v; clearTimeout(ctl._a); ctl._a = setTimeout(refreshMat, 60); }, f2);
  ctl.cavity = toggle(mc, 'Bake crevice shading into colour (like scanned textures)', () => S.cavity, v => { S.cavity = v; regen(false); });
  ctl.nfmt = seg(mc, 'Normal map export', [['gl', 'OpenGL: Blender, Unity'], ['dx', 'DirectX: Unreal']], () => S.nfmt, v => { S.nfmt = v; });

  $('#shapes').innerHTML = [['all', 'All'], ...SHAPES.map(d => [d[0], d[1]])].map(([id, n]) => `<button type="button" data-id="${id}">${n}</button>`).join('');
  $('#shapes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.shape = b.dataset.id; syncShapes(); layout(); frameCam(); persist(); });
  $('#views').innerHTML = [[0, 'Lit'], [1, 'Colour'], [2, 'Height'], [3, 'Normal'], [4, 'AO'], [5, 'Step count']].map(([v, n]) => `<button type="button" data-v="${v}">${n}</button>`).join('');
  $('#views').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(+b.dataset.v); });
  $('#maps').innerHTML = [['Colour', 1], ['Height', 2], ['Normal', 3], ['AO', 4], ['Rough', 0]].map(([n, v]) => `<button type="button" data-v="${v}"><canvas width="96" height="96"></canvas>${n}</button>`).join('');
  $('#maps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(+b.dataset.v); });

  $('#presets').addEventListener('click', e => { const b = e.target.closest('.pre'); if (b) selectPreset(b.dataset.id); });
  $('#biome').addEventListener('change', e => { S.biome = e.target.value; $('#find').value = ''; buildPresetGrid(); persist(); });
  let ft = 0; $('#find').addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(buildPresetGrid, 120); });
  $('#dice').addEventListener('click', () => { S.seed = 1 + Math.floor(Math.random() * 9999); $('#seedv').textContent = '#' + S.seed; regen(false); });
  $('#reset').addEventListener('click', resetPreset);
  $('#res').value = String(S.size); $('#res').addEventListener('change', e => { S.size = +e.target.value; regen(false); });
  $('#seedv').textContent = '#' + S.seed;
}
function syncShapes() { $('#shapes').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === S.shape))); }
function setView(v) { S.view = v; U.view.value = v; $('#views').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === v))); inval(); }
function drawMaps() {
  if (!M || !M.nrm || !M.mat) return; const N = M.N, st = N / 96;
  $('#maps').querySelectorAll('canvas').forEach((c, k) => {
    const x = c.getContext('2d'), id = x.createImageData(96, 96);
    for (let y = 0; y < 96; y++) for (let xx = 0; xx < 96; xx++) {
      const i = Math.floor(y * st) * N + Math.floor(xx * st), o = (y * 96 + xx) * 4; let r, g, b;
      if (k === 0) { r = M.alb[i * 3] * 255; g = M.alb[i * 3 + 1] * 255; b = M.alb[i * 3 + 2] * 255; } else if (k === 1) { r = g = b = M.h[i] * 255; } else if (k === 2) { r = M.nrm[i * 4]; g = M.nrm[i * 4 + 1]; b = M.nrm[i * 4 + 2]; } else if (k === 3) { r = g = b = M.mat[i * 4]; } else { r = g = b = M.mat[i * 4 + 1]; }
      id.data[o] = r; id.data[o + 1] = g; id.data[o + 2] = b; id.data[o + 3] = 255;
    }
    x.putImageData(id, 0, 0);
  });
}

/* ---------- compare split ---------- */
let sf = .5; const sp = $('#split');
function setSplit() { sp.classList.toggle('on', S.compare); sp.style.left = (sf * 100) + '%'; U.split.value = S.compare ? sf * renderer.domElement.width : 0; inval(); }
sp.querySelector('b').addEventListener('pointerdown', e => {
  e.stopPropagation(); e.preventDefault(); const r = stage.getBoundingClientRect();
  const mv = ev => { sf = cl((ev.clientX - r.left) / r.width, .05, .95); setSplit(); }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
});

/* ---------- uploads ---------- */
async function loadSlot(slot, file) {
  if (!file || !file.type.startsWith('image/')) { toast('That file is not an image'); return; }
  try { IMG[slot] = await createImageBitmap(file); } catch (e) { toast('Could not read that image'); return; }
  $('#lb_' + slot).classList.add('has'); const P = S.par.image;
  if (slot === 'nrm') P.src = 'normal'; if (slot === 'hgt') P.src = 'height';
  if (slot === 'alb') $('#imgnote').textContent = 'Using your photo. Tune the detail bands until the height map looks like the surface, then check it in the Height view.';
  if (S.preset !== 'image') selectPreset('image'); else { buildParams(); regen(false); }
}
for (const s of ['alb', 'hgt', 'nrm']) $('#f_' + s).addEventListener('change', e => loadSlot(s, e.target.files[0]));
const drop = $('#drop');
stage.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('on'); });
stage.addEventListener('dragleave', e => { if (e.target === drop) drop.classList.remove('on'); });
stage.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('on'); loadSlot('alb', e.dataTransfer.files[0]); });

/* =====================================================================
   Export: PNG (8 and 16 bit), store-only zip, downloads capability
   ===================================================================== */
let CRC;
function crc32(b) { if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function deflate(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); }
async function png16(h, N) {
  const raw = new Uint8Array((N * 2 + 1) * N); let o = 0;
  for (let y = 0; y < N; y++) { raw[o++] = 0; for (let x = 0; x < N; x++) { const v = Math.round(cl(h[y * N + x], 0, 1) * 65535); raw[o++] = v >> 8; raw[o++] = v & 255; } }
  const z = await deflate(raw), chunk = (t, d) => { const c = new Uint8Array(12 + d.length), dv = new DataView(c.buffer); dv.setUint32(0, d.length); for (let i = 0; i < 4; i++) c[4 + i] = t.charCodeAt(i); c.set(d, 8); dv.setUint32(8 + d.length, crc32(c.subarray(4, 8 + d.length))); return c; };
  const ih = new Uint8Array(13), dv = new DataView(ih.buffer); dv.setUint32(0, N); dv.setUint32(4, N); ih[8] = 16; ih[9] = 0;
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
}
function png8(N, fill) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), id = x.createImageData(N, N); fill(id.data); x.putImageData(id, 0, 0); return new Promise(r => c.toBlob(r, 'image/png')); }
const pAlb = () => png8(M.N, d => d.set(albU8()));
const pNrm = () => png8(M.N, d => { d.set(M.nrm); if (S.nfmt === 'dx') for (let i = 1; i < d.length; i += 4) d[i] = 255 - d[i]; });
const pGrey = ch => png8(M.N, d => { for (let i = 0; i < M.N * M.N; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = M.mat[i * 4 + ch]; d[i * 4 + 3] = 255; } });
function zip(files) {
  const enc = new TextEncoder(), loc = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), c = crc32(f.data), h = new Uint8Array(30 + nm.length), v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(12, 33, true); v.setUint32(14, c, true); v.setUint32(18, f.data.length, true); v.setUint32(22, f.data.length, true); v.setUint16(26, nm.length, true); h.set(nm, 30); loc.push(h, f.data);
    const e = new Uint8Array(46 + nm.length), w = new DataView(e.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(14, 33, true); w.setUint32(16, c, true); w.setUint32(20, f.data.length, true); w.setUint32(24, f.data.length, true); w.setUint16(28, nm.length, true); w.setUint32(42, off, true); e.set(nm, 46); cen.push(e);
    off += h.length + f.data.length;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), end = new Uint8Array(22), d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true); d.setUint16(8, files.length, true); d.setUint16(10, files.length, true); d.setUint32(12, cs, true); d.setUint32(16, off, true);
  return new Blob([...loc, ...cen, end], { type: 'application/zip' });
}
let DL = null; (async () => { try { if (window.claude && window.claude.use) DL = await window.claude.use('downloads'); } catch (e) { DL = null; } })();
async function save(name, blob) {
  if (DL) {
    try { await DL.save({ filename: name, data: blob }); toast('Saved ' + name); }
    catch (e) { const c = e && e.code; toast(c === 'declined' ? 'Download cancelled' : c === 'host_unavailable' ? 'This app cannot save files. Open the page in a browser to download.' : c === 'rate_limited' ? 'One moment, another download is open' : 'Could not save ' + name); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const base = () => `${S.preset}_${S.preset === 'image' ? 'photo' : 's' + S.seed}_${M.N}`;
const busy = async fn => { if (!M) return; status('Encoding…'); try { await fn(); } catch (e) { console.error(e); toast('Export failed: ' + e.message); } status(''); };
const readme = b => `Parallax texture set: ${b}\n\nalbedo.png      Base colour, sRGB\nheight16.png    16-bit height, white = high, Non-Color\nnormal_${S.nfmt}.png  Tangent-space normal, ${S.nfmt === 'gl' ? 'OpenGL / Y+ (Blender, Unity, Godot)' : 'DirectX / Y- (Unreal)'}, Non-Color\nao.png          Ambient occlusion, Non-Color\nroughness.png   Roughness, Non-Color\n\nPreview settings\n  Parallax depth: ${S.depth.toFixed(3)} of one tile (try Height Scale ${S.depth.toFixed(3)} in Unity HDRP / UE POM node)\n  Steps: ${S.minL} to ${S.maxL}\n  Tile size used in preview: ${S.tile} m\n\nBlender\n  Cycles: Displacement node from height16 with Midlevel 0.5, Material > Displacement = Displacement and Bump, or adaptive subdivision for true geometry.\n  EEVEE: plug the normal map into a Normal Map node; use a POM node group for parallax.\nUnreal: ParallaxOcclusionMapping material function, Heightmap Texture = height16, Height Ratio = ${S.depth.toFixed(3)}.\n`;
$('#dlh').addEventListener('click', () => busy(async () => save(base() + '_height16.png', await png16(M.h, M.N))));
$('#dln').addEventListener('click', () => busy(async () => save(base() + '_normal_' + S.nfmt + '.png', await pNrm())));
$('#dlc').addEventListener('click', () => busy(async () => save(base() + '_albedo.png', await pAlb())));
$('#dla').addEventListener('click', () => busy(async () => save(base() + '_ao.png', await pGrey(0))));
$('#dlr').addEventListener('click', () => busy(async () => save(base() + '_roughness.png', await pGrey(1))));
$('#dlall').addEventListener('click', () => busy(async () => {
  const b = base(), u8 = async bl => new Uint8Array(await bl.arrayBuffer());
  const z = zip([
    { name: b + '_albedo.png', data: await u8(await pAlb()) }, { name: b + '_height16.png', data: await u8(await png16(M.h, M.N)) },
    { name: b + '_normal_' + S.nfmt + '.png', data: await u8(await pNrm()) }, { name: b + '_ao.png', data: await u8(await pGrey(0)) },
    { name: b + '_roughness.png', data: await u8(await pGrey(1)) }, { name: 'README.txt', data: new TextEncoder().encode(readme(b)) }]);
  await save(b + '.zip', z);
}));
$('#glsl').addEventListener('click', () => { navigator.clipboard.writeText(POM).then(() => toast('POM shader copied'), () => toast('Copy was blocked by the browser')); });

/* ---------- preset thumbnails: built in the background for the chips on screen, then cached ---------- */
const THUMB = new Map(); let thumbsDone = false, thumbRun = 0;
function drawThumb(c, im) { c.getContext('2d').putImageData(im, 0, 0); }
async function paintThumbs() {
  if (!thumbsDone) return; const run = ++thumbRun, w = pool[pool.length - 1];
  for (const c of document.querySelectorAll('.pre canvas')) {
    const id = c.closest('.pre').dataset.id; if (THUMB.has(id)) { drawThumb(c, THUMB.get(id)); continue; }
    try {
      const d = await call(w, { type: 'gen', preset: id, P: S.par[id], seed: 7, N: 80, y0: 0, y1: 80 }), im = new ImageData(40, 40);
      for (let y = 0; y < 40; y++) for (let xx = 0; xx < 40; xx++) { const i = (y * 2) * 80 + xx * 2, o = (y * 40 + xx) * 4; im.data[o] = cl(d.alb[i * 3], 0, 1) * 255; im.data[o + 1] = cl(d.alb[i * 3 + 1], 0, 1) * 255; im.data[o + 2] = cl(d.alb[i * 3 + 2], 0, 1) * 255; im.data[o + 3] = 255; }
      THUMB.set(id, im); if (c.isConnected) drawThumb(c, im);
    } catch (e) { console.error(e); }
    if (run !== thumbRun) return;
  }
}
function thumbs() { thumbsDone = true; paintThumbs(); }

/* =====================================================================
   Render loop: only when something changed; adapts resolution to hold frame rate
   ===================================================================== */
let last = performance.now(), fps = 60, lt = 0, adT = 0, frames = 0, idle = false; const LP = new THREE.Vector3();
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; controls.update();
  if (S.lspeed <= 0 && !dirty) { if (!idle) { idle = true; hudT = 0; } if (now - hudT > 400) { hudT = now; hud.textContent = stTxt || `Idle · ${M ? M.N : 0} px maps · built in ${Math.round(genMs)} ms`; } return; }
  idle = false; fps += (1 / Math.max(dt, 1e-3) - fps) * .05; frames++; lt += dt * S.lspeed;
  const all = S.shape === 'all', road = S.shape === 'road', r = all ? 5.2 : road ? 2.6 : 2.3, cz = road ? 4.6 : 0, by = road || S.shape === 'plane' ? -.85 : 0;
  LP.set(Math.cos(lt) * r, by + S.lh, cz + Math.sin(lt) * r); lamp.position.copy(LP);
  camera.updateMatrixWorld(); U.lightV.value.copy(LP).applyMatrix4(camera.matrixWorldInverse); renderer.render(scene, camera); dirty = false;
  if (S.adaptive && now - adT > 1000 && frames > 20) {
    adT = now; frames = 0; let np = pr;
    if (fps < 42 && pr > prMax * .5) np = Math.max(prMax * .5, pr * .85); else if (fps > 57 && pr < prMax) np = Math.min(prMax, pr * 1.1);
    if (Math.abs(np - pr) > .01) { pr = np; renderer.setPixelRatio(pr); resize(); }
  }
  if (now - hudT > 400) { hudT = now; hud.textContent = stTxt || `${Math.round(fps)} fps · render ${Math.round(pr / prMax * 100)}% · ${M ? M.N : 0} px maps · built in ${Math.round(genMs)} ms on ${WN} thread${WN > 1 ? 's' : ''}`; }
}

/* =====================================================================
   Boot: ask a worker for the material catalogue, then build everything
   ===================================================================== */
(async () => {
  status('Starting…'); requestAnimationFrame(tick);
  try { const meta = await call(pool[0], { type: 'meta' }); PRESETS = meta.presets; GROUPS = meta.groups; BIOMES = meta.biomes; CAVITY = meta.cavity; for (const [n, ids] of BIOMES) for (const id of ids) BIO_OF[id] = n; }
  catch (e) { hud.textContent = 'Could not start the material library: ' + e.message; return; }
  $('#count').textContent = String(PRESETS.filter(p => p.id !== 'image').length);
  restore(); syncUniforms(); buildBiomeSelect(); buildPresetGrid(); buildControls(); buildParams(); syncShapes(); setView(0); layout(); frameCam(); resize();
  request(S.size);
})();
}
