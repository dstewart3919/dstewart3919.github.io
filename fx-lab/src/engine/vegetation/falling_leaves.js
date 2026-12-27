/* =====================================================================
   Predator Engine · vegetation · falling leaves (vegetation/falling_leaves.js): class FallingLeafSystem (LeafFall). v182.
   After three.quarks' alpha-test leaves demo (FX Lab effect qk_leaves, new_effects17.js): its leaf mesh (leave.glb, QK_LEAF) and leaf texture (QK_TEX.leaf),
   opaque, alpha-tested, tumbling in 3D. Here the leaves come off the real trees round the camera instead of a box in the sky.
   What it does each frame:
   trees      every half second the trees and bushes within the range are read from the vegetation system's chunks (G.veg.ch: place, height, size,
        species). Each species gives its leaf colour (DynamicPlants' leafHue, as the tree's leaf atlas paints it); conifers drop none, bushes fewer.
   how many   a rate per tree from the amount setting, times the season (WorldRules' phase: many more in autumn, few in winter and spring) and the wind
        (Wind.now: a stronger wind and every gust shake loose more). Capped per amount.
   a leaf     starts in the crown, is carried by the global wind (Wind.now, with gusts; less near the ground, where it is sheltered) plus a little
        turbulence of its own; it falls slowly when flat and fast when edge-on, swings side to side (flutter) and tumbles about its own axis.
   landing    on the ground it lies flat (a random turn, face up or down, lifted by the local slope) and rests for a while, then shrinks away; on the sea it
        floats and drifts. A strong gust may lift a resting leaf again (setting).
   colour     the tree's leaf colour, a little brown for some (old leaves), in autumn many turn gold, orange, red or brown; the season tint (uSeas, the same
        formula the plants use) on top, so a fallen leaf matches its tree.
   Drawing: all leaves are one instanced draw (position, size, turn as a quaternion, colour per leaf) in the opaque world pass beside the rocks: lit by the sun
   (with its shadows, light through the leaf from behind), the sky light, the spot light, fog and the cel look; they write the deferred layers. They cast no
   shadow unless the setting asks (then one more instanced draw per shadow cascade).
   Simulation is on the CPU (a few hundred to a few thousand leaves, well under a millisecond); every leaf is uploaded in one buffer each frame.
   Settings: group Falling leaves (Off = the old look). Command: leaves (numbers), leafburst [n] (n leaves off the trees near the camera now).
   ===================================================================== */
const GE_FLEAF_AMT = { 'Off': [0, 0], 'Gentle': [.025, 300], 'Moderate': [.08, 900], 'Heavy': [.25, 2000], 'Storm of leaves': [.7, 4000] }; /* leaves a second per tree, most at once */
const GE_FLEAF_AUT = [[.8, .22, .02], [.85, .55, .04], [.62, .05, .02], [.32, .15, .05], [.7, .38, .06]]; /* autumn colours (linear): orange, gold, red, brown, ochre */
const GE_FLEAF_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV;
  layout(location=3) in vec4 aI0; layout(location=4) in vec4 aI1; layout(location=5) in vec4 aI2; uniform mat4 uVP; ${GE_BEND} out vec3 vP,vN,vC; out vec2 vUv;
  vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
  void main(){ vec3 p=aI0.xyz+qr(aI1,aP*aI0.w); vP=p; vN=qr(aI1,aN); vC=aI2.rgb; vUv=aUV; gl_Position=uVP*vec4(geBend(p),1.); }`;
class FallingLeafSystem extends PESystem {
  static key = 'leaves';
  static needs = ['terrain', 'water', 'vegetation', 'frame'];
  static uses = ['worldRules', 'wind', 'assets', 'commands']; /* asked for when they are there */
  constructor() {
    super('vegetation.leaves', { label: 'Falling leaves off the trees near the camera, carried by the wind', file: 'vegetation/falling_leaves.js', groups: ['Falling leaves'] });
    this.cap = 0;
    this.n = 0;
    this.D = null;
    this.C = null;
    this.I = null;
    this.trees = [];
    this.tw = 0;
    this.tT = -1e9;
    this.tEye = [0, -1e9, 0];
    this.acc = 0;
    this.spec = {};
    this.ms = 0;
    this.drawMs = 0;
    this.calls = 0;
    this.emitted = 0;
    this.landed = 0;
    this.lifted = 0;
    this.rate = 0;
    this.tex = null;
    this.texOk = false;
    this.warm = false;
    this.rs = 12345;
  }
  /* its own random numbers, so the engine's shared sequence (geRnd) is not moved by the leaves */
  rnd() {
    let t = this.rs = (this.rs + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  isOn(P) {
    return !!(GE_FLEAF_AMT[P.leaves] || [0])[0];
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, {}, { leavesDraw: 'draw' });
    R.commands.on('leaves', () => this.report(), 'leaves: falling leaves in numbers (how many falling, resting, rate, cost)');
    GE.leaves = () => this.report();
    R.commands.on('leafburst', n => this.burst(+n || 200), 'leafburst [n]: n leaves come off the trees near the camera at once');
    GE.leafburst = n => this.burst(n || 200);
    Predator.step('vegetation.leaves', 'falling leaves: off the trees, with the wind, onto the ground', (dt, t, P) => this.step(dt, P), 85);
  }
  /* ---------- trees and their leaf colours ---------- */
  hsl(h, s, l) {
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return [f(0), f(8), f(4)].map(c => Math.pow(c, 2.2));
  }
  specOf(name) {
    if (this.spec[name])
      return this.spec[name];
    const T = (typeof DP !== 'undefined' && DP.tree && DP.tree.TREE_PRESETS) || {}, p = T[name] || {}, st = p.leafStyle || 'broadleaf';
    return this.spec[name] = { w: st === 'needle' ? 0 : 1, col: this.hsl(p.leafHue ?? 105, .55, .36), style: st };
  }
  gather(P, eye, cam) {
    cam = cam || eye;
    const V = this.R.vegetation.veg;
    this.trees = [];
    this.tw = 0;
    if (!V || !V.ch || !V.sets || !V.sets.length)
      return;
    const S = this.R.terrain.size, R = P.leafRange ?? 35, cs = S / 16, CR = [.24, .34, .5], names = [P.conifer, P.broadleaf, P.bush], L = [];
    const i0 = Math.max(0, Math.floor((eye[0] - R) / cs + 8)), i1 = Math.min(15, Math.floor((eye[0] + R) / cs + 8)), j0 = Math.max(0, Math.floor((eye[2] - R) / cs + 8)), j1 = Math.min(15, Math.floor((eye[2] + R) / cs + 8));
    for (let cj = j0; cj <= j1; cj++)
      for (let ci = i0; ci <= i1; ci++) {
        const a = V.ch[cj * 16 + ci];
        if (!a)
          continue;
        for (let q = 0; q < a.length; q += 10) {
          const k = a[q + 8];
          if (k > 2)
            continue;
          const h = a[q + 6], dx = a[q] - eye[0], dy = a[q + 1] + h * .6 - eye[1], dz = a[q + 2] - eye[2], d = Math.hypot(dx, dy, dz);
          if (d > R + h * .5)
            continue;
          const va = V.sets[k].vars[a[q + 9]], sp = this.specOf((va && va.sp) || names[k]);
          if (!sp.w)
            continue;
          const dc = Math.hypot(a[q] - cam[0], a[q + 2] - cam[2]) / (R * .5), w = sp.w * (k === 2 ? .35 : 1) * Math.min(2, Math.max(.3, h / 8)) / (1 + dc * dc); /* trees close to the camera count most: their leaves are the ones seen */
          L.push({ x: a[q], y: a[q + 1], z: a[q + 2], h, r: h * CR[k], k, col: sp.col, w, d });
        }
      }
    L.sort((a, b) => a.d - b.d);
    if (L.length > 96)
      L.length = 96;
    for (const t of L)
      this.tw += t.w;
    this.trees = L;
  }
  /* ---------- the leaves ---------- */
  grow(n) {
    if (n <= this.cap)
      return;
    const c = Math.max(n, Math.ceil(this.cap * 1.5), 256), D = new Float32Array(c * GE_FLEAF_F), C = new Float32Array(c * 3);
    if (this.D) {
      D.set(this.D);
      C.set(this.C);
    }
    this.D = D;
    this.C = C;
    this.I = new Float32Array(c * 12);
    this.cap = c;
    if (this.ib) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
      gl.bufferData(gl.ARRAY_BUFFER, this.I.byteLength, gl.DYNAMIC_DRAW);
    }
  }
  season() {
    const ph = this.R.worldRules && this.R.worldRules.ph != null ? this.R.worldRules.ph : -1;
    if (ph < 0)
      return { f: 1, au: 0 };
    const W = (c, w) => Math.max(0, 1 - Math.abs(((ph - c + 1.5) % 1) - .5) / w), au = W(.5, .18), wi = W(.75, .14), sp = W(0, .15), su = W(.25, .15), tw = au + wi + sp + su || 1, P = this.P || {};
    return { f: ((P.leafAutumn ?? 5) * au + .3 * wi + .4 * sp + .8 * su) / tw, au: au / tw };
  }
  /* one leaf off tree t; state 0 falling (at height y0 if given), 1 resting on the ground */
  spawn(t, P, state, y0) {
    if (this.n >= this.cap)
      this.grow(this.n + 1);
    const i = this.n++, o = i * GE_FLEAF_F, D = this.D, r = () => this.rnd(), a = r() * 6.2832, rr = Math.sqrt(r()) * t.r * .85;
    const k0 = t.k === 2 ? .2 : .4, x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr;
    D[o] = x;
    D[o + 2] = z;
    D[o + 1] = y0 != null ? y0 : t.y + t.h * (k0 + (.92 - k0) * r());
    D[o + 3] = D[o + 4] = D[o + 5] = 0;
    const ax = [r() - .5, r() - .5, r() - .5], al = Math.hypot(...ax) || 1;
    D[o + 10] = ax[0] / al;
    D[o + 11] = ax[1] / al;
    D[o + 12] = ax[2] / al;
    const u = r() * 6.2832, v = Math.acos(2 * r() - 1), w0 = r() * 6.2832;
    D[o + 6] = Math.sin(v) * Math.cos(u) * Math.sin(w0);
    D[o + 7] = Math.cos(v) * Math.sin(w0);
    D[o + 8] = Math.sin(v) * Math.sin(u) * Math.sin(w0);
    D[o + 9] = Math.cos(w0);
    D[o + 13] = .6 + 2 * r();
    D[o + 14] = r() * 6.2832;
    D[o + 15] = 0;
    D[o + 16] = 0;
    D[o + 17] = .75 + .5 * r();
    D[o + 18] = (P.leafRest ?? 14) * (.6 + .8 * r());
    D[o + 19] = 1.5 + 2.5 * r();
    const c = this.C, se = this.season(), q = i * 3;
    let col = t.col.map(v => v * (.8 + .4 * r()));
    if (r() < .18)
      col = col.map((v, j) => v + ([.2, .12, .05][j] - v) * (.3 + .4 * r())); /* old leaves: browner */
    if (se.au > 0 && r() < se.au * .85) {
      const A = GE_FLEAF_AUT[Math.floor(r() * GE_FLEAF_AUT.length)], m = .6 + .4 * r();
      col = col.map((v, j) => v + (A[j] * (.8 + .4 * r()) - v) * m);
    } /* autumn: gold, orange, red, brown */
    c[q] = col[0];
    c[q + 1] = col[1];
    c[q + 2] = col[2];
    this.emitted++;
    if (state === 1)
      this.land(i, 0);
    return i;
  }
  ground(x, z) {
    const g = this.R.terrain.heightAt(x, z), sea = this.R.water.seaBase && this.R.water.sea > -1e3 ? this.R.water.sea : -1e9;
    return g >= sea ? { y: g, water: false } : { y: sea, water: true };
  }
  land(i, lift) {
    const o = i * GE_FLEAF_F, D = this.D, r = () => this.rnd(), x = D[o], z = D[o + 2], gr = this.ground(x, z), e = Math.max(.05, D[o + 17] * ((this.P && this.P.leafSize) ?? .28) * .5);
    const sl = gr.water ? 0 : Math.max(Math.abs(this.R.terrain.heightAt(x + e, z) - this.R.terrain.heightAt(x - e, z)), Math.abs(this.R.terrain.heightAt(x, z + e) - this.R.terrain.heightAt(x, z - e))) * .5;
    D[o + 1] = gr.y + (gr.water ? .01 : .025 + sl);
    D[o + 3] = D[o + 4] = D[o + 5] = 0;
    D[o + 15] = gr.water ? 2 : 1;
    D[o + 16] = 0;
    const y = r() * 6.2832, tl = (r() - .5) * .25 + (r() < .4 ? Math.PI : 0), cy = Math.cos(y / 2), sy = Math.sin(y / 2), cx = Math.cos(tl / 2), sx = Math.sin(tl / 2); /* lies flat: a turn about y, a slight tilt, face up or down */
    D[o + 6] = cy * sx;
    D[o + 7] = sy * cx;
    D[o + 8] = -sy * sx;
    D[o + 9] = cy * cx;
    this.landed++;
  }
  burst(n) {
    const P = this.P || {};
    if (!this.isOn(P))
      return 'falling leaves are off (setting Falling leaves: amount)';
    if (!this.trees.length)
      this.gather(P, this.R.frame.eye || [0, 0, 0]);
    if (!this.trees.length)
      return 'no leafy trees in range';
    for (let k = 0; k < n; k++) {
      this.spawn(this.pick(), P, 0);
    }
    return { added: n, leaves: this.n };
  }
  pick() {
    let w = this.rnd() * this.tw;
    for (const t of this.trees) {
      w -= t.w;
      if (w <= 0)
        return t;
    }
    return this.trees[this.trees.length - 1];
  }
  step(dt, P) {
    this.P = P;
    const A = GE_FLEAF_AMT[P.leaves] || [0, 0];
    if (!A[0] || !this.R.terrain.heights) {
      this.n = 0;
      this.warm = false;
      return;
    }
    dt = Math.min(dt || 0, .1);
    if (dt <= 0)
      return;
    const t0 = performance.now();
    const V = this.R.vegetation.veg;
    if (this.R.terrain.heights !== this.hw || (V && V.ch) !== this.ch) {
      this.hw = this.R.terrain.heights;
      this.ch = V && V.ch;
      this.n = 0;
      this.trees = [];
      this.tT = -1e9;
      this.warm = false;
    } /* a new world or new plants: start again */
    const eye = this.R.frame.eye || [P.tx || 0, 10, P.tz || 0], mv = Math.hypot(eye[0] - this.tEye[0], eye[1] - this.tEye[1], eye[2] - this.tEye[2]);
    const W = this.R.wind ? this.R.wind.now : { x: 1, z: 0, speed: 0, gust: 1 }, K = P.leafWindK ?? .25, ws = W.speed * K, se = this.season(), fl = P.leafFlutter ?? 1;
    if (this.R.core.time - this.tT > 2 || (this.R.core.time - this.tT > .5 && mv > 3)) {
      this.tT = this.R.core.time;
      this.tEye = eye.slice();
      const up = Math.min((P.leafRange ?? 35) * .7, ws * 8); /* the trees upwind of the camera: their leaves blow past it */
      this.gather(P, [eye[0] - W.x * up, eye[1], eye[2] - W.z * up], eye);
    }
    const gf = (.6 + .4 * Math.min(2.5, ws / 2)) * (1 + (P.leafGust ?? 1) * 6 * Math.max(0, W.gust - 1));
    this.rate = this.tw * A[0] * se.f * gf;
    if (this.trees.length && !this.warm) {
      this.warm = true;
      const fall = 6, rest = P.leafRest ?? 14, nr = Math.min(A[1] * .6, Math.round(this.rate * rest * .8)), nf = Math.min(A[1] * .3, Math.round(this.rate * fall)); /* as if it had been going on: some already down, some on the way */
      for (let k = 0; k < nr; k++) {
        const t = this.pick(), i = this.spawn(t, P, 0), o = i * GE_FLEAF_F, dr = ws * this.rnd() * t.h * .5 / 1.4;
        this.D[o] += W.x * dr;
        this.D[o + 2] += W.z * dr;
        this.land(i, 0);
        this.D[o + 16] = this.rnd() * this.D[o + 18];
      } /* resting where the wind took them */
      for (let k = 0; k < nf; k++) {
        const t = this.pick();
        this.spawn(t, P, 0, t.y + t.h * this.rnd() * .9 + .3);
      }
    }
    if (this.trees.length) {
      this.acc += this.rate * dt;
      while (this.acc >= 1) {
        this.acc -= 1;
        if (this.n < A[1])
          this.spawn(this.pick(), P, 0);
      }
    }
    else
      this.acc = 0;
    const D = this.D, n0 = this.n, R2 = Math.pow((P.leafRange ?? 35) * 1.8, 2), sx = -W.z, sz = W.x, tm = this.R.core.time, lift = P.leafLift !== false && ws > 3.5 && W.gust > 1.05, lp = dt * .12 * (W.gust - 1) * Math.min(3, ws / 3.5);
    for (let i = 0; i < this.n; i++) {
      const o = i * GE_FLEAF_F;
      let dead = false;
      const st = D[o + 15];
      if (st === 0) {
        const gy = this.R.terrain.heightAt(D[o], D[o + 2]), agl = D[o + 1] - gy, sh = .35 + .65 * Math.min(1, Math.max(0, agl / 8)), ph = D[o + 14];
        const ax = W.x * ws * sh + Math.sin(tm * .7 + ph * 3) * .45 * (.3 + ws * .15), az = W.z * ws * sh + Math.cos(tm * .9 + ph * 5) * .45 * (.3 + ws * .15), kd = Math.min(1, dt * 1.2);
        D[o + 3] += (ax - D[o + 3]) * kd;
        D[o + 5] += (az - D[o + 5]) * kd;
        const qx = D[o + 6], qz = D[o + 8], ny = Math.abs(1 - 2 * (qx * qx + qz * qz)), vt = -(.8 + 1.4 * (1 - ny)) * (.85 + .3 * Math.sin(ph * 7)) + Math.max(0, W.gust - 1) * K * 2.5 * sh; /* flat falls slowly, edge-on fast; a gust holds it up */
        D[o + 4] += (vt - D[o + 4]) * Math.min(1, dt * 2.5);
        const sw = fl * .9 * Math.cos(tm * D[o + 19] + ph) * ny; /* flutter: swings side to side while it lies flat in the air */
        D[o] += (D[o + 3] + sx * sw) * dt;
        D[o + 1] += D[o + 4] * dt;
        D[o + 2] += (D[o + 5] + sz * sw) * dt;
        const an = D[o + 13] * fl * (1 + .25 * ws) * dt * .5, s = Math.sin(an), c = Math.cos(an), bx = D[o + 10] * s, by = D[o + 11] * s, bz = D[o + 12] * s, qw = D[o + 9], qy = D[o + 7]; /* tumbles: q = q * (axis, angle) */
        let nx = qw * bx + qx * c + qy * bz - qz * by, nY = qw * by - qx * bz + qy * c + qz * bx, nz = qw * bz + qx * by - qy * bx + qz * c, nw = qw * c - qx * bx - qy * by - qz * bz;
        const ql = 1 / Math.hypot(nx, nY, nz, nw);
        D[o + 6] = nx * ql;
        D[o + 7] = nY * ql;
        D[o + 8] = nz * ql;
        D[o + 9] = nw * ql;
        const gr = this.ground(D[o], D[o + 2]);
        if (D[o + 1] <= gr.y + .03)
          this.land(i, 0);
      }
      else {
        D[o + 16] += dt;
        if (st === 2) {
          D[o] += W.x * ws * .12 * dt;
          D[o + 2] += W.z * ws * .12 * dt;
          const g = this.ground(D[o], D[o + 2]);
          if (!g.water)
            D[o + 15] = 1;
          else
            D[o + 1] = g.y + .01;
        } /* afloat: drifts */
        if (D[o + 16] > D[o + 18] + 1.5)
          dead = true;
        else if (lift && st === 1 && this.rnd() < lp) {
          D[o + 15] = 0;
          D[o + 4] = 1 + 1.5 * this.rnd();
          D[o + 1] += .05;
          this.lifted++;
        }
      } /* a strong gust lifts it again */
      const dx = D[o] - eye[0], dz = D[o + 2] - eye[2];
      if (dx * dx + dz * dz > R2)
        dead = true;
      if (dead) {
        const l = (--this.n) * GE_FLEAF_F;
        if (l !== o) {
          D.copyWithin(o, l, l + GE_FLEAF_F);
          this.C.copyWithin(i * 3, this.n * 3, this.n * 3 + 3);
        }
        i--;
      }
    }
    this.ms = this.ms * .9 + (performance.now() - t0) * .1;
  }
  /* ---------- drawing ---------- */
  mesh() {
    if (this.vao)
      return;
    const M = typeof QK_LEAF !== 'undefined' ? QK_LEAF : { pos: [-.5, 0, .25, .5, 0, .25, .5, 0, -.25, -.5, 0, -.25], nor: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uv: [0, 0, 1, 0, 1, 1, 0, 1], index: [0, 1, 2, 0, 2, 3] };
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.bufs = [];
    const add = (d, loc, n) => {
      const b = gl.createBuffer();
      this.bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
    };
    add(M.pos, 0, 3);
    add(M.nor, 1, 3);
    add(M.uv, 2, 2);
    this.ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
    gl.bufferData(gl.ARRAY_BUFFER, Math.max(1, this.cap) * 48, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(3 + k);
      gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 48, k * 16);
      gl.vertexAttribDivisor(3 + k, 1);
    }
    const ix = gl.createBuffer();
    this.bufs.push(ix);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(M.index), gl.STATIC_DRAW);
    this.nIdx = M.index.length;
    gl.bindVertexArray(quadVAO);
    /* the leaf texture from three.quarks' leave.glb (in the FX Lab library); until it loads (or without the library) a leaf outline is drawn in the shader */
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 160, 70, 255]));
    if (typeof QK_TEX !== 'undefined' && QK_TEX.leaf) {
      const ld = im => {
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.texOk = true;
      };
      if (this.R.assets && this.R.assets.image)
        this.R.assets.image(QK_TEX.leaf).then(ld, () => { });
      else {
        const im = new Image();
        im.onload = () => ld(im);
        im.src = QK_TEX.leaf;
      }
    }
  }
  /* the leaves' place, size, turn and colour into the instance buffer (once a frame, before the first draw) */
  upload(P) {
    if (this.upF === this.R.core.frameN)
      return;
    this.upF = this.R.core.frameN;
    const D = this.D, C = this.C, I = this.I, ls = P.leafSize ?? .28;
    for (let i = 0; i < this.n; i++) {
      const o = i * GE_FLEAF_F, u = i * 12, st = D[o + 15];
      let s = D[o + 17] * ls;
      if (st)
        s *= Math.min(1, Math.max(0, (D[o + 18] + 1.5 - D[o + 16]) / 1.5)); /* resting leaves shrink away at the end */
      I[u] = D[o];
      I[u + 1] = D[o + 1];
      I[u + 2] = D[o + 2];
      I[u + 3] = s;
      I[u + 4] = D[o + 6];
      I[u + 5] = D[o + 7];
      I[u + 6] = D[o + 8];
      I[u + 7] = D[o + 9];
      I[u + 8] = C[i * 3];
      I[u + 9] = C[i * 3 + 1];
      I[u + 10] = C[i * 3 + 2];
      I[u + 11] = 1;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
    if (this.ibCap !== this.cap) {
      gl.bufferData(gl.ARRAY_BUFFER, this.I.byteLength, gl.DYNAMIC_DRAW);
      this.ibCap = this.cap;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, I, 0, this.n * 12);
  }
  program(depth) {
    if (depth)
      return this.R.core.programs.leafD || (this.R.core.programs.leafD = geProgramLater(GE_HEAD + `in vec3 vP,vN,vC; in vec2 vUv; uniform sampler2D uLeafTex; uniform float uLeafT; out vec4 o; void main(){ float a=uLeafT>.5?texture(uLeafTex,vUv).a:1.-smoothstep(.85,1.,length((vUv-.5)*vec2(2.,2.))); if(a<.5) discard; o=vec4(0.); }`, GE_FLEAF_VS));
    return this.R.core.programs.leaf || (this.R.core.programs.leaf = geProgramLater(GE_HEAD + GE_LM_ON + `in vec3 vP,vN,vC; in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uLeafTex; uniform float uLeafT; uniform vec4 uLeafSeas; ${GE_COMMON} ${GE_CEL}
      void main(){ geLmIn=1.; vec3 alb=vC; float dist=length(vP-uEye);
        if(uLeafT>.5){ vec4 t=texture(uLeafTex,vUv); if(t.a<mix(.5,.2,smoothstep(8.,40.,dist))) discard; vec3 l=pow(t.rgb,vec3(2.2)); alb*=clamp(dot(l,vec3(.3,.59,.11))/.17,.45,1.7); }   /* the texture's veins and shading over the tree's colour */
        else { vec2 q=(vUv-.5)*vec2(2.,2.); if(abs(q.y)>(1.-q.x*q.x)*.9||abs(q.x)>.98) discard; }   /* no texture: a leaf outline */
        if(uLeafSeas.a>0.){ float lm=dot(alb,vec3(.3,.59,.11)); alb=mix(alb,lm*uLeafSeas.rgb,uLeafSeas.a*smoothstep(0.,.2,(alb.g-max(alb.r,alb.b)*.8)/max(alb.g,1e-3))); }   /* the season's tint, as on the plants */
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 V=(vP-uEye)/dist; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.)*.7+.3*max(dot(-n,uSunL),0.)+.08;   /* light through the leaf */
        vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5));
        c+=alb*vec3(1.05,1.2,.6)*uSunC*pow(max(dot(V,uSunL),0.),3.)*(.35+.65*sh)*.8;   /* backlit by the sun */
        geGB(n,alb);
        if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
        o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`, GE_FLEAF_VS));
  }
  draw(P, U, depth) {
    if (!this.n || !this.isOn(P) || (depth && !P.leafShadow))
      return;
    const t0 = performance.now();
    this.mesh();
    this.upload(P);
    if (!geReady(this.program(depth)))
      return; /* v215: its shader is built aside the first time leaves fall, not in the middle of the frame */
    const pr = this.program(depth), seas = this.R.worldRules && this.R.worldRules.tint ? this.R.worldRules.tint : [1, 1, 1, 0];
    geUse(pr, { ...U, uLeafTex: { tex: this.tex }, uLeafT: this.texOk ? 1 : 0, uLeafSeas: seas });
    const cull = gl.isEnabled(gl.CULL_FACE), dm = gl.getParameter(gl.DEPTH_WRITEMASK);
    if (cull)
      gl.disable(gl.CULL_FACE);
    if (!dm)
      gl.depthMask(true);
    gl.bindVertexArray(this.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.nIdx, gl.UNSIGNED_SHORT, 0, this.n);
    gl.bindVertexArray(quadVAO);
    if (cull)
      gl.enable(gl.CULL_FACE);
    if (!dm)
      gl.depthMask(false);
    if (!depth) {
      this.calls = 1;
      this.drawMs = this.drawMs * .9 + (performance.now() - t0) * .1;
    }
  }
  count() {
    let f = 0, r = 0, w = 0;
    for (let i = 0; i < this.n; i++) {
      const s = this.D[i * GE_FLEAF_F + 15];
      if (s === 0)
        f++;
      else if (s === 1)
        r++;
      else
        w++;
    }
    return { falling: f, resting: r, afloat: w };
  }
  report() {
    const P = this.P || {}, c = this.count();
    return { amount: P.leaves, leaves: this.n, ...c, trees: this.trees.length, perSecond: +this.rate.toFixed(2), season: +this.season().f.toFixed(2), wind: this.R.wind ? +(this.R.wind.now.speed * (P.leafWindK ?? .25)).toFixed(2) : 0,
      emitted: this.emitted, landed: this.landed, liftedByGusts: this.lifted, texture: this.texOk ? 'three.quarks leaf' : 'outline', draws: this.calls, triangles: this.n * (this.nIdx || 0) / 3, cpuMs: +this.ms.toFixed(3), drawMs: +this.drawMs.toFixed(3), shadows: !!P.leafShadow };
  }
  line() {
    const P = this.P || {};
    if (!this.isOn(P))
      return 'falling leaves: off';
    const c = this.count();
    return `falling leaves: ${P.leaves} · ${this.n} leaves (${c.falling} falling, ${c.resting} resting, ${c.afloat} afloat) off ${this.trees.length} trees · ${this.rate.toFixed(1)}/s (season ×${this.season().f.toFixed(1)}) · 1 instanced draw${P.leafShadow ? ' + shadows' : ''} · sim ${this.ms.toFixed(2)} ms, draw ${this.drawMs.toFixed(2)} ms (CPU)`;
  }
}
GameEngine.schema['Falling leaves'] = { leaves: { v: 'Gentle', options: Object.keys(GE_FLEAF_AMT), label: 'Falling leaves (Off = the old look)' },
  leafRange: [35, 10, 120, 1, 'Off trees within (m)'], leafSize: [.28, .04, 1, .01, 'Leaf size (m)'], leafWindK: [.25, 0, 1.5, .05, 'Carried by the wind (\u00d7 global wind)'],
  leafGust: [1, 0, 4, .1, 'Gusts shake more loose (\u00d7)'], leafAutumn: [5, 1, 15, .5, 'Autumn: how many more (\u00d7)'], leafFlutter: [1, 0, 3, .05, 'Flutter and tumble (\u00d7)'],
  leafRest: [14, 0, 120, 1, 'Rest on the ground (s)'], leafLift: { v: true, label: 'Strong gusts lift resting leaves' }, leafShadow: { v: false, label: 'Leaves cast shadows' },
  _note: 'After three.quarks\' falling leaves (alpha-test demo): leaves come off the trees near the camera, coloured by the tree and the season, carried by the global wind and its gusts, tumbling, and rest on the ground for a while. One instanced draw.' };
