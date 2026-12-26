/* =====================================================================
   Predator Engine · water · is the sea mirror needed? (water/pe_mirror_need.js): class MirrorNeedSystem (MirrorNeed). v205.
   The planar reflection draws the whole world a second time, upside down, for the sea to mirror. Only the sea reads it, and it was drawn even when no sea was on
   screen (in a forest, on a road, behind a hill). This says, before it is drawn, which part of the picture the sea can cover:
     MirrorNeed.rect(X)   null: no sea in sight, no mirror this frame. Else [x0,y0,x1,y1] (0 to 1): the part of the screen with sea in it, with a margin for the
                          waves' bending of the reflection; the mirror is drawn (scissored) only there.
   How: every ground block that holds sea, and boxes of open sea round the map as far as the mirror is used (3 km), are tested against the view, and against what
   hides them (renderer/pe_hidden.js: hills, houses, thick cloud). A box counts as seen unless it is certain that it is not, so the mirror is never missing;
   should the test ever be a frame late, the sea shows the sky's reflection for that frame, as it does with the mirror off.
   Cost: some hundred box tests on the CPU, no GPU work. Setting mirrorSeen (group Performance); off = always, whole picture, as before v205. Command: mirror.
   ===================================================================== */
class MirrorNeedSystem extends PESystem {
  static key = 'mirrorNeed';
  static needs = ['terrain', 'water'];
  static uses = ['hidden', 'planet', 'commands'];
  constructor() {
    super('water.mirrorNeed', { label: 'Sea mirror: only when, and where, the sea is on screen', file: 'water/pe_mirror_need.js', groups: ['Performance'] });
    this.src = null; /* the ground blocks the boxes were made from */
    this.br = -1;
    this.boxes = [];
    this.pt = Array.from({ length: 8 }, () => [0, 0, 0]);
    this.last = null; /* the last answer */
    this.frames = 0;
    this.skipped = 0;
  }
  init(R) {
    this.R = R;
    if (R.commands)
      R.commands.on('mirror', () => this.stats(), 'mirror: which part of the picture the sea mirror was drawn for');
  }
  /* the boxes: [x0,y0,z0,x1,y1,z1,state for Hidden.ask, 1 = past the map] */
  build(B, sea, br) {
    const T = this.R.terrain, S = T.size, L = this.boxes = [], sag = d => br ? d * d / (2 * br) : 0;
    const N = GE_N, at = i => (i / N - .5) * S;
    for (let c = 0; c < 256; c++) {
      const q = c * 4;
      if (sea[q] >= 0)
        L.push([at(sea[q] - 1), -2 - sag(S * .71), at(sea[q + 2] - 1), at(sea[q + 1] + 2), 2, at(sea[q + 3] + 2), {}, 0]);
    }
    /* the open sea past the map: small boxes near it, larger ones further out, as far as the mirror is used on a planet; four great slabs on a flat world */
    const ring = (C, from, to) => {
      const n = Math.round(to / C);
      for (let j = -n; j < n; j++)
        for (let i = -n; i < n; i++) {
          const x0 = i * C, z0 = j * C, x1 = x0 + C, z1 = z0 + C;
          if (x0 >= -from && x1 <= from && z0 >= -from && z1 <= from)
            continue;
          L.push([x0, -2 - sag(Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1)))), z0, x1, 2, z1, {}, 1]);
        }
    };
    ring(S / 4, S / 2, S * 1.5);
    ring(S * .75, S * 1.5, S * .75 * Math.ceil(Math.max(3000 + S, S * 2.25) / (S * .75)));
    if (!br) {
      const f = 1e5, s = S * 1.5;
      L.push([-f, -2, -f, f, 3, -s, {}], [-f, -2, s, f, 3, f, {}], [-f, -2, -s, -s, 3, s, {}], [s, -2, -s, f, 3, s, {}]);
    }
  }
  rect(X) {
    const r = this.last = this.find(X);
    this.frames++;
    this.skipped += r ? 0 : 1;
    return r;
  }
  find(X) {
    const T = this.R.terrain, W = this.R.water, H = this.R.hidden, K = T.bk, br = this.R.planet && this.R.planet.bendR || 0;
    if (!K || !K.sea || (W.uw && W.uw.under))
      return [0, 0, 1, 1];
    if (this.src !== K.B || this.br !== br) {
      this.src = K.B;
      this.br = br;
      this.build(K.B, K.sea, br);
    }
    const M = X.VP, e = X.eye, pl = FXR.planes(M);
    const PT = this.pt;
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    const put = (u, v) => {
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
    };
    for (const b of this.boxes) {
      if (br && b[7] && Math.hypot(Math.max(b[0] - e[0], 0, e[0] - b[3]), e[1], Math.max(b[2] - e[2], 0, e[2] - b[5])) > 3000)
        continue;
      let out = false;
      for (const p of pl)
        if (p[0] * (p[0] > 0 ? b[3] : b[0]) + p[1] * (p[1] > 0 ? b[4] : b[1]) + p[2] * (p[2] > 0 ? b[5] : b[2]) + p[3] < 0) {
          out = true;
          break;
        }
      if (out || (H && H.ask(b[6], b[0], b[1], b[2], b[3], b[4], b[5])))
        continue;
      /* its place on screen: the corners, and where its edges come through the plane 1 m in front of the camera */
      for (let c = 0; c < 8; c++) {
        const x = b[c & 1 ? 3 : 0], y = b[c & 2 ? 4 : 1], z = b[c & 4 ? 5 : 2], Q = PT[c];
        Q[0] = M[0] * x + M[4] * y + M[8] * z + M[12];
        Q[1] = M[1] * x + M[5] * y + M[9] * z + M[13];
        Q[2] = M[3] * x + M[7] * y + M[11] * z + M[15];
      }
      for (let c = 0; c < 8; c++) {
        const Q = PT[c];
        if (Q[2] >= 1)
          put(Q[0] / Q[2], Q[1] / Q[2]);
        for (let k = 1; k < 8; k <<= 1) {
          const O = PT[c ^ k];
          if (c & k || (Q[2] >= 1) === (O[2] >= 1))
            continue;
          const f = (1 - Q[2]) / (O[2] - Q[2]);
          put(Q[0] + (O[0] - Q[0]) * f, Q[1] + (O[1] - Q[1]) * f);
        }
      }
    }
    const m = .05, k = v => Math.min(1, Math.max(0, v * .5 + .5));
    return x1 < x0 ? null : [Math.max(0, k(x0) - m), Math.max(0, k(y0) - m), Math.min(1, k(x1) + m), Math.min(1, k(y1) + m)];
  }
  /* v212: can any water be on screen? The sea by the last answer, lakes and rivers by the blocks in view. true while not known (water/sea_fft.js rests its waves on it) */
  inSight(P) {
    const K = this.R.terrain.bk, W = this.R.water;
    if (P.mirrorSeen === false || !K || this.frames < 2 || this.last !== null || W.uw && W.uw.under)
      return true;
    for (let c = 0; c < 256; c++)
      if (K.wet[c] && K.vis[c])
        return true;
    return false;
  }
  stats() {
    const r = this.last;
    return { boxes: this.boxes.length, sea: !!r, partOfPicture: r ? +((r[2] - r[0]) * (r[3] - r[1])).toFixed(2) : 0, skippedFrames: this.skipped, ofFrames: this.frames };
  }
  line() {
    const s = this.stats();
    return `sea mirror: ${s.sea ? 'drawn for ' + Math.round(s.partOfPicture * 100) + '% of the picture' : 'no sea in sight, not drawn'}; left out in ${s.skippedFrames} of ${s.ofFrames} frames`;
  }
}
Predator.auto(MirrorNeedSystem, 'MirrorNeed');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { mirrorSeen: { v: true, label: 'Sea mirror: draw it only when, and where, the sea is on screen (off = always, the whole picture)' },
  farWater: { v: true, label: 'Open sea far off: only the foam and streaks that can show are worked out (off = all of it, everywhere)' },
  bedSkip: { v: true, label: 'Sea bed under deep water: plain colour and light when seen from above it (never while you are under water)' },
  bedDepth: { v: 40, min: 15, max: 200, step: 5, label: 'Sea bed: metres of water looked through before it goes plain', when: P => P.bedSkip !== false } });
