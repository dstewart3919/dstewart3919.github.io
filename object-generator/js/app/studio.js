// Light and surroundings: a soft studio environment for reflections, a sun with shadows, a floor that takes any surface.
import * as THREE from 'three';
import { unfilm } from './post.js';
export const MOODS = {
  studio: { n: 'Studio', top: '#b9bcc2', hor: '#a3a5a9', low: '#5d5a57', sun: '#fff1dd', si: 2.2, env: .75, panels: 7, dir: [.55, 1, .65], bg: '#6c6e72', glow: .9, soft: .05, floor: .56 },
  day: { n: 'Daylight', top: '#6fa3d8', hor: '#dbe6ec', low: '#8b8574', sun: '#fff3da', si: 3.6, env: .85, panels: 0, dir: [.5, .9, .35], bg: '#b9cbd6', glow: .5, soft: .014, floor: .5 },
  evening: { n: 'Evening', top: '#39405e', hor: '#e0915d', low: '#3b2f2c', sun: '#ffbd8a', si: 2.4, env: .7, panels: 1, dir: [.8, .38, .45], bg: '#6b4c46', glow: 1.3, soft: .02, floor: .8 },
  night: { n: 'Lamps on', top: '#26304a', hor: '#3a4560', low: '#241f1b', sun: '#9fb4e6', si: 1, env: .6, panels: .9, dir: [-.5, 1, .5], bg: '#1b202c', glow: 1.7, soft: .035, floor: 1 },
};
const lin = (h) => new THREE.Color(h).toArray();
/** The light all round: a sky gradient and bright panels, in linear colour. */
export function surroundings(m) { const P = [], pn = (x, y, z, w, h, k, c = '#ffffff') => P.push({ p: [x, y, z], w, h, c: lin(c).map((v) => v * k) }); if (m.panels) { const k = m.panels; pn(0, 7, 0, 6, 4, k * 1.5); pn(-6, 3, 3, 2.4, 6, k * 1.3); pn(6, 2.5, 2, 1.4, 5, k * .9, '#fff0dc'); pn(2, 3, -7, 7, 1.2, k * .5); } else pn(5, 6, 4, 1.6, 1.6, 22, '#fff2d6'); return { top: lin(m.top), hor: lin(m.hor), low: lin(m.low), panels: P }; }
const skyAt = (e, y) => { const t = y > 0 ? Math.pow(y, .55) : Math.min(1, -y * 5), b = y > 0 ? e.top : e.low; return e.hor.map((v, i) => v + (b[i] - v) * t); };
export function makeStudio(renderer, scene, { size = 2048, hdr = false } = {}) {
  const pm = new THREE.PMREMGenerator(renderer), sun = new THREE.DirectionalLight(0xffffff, 3), S = size; sun.castShadow = true; sun.shadow.mapSize.set(S, S); sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; sun.shadow.radius = 3; scene.add(sun, sun.target); let rt = null; const cache = {};
  const build = (m) => {
    const s = new THREE.Scene(), e = surroundings(m), g = new THREE.SphereGeometry(10, 32, 24), c = [], p = g.attributes.position; for (let i = 0; i < p.count; i++) c.push(...skyAt(e, p.getY(i) / 10)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const q of e.panels) { const a = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...q.c), side: THREE.DoubleSide })); a.position.set(...q.p); a.lookAt(0, 0, 0); s.add(a); }
    const t = pm.fromScene(s, .02); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
  };
  return { sun, mood: 'studio', set(id) { const m = MOODS[id]; this.mood = id; rt = cache[id] ||= build(m); scene.environment = rt.texture; const bg = hdr ? unfilm(m.bg) : new THREE.Color(m.bg); scene.background = bg; scene.fog = new THREE.Fog(0, hdr ? 20 : 14, hdr ? 90 : 60); scene.fog.color.copy(bg); sun.color.set(m.sun); sun.intensity = m.si; this.m = m; }, fit(size, centre) { const m = this.m, R = Math.max(.12, size * .75), d = new THREE.Vector3(...m.dir).normalize(); sun.target.position.copy(centre); sun.position.copy(centre).addScaledVector(d, R * 4); const c = sun.shadow.camera; c.left = c.bottom = -R * 1.35; c.right = c.top = R * 1.35; c.near = R * .5; c.far = R * 8; c.updateProjectionMatrix(); sun.shadow.normalBias = R * .006; sun.shadow.needsUpdate = true; } };
}
/** Soft contact shade under an object: a blurred radial patch per part footprint, drawn once. */
export function contactTexture(parts, R, N = 128) {
  const h = new Float32Array(N * N), put = (x, z, w) => { const i = Math.round((x / R * .5 + .5) * N), j = Math.round((z / R * .5 + .5) * N); if (i >= 0 && j >= 0 && i < N && j < N) h[j * N + i] = Math.max(h[j * N + i], w); };
  for (const p of parts) for (let t = 0; t < p.nTri; t++) { const o = t * 36, s = p.soup, y = Math.min(s[o + 1], s[o + 13], s[o + 25]); if (y > R * .5) continue; const w = Math.max(0, 1 - y / (R * .3)) ** 2; if (w < .02) continue; const n = Math.min(24, 2 + Math.ceil(Math.max(Math.hypot(s[o] - s[o + 12], s[o + 2] - s[o + 14]), Math.hypot(s[o] - s[o + 24], s[o + 2] - s[o + 26])) / R * N * .6)); for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, v = b / n, q = 1 - u - v; put(s[o] * q + s[o + 12] * u + s[o + 24] * v, s[o + 2] * q + s[o + 14] * u + s[o + 26] * v, w); } }
  let a = h; for (let pass = 0; pass < 3; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(N * N), r = 3; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) { const X = x + dx * k, Y = y + dy * k; if (X >= 0 && Y >= 0 && X < N && Y < N) s += a[Y * N + X]; } b[y * N + x] = s / (2 * r + 1); } a = b; }
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) d[i * 4 + 3] = Math.min(1, a[i] * 1.25) * 190; const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
