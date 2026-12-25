// The finishing passes: the picture is drawn in high range, corners and contacts are darkened (ambient occlusion), bright
// things glow (bloom), and while the view is still, frames shifted by fractions of a pixel are averaged, which smooths every
// edge and softens the shadows. The averaging idea comes from rock-smasher's temporal anti-aliasing.
import * as THREE from 'three';
import { Q } from './quality.js';

const HF = THREE.HalfFloatType, halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const ACES = `
vec3 aces(vec3 c){ c *= 1. / .6; c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }`;
const mul = (m, c) => [m[0] * c[0] + m[3] * c[1] + m[6] * c[2], m[1] * c[0] + m[4] * c[1] + m[7] * c[2], m[2] * c[0] + m[5] * c[1] + m[8] * c[2]];
const film = (c) => mul([1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602], mul([.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777], c.map((v) => v / .6)).map((v) => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081)));
/** The light that the film curve turns into this colour, so a chosen background still looks as chosen. */
export function unfilm(hex) { const t = new THREE.Color(hex).toArray().map((v) => Math.min(.96, Math.max(.001, v))); let x = t.slice(); for (let i = 0; i < 90; i++) { const y = film(x); x = x.map((v, k) => Math.min(20, Math.max(1e-5, v * Math.pow(t[k] / Math.max(1e-5, y[k]), .7)))); } return new THREE.Color(...x); }

const AO = (S, T) => `
uniform sampler2D tD; uniform vec2 uPx, uNF, uK; uniform float uR, uN; varying vec2 vUv;
float lz(vec2 u){ float d = textureLod(tD, u, 0.).x; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 at(vec2 u){ float z = lz(u); return vec3((u * 2. - 1.) * uK * z, -z); }
void main(){
  float z = lz(vUv); if(z > uNF.y * .98){ gl_FragColor = vec4(1., z, 0., 1.); return; }
  vec3 p = at(vUv), l = p - at(vUv - vec2(uPx.x, 0.)), r = at(vUv + vec2(uPx.x, 0.)) - p, b = p - at(vUv - vec2(0., uPx.y)), t = at(vUv + vec2(0., uPx.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t)), v = normalize(-p); p += n * z * .0012;
  float rad = min(uR / (uK.y * z) * .5, .22), px = rad / uPx.y; if(px < 1.5){ gl_FragColor = vec4(1., z, 0., 1.); return; }
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uN * 5.588238, vec2(.06711056, .00583715)))), g2 = fract(g * 7.13 + uN * .61803), vis = 0.;
  for(int s = 0; s < ${S}; s++){
    float a = (float(s) + g) * 3.14159265 / float(${S}); vec2 w = vec2(cos(a), sin(a)); vec3 d = vec3(w, 0.), o = d - dot(d, v) * v, ax = normalize(cross(d, v)), pn = n - ax * dot(n, ax); float pl = length(pn), cn = clamp(dot(pn, v) / max(pl, 1e-4), 0., 1.), na = sign(dot(o, pn)) * acos(cn), sn = sin(na);
    vec2 h = vec2(-sn, sn), H = h; // horizons start at the surface itself
    for(int k = 0; k < ${T}; k++){ float f = (float(k) + g2 + .15) / float(${T}); f *= f; vec2 du = w * max(f * rad, uPx.y * 1.2) * vec2(uPx.x / uPx.y, 1.); vec3 e = at(vUv + du) - p, q = at(vUv - du) - p; float le = length(e), lq = length(q);
      H.x = max(H.x, mix(h.x, dot(e, v) / le, clamp(1.25 - le * le / (uR * uR) * 1.25, 0., 1.))); H.y = max(H.y, mix(h.y, dot(q, v) / lq, clamp(1.25 - lq * lq / (uR * uR) * 1.25, 0., 1.))); }
    float h1 = acos(clamp(H.x, -1., 1.)), h0 = -acos(clamp(H.y, -1., 1.)); vis += pl * (cn + 2. * h0 * sn - cos(2. * h0 - na) + cn + 2. * h1 * sn - cos(2. * h1 - na)) * .25;
  }
  gl_FragColor = vec4(clamp(vis / float(${S}), 0., 1.), z, 0., 1.);
}`;
const BLUR = `uniform sampler2D tA; uniform vec2 uPx; varying vec2 vUv; void main(){ vec2 c = textureLod(tA, vUv, 0.).xy; float s = 0., w = 0.; for(int y = -2; y < 2; y++) for(int x = -2; x < 2; x++){ vec2 a = textureLod(tA, vUv + (vec2(float(x), float(y)) + .5) * uPx, 0.).xy; float k = exp(-abs(a.y - c.y) / c.y * 90.) + 1e-4; s += a.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const DOWN = `uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst, uThr; varying vec2 vUv;
vec3 g(vec2 o){ vec3 c = min(textureLod(tA, vUv + o * uPx, 0.).rgb, vec3(24.)); if(uFirst > .5){ float m = max(c.r, max(c.g, c.b)), k = clamp((m - uThr + .5) / 1., 0., 1.); c *= max(m - uThr, k * k * .25) / max(m, 1e-4); } return c; }
void main(){ vec3 a = g(vec2(-1., -1.)), b = g(vec2(1., -1.)), c = g(vec2(-1., 1.)), d = g(vec2(1., 1.)), e = g(vec2(0.)); if(uFirst > .5){ vec4 w = 1. / (1. + vec4(max(a.r, max(a.g, a.b)), max(b.r, max(b.g, b.b)), max(c.r, max(c.g, c.b)), max(d.r, max(d.g, d.b)))); gl_FragColor = vec4((a * w.x + b * w.y + c * w.z + d * w.w) / dot(w, vec4(1.)), 1.); } else gl_FragColor = vec4(e * .5 + (a + b + c + d) * .125, 1.); }`;
const UP = `uniform sampler2D tA, tB; uniform vec2 uPx; uniform float uMixUp; varying vec2 vUv; vec3 g(float x, float y){ return textureLod(tA, vUv + vec2(x, y) * uPx, 0.).rgb; } void main(){ vec3 c = g(0., 0.) * 4. + (g(1., 0.) + g(-1., 0.) + g(0., 1.) + g(0., -1.)) * 2. + g(1., 1.) + g(-1., 1.) + g(1., -1.) + g(-1., -1.); gl_FragColor = vec4(textureLod(tB, vUv, 0.).rgb + c / 16. * uMixUp, 1.); }`;
const MIX = `uniform sampler2D tC, tAo, tBl, tD, tAir; uniform vec2 uNF, uAp; uniform float uAo, uBl, uW, uAir; varying vec2 vUv; ${ACES}
void main(){
  vec3 c = max(textureLod(tC, vUv, 0.).rgb, 0.);
  if(uAo > 0.){ float d = textureLod(tD, vUv, 0.).x, z = uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)), s = 0., w = 0.; vec2 q = vUv / uAp - .5, f = fract(q), b = (floor(q) + .5) * uAp; // the half-size shade, kept inside edges by depth
    for(int i = 0; i < 4; i++){ vec2 o = vec2(float(i & 1), float(i >> 1)), a = textureLod(tAo, b + o * uAp, 0.).xy, k = mix(1. - f, f, o); float x = (k.x * k.y + .002) * (1e-3 + exp(-abs(a.y - z) / z * 60.)); s += a.x * x; w += x; }
    float ao = pow(s / w, uAo), lum = dot(c, vec3(.3, .6, .1)); vec3 al = clamp(c * .9, 0., .85), m = max(vec3(ao), ((ao * (2.0404 * al - .3324) + (-4.7951 * al + .6417)) * ao + (2.7552 * al + .6903)) * ao); c *= mix(m, vec3(1.), smoothstep(1.4, 3.2, lum)); }
  if(uAir > 0.){ float d = textureLod(tD, vUv, 0.).x, z = uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)), w = 0.; vec2 q = vUv / uAp - .5, f = fract(q), b = (floor(q) + .5) * uAp; vec3 s = vec3(0.); for(int i = 0; i < 4; i++){ vec2 o = vec2(float(i & 1), float(i >> 1)), k = mix(1. - f, f, o); vec4 a = textureLod(tAir, b + o * uAp, 0.); float x = (k.x * k.y + .002) * (1e-3 + exp(-abs(a.a - z) / z * 14.)); s += a.rgb * x; w += x; } c += s / w; }
  c += textureLod(tBl, vUv, 0.).rgb * uBl; c = aces(c); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c, uW);
}`;
const SHOW = `uniform sampler2D tA; varying vec2 vUv; float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); } void main(){ gl_FragColor = vec4(textureLod(tA, vUv, 0.).rgb + (h(gl_FragCoord.xy) - .5) / 255., 1.); }`;

export function makePost(renderer) {
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))), sc = new THREE.Scene(), oc = new THREE.OrthographicCamera(); tri.frustumCulled = false; sc.add(tri); sc.matrixWorldAutoUpdate = false;
  const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), sh = (fragmentShader, u, x = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: U(u), depthTest: false, depthWrite: false, toneMapped: false, ...x }), v2 = () => new THREE.Vector2();
  const mAo = sh(AO(...Q.ao), { tD: null, uPx: v2(), uNF: v2(), uK: v2(), uR: .3, uN: 0 }), mBlur = sh(BLUR, { tA: null, uPx: v2() }), mDown = sh(DOWN, { tA: null, uPx: v2(), uFirst: 0, uThr: 1.5 }), mUp = sh(UP, { tA: null, tB: null, uPx: v2(), uMixUp: 1 }), mShow = sh(SHOW, { tA: null });
  const mMix = sh(MIX, { tC: null, tAo: null, tBl: null, tD: null, tAir: null, uAir: 0, uNF: v2(), uAp: v2(), uAo: 1, uBl: .1, uW: 1 }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
  const mLast = sh(`uniform sampler2D tA, tD; uniform vec2 uNF; varying vec2 vUv; void main(){ float d = textureLod(tD, vUv, 0.).x; gl_FragColor = vec4(min(textureLod(tA, vUv, 0.).rgb, vec3(40.)), uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)) + step(.99999, d) * 9e3); }`, { tA: null, tD: null, uNF: v2() }); let last = null;
  const lf = { type: HF, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, near = { type: HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }, rt = (o) => new THREE.WebGLRenderTarget(4, 4, o);
  const hdr = rt({ type: HF, samples: Q.msaa }); hdr.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); const ao = rt(near), ao2 = rt(near), sum = rt(lf), L = 5, dn = Array.from({ length: L }, () => rt(lf)), up = Array.from({ length: L - 1 }, () => rt(lf)); let W = 0, H = 0;
  const size = (w, h) => { if (w === W && h === H) return; W = w; H = h; hdr.setSize(w, h); sum.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); ao.setSize(a, b); ao2.setSize(a, b); for (let i = 0; i < L; i++) { const x = Math.max(2, Math.ceil(w / 2 ** (i + 1))), y = Math.max(2, Math.ceil(h / 2 ** (i + 1))); dn[i].setSize(x, y); if (i < L - 1) up[i].setSize(x, y); } };
  const run = (m, to) => { tri.material = m; const c = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(to); renderer.render(sc, oc); renderer.autoClear = c; };
  const st = { ao: 1, bloom: .12, radius: .35, thr: 1.5 };
  /** Finish one picture. n counts still frames: 0 starts afresh, later ones are averaged in. */
  function finish(cam, n, air = null) {
    const N = cam.near, F = cam.far, ty = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1);
    if (st.ao > 0) { const u = mAo.uniforms; u.tD.value = hdr.depthTexture; u.uPx.value.set(1 / ao.width, 1 / ao.height); u.uNF.value.set(N, F); u.uK.value.set(ty * cam.aspect, ty); u.uR.value = st.radius; u.uN.value = n; run(mAo, ao); mBlur.uniforms.tA.value = ao.texture; mBlur.uniforms.uPx.value.set(1 / ao.width, 1 / ao.height); run(mBlur, ao2); }
    if (n === 0) { let s = hdr; for (let i = 0; i < L; i++) { const u = mDown.uniforms; u.tA.value = s.texture; u.uPx.value.set(1 / s.width, 1 / s.height); u.uFirst.value = i ? 0 : 1; u.uThr.value = st.thr; run(mDown, dn[i]); s = dn[i]; } for (let i = L - 2; i >= 0; i--) { const u = mUp.uniforms; u.tA.value = s.texture; u.tB.value = dn[i].texture; u.uPx.value.set(1 / s.width, 1 / s.height); run(mUp, up[i]); s = up[i]; } }
    const u = mMix.uniforms; u.tC.value = hdr.texture; u.tD.value = hdr.depthTexture; u.tAo.value = ao2.texture; u.tBl.value = up[0].texture; u.uNF.value.set(N, F); u.uAp.value.set(1 / ao.width, 1 / ao.height); u.uAo.value = st.ao; u.uBl.value = st.bloom; u.uW.value = 1 / (n + 1); u.tAir.value = air; u.uAir.value = air ? 1 : 0; run(mMix, sum); mShow.uniforms.tA.value = sum.texture; run(mShow, null);
  }
  /** Keep a half-size copy of the picture, with how far away everything is, for reflections in the next one. */
  function keep(cam) { const w = Math.max(2, W >> 1), h = Math.max(2, H >> 1); if (!last) last = new THREE.WebGLRenderTarget(w, h, { type: HF, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); if (last.width !== w || last.height !== h) last.setSize(w, h); const u = mLast.uniforms; u.tA.value = hdr.texture; u.tD.value = hdr.depthTexture; u.uNF.value.set(cam.near, cam.far); run(mLast, last); return last; }
  /** Shift the camera by part of a pixel for still frame n; call cam.updateProjectionMatrix() to undo it. */
  const shift = (cam, n) => { if (!n) return; const e = cam.projectionMatrix.elements; e[8] += 2 * (halton(n, 2) - .5) / W; e[9] += 2 * (halton(n, 3) - .5) / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
  return { hdr, st, size, run, sh, keep, drop() { last?.dispose(); last = null; }, /** Take up a new quality level. */ retune() { mAo.fragmentShader = AO(...Q.ao); mAo.needsUpdate = true; if (hdr.samples !== Q.msaa) { hdr.dispose(); hdr.samples = Q.msaa; } }, finish, shift, halton };
}
