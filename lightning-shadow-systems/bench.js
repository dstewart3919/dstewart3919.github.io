// Shadow test: same scene, same three cameras, every technique and map size, scored against ray tracing.
const BENCH = (() => {
if (ENG.fail) return null;
const { gl } = ENG, W = 480, H = 360;
const VIEWS = [
 { id: 'line', n: 'Shadow lines', c: { tg: [0, 0, 3.7], yaw: 0, pit: 50, dist: 4.4 } },
 { id: 'cast', n: 'On other objects', c: { tg: [.55, .75, .1], yaw: 0, pit: 20, dist: 6.4 } },
 { id: 'foot', n: 'Contact at the feet', c: { tg: [1, .15, 1.45], yaw: 14, pit: 32, dist: 2.3 } }];
const LIGHTS = { sharp: { n: 'Real sun (sharp)', size: .27 }, soft: { n: 'Soft light', size: 3 } };
const SIZES = [512, 1024, 2048, 4096].filter(n => n <= ENG.maxMap);
const ggx = L.find(x => x.id === 'ggx'), ref = S.find(x => x.id === 'rtsoft'), none = S.find(x => x.id === 'none');
const SKIP = { cloudsh: 'Adds clouds', smoke: 'Adds smoke', parallax: 'Changes the floor', colored: 'Only differs behind glass', modulated: 'Tints the finished picture', bsm: 'Adds smoke', fom: 'Adds smoke', avsm: 'Adds smoke', hairdeep: 'Needs hair', hairvox: 'Needs hair' }, RAYS = ['rtsoft', 'rtglass', 'rthard', 'rtdenoise'];
const isLamp = s => !!s.light && s.light !== 'sun';
const TESTED = S.filter(s => !SKIP[s.id] && s.id !== 'none');
const base = d => (d.p || []).map(p => p[1] === 'btn' ? 0 : p[1] === 'bool' ? +p[2] : p[3]);
const hasMap = s => (s.p || []).some(p => p[4] === 'res');
const sizesOf = s => hasMap(s) ? SIZES : [0];
function vals(s, size) { const v = base(s); (s.p || []).forEach((p, i) => { if (p[4] === 'res' && size) v[i] = Math.log2(size / 256); if (/^(Tint|Show)/.test(p[0]) && p[1] === 'bool') v[i] = 0; }); return v; }
const lampL = {}; const light = s => s.light && s.light !== 'sun' ? lampL[s.light] ||= { ...ggx, id: 'ggx_' + s.light, light: s.light, night: .8 } : ggx;
const st = k => ({ az: 310, el: 38, size: LIGHTS[k].size, br: 1, still: true });
let rgba = null, rf = null; const buf = new Uint8Array(W * H * 4);
const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function begin(w = W, h = H) { ENG.vsm.budget = 1e9; ENG.setScene('bench'); ENG.resize(w, h); }
function side(s, size, l) { return { l: l || light(s), s, pl: base(ggx), ps: vals(s, size), x0: 0, x1: 1 }; }
// average n frames of one camera into the picture buffer
function shoot(sd, lk, view, n, mode) { ENG.fitAtlas([sd]); ENG.U.uView = mode; ENG.U.uTime = 5; const [w, h] = ENG.size; for (let i = 0; i < n; i++) { ENG.setCamera(VIEWS[view].c, w / h, hal(i % 64 + 1, 2) - .5, hal(i % 64 + 1, 3) - .5); ENG.U.uFrame = i; if (!ENG.drawSide(st(lk), sd, 1 / (i + 1), 5)) return false; } return true; }
function read() { if (!rgba) { rgba = ENG.tex2(W, H, gl.RGBA8); rf = ENG.fbo([rgba]); } ENG.raster(false); gl.bindFramebuffer(gl.FRAMEBUFFER, rf); gl.viewport(0, 0, W, H); if (ENG.use(ENG.pass('copy', `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`, FS_COPY), { tSrc: ENG.T.tHdr })) ENG.tri(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); const o = new Float32Array(W * H); for (let i = 0; i < o.length; i++) o[i] = buf[i * 4] / 255; return o; }
const rms = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / a.length); };
const refs = {}; // ray-traced picture and the error of having no shadow at all, per light and camera
function getRef(lk, v, l) { const k = lk + v + l.id; if (refs[k]) return refs[k]; shoot({ ...side(ref, 0, l), ps: [4] }, lk, v, 96, 5); const r = read(); shoot(side(none, 0, l), lk, v, 16, 5); return refs[k] = { r, n: rms(read(), r) }; }
function prep(s, lk) { if (s.id !== 'baked' && s.id !== 'dfmap') return; ENG.rebake(); shoot(side(s, 0), lk, 0, 82, 5); }
// 100 = same as ray tracing, 0 = no better than having no shadow
function score(s, size, lk) { begin(); prep(s, lk); return VIEWS.map((_, v) => { const l = light(s), R = getRef(lk, v, l); if (!shoot(side(s, size), lk, v, s.acc ? 24 : 8, 5)) return 0; return Math.max(0, Math.round(1000 * (1 - rms(read(), R.r) / R.n)) / 10); }); }
const px = new Uint8Array(4); const flush = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, ENG.F.hdr); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); };
// milliseconds for a whole frame, drawn until enough time has passed to trust the clock
function time(s, size, budget = 90, w = 960, h = 720) { begin(w, h); if (s.id === 'dfmap') prep(s, 'soft'), begin(w, h); ENG.vsm.always = true; const sd = side(s, size); shoot(sd, 'soft', 1, 2, 0); flush(); let n = 0, t0 = performance.now(), t = 0; do { shoot(sd, 'soft', 1, 2, 0); flush(); n += 2; t = performance.now() - t0; } while (t < budget && n < 400); ENG.vsm.always = false; return t / n; }
// shaded photo into a 2D canvas
function photo(c, s, size, lk, v, n) { begin(); prep(s, lk); const sd = side(s, size); shoot(sd, lk, v, n || (s.acc ? 40 : 16), 0); ENG.cv.width = W; ENG.cv.height = H; ENG.post({}, [sd], W, H); c.width = W; c.height = H; c.getContext('2d').drawImage(ENG.cv, 0, 0); }
return { VIEWS, LIGHTS, SIZES, TESTED, RAYS, isLamp, SKIP, sizesOf, hasMap, score, time, photo, none, ref, W, H, vals };
})();
// Bounced light, scored on the finished picture against a long path trace. 0 = direct light only.
if (BENCH) BENCH.gi = (() => { const W = 360, H = 270, sun = { az: 80, el: 42, size: 3, br: 1, still: true }, V2 = [{ tg: [0, 2.3, 0], yaw: 5, pit: 4, dist: 12.2 }, { tg: [-.6, 1.2, -.4], yaw: 24, pit: 14, dist: 6.4 }], { gl } = ENG, S0 = S.find(s => s.id === 'rtsoft'); const buf = new Float32Array(W * H * 4);
 const val = d => (d.p || []).map(p => p[1] === 'btn' ? 0 : p[1] === 'bool' ? +p[2] : p[3]);
 function shot(l, v, n) { ENG.setScene('room'); ENG.resize(W, H); ENG.vsm.budget = 1e9; const sd = { l, s: S0, pl: val(l), ps: [2], x0: 0, x1: 1 }; ENG.fitAtlas([sd]); ENG.U.uView = 0; ENG.U.uTime = 5; const h = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; for (let i = 0; i < n; i++) { ENG.setCamera(V2[v], W / H, h(i % 64 + 1, 2) - .5, h(i % 64 + 1, 3) - .5); ENG.U.uFrame = i; ENG.drawSide(sun, sd, 1 / (i + 1), 5); } gl.bindFramebuffer(gl.FRAMEBUFFER, ENG.F.hdr); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, buf); const o = new Float32Array(W * H * 3); for (let i = 0, k = 0; i < buf.length; i++) if (i % 4 < 3) o[k++] = Math.pow(buf[i] / (1 + buf[i]), 1 / 2.2); return o; }
 const ref = [], base = [], rms = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / a.length); }; const zero = { ...L.find(x => x.id === 'ambient'), id: 'amb0', p: [['Level', 0, 2, 0, .01]] };
 return { shot, score(l, n) { return V2.map((_, v) => { ref[v] ||= shot(L.find(x => x.id === 'pt'), v, 900); base[v] ||= rms(shot(zero, v, 24), ref[v]); return Math.round(1000 * (1 - rms(shot(l, v, n), ref[v]) / base[v])) / 10; }); } }; })();
