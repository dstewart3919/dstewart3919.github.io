/* =====================================================================
   Predator Engine · lighting · the baked light map (lighting/pe_lightmap.js): class LightBaker (LightMap). v181.
   Lights that never move (street lamps, lamps placed with LightMgr.add) are drawn ONCE into a light map instead of every frame: a top-down square of ground
   round the camera (256 x 256 texels over setting lightMapSize metres, like the ground bake), each texel holding the lamp light that falls on the ground
   there — the same falloff as the real-time lights, the ground's own slope, and a shadow test against the height field (a short march from the ground to
   the lamp: hills and banks cast shadows). The ground, plants and rocks add it with one filtered read (geLM in lighting/light_glsl.js; it fades out a few
   metres above the ground and at the square's edge). It costs nothing a frame, however many lamps there are.
   Which lights: per light mode 'baked' | 'realtime' | 'both' (lighting/pe_lights.js); setting lightModes forces all the static ones. 'both' lights are in
   the map for the ground and stay real-time for the car, the player and objects.
   Baked again (on the CPU, a few ms) when: the camera has gone a fifth of the square from its centre, the land changes (the 'terrainChanged' event, and a
   cheap height checksum as a safety net), or the lamps change — they switch on one by one at dusk, so while they warm up it rebakes at most 4 times a second.
   The map lives in the light texture shared with the clustered lights (lighting/pe_clusters.js: rows 0..255). Command: lightmap.
   ===================================================================== */
class LightBaker extends PESystem {
  static key = 'lightMap';
  static needs = ['lights', 'clusters', 'terrain', 'events', 'frame'];
  static uses = ['changed', 'commands']; /* asked for when they are there */
  constructor() {
    super('lighting.lightMap', { label: 'Baked light map: lamps that never move drawn once over the ground, with land shadows', file: 'lighting/pe_lightmap.js', groups: ['Light shafts and spot lights'], isOn: P => P.lamps !== false && P.lightModes !== GE_LIGHTMODES[1] });
    this.on = false;
    this.n = 0;
    this.win = null;
    this.H = null;
    this.out = null;
    this.sig = '';
    this.hSig = '';
    this.hDirty = true;
    this.lastT = -1e9;
    this.stat = { bakes: 0, ms: 0, lights: 0, texels: 0, why: '' };
    this.frame = 0;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    Predator.step('lighting.lightMap', 'light map: bake the lamps that never move when they, the land or the camera\'s square change', function (dt, t, P) {
      S.upkeep(P);
    }, 109);
    Predator.uniforms(this.name, 2, () => S.has() ? { uLMW: [S.win.x0, S.win.z0, 1 / S.win.size, 1] } : S.ready() ? { uLMW: [0, 0, 0, 0] } : null);
    Predator.flag(this.name, () => S.has() || S.ready() ? 'LMAP' : '');
    if (typeof GE_EVENTS !== 'undefined' && !GE_EVENTS.includes('terrainChanged'))
      GE_EVENTS.push('terrainChanged');
    if (this.R.events && typeof this.R.events.on === 'function')
      this.R.events.on('terrainChanged', () => {
        S.hDirty = true;
      });
    R.commands.on('lightmap', () => this.report(), 'baked light map: lights in it, bakes, bake time, its square');
    GE.lightmap = () => this.report();
  }
  has() {
    return this.on && this.n > 0 && !!this.win;
  }
  /* v215: lamps are lit somewhere, none in the map's square: the shaders already have the map's code, and read nothing from it (pe_lights.js awake) */
  ready() {
    return this.on && !!this.R.clusters && !!this.R.lights.awake && this.R.lights.awake();
  }
  /* every light that goes into the map this frame */
  sources() {
    const M = this.R.lights, out = [];
    for (const L of M.statics.values())
      for (const l of L)
        out.push(l);
    for (const l of M.kept)
      if (M.bakeOf(l) !== 'realtime')
        out.push(l);
    return out;
  }
  signature(L) {
    let s = 0, i = 0;
    const q = v => Math.round(Math.log2(Math.max(v, 0) + 1) * 8);
    for (const l of L) {
      i++;
      s += (l.p[0] * 1.31 + l.p[1] * 7.7 + l.p[2] * 2.17 + l.r * 3.3 + (q(l.c[0]) * 5 + q(l.c[1]) * 11 + q(l.c[2]) * 17) + (l.type === 'spot' ? (l.d[0] * 3 + l.d[2] * 5 + (l.cone ?? .9) * 7) : 0)) * ((i % 97) + 1);
    }
    return L.length + ':' + s.toFixed(1);
  }
  heightSig() {
    const H = this.R.terrain.heights;
    if (!H)
      return '';
    let s = 0;
    for (let i = 0; i < 64; i++)
      s += H[(i * 1021) % H.length] * (i + 1);
    return this.R.terrain.size + '|' + H.length + '|' + s.toFixed(2);
  }
  upkeep(P) {
    this.on = P.lamps !== false && P.lightModes !== GE_LIGHTMODES[1] && !!this.R.terrain.heightAt && !!this.R.terrain.heights;
    if (!this.on)
      return;
    if (++this.frame % 60 === 0) {
      const h = this.heightSig();
      if (h !== this.hSig) {
        this.hSig = h;
        this.hDirty = true;
      }
    }
    const e = this.R.frame.eye || [0, 0, 0], size = P.lightMapSize ?? 384, W = this.win;
    let why = '';
    if (!W || W.size !== size || Math.hypot(e[0] - W.cx, e[2] - W.cz) > size * .2)
      why = 'camera';
    else if (this.hDirty)
      why = 'land';
    if (!why && this.lmShadow === (P.lightMapShadow !== false) && this.R.changed && this.R.changed.lightsStill(this, P))
      return;
    this.lmShadow = P.lightMapShadow !== false; /* v185: no lamp changed since the lamps were last compared */
    const L = this.sources(), sig = this.signature(L) + '|' + (P.lightMapShadow !== false);
    if (!why && sig !== this.sig)
      why = 'lamps';
    if (!why)
      return;
    const now = performance.now();
    if (why === 'lamps' && now - this.lastT < 250)
      return;
    if (!L.length && why !== 'land') {
      this.sig = sig;
      this.n = 0;
      if (why === 'camera')
        this.win = null;
      return;
    } /* nothing to bake: the map is off (no texture read) */
    this.sig = sig;
    this.lastT = now;
    this.bake(P, L, e, size, why);
  }
  /* heights at the texel centres of the square (cached until it moves or the land changes) */
  heights(W) {
    const H = this.H || (this.H = new Float32Array(256 * 256)), ts = W.size / 256, N = GE_N, S = this.R.terrain.size, HW = this.R.terrain.heights; /* the same bilinear read as G.hAt, inlined */
    for (let j = 0; j < 256; j++) {
      const v = ((W.z0 + (j + .5) * ts) / S + .5) * N - .5, jj = Math.max(0, Math.min(N - 2, Math.floor(v))), fy = Math.min(1, Math.max(0, v - jj));
      for (let i = 0; i < 256; i++) {
        const u = ((W.x0 + (i + .5) * ts) / S + .5) * N - .5, ii = Math.max(0, Math.min(N - 2, Math.floor(u))), fx = Math.min(1, Math.max(0, u - ii)), o = jj * N + ii, a = HW[o], b = HW[o + 1], c = HW[o + N], d = HW[o + N + 1];
        H[j * 256 + i] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
      }
    }
  }
  bake(P, L, e, size, why) {
    const t0 = performance.now(), ts = size / 256, cx = Math.round(e[0] / ts) * ts, cz = Math.round(e[2] / ts) * ts;
    const moved = !this.win || this.win.cx !== cx || this.win.cz !== cz || this.win.size !== size;
    if (moved)
      this.win = { cx, cz, size, x0: cx - size / 2, z0: cz - size / 2 };
    const W = this.win;
    if (moved || this.hDirty || !this.H) {
      this.heights(W);
      this.hDirty = false;
      this.hSig = this.heightSig();
    }
    const H = this.H, O = this.out || (this.out = new Float32Array(256 * 256 * 4)), inv = 1 / ts, sh = P.lightMapShadow !== false;
    for (let i = 0, k = 0; i < 65536; i++, k += 4) {
      O[k] = O[k + 1] = O[k + 2] = 0;
      O[k + 3] = H[i];
    }
    const hgt = (x, z) => {
      const u = (x - W.x0) * inv - .5, v = (z - W.z0) * inv - .5;
      if (u < 0 || v < 0 || u >= 255 || v >= 255)
        return this.R.terrain.heightAt(x, z);
      const i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * 256 + i;
      return (H[o] * (1 - fu) + H[o + 1] * fu) * (1 - fv) + (H[o + 256] * (1 - fu) + H[o + 257] * fu) * fv;
    };
    let nL = 0, tex = 0;
    for (const l of L) {
      const r = l.r, lx = l.p[0], ly = l.p[1], lz = l.p[2];
      const i0 = Math.max(1, Math.floor((lx - r - W.x0) * inv)), i1 = Math.min(254, Math.ceil((lx + r - W.x0) * inv)), j0 = Math.max(1, Math.floor((lz - r - W.z0) * inv)), j1 = Math.min(254, Math.ceil((lz + r - W.z0) * inv));
      if (i0 > i1 || j0 > j1)
        continue;
      nL++;
      const spot = l.type === 'spot' && l.d, dm = spot ? Math.hypot(l.d[0], l.d[1], l.d[2]) || 1 : 1, cone = l.cone ?? .9;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const o = j * 256 + i, gx = W.x0 + (i + .5) * ts, gz = W.z0 + (j + .5) * ts, gy = H[o], dx = lx - gx, dy = ly - gy, dz = lz - gz, dd = dx * dx + dy * dy + dz * dz;
          if (dd > r * r)
            continue;
          const dl = Math.sqrt(dd), Lx = dx / dl, Ly = dy / dl, Lz = dz / dl, hx = (H[o + 1] - H[o - 1]) / (2 * ts), hz = (H[o + 256] - H[o - 256]) / (2 * ts), nm = Math.hypot(hx, 1, hz), nl = (-hx * Lx + Ly - hz * Lz) / nm;
          if (nl <= 0)
            continue;
          let k = 1;
          if (spot) {
            const c = -(Lx * l.d[0] + Ly * l.d[1] + Lz * l.d[2]) / dm, e0 = cone, e1 = cone + (1 - cone) * .35, x = Math.min(1, Math.max(0, (c - e0) / (e1 - e0)));
            k = x * x * (3 - 2 * x);
            if (k <= 0)
              continue;
          }
          const f0 = r * .6, fx = Math.min(1, Math.max(0, (dl - f0) / (r - f0))), fall = 1 - fx * fx * (3 - 2 * fx);
          if (fall <= 0)
            continue;
          let vis = 1;
          if (sh) {
            const sy = gy + .3, ns = Math.min(8, Math.max(2, Math.ceil(dl / (2 * ts))));
            for (let s = 1; s <= ns; s++) {
              const t = s / (ns + 1), px = gx + dx * t, pz = gz + dz * t, py = sy + (ly - sy) * t, cl = py - hgt(px, pz);
              if (cl < .2) {
                const v = Math.max(0, (cl + .6) / .8);
                if (v < vis)
                  vis = v;
                if (vis <= 0)
                  break;
              }
            }
            if (vis <= 0)
              continue;
            vis = vis * vis * (3 - 2 * vis);
          }
          const w = nl * k * fall * vis / (dd + .3), q = o * 4;
          O[q] += l.c[0] * w;
          O[q + 1] += l.c[1] * w;
          O[q + 2] += l.c[2] * w;
          tex++;
        }
    }
    this.n = nL;
    if (this.R.clusters) {
      gl.bindTexture(gl.TEXTURE_2D, this.R.clusters.texture());
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.FLOAT, O, 0);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    else
      this.n = 0;
    const ms = performance.now() - t0, S = this.stat;
    S.bakes++;
    S.ms = +ms.toFixed(2);
    (S.by || (S.by = {}))[why] = (S.by[why] || 0) + 1;
    S.lights = nL;
    S.texels = tex;
    S.why = why;
  }
  report() {
    const W = this.win;
    return { on: this.on, inMap: this.has() ? this.n : 0, square: W ? { centre: [+W.cx.toFixed(1), +W.cz.toFixed(1)], size: W.size, texel: +(W.size / 256).toFixed(2) } : null, ...this.stat };
  }
  line() {
    const S = this.stat;
    return this.on ? `light map: ${this.has() ? this.n : 0} lamps baked over ${this.win ? this.win.size : 0} m (256²) · ${S.bakes} bakes, last ${S.ms} ms (${S.why || '-'}, ${S.texels} texels lit)` : 'light map: off (setting lightModes)';
  }
}
