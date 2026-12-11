'use strict';
/* LabMotion: runtime procedural animation for any skeleton.
   Engine-agnostic: it reads and writes plain local pose arrays and needs only the parent table.

     const ctl = LabMotion.create({ names, parents, rest: { t, r, s }, joints, groundY });
     each frame: ctl.update(pose, dt, env)   // pose = { t: Float32Array(n*3), r: Float32Array(n*4), s }, edited in place
     ctl.hit(joint, point, dir, strength);   ctl.pick(ray) -> { joint, point } | null

   Layers, applied in order on top of whatever base pose (clip or rest) the host provides:
     locomotion  phase-based gait (biped alternate, quadruped lateral sequence) on a treadmill; the step
                 planner lifts each foot on its phase and lands it ahead of its home point on the terrain.
                 Body height, pitch and roll follow the planted feet. Standing still, feet re-step when pushed.
     undulation  travelling wave along spine and tail for legless bodies (fish, snakes).
     breathing   slow spine and neck pitch.
     look-at     head and neck turn toward a target, split over the neck joints and clamped.
     hit         damped rotational springs: an impulse at a bone travels up its chain, the body is shoved.
     springs     verlet chains (tails, arms, ears) lag behind the motion and settle under gravity.
     foot IK     two-bone IK (hip-knee to ankle) with the metatarsus kept, feet aligned to the ground.
   env: { ground(x, z) -> y, normal?(x, z) -> [nx, ny, nz], speed, scrollAxis ([0,0,1]), lookTarget?: [x,y,z] } */
(function (root) {
  const M = root.LabMesh, v3 = M.v3, Q = M.q;

  // ---------------------------------------------------------------- skeleton analysis
  /** roles from names first, geometry second. returns { body, forward, legs, tails, necks, arms, spines } */
  function analyze(rig, restWorld, opt = {}) {
    const { names, parents } = rig, J = rig.joints || names.map((_, i) => i), isJ = new Set(J);
    const kids = names.map(() => []); J.forEach(j => { const p = parents[j]; if (p >= 0 && isJ.has(p)) kids[p].push(j); });
    const P = j => restWorld.p.slice(j * 3, j * 3 + 3);
    let minY = Infinity, maxY = -Infinity; for (const j of J) { const y = P(j)[1]; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    const H = Math.max(maxY - minY, 1e-6), groundY = opt.groundY ?? minY;
    const lower = s => (s || '').toLowerCase();
    const isBranch = j => kids[j].length > 1 || !isJ.has(parents[j]) || parents[j] < 0;
    const chainUp = leaf => { const c = [leaf]; let j = leaf; while (isJ.has(parents[j]) && parents[j] >= 0 && !isBranch(parents[j])) { j = parents[j]; c.unshift(j); } return { chain: c, base: isJ.has(parents[j]) ? parents[j] : -1 }; };
    const leaves = J.filter(j => kids[j].length === 0);
    const legs = [], tails = [], necks = [], arms = [];
    const taken = new Set();
    // legs: chains that end near the ground and drop mostly vertically
    for (const leaf of leaves) {
      let { chain, base } = chainUp(leaf);
      // toes branch off a foot: climb past a foot that has several toes
      if (chain.length < 3 && base >= 0 && kids[base].length > 1 && !/hip|pelvis|root|spine|chest|body/.test(lower(names[base]))) { const up = chainUp(base); chain = up.chain.concat([leaf]); base = up.base; }
      const tip = P(leaf), top = P(chain[0]);
      const nm = chain.map(j => lower(names[j])).join(' ');
      const byName = /(thigh|shin|leg|calf|foot|ankle|knee|toe)/.test(nm) && !/(arm|hand|finger|wing)/.test(nm);
      let len = 0; for (let i = 1; i < chain.length; i++) len += v3.dist(P(chain[i - 1]), P(chain[i]));
      const near = tip[1] < groundY + 0.22 * H, drop = (top[1] - tip[1]) > 0.45 * len;
      if (chain.length >= 2 && ((byName && near) || (near && drop && len > 0.25 * H))) { legs.push({ joints: chain, base }); chain.forEach(j => taken.add(j)); }
    }
    // a foot with several toe leaves yields several leg chains that share joints: keep the longest per base
    const uniqLegs = []; for (const L of legs.sort((a, b) => b.joints.length - a.joints.length)) if (!uniqLegs.some(u => u.joints[0] === L.joints[0])) uniqLegs.push(L);
    // forward: head beats tail; fallback +z
    const head = J.find(j => /^head$|head$/.test(lower(names[j]))) ?? null;
    const tailTip = leaves.filter(j => /tail/.test(lower(names[j]))).sort((a, b) => chainUp(b).chain.length - chainUp(a).chain.length)[0];
    let fwd = opt.forward || null;
    if (!fwd && head != null && tailTip != null) { const d = v3.sub(P(head), P(tailTip)); d[1] = 0; fwd = v3.norm(d); }
    if (!fwd && head != null) { const d = v3.sub(P(head), P(J[0])); d[1] = 0; if (v3.len(d) > 1e-6) fwd = v3.norm(d); }
    fwd = fwd || [0, 0, 1];
    if (Math.abs(fwd[0]) > Math.abs(fwd[2])) fwd = [Math.sign(fwd[0]), 0, 0]; else fwd = [0, 0, Math.sign(fwd[2]) || 1];
    // body: the deepest common ancestor of the legs (or the root joint)
    const anc = j => { const a = []; while (j >= 0 && isJ.has(j)) { a.unshift(j); j = parents[j]; } return a; };
    let body = J.find(j => !isJ.has(parents[j]) || parents[j] < 0);
    if (uniqLegs.length) {
      const lists = uniqLegs.map(l => anc(parents[l.joints[0]])).filter(a => a.length);
      if (lists.length) { let k = 0; while (lists.every(a => a.length > k && a[k] === lists[0][k])) k++; if (k > 0) body = lists[0][k - 1]; }
    }
    // tails, necks, arms: name first, then direction
    for (const leaf of leaves) {
      if (taken.has(leaf)) continue;
      const { chain } = chainUp(leaf), nm = lower(names[leaf]) + ' ' + lower(names[chain[0]]);
      const d = v3.sub(P(leaf), P(chain[0])), along = v3.dot(d, fwd);
      let role;
      if (/tail|caudal/.test(nm)) role = 'tail';
      else if (/head|neck|jaw|skull/.test(nm)) role = 'neck';
      else if (/arm|hand|finger|wing|fin|claw/.test(nm)) role = 'arm';
      else if (/eye|tongue/.test(nm)) role = 'skip';
      else role = along < -0.3 * v3.len(d) ? 'tail' : along > 0.3 * v3.len(d) ? 'neck' : 'arm';
      if (role === 'skip') continue;
      // the neck chain runs from the first neck/spine joint above the body to the head
      if (role === 'neck' && head != null) { const a = anc(head), bi = a.indexOf(body); const ch = a.slice(bi + 1); if (ch.length && !necks.length) { necks.push({ joints: ch, head }); ch.forEach(j => taken.add(j)); } continue; }
      if (role === 'tail') { const a = anc(leaf), bi = a.indexOf(body); const ch = bi >= 0 ? a.slice(bi + 1) : chain; if (ch.length >= 2) { tails.push({ joints: ch }); ch.forEach(j => taken.add(j)); } continue; }
      if (role === 'arm' && chain.length >= 2) { arms.push({ joints: chain }); chain.forEach(j => taken.add(j)); }
    }
    // left/right
    const left = v3.cross([0, 1, 0], fwd), bp = P(body);
    for (const L of uniqLegs.concat(arms)) { const s = v3.dot(v3.sub(P(L.joints[L.joints.length - 1]), bp), left); L.side = Math.abs(s) < 1e-3 ? '' : s > 0 ? 'L' : 'R'; L.ahead = v3.dot(v3.sub(P(L.joints[0]), bp), fwd); }
    const spine = necks.length ? necks[0].joints.filter(j => /spine|chest|torso|back/.test(lower(names[j]))) : [];
    return { body, forward: fwd, legs: uniqLegs, tails, necks, arms, spine, groundY, height: H };
  }

  // ---------------------------------------------------------------- world transforms
  function makeWorld(n) { return { p: new Float32Array(n * 3), r: new Float32Array(n * 4), s: new Float32Array(n) }; }
  function fkAll(rig, pose, W) { for (const i of rig.order) fkNode(rig, pose, W, i); }
  function fkNode(rig, pose, W, i) {
    const p = rig.parents[i], t = [pose.t[i * 3], pose.t[i * 3 + 1], pose.t[i * 3 + 2]], r = [pose.r[i * 4], pose.r[i * 4 + 1], pose.r[i * 4 + 2], pose.r[i * 4 + 3]], s = pose.s ? pose.s[i * 3] : 1;
    if (p < 0) { W.p.set(t, i * 3); W.r.set(Q.norm(r), i * 4); W.s[i] = s; return; }
    const pr = [W.r[p * 4], W.r[p * 4 + 1], W.r[p * 4 + 2], W.r[p * 4 + 3]], ps = W.s[p];
    const o = Q.rot(pr, [t[0] * ps, t[1] * ps, t[2] * ps]);
    W.p[i * 3] = W.p[p * 3] + o[0]; W.p[i * 3 + 1] = W.p[p * 3 + 1] + o[1]; W.p[i * 3 + 2] = W.p[p * 3 + 2] + o[2];
    W.r.set(Q.norm(Q.mul(pr, r)), i * 4); W.s[i] = ps * s;
  }
  const getP = (W, i) => [W.p[i * 3], W.p[i * 3 + 1], W.p[i * 3 + 2]], getR = (W, i) => [W.r[i * 4], W.r[i * 4 + 1], W.r[i * 4 + 2], W.r[i * 4 + 3]];

  // ---------------------------------------------------------------- controller
  function create(rig, opt = {}) {
    const n = rig.names.length;
    // order: parents before children
    if (!rig.order) { const ord = [], seen = new Uint8Array(n); const visit = i => { if (seen[i]) return; if (rig.parents[i] >= 0) visit(rig.parents[i]); seen[i] = 1; ord.push(i); }; for (let i = 0; i < n; i++) visit(i); rig.order = ord; }
    const kids = rig.names.map(() => []); rig.parents.forEach((p, i) => { if (p >= 0) kids[p].push(i); });
    const sub = i => [i, ...kids[i].flatMap(sub)];
    const subtree = rig.names.map(() => null), subOf = i => subtree[i] || (subtree[i] = (set => rig.order.filter(j => set.has(j)))(new Set(sub(i))));
    const jointSet = rig.joints ? new Set(rig.joints) : null;
    const W = makeWorld(n), R0 = makeWorld(n);
    const restPose = { t: rig.rest.t.slice(), r: rig.rest.r.slice(), s: rig.rest.s ? rig.rest.s.slice() : new Float32Array(n * 3).fill(1) };
    fkAll(rig, restPose, R0);
    const A = opt.analysis || analyze(rig, R0, opt);
    const fwd = A.forward, left = v3.cross([0, 1, 0], fwd), groundY = opt.groundY ?? A.groundY;
    const P0 = i => getP(R0, i);
    // legs
    const legs = A.legs.map((L, k) => {
      const js = L.joints, end = js.length >= 4 ? js[3] : js[js.length - 1];
      let len = 0; for (let i = 1; i < js.length && js[i - 1] !== end; i++) len += v3.dist(P0(js[i - 1]), P0(js[i]));
      const home = P0(end), lift = home[1] - groundY;
      return { js, end, len, home, lift, side: L.side, ahead: L.ahead, pos: home.slice(), planted: true, swing: 0, from: home.slice(), to: home.slice(), settle: false, prevBase: null };
    });
    const legLen = legs.length ? legs.reduce((a, l) => a + l.len, 0) / legs.length : A.height * 0.4;
    // gait phase offsets: biped alternate, quadruped lateral sequence (LH, LF, RH, RF)
    const quad = legs.length >= 4;
    const front = legs.filter(l => l.ahead > 0), hind = legs.filter(l => l.ahead <= 0);
    legs.forEach(l => {
      if (quad) l.off = (l.side === 'L' ? 0 : 0.5) + (front.includes(l) ? 0.25 : 0);
      else l.off = l.side === 'L' ? 0 : 0.5;
      if (!quad && legs.length > 2) l.off = (legs.indexOf(l) / legs.length) % 1;
    });
    const tails = A.tails.map(t => ({ js: t.joints, x: null, xp: null })), arms = A.arms.map(a => ({ js: a.joints, x: null, xp: null }));
    const neck = A.necks[0] || null;
    const hitState = new Map(); // joint -> { a: [3], w: [3] }
    const body = A.body, bodyRest = { t: restPose.t.slice(body * 3, body * 3 + 3) };
    const st = { phase: 0, bob: 0, push: [0, 0, 0], pushV: [0, 0, 0], look: Q.id(), t: 0, lastSpeed: 0 };
    const P = {
      // parameters (UI-editable)
      locomotion: true, ik: true, springs: true, look: false, breathe: true, undulate: true, hits: true,
      stepHeight: 0.22, stride: 1.0, duty: 0.62, bob: 0.03, stiffness: 0.18, damping: 0.18, gravity: 0.35, lookMax: 55, hitStrength: 1,
    };
    Object.assign(P, opt.params || {});

    function setWorldRot(pose, i, qw) {
      const p = rig.parents[i], pr = p >= 0 ? getR(W, p) : [0, 0, 0, 1];
      pose.r.set(Q.norm(Q.mul(Q.conj(pr), qw)), i * 4);
    }
    const fkSub = (pose, i) => { for (const j of subOf(i)) fkNode(rig, pose, W, j); };
    function rotateWorld(pose, i, dq) { setWorldRot(pose, i, Q.mul(dq, getR(W, i))); fkSub(pose, i); }
    function aim(pose, i, child, target, maxAngle = Math.PI) {
      const a = getP(W, i), b = getP(W, child), from = v3.sub(b, a), to = v3.sub(target, a);
      if (v3.len(from) < 1e-6 || v3.len(to) < 1e-6) return;
      let dq = Q.between(from, to);
      const ang = 2 * Math.acos(Math.min(1, Math.abs(dq[3])));
      if (ang > maxAngle) dq = Q.slerp(Q.id(), dq, maxAngle / ang);
      rotateWorld(pose, i, dq);
    }
    function twoBone(pose, a, b, c, T) {
      const A0 = getP(W, a), B0 = getP(W, b), C0 = getP(W, c);
      const l1 = v3.dist(A0, B0), l2 = v3.dist(B0, C0);
      let d = v3.dist(A0, T); d = Math.max(Math.abs(l1 - l2) + 1e-4, Math.min(l1 + l2 - 1e-4, d));
      const dir = v3.norm(v3.sub(T, A0));
      let pole = v3.sub(v3.sub(B0, A0), v3.scale(dir, v3.dot(v3.sub(B0, A0), dir)));
      if (v3.len(pole) < 1e-5 * (l1 + l2)) pole = fwd;
      pole = v3.norm(v3.sub(pole, v3.scale(dir, v3.dot(pole, dir))));
      const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const Bn = v3.add(v3.add(A0, v3.scale(dir, x)), v3.scale(pole, hh));
      rotateWorld(pose, a, Q.between(v3.sub(B0, A0), v3.sub(Bn, A0)));
      const C1 = getP(W, c), B1 = getP(W, b);
      rotateWorld(pose, b, Q.between(v3.sub(C1, B1), v3.sub(v3.add(A0, v3.scale(dir, d)), B1)));
    }

    // ------------------------------------------------------------ update
    function update(pose, dt, env = {}) {
      dt = Math.min(dt, 1 / 20); st.t += dt;
      const ground = env.ground || (() => groundY), speed = P.locomotion ? (env.speed || 0) : 0;
      fkAll(rig, pose, W);
      // --- gait clock and body
      const strideLen = Math.max(0.2, legLen * (0.9 + 0.45 * Math.min(speed / Math.max(legLen, 1e-3), 3)) * P.stride);
      const freq = speed > 1e-3 ? speed / strideLen : 0;
      const duty = speed > 2.2 * legLen ? Math.max(0.38, P.duty - 0.2) : P.duty;
      st.phase = (st.phase + freq * dt) % 1;
      // body shove from hits (critically damped spring)
      for (let k = 0; k < 3; k++) { st.pushV[k] += (-40 * st.push[k] - 11 * st.pushV[k]) * dt; st.push[k] += st.pushV[k] * dt; }
      // feet
      const scroll = env.scrollAxis || fwd;
      for (const l of legs) {
        const homeW = v3.add([l.home[0], 0, l.home[2]], [st.push[0], 0, st.push[2]]);
        if (speed > 1e-3) {
          const ph = (st.phase + l.off) % 1, prev = l.prevPh ?? ph; l.prevPh = ph;
          const reach = speed * duty / Math.max(freq, 1e-3) / 2;
          if (l.planted) {
            l.pos = v3.sub(l.pos, v3.scale(scroll, speed * dt));          // ride the treadmill
            const behind = -v3.dot(v3.sub(l.pos, homeW), scroll);
            const crossed = prev < duty && ph >= duty;
            if (crossed || behind > 1.15 * reach) {                         // lift: on phase, or early if dragged too far
              l.planted = false; l.swing = 0; l.from = l.pos.slice();
              l.swingDur = Math.max(0.12, (1 - duty) / Math.max(freq, 1e-3));
              l.to = v3.add(homeW, v3.scale(scroll, reach)); l.to[1] = ground(l.to[0], l.to[2]);
            }
          } else {
            l.swing += dt / (l.swingDur || 0.3); const u = Math.min(1, l.swing), e = u * u * (3 - 2 * u);
            l.to[1] = ground(l.to[0], l.to[2]);
            const p = v3.lerp(l.from, l.to, e);
            p[1] = (1 - e) * l.from[1] + e * l.to[1] + Math.sin(Math.PI * u) * P.stepHeight * legLen;
            l.pos = p;
            if (u >= 1) { l.planted = true; l.pos = l.to.slice(); }
          }
          l.settle = false;
        } else {
          // standing: re-step a foot that ended up far from home (after a hit or when stopping)
          if (l.settle) {
            l.swing += dt / 0.32; const u = Math.min(1, l.swing), e = u * u * (3 - 2 * u);
            const p = v3.lerp(l.from, l.to, e); p[1] = (1 - e) * l.from[1] + e * l.to[1] + Math.sin(Math.PI * u) * P.stepHeight * 0.7 * legLen; l.pos = p;
            if (u >= 1) { l.settle = false; l.planted = true; }
          } else {
            l.planted = true;
            const off = v3.dist([l.pos[0], 0, l.pos[2]], homeW);
            if (off > 0.12 * legLen && !legs.some(o => o.settle)) { l.settle = true; l.swing = 0; l.from = l.pos.slice(); l.to = homeW.slice(); l.to[1] = ground(l.to[0], l.to[2]); }
          }
        }
        if (l.planted && !l.settle) l.pos[1] = ground(l.pos[0], l.pos[2]);
      }
      // body height and tilt from the feet under it
      if (legs.length && P.locomotion) {
        let dy = 0; for (const l of legs) dy += (l.planted && !l.settle ? l.pos[1] : ground(l.to[0], l.to[2])) - groundY;
        dy /= legs.length;
        dy -= 0.05 * legLen * Math.min(speed / Math.max(legLen, 1e-3), 1.5);
        const bobv = speed > 1e-3 ? -P.bob * legLen * Math.cos(4 * Math.PI * st.phase) * Math.min(1, speed / legLen) : 0;
        let pitch = 0, roll = 0;
        if (front.length && hind.length) { const fy = front.reduce((a, l) => a + l.pos[1], 0) / front.length, hy = hind.reduce((a, l) => a + l.pos[1], 0) / hind.length, dz = Math.max(1e-3, Math.abs((front[0].home[0] - hind[0].home[0]) * fwd[0] + (front[0].home[2] - hind[0].home[2]) * fwd[2])); pitch = -Math.atan2(fy - hy, dz) * 0.8; }
        const Ls = legs.filter(l => l.side === 'L'), Rs = legs.filter(l => l.side === 'R');
        if (Ls.length && Rs.length) { const ly = Ls.reduce((a, l) => a + l.pos[1], 0) / Ls.length, ry = Rs.reduce((a, l) => a + l.pos[1], 0) / Rs.length, dx = Math.max(1e-3, Math.abs(v3.dot(v3.sub(Ls[0].home, Rs[0].home), left))); roll = Math.atan2(ly - ry, dx) * 0.6; }
        const bp = getP(W, body), off = [st.push[0], dy + bobv + st.push[1], st.push[2]];
        // translate the body joint in world space (convert to its parent's frame)
        const p = rig.parents[body], pr = p >= 0 ? getR(W, p) : [0, 0, 0, 1], ps = p >= 0 ? W.s[p] : 1;
        const lo = Q.rot(Q.conj(pr), off);
        pose.t[body * 3] += lo[0] / ps; pose.t[body * 3 + 1] += lo[1] / ps; pose.t[body * 3 + 2] += lo[2] / ps;
        fkSub(pose, body);
        const tilt = Q.mul(Q.axisAngle(left, pitch), Q.axisAngle(fwd, -roll));
        rotateWorld(pose, body, tilt);
        void bp;
      }
      // --- undulation for legless bodies, tail sway when walking
      const wave = (chainJs, amp, freqW, lag) => { chainJs.forEach((j, k) => { const a = amp * Math.pow((k + 1) / chainJs.length, 1.3) * Math.sin(2 * Math.PI * freqW * st.t - k * lag); rotateWorld(pose, j, Q.axisAngle([0, 1, 0], a)); }); };
      if (P.undulate) {
        if (!legs.length && (env.speed || 0) > 1e-3) { for (const t of tails) wave(t.js, 0.22, Math.min(2.5, 0.4 + (env.speed || 0) * 0.35 / Math.max(A.height, 0.1)), 0.7); }
        else if (speed > 1e-3) for (const t of tails) wave(t.js, 0.05, freq, 0.45);
      }
      // --- breathing
      if (P.breathe) { const b = Math.sin(2 * Math.PI * 0.25 * st.t) * 0.018; for (const j of A.spine) rotateWorld(pose, j, Q.axisAngle(left, b)); if (neck) rotateWorld(pose, neck.joints[0], Q.axisAngle(left, -b * 0.6)); }
      // --- look-at
      if (P.look && neck && env.lookTarget) {
        const hj = neck.head, hp = getP(W, hj), restFwd = Q.rot(Q.mul(getR(W, hj), Q.conj(getR(R0, hj))), fwd);
        const to = v3.norm(v3.sub(env.lookTarget, hp));
        let dq = Q.between(restFwd, to); const ang = 2 * Math.acos(Math.min(1, Math.abs(dq[3]))), max = P.lookMax * Math.PI / 180;
        if (ang > max) dq = Q.slerp(Q.id(), dq, max / ang);
        st.look = Q.slerp(st.look, dq, 1 - Math.exp(-dt * 6));
        const js = neck.joints, wts = js.map((_, i) => (i + 1)), sum = wts.reduce((a, b) => a + b, 0);
        for (let i = 0; i < js.length; i++) rotateWorld(pose, js[i], Q.slerp(Q.id(), st.look, wts[i] / sum));
      }
      // --- hit reactions
      if (hitState.size) {
        for (const [j, h] of hitState) {
          for (let k = 0; k < 3; k++) { h.w[k] += (-55 * h.a[k] - 7 * h.w[k]) * dt; h.a[k] += h.w[k] * dt; }
          if (Math.hypot(...h.a) + Math.hypot(...h.w) * 0.1 < 1e-4) { hitState.delete(j); continue; }
          rotateWorld(pose, j, Q.fromVec(h.a));
        }
      }
      // --- spring chains (tails and arms lag and settle)
      if (P.springs) for (const ch of tails.concat(arms)) springChain(pose, ch, dt);
      // --- foot IK last, so feet stay where the planner put them
      if (P.ik && P.locomotion) for (const l of legs) {
        const js = l.js, T = [l.pos[0], l.pos[1] + l.lift, l.pos[2]];
        if (js.length >= 4) {
          const meta = v3.sub(getP(W, js[3]), getP(W, js[2]));
          const footRot = getR(W, js[3]);
          twoBone(pose, js[0], js[1], js[2], v3.sub(T, meta));
          aim(pose, js[2], js[3], T);
          // keep the foot's base orientation, tilted to the ground
          let qf = footRot;
          if (env.normal) { const nn = env.normal(l.pos[0], l.pos[2]); qf = Q.mul(Q.between([0, 1, 0], nn), footRot); }
          setWorldRot(pose, js[3], qf); fkSub(pose, js[3]);
        } else if (js.length === 3) twoBone(pose, js[0], js[1], js[2], T);
        else if (js.length === 2) aim(pose, js[0], js[1], T);
      }
    }
    function springChain(pose, ch, dt) {
      const js = ch.js; if (js.length < 2) return;
      const n = js.length;
      if (!ch.x) { ch.x = js.map(j => getP(W, j)); ch.xp = ch.x.map(p => p.slice()); }
      const steps = Math.max(1, Math.round(dt / (1 / 60))), h = dt / steps;
      // animated targets from the current pose
      const target = js.map(j => getP(W, j));
      for (let s = 0; s < steps; s++) {
        ch.x[0] = target[0].slice();
        for (let k = 1; k < n; k++) {
          const x = ch.x[k], xp = ch.xp[k], vel = v3.scale(v3.sub(x, xp), 1 - P.damping);
          const pull = v3.scale(v3.sub(target[k], x), P.stiffness);
          ch.xp[k] = x.slice();
          ch.x[k] = v3.add(v3.add(x, vel), v3.add(pull, [0, -P.gravity * 9.8 * h * h * 0.5, 0]));
          // keep the bone length
          const L = v3.dist(target[k - 1], target[k]), d = v3.sub(ch.x[k], ch.x[k - 1]), dl = v3.len(d) || 1;
          ch.x[k] = v3.add(ch.x[k - 1], v3.scale(d, L / dl));
        }
      }
      for (let k = 0; k < n - 1; k++) aim(pose, js[k], js[k + 1], ch.x[k + 1], 0.9);
    }

    // ------------------------------------------------------------ interaction
    /** nearest bone to a ray: { joint, point, dist } */
    function pick(ray, radii) {
      let best = null;
      for (let i = 0; i < n; i++) {
        const p = rig.parents[i]; if (p < 0 || (jointSet && !jointSet.has(p))) continue;
        const a = getP(W, p), b = getP(W, i), r = (radii && radii[p]) || 0.15 * legLen;
        const hit = raySeg(ray, a, b);
        if (hit && hit.d < r && (!best || hit.t < best.t)) best = { joint: p, child: i, point: hit.p, t: hit.t, dist: hit.d };
      }
      return best;
    }
    function hit(joint, point, dir, strength = 1) {
      if (!P.hits) return;
      const s = strength * P.hitStrength;
      let j = joint, fall = 1;
      for (let k = 0; k < 6 && j >= 0; k++) {
        const jp = getP(W, j), arm = v3.sub(point, jp), ax = v3.cross(arm, dir), L = v3.len(arm) || 1;
        const imp = v3.scale(ax, 2.6 * s * fall / L);
        const h = hitState.get(j) || { a: [0, 0, 0], w: [0, 0, 0] };
        h.w = v3.add(h.w, imp); hitState.set(j, h);
        fall *= 0.55; if (j === body) break; j = rig.parents[j];
      }
      const shove = v3.scale([dir[0], 0, dir[2]], 0.9 * s * legLen);
      st.pushV = v3.add(st.pushV, shove);
    }
    function reset() { legs.forEach(l => { l.pos = l.home.slice(); l.planted = true; l.settle = false; }); tails.concat(arms).forEach(c => { c.x = null; }); hitState.clear(); st.push = [0, 0, 0]; st.pushV = [0, 0, 0]; st.look = Q.id(); }

    // ------------------------------------------------------------ debug geometry for overlays
    function debug() {
      const feet = [], targets = [], chains = [];
      for (const l of legs) { feet.push(...l.pos); if (!l.planted || l.settle) targets.push(...l.to); }
      for (const ch of tails.concat(arms)) if (ch.x) for (let k = 1; k < ch.x.length; k++) chains.push(...ch.x[k - 1], ...ch.x[k]);
      return { feet, targets, chains };
    }
    return { update, hit, pick, reset, debug, params: P, analysis: A, legs, world: W, rest: R0, legLen, forward: fwd, get phase() { return st.phase; } };
  }
  function raySeg(ray, a, b) { // closest approach between a ray and a segment
    const u = ray.d, v = v3.sub(b, a), w = v3.sub(ray.o, a), aa = v3.dot(u, u), bb = v3.dot(u, v), cc = v3.dot(v, v), dd = v3.dot(u, w), ee = v3.dot(v, w);
    const den = aa * cc - bb * bb; let sc, tc;
    if (den < 1e-9) { sc = 0; tc = cc > 0 ? ee / cc : 0; } else { sc = (bb * ee - cc * dd) / den; tc = (aa * ee - bb * dd) / den; }
    tc = Math.max(0, Math.min(1, tc)); sc = Math.max(0, (bb * tc - dd) / aa);
    const p1 = v3.add(ray.o, v3.scale(u, sc)), p2 = v3.add(a, v3.scale(v, tc));
    return { t: sc, d: v3.dist(p1, p2), p: p2 };
  }

  // ---------------------------------------------------------------- terrain (periodic along the treadmill axis)
  /** returns { height(x, z), normal(x, z), period } — a ground profile in world units, 0 at the base level */
  function terrain(kind, amp, scale = 1, period = 24) {
    const k = 2 * Math.PI / period;
    let f;
    if (kind === 'hills') f = (x, z) => amp * (0.55 * Math.sin(z * k * 2 + 0.7) * Math.cos(x * 0.35 / scale) + 0.3 * Math.sin(z * k * 5 + x * 0.4 / scale) + 0.15 * Math.sin(z * k * 9 - x * 0.9 / scale));
    else if (kind === 'steps') f = (x, z) => { const s = (z / period * 8) % 1, i = Math.floor(z / period * 8); const lv = [0, 1, 2, 1, 0, -1, 0, 1][((i % 8) + 8) % 8]; const nx = [0, 1, 2, 1, 0, -1, 0, 1][(((i + 1) % 8) + 8) % 8]; const e = Math.max(0, Math.min(1, ((s + 1) % 1 - 0.85) / 0.15)); return amp * 0.5 * (lv + (nx - lv) * e * e * (3 - 2 * e)); };
    else if (kind === 'rubble') f = (x, z) => { let h = 0; for (let o = 0; o < 3; o++) { const fr = (o + 1) * 3; h += Math.pow(Math.abs(Math.sin(z * k * fr * 2 + o * 1.7) * Math.sin(x * fr * 0.9 / scale + o)), 3) / (o + 1); } return amp * 0.9 * h; };
    else f = () => 0;
    const e = 0.02 * scale;
    return { height: f, normal: (x, z) => v3.norm([f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)]), period };
  }

  root.LabMotion = { analyze, create, terrain, makeWorld, fkAll };
})(typeof self !== 'undefined' ? self : this);
