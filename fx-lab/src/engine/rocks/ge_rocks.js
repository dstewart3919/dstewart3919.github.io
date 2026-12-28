/* =====================================================================
   Predator Engine · rocks · rocks on the land (rocks/ge_rocks.js): class RockSystem (Rocks). v179, flags and smashing v180.
   The rock-smasher generator (rocks/rock_core.js, RockGen) as a system of its own beside the plants: part of terrain generation, run when the world is built
   (or changed), never mixed into the plant code.
   What it does each build:
   variants   a few rocks of each type in the mix are generated (RockGen.generateRock: the example's shape numbers for that type, its own seed, detail from the setting)
   placement  candidate spots on a jittered grid over the island, each type by its own rules from height and slope: boulders and gneiss on slopes, slabs and
        shale on gentle high ground, spires and hoodoos rarely on high flat ground, pebbles and smooth rocks by the shore, mountain slabs and cliff faces on
        steep ground; never in the sea or on a building pad; a random turn, size and how deep it sits (Placement Fixed keeps them where they are, Random
        draws again, as the plants)
   flags      every rock carries the shared object flags (core/pe_objects.js, ObjFlags): static or dynamic, collidable or not, casts a shadow or not; the
        Objects settings can force them. Static rocks are merged into one mesh per shadow flag (casters, non-casters), each drawn in a single call, and
        while they are merged each triangle that lies wholly below the ground by more than the buffer is cut out. Dynamic rocks are drawn one by one,
        uncut, from one shared mesh per shape with their own matrix, so they can move. The shadow passes draw only the casters.
   collision  collidable rocks are filed in the spatial index, layer 'rock' (one box each); the player and shots are pushed out of an ellipsoid round each rock.
   Smashing (command smash, setting Rocks: smashing): the rock nearest the camera turns dynamic and breaks. Its mesh is cut into Voronoi cells round a hit point on
   the side facing the camera (RockGen.pickSites, fracture, which splits cells into their separate parts), each piece becomes a rigid body (measure, makeBody)
   thrown out from the hit (applyImpulse) and falls and comes to rest (stepBodies, against the ground under each piece). The fresh broken faces are lighter.
   The static mesh is rebuilt without the smashed rock. Pieces stay until the world changes, oldest first past the piece limit.
   Shading: the example's stone colours per type, strata and a bump from noise, the engine's sun, shadows, spot light, sky light, fog and cel look; the deferred
   layers too. Pieces collide with each other and the player (v181, rocks/piece_contacts.js); near the ground the stone fades into the ground's colour (rocks/ground_contact.js).
   Not yet: the example's parallax materials and cracks. The WebGPU engine draws the static rocks from the same
   merged arrays (meshFor), in one draw; dynamic rocks and pieces are WebGL only so far.
   ===================================================================== */
const GE_ROCK_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP, uM; uniform vec4 uTint; ${GE_BEND} out vec3 vP,vN; out vec4 vC;
  void main(){ vP=(uM*vec4(aP,1.)).xyz; vN=mat3(uM)*aN; vC=vec4(aC.rgb*uTint.rgb,aC.a+uTint.a-1.); gl_Position=uVP*vec4(geBend(vP),1.); }`;
const GE_ROCK_I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
class RockSystem extends PESystem {
  static key = 'rocks';
  static needs = ['terrain', 'spatial', 'worldRules', 'frame', 'water'];
  static uses = ['planet', 'hidden', 'matMgr', 'emissiveMat', 'groundContact', 'drawSort', 'meshlets', 'commands']; /* asked for when they are there */
  static persist = ['reseed'];
  static programs = ['rock', 'rockD']; /* reload: the Random seed is kept; the two shader programs are compiled again */
  constructor() {
    super('terrain.rocks', { label: 'Rocks from rock-smasher, part of terrain generation', file: 'rocks/ge_rocks.js', groups: ['Rocks'] });
    this.st = null;
    this.sig = '';
    this.baseSig = '';
    this.list = [];
    this.stat = {};
    this.smashed = new Set();
    this.pieces = [];
    this.vm = null;
    this.colN = 0;
    this.ids = new Int32Array(64);
    this.smashN = 0;
  }
  isOn(P) {
    return P.rocks !== false;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, {}, { rocksDraw: 'draw' });
    R.commands.on('rocks', () => this.report(), 'rocks: how many, which kinds, how much was cut below the ground');
    GE.rocks = () => this.report();
    R.commands.on('smash', () => this.smash(), 'smash: break the rock nearest the camera into pieces that fall and come to rest (setting Rocks: smashing)');
    GE.smash = () => this.smash();
    ObjFlags.kind('rocks', { label: 'Rocks', defaults: { static: true, collide: true, castShadow: true }, list: () => this.list.concat(this.pieces) });
    Predator.step('terrain.rocks', 'rock pieces fall and come to rest; the object-flag settings are read', (dt, t, P) => {
      this.P = P;
      ObjFlags.P = P;
      if (this.pieces.length)
        this.stepPieces(dt, P);
    });
  }
  /* the world's fingerprint: rebuild when the land or the rock settings change */
  signature(P) {
    const H = this.R.terrain.heights;
    if (!H)
      return '';
    let s = 0;
    for (let i = 0; i < 64; i++)
      s += H[(i * 1021) % H.length] * (i + 1);
    return [this.R.terrain.size, H.length, s.toFixed(2), P.rockMix, P.rockAmount, P.rockDetail, P.rockPlacement, P.rockSeed, P.rockCut, P.rockBuffer, P.rockSink, (this.R.terrain.pads || []).length, P.rockRoads !== false && P.onRoads !== false ? (this.R.terrain.roads || []).map(r => [r.n, r.w, r.pts[0], r.pts[r.n * 3 - 3]].map(v => Math.round(v * 10))).join() : ''].join('|');
  }
  /* a mesh: positions, normals, colours (rgb + kind) and an optional index */
  mesh(pos, nor, col, idx, open) {
    let blocks = null;
    if (idx && idx.length > 6000) { /* the merged rocks: in blocks, so a view draws only its own (renderer/chunks_shared.js) */
      idx = Uint32Array.from(idx);
      blocks = geChunks(pos, idx, Math.max(12, this.R.terrain.size / 16));
    }
    const vao = gl.createVertexArray(), bufs = [];
    gl.bindVertexArray(vao);
    const add = (d, loc, n) => {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
    };
    add(pos instanceof Float32Array ? pos : new Float32Array(pos), 0, 3);
    add(nor instanceof Float32Array ? nor : new Float32Array(nor), 1, 3);
    add(col instanceof Float32Array ? col : new Float32Array(col), 2, 4);
    if (idx) {
      const ib = gl.createBuffer();
      bufs.push(ib);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx instanceof Uint32Array ? idx : new Uint32Array(idx), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(quadVAO);
    if (blocks && this.R.meshlets) /* what is cut off lies in the ground or in another rock; only rocks a cave cuts are open to view */
      blocks.ml = this.R.meshlets.make({ name: 'rocks', pos, idx, ib: bufs[3], ranges: blocks.map(b => [b.at, b.n, 0]), sealed: true, open });
    return { vao, bufs, n: idx ? idx.length : pos.length / 3, indexed: !!idx, blocks };
  }
  free(m) {
    if (!m)
      return;
    if (m.blocks && m.blocks.ml && this.R.meshlets)
      this.R.meshlets.free(m.blocks.ml);
    gl.deleteVertexArray(m.vao);
    for (const b of m.bufs)
      gl.deleteBuffer(b);
  }
  /* dispose (reload): every mesh it made: the merged static rocks, the shapes of dynamic rocks, the pieces (the default dispose then takes out its steps, commands and programs) */
  disposeGL() {
    if (this.st) {
      this.free(this.st.cast);
      this.free(this.st.noCast);
    }
    if (this.vm)
      for (const k in this.vm)
        for (const m of this.vm[k])
          this.free(m);
    for (const p of this.pieces)
      this.free(p.mesh);
    this.st = null;
    this.vm = null;
    this.pieces = [];
  }
  /* static rocks merged into one mesh, the triangles wholly under the ground cut out */
  merge(recs, P, cnt) {
    const pos = [], nor = [], col = [], idx = [], open = [], buf = P.rockBuffer ?? .05, cut = P.rockCut !== false;
    for (const r of recs) {
      const g = this.variants[r.kind][r.v], s = r.size, c = Math.cos(r.yaw), sn = Math.sin(r.yaw), base = pos.length / 3, cc = r.col;
      for (let v = 0; v < g.position.length; v += 3) {
        const lx = g.position[v] * s, ly = g.position[v + 1] * s, lz = g.position[v + 2] * s, nx = g.normal[v], ny = g.normal[v + 1], nz = g.normal[v + 2];
        pos.push(r.x + c * lx + sn * lz, r.ty + ly, r.z - sn * lx + c * lz);
        nor.push(c * nx + sn * nz, ny, -sn * nx + c * nz);
        col.push(cc[0], cc[1], cc[2], r.ki + (r.glow || 0));
      }
      const under = v => {
        const q = (base + v) * 3;
        return pos[q + 1] < this.R.terrain.heightAt(pos[q], pos[q + 2]) - buf;
      };
      for (let t = 0; t < g.index.length; t += 3) {
        const a = g.index[t], b = g.index[t + 1], d = g.index[t + 2];
        cnt.in++;
        if (cut && under(a) && under(b) && under(d))
          continue;
        if (typeof geRockClip === 'function' && geRockClip(r, pos, base + a, base + b, base + d))
          continue;
        idx.push(base + a, base + b, base + d);
        cnt.out++;
      }
      if (r._cv)
        open.push([base, pos.length / 3]);
    }
    if (!idx.length)
      return null;
    const m = this.mesh(pos, nor, col, idx, open);
    m.arr = { pos, nor, col, idx };
    return m;
  }
  build(P) {
    const Hh = this.R.terrain.size * .5, N = GE_N, H = this.R.terrain.heights;
    let hmax = 1;
    for (let i = 0; i < H.length; i++)
      if (H[i] > hmax)
        hmax = H[i];
    const mix = GE_ROCK_MIX[P.rockMix] || GE_ROCK_MIX['Natural mix'], kinds = [...new Set(mix)], det = Math.round(P.rockDetail ?? 10), so = P.rockPlacement === 'Random' ? (this.reseed || 0) * 7919 : 0, seed = (P.rockSeed ?? 1) * 131 + so;
    const t0 = performance.now(), variants = {}, vsig = [seed, det, P.rockMix].join('|');
    if (this.vsig === vsig && this.variants)
      Object.assign(variants, this.variants); /* a rebuild after a smash keeps the shapes */
    else
      for (const k of kinds) {
        const T = RockGen.TYPES.find(t => t.id === k);
        if (!T)
          continue;
        variants[k] = [];
        for (let v = 0; v < 2; v++) {
          const g = RockGen.generateRock({ ...T.shape, form: T.form, size: 1, seed: seed + v * 977 + k.length * 31, detail: k === 'pebble' || k === 'smooth' ? Math.max(4, Math.round(det * .5)) : det, curve: 1, gemcut: 'brilliant' });
          let hr = 0;
          for (let q = 0; q < g.position.length; q += 3)
            hr = Math.max(hr, Math.hypot(g.position[q], g.position[q + 2]));
          g.hr = hr;
          variants[k].push(g);
        }
      }
    if (this.vsig !== vsig && this.vm) {
      for (const k in this.vm)
        for (const m of this.vm[k])
          this.free(m);
      this.vm = null;
    }
    this.variants = variants;
    this.vsig = vsig;
    const tGen = performance.now() - t0, slopeAt = (x, z) => {
      const e = this.R.terrain.size / N, a = this.R.terrain.heightAt(x + e, z) - this.R.terrain.heightAt(x - e, z), b = this.R.terrain.heightAt(x, z + e) - this.R.terrain.heightAt(x, z - e);
      return 1 - 1 / Math.sqrt(1 + (a * a + b * b) / (4 * e * e));
    };
    const clr = this.R.terrain.terrainClear || [], pads = this.R.terrain.pads || [], onPad = (x, z) => pads.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || 8) + 2), KI = Object.keys(GE_ROCK_COL);
    /* v219 (rockRoads): the roads' centre points in 16 m cells, so a rock that would lie on one is left out. A rock well below the road (under a bridge) stays */
    const RB = new Map(), rk = (a, b) => (a + 512) * 4096 + b + 512;
    let rwMax = 0;
    if (P.rockRoads !== false && P.onRoads !== false)
      for (const q of this.R.terrain.roads || [])
        for (let n = 0, p = q.pts; p && n < q.n; n++) {
          const c = rk(Math.floor(p[n * 3] / 16), Math.floor(p[n * 3 + 1] / 16));
          if (!RB.has(c))
            RB.set(c, []);
          RB.get(c).push([p[n * 3], p[n * 3 + 1], p[n * 3 + 2], q.w / 2]);
          rwMax = Math.max(rwMax, q.w / 2);
        }
    let offRoad = 0;
    const onRoad = (x, z, rad, top) => {
      const m = rad + .5, c = Math.ceil((m + rwMax) / 16), a = Math.floor(x / 16), b = Math.floor(z / 16);
      for (let i = -c; i <= c && RB.size; i++)
        for (let j = -c; j <= c; j++)
          for (const q of RB.get(rk(a + i, b + j)) || [])
            if (Math.hypot(q[0] - x, q[1] - z) < q[3] + m && top > q[2] - 1)
              return true;
      return false;
    };
    /* candidates on a jittered grid, each kind by its rules; the spacing sets how many */
    const amt = P.rockAmount ?? 1, step = Math.max(4, this.R.terrain.size / (42 * Math.sqrt(Math.max(amt, .05)))), list = [], rnd = (i, j, k) => gpHash3(i + seed, j - seed, k);
    for (let gx = -Hh; gx < Hh; gx += step)
      for (let gz = -Hh; gz < Hh; gz += step) {
        const i = Math.round(gx / step), j = Math.round(gz / step), x = gx + (rnd(i, j, 1) - .5) * step, z = gz + (rnd(i, j, 2) - .5) * step;
        const y = this.R.terrain.heightAt(x, z);
        if (y < .15 || Math.abs(x) > Hh * .97 || Math.abs(z) > Hh * .97)
          continue;
        const hf = y / hmax, sl = this.R.worldRules.rockSlope ? this.R.worldRules.rockSlope(x, z, slopeAt(x, z)) : slopeAt(x, z);
        const ok = kinds.filter(k => {
          const r = GE_ROCK_RULE[k];
          return r && hf >= r.h[0] && hf <= r.h[1] && sl >= r.s[0] && sl <= r.s[1];
        });
        if (!ok.length)
          continue;
        let tw = 0;
        const ws = ok.map(k => tw += GE_ROCK_RULE[k].w * mix.filter(m => m === k).length);
        const pick = rnd(i, j, 3) * tw, k = ok[ws.findIndex(w => w >= pick)];
        const r = GE_ROCK_RULE[k];
        if (rnd(i, j, 4) > Math.min(1, .55 * r.w + .1))
          continue;
        if (onPad(x, z))
          continue;
        if (clr.length && clr.some(c => Math.hypot(c.x - x, c.z - z) < c.r))
          continue; /* blasted out (terrain/destruct.js) */
        const T = RockGen.TYPES.find(t => t.id === k), size = T.size * (r.sz[0] + (r.sz[1] - r.sz[0]) * rnd(i, j, 5));
        const rec = { kind: k, x, z, y, yaw: rnd(i, j, 6) * 6.2832, size, sink: (P.rockSink ?? .25) * (.6 + .8 * rnd(i, j, 7)), v: rnd(i, j, 8) < .5 ? 0 : 1, static: true, collide: true, castShadow: true };
        const g = variants[k][rec.v], s = size, cc = (this.R.matMgr ? this.R.matMgr.rgb('rock.' + k, GE_ROCK_COL[k]) : GE_ROCK_COL[k]) || [.3, .3, .3], tint = .85 + .3 * gpHash3(x * 3, z * 3, 9), c = Math.cos(rec.yaw), sn = Math.sin(rec.yaw);
        rec.ty = y - g.minY * s - rec.sink * g.height * s;
        rec.col = [cc[0] * tint, cc[1] * tint, cc[2] * tint];
        rec.ki = KI.indexOf(k);
        rec.glow = this.R.emissiveMat ? this.R.emissiveMat.rockGlow(rec, P) : 0;
        rec.cy = rec.ty + (g.minY + g.height * .5) * s;
        rec.hr = Math.max(.05, g.hr * s * .8);
        rec.vr = Math.max(.05, g.height * s * .5); /* the collision ellipsoid */
        rec.M = new Float32Array([c * s, 0, -sn * s, 0, 0, s, 0, 0, sn * s, 0, c * s, 0, x, rec.ty, z, 1]);
        if (RB.size && onRoad(x, z, g.hr * s, rec.ty + (g.minY + g.height) * s)) {
          offRoad++;
          continue;
        }
        rec.key = x.toFixed(2) + ',' + z.toFixed(2);
        if (this.smashed.has(rec.key))
          rec.smashed = true;
        list.push(ObjFlags.apply('rocks', rec, P));
      }
    /* the passes: static casters merged, static non-casters merged, dynamic drawn one by one */
    const sp = ObjFlags.split(list), cnt = { in: 0, out: 0 };
    if (this.st) {
      this.free(this.st.cast);
      this.free(this.st.noCast);
    }
    this.list = list;
    this.st = { cast: this.merge(sp.stat, P, cnt), noCast: this.merge(sp.statNoShadow, P, cnt), dyn: sp.dyn };
    {
      const ms = [this.st.cast, this.st.noCast].filter(Boolean), nv = ms.reduce((a, m) => a + m.arr.pos.length / 3, 0), ni = ms.reduce((a, m) => a + m.arr.idx.length, 0), A = { pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), col: new Float32Array(nv * 4), idx: new Uint32Array(ni), ver: (this.gpuMesh ? this.gpuMesh.ver : 0) + 1 };
      let v0 = 0, i0 = 0;
      for (const m of ms) {
        A.pos.set(m.arr.pos, v0 * 3);
        A.nor.set(m.arr.nor, v0 * 3);
        A.col.set(m.arr.col, v0 * 4);
        for (let i = 0; i < m.arr.idx.length; i++)
          A.idx[i0 + i] = m.arr.idx[i] + v0;
        v0 += m.arr.pos.length / 3;
        i0 += m.arr.idx.length;
        m.arr = null;
      }
      this.gpuMesh = A;
    } /* every static rock as plain arrays for the WebGPU engine (it uploads them once per build) */
    if (sp.dyn.length && !this.vm) {
      this.vm = {};
      for (const k in variants)
        this.vm[k] = variants[k].map(g => {
          const col = new Float32Array(g.position.length / 3 * 4).fill(1);
          return this.mesh(g.position, g.normal, col, g.index);
        });
    }
    /* collision: collidable rocks in the spatial index */
    const C = list.filter(r => r.collide && !r.smashed), B = new Float32Array(Math.max(1, C.length) * 6);
    C.forEach((r, i) => B.set([r.x - r.hr, r.cy - r.vr, r.z - r.hr, r.x + r.hr, r.cy + r.vr, r.z + r.hr], i * 6));
    this.R.spatial.set('rock', B, C.length, C);
    this.colN = C.length;
    if (this.ids.length < C.length + 2)
      this.ids = new Int32Array(C.length + 2);
    const live = list.filter(r => !r.smashed), byKind = {};
    for (const r of live)
      byKind[r.kind] = (byKind[r.kind] || 0) + 1;
    this.stat = { placed: live.length, offRoad, static: live.filter(r => r.static).length, dynamic: live.filter(r => !r.static).length, collidable: C.length, shadow: live.filter(r => r.castShadow).length, smashed: list.length - live.length, byKind, variants: Object.values(variants).reduce((a, v) => a + v.length, 0),
      tris: cnt.out, cut: cnt.in - cnt.out, cutPct: cnt.in ? Math.round(100 * (cnt.in - cnt.out) / cnt.in) : 0, genMs: Math.round(tGen), buildMs: Math.round(performance.now() - t0) };
  }
  /* push a sphere out of the collidable rocks: returns how deep it went in (0: clear) and the way out in N */
  collideSphere(x, y, z, rad, N) {
    let best = typeof GE_PIECE_HIT !== 'undefined' ? GE_PIECE_HIT.sphere(this, x, y, z, rad, N) : 0; /* v181: the smashed pieces first (rocks/piece_contacts.js) */
    if (!this.colN)
      return best;
    const L = this.R.spatial.layer('rock'), k = this.R.spatial.box('rock', [x - rad, y - rad, z - rad], [x + rad, y + rad, z + rad], this.ids);
    for (let q = 0; q < k; q++) {
      const r = L.items[this.ids[q]], ex = (x - r.x) / r.hr, ey = (y - r.cy) / r.vr, ez = (z - r.z) / r.hr, l = Math.hypot(ex, ey, ez) || 1e-6, d = (l - 1) * Math.min(r.hr, r.vr) - rad;
      if (d >= 0 || -d <= best)
        continue;
      let nx = ex / r.hr, ny = ey / r.vr, nz = ez / r.hr;
      const nl = Math.hypot(nx, ny, nz) || 1;
      best = -d;
      N[0] = nx / nl;
      N[1] = ny / nl;
      N[2] = nz / nl;
    }
    return best;
  }
  /* break the rock nearest the camera: Voronoi pieces as rigid bodies */
  smash(P) {
    P = P || this.P || {};
    if (P.rockSmash === false)
      return 'smashing is off (setting Rocks: smashing)';
    if (typeof RockGen === 'undefined' || !this.list.length)
      return 'no rocks yet';
    const e = this.R.frame.eye || [0, 0, 0];
    let r = null, bd = 1e18;
    for (const q of this.list) {
      if (q.smashed)
        continue;
      const d = (q.x - e[0]) ** 2 + (q.cy - e[1]) ** 2 + (q.z - e[2]) ** 2;
      if (d < bd) {
        bd = d;
        r = q;
      }
    }
    if (!r)
      return 'no rock left to smash';
    const t0 = performance.now(), g = this.variants[r.kind][r.v], s = r.size, c = Math.cos(r.yaw), sn = Math.sin(r.yaw), ST = RockGen.STRIDE, m = RockGen.toSoup(g), S = m.soup;
    for (let o = 0; o < S.length; o += ST) {
      const lx = S[o] * s, ly = S[o + 1] * s, lz = S[o + 2] * s, nx = S[o + 3], nz = S[o + 5];
      S[o] = c * lx + sn * lz;
      S[o + 1] = ly;
      S[o + 2] = -sn * lx + c * lz;
      S[o + 3] = c * nx + sn * nz;
      S[o + 5] = -sn * nx + c * nz;
    } /* the rock's size and turn, centred on its foot */
    const ms = RockGen.measure(m), com = ms.com;
    let dx = e[0] - (r.x + com[0]), dy = e[1] - (r.ty + com[1]), dz = e[2] - (r.z + com[2]);
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl;
    dy /= dl;
    dz /= dl;
    const hit = [com[0] + dx * ms.rad * .45, com[1] + dy * ms.rad * .45, com[2] + dz * ms.rad * .45], cells = RockGen.fracture(m, RockGen.pickSites(m, com, hit, Math.max(2, Math.round(P.rockPieces ?? 8)), ++this.smashN * 7 + 13));
    const force = P.rockSmashForce ?? 4, added = [];
    for (const cell of cells) {
      const pm = RockGen.measure(cell);
      if (pm.vol < 1e-6)
        continue;
      const C = pm.com, cs = cell.soup, nv = cell.nTri * 3, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 4);
      for (let i = 0; i < nv; i++) {
        const o = i * ST, inner = cs[o + 8] > .75, k = inner ? 1.45 : 1;
        pos[i * 3] = cs[o] - C[0];
        pos[i * 3 + 1] = cs[o + 1] - C[1];
        pos[i * 3 + 2] = cs[o + 2] - C[2];
        nor[i * 3] = cs[o + 3];
        nor[i * 3 + 1] = cs[o + 4];
        nor[i * 3 + 2] = cs[o + 5];
        col[i * 4] = r.col[0] * k;
        col[i * 4 + 1] = r.col[1] * k;
        col[i * 4 + 2] = r.col[2] * k;
        col[i * 4 + 3] = r.ki + (r.glow || 0);
      }
      const b = RockGen.makeBody(pm, [r.x + C[0], r.ty + C[1], r.z + C[2]], [0, 0, 0, 1]);
      let ox = C[0] - hit[0], oy = C[1] - hit[1], oz = C[2] - hit[2];
      const ol = Math.hypot(ox, oy, oz) || 1;
      const sp = force * (.6 + .8 * gpHash3(this.smashN, added.length, 3));
      RockGen.applyImpulse(b, [b.pos[0] - ox * .3, b.pos[1] - oy * .3, b.pos[2] - oz * .3], [(ox / ol - dx * .5) * sp * b.mass, (Math.max(0, oy / ol) + .8) * sp * b.mass, (oz / ol - dz * .5) * sp * b.mass]);
      added.push({ kind: r.kind, piece: true, from: r.key, static: false, collide: P.rockPieceHit !== false, castShadow: r.castShadow, body: b, mesh: this.mesh(pos, nor, col, null), M: new Float32Array(16), x: b.pos[0], z: b.pos[2] });
    }
    r.smashed = true;
    this.smashed.add(r.key);
    this.pieces.push(...added);
    this.sig = ''; /* the static mesh is rebuilt without it on the next draw */
    const max = Math.round(P.rockPiecesMax ?? 80);
    while (this.pieces.length > max)
      this.free(this.pieces.shift().mesh);
    for (const p of added)
      this.pieceM(p);
    return { smashed: r.kind, at: [+r.x.toFixed(1), +r.y.toFixed(1), +r.z.toFixed(1)], distance: +Math.sqrt(bd).toFixed(1), pieces: added.length, ms: Math.round(performance.now() - t0), totalPieces: this.pieces.length };
  }
  pieceM(p) {
    const [x, y, z, w] = p.body.q, M = p.M, b = p.body.pos;
    M[0] = 1 - 2 * (y * y + z * z);
    M[1] = 2 * (x * y + z * w);
    M[2] = 2 * (x * z - y * w);
    M[3] = 0;
    M[4] = 2 * (x * y - z * w);
    M[5] = 1 - 2 * (x * x + z * z);
    M[6] = 2 * (y * z + x * w);
    M[7] = 0;
    M[8] = 2 * (x * z + y * w);
    M[9] = 2 * (y * z - x * w);
    M[10] = 1 - 2 * (x * x + y * y);
    M[11] = 0;
    M[12] = b[0];
    M[13] = b[1];
    M[14] = b[2];
    M[15] = 1;
    p.x = b[0];
    p.z = b[2];
  }
  /* the pieces fall: RockGen's bodies rest on the plane y = 0, so each is stepped in the frame of the ground under it */
  stepPieces(dt, P) {
    const d = Math.min(dt, .1), n = Math.max(1, Math.ceil(d * 60)), h = d / n, g = P.gravity ?? 9.81;
    let awake = 0; /* steps of at most 1/60 s; a slow frame catches up to 0.1 s */
    for (let k = 0; k < n; k++) {
      for (const p of this.pieces) {
        const b = p.body;
        if (b.asleep)
          continue;
        b.pos[1] -= this.R.terrain.heightAt(b.pos[0], b.pos[2]);
        (typeof GE_PIECE_STEP !== 'undefined' && GE_PIECE_STEP.on(P) ? GE_PIECE_STEP.step(b, h, g) : RockGen.stepBodies([b], h, g)); /* v185: the same step without garbage (rocks/piece_step.js) */
        b.pos[1] += this.R.terrain.heightAt(b.pos[0], b.pos[2]);
      }
      if (typeof GE_PIECE_HIT !== 'undefined')
        GE_PIECE_HIT.step(this, h, P);
    } /* v181: pieces against each other and the player (rocks/piece_contacts.js) */
    for (const p of this.pieces)
      if (!p.body.asleep) {
        awake++;
        this.pieceM(p);
      }
    this.awake = awake;
    if (awake)
      this.R.water.shDirty = true;
  }
  clearPieces() {
    for (const p of this.pieces)
      this.free(p.mesh);
    this.pieces = [];
  }
  ensure(P) {
    const base = this.signature(P);
    if (base !== this.baseSig && this.landOnly) {
      this.baseSig = base;
      this.landOnly = false;
    }
    if (base !== this.baseSig) {
      if (this.baseSig && P.rockPlacement === 'Random')
        this.reseed = (this.reseed || 0) + 1;
      else if (!this.baseSig && P.rockPlacement === 'Random')
        this.reseed = 1;
      this.baseSig = base;
      this.smashed.clear();
      this.clearPieces();
    }
    const sig = base + '|' + this.smashed.size + '|' + ['Static', 'Collide', 'Shadow'].map(f => P['objRocks' + f]).join() + (this.R.emissiveMat ? '|' + this.R.emissiveMat.rockSig(P) : '');
    if (sig !== this.sig) {
      this.sig = sig;
      this.build(P);
    }
  }
  draw(P, U, depth) {
    if (P.rocks === false || !this.R.terrain.heights || typeof RockGen === 'undefined')
      return;
    this.ensure(P);
    const S = this.st;
    if (!S)
      return;
    const pr = depth ? (this.R.core.programs.rockD || (this.R.core.programs.rockD = geProgram(GE_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`, GE_ROCK_VS))) : (this.R.core.programs.rock || (this.R.core.programs.rock = geProgram(GE_HEAD + GE_LM_ON + `in vec3 vP,vN; in vec4 vC; layout(location=0) out vec4 o0; uniform vec4 uLw; ${GE_COMMON} ${GE_CEL} ${GE_GC_GLSL} ${GE_EMIT_GLSL} ${GE_EM_GLSL} ${typeof GE_HOLE_ROCKD !== 'undefined' ? GE_HOLE_ROCKD : ''}
        float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
        float vn3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),u.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),u.x),u.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),u.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),u.x),u.y),u.z); }
        float fbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+17.1; a*=.5; } return s; }
        ${GE_GS_FS}
        void main(){ geLmIn=1.; ${typeof GE_HOLE_ROCKM !== 'undefined' ? GE_HOLE_ROCKM : ''} geGcDither(vP); vec3 n=normalize(vN); float f=fbm3(vP*1.7), strata=vn3(vec3(vP.x*.6,vP.y*5.,vP.z*.6)); vec3 alb=vC.rgb*(.7+.6*f)*(.85+.3*strata);
          float e=.06, dB=length(vP-uEye), kB=uLw.w>.5?1.-smoothstep(25.,45.,dB):1.; vec3 gr=vec3(0.); if(kB>0.){ float b0=fbm3(vP*4.); gr=vec3(fbm3((vP+vec3(e,0.,0.))*4.)-b0,fbm3((vP+vec3(0.,e,0.))*4.)-b0,fbm3((vP+vec3(0.,0.,e))*4.)-b0)/e*kB; } n=normalize(n-(gr-n*dot(gr,n))*.12);   /* the stone's bumps */
          alb=mix(alb,vec3(.09,.13,.05),smoothstep(.7,.95,n.y)*.35*smoothstep(.4,.7,vn3(vP*.7)));   /* a little moss on top */
          alb=geGround(alb,vP);   /* v181: near the ground the stone takes the ground's colour (rocks/ground_contact.js) */
${GE_GS_ROCK_A}
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, H=normalize(uSunL-V); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), sp=pow(max(dot(n,H),0.),40.)*.06;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*sp*nl*sh; geGB(n,alb);
${GE_GS_ROCK_B}
          if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
          vec3 emc=geEmRock(vP,n,fract(vC.a)); c+=emc; geEm(geFog(emc*uExp,V,dist)-geFog(vec3(0.),V,dist),1.);   /* v181: glowing rocks (materials/pe_emissive_mat.js) */
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`, GE_ROCK_VS)));
    geUse(pr, depth ? { ...U } : { ...U, ...(this.R.groundContact ? this.R.groundContact.u(U, 'rocks', P) : {}), ...(this.R.emissiveMat ? this.R.emissiveMat.u('rocks') : {}) });
    const uM = pr.u.uM, uT = pr.u.uTint, one = (M, t) => {
      gl.uniformMatrix4fv(uM, false, M);
      if (uT != null)
        gl.uniform4f(uT, t ? t[0] : 1, t ? t[1] : 1, t ? t[2] : 1, t && t[3] || 1);
    }, go = m => {
      gl.bindVertexArray(m.vao);
      if (m.blocks && U.uVP)
        return geChunksDraw(m.blocks, U.uVP, depth ? 0 : this.R.planet && this.R.planet.bendR || 0, Predator.lastX && U.uVP === Predator.lastX.VP ? this.R.hidden : null);
      m.indexed ? gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0) : gl.drawArrays(gl.TRIANGLES, 0, m.n);
    };
    one(GE_ROCK_I, null);
    let calls = 0;
    if (S.cast) {
      calls += go(S.cast) ?? 1;
    }
    if (S.noCast && !depth) {
      calls += go(S.noCast) ?? 1;
    } /* every static rock: one draw per shadow flag; the shadow pass skips the non-casters */
    if (this.vm)
      for (const r of (this.R.drawSort ? this.R.drawSort.rocks(this, S.dyn) : S.dyn)) {
        if (depth && !r.castShadow)
          continue;
        one(r.M, r.col);
        go(this.vm[r.kind][r.v]);
        calls++;
      } /* dynamic rocks: one by one */
    for (const p of (this.R.drawSort ? this.R.drawSort.pieces(this, this.pieces) : this.pieces)) {
      if (depth && !p.castShadow)
        continue;
      one(p.M, null);
      go(p.mesh);
      calls++;
    } /* the pieces of smashed rocks */
    gl.bindVertexArray(quadVAO);
    if (!depth)
      this.calls = calls;
  }
  /* the land changed inside a box at run time (GameEngine.terrainChanged): the rocks are placed again on the new ground on the next draw, keeping the
     Random seed and the smashed rocks; rocks inside a cleared circle (a crater, G.terrainClear) are left out. The shapes are kept, so only placement and merging run. */
  terrainBox(x0, z0, x1, z1, clear) {
    if (!this.st)
      return null;
    const n = this.list.filter(r => !r.smashed && r.x >= x0 && r.x <= x1 && r.z >= z0 && r.z <= z1).length;
    if (!n)
      return { moved: 0 };
    this.landOnly = true;
    this.sig = '';
    this.relaid = (this.relaid || 0) + 1;
    return { rebuilt: true, inBox: n };
  }
  /* the static rocks as plain arrays (pos, nor, col, idx, ver) for the WebGPU engine, built here when needed since the WebGL draw does not run in that mode */
  meshFor(P) {
    if (P.rocks === false || !this.R.terrain.heights || typeof RockGen === 'undefined')
      return null;
    this.ensure(P);
    return this.gpuMesh && this.gpuMesh.idx.length ? this.gpuMesh : null;
  }
  report() {
    return { ...this.stat, pieces: this.pieces.length, piecesAwake: this.awake || 0, calls: this.calls, flags: 'static: merged (casters in one draw, non-casters in another), cut below the ground; dynamic: drawn one by one; collidable: spatial layer rock; pieces: dynamic, ' + (typeof GE_PIECE_HIT !== 'undefined' && GE_PIECE_HIT.on(this.P) ? 'collide with each other and the player (' + GE_PIECE_HIT.line() + ')' : 'ground only') };
  }
  line() {
    const s = this.stat;
    return s.placed !== undefined ? `rocks: ${s.placed} placed (${s.static} static merged, ${s.dynamic} dynamic, ${s.collidable} collidable, ${s.shadow} cast shadows) · ${s.offRoad} kept off the roads \u00b7 ${s.smashed} smashed into ${this.pieces.length} pieces (${this.awake || 0} moving) · ${s.variants} shapes · ${s.tris} triangles drawn, ${s.cut} cut below the ground (${s.cutPct}%) · built in ${s.buildMs} ms` : 'rocks: not built yet';
  }
}
GameEngine.schema.Rocks = { rocks: { v: true, label: 'Rocks (rock-smasher)' }, rockMix: { v: 'Natural mix', options: Object.keys(GE_ROCK_MIX), label: 'Kinds of rock' }, rockAmount: [1, 0, 3, .05, 'Amount (\u00d7)'],
  rockPlacement: { v: 'Fixed', options: ['Fixed', 'Random'], label: 'Placement (Fixed keeps them where they are)' }, rockSeed: [1, 1, 99, 1, 'Seed'], rockDetail: [10, 4, 40, 1, 'Detail (mesh resolution)'], rockSink: [.25, 0, .6, .01, 'How deep they sit'],
  rockRoads: { v: true, label: 'Keep the roads clear of rocks' }, rockCut: { v: true, label: 'Static rocks: cut the triangles below the ground' }, rockBuffer: [.05, 0, .5, .01, 'Cut buffer (m)'],
  rockSmash: { v: true, label: 'Smashing (command smash breaks the nearest rock)' }, rockPieces: [8, 2, 24, 1, 'Smash: pieces per rock'], rockSmashForce: [4, 0, 15, .1, 'Smash: how hard (m/s)'], rockPiecesMax: [80, 8, 400, 1, 'Smash: most pieces kept'],
  _note: 'Rocks from rock-smasher (dstewart3919/rock-smasher), placed as part of terrain generation. Static rocks are merged into one mesh and drawn in one call; what sits below the ground is cut out. smash breaks the nearest rock into pieces that fall and rest.' };
