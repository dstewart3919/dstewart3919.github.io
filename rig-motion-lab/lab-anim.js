'use strict';
/* LabAnim: how clips are played. The viewer hands it the time step; it returns the finished pose.
   Order of work, every frame:
     base        one clip, or Pace: Idle, Walk, Trot, Run mixed by speed with their footsteps in step, steps stretched to fit the speed
     change      a new clip: the old movement coasts on and slows down while the new one fades in ("dead blending"); a walk into a run keeps the same foot down instead
     on top      a second clip laid over the upper body, or over the parts only it moves (guns, doors, flaps)
     steps       feet moved along their line to fit the stride, legs solved again
     look        head and neck turn to the camera
     hits        a push at a bone, sprung
     springs     feathers, tails, aerials: late, and they settle
     alive       flesh and breath: skin.extras.alive, and the small bones src/motion/anatomy.py puts in the skin (half, bulge, jig, breath, swing, blink)
     drives      parts that follow others by rule: pistons aim at their other half, a forearm shares the hand's twist, fingers curl by one number (node.extras.drive)
   Needs LabMesh (q, v3). The pose is { t, r, s }: plain arrays, one entry per node. No drawing here; the controls at the end are optional. */
(function (root) {
  const Q = root.LabMesh.q, v3 = root.LabMesh.v3;
  const g3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], g4 = (a, i) => [a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]];
  const ease = u => u * u * (3 - 2 * u), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const SNAP = /^(flash|bolt|beam|muzzle|laser)/i;
  const P = { smooth: true, springs: true, look: false, push: false, onTop: false, steps: true, alive: true };      // the switches

  // ---------------------------------------------------------------- what a rig is made of
  function legsOf(m) {
    const N = m.nodes, out = [], kid = (i, re) => N[i].children.find(c => re.test(N[c].name));
    N.forEach((n, i) => {
      const s = n.name.replace(/^mixamorig:/, ''); let b, c, d;
      if (/^(thigh|upperleg)/i.test(s) || /UpLeg$/.test(s) || /^leg[._][LR]$/.test(s)) { b = kid(i, /(shin|calf|lowerleg)|Leg$/i); if (b === undefined) return; c = kid(b, /ankle|foot/i); if (c === undefined) return; if (/ankle/i.test(N[c].name)) d = kid(c, /foot/i); }
      else if (/^arm_[LR]$/.test(s) && N.some(x => /^thigh_L$/.test(x.name))) { b = kid(i, /^fore_/); c = b === undefined ? b : kid(b, /^hand_/); if (c === undefined) return; }      // front legs of the older beasts
      else return;
      const side = /left|[._]L$|[._][FH]L$/i.test(s) ? 'L' : 'R', front = /[._]F[LR]$|^arm_/.test(s);
      out.push({ a: i, b, c, d, side, front });
    });
    return out;
  }
  function rig(m) {
    if (m.live) return m.live;
    const N = m.nodes, L = m.live = { legs: legsOf(m), W: { p: new Float32Array(N.length * 3), r: new Float32Array(N.length * 4), s: new Float32Array(N.length) }, gait: [], springs: [], drives: [], hits: new Map(), trans: null, top: null, last: null, pace: null, v: 0, look: [0, 0, 0, 1] };
    L.R = { p: L.W.p.slice(), r: L.W.r.slice(), s: L.W.s.slice() }; fk(m, m.rest, L.R);
    if (!L.legs.length && m.skins[0] && !(m.entry && m.entry.src) && root.LabMotion) {      // a file you opened, with bone names nobody knows: read from its shape
      try { const A = root.LabMotion.analyze({ names: N.map(n => n.name), parents: N.map(n => n.parent), joints: m.skins[0].joints }, L.R), two = A.legs.length === 2, four = A.legs.length === 4; if ((two || four) && A.forward[2] > 0.5) { const js = A.legs.filter(l => l.joints.length >= 3); if (js.length === A.legs.length) { L.legs = js.map(l => ({ a: l.joints[0], b: l.joints[1], c: l.joints[2], d: undefined, side: l.side || 'L', front: four && l.ahead > 0 })); L.guess = A; } } } catch (e) { console.warn('LabAnim', e); } }
    const under = (i, set = new Set()) => { set.add(i); N[i].children.forEach(c => under(c, set)); return set; };
    L.lower = new Set(); for (const l of L.legs) { under(l.a, L.lower); for (let p = N[l.a].parent; p >= 0; p = N[p].parent) L.lower.add(p); }
    L.stem = L.legs.length ? N[L.legs[0].a].parent : -1;                                                  // the hips
    L.ctop = -1; const find = re => N.findIndex(n => re.test(n.name.replace(/^mixamorig:/, '')));
    for (const re of [/^chest$/i, /^spine3$/i, /^Spine2$/, /^spine1$/i]) { const i = find(re); if (i >= 0 && !L.lower.has(i)) { L.ctop = i; break; } }
    if (L.guess && L.ctop < 0 && L.guess.arms.length) { const p = N[L.guess.arms[0].joints[0]].parent; if (p >= 0 && !L.lower.has(p)) L.ctop = p; }
    L.head = find(/^head$/i); if (L.head < 0 && L.guess && L.guess.necks[0]) L.head = L.guess.necks[0].head ?? -1; L.neck = find(/^neck\d*$/i); L.height = Math.max(m.max ? m.max[1] - m.min[1] : 1, 1e-3);
    L.biped = L.legs.length === 2 && !L.legs.some(l => l.front);
    L.hands = N.map((n, i) => /^hand\.[LR]$|Hand$/.test(n.name) ? i : -1).filter(i => i >= 0); L.held = N.map((n, i) => /^(rifle|gun|sword|blade|weapon)/i.test(n.name) && L.hands.length && !L.hands.includes(n.parent) ? i : -1).filter(i => i >= 0);
    // springs: [bone, direction of its length at rest in its own frame, frequency, damping, most degrees]
    N.forEach((n, i) => {
      const s = n.name; let k = null;
      if (/^feather\d/.test(s)) k = [4.2, 0.42, 11]; else if (/^wing\.[LR]$/.test(s) && N.some(x => /^feather1/.test(x.name))) k = [5.5, 0.55, 5];
      else if ((L.legs.length || (m.skins[0] && m.skins[0].soft)) && /^tail_?\d*$/i.test(s)) k = [2.6, 0.42, 13]; else if (/^(aerial|antenna|whip)/i.test(s)) k = [3.4, 0.10, 16];
      else if (L.legs.length && /^(ear|cape|cloak|cable|strap|hair)/i.test(s)) k = [3.5, 0.3, 18];
      if (!k) return;
      const nx = n.children.find(c => /tail|whip|aerial|cable/i.test(N[c].name)); let d = nx !== undefined ? v3.sub(g3(L.R.p, nx), g3(L.R.p, i)) : reach(m, i, g3(L.R.p, i)); if (v3.len(d) < 1e-5 && n.parent >= 0) d = v3.sub(g3(L.R.p, i), g3(L.R.p, n.parent)); if (v3.len(d) < 1e-5) return;
      L.springs.push({ i, d: Q.rot(Q.conj(g4(L.R.r, i)), d), f: k[0] * 2 * Math.PI, z: k[1], max: k[2] * Math.PI / 180, x: null, v: [0, 0, 0], o: null });
    });
    L.flesh = []; L.lids = []; const al = m.skins[0] && m.skins[0].alive; L.alive = al || null; L.life = { t: 0, ph: 0, effort: 0, blink: 2, twitch: 3, b: 0 };
    L.clav = ['L', 'R'].map(s => N.findIndex(n => n.name === 'clav.' + s)); L.grips = N.map((n, i) => /^grip\.[LR]$/.test(n.name) ? i : -1).filter(i => i >= 0); L.jaw = find(/^jaw$/i);
    N.forEach((n, i) => { const d = n.extras && n.extras.drive; if (!d) return;
      if (d.type === 'jig') { L.flesh.push({ i, f: d.f * 2 * Math.PI, z: d.z, most: d.most, give: d.give ?? 1, by: d.breath ? inPar(m, L, i, d.breath) : null, x: null, v: [0, 0, 0], o: null }); return; }
      if (d.type === 'breath') { L.flesh.push({ i, by: inPar(m, L, i, d.by) }); return; }
      if (d.type === 'blink') { L.lids.push({ i, ax: v3.norm(d.axis), a: d.deg * Math.PI / 180 }); return; }
      const j = N.findIndex(x => x.name === (d.at || d.from)); if (j < 0) return;
      if (d.type === 'aim') { const off = d.off || [0, 0, 0], T = v3.add(g3(L.R.p, j), Q.rot(g4(L.R.r, j), off)); L.drives.push({ type: 'aim', i, j, off, d: Q.rot(Q.conj(g4(L.R.r, i)), v3.sub(T, g3(L.R.p, i))) }); }
      else if (d.type === 'curl') L.drives.push({ type: 'curl', i, j, ch: d.ch || 0, ax: v3.norm(d.axis), a: d.deg[0] * Math.PI / 180, b: d.deg[1] * Math.PI / 180 });      // a finger joint: one number of the hand's grip closes them all
      else if (d.type === 'half') L.drives.push({ type: 'half', i, j });
      else if (d.type === 'bulge') L.drives.push({ type: 'bulge', i, j, a: d.deg[0] * Math.PI / 180, b: d.deg[1] * Math.PI / 180, by: inPar(m, L, i, d.by) });
      else if (d.type === 'swing') L.drives.push({ type: 'swing', i, j, by: inPar(m, L, i, d.by), up: inPar(m, L, i, d.up || [0, 0, 0]), rest: g3(L.R.p, j) });
      else if (d.type === 'twist') { const ax = v3.norm(d.axis || g3(L.R.p, j).map((v, k) => v - g3(L.R.p, i)[k])); L.drives.push({ type: 'twist', i, j, k: d.share ?? 0.5, ax: v3.norm(Q.rot(Q.conj(g4(L.R.r, n.parent)), ax)) }); } });
    // gaits: in every loop that travels, when is the first foot ahead
    m.anims.forEach((c, k) => { L.gait[k] = L.legs.length >= 2 && c.loop && Math.abs(c.speed) > 0.05 ? gait(m, L, c) : null; });
    const named = re => m.anims.findIndex((a, k) => re.test(a.name) && L.gait[k] && a.speed > 0), idle = m.anims.findIndex(a => /^idle$/i.test(a.name));
    L.paces = [...new Set([named(/^(walk|shamble)$/i), named(/^trot$/i), named(/^(run|gallop|hungry run)$/i)])].filter(k => k >= 0).sort((a, b) => m.anims[a].speed - m.anims[b].speed);
    if (idle < 0 || !L.paces.length) L.paces = []; L.idle = idle;
    return L;
  }
  const inPar = (m, L, i, v) => { const p = m.nodes[i].parent, q = Q.rot(Q.conj(g4(L.R.r, p)), v), k = L.R.s[p] || 1; return [q[0] / k, q[1] / k, q[2] / k]; };      // a direction of the resting body, in the frame of a bone's parent
  function reach(m, i, o) {      // from a joint to the middle of what hangs on it
    const c = [0, 0, 0]; let n = 0; const sk = m.skins[0]; const j = sk ? sk.joints.indexOf(i) : -1; if (j < 0) return [0, 0, 0];
    for (const ms of m.meshes) for (const p of ms) { const C = p.cpu; if (!C || !C.joints || !C.pos) continue; const k = C.pos.length / 3, st = Math.max(1, k / 20000 | 0); for (let v = 0; v < k; v += st) { let b = 0; for (let q = 1; q < 4; q++) if (C.weights[v * 4 + q] > C.weights[v * 4 + b]) b = q; if (C.joints[v * 4 + b] === j) { c[0] += C.pos[v * 3]; c[1] += C.pos[v * 3 + 1]; c[2] += C.pos[v * 3 + 2]; n++; } } }
    return n ? [c[0] / n - o[0], c[1] / n - o[1], c[2] / n - o[2]] : [0, 0, 0];
  }
  const foot = l => l.d ?? l.c;
  let SCR = null; const scratch = m => { const n = m.nodes.length; if (!SCR || SCR.n !== n) SCR = { n, pool: [] }; return SCR.pool.pop() || { t: new Float32Array(n * 3), r: new Float32Array(n * 4), s: new Float32Array(n * 3) }; }, free = p => { if (SCR && p.t.length === SCR.n * 3) SCR.pool.push(p); };
  const copyP = (d, s) => { d.t.set(s.t); d.r.set(s.r); d.s.set(s.s); };
  function gait(m, L, clip) {
    const K = 64, z = [], y = [], pose = scratch(m), W = { p: new Float32Array(L.W.p.length), r: new Float32Array(L.W.r.length), s: new Float32Array(L.W.s.length) }, ref = L.legs.find(l => l.side === 'L' && !l.front) || L.legs[0];
    for (let k = 0; k < K; k++) { root.LabAnim.sample(m, clip, clip.dur * k / K, pose); fk(m, pose, W); z.push(W.p[foot(ref) * 3 + 2] - W.p[L.stem * 3 + 2]); y.push(W.p[foot(ref) * 3 + 1] - L.R.p[foot(ref) * 3 + 1]); } free(pose);
    const hi = Math.max(...z), lo = Math.min(...z), mid = (hi + lo) / 2, amp = hi - lo; if (amp < 1e-4 || Math.min(...y) > 0.12 * L.height) return null;      // flying is no gait
    const ev = []; let armed = z[K - 1] < mid - 0.15 * amp;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < K; k++) { const a = z[(k + K - 1) % K], b = z[k]; if (b < mid - 0.15 * amp) armed = true; if (armed && a < mid && b >= mid) { armed = false; if (pass) ev.push((k - 1 + (mid - a) / (b - a)) / K); } }
    if (!ev.length) return null; ev.sort((a, b) => a - b); return { ev, steps: ev.length, dur: clip.dur / ev.length };      // each event: one full stride begins
  }
  // where in the stride a clip is at time t (whole strides counted), and the way back
  function phaseAt(g, u) { const n = g.ev.length; u = ((u % 1) + 1) % 1; for (let k = 0; k < n; k++) { const a = g.ev[k], b = k + 1 < n ? g.ev[k + 1] : g.ev[0] + 1; const x = u < g.ev[0] ? u + 1 : u; if (x >= a && x < b) return k + (x - a) / (b - a); } return 0; }
  function timeAt(g, ph) { const n = g.ev.length; ph = ((ph % n) + n) % n; const k = Math.floor(ph), a = g.ev[k], b = k + 1 < n ? g.ev[k + 1] : g.ev[0] + 1; return (a + (b - a) * (ph - k)) % 1; }

  // ---------------------------------------------------------------- transforms
  function fkOne(m, pose, W, i) {
    const p = m.nodes[i].parent, t = g3(pose.t, i), r = g4(pose.r, i), s = pose.s[i * 3];
    if (p < 0) { W.p.set(t, i * 3); W.r.set(r, i * 4); W.s[i] = s; return; }
    const pr = g4(W.r, p), ps = W.s[p], o = Q.rot(pr, [t[0] * ps, t[1] * ps, t[2] * ps]);
    W.p[i * 3] = W.p[p * 3] + o[0]; W.p[i * 3 + 1] = W.p[p * 3 + 1] + o[1]; W.p[i * 3 + 2] = W.p[p * 3 + 2] + o[2]; W.r.set(Q.norm(Q.mul(pr, r)), i * 4); W.s[i] = ps * s;
  }
  function fk(m, pose, W) { for (const i of m.order) fkOne(m, pose, W, i); }
  function fkSub(m, pose, W, i) { fkOne(m, pose, W, i); for (const c of m.nodes[i].children) fkSub(m, pose, W, c); }
  function setRot(m, pose, W, i, q) { const p = m.nodes[i].parent; pose.r.set(Q.norm(p >= 0 ? Q.mul(Q.conj(g4(W.r, p)), q) : q), i * 4); fkSub(m, pose, W, i); }
  const spin = (m, pose, W, i, dq) => setRot(m, pose, W, i, Q.mul(dq, g4(W.r, i)));
  function setPos(m, pose, W, i, x) { const p = m.nodes[i].parent, d = p >= 0 ? Q.rot(Q.conj(g4(W.r, p)), v3.sub(x, g3(W.p, p))) : x, s = p >= 0 ? W.s[p] : 1; pose.t.set([d[0] / s, d[1] / s, d[2] / s], i * 3); fkSub(m, pose, W, i); }
  function limb(m, pose, W, l, T) {      // ankle to T, knee stays on the side it is on, foot keeps its turn
    const A = g3(W.p, l.a), B = g3(W.p, l.b), C = g3(W.p, l.c), fr = g4(W.r, l.c), l1 = v3.dist(A, B), l2 = v3.dist(B, C), d = clamp(v3.dist(A, T), Math.abs(l1 - l2) * 1.02 + 1e-5, (l1 + l2) * 0.998), e = v3.norm(v3.sub(T, A));
    const e0 = v3.norm(v3.sub(C, A)); let pole = v3.sub(v3.sub(B, A), v3.scale(e0, v3.dot(v3.sub(B, A), e0))); if (v3.len(pole) < 1e-4 * l1) return;
    pole = Q.rot(Q.between(e0, e), pole); pole = v3.norm(v3.sub(pole, v3.scale(e, v3.dot(pole, e)))); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), K = v3.add(v3.add(A, v3.scale(e, x)), v3.scale(pole, h)), E = v3.add(A, v3.scale(e, d));
    spin(m, pose, W, l.a, Q.between(v3.sub(B, A), v3.sub(K, A))); spin(m, pose, W, l.b, Q.between(v3.sub(g3(W.p, l.c), g3(W.p, l.b)), v3.sub(E, g3(W.p, l.b)))); setRot(m, pose, W, l.c, fr);
  }

  // ---------------------------------------------------------------- clip changes
  function mixNode(d, a, b, w, i) { for (let k = i * 3; k < i * 3 + 3; k++) { d.t[k] = a.t[k] + (b.t[k] - a.t[k]) * w; d.s[k] = a.s[k] + (b.s[k] - a.s[k]) * w; } d.r.set(Q.slerp(g4(a.r, i), g4(b.r, i), w), i * 4); }
  function mixPose(d, a, b, w) { for (let i = 0; i < d.t.length / 3; i++) mixNode(d, a, b, w, i); }
  /** the pose on screen now and how fast it moves: what the change starts from */
  function coast(m, L) {
    const H = L.last; if (!H || !H.ready) return null; const n = m.nodes.length, x = { t: H.a.t.slice(), r: H.a.r.slice(), s: H.a.s.slice() }, v = new Float32Array(n * 3), w = new Float32Array(n * 3), dt = Math.max(H.dt, 1e-3);
    if (H.b && !H.still) for (let i = 0; i < n; i++) { const top = 7 * L.height; for (let k = i * 3; k < i * 3 + 3; k++) v[k] = clamp((H.a.t[k] - H.b.t[k]) / dt, -top, top); let d = Q.mul(g4(H.a.r, i), Q.conj(g4(H.b.r, i))); if (d[3] < 0) d = d.map(z => -z); const s = Math.hypot(d[0], d[1], d[2]), an = 2 * Math.atan2(s, d[3]), k = s > 1e-7 ? Math.min(an / dt, 11) / s : 0; w[i * 3] = d[0] * k; w[i * 3 + 1] = d[1] * k; w[i * 3 + 2] = d[2] * k; }
    return { x, v, w, D: null, t: 0, T: 0 };
  }
  function changeTime(m, L, x, to) {      // alike poses change fast, a body on the floor gets time to stand up
    let a = 0; for (let i = 0; i < m.nodes.length; i++) { if (SNAP.test(m.nodes[i].name)) continue; const d = Math.abs(x.r[i * 4] * to.r[i * 4] + x.r[i * 4 + 1] * to.r[i * 4 + 1] + x.r[i * 4 + 2] * to.r[i * 4 + 2] + x.r[i * 4 + 3] * to.r[i * 4 + 3]); a = Math.max(a, 2 * Math.acos(Math.min(1, d))); }
    let h = 0; for (let i = 0; i < m.nodes.length && i < 8; i++) h = Math.max(h, Math.hypot(x.t[i * 3] - to.t[i * 3], x.t[i * 3 + 1] - to.t[i * 3 + 1], x.t[i * 3 + 2] - to.t[i * 3 + 2]));
    return clamp((L.legs.length ? 0.16 : 0.26) + 0.17 * Math.min(a, 2) + 0.55 * h / L.height, 0.16, 0.8);
  }
  function coasting(m, tr, to, dt) {
    const k = Math.LN2 / 0.11, f = Math.exp(-k * dt), g = (1 - f) / k, n = m.nodes.length; if (!tr.D) tr.D = new Float32Array(n * 4);
    tr.t += dt; const u = ease(Math.min(1, tr.t / tr.T));
    for (let i = 0; i < n; i++) {
      if (SNAP.test(m.nodes[i].name)) continue;
      for (let c = i * 3; c < i * 3 + 3; c++) { tr.x.t[c] += tr.v[c] * g; tr.v[c] *= f; to.t[c] = tr.x.t[c] + (to.t[c] - tr.x.t[c]) * u; to.s[c] = tr.x.s[c] + (to.s[c] - tr.x.s[c]) * u; }
      const w = [tr.w[i * 3], tr.w[i * 3 + 1], tr.w[i * 3 + 2]]; if (w[0] || w[1] || w[2]) { tr.x.r.set(Q.norm(Q.mul(Q.fromVec([w[0] * g, w[1] * g, w[2] * g]), g4(tr.x.r, i))), i * 4); tr.w[i * 3] *= f; tr.w[i * 3 + 1] *= f; tr.w[i * 3 + 2] *= f; }
      // the way round that was taken at first is kept, so a bone never changes its mind half way
      const a = g4(tr.x.r, i); let d = Q.mul(g4(to.r, i), Q.conj(a)); const o = g4(tr.D, i), c = o[0] * d[0] + o[1] * d[1] + o[2] * d[2] + o[3] * d[3]; if (o[0] || o[1] || o[2] || o[3] ? c < 0 : d[3] < 0) d = d.map(z => -z); tr.D.set(d, i * 4);
      const s = Math.hypot(d[0], d[1], d[2]), an = Math.atan2(s, d[3]) * u, q = s > 1e-8 ? Math.sin(an) / s : 0; to.r.set(Q.norm(Q.mul([d[0] * q, d[1] * q, d[2] * q, Math.cos(an)], a)), i * 4);
    }
    return tr.t >= tr.T;
  }
  function remember(m, L, pose, dt) {
    const H = L.last || (L.last = { a: { t: pose.t.slice(), r: pose.r.slice(), s: pose.s.slice() }, b: null, dt: 1 / 60, ready: false, still: true });
    if (dt <= 0) { copyP(H.a, pose); H.still = true; H.ready = true; return; }
    if (!H.b) H.b = { t: new Float32Array(pose.t.length), r: new Float32Array(pose.r.length), s: new Float32Array(pose.s.length) }; const o = H.b; H.b = H.a; H.a = o; copyP(H.a, pose); H.still = !H.ready || H.jump; H.jump = false; H.dt = dt; H.ready = true;
  }

  // ---------------------------------------------------------------- the clock and the base pose
  /** called by playClip after A.prev and A.cur are set */
  function onPlay(m, A) {
    const L = rig(m); L.pace = null; L.trans = null; if (!P.smooth || A.prev < 0) return; const a = L.gait[A.prev], b = L.gait[A.cur], ca = m.anims[A.prev], cb = m.anims[A.cur];
    if (a && b && A.prev !== A.cur && ca.speed * cb.speed > 0) { const ph = phaseAt(a, A.pt / ca.dur); A.t = timeAt(b, ph) * cb.dur; L.trans = { sync: true, t: 0, T: 0.28 }; }
    else { const tr = coast(m, L); if (tr) { L.trans = tr; const to = scratch(m); root.LabAnim.sample(m, cb, A.t, to); tr.T = changeTime(m, L, tr.x, to); free(to); } }
  }
  function setPace(m, A, v) {      // v: 0 .. 1 of the fastest gait, null: off
    const L = rig(m); if (v === null) { L.pace = null; return; } if (!L.paces.length) return;
    const top = m.anims[L.paces[L.paces.length - 1]].speed; if (L.pace === null) { const tr = coast(m, L), c = m.anims[A.cur], g = L.gait[A.cur]; L.v = g && c.speed > 0 ? c.speed : 0; L.ph = g ? phaseAt(g, A.t / c.dur) : 0; L.it = A.cur === L.idle ? A.t : 0; if (!g || c.speed <= 0) { L.trans = tr; if (tr) tr.T = 0.3; } else L.trans = null; A.fade = 1; }
    L.pace = v * top;
  }
  function paceStep(m, A, L, dt, out) {
    const V = L.paces.map(k => m.anims[k].speed), v1 = V[0], acc = 1.6 * v1; L.v += clamp(L.pace - L.v, -acc * 1.5 * dt, acc * dt); const v = L.v; let a = L.idle, b = L.paces[0], w, stride = 1, rate;
    const g = k => L.gait[k], F = k => 1 / g(k).dur, S = k => m.anims[k].speed * g(k).dur;
    const low = 0.4 * v1; if (v <= low) { w = v / low; const q = 0.4; rate = F(b) * Math.sqrt(q); stride = Math.sqrt(q); if (v < 1e-3) rate = 0; }
    else { let i = 0; while (i < V.length - 1 && v > V[i + 1]) i++; if (i === V.length - 1 || v <= v1) { a = b = L.paces[v <= v1 ? 0 : i]; w = 1; } else { a = L.paces[i]; b = L.paces[i + 1]; const x = (v - V[i]) / (V[i + 1] - V[i]); w = ease(clamp((x - 0.18) / 0.5, 0, 1)); }
      const Lm = S(a) * (1 - w) + S(b) * w, f = F(a) * (1 - w) + F(b) * w, q = clamp(v / (Lm * f), 0.2, 2.2); rate = f * Math.sqrt(q); stride = Math.sqrt(q); }
    L.ph += rate * dt; L.it = (L.it + dt) % m.anims[L.idle].dur; const tm = k => k === L.idle ? L.it : timeAt(g(k), L.ph) * m.anims[k].dur;
    root.LabAnim.sample(m, m.anims[a], tm(a), out); if (a !== b && w > 0) { const o = scratch(m); root.LabAnim.sample(m, m.anims[b], tm(b), o); mixPose(out, out, o, w); free(o); }
    const c = w > 0.5 || a === b ? b : a; A.cur = c; A.t = tm(c); A.base = c; A.fired = true; L.stride = stride; return v;
  }
  function runAt(K, t) { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (t - K[i - 1][0]) / Math.max(1e-6, K[i][0] - K[i - 1][0]); return K[K.length - 1][1]; }
  /** one step: returns { pose, scroll } ; the host moves the ground by scroll */
  function step(m, A, dt, hooks) {
    const L = rig(m), out = m.poseA; let speed; L.stride = 1;
    if (L.driver) { L.side = 0; speed = L.driver(m, A, A.playing ? dt : 0, out); if (L.trans && coasting(m, L.trans, out, A.playing ? dt : 0)) L.trans = null; L.now = speed; remember(m, L, out, A.playing ? dt : 0); if (L.top) layer(m, A, L, out, A.playing ? dt : 0, hooks); return 0; }      // steered by hand (lab-move.js)
    if (A.fade >= 1 && L.trans && !L.trans.keep && L.pace === null) L.trans = null;       // scrubbed
    if (L.pace !== null) { speed = paceStep(m, A, L, A.playing ? dt : 0, out); if (L.trans && L.trans.x) { if (coasting(m, L.trans, out, A.playing ? dt : 0)) L.trans = null; } }
    else {
      const cur = m.anims[A.cur], st = A.playing ? dt : 0, before = A.t, loop = cur.loop || A.loop; A.t += st;
      if (cur.sound && !A.fired && before <= cur.soundAt && A.t >= cur.soundAt && st > 0) { A.fired = true; hooks.sound(cur.sound); }
      if (cur.sounds && st > 0) for (const [q, k] of cur.sounds) if (before < q && A.t >= q) hooks.sound(k);
      if (A.t >= cur.dur) {
        if (loop) { A.t %= cur.dur; A.fired = false; if (!cur.loop && P.smooth) { const tr = coast(m, L); if (tr) { const to = scratch(m); root.LabAnim.sample(m, cur, A.t, to); tr.T = changeTime(m, L, tr.x, to); free(to); L.trans = tr; A.prev = A.cur; A.fade = 0; } } }
        else if (A.base >= 0 && A.base !== A.cur) { A.prev = A.cur; A.pt = cur.dur; A.cur = A.base; A.t = 0; A.fade = 0; A.fired = false; if (L.backTo) { const v = L.backTo; L.backTo = null; L.pace = null; setPace(m, A, v); } else onPlay(m, A); hooks.ui(); }
        else A.t = cur.dur;
      }
      const c = m.anims[A.cur]; speed = c.run ? runAt(c.run, A.t) : c.speed; L.side = c.side ? runAt(c.side, A.t) : 0;      // run: [[t, m/s], ...] for a dash
       root.LabAnim.sample(m, c, A.t, out); const tr = L.trans;
      if (tr && tr.sync) { tr.t += st; const w = ease(Math.min(1, tr.t / tr.T)), p = m.anims[A.prev], o = scratch(m); root.LabAnim.sample(m, p, timeAt(L.gait[A.prev], phaseAt(L.gait[A.cur], A.t / c.dur)) * p.dur, o); mixPose(out, o, out, w); free(o); speed = p.speed * (1 - w) + c.speed * w; A.fade = Math.min(0.999, w); if (w >= 1) { L.trans = null; A.fade = 1; } }
      else if (tr) { const p = m.anims[A.prev], done = coasting(m, tr, out, st), w = ease(Math.min(1, tr.t / tr.T)); if (p) speed = p.speed * (1 - w) + c.speed * w; A.fade = done ? 1 : Math.min(0.999, tr.t / tr.T); if (done) L.trans = null; }
      else if (A.fade < 1) { const p = m.anims[A.prev]; A.fade = Math.min(1, A.fade + st / 0.4 + (A.playing ? 0 : 1)); if (p && A.fade < 1) { A.pt += st; A.pt = p.loop ? A.pt % p.dur : Math.min(A.pt, p.dur); const w = ease(A.fade), o = scratch(m); root.LabAnim.sample(m, p, A.pt, o); mixPose(out, o, out, w); free(o); speed = p.speed * (1 - w) + c.speed * w; } }      // the plain fade
    }
    L.now = speed; remember(m, L, out, A.playing ? dt : 0);
    if (L.top) layer(m, A, L, out, A.playing ? dt : 0, hooks);
    return speed * (A.playing ? dt : 0);
  }

  // ---------------------------------------------------------------- a clip on top
  function maskFor(m, L, k) {
    const c = m.anims[k], n = m.nodes.length, W = new Float32Array(n), moved = new Set();
    for (const ch of c.channels) { const V = ch.values, q = ch.n; let d = 0; for (let j = q; j < V.length; j += q) for (let e = 0; e < q; e++) d = Math.max(d, Math.abs(V[j + e] - V[e])); const b = ch.path === 'rotation' ? m.rest.r : ch.path === 'translation' ? m.rest.t : m.rest.s; for (let e = 0; e < q; e++) d = Math.max(d, Math.abs(V[e] - b[ch.node * q + e])); if (d > 2e-3) moved.add(ch.node); }
    for (let i = 0; i < n; i++) { const s = m.nodes[i].name.replace(/^mixamorig:/, ''); if (/^(root|body|hull|weapon|hips|frame|chassis)$/i.test(s) || L.lower.has(i)) continue;
      if (L.legs.length && L.ctop >= 0) { if (/^(wing|feather|tail)/i.test(s)) continue; W[i] = 1; for (let p = L.ctop; p >= 0; p = m.nodes[p].parent) if (p === i && i !== L.ctop) W[i] = 0.5; }
      else if (L.legs.length) W[i] = /^(neck|head|jaw|gun|flash|bolt|chest|spine|blade)/i.test(s) ? 1 : 0;      // beasts: from the shoulders up
      else if (moved.has(i)) W[i] = 1; }
    return W;
  }
  function playTop(m, k) {
    if (!m.anims[k]) return false;
    const L = rig(m); if (L.top && L.top.k === k && !L.top.off) { L.top.off = true; return true; } const mask = maskFor(m, L, k); if (!mask.some(w => w > 0)) return false;
    const from = L.top; L.top = { k, t: 0, w: from ? from.w : 0, mask, fired: false, off: false, from: from && from.pose ? { t: from.pose.t.slice(), r: from.pose.r.slice(), s: from.pose.s.slice() } : null, ft: 0 }; return true;
  }
  function layer(m, A, L, pose, dt, hooks) {
    const T = L.top, c = m.anims[T.k], b = T.t; T.t += dt; if (c.sound && !T.fired && b <= c.soundAt && T.t >= c.soundAt && dt > 0) { T.fired = true; hooks.sound(c.sound); }
    if (T.t >= c.dur) { if (c.loop) { T.t %= c.dur; T.fired = false; } else T.t = c.dur; } if (!c.loop && T.t > c.dur - 0.22) T.off = true;
    T.w = clamp(T.w + (T.off ? -dt / 0.24 : dt / 0.16), 0, 1); if (T.w <= 0 && T.off) { L.top = null; hooks.ui(); return; }
    const o = T.pose || (T.pose = { t: new Float32Array(pose.t.length), r: new Float32Array(pose.r.length), s: new Float32Array(pose.s.length) }); root.LabAnim.sample(m, c, T.t, o); if (T.from) { T.ft += dt; const f = ease(Math.min(1, T.ft / 0.2)); if (f < 1) mixPose(o, T.from, o, f); else T.from = null; }
    const w = ease(T.w), n = m.nodes.length, ch = L.ctop;
    if (ch < 0 || !L.legs.length) { for (let i = 0; i < n; i++) if (T.mask[i]) { if (SNAP.test(m.nodes[i].name)) mixNode(pose, pose, o, 1, i); else mixNode(pose, pose, o, w * T.mask[i], i); } return; }
    // upper body: the chest keeps the aim it has in its own clip, whatever the hips do (as long as both stand upright)
    const Wa = T.W || (T.W = { p: new Float32Array(n * 3), r: new Float32Array(n * 4), s: new Float32Array(n) }); fk(m, o, Wa); fk(m, pose, L.W);
    const ha = Q.rot(g4(Wa.r, L.stem), Q.rot(Q.conj(g4(L.R.r, L.stem)), [0, 1, 0])), hb = Q.rot(g4(L.W.r, L.stem), Q.rot(Q.conj(g4(L.R.r, L.stem)), [0, 1, 0])), up = clamp((v3.dot(ha, hb) - 0.6) / 0.25, 0, 1);
    for (const i of m.order) { if (!T.mask[i]) continue; const snap = SNAP.test(m.nodes[i].name), pr = m.nodes[i].parent, loose = L.lower.has(pr) && i !== ch && !isUp(m, ch, i);
      if (loose) { fkOne(m, pose, L.W, i); const rel = Q.mul(g4(L.W.r, ch), Q.conj(g4(Wa.r, ch))), x = v3.add(g3(L.W.p, ch), Q.rot(rel, v3.sub(g3(Wa.p, i), g3(Wa.p, ch)))), k = snap ? 1 : w; const p0 = v3.lerp(g3(L.W.p, i), x, k), q0 = Q.slerp(g4(L.W.r, i), Q.mul(rel, g4(Wa.r, i)), k); setPos(m, pose, L.W, i, p0); setRot(m, pose, L.W, i, q0); for (let e = 0; e < 3; e++) pose.s[i * 3 + e] += (o.s[i * 3 + e] - pose.s[i * 3 + e]) * k; continue; }
      mixNode(pose, pose, o, snap ? 1 : w * T.mask[i], i); fkOne(m, pose, L.W, i);
      if (i === ch && up > 0) setRot(m, pose, L.W, i, Q.slerp(g4(L.W.r, i), g4(Wa.r, i), 0.8 * up * w));
      else if (up < 1 && pr === ch && /arm|shoulder|neck|head/i.test(m.nodes[i].name)) setRot(m, pose, L.W, i, Q.slerp(g4(L.W.r, i), g4(Wa.r, i), (/neck|head/i.test(m.nodes[i].name) ? 0.5 : 0.9) * (1 - up) * w)); }      // lying in the air: the arms aim, not the chest
    if (up < 1) for (const i of L.held) { let b = -1, bd = 9; for (const h of L.hands) { const d = v3.dist(g3(Wa.p, i), g3(Wa.p, h)) / L.height; if (d < bd) { bd = d; b = h; } }      // what a hand holds goes with the hand
      const k = b < 0 ? 0 : (1 - ease(clamp((bd - 0.10) / 0.10, 0, 1))) * (1 - up) * w; if (k <= 0) continue; const rel = Q.mul(g4(L.W.r, b), Q.conj(g4(Wa.r, b))), x = v3.add(g3(L.W.p, b), Q.rot(rel, v3.sub(g3(Wa.p, i), g3(Wa.p, b)))), q = Q.mul(rel, g4(Wa.r, i)); const x0 = g3(L.W.p, i), q0 = g4(L.W.r, i); setPos(m, pose, L.W, i, v3.lerp(x0, x, k)); setRot(m, pose, L.W, i, Q.slerp(q0, q, k)); }
  }
  const isUp = (m, j, i) => { for (let p = j; p >= 0; p = m.nodes[p].parent) if (p === i) return true; return false; };

  // ---------------------------------------------------------------- after the clips
  function finish(m, pose, dt, env) {
    const L = rig(m); const need = L.alive || L.flesh.length || (P.springs && L.springs.length) || L.drives.length || (P.look && L.head >= 0) || L.look[3] < 0.9999 || L.hits.size || (P.steps && Math.abs(L.stride - 1) > 0.02); if (!need) return false;
    const W = L.W; for (const d of L.drives) if (d.type === 'twist') twist(m, pose, d); else if (d.type === 'curl') { const cap = m.gripCap && m.gripCap.get(d.j), v = Math.min(pose.t[d.j * 3 + d.ch], cap ? cap[d.ch] : 9); pose.r.set(Q.norm(Q.mul(g4(m.rest.r, d.i), Q.axisAngle(d.ax, d.a + (d.b - d.a) * clamp(v, -0.15, 1.08)))), d.i * 4); } living(m, pose, L, dt); fk(m, pose, W); if (L.alive && P.alive) breathe(m, pose, W, L);
    if (P.steps && Math.abs(L.stride - 1) > 0.02 && L.legs.length) {
      const k = L.stride, h = g3(W.p, L.stem); let drop = 0; const T = L.legs.map(l => { const c = g3(W.p, l.c), a = g3(W.p, l.a), x = [c[0], c[1], a[2] + (c[2] - a[2]) * k], r = (v3.dist(a, g3(W.p, l.b)) + v3.dist(g3(W.p, l.b), c)) * 0.985, hz = Math.hypot(x[0] - a[0], x[2] - a[2]), top = Math.sqrt(Math.max(0, r * r - hz * hz)); if (x[1] - L.R.p[l.c * 3 + 1] < 0.12 * r) drop = Math.max(drop, a[1] - x[1] - top); return x; });
      if (drop > 0) setPos(m, pose, W, L.stem, [h[0], h[1] - Math.min(drop, 0.12 * L.height), h[2]]); L.legs.forEach((l, i) => limb(m, pose, W, l, T[i])); }
    if (L.head >= 0 && (P.look || L.look[3] < 0.9999)) {
      let want = [0, 0, 0, 1]; if (P.look && env.eye) { const f = Q.rot(Q.mul(g4(W.r, L.head), Q.conj(g4(L.R.r, L.head))), [0, 0, 1]), to = v3.norm(v3.sub(env.eye, g3(W.p, L.head))); const an = Math.acos(clamp(v3.dot(f, to), -1, 1)); want = Q.between(f, to); if (an > 2.2) want = [0, 0, 0, 1]; else if (an > 1.05) want = Q.slerp([0, 0, 0, 1], want, 1.05 / an); }
      L.look = Q.slerp(L.look, want, 1 - Math.exp(-dt * 5)); if (L.neck >= 0) spin(m, pose, W, L.neck, Q.slerp([0, 0, 0, 1], L.look, 0.4)); spin(m, pose, W, L.head, Q.slerp([0, 0, 0, 1], L.look, L.neck >= 0 ? 0.6 : 1)); }
    for (const [i, h] of L.hits) { for (let n = 0, q = Math.max(1, Math.ceil(dt * 120)), e = dt / q; n < q; n++) for (let k = 0; k < 3; k++) { h.w[k] += (-95 * h.a[k] - 9 * h.w[k]) * e; h.a[k] += h.w[k] * e; } if (Math.hypot(...h.a) + Math.hypot(...h.w) * 0.1 < 2e-3) { L.hits.delete(i); continue; } spin(m, pose, W, i, Q.fromVec(h.a)); }
    if (P.springs) for (const s of L.springs) spring(m, pose, W, s, dt);
    if (L.flesh.length) jiggle(m, pose, W, L, dt);
    for (const d of L.drives) if (d.type === 'aim') { const o = g3(W.p, d.i), T = v3.add(g3(W.p, d.j), Q.rot(g4(W.r, d.j), d.off)), a = Q.rot(g4(W.r, d.i), d.d), b = v3.sub(T, o); if (v3.len(b) > 1e-6) spin(m, pose, W, d.i, Q.between(a, b)); }
    return true;
  }
  // ---------------------------------------------------------------- alive
  const turnOf = (m, pose, j) => { const q = Q.mul(g4(pose.r, j), Q.conj(g4(m.rest.r, j))); return q[3] < 0 ? q.map(x => -x) : q; };
  const wob = (t, s) => 0.6 * Math.sin(t * 0.9 + s) + 0.4 * Math.sin(t * 2.1 + s * 1.7);
  function living(m, pose, L, dt) {
    const on = P.alive, E = L.life, al = L.alive || {}; E.t += dt;
    const top = Math.max(0.5, L.height), go = clamp(Math.abs(L.now || 0) / (1.9 * top), 0, 1); E.effort += (go - E.effort) * (1 - Math.exp(-dt * (go > E.effort ? 0.5 : 0.16))); E.ph += dt * (al.breath || 0) * (1 + 1.5 * E.effort); const u = E.ph % 1; E.b = (u < 0.42 ? ease(u / 0.42) : 1 - ease((u - 0.42) / 0.58)) * (1 + 0.7 * E.effort);
    for (const d of L.drives) {
      if (d.type === 'half') pose.r.set(Q.norm(Q.mul(Q.slerp([0, 0, 0, 1], turnOf(m, pose, d.j), 0.5), g4(m.rest.r, d.i))), d.i * 4);
      else if (d.type === 'bulge') { const q = turnOf(m, pose, d.j), a = 2 * Math.acos(Math.min(1, q[3])), k = on ? ease(clamp((a - d.a) / (d.b - d.a), 0, 1)) : 0; for (let c = 0; c < 3; c++) pose.t[d.i * 3 + c] = m.rest.t[d.i * 3 + c] + d.by[c] * k; }
      else if (d.type === 'swing') { const q = turnOf(m, pose, d.j), a = on ? clamp(2 * Math.atan2(q[0], q[3]), -1.1, 1.1) : 0, h = Math.max(0, pose.t[d.j * 3 + 1] - m.rest.t[d.j * 3 + 1]); for (let c = 0; c < 3; c++) pose.t[d.i * 3 + c] = m.rest.t[d.i * 3 + c] + d.by[c] * a + d.up[c] * Math.abs(a); } }
    if (on && L.grips.length) L.grips.forEach((i, k) => { for (let c = 0; c < 3; c++) if (!(m.gripCap && m.gripCap.has(i))) pose.t[i * 3 + c] += 0.035 * wob(E.t * (al.dead ? 1.6 : 1), k * 3 + c); });
    if (on && al.dead && L.jaw >= 0) pose.r.set(Q.norm(Q.mul(g4(pose.r, L.jaw), Q.axisAngle([1, 0, 0], 0.05 * (1 + wob(E.t * 1.3, 2))))), L.jaw * 4);
    if (L.lids.length) { E.blink -= dt; if (E.blink < -0.24) E.blink = 1.6 + 4.5 * Math.random(); const k = on && E.blink < 0 ? Math.sin(Math.PI * clamp(-E.blink / 0.24, 0, 1)) : 0; for (const l of L.lids) pose.r.set(Q.norm(Q.mul(g4(m.rest.r, l.i), Q.axisAngle(l.ax, l.a * Math.min(1, k * 1.25)))), l.i * 4); }
    if (on && al.dead && dt > 0 && (E.twitch -= dt) < 0) { E.twitch = 2.5 + 5 * Math.random(); const J = [L.neck, L.head, ...L.clav].filter(i => i >= 0); if (J.length) { const h = { a: [0, 0, 0], w: [0, 1, 2].map(() => (Math.random() - 0.5) * 3.2) }; L.hits.set(J[Math.floor(Math.random() * J.length)], h); } }
  }
  function breathe(m, pose, W, L) {      // the cage lifts, the shoulders with it, the head stays level; and nobody stands perfectly still
    const E = L.life, al = L.alive, up = L.ctop, st = L.stem; if (up < 0 || st < 0) return; const x = Q.rot(Q.mul(g4(W.r, st), Q.conj(g4(L.R.r, st))), [1, 0, 0]), b = (E.b - 0.4) * (al.breath ? 1 : 0), calm = 1 - 0.7 * clamp(Math.abs(L.now || 0) / L.height, 0, 1), s = (al.dead ? 1.5 : 0.7) * calm;
    if (b) spin(m, pose, W, up, Q.axisAngle(x, -0.022 * b)); if (L.neck >= 0) spin(m, pose, W, L.neck, Q.mul(Q.axisAngle(x, 0.018 * b + 0.012 * s * wob(E.t * 0.7, 1)), Q.axisAngle([0, 1, 0], 0.02 * s * wob(E.t * 0.5, 4))));
    const z = Q.rot(Q.mul(g4(W.r, up), Q.conj(g4(L.R.r, up))), [0, 0, 1]); if (b) L.clav.forEach((i, k) => { if (i >= 0) spin(m, pose, W, i, Q.axisAngle(z, (k ? -1 : 1) * 0.034 * b)); });
  }
  function jiggle(m, pose, W, L, dt) {
    for (const s of L.flesh) { const i = s.i, p = m.nodes[i].parent, o = [0, 0, 0]; if (s.by && P.alive) for (let c = 0; c < 3; c++) o[c] += s.by[c] * L.life.b;
      if (s.f) { const T = v3.add(g3(W.p, p), Q.rot(g4(W.r, p), g3(m.rest.t, i).map(v => v * W.s[p]))); if (!P.alive || !s.x || v3.dist(s.x, T) > 6 * s.most) { s.x = T; s.v = [0, 0, 0]; s.o = T; } else {
        if (dt > 0) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let k = 1; k <= n; k++) for (let c = 0; c < 3; c++) { const t = s.o[c] + (T[c] - s.o[c]) * k / n; s.v[c] += (s.f * s.f * (t - s.x[c]) - 2 * s.z * s.f * s.v[c]) * h; s.x[c] += s.v[c] * h; } s.o = T; }
        let d = v3.scale(v3.sub(s.x, T), s.give); const l = v3.len(d); if (l > 1e-7) { d = v3.scale(d, s.most * Math.tanh(l / s.most) / l); d = Q.rot(Q.conj(g4(W.r, p)), d); for (let c = 0; c < 3; c++) o[c] += d[c] / W.s[p]; } } }
      for (let c = 0; c < 3; c++) pose.t[i * 3 + c] = m.rest.t[i * 3 + c] + o[c]; }
  }
  function spring(m, pose, W, s, dt) {
    const i = s.i, o = g3(W.p, i), l = Q.rot(g4(W.r, i), s.d), L = v3.len(l), T = v3.add(o, l);
    if (!s.x || v3.dist(s.x, T) > 1.6 * L) { s.x = T.slice(); s.v = [0, 0, 0]; s.o = o; s.T = T; return; }
    if (dt > 0) { const go = v3.scale(v3.sub(o, s.o), 0.55); s.x = v3.add(s.x, go);                        // half the travel is taken along: what is left pulls it back
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, A0 = s.T; for (let k = 1; k <= n; k++) { const q = k / n; for (let c = 0; c < 3; c++) { const t = A0[c] + (T[c] - A0[c]) * q; s.v[c] += (s.f * s.f * (t - s.x[c]) - 2 * s.z * s.f * s.v[c]) * h; s.x[c] += s.v[c] * h; } } }
    s.o = o; s.T = T; let d = v3.sub(s.x, o); const an = Math.acos(clamp(v3.dot(v3.norm(l), v3.norm(d)), -1, 1)); if (an < 1e-4) return; let q = Q.between(l, d); if (an > s.max) { q = Q.slerp([0, 0, 0, 1], q, s.max / an); d = Q.rot(q, l); s.x = v3.add(o, d); s.v = v3.scale(s.v, 0.8); } spin(m, pose, W, i, q);
  }
  function twist(m, pose, d) {      // the turn of a joint about the length of the bone before it; part of it goes to this bone
    const r0 = g4(m.rest.r, d.j), q = Q.mul(g4(pose.r, d.j), Q.conj(r0)), p = q[0] * d.ax[0] + q[1] * d.ax[1] + q[2] * d.ax[2]; let a = 2 * Math.atan2(p, q[3]); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
    pose.r.set(Q.norm(Q.mul(Q.axisAngle(d.ax, a * d.k), g4(m.rest.r, d.i))), d.i * 4);
  }
  /** push the body at the bone nearest to a ray */
  function push(m, ray, strength = 1) {
    const L = rig(m), W = L.W; if (!L.legs.length) return false; fk(m, m.cur, W); let best = null; const J = m.skins[0] ? m.skins[0].joints : [];
    for (const i of J) { const p = m.nodes[i].parent; if (p < 0) continue; const b = g3(W.p, i), a = g3(W.p, p), c = v3.scale(v3.add(a, b), 0.5); for (const x of [b, c]) { const w = v3.sub(x, ray.o), t = v3.dot(w, ray.d), d = v3.dist(v3.add(ray.o, v3.scale(ray.d, t)), x); if (t > 0 && d < 0.09 * L.height && (!best || t + d * 3 < best.s)) best = { s: t + d * 3, i: x === b ? i : p, x }; } }
    if (!best) return false; let i = best.i, k = 1; while (i >= 0 && L.legs.some(l => [l.a, l.b, l.c, l.d].includes(i))) i = m.nodes[i].parent;
    for (let n = 0; n < 5 && i >= 0; n++) { const s = m.nodes[i].name; if (/^(root|body)$/.test(s) || L.lower.has(i)) break; const arm = v3.sub(best.x, g3(W.p, i)), ax = v3.cross(v3.len(arm) > 0.02 * L.height ? arm : [0, 0.1 * L.height, 0], ray.d), q = v3.len(ax); if (q > 1e-6) { const h = L.hits.get(i) || { a: [0, 0, 0], w: [0, 0, 0] }; h.w = v3.add(h.w, v3.scale(ax, 5.2 * strength * k / q)); L.hits.set(i, h); k *= 0.6; } i = m.nodes[i].parent; }
    return true;
  }
  const jump = m => { const L = m.live; if (L) { if (L.last) L.last.jump = true; for (const s of L.springs) s.x = null; } };
  root.LabAnim = { P, rig, step, finish, onPlay, setPace, playTop, push, jump, fk, phaseAt, timeAt, sample: null, limb, spin, setPos, coast, paceStep };

  // ---------------------------------------------------------------- controls (in Animate, under the clips)
  root.LabAnim.controls = function (H) {
    const { S, toast, syncUI } = H, $ = id => document.getElementById(id), box = $('live'); if (!box) return;
    const sw = (id, key, label, tip) => { const b = document.createElement('button'); b.className = 'chip'; b.id = id; b.textContent = label; b.title = tip; b.setAttribute('aria-pressed', String(!!P[key])); b.addEventListener('click', () => { P[key] = !P[key]; b.setAttribute('aria-pressed', String(!!P[key])); if (key === 'onTop' && P.onTop) toast('Tap a clip: it plays over what is running now.', 2600); if (key === 'push' && P.push) toast('Tap the body to push it.', 2200); if (key === 'onTop' && !P.onTop && S.model && S.model.live && S.model.live.top) S.model.live.top.off = true; }); return b; };
    const row = $('livechips'); row.append(sw('ontop', 'onTop', 'Play on top', 'The next clip you tap plays over the upper body, or over the parts only it moves, while the current one goes on'), sw('smooth', 'smooth', 'Smooth changes', 'The old movement coasts on while the new one fades in. Off: a plain fade'), sw('springs', 'springs', 'Springs', 'Feathers, tails and aerials lag and settle'), sw('alivesw', 'alive', 'Living body', 'Breath, muscles, flesh that moves, blinking'), sw('lookat', 'look', 'Look at me', 'The head follows the camera'), sw('pushme', 'push', 'Tap to push', 'Tap the body: it takes the hit and recovers'));
    const pace = $('pace'), out = $('pace-o'); pace.addEventListener('input', () => { const m = S.model; if (!m) return; S.anim.playing = true; setPace(m, S.anim, +pace.value); syncUI(); });
    const sync = () => { const m = S.model, L = m && rig(m); if (!L) return; $('pacerow').hidden = !L.paces.length; $('lookat').hidden = L.head < 0; $('pushme').hidden = !L.legs.length; $('springs').hidden = !L.springs.length; $('alivesw').hidden = !L.alive; $('ontop').hidden = m.anims.length < 2; if (L.pace === null) { const c = m.anims[S.anim.cur], top = L.paces.length ? m.anims[L.paces[L.paces.length - 1]].speed : 1; if (document.activeElement !== pace) pace.value = c && L.gait[S.anim.cur] && c.speed > 0 ? Math.min(1, c.speed / top) : 0; out.textContent = 'off'; } else out.textContent = L.v.toFixed(1) + 'm/s';
      const k = L.top && !L.top.off ? L.top.k : -1; [...$('clips').children].forEach((b, i) => b.classList.toggle('ontop', i === k)); };
    root.LabAnim.sync = sync; H.HOOKS.model.push(sync); H.HOOKS.tap.push(ray => S.mode === 'view' && P.push && S.model && push(S.model, ray)); let n = 0; H.HOOKS.draw.push(() => { if (++n % 12 === 0) sync(); }); sync();
  };
})(typeof self !== 'undefined' ? self : this);
