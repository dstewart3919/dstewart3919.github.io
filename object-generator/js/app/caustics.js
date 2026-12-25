// Sunlight through glass and water. Seen from the sun, every glass surface takes away the light that lands on it and puts it
// back where it ends up after bending: tinted by the glass, bright where many paths meet, thin where they part. The sums are
// kept in one picture that everything the sun lights looks at. It is drawn again only when something has moved.
import * as THREE from 'three';
import { shared, UNPACK, POSED, OWN } from './shading.js';
import { Q } from './quality.js';

const VS = (how) => `
${UNPACK}${how === 'batch' ? POSED : OWN}
attribute float mid; uniform highp sampler2D tMat; uniform vec3 uD, uTintOne; uniform vec2 uOne; uniform mat4 uVPs; uniform float uBase, uMove; varying vec2 vOld; varying vec4 vT; varying float vZ;
void main(){
  ${how === 'batch' ? 'vec3 w = posed(rest(position)), n = normalize(turned(octN(on))); float base = prow(1).w;' : 'vec3 w = (modelMatrix * vec4(position, 1.)).xyz, n = normalize(mat3(modelMatrix) * octN(on)); float base = uBase;'}
  ${how === 'one' ? 'vec3 tint = uTintOne; float ior = uOne.x, liq = uOne.y;' : 'int row = int(mid + .5); vec3 tint = texelFetch(tMat, ivec2(1, row), 0).rgb; float ior = texelFetch(tMat, ivec2(6, row), 0).x, liq = texelFetch(tMat, ivec2(5, row), 0).w;'}
  float q = thick(inner); q = q < 0. ? -q : .006; float kind = floor(q / 10.), t = max(.0006, q - kind * 10.);
  if(liq > .5 && n.y > .6){ vec2 p = w.xz; n = normalize(n + .11 * vec3(sin(p.x * 61. + 2.1 * sin(p.y * 47.)) + .6 * sin(p.y * 90. + p.x * 31.), 0., sin(p.y * 57. + 2.3 * sin(p.x * 43.)) + .6 * sin(p.x * 97. - p.y * 26.))); }
  float nl = dot(n, -uD); vec3 r = refract(uD, n, 1. / ior), o = uD, p = w;
  if(liq > .5) o = r; else if(kind > .5 && kind < 1.5){ vec3 n2 = normalize(n - 2. * dot(n, r) * r); p = w + r * t * 1.5 * abs(dot(n, r)); o = refract(r, -n2, ior); if(dot(o, o) < .1) o = reflect(r, -n2); } else if(kind > 1.5) o = normalize(mix(uD, r, .85 * smoothstep(.35, 1., 1. - nl)));
  float F = .04 + .96 * pow(1. - clamp(nl, 0., 1.), 5.), s = nl <= .01 ? 0. : liq > .5 ? .85 : kind < .5 ? 1. : kind < 1.5 ? .9 : .6; vec3 T = pow(max(tint, vec3(.004)), vec3(liq > .5 ? clamp(t / .055, .45, 1.5) : clamp(t / .007, .55, 2.4)));
  if(uMove > .5){ if(o.y > -.05) s = 0.; float k = o.y < -.05 ? clamp((p.y - base) / -o.y, 0., 2.5) : 0.; p += o * k; T *= (1. - F) * s; } else { T = vec3(-s); p = w; }
  vec4 a = uVPs * vec4(w, 1.); vOld = a.xy; vZ = a.z * .5 + .5; vT = vec4(T, s); gl_Position = vec4((uVPs * vec4(p, 1.)).xy, 0., 1.);
}`;
const FS = `uniform float uMove, uN; varying vec2 vOld; varying vec4 vT; varying float vZ; void main(){ if(vT.a <= 0.) discard; float g = 1.; if(uMove > .5){ vec2 a = dFdx(vOld), b = dFdy(vOld); g = min(6., abs(a.x * b.y - a.y * b.x) * uN * uN * .25); } gl_FragColor = vec4(vT.rgb * g, vZ * .5); }`;
export function makeCaustics(renderer, sun) {
  const S = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), M = {}, one = new Map(), box = new THREE.Box3(), c = new THREE.Vector3(), d = new THREE.Vector3(), z = new THREE.Vector3(); let rt = null; S.matrixWorldAutoUpdate = false; const st = { on: true, drawn: 0 };
  const U = { tMat: shared.tMat, tPose: shared.tPose, uD: { value: d }, uVPs: { value: new THREE.Matrix4() }, uN: { value: 512 } };
  const make = (how, x = {}) => { const mk = (move) => new THREE.ShaderMaterial({ vertexShader: VS(how), fragmentShader: FS, uniforms: { ...U, uBase: { value: 0 }, uMove: { value: move }, uTintOne: { value: new THREE.Color(1, 1, 1) }, uOne: { value: new THREE.Vector2(1.5, 0) }, ...x }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MinEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }); return [mk(0), mk(1)]; };
  const how = (m) => { const x = m.material.userData.x, k = x.batch ? 'batch' : x.mix ? 'mix' : 'one'; if (k !== 'one') return (M[k] ||= make(k)); if (x.page) return null; const s = m.material.userData.spec; let q = one.get(s); if (!q) { const u = m.material.userData.U; if (one.size > 60) { for (const L of one.values()) for (const y of L) y.dispose(); one.clear(); } q = make('one', { uTintOne: u.uTint, uOne: { value: new THREE.Vector2(u.uIor.value, u.uLiq.value) } }); one.set(s, q); } return q; };
  /** list: [mesh, base height or null for merged ones, amount to draw]; boxes: the objects they belong to. */
  function draw(list, boxes) {
    if (!st.on || !list.length || !Q.caus) { shared.uCau.value = 0; return; } const N = Q.caus; if (!rt || rt.width !== N) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    box.makeEmpty(); for (const b of boxes) box.union(b); box.getCenter(c); const R = box.getSize(z).length() / 2 + .06; d.copy(sun.target.position).sub(sun.position).normalize(); cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 0; cam.far = R * 6; cam.position.copy(c).addScaledVector(d, -R * 2); cam.up.set(0, 1, 0); if (Math.abs(d.y) > .99) cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); U.uVPs.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); shared.uCauM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(U.uVPs.value); U.uN.value = N;
    const was = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.autoClear, sh = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.setClearColor(0, 1); renderer.setRenderTarget(rt); renderer.clear(); renderer.autoClear = false;
    for (let pass = 0; pass < 2; pass++) { for (const [m, base, set] of list) { const L = how(m); if (!L) continue; const mat = L[pass], q = new THREE.Mesh(m.geometry, mat); q.frustumCulled = false; q.matrixAutoUpdate = false; q.matrixWorldAutoUpdate = false; q.matrixWorld.copy(m.matrixWorld); q.onBeforeRender = () => { set?.(); if (base !== null) { mat.uniforms.uBase.value = base; mat.uniformsNeedUpdate = true; } }; S.add(q); } renderer.render(S, cam); S.clear(); }
    renderer.setRenderTarget(was); renderer.setClearColor(col, al); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = sh; shared.tCau.value = rt.texture; shared.uCau.value = 1; st.drawn++;
  }
  return { draw, st, get rt() { return rt; } };
}
