/* Predator Engine · the car: the system (loading, rig, driving, drawing) (vehicles/car_system.js, split out of vehicles/ge_car.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
class CarSystem extends PESystem {
  static key = 'vehicles';
  static needs = ['terrain', 'models', 'assets', 'water', 'events', 'roads', 'camera'];
  static uses = ['meshlets', 'planet'];
  constructor() {
    super('vehicles', { label: 'Vehicles', file: 'vehicles/ge_car.js', groups: ['Car and camera rigs'] });
    this.car = null;
    this.loading = null;
    this.msg = null;
    this.on = null;
    this.ramp = null;
    this.sim = null;
    this.vis = null;
    this.trk = null;
    this.trkSig = null;
  }
  isOn(P) {
    return !!(P.car || P.camMode === GE_CAM[4]);
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "car": "car", "carLoading": "loading", "carMsg": "msg", "carOn": "on", "carRamp": "ramp", "carSim": "sim", "carVis": "vis", "trk": "trk", "trkSig": "trkSig" }, { "carLoad": "load", "carBuild": "build", "carFree": "free", "carAttribs": "attribs", "carMetrics": "metrics", "carTrack": "track", "carSpeeds": "speeds", "carKicker": "kicker", "tf": "tf", "tYaw": "tYaw", "rampAt": "rampAt", "rampMesh": "rampMesh", "carReset": "reset", "carSpin": "spin", "carStep": "stepSim", "carPlace": "place", "carMats": "mats", "carUpdate": "update", "vehDraw": "draw", "carHud": "hud" });
  }
  /* ---------- loading: fetch the packed model, inflate it, split it by joint and material into one interleaved buffer ---------- */
  load(P) {
    const def = GC_CARS.find(c => c.name === P.carModel) || GC_CARS[0];
    if (this.car && this.car.id === def.id)
      return;
    if (this.loading === def.id)
      return;
    this.loading = def.id;
    this.msg = 'Loading ' + def.name + ' (' + def.mb + ' MB)';
    (async () => {
      try {
        const buf = await this.R.assets.packed(def.src); /* the asset manager fetches and unpacks it (once) */
        const C = await this.build(def, buf);
        if (this.loading !== def.id) {
          this.free(C);
          return;
        }
        if (this.car)
          this.free(this.car);
        this.car = C;
        this.loading = null;
        this.msg = '';
        this.sim = null;
        if (this.R.camera.rigs)
          this.R.camera.remountRigs();
        this.R.events.emit('asset.loaded', { id: 'car.' + def.id });
      }
      catch (e) {
        console.error('car', e);
        this.msg = 'Car model could not load (' + String(e.message || e).slice(0, 60) + ')';
        this.loading = null;
      }
    })();
  }
  free(C) {
    for (const k of ['vao', 'rvao'])
      if (C[k])
        gl.deleteVertexArray(C[k]);
    for (const b of C.bufs || [])
      gl.deleteBuffer(b);
    for (const t of [C.tA, C.tN])
      if (t)
        gl.deleteTexture(t);
  }
  async build(def, buf) {
    const G = this.R.models.glb(buf), J = G.json; /* the model system's reader (models/pe_models.js), the same one the boat uses */
    const acc = i => {
      const r = G.acc(i);
      return { d: r.data, n: r.nc, count: r.count };
    };
    /* joints: the node tree (root > body > flap, wiper; root > hubs > front wheels; root > rear wheels); their rest positions in car space */
    const sk = J.skins[0], par = new Array(J.nodes.length).fill(-1);
    J.nodes.forEach((n, i) => (n.children || []).forEach(c => par[c] = i));
    const jn = sk.joints, jName = jn.map(i => J.nodes[i].name), jT = jn.map(i => J.nodes[i].translation || [0, 0, 0]), jPar = jn.map(i => jn.indexOf(par[i]));
    const ibm = acc(sk.inverseBindMatrices).d, jB = jn.map((_, k) => [-ibm[k * 16 + 12], -ibm[k * 16 + 13], -ibm[k * 16 + 14]]); /* rest positions (the bind has no rotation) */
    /* materials: 0 paint, 1 carbon, 2 glass, 3 tyre, 4 mirror, 5 hardware and lights (6 = the kicker ramp, drawn with the same program) */
    const matFor = n => /carbon/i.test(n) ? 1 : /glass/i.test(n) ? 2 : /tyre|tire/i.test(n) ? 3 : /mirror/i.test(n) ? 4 : /light|hardware/i.test(n) ? 5 : 0;
    const ST = 36, prims = J.meshes[0].primitives;
    let nV = 0;
    for (const p of prims)
      nV += J.accessors[p.attributes.POSITION].count;
    const vb = new ArrayBuffer(nV * ST), F = new Float32Array(vb), B8 = new Uint8Array(vb), op = [], gi = [], all = [], gl_ = [], mir = [];
    let base = 0;
    for (const p of prims) {
      const A = p.attributes, pos = acc(A.POSITION), nrm = acc(A.NORMAL), col = A.COLOR_0 != null ? acc(A.COLOR_0) : null, jt = acc(A.JOINTS_0), wt = acc(A.WEIGHTS_0), det = A._DETAIL != null ? acc(A._DETAIL) : null, idx = acc(p.indices).d, mk = matFor(J.materials[p.material].name), n = pos.count;
      for (let v = 0; v < n; v++) {
        const o = (base + v) * ST, f = o >> 2;
        let b = 0;
        for (let c = 1; c < 4; c++)
          if (wt.d[v * 4 + c] > wt.d[v * 4 + b])
            b = c;
        const x = pos.d[v * 3], y = pos.d[v * 3 + 1], z = pos.d[v * 3 + 2];
        F[f] = x;
        F[f + 1] = y;
        F[f + 2] = z;
        F[f + 3] = nrm.d[v * 3];
        F[f + 4] = nrm.d[v * 3 + 1];
        F[f + 5] = nrm.d[v * 3 + 2];
        for (let c = 0; c < 4; c++)
          B8[o + 24 + c] = col ? (col.n === 4 ? col.d[v * 4 + c] : (c < 3 ? col.d[v * 3 + c] : 255)) : 255;
        for (let c = 0; c < 4; c++)
          B8[o + 28 + c] = det ? det.d[v * 4 + c] : 0;
        B8[o + 32] = jt.d[v * 4 + b];
        B8[o + 33] = mk;
        if (mk !== 3)
          all.push(x, y, z);
        if (mk === 2)
          gl_.push(x, y, z);
        if (mk === 4)
          mir.push(x, y, z);
      }
      const L = mk === 2 ? gi : op;
      for (let t = 0; t < idx.length; t++)
        L.push(idx[t] + base);
      base += n;
    }
    const I = new Uint32Array(op.length + gi.length);
    I.set(op);
    I.set(gi, op.length);
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
    this.attribs();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    /* the carbon weave (the model's own twill images) */
    const img = n => {
      const k = J.images.findIndex(m => m.name === n);
      if (k < 0)
        return null;
      const im = J.images[k], bv = J.bufferViews[im.bufferView], o = bv.byteOffset || 0;
      return new Blob([G.bin.slice(o, o + bv.byteLength)], { type: im.mimeType });
    };
    const tex = async (n) => {
      const b = img(n);
      if (!b)
        return null;
      const bm = await this.R.assets.bitmap(b, null, { colorSpaceConversion: 'none' }), t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bm);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return t;
    };
    const C = { id: def.id, name: def.name, vao, bufs: [vbo, ibo], nOp: op.length, nGl: gi.length, tris: I.length / 3, tA: await tex('carbon_detail'), tN: await tex('carbon_normal'), jName, jT, jPar, jB, jBf: new Float32Array(33) };
    jB.forEach((b, k) => C.jBf.set(b, k * 3));
    if (this.R.meshlets) {
      const pos = new Float32Array(nV * 3), grp = new Uint8Array(nV);
      for (let v = 0; v < nV; v++) {
        const j = grp[v] = B8[v * ST + 32];
        for (let c = 0; c < 3; c++)
          pos[v * 3 + c] = F[v * (ST >> 2) + c] - jB[j][c];
      }
      C.ml = this.R.meshlets.make({ name: 'car', pos, idx: I, ib: ibo, grp, ranges: [[0, op.length, 0], [op.length, gi.length, 1]] });
    }
    C.K = this.metrics(all, gl_, mir, jName, jT, jB);
    return C;
  }
  attribs() {
    const ST = 36;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ST, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, ST, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ST, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, ST, 28);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 2, gl.UNSIGNED_BYTE, false, ST, 32);
  }
  /* the body's key points for the camera mounts (as in the lab): nose, tail, half width, roof, windscreen, wing, mirrors, wheels, the driver's eye */
  metrics(P, verts, M, jName, jT, jB) {
    let halfW = 0, noseZ = -9, tailZ = 9, roofY = 0;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      if (y > .35 && y < .75)
        halfW = Math.max(halfW, Math.abs(x));
      noseZ = Math.max(noseZ, z);
      tailZ = Math.min(tailZ, z);
    }
    for (let i = 0; i < verts.length; i += 3)
      if (verts[i + 1] > roofY)
        roofY = verts[i + 1];
    const topAt = (z0, w = .12) => {
      let y = 0;
      for (let i = 0; i < P.length; i += 3)
        if (Math.abs(P[i + 2] - z0) < w && Math.abs(P[i]) < .45)
          y = Math.max(y, P[i + 1]);
      return y;
    };
    const mir = sg => {
      const c = [0, 0, 0];
      let n = 0;
      for (let i = 0; i < M.length; i += 3)
        if (M[i] * sg > 0) {
          c[0] += M[i];
          c[1] += M[i + 1];
          c[2] += M[i + 2];
          n++;
        }
      return n ? c.map(v => v / n) : [sg * .8, .8, .8];
    };
    let wingY = 0, wingZ = tailZ;
    for (let i = 0; i < P.length; i += 3)
      if (P[i + 2] < tailZ + .45 && Math.abs(P[i]) < .5 && P[i + 1] > wingY) {
        wingY = P[i + 1];
        wingZ = P[i + 2];
      }
    const j = n => jName.indexOf(n), fw = jB[j('hub.FL')], rw = jB[j('wheel.RL')];
    let wsZ = -9;
    for (let i = 0; i < verts.length; i += 3)
      if (verts[i + 1] > roofY - .07)
        wsZ = Math.max(wsZ, verts[i + 2]);
    let roofTop = 0;
    for (let i = 0; i < P.length; i += 3)
      if (Math.abs(P[i]) < .4 && Math.abs(P[i + 2] - (wsZ - .5)) < .5)
        roofTop = Math.max(roofTop, P[i + 1]);
    const K = { halfW, noseZ, tailZ, roofY, roofZ: wsZ - .5, roofTop, wsZ, wingY, wingZ, bodyY: jT[j('body')][1], wheelR: fw[1], frontZ: fw[2], rearZ: rw[2], track: fw[0], wb: fw[2] - rw[2], hoodY: topAt(fw[2] + .1), hoodZ: fw[2] + .1, mirrorL: mir(1), mirrorR: mir(-1), noseY: topAt(noseZ - .08, .08) };
    K.eye = [.3 * halfW / .97, roofY - .13, wsZ - .55];
    let gx = 0, gz0 = 9, gz1 = -9, gy0 = 9;
    for (let i = 0; i < verts.length; i += 3) {
      gx = Math.max(gx, Math.abs(verts[i]));
      gz0 = Math.min(gz0, verts[i + 2]);
      gz1 = Math.max(gz1, verts[i + 2]);
      gy0 = Math.min(gy0, verts[i + 1]);
    }
    Object.assign(K, { glassHalfW: gx, glassZ0: gz0, glassZ1: gz1, glassY0: gy0 });
    return K;
  }
  /* ---------- the track: the first closed road (asphalt first), resampled every 2 m, with its bends, slopes and a speed for every point ---------- */
  track(P) {
    const rs = (this.R.terrain.roads || []).filter(r => r.closed && r.n > 40);
    const r = rs.find(r => r.type === 0) || rs[0];
    if (!r)
      return null;
    const p = r.pts, DS = 2;
    const pts = [];
    for (let k = 0; k < r.n; k++)
      pts.push([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]);
    const out = [pts[0]];
    let acc = 0;
    for (let k = 1; k < pts.length; k++) {
      let a = pts[k - 1];
      const b = pts[k];
      let L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (acc + L >= DS) {
        const f = (DS - acc) / L;
        a = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
        out.push(a);
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        acc = 0;
      }
      acc += L;
    }
    if (Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < DS * .6)
      out.pop();
    const n = out.length, L = n * DS, X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), yaw = new Float32Array(n), kD = new Float32Array(n), sl = new Float32Array(n), ypp = new Float32Array(n), v = new Float32Array(n);
    out.forEach((q, k) => {
      X[k] = q[0];
      Z[k] = q[1];
      Y[k] = q[2];
    });
    const w = k => (k % n + n) % n;
    const box = (A, R, it) => {
      for (let t = 0; t < it; t++) {
        const o = A.slice();
        for (let k = 0; k < n; k++) {
          let s = 0;
          for (let d = -R; d <= R; d++)
            s += o[w(k + d)];
          A[k] = s / (2 * R + 1);
        }
      }
    };
    for (let k = 0; k < n; k++)
      yaw[k] = Math.atan2(X[w(k + 1)] - X[w(k - 1)], Z[w(k + 1)] - Z[w(k - 1)]);
    for (let k = 0; k < n; k++) {
      kD[k] = gcWrap(yaw[w(k + 2)] - yaw[w(k - 2)]) / (4 * DS);
      sl[k] = (Y[w(k + 1)] - Y[w(k - 1)]) / (2 * DS);
    }
    box(kD, 3, 2);
    box(sl, 2, 2);
    for (let k = 0; k < n; k++)
      ypp[k] = (sl[w(k + 1)] - sl[w(k - 1)]) / (2 * DS);
    box(ypp, 3, 1);
    const T = { n, DS, L, X, Z, Y, yaw, kD, sl, ypp, v, road: r, lip: -1, RL: GC_RAMP[0], RH: GC_RAMP[1] };
    this.speeds(T, P);
    if (P.carJump !== false)
      this.kicker(T);
    this.rampMesh(T);
    return T;
  }
  speeds(T, P) {
    const n = T.n, v = T.v, top = GC_VTOP * (P.carSpeed || 1);
    for (let k = 0; k < n; k++)
      v[k] = Math.min(top, Math.sqrt(GC_ALAT / Math.max(Math.abs(T.kD[k]), 1e-5)));
    for (let it = 0; it < 2; it++) {
      for (let k = 2 * n - 1; k >= 0; k--) {
        const a = k % n, b = (k + 1) % n;
        v[a] = Math.min(v[a], Math.sqrt(v[b] * v[b] + 2 * GC_ABRK * T.DS));
      }
      for (let k = 0; k < 2 * n; k++) {
        const a = k % n, b = (k + n - 1) % n;
        v[a] = Math.min(v[a], Math.sqrt(v[b] * v[b] + 2 * GC_AACC * T.DS));
      }
    }
  }
  /* the kicker: the fastest point that has a straight, level run-up and a clear landing (no climb, no water) */
  kicker(T) {
    const n = T.n, w = k => (k % n + n) % n;
    let best = -1, bv = 0;
    for (const lim of [.0045, .008, .013]) {
      for (let k = 0; k < n; k++) {
        let ok = true;
        for (let d = -36; d <= 30 && ok; d++) {
          const q = w(k + d);
          if (Math.abs(T.kD[q]) > lim)
            ok = false;
          if (d > 0 && T.Y[q] > T.Y[k] + 1.5)
            ok = false;
          if (d > -8 && d < 4 && Math.abs(T.sl[q]) > .07)
            ok = false;
        }
        if (!ok || T.v[k] < 26)
          continue;
        const x = T.X[k], z = T.Z[k];
        if (this.R.water.waterAt(x, z) > this.R.terrain.heightAt(x, z) + .05 || T.Y[k] < 1.5)
          continue;
        if (T.v[k] > bv) {
          bv = T.v[k];
          best = k;
        }
      }
      if (best >= 0)
        break;
    }
    T.lip = best >= 0 ? best * T.DS : -1;
  }
  tf(A, s, T = this.trk) {
    const u = ((s % T.L) + T.L) % T.L / T.DS, i = Math.floor(u), f = u - i, a = A[i % T.n], b = A[(i + 1) % T.n];
    return a + (b - a) * f;
  }
  tYaw(s, T = this.trk) {
    const u = ((s % T.L) + T.L) % T.L / T.DS, i = Math.floor(u), f = u - i, a = T.yaw[i % T.n], b = T.yaw[(i + 1) % T.n];
    return a + gcWrap(b - a) * f;
  }
  /* height of the kicker over the road at s (0 off the ramp) and its slope */
  rampAt(s) {
    const T = this.trk;
    if (!T || T.lip < 0)
      return [0, 0];
    let d = s - T.lip;
    d = ((d % T.L) + T.L) % T.L;
    if (d > T.L / 2)
      d -= T.L;
    return d <= 0 && d > -T.RL ? [T.RH * (1 + d / T.RL), T.RH / T.RL] : [0, 0];
  }
  /* the ramp: a wedge on the road (dark asphalt, black-and-yellow chevrons on its face), same vertex layout and program as the car */
  rampMesh(T) {
    const C = this.ramp || (this.ramp = {});
    if (C.vao) {
      gl.deleteVertexArray(C.vao);
      gl.deleteBuffer(C.vb);
      gl.deleteBuffer(C.ib);
      C.vao = null;
    }
    if (T.lip < 0)
      return;
    const hw = T.road.w / 2 - .7, M = 24, V = [], I = [], push = (p, n, m) => V.push(p, n, m), s0 = T.lip - T.RL;
    const at = (s, side, up) => {
      const x = this.tf(T.X, s, T), z = this.tf(T.Z, s, T), y = this.tf(T.Y, s, T), a = this.tYaw(s, T), lx = Math.cos(a), lz = -Math.sin(a);
      return [x + lx * side, y + up, z + lz * side];
    };
    const quad = (a, b, c, d, mat) => {
      const e1 = V3.sub(b, a), e2 = V3.sub(d, a), n = V3.nrm(V3.crs(e2, e1)), o = V.length;
      for (const p of [a, b, c, d])
        V.push({ p, n, mat });
      I.push(o, o + 3, o + 2, o, o + 2, o + 1);
    }; /* counter-clockwise round the outward normal */
    for (let i = 0; i < M; i++) {
      const sa = s0 + T.RL * i / M, sb = s0 + T.RL * (i + 1) / M, ha = T.RH * i / M + .03, hb = T.RH * (i + 1) / M + .03;
      quad(at(sa, hw, ha), at(sb, hw, hb), at(sb, -hw, hb), at(sa, -hw, ha), 6);
      quad(at(sa, -hw, ha), at(sb, -hw, hb), at(sb, -hw, -.1), at(sa, -hw, -.1), 7);
      quad(at(sa, hw, -.1), at(sb, hw, -.1), at(sb, hw, hb), at(sa, hw, ha), 7);
    }
    quad(at(T.lip, hw, T.RH + .03), at(T.lip, hw, -.1), at(T.lip, -hw, -.1), at(T.lip, -hw, T.RH + .03), 8);
    const ST = 36, buf = new ArrayBuffer(V.length * ST), F = new Float32Array(buf), B = new Uint8Array(buf);
    V.forEach((v, k) => {
      const o = k * ST;
      F.set(v.p, o >> 2);
      F.set(v.n, (o >> 2) + 3);
      B.set([255, 255, 255, 255], o + 24);
      B[o + 32] = 10;
      B[o + 33] = v.mat;
    });
    C.vao = gl.createVertexArray();
    gl.bindVertexArray(C.vao);
    C.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, C.vb);
    gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    this.attribs();
    C.ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, C.ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    C.n = I.length;
    gl.bindVertexArray(quadVAO);
    const a = at(s0, 0, 0), b = at(T.lip, 0, T.RH);
    C.mn = [Math.min(a[0], b[0]) - 6, Math.min(a[1], b[1]) - 1, Math.min(a[2], b[2]) - 6];
    C.mx = [Math.max(a[0], b[0]) + 6, Math.max(a[1], b[1]) + 2, Math.max(a[2], b[2]) + 6];
  }
  /* ---------- the drive ---------- */
  reset(s = 4) {
    const T = this.trk;
    this.sim = { s, lap: 0, lapT: 0, lastLap: 0, v: this.tf(T.v, s), y: this.tf(T.Y, s), vy: 0, air: false, airT: 0, airMaxH: 0, pitchAir: 0, pitchAirV: 0, yawOff: 0, spin: null, spinQ: false, slide: 0, drift: 0,
      roll: 0, rollV: 0, bp: 0, bpV: 0, heave: 0, heaveV: 0, steer: 0, wheel: 0, wheelR: 0, brake: 0, accLong: 0, accLat: 0, yawRate: 0, speedK: 1, smoke: 0, rec: 0, pos: [0, 0, 0], f: [0, 0, 1], u: [0, 1, 0], l: [1, 0, 0], vel: [0, 0, 0], heading: 0, prevYaw: null, prev: null, time: 0 };
    this.place(0);
  }
  spin() {
    const C = this.sim;
    if (C && !C.spin && !C.air)
      C.spinQ = true;
  }
  stepSim(dt, P) {
    const T = this.trk, C = this.sim;
    dt = Math.min(dt, .05);
    C.time += dt;
    C.lapT += dt;
    const E = this.R.events;
    if (C.spinQ && !C.spin && Math.abs(this.tf(T.kD, C.s)) > .009 && C.v > 15) {
      C.spinQ = false;
      const sg = Math.sign(this.tf(T.kD, C.s)) || 1;
      C.spin = { t: 0, dur: 2.1, dir: sg, side: -sg };
      E.emit('vehicle.spin', { at: C.pos.slice(), speed: +C.v.toFixed(1) });
    }
    let k = 1;
    if (C.spin) {
      const sp = C.spin;
      sp.t += dt;
      const u = Math.min(1, sp.t / sp.dur), e = u * u * u * (u * (u * 6 - 15) + 10);
      C.yawOff = sp.dir * 2 * Math.PI * e;
      C.slide = sp.side * 3.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - .3 * u);
      k = .38 + .62 * Math.abs(Math.cos(Math.PI * u * .5)) ** 3;
      C.smoke = Math.sin(Math.PI * u);
      if (sp.t >= sp.dur) {
        C.spin = null;
        C.yawOff = 0;
        C.slide = 0;
        C.rec = 1.6;
        E.emit('vehicle.spinEnd', { at: C.pos.slice() });
      }
    }
    else
      C.smoke = Math.max(0, C.smoke - dt * 2);
    if (C.rec > 0) {
      C.rec -= dt;
      k = Math.min(k, .38 + .62 * (1 - C.rec / 1.6));
    }
    C.speedK += (k - C.speedK) * Math.min(1, dt * 6);
    const v0 = C.v;
    C.v = this.tf(T.v, C.s) * C.speedK;
    const sPrev = C.s;
    C.s += C.v * dt;
    if (C.s >= T.L) {
      C.s -= T.L;
      C.lap++;
      C.lastLap = C.lapT;
      C.lapT = 0;
      E.emit('vehicle.lap', { lap: C.lap, time: +C.lastLap.toFixed(2) });
    }
    const aL = (C.v - v0) / Math.max(dt, 1e-4);
    C.accLong += (aL - C.accLong) * Math.min(1, dt * 8);
    C.brake += ((C.accLong < -2.5 ? Math.min(1, -C.accLong / 9) : 0) - C.brake) * Math.min(1, dt * 10);
    const kD = this.tf(T.kD, C.s);
    C.accLat = C.v * C.v * kD;
    const [rh, rs] = this.rampAt(C.s), slope = this.tf(T.sl, C.s) + rs, yG = this.tf(T.Y, C.s) + rh;
    const crossed = T.lip >= 0 && ((sPrev < T.lip && C.s >= T.lip) || (sPrev > C.s && T.lip < C.s));
    if (!C.air) {
      const crest = C.v * C.v * this.tf(T.ypp, C.s) < -GC_G * 1.08 && C.v > 18;
      if ((crossed && C.v > 18) || crest) {
        C.air = true;
        C.airT = 0;
        C.airMaxH = 0;
        C.vy = C.v * (crossed ? T.RH / T.RL + this.tf(T.sl, C.s) : slope);
        C.y = yG + (crossed ? T.RH : 0);
        C.pitchAir = Math.atan(crossed ? T.RH / T.RL : slope);
        C.pitchAirV = 0;
        E.emit('vehicle.jump', { at: C.pos.slice(), speed: +C.v.toFixed(1) });
      }
      else {
        C.y = yG;
        C.vy = C.v * slope;
      }
    }
    if (C.air) {
      C.airT += dt;
      C.vy -= GC_G * dt;
      C.y += C.vy * dt;
      const h = C.y - yG;
      C.airMaxH = Math.max(C.airMaxH, h);
      [C.pitchAir, C.pitchAirV] = gcSpring(C.pitchAir, C.pitchAirV, Math.atan(slope) - .03, 1.9, .7, dt);
      if (h <= 0 && C.airT > .25) {
        const imp = C.v * slope - C.vy;
        C.air = false;
        C.y = yG;
        C.heaveV -= Math.min(2.2, imp * .22);
        C.bpV += imp * .05;
        E.emit('vehicle.land', { at: C.pos.slice(), airtime: +C.airT.toFixed(2), height: +C.airMaxH.toFixed(2), impact: +imp.toFixed(1) });
      }
    }
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      [C.roll, C.rollV] = gcSpring(C.roll, C.rollV, C.air ? 0 : clamp(C.accLat * .0046, -.07, .07), 9, .45, h);
      [C.bp, C.bpV] = gcSpring(C.bp, C.bpV, C.air ? .012 : clamp(-C.accLong * .0034, -.04, .05), 8, .5, h);
      [C.heave, C.heaveV] = gcSpring(C.heave, C.heaveV, C.air ? .045 : 0, 11, .35, h);
    }
    C.drift += ((C.spin || C.air ? 0 : clamp(C.accLat * .011, -.12, .12) * (C.v > 18 ? 1 : 0)) - C.drift) * Math.min(1, dt * 3);
    const K = this.car.K;
    C.steer += ((C.air ? C.steer * .5 : Math.atan(K.wb * kD) * 1.5 - C.drift * .9 + (C.spin ? -C.spin.dir * .35 : 0)) - C.steer) * Math.min(1, dt * 7);
    C.wheel += C.v / K.wheelR * dt;
    C.wheelR += (C.v / K.wheelR + (C.spin ? 40 * C.smoke : 0) + (C.air ? 8 : 0)) * dt;
    this.place(dt);
  }
  place(dt) {
    const T = this.trk, C = this.sim, a = this.tYaw(C.s), lx = Math.cos(a), lz = -Math.sin(a), off = C.slide;
    C.pos = [this.tf(T.X, C.s) + lx * off, C.y, this.tf(T.Z, C.s) + lz * off];
    const yaw = a + C.drift + C.yawOff, pitch = C.air ? C.pitchAir : Math.atan(this.tf(T.sl, C.s) + this.rampAt(C.s)[1]), cp = Math.cos(pitch), sp = Math.sin(pitch);
    C.f = [Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp];
    C.u = [-Math.sin(yaw) * sp, cp, -Math.cos(yaw) * sp];
    C.l = V3.crs(C.u, C.f);
    if (C.prev && dt > 0)
      C.vel = C.pos.map((v, i) => (v - C.prev[i]) / dt);
    C.prev = C.pos.slice();
    if (C.prevYaw != null && dt > 0)
      C.yawRate += (gcWrap(a - C.prevYaw) / dt - C.yawRate) * Math.min(1, dt * 6);
    C.prevYaw = a;
    C.heading = a;
  }
  /* the joints this frame: car matrix x the node chain (body on its springs, steering hubs, spinning wheels, the brake flap) x the joint's rest offset */
  mats() {
    const C = this.sim, R = this.car;
    if (R._t === C.time && R._s === C.s && R.Jm)
      return R.Jm;
    R._t = C.time;
    R._s = C.s;
    const Mc = GM.basis(C.l, C.u, C.f, C.pos), loc = [], W = [], out = R.Jm || (R.Jm = new Float32Array(16 * 11));
    R.jName.forEach((nm, k) => {
      const t = R.jT[k];
      let m = GM.T(t[0], t[1] + (nm === 'body' ? C.heave : 0), t[2]);
      if (nm === 'body')
        m = M4.mul(m, M4.mul(GM.Rx(C.bp), GM.Rz(C.roll)));
      else if (nm === 'flap')
        m = M4.mul(m, GM.Rx(.7 * C.brake));
      else if (nm === 'hub.FL' || nm === 'hub.FR')
        m = M4.mul(m, GM.Ry(C.steer));
      else if (nm === 'wheel.FL' || nm === 'wheel.FR')
        m = M4.mul(m, GM.Rx(C.wheel % (Math.PI * 2)));
      else if (nm === 'wheel.RL' || nm === 'wheel.RR')
        m = M4.mul(m, GM.Rx(C.wheelR % (Math.PI * 2)));
      loc.push(m);
    });
    for (let k = 0; k < loc.length; k++) {
      const p = R.jPar[k];
      W[k] = p < 0 ? M4.mul(Mc, loc[k]) : M4.mul(W[p], loc[k]);
      out.set(W[k], k * 16);
    } /* the vertex shader subtracts the joint's rest position */
    out.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 160);
    R.W = W;
    R.Mc = Mc;
    const bi = R.jName.indexOf('body');
    R.body = M4.mul(W[bi], GM.T(...R.jB[bi].map(v => -v)));
    return out;
  } /* body: car-space points of the body at rest -> world (the camera mounts) */
  /* per frame (from update): load, track, drive. The car exists while the Car box is ticked or a car camera is on */
  update(dt, P) {
    const want = P.car || P.camMode === GE_CAM[4];
    this.on = false;
    if (!want) {
      return;
    }
    this.load(P);
    if (!this.car || !this.R.terrain.H)
      return;
    const sig = this.R.terrain.genN + '|' + (this.R.terrain.roads ? this.R.terrain.roads.length : 0) + '|' + (this.R.roads.roadSig || 0) + '|' + P.carSpeed + '|' + P.carJump;
    if (sig !== this.trkSig) {
      this.trkSig = sig;
      this.trk = this.track(P);
      this.sim = null;
      if (this.R.camera.rigs)
        this.R.camera.rigsTrack();
    }
    if (!this.trk) {
      this.msg = 'No closed road for the car (draw a loop with Draw road)';
      return;
    }
    if (this.msg && this.msg.startsWith('No closed'))
      this.msg = '';
    if (!this.sim)
      this.reset();
    if (!P.carPause)
      this.stepSim(dt, P);
    this.on = true;
  }
  /* ---------- drawing: the main pass and the near shadow cascades ---------- */
  draw(P, U, depth, ci) {
    if (!this.on)
      return;
    const R = this.car, C = this.sim;
    if (depth && ci > 1)
      return;
    const Jm = this.mats();
    if (!depth) {
      const pl = FXR.planes(U.uVP), r = 3.2, p = C.pos;
      this.vis = FXR.boxVisible(pl, [p[0] - r, p[1] - r, p[2] - r], [p[0] + r, p[1] + r, p[2] + r]);
      if (!this.vis && !(this.ramp && this.ramp.vao))
        return;
    }
    const pr = depth ? (this.R.core.programs.carD || (this.R.core.programs.carD = geProgram(GE_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`, GEV_CAR_VS))) : (this.R.core.programs.car || (this.R.core.programs.car = geProgram(GE_HEAD + `in vec3 vW,vN,vB,vBN,vCab; in vec4 vC,vD; flat in int vM; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_EMIT_GLSL}
        uniform sampler2D uCA,uCN; uniform samplerCube uSkyCube; uniform float uBrake,uCabin,uGlassA; uniform vec3 uCabMin,uCabMax;
        float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
        vec3 env(vec3 R,float r){ vec3 c=textureLod(uSkyCube,R,r*7.).rgb; return mix(c,mix(uAmbG,uAmbS,.3)*.6,smoothstep(0.,-.25,R.y)); }
        void main(){ vec3 n=normalize(vN); bool back=!gl_FrontFacing; if(back) n=-n; float dist=length(vW-uEye); vec3 V=(uEye-vW)/dist;
          vec3 alb=vC.rgb; float metal=0., rough=.5, cc=0.; vec3 emis=vec3(0.); int m=vM;
          if(m==0){ metal=.72; rough=.3; cc=1.; }
          else if(m==1){ vec3 w=pow(abs(normalize(vBN)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vB*9.;   /* the carbon twill from three sides in the body's own space */
            vec3 ca=texture(uCA,vec2(q.z,-q.y)).rgb*w.x+texture(uCA,q.xz).rgb*w.y+texture(uCA,vec2(q.x,-q.y)).rgb*w.z; alb=alb*ca+.03*ca*ca; rough=.34; cc=.8;
            vec2 tx=(texture(uCN,vec2(q.z,-q.y)).xy*2.-1.)*.3, ty=(texture(uCN,q.xz).xy*2.-1.)*.3, tz=(texture(uCN,vec2(q.x,-q.y)).xy*2.-1.)*.3;
            vec3 nb=normalize(normalize(vBN)+w.x*vec3(0.,-tx.y,tx.x)+w.y*vec3(ty.x,0.,ty.y)+w.z*vec3(tz.x,-tz.y,0.)); if(!back) n=normalize(n+(nb-normalize(vBN))); }
          else if(m==2){ rough=.04; }
          else if(m==3){ alb*=7.; rough=.86; }
          else if(m==4){ metal=1.; rough=.03; alb=vec3(.92); }
          else if(m==5){ alb*=1.-.35*vD.w; rough=mix(.45,.42,vD.w); metal=.8*vD.w; if(vD.z>.01){ float red=step(.7,vC.r)*step(vC.g,.3); emis=vC.rgb*vD.z*2.4*(1.+red*(.6+2.6*uBrake)); alb=vC.rgb*.12; rough=.2; metal=0.; } }
          else if(m==6){ float st=step(.5,fract((vW.x+vW.z)*.35)); alb=mix(vec3(.05),vec3(.07,.068,.065),st); rough=.85; }
          else if(m==7){ alb=vec3(.12); rough=.8; }
          else { float st=step(.5,fract((vW.x-vW.z+vW.y)*1.3)); alb=mix(vec3(.02),vec3(.9,.65,.02),st); rough=.6; }
          bool cab=back||(uCabin>.5&&all(greaterThan(vCab,uCabMin))&&all(lessThan(vCab,uCabMax))); if(cab&&m!=2){ alb=back?vec3(.014,.015,.017):vec3(.03,.031,.034); metal=0.; rough=.8; cc=0.; emis=vec3(0.); }
          int ci; float sh=geShadow(vW,n,ci); float nl=max(dot(n,uSunL),0.), nv=max(dot(n,V),.001); vec3 H=normalize(uSunL+V); float nh=max(dot(n,H),0.), lh=max(dot(uSunL,H),.05);
          vec3 F0=mix(vec3(.04),alb,metal); float a=max(rough*rough,.003); vec3 Fh=F0+(1.-F0)*pow(1.-lh,5.);
          vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5); vec3 R=reflect(-V,n); float ao=cab?.3:1.;
          vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
          vec3 c=alb*(1.-metal)*(uSunC*nl*sh+amb*ao)+uSunC*sh*nl*ggx(nh,a)*Fh/(4.*lh*lh)+env(R,rough)*Fr*ao*(.55+.45*sh);
          if(cc>0.){ float Fc=.04+.96*pow(1.-nv,5.); c=c*(1.-Fc*cc)+cc*(Fc*env(R,.06)*(.6+.4*sh)+uSunC*sh*nl*ggx(nh,.004)*.04/(4.*lh*lh)); }
          float al=1.; if(m==2){ float Fg=.06+.94*pow(1.-nv,5.); c=alb*.25*(uSunC*nl*sh*.3+amb)+env(R,.02)*Fg; al=uGlassA>0.?mix(uGlassA,1.,Fg):1.; }
          c+=alb*(1.-metal)*geSpot(vW,n); geGB2(n,alb*(1.-metal)+metal*.3,rough); c+=emis; o0=vec4(geFog(c*uExp,-V,dist),min(dist,4.9e4)); geEm((geFog(emis*uExp,-V,dist)-geFog(vec3(0.),-V,dist))*al,1.); if(al<1.) o0=vec4(o0.rgb*al,al); }`, GEV_CAR_VS)));
    const cab = !!(this.R.camera.rigCur && this.R.camera.rigCur.interior), K = R.K, CI = GM.inv(R.Mc || GM.basis(C.l, C.u, C.f, C.pos));
    geUse(pr, depth ? { uVP: U.uVP, uBendR: 0, uCarInv: CI } : { ...U, uCA: { tex: R.tA || FXR.refl.dummy2D().tex }, uCN: { tex: R.tN || FXR.refl.dummy2D().tex }, uBrake: C.brake, uCabin: cab ? 1 : 0, uCabMin: [-K.glassHalfW - .08, .2, K.glassZ0 + .02], uCabMax: [K.glassHalfW + .08, K.glassY0 + .14, K.glassZ1 - .08], uGlassA: 0, uCarInv: CI });
    if (!depth)
      FXR.refl.bindCube(pr, 'uSkyCube', this.R.core.skyState.tex, 24);
    gl.uniformMatrix4fv(pr.u.uJ, false, Jm);
    gl.uniform3fv(pr.u.uJB, R.jBf);
    if (this.vis || depth) {
      gl.bindVertexArray(R.vao);
      const n = cab ? R.nOp : R.nOp + R.nGl;
      if (!this.R.meshlets || this.R.meshlets.draw(R.ml, U.uVP, { Ms: Jm, bendR: depth ? 0 : this.R.planet && this.R.planet.bendR || 0, from: 0, to: n }) < 0)
        gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0);
      if (cab && !depth) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.uniform1f(pr.u.uGlassA, .16);
        gl.drawElements(gl.TRIANGLES, R.nGl, gl.UNSIGNED_INT, R.nOp * 4);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.uniform1f(pr.u.uGlassA, 0);
      }
    }
    const RM = this.ramp;
    if (RM && RM.vao && (depth || FXR.boxVisible(FXR.planes(U.uVP), RM.mn, RM.mx))) {
      gl.uniform1f(pr.u.uCabin, 0);
      gl.bindVertexArray(RM.vao);
      gl.drawElements(gl.TRIANGLES, RM.n, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(quadVAO);
  }
  hud() {
    const C = this.sim;
    if (this.msg)
      return this.msg;
    if (!this.on || !C)
      return '';
    return `car: ${this.car.name} · ${Math.round(C.v * 3.6)} km/h · lap ${C.lap + 1} (${C.lapT.toFixed(1)} s, last ${C.lastLap ? C.lastLap.toFixed(1) : '–'} s) · ${C.air ? 'airborne' : C.spin ? 'spinning' : 'on the road'} · track ${Math.round(this.trk.L)} m${this.trk.lip >= 0 ? ', kicker at ' + Math.round(this.trk.lip) + ' m' : ''} · ${Math.round(this.car.tris / 1000)}k triangles`;
  }
}
Predator.forward('vehicles', { "carLoad": "load", "carBuild": "build", "carFree": "free", "carAttribs": "attribs", "carMetrics": "metrics", "carTrack": "track", "carSpeeds": "speeds", "carKicker": "kicker", "tf": "tf", "tYaw": "tYaw", "rampAt": "rampAt", "rampMesh": "rampMesh", "carReset": "reset", "carSpin": "spin", "carStep": "stepSim", "carPlace": "place", "carMats": "mats", "carUpdate": "update", "vehDraw": "draw", "carHud": "hud" }); /* the engine's old method names, usable from load (see Predator.forward) */
