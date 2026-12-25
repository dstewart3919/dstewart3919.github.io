// What the camera cannot see. The depth of the last picture is boiled down to a coarse grid that keeps the farthest point of
// each cell, and is read back without waiting. A thing whose whole box lies behind that is hidden, and need not be drawn.
import * as THREE from 'three';

const PACK = 'vec4 pk(float d){ vec3 e = fract(d * vec3(1., 255., 65025.)); e -= e.yzz * vec3(1. / 255., 1. / 255., 0.); return vec4(e, 1.); } float un(vec4 e){ return dot(e.rgb, vec3(1., 1. / 255., 1. / 65025.)); }';
const A = `uniform sampler2D tD; uniform vec2 uS; ${PACK} void main(){ ivec2 p = ivec2(gl_FragCoord.xy) * 4, m = ivec2(uS) - 1; float d = 0.; for(int y = 0; y < 4; y++) for(int x = 0; x < 4; x++) d = max(d, texelFetch(tD, min(p + ivec2(x, y), m), 0).x); gl_FragColor = pk(min(d, .99999)); }`;
const B = `uniform sampler2D tD; uniform vec2 uS, uG; ${PACK} void main(){ vec2 c = floor(gl_FragCoord.xy); ivec2 a = ivec2(floor(c * uS / uG)), b = min(ivec2(ceil((c + 1.) * uS / uG)), ivec2(uS)); float d = 0.; for(int y = 0; y < 24; y++){ if(a.y + y >= b.y) break; for(int x = 0; x < 24; x++){ if(a.x + x >= b.x) break; d = max(d, un(texelFetch(tD, a + ivec2(x, y), 0))); } } gl_FragColor = pk(min(d, .99999)); }`;
export function makeSight(renderer, post) {
  const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }, one = new THREE.WebGLRenderTarget(4, 4, o), two = new THREE.WebGLRenderTarget(4, 4, o), mA = post.sh(A, { tD: null, uS: new THREE.Vector2() }), mB = post.sh(B, { tD: null, uS: new THREE.Vector2(), uG: new THREE.Vector2() }), gl = renderer.getContext();
  let buf = null, len = 0, sync = null, last = 0, W = 64, H = 40; const vp = new THREE.Matrix4(), v = new THREE.Vector4(); let near = .1, far = 10; const st = { on: true, hidden: 0 };
  /** Start reading the depth of the picture just drawn, seen with this projection. */
  function ask(depth, w, h, cam, now, gap = 120) {
    if (!st.on || sync || now - last < gap) return false; last = now; const a = Math.ceil(w / 4), b = Math.ceil(h / 4), gw = w >= h ? 64 : 36, gh = w >= h ? 40 : 64; if (one.width !== a || one.height !== b) one.setSize(a, b); if (two.width !== gw || two.height !== gh) two.setSize(gw, gh); W = gw; H = gh;
    mA.uniforms.tD.value = depth; mA.uniforms.uS.value.set(w, h); post.run(mA, one); mB.uniforms.tD.value = one.texture; mB.uniforms.uS.value.set(a, b); mB.uniforms.uG.value.set(gw, gh); post.run(mB, two); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); near = cam.near; far = cam.far;
    renderer.setRenderTarget(two); if (buf) gl.deleteBuffer(buf); buf = gl.createBuffer(); len = gw * gh * 4; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, len, gl.STREAM_READ); gl.readPixels(0, 0, gw, gh, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.setRenderTarget(null); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return true;
  }
  let raw = null, grid = null;
  /** Has an answer come? Then test(box corners) tells what is hidden. */
  function answer() { if (!sync) return false; const s = gl.clientWaitSync(sync, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return false; gl.deleteSync(sync); sync = null; if (s === gl.WAIT_FAILED) return false; if (!raw || raw.length !== len) { raw = new Uint8Array(len); grid = new Float32Array(len / 4); } gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, raw); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); for (let i = 0; i < grid.length; i++) { const d = (raw[i * 4] + raw[i * 4 + 1] / 255 + raw[i * 4 + 2] / 65025) / 255; grid[i] = d > .9999 ? 1e9 : near * far / (far - d * (far - near)); } return true; }
  /** Is this box, in the space of a matrix, wholly behind what was drawn? extra: cells of margin for a moving view. */
  function covered(b, m, extra = 1) {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, w0 = 1e9; for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.hi[0] : b.lo[0], i & 2 ? b.hi[1] : b.lo[1], i & 4 ? b.hi[2] : b.lo[2], 1).applyMatrix4(m).applyMatrix4(vp); if (v.w < near * 1.5) return false; const x = v.x / v.w, y = v.y / v.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (v.w < w0) w0 = v.w; }
    if (x0 < -1 || y0 < -1 || x1 > 1 || y1 > 1) return false; const a = Math.max(0, Math.floor((x0 * .5 + .5) * W) - extra), c = Math.min(W - 1, Math.floor((x1 * .5 + .5) * W) + extra), d = Math.max(0, Math.floor((y0 * .5 + .5) * H) - extra), e = Math.min(H - 1, Math.floor((y1 * .5 + .5) * H) + extra), z = w0 * .995 - .004; for (let y = d; y <= e; y++) for (let x = a; x <= c; x++) if (grid[y * W + x] > z) return false; return true;
  }
  return { ask, answer, covered, st, vp, get waiting() { return !!sync; } };
}
