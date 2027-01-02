'use strict';
/* LabArms: what a character holds. A bone with extras.socket = { kind: 'gun' | 'sword', dir, up, size, hand } is a place for one of the library's own models:
     gun    the grip comes to the bone, the bore along dir, up is up; the bone "muzzle" under it is moved to the real muzzle, so flash and bolt leave there
     sword  the hilt comes to the bone, the blade along dir; the bone's scale draws it (0: put away)
   Any gun or sword of the library fits; the choice is kept per kind. A file you open can be the sword too ("Use as sword"), which is where swords from other tools go.
   The weapon keeps its own materials, lights and clips: a gun plays its Fire when the muzzle flashes. Blades leave a trail. */
(function () {
  const H = window.LabHost; if (!H) return; const { S, gl, m4, HOOKS, MODELS } = H;
  // grip [y, z] and muzzle [y, z] in the gun's own metres; the rest is worked out from the trigger and the flash
  const GUNS = { tl014_scifi_rifle_long_gray: [[.062, -.27], [.163, .55]], tl015_scifi_rifle_gray_gold: [[.072, -.27], [.195, .55]], tl016_scifi_rifle_double_barrel: [[.075, -.262], [.16, .55]], tl055_plasma_rifle: [[.075, -.05], [.245, .53]], tl021_assault_rifle_black: [[.085, -.15], [.193, .5]], w18_anvilcannon: [[.2, -.265], [.386, .67]], w27_plasmariflepx: [[.2, -.265], [.362, .51]], w29_arcpulse: [[.275, -.106], [.361, .32]], w28_railspear: [[.225, -.31], [.4, .65]], w35_singularityrail: [[.225, -.35], [.357, .65]] };
  const SWORDS = { energysword: [.1, 1.05], runesword: [.19, 1.14], sword: [.14, 1.02], tl056_energy_sword_blue: [.12, .72] };
  const isGun = e => /^(w\d|rifle$|pistol$|cannon$|claw$|spine$|deck$|tl01[456]|tl02[1234]|tl055)/.test(e.id) && e.src, isSword = e => e.id in SWORDS;
  const cache = new Map(), pick = { gun: null, sword: null }; try { Object.assign(pick, JSON.parse(localStorage.getItem('lab-arms') || '{}')); } catch (e) { /* first visit, or no storage here */ }
  async function arm(id) {
    if (cache.has(id)) return cache.get(id); const p = (async () => { const e = MODELS.find(x => x.id === id); if (!e) return null; const a = await H.loadGLTF(await H.entryBuffer(e), e.name, e.ext); e.buf = null; a.entry = e; if (H.materials) { H.materials.autoGlow(a); H.materials.auto(a); } return prep(a, id); })().catch(err => { console.warn('arm', id, err); cache.delete(id); return null; }); cache.set(id, p); return p;
  }
  function prep(a, id) {
    const at = n => { const q = a.nodes.find(x => n.test(x.name)); return q ? [q.world[12], q.world[13], q.world[14]] : null; }, g = GUNS[id], s = SWORDS[id], L = a.max[2] - a.min[2], t = at(/^trigger$/), f = at(/^flash$/);
    if (s) a.hold = { grip: [0, s[0], 0], tip: [0, s[1], 0], len: s[1], base: [0, s[0] + (s[1] - s[0]) * .2, 0] };
    else if (g) a.hold = { grip: [0, ...g[0]], muzzle: [0, ...g[1]], len: L }; else if (a.sword) { const ax = [0, 1, 2].reduce((b, k) => a.max[k] - a.min[k] > a.max[b] - a.min[b] ? k : b, 1), c = a.center.slice(), lo = c.slice(), hi = c.slice(); lo[ax] = a.min[ax]; hi[ax] = a.max[ax]; const l = hi[ax] - lo[ax], q = k => c.map((v, j) => j === ax ? lo[ax] + l * k : v); a.hold = { grip: q(.1), tip: hi, base: q(.28), len: l, axis: ax }; }
    else a.hold = { grip: [0, t ? t[1] - .065 : a.min[1] + .25 * (a.max[1] - a.min[1]), t ? t[2] - .05 : a.min[2] + .3 * L], muzzle: [0, f ? f[1] : a.center[1], a.max[2]], len: L };
    a.hold.r = a.hold.r || thick(a, s || a.sword); a.fire = a.anims.findIndex(c => /^(fire|launch|burst|frost spray)$/i.test(c.name)); return a;
  }
  // how thick the hilt is where the hand goes round it: points close to the grip, seen along the blade
  function thick(a, sword) {
    const g = a.hold.grip, ax = a.hold.axis ?? (sword ? 1 : 2), D = [], L = a.hold.len; if (!sword) return .017 * L; for (const n of a.nodes) { if (n.mesh === undefined) continue; const w = n.skin === undefined ? n.world : null; for (const p of a.meshes[n.mesh]) { const P = p.cpu && p.cpu.pos; if (!P) continue; for (let i = 0; i < P.length; i += 3) { const q = w ? [w[0] * P[i] + w[4] * P[i + 1] + w[8] * P[i + 2] + w[12], w[1] * P[i] + w[5] * P[i + 1] + w[9] * P[i + 2] + w[13], w[2] * P[i] + w[6] * P[i + 1] + w[10] * P[i + 2] + w[14]] : [P[i], P[i + 1], P[i + 2]]; if (Math.abs(q[ax] - g[ax]) > .035 * L) continue; const d = Math.hypot(...[0, 1, 2].filter(k => k !== ax).map(k => q[k] - g[k])); if (d < .07 * L) D.push(d); } } }
    D.sort((x, y) => x - y); return D.length > 8 ? D[Math.floor(D.length * .75)] : .016 * L;
  }
  // fingers close until they touch: how far, from the hand's own table (grip node, extras.fit: [radius, fingers, trigger finger, thumb])
  function fit(T, r) { if (r <= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (r <= T[i][0]) { const u = (r - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return [1, 2, 3].map(k => T[i - 1][k] + (T[i][k] - T[i - 1][k]) * u); } return T[T.length - 1].slice(1); }
  function caps(m) {
    const C = m.gripCap = m.gripCap || new Map(); C.clear(); const G = s => m.nodes.findIndex(n => n.name === 'grip.' + s), far = (i, p) => { const w = m.nodes[m.nodes[i].parent].world; return Math.hypot(w[12] - p[0], w[13] - p[1], w[14] - p[2]); }; if (m._grips === undefined) m._grips = ['L', 'R'].map(G).filter(i => i >= 0 && m.nodes[i].extras && m.nodes[i].extras.fit); if (!m._grips.length) return;
    for (const sl of m.att) { if (!sl.on || !sl.a) continue; const w = m.nodes[sl.node].world, at = [w[12], w[13], w[14]], r = sl.a.hold.r * sl.k; for (const i of m._grips) { const x = m.nodes[i].extras, near = (x.r0 || .085) * 14; if (far(i, at) > near * (sl.s.kind === 'gun' ? 2.2 : 1.5)) continue; const two = sl.s.kind === 'gun' && m.nodes[i].name !== (sl.s.hand || 'grip.R'); C.set(i, fit(x.fit, two ? r * 1.7 : r)); } }
  }
  // ---- putting it in place: called for the character after every pose (viewer: updateWorld)
  const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function frame(z, y) { z = nrm(z); const x = nrm(crs(y, z)); y = crs(z, x); return [x, y, z]; }
  function mount(slot, a) {      // weapon space -> bone space
    const s = slot.s, k = s.size / a.hold.len, gun = s.kind === 'gun', A = gun ? frame([0, 0, 1], [0, 1, 0]) : a.hold.axis === 2 ? frame([0, 0, 1], [1, 0, 0]) : a.hold.axis === 0 ? frame([1, 0, 0], [0, 0, 1]) : frame([0, 1, 0], [1, 0, 0]), B = frame(s.dir, s.up), M = m4.create(), g = a.hold.grip;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) { let v = 0; for (let i = 0; i < 3; i++) v += B[i][r] * A[i][c]; M[c * 4 + r] = v * k; } const th = s.palm && a.hold.r ? a.hold.r * k - (s.r0 || 0) : 0; for (let r = 0; r < 3; r++) M[12 + r] = -(M[r] * g[0] + M[4 + r] * g[1] + M[8 + r] * g[2]) + (s.palm && s.r0 ? s.palm[r] * th : 0); slot.M = M; slot.k = k;
  }
  const mul = (M, p) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
  function place(m) {
    for (const sl of m.att) { const a = sl.a; if (!a) { sl.on = false; continue; } const n = m.nodes[sl.node], W = n.world, sc = Math.hypot(W[0], W[1], W[2]); sl.on = sc > 0.02 && S.arms !== false; if (!sl.on) { sl.trail.length = 0; continue; }
      a.base = a.base || m4.create(); m4.mul(a.base, W, sl.M); a.viewK = sl.k * sc; let p = a.rest;
      if (sl.flash >= 0) { const t = m.cur.t, r = m.rest.t, i = sl.flash * 3, lit = Math.abs(t[i] - r[i]) + Math.abs(t[i + 1] - r[i + 1]) + Math.abs(t[i + 2] - r[i + 2]) > 1e-4; if (lit && !sl.lit) sl.ft = S.time; sl.lit = lit; }
      if (a.fire >= 0 && sl.ft !== undefined && S.time >= sl.ft && S.time - sl.ft < a.anims[a.fire].dur) { H.sampleClip(a, a.anims[a.fire], S.time - sl.ft, a.poseA); p = a.poseA; }
      a.cur = p; H.updateWorld(a); }
    caps(m);
  }
  let stamp = 0;
  async function setup(m) {
    m.att = null; stamp++; const my = stamp, L = []; m.nodes.forEach((n, i) => { const s = n.extras && n.extras.socket; if (s) L.push({ node: i, s, trail: [], on: false, flash: s.kind === 'gun' ? m.nodes.findIndex(x => x.name === (s.flash || 'flash')) : -1, muzzle: m.nodes.findIndex(x => x.name === 'muzzle' && x.parent === i) }); }); show(m, L); if (!L.length) return; m.att = L;
    const ids = L.map(sl => { const id = pick[sl.s.kind] || sl.s.model; return MODELS.some(e => e.id === id) ? id : sl.s.model; }); ids.forEach(arm);      // all at once
    for (const sl of L) { let id = pick[sl.s.kind] || sl.s.model; if (!MODELS.some(e => e.id === id)) id = sl.s.model; if (sl.s.kind === 'sword' && user) { put(m, sl, user); continue; } const a = await arm(id); if (my !== stamp || S.model !== m) return; if (a) put(m, sl, twin(a, L, sl)); }
  }
  function twin(a, L, sl) {      // the same weapon twice: one set of buffers, two sets of bones
    if (!L.some(o => o !== sl && o.a && (o.a === a || o.a.twin === a))) return a; const t = Object.assign({}, a, { twin: a, nodes: a.nodes.map(n => ({ ...n, world: m4.create(), local: m4.create() })), base: null, skins: a.skins.map(s => ({ ...s, data: new Float32Array(s.data.length), tdata: new Float32Array(s.tdata.length), tex: H.tex2D(4, s.joints.length, null, { internal: gl.RGBA32F, type: gl.FLOAT, min: gl.NEAREST, mag: gl.NEAREST, wrap: gl.CLAMP_TO_EDGE }) })) }); t.skins.forEach(s => { s.soft = 0; s.tdata = s.data; }); return t;
  }
  function put(m, sl, a) {
    sl.a = a; mount(sl, a); if (sl.muzzle >= 0 && a.hold.muzzle) { const p = mul(sl.M, a.hold.muzzle), k = sl.muzzle * 3; for (const P of [m.rest]) { P.t[k] = p[0]; P.t[k + 1] = p[1]; P.t[k + 2] = p[2]; } }
    const t = new Set(cache.size > 6 ? [...cache.keys()].slice(0, cache.size - 6) : []); for (const id of t) { const q = cache.get(id); q.then(x => { if (x && !(S.model && S.model.att || []).some(o => o.a === x || (o.a && o.a.twin === x))) { cache.delete(id); H.disposeModel(x); } }); }
  }
  let user = null;
  function useSword(a) { a.sword = true; user = prep(a, ''); if (S.model && S.model.att) setup(S.model); }
  // ---- the trail of a blade: where its edge was in the last moments, as a ribbon of light
  const prog = (() => { const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; }; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, `#version 300 es
layout(location=0) in vec3 a_p; layout(location=1) in vec2 a_q; uniform mat4 u_vp; out vec2 q; void main(){ q=a_q; gl_Position=u_vp*vec4(a_p,1.0); }`)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision mediump float; in vec2 q; uniform vec3 u_c; out vec4 o; void main(){ float e=smoothstep(0.0,0.55,q.x)*q.x, a=q.y*q.y*e, hot=smoothstep(0.82,1.0,q.x)*q.y; o=vec4(u_c*a*1.1+vec3(1.0)*hot*hot*0.55,a*0.35); }`)); gl.linkProgram(p); return { p, vp: gl.getUniformLocation(p, 'u_vp'), c: gl.getUniformLocation(p, 'u_c') }; })();
  const vao = gl.createVertexArray(), vb = gl.createBuffer(), LIFE = 0.17, V = new Float32Array(5 * 2 * 400); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindVertexArray(null);
  let clock = 0;
  HOOKS.pose.push((m, dt) => { clock += S.anim.playing ? dt : 0; if (!m.att) return; for (const sl of m.att) { if (sl.s.kind !== 'sword' || !sl.on || !sl.a || dt <= 0) continue; const h = sl.a.hold, b = mul(sl.a.base, h.base), t = mul(sl.a.base, h.tip), T = sl.trail, l = T[T.length - 1]; if (l && (clock - l.t > 0.12 || clock < l.t)) T.length = 0; const v = l ? Math.hypot(t[0] - l.p[0], t[1] - l.p[1], t[2] - l.p[2]) / Math.max(dt, 1e-3) / sl.s.size : 0; T.push({ t: clock, b, p: t, v }); while (T.length && clock - T[0].t > LIFE) T.shift(); } });
  const cr = (a, b, c, d, u) => a.map((_, i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u));
const GLOW = { runesword: [.75, .35, 1], sword: [.75, .85, 1] };
  function colour(m, sl) { const e = sl.a && sl.a.entry; if (m.entry && m.entry.bladeColor) return m.entry.bladeColor; if (e) return GLOW[e.id] || [.15, .62, 1]; const f = (m._fx || []).find(f => f.type === 'muzzle'); return (m.entry && m.entry.fxColor && f && f.color) || [.15, .62, 1]; }
  HOOKS.draw.push(({ vp, m }) => {
    if (!m || !m.att || S.fx === false || S.mode !== 'view') return; for (const sl of m.att) { const T = sl.trail; if (!sl.on || T.length < 3) continue; let n = 0; const D = 5;
      for (let i = 0; i < T.length - 1; i++) { const A = T[Math.max(0, i - 1)], B = T[i], C = T[i + 1], E = T[Math.min(T.length - 1, i + 2)]; for (let k = 0; k < D + (i === T.length - 2 ? 1 : 0); k++) { if (n + 2 > V.length / 5) break; const u = k / D, b = cr(A.b, B.b, C.b, E.b, u), p = cr(A.p, B.p, C.p, E.p, u), age = 1 - (clock - (B.t + (C.t - B.t) * u)) / LIFE, w = Math.min(1, Math.max(0, ((B.v + (C.v - B.v) * u) - 2.2) / 5)) * Math.max(0, age); V.set([b[0], b[1], b[2], 0, w, p[0], p[1], p[2], 1, w], n * 5); n += 2; } }
      if (n < 4) continue; gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.vp, false, vp); gl.uniform3fv(prog.c, colour(m, sl)); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V, 0, n * 5); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n); gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); } });
  // ---- choosing: in Animate, under Live
  function show(m, L) {
    const box = document.getElementById('arms'); if (!box) return; box.textContent = ''; box.hidden = !L.length; if (!L.length) return;
    for (const kind of ['gun', 'sword']) { const sl = L.find(s => s.s.kind === kind); if (!sl) continue; const row = document.createElement('div'); row.className = 'row'; row.style.gridTemplateColumns = '92px 1fr'; const lab = document.createElement('label'); lab.textContent = kind === 'gun' ? 'Gun' : 'Sword'; lab.htmlFor = 'arm-' + kind; const sel = document.createElement('select'); sel.className = 'lab-select'; sel.id = 'arm-' + kind;
      const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); }; add('', 'Its own (' + ((MODELS.find(e => e.id === sl.s.model) || {}).name || '?') + ')'); for (const e of MODELS) if (kind === 'gun' ? isGun(e) : isSword(e)) add(e.id, e.name); if (kind === 'sword') add('*file', user ? 'Your file (' + user.name + ')' : 'From a file (.glb)…'); sel.value = kind === 'sword' && user ? '*file' : pick[kind] || '';
      sel.addEventListener('change', () => { if (sel.value === '*file') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.glb'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { useSword(await H.loadGLTF(await f.arrayBuffer(), f.name.replace(/\.glb$/i, ''))); } catch (e) { H.toast('That file could not be used as a sword (' + e.message + ').', 5000); } }; inp.click(); return; } if (kind === 'sword') user = null; pick[kind] = sel.value || null; try { localStorage.setItem('lab-arms', JSON.stringify(pick)); } catch (e) { /* kept for this visit only */ } setup(m); }); row.append(lab, sel); box.append(row); }
  }
  window.LabArms = { place, setup, arm, useSword, GUNS, SWORDS, get clock() { return clock; } }; HOOKS.model.push(setup); if (S.model) setup(S.model);
})();
