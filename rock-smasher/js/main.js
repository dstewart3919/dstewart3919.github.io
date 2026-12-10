// Rock smasher: viewport, parallax shading, tap-to-hit, fracture, export.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as R from './rock.js';
import { makeRng } from '../vendor/dynamic-plants/core/rng.js';
import { makeZip } from '../vendor/dynamic-plants/core/zip.js';
import { png16 } from '../vendor/dynamic-plants/core/png.js';

const $ = (s) => document.querySelector(s);
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const coarse = matchMedia('(pointer:coarse)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
const status = (s) => { $('#status').textContent = s; };

/* ---------- state ---------- */
const S = {
  type: 'boulder', form: 'boulder', curve: 1, seed: 7, size: 1.2, detail: coarse ? 32 : 44, facets: 9, cut: .55, sharp: .7, lumps: .35, rough: .45, elong: .25, flat: .2,
  preset: 'bgranite', texSeed: 7, texSize: 512, par: {}, tile: .8, depth: .034, crack: .8, quality: coarse ? 1 : 2, shadows: true,
  power: .6, tough: 1, spread: 1, shards: 6, sound: true, name: 'rock', atlas: coarse ? 1024 : 2048, pieces: true,
};
const DEPTH_K = .38;                 // share of a material's flat-wall relief that suits a curved rock
const QUAL = [[4, 12], [6, 24], [10, 44]];
const CUBE_N = 512;

/* ---------- texture workers: the Parallax Texture Generator material library plus the rock materials in texworker.js ---------- */
const WN = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
const libUrl = new URL('./texworker.js', import.meta.url);
const pool = Array.from({ length: WN }, () => new Worker(libUrl));
const waits = new Map(); let jid = 0;
for (const w of pool) {
  w.onmessage = (e) => { const d = e.data, c = waits.get(d.id); if (!c) return; waits.delete(d.id); d.error ? c.rej(new Error(d.error)) : c.res(d); };
  w.onerror = (e) => { console.error(e); toast('Texture worker failed: ' + (e.message || 'unknown error')); };
}
function call(w, msg, tr = []) { return new Promise((res, rej) => { const id = ++jid; msg.id = id; waits.set(id, { res, rej }); w.postMessage(msg, tr); }); }
let PRESETS = [], CAVITY = {}, BIO_OF = {}, ROCKS = [];
const METAL = { bgold: 1 };
const presetOf = (id) => PRESETS.find((p) => p.id === id);
function defaultsOf(p) { const o = {}; for (const a of p.p) o[a[0]] = a[5]; for (const a of p.sel || []) o[a[0]] = a[2][0][0]; return o; }

/* ---------- renderer and scene ---------- */
const canvas = $('#gl'), stage = $('#stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#stats').textContent = 'WebGL 2 is not available in this browser.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const BG = 0x1b1d20;
renderer.setClearColor(BG);
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(BG, 9, 26);
const camera = new THREE.PerspectiveCamera(40, 1, .05, 120); camera.position.set(2.3, 1.5, 2.6);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.target.set(0, .45, 0); controls.maxPolarAngle = Math.PI * .49; controls.minDistance = .5; controls.maxDistance = 14;
let dirty = true; const inval = () => { dirty = true; };
controls.addEventListener('change', inval);
const SUN = new THREE.Vector3(3.2, 6, 2.6).normalize();
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.copy(SUN).multiplyScalar(8); sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); sun.shadow.bias = -.0006;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 20 }); sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, new THREE.HemisphereLight(0xaab4c4, 0x2a2622, .9));
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 1 }));
ground.receiveShadow = true; scene.add(ground);

/* ---------- rock shader: triplanar parallax occlusion mapping ----------
   The POM core (layer march, crossing interpolation, soft self-shadow, mip fade) is the Parallax Texture
   Generator's. Here it runs once per projection axis in rock space, and the height it marches is the
   material height minus the crack depth read from a damage cube map, so cracks get real parallax. */
const VS = `attribute float inner; attribute vec3 par;
uniform vec3 sunDir;
varying vec3 vRest, vPar, vNrm, vViewO, vSunO, vUpO; varying float vInner;
void main(){
  vRest = position; vPar = par; vNrm = normal; vInner = inner;
  vec4 wp = modelMatrix * vec4(position, 1.0); mat3 Rm = mat3(modelMatrix);
  vViewO = (cameraPosition - wp.xyz) * Rm; vSunO = sunDir * Rm; vUpO = vec3(0.0, 1.0, 0.0) * Rm;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FS = `uniform sampler2D albMap, nrmMap, matMap, hMap; uniform samplerCube dmgMap;
uniform float tile, depth, crackK, minL, maxL, softK, texSize, lodLo, ambient, metal; uniform bool shadowsOn; uniform vec3 sunCol, freshCol;
varying vec3 vRest, vPar, vNrm, vViewO, vSunO, vUpO; varying float vInner;
vec2 gX, gY, uv0; float D, fadeK; vec3 cT, cB, jRx, jRy, jQx, jQy; float jE, jF, jG, jDet;
// a step along the surface in rock space, expressed in crack space (the undeformed rock), from screen derivatives
vec3 toCrack(vec3 t){ float a = dot(jRx, t), b = dot(jRy, t); return ((jG * a - jF * b) * jQx + (jE * b - jF * a) * jQy) / jDet; }
float crackAt(vec2 uv){ vec2 d = (uv - uv0) / tile; vec2 c = textureLod(dmgMap, vPar + cT * d.x + cB * d.y, 0.0).rg; return vInner > 0.5 ? c.g : c.r; }
float hgt(vec2 uv){ return max(textureGrad(hMap, uv, gX, gY).r - crackK * crackAt(uv), 0.0); }
void pomSetup(){ float lod = log2(max(length(gX), length(gY)) * texSize); fadeK = 1.0 - smoothstep(lodLo, lodLo + 1.5, lod); D = depth * fadeK; }
vec2 parallax(vec2 uv, vec3 V, out float dHit){
  dHit = 1.0 - hgt(uv);
  if(D < 1e-4) return uv;
  float n = max(2.0, floor(mix(maxL, minL, clamp(V.z, 0.0, 1.0)) * mix(0.3, 1.0, fadeK)));
  float ld = 1.0 / n; vec2 dUV = V.xy / max(V.z, 0.22) * D / n;
  vec2 c = uv; float cur = 0.0; float d = dHit;
  for(int i = 0; i < 64; i++){ if(cur >= d || float(i) >= n) break; c -= dUV; d = 1.0 - hgt(c); cur += ld; }
  vec2 pc = c + dUV; float after = d - cur; float before = (1.0 - hgt(pc)) - cur + ld;
  float w = after / (after - before + 1e-6); c = mix(c, pc, w); dHit = cur - ld * w; return c;
}
float pomShadow(vec2 uv, float h0, vec3 L){
  if(L.z <= 0.0) return 0.0;
  if(D < 1e-4) return 1.0;
  float n = floor((8.0 + 10.0 * (1.0 - L.z)) * mix(0.4, 1.0, fadeK)); float dh = (1.0 - h0) / n; if(dh < 1e-4) return 1.0;
  vec2 duv = L.xy / max(L.z, 0.22) * D * dh; vec2 p = uv + duv; float hh = h0 + dh; float s = 0.0;
  for(int i = 0; i < 20; i++){ if(float(i) >= n || s >= 1.0) break; float diff = hgt(p) - hh; if(diff > 0.0) s = max(s, diff * softK * (1.0 - float(i) / n)); p += duv; hh += dh; }
  return 1.0 - clamp(s, 0.0, 1.0);
}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){
  vec3 N = normalize(vNrm), V = normalize(vViewO), L = normalize(vSunO), up = normalize(vUpO);
  jRx = dFdx(vRest); jRy = dFdy(vRest); jQx = dFdx(vPar); jQy = dFdy(vPar); jE = dot(jRx, jRx); jF = dot(jRx, jRy); jG = dot(jRy, jRy); jDet = max(jE * jG - jF * jF, 1e-18);
  vec3 dpx = jRx * tile, dpy = jRy * tile;
  vec3 w = pow(abs(N), vec3(6.0)); w /= (w.x + w.y + w.z);
  vec3 alb = vec3(0.0), nrm = vec3(0.0); float ao = 0.0, rough = 0.0, sh = 0.0, shW = 0.0, ck = 0.0, wsum = 0.0;
  for(int a = 0; a < 3; a++){
    float wa = a == 0 ? w.x : (a == 1 ? w.y : w.z); if(wa < 0.06) continue;
    vec3 T, B; float s;
    if(a == 0){ s = N.x < 0.0 ? -1.0 : 1.0; T = vec3(0.0, 0.0, -s); B = vec3(0.0, 1.0, 0.0); }
    else if(a == 1){ s = N.y < 0.0 ? -1.0 : 1.0; T = vec3(s, 0.0, 0.0); B = vec3(0.0, 0.0, -1.0); }
    else { s = N.z < 0.0 ? -1.0 : 1.0; T = vec3(s, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
    uv0 = vec2(dot(vRest, T), dot(vRest, B)) * tile + vec2(0.37, 0.61) * float(a);
    gX = vec2(dot(dpx, T), dot(dpx, B)); gY = vec2(dot(dpy, T), dot(dpy, B)); cT = toCrack(T); cB = toCrack(B); pomSetup();
    vec3 Tp = normalize(T - N * dot(N, T)), Bp = normalize(B - N * dot(N, B));
    vec3 Vt = normalize(vec3(dot(V, Tp), dot(V, Bp), max(dot(V, N), 0.05)));
    float dHit; vec2 uv = parallax(uv0, Vt, dHit);
    alb += wa * textureGrad(albMap, uv, gX, gY).rgb;
    vec3 nt = textureGrad(nrmMap, uv, gX, gY).xyz * 2.0 - 1.0;
    nrm += wa * normalize(Tp * nt.x + Bp * nt.y + N * nt.z);
    vec2 mt = textureGrad(matMap, uv, gX, gY).rg; ao += wa * mt.r; rough += wa * mt.g;
    ck += wa * crackAt(uv); wsum += wa;
    if(shadowsOn && wa > 0.3){ vec3 Lt = vec3(dot(L, Tp), dot(L, Bp), dot(L, N)); sh += wa * pomShadow(uv, 1.0 - dHit, normalize(Lt)); shW += wa; }
  }
  alb /= wsum; ao /= wsum; rough /= wsum; ck /= wsum; sh = shW > 0.0 ? sh / shW : 1.0;
  vec3 Nn = normalize(nrm);
  if(vInner > 0.5){ float l = dot(alb, vec3(0.3, 0.55, 0.15)), fl = dot(freshCol, vec3(0.3, 0.55, 0.15)); alb = mix(alb, freshCol * l / max(fl, 1e-3), 0.75) * 1.25; rough = min(1.0, rough + 0.05); }
  float cs = smoothstep(0.04, 0.5, ck); alb *= mix(1.0, 0.22, cs); ao *= mix(1.0, 0.55, cs);
  float NdL = max(dot(Nn, L), 0.0) * smoothstep(-0.15, 0.2, dot(N, L));
  vec3 H = normalize(L + V); float NdH = max(dot(Nn, H), 0.0), NdV = max(dot(Nn, V), 0.0);
  float sp = mix(4.0, 900.0, pow(1.0 - rough, 3.0));
  vec3 F0 = mix(vec3(0.04), alb, metal), fr = F0 + (1.0 - F0) * pow(1.0 - NdV, 5.0), dif = alb * (1.0 - metal);
  vec3 spec = pow(NdH, sp) * (sp + 8.0) / 25.0 * fr * (1.0 - rough * 0.85);
  float upk = dot(Nn, up) * 0.5 + 0.5;
  vec3 amb = mix(vec3(0.16, 0.14, 0.12), vec3(0.42, 0.46, 0.54), upk) * ambient;
  vec3 Rv = reflect(-V, Nn); float ru = dot(Rv, up);
  vec3 env = mix(vec3(0.10, 0.095, 0.09), mix(vec3(0.55, 0.58, 0.62), vec3(0.3, 0.42, 0.62), smoothstep(0.0, 0.9, ru)), smoothstep(-0.25, 0.15, ru)) + sunCol * 0.25 * pow(max(dot(Rv, L), 0.0), mix(6.0, 60.0, 1.0 - rough));
  vec3 refl = env * fr * mix(pow(1.0 - rough, 2.0), 1.0 - rough * 0.55, metal) * ao;
  vec3 col = dif * (amb + 0.14 * NdV) * ao + (dif * NdL + spec) * sh * sunCol + refl;
  gl_FragColor = vec4(pow(aces(col * 1.1), vec3(1.0 / 2.2)), 1.0);
}`;
const U = {
  albMap: { value: null }, nrmMap: { value: null }, matMap: { value: null }, hMap: { value: null }, dmgMap: { value: null },
  tile: { value: 1 }, depth: { value: .06 }, crackK: { value: .8 }, minL: { value: 6 }, maxL: { value: 24 }, softK: { value: 14 }, texSize: { value: 512 }, lodLo: { value: 4.5 },
  ambient: { value: 1 }, metal: { value: 0 }, shadowsOn: { value: true }, sunDir: { value: SUN }, sunCol: { value: new THREE.Color(2.15, 1.95, 1.7) }, freshCol: { value: new THREE.Color(.4, .4, .4) },
};
const rockMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS }); rockMat.visible = false;   // shown once the first maps are built
function syncUniforms() {
  U.tile.value = 1 / S.tile; U.depth.value = S.depth; U.crackK.value = S.crack; U.minL.value = QUAL[S.quality][0]; U.maxL.value = QUAL[S.quality][1]; U.shadowsOn.value = S.shadows; inval();
}

/* ---------- damage cube map (cracks): R = weathered outer surface, G = fracture faces ---------- */
const dmgFaces = Array.from({ length: 6 }, () => new Uint8Array(CUBE_N * CUBE_N * 2));
const dmgTex = new THREE.CubeTexture(dmgFaces.map((d) => { const t = new THREE.DataTexture(d, CUBE_N, CUBE_N, THREE.RGFormat, THREE.UnsignedByteType); return t; }));
dmgTex.format = THREE.RGFormat; dmgTex.type = THREE.UnsignedByteType; dmgTex.minFilter = dmgTex.magFilter = THREE.LinearFilter; dmgTex.generateMipmaps = false; dmgTex.unpackAlignment = 1; dmgTex.needsUpdate = true;
U.dmgMap.value = dmgTex;
function clearDamage() { for (const f of dmgFaces) f.fill(0); dmgTex.needsUpdate = true; }

/* ---------- material maps ---------- */
let M = null;
function texRGBA(d, N, srgb) { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function texH(lv, N) { const t = new THREE.DataTexture(lv[0], N, N, THREE.RedFormat, THREE.HalfFloatType); t.mipmaps = lv.map((d, k) => ({ data: d, width: Math.max(1, N >> k), height: Math.max(1, N >> k) })); t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
function flipRGBA(src, N) { const o = new Uint8Array(N * N * 4), r = N * 4; for (let y = 0; y < N; y++) o.set(src.subarray(y * r, y * r + r), (N - 1 - y) * r); return o; }
function setTex(k, t) { const o = U[k].value; U[k].value = t; if (o) o.dispose(); }
function norm01(h) { let lo = 1e9, hi = -1e9; for (let i = 0; i < h.length; i++) { const x = h[i]; if (x < lo) lo = x; if (x > hi) hi = x; } const k = hi > lo ? 1 / (hi - lo) : 1; for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) * k; }
async function generateMaps(N, snap) {
  const k = N <= 128 ? 1 : pool.length, step = Math.ceil(N / k);
  const parts = await Promise.all(pool.slice(0, k).map(async (w, j) => { const y0 = j * step, y1 = Math.min(N, y0 + step); return [y0, await call(w, { type: 'gen', preset: snap.preset, P: snap.P, seed: snap.seed, N, y0, y1 })]; }));
  const m = { N, alb: new Float32Array(N * N * 3), h: new Float32Array(N * N), r: new Float32Array(N * N) };
  for (const [y0, d] of parts) { m.alb.set(d.alb, y0 * N * 3); m.h.set(d.h, y0 * N); m.r.set(d.r, y0 * N); }
  norm01(m.h);
  const post = await call(pool[0], { type: 'post', h: m.h.slice(), N, D: .05, nup: false });
  m.occ = post.occ; m.nrm = post.nrm; m.mips = post.mips;
  const cav = CAVITY[BIO_OF[snap.preset]] || 0;
  if (cav > 0) { const kk = 2.2 * cav; for (let i = 0; i < N * N; i++) { const f = 1 - Math.min(.55, m.occ[i] * kk); m.alb[i * 3] *= f; m.alb[i * 3 + 1] *= f; m.alb[i * 3 + 2] *= f; } }
  return m;
}
function applyMaps(m) {
  M = m; const N = m.N, a = new Uint8Array(N * N * 4), mt = new Uint8Array(N * N * 4); let r = 0, g = 0, b = 0;
  for (let i = 0; i < N * N; i++) {
    const x = cl(m.alb[i * 3], 0, 1), y = cl(m.alb[i * 3 + 1], 0, 1), z = cl(m.alb[i * 3 + 2], 0, 1); r += x; g += y; b += z;
    a[i * 4] = x * 255; a[i * 4 + 1] = y * 255; a[i * 4 + 2] = z * 255; a[i * 4 + 3] = 255;
    mt[i * 4] = cl(1 - m.occ[i] * 2.2, 0, 1) * 255; mt[i * 4 + 1] = cl(m.r[i], 0, 1) * 255; mt[i * 4 + 3] = 255;
  }
  const n = N * N; M.avg = [r / n, g / n, b / n];
  U.freshCol.value.setRGB(Math.pow(r / n, 2.2), Math.pow(g / n, 2.2), Math.pow(b / n, 2.2));
  setTex('albMap', texRGBA(flipRGBA(a, N), N, true)); setTex('hMap', texH(m.mips, N)); setTex('nrmMap', texRGBA(flipRGBA(m.nrm, N), N, false)); setTex('matMap', texRGBA(flipRGBA(mt, N), N, false));
  U.texSize.value = N; M.mips = null; rockMat.visible = true; inval();
}
let genBusy = false, pend = false, gt = 0;
function regenMaps(delay = 60) { clearTimeout(gt); gt = setTimeout(() => { pend = true; if (!genBusy) pump(); }, delay); }
async function pump() {
  if (!pend) return; pend = false; genBusy = true; status(`Building ${S.texSize} px surface maps…`);
  const snap = { preset: S.preset, P: structuredClone(S.par[S.preset]), seed: S.texSeed };
  try { const m = await generateMaps(S.texSize, snap); U.metal.value = METAL[snap.preset] || 0; applyMaps(m); } catch (e) { console.error(e); toast('Surface generation failed: ' + e.message); }
  genBusy = false; status(''); if (pend) pump();
}

/* ---------- pieces ---------- */
let pieces = [], vol0 = 1, rockInfo = null, hits = 0, lastPiece = null, seq = 1;
function makePiece(m, meas, body, hpMax) {
  const n = m.nTri * 3, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), par = new Float32Array(n * 3), inner = new Float32Array(n), s = m.soup;
  for (let i = 0; i < n; i++) { const o = i * R.STRIDE; pos[i * 3] = s[o]; pos[i * 3 + 1] = s[o + 1]; pos[i * 3 + 2] = s[o + 2]; nrm[i * 3] = s[o + 3]; nrm[i * 3 + 1] = s[o + 4]; nrm[i * 3 + 2] = s[o + 5]; inner[i] = s[o + 8]; par[i * 3] = s[o + 9]; par[i * 3 + 1] = s[o + 10]; par[i * 3 + 2] = s[o + 11]; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('inner', new THREE.BufferAttribute(inner, 1)); geo.setAttribute('par', new THREE.BufferAttribute(par, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...meas.com), meas.rad);
  const mesh = new THREE.Mesh(geo, rockMat); mesh.castShadow = true; scene.add(mesh);
  const p = { m, meas, body, mesh, hp: hpMax, hpMax }; mesh.userData.piece = p; syncMesh(p); return p;
}
function syncMesh(p) {
  const b = p.body, c = R.quatRotate(b.q, p.meas.com);
  p.mesh.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]); p.mesh.position.set(b.pos[0] - c[0], b.pos[1] - c[1], b.pos[2] - c[2]); p.mesh.updateMatrixWorld();
}
function dropPiece(p) { scene.remove(p.mesh); p.mesh.geometry.dispose(); }
const hpFor = (vol) => Math.max(.35, 3 * S.tough * Math.sqrt(vol / vol0));
let rebuildT = 0, lastFit = '';
function rebuildRock(delay = 0) { clearTimeout(rebuildT); rebuildT = setTimeout(doRebuild, delay); }
function doRebuild() {
  for (const p of pieces) dropPiece(p); pieces = []; clearDamage(); hits = 0; lastPiece = null;
  const g = R.generateRock(S), m = R.toSoup(g), meas = R.measure(m); rockInfo = g; vol0 = meas.vol;
  // boulders drop and settle on a face; standing forms (spires, arches) start planted and at rest until they are hit
  const standing = ['spire', 'hoodoo', 'arch', 'horn'].includes(S.form);
  const body = R.makeBody(meas, [meas.com[0], meas.com[1] - g.minY + (standing ? -.02 * g.height : .04), meas.com[2]], [0, 0, 0, 1]); body.asleep = standing;
  lastPiece = makePiece(m, meas, body, hpFor(meas.vol)); pieces.push(lastPiece);
  const ty = g.height * .45, dy = ty - controls.target.y; controls.target.y = ty; camera.position.y += dy;
  const fit = S.size + S.form; if (fit !== lastFit) { lastFit = fit; const want = 1.9 * S.size + .9, dist = camera.position.distanceTo(controls.target); camera.position.sub(controls.target).multiplyScalar(want / dist).add(controls.target); }
  const k = S.size * 3.2; Object.assign(sun.shadow.camera, { left: -k, right: k, top: k, bottom: -k }); sun.shadow.camera.updateProjectionMatrix();
  updateHud(); inval();
}
function updateHud() {
  const tris = pieces.reduce((a, p) => a + p.m.nTri, 0);
  $('#stats').textContent = `${pieces.length} ${pieces.length === 1 ? 'piece' : 'pieces'} · ${tris.toLocaleString()} tris · ${hits} ${hits === 1 ? 'hit' : 'hits'}`;
  const p = lastPiece && pieces.includes(lastPiece) ? lastPiece : null, f = p ? cl(p.hp / p.hpMax, 0, 1) : 0, bar = $('#bar i');
  bar.style.width = (p ? f * 100 : 0) + '%'; bar.style.background = f > .5 ? 'var(--good)' : 'var(--accent)';
  $('#meterLabel').textContent = pieces.length > 1 ? 'Last hit piece' : 'Integrity';
}

/* ---------- dust ---------- */
const DN = 500, dPos = new Float32Array(DN * 3), dVel = new Float32Array(DN * 3), dLife = new Float32Array(DN), dSize = new Float32Array(DN); let dNext = 0, dLive = 0;
const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute('life', new THREE.BufferAttribute(dLife, 1)); dGeo.setAttribute('psize', new THREE.BufferAttribute(dSize, 1));
const dust = new THREE.Points(dGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: U.freshCol, px: { value: 600 } },
  vertexShader: 'attribute float life, psize; varying float vL; uniform float px; void main(){ vL = life; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = life > 0.0 ? psize * px / -mv.z * (1.6 - 0.6 * life) : 0.0; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 col; varying float vL; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d) * vL * 0.28; if(a < 0.01) discard; gl_FragColor = vec4(pow(col * 1.6 + 0.08, vec3(1.0 / 2.2)), a); }' }));
dust.frustumCulled = false; scene.add(dust);
function puff(at, dir, n, speed, size) {
  for (let i = 0; i < n; i++) {
    const k = dNext; dNext = (dNext + 1) % DN; const r = [Math.random() - .5, Math.random() - .2, Math.random() - .5];
    dPos[k * 3] = at.x + r[0] * size; dPos[k * 3 + 1] = at.y + r[1] * size; dPos[k * 3 + 2] = at.z + r[2] * size;
    dVel[k * 3] = (dir.x * .6 + r[0] * 1.6) * speed; dVel[k * 3 + 1] = (dir.y * .6 + r[1] * 1.6 + .5) * speed; dVel[k * 3 + 2] = (dir.z * .6 + r[2] * 1.6) * speed;
    dLife[k] = .6 + Math.random() * .4; dSize[k] = size * (.5 + Math.random());
  }
  dLive = 1;
}
function stepDust(dt) {
  if (!dLive) return; let any = false;
  for (let k = 0; k < DN; k++) { if (dLife[k] <= 0) continue; dLife[k] -= dt * .9; if (dLife[k] <= 0) { dLife[k] = 0; continue; } any = true; const dr = 1 - 2.5 * dt; dVel[k * 3] *= dr; dVel[k * 3 + 1] = dVel[k * 3 + 1] * dr - 1.2 * dt; dVel[k * 3 + 2] *= dr; dPos[k * 3] += dVel[k * 3] * dt; dPos[k * 3 + 1] = Math.max(.01, dPos[k * 3 + 1] + dVel[k * 3 + 1] * dt); dPos[k * 3 + 2] += dVel[k * 3 + 2] * dt; }
  dGeo.attributes.position.needsUpdate = true; dGeo.attributes.life.needsUpdate = true; dGeo.attributes.psize.needsUpdate = true; dLive = any ? 1 : 0; inval();
}

/* ---------- sound ---------- */
let actx = null, noiseBuf = null;
function audio() {
  if (!S.sound) return null;
  try { if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
  return actx;
}
function thud(power, broke) {
  const a = audio(); if (!a) return; const t = a.currentTime, len = broke ? .7 : .16;
  const src = a.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = .7 + Math.random() * .5;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(broke ? 2600 : 1500 + 1500 * power, t); f.frequency.exponentialRampToValueAtTime(broke ? 300 : 500, t + len);
  const g = a.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25 + .35 * power, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  src.connect(f).connect(g).connect(a.destination); src.start(t, Math.random() * .3, len + .05);
  const o = a.createOscillator(), og = a.createGain(); o.frequency.setValueAtTime(broke ? 70 : 110, t); o.frequency.exponentialRampToValueAtTime(40, t + .18);
  og.gain.setValueAtTime(.35 * power + .1, t); og.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(og).connect(a.destination); o.start(t); o.stop(t + .25);
}

/* ---------- hitting and breaking ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitAt(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(pieces.map((p) => p.mesh), false)[0]; if (!h) return;
  const p = h.object.userData.piece, dir = ray.ray.direction.clone(), rest = p.mesh.worldToLocal(h.point.clone());
  hits++; lastPiece = p; $('#hint').style.opacity = 0;
  const power = S.power, rng = makeRng(seq++ * 977 + S.seed);
  // cracks: a branching fractal grown from the impact point, stamped into the damage cube
  const reach = cl(p.meas.rad * (.35 + .9 * power) * S.spread, .03, S.size);
  const segs = R.growCrack(seq * 31 + S.seed, reach, 3 + Math.round(3 * power + rng() * 2));
  const onInner = h.face ? h.object.geometry.attributes.inner.getX(h.face.a) > .5 : false;
  // the hit in crack space: interpolate the undeformed-rock coordinate across the triangle that was struck
  const ga = h.object.geometry.attributes, tA = new THREE.Vector3().fromBufferAttribute(ga.position, h.face.a), tB = new THREE.Vector3().fromBufferAttribute(ga.position, h.face.b), tC = new THREE.Vector3().fromBufferAttribute(ga.position, h.face.c);
  const bc = THREE.Triangle.getBarycoord(rest, tA, tB, tC, new THREE.Vector3()) || new THREE.Vector3(1, 0, 0), q = [0, 0, 0];
  for (const [w, i] of [[bc.x, h.face.a], [bc.y, h.face.b], [bc.z, h.face.c]]) { q[0] += w * ga.par.getX(i); q[1] += w * ga.par.getY(i); q[2] += w * ga.par.getZ(i); }
  R.stampCracks(dmgFaces, CUBE_N, q, segs, .9 + 1.5 * power, .55 + .45 * power, onInner ? 1 : 0, 2); dmgTex.needsUpdate = true;
  p.hp -= power * rng.range(.8, 1.25);
  R.applyImpulse(p.body, [h.point.x, h.point.y, h.point.z], [dir.x * power * p.body.mass * .45, dir.y * power * p.body.mass * .45, dir.z * power * p.body.mass * .45]);
  const out = dir.clone().multiplyScalar(-1);
  puff(h.point, out, 8 + Math.round(16 * power), .9 + power, .035 * S.size);
  const broke = p.hp <= 0;
  if (broke) breakPiece(p, rest, h.point, dir, power, rng);
  thud(power, broke); try { navigator.vibrate?.(broke ? [30, 20, 40] : 12); } catch (e) { /* no haptics */ }
  updateHud(); inval();
}
function breakPiece(p, rest, hitW, dir, power, rng) {
  const frac = p.meas.vol / vol0, i = pieces.indexOf(p);
  const crumble = () => { pieces.splice(i, 1); puff(new THREE.Vector3(...p.body.pos), new THREE.Vector3(0, 1, 0), 30, 1.2, Math.min(.06 * S.size, p.meas.rad * .7)); dropPiece(p); };
  if (frac < .004 || pieces.length > 70) { crumble(); return; }
  const want = cl(Math.round(S.shards * (.55 + .8 * power) * Math.min(1, .4 + frac * 5)), 2, 14);
  const sites = R.pickSites(p.m, p.meas.com, [rest.x, rest.y, rest.z], want, (rng() * 1e9) | 0);
  const cells = R.fracture(p.m, sites);
  if (cells.length < 2) { p.hp = p.hpMax * .3; return; }
  pieces.splice(i, 1);
  const pv = new THREE.Vector3(...p.body.vel), po = new THREE.Vector3(...p.body.om), parentPos = new THREE.Vector3(...p.body.pos);
  for (const c of cells) {
    const meas = R.measure(c); if (meas.vol < vol0 * 2e-5) continue;
    const cw = p.mesh.localToWorld(new THREE.Vector3(...meas.com)), body = R.makeBody(meas, [cw.x, cw.y, cw.z], p.body.q);
    const away = cw.clone().sub(hitW), dist = away.length() + 1e-4; away.multiplyScalar(1 / dist);
    const kick = power * (1.1 + rng() * .9) / (.6 + 2.5 * dist / S.size) * S.size;
    const v = pv.clone().add(po.clone().cross(cw.clone().sub(parentPos))).addScaledVector(away, kick).addScaledVector(dir, power * .5);
    v.y += .5 * power + .25;
    body.vel = [v.x, v.y, v.z]; body.om = [rng.signed() * 5 * power + po.x, rng.signed() * 5 * power + po.y, rng.signed() * 5 * power + po.z]; body.grace = .5;
    const np = makePiece(c, meas, body, hpFor(meas.vol)); pieces.push(np);
  }
  puff(hitW, dir.clone().multiplyScalar(-1), 45, 1.8, Math.min(.05 * S.size, p.meas.rad * .35));
  dropPiece(p); lastPiece = null;
}
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; audio(); });
canvas.addEventListener('pointerup', (e) => { if (!down || down.id !== e.pointerId) return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null; if (d < 10 && dt < 700) hitAt(e.clientX, e.clientY); });
canvas.addEventListener('pointercancel', () => { down = null; });

/* ---------- frame loop ---------- */
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dust.material.uniforms.px.value = h * renderer.getPixelRatio() * .9; inval(); }
new ResizeObserver(resize).observe(stage);
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const awake = pieces.some((p) => !p.body.asleep);
  if (awake) {
    acc += dt; const h = 1 / 120, bodies = pieces.map((p) => p.body);
    while (acc >= h) { R.stepBodies(bodies, h); acc -= h; }
    for (const p of pieces) { if (!Number.isFinite(p.body.pos[1])) { p.body.pos = [0, 1, 0]; p.body.vel = [0, 0, 0]; p.body.om = [0, 0, 0]; p.body.q = [0, 0, 0, 1]; } syncMesh(p); }
    dirty = true;
  }
  stepDust(dt); controls.update();
  if (dirty) { dirty = false; renderer.render(scene, camera); }
}

/* ---------- export ---------- */
const BAKE_VS = `attribute vec3 par; uniform float grow; varying vec3 vRest, vPar, vNrm;
void main(){ vRest = position; vPar = par; vNrm = normal; vec2 cell = floor(uv * vec2(3.0, 2.0)), c = (cell + 0.5) / vec2(3.0, 2.0); vec2 p = c + (uv - c) * grow; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const BAKE_FS = `uniform sampler2D albMap, nrmMap, matMap, hMap; uniform samplerCube dmgMap; uniform float tile, crackK, metal; uniform int mode;
varying vec3 vRest, vPar, vNrm;
void main(){
  vec3 N = normalize(vNrm); vec3 w = pow(abs(N), vec3(6.0)); w /= (w.x + w.y + w.z);
  vec3 alb = vec3(0.0), nrm = vec3(0.0); float ao = 0.0, rough = 0.0, h = 0.0;
  for(int a = 0; a < 3; a++){
    float wa = a == 0 ? w.x : (a == 1 ? w.y : w.z); vec3 T, B; float s;
    if(a == 0){ s = N.x < 0.0 ? -1.0 : 1.0; T = vec3(0.0, 0.0, -s); B = vec3(0.0, 1.0, 0.0); }
    else if(a == 1){ s = N.y < 0.0 ? -1.0 : 1.0; T = vec3(s, 0.0, 0.0); B = vec3(0.0, 0.0, -1.0); }
    else { s = N.z < 0.0 ? -1.0 : 1.0; T = vec3(s, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
    vec2 uv = vec2(dot(vRest, T), dot(vRest, B)) * tile + vec2(0.37, 0.61) * float(a);
    vec3 Tp = normalize(T - N * dot(N, T)), Bp = normalize(B - N * dot(N, B));
    alb += wa * texture2D(albMap, uv).rgb; vec3 nt = texture2D(nrmMap, uv).xyz * 2.0 - 1.0; nrm += wa * normalize(Tp * nt.x + Bp * nt.y + N * nt.z);
    vec2 mt = texture2D(matMap, uv).rg; ao += wa * mt.r; rough += wa * mt.g; h += wa * texture2D(hMap, uv).r;
  }
  float ck = textureLod(dmgMap, vPar, 0.0).r, cs = smoothstep(0.04, 0.5, ck);
  if(mode == 0){ gl_FragColor = vec4(pow(alb * mix(1.0, 0.22, cs), vec3(1.0 / 2.2)), 1.0); return; }
  if(mode == 1){
    vec3 Tu = dFdx(vRest), Bv = dFdy(vRest); vec3 T = normalize(Tu - N * dot(N, Tu)); vec3 B = cross(N, T); if(dot(B, Bv) < 0.0) B = -B;
    vec3 n = normalize(nrm); gl_FragColor = vec4(normalize(vec3(dot(n, T), dot(n, B), dot(n, N))) * 0.5 + 0.5, 1.0); return; }
  if(mode == 2){ gl_FragColor = vec4(ao * mix(1.0, 0.55, cs), rough, metal, 1.0); return; }
  float v = clamp(h - crackK * ck, 0.0, 1.0) * 65535.0; gl_FragColor = vec4(floor(v / 256.0) / 255.0, mod(floor(v), 256.0) / 255.0, 0.0, 1.0);
}`;
function bakeAtlas(g, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(g.position, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); geo.setAttribute('par', new THREE.BufferAttribute(g.param, 3)); geo.setIndex(new THREE.BufferAttribute(g.index, 1));
  const mode = { value: 0 }, mk = (grow) => new THREE.ShaderMaterial({ uniforms: { ...U, mode, grow: { value: grow } }, vertexShader: BAKE_VS, fragmentShader: BAKE_FS, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  const sc = new THREE.Scene(), a = new THREE.Mesh(geo, mk(1.045)), b = new THREE.Mesh(geo, mk(1)); a.frustumCulled = b.frustumCulled = false; a.renderOrder = 0; b.renderOrder = 1; sc.add(a, b);
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false }), cam = new THREE.Camera(), out = [];
  const avg = M.avg, clears = [new THREE.Color(avg[0], avg[1], avg[2]), new THREE.Color(.5, .5, 1), new THREE.Color(1, .9, 0), new THREE.Color(.5, 0, 0)];
  const keep = renderer.getClearColor(new THREE.Color()), sm = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  for (let k = 0; k < 4; k++) {
    mode.value = k; renderer.setRenderTarget(rt); renderer.setClearColor(clears[k], 1); renderer.clear(); renderer.render(sc, cam);
    const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); out.push(px);
  }
  renderer.setRenderTarget(null); renderer.setClearColor(keep, 1); renderer.shadowMap.autoUpdate = sm; rt.dispose(); a.material.dispose(); b.material.dispose();
  return { geo, maps: out };
}
function toCanvas(px, size) { const c = document.createElement('canvas'); c.width = c.height = size; const ctx = c.getContext('2d'), im = ctx.createImageData(size, size), r = size * 4; for (let y = 0; y < size; y++) im.data.set(px.subarray(y * r, y * r + r), (size - 1 - y) * r); ctx.putImageData(im, 0, 0); return c; }
const pngOf = async (c) => new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());
const toGLB = (obj) => new Promise((res, rej) => new GLTFExporter().parse(obj, (r) => res(new Uint8Array(r)), rej, { binary: true }));
let downloads = null;
try { window.claude?.use?.('downloads').then((d) => { downloads = d; }).catch(() => {}); } catch (e) { /* not in Claude */ }
async function saveBlob(blob, filename) {
  if (!downloads && window.claude?.use) { try { downloads = await Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]); } catch (e) { /* ignore */ } }
  if (downloads) { try { await downloads.save({ filename, data: blob }); toast(`Saved ${filename}`); } catch (e) { if (e?.code !== 'declined') toast(`Could not save the file: ${e?.message || e?.code || 'unknown error'}`); } return; }
  const url = URL.createObjectURL(blob), a = el('a', { href: url, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast(`Exported ${filename} (${(blob.size / 1048576).toFixed(1)} MB)`);
}
let exporting = false;
async function exportZip() {
  if (exporting) return; if (!M) { toast('The surface maps are still building. Try again in a moment.'); return; }
  exporting = true; $('#bExport').disabled = true; status('Baking textures and writing files…');
  await new Promise((r) => setTimeout(r, 30));
  try {
    const name = (S.name || 'rock').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') || 'rock', size = S.atlas;
    const g = R.generateRock(S), { geo, maps } = bakeAtlas(g, size);
    const cAlb = toCanvas(maps[0], size), cNrm = toCanvas(maps[1], size), cOrm = toCanvas(maps[2], size);
    const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const tA = tex(cAlb, true), tN = tex(cNrm, false), tO = tex(cOrm, false);
    const outer = new THREE.MeshStandardMaterial({ name: `${name}_surface`, map: tA, normalMap: tN, aoMap: tO, roughnessMap: tO, metalnessMap: tO, metalness: 1, roughness: 1 });
    const fresh = new THREE.MeshStandardMaterial({ name: `${name}_fracture`, color: new THREE.Color().setRGB(M.avg[0], M.avg[1], M.avg[2], THREE.SRGBColorSpace).multiplyScalar(1.15), roughness: U.metal.value ? .45 : .95, metalness: U.metal.value });
    geo.deleteAttribute('par'); const whole = new THREE.Mesh(geo, outer); whole.name = name;
    const files = [{ name: `${name}.glb`, data: await toGLB(whole) }];
    const manifest = {
      generator: 'Rock smasher', asset: name, units: 'metres', up: '+Y', created: new Date().toISOString(),
      rock: { type: S.type, form: S.form, curve: S.curve, seed: S.seed, size: S.size, detail: S.detail, facets: S.facets, cut: S.cut, sharp: S.sharp, lumps: S.lumps, rough: S.rough, elong: S.elong, flat: S.flat, triangles: g.index.length / 3 },
      surface: { preset: S.preset, params: S.par[S.preset], seed: S.texSeed, tileMetres: S.tile },
      textures: { size: [size, size], layout: 'one atlas, 3 x 2 cells (one per cube face of the rock)', albedo: `textures/${name}_albedo.png`, normal: `textures/${name}_normal_gl.png`, orm: `textures/${name}_orm.png`, height16: `textures/${name}_height16.png` },
      parallax: { reliefMetres: +(S.depth * S.tile).toFixed(4), note: 'height16 is 16-bit, white = high, and already has the cracks cut in. Parallax depth = reliefMetres along the surface normal. The normal map is OpenGL (Y+); flip green for DirectX or Unreal. orm = occlusion (R), roughness (G), metallic (B, always 0).' },
    };
    if (S.pieces && pieces.length > 1) {
      const root = new THREE.Group(); root.name = `${name}_pieces`; let k = 0;
      for (const p of pieces) {
        const s = p.m.soup, n = p.m.nTri, ST = R.STRIDE, T3 = ST * 3, order = []; for (let t = 0; t < n; t++) if (s[t * T3 + 8] < .5) order.push(t); const nOuter = order.length; for (let t = 0; t < n; t++) if (s[t * T3 + 8] >= .5) order.push(t);
        const pos = new Float32Array(n * 9), nrm = new Float32Array(n * 9), uv = new Float32Array(n * 6), c = p.meas.com;
        order.forEach((t, j) => { for (let v = 0; v < 3; v++) { const o = t * T3 + v * ST, q = j * 3 + v; pos[q * 3] = s[o] - c[0]; pos[q * 3 + 1] = s[o + 1] - c[1]; pos[q * 3 + 2] = s[o + 2] - c[2]; const l = Math.hypot(s[o + 3], s[o + 4], s[o + 5]) || 1; nrm[q * 3] = s[o + 3] / l; nrm[q * 3 + 1] = s[o + 4] / l; nrm[q * 3 + 2] = s[o + 5] / l; uv[q * 2] = s[o + 6]; uv[q * 2 + 1] = s[o + 7]; } });
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); pg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        const mats = []; if (nOuter) { pg.addGroup(0, nOuter * 3, mats.length); mats.push(outer); } if (n - nOuter) { pg.addGroup(nOuter * 3, (n - nOuter) * 3, mats.length); mats.push(fresh); }
        const mesh = new THREE.Mesh(pg, mats); mesh.name = `${name}_piece_${String(k++).padStart(2, '0')}`; mesh.position.set(c[0], c[1], c[2]); root.add(mesh);
      }
      files.push({ name: `${name}_pieces.glb`, data: await toGLB(root) });
      manifest.pieces = { file: `${name}_pieces.glb`, count: pieces.length, note: 'Each piece is its own mesh with its pivot at its centre of mass, placed so the pieces fit together as the intact rock. Outer faces use the surface material; fracture faces use a plain second material.' };
    }
    const H = new Float32Array(size * size), hp = maps[3]; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = ((size - 1 - y) * size + x) * 4; H[y * size + x] = (hp[o] * 256 + hp[o + 1]) / 65535; }
    files.push({ name: manifest.textures.albedo, data: await pngOf(cAlb) }, { name: manifest.textures.normal, data: await pngOf(cNrm) }, { name: manifest.textures.orm, data: await pngOf(cOrm) }, { name: manifest.textures.height16, data: png16(H, size, size) });
    files.push({ name: 'manifest.json', data: JSON.stringify(manifest, null, 2) });
    for (const t of [tA, tN, tO]) t.dispose(); geo.dispose();
    await saveBlob(new Blob([makeZip(files)], { type: 'application/zip' }), `${name}.zip`);
  } catch (e) { console.error(e); toast('Export failed: ' + (e.message || e)); }
  exporting = false; $('#bExport').disabled = false; status(''); inval();
}


/* ---------- rock types: a form, a shape recipe and the stones that suit it ---------- */
const FORMS = [['boulder', 'Boulder'], ['slab', 'Slab'], ['spire', 'Spire'], ['hoodoo', 'Hoodoo'], ['arch', 'Arch'], ['horn', 'Curved fang']];
const TYPES = [
  { id: 'boulder', name: 'Rocky boulder', form: 'boulder', size: 1.2, shape: { facets: 10, cut: .55, sharp: .7, lumps: .35, rough: .45, elong: .25, flat: .2 }, mats: ['bgranite', 'bbasalt', 'blime', 'bmoss', 'rockface'] },
  { id: 'pebble', name: 'Smooth pebble', form: 'boulder', size: .4, shape: { facets: 0, cut: .3, sharp: .2, lumps: .16, rough: .03, elong: .4, flat: .5 }, mats: ['briver'] },
  { id: 'smooth', name: 'Smooth rock', form: 'boulder', size: 1, shape: { facets: 5, cut: .35, sharp: .05, lumps: .32, rough: .08, elong: .25, flat: .25 }, mats: ['briver', 'blime', 'bsand'] },
  { id: 'marble', name: 'Smooth marble', form: 'boulder', size: .9, shape: { facets: 4, cut: .3, sharp: .05, lumps: .2, rough: .02, elong: .2, flat: .2 }, mats: ['marble', 'travertine', 'granite'] },
  { id: 'gold', name: 'Gold nugget', form: 'boulder', size: .35, shape: { facets: 3, cut: .4, sharp: .05, lumps: .85, rough: .3, elong: .35, flat: .3 }, mats: ['bgold'] },
  { id: 'obsidian', name: 'Obsidian shard', form: 'boulder', size: .8, shape: { facets: 18, cut: .85, sharp: 1, lumps: .1, rough: .02, elong: .5, flat: .3 }, mats: ['bobsid'] },
  { id: 'arch', name: 'Stone arch', form: 'arch', size: 2.2, shape: { facets: 6, cut: .4, sharp: .4, lumps: .45, rough: .4, elong: 0, flat: 0 }, mats: ['bsand', 'blime', 'bgranite'] },
  { id: 'spire', name: 'Rock spire', form: 'spire', size: 2, shape: { facets: 9, cut: .5, sharp: .7, lumps: .4, rough: .45, elong: 0, flat: 0 }, mats: ['bbasalt', 'bgranite', 'bsand'] },
  { id: 'hoodoo', name: 'Hoodoo', form: 'hoodoo', size: 2, shape: { facets: 4, cut: .3, sharp: .3, lumps: .4, rough: .4, elong: 0, flat: 0 }, mats: ['bsand', 'blime'] },
  { id: 'slab', name: 'Slate slab', form: 'slab', size: 1.4, shape: { facets: 12, cut: .5, sharp: .9, lumps: .15, rough: .2, elong: .3, flat: .2 }, mats: ['bslate', 'bsand'] },
  { id: 'fang', name: 'Curved fang', form: 'horn', size: 1.8, shape: { facets: 8, cut: .45, sharp: .8, lumps: .25, rough: .3, elong: 0, flat: 0 }, mats: ['bbasalt', 'bobsid', 'bgranite'] },
  { id: 'crystal', name: 'Crystal geode', form: 'boulder', size: .7, shape: { facets: 14, cut: .6, sharp: .9, lumps: .3, rough: .2, elong: .15, flat: .1 }, mats: ['crystals'] },
  { id: 'lava', name: 'Lava rock', form: 'boulder', size: 1, shape: { facets: 4, cut: .4, sharp: .3, lumps: .7, rough: .6, elong: .2, flat: .25 }, mats: ['lava', 'scoria', 'bbasalt'] },
  { id: 'ice', name: 'Ice block', form: 'boulder', size: 1, shape: { facets: 16, cut: .7, sharp: .95, lumps: .1, rough: .05, elong: .2, flat: .15 }, mats: ['glacier', 'fracturedice'] },
];
const SHAPE_RANGE = { facets: [0, 26, 1], cut: [0, 1, .01], sharp: [0, 1, .01], lumps: [0, 1, .01], rough: [0, 1, .01], elong: [0, 1.2, .01], flat: [0, .9, .01] };
const snap = (v, lo, hi, st) => +cl(Math.round(v / st) * st, lo, hi).toFixed(4);
/* random values for one material: variants picked freely, sliders kept within reach of their defaults so it still reads as that stone */
function randomizeSurface(keepStone) {
  const t = TYPES.find((x) => x.id === S.type), pool = (t ? t.mats : ROCKS.map((p) => p.id)).filter(presetOf);
  if (!keepStone && pool.length) S.preset = pool[Math.floor(Math.random() * pool.length)];
  const p = presetOf(S.preset), P = S.par[S.preset];
  for (const a of p.sel || []) P[a[0]] = a[2][Math.floor(Math.random() * a[2].length)][0];
  for (const a of p.p) { if (a[0] === 'tiles') continue; P[a[0]] = snap(a[5] + (Math.random() - .5) * .7 * (a[3] - a[2]), a[2], a[3], a[4]); }
  S.texSeed = 1 + Math.floor(Math.random() * 99); S.tile = snap(cl(S.size * (.45 + .5 * Math.random()), .3, 3), .3, 3, .05);
  S.depth = snap(p.look.depth * DEPTH_K * (.8 + .4 * Math.random()), 0, .15, .001);
}
function applyType(id, random) {
  const t = TYPES.find((x) => x.id === id) || TYPES[0]; S.type = t.id; S.form = t.form; S.curve = random ? snap(.8 + .45 * Math.random(), .5, 1.4, .01) : 1;
  S.size = random ? snap(t.size * (.8 + .4 * Math.random()), .15, 3, .05) : t.size;
  for (const k in t.shape) { const [lo, hi, st] = SHAPE_RANGE[k]; S[k] = random ? snap(t.shape[k] + (Math.random() - .5) * .3 * (hi - lo), lo, hi, st) : t.shape[k]; }
  if (random) { S.seed = 1 + Math.floor(Math.random() * 99999); randomizeSurface(false); }
  else { S.preset = t.mats.find(presetOf) || S.preset; S.depth = presetOf(S.preset).look.depth * DEPTH_K; S.tile = snap(cl(S.size * .7, .3, 3), .3, 3, .05); }
  syncUniforms(); buildPanels(); rebuildRock(); regenMaps(10);
}
const randomRock = () => applyType(TYPES[Math.floor(Math.random() * TYPES.length)].id, true);

/* ---------- controls ---------- */
function slider(parent, label, obj, key, min, max, step, onChange, fmt = (v) => (+v).toFixed(step < .1 ? 2 : step < 1 ? 1 : 0)) {
  const id = 'c' + (seq++), out = el('output', { textContent: fmt(obj[key]) }), inp = el('input', { type: 'range', id, min, max, step, value: obj[key] });
  inp.addEventListener('input', () => { obj[key] = +inp.value; out.textContent = fmt(obj[key]); onChange(); });
  parent.append(el('div', { className: 'row' }, el('label', { htmlFor: id, textContent: label }), out, inp)); return inp;
}
function select(parent, label, obj, key, options, onChange) {
  const id = 'c' + (seq++), sel = el('select', { id }); for (const [v, t] of options) sel.append(el('option', { value: v, textContent: t })); sel.value = obj[key];
  sel.addEventListener('change', () => { obj[key] = typeof obj[key] === 'number' ? +sel.value : sel.value; onChange(); });
  parent.append(el('div', { className: 'row' }, el('label', { htmlFor: id, textContent: label }), el('span'), sel)); return sel;
}
function check(parent, label, obj, key, onChange) {
  const id = 'c' + (seq++), inp = el('input', { type: 'checkbox', id, checked: obj[key] }); inp.addEventListener('change', () => { obj[key] = inp.checked; onChange(); });
  parent.append(el('label', { className: 'check', htmlFor: id }, inp, label));
}
const h2 = (parent, t) => parent.append(el('h2', { textContent: t }));
const note = (parent, t) => parent.append(el('p', { className: 'note', textContent: t }));
let seedInp, texBox;
function buildPanels() {
  for (const id of ['shape', 'surface', 'smash', 'export']) $('#p-' + id).replaceChildren();
  const sh = $('#p-shape'), reb = () => rebuildRock(90);
  h2(sh, 'Type');
  select(sh, 'Rock type', S, 'type', TYPES.map((t) => [t.id, t.name]), () => applyType(S.type, false));
  select(sh, 'Form', S, 'form', FORMS, () => rebuildRock());
  slider(sh, 'Bend and height', S, 'curve', .5, 1.4, .01, reb);
  h2(sh, 'Rock');
  seedInp = el('input', { type: 'number', id: 'seed', value: S.seed, min: 1, max: 999999, step: 1, ariaLabel: 'Seed' });
  seedInp.addEventListener('change', () => { S.seed = Math.max(1, Math.round(+seedInp.value || 1)); rebuildRock(); });
  sh.append(el('div', { className: 'row' }, el('label', { htmlFor: 'seed', textContent: 'Seed' }), el('span'), el('div', { className: 'seedrow', style: 'grid-column:1/-1' }, seedInp)));
  slider(sh, 'Size', S, 'size', .15, 3, .05, reb, (v) => v.toFixed(2) + ' m');
  slider(sh, 'Stretch', S, 'elong', 0, 1.2, .01, reb);
  slider(sh, 'Flatten', S, 'flat', 0, .9, .01, reb);
  h2(sh, 'Chisel');
  slider(sh, 'Flat faces', S, 'facets', 0, 26, 1, reb);
  slider(sh, 'Cut depth', S, 'cut', 0, 1, .01, reb);
  slider(sh, 'Edge sharpness', S, 'sharp', 0, 1, .01, reb);
  h2(sh, 'Weathering');
  slider(sh, 'Lumps', S, 'lumps', 0, 1, .01, reb);
  slider(sh, 'Roughness', S, 'rough', 0, 1, .01, reb);
  slider(sh, 'Mesh detail', S, 'detail', 12, 72, 2, reb, (v) => `${(12 * v * v).toLocaleString()} tris`);
  note(sh, 'A type sets the form, a shape recipe and a matching stone. Bend and height only affects slabs, spires, hoodoos, arches and fangs. Changing the shape rebuilds the rock in one piece.');

  const su = $('#p-surface');
  const rs = el('button', { className: 'btn', type: 'button', textContent: 'Randomize surface' }); rs.addEventListener('click', () => { randomizeSurface(true); syncUniforms(); buildPanels(); regenMaps(10); }); su.append(rs);
  h2(su, 'Material');
  select(su, 'Stone', S, 'preset', ROCKS.map((p) => [p.id, p.name]), () => { buildTexParams(); const lk = presetOf(S.preset).look; if (lk) { S.depth = cl(lk.depth * DEPTH_K, .002, .15); depthInp.value = S.depth; depthInp.dispatchEvent(new Event('input')); } regenMaps(10); });
  texBox = el('div', { style: 'display:flex;flex-direction:column;gap:12px' }); su.append(texBox); buildTexParams();
  h2(su, 'Parallax');
  const depthInp = slider(su, 'Relief depth', S, 'depth', 0, .15, .001, syncUniforms, (v) => `${(v * S.tile * 100).toFixed(1)} cm`);
  slider(su, 'Crack depth', S, 'crack', 0, 1, .01, syncUniforms);
  slider(su, 'Texture scale', S, 'tile', .3, 3, .05, () => { syncUniforms(); depthInp.dispatchEvent(new Event('input')); }, (v) => v.toFixed(2) + ' m per tile');
  select(su, 'Parallax quality', S, 'quality', [[0, 'Fast'], [1, 'Balanced'], [2, 'Sharp']], syncUniforms);
  select(su, 'Texture size', S, 'texSize', [[256, '256 px'], [512, '512 px'], [1024, '1024 px']], () => regenMaps(10));
  check(su, 'Relief self-shadows', S, 'shadows', syncUniforms);

  const sm = $('#p-smash');
  h2(sm, 'Hits');
  slider(sm, 'Hit power', S, 'power', .15, 1, .01, () => {});
  slider(sm, 'Toughness', S, 'tough', .3, 3, .05, () => { for (const p of pieces) { const f = p.hp / p.hpMax; p.hpMax = hpFor(p.meas.vol); p.hp = p.hpMax * f; } updateHud(); });
  slider(sm, 'Crack spread', S, 'spread', .3, 2, .05, () => {});
  slider(sm, 'Shards per break', S, 'shards', 2, 12, 1, () => {});
  check(sm, 'Sound', S, 'sound', () => {});
  note(sm, 'Each tap grows a branching crack from the impact. When a piece runs out of integrity it splits round the point you hit: small shards near the impact, bigger chunks further away. Keep hitting the pieces to break them down further.');

  const ex = $('#p-export');
  h2(ex, 'Export');
  const nid = 'c' + (seq++), nm = el('input', { type: 'text', id: nid, value: S.name, maxLength: 40 }); nm.addEventListener('input', () => { S.name = nm.value; });
  ex.append(el('div', { className: 'row' }, el('label', { htmlFor: nid, textContent: 'File name' }), el('span'), nm));
  select(ex, 'Texture atlas', S, 'atlas', [[1024, '1024 px'], [2048, '2048 px'], [4096, '4096 px']], () => {});
  check(ex, 'Include the broken pieces', S, 'pieces', () => {});
  const go = el('button', { className: 'btn primary', type: 'button', textContent: 'Download .zip' }); go.addEventListener('click', exportZip); ex.append(go);
  note(ex, 'The zip holds the rock as a GLB with baked albedo, normal and occlusion/roughness maps, a 16-bit height map for parallax in your engine, and a manifest. Cracks you have made are baked in. If the rock is broken, the pieces are added as a second GLB.');
}
function buildTexParams() {
  texBox.replaceChildren(); const p = presetOf(S.preset), P = S.par[S.preset];
  for (const a of p.sel || []) select(texBox, a[1], P, a[0], a[2], () => regenMaps(10));
  for (const a of p.p) slider(texBox, a[1], P, a[0], a[2], a[3], a[4], () => regenMaps(180));
  slider(texBox, 'Pattern seed', S, 'texSeed', 1, 99, 1, () => regenMaps(180));
}
const panel = $('#panel'), bPanel = $('#bPanel');
function openPanel(on, tab) {
  panel.classList.toggle('open', on); $('#app').classList.toggle('sheet', on); bPanel.setAttribute('aria-expanded', on);
  if (tab) for (const b of document.querySelectorAll('#tabs [data-t]')) { const sel = b.dataset.t === tab; b.setAttribute('aria-selected', sel); $('#p-' + b.dataset.t).classList.toggle('on', sel); }
}
for (const b of document.querySelectorAll('#tabs [data-t]')) b.addEventListener('click', () => openPanel(true, b.dataset.t));
bPanel.addEventListener('click', () => openPanel(!panel.classList.contains('open')));
$('#close').addEventListener('click', () => openPanel(false));
$('#bNew').addEventListener('click', randomRock);
$('#bReset').addEventListener('click', () => rebuildRock());
$('#bExport').addEventListener('click', () => openPanel(true, 'export'));

/* ---------- start ---------- */
(async function start() {
  resize(); syncUniforms(); doRebuild(); requestAnimationFrame(frame);
  try {
    const meta = await call(pool[0], { type: 'meta' }); PRESETS = meta.presets; CAVITY = meta.cavity;
    for (const [n, ids] of meta.biomes) for (const id of ids) BIO_OF[id] = n;
    for (const p of PRESETS) if (p.p) S.par[p.id] = defaultsOf(p);
    const mine = ['bgranite', 'bsand', 'bbasalt', 'blime', 'bslate', 'bmoss', 'briver', 'bgold', 'bobsid'];
    const want = [...mine, ...(meta.biomes.find((b) => b[0] === 'Rock and mountain')?.[1] || []).filter((id) => !mine.includes(id)), 'rocky', 'granite', 'marble', 'travertine', 'glacier', 'fracturedice'];
    ROCKS = want.map(presetOf).filter((p) => p && p.id !== 'gravel');
    S.par.marble.tiles = 1; S.par.travertine.tiles = 1;
    if (!presetOf(S.preset)) S.preset = ROCKS[0].id;
    S.depth = presetOf(S.preset).look.depth * DEPTH_K; syncUniforms(); buildPanels(); regenMaps(0);
  } catch (e) { console.error(e); toast('Could not start the texture library: ' + e.message); }
})();
window.__rock = { S, hitAt, applyType, randomRock, TYPES, get pieces() { return pieces; }, exportZip, rebuildRock };
