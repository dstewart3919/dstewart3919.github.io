/* =====================================================================
   Predator Engine · lighting · horizon-map shadows for the far land (lighting/ge_horizon.js): class HorizonShadowSystem (Horizon).
   What it does: once per world it walks the height map from every texel in 8 directions and keeps, for each, how high the land rises against the sky
   in that direction (the horizon's elevation angle). The angles go in one small texture (512 x 256 RGBA8: directions 0-3 in the left half, 4-7 in the right).
   Lit shaders (geShadow in core/core_shaders.js) then shade a point by asking: is the sun lower than the horizon in the sun's direction? Between two of the
   8 directions the angle is interpolated, and the edge is soft (setting). Only the land casts these shadows (no trees or objects), so they are used far away:
   Off                  as before: nothing beyond the last shadow cascade (default: today's look)
   Beyond cascades      the cascades as before, and the horizon map beyond the last one (far mountains shade the far valleys at sunset)
   Replace far cascade  the farthest cascade is not drawn (one shadow pass fewer) and the horizon map takes over from where it began
   Rebaked when the land changes: on the 'terrainChanged' event (only the texels whose rays cross the changed box), or when a full checksum of the height
   map changes (a new world, or an edit made without the event), once the edit has settled. The bake is spread over frames (a few ms each). Command horizon; GE.horizon(); a line in the Report.
   ===================================================================== */
const GE_HZ_MODES = ['Off', 'Beyond cascades', 'Replace far cascade'];
function geHzP() {
  return typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || {};
}
class HorizonShadowSystem extends PESystem {
  static key = 'horizon';
  static needs = ['terrain', 'events'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('lighting.horizon', { label: 'Horizon-map shadows: far land shading from a baked horizon map', file: 'lighting/ge_horizon.js', groups: ['Horizon shadows'] });
    this.tex = null;
    this.data = null;
    this.sig = '';
    this.sum = null;
    this.pend = null;
    this.settle = 0;
    this.job = null;
    this.stat = { bakes: 0, ms: 0, texels: 0, partial: 0 };
    this.frame = 0;
  }
  isOn(P) {
    return P.hzShadow && P.hzShadow !== 'Off';
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    Predator.step('lighting.horizon', 'horizon map: bake when the land changes', function (dt, t, P) {
      S.upkeep(P, dt);
    }, 905);
    Predator.flag('lighting.horizon', (U, X) => S.active(X && X.P || geHzP(), X) ? 'HZSH' : '');
    Predator.uniforms('lighting.horizon', 2, X => S.uniforms(X));
    if (typeof GE_EVENTS !== 'undefined' && !GE_EVENTS.includes('terrainChanged'))
      GE_EVENTS.push('terrainChanged'); /* the destructible-terrain contract; known, so no warning */
    if (this.R.events && typeof this.R.events.on === 'function')
      this.R.events.on('terrainChanged', e => {
        const d = e && e.data || e || {};
        S.dirty(d.x0, d.z0, d.x1, d.z1);
      });
    R.commands.on('horizon', () => this.report(), 'horizon-map shadows: mode, bakes, bake time');
    GE.horizon = () => this.report();
  }
  mode(P) {
    const m = P && P.hzShadow;
    return GE_HZ_MODES.indexOf(m) > 0 ? m : 'Off';
  }
  /* how many sun cascades are really drawn (the far one is left out in Replace mode, when there are two or more) */
  drawn(P, NC) {
    return this.mode(P) === 'Replace far cascade' && NC >= 2 ? NC - 1 : NC;
  }
  active(P, X) {
    if (!P || this.mode(P) === 'Off' || !this.tex)
      return false;
    const NC = X && X.NC != null ? X.NC : Math.round(P.cascades || 0);
    return NC > 0;
  }
  uniforms(X) {
    const P = X.P;
    if (!this.active(P, X))
      return null;
    const soft = (P.hzSoft ?? 1.5) * Math.PI / 180;
    return { uHzT: { tex: this.tex }, uHzP: [this.R.terrain.size, soft, P.hzFade ?? .2, P.hzStrength ?? 1] };
  }
  /* a full checksum of the heights (every 30 frames; ~0.1 ms) */
  checksum(H) {
    let s = 0, s2 = 0;
    for (let i = 0; i < H.length; i += 1) {
      s += H[i];
      s2 += H[i] * ((i & 255) + 1);
    }
    return s.toFixed(3) + ':' + s2.toFixed(2);
  }
  upkeep(P, dt) {
    const H = this.R.terrain.heights;
    if (!H || this.mode(P) === 'Off' && !this.tex && !this.job)
      return;
    const now = performance.now(), fr = this.lastT ? Math.min(now - this.lastT, 400) : 16;
    this.lastT = now;
    const budget = Math.max(P.hzBudget ?? 6, fr * .25); /* at least a quarter of a slow frame (wall clock), so a slow device still finishes in a few dozen frames */
    if (this.job) {
      this.bake(null, budget);
      return;
    } /* a bake in progress: a few milliseconds of it each frame */
    if (!this.tex) {
      this.sum = this.checksum(H);
      this.sig = this.R.terrain.size + '|' + H.length;
      this.bake(null, budget);
      return;
    }
    if (++this.frame % 30 === 0) {
      const s = this.checksum(H), sg = this.R.terrain.size + '|' + H.length;
      if (sg !== this.sig || s !== this.sum && !this.pend) {
        this.sum = s;
        this.sig = sg;
        this.pend = 'all';
        this.settle = performance.now() + 500;
      }
    }
    if (this.pend && performance.now() >= this.settle) {
      const b = this.pend;
      this.pend = null;
      this.sum = this.checksum(H);
      this.bake(b === 'all' ? null : b, budget);
    }
  }
  /* the land changed inside a world box: queue a partial bake (boxes merge until it runs) */
  dirty(x0, z0, x1, z1) {
    if (![x0, z0, x1, z1].every(Number.isFinite)) {
      this.pend = 'all';
      this.settle = performance.now() + 250;
      return;
    }
    const b = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    if (this.pend === 'all')
      ;
    else if (this.pend)
      this.pend = [Math.min(this.pend[0], b[0]), Math.min(this.pend[1], b[1]), Math.max(this.pend[2], b[2]), Math.max(this.pend[3], b[3])];
    else
      this.pend = b;
    this.settle = performance.now() + 250;
  } /* wall-clock wait (the step's dt can be 0 while the world is paused) */
  /* bake: for each texel and direction, the steepest rise of the land along the ray (texel steps 1..8, then growing by 12% to 1.5 map widths;
     a ray stops once even the map's highest point could no longer rise above what it found).
     Stored as sqrt(angle / 90 degrees) so low suns (sunset) get the finest steps. box = null bakes everything; a world box re-marches only the rays that cross it.
     Spread over frames: each call works for at most budget ms (setting hzBudget) a row at a time; the texture is uploaded once the bake is finished. */
  bake(box, budget = 1e9) {
    const H = this.R.terrain.heights, N = GE_N, S = this.R.terrain.size, ts = S / N, t0 = performance.now();
    if (!H)
      return true;
    if (!this.data)
      this.data = new Uint8Array(N * 2 * N * 4);
    let J = this.job;
    if (!J) {
      let hmax = -1e9;
      for (let q = 0; q < H.length; q++)
        if (H[q] > hmax)
          hmax = H[q];
      const steps = [];
      for (let t = 1; t <= 8; t++)
        steps.push(t);
      for (let t = 8 * 1.12; t < N * 1.5; t *= 1.12)
        steps.push(t);
      let bx = null;
      if (box) {
        const m = 2;
        bx = [(box[0] / S + .5) * N - .5 - m, (box[1] / S + .5) * N - .5 - m, (box[2] / S + .5) * N - .5 + m, (box[3] / S + .5) * N - .5 + m];
      }
      J = this.job = { bx, hmax, steps, row: 0, cnt: 0, rj0: N, rj1: -1, ms: 0, frames: 0 };
    }
    const D = this.data, steps = J.steps, bx = J.bx, hmax = J.hmax, Lr = N * 1.5;
    const hAt = (u, v) => {
      const i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    for (; J.row < GE_HZ_DIRS * N; J.row++) {
      if (performance.now() - t0 > budget)
        break;
      const k = Math.floor(J.row / N), j = J.row % N, a = k * 2 * Math.PI / GE_HZ_DIRS, du = Math.cos(a), dv = Math.sin(a), half = k >> 2, ch = k & 3;
      for (let i = 0; i < N; i++) {
        if (bx) { /* does the ray from (i,j) along (du,dv), length Lr, cross the box? (slab test) */
          let t0b = 0, t1b = Lr;
          if (Math.abs(du) < 1e-6) {
            if (i < bx[0] || i > bx[2])
              continue;
          }
          else {
            let p = (bx[0] - i) / du, q = (bx[2] - i) / du;
            if (p > q) {
              const s = p;
              p = q;
              q = s;
            }
            t0b = Math.max(t0b, p);
            t1b = Math.min(t1b, q);
          }
          if (Math.abs(dv) < 1e-6) {
            if (j < bx[1] || j > bx[3])
              continue;
          }
          else {
            let p = (bx[1] - j) / dv, q = (bx[3] - j) / dv;
            if (p > q) {
              const s = p;
              p = q;
              q = s;
            }
            t0b = Math.max(t0b, p);
            t1b = Math.min(t1b, q);
          }
          if (t0b > t1b)
            continue;
          if (j < J.rj0)
            J.rj0 = j;
          if (j > J.rj1)
            J.rj1 = j;
        }
        const h0 = H[j * N + i], up = hmax - h0;
        let best = 0;
        for (let s = 0; s < steps.length; s++) {
          const t = steps[s] * ts;
          if (up <= best * t)
            break; /* even the highest point of the map this far away would not rise above the horizon found */
          const u = i + du * steps[s], v = j + dv * steps[s];
          if (u < 0 || v < 0 || u > N - 1.001 || v > N - 1.001)
            break;
          const tn = (hAt(u, v) - h0) / t;
          if (tn > best)
            best = tn;
        }
        const ang = Math.atan(best) / (Math.PI / 2);
        D[(j * N * 2 + half * N + i) * 4 + ch] = Math.round(Math.sqrt(ang) * 255);
        J.cnt++;
      }
    }
    J.ms += performance.now() - t0;
    J.frames++;
    if (J.row < GE_HZ_DIRS * N)
      return false;
    if (!this.tex) {
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N * 2, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [['TEXTURE_MIN_FILTER', gl.LINEAR], ['TEXTURE_MAG_FILTER', gl.LINEAR], ['TEXTURE_WRAP_S', gl.CLAMP_TO_EDGE], ['TEXTURE_WRAP_T', gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, gl[k], v);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!bx)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N * 2, N, gl.RGBA, gl.UNSIGNED_BYTE, D);
    else if (J.rj1 >= 0) { /* only the rows that changed (both halves) */
      const rows = D.subarray(J.rj0 * N * 2 * 4, (J.rj1 + 1) * N * 2 * 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, J.rj0, N * 2, J.rj1 - J.rj0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, rows);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.job = null;
    this.stat = { bakes: this.stat.bakes + 1, ms: Math.round(J.ms * 10) / 10, frames: J.frames, texels: J.cnt, partial: bx ? this.stat.partial + 1 : this.stat.partial, last: bx ? 'partial' : 'full' };
    return true;
  }
  /* the horizon angle (degrees) the bake found at a world point, toward the sun's azimuth (for tests): CPU copy of the shader's lookup */
  angleAt(x, z, az) {
    const N = GE_N, S = this.R.terrain.size, D = this.data;
    if (!D)
      return null;
    const i = Math.max(0, Math.min(N - 1, Math.round((x / S + .5) * N - .5))), j = Math.max(0, Math.min(N - 1, Math.round((z / S + .5) * N - .5)));
    const f = ((az / (2 * Math.PI)) % 1 + 1) % 1 * GE_HZ_DIRS, k0 = Math.floor(f) % GE_HZ_DIRS, k1 = (k0 + 1) % GE_HZ_DIRS, w = f - Math.floor(f), g = k => {
      const v = D[(j * N * 2 + (k >> 2) * N + i) * 4 + (k & 3)] / 255;
      return v * v * 90;
    };
    return g(k0) * (1 - w) + g(k1) * w;
  }
  report() {
    const P = geHzP();
    return { mode: this.mode(P), dirs: GE_HZ_DIRS, size: GE_N * 2 + 'x' + GE_N + ' RGBA8', ...this.stat, soft: P.hzSoft, fade: P.hzFade, strength: P.hzStrength };
  }
  line() {
    const P = geHzP(), s = this.stat;
    return `horizon shadows: ${this.mode(P)} · ${GE_HZ_DIRS} directions in ${GE_N * 2}x${GE_N} RGBA8 · ${s.bakes} bakes (${s.partial} partial), last ${s.last || '-'}: ${s.ms} ms of work over ${s.frames || 0} frames`;
  }
}
GameEngine.schema['Horizon shadows'] = { hzShadow: { v: 'Off', options: GE_HZ_MODES, label: 'Far land shadows from a baked horizon map (Replace far cascade: one shadow pass fewer)' },
  hzSoft: [1.5, .1, 6, .1, 'Horizon shadow: soft edge (degrees)'], hzFade: [.2, 0, .6, .01, 'Horizon shadow: blend-in over the last cascade (fraction of its depth)'], hzStrength: [1, 0, 1, .05, 'Horizon shadow: strength'], hzBudget: [6, 1, 50, 1, 'Horizon map bake: milliseconds of work per frame (spread over frames, no hitch)'],
  _note: 'For each texel of the height map, how high the land rises toward the sky in 8 directions, baked once per world (and again where the land changes). The sun is hidden when it is lower than that horizon. Only the land casts these shadows.' };
