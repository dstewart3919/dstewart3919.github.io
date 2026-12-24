// The surface shader: parallax occlusion mapping in real metres with self-shadowing, metal/rough lighting,
// a procedural sky it reflects, and rooms behind the glass (interior mapping). The POM core and the derivative
// tangent frame follow the Parallax Texture Generator; depth here is per axis so tiles need not be square.
import * as THREE from 'three';

export const U = {                                           // shared by every surface
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, skyTop: { value: new THREE.Color() }, skyHor: { value: new THREE.Color() }, skyLow: { value: new THREE.Color() }, cloud: { value: .4 }, night: { value: 0 }, skyline: { value: 1 }, amb: { value: 1 },
  steps: { value: new THREE.Vector2(8, 32) }, relief: { value: 1 }, selfShadow: { value: 1 }, rooms3d: { value: 1 }, litFrac: { value: .12 }, view: { value: 0 }, wet: { value: 0 }, fogD: { value: .0015 }, macro: { value: 1 }, para: { value: 1 }, resK: { value: 1 }, paraOn: { value: 0 }, pxK: { value: .001 }, frameN: { value: 0 }, power: { value: 1 },
  giT: { value: null }, giN: { value: 1 }, giMin: { value: new THREE.Vector3() }, giSize: { value: new THREE.Vector3(1, 1, 1) }, giVox: { value: 1 }, giMul: { value: 1 }, giK: { value: 0 },
  bxN: { value: 0 }, bxA: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, bxB: { value: Array.from({ length: 24 }, () => new THREE.Vector4(1, 1, 1, 0)) }, groundC: { value: new THREE.Vector3(.12, .15, .07) },
  scarN: { value: 0 }, scar: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, scarH: { value: new Float32Array(8) },
};
{ const t = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1); t.needsUpdate = true; U.giT.value = t; }
export const SKY_GLSL = `
uniform vec3 sunDir, sunCol, skyTop, skyHor, skyLow; uniform float cloud, night, skyline;
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 skyBase(vec3 d){ return d.y > 0.0 ? mix(skyHor, skyTop, pow(clamp(d.y, 0.0, 1.0), 0.5)) : mix(skyHor, skyLow, clamp(-d.y * 5.0, 0.0, 1.0)); }
vec3 skyFull(vec3 d, float sharp){
  vec3 c = skyBase(d); float sd = max(dot(d, sunDir), 0.0); c += sunCol * (pow(sd, 1500.0) * 9.0 * sharp + pow(sd, 24.0) * 0.1);
  if(d.y > 0.02 && cloud > 0.0){ vec2 p = d.xz / (d.y + 0.12) * 1.3; float n = vns(p) * 0.5 + vns(p * 2.1 + 3.1) * 0.27 + vns(p * 4.3 + 7.7) * 0.15 + vns(p * 8.9 + 1.7) * 0.08; float k = smoothstep(0.66 - 0.34 * cloud, 0.92 - 0.3 * cloud, n) * smoothstep(0.02, 0.2, d.y); c = mix(c, (skyHor * 0.75 + sunCol * 0.2) * (1.12 - 0.35 * k), k * 0.85); }
  if(night > 0.0 && d.y > 0.0 && sharp > 0.9){ vec3 g = floor(d * 420.0); float s = step(0.9982, h21(g.xy + g.z * 17.3)); c += s * h21(g.yz) * 0.8 * night * smoothstep(0.03, 0.3, d.y); }
  return c;
}
/* what glass sees: the sky with a hazy row of neighbouring buildings along the horizon */
vec3 envSky(vec3 d, float rough){
  vec3 c = mix(skyFull(d, 0.0), mix(skyHor, skyTop, 0.35) * 0.9, clamp(rough * 1.3 - 0.15, 0.0, 1.0));
  if(skyline > 0.0){ float a = atan(d.z, d.x) * 9.0, i = floor(a), hh = 0.03 + 0.24 * h11(i + 7.0) * h11(i * 3.1 + 2.0); float k = smoothstep(hh + 0.01 + rough * 0.3, hh - 0.01 - rough * 0.3, d.y) * skyline * (1.0 - smoothstep(0.3, 0.5, rough)); vec2 g = vec2(fract(a) * 7.0, d.y * 90.0), w = floor(g); vec3 b = mix(skyHor * 0.52, skyLow, 0.35) * (0.62 + 0.3 * h11(i + 4.0)) * (0.9 + 0.16 * step(0.35, fract(g.y))); b += vec3(1.0, 0.72, 0.4) * step(0.72, h21(w * 1.7 + i)) * step(0.35, fract(g.y)) * night * 0.7; c = mix(c, d.y > 0.0 ? b : skyLow, k); }
  return c;
}`;
const PIECE_GLSL = `
#ifdef PIECES
attribute float pid; uniform sampler2D pieceTex; vec4 pq, pt;
vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void loadPiece(){ int i = int(pid + 0.5) * 2; pq = texelFetch(pieceTex, ivec2(i, 0), 0); pt = texelFetch(pieceTex, ivec2(i + 1, 0), 0); }
#endif`;
const VS = `
#include <common>
${PIECE_GLSL}
varying float vLoose; varying vec3 vO;
#ifdef DISP
attribute float ht; varying float vHt;
#endif
#ifdef BAKE
attribute vec2 auv;
#endif
#include <shadowmap_pars_vertex>
varying vec2 vUv; varying vec3 vW, vN; uniform float pxK;
void main(){
  vUv = uv; vLoose = 0.0; vO = position;
#ifdef DISP
  vHt = ht;
#endif
  #include <beginnormal_vertex>
#ifdef PIECES
  loadPiece(); objectNormal = qrot(pq, objectNormal); vLoose = step(0.01, length(pt.xyz) + abs(pq.x) + abs(pq.y) + abs(pq.z));
#endif
  #include <defaultnormal_vertex>
  #include <begin_vertex>
#ifdef PIECES
  transformed = qrot(pq, transformed) + pt.xyz;
#endif
#ifdef WIRE
  transformed += normal * max(0.0, distance(cameraPosition, (modelMatrix * vec4(position, 1.0)).xyz) * pxK * 0.95 - 0.012);   // thin wires never get narrower than about a pixel
#endif
  #include <project_vertex>
  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
  vW = worldPosition.xyz; vN = inverseTransformDirection(transformedNormal, viewMatrix);
  #include <shadowmap_vertex>
#ifdef BAKE
  gl_Position = vec4(auv * 2.0 - 1.0, 0.0, 1.0);
#endif
}`;
/* also shipped with exports, so keep it free of anything specific to this viewer */
export const POM_GLSL = `
// Parallax occlusion mapping for tiles of any shape. reliefUV = relief depth in metres / tile size in metres (per axis).
// hMap: height, white = high, in the channel HCH. V and L are tangent-space directions pointing away from the surface.
vec2 gX, gY;
HGT
vec2 parallax(vec2 uv, vec3 V, vec2 reliefUV, float nMin, float nMax, out float dHit){
  dHit = 1.0 - hgt(uv); if(reliefUV.x < 1e-6) return uv;
  float n = floor(mix(nMax, nMin, clamp(V.z, 0.0, 1.0))), ld = 1.0 / n, cur = 0.0, d = dHit; vec2 dUV = V.xy / max(V.z, 0.12) * reliefUV * ld, c = uv;
  for(int i = 0; i < 96; i++){ if(cur >= d || float(i) >= n) break; c -= dUV; d = 1.0 - hgt(c); cur += ld; }
  vec2 du = dUV; float dl = ld;                              // sharpen the hit with a short binary search
  for(int i = 0; i < 4; i++){ du *= 0.5; dl *= 0.5; d = 1.0 - hgt(c); if(cur > d){ c += du; cur -= dl; } else { c -= du; cur += dl; } }
  dHit = clamp(cur, 0.0, 1.0); return c;
}
float reliefShadow(vec2 uv, float h0, vec3 L, vec2 reliefUV){
  if(L.z <= 0.02) return 0.0; if(reliefUV.x < 1e-6) return 1.0;
  float n = floor(8.0 + 14.0 * (1.0 - L.z)), dh = (1.0 - h0) / n; if(dh < 2e-3) return 1.0;
  vec2 duv = L.xy / max(L.z, 0.12) * reliefUV * dh, p = uv + duv * 0.6; float hh = h0 + dh * 0.6, s = 0.0;
  for(int i = 0; i < 24; i++){ if(float(i) >= n) break; s = max(s, (hgt(p) - hh) * 14.0 * (1.0 - float(i) / n)); p += duv; hh += dh; }
  return 1.0 - clamp(s, 0.0, 1.0);
}`;
/* shadows of the fine grain: a short walk toward the light through the last few millimetres of relief */
const GRAIN_GLSL = `
float grainShadow(vec2 uv, float h0, vec3 L, vec2 reliefUV, float span){
  if(L.z <= 0.03) return 1.0; float dh = span / 7.0, hh = h0 + dh * 0.45, s = 0.0; vec2 duv = L.xy / max(L.z, 0.15) * reliefUV * dh, p = uv + duv * 0.45;
  for(int i = 0; i < 7; i++){ s = max(s, (hgt(p) - hh) / span * (1.0 - float(i) / 8.0)); p += duv; hh += dh; } return 1.0 - clamp(s * 5.0, 0.0, 1.0);
}`;
export const HGT_PLAIN = 'float hgt(vec2 uv){ return textureGrad(hMap, uv, gX, gY).HCH; }';
/* the same parallax with safe step distances (cMap or the second height channel): each step jumps as far as the widest empty
   cone above the surface allows, then a short search pins down the hit. Shipped with exports too */
export const CONE_GLSL = `
// reliefUV = relief / tile size per axis, reliefM = relief in metres, coneM = 8 * baked relief in metres. top: height the ray starts at (1 = the wall face).
// hgc(uv) returns height in x and the stored cone sqrt(c / coneM) in y.
// fine: smallest height worth resolving, as a share of the relief (0.006 for a whole tile, far less where a finer map is blended in).
vec2 parallaxCone(vec2 uv, vec3 V, vec2 reliefUV, float reliefM, float coneM, float top, float nMax, float fine, out float dHit){
  vec2 q = hgc(uv); dHit = 1.0 - q.x; if(reliefUV.x < 1e-6) return uv;
  vec2 k = V.xy / max(V.z, 0.12), P = k * reliefUV; float s = max(length(k) * reliefM, 1e-5), z = top, zp = top, least = 0.4 / mix(nMax, 0.3 * nMax, clamp(V.z * 1.6, 0.0, 1.0)), snap = 0.03 * step(fine, 0.005); bool in1 = false;
  for(int i = 0; i < 64; i++){ float d = z - q.x; if(d <= fine){ in1 = d < 0.0; break; } float c = q.y * q.y * coneM; zp = z; z -= max(d * c / (c + s) * 1.2, d < snap ? max(fine * 1.6, d * 0.3) : least); q = hgc(uv - P * (top - z)); }
  if(in1) for(int i = 0; i < 5; i++){ float m = (z + zp) * 0.5; if(m <= hgc(uv - P * (top - m)).x) z = m; else zp = m; }
  dHit = clamp(1.0 - z, 0.0, 1.0); return uv - P * (top - z);
}`;
/* the viewer adds a finely painted patch around whatever you are looking at closely */
const HGT_PATCH = `uniform sampler2D aWin, hWin, mWin, dWin, aWi2, hWi2, mWi2, dWi2; uniform vec4 winR, winR2, gate; uniform vec2 gate2, winE; uniform float winK, winK2;
float inR(vec2 uv, vec4 r, float k, out vec2 w){ w = fract(uv - r.xy) / r.zw; vec2 e = min(w, 1.0 - w); return k * smoothstep(0.0, 0.09, min(e.x, e.y)); }
vec4 fineOf(sampler2D f, vec2 w, vec2 z, float g){ vec4 c = textureGrad(f, w, gX / z, gY / z); c.a *= g; return c; }
/* the nearest patch wins, then the wider one around it, then the whole tile */
vec4 layer(sampler2D base, sampler2D mid, sampler2D near, vec2 uv, vec3 g){
  vec2 w1, w2; float k2 = winK2 > 0.0 ? inR(uv, winR2, winK2, w2) : 0.0; vec4 n = k2 > 0.0 ? fineOf(near, w2, winR2.zw, g.z) : vec4(0.0); if(k2 > 0.996) return n;
  float k1 = winK > 0.0 ? inR(uv, winR, winK, w1) : 0.0; vec4 m = k1 > 0.0 ? fineOf(mid, w1, winR.zw, g.y) : vec4(0.0); if(k1 < 0.996){ vec4 b = textureGrad(base, uv, gX, gY); b.a *= g.x; m = mix(b, m, k1); } return mix(m, n, k2);
}
/* heights are read at one sharpness worked out once per pixel (hL: whole tile, wide patch, near patch), which is far cheaper than slanted-view filtering on every step */
vec3 hL;
/* forced parallax: joints and boards sit deeper by hAmp around the local face height hRef, while window recesses (anything past hLim) keep their real depth */
float hAmp = 0.0, hRef = 1.0, hLim = 0.0;
vec2 deeper(vec2 q){ return hAmp > 0.0 ? vec2(min(q.x + hAmp * clamp(q.x - hRef, -hLim, hLim), 1.0), q.y / sqrt(1.0 + hAmp)) : q; }
void heightLevels(float foot, vec2 tl){ vec2 a = vec2(textureSize(dMap, 0)) / tl, b = vec2(textureSize(dWin, 0)) / (tl * winR.zw), c = vec2(textureSize(dWi2, 0)) / (tl * winR2.zw); hL = log2(max(foot * vec3(max(a.x, a.y), max(b.x, b.y), max(c.x, c.y)), 1e-6)); }
vec2 hgRaw(vec2 uv){
  vec2 w1, w2; float k2 = winK2 > 0.0 ? inR(uv, winR2, winK2, w2) : 0.0; vec2 n = k2 > 0.0 ? textureLod(dWi2, w2, hL.z).rg : vec2(0.0); if(k2 > 0.996) return n;
  float k1 = winK > 0.0 ? inR(uv, winR, winK, w1) : 0.0; vec2 m = k1 > 0.0 ? textureLod(dWin, w1, hL.y).rg : vec2(0.0); if(k1 < 0.996) m = mix(textureLod(dMap, uv, hL.x).rg, m, k1); return mix(m, n, k2);
}
vec2 hgc(vec2 uv){ return deeper(hgRaw(uv)); }
/* the finest height step the maps under this point can show */
float finest(vec2 uv){ vec2 w; if(winK2 > 0.0 && inR(uv, winR2, winK2, w) > 0.5) return winE.y; if(winK > 0.0 && inR(uv, winR, winK, w) > 0.5) return winE.x; return 0.006; }
float hgt(vec2 uv){ return hgc(uv).x; }`;
/* the viewer's march: the cone steps above, but never finer than the screen can show. px: how many pixels the whole relief shifts across at this angle */
const MARCH_GLSL = `
vec2 march(vec2 uv, vec2 P, float s, float top, float nMax, float fine, float px, out float dHit){
  vec2 q = hgc(uv); dHit = 1.0 - q.x; if(px < 0.35) return uv; fine = max(fine, 0.2 / px);
  float z = top, zp = top, least = 0.4 / min(nMax, 3.0 + 1.3 * px), snap = 0.03 * step(fine, 0.005); bool in1 = false; s = max(s, 1e-5);
  for(int i = 0; i < 64; i++){ float d = z - q.x; if(d <= fine){ in1 = d < 0.0; break; } float c = q.y * q.y * coneM; zp = z; z -= max(d * c / (c + s) * 1.2, d < snap ? max(fine * 1.6, d * 0.3) : least); q = hgc(uv - P * (top - z)); }
  if(in1) for(int i = 0; i < 5; i++){ if((zp - z) * px < 0.2) break; float m = (z + zp) * 0.5; if(m <= hgc(uv - P * (top - m)).x) z = m; else zp = m; }
  dHit = 1.0 - z; return uv - P * (top - z);
}
float reliefShade(vec2 uv, float h0, vec3 L, vec2 reliefUV, float relPx){
  if(L.z <= 0.02) return 0.0; float len = length(L.xy) / max(L.z, 0.12) * relPx * (1.0 - h0); if(len < 0.5) return 1.0;
  float n = floor(min(8.0 + 14.0 * (1.0 - L.z), 4.0 + len * 0.7)), dh = (1.0 - h0) / n; if(dh < 2e-3) return 1.0;
  vec2 duv = L.xy / max(L.z, 0.12) * reliefUV * dh, p = uv + duv * 0.6; float hh = h0 + dh * 0.6, s = 0.0;
  for(int i = 0; i < 24; i++){ if(float(i) >= n || s >= 1.0) break; s = max(s, (hgt(p) - hh) * 14.0 * (1.0 - float(i) / n)); p += duv; hh += dh; }
  return 1.0 - clamp(s, 0.0, 1.0);
}`;
export const ROOM_GLSL = `
// Interior mapping: treats each window bay as a box room and finds where the view ray hits its walls.
// q: position inside the room opening (metres), rs: room width and height, rd: depth, dir: view ray into the wall (z > 0 is inward).
// Returns the hit in room space, 0..1 on each axis, and which face: 0 side wall, 1 floor, 2 ceiling, 3 back wall.
vec4 roomHit(vec2 q, vec2 rs, float rd, vec3 dir){
  vec2 t2 = (step(vec2(0.0), dir.xy) * rs - q) / (dir.xy + sign(dir.xy + 1e-9) * 1e-5); float tz = rd / max(dir.z, 1e-4), t = min(min(t2.x, t2.y), tz);
  vec3 p = vec3(q, 0.0) + dir * t; float f = t == tz ? 3.0 : t == t2.x ? 0.0 : dir.y < 0.0 ? 1.0 : 2.0; return vec4(p / vec3(rs, rd), f);
}`;
const FS = `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
precision highp sampler3D;
uniform sampler2D aMap, hMap, mMap, dMap; uniform vec2 tile, rooms, texN, steps; uniform float depthM, relief, reliefK, roomD, refl, roughK, selfShadow, rooms3d, litFrac, wet, fogD, macro, para, paraOn, amb, seed, brightK, frameN; uniform vec3 gTint, tint, fill; uniform float litK; uniform int view;
varying vec2 vUv; varying vec3 vW, vN; varying float vLoose; varying vec3 vO; uniform float power, coneM;
uniform sampler3D giT; uniform float giN; uniform vec3 giMin, giSize, groundC; uniform float giVox, giMul, giK; uniform int bxN, scarN; uniform vec4 bxA[24], bxB[24], scar[8]; uniform float scarH[8];
#ifdef DISP
varying float vHt;
#endif
#ifdef BAKE
uniform int bakeOut;
#endif
${SKY_GLSL}
vec2 gX, gY; uniform float pxK, resK;
${HGT_PATCH}
${MARCH_GLSL}
${GRAIN_GLSL}
${ROOM_GLSL}
vec3 roomColor(vec2 pm, vec3 dir, vec2 fid, out float lit){
  vec2 rs = tile / rooms, cell = floor(pm / rs), q = pm - cell * rs; vec2 id = cell + fid; float r1 = h21(id + seed), r2 = h21(id * 1.7 + 4.1), r3 = h21(id * 2.3 + 9.7);
  lit = step(r1, litFrac * litK) * power * (1.0 - step(0.5, vLoose)); vec4 h = roomHit(q, rs, roomD * (0.75 + 0.4 * r3), dir); vec3 p = h.xyz;
  vec3 wall = mix(vec3(0.62, 0.58, 0.5), r2 < 0.5 ? vec3(0.5, 0.56, 0.58) : vec3(0.66, 0.5, 0.4), r3 * 0.7), c;
  if(h.w < 0.5) c = wall * (0.8 + 0.1 * step(0.12, p.y)) * (abs(p.z - 0.55) < 0.12 && abs(p.y - 0.55) < 0.16 ? 0.45 : 1.0);
  else if(h.w < 1.5) c = mix(vec3(0.24, 0.18, 0.13), vec3(0.3, 0.3, 0.32), step(0.6, r2)) * (0.8 + 0.2 * step(0.5, fract(p.x * 6.0)));
  else if(h.w < 2.5){ vec2 g = abs(fract(vec2(p.x * 2.0, p.z * 3.0)) - 0.5); c = vec3(0.72, 0.71, 0.68); if(g.x < 0.3 && g.y < 0.12) c += lit * 2.2; }
  else { float dr = step(abs(p.x - 0.25 - 0.5 * r2), 0.12) * step(p.y, 0.7), sh = step(abs(p.x - 0.7 + 0.45 * r2), 0.16) * step(abs(p.y - 0.42), 0.26); c = wall * 0.9; c = mix(c, vec3(0.2, 0.13, 0.09), dr); vec2 bk = floor(p.xy * vec2(34.0, 9.0)); float bh = step(fract(p.y * 9.0), 0.55 + 0.35 * h21(bk + id)); c = mix(c, mix(vec3(0.16, 0.12, 0.09), mix(vec3(0.42, 0.2, 0.13), vec3(0.18, 0.27, 0.32), h21(bk + id + 3.0)), bh), sh * (1.0 - dr)); }
  // furniture: a low dark silhouette part way back
  float tz = roomD * (0.3 + 0.25 * r1) / max(dir.z, 1e-3); vec3 f = vec3(q, 0.0) + dir * tz; if(f.x > 0.0 && f.x < rs.x && f.y > 0.0 && f.y < 0.75 + 0.3 * h11(floor(f.x * 1.6) + r2 * 50.0) && p.z * roomD > roomD * 0.3 && h11(floor(f.x * 1.6) + r1 * 90.0) > 0.35) { c = vec3(0.13, 0.1, 0.085) * (0.7 + 0.6 * r3); p.z = 0.4; }
  vec3 warm = mix(vec3(1.0, 0.6, 0.27), vec3(0.95, 0.93, 0.84), step(0.62, r2) * 0.75), day = (skyHor * 0.5 + skyTop * 0.3) * amb * exp(-p.z * 2.6) * (0.5 + 0.5 * p.y);
  return c * (day * 0.65 + warm * lit * (0.5 + 0.5 * p.y) * mix(0.5, 0.62, night));
}
/* light gathered from the space around the model: how much sky each direction sees, and light bounced off the ground and walls */
float gather(vec3 P, vec3 N, vec3 n, out vec3 bounce, out float topSky){
  bounce = vec3(0.0); topSky = 1.0; if(giK <= 0.0) return -1.0; vec3 q = (P + N * giVox * 1.15 - giMin) / giSize, e = min(q, 1.0 - q); e.y = min(e.y + 0.5 * step(q.y, 0.5), 1.0 - q.y); float k = smoothstep(0.0, 0.06, min(e.x, min(e.y, e.z))) * giK; if(k <= 0.0) return -1.0;
  float zz = clamp(q.z, 0.5 / giN, 1.0 - 0.5 / giN) * 0.25; vec4 a = texture(giT, vec3(q.xy, zz)), b = texture(giT, vec3(q.xy, zz + 0.25)), c = texture(giT, vec3(q.xy, zz + 0.5)), d = texture(giT, vec3(q.xy, zz + 0.75)); vec3 w = n * n; float s = w.x * (n.x > 0.0 ? a.x : a.y) + w.z * (n.z > 0.0 ? a.z : a.w) + w.y * (n.y > 0.0 ? b.x : 0.0);
  bounce = c.rgb * c.rgb * giMul * (w.y * (n.y > 0.0 ? b.y : b.z) + w.x * (n.x > 0.0 ? d.x : d.y) + w.z * (n.z > 0.0 ? d.z : d.w)) * 3.0; topSky = b.x; bounce *= k; return min(s * 1.12, 0.5 + 0.5 * n.y + 0.02) * k + (0.5 + 0.5 * n.y) * (1.0 - k);
}
/* what a mirror sees near by: the ground plane and the blocks standing around, each lit simply and dotted with windows */
vec3 nearRefl(vec3 P, vec3 R, vec3 sky, float ro){
  float t = 1e9; vec3 n = vec3(0.0), h; float tone = 0.0; if(R.y < -0.003){ t = max(P.y, 0.0) / -R.y; n = vec3(0.0, 1.0, 0.0); }
  for(int i = 0; i < 24; i++){ if(i >= bxN) break; vec3 c = P - bxA[i].xyz, iv = 1.0 / (R + sign(R + 1e-9) * 1e-6), k = abs(iv) * bxB[i].xyz, a = -iv * c - k, b = -iv * c + k; float tn = max(a.x, max(a.y, a.z)), tf = min(b.x, min(b.y, b.z)); if(tn < tf && tn > 0.4 && tn < t){ t = tn; tone = bxA[i].w; n = -sign(R) * step(a.yzx, a.xyz) * step(a.zxy, a.xyz); } }
  if(t > 1e8) return sky; h = P + R * t; vec3 al = groundC, em = vec3(0.0); if(n.y < 0.5 || tone > 0.0){ al = mix(vec3(0.5, 0.45, 0.39), vec3(0.3, 0.31, 0.33), fract(tone * 7.3)) * (0.6 + 0.6 * fract(tone * 3.7)); if(abs(n.y) < 0.5){ vec2 g = vec2(dot(h.xz, abs(n.zx)), h.y) / vec2(2.6, 3.4), f = fract(g); float far = clamp(t * 0.004 + ro * 3.0, 0.0, 1.0), wn = step(abs(f.x - 0.5), 0.3) * step(abs(f.y - 0.5), 0.3); wn = mix(wn, 0.36, far); al = mix(al, vec3(0.06, 0.08, 0.1), wn); em = vec3(1.0, 0.7, 0.38) * wn * step(0.7, h21(floor(g) + tone * 91.0)) * night * 0.8; } }
  float up = n.y * 0.5 + 0.5; vec3 c = al * (sunCol * max(dot(n, sunDir), 0.0) * 0.85 + mix(skyLow * 1.3, mix(skyHor, skyTop, 0.35), up) * amb) + em; return mix(c, sky, 1.0 - exp(-t * fogD * 0.8));
}
void main(){
  gX = dFdx(vUv); gY = dFdy(vUv);
#ifndef BAKE
  gX *= resK; gY *= resK;   // fewer pixels while moving: keep the maps as sharp as a full frame, the blending over time fills them in
#endif
#ifdef CUT
  float lodA = max(0.0, log2(max(length(gX * texN), length(gY * texN)))); vec4 a4 = texture2D(aMap, vUv); if(a4.a < mix(0.5, fract(52.9829189 * fract(dot(gl_FragCoord.xy + frameN * 5.588238, vec2(0.06711056, 0.00583715)))) * 0.92 + 0.04, smoothstep(0.4, 1.6, lodA))) discard;   // far away, dither: the anti-aliasing blends it to the right density
#endif
  vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vW), dp1 = dFdx(vW), dp2 = dFdy(vW), p2 = cross(dp2, N), p1 = cross(N, dp1);
  vec3 T = p2 * gX.x + p1 * gY.x, Bt = p2 * gX.y + p1 * gY.y; T -= N * dot(N, T); Bt -= N * dot(N, Bt); T *= inversesqrt(max(dot(T, T), 1e-20)); Bt *= inversesqrt(max(dot(Bt, Bt), 1e-20));
  vec3 Vt = normalize(vec3(dot(V, T), dot(V, Bt), max(dot(V, N), 0.02)));
  float lod = log2(max(length(gX * texN), length(gY * texN))), D0 = depthM * relief * reliefK, eyeD = length(cameraPosition - vW), gMx = max(length(gX * tile), length(gY * tile)), gMn = min(length(gX * tile), length(gY * tile)), forced = paraOn;
#ifdef BAKE
  float pixM = max(gMx, 1e-6); forced = 0.0;
#else
  float pixM = max(eyeD * pxK, 1e-6);
#endif
  float fade = max(smoothstep(0.3, 1.1, D0 / max(gMx, 1e-6)), paraOn), reM = D0 * fade * para; vec2 slope = Vt.xy / max(Vt.z, 0.12);
#ifdef CUT
  reM = 0.0;
#endif
  float dHit, top = 1.0; vec2 base = vUv; if(forced > 0.5 && reM > 1e-5) hAmp = clamp(250.0 * pixM - 1.0, 0.8, 3.0) * mix(0.3, 1.0, smoothstep(0.12, 0.5, Vt.z));   // a 1 cm joint shows as about two and a half pixels, up to four times its real depth
#ifdef DISP
  if(vHt < -0.5){ reM = 0.0; hAmp = 0.0; } else { top = clamp(vHt + 0.012, 0.0, 1.0); if(hAmp > 0.0){ top = min(1.0, vHt + 0.012 + (0.02 + hAmp * 0.015) / D0); base += slope * D0 * (top - clamp(vHt, 0.0, 1.0)) / tile; } }   // carved walls: march from the mesh, or a little in front of it when deepened
#endif
  vec2 rUV = reM / tile;
#ifdef STOCH
  bool closeG = eyeD < 13.0; float sk = vns(vUv * tile * 0.09) * 7.0 + vns(vUv * tile * 0.31 + 5.0) * 1.6, si = floor(sk), sf = sk - si; vec2 oa = fract(sin(vec2(3.1, 7.7) * si) * 41.3), ob = fract(sin(vec2(3.1, 7.7) * (si + 1.0)) * 41.3), o1 = sf < 0.5 ? oa : ob, o2 = sf < 0.5 ? ob : oa; if(closeG){ o2 = o1; o1 = vec2(0.0); } else if(eyeD < 17.0) o2 = vec2(0.0); base += o1;   // near you the ground keeps one layout, so the close-up patches line up
#endif
  float fin = finest(base), lift = fin < 0.005 ? 0.003 / max(depthM, 0.003) : 0.0; if(lift > 0.0){ top += lift; base += slope * rUV * lift; }   // fine grain may stand a little proud of the tile
  heightLevels(max(gMn, gMx * mix(0.6, 0.5, paraOn)), tile);   // one pixel sharp, never finer: anything finer turns into speckles far away
  if(hAmp > 0.0){ hLim = 0.015 / D0; vec3 l = hL; hL += max(0.0, log2(0.2 / max(max(gMn, gMx * 0.5), 1e-6))); hRef = hgRaw(base).x; hL += 1.0; float wide = hgRaw(base).x; hL = l; hAmp *= 1.0 - smoothstep(0.004, 0.016, abs(wide - hRef) * D0); if(D0 > 0.08) hAmp *= smoothstep(0.15, 0.35, min(hRef, wide)); }   // beside a recess or a ledge the local face height is unclear: ease back to the real depth
  float relPx = reM / pixM; vec2 uv = march(base, slope * rUV, length(slope) * reM, top, mix(steps.y, 0.3 * steps.y, clamp(Vt.z * 1.6, 0.0, 1.0)), fin, length(Vt.xy) * relPx * min(1.0, Vt.z / 0.12), dHit); float hSharp = hgt(uv);
  vec4 A = layer(aMap, aWin, aWi2, uv, vec3(gate.xz, gate2.x)), M = layer(mMap, mWin, mWi2, uv, vec3(gate.yw, gate2.y)); vec2 nx = layer(hMap, hWin, hWi2, uv, vec3(1.0)).rg * 2.0 - 1.0; float hh = clamp(hSharp, 0.0, 1.0);
#ifdef STOCH
  { vec2 u2 = uv - o1 + o2; vec4 A2 = layer(aMap, aWin, aWi2, u2, vec3(gate.xz, gate2.x)); float w2 = smoothstep(0.32, 0.5, min(sf, 1.0 - sf) + 0.12 * dot(A2.rgb - A.rgb, vec3(1.0))) * 0.5; if(closeG) w2 = 0.5 * smoothstep(8.5, 13.0, eyeD); else if(eyeD < 17.0) w2 = 0.5 * (1.0 - smoothstep(13.0, 17.0, eyeD)); A = mix(A, A2, w2); M = mix(M, layer(mMap, mWin, mWi2, u2, vec3(gate.yw, gate2.y)), w2); nx = mix(nx, layer(hMap, hWin, hWi2, u2, vec3(1.0)).rg * 2.0 - 1.0, w2);
    float fk = smoothstep(0.8, 3.4, lod) * 0.92; if(fk > 0.0){ vec2 u3 = mat2(0.8, 0.6, -0.6, 0.8) * vUv * 0.173; A.rgb = mix(A.rgb, textureGrad(aMap, u3, gX * 0.173, gY * 0.173).rgb, fk); nx *= 1.0 - 0.6 * fk; } }
#endif
  vec3 alb = A.rgb, nt = vec3(nx, sqrt(max(0.0, 1.0 - dot(nx, nx)))); float em = A.a;
#ifdef CUT
  em = 0.0;
#endif
  nt.xy *= mix(1.0, reliefK * relief, 0.8) * (1.0 + 0.3 * hAmp); nt = normalize(nt);
  float ao = mix(1.0, M.r, 0.95), ro = clamp(M.g + roughK, 0.04, 1.0), mt = M.b, gl = smoothstep(0.2, 0.45, M.a), clearG = smoothstep(0.55, 0.92, M.a) * rooms3d;
#ifdef PIECES
  em *= power * (1.0 - step(0.5, vLoose));
#ifndef CUT
  if(!gl_FrontFacing){ alb = vec3(0.36, 0.33, 0.29) * (0.75 + 0.4 * vns(vUv * tile * 2.3) + 0.12 * vns(vUv * tile * 19.0)); nt = vec3(0.0, 0.0, 1.0); em = 0.0; ro = 0.95; mt = 0.0; gl = 0.0; clearG = 0.0; ao = 0.85; }
#endif
#endif
  { float ed = smoothstep(0.02, 0.25, M.a) * smoothstep(0.0, 0.1, em) * rooms3d; alb *= 1.0 - 0.85 * ed; em *= 1.0 - ed; }   // painted-in light belongs to the exported maps; here the rooms do it
  alb *= tint * brightK; float mac = vns(vW.xz * 0.05 + vW.y * 0.03) * 0.6 + vns(vW.xz * 0.21 + vW.y * 0.13 + 9.0) * 0.4; alb *= mix(1.0, 0.86 + 0.28 * mac, macro * (1.0 - gl));
  vec3 bnc; float topS, wall = (1.0 - smoothstep(0.25, 0.5, abs(N.y))) * (1.0 - gl);
  if(macro > 0.0 && view < 2){                               // weather that follows the building, not the tile: long rain streaks, splashed earth at the foot, uneven fading
    float al = dot(vW.xz, normalize(vec2(-N.z, N.x) + 1e-5)), st = vns(vec2(al * 1.7, vW.y * 0.045 + 3.0)) * 0.6 + vns(vec2(al * 5.3, vW.y * 0.11)) * 0.4, big = vns(vec2(al * 0.11 + 7.0, vW.y * 0.09)); alb *= 1.0 - wall * macro * 0.3 * smoothstep(0.56, 0.86, st) * (0.35 + big); alb *= mix(vec3(1.0), mix(vec3(0.95, 0.98, 1.02), vec3(1.05, 1.0, 0.93), vns(vec2(al * 0.17, vW.y * 0.13 + 11.0))), wall * macro);
    float sp = smoothstep(0.9, 0.0, vW.y + 0.7 * (vns(vec2(al * 2.1, 1.0)) - 0.5)) * wall * macro; alb = mix(alb, alb * vec3(0.6, 0.55, 0.47), sp * 0.6); }
#ifdef BAKE
  { vec3 nb = normalize(T * nt.x + Bt * nt.y + N * nt.z), tx = normalize(dp1 - N * dot(N, dp1) + 1e-9), ty = normalize(dp2 - N * dot(N, dp2) + 1e-9), bb; float tp, vs = gather(vW, N, N, bb, tp), oc = vs < 0.0 ? 1.0 : clamp(vs / max(0.5 + 0.5 * N.y, 0.12), 0.0, 1.0); vec3 gc = mix(vec3(0.035, 0.05, 0.065), gTint * 0.1, 0.4); vec4 r = vec4(0.0); float a = 1.0;
#ifdef CUT
    a = a4.a;
#endif
    vec2 gid = floor(uv * rooms) + vec2(floor(dot(floor(N.xz * 3.0 + 0.5), vec2(17.0, 31.0))), 0.0); float on = step(h21(gid + seed), 0.45 * litK) * clearG; vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(0.95, 0.92, 0.82), step(0.62, h21(gid * 1.7 + 4.1)));
    if(bakeOut == 0) r = vec4(pow(mix(alb, gc, gl), vec3(1.0 / 2.2)), a); else if(bakeOut == 1) r = vec4(vec3(dot(nb, tx), dot(nb, ty), dot(nb, N)) * 0.5 + 0.5, 1.0); else if(bakeOut == 2) r = vec4(M.r * mix(0.35, 1.0, oc), mix(ro, 0.12, gl), mt, 1.0); else r = vec4(pow(warm * on * 0.75 + alb * em * (1.0 - clearG), vec3(1.0 / 2.2)), 1.0); gl_FragColor = r; return; }
#endif
  if(view > 0){ vec3 c = vec3(0.0); if(view == 1) c = alb; else if(view == 2) c = pow(nt * 0.5 + 0.5, vec3(2.2)); else if(view == 3) c = pow(vec3(hh), vec3(2.2)); else if(view == 4) { vec3 bb, ns = normalize(T * nt.x + Bt * nt.y + N * nt.z); float tp, vs = gather(vW, N, ns, bb, tp); c = pow(vec3(M.r * (vs < 0.0 ? 1.0 : clamp(vs / max(0.5 + 0.5 * ns.y, 0.12), 0.0, 1.0))), vec3(2.2)); } else if(view == 5) c = pow(vec3(ro), vec3(2.2)); else if(view == 6) c = mix(mix(vec3(0.04), alb, mt), max(vec3(refl), vec3(0.04)), gl); gl_FragColor = vec4(c, 1.0); return; }
  vec3 Ns = normalize(T * nt.x + Bt * nt.y + N * nt.z);
  vec2 fid = vec2(floor(dot(floor(N.xz * 3.0 + 0.5), vec2(17.0, 31.0))), 0.0); vec3 inside = vec3(0.0); float lit = 0.0;
  if(gl > 0.0){                                              // every pane sits a touch out of true, which breaks up reflections
    vec2 pn = floor(uv * rooms * vec2(2.0, 1.0)) + fid; vec2 pw = uv * tile; float wa = 6.283 * h21(pn + 8.0), wv = sin(pw.x * 1.9 + wa + 0.8 * sin(pw.y * 1.1 + wa)), wu = sin(pw.y * 2.7 + 1.7 * wa + 0.6 * sin(pw.x * 1.6)); Ns = normalize(mix(Ns, N, gl * 0.8) + (T * (h21(pn) - 0.5 + 0.34 * wv) + Bt * (h21(pn + 5.0) - 0.5 + 0.4 * wu)) * 0.022 * gl);
    if(clearG > 0.0){ vec3 dir = normalize(vec3(-Vt.xy, Vt.z)); vec2 pm = uv * tile; inside = roomColor(pm, dir, fid, lit) * gTint; vec2 cl = floor(pm / (tile / rooms)) + fid; float bh = h21(cl * 3.1 + 2.0), rh = tile.y / rooms.y, vy = fract(pm.y / rh); if(bh < 0.42){ float drop = 0.12 + 0.75 * h21(cl * 1.3 + 6.0); if(vy > 1.0 - drop){ float s = fract(pm.y / 0.055); vec3 b = vec3(0.5, 0.48, 0.43) * (0.72 + 0.35 * s) * gTint; inside = b * ((skyHor * 0.42 + sunCol * 0.06 * max(dot(N, sunDir), 0.0)) * amb + vec3(1.0, 0.7, 0.4) * lit * mix(0.28, 0.5, night)); } } }
  }
  float brk = 0.0, hot = 0.0;
#ifdef PIECES
  { float sc = 0.0; for(int i = 0; i < 8; i++){ if(i >= scarN) break; float d = distance(vO, scar[i].xyz) / scar[i].w; sc = max(sc, 1.3 - d); hot += scarH[i] * exp(-d * d * 1.6); }
    float sg = max(sc, vLoose * 0.42); if(sg > 0.0){ float nz = vns(vUv * tile * 1.3) * 0.6 + vns(vUv * tile * 5.0) * 0.4, so = smoothstep(0.35, 1.0, sc + 0.55 * (nz - 0.5)); alb *= mix(vec3(1.0), vec3(0.1, 0.09, 0.085), so * (1.0 - gl)); ro = mix(ro, 0.95, so * (1.0 - gl));
      if(gl > 0.3){ vec2 pg = fract(uv * rooms * vec2(2.0, 1.0)) - 0.5; float an = atan(pg.y, pg.x), rr = max(abs(pg.x), abs(pg.y)) * 2.0, hit = step(h21(floor(uv * rooms * vec2(2.0, 1.0)) + 31.0), smoothstep(-0.1, 0.5, sg)); brk = hit * step(rr, 0.45 + 0.5 * vns(vec2(an * 2.6 + 9.0, h21(floor(uv * rooms * vec2(2.0, 1.0)) + 7.0) * 40.0)) + 0.16 * abs(fract(an * 2.1 + h21(floor(uv * rooms * vec2(2.0, 1.0)))) - 0.5)) * gl; } } }
#endif
  float shR = 1.0, NoL = dot(Ns, sunDir), gN = dot(N, sunDir), sh = gN > 0.0 ? getShadowMask() : 0.0;
  if(selfShadow > 0.0 && sh > 0.0 && gN > 0.0 && fade > 0.0) shR = mix(1.0, reliefShade(uv, max(1.0 - dHit, hSharp) + 0.1 / max(relPx, 1.0) * 0.5, vec3(dot(sunDir, T), dot(sunDir, Bt), dot(sunDir, N)), rUV, relPx), fade * selfShadow);
  if(selfShadow > 0.0 && sh > 0.0 && gN > 0.0 && fin < 0.005 && 0.004 > pixM) shR *= mix(1.0, grainShadow(uv, hh, vec3(dot(sunDir, T), dot(sunDir, Bt), dot(sunDir, N)), rUV, 0.0045 / max(depthM, 1e-3)), 0.85 * selfShadow);
  sh *= shR * smoothstep(0.0, 0.06, gN); float w = wet * (0.55 + 0.45 * smoothstep(0.4, 0.7, mac)) * (0.5 + 0.5 * max(N.y, 0.0)); alb *= 1.0 - 0.38 * w * (1.0 - gl); ro = mix(ro, 0.12, w * 0.8); if(N.y > 0.7) Ns = normalize(mix(Ns, N, w * 0.75));
  vec3 F0 = mix(mix(vec3(0.04), alb, mt), vec3(max(0.045, refl)) * mix(vec3(1.0), gTint * 1.15, 0.55), gl), dif = alb * (1.0 - mt); if(gl > 0.0) dif *= 1.0 - max(clearG, gl * 0.35);
  vec3 H = normalize(V + sunDir); float NoV = max(dot(Ns, V), 1e-3), NoH = max(dot(Ns, H), 0.0), VoH = max(dot(V, H), 0.0), NL = max(NoL, 0.0), a = ro * ro, a2 = a * a, dd = NoH * NoH * (a2 - 1.0) + 1.0, k = a * 0.5;
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VoH, 5.0); vec3 sp = F * min(a2 / (3.1416 * dd * dd), 60.0) / (4.0 * (NoV * (1.0 - k) + k) * (NL * (1.0 - k) + k)) * NL * 1.0;
  vec3 col = (dif / 3.1416 * NL * 2.9 + sp) * sunCol * sh;
  float up = Ns.y * 0.5 + 0.5, vis = gather(vW, N, Ns, bnc, topS); vec3 skyA = mix(mix(skyHor, skyTop, 0.35), vec3(dot(mix(skyHor, skyTop, 0.35), vec3(0.3, 0.6, 0.1))), 0.3) * 1.05, gndA = skyLow * 1.3 + sunCol * max(sunDir.y, 0.0) * 0.07, irr; if(vLoose > 0.5) vis = -1.0;
  float contact = 1.0; if(vis < 0.0){ vis = up; irr = mix(gndA, skyA, up) * amb; contact = mix(mix(0.62, 1.0, smoothstep(0.0, 2.2, vW.y + 0.6 * N.y)), 1.0, max(N.y, 0.0)); } else irr = skyA * vis * amb + bnc * 1.45 + gndA * amb * 0.1;
  irr += fill * (0.35 + 0.65 * night); float open = clamp(vis / max(up, 0.12), 0.0, 1.0);
  vec3 Fe = F0 + (max(vec3(1.0 - ro), F0) - F0) * pow(1.0 - NoV, 5.0), R = reflect(-V, Ns), env = envSky(R, ro);
  float bent = clamp(1.0 + dot(R, N) * 2.0, 0.0, 1.0); if(gl > 0.0 && ro < 0.45) env = mix(env, nearRefl(vW, R, env, ro), gl); else env = mix(irr, env, mix(open, 1.0, 0.25)); Fe *= 1.0 - brk;
  col = col * (1.0 - brk * gl) + dif * irr * mix(ao, 1.0, 0.12 * open) * contact + env * Fe * mix(ao, 1.0, gl) * bent * mix(amb, 1.0, 0.5) * mix(1.0 - 0.75 * ro, 1.0, gl);
  col += inside * clearG * (1.0 - Fe) * M.r; col += alb * em * mix(clearG > 0.0 ? 0.0 : 0.55, 2.4, night) * (1.0 - clearG);
  col += (alb * 0.9 + 0.03) * vec3(1.0, 0.4, 0.1) * hot;
  float dist = length(cameraPosition - vW), fg = 1.0 - exp(-pow(dist * fogD, 1.6)); vec3 vd = -V; col = mix(col, skyBase(vec3(vd.x, max(vd.y, 0.0) * 0.4, vd.z)), fg);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;
const one = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
export const FLAT = { alb: one(150, 148, 144, 0), nrm: one(128, 128, 255, 255), mat: one(255, 200, 0, 0), dep: one(255, 255, 0, 0) }; FLAT.alb.colorSpace = THREE.SRGBColorSpace;
const FLAT_CUT = one(90, 90, 92, 255); FLAT_CUT.colorSpace = THREE.SRGBColorSpace;
export function surface(spec) {
  const u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, aMap: { value: spec.cut ? FLAT_CUT : FLAT.alb }, hMap: { value: FLAT.nrm }, mMap: { value: FLAT.mat }, dMap: { value: FLAT.dep }, dWin: { value: FLAT.dep }, gate: { value: new THREE.Vector4(1, 1, 1, 1) }, coneM: { value: 1 }, tile: { value: new THREE.Vector2(...spec.tile) }, rooms: { value: new THREE.Vector2(...(spec.rooms || [1, 1])) }, texN: { value: new THREE.Vector2(1, 1) }, depthM: { value: 0 }, reliefK: { value: 1 }, roughK: { value: 0 }, brightK: { value: 1 }, roomD: { value: spec.roomD || 5 }, refl: { value: spec.refl || .05 }, gTint: { value: new THREE.Color(...(spec.tint || [.85, .9, .9])) }, tint: { value: new THREE.Color(1, 1, 1) }, seed: { value: (spec.seed || 1) % 50 }, fill: { value: new THREE.Color(...(spec.fill || [0, 0, 0])) }, litK: { value: spec.litK || 1 }, aWin: { value: FLAT.alb }, hWin: { value: FLAT.nrm }, mWin: { value: FLAT.mat }, winR: { value: new THREE.Vector4(0, 0, 1, 1) }, winK: { value: 0 }, aWi2: { value: FLAT.alb }, hWi2: { value: FLAT.nrm }, mWi2: { value: FLAT.mat }, dWi2: { value: FLAT.dep }, winR2: { value: new THREE.Vector4(0, 0, 1, 1) }, winK2: { value: 0 }, gate2: { value: new THREE.Vector2(1, 1) }, winE: { value: new THREE.Vector2(.006, .006) } };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, lights: true, side: spec.cut || spec.two ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(spec.cut ? { CUT: '' } : {}), ...(spec.wire ? { WIRE: '' } : {}), ...(spec.stoch ? { STOCH: '' } : {}) } });
}
/* the same surface for a model cut into pieces: vertices look up where their piece has moved to */
export function pieceMaterial(m, tex) { return new THREE.ShaderMaterial({ uniforms: { ...m.uniforms, pieceTex: { value: tex } }, vertexShader: VS, fragmentShader: FS, lights: true, side: THREE.DoubleSide, defines: { ...m.defines, PIECES: '' } }); }
/* the same surface on geometry that already has its relief: rays start from the real depth of each point */
export function reliefMaterial(m) { return new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: VS, fragmentShader: FS, lights: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, defines: { ...m.defines, DISP: '' } }); }
export function bakeMaterial(m) { return new THREE.ShaderMaterial({ uniforms: { ...m.uniforms, bakeOut: { value: 0 } }, vertexShader: VS, fragmentShader: FS, lights: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, defines: { ...m.defines, BAKE: '' } }); }
export function pieceDepth(tex, map) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, ...(map ? { map, alphaTest: .5 } : {}) }); d.onBeforeCompile = (s) => { s.uniforms.pieceTex = { value: tex }; s.vertexShader = '#define PIECES\n' + PIECE_GLSL + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n loadPiece(); transformed = qrot(pq, transformed) + pt.xyz;'); }; d.customProgramCacheKey = () => 'bg-pieces' + !!map; return d; }
export function skyDome() {
  const m = new THREE.ShaderMaterial({ uniforms: { sunDir: U.sunDir, sunCol: U.sunCol, skyTop: U.skyTop, skyHor: U.skyHor, skyLow: U.skyLow, cloud: U.cloud, night: U.night, skyline: U.skyline }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD; ${SKY_GLSL} void main(){ gl_FragColor = vec4(skyFull(normalize(vD), 1.0), 1.0); }` });
  const d = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m); d.frustumCulled = false; d.renderOrder = -1; return d;
}
/* times of day: sun azimuth and height in degrees, colours are linear */
export const SKIES = {
  day: { name: 'Day', az: 38, el: 46, sun: [2.75, 2.5, 2.12], top: [.085, .23, .6], hor: [.46, .63, .84], low: [.18, .17, .15], cloud: .4, night: 0, amb: .82 },
  golden: { name: 'Low sun', az: 62, el: 14, sun: [2.9, 1.95, 1.12], top: [.1, .2, .47], hor: [.78, .6, .46], low: [.15, .13, .12], cloud: .5, night: .12, amb: .85 },
  overcast: { name: 'Overcast', az: 30, el: 52, sun: [.45, .47, .5], top: [.45, .49, .54], hor: [.68, .71, .74], low: [.2, .2, .2], cloud: .95, night: 0, amb: 1.2 },
  dusk: { name: 'Dusk', az: 80, el: 5, sun: [.75, .36, .26], top: [.045, .085, .22], hor: [.46, .29, .3], low: [.06, .058, .075], cloud: .4, night: .7, amb: 1.35 },
  night: { name: 'Night', az: -35, el: 42, sun: [.16, .2, .32], top: [.006, .011, .03], hor: [.035, .045, .085], low: [.014, .014, .02], cloud: .25, night: 1, amb: .8 },
};
