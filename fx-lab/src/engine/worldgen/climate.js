/* Predator Engine · worldgen · climate and biomes: temperature and moisture maps, then the plants and ground they decide (moved here from terrain in v112) */
Object.assign(GameEngine, {
  /* Two maps, kept in the spare channels of the ground-plants texture: temperature (falls with height, warm and cool patches, plus what was painted) and moisture
     (wetter by the sea, beside rivers and on slopes the wind climbs; drier inland and in the lee). After the climate layer of SamG-Coder's SmartCoreScene1 (MIT). */
  climate(P) {
    const N = GE_N, S = this.S, cell = S / N, HW = this.HW, TMP = this.TMP, WET = this.WET, OC = this.OC, RD = this.RD, s = P.seed, PL2 = this.PL2, sd = this.SD || (this.SD = new Float32Array(N * N)), bw = this.baseWater;
    for (let c = 0; c < N * N; c++)
      sd[c] = bw ? (OC[c] ? 0 : 1e4) : 30;
    if (bw) {
      for (let j = 1; j < N; j++)
        for (let i = 1; i < N - 1; i++) {
          const c = j * N + i;
          sd[c] = Math.min(sd[c], sd[c - 1] + 1, sd[c - N] + 1, sd[c - N - 1] + 1.41, sd[c - N + 1] + 1.41);
        }
      for (let j = N - 2; j >= 0; j--)
        for (let i = N - 2; i > 0; i--) {
          const c = j * N + i;
          sd[c] = Math.min(sd[c], sd[c + 1] + 1, sd[c + N] + 1, sd[c + N + 1] + 1.41, sd[c + N - 1] + 1.41);
        }
    }
    const wa = P.wind * Math.PI / 180, wi = Math.round(Math.cos(wa) * 5), wj = Math.round(Math.sin(wa) * 5);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const c = j * N + i, u = (i + .5) / N * 2 - 1, v = (j + .5) / N * 2 - 1, e = Math.max(HW[c], 0), ia = clamp(i + wi, 0, N - 1), ja = clamp(j + wj, 0, N - 1), ib = clamp(i - wi, 0, N - 1), jb = clamp(j - wj, 0, N - 1);
        const T = P.seaTemp - P.lapse * e + (geFbm(u * 1.7 + 40, v * 1.7 + 12, s + 31, 3) - .44) * 2 * P.tempVar + this.TO[c] + (this.seasonT || 0);
        const oro = clamp((Math.max(HW[ja * N + ia], 0) - Math.max(HW[jb * N + ib], 0)) / 45, -.35, .35) * P.rainShadow, wr = RD ? 1 - geSS(1.5, 10, RD[c]) : 0;
        const W = clamp(P.rain + (geFbm(u * 2.1 + 7, v * 2.1 + 19, s + 37, 4) - .47) * .6 - .22 * clamp(sd[c] * cell / (S * .3), 0, 1) + .4 * wr + oro + .12 * Math.min(e / 120, 1) + this.WO[c], 0, 1);
        TMP[c] = T;
        WET[c] = W;
        PL2[c * 4 + 2] = clamp((T + 15) / 55, 0, 1) * 255;
        PL2[c * 4 + 3] = W * 255;
      }
  },
  /* what grows where: each cell the climate still owns (not painted by hand, not a road shoulder) takes the ground texture and the plants its warmth and rain call for */
  biomes(P, plants) {
    const N = GE_N, S = this.S, cell = S / N, HW = this.HW, ID = this.ID, PL = this.PL, PL2 = this.PL2, BIO = this.BIO, RD = this.RD, s = P.seed, sea = this.baseWater, bh = sea ? P.beachH : 0;
    for (let j = 2; j < N - 2; j++)
      for (let i = 2; i < N - 2; i++) {
        const c = j * N + i;
        if (!BIO[c])
          continue;
        const e = HW[c], sl = (Math.abs(HW[c + 1] - HW[c - 1]) + Math.abs(HW[c + N] - HW[c - N])) / (2 * cell), u = (i + .5) / N * 2 - 1, v = (j + .5) / N * 2 - 1, rd = RD ? RD[c] : 99;
        let id = 0, co = 0, br = 0, bu = 0, sp = 0, gr = 0, fl = 0;
        if (sea && e < .2) {
          if (e < -1.2 && e > -10 && geFbm(u * 7, v * 7, s + 70, 3) > .5)
            sp = 200;
        }
        else if (sea && e < bh + 3.2 && !(this.RC && this.RC[c] > .5)) {
          if (e > bh + .5) {
            gr = 65;
            bu = e > bh + 1.6 ? 22 : 0;
          }
        } /* beach and the sand-and-grass band above it: the mapping rules draw these */
        else {
          const jt = geH(i, j, s + 5) - .5, T = this.TMP[c] + jt * 1.4 + (geFbm(u * 11, v * 11, s + 61, 2) - .37) * 3, W = this.WET[c] + jt * .05 + (geFbm(u * 13 + 5, v * 13, s + 63, 2) - .37) * .12, n1 = geFbm(u * 5 + 2, v * 5 + 6, s + 50, 4);
          if (T < -7)
            id = 15;
          else if (T < -1.5)
            id = 5;
          else if (T < 3) {
            id = n1 > .6 ? 5 : 12;
            if (id === 12) {
              gr = 110;
              bu = 20;
            }
          }
          else if (W > .78 && sl < .07 && e < bh + 16 && T > 8) {
            id = 11;
            gr = 215;
            bu = 80;
            br = 30;
          }
          else if (T < 10) {
            if (W < .34) {
              id = 9;
              gr = 140;
              bu = 30;
            }
            else {
              id = 13;
              co = 215;
              gr = 90;
              bu = 25;
            }
          }
          else if (T < 19) {
            if (W < .26) {
              id = 9;
              gr = 160;
              bu = 90;
            }
            else if (W < .5) {
              id = n1 > .5 ? 8 : 2;
              gr = 255;
              fl = id === 8 ? 95 : 0;
              br = id === 8 ? 25 : 50;
              bu = 35;
            }
            else if (W < .8) {
              id = 3;
              br = 190;
              co = 45;
              bu = 60;
              gr = 120;
            }
            else {
              id = 10;
              br = 225;
              bu = 120;
              gr = 180;
            }
          }
          else if (W < .2) {
            id = 14;
            bu = 10;
          }
          else if (W < .42) {
            id = 9;
            gr = 150;
            bu = 110;
            br = 12;
          }
          else if (W < .68) {
            id = n1 > .55 ? 8 : 2;
            gr = 255;
            fl = id === 8 ? 95 : 0;
            br = 55;
            bu = 45;
          }
          else {
            id = 10;
            br = 235;
            bu = 130;
            gr = 190;
          }
          if (sl > .5 && sl < .8 && n1 > .46) {
            id = 17;
            co *= .2;
            br *= .2;
            gr *= .3;
            fl = 0;
          }
          if (sl > .8 || rd < 2.5)
            co = br = bu = 0;
          if (sl > .95)
            gr = fl = 0;
          if (rd > 1.4 && rd < 4.5)
            bu = Math.max(bu, 150);
        }
        ID[c] = id;
        if (plants) {
          PL[c * 4] = co;
          PL[c * 4 + 1] = br;
          PL[c * 4 + 2] = bu;
          PL[c * 4 + 3] = sp;
          PL2[c * 4] = gr;
          PL2[c * 4 + 1] = fl;
        }
      }
    if (this.wgBiomes)
      this.wgBiomes(P, plants); /* erosion-aware ground and cliff rock (worldgen/terrain_rules.js) */
    if (plants)
      for (const r of this.roads)
        this.roadVerge(P, r);
  },
  applyClimate(P, plants) {
    if (!this.H || !this.TMP)
      return;
    this.climate(P);
    this.biomes(P, plants);
    this.dT = true;
    this.dPl = true;
    if (plants)
      this.dScatter = this.time + .2;
  },
});
