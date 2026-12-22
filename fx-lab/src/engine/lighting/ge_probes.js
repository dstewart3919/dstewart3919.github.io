/* =====================================================================
   Predator Engine · lighting · light probes: sky light and one bounce off the ground (lighting/ge_probes.js): class LightProbeSystem (Probes).
   What it does: puts a grid of light probes over the island that follows the ground (setting probeRes x probeRes columns, 4 layers at 0.6, 4, 14 and 40 m above
   the ground under each column) and bakes, for each, the light that arrives from every direction:
   sky       the sky's colour (horizon to top, a warm glow toward the sun) where nothing blocks the view
   bounce    where a direction hits the land, the light the land sends back there: its baked colour (the ground texture baked for distance, or a colour from
         height and slope when that is off) lit by the sun (with the land's own shadow, marched toward the sun) and by the sky; the sea sends back a
         little of the sky; the boxes of placed objects and rocks (setting) block the sky and send back a grey
   and stores it as L1 spherical harmonics turned into irradiance (4 colours per probe), with how much of the upper sky the probe sees (sky visibility).
   Lit shaders then take their sky light from the probes instead of the flat sky/ground mix (lighting/ge_probes_glsl.js: one shared function, added in geSpot()).
   Setting Ambient light (group Light probes):
   Flat                   the sky/ground mix only (no bounce)
   Ground bounce (v146)   the mix plus v146's bounce off the blurred ground colour under each point (default: today's look)
   Light probes           the probes (they already hold the bounce; Light bounced off the ground still scales it)
   Interior hand-off (setting, Auto = with the probes): where the sky is mostly hidden (under an overhang, inside a placed object's box, later caves), the sky light
   fades smoothly into an interior light (colour and brightness settings; it can follow the daylight). Works with the flat modes too: the probes' sky visibility.
   When it bakes: the shape (which direction hits what) once per world, again where the land changes (the 'terrainChanged' event; a checksum catches edits made
   without it) and when the object/rock boxes change; the light again only when the sun moves by more than a step (setting) or the sky's colours change.
   Both are spread over frames (a few ms each, setting); until the first bake is done the shaders keep today's light. Command probes; GE.probes(); a line in the Report.
   ===================================================================== */
const GE_LP_MODES = ['Flat', 'Ground bounce (v146)', 'Light probes'];
const GE_LP_INDOOR = ['Auto (with light probes)', 'On', 'Off'];
const GE_LP_OFF = [.6, 4, 14, 40]; /* the layers' heights above the ground (m) */
const GE_LP_ALB = ['Baked ground colour', 'From height and slope'];
const GE_LP_M = 128; /* the land's grid for the bounce (cells per side) */
const GE_LP_SKY = 65535, GE_LP_SEA = 65534, GE_LP_BOX = 65533;
function geLpP() {
  return typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || {};
}
class LightProbeSystem extends PESystem {
  static key = 'probes';
  static needs = ['terrain', 'water'];
  constructor() {
    super('lighting.probes', { label: 'Light probes: sky light and one bounce off the ground, baked when the sun moves', file: 'lighting/ge_probes.js', groups: ['Light probes'] });
    this.tex = null;
    this.cfg = '';
    this.gjob = null;
    this.ljob = null;
    this.pend = null;
    this.settle = 0;
    this.frame = 0;
    this.lit = null;
    this.X0 = null;
    this.relight = false;
    this.ready = false;
    this.stat = { geo: 0, geoMs: 0, geoFrames: 0, geoPartial: 0, light: 0, lightMs: 0, lightFrames: 0, rays: 0 };
  }
  mode(P) {
    return GE_LP_MODES.includes(P && P.ambientMode) ? P.ambientMode : GE_LP_MODES[1];
  }
  indoor(P) {
    const v = P && P.indoorFade;
    return v === 'On' || (v !== 'Off' && this.mode(P) === 'Light probes');
  }
  want(P) {
    return this.mode(P) === 'Light probes' || this.indoor(P);
  }
  isOn(P) {
    return this.want(P);
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    Predator.step('lighting.probes', 'light probes: bake the shape when the land changes, the light when the sun moves', function (dt, t, P) {
      S.upkeep(P);
    }, 906);
    Predator.flag('lighting.probes', (U, X) => {
      const P = X && X.P || geLpP();
      return S.ready && S.want(P) ? 'PROBE' : '';
    });
    Predator.uniforms('lighting.probes', 2, X => S.uniforms(X));
    if (typeof GE_EVENTS !== 'undefined' && !GE_EVENTS.includes('terrainChanged'))
      GE_EVENTS.push('terrainChanged');
    if (G.events && typeof G.events.on === 'function')
      G.events.on('terrainChanged', e => {
        const d = e && e.data || e || {};
        S.dirty(d.x0, d.z0, d.x1, d.z1);
      });
    R.commands.on('probes', () => this.report(), 'light probes: grid, bakes, bake time, memory');
    GE.probes = () => this.report();
    GE.probeAt = (x, y, z) => this.at(x, y, z);
  }
  /* the shared uniforms: the flat modes only switch v146's bounce off (Flat); the probes once their first bake is done */
  uniforms(X) {
    const P = X.P, m = this.mode(P);
    this.X0 = { L: X.L, sunC: X.sunC, ambS: X.ambS, ambG: X.ambG, skyT: X.skyT, skyH: X.skyH, sunUp: X.sunUp, gb: P.groundBounce ?? 1 };
    if (this.want(P) && this.ready && !this.relight && this.lit && this.changed(this.X0, this.lit, P))
      this.relight = true;
    const out = m === 'Flat' ? { uGI: 0 } : {};
    if (!this.want(P) || !this.ready)
      return out;
    const day = (P.indoorDay ?? true) ? Math.min(1, (X.ambS[0] * .2126 + X.ambS[1] * .7152 + X.ambS[2] * .0722) / .42) : 1, ic = hex2lin(/^#[0-9a-f]{6}$/i.test(P.indoorCol || '') ? P.indoorCol : '#ffe0b8').map(v => v * (P.indoorK ?? .25) * day);
    const lo = P.indoorLo ?? .12, hi = Math.max(P.indoorHi ?? .45, lo + .01);
    return { ...out, ...(m === 'Light probes' ? { uGI: 0 } : {}), uLpT: { tex: this.tex }, uLpG: [this.NX, this.NX, GE_LP_OFF.length, this.S], uLpO: GE_LP_OFF, uLpP: [m === 'Light probes' ? 1 : 0, lo, hi, this.indoor(P) ? 1 : 0], uLpI: ic, uLpS: X.ambS, uLpA: X.ambG };
  }
  /* has the light moved enough since the last bake? (the sun's direction by the step, the sun's or sky's colour by 3%) */
  changed(a, b, P) {
    const d = a.L[0] * b.L[0] + a.L[1] * b.L[1] + a.L[2] * b.L[2], step = Math.cos((P.probeSunStep ?? 1) * Math.PI / 180);
    if (d < step || a.sunUp !== b.sunUp || a.gb !== b.gb)
      return true;
    const rel = (x, y) => {
      for (let i = 0; i < 3; i++)
        if (Math.abs(x[i] - y[i]) > .03 * Math.max(Math.abs(y[i]), .02))
          return true;
      return false;
    };
    return rel(a.sunC, b.sunC) || rel(a.ambS, b.ambS) || rel(a.skyH, b.skyH) || rel(a.ambG, b.ambG);
  }
  dirty(x0, z0, x1, z1) {
    if (![x0, z0, x1, z1].every(Number.isFinite)) {
      this.pend = 'all';
      this.settle = performance.now() + 300;
      return;
    }
    const b = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    if (this.pend === 'all')
      ;
    else if (this.pend)
      this.pend = [Math.min(this.pend[0], b[0]), Math.min(this.pend[1], b[1]), Math.max(this.pend[2], b[2]), Math.max(this.pend[3], b[3])];
    else
      this.pend = b;
    this.settle = performance.now() + 300;
  }
  /* a cheap fingerprint of the land and of the boxes that block the sky */
  sig(P) {
    const H = this.R.terrain.heights;
    let s = 0;
    for (let i = 0; i < 997; i++)
      s += H[(i * 6553) % H.length] * (i % 7 + 1);
    let b = '';
    if (P.probeObjects !== false && typeof Spatial !== 'undefined')
      for (const n of ['object', 'rock']) {
        const l = Spatial.layer(n);
        b += '|' + n + l.n + ':' + l.built;
      }
    return s.toFixed(2) + b;
  }
  upkeep(P) {
    const G = this.G, H = this.R.terrain.heights;
    if (!H || !this.want(P))
      return;
    const now = performance.now(), fr = this.lastT ? Math.min(now - this.lastT, 400) : 16;
    this.lastT = now;
    const budget = Math.max(P.probeBudget ?? 4, fr * .2), NX = +P.probeRes || 64, D = +P.probeDirs || 64, cfg = [NX, D, this.R.terrain.size, H.length, P.probeObjects !== false].join('|');
    if (cfg !== this.cfg) {
      this.alloc(NX, D);
      this.cfg = cfg;
      this.sigV = this.sig(P);
      this.gjob = null;
      this.ljob = null;
      this.pend = null;
      this.startGeo(null);
    }
    if (this.gjob) {
      this.geometry(budget, P);
      return;
    }
    if (++this.frame % 60 === 0) {
      const s = this.sig(P);
      if (s !== this.sigV && !this.pend && !(typeof Changed !== 'undefined' && Changed.probesKnown(this, s, P))) { /* v185: changes already handed over box by box */
        this.sigV = s;
        this.pend = 'all';
        this.settle = now + 600;
      }
    }
    if (this.pend && now >= this.settle) {
      const b = this.pend;
      this.pend = null;
      this.sigV = this.sig(P);
      this.startGeo(b === 'all' ? null : b);
      this.geometry(budget, P);
      return;
    }
    if (this.ljob) {
      this.lighting(budget, P);
      return;
    }
    if ((this.relight || !this.ready) && this.X0) {
      this.relight = false;
      this.startLight();
      this.lighting(budget, P);
    }
  }
  alloc(NX, D) {
    const NL = GE_LP_OFF.length, NP = NX * NX * NL, M = GE_LP_M;
    this.NX = NX;
    this.D = D;
    this.NP = NP;
    this.S = this.R.terrain.size;
    this.hit = new Uint16Array(NP * D);
    this.vis = new Float32Array(NP);
    this.base = new Float32Array(NX * NX);
    this.out = new Float32Array(4 * NX * NX * NL * 4);
    this.cN = new Float32Array(M * M * 3);
    this.alb = new Float32Array(M * M * 3);
    this.sh = new Float32Array(M * M);
    this.rad = new Float32Array(M * M * 3);
    this.albSrc = '';
    const dirs = this.dirs = new Float32Array(D * 3), ga = Math.PI * (3 - Math.sqrt(5)); /* evenly spread directions (a Fibonacci sphere) */
    for (let i = 0; i < D; i++) {
      const y = 1 - (i + .5) / D * 2, r = Math.sqrt(1 - y * y), a = i * ga;
      dirs[i * 3] = Math.cos(a) * r;
      dirs[i * 3 + 1] = y;
      dirs[i * 3 + 2] = Math.sin(a) * r;
    }
    if (this.tex) {
      gl.deleteTexture(this.tex);
      this.tex = null;
    }
    this.ready = false;
    this.lit = null;
  }
  memory() {
    return this.hit ? (this.hit.byteLength + this.vis.byteLength + this.base.byteLength + this.out.byteLength + this.cN.byteLength * 10 / 3 + this.dirs.byteLength) : 0;
  }
  /* the height at a world point (bilinear over the height map, the texel centres as the horizon map has them) */
  hAt(x, z) {
    const H = this.R.terrain.heights, N = GE_N, S = this.S;
    let u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5;
    u = u < 0 ? 0 : u > N - 1.001 ? N - 1.001 : u;
    v = v < 0 ? 0 : v > N - 1.001 ? N - 1.001 : v;
    const i = u | 0, j = v | 0, fx = u - i, fy = v - j, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  seaY() {
    const G = this.G;
    return this.R.water.seaBase && G.sea > -1e3 ? G.sea : -1e9;
  }
  /* ---------- the shape: for each probe and direction, what the direction hits ---------- */
  startGeo(box) {
    const H = this.R.terrain.heights;
    let hmax = -1e9;
    for (let q = 0; q < H.length; q++)
      if (H[q] > hmax)
        hmax = H[q];
    const NX = this.NX, S = this.S, sea = this.seaY();
    for (let j = 0; j < NX; j++)
      for (let i = 0; i < NX; i++) {
        const x = ((i + .5) / NX - .5) * S, z = ((j + .5) / NX - .5) * S;
        this.base[j * NX + i] = Math.max(this.hAt(x, z), sea);
      }
    let bx = null;
    if (box) {
      const m = 60;
      bx = [box[0] - m, box[1] - m, box[2] + m, box[3] + m];
    }
    this.gjob = { q: 0, bx, hmax, sea, t0: performance.now(), ms: 0, frames: 0, rays: 0 };
  }
  /* the object and rock boxes near a column that may block its rays (within R m) */
  boxesNear(x, y0, y1, z, R) {
    const out = this._bl || (this._bl = []);
    out.length = 0;
    if (typeof Spatial === 'undefined')
      return out;
    for (const n of ['object', 'rock']) {
      const l = Spatial.layer(n);
      if (!l.n || !l.B)
        continue;
      if (!this._ids || this._ids.length < l.n)
        this._ids = new Int32Array(Math.max(64, l.n));
      const k = Spatial.box(n, [x - R, y0 - R, z - R], [x + R, y1 + R, z + R], this._ids);
      for (let q = 0; q < k; q++) {
        const o = this._ids[q] * 6, B = l.B;
        out.push([B[o], B[o + 1], B[o + 2], B[o + 3], B[o + 4], B[o + 5], n === 'rock' ? 1 : 0]);
      }
    }
    return out;
  }
  geometry(budget, P) {
    const J = this.gjob, t0 = performance.now(), NX = this.NX, NL = GE_LP_OFF.length, D = this.D, S = this.S, dirs = this.dirs, M = GE_LP_M, hit = this.hit, H = this.R.terrain.heights, N = GE_N;
    const hmax = J.hmax, sea = J.sea, R = 60, useBox = P.probeObjects !== false, Lr = S * .9;
    const hB = (x, z) => {
      let u = (x / S + .5) * N - .5, v = (z / S + .5) * N - .5;
      const i = u | 0, j = v | 0, fx = u - i, fy = v - j, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    const lim = S * .5 - S / N * 1.01;
    for (; J.q < NX * NX; J.q++) {
      if ((J.q & 7) === 0 && performance.now() - t0 > budget)
        break;
      const j = (J.q / NX) | 0, i = J.q % NX, x = ((i + .5) / NX - .5) * S, z = ((j + .5) / NX - .5) * S;
      if (J.bx && (x < J.bx[0] || x > J.bx[2] || z < J.bx[1] || z > J.bx[3]))
        continue;
      const b0 = this.base[J.q], boxes = useBox ? this.boxesNear(x, b0, b0 + GE_LP_OFF[NL - 1], z, R) : [];
      for (let k = 0; k < NL; k++) {
        const p = (k * NX + j) * NX + i, oy = b0 + GE_LP_OFF[k];
        let vs = 0, vw = 0;
        for (let d = 0; d < D; d++) {
          const dx = dirs[d * 3], dy = dirs[d * 3 + 1], dz = dirs[d * 3 + 2];
          let tb = 1e9;
          for (const B of boxes) { /* slab test; a rock box the probe sits in is ignored (it is solid), an object box is an inside */
            let tn = 0, tf = R, ok = true;
            for (let a = 0; a < 3 && ok; a++) {
              const o = a === 0 ? x : a === 1 ? oy : z, dd = a === 0 ? dx : a === 1 ? dy : dz, mn = B[a], mx = B[a + 3];
              if (Math.abs(dd) < 1e-6) {
                if (o < mn || o > mx)
                  ok = false;
              }
              else {
                let p1 = (mn - o) / dd, p2 = (mx - o) / dd;
                if (p1 > p2) {
                  const s = p1;
                  p1 = p2;
                  p2 = s;
                }
                if (p1 > tn)
                  tn = p1;
                if (p2 < tf)
                  tf = p2;
                if (tn > tf)
                  ok = false;
              }
            }
            if (!ok)
              continue;
            const inside = x >= B[0] && x <= B[3] && oy >= B[1] && oy <= B[4] && z >= B[2] && z <= B[5];
            if (inside && B[6])
              continue;
            if (tn < tb)
              tb = tn;
          }
          let code = GE_LP_SKY, t = .3;
          for (let s = 0; s < 400; s++) {
            const px = x + dx * t, py = oy + dy * t, pz = z + dz * t;
            J.rays++;
            if (t >= tb) {
              code = GE_LP_BOX;
              break;
            }
            if (px < -lim || px > lim || pz < -lim || pz > lim) {
              code = dy < 0 ? GE_LP_SEA : GE_LP_SKY;
              break;
            }
            if (py < sea) {
              code = GE_LP_SEA;
              break;
            }
            if (dy >= 0 && py > hmax) {
              code = GE_LP_SKY;
              break;
            }
            if (hB(px, pz) > py) {
              let ci = Math.floor((px / S + .5) * M), cj = Math.floor((pz / S + .5) * M);
              ci = ci < 0 ? 0 : ci >= M ? M - 1 : ci;
              cj = cj < 0 ? 0 : cj >= M ? M - 1 : cj;
              code = cj * M + ci;
              break;
            }
            if (t > Lr) {
              code = dy < 0 ? GE_LP_SEA : GE_LP_SKY;
              break;
            }
            t += Math.max(.35, t * .1);
          }
          hit[p * D + d] = code;
          if (dy > 0) {
            vw += dy;
            if (code === GE_LP_SKY)
              vs += dy;
          }
        }
        this.vis[p] = vw > 0 ? vs / vw : 1;
      }
    }
    J.ms += performance.now() - t0;
    J.frames++;
    if (J.q < NX * NX)
      return false;
    this.gjob = null;
    this.normals();
    this.relight = true;
    this.ready = this.ready && !!this.tex; /* the light is baked again from the new shape */
    this.stat = { ...this.stat, geo: this.stat.geo + 1, geoMs: Math.round(J.ms), geoFrames: J.frames, geoPartial: this.stat.geoPartial + (J.bx ? 1 : 0), geoLast: J.bx ? 'partial' : 'full', rays: J.rays, geoWall: Math.round(performance.now() - J.t0) };
    return true;
  }
  /* the land grid's normals (from the height map) */
  normals() {
    const M = GE_LP_M, S = this.S, e = S / M, n = this.cN;
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const x = ((i + .5) / M - .5) * S, z = ((j + .5) / M - .5) * S, gx = (this.hAt(x + e, z) - this.hAt(x - e, z)) / (2 * e), gz = (this.hAt(x, z + e) - this.hAt(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz), q = (j * M + i) * 3;
        n[q] = -gx / l;
        n[q + 1] = 1 / l;
        n[q + 2] = -gz / l;
      }
  }
  /* the land's colour: read back from the ground texture baked for distance (its mip level of 128 x 128) when it is there, else from height and slope */
  albedo(P) {
    const G = this.G, M = GE_LP_M, A = this.alb, mac = P && P.probeAlbedo === GE_LP_ALB[1] ? null : G.mac, src = mac && mac.ok ? 'mac' + mac.res + ':' + (G.macN | 0) + ':' + (G.macBoxN | 0) : 'rules';
    if (src === this.albSrc)
      return;
    this.albSrc = src;
    if (mac && mac.ok) {
      const px = this.readMac(mac, M);
      if (px) {
        for (let q = 0; q < M * M; q++)
          for (let c = 0; c < 3; c++) {
            const v = px[q * 4 + c] / 255;
            A[q * 3 + c] = v * v;
          }
        return;
      }
    }
    this.albSrc = 'rules';
    const S = this.S, sea = this.seaY(), hm = Math.max(this.G.peakY || 60, 20);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const q = j * M + i, x = ((i + .5) / M - .5) * S, z = ((j + .5) / M - .5) * S, h = this.hAt(x, z), sl = 1 - this.cN[q * 3 + 1], sand = h - sea < 2.5 ? 1 : 0, rock = Math.min(1, Math.max(0, (sl - .18) * 5)), hi = Math.min(1, Math.max(0, (h / hm - .7) * 3));
        let c = [.075, .1, .04];
        if (sand)
          c = [.3, .27, .2];
        c = c.map((v, k) => v + ([.2, .19, .17][k] - v) * Math.max(rock, hi));
        A[q * 3] = c[0];
        A[q * 3 + 1] = c[1];
        A[q * 3 + 2] = c[2];
      }
  }
  /* the baked ground texture drawn down to M x M (its blurred mip level) into a small target of our own, then read back: reading a mip level of the engine's
     texture straight through a framebuffer crashed SwiftShader, a plain draw and a read of level 0 does not */
  readMac(mac, M) {
    if (!this._rp) {
      this._rp = program(`#version 300 es
      precision highp float; in vec2 vUv; uniform sampler2D uSrc; uniform float uL; out vec4 o; void main(){ o=textureLod(uSrc,vUv,uL); }`);
      const t = this._rt = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, M, M);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      this._rf = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._rf);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    const prevF = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT), st = ['BLEND', 'DEPTH_TEST', 'SCISSOR_TEST', 'CULL_FACE'].map(k => [k, gl.isEnabled(gl[k])]), px = new Uint8Array(M * M * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._rf);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (ok) {
      for (const [k] of st)
        gl.disable(gl[k]);
      gl.viewport(0, 0, M, M);
      gl.useProgram(this._rp.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, mac.tex);
      gl.uniform1i(this._rp.u.uSrc, 0);
      gl.uniform1f(this._rp.u.uL, Math.max(0, Math.log2(mac.res / M)));
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, M, M, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, prevF);
    gl.viewport(vp[0], vp[1], vp[2], vp[3]);
    for (const [k, on] of st)
      if (on)
        gl.enable(gl[k]);
    return ok ? px : null;
  }
  /* ---------- the light: sun shadows on the land grid, the land's light, then each probe's sum over its directions ---------- */
  startLight() {
    const X = this.X0;
    this.ljob = { X: { ...X, L: X.L.slice(), sunC: X.sunC.slice(), ambS: X.ambS.slice(), ambG: X.ambG.slice(), skyT: X.skyT.slice(), skyH: X.skyH.slice() }, ph: 0, q: 0, t0: performance.now(), ms: 0, frames: 0 };
  }
  sky(X, dx, dy, dz) {
    const up = Math.pow(Math.max(dy, 0), 1.333), g = X.sunUp ? Math.pow(Math.max(dx * X.L[0] + dy * X.L[1] + dz * X.L[2], 0), 8) * .05 : 0, o = [0, 0, 0];
    for (let c = 0; c < 3; c++)
      o[c] = (X.skyH[c] + (X.skyT[c] - X.skyH[c]) * up) * 1.1 + .004 + X.sunC[c] * g;
    return o;
  }
  lighting(budget, P) {
    const J = this.ljob, X = J.X, t0 = performance.now(), M = GE_LP_M, S = this.S, L = X.L;
    if (J.ph === 0) {
      this.albedo(P);
      J.hmax = -1e9;
      const H = this.R.terrain.heights;
      for (let q = 0; q < H.length; q++)
        if (H[q] > J.hmax)
          J.hmax = H[q];
      J.ph = 1;
      J.q = 0;
    }
    if (J.ph === 1) { /* the land's shadow from the sun, cell by cell (a march toward the sun, steps growing) */
      for (; J.q < M * M; J.q++) {
        if ((J.q & 63) === 0 && performance.now() - t0 > budget)
          break;
        const q = J.q;
        if (!X.sunUp || L[1] <= 0) {
          this.sh[q] = 0;
          continue;
        }
        const i = q % M, j = (q / M) | 0, x = ((i + .5) / M - .5) * S, z = ((j + .5) / M - .5) * S, y = this.hAt(x, z) + .5;
        let t = S / M * .7, s = 1;
        while (t < S) {
          const px = x + L[0] * t, py = y + L[1] * t, pz = z + L[2] * t;
          if (py > J.hmax || Math.abs(px) > S * .5 || Math.abs(pz) > S * .5)
            break;
          const d = this.hAt(px, pz) - py;
          if (d > 0) {
            s = 0;
            break;
          }
          s = Math.min(s, 1 + d / (t * .05 + .5));
          t += Math.max(S / M * .5, t * .08);
        }
        this.sh[q] = Math.max(0, s);
      }
      if (J.q < M * M) {
        J.ms += performance.now() - t0;
        J.frames++;
        return false;
      }
      /* the light each land cell sends back: its colour x (sun x shadow + sky) */
      const n = this.cN, A = this.alb, Rd = this.rad;
      for (let q = 0; q < M * M; q++) {
        const nx = n[q * 3], ny = n[q * 3 + 1], nz = n[q * 3 + 2], nl = Math.max(nx * L[0] + ny * L[1] + nz * L[2], 0) * this.sh[q], k = ny * .5 + .5;
        for (let c = 0; c < 3; c++)
          Rd[q * 3 + c] = A[q * 3 + c] * (X.sunC[c] * nl + X.ambG[c] + (X.ambS[c] - X.ambG[c]) * k);
      }
      /* the sky, sea and box light per direction */
      const D = this.D, dirs = this.dirs;
      J.sk = new Float32Array(D * 3);
      J.se = new Float32Array(D * 3);
      for (let d = 0; d < D; d++) {
        const dx = dirs[d * 3], dy = dirs[d * 3 + 1], dz = dirs[d * 3 + 2], s = this.sky(X, dx, dy, dz), m = this.sky(X, dx, -dy, dz);
        for (let c = 0; c < 3; c++) {
          J.sk[d * 3 + c] = s[c];
          J.se[d * 3 + c] = m[c] * .1 + X.ambS[c] * .03;
        }
      }
      J.bx = [0, 1, 2].map(c => .22 * (X.ambG[c] + (X.ambS[c] - X.ambG[c]) * .5 + X.sunC[c] * Math.max(L[1], 0) * .35));
      J.ph = 2;
      J.q = 0;
    }
    if (J.ph === 2) { /* each probe: the mean light (a0) and its lean (a1 = 2/D x sum of light x direction): irradiance / pi = a0 + a1 . n */
      const D = this.D, dirs = this.dirs, hit = this.hit, Rd = this.rad, sk = J.sk, se = J.se, bx = J.bx, gb = X.gb, NX = this.NX, out = this.out, W = 4 * NX, NP = this.NP;
      for (; J.q < NP; J.q++) {
        if ((J.q & 31) === 0 && performance.now() - t0 > budget)
          break;
        const p = J.q;
        let r0 = 0, g0 = 0, b0 = 0, rx = 0, gx = 0, bx_ = 0, ry = 0, gy = 0, by = 0, rz = 0, gz = 0, bz = 0;
        for (let d = 0; d < D; d++) {
          const h = hit[p * D + d];
          let r, g, b;
          if (h === GE_LP_SKY) {
            r = sk[d * 3];
            g = sk[d * 3 + 1];
            b = sk[d * 3 + 2];
          }
          else if (h === GE_LP_SEA) {
            r = se[d * 3] * gb;
            g = se[d * 3 + 1] * gb;
            b = se[d * 3 + 2] * gb;
          }
          else if (h === GE_LP_BOX) {
            r = bx[0] * gb;
            g = bx[1] * gb;
            b = bx[2] * gb;
          }
          else {
            r = Rd[h * 3] * gb;
            g = Rd[h * 3 + 1] * gb;
            b = Rd[h * 3 + 2] * gb;
          }
          const dx = dirs[d * 3], dy = dirs[d * 3 + 1], dz = dirs[d * 3 + 2];
          r0 += r;
          g0 += g;
          b0 += b;
          rx += r * dx;
          gx += g * dx;
          bx_ += b * dx;
          ry += r * dy;
          gy += g * dy;
          by += b * dy;
          rz += r * dz;
          gz += g * dz;
          bz += b * dz;
        }
        const i = p % NX, row = (p / NX) | 0, k0 = 1 / D, k1 = 2 / D, o = (c) => (row * W + c * NX + i) * 4, colI = p % (NX * NX);
        let q = o(0);
        out[q] = r0 * k0;
        out[q + 1] = g0 * k0;
        out[q + 2] = b0 * k0;
        out[q + 3] = this.vis[p];
        q = o(1);
        out[q] = rx * k1;
        out[q + 1] = gx * k1;
        out[q + 2] = bx_ * k1;
        out[q + 3] = this.base[colI];
        q = o(2);
        out[q] = ry * k1;
        out[q + 1] = gy * k1;
        out[q + 2] = by * k1;
        out[q + 3] = 0;
        q = o(3);
        out[q] = rz * k1;
        out[q + 1] = gz * k1;
        out[q + 2] = bz * k1;
        out[q + 3] = 0;
      }
      if (J.q < NP) {
        J.ms += performance.now() - t0;
        J.frames++;
        return false;
      }
      this.upload();
      this.lit = X;
      this.ljob = null;
      this.ready = true;
      J.ms += performance.now() - t0;
      J.frames++;
      this.stat = { ...this.stat, light: this.stat.light + 1, lightMs: Math.round(J.ms), lightFrames: J.frames, lightWall: Math.round(performance.now() - J.t0), albedo: this.albSrc };
      return true;
    }
    return false;
  }
  upload() {
    const NX = this.NX, W = 4 * NX, Hh = NX * GE_LP_OFF.length;
    if (!this.tex) {
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, Hh);
      for (const [k, v] of [['TEXTURE_MIN_FILTER', gl.LINEAR], ['TEXTURE_MAG_FILTER', gl.LINEAR], ['TEXTURE_WRAP_S', gl.CLAMP_TO_EDGE], ['TEXTURE_WRAP_T', gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, gl[k], v);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, Hh, gl.RGBA, gl.FLOAT, this.out);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  /* the probes' sky light at a world point for a normal pointing up (CPU copy of the shader's lookup, nearest column; for tests) */
  at(x, y, z) {
    if (!this.ready)
      return null;
    const NX = this.NX, W = 4 * NX, i = Math.max(0, Math.min(NX - 1, Math.floor((x / this.S + .5) * NX))), j = Math.max(0, Math.min(NX - 1, Math.floor((z / this.S + .5) * NX))), b = this.base[j * NX + i];
    let k = 0;
    while (k < GE_LP_OFF.length - 1 && y - b > GE_LP_OFF[k + 1])
      k++;
    const o = c => ((k * NX + j) * W + c * NX + i) * 4, O = this.out, a = o(0), u = o(2);
    return { layer: k, vis: +O[a + 3].toFixed(3), up: [0, 1, 2].map(c => +(O[a + c] + O[u + c]).toFixed(4)), down: [0, 1, 2].map(c => +Math.max(0, O[a + c] - O[u + c]).toFixed(4)) };
  }
  report() {
    const P = geLpP(), NX = this.NX || 0;
    return { mode: this.mode(P), interior: this.indoor(P), ready: this.ready, grid: NX + 'x' + NX + 'x' + GE_LP_OFF.length, probes: this.NP || 0, dirs: this.D || 0, texture: (4 * NX) + 'x' + (NX * GE_LP_OFF.length) + ' RGBA16F (' + Math.round(4 * NX * NX * GE_LP_OFF.length * 8 / 1024) + ' KB)', cpuKB: Math.round(this.memory() / 1024), baking: this.gjob ? 'shape' : this.ljob ? 'light' : '-', ...this.stat };
  }
  line() {
    const P = geLpP(), s = this.stat, NX = this.NX || 0;
    return `light probes: ${this.mode(P)}${this.indoor(P) ? ' + interior hand-off' : ''} · ${NX}x${NX}x${GE_LP_OFF.length} probes, ${this.D || 0} directions · shape baked ${s.geo}x (${s.geoPartial} partial), last ${s.geoMs} ms over ${s.geoFrames} frames · light baked ${s.light}x, last ${s.lightMs} ms over ${s.lightFrames} frames · ${Math.round(4 * NX * NX * GE_LP_OFF.length * 8 / 1024)} KB GPU, ${Math.round(this.memory() / 1024)} KB CPU`;
  }
}
GameEngine.schema['Light probes'] = { ambientMode: { v: 'Ground bounce (v146)', options: GE_LP_MODES, label: 'Ambient light: Flat (sky/ground mix), Ground bounce (v146, today), Light probes (baked sky + one bounce, re-lit when the sun moves)' },
  probeRes: { v: '64', options: ['32', '64', '96', '128'], label: 'Light probes: columns per side (x 4 layers following the ground)' }, probeDirs: { v: '64', options: ['32', '64', '128'], label: 'Light probes: directions per probe' },
  probeAlbedo: { v: GE_LP_ALB[0], options: GE_LP_ALB, label: 'Light probes: colour of the land the light bounces off (the ground texture baked for distance, or a colour from height and slope)' },
  probeObjects: { v: true, label: 'Light probes: placed objects and rocks (their boxes) block the sky' }, probeSunStep: [1, .1, 10, .1, 'Light probes: bake the light again when the sun has moved this far (degrees)'],
  probeBudget: [4, 1, 30, 1, 'Light probes: milliseconds of baking per frame (spread over frames, no hitch)'],
  indoorFade: { v: 'Auto (with light probes)', options: GE_LP_INDOOR, label: 'Interior light: where the sky is mostly hidden, the sky light fades into the interior light (needs the probes\' sky visibility; Auto = with Light probes)' },
  indoorCol: '#ffe0b8', indoorK: [.25, 0, 3, .01, 'Interior light: brightness'], indoorDay: { v: true, label: 'Interior light follows the daylight (dim at night)' },
  indoorLo: [.12, 0, 1, .01, 'Interior light: sky visibility where it is full'], indoorHi: [.45, 0, 1, .01, 'Interior light: sky visibility where the sky light is full again'],
  _note: 'Light probes on a grid that follows the ground hold the light from the sky and one bounce off the land (its baked colour), baked when the sun moves; lit surfaces take their sky light from them. Under overhangs and inside objects the sky light hands over to the interior light.' };
