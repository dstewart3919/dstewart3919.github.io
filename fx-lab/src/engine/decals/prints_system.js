/* Predator Engine · footprints: the system (decals/prints_system.js, split out of decals/ge_prints.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
class FootprintSystem extends PESystem {
  static key = 'prints';
  static needs = ['terrain', 'water', 'player', 'renderer', 'events'];
  static uses = ['groundstate']; /* asked for when they are there */
  constructor() {
    super('decals', { label: 'Decals and footprints', file: 'decals/ge_prints.js', groups: [] });
    this.st = null;
    this.on = false;
    this.progs = null;
    this.pn = [0, 1, 0];
  }
  isOn(P) {
    return P.prints !== false && P.onPrints !== false;
  }
  /* the engine's old names go on working: the footprint pass calls prTick, the terrain pass reads prU, the API reads prS and prGround */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.uniforms(this.name, 3, X => this.uniforms(X.P));
    Predator.flag(this.name, U => U.uPr ? 'PRINTS' : '');
    Predator.expose(this.G, this, { prS: 'st', prOn: 'on', prP: 'progs' }, { prTick: 'tick', prU: 'uniforms', prGround: 'ground', prFree: 'free' });
  }
  /* the map and its passes, made when the player first walks (nothing exists before) */
  alloc(ri) {
    const N = GE_PRINT_N[ri], L = GE_PRINT_L[ri], o = { fmt: HALF, filter: gl.LINEAR };
    if (!this.progs)
      this.progs = { stamp: geProgram(GE_HEAD + GE_PRINT_STAMP, GE_PRINT_VS), stampU: geProgram(GE_HEAD + '#define GS_UNI\n' + GE_PRINT_STAMP, GE_PRINT_VS), relax: geProgram(GE_HEAD + GE_PRINT_RELAX, GE_PRINT_VS),
        copy: geProgram(GE_HEAD + `out vec4 o; uniform sampler2D uSrc; void main(){ o=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); }`, GE_PRINT_VS) };
    return this.st = { uni: this.uni, ri, N, L, tx: L / N, A: fbo(N, N, o), B: fbo(N, N, o), ox: NaN, oz: 0, occ: new Uint32Array(32), q: [], act: [], top: 0, bot: 0, n: 0, made: 0, gen: this.R.terrain.genN,
      side: 1, lx: null, acc: 0, air: false, vy: 0, rAcc: null, R: new Float32Array(128), sa: new Float32Array(64), sb: new Float32Array(64), sc: new Float32Array(64) };
  }
  free() {
    const S = this.st;
    if (S) {
      S.A.dispose();
      S.B.dispose();
    }
    this.st = null;
    this.on = false;
  }
  /* once a frame, before the shadows: follow the player, make this frame's prints, let recent ones settle */
  tick(P, dt) {
    if (P.prints === false || !EXT_CBF) {
      if (this.st)
        this.free();
      this.on = false;
      return;
    }
    const ri0 = GE_PRINT_RES.indexOf(P.printRes), ri = ri0 < 0 ? 1 : ri0, Y = this.R.player.ply, on = !!(Y && Y.on);
    let S = this.st;
    const GS = this.R.groundstate ? this.R.groundstate : null;
    this.uni = !!(GS && GS.unified(P));
    const fc = GS && this.uni ? GS.stampFocus(P, on) : null; /* v181: the unified stamp map (groundstate/) */
    if (S && (S.ri !== ri || S.gen !== this.R.terrain.genN || S.uni !== this.uni)) {
      this.free();
      S = null;
    } /* a new map size or a new world: start clean */
    if (!S) {
      this.on = false;
      if (!on && !fc)
        return;
      S = this.alloc(ri);
    }
    if (on) {
      this.centre(Y.pos[0], Y.pos[2]);
      this.feet(P, dt);
    }
    else if (fc)
      this.centre(fc[0], fc[1]);
    this.shots(P);
    if (fc)
      GS.stamps(this, P, dt);
    this.run(P, dt);
    this.on = S.n > 0;
  }
  /* the window recentres in whole occupancy cells once the player is a fifth of it from the middle: the map is shifted by a copy, the strip that comes in is cleared */
  centre(cx, cz) {
    const S = this.st, cell = S.L / 32;
    if (!Number.isFinite(S.ox)) {
      S.ox = Math.round(cx / cell) * cell;
      S.oz = Math.round(cz / cell) * cell;
      return;
    }
    const dx = cx - S.ox, dz = cz - S.oz;
    if (Math.abs(dx) < S.L * .2 && Math.abs(dz) < S.L * .2)
      return;
    const sx = Math.round(dx / cell), sz = Math.round(dz / cell), N = S.N, k = N / 32, tx = sx * k, tz = sz * k, cc = gl.getParameter(gl.COLOR_CLEAR_VALUE);
    target(S.B);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(cc[0], cc[1], cc[2], cc[3]);
    const x0 = Math.max(0, tx), x1 = Math.min(N, N + tx), y0 = Math.max(0, tz), y1 = Math.min(N, N + tz);
    if (x1 > x0 && y1 > y0) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.A.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.B.fb);
      gl.blitFramebuffer(x0, y0, x1, y1, x0 - tx, y0 - tz, x1 - tx, y1 - tz, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    }
    else {
      S.top = 0;
      S.bot = 0;
      S.n = 0;
    } /* moved clean out of the window: nothing is left */
    const t = S.A;
    S.A = S.B;
    S.B = t;
    S.ox += sx * cell;
    S.oz += sz * cell;
    const o = S.occ, w = new Uint32Array(32);
    for (let r = 0; r < 32; r++) {
      const s = r + sz;
      if (s < 0 || s > 31)
        continue;
      const b = o[s];
      w[r] = sx >= 32 || sx <= -32 ? 0 : sx >= 0 ? b >>> sx : (b << -sx) >>> 0;
    }
    S.occ = w;
  }
  /* what the ground under a foot does with it (GE_PRINT_MAT), or null where it takes no print */
  ground(P, x, z) {
    const M = GE_PRINT_MAT, c = this.R.terrain.cellAt(x, z), id = this.R.terrain.ID ? this.R.terrain.ID[c] : 0, h = this.R.terrain.heightAt(x, z), sea = !!this.R.water.seaBase, du = this.R.water.WD ? this.R.water.WD[c * 4] : 0;
    if (du > .02 || (sea && h < -.05))
      return M.seabed; /* under the sea or a stream: a firm wet bed; nothing seeps in, it is under water already */
    const gs = this.R.groundstate ? this.R.groundstate.printGround(P, x, z) : undefined;
    if (gs !== undefined)
      return gs; /* v181: snow lying from a snowfall (groundstate/) */
    const rain = P.weather === 'Rain' || P.weather === 'Storm' || (this.R.groundstate && this.R.groundstate.wetAt(x, z) > .5), swash = sea && h < (this.R.renderer.swH ?? .5) * 1.15 + .35, k = GE_PRINT_ID[id], bh = P.beachH ?? 4.5; /* swash: as high as the waves run up the beach */
    if (id === 0) {
      const n = this.R.player.nAt(x, z, this.pn || (this.pn = [0, 1, 0])), sl = 1 - n[1]; /* the Auto rules, as the terrain shader applies them */
      if (sl > (P.rockSlope ?? .36) + .03)
        return null;
      if (h > (P.snowH ?? 95) && sl < .45)
        return M.snow;
      if (sea && h < bh)
        return swash || rain ? (h < (this.R.renderer.swH ?? .5) * .6 + .15 ? M.shore : M.wetSand) : M.sand;
      if (this.fresh(x, z))
        return M.mud;
      if (sea && h < bh + 3)
        return M.dune;
      return rain ? M.wetGrass : M.grass;
    }
    switch (k) {
      case 'beach': return swash || rain ? (h < (this.R.renderer.swH ?? .5) * .6 + .15 ? M.shore : M.wetSand) : M.sand;
      case 'desert': return rain ? M.wetSand : M.sand;
      case 'dirtmud': return rain || this.fresh(x, z) ? M.mud : M.dirt;
      case 'soil': return rain ? M.mud : M.dirt;
      case 'grass': return rain ? M.wetGrass : M.grass;
      case undefined: return null;
      default: return M[k] || null;
    }
  }
  /* fresh water within two cells (a river or lake bank) */
  fresh(x, z) {
    const N = GE_N, WD = this.R.water.WD, OC = this.R.terrain.OC;
    if (!WD)
      return false;
    const c = this.R.terrain.cellAt(x, z), i = c % N, j = (c - i) / N;
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++) {
        const u = i + a, v = j + b;
        if (u < 0 || v < 0 || u >= N || v >= N)
          continue;
        const q = v * N + u;
        if (WD[q * 4] > .05 && !(this.R.water.seaBase && OC && OC[q]))
          return true;
      }
    return false;
  }
  /* one print: queued for this frame's stamp pass; its cells are marked so the terrain shader looks there; prints that settle keep their rectangle a while */
  rect(x, z, R, pad) {
    const S = this.st, N = S.N, tx = S.tx, i0 = Math.floor((x - R - S.ox) / tx + N / 2) - pad, i1 = Math.ceil((x + R - S.ox) / tx + N / 2) + pad, j0 = Math.floor((z - R - S.oz) / tx + N / 2) - pad, j1 = Math.ceil((z + R - S.oz) / tx + N / 2) + pad;
    return i1 <= 0 || j1 <= 0 || i0 >= N || j0 >= N ? null : [Math.max(0, i0), Math.max(0, j0), Math.min(N, i1), Math.min(N, j1)];
  } /* a print's rectangle in map texels, for the current window */
  push(x, z, a, sz, type, depth, side, m) {
    const S = this.st, N = S.N, R = sz * .75 + depth * 2 + .06, r = this.rect(x, z, R, 3);
    if (!r)
      return;
    S.q.push({ x, z, a, sz, type, depth, side, m, R });
    S.n++;
    S.made++;
    S.top = Math.max(S.top, m.rim * depth * (1 + .5 * m.lumpy) * (1 + 2 * m.kick) + .002);
    S.bot = Math.min(S.bot, -(depth * 1.2 + .002));
    const cell = S.L / 32, D = R + .35, c0 = Math.max(0, Math.floor((x - D - S.ox) / cell + 16)), c1 = Math.min(31, Math.floor((x + D - S.ox) / cell + 16)), r0 = Math.max(0, Math.floor((z - D - S.oz) / cell + 16)), r1 = Math.min(31, Math.floor((z + D - S.oz) / cell + 16));
    let bits = 0;
    for (let q = c0; q <= c1; q++)
      bits |= 1 << q;
    for (let q = r0; q <= r1; q++)
      S.occ[q] |= bits;
    if (m.settle > 0) {
      S.act.push({ m, t: m.settle, x, z, R });
      if (S.act.length > 32)
        S.act.shift();
    }
  }
  /* a boot print beside the line of travel (left and right in turn), turned out a little, its depth from the ground and the pace */
  foot(P, x, z, fx, fz, side, mul) {
    const k = P.printSize ?? 1.5, s = .29 * k, g = .2 * s * side, /* v189: printSize; 1 = the old 29 cm boot */ px = x + fz * g, pz = z - fx * g, m = this.ground(P, px, pz), id = this.R.terrain.ID ? this.R.terrain.ID[this.R.terrain.cellAt(px, pz)] : 0, Y = this.R.player.ply;
    this.R.events.emit('footstep', { at: [+px.toFixed(2), +this.R.terrain.heightAt(px, pz).toFixed(2), +pz.toFixed(2)], code: id, layer: GE_MATS[id] || 'Auto', ground: m ? m.name : null, speed: Y ? +Math.hypot(Y.vel[0], Y.vel[2]).toFixed(2) : 0 }); /* every stride, on any ground (a print is made or not); sound will pick the footstep by this material code. Strides are found by the footprint system, so this needs footprints on */
    if (!m)
      return;
    this.push(px, pz, Math.atan2(fx, fz) + side * .07 + (geRnd() - .5) * .06, s, 1, m.depth * (P.printDepth ?? 1) * k * mul * (.9 + .2 * geRnd()), side, m);
  }
  /* the player's feet: a print every stride along the ground walked (longer strides when running), both feet on landing from a fall; none while swimming or off the ground */
  feet(P, dt) {
    const S = this.st, Y = this.R.player.ply, p = Y.pos, ms = Y.ms, foot = p[1] - GP_HALF - GP_R, h = this.R.terrain.heightAt(p[0], p[2]), fx = -Math.sin(Y.yaw), fz = -Math.cos(Y.yaw);
    const down = !!(ms && ms.grounded) && !Y.swim && foot - h < .15;
    if (!down) {
      if (S.lx != null)
        S.air = true;
      S.lx = null;
      S.vy = Y.vel[1];
      return;
    }
    if (S.lx == null) {
      S.lx = p[0];
      S.lz = p[2];
      S.acc = .3;
      if (S.air && S.vy < -4) {
        const k = clamp(-S.vy / 8, 1, 1.8);
        this.foot(P, p[0], p[2], fx, fz, 1, k);
        this.foot(P, p[0], p[2], fx, fz, -1, k);
      }
      S.air = false;
      return;
    }
    const dx = p[0] - S.lx, dz = p[2] - S.lz, d = Math.hypot(dx, dz);
    if (d < 1e-4)
      return;
    if (d > 4) {
      S.lx = p[0];
      S.lz = p[2];
      return;
    } /* a teleport, not a walk */
    const sp = Math.hypot(Y.vel[0], Y.vel[2]), step = clamp(.62 + (sp - 1.4) * .09, .62, 1.05), mul = 1 + .2 * clamp((sp - 6) / 4, 0, 1), ux = dx / d, uz = dz / d;
    let x = S.lx, z = S.lz, rem = d;
    while (S.acc + rem >= step) {
      const need = step - S.acc;
      x += ux * need;
      z += uz * need;
      rem -= need;
      S.acc = 0;
      this.foot(P, x, z, fx, fz, S.side, mul);
      S.side = -S.side;
    }
    S.acc += rem;
    S.lx = p[0];
    S.lz = p[2];
  }
  /* balls on soft ground: a dent where they land, a groove while they roll */
  shots(P) {
    const A = this.R.player.balls, S = this.st;
    if (!A || !A.length || !S)
      return;
    let k = 0;
    for (const b of A) {
      const p = b.p, r = b.r, h = this.R.terrain.heightAt(p[0], p[2]);
      if (p[1] - r > h + .04) {
        b.prL = null;
        continue;
      }
      if (Math.abs(p[0] - S.ox) > S.L * .5 || Math.abs(p[2] - S.oz) > S.L * .5)
        continue;
      const m = this.ground(P, p[0], p[2]);
      if (!m) {
        b.prL = null;
        continue;
      }
      const w = Math.min(2 * r * .7, 1.2), dep = m.depth * (P.printDepth ?? 1) * clamp(r / .3, .3, 1.4) * .6;
      if (!b.prL) {
        b.prL = [p[0], p[2]];
        this.push(p[0], p[2], 0, w, 0, dep * clamp(-b.v[1] / 6, .6, 1.6), 1, m);
        k++;
        continue;
      }
      const dx = p[0] - b.prL[0], dz = p[2] - b.prL[1], d = Math.hypot(dx, dz), sp = Math.max(.03, w * .18);
      if (d < sp)
        continue;
      const n = Math.min(Math.floor(d / sp), 8);
      for (let i = 1; i <= n; i++)
        this.push(b.prL[0] + dx * i * sp / d, b.prL[1] + dz * i * sp / d, Math.atan2(dx, dz), w, 0, dep, 1, m);
      b.prL = [b.prL[0] + dx * n * sp / d, b.prL[1] + dz * n * sp / d];
      if (++k > 12)
        break;
    }
  }
  /* the GPU side: stamp the queued prints (16 a pass), then let recent ones settle; each pass draws only the prints' rectangles and is copied back over them */
  run(P, dt) {
    const S = this.st, PP = this.progs, N = S.N;
    for (const a of S.act)
      a.t -= dt;
    if (S.act.length)
      S.act = S.act.filter(a => a.t > 0);
    if (!S.q.length && !(S.act.length && P.printSettle !== false))
      return;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(emptyVAO);
    const win = [S.ox, S.oz, S.L, N], R = S.R, draw = (prog, uni, dst, rects) => {
      R.fill(0);
      const n = Math.min(rects.length, 32);
      for (let i = 0; i < n; i++)
        R.set(rects[rects.length - n + i], i * 4);
      geUse(prog, { ...uni, uR: { v4: R }, uN: N });
      target(dst);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    };
    while (S.q.length) {
      const b = S.q.splice(0, 16);
      for (let i = 0; i < b.length; i++) {
        const s = b[i], m = s.m;
        S.sa.set([s.x, s.z, s.a, s.sz], i * 4);
        S.sb.set([s.type, s.depth, s.side, m.lumpy], i * 4);
        S.sc.set([m.rim, m.edge, m.tread, m.kick], i * 4);
      }
      const rects = b.map(s => this.rect(s.x, s.z, s.R, 0)).filter(Boolean);
      if (!rects.length)
        continue;
      draw(S.uni ? PP.stampU : PP.stamp, { uPrev: { tex: S.A.tex }, sA: { v4: S.sa }, sB: { v4: S.sb }, sC: { v4: S.sc }, uCount: { i: b.length }, uWin: win }, S.B, rects);
      draw(PP.copy, { uSrc: { tex: S.B.tex } }, S.A, rects);
    }
    if (S.act.length && P.printSettle !== false) {
      const G = new Map();
      for (const a of S.act) {
        const r = this.rect(a.x, a.z, a.R, 3);
        if (!r)
          continue;
        if (!G.has(a.m))
          G.set(a.m, []);
        G.get(a.m).push(r);
      } /* each ground settles its own way */
      const acc = S.rAcc || (S.rAcc = {});
      for (const [m, rects] of G) {
        const ips = m.tan > 0 ? (m.tan < .8 ? 150 : 110) : 30;
        acc[m.name] = Math.min((acc[m.name] || 0) + dt * ips, 4);
        const n = Math.floor(acc[m.name]);
        acc[m.name] -= n;
        const u = { uPrev: { tex: S.A.tex }, uRx: [m.tan * S.tx, m.rate, m.seep / ips, m.tan > 0 ? 1 : 0] };
        for (let i = 0; i < n; i++) {
          draw(PP.relax, u, S.B, rects);
          draw(PP.copy, { uSrc: { tex: S.B.tex } }, S.A, rects);
        }
      }
    }
    gl.bindVertexArray(quadVAO);
  }
  /* the Report: whether the map can exist here, what is in it, and what the ground under the player does */
  line() {
    const P = state.game_engine.fx, S = this.st, Y = this.R.player.ply;
    if (P.prints === false || P.onPrints === false)
      return 'footprints: off';
    if (!EXT_CBF)
      return 'footprints: not on this device (no float render targets)';
    const m = Y && Y.on ? this.ground(P, Y.pos[0], Y.pos[2]) : null;
    return `footprints: ${S ? `${S.made} made, ${S.n} in the map (${S.N} px over ${S.L} m, ${S.uni ? 'unified' : 'footprints only'})` : 'none yet (made when the player walks)'} · drawn ${this.on ? 'yes' : 'no'} · size ${P.printSize ?? 1.5}, contrast ${P.printShow ?? 2} · ${Y && Y.on ? 'player on ' + (m ? m.name : 'ground that takes no print') + (Y.ms && Y.ms.grounded ? '' : ', in the air') : 'player not in use'}`;
  }
  /* the terrain's uniforms (nothing while there are no prints) */
  uniforms(P) {
    const S = this.st;
    if (!S || !this.on)
      return {};
    return { uPr: { tex: S.A.tex }, uPrO: [S.ox, S.oz, S.L, S.tx], uPrH: [S.top, S.bot, GE_PRINT_STEPS[S.ri], S.L * .5 + 16], uPrM: { u4: S.occ }, uPrU: S.uni ? 1 : 0, uPrS: P.printShow ?? 2 };
  }
}
Predator.forward('decals', { prTick: 'tick', prU: 'uniforms', prGround: 'ground', prFree: 'free' }); /* the engine's old method names, usable from load (see Predator.forward) */
