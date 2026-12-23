/* =====================================================================
   Predator Engine · terrain · destructible ground (terrain/destruct.js): class DestructSystem (Destruct).
   Explosions and digging change the height map while playing.
   GameEngine.terrainChanged(x0,z0,x1,z1,opts)   the shared contract: call it after changing the height map (G.H, the editable map) inside a world-space box.
          It refreshes only that box where it can:
            heights       G.HW and the height texture (G.T) are rebuilt for the box's cells only and sent with one texSubImage2D of the box,
                  so the terrain mesh, its normals and the material ids (read from that texture in the shaders) follow at once
            plant maps    the plant density maps are sent for the box only (texSubImage2D)
            plants        trees, bushes and far grass in the box are set on the new ground; those inside opts.clear circles are removed;
                  the near grass (placed round the camera every frame) follows the ground and the cleared density map by itself
            rocks         rocks in the box are set on the new ground (their part of the merged mesh moved in place); those in opts.clear go
            roads         road points in the box are laid on the new ground and the road mesh is rebuilt (only when a road is in the box)
            ground bake   the baked distant ground is redrawn inside the box only (scissored), not the whole world
            water, shore  woken and redrawn only when there is water near the box
            shadows, culling boxes, collision   marked stale (cheap); collision reads the height map directly
          opts.hw: the caller wrote G.HW instead of G.H (H is brought in line).  It raises GameEngine.terrainVer and emits the event
          'terrainChanged' {x0,z0,x1,z1}.
   crater         an explosion: a bowl (radius, depth) with a raised rim that eases back into the land, a little uneven all round; the bowl's ground becomes
          the chosen material, plants and rocks in it are gone, chunks of debris are thrown out. Command crater [r] [x z], GE.crater(x,z,r,{depth,rim}).
   dig            a shovel: a small lowering where you stand (or where you look), a couple of clods. Command dig [x z], GE.dig(x,z).
   debris         boxes thrown out by the blast, run by the engine's own physics (the shots' rigid-body solver in collision/physics.js: gravity, drag,
          water, bounce, friction against ground, trees, objects and the pill), drawn by the objects' instanced box. Dynamic and collidable.
   keep/restore   setting "When the world is built again": restore (default: a rebuilt world comes back untouched) or keep (the craters are saved in this
          browser for that world and made again after it is built). crater restore / GE.terrainRestore() puts the land back now.
   True holes: terrain/holes.js (setting Punch through, command punch). The ground is one height per grid point (GE_N = 256 over the world, about 3.5 m apart on the usual island),
   so a crater smaller than about two grid steps cannot be shaped; the radius has a floor at 1.2 grid steps.
   ===================================================================== */
const GE_CRATER_GROUND = ['Dirt / mud', 'Scree / gravel', 'Volcanic', 'Keep the ground'], GE_DESTRUCT_KEEP = ['Restore on reload', 'Keep changes (saved in this browser)'];
class DestructSystem extends PESystem {
  static key = 'destruct';
  static needs = ['terrain', 'water', 'events', 'player', 'vegetation', 'roads'];
  static uses = ['rocks', 'holes', 'groundstate', 'commands']; /* asked for when they are there */
  constructor() {
    super('terrain.destruct', { label: 'Destructible terrain: craters, digging, debris', file: 'terrain/destruct.js', groups: ['Destructible'] });
    this.stat = { craters: 0, digs: 0, changes: 0, ms: 0, maxMs: 0, lastMs: 0, parts: null };
    this.ops = [];
    this.snap = null;
    this.genN = undefined;
    this.shotT = -9;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    this.R.terrain.terrainVer = this.R.terrain.terrainVer || 0;
    this.R.terrain.terrainClear = this.R.terrain.terrainClear || [];
    Predator.expose(G, this, {}, { terrainChanged: 'changed', crater: 'crater', dig: 'dig', terrainRestore: 'restore' });
    R.commands.on('crater', (a, b, c) => {
      if (a === 'restore')
        return S.restore();
      const r = a != null && a !== '' ? +a : undefined, at = b != null && c != null ? { x: +b, z: +c } : S.aim(r || 10);
      return at ? S.crater(at.x, at.z, r) : null;
    }, 'crater [r] [x z]: an explosion where you look (or at x z): a bowl with a rim, debris thrown out; crater restore puts the land back');
    R.commands.on('dig', (a, b) => {
      const at = a != null && b != null ? { x: +a, z: +b } : S.aim(3);
      return at ? S.dig(at.x, at.z) : null;
    }, 'dig [x z]: dig a little hole where you look (or at x z)');
    GE.crater = (x, z, r, o) => S.crater(x, z, r, o);
    GE.dig = (x, z) => S.dig(x, z);
    GE.terrainRestore = () => S.restore();
    GE.destruct = () => S.report();
    if (this.R.events)
      this.R.events.on('impact', e => {
        const P = state.game_engine.fx;
        if (!P.shotCraters || P.destruct === false || e.debris || e.moving || e.speed < 8 || this.R.core.time - S.shotT < .4)
          return;
        S.shotT = this.R.core.time;
        S.crater(e.at[0], e.at[2], Math.max(4, (P.craterSize || 10) * .45));
      });
    Predator.step('terrain.destruct', 'destructible ground: a new world, debris lifetime', function (dt, t, P) {
      S.tick(dt, P);
    }, 25);
  }
  P() {
    return state.game_engine.fx;
  }
  /* where a command acts: in front of the player, else the middle of the view, else the orbit target */
  aim(r) {
    const Y = this.R.player.ply;
    if (Y && Y.on) {
      const f = (r || 6) * 1.6 + 3;
      return { x: Y.pos[0] - Math.sin(Y.yaw) * f, z: Y.pos[2] - Math.cos(Y.yaw) * f };
    }
    const hit = this.R.terrain.pick && this.R.terrain.pick({ x: .5, y: .5 });
    if (hit)
      return hit;
    const P = this.P();
    return { x: P.tx || 0, z: P.tz || 0 };
  }
  /* the land as it was before the first change, so it can be put back */
  snapTake() {
    if (this.snap)
      return;
    this.snap = { H: Float32Array.from(this.R.terrain.H), ID: Uint8Array.from(this.R.terrain.ID), PL: Uint8Array.from(this.R.terrain.PL), PL2: Uint8Array.from(this.R.terrain.PL2), BIO: this.R.terrain.BIO ? this.R.terrain.BIO.slice() : null, roads: (this.R.terrain.roads || []).map(r => r.pts.slice()) };
  }
  /* ---------- the shared contract ---------- */
  changed(x0, z0, x1, z1, o = {}) {
    if (!this.R.terrain.H || !this.R.terrain.heights || !this.R.vegetation.T || !this.R.core.Tbuf)
      return null;
    const t0 = performance.now(), N = GE_N, S = this.R.terrain.size, P = this.P(), tm = {};
    const cx = v => (v / S + .5) * N - .5, i0 = clamp(Math.floor(cx(Math.min(x0, x1))) - 1, 0, N - 1), i1 = clamp(Math.ceil(cx(Math.max(x0, x1))) + 1, 0, N - 1), j0 = clamp(Math.floor(cx(Math.min(z0, z1))) - 1, 0, N - 1), j1 = clamp(Math.ceil(cx(Math.max(z0, z1))) + 1, 0, N - 1);
    const bx0 = ((i0 + .5) / N - .5) * S, bx1 = ((i1 + .5) / N - .5) * S, bz0 = ((j0 + .5) / N - .5) * S, bz1 = ((j1 + .5) / N - .5) * S, w = i1 - i0 + 1, h = j1 - j0 + 1, base = this.R.water.seaBase ? -(P.oceanDepth || 0) : 0, H = this.R.terrain.H, HW = this.R.terrain.heights, T = this.R.core.Tbuf;
    /* heights and the height texture, the box only (the same rule as composeT) */
    let pk = this.R.water.peakY ?? -1e9;
    const sub = new Float32Array(w * h * 4), pl = new Uint8Array(w * h * 4), pl2 = new Uint8Array(w * h * 4);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = j * N + i, edge = i < 2 || j < 2 || i > N - 3 || j > N - 3, k = ((j - j0) * w + i - i0) * 4;
        if (o.hw && !edge)
          H[c] = Math.max(0, HW[c] - base);
        HW[c] = base + (edge ? 0 : H[c]);
        if (HW[c] > pk)
          pk = HW[c];
        T[c * 4] = HW[c];
        T[c * 4 + 1] = this.R.terrain.ID[c];
        T[c * 4 + 2] = this.R.terrain.SRC[c];
        sub[k] = T[c * 4];
        sub[k + 1] = T[c * 4 + 1];
        sub[k + 2] = T[c * 4 + 2];
        sub[k + 3] = T[c * 4 + 3];
        for (let q = 0; q < 4; q++) {
          pl[k + q] = this.R.terrain.PL[c * 4 + q];
          pl2[k + q] = this.R.terrain.PL2[c * 4 + q];
        }
      }
    this.R.water.peakY = pk;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.R.vegetation.T.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, w, h, gl.RGBA, FULL.type, FULL.type === gl.FLOAT ? sub : GP.toHalf(sub));
    if (this.R.vegetation.plT) {
      gl.bindTexture(gl.TEXTURE_2D, this.R.vegetation.plT);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pl);
    }
    if (this.R.vegetation.plT2) {
      gl.bindTexture(gl.TEXTURE_2D, this.R.vegetation.plT2);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pl2);
    }
    tm.tex = performance.now() - t0;
    const clear = o.clear ? (Array.isArray(o.clear) ? o.clear : [o.clear]) : null, inClear = (x, z) => !!clear && clear.some(c => (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < c.r * c.r);
    /* plants: the chunks the box touches */
    let pRm = 0, pMv = 0;
    const V = this.R.vegetation.veg;
    if (V && V.ch && V.box && !(V.queue && V.queue.length)) {
      const ch = V.ch.slice(), off = [.1, .1, .1, .02, .03, .03];
      for (let cj = j0 >> 4; cj <= j1 >> 4; cj++)
        for (let ci = i0 >> 4; ci <= i1 >> 4; ci++) {
          const c = cj * 16 + ci, a = ch[c];
          if (!a || !a.length)
            continue;
          const out = [];
          let ch2 = false;
          for (let q = 0; q + 9 < a.length; q += 10) {
            const x = a[q], z = a[q + 2];
            if (x < bx0 || x > bx1 || z < bz0 || z > bz1) {
              for (let m = 0; m < 10; m++)
                out.push(a[q + m]);
              continue;
            }
            if (inClear(x, z)) {
              pRm++;
              ch2 = true;
              continue;
            }
            const y = this.R.terrain.heightAt(x, z) - (off[a[q + 8] | 0] ?? .1);
            if (Math.abs(y - a[q + 1]) > .005) {
              pMv++;
              ch2 = true;
            }
            for (let m = 0; m < 10; m++)
              out.push(m === 1 ? y : a[q + m]);
          }
          if (ch2)
            ch[c] = new Float32Array(out);
          let mn = 1e9, mx = -1e9;
          for (let j = cj * 16; j < cj * 16 + 16; j += 3)
            for (let i = ci * 16; i < ci * 16 + 16; i += 3) {
              const v = HW[j * N + i];
              if (v < mn)
                mn = v;
              if (v > mx)
                mx = v;
            }
          const B = V.box[c];
          if (B) {
            B[1] = Math.min(B[1], mn - 1);
            B[4] = Math.max(B[4], mx + 1);
          }
        }
      V.ch = ch; /* a new outer list: the trunk and bush collision is filed again from it (colNear) */
      if (V.gm && V.fm)
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const c = j * N + i;
            V.gm[c] = Math.min(V.gm[c], this.R.terrain.PL2[c * 4]);
            V.fm[c] = Math.min(V.fm[c], this.R.terrain.PL2[c * 4 + 1]);
          }
    }
    tm.plants = performance.now() - t0 - tm.tex;
    /* rocks, roads */
    const rk = this.R.rocks && this.R.rocks.terrainBox ? this.R.rocks.terrainBox(bx0, bz0, bx1, bz1, clear) : null;
    let rd = 0;
    if (this.R.terrain.roads && this.R.terrain.roads.length) {
      for (const r of this.R.terrain.roads) {
        const p = r.pts;
        for (let k = 0; k < r.n; k++) {
          const x = p[k * 3], z = p[k * 3 + 1];
          if (x < bx0 - 2 || x > bx1 + 2 || z < bz0 - 2 || z > bz1 + 2)
            continue;
          const y = this.R.terrain.heightAt(x, z) + GE_ROAD_SINK;
          if (Math.abs(y - p[k * 3 + 2]) > .005) {
            p[k * 3 + 2] = y;
            rd++;
          }
        }
      }
      if (rd)
        this.R.roads.roadMesh();
    }
    tm.rocksRoads = performance.now() - t0 - tm.tex - tm.plants;
    /* the baked ground, the box only; water and shore only if there is water near */
    const mb = this.R.terrain.macBox;
    this.R.terrain.macBox = mb ? [Math.min(mb[0], bx0), Math.min(mb[1], bz0), Math.max(mb[2], bx1), Math.max(mb[3], bz1)] : [bx0, bz0, bx1, bz1];
    let wet = false;
    for (let j = Math.max(0, j0 - 3); j <= Math.min(N - 1, j1 + 3) && !wet; j++)
      for (let i = Math.max(0, i0 - 3); i <= Math.min(N - 1, i1 + 3); i++) {
        const c = j * N + i;
        if ((this.R.water.seaBase && this.R.terrain.OC[c]) || (this.R.water.WD && this.R.water.WD[c * 4] > .01)) {
          wet = true;
          break;
        }
      }
    if (wet) {
      this.R.water.wake();
      this.R.water.dShore = true;
    }
    this.R.water.shDirty = true;
    this.R.terrain.bkDirty = true;
    this.R.terrain.terrainVer = (this.R.terrain.terrainVer || 0) + 1;
    this.stat.changes++;
    if (this.R.events)
      this.R.events.emit('terrainChanged', { x0: bx0, z0: bz0, x1: bx1, z1: bz1 });
    const ms = performance.now() - t0;
    tm.total = ms;
    return { cells: w * h, box: [bx0, bz0, bx1, bz1], plantsRemoved: pRm, plantsMoved: pMv, rocks: rk, roadPoints: rd, water: wet, ms: +ms.toFixed(2), parts: Object.fromEntries(Object.entries(tm).map(([k, v]) => [k, +v.toFixed(2)])) };
  }
  /* ---------- an explosion ---------- */
  crater(x, z, r, o = {}) {
    const P = this.P();
    if (!this.R.terrain.H || !this.R.terrain.heights)
      return null;
    if (P.destruct === false && !o.force)
      return { off: 'Destructible terrain is off (setting)' };
    const t0 = performance.now(), N = GE_N, S = this.R.terrain.size, cell = S / N;
    x = +x;
    z = +z;
    if (!isFinite(x) || !isFinite(z))
      return null;
    r = Math.max(cell * 1.2, +(r ?? P.craterSize ?? 10) || 10);
    const depth = o.depth ?? r * (P.craterDepth ?? .45), rim = o.rim ?? r * (P.craterRim ?? .12), out = 1.8, R2 = r * out * 1.2, H = this.R.terrain.H, ci = (x / S + .5) * N - .5, cj = (z / S + .5) * N - .5, Rc = R2 / cell, sd = o.seed ?? (Math.abs(Math.round(x * 3.1 + z * 7.3)) % 997);
    const mat = (o.ground ?? P.craterGround) === 'Keep the ground' ? -1 : Math.max(0, GE_MATS.indexOf(o.ground ?? P.craterGround ?? 'Dirt / mud'));
    this.snapTake();
    let cells = 0;
    for (let j = Math.max(2, Math.floor(cj - Rc)); j <= Math.min(N - 3, Math.ceil(cj + Rc)); j++)
      for (let i = Math.max(2, Math.floor(ci - Rc)); i <= Math.min(N - 3, Math.ceil(ci + Rc)); i++) {
        const dx = (i - ci) * cell, dz = (j - cj) * cell, d = Math.hypot(dx, dz), an = Math.atan2(dz, dx), wob = 1 + (o.wobble ?? .28) * (gpVn3(Math.cos(an) * 1.6 + sd, Math.sin(an) * 1.6, sd * .37) - .5), rho = d / (r * wob);
        if (rho >= out)
          continue;
        const dh = rho < 1 ? -depth + (depth + rim) * rho * rho : rim * (1 - geSS(1, out, rho)), c = j * N + i;
        H[c] = Math.max(0, H[c] + dh);
        cells++;
        if (mat >= 0 && rho < (o.matR ?? .95)) {
          this.R.terrain.ID[c] = mat;
          if (this.R.terrain.BIO)
            this.R.terrain.BIO[c] = 0;
        }
        if (rho < (o.plantR ?? 1.2)) {
          for (let k = 0; k < 4; k++)
            this.R.terrain.PL[c * 4 + k] = 0;
          this.R.terrain.PL2[c * 4] = 0;
          this.R.terrain.PL2[c * 4 + 1] = 0;
        }
      }
    const tEdit = performance.now() - t0, clr = { x, z, r: r * (o.plantR ?? 1.2) };
    this.R.terrain.terrainClear.push({ x, z, r: r * 1.1 });
    const ch = this.changed(x - R2 - cell, z - R2 - cell, x + R2 + cell, z + R2 + cell, { clear: clr });
    if (this.R.holes && (o.punch ?? (P.craterPunch && o.kind !== 'd')))
      this.R.holes.punch(x, z, r, o); /* Punch through: the crater breaks into a shaft (terrain/holes.js) */
    if (this.R.groundstate)
      this.R.groundstate.crater(x, z, r); /* v181: the blast dries the ground and clears snow; crater detail in the stamp map */
    const tD = performance.now(), nd = o.replay ? 0 : o.debris ?? Math.round(P.debrisCount ?? 8);
    if (nd > 0 && P.destructDebris !== false)
      this.debris(x, z, r, mat, nd, o.force ? 1 : P.debrisForce ?? 1);
    const tDeb = performance.now() - tD;
    if (!o.replay) {
      this.ops.push({ k: o.kind || 'c', x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2), d: +depth.toFixed(2), m: +rim.toFixed(2) });
      this.save();
    }
    const ms = performance.now() - t0;
    if (o.kind === 'd')
      this.stat.digs++;
    else
      this.stat.craters++;
    this.stat.ms += ms;
    this.stat.lastMs = +ms.toFixed(2);
    this.stat.maxMs = Math.max(this.stat.maxMs, +ms.toFixed(2));
    this.stat.parts = { edit: +tEdit.toFixed(2), ...(ch ? ch.parts : {}), debris: +tDeb.toFixed(2) };
    return { x, z, r: +r.toFixed(2), depth: +depth.toFixed(2), rim: +rim.toFixed(2), cells, ms: +ms.toFixed(2), ...(ch ? { plantsRemoved: ch.plantsRemoved, plantsMoved: ch.plantsMoved, rocks: ch.rocks, roadPoints: ch.roadPoints, water: ch.water, parts: this.stat.parts } : {}) };
  }
  /* a shovel: a small lowering, no rim, a couple of clods */
  dig(x, z, o = {}) {
    const P = this.P(), cell = this.R.terrain.size / GE_N;
    return this.crater(x, z, Math.max(cell * 1.2, P.digSize ?? 4), { depth: P.digDepth ?? .6, rim: 0, wobble: .1, debris: o.replay ? 0 : 2, kind: 'd', matR: .7, plantR: .9, ...o });
  }
  /* ---------- debris through the physics ---------- */
  debris(x, z, r, mat, n, force) {
    const P = this.P();
    if (!this.R.player.balls)
      this.R.player.balls = [];
    const m = mat > 0 ? mat : Math.max(0, GE_MATS.indexOf('Rock')), pal = (typeof GE_PAL !== 'undefined' && GE_PAL[m]) || [110, 100, 90], k = Math.sqrt(r / 8) * force;
    for (let q = 0; q < n; q++) {
      const a = Math.random() * 6.2832, el = .55 + Math.random() * .75, sp = (5 + Math.random() * 6) * k, dir = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], s = clamp(r * (.035 + .05 * Math.random()), .12, 1.4);
      const hs = [s * (.7 + .6 * Math.random()), s * (.45 + .4 * Math.random()), s * (.7 + .6 * Math.random())], rr = (hs[0] + hs[1] + hs[2]) / 3, sx = x + dir[0] * r * .25, sz = z + dir[2] * r * .25, sh = .75 + .4 * Math.random();
      this.R.player.balls.push({ ...geBallBody(sx, this.R.terrain.heightAt(sx, sz) + rr + .4, sz, dir[0] * sp, dir[1] * sp, dir[2] * sp, (Math.random() - .5) * 12, (Math.random() - .5) * 12, (Math.random() - .5) * 12), /* v185: arrays from the pool (collision/ball_pool.js) */
        r: rr, m: RP.massOf(2000, 8 * hs[0] * hs[1] * hs[2]), col: [pal[0] / 255 * sh, pal[1] / 255 * sh, pal[2] / 255 * sh, m + .05], air: true, debris: true, hs, born: this.R.core.time || 0 });
    }
    let nd = this.R.player.balls.filter(b => b.debris).length;
    while (nd > GP_DEBRIS_MAX) {
      geBallFree(this.R.player.balls.splice(this.R.player.balls.findIndex(b => b.debris), 1)[0]);
      nd--;
    }
  }
  tick(dt, P) {
    /* a new world: the old changes no longer apply; kept changes are made again for this world */
    if (this.R.terrain.genN !== this.genN && !this.R.terrain.genJob && this.R.terrain.H && this.R.terrain.heights) {
      this.genN = this.R.terrain.genN;
      this.snap = null;
      this.ops = [];
      this.R.terrain.terrainClear = [];
      if (this.R.player.balls)
        this.R.player.balls = this.R.player.balls.filter(b => !b.debris);
      if (P.destructKeep === GE_DESTRUCT_KEEP[1]) {
        const L = this.load();
        for (const op of L)
          this.crater(op.x, op.z, op.r, { depth: op.d, rim: op.m, replay: true, force: true, kind: op.k, ...(op.k === 'd' ? { wobble: .1, matR: .7, plantR: .9 } : {}) });
        this.ops = L;
      }
    }
    const A = this.R.player.balls;
    if (!A || !A.length)
      return;
    const life = P.debrisLife ?? 15;
    for (let i = A.length - 1; i >= 0; i--) {
      const b = A[i];
      if (!b.debris)
        continue;
      if (life > 0 && (this.R.core.time || 0) - b.born > life) {
        A.splice(i, 1);
        continue;
      }
      if (b.p[1] - b.r < this.R.terrain.heightAt(b.p[0], b.p[2]) + .08) {
        const kk = Math.exp(-4 * dt);
        b.v[0] *= kk;
        b.v[2] *= kk;
      }
    }
  } /* a chunk is not a ball: on the ground it stops instead of rolling on */
  /* ---------- keep / restore ---------- */
  key() {
    return 'pe_destruct|' + (this.R.core.genSig || '');
  }
  save() {
    const P = this.P();
    if (P.destructKeep !== GE_DESTRUCT_KEEP[1])
      return;
    try {
      localStorage.setItem(this.key(), JSON.stringify(this.ops.slice(-200)));
    }
    catch (e) { }
  }
  load() {
    try {
      const v = JSON.parse(localStorage.getItem(this.key()) || '[]');
      return Array.isArray(v) ? v.filter(o => o && isFinite(o.x) && isFinite(o.z) && isFinite(o.r)) : [];
    }
    catch (e) {
      return [];
    }
  }
  restore() {
    const s = this.snap, P = this.P();
    try {
      localStorage.removeItem(this.key());
    }
    catch (e) { }
    this.ops = [];
    this.R.terrain.terrainClear = [];
    if (this.R.player.balls)
      this.R.player.balls = this.R.player.balls.filter(b => !b.debris);
    if (!s)
      return { restored: false, why: 'nothing was changed' };
    this.R.terrain.H.set(s.H);
    this.R.terrain.ID.set(s.ID);
    this.R.terrain.PL.set(s.PL);
    this.R.terrain.PL2.set(s.PL2);
    if (s.BIO && this.R.terrain.BIO)
      this.R.terrain.BIO.set(s.BIO);
    (this.R.terrain.roads || []).forEach((r, i) => {
      if (s.roads[i] && s.roads[i].length === r.pts.length)
        r.pts.set ? r.pts.set(s.roads[i]) : s.roads[i].forEach((v, k) => r.pts[k] = v);
    });
    this.snap = null;
    this.R.water.compose(P);
    this.R.terrain.dPl = true;
    this.R.vegetation.dScatter = this.R.core.time + .1;
    if (this.R.terrain.roads && this.R.terrain.roads.length)
      this.R.roads.roadMesh();
    if (this.R.rocks)
      this.R.rocks.sig = '';
    this.R.terrain.terrainVer = (this.R.terrain.terrainVer || 0) + 1;
    if (this.R.events)
      this.R.events.emit('terrainChanged', { x0: -this.R.terrain.size / 2, z0: -this.R.terrain.size / 2, x1: this.R.terrain.size / 2, z1: this.R.terrain.size / 2 });
    return { restored: true };
  }
  report() {
    const s = this.stat;
    return { ...s, avgMs: s.craters + s.digs ? +(s.ms / (s.craters + s.digs)).toFixed(2) : 0, debris: (this.R.player.balls || []).filter(b => b.debris).length, kept: this.ops.length, terrainVer: this.R.terrain.terrainVer, holes: this.R.holes ? this.R.holes.report() : 'none' };
  }
  line() {
    const s = this.stat, n = s.craters + s.digs;
    return n ? `destructible ground: ${s.craters} craters, ${s.digs} digs · ${(s.ms / n).toFixed(1)} ms each (most ${s.maxMs} ms) · ${(this.R.player.balls || []).filter(b => b.debris).length} debris flying · ${this.ops.length} changes kept` : 'destructible ground: no craters yet';
  }
}
GameEngine.schema.Destructible = { destruct: { v: true, label: 'Destructible terrain (craters, digging)' }, craterSize: [10, 4, 40, .5, 'Crater radius (m)'], craterDepth: [.45, .05, 1, .01, 'Crater depth (\u00d7 radius)'],
  craterRim: [.12, 0, .4, .01, 'Rim height (\u00d7 radius)'], craterGround: { v: 'Dirt / mud', options: GE_CRATER_GROUND, label: 'Ground left in a crater' }, digSize: [4, 2, 12, .5, 'Dig radius (m)'], digDepth: [.6, .1, 3, .05, 'Dig depth (m)'],
  destructDebris: { v: true, label: 'Debris (thrown out, with physics)' }, debrisCount: [8, 0, 24, 1, 'Debris chunks per crater'], debrisForce: [1, 0, 3, .05, 'Debris throw (\u00d7)'], debrisLife: [15, 0, 120, 1, 'Debris lasts (s, 0 = until replaced)'],
  shotCraters: { v: false, label: 'Shots blast small craters' }, destructKeep: { v: GE_DESTRUCT_KEEP[0], options: GE_DESTRUCT_KEEP, label: 'When the world is built again' },
  _note: 'Explosions and digging change the land while playing: commands crater [r] and dig, GE.crater(x,z,r), GE.dig(x,z). Only the changed part of the land is refreshed. Keep changes saves the craters in this browser and makes them again when the same world is built.' };
