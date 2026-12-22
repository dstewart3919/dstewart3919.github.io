/* Predator Engine · worldgen · the world from a seed: heights, coast, rivers, materials and plants (split from ge_world.js in v99; erosion.js and climate.js beside it) */
Object.assign(GameEngine, {
  generate(P) {
    const N = GE_N, D = P.oceanDepth, s = P.seed, H = this.H = new Float32Array(N * N), ID = this.ID = new Uint8Array(N * N), SRC = this.SRC = new Float32Array(N * N), PL = this.PL = new Uint8Array(N * N * 4), PL2 = this.PL2 = new Uint8Array(N * N * 4), W0 = new Float32Array(N * N * 4), wi = GE_WORLDS.indexOf(P.world);
    this.S = P.span;
    this.WD = null;
    this.RC = null;
    this.rel = null;
    const U = i => (i + .5) / N * 2 - 1, E = new Float32Array(N * N), RD = new Float32Array(N * N).fill(99);
    const bst = P.beachSteep || 0, shelf = e => e > -8 && e < 10 ? (e > 0 ? 10 * Math.pow(e / 10, 1.9 - 1.2 * bst) : -8 * Math.pow(-e / 8, 1.6 - .9 * bst)) : e; /* coastal shelf: land flattens toward the waterline and the sea stays shallow for a while */
    const spring = (u, v, r = 1.6, k = 1) => {
      const ci = (u + 1) / 2 * N - .5, cj = (v + 1) / 2 * N - .5;
      for (let j = Math.floor(cj - r); j <= cj + r; j++)
        for (let i = Math.floor(ci - r); i <= ci + r; i++)
          if (i > 1 && j > 1 && i < N - 2 && j < N - 2 && Math.hypot(i - ci, j - cj) <= r)
            SRC[j * N + i] = k;
    };
    /* carve a river corridor along a path. bed(t) = bed height, over = also raise ground to the corridor (true) or only cut (false) */
    const carve = (pt, bed, w, over, wet) => {
      const M = 220, px = [], pz = [];
      for (let k = 0; k <= M; k++) {
        const q = pt(k / M);
        px.push(q[0]);
        pz.push(q[1]);
      }
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j);
          let bd = 1e9, bk = 0;
          for (let k = 0; k <= M; k += 2) {
            const d = (u - px[k]) * (u - px[k]) + (v - pz[k]) * (v - pz[k]);
            if (d < bd) {
              bd = d;
              bk = k;
            }
          }
          const dn = Math.sqrt(bd) / w;
          if (dn > 14)
            continue;
          const c = j * N + i, t = bk / M, tg = bed(t) + 1.3 * Math.min(dn * dn, 1) + Math.max(dn - 1, 0) * .8;
          let h = tg + (E[c] - tg) * geSS(2, 14, dn);
          if (!over(t))
            h = Math.min(h, E[c]);
          E[c] = h;
          RD[c] = Math.min(RD[c], dn);
          if (dn < 1 && t < .97)
            W0[c * 4] = Math.max(W0[c * 4], wet);
        }
    };
    if (wi === 0) {
      const peak = 96, Lc = [-.18, -.14], rl = .072, Lh = 72, ang = .62 + ((s % 7) - 3) * .05, dx = Math.cos(ang), dz = Math.sin(ang), tf = .36, hb = 16, SW = [-.36, .44], HL = [.42, -.36];
      /* a volcano with a crater lake in the north-west, a range of hills in the east, rolling lowland between them, a marsh in the south-west and two islets off the coast */
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), r = Math.hypot(u * 1.02, v * .95) * (1 + .55 * (geFbm(u * 1.6 + 5, v * 1.6 + 3, s, 4) - .5)) - .06 * (geFbm(u * 5 + 1, v * 5 + 8, s + 2, 3) - .44), m = 1 - geSS(.3, .96, r), t = (m - .3) / .7;
          let e;
          if (t < 0)
            e = -D * geSS(0, .43, -t) + Math.exp(-((u - .76) * (u - .76) + (v + .6) * (v + .6)) / .0045) * (D + 11) + Math.exp(-((u + .8) * (u + .8) + (v - .56) * (v - .56)) / .003) * (D + 8);
          else {
            const wu = u + .22 * (geFbm(u * 1.4 + 31, v * 1.4 + 17, s + 21, 3) - .5), wv = v + .22 * (geFbm(u * 1.4 + 3, v * 1.4 + 41, s + 22, 3) - .5), rg = (1 - Math.abs(2 * geFbm(wu * 2.1 + 11, wv * 2.1 + 7, s + 3, 5) - 1)) * (.9 + .2 * (1 - Math.abs(2 * geFbm(wu * 5.3 + 2, wv * 5.3 + 9, s + 5, 3) - 1))), ms = Math.exp(-((u - Lc[0]) * (u - Lc[0]) + (v - Lc[1]) * (v - Lc[1])) / .15), hl = Math.exp(-((u - HL[0]) * (u - HL[0]) + (v - HL[1]) * (v - HL[1])) / .06), sb = .88 * Math.exp(-((u - SW[0]) * (u - SW[0]) + (v - SW[1]) * (v - SW[1])) / .022);
            e = t * 6 + Math.pow(t, 1.15) * (20 * rg + peak * ms * (.5 + .62 * rg * rg) + 34 * hl * (.45 + .6 * rg)) + (geFbm(u * 9, v * 9, s + 9, 3) - .5) * 3 * t;
            e = e * (1 - sb) + 3.4 * sb;
          }
          E[j * N + i] = e;
        }
      this.erodeStep(P, E, s, 24000, 3);
      const RC = this.RC = new Float32Array(N * N), RBK = this.rockBankFn ? this.rockBankFn(P, E) : null; /* terrain/terrain_fixes.js: the rock bank's soft step */
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), c = j * N + i, e0 = E[c];
          let e = shelf(e0);
          /* a real shore is either a smooth beach or a low, nearly vertical rock face: stretches of this coast (chosen by a slow noise round the island, never the marsh) get the rock bank */
          const an = Math.atan2(v, u), kr = geSS(.5, .58, geFbm(Math.cos(an) * 1.9 + 5, Math.sin(an) * 1.9 + 9, s + 77, 3) / .875) * geSS(.24, .36, Math.hypot(u - SW[0], v - SW[1]));
          if (kr > 0 && e0 > -12 && e0 < 40) {
            const bank = 3.4 + 2.2 * geFbm(u * 7 + 3, v * 7 + 1, s + 78, 2), er = RBK ? RBK(c, e0, bank) : e0 > .25 ? e0 + bank : e0 * 1.7 - .5;
            e += (er - e) * kr;
            RC[c] = kr;
          }
          const ds = Math.hypot(u - SW[0], v - SW[1]);
          if (ds < .2 && e > .3 && e < 2.6) {
            const pk = geFbm(u * 26, v * 26, s + 44, 3);
            if (pk < .4) {
              e -= .55 * (1 - ds / .2);
              W0[c * 4] = .3;
            }
          } /* pools standing in the marsh */
          const dl = Math.hypot(u - Lc[0], v - Lc[1]);
          if (dl < rl)
            e = Lh - .9 - 3.5 * (1 - (dl / rl) * (dl / rl));
          else if (dl < rl * 1.8) {
            const k = geSS(rl, rl * 1.8, dl);
            e = (Lh + 1.5) * (1 - k) + Math.max(e, Lh + 1.5) * k;
          }
          E[c] = e;
          if (dl < rl * 1.1 && e < Lh - .7)
            W0[c * 4] = Lh - .7 - e;
        }
      carve(t => {
        const l = rl * .9 + t * 1.04, m = Math.sin(t * 7 + s) * .045 * Math.sqrt(t);
        return [Lc[0] + dx * l - dz * m, Lc[1] + dz * l + dx * m];
      }, t => t < tf ? Lh - .9 - t / tf * 6 : t < tf + .012 ? Lh - 6.9 - (t - tf) / .012 * (Lh - 6.9 - hb) : t < tf + .07 ? hb - 2.2 : hb - (t - tf - .07) / (1 - tf - .07) * (hb + 1.2), .016, t => t < tf + .08, .3);
      const S2 = [HL[0] - .03, HL[1] + .02], e2 = E[Math.floor((S2[1] + 1) / 2 * N) * N + Math.floor((S2[0] + 1) / 2 * N)];
      carve(t => {
        const m = Math.sin(t * 6 + s * 2) * .04;
        return [S2[0] + .24 * t + m, S2[1] - .62 * t];
      }, t => e2 - 1.5 - t * (e2 - .3), .013, t => false, .2);
      if (this.craterFix)
        this.craterFix(P, E, W0, Lc, rl, Lh); /* terrain/terrain_fixes.js: the crater lake's water measured after the river is cut */
      spring(Lc[0], Lc[1], 2.2, this.craterSpring ? this.craterSpring(P) : 1);
      spring(S2[0], S2[1]);
      for (let c = 0; c < N * N; c++)
        H[c] = Math.max(0, E[c] + D);
      this.isl = { Lc, rl, ang };
    }
    else if (wi === 1) {
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), xc = .25 * Math.sin(v * 2.6 + s), dxx = Math.abs(u - xc), hv = 30 - (v + 1) * 10 - 9 * geSS(.08, .1, v);
          let e = hv + Math.pow(dxx, 1.5) * 95 + (geFbm(u * 4, v * 4, s, 5) - .5) * 12 * geSS(.05, .4, dxx) - 1.8 * (1 - geSS(0, .035, dxx));
          e *= geSS(1, .84, Math.max(Math.abs(u), Math.abs(v)));
          E[j * N + i] = e;
          H[j * N + i] = Math.max(0, e);
          RD[j * N + i] = dxx / .03;
          if (dxx < .03 && Math.abs(v) < .8)
            W0[(j * N + i) * 4] = .3;
        }
      if (P.erosion > 0) {
        const E0 = Float32Array.from(E);
        this.erodeStep(P, E, s, 0, -1e30);
        for (let c = 0; c < N * N; c++) {
          const k = geSS(1.3, 3.5, RD[c]);
          E[c] = E0[c] + (E[c] - E0[c]) * k;
          H[c] = Math.max(0, E[c]);
        }
      }
      spring(.25 * Math.sin(-.86 * 2.6 + s), -.86, 2.2);
    }
    else if (wi === 2) {
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j);
          let e = (geFbm(u * 2.2 + 3, v * 2.2 + 8, s, 5) - .5) * 150 * geSS(1, .7, Math.hypot(u, v)) - 10;
          e = e < 0 ? Math.max(-D, e * D / 22) : e * .9 + (geFbm(u * 8, v * 8, s + 4, 3) - .5) * 3;
          E[j * N + i] = e;
        }
      this.erodeStep(P, E, s, 18000, 3);
      for (let c = 0; c < N * N; c++) {
        E[c] = shelf(E[c]);
        H[c] = Math.max(0, E[c] + D);
      }
    }
    else if (wi === 4) {
      /* Falls circuit (for the racer and the waterfalls): a horseshoe of cliffs round a basin lake in the north, three rivers running off the plateau over
         the rim, and rolling lowland to the south for the road. The land is shaped and eroded first; the basin, the cliff, the lake and the channels are cut
         afterwards, so the rain never wears the cliff into a slope. */
      const B = [0, -.15], rb = .32, rl = .15, LK = 7, cw = .006, ss = geSS;
      const rim = th => rb + .012 * Math.sin(th * 7 + s) + .01 * (geFbm(Math.cos(th) * 2 + 4, Math.sin(th) * 2 + 1, s + 31, 3) - .5);
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), r = Math.hypot(u * .93, v * .9) * (1 + .16 * (geFbm(u * 1.5 + 5, v * 1.5 + 3, s, 4) - .5)), t = 1 - ss(.72, .98, r);
          const land = -3 + 15 * Math.pow(t, .6) + 5 * (geFbm(u * 2.4 + 1, v * 2.4 + 7, s + 2, 4) - .5) * t + 1.5 * (geFbm(u * 9, v * 9, s + 9, 3) - .5) * t, band = (1 - ss(-.26, .05, v)) * ss(0, .25, t), plat = 58 + 9 * (geFbm(u * 2 + 11, v * 2 + 3, s + 5, 4) - .5) + 6 * ss(-.3, -.75, v);
          E[j * N + i] = r >= .98 ? -3 - (D - 3) * ss(.98, 1.15, r) : land + (Math.max(land, plat * Math.min(1, t * 3)) - land) * band;
        }
      this.erodeStep(P, E, s, 22000, 3);
      const ang = [235, 270, 305].map(a => a * Math.PI / 180), lipH = [];
      /* the basin: inside the rim the ground drops to the lake's shore; the step is one or two cells wide, so it stands as a cliff */
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), c = j * N + i, dx = u - B[0], dz = v - B[1], dB = Math.hypot(dx, dz), th = Math.atan2(dz, dx), R = rim(th);
          const floor = LK + 1.2 + 2.2 * ss(rl, R, dB) + .6 * (geFbm(u * 12, v * 12, s + 12, 2) - .5), k = ss(R - .004, R + .01, dB);
          let e = E[c];
          if (dB < R + .01)
            e = floor + (Math.max(e, floor) - floor) * k;
          if (dB < rl) {
            const q = dB / rl;
            e = LK - .6 - 4.2 * (1 - q * q) + .4 * (geFbm(u * 14, v * 14, s + 13, 2) - .5);
            W0[c * 4] = Math.max(0, LK - .3 - e);
          }
          E[c] = e;
        }
      /* a channel cut along a path: bed(t) metres, half-width w (uv), marked in the river map so roads bridge it */
      const chan = (pt, bed, w, wet) => {
        const M = 160, P2 = [];
        for (let k = 0; k <= M; k++)
          P2.push(pt(k / M));
        for (let j = 0; j < N; j++)
          for (let i = 0; i < N; i++) {
            const u = U(i), v = U(j);
            let bd = 1e9, bk = 0;
            for (let k = 0; k <= M; k++) {
              const d = (u - P2[k][0]) ** 2 + (v - P2[k][1]) ** 2;
              if (d < bd) {
                bd = d;
                bk = k;
              }
            }
            const dn = Math.sqrt(bd) / w;
            if (dn > 3.5)
              continue;
            const c = j * N + i, tg = bed(bk / M) + 1.1 * Math.min(dn * dn, 1) + Math.max(dn - 1, 0) * 1.4;
            if (tg < E[c]) {
              E[c] = tg;
            }
            RD[c] = Math.min(RD[c], dn);
            if (dn < 1 && wet)
              W0[c * 4] = Math.max(W0[c * 4], wet);
          }
      };
      ang.forEach((a, q) => {
        const R = rim(a), lip = [B[0] + Math.cos(a) * (R + .006), B[1] + Math.sin(a) * (R + .006)], st = [B[0] + Math.cos(a) * (R + .2), B[1] + Math.sin(a) * (R + .2)];
        const hS = E[Math.floor((st[1] + 1) / 2 * N) * N + Math.floor((st[0] + 1) / 2 * N)], hL = E[Math.floor((lip[1] + 1) / 2 * N) * N + Math.floor((lip[0] + 1) / 2 * N)], top = Math.min(hS, hL) - 1.6;
        lipH.push(top);
        chan(t => {
          const m = Math.sin(t * 5 + q * 2) * .018 * Math.sin(Math.PI * t);
          return [st[0] + (lip[0] - st[0]) * t - Math.sin(a) * m, st[1] + (lip[1] - st[1]) * t + Math.cos(a) * m];
        }, t => top + 1.4 * (1 - t), cw * (1.3 + .25 * q), .25);
        spring(st[0], st[1], 1.6 + .3 * q);
        /* the plunge: a short channel from the foot of the fall to the lake */
        const f0 = [B[0] + Math.cos(a) * (R - .012), B[1] + Math.sin(a) * (R - .012)], f1 = [B[0] + Math.cos(a + .05) * (rl - .01), B[1] + Math.sin(a + .05) * (rl - .01)];
        chan(t => [f0[0] + (f1[0] - f0[0]) * t, f0[1] + (f1[1] - f0[1]) * t], t => LK + .4 - 1.4 * t, .007, .2);
      });
      /* the outlet: from the lake south to the sea */
      chan(t => {
        const m = Math.sin(t * 6 + s) * .05 * Math.sqrt(t);
        return [B[0] + .02 + m + t * .07, B[1] + rl - .01 + t * (.98 - B[1] - rl)];
      }, t => LK - .9 - t * (LK + 1.5), .01, .25);
      for (let c = 0; c < N * N; c++) {
        const e = E[c] > -8 && E[c] < 10 ? shelf(E[c]) : E[c];
        E[c] = e;
        H[c] = Math.max(0, e + D);
      }
      this.fc = { B, rb, rl, rim, ang, LK };
    }
    else if (wi === 5) {
      /* v180 Desert (base is land): rolling sand with fields of dunes (a gentle windward side and a steep slip face, crests across the wind), flat-topped mesas
         and buttes with a second terrace, and one oasis pool fed by a spring. Only the mesas keep the rain's gullies: the dunes stay crisp */
      const ang = .5 + (s % 5) * .22, ca = Math.cos(ang), sa = Math.sin(ang), O = [-.22 + .08 * Math.sin(s), .28 + .06 * Math.cos(s * 1.7)], ro = .06, MS = new Float32Array(N * N);
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), c = j * N + i, dO = Math.hypot(u - O[0], v - O[1]);
          const swell = 14 + 9 * (geFbm(u * 1.3 + 2, v * 1.3 + 5, s, 4) - .5), wq = u * ca + v * sa + .18 * (geFbm(u * 2 + 11, v * 2 + 3, s + 1, 3) - .5), ph = wq * 9 + 2.5 * geFbm(u * 1.1 + 7, v * 1.1 + 1, s + 2, 3), f = ph - Math.floor(ph);
          let d = f < .78 ? f / .78 : (1 - f) / .22;
          d = d * d * (3 - 2 * d); /* windward ramp, then the slip face */
          const field = geSS(.36, .62, geFbm(u * 1.5 + 20, v * 1.5 + 9, s + 3, 4)), dune = d * (4 + 5 * geFbm(u * 5 + 1, v * 5 + 4, s + 4, 3)) * field;
          const m = geFbm(u * 2.1 + 7, v * 2.1 + 3, s + 11, 4) + .12 * geFbm(u * 7 + 5, v * 7 + 2, s + 12, 2) - .06, keep = geSS(ro * 1.4, ro * 3.2, dO), t1 = geSS(.54, .565, m) * keep, t2 = geSS(.62, .635, m) * keep, mesa = t1 * (26 + 10 * geFbm(u * 3 + 4, v * 3 + 6, s + 13, 2)) + t2 * 13;
          let e = swell + mesa + dune * (1 - t1) + (geFbm(u * 14, v * 14, s + 9, 2) - .5) * .8;
          MS[c] = geSS(.49, .54, m) * keep;
          if (dO < ro * 2.2) {
            const q = Math.min(dO / ro, 1), bowl = 6.2 - 4.2 * (1 - q * q), k = geSS(ro * .9, ro * 2.2, dO);
            e = bowl * (1 - k) + e * k;
          }
          e *= geSS(1, .86, Math.max(Math.abs(u), Math.abs(v)));
          E[c] = e;
        }
      if (P.erosion > 0) {
        const E0 = Float32Array.from(E);
        this.erodeStep(P, E, s, 0, -1e30);
        for (let c = 0; c < N * N; c++) {
          const k = .15 + .85 * MS[c];
          E[c] = E0[c] + (E[c] - E0[c]) * k;
        }
      }
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const c = j * N + i, dO = Math.hypot(U(i) - O[0], U(j) - O[1]);
          if (dO < ro * 1.15 && E[c] < 5.6)
            W0[c * 4] = 5.6 - E[c];
          H[c] = Math.max(0, E[c]);
        }
      spring(O[0], O[1], 1.6);
      this.oasis = O;
    }
    else if (wi === 6) {
      /* v180 Swamp (base is water): a wide, low, wet island barely above the sea, hummocks and a few higher wooded islands, many standing pools,
         and creeks winding out to the coast. The low ground is not eroded (the erosion floor is above it) */
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), r = Math.hypot(u, v) * (1 + .45 * (geFbm(u * 1.6 + 5, v * 1.6 + 3, s, 4) - .5)) - .05 * (geFbm(u * 6 + 1, v * 6 + 8, s + 2, 3) - .44), t = geSS(.96, .62, r);
          const land = 3.7 + 1.5 * (geFbm(u * 4 + 3, v * 4 + 8, s + 5, 4) - .4) + .5 * (geFbm(u * 16, v * 16, s + 7, 2) - .5) + 7 * geSS(.6, .8, geFbm(u * 2.3 + 9, v * 2.3 + 4, s + 6, 4));
          E[j * N + i] = t > 0 ? land * t + (-2.5) * (1 - t) : -2.5 - (D - 2.5) * geSS(1, 1.3, r);
        }
      this.erodeStep(P, E, s, 6000, 4.6);
      const ang0 = (s % 6) * 1.05;
      for (let q = 0; q < 3; q++) {
        const a = ang0 + q * 2.1, st = [Math.cos(a) * .12, Math.sin(a) * .12], dx = Math.cos(a + .3), dz = Math.sin(a + .3);
        carve(t => {
          const m = Math.sin(t * 9 + q * 2 + s) * .06 * Math.sqrt(t);
          return [st[0] + dx * t * .9 - dz * m, st[1] + dz * t * .9 + dx * m];
        }, t => 3.3 - t * 4.6, .012, t => false, .25);
        spring(st[0], st[1], 1.4);
      }
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), c = j * N + i;
          let e = E[c];
          if (e > 3.4 && e < 5.2 && RD[c] > 2.5) {
            const pk = geFbm(u * 15, v * 15, s + 44, 3);
            if (pk < .4) {
              e -= .7 * geSS(.4, .3, pk);
              W0[c * 4] = Math.max(W0[c * 4], .35);
            }
          } /* standing pools */
          E[c] = e;
          H[c] = Math.max(0, e + D);
        }
    }
    else if (wi === 7) {
      /* v180 Dead flesh (base is water): an island of swollen mounds (a sum of soft lumps) bound by raised veins and wrinkled skin, with dark pools
         in sunken bowls. Its colours come from the "Dead flesh" preset's ground textures, sky tints, fog and water colour */
      let rs = (s * 7919 + 17) >>> 0;
      const rnd = () => {
        rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0;
        return rs / 4294967296;
      }, B = [];
      for (let k = 0; k < 38; k++) {
        const a = rnd() * 6.2832, rr = Math.sqrt(rnd()) * .7;
        B.push([Math.cos(a) * rr, Math.sin(a) * rr, .05 + rnd() * .11, 7 + rnd() * 22]);
      }
      const PO = [];
      for (let k = 0; k < 4; k++) {
        const a = rnd() * 6.2832, rr = .15 + rnd() * .45;
        PO.push([Math.cos(a) * rr, Math.sin(a) * rr, .035 + rnd() * .025]);
      }
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), r = Math.hypot(u, v) * (1 + .35 * (geFbm(u * 1.8 + 5, v * 1.8 + 3, s, 4) - .5)), t = geSS(.95, .7, r);
          let bl = 0;
          for (const b of B) {
            const dd = ((u - b[0]) * (u - b[0]) + (v - b[1]) * (v - b[1])) / (b[2] * b[2]);
            if (dd < 9)
              bl += b[3] * Math.exp(-dd);
          }
          const wu = u + .15 * (geFbm(u * 2 + 31, v * 2 + 17, s + 21, 3) - .5), wv = v + .15 * (geFbm(u * 2 + 3, v * 2 + 41, s + 22, 3) - .5), v1 = Math.pow(1 - Math.abs(2 * geFbm(wu * 3.2 + 11, wv * 3.2 + 7, s + 3, 4) - 1), 9), v2 = Math.pow(1 - Math.abs(2 * geFbm(wu * 7.5 + 2, wv * 7.5 + 9, s + 5, 3) - 1), 12);
          const land = 3 + bl * (.85 + .3 * geFbm(u * 3, v * 3, s + 8, 3)) + 5 * v1 + 2.2 * v2 + 1.6 * (geFbm(u * 13, v * 13, s + 9, 3) - .5);
          E[j * N + i] = t > 0 ? land * t - 6 * (1 - t) : -6 - (D - 6) * geSS(.95, 1.25, r);
        }
      this.erodeStep(P, E, s, 14000, 3);
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const u = U(i), v = U(j), c = j * N + i;
          let e = shelf(E[c]);
          for (const p of PO) {
            const dp = Math.hypot(u - p[0], v - p[1]);
            if (dp < p[2] * 1.8) {
              const lv = 6;
              if (dp < p[2]) {
                e = lv - .8 - 3.2 * (1 - (dp / p[2]) * (dp / p[2]));
                W0[c * 4] = Math.max(W0[c * 4], lv - .4 - e);
              }
              else {
                const k = geSS(p[2], p[2] * 1.8, dp);
                e = (lv + 1.2) * (1 - k) + Math.max(e, lv + 1.2) * k;
              }
            }
          }
          E[c] = e;
          H[c] = Math.max(0, e + D);
        }
    }
    else {
      E.fill(-D);
    }
    /* starting materials and plants: the climate maps decide (temperature falls with height, rain follows the sea, rivers and the wind), exactly as "Apply climate" does later */
    this.RD = RD;
    this.BIO = new Uint8Array(N * N).fill(1);
    this.TO = new Float32Array(N * N);
    this.WO = new Float32Array(N * N);
    this.TMP = new Float32Array(N * N);
    this.WET = new Float32Array(N * N);
    this.roads = [];
    this.bridges = [];
    this.draft = null;
    this.RM = null;
    this.composeT(P);
    this.climate(P);
    this.biomes(P, true);
    if (wi === 0 && this.isl) {
      const { Lc, rl, ang } = this.isl, hs = P.span / 2, BIO = this.BIO, cell = P.span / N, HW = this.HW;
      for (let j = 2; j < N - 2; j++)
        for (let i = 2; i < N - 2; i++) {
          const c = j * N + i, u = U(i), v = U(j), dl = Math.hypot(u - Lc[0], v - Lc[1]); /* the crater is volcanic ground whatever the climate */
          if (dl < rl * 2.3 && geFbm(u * 9, v * 9, s + 81, 3) > .3 + .25 * dl / (rl * 2.3)) {
            ID[c] = 18;
            BIO[c] = 0;
            PL[c * 4] = PL[c * 4 + 1] = 0;
            PL[c * 4 + 2] *= .3;
            PL2[c * 4] *= .3;
            PL2[c * 4 + 1] = 0;
          }
        }
      /* ring road on the first contour above the beach, a track spiralling up to the crater, a boardwalk out over the water, and a lane to some fields */
      const ring = [], M = 120, rr = [];
      for (let a = 0; a < M; a++) {
        const th = a / M * 6.2832;
        let r = 1;
        for (; r > .15; r -= .008)
          if (this.hAt(Math.cos(th) * r * hs, Math.sin(th) * r * hs) >= P.beachH + 4.5)
            break;
        rr.push(r - .03);
      }
      for (let k = 0; k < 6; k++) {
        const q = rr.slice();
        for (let a = 0; a < M; a++)
          rr[a] = (q[(a + M - 2) % M] + q[(a + M - 1) % M] + q[a] * 2 + q[(a + 1) % M] + q[(a + 2) % M]) / 6;
      }
      if (this.wgRing)
        this.wgRing(P, rr, M, hs); /* the ring road kept clear of the swash zone (worldgen/terrain_rules.js) */
      for (let a = 0; a < M; a++) {
        const th = a / M * 6.2832;
        ring.push([Math.cos(th) * rr[a] * hs, Math.sin(th) * rr[a] * hs]);
      }
      this.roadAdd(P, ring, 0, 7.5, true);
      const cx = Lc[0] * hs, cz = Lc[1] * hs, a0 = ang + .6, sweep = 6.2832 - 1.2;
      let R0 = 1e9;
      for (const q of ring) {
        let da = Math.atan2(q[1] - cz, q[0] - cx) - a0;
        da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
        if (da < .06)
          R0 = Math.min(R0, Math.hypot(q[0] - cx, q[1] - cz));
      }
      if (R0 < 1e8) {
        const sp = [];
        for (let k = 0; k <= 110; k++) {
          const q = k / 110, th = a0 + q * sweep, rad = R0 + (rl * hs * 1.75 - R0) * (q * q * (3 - 2 * q));
          sp.push([cx + Math.cos(th) * rad, cz + Math.sin(th) * rad]);
        }
        this.roadAdd(P, sp, 1, 5, false);
      }
      const pa = Math.round(((ang + 3.3) / 6.2832 % 1 + 1) % 1 * M) % M, pq = ring[pa], pl = Math.hypot(pq[0], pq[1]), pier = [];
      for (let k = 0; k <= 24; k++) {
        const f = 1 + k / 24 * .5;
        pier.push([pq[0] * f, pq[1] * f]);
      }
      this.roadAdd(P, pier, 2, 4, false, 1.5);
      const fa = Math.round(((1.75) / 6.2832) * M) % M, fq = ring[fa], lane = [];
      for (let k = 0; k <= 20; k++) {
        const f = 1 - k / 20 * .42;
        lane.push([fq[0] * f + Math.sin(k * .5) * 6, fq[1] * f]);
      }
      this.roadAdd(P, lane, 3, 4.5, false);
      const fe = lane[lane.length - 1];
      for (let f = 0; f < 4; f++) {
        const fx = fe[0] + [-58, 34, -30, 62][f], fz = fe[1] + [-26, -44, 42, 30][f], rot = .5 + f * .4, ca = Math.cos(rot), sa = Math.sin(rot); /* ploughed fields beside the lane */
        for (let j = 2; j < N - 2; j++)
          for (let i = 2; i < N - 2; i++) {
            const c = j * N + i, x = U(i) * hs - fx, z = U(j) * hs - fz, lx = x * ca + z * sa, lz = z * ca - x * sa;
            if (Math.abs(lx) < 34 && Math.abs(lz) < 22 && BIO[c] && HW[c] > P.beachH + 1 && HW[c] < 40 && (ID[c] === 2 || ID[c] === 8 || ID[c] === 9 || ID[c] === 3)) {
              const sl = (Math.abs(HW[c + 1] - HW[c - 1]) + Math.abs(HW[c + N] - HW[c - N])) / (2 * cell);
              if (sl < .22) {
                ID[c] = 19;
                BIO[c] = 0;
                PL[c * 4] = PL[c * 4 + 1] = PL[c * 4 + 2] = 0;
                PL2[c * 4] = 0;
                PL2[c * 4 + 1] = 0;
              }
            }
          }
      }
    }
    if (wi === 4 && this.fc) {
      const { B, rim } = this.fc, hs = P.span / 2, A = a => a * Math.PI / 180, pts = [];
      /* the loop: round the basin under the falls (between the lake and the cliff), out to the east, down the long east straight (the kicker), a hairpin
         in the south-east, back west across the south and up the west side */
      for (let a = 158; a <= 382; a += 4) {
        const t = A(a), R = (rim(t) + this.fc.rl) / 2 + .012;
        pts.push([(B[0] + Math.cos(t) * R) * hs, (B[1] + Math.sin(t) * R) * hs]);
      }
      for (const q of [[.4, -.02], [.52, .1], [.55, .24], [.56, .38], [.55, .5], [.5, .6], [.42, .63], [.35, .58], [.33, .48], [.32, .38], [.22, .32], [.06, .36], [-.1, .46], [-.28, .52], [-.44, .46], [-.52, .32], [-.52, .16], [-.44, .03], [-.34, -.04]])
        pts.push([q[0] * hs, q[1] * hs]);
      this.roadAdd(P, pts, 0, 7.5, true);
    }
    this.coastFinish(P);
    this.roadMesh();
    for (let c = 0; c < N * N; c++)
      W0[c * 4 + 3] = 0;
    this.W0 = W0;
    this.waterStart();
    this.composeT(P);
    this.reliefBake(P);
    if (this.wgAfterBake)
      this.wgAfterBake(P);
    this.dPl = true;
    this.settle(P, wi === 3 ? 2 : 420);
    this.dScatter = 0;
    this.cSig = '';
  },
  /* Build the relief maps for the finished world. The beach and the river beds were smoothed after the erosion and stay smooth; under water the shader leaves the relief out. Two textures: (extra slope x, extra slope z, shade in hollows) and (worn, laid down, drained). */
  reliefBake(P) {
    const N = GE_N, r = this.rel;
    gl.activeTexture(gl.TEXTURE0);
    if (!this.relT) {
      const mk = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      this.relT = mk();
      this.relMT = mk();
    }
    if (!r) {
      gl.bindTexture(gl.TEXTURE_2D, this.relT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([0, 0, 1, 1]));
      gl.bindTexture(gl.TEXTURE_2D, this.relMT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      this.relInfo = '';
      this.relLow = null;
      return;
    }
    const t0 = performance.now(), n = r.n, WC = typeof WorldCache !== 'undefined' ? WorldCache : null, ck = WC ? WC.bakeKey(this, P) : null, hit = ck ? WC.bakeGet(ck, P) : null;
    let G, M; /* v180: the same land a second time: the bake comes from the world cache */
    if (hit) {
      G = hit.G;
      M = hit.M;
    }
    else {
      const cell = P.span / n, cl = P.span / N, hi = r.hi, low = r.low, HW = this.HW, RD = this.RD, bw = this.baseWater, bh = P.beachH, Bx = new Float32Array(N * N), Bz = new Float32Array(N * N), Mk = new Float32Array(N * N);
      /* the slope the shader already reads from the 256 grid, so the relief map holds only what is missing from it */
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const c = j * N + i, e = HW[c];
          Bx[c] = (low[j * N + Math.min(i + 1, N - 1)] - low[j * N + Math.max(i - 1, 0)]) / (2 * cl);
          Bz[c] = (low[Math.min(j + 1, N - 1) * N + i] - low[Math.max(j - 1, 0) * N + i]) / (2 * cl);
          Mk[c] = (RD ? geSS(1.1, 2.6, RD[c]) : 1) * (bw ? geSS(bh + 1.5, bh + 8, e) : 1);
        }
      const bx = TER.resize(Bx, N, n), bz = TER.resize(Bz, N, n), mk = TER.resize(TER.blur(Mk, N, 1.2), N, n), acc = TER.flow(TER.blur(hi, n, 1), n), ao = TER.occl(hi, n, cell), wb = TER.blur(r.wear, n, 1.5), db = TER.blur(r.dep, n, 1.5), kw = 1 / Math.max(TER.pct(wb, .995, 11), 1e-6), kd = 1 / Math.max(TER.pct(db, .995, 11), 1e-6), kf = 1 / Math.log(n * n * .02);
      G = new Float32Array(n * n * 4);
      M = new Uint8Array(n * n * 4);
      for (let y = 0; y < n; y++) {
        const ym = Math.max(y - 1, 0), yp = Math.min(y + 1, n - 1);
        for (let x = 0; x < n; x++) {
          const c = y * n + x, xm = Math.max(x - 1, 0), xp = Math.min(x + 1, n - 1), m = mk[c];
          G[c * 4] = clamp(((hi[y * n + xp] - hi[y * n + xm]) / ((xp - xm) * cell) - bx[c]) * m, -4, 4);
          G[c * 4 + 1] = clamp(((hi[yp * n + x] - hi[ym * n + x]) / ((yp - ym) * cell) - bz[c]) * m, -4, 4);
          G[c * 4 + 2] = 1 - (1 - ao[c]) * m;
          G[c * 4 + 3] = 1;
          M[c * 4] = Math.min(wb[c] * kw, 1) * m * 255;
          M[c * 4 + 1] = Math.min(db[c] * kd, 1) * m * 255;
          M[c * 4 + 2] = clamp(Math.log(acc[c]) * kf, 0, 1) * m * 255;
          M[c * 4 + 3] = 255;
        }
      }
    }
    /* the slope map's smaller copies are averaged here (a float texture cannot always make its own) */
    gl.bindTexture(gl.TEXTURE_2D, this.relT);
    for (let w = n, D = G, lv = 0;; lv++) {
      gl.texImage2D(gl.TEXTURE_2D, lv, gl.RGBA16F, w, w, 0, gl.RGBA, gl.FLOAT, D);
      if (w === 1)
        break;
      const h2 = w >> 1, pm = hit && hit.mips && hit.mips[lv], D2 = pm || new Float32Array(h2 * h2 * 4); /* v187: the smaller copies come with a bake made on a worker (core/pe_bg_jobs.js) */
      if (!pm)
        for (let y = 0; y < h2; y++)
          for (let x = 0; x < h2; x++) {
            const a = (2 * y * w + 2 * x) * 4, b = a + w * 4, o = (y * h2 + x) * 4;
            for (let q = 0; q < 4; q++)
              D2[o + q] = (D[a + q] + D[a + 4 + q] + D[b + q] + D[b + 4 + q]) * .25;
          }
      D = D2;
      w = h2;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.relMT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, M);
    gl.generateMipmap(gl.TEXTURE_2D);
    const sm = (A, ch) => {
      const o = new Float32Array(N * N), f = n / N;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          let s = 0;
          for (let b = 0; b < f; b++)
            for (let a = 0; a < f; a++)
              s += A[((j * f + b) * n + i * f + a) * 4 + ch];
          o[j * N + i] = s / (f * f * 255);
        }
      return o;
    };
    this.relLow = hit ? hit.relLow : { wear: sm(M, 0), dep: sm(M, 1), flow: sm(M, 2) }; /* the same maps on the 256 grid, for rules that run on the CPU */
    this.relInfo = hit ? hit.info + ' (from the world cache)' : `erosion ${n}\u00b2, ${Math.round(r.drops / 1000)}k drops, ${Math.round(r.ms + performance.now() - t0)} ms`;
    if (ck) {
      if (hit)
        WC.bakeHit(ck, performance.now() - t0);
      else
        WC.bakePut(ck, { G, M, relLow: this.relLow, info: this.relInfo }, performance.now() - t0, P);
    }
    this.rel = null;
    this.wcKey = null;
  }
});
