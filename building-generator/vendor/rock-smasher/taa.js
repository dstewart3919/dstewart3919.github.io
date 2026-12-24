// Temporal anti-aliasing: the camera shifts by a fraction of a pixel each frame and the frames are blended.
// Last frame's picture is reprojected with the depth buffer (so orbiting the camera stays sharp), sampled
// with a Catmull-Rom filter, and clamped to the colours around each pixel so moving pieces don't smear.
// Building generator addition: `scale` draws the scene into part of the target (fewer pixels) while the history stays at full size,
// so detail builds back up over a few frames and nothing is reallocated.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const JIT = Array.from({ length: 8 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);

const RESOLVE = {
  uniforms: { tCur: { value: null }, tDepth: { value: null }, tHist: { value: null }, invVP: { value: new THREE.Matrix4() }, prevVP: { value: new THREE.Matrix4() }, texel: { value: new THREE.Vector2() }, valid: { value: 0 }, feedback: { value: .9 }, sc: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
uniform sampler2D tCur, tDepth, tHist; uniform mat4 invVP, prevVP; uniform vec2 texel; uniform float valid, feedback, sc; varying vec2 vUv;
vec3 toY(vec3 c){ return vec3(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
vec3 fromY(vec3 c){ return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
// blend in a compressed range so a single bright sparkle can't leave a trail
vec3 tm(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 itm(vec3 c){ return c / max(1e-4, 1.0 - max(c.r, max(c.g, c.b))); }
vec3 histCR(vec2 uv){
  vec2 sp = uv / texel, tp = floor(sp - 0.5) + 0.5, f = sp - tp;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
  vec2 t0 = (tp - 1.0) * texel, t3 = (tp + 2.0) * texel, t12 = (tp + w2 / w12) * texel;
  vec3 r = texture2D(tHist, vec2(t12.x, t0.y)).rgb * w12.x * w0.y + texture2D(tHist, vec2(t0.x, t12.y)).rgb * w0.x * w12.y + texture2D(tHist, t12).rgb * w12.x * w12.y
         + texture2D(tHist, vec2(t3.x, t12.y)).rgb * w3.x * w12.y + texture2D(tHist, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
  return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
}
vec2 at(vec2 o){ return clamp(vUv * sc + o, texel * 0.5, vec2(sc) - texel * 0.5); }
void main(){
  vec3 cur = tm(texture2D(tCur, at(vec2(0.0))).rgb), m1 = vec3(0.0), m2 = vec3(0.0); float d = 1.0;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 o = vec2(float(i), float(j)) * texel; vec3 s = toY(tm(texture2D(tCur, at(o)).rgb)); m1 += s; m2 += s * s;
    d = min(d, texture2D(tDepth, at(o)).x);   // nearest depth around the pixel keeps edges of near objects clean
  }
  vec4 w = invVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); w /= w.w;
  vec4 pp = prevVP * w; vec2 puv = pp.xy / pp.w * 0.5 + 0.5;
  if(valid < 0.5 || puv.x < 0.0 || puv.y < 0.0 || puv.x > 1.0 || puv.y > 1.0){ gl_FragColor = vec4(itm(cur), 1.0); return; }
  vec3 mu = m1 / 9.0, sg = sqrt(max(m2 / 9.0 - mu * mu, 0.0));
  vec3 h = clamp(toY(tm(histCR(puv))), mu - 1.25 * sg, mu + 1.25 * sg);
  float fb = mix(feedback, 0.75, clamp(length((puv - vUv) / texel) / 24.0, 0.0, 1.0));   // fast motion leans on the new frame
  gl_FragColor = vec4(itm(max(fromY(mix(toY(cur), h, fb)), 0.0)), 1.0);
}`,
};

export class TAAPass extends Pass {
  constructor(scene, camera) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = true; this.frame = 0; this.scale = 1; this.valid = false; this.cur = 0;
    const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); this.sceneRT.depthTexture = new THREE.DepthTexture(1, 1);
    this.hist = [new THREE.WebGLRenderTarget(1, 1, opt), new THREE.WebGLRenderTarget(1, 1, opt)];
    this.mat = new THREE.ShaderMaterial(RESOLVE); this.quad = new FullScreenQuad(this.mat);
    // output copy with a light sharpen (not fed back into the history, so it never builds up)
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, texel: this.mat.uniforms.texel, sharp: { value: .45 } }, vertexShader: RESOLVE.vertexShader,
      fragmentShader: `uniform sampler2D t; uniform vec2 texel; uniform float sharp; varying vec2 vUv;
vec3 tm(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b))); } vec3 itm(vec3 c){ return c / max(1e-4, 1.0 - max(c.r, max(c.g, c.b))); }
void main(){ vec3 c = tm(texture2D(t, vUv).rgb), a = tm(texture2D(t, vUv + vec2(texel.x, 0.0)).rgb), b = tm(texture2D(t, vUv - vec2(texel.x, 0.0)).rgb), d = tm(texture2D(t, vUv + vec2(0.0, texel.y)).rgb), e = tm(texture2D(t, vUv - vec2(0.0, texel.y)).rgb);
  vec3 lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e)));
  gl_FragColor = vec4(itm(clamp(c + sharp * (4.0 * c - a - b - d - e) * 0.25 * 1.6, lo, hi)), 1.0); }` }));
    this.vp = new THREE.Matrix4(); this.prevVP = new THREE.Matrix4();
  }
  reset() { this.valid = false; }
  setSize(w, h) { this.w = w; this.h = h; this.sceneRT.setSize(w, h); for (const r of this.hist) r.setSize(w, h); this.mat.uniforms.texel.value.set(1 / w, 1 / h); this.valid = false; }
  render(renderer, writeBuffer) {
    const cam = this.camera, u = this.mat.uniforms; cam.updateMatrixWorld();
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const sc = Math.max(.25, Math.min(1, this.scale)), sw = Math.max(1, Math.round(this.w * sc)), sh = Math.max(1, Math.round(this.h * sc)); this.sceneRT.viewport.set(0, 0, sw, sh); this.sceneRT.scissor.set(0, 0, sw, sh); this.sceneRT.scissorTest = sc < 1; u.sc.value = sc;
    const [jx, jy] = JIT[this.frame++ % JIT.length], P = cam.projectionMatrix.elements;
    P[8] += 2 * jx / sw; P[9] += 2 * jy / sh; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    renderer.setRenderTarget(this.sceneRT); renderer.render(this.scene, cam);
    cam.updateProjectionMatrix();   // take the jitter back out, so picking and controls see the true camera
    u.tCur.value = this.sceneRT.texture; u.tDepth.value = this.sceneRT.depthTexture; u.tHist.value = this.hist[this.cur].texture;
    u.invVP.value.copy(this.vp).invert(); u.prevVP.value.copy(this.prevVP); u.valid.value = this.valid ? 1 : 0;
    const out = this.hist[this.cur ^ 1]; renderer.setRenderTarget(out); this.quad.render(renderer);
    this.copy.material.uniforms.t.value = out.texture; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.copy.render(renderer);
    this.cur ^= 1; this.prevVP.copy(this.vp); this.valid = true;
  }
}
