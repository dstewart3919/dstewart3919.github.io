/* =====================================================================
   @after engine/volcano/volcano_shared.js
   Predator Engine · volcano · the volcano island (volcano/volcano_world.js). From the volcano-lavaflow-ocean demo (src/volcano/world.js). v198. A world for the engine's generator: a steep cone with a breached crater, a lava channel winding down the
   seaward flank, a low cliff at the end of it, and a shallow shelf in front for the new land to grow on. The rest of the coast is beach and rock.
   It joins the engine's list of worlds (GE_WORLDS); the engine's own erosion, climate, plants and coast finishing then run on it as on any other world.
   How it hooks in: the generator calls composeT() twice, once when the heights are in and once when the materials are chosen. The first call here writes the
   heights, the second paints the volcanic ground and clears the plants along the flow.
   ===================================================================== */
if (!GE_WORLDS.includes(VOLC_WORLD))
  GE_WORLDS.push(VOLC_WORLD);
/* metres. The simulated square (x0,z0,size) holds the whole island, so the crater can run over on every side, and lines up with the terrain grid (span / 256 = 2.5 m), so new land can be handed back cell for cell */
const VOLC = { span: 640, depth: 34, cx: -30, cz: -90, coast: 185, rim: 26, bowl: 14, x0: -270, z0: -300, size: 480, half: 7.5, cut: 6, saddles: [-1.75, 2.35], path: null };
/* the channel's centre line, t = 0 in the crater, 1 at the cliff */
function volcPath(t) {
  const z = VOLC.cz + 8 + t * (VOLC.coast - 3), k = Math.min(1, t * 5) * (1 - t * .35);
  return [VOLC.cx + k * (17 * Math.sin(t * 7.4) + 6 * Math.sin(t * 15 + 1.3)), z];
}
function volcHeight(x, z, s, D) {
  const u = x / 320, v = z / 320, dx = x - VOLC.cx, dz = z - VOLC.cz, rc = Math.hypot(dx, dz), an = Math.atan2(dx, dz); /* an = 0 toward the lava's coast */
  const south = geSS(1.05, .45, Math.abs(an)), wob = 1 + (.42 - .3 * south) * (geFbm(u * 2.6 + 5, v * 2.6 + 3, s, 4) - .45), t = 1 - rc * wob / VOLC.coast;
  const cliff = Math.max(south, geSS(.42, .52, geFbm(Math.cos(an) * 1.7 + 5, Math.sin(an) * 1.7 + 9, s + 7, 3)));
  let e;
  if (t > 0) {
    const rg = 1 - Math.abs(2 * geFbm(u * 6 + 11, v * 6 + 7, s + 3, 4) - .9);
    e = 100 * Math.pow(t, 1.5) + t * 13 * (rg - .5) + cliff * 8.5 * geSS(0, .035, t) + (1 - cliff) * 5 * geSS(0, .3, t);
  }
  else
    e = -(cliff * 5.5 + (1 - cliff) * 1.5) * geSS(0, .035, -t) - (D - 6) * Math.pow(geSS(.02, .72, -t), 1.25);
  if (rc < VOLC.rim * 1.35) {
    const rim = 9 + 100 * Math.pow(1 - VOLC.rim / VOLC.coast, 1.5) - 2, fl = rim - VOLC.bowl, b = fl + VOLC.bowl * geSS(VOLC.rim * .5, VOLC.rim * .98, rc);
    e = b + (e - b) * geSS(VOLC.rim * .98, VOLC.rim * 1.35, rc);
  }
  /* two saddles in the rim, west and north-east: a strong eruption runs over there first */
  if (rc < VOLC.rim * 2)
    for (const a of VOLC.saddles) {
      const d = Math.atan2(Math.sin(an - a), Math.cos(an - a)) / .3;
      e -= 4.8 * Math.exp(-d * d) * geSS(VOLC.rim * .7, VOLC.rim * .95, rc) * geSS(VOLC.rim * 2, VOLC.rim * 1.3, rc);
    }
  return e;
}
function volcBuild(G, P) {
  const N = GE_N, S = P.span, D = P.oceanDepth, s = P.seed, E = new Float32Array(N * N), X = i => ((i + .5) / N - .5) * S;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      E[j * N + i] = volcHeight(X(i), X(j), s, D);
  const raw = Float32Array.from(E);
  G.erodeStep(P, E, s, 9000, 2.5); /* may stop here: on a rebuild the engine runs the erosion on a worker and comes back */
  /* the rain cuts gullies, but must not fill the crater or wear the sea cliff away: those are kept as drawn */
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = j * N + i, rc = Math.hypot(X(i) - VOLC.cx, X(j) - VOLC.cz), k = Math.max(geSS(VOLC.rim * 2.2, VOLC.rim * 1.3, rc), geSS(16, 9, raw[c]), .35);
      E[c] += (raw[c] - E[c]) * k;
    }
  const at = (x, z) => {
    const a = clamp((x / S + .5) * N - .5, 0, N - 2), b = clamp((z / S + .5) * N - .5, 0, N - 2), i = a | 0, j = b | 0, f = a - i, g = b - j, c = j * N + i;
    return (E[c] * (1 - f) + E[c + 1] * f) * (1 - g) + (E[c + N] * (1 - f) + E[c + N + 1] * f) * g;
  };
  /* the channel's bed: never uphill, cut a little into the flank; the lip of the crater stands above its floor, so the lake fills before it runs over */
  const M = 200, pt = [], bed = [];
  let lo = 1e9;
  for (let k = 0; k <= M; k++) {
    const q = volcPath(k / M);
    pt.push(q);
    if (k > M * .1)
      lo = Math.min(lo, at(q[0], q[1]) - VOLC.cut); /* the rim itself is cut through */
    bed.push(lo);
  }
  /* through the crater's rim: a notch down to the lip, then with the flank */
  const lip = VOLC.lip = at(VOLC.cx, VOLC.cz) + 2.6;
  let run = lip;
  for (let k = 0; k <= M; k++)
    bed[k] = run = Math.min(run - .02, k / M < .1 ? lip - k * .13 : bed[k]);
  const RD = G.RD || new Float32Array(N * N).fill(99), RC = G.RC = new Float32Array(N * N), dist = VOLC.dist = new Float32Array(N * N).fill(999);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X(i), z = X(j), c = j * N + i, rc = Math.hypot(x - VOLC.cx, z - VOLC.cz);
      let b = 1e9, bk = 0;
      if (Math.abs(x - VOLC.cx) < 70 && z > VOLC.cz - 10)
        for (let k = 0; k <= M; k++) {
          const d = (x - pt[k][0]) * (x - pt[k][0]) + (z - pt[k][1]) * (z - pt[k][1]);
          if (d < b) {
            b = d;
            bk = k;
          }
        }
      const d = Math.sqrt(b);
      dist[c] = d;
      if (E[c] > -12)
        RC[c] = 1; /* no beach smoothing on the rock coast in front of the flow */
      if (d < 30 && rc > VOLC.rim * .55 && bk < M) {
        const dn = d / VOLC.half, tg = bed[bk] + 3.4 * Math.min(dn * dn, 1.6) + 3 * Math.max(dn - 1.25, 0), k = geSS(1.5, 2.6, dn);
        E[c] = Math.min(E[c], tg) * (1 - k) + E[c] * k; /* only ever cut, never built up */
        RD[c] = Math.min(RD[c], dn);
      }
      const south = z > VOLC.cz + 60 && Math.abs(x - VOLC.cx) < 150;
      if (!south && !(RC[c] && d < 60))
        RC[c] = 0;
    }
  G.RD = RD;
  VOLC.path = { pt, bed };
  for (let c = 0; c < N * N; c++)
    G.H[c] = Math.max(0, E[c] + D);
}
function volcPaint(G, P) {
  const N = GE_N, S = P.span, s = P.seed, D = P.oceanDepth, X = i => ((i + .5) / N - .5) * S, V = GE_MATS.indexOf('Volcanic'), SC = GE_MATS.indexOf('Scree / gravel');
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = j * N + i, x = X(i), z = X(j), e = G.H[c] - D, rc = Math.hypot(x - VOLC.cx, z - VOLC.cz), n = geFbm(x * .035 + 3, z * .035 + 9, s + 81, 3) - .44, d = VOLC.dist ? VOLC.dist[c] : 999;
      const hot = d < 26 + 34 * n || rc < 78 + 60 * n, shore = z > VOLC.cz + 90 && Math.abs(x - VOLC.cx) < 95 + 60 * n && e < 9;
      if (!hot && !shore && e < 58 + 40 * n)
        continue;
      G.ID[c] = rc > 40 && d > 14 && n > .13 ? SC : V;
      if (G.BIO)
        G.BIO[c] = 0;
      for (let k = 0; k < 4; k++)
        G.PL[c * 4 + k] = 0;
      G.PL2[c * 4] = 0;
      G.PL2[c * 4 + 1] = 0;
    }
}
{
  const gen = Predator.hook('generate'), comp = Predator.hook('composeT');
  Predator.hook('generate', function (P) {
    this._volc = P.world === VOLC_WORLD ? 1 : 0;
    return gen.call(this, P);
  });
  Predator.hook('composeT', function (P) {
    if (this._volc === 1) {
      this._volc = 2;
      volcBuild(this, P);
    }
    else if (this._volc === 2) {
      this._volc = 3;
      volcPaint(this, P);
    }
    return comp.call(this, P);
  });
}
GE_PRESETS['Volcano island: lava into the ocean'] = { world: VOLC_WORLD, seed: 7, span: 640, oceanDepth: 34, hour: 19.1, camMode: GE_CAM[0], tx: -30, tz: 84, ty: 3, camDist: 118, pitch: 9, orbit: .42, autoOrbit: 0, seaModel: GE_SEAS[1], seaForce: 3, fog: .12, windSpeed: 7, wind: -160, waveH: .45, autoExpKey: .22,
  orbFx: 'Off (plain material)', onEffect: false, floaters: false, lavaSet: 'Moon and planet surface', erosion: .2, lapse: .08, rockSet: 'Granite rock face', rockMix: 'Boulders', plantMix: true, treeSpread: .8, props: false, falls: false };
