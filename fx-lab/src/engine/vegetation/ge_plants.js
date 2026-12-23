/* GAME ENGINE 4/5 — plants: meshes, textures, growth queue, sprites, scatter, occlusion and culling. */
class VegetationSystem extends PESystem {
  static key = 'vegetation';
  static needs = ['terrain', 'water', 'frame'];
  static uses = ['grassgpu', 'workers']; /* asked for when they are there */
  constructor() {
    super('vegetation', { label: 'Vegetation', file: 'vegetation/ge_plants.js', groups: ['Plants', 'Plants on the ground'] });
    this.treeM = null;
  }
  isOn(P) {
    return P.plants !== false && P.onPlants !== false;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "treeM": "treeM" }, { "vegMesh": "vegMesh", "vegTex": "vegTex", "vegPlan": "vegPlan", "vegGrow": "vegGrow", "vegSprite": "vegSprite", "scatter": "scatter", "vegOcc": "vegOcc", "vegCull": "vegCull" });
  }
  /* ---------- plants from the maps ---------- */
  /* plants come from the user's DynamicPlants generators: each map channel gets a species and a few grown variants */
  vegMesh(g, inst) {
    const n = g.position.length / 3, vao = gl.createVertexArray(), bufs = [];
    gl.bindVertexArray(vao);
    const att = (loc, arr, size) => {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    att(0, new Float32Array(g.position), 3);
    att(1, new Float32Array(g.normal), 3);
    att(2, g.color && g.color.length === n * 3 ? new Float32Array(g.color) : new Float32Array(n * 3).fill(1), 3);
    att(3, g.uv && g.uv.length === n * 2 ? new Float32Array(g.uv) : new Float32Array(n * 2), 2);
    att(4, g.wind && g.wind.length === n * 4 ? new Float32Array(g.wind) : new Float32Array(n * 4), 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (const [loc, off] of [[5, 0], [6, 16]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    const ib = gl.createBuffer();
    bufs.push(ib);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.index), gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    return { vao, bufs, count: g.index.length };
  }
  /* v161: the bark's material set from DynamicPlants, made once per style and hue; its normal map and height go into one texture (normal in rgb, height in a)
     for the plant shader's bark parallax and relief */
  barkSet(p) {
    const k = (p.barkStyle || 'oak') + '|' + (p.barkHue ?? 28), C = this.barkC || (this.barkC = {});
    return C[k] || (C[k] = DP.tex.barkMaps(p.barkStyle || 'oak', p.barkHue ?? 28));
  }
  barkNH(p, M0) {
    const M = M0 || this.barkSet(p), w = M.normal.width, h = M.normal.height, c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.drawImage(M.normal, 0, 0);
    const nd = g.getImageData(0, 0, w, h), hc = document.createElement('canvas');
    hc.width = w;
    hc.height = h;
    const hg = hc.getContext('2d');
    hg.drawImage(M.height, 0, 0, w, h);
    const hd = hg.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++)
      nd.data[i * 4 + 3] = hd[i * 4];
    g.putImageData(nd, 0, 0);
    return c;
  }
  /* v162: the full-resolution bark (512 x 1024, DynamicPlants' barkMapsFull) baked on the engine's worker pool, then swapped into the same textures the quick set
     made, so every tree using that bark sharpens at once. Setting barkFull (on). */
  barkFull(p) {
    const k = (p.barkStyle || 'oak') + '|' + (p.barkHue ?? 28), D = this.barkF || (this.barkF = {});
    if (D[k] || state.game_engine.fx.barkFull === false || !DP.tex.barkMapsFull)
      return;
    D[k] = 1;
    DP.tex.barkMapsFull(p.barkStyle || 'oak', p.barkHue ?? 28).then(M => {
      const T = this.G.veg.tex, up = (t, cv) => {
        if (!t)
          return;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
      up(T['bark|' + k], M.albedo);
      up(T['barkN|' + k], this.barkNH(p, M));
      D[k] = 2;
    }).catch(e => {
      D[k] = 'failed: ' + e.message;
    });
  }
  vegTex(key, make, repeat) {
    const T = this.G.veg.tex;
    if (T[key])
      return T[key];
    const cv = make(), t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (!repeat)
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3);
    const wr = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    return T[key] = t;
  }
  vegPlan(P) {
    this.G.veg.gl = [P.grassLen, P.grassWid];
    const lod = { Low: 3, Medium: 2, High: 1 }[P.plantDetail] ?? 2, V = Math.round(P.plantVariants), jobs = [];
    for (const s of this.G.veg.sets)
      for (const va of s.vars) {
        if (va.spr)
          gl.deleteTexture(va.spr.tex);
        va.ib.forEach(b => gl.deleteBuffer(b));
        for (const d of va.draw)
          for (const pt of d) {
            gl.deleteVertexArray(pt.vao);
            pt.bufs.forEach(b => gl.deleteBuffer(b));
          }
      }
    this.G.veg.sets = [['conifer', P.conifer, 'tree', 1], ['broad', P.broadleaf, 'tree', 1], ['bush', P.bush, 'tree', 1], ['sea', P.seaPlant, 'aq', 0], ['grass', P.grassType, 'grass', 0], ['flower', P.flowerType, 'flower', 0]].map(([key, name, kind, big], si) => {
      const set = { key, kind, shadow: big, refl: big, vars: [] };
      const mix = P.plantMix !== false ? GE_PLANT_MIX[key] : null, nm = v => {
        if (!mix || !v)
          return name;
        const L = mix.filter(k => k !== name);
        return L.length ? L[(v - 1 + (P.plantSeed | 0)) % L.length] : name;
      }; /* v161: each map grows several species, one per variant (the picked one first) */
      for (let v = 0; v < V; v++) {
        const va = { ib: [gl.createBuffer(), gl.createBuffer(), gl.createBuffer(), gl.createBuffer()], draw: [[], [], [], []], bk: [{ n: 0 }, { n: 0 }, { n: 0 }, { n: 0 }], cap: 0, h: 1 };
        set.vars.push(va);
        jobs.push(() => {
          try {
            this.vegGrow(va, kind, nm(v), P.plantSeed * 37 + si * 11 + v * 101, si < 2 ? ({ Medium: 2, High: 1, Ultra: 0 }[P.treeDetail] ?? 0) : lod, v, V);
          }
          catch (e) {
            console.warn('plant', name, e);
          }
        });
      }
      return set;
    });
    this.G.veg.queue = jobs;
    this.G.veg.total = jobs.length;
    this.G.veg.cnt = [0, 0, 0, 0, 0];
    this.G.veg.ch = null;
  }
  /* each variant is grown twice: a near mesh and a cheaper far mesh (level of detail); the far mesh also casts the shadows */
  vegGrow(va, kind, name, seed, lod, v, V) {
    let near, far, mk;
    va.sp = name; /* v182: the species, read by the falling leaves */
    if (kind === 'tree') {
      const TP = DP.tree.TREE_PRESETS, p = { ...(TP[name] || TP['Broadleaf (oak)']), seed, barkTexWorld: state.game_engine.fx.barkTile ?? 4 }; /* v161: bark tile 4 m (DynamicPlants' Bark tile) */
      near = DP.tree.generateTree(p, lod);
      far = lod >= 3 ? near : DP.tree.generateTree(p, 3);
      va.h = near.height || 1;
      va.src = { near, far, p }; /* v181: kept until vegetation/tree_draw.js merges bark and leaves into one mesh */
      mk = (r, inst) => {
        const o = [{ ...this.vegMesh(r.bark, inst), mode: 1, tex: this.vegTex('bark|' + (p.barkStyle || 'oak') + '|' + (p.barkHue ?? 28), () => this.barkSet(p).albedo, true), tex2: this.vegTex('barkN|' + (p.barkStyle || 'oak') + '|' + (p.barkHue ?? 28), () => this.barkNH(p), true) }];
        this.barkFull(p);
        if (r.leaves && r.leaves.index.length)
          o.push({ ...this.vegMesh(r.leaves, inst), mode: 2, tex: this.vegTex('leaf|' + [p.leafStyle, p.leafHue, p.flowerHue].join('|'), () => DP.tex.leafAtlasCanvas(p.leafStyle || 'broadleaf', p.leafHue ?? 105, 3, p.flowerHue ?? 330, {}), false) });
        return o;
      };
    }
    else {
      const gl2 = this.G.veg.gl || [1, 1];
      const M = { grass: DP.grass, aq: DP.aquatic, flower: DP.flower }[kind], PR = M.GRASS_PRESETS || M.AQUATIC_PRESETS || M.FLOWER_PRESETS, P0 = { ...(PR[name] || Object.values(PR)[0]), seed }, Vs = (M.makeGrassVariants || M.makeAquaticVariants || M.makeVariants)(P0, V), bl = M.buildGrass || M.buildAquatic || M.buildFlower, l0 = Math.max(0, lod - 1);
      if (kind === 'grass') {
        for (const k of ['heightMin', 'heightMax'])
          if (P0[k])
            P0[k] *= gl2[0];
        if (P0.width)
          P0.width *= gl2[1];
        if (P0.blades)
          P0.blades = Math.round(P0.blades * 1.5);
      } /* longer, wider, fuller blades than the library default */
      near = bl(P0, Vs[v], l0);
      far = l0 >= 2 ? near : bl(P0, Vs[v], l0 + 1);
      va.h = near.height || 1;
      mk = (g, inst) => [{ ...this.vegMesh(g, inst), mode: 0, tex: null }];
    }
    va.draw = [mk(near, va.ib[0]), mk(far, va.ib[1]), mk(far, va.ib[2]), []];
    va.drawM = near === far ? null : mk(far, va.ib[0]); /* v139: the near plants drawn with the far mesh, for the sea mirror (a reflection never needs the near detail) */
    if (kind === 'tree')
      this.vegSprite(va, far);
  }
  /* a picture of the far mesh, drawn once from the side: beyond the far distance a tree is this picture on one upright quad turned to the camera (2 triangles, no wind) */
  vegSprite(va, g) {
    let r = .1;
    for (const m of [g.bark, g.leaves])
      if (m && m.position)
        for (let i = 0; i < m.position.length; i += 3)
          r = Math.max(r, Math.abs(m.position[i]), Math.abs(m.position[i + 2]));
    const h = (va.h || 1) * 1.03, W = 128, HH = 256;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, HH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, HH);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.viewport(0, 0, W, HH);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearColor(.07, .13, .04, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[1]);
    gl.bufferData(gl.ARRAY_BUFFER, 32, gl.DYNAMIC_DRAW);
    const pr = this.R.core.programs.pBake;
    geUse(pr, { uBx: [r, h] });
    for (const pt of va.draw[1]) {
      gl.uniform1i(pr.u.uMode, pt.mode);
      if (pt.tex) {
        gl.activeTexture(gl.TEXTURE15);
        gl.bindTexture(gl.TEXTURE_2D, pt.tex);
        gl.uniform1i(pr.u.uTex, 15);
      }
      gl.bindVertexArray(pt.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0, 1);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(quadVAO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteRenderbuffer(rb);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    va.spr = { tex, r, h };
    va.draw[3] = [{ ...this.vegMesh({ position: [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], normal: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 1, 0, 1, 1, 0, 1], index: [0, 1, 2, 0, 2, 3] }, va.ib[3]), mode: 3, tex }];
  }
  /* place the grown variants from the plant maps into a uniform grid of 16 x 16 chunks (the spatial partition: one bucket list serves frustum, distance and occlusion tests) */
  scatter(P) {
    const sets = this.G.veg.sets;
    if (!sets.length || this.G.veg.queue.length)
      return;
    const N = GE_N, S = this.R.terrain.size, cell = S / N, HW = this.R.terrain.heights, WD = this.R.water.WD, PL = this.R.terrain.PL, sea = this.R.water.sea, K = [1.05, .95, .6, .35], thin = [1, 1, 1, 1], sum = [0, 0, 0, 0], capN = [2200, 2200, 2600, 600], V = sets[0].vars.length, cnt = [0, 0, 0, 0, 0, 0], GM = new Uint8Array(N * N), FM = new Uint8Array(N * N), CH = Array.from({ length: 256 }, () => []), cap = sets.map(s => s.vars.map(() => 0));
    const put = (k, va, i, j, x, y, z, rot, sc, wind, sz) => {
      const hp = sets[k].vars[va].h;
      CH[(j >> 4) * 16 + (i >> 4)].push(x, y, z, rot, sc, wind, hp * sc, sz, k, va);
      cap[k][va]++;
      cnt[k]++;
    };
    /* Spread: trees follow a flattened version of the density map (thin forests lose less than thick ones gain) and never stand in two neighbouring cells, so the same number of trees covers more land with less crown overlap */
    /* v159: placement. Fixed (the default): every spot comes from a hash of its cell, so a plant that is cut down or destroyed grows back in the same place.
       Random: a new seed each time the plants are placed, so they come back somewhere else. Room: trees and bushes keep their crowns apart (plantRoom: 1 = crowns
       just touch, lower lets them overlap that much), checked against every plant already placed nearby, trees first, then bushes. */
    const so = P.plantPlacement === GE_PLACE[1] ? (this.plantSeed = (Math.random() * 1e6) | 0) : 0, room = P.plantRoom ?? .85, CR = [.24, .34, .5], OCC = new Map(), occAt = (i, j) => OCC.get(j * N + i);
    const fits = (x, z, r, i, j) => {
      if (room <= 0)
        return true;
      const R = Math.ceil((r + 6) / cell);
      for (let b = j - R; b <= j + R; b++)
        for (let a = i - R; a <= i + R; a++) {
          const L = occAt(a, b);
          if (!L)
            continue;
          for (let q = 0; q < L.length; q += 3) {
            const dx = L[q] - x, dz = L[q + 1] - z, m = (L[q + 2] + r) * room;
            if (dx * dx + dz * dz < m * m)
              return false;
          }
        }
      return true;
    };
    const keep = (x, z, r, i, j) => {
      const c = j * N + i;
      let L = OCC.get(c);
      if (!L)
        OCC.set(c, L = []);
      L.push(x, z, r);
    };
    K[2] *= P.bushCount ?? .65; /* fewer bushes than before (v159; was the full 0.6 weight) */
    const tsp = P.treeSpread ?? 0, tg = 1 - .75 * tsp, dq = (k, dn) => k < 2 ? Math.pow(dn / 255, tg) : dn / 255, TM = this.treeM = new Uint8Array(N * N); /* kept: no grass under the trees */
    for (let c = 0; c < N * N; c++)
      for (let k = 0; k < 4; k++)
        sum[k] += dq(k, PL[c * 4 + k]) * K[k] * P.plantDensity;
    for (let k = 0; k < 4; k++)
      thin[k] = Math.min(1, capN[k] * Math.max(P.plantDensity, .2) / Math.max(sum[k], 1)); /* a budget per plant type: a world that would grow more is thinned evenly */
    for (let j = 2; j < N - 2; j++)
      for (let i = 2; i < N - 2; i++) {
        const c = j * N + i, h = HW[c], wet = WD ? WD[c * 4] : 0, land = wet < .04 && h > sea + .25;
        for (let k = 0; k < 4; k++) {
          const dn = PL[c * 4 + k];
          if (!dn || geH(i, j, k * 7 + 3 + so) > dq(k, dn) * K[k] * P.plantDensity * thin[k] * (k < 2 && tsp > .3 ? 2.6 : 1))
            continue; /* the neighbour rule turns some trees away, so more are offered */
          if (k < 2 && tsp > .3 && (TM[c] || TM[c - 1] || TM[c - N] || TM[c - N - 1] || TM[c - N + 1]))
            continue;
          if (k < 3 ? !land : !(this.R.terrain.OC[c] && sea - h > .8))
            continue;
          if (k < 2) {
            TM[c] = 1;
            if (geH(i, j, 57 + k + so) > (P.treeDensity ?? .35))
              continue;
          } /* tree count: the spot stays reserved, so the count scales straight with the slider and the trees that remain have room to grow */
          const va = Math.min(V - 1, Math.floor(geH(i, j, 91 + k + so) * V)), hp = sets[k].vars[va].h, sz = geH(i, j, 31 + k + so), x = ((i + .5 + geH(i, j, 11 + k + so) - .5) / N - .5) * S, z = ((j + .5 + geH(i, j, 23 + k + so) - .5) / N - .5) * S;
          let sc = (k < 2 ? (.8 + .6 * sz) * (P.treeSize ?? 2) : k === 2 ? .9 + .7 * sz : 1 + sz) * P.plantScale; /* fewer, bigger trees */
          if (k < 3) {
            const r = hp * sc * CR[k];
            if (!fits(x, z, r, i, j))
              continue;
            keep(x, z, r, i, j);
          }
          if (k === 3)
            sc = Math.min(sc, Math.max(.15, (sea - h - .25) / hp)); /* sea plants stay under the surface */
          put(k, va, i, j, x, h - (k < 3 ? .1 : .02), z, sz * 6.28, sc, k === 3 ? .5 : 1, sz);
        }
        if (land) {
          const gd = GM[c] = this.R.terrain.PL2[c * 4];
          FM[c] = this.R.terrain.PL2[c * 4 + 1]; /* far grass: sparse big clumps from the ground-plant map (the dense blades are placed round the camera each frame) */
          if (gd && P.grassFar > 0 && cnt[4] < 16000 && geH(i, j, 77) < .5 * P.grassFar * gd / 255) {
            const sz = geH(i, j, 78), va = Math.min(V - 1, Math.floor(geH(i, j, 95) * V));
            put(4, va, i, j, ((i + .5 + geH(i, j, 79) - .5) / N - .5) * S, h - .03, ((j + .5 + geH(i, j, 80) - .5) / N - .5) * S, sz * 6.28, (1.8 + 1.8 * sz) * P.plantScale, 1.5, sz);
          }
        }
      }
    cap[4] = cap[4].map(v => v + Math.ceil(70000 / V));
    cap[5] = cap[5].map(v => v + Math.ceil(6000 / V));
    this.G.veg.gm = GM;
    this.G.veg.fm = FM;
    /* chunk bounds: terrain span plus the tallest plant in it */
    const box = [];
    for (let cj = 0; cj < 16; cj++)
      for (let ci = 0; ci < 16; ci++) {
        let mn = 1e9, mx = -1e9;
        for (let j = cj * 16; j < cj * 16 + 16; j += 3)
          for (let i = ci * 16; i < ci * 16 + 16; i += 3) {
            const h = HW[j * N + i];
            if (h < mn)
              mn = h;
            if (h > mx)
              mx = h;
          }
        const a = CH[cj * 16 + ci];
        let ph = 0;
        for (let q = 6; q < a.length; q += 10)
          if (a[q] > ph)
            ph = a[q];
        box.push([(ci * 16 / N - .5) * S - 2, mn - 1, (cj * 16 / N - .5) * S - 2, ((ci + 1) * 16 / N - .5) * S + 2, mx + ph + 1, ((cj + 1) * 16 / N - .5) * S + 2]);
      }
    this.G.veg.ch = CH.map(a => new Float32Array(a));
    this.G.veg.box = box;
    this.G.veg.occ = new Uint8Array(256);
    this.G.veg.cnt = cnt;
    this.R.water.shDirty = true;
    sets.forEach((s, si) => s.vars.forEach((va, vi) => {
      va.cap = cap[si][vi];
      va.bk.forEach((b, q) => {
        b.arr = new Float32Array(Math.max(1, va.cap) * 8);
        b.n = 0;
        gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[q]);
        gl.bufferData(gl.ARRAY_BUFFER, b.arr.byteLength, gl.DYNAMIC_DRAW);
      });
    }));
  }
  /* is a chunk hidden behind terrain? rays from the eye to the top of its box, walked across the height map */
  vegOcc(eye, b) {
    const N = GE_N, S = this.R.terrain.size, HW = this.R.terrain.heights, ty = b[4] + .5, P5 = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[0], b[2], b[3], b[2], b[0], b[5], b[3], b[5]];
    for (let q = 0; q < 10; q += 2) {
      const dx = P5[q] - eye[0], dz = P5[q + 1] - eye[2], dy = ty - eye[1], len = Math.hypot(dx, dz), n = Math.min(64, Math.ceil(len / (S / N * 2)));
      if (n < 8)
        return false;
      let hit = false;
      for (let k = 1; k < n; k++) {
        const t = k / n;
        if (t > .88)
          break;
        const i = Math.floor(((eye[0] + dx * t) / S + .5) * N), j = Math.floor(((eye[2] + dz * t) / S + .5) * N);
        const x = eye[0] + dx * t, z = eye[2] + dz * t;
        if (x > b[0] - 3 && x < b[3] + 3 && z > b[2] - 3 && z < b[5] + 3)
          break; /* reached the chunk: its own hill does not hide it */
        if (i < 0 || j < 0 || i >= N || j >= N)
          continue;
        if (HW[j * N + i] > eye[1] + dy * t + 1) {
          hit = true;
          break;
        }
      }
      if (!hit)
        return false;
    }
    return true;
  }
  /* per frame: walk the chunks, drop what the camera cannot see, and sort the rest into near / far / shadow lists */
  vegCull(P, eye, VP, F) {
    const V = this.G.veg, sets = V.sets;
    if (!V.ch || V.queue.length)
      return;
    V.cullN = (V.cullN || 0) + 1;
    const pl = FXR.planes(VP), st = F.st = { chVis: 0, chFr: 0, chOcc: 0, near: 0, far: 0, culled: 0, sh: 0 }, b = F.bias, shD = P.shadowFar * .9;
    const maxD = F.cull ? [1e9, 1e9, 420 * b + 80, 260 * b + 60, 150 * b + 30, 1e9] : [1e9, 1e9, 1e9, 1e9, 1e9, 1e9], lodD = F.lod ? [130 * b, 130 * b, 70 * b, 60 * b, 50 * b, 50 * b] : [1e9, 1e9, 1e9, 1e9, 1e9, 1e9], sprD = F.lod && P.treeSprites ? [240 * b + 50, 240 * b + 50, 130 * b + 40] : [1e9, 1e9, 1e9];
    st.spr = 0;
    for (const s of sets)
      for (const va of s.vars)
        for (const k of va.bk)
          k.n = 0;
    for (let c = 0; c < 256; c++) {
      const a = V.ch[c];
      if (!a.length)
        continue;
      const B = V.box[c], cx = Math.max(B[0], Math.min(eye[0], B[3])) - eye[0], cy = Math.max(B[1], Math.min(eye[1], B[4])) - eye[1], cz = Math.max(B[2], Math.min(eye[2], B[5])) - eye[2], cd = Math.hypot(cx, cy, cz);
      let vis = true;
      if (F.frustum && (this.R.terrain.bk ? !this.R.terrain.bk.vis[c] : !FXR.boxVisible(pl, B, [B[3], B[4], B[5]]))) {
        vis = false;
        st.chFr++;
      }
      else if (F.occl) {
        if ((c + this.R.core.frameN) % 3 === 0)
          V.occ[c] = this.vegOcc(eye, B) ? 1 : 0;
        if (V.occ[c]) {
          vis = false;
          st.chOcc++;
        }
      }
      const shIn = cd < shD;
      if (vis)
        st.chVis++;
      if (!vis && !shIn) {
        st.culled += a.length / 10;
        continue;
      }
      for (let q = 0; q < a.length; q += 10) {
        const k = a[q + 8], va = sets[k].vars[a[q + 9]], d = Math.hypot(a[q] - eye[0], a[q + 1] - eye[1], a[q + 2] - eye[2]);
        if (vis && d < maxD[k]) {
          const fd = maxD[k] > 1e8 ? 1 : Math.min(1, (maxD[k] - d) / (maxD[k] * .2)), li = d < lodD[k] ? 0 : (k < 3 && va.spr && d > sprD[k]) ? 3 : 1, bk = va.bk[li], o = bk.n * 8, A = bk.arr;
          A[o] = a[q];
          A[o + 1] = a[q + 1];
          A[o + 2] = a[q + 2];
          A[o + 3] = a[q + 3];
          A[o + 4] = a[q + 4] * fd;
          A[o + 5] = a[q + 5];
          A[o + 6] = a[q + 6] * fd;
          A[o + 7] = a[q + 7];
          bk.n++;
          if (li === 0)
            st.near++;
          else if (li === 3)
            st.spr++;
          else
            st.far++;
        }
        else
          st.culled++;
        if (shIn && sets[k].shadow && d < shD && d < maxD[k] && d < Math.max(220, (sprD[k] || 1e9) * 1.4)) {
          const bk = va.bk[2], o = bk.n * 8, A = bk.arr;
          for (let m = 0; m < 8; m++)
            A[o + m] = a[q + m];
          bk.n++;
          st.sh++;
        }
      }
    }
    /* near field: blades of grass and flowers are placed on the fly in a disc round the camera, from the ground-plant map */
    if (V.gm && sets[5] && !(this.R.grassgpu && this.R.grassgpu.take(P, eye, VP, F))) {
      const N = GE_N, S = this.R.terrain.size, cell = S / N, R = F.cull ? P.grassRange * (.5 + .5 * b) : P.grassRange;
      if (eye[1] - this.R.terrain.heightAt(eye[0], eye[2]) < R * 1.3) {
        const ci = Math.floor((eye[0] / S + .5) * N), cj = Math.floor((eye[2] / S + .5) * N), rc = Math.ceil(R / cell), f = this.R.frame.cam.f, nG = P.grassClumps, Vn = sets[4].vars.length, ka = clamp(cell * cell / 2.7, 1, 6); /* clumps per cell follow the cell's area, so a bigger world keeps the same meadow */
        const add = (k, i, j, q, x0, z0, fd, s0, s1, li) => {
          const va = sets[k].vars[Math.min(Vn - 1, Math.floor(geH(i, j, 300 + q + k) * Vn))], bk = va.bk[li];
          if ((bk.n + 1) * 8 > bk.arr.length)
            return;
          const sz = geH(i, j, 310 + q + k), x = x0 + (geH(i, j, 320 + q + k) - .5) * cell, z = z0 + (geH(i, j, 330 + q + k) - .5) * cell, sc = (s0 + s1 * sz) * P.plantScale * fd, o = bk.n * 8, A = bk.arr;
          A[o] = x;
          A[o + 1] = this.R.terrain.heightAt(x, z) - .03;
          A[o + 2] = z;
          A[o + 3] = sz * 6.28;
          A[o + 4] = sc;
          A[o + 5] = 1.5;
          A[o + 6] = va.h * sc;
          A[o + 7] = sz;
          bk.n++;
          if (li)
            st.far++;
          else
            st.near++;
        };
        for (let j = Math.max(2, cj - rc); j <= Math.min(N - 3, cj + rc); j++)
          for (let i = Math.max(2, ci - rc); i <= Math.min(N - 3, ci + rc); i++) {
            const c = j * N + i, gd = V.gm[c], fl = V.fm[c];
            if (!gd && !fl)
              continue;
            if ((this.R.terrain.ID && this.R.terrain.ID[c] === 17) || (this.treeM && this.treeM[c]))
              continue; /* none on the road surface or at a tree's foot */
            const x0 = ((i + .5) / N - .5) * S, z0 = ((j + .5) / N - .5) * S, dx = x0 - eye[0], dz = z0 - eye[2], d = Math.hypot(dx, this.R.terrain.heights[c] - eye[1], dz);
            if (d > R || dx * f[0] + dz * f[2] < -6)
              continue;
            const fd = Math.min(1, (R - d) / (R * .3)), close = d < R * .2, kd = close ? 4 : Math.max(.3, 1 - (d - R * .2) / (R * .8) * .7), nf0 = nG * ka * kd * gd / 255, n = Math.floor(nf0) + (geH(i, j, 402) < nf0 % 1 ? 1 : 0), wb = close ? 1 : Math.min(1.25, 1 / Math.sqrt(kd)); /* thick close to the camera with the detailed mesh; further out fewer clumps, a little larger, so the meadow still reads as full */
            for (let q = 0; q < n; q++)
              add(4, i, j, q, x0, z0, fd * wb, 1.3, .9, close ? 0 : 1);
            if (fl) {
              const ef = fl / 255 * .6 * P.flowerDensity * ka, nf = Math.floor(ef) + (geH(i, j, 400) < ef % 1 ? 1 : 0);
              for (let q = 0; q < nf; q++)
                add(5, i, j, 40 + q, x0, z0, fd, 1.4, .9, close ? 0 : 1);
            }
          }
      }
    }
    for (const s of sets)
      for (const va of s.vars)
        va.bk.forEach((k, q) => {
          if (k.n) {
            gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[q]);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, k.arr, 0, k.n * 8);
          }
        });
    if (F.auto && F.occl) {
      F.occLow = st.chOcc ? 0 : F.occLow + 1;
      if (F.occLow > 90) {
        F.occOff = this.R.core.frameN + 240;
        F.occLow = 0;
      }
    }
  }
}
Predator.forward('vegetation', { "vegMesh": "vegMesh", "vegTex": "vegTex", "vegPlan": "vegPlan", "vegGrow": "vegGrow", "vegSprite": "vegSprite", "scatter": "scatter", "vegOcc": "vegOcc", "vegCull": "vegCull" }); /* the engine's old method names, usable from load (see Predator.forward) */
/* vegetation's update steps: upload the plant maps and plan the plant types when they changed; place the plants when placing is due.
   Its background job grows one plant mesh per frame, so the page never stalls. */
Predator.step('vegetation', 'plant maps and plan', function (dt, t, P) {
  if (this.dPl) {
    gl.bindTexture(gl.TEXTURE_2D, this.plT);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GE_N, GE_N, gl.RGBA, gl.UNSIGNED_BYTE, this.PL);
    gl.bindTexture(gl.TEXTURE_2D, this.plT2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GE_N, GE_N, gl.RGBA, gl.UNSIGNED_BYTE, this.PL2);
    this.dPl = false;
  }
  const vsig = [P.conifer, P.broadleaf, P.bush, P.grassType, P.seaPlant, P.flowerType, P.grassLen, P.grassWid, P.plantSeed, P.plantVariants, P.plantDetail, P.treeDetail].join('|');
  if (vsig !== this.veg.sig) {
    this.veg.sig = vsig;
    this.vegPlan(P);
  }
}, 60);
Predator.job('vegetation', 'grow one plant', function (P) {
  if (!this.veg.queue.length)
    return false;
  this.veg.queue.shift()();
  gl.bindVertexArray(quadVAO);
  if (!this.veg.queue.length)
    this.dScatter = this.time;
  return true;
}, 20);
Predator.step('vegetation', 'place plants', function (dt, t, P) {
  const psig = [P.plantDensity, P.grassFar, P.beachH, P.snowH, P.plantScale, P.treeSpread, P.treeDensity, P.treeSize].join('|');
  if (psig !== this.pSig) {
    this.pSig = psig;
    this.dScatter = Math.min(this.dScatter ?? 1e9, this.time + .3);
  }
  if (this.dScatter != null && this.time >= this.dScatter) {
    this.dScatter = null;
    this.scatter(P);
  }
}, 80);
Predator.busyIf('vegetation', function (P) {
  const V = this.veg;
  return V && V.queue && V.queue.length ? 'plants (' + V.queue.length + ' left)' : this.dScatter != null ? 'placing plants' : null;
});
/* v162: DynamicPlants' full-resolution bark worker, run on the engine's pool (core/pe_workers.js). Its own worker is an ES module, which this classic-script page
   cannot start; the bundle (tools/mkplants.py) calls DP_BARK_WORKER() instead and gets this stand-in with the same postMessage / onmessage shape. */
function DP_BARK_WORKER() {
  if (!Predator.R.workers || !Predator.R.workers.ok() || typeof DP_BARK_SRC === 'undefined')
    throw new Error('no worker pool');
  Predator.R.workers.define('dpBark', DP_BARK_SRC);
  const W = { onmessage: null, onerror: null, postMessage(m) {
      Predator.R.workers.run('dpBark', { style: m.style, hue: m.hue }).then(A => {
        if (W.onmessage)
          W.onmessage({ data: { id: m.id, A } });
      }, e => {
        if (W.onmessage)
          W.onmessage({ data: { id: m.id, error: String(e && e.message || e) } });
      });
    } };
  return W;
}
