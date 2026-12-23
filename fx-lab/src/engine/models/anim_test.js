/* =====================================================================
   Predator Engine · animation test (models/anim_test.js): class AnimTestSystem (AnimTest). Shows the glTF animation playback working in the world.
   Command animtest [on|off|car|boat|test|cycle|at <x> <z>|play <clip> [fade]]: models are placed on the ground in front of the camera (or at x z) and play their clips:
   test   a tiny glTF made here at load (built in memory as a real .glb, read by the model system's reader like any other model): a bar skinned to two
      bones and two boxes moved by node animation. Its clips cover each kind of key: Wave (LINEAR rotations on the bones: the bar bends), Bounce
      (CUBICSPLINE translation: a box bounces), Step (STEP rotation and scale: a box turns in quarter turns). Drawn with material 'anim.test'.
   car    the silver supercar from the car system's pack (through the asset manager, so it is fetched once for both): its own clips (Idle, Drive, Launch,
      Corner, Brake, Systems Check), skinned on its ten joints
   boat   the patrol boat's clips (Idle, Cruise, Hard Turn) on its four joints
   With cycle on (default) each model crossfades to its next clip every few seconds (the mixer's play(name, fade)), so the blending is seen too.
   Mixers are named 'test', 'car', 'boat': GE.anim('car').play('Brake',.5). Drawn in the world pass and the sun's shadow cascades (with the props).
   ===================================================================== */
function geAnimTestGLB() {
  const bin = [], views = [], accs = [];
  let len = 0;
  const add = (arr, type, ct, o = {}) => {
    const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - len % 4) % 4;
    if (pad) {
      bin.push(new Uint8Array(pad));
      len += pad;
    }
    views.push({ buffer: 0, byteOffset: len, byteLength: b.byteLength });
    bin.push(b);
    len += b.byteLength;
    const nc = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    accs.push({ bufferView: views.length - 1, componentType: ct, count: arr.length / nc, type, ...o });
    return accs.length - 1;
  };
  /* the bar: 7 rings of 4 corners up to 2 m, weights from bone 0 to bone 1 round the middle */
  const P = [], N = [], Jt = [], Wt = [], I = [], h = .22, C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], R = 7;
  for (let r = 0; r < R; r++) {
    const y = r * 2 / (R - 1), w1 = Math.min(1, Math.max(0, (y - .55) / .9)), s = w1 * w1 * (3 - 2 * w1);
    for (const [cx, cz] of C4) {
      P.push(cx * h, y, cz * h);
      const l = Math.SQRT2;
      N.push(cx / l, 0, cz / l);
      Jt.push(0, 1, 0, 0);
      Wt.push(1 - s, s, 0, 0);
    }
  }
  for (let r = 0; r < R - 1; r++)
    for (let k = 0; k < 4; k++) {
      const a = r * 4 + k, b = r * 4 + (k + 1) % 4, c = a + 4, d = b + 4;
      I.push(a, c, b, b, c, d);
    }
  I.push(0, 1, 2, 0, 2, 3);
  const top = (R - 1) * 4;
  I.push(top, top + 2, top + 1, top, top + 3, top + 2);
  const aBP = add(new Float32Array(P), 'VEC3', 5126, { min: [-h, 0, -h], max: [h, 2, h] }), aBN = add(new Float32Array(N), 'VEC3', 5126), aBJ = add(new Uint8Array(Jt), 'VEC4', 5121), aBW = add(new Float32Array(Wt), 'VEC4', 5126), aBI = add(new Uint16Array(I), 'SCALAR', 5123);
  /* the box: 24 corners, flat faces, a colour per face (8-bit normalised, so the reader's normalised path is used) */
  const BP = [], BN = [], BC = [], BI = [], F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], FC = [[230, 60, 40], [40, 140, 230], [240, 200, 40], [60, 200, 90], [200, 80, 220], [240, 240, 240]];
  F.forEach((n, f) => {
    const u = Math.abs(n[1]) > .5 ? [1, 0, 0] : [0, 1, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], b = BP.length / 3;
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      BP.push(n[0] + u[0] * su + v[0] * sv, n[1] + u[1] * su + v[1] * sv, n[2] + u[2] * su + v[2] * sv);
      BN.push(...n);
      BC.push(...FC[f], 255);
    }
    BI.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const aCP = add(new Float32Array(BP), 'VEC3', 5126, { min: [-1, -1, -1], max: [1, 1, 1] }), aCN = add(new Float32Array(BN), 'VEC3', 5126), aCC = add(new Uint8Array(BC), 'VEC4', 5121, { normalized: true }), aCI = add(new Uint16Array(BI), 'SCALAR', 5123);
  const ibm = add(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1]), 'MAT4', 5126);
  const qz = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)], qy = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], d = Math.PI / 180, T = a => add(new Float32Array(a), 'SCALAR', 5126, { min: [a[0]], max: [a[a.length - 1]] }), V = (a, t) => add(new Float32Array(a.flat()), t, 5126);
  const tW = T([0, .5, 1, 1.5, 2]), wave1 = V([0, 45, 0, -45, 0].map(a => qz(a * d)), 'VEC4'), wave0 = V([0, 12, 0, -12, 0].map(a => qz(a * d)), 'VEC4');
  const tB = T([0, .6, 1.2]), bounce = V([[0, 0, 0], [1.4, .6, 0], [0, 5, 0], [0, 0, 0], [1.4, 1.9, 0], [0, 0, 0], [0, -5, 0], [1.4, .6, 0], [0, 0, 0]], 'VEC3'), tB2 = T([0, 1.2]), lean = V([qz(0), qz(10 * d)], 'VEC4');
  const tS = T([0, .4, .8, 1.2, 1.6]), spin = V([0, 90, 180, 270, 360].map(a => qy(a * d)), 'VEC4'), tS2 = T([0, .4, .8, 1.2]), squash = V([[.5, .5, .5], [.62, .36, .62], [.5, .5, .5], [.62, .36, .62]], 'VEC3');
  const smp = (input, output, interpolation) => ({ input, output, interpolation });
  const json = { asset: { version: '2.0', generator: 'Predator Engine animation test' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ name: 'root', children: [1, 3, 4, 5] }, { name: 'bone0', children: [2] }, { name: 'bone1', translation: [0, 1, 0] }, { name: 'bar', mesh: 0, skin: 0 }, { name: 'bouncer', mesh: 1, translation: [1.4, .6, 0], scale: [.5, .5, .5] }, { name: 'spinner', mesh: 1, translation: [-1.4, .6, 0], scale: [.4, .8, .4] }],
    skins: [{ name: 'bar skin', joints: [1, 2], inverseBindMatrices: ibm }],
    meshes: [{ name: 'bar', primitives: [{ attributes: { POSITION: aBP, NORMAL: aBN, JOINTS_0: aBJ, WEIGHTS_0: aBW }, indices: aBI, material: 0 }] }, { name: 'box', primitives: [{ attributes: { POSITION: aCP, NORMAL: aCN, COLOR_0: aCC }, indices: aCI, material: 1 }] }],
    materials: [{ name: 'bar', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], roughnessFactor: .5 } }, { name: 'box', pbrMetallicRoughness: { baseColorFactor: [1.2, 1.2, 1.2, 1], roughnessFactor: .4 } }],
    animations: [{ name: 'Wave', samplers: [smp(tW, wave1, 'LINEAR'), smp(tW, wave0, 'LINEAR')], channels: [{ sampler: 0, target: { node: 2, path: 'rotation' } }, { sampler: 1, target: { node: 1, path: 'rotation' } }] },
      { name: 'Bounce', samplers: [smp(tB, bounce, 'CUBICSPLINE'), smp(tB2, lean, 'LINEAR')], channels: [{ sampler: 0, target: { node: 4, path: 'translation' } }, { sampler: 1, target: { node: 1, path: 'rotation' } }] },
      { name: 'Step', samplers: [smp(tS, spin, 'STEP'), smp(tS2, squash, 'STEP')], channels: [{ sampler: 0, target: { node: 5, path: 'rotation' } }, { sampler: 1, target: { node: 4, path: 'scale' } }] }],
    accessors: accs, bufferViews: views, buffers: [{ byteLength: 0 }] };
  const pad = (4 - len % 4) % 4;
  if (pad) {
    bin.push(new Uint8Array(pad));
    len += pad;
  }
  json.buffers[0].byteLength = len;
  let js = new TextEncoder().encode(JSON.stringify(json));
  const jp = (4 - js.length % 4) % 4;
  if (jp) {
    const t = new Uint8Array(js.length + jp);
    t.set(js);
    t.fill(32, js.length);
    js = t;
  }
  const out = new Uint8Array(12 + 8 + js.length + 8 + len), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, out.length, true);
  dv.setUint32(12, js.length, true);
  dv.setUint32(16, 0x4E4F534A, true);
  out.set(js, 20);
  const o = 20 + js.length;
  dv.setUint32(o, len, true);
  dv.setUint32(o + 4, 0x004E4942, true);
  let q = o + 8;
  for (const b of bin) {
    out.set(b, q);
    q += b.byteLength;
  }
  return out.buffer;
}
class AnimTestSystem extends PESystem {
  static key = 'animTest';
  static needs = ['anim', 'models', 'terrain', 'frame'];
  static uses = ['commands', 'assets']; /* asked for when they are there */
  constructor() {
    super('models.animtest', { label: 'Animation test: the built-in glTF, the car and the boat playing their clips', file: 'models/anim_test.js', groups: ['Resources'] });
    this.on = false;
    this.models = [];
    this.cycle = true;
    this.calls = 0;
    this.msg = '';
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const S = this;
    R.commands.on('animtest', a => this.cmd(a), 'animtest [on|off|test|car|boat|cycle|at <x> <z>|play <clip> [fade]]: put models that play their glTF clips in front of the camera');
    GE.animTest = a => this.cmd(a);
    Predator.step('models.animtest', 'animation test: crossfade to the next clip', (dt) => {
      if (!this.on || !this.cycle)
        return;
      for (const M of this.models) {
        M.t += dt;
        if (M.t > M.every) {
          M.t = 0;
          const c = M.mixer.rig.clips;
          if (c.length > 1) {
            M.ci = (M.ci + 1) % c.length;
            M.mixer.play(M.ci, .6);
          }
        }
      }
    }, 116);
    const prev = this.R.core.hook('propsDraw');
    this.R.core.hook('propsDraw', function (P, U, depth) {
      if (prev)
        prev.call(this, P, U, depth);
      S.draw(P, U, depth);
    });
  }
  cmd(a) {
    const w = String(a || 'on').trim().split(/\s+/);
    if (w[0] === 'off') {
      for (const M of this.models) {
        M.mixer.dispose();
        M.D.free();
      }
      this.models = [];
      this.on = false;
      return 'animation test off';
    }
    if (w[0] === 'report')
      return this.report();
    if (w[0] === 'cycle') {
      this.cycle = !this.cycle;
      return 'clip cycle ' + (this.cycle ? 'on' : 'off');
    }
    if (w[0] === 'play') {
      const m = this.models[0];
      return m ? m.mixer.play(w[1], +(w[2] ?? .4)) : 'no test model (animtest first)';
    }
    if (w[0] === 'at') {
      this.anchor = { x: +w[1] || 0, z: +w[2] || 0 };
      w[0] = 'on';
    } /* animtest at x z: stand there instead of in front of the camera */
    this.on = true;
    const want = w[0] === 'on' ? ['test', 'car'] : [w[0]];
    for (const k of want)
      this.add(k);
    return this.report();
  }
  /* where to stand: on the ground in front of the camera, side by side */
  spot(k) {
    if (this.anchor) {
      const A = this.anchor, off = { test: -2.5, car: 2.5, boat: 9 }[k] ?? 0, x = A.x + off, z = A.z;
      return { x, z, y: Math.max(this.R.terrain.heightAt ? this.R.terrain.heightAt(x, z) : 0, 0), yaw: 0, dist: 0 };
    }
    const e = this.R.frame.eye || [0, 20, 0], f = this.R.frame.cam && this.R.frame.cam.f || [0, 0, 1], L = Math.hypot(f[0], f[2]) || 1, fx = f[0] / L, fz = f[2] / L, off = { test: -3, car: 3, boat: 9 }[k] ?? 0, h = (x, z) => this.R.terrain.heightAt ? this.R.terrain.heightAt(x, z) : 0;
    let dist = k === 'boat' ? 22 : 13;
    if (k !== 'boat')
      for (let d = dist; d < 90; d += 4) {
        const x = e[0] + fx * d, z = e[2] + fz * d;
        if (h(x, z) > .5) {
          dist = d;
          break;
        }
      } /* the first dry ground ahead (the boat stays on the water) */
    if (this.models.length && k !== 'boat')
      dist = this.models[0].dist || dist; /* side by side with the first one */
    const x = e[0] + fx * dist - fz * off, z = e[2] + fz * dist + fx * off;
    return { x, z, y: Math.max(h(x, z), 0), yaw: Math.atan2(-fx, -fz), dist };
  }
  add(k) {
    if (this.models.some(M => M.k === k) || this.pending === k)
      return;
    const A = this.R.assets;
    const go = M => {
      const rig = this.R.anim.rig(M), D = this.R.anim.drawable(M), mixer = this.R.anim.add(k, this.R.anim.mixer(rig)), c0 = k === 'car' ? Math.max(0, rig.clips.findIndex(c => c.name === 'Systems Check')) : 0, s = this.spot(k);
      if (rig.clips.length)
        mixer.play(c0, 0);
      this.models.push({ k, M, rig, D, mixer, ...s, scale: k === 'test' ? 1 : 1, t: 0, ci: c0, every: k === 'test' ? 3 : 4.5 });
      this.pending = null;
      this.msg = '';
    };
    if (k === 'test') {
      go(this.R.models.glb(geAnimTestGLB()));
      return;
    }
    const src = k === 'car' ? (typeof GC_CARS !== 'undefined' ? GC_CARS[0].src : null) : k === 'boat' ? (typeof SEAB_SRC !== 'undefined' ? SEAB_SRC : null) : null;
    if (!src) {
      this.msg = 'no model ' + k;
      return;
    }
    this.pending = k;
    A.model(src).then(go).catch(e => {
      this.pending = null;
      this.msg = k + ' could not load: ' + String(e && e.message || e).slice(0, 80);
    });
  }
  draw(P, U, depth) {
    if (!this.on || !this.models.length)
      return;
    let calls = 0;
    const c = Math.cos, s = Math.sin;
    for (const M of this.models) {
      const a = M.yaw, sc = M.scale, Mp = new Float32Array([c(a) * sc, 0, -s(a) * sc, 0, 0, sc, 0, 0, s(a) * sc, 0, c(a) * sc, 0, M.x, M.y, M.z, 1]);
      calls += this.R.anim.draw(M.D, M.mixer, Mp, U, depth, M.k === 'test' ? 'anim.test' : 'anim.model');
    }
    if (!depth)
      this.calls = calls;
  }
  report() {
    return { on: this.on, cycle: this.cycle, models: this.models.map(M => ({ model: M.k, at: [+M.x.toFixed(1), +M.y.toFixed(1), +M.z.toFixed(1)], clips: M.rig.clips.map(c => c.name + ' (' + c.channels.map(h => h.interp[0]).join('') + ')'), triangles: M.D.tris, joints: M.rig.skins.reduce((n, s) => n + s.joints.length, 0), playing: M.mixer.state().playing })), pending: this.pending || null, msg: this.msg || null, draws: this.calls };
  }
  line() {
    return this.on ? `animation test: ${this.models.map(M => M.k + ' (' + M.rig.clips.length + ' clips, playing ' + M.mixer.actions.map(a => a.clip.name).join('+') + ')').join(' · ')}${this.pending ? ' · loading ' + this.pending : ''}${this.msg ? ' · ' + this.msg : ''} · ${this.calls} draws` : '';
  }
}
