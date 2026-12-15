// The Rig & Motion Lab cars (supercar.js / hypercar.js: deflated, base64 glTF). Every vertex is bound rigidly to one joint,
// so each joint gets its own meshes and the rig is a plain object tree: root > body > flap, hubs > front wheels, rear wheels.
// Car space: +X left, +Y up, +Z forward.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { JUMP_S } from './track.js';

export const CARS = [
  { id: 'supercar', name: 'Silver supercar', src: 'supercar.js', key: 'SUPERCAR_GLB_DEFLATE_B64', bytes: 2170536 },
  { id: 'hypercar', name: 'Prototype hypercar', src: 'hypercar.js', key: 'HYPERCAR_GLB_DEFLATE_B64', bytes: 2269956 },
];

async function fetchText(url, bytes, progress) {
  const r = await fetch(url); if (!r.ok) throw new Error('Could not load ' + url + ' (' + r.status + ')');
  const total = +r.headers.get('content-length') || bytes, rd = r.body && r.body.getReader();
  if (!rd) return await r.text();
  const parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress(Math.min(1, got / total), got); }
  return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
}
async function inflate(b64) {
  const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}
function parseGLB(buf) {
  const dv = new DataView(buf); let off = 12, json = null, binOff = 0;
  while (off < buf.byteLength) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true); if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len))); else if (type === 0x004E4942) binOff = off + 8; off += 8 + len; }
  const NUMC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, TY = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const acc = i => { const a = json.accessors[i], bv = json.bufferViews[a.bufferView], T = TY[a.componentType], n = NUMC[a.type], st = binOff + (bv.byteOffset || 0) + (a.byteOffset || 0);
    return { data: new T(buf.slice(st, st + a.count * n * T.BYTES_PER_ELEMENT)), n, count: a.count, norm: !!a.normalized }; };
  const img = i => { const im = json.images[i], bv = json.bufferViews[im.bufferView], st = binOff + (bv.byteOffset || 0); return new Blob([buf.slice(st, st + bv.byteLength)], { type: im.mimeType }); };
  return { json, acc, img };
}

/* ------------------------------------------------------------------ materials */
// shared by every hull material: in interior views, body surfaces under the glass canopy read as a dark cabin
export const CAB = { cabinOn: { value: 0 }, cabinM: { value: new THREE.Matrix4() }, cabMin: { value: new THREE.Vector3() }, cabMax: { value: new THREE.Vector3() } };
const BACKFACE = `bool dk = !gl_FrontFacing || (cabinOn > 0.5 && all(greaterThan(vCabP, cabMin)) && all(lessThan(vCabP, cabMax)));
if(dk){ diffuseColor.rgb = gl_FrontFacing ? vec3(0.03, 0.031, 0.034) : vec3(0.014, 0.015, 0.017); }`;
function inside(mat, key) {          // double-sided hull: the inside of the shell reads as a dark cabin, never a see-through hole
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, CAB);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 cabinM; varying vec3 vCabP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCabP = (cabinM * modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cabinOn; uniform vec3 cabMin, cabMax; varying vec3 vCabP;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + BACKFACE)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(dk) roughnessFactor = 0.8;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(dk) metalnessFactor = 0.0;')
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = dk ? 0.0 : clearcoat;');
  };
  mat.customProgramCacheKey = () => key;
  mat.side = THREE.DoubleSide; return mat;
}
function carbonMat(tex) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: 0, clearcoat: .8, clearcoatRoughness: .1, envMapIntensity: 1.1 });
  const U = { cA: { value: tex.a }, cN: { value: tex.n }, cS: { value: 9 }, cK: { value: .3 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bindPos; varying vec3 vBP, vBN, vM0, vM1, vM2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = bindPos; vBN = normal; vM0 = normalize(normalMatrix * vec3(1,0,0)); vM1 = normalize(normalMatrix * vec3(0,1,0)); vM2 = normalize(normalMatrix * vec3(0,0,1));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cA, cN; uniform float cS, cK; varying vec3 vBP, vBN, vM0, vM1, vM2; vec3 cW, cQ;')
      .replace('#include <map_fragment>', `cW = pow(abs(normalize(vBN)), vec3(4.0)); cW /= (cW.x + cW.y + cW.z); cQ = vBP * cS;
        vec3 cAl = texture2D(cA, vec2(cQ.z, -cQ.y)).rgb * cW.x + texture2D(cA, cQ.xz).rgb * cW.y + texture2D(cA, vec2(cQ.x, -cQ.y)).rgb * cW.z;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * cAl + 0.03 * cAl * cAl;')
      .replace('#include <normal_fragment_maps>', `{ vec2 tx = (texture2D(cN, vec2(cQ.z, -cQ.y)).xy * 2.0 - 1.0) * cK, ty = (texture2D(cN, cQ.xz).xy * 2.0 - 1.0) * cK, tz = (texture2D(cN, vec2(cQ.x, -cQ.y)).xy * 2.0 - 1.0) * cK;
        vec3 nO = normalize(normalize(vBN) + cW.x * vec3(0.0, -tx.y, tx.x) + cW.y * vec3(ty.x, 0.0, ty.y) + cW.z * vec3(tz.x, -tz.y, 0.0));
        if(gl_FrontFacing) normal = normalize(nO.x * vM0 + nO.y * vM1 + nO.z * vM2); }`);
  };
  return inside(m, 'carbon');
}
function lightsMat(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: 0, envMapIntensity: 1 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _detail; varying vec4 vDet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDet = _detail;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float glowK, brake; varying vec4 vDet; vec3 gE; float vAO;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.a = 1.0; vAO = vColor.a; gE = vec3(0.0); diffuseColor.rgb *= 1.0 - 0.35 * vDet.w;
        if(vDet.z > 0.01){ float red = step(0.7, vColor.r) * step(vColor.g, 0.3); gE = vColor.rgb * vDet.z * glowK * (1.0 + red * (0.6 + 2.6 * brake)); diffuseColor.rgb = vColor.rgb * 0.12; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vDet.z > 0.01) roughnessFactor = 0.2; else roughnessFactor = mix(roughnessFactor, 0.42, vDet.w);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vDet.z > 0.01 ? 0.0 : 0.8 * vDet.w;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gE;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= mix(1.0, vAO, 0.6);');
  };
  return inside(m, 'lights');
}

/* ------------------------------------------------------------------ load and build */
export async function loadCar(def, progress) {
  const url = new URL(def.src, document.baseURI).href;
  const txt = await fetchText(url, def.bytes, (f, got) => progress(f * .8, 'Downloading ' + def.name + ' · ' + (got / 1048576).toFixed(1) + ' MB'));
  progress(.85, 'Unpacking ' + def.name);
  const b64 = txt.slice(txt.indexOf('"') + 1, txt.lastIndexOf('"'));
  const G = parseGLB(await inflate(b64)), J = G.json;
  // carbon weave textures (parallax-texture-generator twill), tri-planar on the hull
  const bm = async i => { const t = new THREE.Texture(await createImageBitmap(G.img(i), { colorSpaceConversion: 'none' })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const findImg = n => J.images.findIndex(im => im.name === n);
  const tA = await bm(findImg('carbon_detail')), tN = await bm(findImg('carbon_normal')); tA.colorSpace = THREE.SRGBColorSpace;
  // nodes
  const objs = J.nodes.map(n => { const o = new THREE.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
  J.nodes.forEach((n, i) => (n.children || []).forEach(c => objs[i].add(objs[c])));
  const skin = J.skins[0], ibm = G.acc(skin.inverseBindMatrices).data;
  const jBind = skin.joints.map((j, k) => new THREE.Vector3(-ibm[k * 16 + 12], -ibm[k * 16 + 13], -ibm[k * 16 + 14]));
  const jObj = skin.joints.map(j => objs[j]), byName = {}; jObj.forEach(o => byName[o.name] = o);
  const rootNode = objs[J.scenes[J.scene || 0].nodes[0]];
  const U = { glowK: { value: 2.4 }, brake: { value: 0 } };
  const mats = {
    paint: inside(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .72, roughness: .3, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.15 }), 'paint'),
    carbon: carbonMat({ a: tA, n: tN }),
    glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .04, metalness: 0, envMapIntensity: 1.4, side: THREE.DoubleSide }),
    glassSee: new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: .04, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 }),
    tyre: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, color: new THREE.Color(7, 7, 7) }),
    mirror: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .03, envMapIntensity: 1.2 }),
    lights: lightsMat(U),
  };
  const matFor = name => /carbon/i.test(name) ? 'carbon' : /glass/i.test(name) ? 'glass' : /tyre|tire/i.test(name) ? 'tyre' : /mirror/i.test(name) ? 'mirror' : /light|hardware/i.test(name) ? 'lights' : 'paint';
  const all = { pos: [], glass: [], mirror: [], paintTop: [] }, glassMeshes = [], mirrorGlass = [];
  for (const p of J.meshes[0].primitives) {
    const A = p.attributes, pos = G.acc(A.POSITION), nrm = G.acc(A.NORMAL), col = A.COLOR_0 !== undefined ? G.acc(A.COLOR_0) : null, jt = G.acc(A.JOINTS_0), wt = G.acc(A.WEIGHTS_0);
    const det = A._DETAIL !== undefined ? G.acc(A._DETAIL) : null, idx = G.acc(p.indices).data, mk = matFor(J.materials[p.material].name), nV = pos.count;
    const vj = new Uint8Array(nV); for (let v = 0; v < nV; v++) { let b = 0; for (let c = 1; c < 4; c++) if (wt.data[v * 4 + c] > wt.data[v * 4 + b]) b = c; vj[v] = jt.data[v * 4 + b]; }
    for (let v = 0; v < nV; v++) { const x = pos.data[v * 3], y = pos.data[v * 3 + 1], z = pos.data[v * 3 + 2]; if (mk !== 'tyre') all.pos.push(x, y, z); if (mk === 'glass') all.glass.push(x, y, z); if (mk === 'mirror') all.mirror.push(x, y, z); }
    const groups = new Map(); for (let t = 0; t < idx.length; t += 3) { const j = vj[idx[t]]; let g = groups.get(j); if (!g) groups.set(j, g = []); g.push(idx[t], idx[t + 1], idx[t + 2]); }
    for (const [j, tris] of groups) {
      const remap = new Map(), list = []; for (const v of tris) if (!remap.has(v)) { remap.set(v, list.length); list.push(v); }
      const n = list.length, b = jBind[j], P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), BP = new Float32Array(n * 3);
      list.forEach((v, k) => { for (let c = 0; c < 3; c++) { BP[k * 3 + c] = pos.data[v * 3 + c]; P[k * 3 + c] = pos.data[v * 3 + c] - b.getComponent(c); Nn[k * 3 + c] = nrm.data[v * 3 + c]; } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
      if (col) { const C = new col.data.constructor(n * 4); list.forEach((v, k) => { for (let c = 0; c < 4; c++) C[k * 4 + c] = col.n === 4 ? col.data[v * 4 + c] : (c < 3 ? col.data[v * 3 + c] : (col.data instanceof Float32Array ? 1 : 255)); }); g.setAttribute('color', new THREE.BufferAttribute(C, 4, !(C instanceof Float32Array))); }
      if (mk === 'carbon') g.setAttribute('bindPos', new THREE.BufferAttribute(BP, 3));
      if (det) { const D = new Float32Array(n * 4), sc = det.data instanceof Float32Array ? 1 : det.data instanceof Uint8Array ? 1 / 255 : 1 / 65535; list.forEach((v, k) => { for (let c = 0; c < 4; c++) D[k * 4 + c] = det.data[v * 4 + c] * sc; }); g.setAttribute('_detail', new THREE.BufferAttribute(D, 4)); }
      g.setIndex(new THREE.BufferAttribute(Uint32Array.from(tris, v => remap.get(v)), 1)); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[mk]); mesh.castShadow = mk !== 'mirror'; mesh.receiveShadow = true; jObj[j].add(mesh);
      if (mk === 'glass') { const see = new THREE.Mesh(g, mats.glassSee); see.visible = false; see.renderOrder = 2; jObj[j].add(see); glassMeshes.push([mesh, see]); }
      if (mk === 'mirror') mirrorGlass.push({ mesh, geo: g, bind: b, joint: jObj[j], P: BP, idx: Uint32Array.from(tris, v => remap.get(v)) });
    }
  }
  const group = new THREE.Group(); group.add(rootNode); group.name = def.id;
  const K = metrics(all, byName);
  const interior = buildInterior(K); byName.body.add(interior); interior.position.y -= K.bodyY; interior.visible = false;
  const mirrors = buildMirrors(mirrorGlass, byName.body, K);
  const car = { def, group, mats, U, K, bones: byName, interior, mirrors, glassMeshes,
    setInterior(on) {
      CAB.cabinOn.value = on ? 1 : 0;
      if (on) { CAB.cabinM.value.copy(group.matrixWorld).invert(); CAB.cabMin.value.set(-K.glassHalfW - .08, .2, K.glassZ0 + .02); CAB.cabMax.value.set(K.glassHalfW + .08, K.glassY0 + .14, K.glassZ1 - .08); }
      if (this._in === on) return; this._in = on; interior.visible = on; for (const [a, b] of glassMeshes) { a.visible = !on; b.visible = on; }
    },
    setMirrorsLive(on) { for (const m of mirrors) { m.reflector.visible = on; m.mesh.visible = !on; } },
    setEnv(t) { for (const k of ['paint', 'carbon', 'glass', 'glassSee', 'mirror', 'lights', 'tyre']) mats[k].envMap = t; },
    dispose() { group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); Object.values(mats).forEach(m => m.dispose()); tA.dispose(); tN.dispose(); mirrors.forEach(m => { m.reflector.getRenderTarget().dispose(); m.reflector.material.dispose(); }); },
  };
  car.setInterior(false); car.setMirrorsLive(false);
  return car;
}

function metrics(all, B) {
  const P = all.pos, G = all.glass, M = all.mirror; let halfW = 0, noseZ = -9, tailZ = 9, roofY = 0, roofZ = 0;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (y > .35 && y < .75) halfW = Math.max(halfW, Math.abs(x)); noseZ = Math.max(noseZ, z); tailZ = Math.min(tailZ, z); }
  for (let i = 0; i < G.length; i += 3) if (G[i + 1] > roofY) { roofY = G[i + 1]; roofZ = G[i + 2]; }
  const topAt = (z0, w = .12) => { let y = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 2] - z0) < w && Math.abs(P[i]) < .45) y = Math.max(y, P[i + 1]); return y; };
  const mir = sg => { const c = new THREE.Vector3(); let n = 0; for (let i = 0; i < M.length; i += 3) if (M[i] * sg > 0) { c.x += M[i]; c.y += M[i + 1]; c.z += M[i + 2]; n++; } return n ? c.divideScalar(n) : new THREE.Vector3(sg * .8, .8, .8); };
  let wingY = 0, wingZ = tailZ; for (let i = 0; i < P.length; i += 3) if (P[i + 2] < tailZ + .45 && Math.abs(P[i]) < .5 && P[i + 1] > wingY) { wingY = P[i + 1]; wingZ = P[i + 2]; }
  const fw = B['hub.FL'].position, rw = B['wheel.RL'].position;
  let wsZ = -9; for (let i = 0; i < G.length; i += 3) if (G[i + 1] > roofY - .07) wsZ = Math.max(wsZ, G[i + 2]);
  let roofTop = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < .4 && Math.abs(P[i + 2] - (wsZ - .5)) < .5) roofTop = Math.max(roofTop, P[i + 1]);
  const K = { halfW, noseZ, tailZ, roofY, roofZ: wsZ - .5, roofTop, wsZ, wingY, wingZ, bodyY: B.body.position.y, wheelR: fw.y, frontZ: fw.z, rearZ: rw.z, track: fw.x, wb: fw.z - rw.z,
    hoodY: topAt(fw.z + .1), hoodZ: fw.z + .1, mirrorL: mir(1), mirrorR: mir(-1), noseY: topAt(noseZ - .08, .08) };
  K.eye = new THREE.Vector3(.3 * halfW / .97, roofY - .13, wsZ - .55);
  let gx = 0, gz0 = 9, gz1 = -9, gy0 = 9; for (let i = 0; i < G.length; i += 3) { gx = Math.max(gx, Math.abs(G[i])); gz0 = Math.min(gz0, G[i + 2]); gz1 = Math.max(gz1, G[i + 2]); gy0 = Math.min(gy0, G[i + 1]); }
  let deckY = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i] - K.eye.x) < .12 && P[i + 2] > K.eye.z + .35 && P[i + 2] < K.eye.z + .95 && P[i + 1] < gy0 + .08) deckY = Math.max(deckY, P[i + 1]);
  Object.assign(K, { glassHalfW: gx, glassZ0: gz0, glassZ1: gz1, glassY0: gy0, deckY: deckY || gy0 + .05 });
  return K;
}

/* a plain cabin for the cockpit camera: a dash on the deck under the canopy, a wheel and a screen */
function buildInterior(K) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: .8 }), trim = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: .5, metalness: .4 }),
    alc = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: .95 });
  const e = K.eye, d = K.deckY, w = Math.max(.4, K.glassHalfW - .02);
  const box = (sx, sy, sz, x, y, z, m = dark) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
  const dash = box(2 * w, .05, .5, 0, d + .015, e.z + .85, alc);                              // dash on the deck
  box(.36, .045, .16, e.x, d + .04, e.z + .66, dark);                                       // binnacle
  const col = box(.04, .04, .22, e.x, d + .05, e.z + .6, trim); col.rotation.x = -.5;        // column
  const sw = new THREE.Group(); sw.position.set(e.x, d + .09, e.z + .5); sw.rotation.x = -.55; g.add(sw);
  sw.add(new THREE.Mesh(new THREE.TorusGeometry(.12, .015, 8, 32), trim));
  for (const a of [0, 2.1, 4.2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.13, .02, .016), trim); sp.position.set(Math.cos(a) * .065, Math.sin(a) * .065, 0); sp.rotation.z = a; sw.add(sp); }
  const hubM = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .03, 16).rotateX(Math.PI / 2), trim); sw.add(hubM);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.22, .085), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  scr.position.set(e.x, d + .075, e.z + .66); scr.rotation.set(-.55, Math.PI, 0, 'YXZ'); g.add(scr);
  g.userData.screen = { cv, tex, last: -1 };
  g.userData.steer = sw;
  return g;
}
export function drawDash(car, kmh, gear, rpm) {
  const s = car.interior.userData.screen; if (!s) return;
  const k = Math.round(kmh); if (k === s.last) return; s.last = k;
  const c = s.cv.getContext('2d'); c.fillStyle = '#05080a'; c.fillRect(0, 0, 256, 96);
  c.fillStyle = '#1b2a1d'; c.fillRect(12, 70, 232, 12); c.fillStyle = rpm > .88 ? '#ff4a3a' : '#b7ff3c'; c.fillRect(12, 70, 232 * rpm, 12);
  c.fillStyle = '#e9eef0'; c.font = '600 46px "Barlow Semi Condensed", Arial Narrow, sans-serif'; c.textAlign = 'right'; c.fillText(String(k), 170, 54);
  c.font = '500 16px "Barlow Semi Condensed", Arial Narrow, sans-serif'; c.fillStyle = '#8e9aa0'; c.fillText('km/h', 214, 54); c.textAlign = 'left'; c.fillStyle = '#b7ff3c'; c.font = '600 40px "Barlow Semi Condensed", sans-serif'; c.fillText(String(gear), 18, 52);
  s.tex.needsUpdate = true;
}

/* live side mirrors: the rear-facing faces of each mirror glass become a planar Reflector, used when a camera is close */
function buildMirrors(list, body, K) {
  const out = [];
  for (const m of list) for (const sg of [1, -1]) {
    const P = m.P, idx = m.idx, keep = [], nAvg = new THREE.Vector3(), cen = new THREE.Vector3(); let cnt = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), fn = new THREE.Vector3();
    for (let t = 0; t < idx.length; t += 3) {
      a.fromArray(P, idx[t] * 3); b.fromArray(P, idx[t + 1] * 3); c.fromArray(P, idx[t + 2] * 3);
      if (a.x * sg <= 0) continue;
      fn.subVectors(b, a).cross(c.clone().sub(a)); const ar = fn.length(); if (ar < 1e-9) continue; fn.divideScalar(ar);
      if (fn.z < -.5) { keep.push(a.clone(), b.clone(), c.clone()); nAvg.addScaledVector(fn, ar); }
    }
    if (!keep.length) continue;
    keep.forEach(p => cen.add(p)); cen.divideScalar(keep.length); nAvg.normalize(); cnt = keep.length;
    const zA = nAvg.clone(), xA = new THREE.Vector3(0, 1, 0).cross(zA).normalize(), yA = zA.clone().cross(xA), basis = new THREE.Matrix4().makeBasis(xA, yA, zA), inv = basis.clone().invert();
    const loc = keep.map(p => p.clone().sub(cen).applyMatrix4(inv).add(new THREE.Vector3(0, 0, .0015)));
    const geo = new THREE.BufferGeometry().setFromPoints(loc);
    const r = new Reflector(geo, { textureWidth: 512, textureHeight: 256, clipBias: .002, color: 0xc9ccd0, multisample: 0 });
    r.position.copy(cen).sub(new THREE.Vector3(0, K.bodyY, 0)); r.quaternion.setFromRotationMatrix(basis); body.add(r);
    out.push({ side: sg, reflector: r, mesh: m.mesh, center: cen.clone(), normal: nAvg.clone(), tris: cnt / 3 });
  }
  return out;
}

/* ------------------------------------------------------------------ kinematic driving: no physics, just a convincing story */
const G0 = 9.81, _eu = new THREE.Euler();
function spring(x, v, target, w, z, dt) { const a = -w * w * (x - target) - 2 * z * w * v; v += a * dt; x += v * dt; return [x, v]; }
export class CarSim {
  constructor(T) { this.T = T; this.listeners = []; this.reset(); }
  on(f) { this.listeners.push(f); }
  emit(type, data) { for (const f of this.listeners) f(type, data); }
  reset(s = 5) {
    Object.assign(this, { s, lap: 0, lapT: 0, lastLap: 0, time: 0, v: this.T.f(this.T.v, s), y: this.T.f(this.T.Y, s), vy: 0, air: false, airT: 0, airH: 0, airMaxH: 0, airShown: false,
      pitchAir: 0, pitchAirV: 0, yawOff: 0, spin: null, spinQueued: false, slide: 0, drift: 0, roll: 0, rollV: 0, bp: 0, bpV: 0, heave: 0, heaveV: 0, steer: 0,
      wheel: 0, wheelR: 0, brake: 0, accLong: 0, accLat: 0, yawRate: 0, speedK: 1, smoke: 0, speedRecover: 0 });
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.vel = new THREE.Vector3(); this.prev = null; this.fwd = new THREE.Vector3(0, 0, 1); this.up = new THREE.Vector3(0, 1, 0); this.left = new THREE.Vector3(1, 0, 0);
    this.prevYaw = null; this.place(0);
  }
  triggerSpin() { if (!this.spin && !this.air) this.spinQueued = true; }
  step(dt) {
    const T = this.T; this.time += dt; this.lapT += dt;
    // a queued spin-out starts as the car turns into the next real corner
    if (this.spinQueued && !this.spin && Math.abs(T.f(T.kD, this.s)) > .009 && this.v > 15) {
      this.spinQueued = false; this.spin = { t: 0, dur: 2.1, dir: Math.sign(T.f(T.kD, this.s)) || 1, side: -Math.sign(T.f(T.kD, this.s)) || 1 }; this.emit('spin', { s: this.s });
    }
    let k = 1;
    if (this.spin) {
      const sp = this.spin; sp.t += dt; const u = Math.min(1, sp.t / sp.dur), e = u * u * u * (u * (u * 6 - 15) + 10);
      this.yawOff = sp.dir * 2 * Math.PI * e; this.slide = sp.side * 3.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - .3 * u);
      k = .38 + .62 * Math.abs(Math.cos(Math.PI * u * .5)) ** 3; this.smoke = Math.sin(Math.PI * u);
      if (sp.t >= sp.dur) { this.spin = null; this.yawOff = 0; this.slide = 0; this.speedRecover = 1.6; this.emit('spinEnd', {}); }
    } else this.smoke = Math.max(0, this.smoke - dt * 2);
    if (this.speedRecover > 0) { this.speedRecover -= dt; k = Math.min(k, .38 + .62 * (1 - this.speedRecover / 1.6)); }
    this.speedK += (k - this.speedK) * Math.min(1, dt * 6);
    const vPrev = this.v; this.v = T.f(T.v, this.s) * this.speedK; this.sPrev = this.s;
    this.s += this.v / T.f(T.dDds, this.s) * dt;
    if (this.s >= T.L) { this.s -= T.L; this.lap++; this.lastLap = this.lapT; this.lapT = 0; this.emit('lap', { lap: this.lap, time: this.lastLap }); }
    const aLong = (this.v - vPrev) / Math.max(dt, 1e-4); this.accLong += (aLong - this.accLong) * Math.min(1, dt * 8);
    this.brake += ((this.accLong < -2.5 ? Math.min(1, -this.accLong / 9) : 0) - this.brake) * Math.min(1, dt * 10);
    const kD = T.f(T.kD, this.s); this.accLat = this.v * this.v * kD;
    // vertical: follow the road, or fly when the road drops away faster than gravity can follow
    const slope = T.f(T.slope, this.s), ypp = T.f(T.ypp, this.s), off = T.f(T.off, this.s) + this.slide, yG = T.f(T.Y, this.s) - off * Math.sin(T.f(T.bank, this.s));
    // the kicker: crossing the take-off point fast enough throws the car along the ramp's angle; it lands wherever the arc meets the road
    const crossed = this.sPrev < JUMP_S && this.s >= JUMP_S && this.s - this.sPrev < 5;
    if (!this.air) {
      if (crossed && this.v > 24) { this.air = true; this.airT = 0; this.airMaxH = 0; this.airShown = true; this.vy = this.v * slope; this.y = yG; this.pitchAir = Math.atan(slope); this.pitchAirV = 0; this.emit('jump', { s: this.s }); }
      else { this.y = yG; this.vy = this.v * slope; }
    }
    if (this.air) {
      this.airT += dt; this.vy -= G0 * dt; this.y += this.vy * dt; const h = this.y - yG; this.airH = Math.max(0, h); this.airMaxH = Math.max(this.airMaxH, h);
      [this.pitchAir, this.pitchAirV] = spring(this.pitchAir, this.pitchAirV, Math.atan(slope) - .03, 1.9, .7, dt);
      if (h <= 0 && this.airT > .25) {
        const impact = this.v * slope - this.vy; this.air = false; this.y = yG; this.airH = 0;
        this.heaveV -= Math.min(2.2, impact * .22); this.bpV += impact * .05;
        if (this.airShown) this.emit('land', { airtime: this.airT, height: this.airMaxH, impact });
      }
    }
    // body: roll from cornering, pitch from braking and acceleration, heave from landings
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      [this.roll, this.rollV] = spring(this.roll, this.rollV, this.air ? 0 : cl(this.accLat * .0046, -.07, .07), 9, .45, h);
      [this.bp, this.bpV] = spring(this.bp, this.bpV, this.air ? .012 : cl(-this.accLong * .0034, -.04, .05), 8, .5, h);
      [this.heave, this.heaveV] = spring(this.heave, this.heaveV, this.air ? .045 : 0, 11, .35, h);
    }
    this.drift += ((this.spin || this.air ? 0 : cl(this.accLat * .011, -.12, .12) * (this.v > 18 ? 1 : 0)) - this.drift) * Math.min(1, dt * 3);
    this.steer += ((this.air ? this.steer * .5 : Math.atan(this.T_wb * kD) * 1.5 - this.drift * .9 + (this.spin ? -this.spin.dir * .35 : 0)) - this.steer) * Math.min(1, dt * 7);
    this.wheel += this.v / this.wheelRad * dt; this.wheelR += (this.v / this.wheelRad + (this.spin ? 40 * this.smoke : 0) + (this.air ? 8 : 0)) * dt;
    this.place(dt);
  }
  place(dt) {
    const T = this.T, off = T.f(T.off, this.s) + this.slide, b = T.f(T.bank, this.s), th = T.ang(T.thD, this.s);
    T.surf(this.s, off, 0, this.pos); this.pos.y = this.y;
    const yaw = Math.PI / 2 - th + this.drift + this.yawOff, pitch = this.air ? this.pitchAir : Math.atan(T.f(T.slope, this.s));
    this.quat.setFromEuler(_eu.set(-pitch, yaw, -b, 'YXZ'));
    this.fwd.set(0, 0, 1).applyQuaternion(this.quat); this.up.set(0, 1, 0).applyQuaternion(this.quat); this.left.set(1, 0, 0).applyQuaternion(this.quat);
    if (this.prev && dt > 0) { this.vel.subVectors(this.pos, this.prev).divideScalar(dt); }
    this.prev = (this.prev || new THREE.Vector3()).copy(this.pos);
    const yawPath = Math.PI / 2 - th;
    if (this.prevYaw != null && dt > 0) this.yawRate += (wrapA(yawPath - this.prevYaw) / dt - this.yawRate) * Math.min(1, dt * 6);
    this.prevYaw = yawPath; this.heading = yawPath;
  }
  attach(car) { this.car = car; this.wheelRad = car.K.wheelR; this.T_wb = car.K.wb; }
  apply(car) {
    const B = car.bones, K = car.K;
    car.group.position.copy(this.pos); car.group.quaternion.copy(this.quat);
    B.body.position.y = K.bodyY + this.heave; B.body.rotation.set(this.bp, 0, this.roll);
    B['hub.FL'].rotation.y = this.steer; B['hub.FR'].rotation.y = this.steer;
    B['wheel.FL'].rotation.x = this.wheel % (Math.PI * 2); B['wheel.FR'].rotation.x = this.wheel % (Math.PI * 2);
    B['wheel.RL'].rotation.x = this.wheelR % (Math.PI * 2); B['wheel.RR'].rotation.x = this.wheelR % (Math.PI * 2);
    if (B.flap) B.flap.rotation.x = .7 * this.brake;
    car.U.brake.value = this.brake;
    if (car.interior.userData.steer) car.interior.userData.steer.rotation.z = -this.steer * 2.2;
  }
}
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
