// Object shader: MeshStandardMaterial with one packed texture pair per surface (colour + height, normal + roughness + metalness),
// metre-based UVs, tints that leave bare wood, steel and rust alone, parallax occlusion for deep surfaces, and procedural
// insides (wood grain and rings, foam, stone, glass) on the faces a cut or a break exposes. Glass and liquids bend the picture
// behind them, mirrors show a true reflection, and everything polished reflects a probe of the room it stands in.
import * as THREE from 'three';
import { matOf, texKey } from '../core/materials.js';
import { WEAR_GLSL, wearOf } from '../core/wear.js';
import { MARKS_GLSL } from '../core/marks.js';
import { FAR_F } from './far.js';
import { LAMPS } from './quality.js';

export const shared = { uDebug: { value: 0 }, uTime: { value: 0 }, uAge: { value: 0 }, uGlow: { value: 1 }, uPom: { value: 14 }, uDepth: { value: 1 }, uSun: { value: new THREE.Vector3(.4, .8, .4) }, uKey: { value: new THREE.Vector4() },
  // uPass 1 = a helper picture (what lies behind glass, a mirror's view, the room probe): glass is drawn simply there
  uPass: { value: 0 }, tScene: { value: null }, uVP: { value: new THREE.Matrix4() }, uSceneN: { value: 1024 }, uFar: { value: .5 },
  uProbe: { value: null }, uProbeK: { value: 0 }, uProbeP: { value: new THREE.Vector3() }, uBoxA: { value: new THREE.Vector3(-3, 0, -3) }, uBoxB: { value: new THREE.Vector3(3, 3, 3) },
  // baked light: a grid of irradiance (one 3D texture per colour: mean and direction), its corner and one over its size
  tV0: { value: null }, tV1: { value: null }, tV2: { value: null }, uVolK: { value: 0 }, uVolG: { value: 1 }, uLmK: { value: 0 }, uVolO: { value: new THREE.Vector3() }, uVolS: { value: new THREE.Vector3(1, 1, 1) }, uVolB: { value: .1 },
  // the last finished picture, colour with depth in its alpha, for live reflections
  tLast: { value: null }, uLastVP: { value: new THREE.Matrix4() }, uLastS: { value: new THREE.Vector2(1, 1) }, uSsr: { value: 0 }, uSsrN: { value: 20 }, uSsrL: { value: 4 }, uFrame: { value: 0 },
  // material pages: one row of settings per material, and texture arrays with a layer per texture set
  tMat: { value: null }, tPA: { value: null }, tPB: { value: null }, tPR: { value: null }, uPagePk: { value: 0 },
  uMic: { value: 1 }, tFld: { value: null }, uFldN: { value: 1 }, uFldD: { value: 8 }, tPose: { value: null },
  // lamp shadows: six small depth pictures for every lamp, all in one sheet. Lamp: where it is and its near edge; tile: corner, face size in texels, softness
  tLamp: { value: (() => { const t = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; return t; })() }, uLampP: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uLampT: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uAtl: { value: new THREE.Vector2(1, 1) },
  // what glass and water do to the sunlight that passes through them, seen from the sun
  tCau: { value: null }, uCau: { value: 0 }, uCauM: { value: new THREE.Matrix4() } };
/* which two channels a packed pair of numbers sits in: the first two in BC5, the first and last in ASTC */
export const packing = { fmt: null, sw: 'rg' };
const HEAD_F = `
#define PKX(b) (b).PKSW
varying vec3 vTan; varying float vInner; varying vec2 vU; varying vec3 vCol; varying vec3 vRest; varying vec3 vWP;
#ifdef MANY
flat varying float vMid; uniform float uAge; uniform highp sampler2D tMat; uniform highp sampler2DArray tPA, tPB, tPR; uniform float uPagePk;
vec2 uTile; vec3 uTint, uIn, uWearC; vec4 uWearP; float uRelief, uTintK, uSheen, uGlowM, uKind, uMirror, uTexN, uScat, uLiq, uIor, uPara, uLay, uFlag; vec4 uCoat;
void loadM(){ int r = int(vMid + .5); vec4 a = texelFetch(tMat, ivec2(0, r), 0), b = texelFetch(tMat, ivec2(1, r), 0), c = texelFetch(tMat, ivec2(2, r), 0), d = texelFetch(tMat, ivec2(4, r), 0), e = texelFetch(tMat, ivec2(5, r), 0), f = texelFetch(tMat, ivec2(6, r), 0); uWearP = uAge > 0. ? texelFetch(tMat, ivec2(3, r), 0) : vec4(0.); uTile = a.xy; uRelief = a.z; uPara = a.w; uTint = b.rgb; uTintK = b.a; uIn = c.rgb; uSheen = c.a; uWearC = d.rgb; uGlowM = d.a; uKind = e.x; uMirror = e.y; uScat = e.z; uLiq = e.w; uIor = f.x; uTexN = f.y; uLay = f.z; uFlag = f.w; uCoat = texelFetch(tMat, ivec2(7, r), 0); }
void loadZ(){ uTile = vec2(1.); uTint = uIn = uWearC = vec3(0.); uWearP = vec4(0.); uRelief = uTintK = uSheen = uGlowM = uKind = uMirror = uScat = uLiq = uPara = uFlag = 0.; uTexN = 1.; uLay = -1.; uIor = 1.5; uCoat = vec4(0.); }
vec3 pgU(vec2 u){ float k = mod(uFlag, 4.), e = .5 / max(uTexN, 1.); if(k > 0.) u.y = clamp(u.y, e, 1. - e); if(k > 1.) u.x = clamp(u.x, e, 1. - e); return vec3(u, uLay); }
vec4 AG(vec2 u, vec2 x, vec2 y){ return uLay < 0. ? vec4(1.) : textureGrad(tPA, pgU(u), x, y); }
vec4 AL(vec2 u, float l){ return uLay < 0. ? vec4(1.) : textureLod(tPA, pgU(u), l); }
vec4 BG(vec2 u, vec2 x, vec2 y){ if(uLay < 0.) return vec4(.5, .5, .627, 0.); vec4 b = textureGrad(tPB, pgU(u), x, y); return uPagePk > .5 ? vec4(PKX(b), PKX(textureGrad(tPR, pgU(u), x, y))) : b; }
#else
uniform sampler2D tA, tB, tR; uniform vec2 uTile; uniform vec3 uTint, uIn; uniform float uRelief, uTintK, uSheen, uGlowM, uKind, uMirror, uTexN, uScat, uLiq, uIor, uPara, uPk, uFlag; uniform vec4 uCoat;
vec4 AG(vec2 u, vec2 x, vec2 y){ return textureGrad(tA, u, x, y); }
vec4 AL(vec2 u, float l){ return textureLod(tA, u, l); }
vec4 BG(vec2 u, vec2 x, vec2 y){ vec4 b = textureGrad(tB, u, x, y); return uPk > .5 ? vec4(PKX(b), PKX(textureGrad(tR, u, x, y))) : b; }
uniform float uAge;
#endif
uniform float uGlow, uPom, uTime, uDepth, uPass; uniform vec3 uSun; uniform vec4 uKey; uniform highp float uFrame; float pSh = 1., pAo = 1.; vec4 gCoat = vec4(0.); vec3 gT, gB, coatD = vec3(0.), sheenD = vec3(0.); float gLit = 0.;
float ign(float n){ return fract(52.9829189 * fract(dot(gl_FragCoord.xy + n * 5.588238, vec2(.06711056, .00583715)))); }
#ifdef FADE
flat varying float vFd; void fading(){ if(vFd != 0. && (vFd > 0. ? ign(0.) >= vFd : ign(0.) < -vFd)) discard; }
#endif
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
${WEAR_GLSL}
vec4 sB; vec3 sheenC, gFace; float isIn, gAni = 0.; vec2 micN;
uniform float uMic; float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
// fine structure for close-ups, in metres, below what the texture holds. fp = size of a pixel; anything finer than that fades out
float oct(vec2 p, vec2 f, float fp){ float k = 1. - smoothstep(.22, .6, fp * max(f.x, f.y)); return k > 0. ? (n2(p * f) - .5) * k : 0.; }
float micro(vec2 u, float fp){
  if(uKind < .5) return oct(u, vec2(2600., 60.), fp) * .7 + oct(u, vec2(7000., 210.), fp) * .5 + oct(u + 3.1, vec2(900., 24.), fp) * .5;
  if(uKind < 1.5) return oct(u, vec2(9000., 160.), fp) * .5 + oct(u.yx + 1.7, vec2(5200., 90.), fp) * .22 + oct(u, vec2(1500., 1500.), fp) * .2;
  if(uKind < 2.5) return oct(u, vec2(420., 420.), fp) * .5 + oct(u + 5.3, vec2(1700., 1700.), fp) * .35;
  if(uKind < 3.5) return 0.;
  if(uKind < 4.5) return oct(u, vec2(1100., 1100.), fp) * .8 + oct(u + 2.2, vec2(3600., 3600.), fp) * .7 + oct(u, vec2(9000., 9000.), fp) * .4;
  return oct(u, vec2(1600., 1600.), fp) * .5 + oct(u.yx, vec2(6200., 900.), fp) * .5 + oct(u, vec2(7400., 1100.), fp) * .5;
}
${MARKS_GLSL}
mat3 frameOf(vec3 N, vec3 p, vec2 uv){ vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float m = max(dot(T, T), dot(B, B)); float k = m == 0. ? 0. : inversesqrt(m); return mat3(T * k, B * k, N); }
`;
const MAP_F = `
{
  #ifdef FADE
  fading();
  #endif
  #ifdef MANY
  loadM();
  #endif
  vec3 gN = normalize(vNormal); if(!gl_FrontFacing) gN = -gN; gFace = gN;
  vec2 uv = vU / uTile, dx = dFdx(uv), dy = dFdy(uv); isIn = step(.3, vInner); vec4 A;
  #ifdef RELIEF
  if(uPom > 0. && uPara > 0. && isIn < .5){ // march the height field; depth is in metres, like the uvs
    vec3 V = normalize(vViewPosition) * frameOf(gN, -vViewPosition, vU); float px = max(length(dx), length(dy)) * uTexN, fp = max(length(dFdx(vU)), length(dFdy(vU))), deep = uPara * uDepth;
    // worth doing only while the depth covers a pixel or more, so far surfaces cost nothing
    float fade = smoothstep(7., 2., px) * smoothstep(.05, .28, V.z) * smoothstep(.6, 1.8, deep / fp);
    if(fade > .01){
      float hq = max(1., 1.8 / max(px, 1e-3)); vec2 hx = dx * hq, hy = dy * hq; // a magnified height map is read slightly blurred, so edges are not cut like a saw
      float n = ceil(clamp(deep * fade / fp * length(V.xy) / max(V.z, .18) * .8, 8., uPom * mix(3., 1.4, V.z))); vec2 st = -V.xy / max(V.z, .18) * deep * fade / uTile / n; float ld = 1. / n, d = 0., pd = 0., h = 1. - AG(uv, hx, hy).a, ph = h;
      for(int i = 0; i < 64; i++){ if(d >= h || float(i) >= n) break; pd = d; ph = h; uv += st; d += ld; h = 1. - AG(uv, hx, hy).a; }
      float a = d - h, b = ph - pd, k = a + b > 1e-5 ? a / (a + b) : 0.; uv -= st * k;
      float mid = 1. - AG(uv, hx, hy).a, dd = d - ld * k; uv += st * clamp((mid - dd) / ld, -.5, .5) * .6; // one more step towards the crossing
      // march again towards the main light, so raised parts shade the hollows
      vec3 L = (viewMatrix * vec4(uKey.w > .5 ? normalize(uKey.xyz - vWP) : uSun, 0.)).xyz * frameOf(gN, -vViewPosition, vU); float h0 = AG(uv, hx, hy).a; if(L.z > .02){ float o = 0.; vec2 sl = L.xy / max(L.z, .22) * deep / uTile * (1. - h0) / 9.; for(int i = 1; i < 9; i++){ float f = float(i) / 9., hh = AG(uv + sl * float(i), hx, hy).a; o = max(o, (hh - mix(h0, 1., f)) * (1.2 - f)); } pSh = 1. - clamp(o * 7., 0., .82) * fade; } else pSh = 1. - .5 * fade;
      float l0 = max(0., log2(max(px, 1e-3))); pAo = 1. - clamp((AL(uv, l0 + 2.5).a + AL(uv, l0 + 4.5).a) * .5 - h0, 0., .5) * 1.3 * fade; // hollows see less of the room
    }
  }
  #endif
  A = AG(uv, dx, dy); sB = BG(uv, dx, dy);
  #ifdef CUT
  if(A.a < .42) discard;
  #endif
 
  vec3 tone = max(vCol, 0.);   // at the rim of a triangle the colour between its corners can fall just under nought
  float mx = max(A.r, max(A.g, A.b)), mn = min(A.r, min(A.g, A.b)), own = smoothstep(.12, .4, (mx - mn) / max(mx, .02)) * uTintK;   // saturated texels keep their own colour
  vec3 col = A.rgb * mix(uTint * tone, vec3(1.), own); if(uTintK < .5) col = A.rgb * uTint * tone;
  micN = vec2(0.); if(uMic > 0. && isIn < .5 && uGlowM <= 0.){ // the texture has run out of texels: carry on with fine grain, scratches, threads
    vec2 mu = uv * uTile, mx2 = dFdx(vU), my2 = dFdy(vU); float fp = max(length(mx2), length(my2)), mg = uMic * smoothstep(1.1, .35, max(length(dx), length(dy)) * uTexN);
    if(mg > .01){ float e = max(fp * .8, 3e-5), m0 = micro(mu, fp), a = uKind < .5 ? .26 : uKind < 1.5 ? .1 : uKind < 2.5 ? .035 : uKind < 4.5 ? .3 : .24; micN = -vec2(micro(mu + vec2(e, 0.), fp) - m0, micro(mu + vec2(0., e), fp) - m0) * mg * (uKind < .5 ? .3 : uKind < 1.5 ? .11 : uKind < 2.5 ? .05 : uKind < 4.5 ? .42 : .5); col *= 1. + m0 * a * mg * 2.; sB.b = clamp(sB.b + m0 * mg * (uKind < 1.5 ? .3 : .18) * step(.06, sB.b), 0., 1.); }
  }
  if(uAge > 0. && isIn < .5){ vec2 w; // edges lose their finish, creases and the foot gather dirt
    if(vFw.w > 1.5) w = wearAt(A.a, uAge); else { float g = n3(vRest * 9.) * .6 + n3(vRest * 31.) * .4, cav = (1. - A.a) * .5; w = vec2(0., smoothstep(.95 - uAge * .6, 1.15 - uAge * .35, g + cav + .25 * smoothstep(.25, .0, vRest.y))); }
    float e = w.x * uWearP.x, d = w.y; col = mix(col, uWearP.w > 0. ? min(vec3(1.), col * uWearP.w + .02) : uWearC, e); sB.b = mix(sB.b, uWearP.y, e); sB.a = mix(sB.a, uWearP.z, e);
    col = mix(col, col * vec3(.4, .35, .28) + vec3(.012, .01, .007), d * .85); sB.b = mix(sB.b, .93, d * .8); sB.a *= 1. - d * .7; gCoat = uCoat * vec4((1. - e) * (1. - d), 1., (1. - .7 * d), 1.); } else gCoat = uCoat;
  mHaze = 0.; if(isIn < .5 && vMk.x + vMk.y + vMk.z + fract(vMk.w) > .001 && uGlowM <= 0.) marks(col, sB.b, sB.a, inverseTransformDirection(gN, viewMatrix).y, uv * uTile, max(length(dFdx(vU)), length(dFdy(vU))));
  if(isIn > .5){ // a face opened by a cut or a break
    vec3 p = vRest; float rough = .9, met = 0.; col = uIn;
    if(uKind < .5){ if(vInner > .85){ float r = length(vU), w = r * 260. + 5. * n3(vec3(vU * 14., 1.)); float ring = .5 + .5 * sin(w); col *= .74 + .3 * ring; col *= .93 + .14 * n3(vec3(vU * 900., 2.)); } else { vec2 q = vec2(vU.x * 420., vU.y * 9.); col *= .74 + .32 * n3(vec3(q, 3.)) + .14 * n3(vec3(q * vec2(.18, .6), 5.)); } }
    else if(uKind < 1.5){ met = 1.; rough = .38 + .2 * n3(p * vec3(700., 60., 700.)); }
    else if(uKind < 2.5){ col *= .9 + .12 * n3(p * 300.); rough = .8; }
    else if(uKind < 3.5){ rough = .12; }
    else if(uKind < 4.5){ float a = n3(p * 40.), b = n3(p * 170.); col *= .66 + .4 * a + .24 * b; }
    else { float a = n3(p * 420.), b = n3(p * 120.); col *= .72 + .26 * a + .16 * b; }
    sB = vec4(.5, .5, rough, met);
  }
  diffuseColor.rgb *= col; sheenC = (col + .45 * sqrt(col)) * uSheen * (1. - isIn); if(isIn > .5) gCoat = vec4(0., 1., 0., gCoat.w); gCoat.xz *= 1. - mHaze;
}`;
const PROBE = `
uniform highp sampler3D tV0, tV1, tV2; uniform float uVolK, uVolG, uVolB; uniform vec3 uVolO, uVolS;
// light that has bounced round the room, calculated once for the scene and stored in a grid
vec3 volume(vec3 p, vec3 n){ vec3 u = (p + n * uVolB - uVolO) * uVolS; vec4 q = vec4(1., n), a = texture(tV0, u), b = texture(tV1, u), c = texture(tV2, u); vec3 m = vec3(a.x, b.x, c.x); return max(vec3(dot(a, q), dot(b, q), dot(c, q)), m * .12) * uVolG; }
#ifdef LM
uniform sampler2D tLM; uniform vec4 uLMu, uLMv; uniform vec3 uLMn; uniform float uLmK;
#endif
uniform sampler2D uProbe; uniform float uProbeK; uniform vec3 uProbeP, uBoxA, uBoxB;
uniform sampler2D tLast; uniform mat4 uLastVP; uniform vec2 uLastS; uniform float uSsr, uSsrN, uSsrL;
// what is really there along a reflected ray, if the last picture shows it: colour, and how sure we are
vec4 live(vec3 o, vec3 d, float ro){
  vec4 a = uLastVP * vec4(o, 1.), q = uLastVP * vec4(d, 0.); float len = uSsrL; if(a.w < .02) return vec4(0.); if(a.w + q.w * len < .03) len = (.03 - a.w) / q.w; vec4 b = a + q * len; vec2 u = a.xy / a.w * .5 + .5, v = b.xy / b.w * .5 + .5, e = v - u; float ia = 1. / a.w, ib = 1. / b.w, m = 1.;
  if(e.x > 0.) m = min(m, (1. - u.x) / e.x); else if(e.x < 0.) m = min(m, -u.x / e.x); if(e.y > 0.) m = min(m, (1. - u.y) / e.y); else if(e.y < 0.) m = min(m, -u.y / e.y); m = clamp(m, 0., 1.); float px = length(e * uLastS) * m; if(px < 1.5) return vec4(0.);
  float n = min(uSsrN, ceil(px / 1.5)), j = ign(uFrame), pt = 0., pw = a.w, hit = -1.;
  for(int i = 0; i < 40; i++){ float f = (float(i) + .25 + .75 * j) / n; if(f >= 1.) break; float t = m * f * mix(f, 1., .35), w = 1. / mix(ia, ib, t), z = texelFetch(tLast, ivec2((u + e * t) * uLastS), 0).a; if(w > z * 1.002 + .001 && min(pw, w) < z + max(.05, z * .04) + abs(w - pw)){ hit = t; break; } pt = t; pw = w; }
  if(hit < 0.) return vec4(0.); for(int i = 0; i < 5; i++){ float t = (pt + hit) * .5, w = 1. / mix(ia, ib, t), z = texelFetch(tLast, ivec2((u + e * t) * uLastS), 0).a; if(w > z * 1.001) hit = t; else pt = t; }
  vec2 h = u + e * hit; float w = 1. / mix(ia, ib, hit), z = texelFetch(tLast, ivec2(h * uLastS), 0).a, dist = abs(w - a.w) + length((h - u) * w); if(abs(w - z) > max(.04, z * .03)) return vec4(0.);
  vec2 g = min(h, 1. - h); float k = smoothstep(0., .07, min(g.x, g.y)) * (1. - smoothstep(.26, .42, ro)) * (1. - smoothstep(.75, 1., hit / m) * step(.999, m)); return vec4(min(textureLod(tLast, h, clamp(log2(1. + ro * dist / max(w, .05) * uLastS.y * .9), 0., 6.)).rgb, vec3(9.)), k);
}
#ifdef USE_ENVMAP
// light arriving along a world direction: the studio surroundings, or the room captured round the object, corrected for where we stand
vec3 around(vec3 d, float ro){ vec3 e = textureCubeUV(envMap, d, ro).rgb * envMapIntensity; if(uProbeK <= 0.) return e; vec3 q = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, abs(d.z) < 1e-4 ? 1e-4 : d.z), p = clamp(vWP, uBoxA + .001, uBoxB - .001), m = max((uBoxB - p) / q, (uBoxA - p) / q); float t = min(min(m.x, m.y), m.z); return mix(e, textureCubeUV(uProbe, normalize(p + q * t - uProbeP), ro).rgb, uProbeK); }
vec3 getIBLIrradiance(const in vec3 normal){ vec3 wn = inverseTransformDirection(normal, viewMatrix), e = uVolK < 1. ? PI * textureCubeUV(envMap, wn, 1.).rgb * envMapIntensity : vec3(0.); if(uVolK <= 0.) return e; vec3 v = volume(vWP, wn);
  #ifdef LM
  if(uLmK > 0.){ vec4 q = vec4(vWP, 1.); vec3 l = textureLod(tLM, vec2(dot(q, uLMu), dot(q, uLMv)), 0.).rgb * uVolG, g = volume(vWP, uLMn); v = mix(v, l * clamp(v / max(g, 1e-3), .6, 1.6), uLmK); }
  #endif
  return mix(e, v, uVolK); }
vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness){
  if(gAni > 0.){ // brushed metal smears what it reflects across the grain: a normal bent along it, and three looks side by side
    vec3 b = normalize(cross(cross(gB, viewDir), gB)), n = normalize(mix(b, normal, pow(1. - gAni * (1. - roughness), 4.))), sum = vec3(0.); float w = gAni * (.1 + roughness * .55) * (.75 + .5 * ign(uFrame)); for(int i = -1; i < 2; i++){ vec3 m = normalize(n + gT * w * float(i)); sum += around(inverseTransformDirection(reflect(-viewDir, m), viewMatrix), max(roughness * .8, .12)) * (i == 0 ? .4 : .3); } return sum; }
  vec3 r = reflect(-viewDir, normal); r = normalize(mix(r, normal, roughness * roughness)); vec3 w = inverseTransformDirection(r, viewMatrix), e = around(w, roughness); if(uSsr > 0. && uPass < .5 && roughness < .42){ vec3 g = inverseTransformDirection(gFace, viewMatrix); vec4 l = live(vWP + g * .004, w, roughness); e = mix(e, l.rgb, l.a * uSsr); } return e; }
#else
vec3 around(vec3 d, float ro){ return vec3(.5); }
vec3 getIBLIrradiance(const in vec3 n){ return vec3(0.); }
vec3 getIBLRadiance(const in vec3 v, const in vec3 n, const in float r){ return vec3(0.); }
#endif
#ifdef SEE
uniform sampler2D tScene; uniform mat4 uVP; uniform float uSceneN, uFar;
vec3 behind(vec3 p, vec3 d, float ro){ vec4 q = uVP * vec4(p, 1.); vec2 u = q.xy / max(q.w, 1e-3) * .5 + .5; vec2 e = min(u, 1. - u); float in01 = q.w < .001 ? 0. : smoothstep(-.02, .05, min(e.x, e.y)); float l = ro * 1.15 * log2(uSceneN) * .82; vec2 k = vec2(pow(2., l) * .35 / uSceneN); vec3 c = textureLod(tScene, clamp(u, .002, .998), l).rgb; if(ro > .12) c = (c + textureLod(tScene, clamp(u + k, .002, .998), l).rgb + textureLod(tScene, clamp(u - k, .002, .998), l).rgb + textureLod(tScene, clamp(u + vec2(k.x, -k.y), .002, .998), l).rgb + textureLod(tScene, clamp(u + vec2(-k.x, k.y), .002, .998), l).rgb) * .2; return in01 > .99 ? c : mix(around(d, max(ro, .05)), c, in01); }
#endif
#ifdef MIR
uniform sampler2D tMir; uniform mat4 uMirM; uniform vec3 uMirN; uniform float uMirOn, uMirF;
#endif
`;
/* what is added to the engine's own light sums: gloss over paint, highlights stretched by brushing, the soft rim of cloth, and light that passes through thin or waxy things */
const cut1 = (a, b, c) => { if (!a.includes(b)) throw new Error('shader part not found: ' + b.slice(0, 50)); return a.replace(b, () => c); };
const PHYS = (() => {
  let c = THREE.ShaderChunk.lights_physical_pars_fragment;
  c = cut1(c, 'vec3 BRDF_GGX( const in vec3 lightDir', `
float dCloth(float r, float nh){ float i = 1. / (r * r), s = max(1. - nh * nh, .0078125); return (2. + i) * pow(s, i * .5) / 6.2831853; }
float vAni(float at, float ab, float tv, float bv, float tl, float bl, float nv, float nl){ return min(1., .5 / max(1e-5, nl * length(vec3(at * tv, ab * bv, nv)) + nv * length(vec3(at * tl, ab * bl, nl)))); }
float dAni(float at, float ab, float nh, float th, float bh){ float a2 = at * ab; highp vec3 v = vec3(ab * th, at * bh, a2 * nh); float w = a2 / max(1e-9, dot(v, v)); return RECIPROCAL_PI * a2 * w * w; }
vec3 BRDF_GGX( const in vec3 lightDir`);
  c = c.replace(/float V = V_GGX_SmithCorrelated\( alpha, dotNL, dotNV \);\s*float D = D_GGX\( alpha, dotNH \);\s*#endif\s*return F/, () => `float V, D; if(gAni > 0.){ float at = min(1., alpha * (1. + 5. * gAni)), ab = alpha * (1. - .55 * gAni); V = vAni(at, ab, dot(gT, viewDir), dot(gB, viewDir), dot(gT, lightDir), dot(gB, lightDir), dotNV, dotNL); D = dAni(at, ab, dotNH, dot(gT, halfDir), dot(gB, halfDir)); } else { V = V_GGX_SmithCorrelated(alpha, dotNL, dotNV); D = D_GGX(alpha, dotNH); }
	#endif
	return F`); if (!c.includes('dAni(at')) throw new Error('shader part not found: highlights');
  return cut1(c, 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	if(gCoat.x > 0.){ float nl = saturate(dot(gFace, directLight.direction)); if(nl > 0.){ vec3 h = normalize(directLight.direction + geometryViewDir); float a = max(gCoat.y, .13); a *= a; coatD += nl * directLight.color * F_Schlick(vec3(.04), 1., saturate(dot(geometryViewDir, h))) * V_GGX_SmithCorrelated(a, nl, saturate(dot(gFace, geometryViewDir))) * D_GGX(a, saturate(dot(gFace, h))); } }
	if(uSheen > 0. && dotNL > 0.){ vec3 h = normalize(directLight.direction + geometryViewDir); float nv = saturate(dot(geometryNormal, geometryViewDir)); sheenD += irradiance * sheenC * dCloth(uSheen > .7 ? .42 : .6, saturate(dot(geometryNormal, h))) * saturate(.25 / max(1e-4, dotNL + nv - dotNL * nv)); }
	if(gCoat.w > 0. && uGlowM <= 0.){ float nl = dot(geometryNormal, directLight.direction), w = saturate((nl + .55) / 1.55); reflectedLight.directDiffuse += directLight.color / (1. + .16 * max(directLight.color.r, max(directLight.color.g, directLight.color.b))) * gCoat.w * max(0., w * w * 1.1 + .85 * saturate(-nl) - max(nl, 0.)) * BRDF_Lambert(pow(max(material.diffuseColor, 1e-5), vec3(.72, .75, .85))); }`);
})();
/* every lamp has a shadow of its own, looked up in the shared sheet; one that is too far off to matter is passed over */
const SHADE = `
#include <shadowmap_pars_fragment>
uniform highp sampler2DShadow tLamp; uniform vec4 uLampP[${LAMPS}], uLampT[${LAMPS}]; uniform vec2 uAtl; uniform sampler2D tCau; uniform float uCau; uniform mat4 uCauM;
float lampSh(vec4 P, vec4 T, vec3 p, vec3 n, bool weak){
  if(T.z <= 0.) return 1.; vec3 d = p - P.xyz, a = abs(d); float z = max(a.x, max(a.y, a.z)); if(z < P.w) return 1.; d += n * z * 2.2 / T.z; a = abs(d); z = max(a.x, max(a.y, a.z)); vec2 q, f;
  if(a.x >= a.y && a.x >= a.z){ f = vec2(d.x > 0. ? 0. : 1., 0.); q = vec2(d.x > 0. ? d.z : -d.z, d.y); } else if(a.y >= a.z){ f = d.y > 0. ? vec2(2., 0.) : vec2(0., 1.); q = vec2(d.y > 0. ? d.x : -d.x, d.z); } else { f = vec2(d.z > 0. ? 1. : 2., 1.); q = vec2(d.z > 0. ? -d.x : d.x, d.y); }
  float zb = z - .004 - z * (.006 + z * .0005), ref = 14. * (1. - P.w / max(zb, P.w)) / (14. - P.w), r = clamp(T.w / z, 2.4 / T.z, (uFrame > .5 ? 18. : 5.) / T.z), an = uFrame > .5 ? ign(uFrame) * 6.2831853 : .6, s = 0., m = 1. - 6. / T.z; q /= z;
  if(weak && uFrame < .5) return texture(tLamp, vec3((T.xy + (f + clamp(q, -1. - 4. / T.z, 1. + 4. / T.z) * m * .5 + .5) * T.z) * uAtl, ref));
  for(int i = 0; i < 4; i++){ float g = (float(i) + .5) * .25, k = an + float(i) * 2.3999632; vec2 u = clamp(q + vec2(cos(k), sin(k)) * sqrt(g) * r, -1. - 4. / T.z, 1. + 4. / T.z) * m * .5 + .5; s += texture(tLamp, vec3((T.xy + (f + u) * T.z) * uAtl, ref)); }
  return s * .25;
}
// sunlight that came through glass or water: less of it straight behind, more where it is gathered
vec3 through(vec3 w){
  #ifdef SEE
  return vec3(1.);
  #endif
  if(uCau < .5) return vec3(1.); vec3 q = (uCauM * vec4(w, 1.)).xyz; vec2 e = abs(q.xy - .5); if(max(e.x, e.y) > .498) return vec3(1.); vec4 t = textureLod(tCau, q.xy, 0.); if(t.a > .5 || q.z < t.a * 2. + .004) return vec3(1.); vec3 k = max(1. + t.rgb, 0.); return k / (1. + max(0., max(k.r, max(k.g, k.b)) - 1.) * .3); }
`;
const LIGHTS = (() => {
  let c = THREE.ShaderChunk.lights_fragment_begin, a = c.indexOf('pointLight = pointLights[ i ];'), b = c.indexOf('#pragma unroll_loop_end', a); if (a < 0 || b < 0) throw new Error('shader part not found: lamps');
  c = c.slice(0, a) + `pointLight = pointLights[ i ]; if(pointLight.color.r + pointLight.color.g + pointLight.color.b > 0.){
			getPointLightInfo( pointLight, geometryPosition, directLight ); vec4 lp = uLampP[ i ]; vec3 lv = lp.xyz - vWP; float ld = dot(lv, lv); if(uGlowM > 0. && gCoat.w > 0.) gLit = max(gLit, 1. / (1. + ld * 40.));
			if(max(directLight.color.r, max(directLight.color.g, directLight.color.b)) > .006){ float nl = dot(geometryNormal, directLight.direction), str = max(directLight.color.r, max(directLight.color.g, directLight.color.b)) * nl; if(nl > 0. || gCoat.w > 0.) directLight.color *= mix(1., lampSh(lp, uLampT[ i ], vWP, gWorld, str < .12), smoothstep(0., .02, ld * (gCoat.w > 0. ? .4 : 100.)));
			if(nl > 0. || gCoat.w > 0. || gCoat.x > 0.) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
		}
	}
	` + c.slice(b);
  return 'vec3 gWorld = inverseTransformDirection(gFace, viewMatrix);\n' + cut1(c, 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;', 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] - vec4( 0., 0., gCoat.w > 0. && dot( geometryNormal, directLight.direction ) < 0. ? .004 : 0., 0. ) ) : 1.0;   // a leaf lit from behind must not be darkened by itself\n\t\tdirectLight.color *= through(vWP);');
})();
/* the layers on top, once the light below them is known */
const LAYERS = `
#ifndef SEE
if(uPass < 1.5 && isIn < .5){
  if(uSheen > 0.){ float k = max(sheenC.r, max(sheenC.g, sheenC.b)); outgoingLight = outgoingLight * (1. - .157 * k) + sheenD * pSh + iblIrradiance * sheenC * IBLSheenBRDF(geometryNormal, geometryViewDir, uSheen > .7 ? .42 : .6) * pAo; }
  if(gCoat.x > .01){ float nv = saturate(dot(gFace, geometryViewDir)), F = gCoat.x * (.04 + .96 * pow(1. - nv, 5.)); gAni = 0.; outgoingLight = outgoingLight * (1. - F) + gCoat.x * coatD * pSh + F * getIBLRadiance(geometryViewDir, gFace, gCoat.y) * pAo; }
}
#endif`;
// Glass: thickness comes with the mesh (negative "inner"): 0..10 a flat pane, 10..20 a solid lump, 20.. the wall of a vessel
const GLASS = `
if(uPass < .5){
  vec3 I = normalize(vWP - cameraPosition), N = normalize(inverseTransformDirection(normal, viewMatrix)); float q = vInner < 0. ? -vInner : .006, kind = floor(q / 10.), t = max(.0006, q - kind * 10.), ro = isIn > .5 ? .22 : roughnessFactor; if(ro < .07) ro = 0.; float nv = clamp(-dot(I, N), 0., 1.), F = .04 + .96 * pow(1. - nv, 5.); vec3 tr = vec3(0.);
  if(kind > .5 && kind < 1.5){ // a lump works as a lens: bend going in, cross it, bend coming out; the colours part slightly
    for(int i = 0; i < 3; i++){ float ior = uIor + (float(i) - 1.) * .014; vec3 r = refract(I, N, 1. / ior), n2 = normalize(N - 2. * dot(N, r) * r), p = vWP + r * t * 1.5 * abs(dot(N, r)), d = refract(r, -n2, ior); if(dot(d, d) < .1) d = reflect(r, -n2); vec3 c = behind(p + d * uFar, d, ro); tr[i] = c[i]; }
  } else { vec3 r = refract(I, N, 1. / uIor); float e = kind > 1.5 ? smoothstep(.35, 1., 1. - nv) : 0.; tr = behind(vWP + r * t + (mix(I, r, e) - I) * uFar * .55, I, ro); }
  vec3 tc = max(diffuseColor.rgb, vec3(.004)), T = pow(tc, vec3(uLiq > .5 ? clamp(t / .055, .45, 1.5) : clamp(t / .007, .55, 2.4))); vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, sp = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  outgoingLight = mix(tr * T, lit * mix(vec3(1.), vec3(.6) / max(diffuseColor.rgb, .2), mHaze * step(uScat, .01)), max(uScat, mHaze)) * (1. - F) + sp + totalEmissiveRadiance; diffuseColor.a = 1.;
} else { // the simple version, for helper pictures: it dims by its own tint and adds only its highlights
  float q = vInner < 0. ? -vInner : .006, t = max(.0006, q - floor(q / 10.) * 10.), nv = abs(dot(normalize(vViewPosition), normal)), F = .04 + .96 * pow(1. - nv, 5.); vec3 tc = max(diffuseColor.rgb, vec3(.004)), T = pow(tc, vec3(uLiq > .5 ? clamp(t / .055, .45, 1.5) : clamp(t / .007, .55, 2.4))), sp = reflectedLight.directSpecular + reflectedLight.indirectSpecular, lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float A = clamp(max(1. - dot(T, vec3(.3, .5, .2)) * (1. - F * .5), max(uScat, isIn * .5)), .012, 1.);
  outgoingLight = T * .7 * (1. - uScat) + lit * uScat + (sp * .8 + totalEmissiveRadiance) / A * min(1., A * 6. + .3); diffuseColor.a = A;
}
#include <opaque_fragment>`;
const MIRROR = LAYERS + `
#ifdef MIR
if(uMirOn > .5 && uPass < .5){ vec3 N = normalize(inverseTransformDirection(normal, viewMatrix)); float a = dot(N, uMirN); if(a > .9){ vec4 q = uMirM * vec4(vWP + (N - uMirN) * .6, 1.); float nv = abs(dot(normalize(vViewPosition), normal)), F = uMirF + (1. - uMirF) * pow(1. - nv, 5.) * (1. - roughnessFactor); vec3 r = textureLod(tMir, q.xy / q.w, uMirF > .5 ? 0. : roughnessFactor * 7.).rgb; if(uMirF > .5) outgoingLight = r * vec3(.93, .955, .95) * F; else outgoingLight = totalDiffuse + reflectedLight.directSpecular + r * F; } }
#endif
#include <opaque_fragment>`;
const KIND = { wood: 0, metal: 1, ceramic: 2, clay: 2, glass: 3, stone: 4, plastic: 2, fabric: 5, paper: 5, rubber: 5, food: 5, plant: 5, liquid: 2 };

const white = (() => { const mk = (d) => { const t = new THREE.DataTexture(new Uint8Array(d), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; }; const a = mk([255, 255, 255, 255]); a.colorSpace = THREE.SRGBColorSpace; return { A: a, B: mk([128, 128, 160, 0]) }; })();

/** What a texture worker needs to know to make a material's set. */
export const jobOf = (m, N, pack) => ({ gen: m.gen, P: m.P, seed: 11 + (m.texSeed || 0), N, tile: m.tile, relief: m.relief, metal: 0, ...(pack ? { pack } : {}) });
/* ---------- textures: one set per generator + settings, made in workers, a quick small one first ---------- */
export class Surfaces {
  constructor(url, { workers = 2, aniso = 4, onChange = () => {}, onError = () => {} } = {}) {
    this.sets = new Map(); this.waits = new Map(); this.id = 0; this.queue = []; this.busy = 0; this.aniso = aniso; this.onChange = onChange; this.size = 512; this.onError = onError;
    this.pool = Array.from({ length: workers }, () => { const w = new Worker(url); w.free = true; w.onmessage = ({ data }) => { w.free = true; const c = this.waits.get(data.id); this.waits.delete(data.id); if (c) c(data); this.pump(); }; w.onerror = (e) => { this.onError(e.message || 'texture worker failed'); }; return w; });
  }
  pump() { for (const w of this.pool) { if (!w.free) continue; let bi = -1; this.queue.forEach((q, i) => { if (bi < 0 || q.pri < this.queue[bi].pri) bi = i; }); if (bi < 0) return; const j = this.queue.splice(bi, 1)[0]; w.free = false; const id = ++this.id; this.waits.set(id, j.done); w.postMessage({ type: 'surface', id, ...j.job }); } }
  run(job, pri) { return new Promise((done) => { this.queue.push({ job, pri, done }); this.pump(); }); }
  get pending() { return this.queue.length + this.waits.size; }
  /** The texture set for a material, filled in when its worker finishes. */
  get(m, only) {
    if (!m.gen) return null; const key = texKey(m); let s = this.sets.get(key); if (s) return s; s = { key, A: { value: white.A }, B: { value: white.B }, R: { value: white.B }, pk: { value: 0 }, N: { value: 1 }, m, have: 0, users: new Set() }; if (only) { s.want = only; s.only = 1; } this.sets.set(key, s); s.done = this.make(s); return s;
  }
  async make(s) {
    const m = s.m, job = (N) => jobOf(m, N, (N >= 1024 || (this.lean && N >= 256)) && packing.fmt ? { fmt: packing.fmt } : null);
    const top = s.only ? s.want : Math.max(this.size, s.want || 0); if (s.have < top && !s.dead) { const r = await this.run({ ...job(top), peek: true }, 1); if ((r.A || r.a) && !s.dead && s.have < top) { this.fill(s, r); this.onChange(s); } }   // saved on this device already?
    for (const N of s.only ? [s.want] : [128, this.size, s.want || 0]) { if (!N || s.have >= N || s.dead) continue; const r = await this.run(job(N), N); if (r.error) { this.onError(`${m.n}: ${r.error}`); return; } if (s.dead || s.have >= N) continue; this.fill(s, r); this.onChange(s); }
  }
  fill(s, r) {
    if (r.a) { this.fillPacked(s, r); return; }
    const tx = (d, srgb) => { const t = new THREE.DataTexture(d, r.N, r.N, THREE.RGBAFormat); t.wrapS = t.wrapT = s.m.unit ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (s.m.unit && /label|globe/.test(s.m.gen)) t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = this.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    const o = [s.A.value, s.B.value, s.R.value]; s.R.value = white.B; s.pk.value = 0; s.A.value = tx(r.A, true); s.B.value = tx(r.B, false); s.N.value = r.N; s.have = r.N; s.avg = r.avg; if (r.N <= 512) s.data = r; else for (const q of [s.A.value, s.B.value]) q.onUpdate = () => { q.image.data = null; q.onUpdate = null; }; for (const t of o) if (t !== white.A && t !== white.B) t.dispose();
  }
  /* a compressed set: colour and height, slopes, and roughness with metalness at half size */
  fillPacked(s, r) {
    const astc = r.fmt === 'astc', wrap = s.m.unit ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping, tx = (L, N, format, srgb) => { const t = new THREE.CompressedTexture(L.map((data, i) => ({ data, width: Math.max(1, N >> i), height: Math.max(1, N >> i) })), N, N, format, THREE.UnsignedByteType); t.wrapS = s.m.unit && /label|globe/.test(s.m.gen) ? THREE.RepeatWrapping : wrap; t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = this.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { t.mipmaps = L.map((_, i) => ({ data: null, width: Math.max(1, N >> i), height: Math.max(1, N >> i) })); t.onUpdate = null; }; t.needsUpdate = true; return t; };
    const o = [s.A.value, s.B.value, s.R.value]; s.A.value = tx(r.a, r.N, astc ? THREE.RGBA_ASTC_4x4_Format : THREE.RGBA_S3TC_DXT5_Format, true); s.B.value = tx(r.b, r.N, astc ? THREE.RGBA_ASTC_4x4_Format : THREE.RED_GREEN_RGTC2_Format); s.R.value = tx(r.c, r.N / 2, astc ? THREE.RGBA_ASTC_4x4_Format : THREE.RED_GREEN_RGTC2_Format); s.pk.value = 1; s.N.value = r.N; s.have = r.N; s.avg = r.avg; for (const t of o) if (t !== white.A && t !== white.B) t.dispose();
  }
  resize(N) { if (N === this.size) return; const up = N > this.size; this.size = N; if (up) for (const s of this.sets.values()) this.make(s); }
  /** Ask for a sharper version of one set, for something seen close up; the others go back to the usual size as they are trimmed. */
  sharpen(s, N) { if (!s || s.dead || s.have >= N || s.want >= N) return; s.want = N; s.done = this.make(s); }
  /** Free every texture set that none of the wanted materials use. */
  trim(keep) { for (const [k, s] of this.sets) if (!keep.has(k)) { s.dead = true; for (const t of [s.A.value, s.B.value, s.R.value]) if (t !== white.A && t !== white.B) t.dispose(); this.sets.delete(k); } }
}

/* Corners are stored small: places, texture places and directions as 16-bit steps of each object's own size, 24 bytes in all.
   What turns them back (centre and scale, texture corner and scale, the wear grid, marks) is kept once per object: in eight
   texels for merged ones, in one short record for the rest. */
export const UNPACK = `
attribute vec2 on; attribute float inner; attribute vec2 uvm; attribute vec4 tcol; varying vec3 vTan;
vec3 along(vec3 n, float a){ if(a > .998) return vec3(0.); a *= 6.4; float s = n.z >= 0. ? 1. : -1., k = -1. / (s + n.z), b = n.x * n.y * k; return cos(a) * vec3(1. + s * n.x * n.x * k, s * b, -s * n.x) + sin(a) * vec3(b, s + n.y * n.y * k, -n.y); }
vec3 octN(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-v.z, 0.); v.x += v.x >= 0. ? -t : t; v.y += v.y >= 0. ? -t : t; return normalize(v); }
float thick(float q){ if(q >= 0.) return q * .001; q = -q - 1.; float k = floor(q / 8000.); return -(k * 10. + (q - k * 8000.) * 1e-4); }`;
export const POSED = `
attribute float bid; uniform highp sampler2D tPose; vec4 prow(int i){ return texelFetch(tPose, ivec2(i, int(bid * .25)), 0); }
vec3 rest(vec3 p){ vec4 q = prow(4); return p * q.w + q.xyz; }
vec3 posed(vec3 p){ vec4 q = vec4(p, 1.); return vec3(dot(prow(0), q), dot(prow(1), q), dot(prow(2), q)); } vec3 turned(vec3 p){ return vec3(dot(prow(0).xyz, p), dot(prow(1).xyz, p), dot(prow(2).xyz, p)); }
// how far this version has come in or gone out: the last number holds both versions and the progress
float fadeOf(){ float w = prow(7).w, l = mod(bid, 4.); if(w <= 0.) return 0.; float k = floor(w), f = w - k, b = mod(k, 4.), a = floor(k * .25); return l == b ? max(f, .002) : l == a ? -max(f, .002) : 0.; }`;
export const OWN = 'attribute vec4 mk, dq, du, fa, fb;';
const posedVS = (sh) => { sh.uniforms.tPose = shared.tPose; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + POSED); };
const shadowed = (m) => { m.onBeforeCompile = (sh) => { posedVS(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = posed(rest(transformed));'); }; m.customProgramCacheKey = () => 'posed'; return m; };
/** Shadow material for merged objects. */
export const posedDepth = shadowed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));

/** One material's settings as numbers, for a shader's uniforms or a row of the page table. */
export const settings = (m, deep) => { const w = wearOf(m), c = (h) => new THREE.Color(h).toArray(); return { tile: m.unit ? [1, 1] : m.tile, relief: m.relief, para: deep ? m.relief * (1 + 1.5 * Math.exp(-m.relief / .0022)) : m.pom ? m.relief : 0, tint: c(m.tint), tk: m.tinted ? 1 : 0, inn: c(m.k.in || m.tint), sheen: m.sheen || 0, wp: [w.amt, w.rough, w.metal, w.mul], wc: w.c, glow: m.glow || 0, kind: KIND[m.cls] ?? 2, mirror: m.mirror || 0, scat: m.scat || 0, liq: m.cls === 'liquid' ? 1 : 0, coat: [...(m.coat || [0, .1]), m.aniso || 0, m.trans || 0], ior: m.ior || (m.cls === 'liquid' ? 1.34 : 1.5), flag: (m.cut ? 4 : 0) + (m.unit ? (/label|globe/.test(m.gen) ? 1 : 2) : 0) }; };
export const seeThrough = (m) => m.opacity !== undefined && m.opacity < .95;

/* the parts of the shader that every kind of object material shares. x: see, own, lm, batch, page, far; fade: a twin that can dissolve */
const build = (mat, U, x) => {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); const many = x.batch || x.page || x.mix || x.far, cut = (t, a, b) => cut1(t, a, b), fade = x.fade || x.far; let v = sh.vertexShader;
    v = cut(v, '#include <common>', '#include <common>\n' + (x.far ? '' : UNPACK) + (x.batch || x.far ? POSED : OWN) + '\nvarying vec4 vFw; varying float vInner; varying vec2 vU; varying vec3 vCol; varying vec3 vRest; varying vec3 vWP; flat varying vec4 vMk;' + (x.batch || x.mix ? ' attribute float mid;' : '') + (fade ? ' flat varying float vFd;' : '') + (many ? ' flat varying float vMid;' : '') + (x.page ? ' uniform float uMid;' : '') + '\n#ifdef DISP\nattribute vec4 dn; attribute float dh;\n#endif');
    if (!x.far) {
      v = cut(v, '#include <beginnormal_vertex>', 'vec3 objectNormal = ' + (x.batch ? 'turned(octN(on));' : 'octN(on);'));
      v = cut(v, '#include <begin_vertex>', '#include <begin_vertex>\nvInner = thick(inner); vCol = tcol.rgb; { vec3 g = along(octN(on), tcol.a); vTan = normalMatrix * ' + (x.batch ? 'turned(g)' : 'g') + '; }' + (x.batch
        ? ' vec4 fa = prow(6), fb = prow(7), du = prow(5); vRest = rest(position); transformed = posed(vRest); vWP = transformed; vMk = prow(3); vMid = mid;' + (fade ? ' vFd = fadeOf();' : '')
        : ` vRest = position * dq.w + dq.xyz; vMk = mk;${x.page ? ' vMid = uMid;' : x.mix ? ' vMid = mid;' : ''}${fade ? ' vFd = fb.w;' : ''}
#ifdef DISP
{ // close up, the outline follows the surface: corners seen edge-on sink to the depth of the texture there, where the shader's own march gives out
  vec3 e = cameraPosition - (modelMatrix * vec4(position, 1.)).xyz, wn = normalize(mat3(modelMatrix) * objectNormal); float s = dot(normalize(e), wn), k = max(dn.z, 1. - smoothstep(.06, .3, s)); transformed -= octN(dn.xy) * dh * 1e-5 * k * uDepth / dq.w; }
#endif
vWP = (modelMatrix * vec4(transformed, 1.)).xyz;`) + ' vU = uvm * du.zw + du.xy; vFw = fa.w > 1.5 ? vec4(vRest * fa.xyz + fb.xyz, fa.w) : vec4(0.);');
      if (mat.defines.DISP) v = 'uniform float uDepth;\n' + v;
    }
    sh.vertexShader = v; if (x.batch || x.far) sh.uniforms.tPose = shared.tPose;
    let f = cut(sh.fragmentShader, '#include <common>', '#include <common>\n' + (many ? '#define MANY\n' : '') + (fade ? '#define FADE\n' : '') + (x.far ? 'uniform sampler2D tFa, tFb; flat varying mat3 vTurn; vec3 farN;\n' : '') + HEAD_F.replace('PKSW', packing.sw));
    f = cut(f, '#include <envmap_physical_pars_fragment>', PROBE); f = cut(f, '#include <lights_physical_pars_fragment>', PHYS); f = cut(f, '#include <shadowmap_pars_fragment>', SHADE); f = cut(f, '#include <lights_fragment_begin>', LIGHTS); f = cut(f, '#include <map_fragment>', x.far ? FAR_F : MAP_F);
    f = cut(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= pSh; reflectedLight.directSpecular *= pSh; reflectedLight.indirectDiffuse *= pAo; reflectedLight.indirectSpecular *= pAo;'); f = cut(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sB.b, .035, 1.);'); f = cut(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = max(sB.a, uMirror); if(uMirror > .5) roughnessFactor = .03;');
    f = cut(f, '#include <normal_fragment_maps>', x.far ? 'normal = normalize((viewMatrix * vec4(farN, 0.)).xyz);' : x.see ? 'if(!gl_FrontFacing) normal = -normal;' : 'if(isIn < .5){ vec2 nx = sB.rg * 2. - 1. + micN; mat3 F = frameOf(normal, -vViewPosition, vU); normal = normalize(F * vec3(nx, sqrt(max(.05, 1. - dot(nx, nx))))); if(gCoat.z > 0. && metalnessFactor > .3 && dot(vTan, vTan) > 1e-9){ vec3 tn = normalize(vTan); gB = normalize(tn - normal * dot(tn, normal)); gT = cross(gB, normal); gAni = gCoat.z * smoothstep(.02, .2, roughnessFactor); } }');
    // lampshades and paper lanterns glow most next to their lamp; the sums come later, so the glow is added with them
    f = cut(f, '#include <emissivemap_fragment>', 'if(uGlowM > 0. && gCoat.w <= 0.) totalEmissiveRadiance += diffuseColor.rgb * uGlowM * uGlow;'); f = cut(f, '#include <aomap_fragment>', '#include <aomap_fragment>\nif(uGlowM > 0. && gCoat.w > 0.) totalEmissiveRadiance += mix(diffuseColor.rgb, diffuseColor.rgb * diffuseColor.rgb * 1.3, .35 * (1. - gLit)) * uGlowM * uGlow * (gLit > .08 ? .3 + 1.5 * gLit : .9);');
    f = cut(f, '#include <opaque_fragment>', x.see ? GLASS : MIRROR); if (x.page) f = cut(f, '#include <dithering_fragment>', '#include <dithering_fragment>\nif(uPass > 1.5) gl_FragColor = uPass > 2.5 ? vec4(inverseTransformDirection(normal, viewMatrix) * .5 + .5, roughnessFactor * .49 + step(.5, metalnessFactor) * .5) : vec4(sqrt(clamp(diffuseColor.rgb, 0., 1.)), 1.);'); sh.fragmentShader = f; x.more?.(sh);
  };
  mat.userData.x = x; mat.customProgramCacheKey = () => 'obj' + packing.sw + Object.keys(mat.defines || {}).join() + ['see', 'own', 'lm', 'batch', 'page', 'mix', 'far', 'fade'].map((k) => (x[k] ? k[0] + k[1] : '')).join('') + (x.key || ''); return mat;
};
/** The same material again, perhaps with more to its shader. */
export const copy = (mat, x2 = {}, defs = {}) => { const m = new THREE.MeshStandardMaterial({ side: mat.side, transparent: mat.transparent, depthWrite: true, envMapIntensity: mat.envMapIntensity }), { U, x, fade, bump, ...rest } = mat.userData; void fade; void bump; m.defines = { ...mat.defines, ...defs }; m.userData = { ...rest, U }; return build(m, U, { ...x, ...x2 }); };
const twin = (key, x2, defs) => (mat) => { if (mat.userData[key]) return mat.userData[key]; const m = copy(mat, x2, defs); mat.userData[key] = m; mat.addEventListener('dispose', () => { m.dispose(); mat.userData[key] = null; }); return m; };
/** One with the means to dissolve. Kept apart, because a surface that may vanish costs more to draw. */
export const fading = twin('fade', { fade: 1 });
/** One whose outline follows the depth of its surface, for close-ups with the extra corners that needs. */
export const bumpy = twin('bump', {}, { DISP: 1 });
/** An ordinary material that should still take lamp shadows and the light that glass throws: the studio floor. */
export const lit = (mat) => { mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, shared); sh.vertexShader = cut1(cut1(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vWP;'), '#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.)).xyz;'); let f = cut1(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uFrame; const vec4 gCoat = vec4(0.); const float uGlowM = 0.; float gLit = 0.; float ign(float n){ return fract(52.9829189 * fract(dot(gl_FragCoord.xy + n * 5.588238, vec2(.06711056, .00583715)))); }'); f = cut1(f, '#include <shadowmap_pars_fragment>', SHADE); sh.fragmentShader = cut1(f, '#include <lights_fragment_begin>', LIGHTS.replace('gFace', 'normal')); }; mat.customProgramCacheKey = () => 'lit'; mat.userData.lit = 1; return mat; };
const PLAIN = { value: 1 };
/* ---------- materials: one per material string, and a few that hold many at once ---------- */
export function makeLibrary(surfaces, pages) {
  const cache = new Map(), kinds = new Map(), warm = new Set(), col = (h) => new THREE.Color(h);
  /* own: a material for one mesh only, with a mirror picture of its own */
  /* x.deep: for close-ups, every surface with any depth is marched through, and shallow ones a little deeper than life */
  /* x.lm: a floor or wall with baked light of its own */
  const get = (spec, own, x = {}) => {
    const ck = x.deep ? spec + '|d' : spec, one = own || x.lm; let mat = one ? null : cache.get(ck); if (mat) return mat; const m = matOf(spec), see = seeThrough(m), k = settings(m, x.deep);
    mat = new THREE.MeshStandardMaterial({ side: m.vcol ? THREE.DoubleSide : THREE.FrontSide, transparent: see, depthWrite: true, envMapIntensity: m.mirror ? 1.6 : 1 });
    const set = m.vcol ? null : surfaces.get(m), V3 = (a) => ({ value: new THREE.Vector3(...a) }), U = { tA: set ? set.A : { value: white.A }, tB: set ? set.B : { value: white.B }, tR: set ? set.R : { value: white.B }, uPk: set ? set.pk : { value: 0 }, uTexN: set ? set.N : PLAIN, uTile: { value: new THREE.Vector2(...k.tile) }, uTint: { value: col(m.tint) }, uIn: { value: col(m.k.in || m.tint) }, uRelief: { value: k.relief }, uPara: { value: k.para }, uTintK: { value: k.tk }, uSheen: { value: k.sheen }, uWearP: { value: new THREE.Vector4(...k.wp) }, uWearC: V3(k.wc), uGlowM: { value: k.glow }, uKind: { value: k.kind }, uMirror: { value: k.mirror }, uScat: { value: k.scat }, uLiq: { value: k.liq }, uIor: { value: k.ior }, uFlag: { value: k.flag }, uCoat: { value: new THREE.Vector4(...k.coat) }, ...(own ? { tMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirN: { value: new THREE.Vector3(0, 0, 1) }, uMirOn: { value: 0 }, uMirF: { value: m.mirror ? .97 : m.shiny || .05 } } : {}), ...(x.lm ? { tLM: { value: null }, uLMu: { value: new THREE.Vector4() }, uLMv: { value: new THREE.Vector4() }, uLMn: { value: new THREE.Vector3(0, 1, 0) }, uLmK: { value: 0 } } : {}), ...shared, ...(x.lm ? { uLmK: x.lm } : {}) };
    mat.userData = { spec, m, set, U, see }; if (set && !m.k.in) { /* stone and plastic show their own average colour inside */ const upd = () => { if (set.avg) U.uIn.value.setRGB(...set.avg, THREE.SRGBColorSpace).multiply(m.tinted ? col(m.tint) : col('#ffffff')); }; upd(); (set.after ||= []).push(upd); }
    const pom = !see && (m.pom || (x.deep && m.relief >= .00025 && set && !m.cut)); mat.defines = { ...(pom ? { RELIEF: 1 } : {}), ...(see ? { SEE: 1 } : {}), ...(m.cut ? { CUT: 1 } : {}), ...(own ? { MIR: 1 } : {}), ...(x.lm ? { LM: 1 } : {}) };
    build(mat, U, { see, own, lm: x.lm }); if (!one) cache.set(ck, mat); return mat;
  };
  /* which shared material a surface can be drawn with */
  const kindOf = (m, deep) => (seeThrough(m) ? (m.cls === 'liquid' ? 'liquid' : 'glass') : m.vcol ? 'leaf' : m.glow ? 'glow' : m.cut ? 'cut' : m.pom || (deep && m.gen && m.relief >= .00025) ? 'deep' : 'solid');
  /** A material that draws any number of surfaces of one kind, their settings read from the page table. how: 'batch' for merged objects, 'mix' for one object of many materials, 'page' for a loose mesh, 'far' for flat pictures. */
  const many = (kind, how, spec) => {
    const ck = kind + '|' + how + (how === 'page' ? '|' + spec : ''); let mat = kinds.get(ck); if (mat) return mat; const see = kind === 'glass' || kind === 'liquid', U = { ...shared, uLiq: { value: kind === 'liquid' ? 1 : 0 }, ...(how === 'page' ? { uMid: { value: pages.row(spec) } } : {}) };
    mat = new THREE.MeshStandardMaterial({ side: kind === 'leaf' ? THREE.DoubleSide : THREE.FrontSide, transparent: see, depthWrite: true }); mat.userData = { m: { many: 1 }, U, see, spec }; mat.defines = { ...(kind === 'deep' ? { RELIEF: 1 } : {}), ...(kind === 'cut' ? { CUT: 1 } : {}), ...(see ? { SEE: 1 } : {}) }; build(mat, U, { see, [how]: 1 }); kinds.set(ck, mat); return mat;
  };
  const page = (spec) => many(kindOf(matOf(spec)), 'page', spec);
  /** Let go of the loose-mesh materials of surfaces no longer wanted: their table rows are about to be reused. */
  const loose = (keep) => { for (const [k, m] of kinds) if (k.includes('|page|') && !keep.has(m.userData.spec)) { m.dispose(); kinds.delete(k); } };
  return { /** Is this material's program made, so that drawing with it will not make the page wait? */ ready: (m) => warm.has(m.customProgramCacheKey()), warm, kinds, loose, get, cache, many, fading, bumpy, kindOf, page, pages, build, /** The texture set behind a material string, if it has one. */ setOf: (spec) => surfaces.sets.get(texKey(matOf(spec))), /** Its average colour, from wherever it was made. */ avgOf: (spec) => { const k = texKey(matOf(spec)); return surfaces.sets.get(k)?.avg || pages.sets.get(k)?.avg || null; }, refresh: (set) => (set.after || []).forEach((f) => f()),
    trim: (keep, solo = keep) => { const ks = new Set(); for (const s of solo) { const m = matOf(s); if (m.gen) ks.add(texKey(m)); } for (const [s, m] of cache) if (!solo.has(m.userData.spec)) { m.dispose(); cache.delete(s); } loose(keep); surfaces.trim(ks); } };
}
const oct = (N, i, out, o) => { let x = N[i], y = N[i + 1], z = N[i + 2]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; } out[o] = Math.round(x * 32767); out[o + 1] = Math.round(y * 32767); };
/* what a corner says about its inside: over nought a cut face, under nought a sort of glass and its thickness */
const inCode = (v) => { if (v >= 0) return Math.min(32767, Math.round(v * 1000)); const k = Math.floor(-v / 10 + 1e-6); return -(k * 8000 + Math.min(7999, Math.max(0, Math.round((-v - k * 10) * 1e4)))) - 1; };
/** The box a list of meshes fills and the spread of its texture places, as centre and scale. */
export function spanOf(L) { const a = [1e9, 1e9, 1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9, -1e9, -1e9]; for (const m of L) { const P = m.position, T = m.uv; for (let i = 0; i < P.length; i += 3) for (let c = 0; c < 3; c++) { const v = P[i + c]; if (v < a[c]) a[c] = v; if (v > b[c]) b[c] = v; } for (let i = 0; i < T.length; i += 2) for (let c = 0; c < 2; c++) { const v = T[i + c]; if (v < a[c + 3]) a[c + 3] = v; if (v > b[c + 3]) b[c + 3] = v; } } if (a[0] > b[0]) return { dq: [0, 0, 0, 1], du: [0, 0, 1, 1] }; const m = a.map((v, i) => (v + b[i]) / 2), h = Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2], 1e-4) / 2 * 1.0001; return { dq: [m[0], m[1], m[2], h], du: [m[3], m[4], Math.max(1e-5, (b[3] - a[3]) / 2 * 1.0001), Math.max(1e-5, (b[4] - a[4]) / 2 * 1.0001)] }; }
/** Which way the brushing runs at each corner, as an angle in a frame made from the direction it faces; for metals that need it. */
export const grain = (g) => { if (g.ang) return g.ang; if (!g.spec || !matOf(g.spec).aniso) return null; const P = g.position, T = g.uv, N = g.normal, X = g.index, n = P.length / 3, D = new Float32Array(n * 3), out = new Uint8Array(n).fill(255); for (let i = 0; i < X.length; i += 3) { const a = X[i], b = X[i + 1], c = X[i + 2], s0 = T[b * 2] - T[a * 2], t0 = T[b * 2 + 1] - T[a * 2 + 1], s1 = T[c * 2] - T[a * 2], t1 = T[c * 2 + 1] - T[a * 2 + 1], d = s0 * t1 - s1 * t0; if (Math.abs(d) < 1e-14) continue; const k = Math.sign(d); for (let q = 0; q < 3; q++) { const v = k * (s0 * (P[c * 3 + q] - P[a * 3 + q]) - s1 * (P[b * 3 + q] - P[a * 3 + q])); D[a * 3 + q] += v; D[b * 3 + q] += v; D[c * 3 + q] += v; } }
  for (let i = 0; i < n; i++) { const o = i * 3, x = N[o], y = N[o + 1], z = N[o + 2], s = z >= 0 ? 1 : -1, k = -1 / (s + z), b = x * y * k, u = D[o] * (1 + s * x * x * k) + D[o + 1] * s * b - D[o + 2] * s * x, v = D[o] * b + D[o + 1] * (s + y * y * k) - D[o + 2] * y; if (Math.hypot(u, v) < 1e-12) continue; let a = Math.atan2(v, u); if (a < 0) a += Math.PI * 2; out[i] = Math.min(253, Math.round(a / 6.4 * 255)); } return out; };
export const STEP = 10;   // 16-bit numbers per corner: place 3, inside 1, direction 2, texture 2, material 1, and one that is the object in merged meshes and the depth in bumpy ones
/** Write a mesh's corners small. S: from spanOf. */
export function pack(g, S, A, C, at, mid, last) { const G = grain(g), { dq, du } = S, n = g.position.length / 3, P = g.position, T = g.uv, N = g.normal, K = g.color, k = 32767 / dq[3], ku = 32767 / du[2], kv = 32767 / du[3]; for (let i = 0; i < n; i++) { const o = (at + i) * STEP, p = i * 3; A[o] = Math.round((P[p] - dq[0]) * k); A[o + 1] = Math.round((P[p + 1] - dq[1]) * k); A[o + 2] = Math.round((P[p + 2] - dq[2]) * k); A[o + 3] = g.inner[i] ? inCode(g.inner[i]) : 0; oct(N, p, A, o + 4); A[o + 6] = Math.round((T[i * 2] - du[0]) * ku); A[o + 7] = Math.round((T[i * 2 + 1] - du[1]) * kv); A[o + 8] = g.mid ? g.mid[i] : mid || 0; A[o + 9] = last ?? (g.dh ? g.dh[i] : 0); const q = (at + i) * 4; C[q] = Math.min(255, K[p] * 255 + .5); C[q + 1] = Math.min(255, K[p + 1] * 255 + .5); C[q + 2] = Math.min(255, K[p + 2] * 255 + .5); C[q + 3] = G ? G[i] : 255; } }
/** Name the parts of the packed corners for the GPU. */
export function layout(b, A, C, last) { const I = new THREE.InterleavedBuffer(A, STEP), at = (k, n, o, norm) => b.setAttribute(k, new THREE.InterleavedBufferAttribute(I, n, o, norm)); at('position', 3, 0, true); at('inner', 1, 3, false); at('on', 2, 4, true); at('uvm', 2, 6, true); at('mid', 1, 8, false); if (last) at(last, 1, 9, false); b.setAttribute('tcol', new THREE.BufferAttribute(C, 4, true)); return I; }
/** The wear grid's numbers for an object: what takes a place in it to a place in the grid. */
export const gridOf = (f) => { if (!f) return [0, 0, 0, 0, 0, 0, 0]; const w = f.D - 6, a = f.size.map((s) => w / (s * f.D)); return [...a, f.slot + 2, ...f.lo.map((l, i) => 3 / f.D - l * a[i])]; };
/** A mesh as the GPU wants it. Its places are steps of its own size, so the mesh that shows it must be set down with seat(). flat: keep plain numbers. */
export function toGeometry(g, field, mk, { flat = false, keep = false } = {}) {
  const b = new THREE.BufferGeometry(), n = g.position.length / 3, S = flat ? { dq: [0, 0, 0, 1], du: [0, 0, 1, 1] } : spanOf([g]);
  if (flat) { const O = new Int16Array(n * 2), Q = new Float32Array(n), C = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) { oct(g.normal, i * 3, O, i * 2); Q[i] = inCode(g.inner[i]); for (let c = 0; c < 3; c++) C[i * 4 + c] = Math.min(255, g.color[i * 3 + c] * 255 + .5); } b.setAttribute('position', new THREE.BufferAttribute(g.position, 3)); b.setAttribute('on', new THREE.BufferAttribute(O, 2, true)); b.setAttribute('inner', new THREE.BufferAttribute(Q, 1)); b.setAttribute('uvm', new THREE.BufferAttribute(g.uv, 2)); b.setAttribute('tcol', new THREE.BufferAttribute(C, 4, true)); if (g.mid) b.setAttribute('mid', new THREE.BufferAttribute(g.mid, 1)); }
  else { const A = new Int16Array(n * STEP), C = new Uint8Array(n * 4); pack(g, S, A, C, 0); const I = layout(b, A, C, g.dh ? 'dh' : ''); if (g.dn) { const D = new Int16Array(n * 4); for (let i = 0; i < n; i++) { oct(g.dn, i * 3, D, i * 4); D[i * 4 + 2] = g.dw[i] * 32767; } b.setAttribute('dn', new THREE.BufferAttribute(D, 4, true)); } b.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); b.computeBoundingSphere(); if (!keep) { const free = function () { this.array = null; }; I.onUpload(free); b.attributes.tcol.onUpload(free); b.attributes.dn?.onUpload(free); } }
  const F = gridOf(field), K = new THREE.InstancedInterleavedBuffer(new Float32Array([...(mk || [0, 0, 0, 0]), ...S.dq, ...S.du, ...F, 0]), 20); ['mk', 'dq', 'du', 'fa', 'fb'].forEach((k, i) => b.setAttribute(k, new THREE.InterleavedBufferAttribute(K, 4, i * 4))); b.userData = { K, dq: S.dq }; if (flat) b.computeBoundingSphere();
  b.setIndex(new THREE.BufferAttribute(n < 65536 && g.index.BYTES_PER_ELEMENT > 2 ? Uint16Array.from(g.index) : g.index, 1)); return b;
}
/** Let go of a geometry that borrows another's corners, and only of what is its own. */
export const bare = (g, crowd) => { for (const k of Object.keys(g.attributes)) if (!(crowd && k === 'bid')) g.deleteAttribute(k); if (crowd) g.index = null; g.dispose(); };
/** Put a mesh where its packed places belong. */
export const seat = (m) => { const q = m.geometry.userData.dq; m.position.set(q[0], q[1], q[2]); m.scale.setScalar(q[3]); return m; };
