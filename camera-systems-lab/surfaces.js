// Road, gravel and grass made live by the Parallax Texture Generator's material library (ptg-lib.js, unchanged),
// running in web workers. The road is drawn with the generator's parallax occlusion mapping, patched into three's PBR shader.
import * as THREE from 'three';

const cl = (x, a, b) => x < a ? a : x > b ? b : x;
let pool = null, poolLib = '', jid = 0; const waits = new Map();
function workers(lib = './ptg-lib.js') {
  if (pool && poolLib === lib) return pool; if (pool) stopWorkers(); poolLib = lib;
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
  pool = Array.from({ length: n }, () => {
    const w = new Worker(new URL(lib, import.meta.url));
    w.onmessage = e => { const d = e.data, c = waits.get(d.id); if (!c) return; waits.delete(d.id); d.error ? c.rej(new Error(d.error)) : c.res(d); };
    w.onerror = e => { for (const [, c] of waits) c.rej(new Error(e.message || 'worker failed')); waits.clear(); };
    return w;
  });
  return pool;
}
const call = (w, msg, tr = []) => new Promise((res, rej) => { msg.id = ++jid; waits.set(msg.id, { res, rej }); w.postMessage(msg, tr); });
export function stopWorkers() { if (pool) pool.forEach(w => w.terminate()); pool = null; }

async function generate(preset, N, P, seed, cavity, D = .05, lib) {
  const W = workers(lib), k = W.length, step = Math.ceil(N / k);
  const parts = await Promise.all(W.map((w, j) => { const y0 = j * step, y1 = Math.min(N, y0 + step); return y0 < y1 ? call(w, { type: 'gen', preset, P, seed, N, y0, y1 }).then(d => [y0, d]) : null; }).filter(Boolean));
  const m = { N, alb: new Float32Array(N * N * 3), h: new Float32Array(N * N), r: new Float32Array(N * N) };
  for (const [y0, d] of parts) { m.alb.set(d.alb, y0 * N * 3); m.h.set(d.h, y0 * N); m.r.set(d.r, y0 * N); }
  let lo = 1e9, hi = -1e9; for (const x of m.h) { if (x < lo) lo = x; if (x > hi) hi = x; }
  const kk = hi > lo ? 1 / (hi - lo) : 1; for (let i = 0; i < m.h.length; i++) m.h[i] = (m.h[i] - lo) * kk;
  const post = await call(W[0], { type: 'post', h: m.h.slice(), N, D, nup: false });
  m.occ = post.occ; m.nrm = post.nrm; m.mips = post.mips;
  if (cavity > 0) { const c = 2.2 * cavity; for (let i = 0; i < N * N; i++) { const f = 1 - Math.min(.55, m.occ[i] * c); m.alb[i * 3] *= f; m.alb[i * 3 + 1] *= f; m.alb[i * 3 + 2] *= f; } }
  return m;
}
function flip(src, N, ch) { const o = new src.constructor(N * N * ch), r = N * ch; for (let y = 0; y < N; y++) o.set(src.subarray(y * r, y * r + r), (N - 1 - y) * r); return o; }
function tex(data, N, srgb, aniso) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function maps(m, aniso, aoStr = 1) {
  const N = m.N, a = new Uint8Array(N * N * 4), mt = new Uint8Array(N * N * 4), k = 2.2 * aoStr;
  for (let i = 0; i < N * N; i++) {
    a[i * 4] = cl(m.alb[i * 3], 0, 1) * 255; a[i * 4 + 1] = cl(m.alb[i * 3 + 1], 0, 1) * 255; a[i * 4 + 2] = cl(m.alb[i * 3 + 2], 0, 1) * 255; a[i * 4 + 3] = 255;
    mt[i * 4] = cl(1 - m.occ[i] * k, 0, 1) * 255; mt[i * 4 + 1] = cl(m.r[i], 0, 1) * 255; mt[i * 4 + 3] = 255;
  }
  const h = new THREE.DataTexture(m.mips[0], N, N, THREE.RedFormat, THREE.HalfFloatType);
  h.mipmaps = m.mips.map((d, q) => ({ data: d, width: Math.max(1, N >> q), height: Math.max(1, N >> q) }));
  h.generateMipmaps = false; h.wrapS = h.wrapT = THREE.RepeatWrapping; h.magFilter = THREE.LinearFilter; h.minFilter = THREE.LinearMipmapLinearFilter; h.needsUpdate = true;
  return { alb: tex(flip(a, N, 4), N, true, aniso), nrm: tex(flip(m.nrm, N, 4), N, false, aniso), mat: tex(flip(mt, N, 4), N, false, aniso), h, N };
}

/* ---------- the generator's parallax occlusion mapping, as GLSL that slots into MeshStandardMaterial.
   The road is two generated tiles: the full-width layout (lines, cracks, wear, rumble strips) over 11 m, and the asphalt grain over 1.6 m.
   Parallax marches through the sum of both height fields, in metres. ---------- */
const POM_DECL = `
uniform sampler2D hMap, gH, gAlb, gNrm, gMat; uniform vec3 gMean; uniform float gK, hM, hG, pomDepth, pomMinL, pomMaxL, pomSoftK, pomTexSize, pomLodLo, pomPuddle;
vec2 pX, pY, pomUv; float pD, pFade, pHit, pWet; vec3 pT, pB, pN;
float hgt(vec2 uv){ float a = textureGrad(hMap, uv, pX, pY).r, b = textureGrad(gH, uv * gK, pX * gK, pY * gK).r; return 1.0 - (hM * (1.0 - a) + hG * (1.0 - b)) / (hM + hG); }
vec2 parallaxUV(vec2 uv, vec3 V, out float dHit){
  dHit = 1.0 - hgt(uv);
  if(pD < 1e-6) return uv;
  float n = max(2.0, floor(mix(pomMaxL, pomMinL, clamp(V.z, 0.0, 1.0)) * mix(0.3, 1.0, pFade)));
  float ld = 1.0 / n; vec2 dUV = V.xy / max(V.z, 0.15) * pD / n;
  vec2 c = uv; float cur = 0.0; float d = dHit;
  for(int i = 0; i < 64; i++){ if(cur >= d || float(i) >= n) break; c -= dUV; d = 1.0 - hgt(c); cur += ld; }
  vec2 pc = c + dUV; float after = d - cur; float before = (1.0 - hgt(pc)) - cur + ld;
  float w = after / (after - before + 1e-6); c = mix(c, pc, w); dHit = cur - ld * w; return c;
}
float pomShadow(vec2 uv, float h0, vec3 L){
  if(L.z <= 0.0) return 0.0;
  if(pD < 1e-6) return 1.0;
  float n = floor((8.0 + 12.0 * (1.0 - L.z)) * mix(0.4, 1.0, pFade)); float dh = (1.0 - h0) / n; if(dh < 1e-4) return 1.0;
  vec2 duv = L.xy / max(L.z, 0.15) * pD * dh; vec2 p = uv + duv; float hh = h0 + dh; float s = 0.0;
  for(int i = 0; i < 24; i++){ if(float(i) >= n || s >= 1.0) break; float diff = hgt(p) - hh; if(diff > 0.0) s = max(s, diff * pomSoftK * (1.0 - float(i) / n)); p += duv; hh += dh; }
  return 1.0 - clamp(s, 0.0, 1.0);
}
float pomSun(vec3 Lv){ vec3 Lt = normalize(vec3(dot(Lv, pT), dot(Lv, pB), dot(Lv, pN))); return pomShadow(pomUv, 1.0 - pHit, Lt); }
`;
const POM_MAIN = `
  pX = dFdx(vMapUv); pY = dFdy(vMapUv);
  { float lod = log2(max(length(pX), length(pY)) * pomTexSize); pFade = 1.0 - smoothstep(pomLodLo, pomLodLo + 1.5, lod); pD = pomDepth * pFade; }
  pN = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  { vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition), dp2p = cross(dp2, pN), dp1p = cross(pN, dp1);
    pT = dp2p * pX.x + dp1p * pY.x; pB = dp2p * pX.y + dp1p * pY.y;
    pT -= pN * dot(pN, pT); pB -= pN * dot(pN, pB); pT *= inversesqrt(max(dot(pT, pT), 1e-20)); pB *= inversesqrt(max(dot(pB, pB), 1e-20)); }
  { vec3 V = normalize(vViewPosition); pomUv = parallaxUV(vMapUv, normalize(vec3(dot(V, pT), dot(V, pB), dot(V, pN))), pHit); }
  pWet = pomPuddle > 0.0 ? smoothstep(1.0 - pomPuddle - 0.012, 1.0 - pomPuddle + 0.002, pHit) : 0.0;
  { vec4 mA = textureGrad(map, pomUv, pX, pY); vec3 gA = textureGrad(gAlb, pomUv * gK, pX * gK, pY * gK).rgb;
    float lum = dot(mA.rgb, vec3(0.3, 0.59, 0.11)); vec3 gf = gA / gMean; gf = mix(gf, 1.0 + 0.3 * (gf - 1.0), smoothstep(0.25, 0.5, lum));
    diffuseColor.rgb *= mA.rgb * gf; }
  diffuseColor.rgb *= mix(1.0, 0.42, pWet);
`;
const NRM_MAIN = `{ vec3 nM = textureGrad(normalMap, pomUv, pX, pY).xyz * 2.0 - 1.0, nG = textureGrad(gNrm, pomUv * gK, pX * gK, pY * gK).xyz * 2.0 - 1.0;
  vec3 mapN = normalize(vec3(nM.xy / max(nM.z, 0.2) + nG.xy / max(nG.z, 0.2), 1.0)); mapN.xy *= normalScale; normal = normalize(tbn * mapN); }
  normal = normalize(mix(normal, nonPerturbedNormal, pWet));`;
function patchRoad(mat, macro, grain, o) {
  const U = { hMap: { value: macro.h }, gH: { value: grain.h }, gAlb: { value: grain.alb }, gNrm: { value: grain.nrm }, gMat: { value: grain.mat }, gK: { value: o.k }, gMean: { value: grain.mean },
    hM: { value: o.hM }, hG: { value: o.hG }, pomDepth: { value: (o.hM + o.hG) / o.tile }, pomMinL: { value: o.minL }, pomMaxL: { value: o.maxL }, pomSoftK: { value: 10 },
    pomTexSize: { value: grain.N * o.k }, pomLodLo: { value: o.lodLo }, pomPuddle: { value: o.puddle } };
  mat.userData.pom = U;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + POM_DECL);
    f = f.replace('#include <map_fragment>', POM_MAIN);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * textureGrad(roughnessMap, pomUv, pX, pY).g * (0.75 + 0.5 * textureGrad(gMat, pomUv * gK, pX * gK, pY * gK).g);\nroughnessFactor = mix(roughnessFactor, 0.04, pWet);');
    f = f.replace('#include <normal_fragment_maps>', NRM_MAIN);
    f = f.replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', '(textureGrad( aoMap, pomUv, pX, pY ).r * textureGrad( gMat, pomUv * gK, pX * gK, pY * gK ).r)'));
    const lb = THREE.ShaderChunk.lights_fragment_begin, cut = lb.indexOf('NUM_DIR_LIGHTS > 0');
    f = f.replace('#include <lights_fragment_begin>', lb.slice(0, cut) + lb.slice(cut).replace('RE_Direct( directLight, geometryPosition', 'directLight.color *= pomSun(directLight.direction);\n\t\tRE_Direct( directLight, geometryPosition'));
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'road2';
}

/* ---------- grass: two generated grasses blended by a low-frequency field, sampled at two scales so it never tiles */
const GRASS_DECL = `
uniform sampler2D gMap2, gNrm2, gMat2; uniform float gScale;
float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
float gMix, gTone; vec2 gUv1, gUv2;
`;
const GRASS_MAIN = `
  { vec2 w = vMapUv; gUv1 = w / gScale; gUv2 = w / (gScale * 1.37) + vec2(0.37, 0.61);
    float lf = gn(w / 90.0) * 0.6 + gn(w / 31.0) * 0.4; gMix = smoothstep(0.42, 0.62, lf);
    gTone = 0.82 + 0.3 * gn(w / 47.0 + 3.1) + 0.08 * gn(w / 9.0);
    vec4 a = mix(texture2D(map, gUv1), texture2D(map, w / (gScale * 4.1)), 0.35);
    vec4 b = mix(texture2D(gMap2, gUv2), texture2D(gMap2, w / (gScale * 5.3)), 0.35);
    vec4 c = mix(a, b, gMix); c.rgb *= gTone; c.rgb = mix(c.rgb, c.rgb * vec3(1.12, 1.0, 0.7), 0.35 * gn(w / 140.0 + 7.0));
    diffuseColor *= c; }
`;
function patchGrass(mat, t2) {
  const U = { gMap2: { value: t2.alb }, gNrm2: { value: t2.nrm }, gMat2: { value: t2.mat }, gScale: { value: 2.4 } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GRASS_DECL);
    f = f.replace('#include <map_fragment>', GRASS_MAIN);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mix(texture2D(roughnessMap, gUv1).g, texture2D(gMat2, gUv2).g, gMix);');
    f = f.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)\.xyz/g, 'mix(texture2D( normalMap, gUv1 ).xyz, texture2D( gNrm2, gUv2 ).xyz, gMix)').replace(/vNormalMapUv/g, 'gUv1'));
    f = f.replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'mix(texture2D( aoMap, gUv1 ).r, texture2D( gMat2, gUv2 ).r, gMix)'));
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'grass2';
}

export const ROAD_PARAMS = { lanes: 2, dashes: 1, wear: .3, cracks: .12, potholes: 0, patches: .1, style: 'dashed', curb: 'none', extras: 'rumble' };

export async function makeSurfaces(renderer, progress, hi) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const jobs = [                                                         // id, size, params, cavity bake, normal strength (relief / tile), label
    ['roadmacro', hi ? 1024 : 512, ROAD_PARAMS, .3, .004, 'road layout', 'road'],
    ['asphaltgrain', hi ? 512 : 256, {}, .3, .018, 'asphalt grain', 'grain'],
    ['lawn', hi ? 512 : 256, { density: .9, dry: .22, stripes: 0 }, .5, .05, 'lawn', 'lawn'],
    ['meadow', hi ? 512 : 256, { flowers: .45, density: .85 }, .5, .05, 'meadow', 'meadow'],
    ['gravel', 256, { size: 20, round: .7, sand: .35, color: 'mixed' }, .5, .035, 'gravel', 'gravel'],
  ];
  const out = {}; let done = 0;
  for (const [id, N, P, cav, D, label, key] of jobs) {
    progress(done / jobs.length, 'Generating ' + label + ' (' + N + ' px)');
    const m = await generate(id, N, P, 7, cav, D);
    out[key] = maps(m, aniso);
    if (key === 'grain') { const c = [0, 0, 0]; for (let i = 0; i < m.alb.length; i++) c[i % 3] += Math.pow(cl(m.alb[i], 0, 1), 2.2); const n = m.alb.length / 3; out.grain.mean = new THREE.Vector3(c[0] / n, c[1] / n, c[2] / n); }
    done++;
  }
  // the cliff for the waterfalls: the generator's full library (ptg-full.js, unchanged) has the rock presets
  progress(.98, 'Generating cliff strata (' + (hi ? 512 : 256) + ' px)');
  out.rock = maps(await generate('cliff', hi ? 512 : 256, { rock: 'sandstone', layers: 7, warp: .55, cracks: .35, streaks: .35 }, 7, .6, .08, './ptg-full.js'), aniso);
  progress(1, 'Surfaces ready');
  stopWorkers();
  const R = out.road, road = new THREE.MeshStandardMaterial({ map: R.alb, normalMap: R.nrm, roughnessMap: R.mat, aoMap: R.mat, roughness: 1, metalness: 0, envMapIntensity: .55 });
  patchRoad(road, R, out.grain, { k: 11 / 1.6, tile: 11, hM: .03, hG: .016, puddle: .1, minL: 6, maxL: hi ? 26 : 12, lodLo: 6.2 });
  const G1 = out.lawn, G2 = out.meadow, grass = new THREE.MeshStandardMaterial({ map: G1.alb, normalMap: G1.nrm, roughnessMap: G1.mat, aoMap: G1.mat, roughness: 1, envMapIntensity: .35, normalScale: new THREE.Vector2(.8, .8) });
  patchGrass(grass, G2);
  const Gv = out.gravel, gravel = new THREE.MeshStandardMaterial({ map: Gv.alb, normalMap: Gv.nrm, roughnessMap: Gv.mat, aoMap: Gv.mat, roughness: 1, envMapIntensity: .4 });
  const Rk = out.rock, rock = new THREE.MeshStandardMaterial({ color: 0x9c958d, map: Rk.alb, normalMap: Rk.nrm, roughnessMap: Rk.mat, aoMap: Rk.mat, roughness: 1, envMapIntensity: .4, normalScale: new THREE.Vector2(1.4, 1.4) });
  return { road, grass, gravel, rock, maps: out };
}
