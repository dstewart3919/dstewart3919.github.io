// Hit effects from rock-smasher: flying chips and sparks, and synthesized impact sounds. Chips take a colour per hit here,
// and wood, plastic, soft and spilled things have voices of their own.
import * as THREE from 'three';

/* ---------- chips: small irregular stones that fly, bounce and fade ---------- */
export function makeChips(scene, N = 260) {
  const geo = new THREE.IcosahedronGeometry(1, 0), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = .6 + .8 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .7, p.getZ(i) * k); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  const st = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 0, col: new THREE.Color() }));
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), dq = new THREE.Quaternion(); let next = 0, live = 0;
  return {
    emit(at, dir, n, size, speed, color) {
      for (let i = 0; i < n; i++) {
        const c = st[next]; next = (next + 1) % N;
        c.life = 1.6 + Math.random() * 1.4; c.s = size * (.3 + Math.random() * .9); c.p.copy(at); c.col.copy(color);
        c.v.set(Math.random() - .5, Math.random() * .8 + .2, Math.random() - .5).multiplyScalar(2).addScaledVector(dir, 1.2).normalize().multiplyScalar(speed * (.5 + Math.random()));
        c.q.set(Math.random(), Math.random(), Math.random(), Math.random()).normalize(); c.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(30);
      }
      live = 1;
    },
    step(dt) {
      if (!live) return false; let any = false, k = 0;
      for (const c of st) {
        if (c.life <= 0) continue; c.life -= dt; if (c.life <= 0) continue; any = true;
        c.v.y -= 9.81 * dt; c.p.addScaledVector(c.v, dt);
        if (c.p.y < c.s * .5) { c.p.y = c.s * .5; if (c.v.y < 0) c.v.y *= -.35; c.v.x *= .7; c.v.z *= .7; c.w.multiplyScalar(.7); }
        dq.setFromAxisAngle(S.copy(c.w).normalize(), c.w.length() * dt); c.q.premultiply(dq);
        const sc = c.s * Math.min(1, c.life * 2); M.compose(c.p, c.q, S.set(sc, sc, sc)); mesh.setColorAt(k, c.col); mesh.setMatrixAt(k++, M);
      }
      mesh.count = k; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; live = any ? 1 : 0; return any;
    },
  };
}

/* ---------- sparks and embers: bright streaks drawn above 1 so they bloom ---------- */
export function makeSparks(scene, N = 240) {
  const pos = new Float32Array(N * 6), col = new Float32Array(N * 6), st = Array.from({ length: N }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color() }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  lines.frustumCulled = false; scene.add(lines); let next = 0, live = 0;
  return {
    emit(at, dir, n, color, speed, life = .35, drag = 1) {
      for (let i = 0; i < n; i++) {
        const s = st[next]; next = (next + 1) % N;
        s.life = s.max = life * (.5 + Math.random()); s.drag = drag; s.p.copy(at); s.c.copy(color);
        s.v.set(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(2.2).addScaledVector(dir, 1.4).normalize().multiplyScalar(speed * (.4 + Math.random()));
      }
      live = 1;
    },
    step(dt) {
      if (!live) return false; let any = false;
      st.forEach((s, i) => {
        const o = i * 6;
        if (s.life <= 0) { pos.fill(0, o, o + 6); col.fill(0, o, o + 6); return; }
        s.life -= dt; any = true; s.v.y -= 6 * dt; s.v.multiplyScalar(1 - s.drag * dt); s.p.addScaledVector(s.v, dt);
        if (s.p.y < .005) { s.p.y = .005; s.v.y *= -.3; }
        const k = Math.max(0, s.life / s.max), tail = .008 + .014 * k;
        pos[o] = s.p.x; pos[o + 1] = s.p.y; pos[o + 2] = s.p.z; pos[o + 3] = s.p.x - s.v.x * tail; pos[o + 4] = s.p.y - s.v.y * tail; pos[o + 5] = s.p.z - s.v.z * tail;
        for (let c = 0; c < 2; c++) { col[o + c * 3] = s.c.r * k; col[o + c * 3 + 1] = s.c.g * k; col[o + c * 3 + 2] = s.c.b * k * (1 - c * .5); }
      });
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; live = any ? 1 : 0; return any;
    },
  };
}

/* ---------- sounds: each material family has its own voice ---------- */
export function makeSounds() {
  let a = null, noise = null;
  const ctx = () => {
    try {
      if (!a) { a = new (window.AudioContext || window.webkitAudioContext)(); noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (a.state === 'suspended') a.resume();
    } catch (e) { a = null; }
    return a;
  };
  const burst = (t, len, type, f0, f1, gain, q = .7) => {
    const s = a.createBufferSource(); s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .4;
    const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    const g = a.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random() * 1.5, len + .05);
  };
  const tone = (t, f, len, gain, type = 'sine', f1) => {
    const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .05);
  };
  const ring = (t, f, ratios, len, gain) => { ratios.forEach((r, i) => tone(t, f * r * (1 + (Math.random() - .5) * .01), len / (1 + i * .6), gain / (1 + i))); };
  return {
    wake: ctx,
    play(kind, power, broke) {
      if (!ctx()) return; const t = a.currentTime, P = .25 + .75 * power;
      if (kind === 'blast') { burst(t, 1.6, 'lowpass', 5000, 60, .9, .5); tone(t, 70, 1.1, .8, 'sine', 28); burst(t + .05, .5, 'highpass', 3000, 800, .25); return; }
      if (kind === 'glass') {
        burst(t, .05, 'highpass', 4000, 2500, .25 * P);
        const n = broke ? 7 : 1; for (let i = 0; i < n; i++) ring(t + (broke ? Math.random() * .45 : 0), 1700 + Math.random() * 1700, [1, 2.76, 5.4], broke ? .7 : 1.1, (broke ? .1 : .16) * P);
      } else if (kind === 'metal') {
        burst(t, .04, 'highpass', 3000, 1500, .2 * P); ring(t, 520 + Math.random() * 280, [1, 2.4, 3.9, 5.2, 6.8], broke ? 1.4 : 1.7, .2 * P);
      } else if (kind === 'wood') {
        const f = 150 + Math.random() * 90; ring(t, f, [1, 2.7, 4.6], broke ? .22 : .16, .34 * P); burst(t, .05, 'bandpass', 1800, 700, .3 * P, 1.2);
        if (broke) for (let i = 0; i < 9; i++) burst(t + Math.random() * .22, .03 + Math.random() * .05, 'bandpass', 900 + Math.random() * 2400, 600, .28 * P, 2.5);
      } else if (kind === 'plastic') {
        ring(t, 330 + Math.random() * 160, [1, 1.9, 3.1], .1, .24 * P); burst(t, broke ? .16 : .05, 'bandpass', 2600, 900, .28 * P, 1); if (broke) for (let i = 0; i < 5; i++) burst(t + Math.random() * .15, .03, 'highpass', 2500, 1500, .16 * P);
      } else if (kind === 'splash') {
        for (let i = 0; i < 6; i++) { const f = 350 + Math.random() * 700; tone(t + Math.random() * .25, f, .09, .07 * P, 'sine', f * 1.7); } burst(t, .35, 'lowpass', 2400, 500, .2 * P);
      } else if (kind === 'cut') {
        burst(t, .16, 'bandpass', 5200, 1800, .22, 1.4); burst(t + .02, .12, 'highpass', 6000, 3500, .1);
      } else if (kind === 'soft') {
        burst(t, broke ? .55 : .25, 'lowpass', 1100, 250, .35 * P); for (let i = 0; i < (broke ? 6 : 2); i++) burst(t + .03 + Math.random() * .25, .07, 'bandpass', 900 + Math.random() * 600, 400, .12 * P, 1.5);
      } else {
        burst(t, broke ? .7 : .16, 'lowpass', broke ? 2600 : 1500 + 1500 * power, broke ? 300 : 500, .25 + .35 * power);
        tone(t, broke ? 70 : 110, .22, .1 + .35 * power, 'sine', 40);
      }
    },
  };
}
