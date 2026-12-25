// Light in the air. A trace of dust makes sunbeams and the glow round lamps visible: along every line of sight the light that
// reaches the air is added up, the sun's in steps through its shadows, each lamp's by an exact sum with a look or two at its own
// shadows. Done at half size, smoothed without crossing edges, and refined while the view is still.
import * as THREE from 'three';
import { shared } from './shading.js';
import { Q, LAMPS } from './quality.js';

const FS = (S, L) => `
uniform sampler2D tD, tSun; uniform highp sampler2DShadow tLamp; uniform mat4 uInv, uSunM; uniform vec3 uEye, uSunD, uSunC, uLampC[${LAMPS}]; uniform vec4 uLampP[${LAMPS}], uLampT[${LAMPS}]; uniform vec2 uAtl, uNF; uniform float uN, uDens, uLong, uSunOn; varying vec2 vUv;
float unp(vec4 v){ return dot(v, vec4(255. / 256. / (256. * 256. * 256.), 255. / 256. / (256. * 256.), 255. / 256. / 256., 255. / 256.)); }
float seen(vec4 P, vec4 T, vec3 p){ vec3 d = p - P.xyz, a = abs(d); float z = max(a.x, max(a.y, a.z)); if(z < P.w || T.z <= 0.) return 1.; vec2 q, f; if(a.x >= a.y && a.x >= a.z){ f = vec2(d.x > 0. ? 0. : 1., 0.); q = vec2(d.x > 0. ? d.z : -d.z, d.y); } else if(a.y >= a.z){ f = d.y > 0. ? vec2(2., 0.) : vec2(0., 1.); q = vec2(d.y > 0. ? d.x : -d.x, d.z); } else { f = vec2(d.z > 0. ? 1. : 2., 1.); q = vec2(d.z > 0. ? -d.x : d.x, d.y); }
  return texture(tLamp, vec3((T.xy + (f + q / z * (1. - 6. / T.z) * .5 + .5) * T.z) * uAtl, 14. * (1. - P.w / (z - .005)) / (14. - P.w))); }
void main(){
  float dep = textureLod(tD, vUv, 0.).x, vz = uNF.x * uNF.y / (uNF.y - dep * (uNF.y - uNF.x)); vec4 h = uInv * vec4(vUv * 2. - 1., dep * 2. - 1., 1.); vec3 e = h.xyz / h.w - uEye; float far = length(e); vec3 r = e / far; far = min(far, uLong); vec3 c = vec3(0.);
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uN * 5.588238, vec2(.06711056, .00583715))));
  if(uSunOn > .5){ float s = 0., k = far / ${S}., mu = dot(r, uSunD), ph = .0796 * (1. - .3) / pow(1.3 - 1.0954 * mu, 1.5) + .03; for(int i = 0; i < ${S}; i++){ vec3 p = uEye + r * (float(i) + g) * k; vec3 q = (uSunM * vec4(p, 1.)).xyz; vec2 b = abs(q.xy - .5); s += p.y < 0. ? 0. : max(b.x, b.y) > .5 || q.z > 1. ? 1. : step(q.z, unp(textureLod(tSun, q.xy, 0.))); } c += uSunC * ph * s * k * .3; }
  for(int i = 0; i < ${LAMPS}; i++){ if(uLampC[i].r + uLampC[i].g + uLampC[i].b <= 0.) continue; vec3 o = uLampP[i].xyz - uEye; float b = dot(r, o), hh = sqrt(max(dot(o, o) - b * b, 0.) + .012), t0 = atan(-b / hh), t1 = atan((far - b) / hh), v = 0.; ${L ? `for(int j = 0; j < ${L}; j++){ float t = b + hh * tan(mix(t0, t1, (float(j) + fract(g + float(i) * .618)) / ${L}.)); v += seen(uLampP[i], uLampT[i], uEye + r * t); } v /= ${L}.;` : 'v = 1.;'} c += uLampC[i] * .0796 * v * (t1 - t0) / hh; }
  gl_FragColor = vec4(min(c * uDens, vec3(8.)), vz);
}`;
const BLUR = `uniform sampler2D tA; uniform vec2 uPx; varying vec2 vUv; void main(){ vec4 c = textureLod(tA, vUv, 0.); vec3 s = vec3(0.); float w = 0.; for(int y = -2; y < 2; y++) for(int x = -2; x < 2; x++){ vec4 a = textureLod(tA, vUv + (vec2(float(x), float(y)) + .5) * uPx, 0.); float k = exp(-abs(a.a - c.a) / c.a * 14.) + 1e-4; s += a.rgb * k; w += k; } gl_FragColor = vec4(s / w, c.a); }`;
/** How much each kind of light shows in the air at the same setting. */
const MOOD = { studio: .25, day: .45, evening: .5, night: .45 };
export function makeAir(post, studio, lamps) {
  const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), a = rt(), b = rt(), st = { k: .3, on: false }; let m = null, was = '';
  const mb = post.sh(BLUR, { tA: null, uPx: new THREE.Vector2() });
  /** Work out the light in the air for this picture; returns it, or null when there is none to show. */
  function draw(cam, n) {
    const [S, L] = Q.air, k = st.k * (MOOD[studio.mood] ?? 1); st.on = k > .001 && S + L > 0; if (!st.on) return null; const key = S + ',' + L; if (key !== was) { m?.dispose(); was = key; m = post.sh(FS(Math.max(1, S), L), { tD: null, tSun: null, uInv: new THREE.Matrix4(), uSunM: new THREE.Matrix4(), uEye: new THREE.Vector3(), uSunD: new THREE.Vector3(), uSunC: new THREE.Vector3(), uLampC: lamps.map(() => new THREE.Vector3()), uNF: new THREE.Vector2(), uN: 0, uDens: 0, uLong: 12, uSunOn: 0 }); for (const q of ['tLamp', 'uLampP', 'uLampT', 'uAtl']) m.uniforms[q] = shared[q]; }
    const W = Math.ceil(post.hdr.width / 2), H = Math.ceil(post.hdr.height / 2); if (a.width !== W || a.height !== H) { a.setSize(W, H); b.setSize(W, H); } const u = m.uniforms, sun = studio.sun, map = sun.shadow.map; u.tD.value = post.hdr.depthTexture; u.tSun.value = map?.texture || null; u.uSunOn.value = map && S > 0 ? 1 : 0; u.uSunM.value.copy(sun.shadow.matrix); u.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); u.uEye.value.setFromMatrixPosition(cam.matrixWorld); u.uSunD.value.copy(sun.position).sub(sun.target.position).normalize(); u.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); lamps.forEach((l, i) => u.uLampC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity)); u.uNF.value.set(cam.near, cam.far); u.uN.value = n; u.uDens.value = k * .075; u.uLong.value = st.long || 12;
    post.run(m, a); mb.uniforms.tA.value = a.texture; mb.uniforms.uPx.value.set(1 / W, 1 / H); post.run(mb, b); return b.texture;
  }
  return { draw, st };
}
