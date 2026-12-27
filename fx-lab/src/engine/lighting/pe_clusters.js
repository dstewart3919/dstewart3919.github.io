/* =====================================================================
   Predator Engine · lighting · clustered lights (lighting/pe_clusters.js): class ClusteredLights (Clusters). v181.
   Many small lights (torches, lava glow, spells, street lamps) at a fixed cost in the FORWARD shaders. Each frame, on the CPU, the view is cut into a grid of
   16 x 9 screen tiles x 24 depth slices (the slices grow with distance, from 1 m to 400 m), every real-time light is put into each cluster its sphere can
   touch, and the lists go into one texture (uLC; layout in lighting/light_glsl.js). A pixel works out its cluster from its world position and loops only
   that cluster's lights (geLamps in the shared lighting code), so 200 lights cost about what the 8 forward slots cost where they do not overlap.
   A point outside the clusters' view (in a reflection, behind the camera, past 400 m) falls back to the 8 forward slots, so reflections still show the
   strongest lights. Works with every lit surface (ground, roads, plants, rocks, the car, the boat, water) and needs no extra buffers (no deferred layers).
   On: setting lightPath = Clustered forward. The texture is shared with the baked light map (lighting/pe_lightmap.js): one texture unit for both.
   Command: clusters. Test: lights.test 200, then switch lightPath and read GE.frametime() / the pass times.
   ===================================================================== */
class ClusteredLights extends PESystem {
  static key = 'clusters';
  static needs = ['lights'];
  static uses = ['lightMap', 'commands']; /* asked for when they are there */
  constructor() {
    super('lighting.clusters', { label: 'Clustered lights: many small lights in the forward shaders at a fixed cost', file: 'lighting/pe_clusters.js', groups: ['Light shafts and spot lights'], isOn: P => P.lightPath === GE_LIGHTPATH[3] });
    this.tex = null;
    this.data = null;
    this.active = false;
    this.nL = 0;
    this.nIdx = 0;
    this.maxC = 0;
    this.full = 0;
    this.ms = 0;
    this.rows = 0;
    this.zN = 1;
    this.zF = 400;
    this.u0 = null;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.uniforms(this.name, 2, X => S.build(X));
    Predator.flag(this.name, () => S.active && S.nL > 0 ? 'CLUST' : '');
    R.commands.on('clusters', () => this.report(), 'clustered lights: on, lights, how full the lists are, CPU time');
    GE.clusters = () => this.report();
  }
  want(P) {
    return P.lamps !== false && P.lightPath === GE_LIGHTPATH[3];
  }
  /* the shared light texture: rows 0..255 light map, rows 256.. clusters (32-bit floats, read with texelFetch only) */
  texture() {
    if (this.tex)
      return this.tex;
    const t = this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 256, 256 + GE_CL_ROWS);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const z = new Float32Array(256 * 4 * 16);
    for (let y = 0; y < 256 + GE_CL_ROWS; y += 16)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, 256, Math.min(16, 256 + GE_CL_ROWS - y), gl.RGBA, gl.FLOAT, z);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return t;
  }
  /* the frame's clusters (called while the shared uniforms are made, so it has this frame's camera) */
  build(X) {
    const P = X.P, LM = this.R.lightMap && (this.R.lightMap.has() || this.R.lightMap.ready()) ? this.R.lightMap : null;
    this.active = this.want(P);
    this.nL = 0;
    if (!this.active)
      return LM ? { uLC: { tex: this.texture() } } : null;
    const t0 = performance.now(), M = this.R.lights, e = X.eye || [0, 0, 0], cam = X.cam, F = cam.f, Rt = cam.r, Up = cam.u, zoom = X.zoom, asp = X.aspect, all = [];
    M.each(l => {
      if (!M.live(l))
        return;
      const dx = l.p[0] - e[0], dy = l.p[1] - e[1], dz = l.p[2] - e[2], vz = dx * F[0] + dy * F[1] + dz * F[2];
      if (vz + l.r <= .01 || vz - l.r > this.zF)
        return;
      const dd = dx * dx + dy * dy + dz * dz;
      all.push([(l.c[0] + l.c[1] + l.c[2]) / (dd + l.r * l.r), l, dx, dy, dz, vz]);
    });
    if (all.length > GE_CL_LMAX) {
      all.sort((a, b) => b[0] - a[0]);
      all.length = GE_CL_LMAX;
    }
    const D = this.data || (this.data = new Float32Array(256 * GE_CL_ROWS * 4)), NX = GE_CL_X, NY = GE_CL_Y, NZ = GE_CL_Z, N = GE_CL_N, zN = this.zN, K = NZ / Math.log(this.zF / zN);
    const cnt = this.cnt || (this.cnt = new Int32Array(N));
    cnt.fill(0);
    const sl = z => z <= zN ? 0 : Math.min(NZ - 1, Math.floor(Math.log(z / zN) * K)), tl = (v, n) => Math.max(0, Math.min(n - 1, Math.floor((v * .5 + .5) * n)));
    let n = 0, off0 = 0;
    this.cand = all.length;
    const P1 = this.pairs || (this.pairs = []), LL = this.list || (this.list = []);
    P1.length = 0;
    LL.length = 0;
    for (const a of all) {
      const l = a[1], r = l.r, vz = a[5], vx = a[2] * Rt[0] + a[3] * Rt[1] + a[4] * Rt[2], vy = a[2] * Up[0] + a[3] * Up[1] + a[4] * Up[2], z0 = vz - r, z1 = Math.min(vz + r, this.zF);
      let x0 = 0, x1 = NX - 1, y0 = 0, y1 = NY - 1;
      if (z0 > zN) {
        let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9;
        for (const z of [z0, z1])
          for (const s of [-r, r]) {
            const px = (vx + s) * zoom / (z * asp), py = (vy + s) * zoom / z;
            if (px < ax)
              ax = px;
            if (px > bx)
              bx = px;
            if (py < ay)
              ay = py;
            if (py > by)
              by = py;
          }
        if (bx < -1 || ax > 1 || by < -1 || ay > 1) {
          off0++;
          continue;
        }
        x0 = tl(ax, NX);
        x1 = tl(bx, NX);
        y0 = tl(ay, NY);
        y1 = tl(by, NY);
      }
      const s0 = sl(z0), s1 = sl(z1), r2 = r * r;
      for (let s = s0; s <= s1; s++) {
        const za = s === 0 ? 0 : zN * Math.exp(s / K), zb = zN * Math.exp((s + 1) / K), dz = vz < za ? za - vz : vz > zb ? vz - zb : 0;
        if (dz * dz > r2)
          continue;
        for (let y = y0; y <= y1; y++) {
          const ya = (2 * y / NY - 1) / zoom, yb = (2 * (y + 1) / NY - 1) / zoom, ylo = Math.min(ya * za, ya * zb), yhi = Math.max(yb * za, yb * zb), ddy = vy < ylo ? ylo - vy : vy > yhi ? vy - yhi : 0, dyz = dz * dz + ddy * ddy;
          if (dyz > r2)
            continue;
          const b = (s * NY + y) * NX;
          for (let x = x0; x <= x1; x++) {
            const xa = (2 * x / NX - 1) * asp / zoom, xb = (2 * (x + 1) / NX - 1) * asp / zoom, xlo = Math.min(xa * za, xa * zb), xhi = Math.max(xb * za, xb * zb), ddx = vx < xlo ? xlo - vx : vx > xhi ? vx - xhi : 0;
            if (dyz + ddx * ddx <= r2) {
              cnt[b + x]++;
              P1.push(n, b + x);
            }
          }
        }
      } /* only the clusters whose box the sphere really touches */
      const q3 = GE_CL_LT0 * 4 + n * 12;
      D[q3] = l.p[0];
      D[q3 + 1] = l.p[1];
      D[q3 + 2] = l.p[2];
      D[q3 + 3] = r;
      D[q3 + 4] = l.c[0];
      D[q3 + 5] = l.c[1];
      D[q3 + 6] = l.c[2];
      D[q3 + 7] = (M.both(l) ? 1 : 0) + (l.type === 'spot' && l.d ? 2 : 0); /* bit 1: baked + real-time, bit 2: a spot (the third texel is read only then) */
      if (l.type === 'spot' && l.d) {
        const m = Math.hypot(l.d[0], l.d[1], l.d[2]) || 1;
        D[q3 + 8] = l.d[0] / m;
        D[q3 + 9] = l.d[1] / m;
        D[q3 + 10] = l.d[2] / m;
        D[q3 + 11] = l.cone ?? .9;
      }
      else {
        D[q3 + 8] = D[q3 + 9] = D[q3 + 10] = 0;
        D[q3 + 11] = -2;
      }
      LL.push(l);
      n++;
    }
    /* the lists: each cluster's start, then the light numbers (capped by the texture's room and by what a pixel loops) */
    const cap = (256 * GE_CL_ROWS - GE_CL_IT0) * 4, off = this.off || (this.off = new Int32Array(N));
    let acc = 0, mx = 0, full = 0;
    for (let c = 0; c < N; c++) {
      const k = Math.min(cnt[c], GE_CL_PER, Math.max(0, cap - acc));
      if (k < cnt[c])
        full++;
      off[c] = acc;
      D[c * 4] = acc;
      D[c * 4 + 1] = k;
      D[c * 4 + 2] = 0;
      D[c * 4 + 3] = 0;
      if (k > mx)
        mx = k;
      acc += k;
      cnt[c] = 0;
    }
    const I0 = GE_CL_IT0 * 4;
    for (let i = 0; i < P1.length; i += 2) {
      const j = P1[i], c = P1[i + 1];
      if (cnt[c] < D[c * 4 + 1]) {
        D[I0 + off[c] + cnt[c]] = j;
        cnt[c]++;
      }
    }
    this.nL = n;
    this.offScreen = off0;
    this.nIdx = acc;
    this.maxC = mx;
    this.full = full;
    const used = GE_CL_IT0 + Math.ceil(acc / 4), rows = this.rows = Math.max(1, Math.min(GE_CL_ROWS, Math.ceil(used / 256)));
    gl.bindTexture(gl.TEXTURE_2D, this.texture());
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 256, 256, rows, gl.RGBA, gl.FLOAT, D, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.ms = this.ms * .9 + (performance.now() - t0) * .1;
    if (!n)
      return LM ? { uLC: { tex: this.tex } } : null;
    return { uLC: { tex: this.tex }, uClE: [e[0], e[1], e[2], zoom], uClF: [F[0], F[1], F[2], zN], uClR: [Rt[0], Rt[1], Rt[2], asp], uClU: [Up[0], Up[1], Up[2], K] };
  }
  report() {
    return { on: this.active, candidates: this.cand | 0, offScreen: this.offScreen | 0, grid: GE_CL_X + 'x' + GE_CL_Y + 'x' + GE_CL_Z, lights: this.nL, listEntries: this.nIdx, mostInOneCluster: this.maxC, clustersCapped: this.full, rowsUploaded: this.rows, cpuMs: +this.ms.toFixed(3) };
  }
  line() {
    return this.active ? `clustered lights: ${this.nL} lights in ${GE_CL_X}x${GE_CL_Y}x${GE_CL_Z} clusters · ${this.nIdx} list entries (most ${this.maxC}${this.full ? ', ' + this.full + ' capped' : ''}) · CPU ${this.ms.toFixed(2)} ms` : 'clustered lights: off (setting lightPath)';
  }
}
