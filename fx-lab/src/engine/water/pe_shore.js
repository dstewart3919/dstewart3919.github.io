/* =====================================================================
   Predator Engine · water · the shore wash, simulated (water/pe_shore.js): class ShoreSystem (Shore). v222.  @after engine/water/pe_shore_shared.js
   From the user's Shoreline Systems app. Until now a wave ran up the beach by a formula in the ground's shader (setting swash; still what is seen away from the camera, or with shoreWash on
   'Formula'). Near the camera the water is now worked out: a square of about 48 m of sea and beach that follows what is looked at.
   Water     shallow-water equations: the waves come in from about 18 m out, slow, steepen, break, run up the sand, part round rocks and drain back by themselves. They come in sets, a little
   askew, over a slow surge.
   Foam      born where it breaks, carried by the flow, opening into lace, drawn into streaks by the backwash, left in clumps on the sand; its shadow; milky bubbles; sand stirred up.
   Sand      remembers how high the water came: darker while wet, a mirror film that sinks in in patches, lines of grit where a wash ended, diamonds cut by the backwash, air holes.
   Drawing   water and wet sand are one surface over the beach the ground's shader has lit. It uses the sea's own light, shadow, sky, mirror and colour, and fades into the engine's sea over
   1.3 to 2.1 m of depth and at the window's rim. So the ground's shader, which has no texture unit left on a phone, needs none for it.
   Pushes    the player's steps, stones, shots and whatever else water/pe_water_push.js hears of push this water too.
   Cost      2 to 6 steps and one pass of N x N a frame; nothing at all with no beach near, from high up, or under water.
   Settings (group Shoreline). Command: shore. Shore.report().
   ===================================================================== */
const GE_SHORE_MODES = ['Formula (as before)', 'Simulated near the camera'];
class ShoreSystem extends PESystem {
  static key = 'shore';
  static needs = ['core', 'water', 'terrain', 'frame', 'tiers', 'texcomp'];
  static uses = ['commands', 'waterState', 'rocks', 'memory'];
  constructor() {
    super('water.shore', { label: 'Shore wash, simulated near the camera', file: 'water/pe_shore.js', groups: ['Shoreline'] });
    this.r = [0, 0, 1 / 48, 24];
    this.o = [0, 0, .19, 256];
    this.at = null;
    this.fresh = 1;
    this.t = 0;
    this.why = 'not looked yet';
    this.on = false;
    this.pk = [];
    this.sdSig = '';
    this.steps = 0;
    this.ren = 0;
  }
  init(R) {
    this.R = R;
    const S = this;
    this.pS = geProgramLater(GE_SHORE_SWE(), undefined, 'shore: water');
    this.pK = geProgramLater(GE_SHORE_KEEP(), undefined, 'shore: foam and sand');
    this.pB = geProgramLater(GE_SHORE_BED(), undefined, 'shore: ground');
    Predator.uniforms('water.shore', 2, () => ({ uShR: S.r, uShO: S.o }));
    Predator.define({ passShore(X) {
        S.frame(X);
      } });
    Predator.pass({ fn: 'passShore', sys: this.name, label: 'shore wash: water, foam, wet sand', reads: 'P U eye cam fin', makes: '', at: 61 });
    if (R.commands)
      R.commands.on('shore', () => this.report(), 'shore: the simulated wash near the camera');
    Predator.freshIf('water.shore', () => {
      S.at = null;
      S.t = 0;
      S.o[0] = 0;
    });
  }
  isOn(P) {
    return P.shoreWash !== GE_SHORE_MODES[0];
  }
  /* called by WaterPush.hit: push = struck once, press = something floats or wades there */
  poke(x, z, r, push, press) {
    if (this.on && this.pk.length < 4 && Math.abs(x - this.r[0]) < this.r[3] && Math.abs(z - this.r[1]) < this.r[3])
      this.pk.push([x, z, Math.max(r, .35), clamp(push * .35 + press * .12, -.2, .5)]);
  }
  /* metres out to sea from the still waterline (negative on land), for the whole map: made when the land has changed */
  coast() {
    const T = this.R.terrain, H = T.heights, OC = T.OC, N = GE_N, sig = [T.genN, T.size, T.macN].join();
    if (this.sd && this.sdSig === sig)
      return this.sd;
    this.sdSig = sig;
    const c = T.size / N, M = N * N, wet = new Uint8Array(M), D = new Float32Array(M).fill(1e4);
    let any = false;
    for (let k = 0; k < M; k++)
      wet[k] = H[k] < 0 && (!OC || OC[k]) ? 1 : 0;
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i, w = wet[k];
        if (wet[k - 1] !== w || wet[k + 1] !== w || wet[k - N] !== w || wet[k + N] !== w) {
          const g = Math.hypot(H[k + 1] - H[k - 1], H[k + N] - H[k - N]) / (2 * c);
          D[k] = Math.min(c, Math.abs(H[k]) / Math.max(g, .02)); /* next to the line: by the slope there */
          any = true;
        }
      }
    if (!any) {
      this.sd = null;
      return null;
    }
    const a = c, b = c * 1.4142;
    for (let it = 0; it < 2; it++) {
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const k = j * N + i;
          D[k] = Math.min(D[k], D[k - 1] + a, D[k - N] + a, D[k - N - 1] + b, D[k - N + 1] + b);
        }
      for (let j = N - 2; j > 0; j--)
        for (let i = N - 2; i > 0; i--) {
          const k = j * N + i;
          D[k] = Math.min(D[k], D[k + 1] + a, D[k + N] + a, D[k + N + 1] + b, D[k + N - 1] + b);
        }
    }
    let S = new Float32Array(M);
    for (let k = 0; k < M; k++)
      S[k] = (wet[k] ? 1 : -1) * Math.min(D[k], 200);
    for (let it = 0; it < 2; it++) {
      const s = S.slice();
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const k = j * N + i;
          s[k] = (S[k] * 4 + S[k - 1] + S[k + 1] + S[k - N] + S[k + N]) / 8;
        }
      S = s;
    }
    this.sd = S;
    const px = new Float32Array(M * 4);
    for (let k = 0; k < M; k++)
      px[k * 4] = S[k];
    if (!this.tSd)
      this.tSd = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tSd);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.FLOAT, px);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.bedN = -1;
    return S;
  }
  out(x, z) {
    const N = GE_N, s = this.R.terrain.size, i = clamp(Math.floor((x / s + .5) * N), 1, N - 2), j = clamp(Math.floor((z / s + .5) * N), 1, N - 2);
    return this.sd[j * N + i];
  }
  /* why there is no wash now, or '' (and then the window's place in this.want) */
  not(P, X) {
    const W = this.R.water, T = this.R.terrain, e = X.eye, f = X.cam.f, Q = this.R.waterState;
    if (!this.isOn(P))
      return 'off';
    if (GE_TIERS.indexOf(this.R.tiers.now) <= 0 && P.shoreRes === GE_SHORE_RES[0])
      return 'this tier has the formula';
    if (!X.fin || !X.geoOn || !W.seaBase || P.onWater === false || P.onTerrain === false || P.swash <= 0)
      return 'no sea';
    if (Q && Q.coast() > .3)
      return 'the coast is frozen';
    if (W.uw && W.uw.under)
      return 'under water';
    if (!this.coast())
      return 'no coast';
    /* the place looked at, then to the waterline next to it */
    let x = e[0], z = e[2], t = 1;
    for (; t < 90; t *= 1.25) {
      x = e[0] + f[0] * t;
      z = e[2] + f[2] * t;
      if (e[1] + f[1] * t < Math.max(T.heightAt(x, z), 0))
        break;
    }
    if (t >= 90) { /* a level view: the ground in front */
      const l = Math.hypot(f[0], f[2]) || 1;
      x = e[0] + f[0] / l * 16;
      z = e[2] + f[2] / l * 16;
    }
    const hf = this.size(P) / 2, d = Math.hypot(x - e[0], z - e[2]);
    if (d > hf * 1.1) { /* near the camera rather than far where it looks */
      x = e[0] + (x - e[0]) * hf * 1.1 / d;
      z = e[2] + (z - e[2]) * hf * 1.1 / d;
    }
    for (let k = 0; k < 4; k++) {
      const s = this.out(x, z) - 4, gx = this.out(x + 5, z) - this.out(x - 5, z), gz = this.out(x, z + 5) - this.out(x, z - 5), g = Math.hypot(gx, gz);
      if (Math.abs(s) < 3 || g < 1)
        break;
      x -= gx / g * clamp(s, -14, 14);
      z -= gz / g * clamp(s, -14, 14);
    }
    if (Math.abs(this.out(x, z)) > hf * .7 || Math.hypot(x - e[0], z - e[2]) > hf * 2.4 || e[1] - Math.max(T.heightAt(x, z), 0) > 45)
      return 'no beach near';
    const lim = T.size / 2 - hf - 6;
    if (Math.abs(x) > lim || Math.abs(z) > lim)
      return 'the edge of the map';
    this.want = [x, z];
    return '';
  }
  size(P) {
    return P.shoreSize ?? 48;
  }
  res(P) {
    const i = GE_SHORE_RES.indexOf(P.shoreRes), q = GE_TIERS.indexOf(this.R.tiers.now);
    return i > 0 ? +P.shoreRes : q <= 1 ? 160 : q === 2 ? 192 : q === 3 ? 256 : 320;
  }
  tex(n, ifmt, type, near) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, n, n);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  fb(...att) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    att.forEach(([t, l], i) => l === undefined ? gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0) : gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t, 0, l));
    gl.drawBuffers(att.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  }
  make(N) {
    this.free();
    gl.activeTexture(gl.TEXTURE0);
    this.N = N;
    this.st = [0, 1].map(() => this.tex(N, gl.RGBA32F, gl.FLOAT, 1));
    this.stF = this.st.map(t => this.fb([t]));
    this.bd = this.tex(N, gl.RGBA16F, gl.HALF_FLOAT, 0);
    this.bdF = this.fb([this.bd]);
    this.kp = [0, 1].map(() => {
      const t = gl.createTexture(), A = gl.TEXTURE_2D_ARRAY;
      gl.bindTexture(A, t);
      gl.texStorage3D(A, 1, gl.RGBA16F, N, N, 4);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]])
        gl.texParameteri(A, k, v);
      gl.bindTexture(A, null);
      return t;
    });
    this.kpF = this.kp.map(t => this.fb([t, 0], [t, 1], [t, 2], [t, 3]));
    this.i = this.k = 0;
    this.at = null;
    this.bedN = -1;
    if (!this.pat) { /* the patterns, once */
      const A = gl.TEXTURE_2D_ARRAY, t = this.pat = gl.createTexture(), p = geProgram(GE_SHORE_TEX()), ax = gl.getExtension('EXT_texture_filter_anisotropic');
      gl.bindTexture(A, t);
      gl.texStorage3D(A, 10, gl.RGBA8, 512, 512, 2);
      const f = this.fb([t, 0], [t, 1]);
      gl.viewport(0, 0, 512, 512);
      geUse(p, {});
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteFramebuffer(f);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(A, t);
      gl.generateMipmap(A);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]])
        gl.texParameteri(A, k, v);
      if (ax)
        gl.texParameterf(A, ax.TEXTURE_MAX_ANISOTROPY_EXT, GE_TIERS.indexOf(this.R.tiers.now) > 2 ? 4 : 2);
      gl.bindTexture(A, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  free() {
    for (const t of [...(this.st || []), this.bd, ...(this.kp || []), ...(this.sp || [])])
      if (t)
        gl.deleteTexture(t);
    for (const f of [...(this.stF || []), this.bdF, ...(this.kpF || []), ...(this.spF || [])])
      if (f)
        gl.deleteFramebuffer(f);
    this.st = this.bd = this.kp = this.stF = this.bdF = this.kpF = this.sp = this.spF = null;
    this.N = 0;
  }
  /* the six waves: a main swell and one of nearly its rhythm (sets), two askew, a slow surge, a short chop */
  swell(P, U, dt) {
    const H = clamp(((U.uSw && U.uSw[0]) || .7) / Math.max(P.swash, .05), .1, 2.2), a = clamp(.12 + H * .16, .1, .5) * (P.shoreWave ?? 1), per = clamp((U.uSw && U.uSw[1]) || 7, 4, 12) * .85, om = 2 * Math.PI / per, c0 = Math.sqrt(9.81 * 2.4), se = P.shoreSets ?? 1, cr = P.shoreCross ?? .6, su = P.shoreSurge ?? 1;
    const L = [[a * (1 - .22 * se), .01, om], [a * .62 * se, .03, om * 1.17], [a * .4 * cr, .16, om * 1.33], [a * .36 * cr, -.18, om * 1.41], [(.03 + a * .28) * su, 0, om / 5.3], [a * .13, .3, om * 2.3]];
    this.ph = this.ph || new Float64Array(6);
    this.sA = this.sA || new Float32Array(24);
    this.sP = this.sP || new Float32Array(6);
    L.forEach(([A, l, w], i) => {
      this.ph[i] = (this.ph[i] + w * dt) % (2 * Math.PI);
      this.sA.set([A, l, w / c0, w], i * 4);
      this.sP[i] = this.ph[i] + i * 1.9;
    });
    this.amp = a;
  }
  /* rocks standing in the wash */
  stones(x, z, hf) {
    const L = this.R.rocks && this.R.rocks.list || [], A = this.rk || (this.rk = new Float32Array(96)), T = this.R.terrain;
    let n = 0;
    for (const r of L) {
      if (n >= 24)
        break;
      if (r.size < .5 || Math.abs(r.x - x) > hf || Math.abs(r.z - z) > hf || this.out(r.x, r.z) < -9)
        continue;
      A.set([r.x, r.z, Math.max(r.hr || r.size * .4, .3) * 1.05, (r.cy ?? T.heightAt(r.x, r.z)) + (r.vr || r.size * .3)], n * 4);
      n++;
    }
    return n;
  }
  draw3() {
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  frame(X) {
    const P = X.P, U = X.U, dt = clamp(this.R.core.lastDt || .016, 0, .05), w = this.not(P, X), O = this.o;
    this.on = false;
    this.why = w;
    const src = this.R.core.programs.water;
    if (!w && src && !this.pD)
      this.pD = geProgramLater(geShoreFs(src._src[0]), GE_SHORE_VS(), 'shore: surface');
    if (w || !src || !geReady(this.pS) || !geReady(this.pK) || !geReady(this.pB) || !geReady(this.pD)) {
      this.why = w || 'its shaders are being built';
      O[0] = 0;
      this.idle = (this.idle || 0) + dt;
      this.at = null;
      if (this.N && (w === 'off' || this.idle > 30 && this.R.memory && this.R.memory.tight()))
        this.free();
      return;
    }
    this.idle = 0;
    const N = this.res(P), size = this.size(P), dx = size / N, hf = size / 2;
    if (N !== this.N || size !== this.sz) {
      this.make(N);
      this.sz = size;
    }
    const snap = dx * 8, B = [0, 0, 0, 0];
    let c = this.at, nw = false;
    if (!c || Math.hypot(this.want[0] - c[0], this.want[1] - c[1]) > size) {
      c = [Math.round(this.want[0] / snap) * snap, Math.round(this.want[1] / snap) * snap];
      nw = true;
      this.t = 0;
    }
    const old = c;
    if (Math.abs(this.want[0] - c[0]) > hf * .16 || Math.abs(this.want[1] - c[1]) > hf * .16) /* it stays put while the view shifts a little, then goes a step at a time */
      c = [c[0] + clamp(Math.round((this.want[0] - c[0]) / snap), -2, 2) * snap, c[1] + clamp(Math.round((this.want[1] - c[1]) / snap), -2, 2) * snap];
    this.at = c;
    this.r[0] = c[0];
    this.r[1] = c[1];
    this.r[2] = 1 / size;
    this.r[3] = hf;
    O[2] = dx;
    O[3] = N;
    B[0] = old[0];
    B[1] = old[1];
    B[2] = nw ? 1 : 0;
    this.t += dt;
    O[0] = Math.max(1e-3, clamp((this.t - .25) / .8, 0, 1));
    this.time = (this.time || 0) + dt;
    const ph = this.time / 5 % 1, was = this.ren;
    this.ren = ph;
    O[1] = 1 - Math.abs(ph * 2 - 1); /* 0 = the first copy, 1 = the second; each is renewed while only the other is seen */
    const re = [was < .5 && ph >= .5 ? 1 : 0, ph < was ? 1 : 0];
    this.swell(P, U, 0);
    const com = { uShR: this.r, uShO: O, uShB: B, uShS: { v4: this.sA }, uShWd: [U.uSw ? -U.uSw[3] : 0, U.uSw ? U.uSw[2] : 1], uTime: U.uTime };
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
    gl.bindVertexArray(quadVAO);
    gl.viewport(0, 0, N, N);
    const T = this.R.terrain, bs = [c[0], c[1], T.genN, T.macN, T.terrainVer].join();
    if (bs !== this.bedN || this.R.core.frameN % 90 === 0) {
      this.bedN = bs;
      const n = P.shoreRocks === false ? 0 : this.stones(c[0], c[1], hf);
      geUse(this.pB, { ...com, uT: U.uT, uS: U.uS, uShSd: { tex: this.tSd }, uShRk: { v4: this.rk || (this.rk = new Float32Array(96)) }, uShRn: { i: n } });
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bdF);
      this.draw3();
      this.nRk = n;
    }
    /* the water: as many steps as its cells and waves need */
    const n = clamp(Math.ceil(dt / (dx * .036)), 1, P.shoreSteps ?? 6), h = Math.min(dt / n, dx * .042), loc = k => this.pS.u[k] ?? this.pS.u[k + '[0]'], pk = this.pkA || (this.pkA = new Float32Array(16));
    this.steps = n;
    for (let k = 0; k < n && dt > 0; k++) {
      this.swell(P, U, h);
      pk.fill(0);
      if (!k)
        this.pk.forEach((q, i) => pk.set(q, i * 4));
      if (k)
        B[2] = 0, B[0] = c[0], B[1] = c[1];
      geUse(this.pS, { ...com, uDt: h, uShSt: { tex: this.st[this.i] }, uShBd: { tex: this.bd }, uShPk: { v4: pk } });
      gl.uniform1fv(loc('uShP'), this.sP);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.stF[1 - this.i]);
      this.draw3();
      this.i = 1 - this.i;
    }
    this.pk.length = 0;
    B[0] = old[0];
    B[1] = old[1];
    B[2] = nw ? 1 : 0;
    geUse(this.pK, { ...com, uDt: h * n, uShSt: { tex: this.st[this.i] }, uShBd: { tex: this.bd }, uShK: { tex: this.kp[this.k], arr: 1 }, uShM: [P.shoreDry ?? 1, re[0], re[1], P.shoreSplash ?? 1] });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.kpF[1 - this.k]);
    this.draw3();
    this.k = 1 - this.k;
    if ((P.shoreSpray ?? 1) > 0)
      this.spray(P, com, h * n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.on = true;
  }
  spray(P, com, dt) {
    if (!this.p2) {
      this.p2 = geProgramLater(GE_SHORE_SPR(), undefined, 'shore: spray');
      this.p3 = geProgramLater(GE_SHORE_SPF(), GE_SHORE_SPV(), 'shore: spray, drawn');
    }
    if (!geReady(this.p2))
      return;
    if (!this.sp) {
      gl.activeTexture(gl.TEXTURE0);
      this.sp = [0, 1, 2, 3].map(() => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 64, 48);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        return t;
      });
      this.spF = [this.fb([this.sp[0]], [this.sp[1]]), this.fb([this.sp[2]], [this.sp[3]])];
      this.s = 0;
    }
    const a = this.s * 2;
    geUse(this.p2, { ...com, uDt: dt, uShPp: { tex: this.sp[a] }, uShPv: { tex: this.sp[a + 1] }, uShK: { tex: this.kp[this.k], arr: 1 }, uShQ: [P.shoreSpray ?? 1, P.shoreMist ?? .6, com.uShWd[1] * .5, -com.uShWd[0] * .5] });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.spF[1 - this.s]);
    gl.viewport(0, 0, 64, 48);
    this.draw3();
    this.s = 1 - this.s;
  }
  /* drawn by the water pass (water/render.js), after the sea, over the copy of the scene the sea refracts */
  draw(P, uni, X, sky) {
    if (!this.on || this.o[0] < .01)
      return;
    const p = this.pD, M = Math.round(this.N * .75), f = P.shoreFoamK ?? 1, L = this.L4 || (this.L4 = new Float32Array(16)), b = k => P[k] ?? 1;
    L.set([f, b('shoreLine'), b('shoreStreak'), b('shoreStrand'), b('shoreFoamSh'), b('shoreMilk'), b('shoreGlow'), b('shoreMarks'), b('shoreRhomb'), b('shoreFilm'), b('shoreSilt'), 1, b('shoreChop'), 0, b('shoreCurl'), b('shoreRoller')]);
    geUse(p, { ...uni, uShR: this.r, uShO: this.o, uShK: { tex: this.kp[this.k], arr: 1 }, uShTx: { tex: this.pat, arr: 1 }, uShL: { v4: L }, uShDry: b('shoreDark'), uShCells: M, uShPart: 0 });
    sky(p);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(emptyVAO);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (M + 1), M);
    /* the rim, laid over the engine's own sea by how much of it is the wash's; the distance kept there is the sea's */
    const M2 = M >> 1;
    geUse(p, { uShPart: 1, uShCells: M2 });
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (M2 + 1), M2);
    gl.disable(gl.BLEND);
    if ((P.shoreSpray ?? 1) > 0 && this.sp && geReady(this.p3)) {
      const a = this.s * 2;
      geUse(this.p3, { ...uni, uShPp: { tex: this.sp[a] }, uShPv: { tex: this.sp[a + 1] }, uShPx: X.h * X.zoom * .5 });
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, 3072);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }
  report() {
    return { on: this.on, why: this.why, cells: this.N || 0, metres: this.sz, at: this.at && this.at.map(v => +v.toFixed(1)), steps: this.steps, waves: this.amp && +this.amp.toFixed(2), rocks: this.nRk || 0, MB: this.N ? +(this.N * this.N * (16 * 2 + 8 + 64) / 1048576 + 3.3).toFixed(1) : 0 };
  }
  line() {
    return this.on ? `shore wash: ${this.N} x ${this.N} cells over ${this.sz} m, ${this.steps} steps a frame, ${this.nRk || 0} rocks in it` : 'shore wash: the formula (' + this.why + ')';
  }
}
const GE_SHORE_RES = ['By tier', '128', '160', '192', '256', '320', '384'];
Predator.auto(ShoreSystem, 'Shore');
{
  const w = P => P.shoreWash !== GE_SHORE_MODES[0], k = (v, label, max = 2) => ({ v, min: 0, max, step: .05, label, when: w });
  GameEngine.schema.Shoreline = { shoreWash: { v: GE_SHORE_MODES[1], options: GE_SHORE_MODES, label: 'Waves on the beach' }, shoreRes: { v: GE_SHORE_RES[0], options: GE_SHORE_RES, label: 'Simulated wash: cells across', when: w }, shoreSize: { v: 48, min: 32, max: 80, step: 8, label: 'Simulated wash: metres across', when: w },
    shoreSteps: { v: 6, min: 2, max: 14, step: 1, label: 'Simulated wash: steps a frame at most (fewer = slow motion when the frame rate is low)', when: w },
    shoreWave: k(1, 'Waves: height (\u00d7 what the wind and the sea give)', 2.5), shoreSets: k(1, 'Waves come in sets', 1), shoreCross: k(.6, 'Waves crossing at an angle', 1), shoreSurge: k(1, 'Slow surge under them'), shoreCurl: k(1, 'Breaking crest thrown forward'), shoreRoller: k(1, 'Tumbling white water'), shoreChop: k(1, 'Fine ripples'),
    shoreFoamK: k(1, 'Foam where it breaks'), shoreLine: k(1, 'Foam bead along the front'), shoreStreak: k(1, 'Foam streaks in the backwash', 1), shoreStrand: k(1, 'Foam left on the sand'), shoreFoamSh: k(1, 'Foam casts a shadow on the sand', 1), shoreMilk: k(1, 'Milky bubbles behind a break'), shoreSilt: k(1, 'Sand stirred up'), shoreGlow: k(1, 'Low sun through the crests', 3),
    shoreDark: k(1, 'Wet sand is darker', 1), shoreFilm: k(1, 'Mirror film left on the sand', 1), shoreDry: k(1, 'Sand dries (\u00d7 speed)', 4), shoreMarks: k(1, 'Lines of grit where a wash ended', 1.5), shoreRhomb: k(1, 'Diamonds cut by the backwash'),
    shoreRocks: { v: true, label: 'Rocks part the wash', when: w }, shoreSplash: k(1, 'White water where it hits a rock'), shoreSpray: k(1, 'Spray thrown up by breaking waves'), shoreMist: k(.6, 'Mist drifting inland', 1),
    _note: 'From the Shoreline Systems app: near the camera the waves on the beach are worked out (shallow-water equations on the real coast), with foam that is carried along, wet sand that remembers and a mirror film. Farther off, and with \u201cFormula\u201d, the older run-up in the ground\u2019s shader. Weather and wind set the waves.' };
}
