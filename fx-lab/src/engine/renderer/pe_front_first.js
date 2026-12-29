/* =====================================================================
   Predator Engine · renderer · what lies in front is drawn first (renderer/pe_front_first.js): class FrontFirstSystem (FrontFirst). v221.
   The ground's shader is the dearest one there is, and on a road most of its work was painted over: first by the road, then by the car standing on it.
   Road   its solid middle (not the soft edges, which let the ground through) goes into the depth buffer before the ground, with its distance; the ground's shader then never runs under it.
          The road's own colour is drawn after the ground, as before. Where land stands in front of the road the land still wins, by depth.
          It also hides road behind road (over a crest the far side's white edge line showed through the near side), and a bridge now has its own distance: it had
          that of the valley under it, and the anti-aliasing drew its lines double in motion.
   Car    drawn before the ground, the plants and the road, not after them: nothing behind it is shaded. From inside (cockpit) its windows are see-through, so there it stays last.
   Settings (group Performance): roadFirst, carFirst. Command: frontfirst.
   ===================================================================== */
class FrontFirstSystem extends PESystem {
  static key = 'frontFirst';
  static needs = ['core', 'roads', 'texcomp'];
  static uses = ['vehicles', 'camera', 'commands', 'glstate'];
  constructor() {
    super('renderer.frontFirst', { label: 'Road and car drawn before the ground under them', file: 'renderer/pe_front_first.js', groups: ['Performance'] });
    this.car = false;
    this.road = false;
    this.one = null;
  }
  init(R) {
    this.R = R;
    const S = this, prev = R.core.hook('passVehicles');
    if (prev)
      R.core.hook('passVehicles', function (X) { /* the car's own pass, unless it is in the picture already */
        if (!S.car)
          return prev.call(this, X);
      });
    if (R.commands)
      R.commands.on('frontfirst', () => this.line(), 'frontfirst: is the road, and the car, drawn before the ground');
  }
  /* called by the world pass (terrain/render.js) with an empty depth buffer, before the ground */
  draw(X) {
    const { P, U, fin, geoOn } = X;
    this.car = this.road = false;
    if (!fin || !geoOn)
      return;
    if (P.carFirst !== false)
      this.carNow(P, U);
    if (P.roadFirst !== false && P.onRoads !== false && P.onTerrain !== false)
      this.roadNow(U);
  }
  carNow(P, U) {
    const V = this.R.vehicles, C = this.R.camera;
    if (!V || !V.carOn || C && C.rigCur && C.rigCur.interior)
      return;
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    V.draw(P, U, false);
    this.car = true;
  }
  /* the stretches of road that no other road lies on or under: where two overlap, the first copy would hide the lines of the lower one. Worked out once for a road mesh */
  single(R) {
    if (this.one && this.one.of === R.vao)
      return this.one;
    if (this.one) {
      gl.deleteVertexArray(this.one.vao);
      gl.deleteBuffer(this.one.ib);
    }
    const V = R.V || [], I = R.I || [], M = Math.floor(I.length / 24), X = new Float32Array(M * 4), out = []; /* a stretch = the 24 indices between two rows of five points: its middle, half width, place along the road */
    let L = 0, road = 0;
    const no = new Int32Array(M), len = [];
    for (let m = 0; m < M; m++) {
      const a = I[m * 24] * 8, b = a + 32, c = a + 40;
      if (m && I[m * 24] !== I[m * 24 - 24] + 5) {
        len[road++] = L;
        L = 0;
      }
      X[m * 4] = (V[a] + V[b] + V[c] + V[c + 32]) / 4;
      X[m * 4 + 1] = (V[a + 1] + V[b + 1] + V[c + 1] + V[c + 33]) / 4;
      X[m * 4 + 2] = Math.hypot(V[b] - V[a], V[b + 1] - V[a + 1]) / 2;
      X[m * 4 + 3] = L;
      no[m] = road;
      L += Math.hypot(V[c + 16] - V[a + 16], V[c + 17] - V[a + 17]);
    }
    len[road] = L;
    for (let m = 0; m < M; m++) {
      const x = X[m * 4], z = X[m * 4 + 1], w = X[m * 4 + 2];
      let free = true;
      for (let q = 0; q < M && free; q++) {
        const dx = X[q * 4] - x, dz = X[q * 4 + 1] - z, r = w + X[q * 4 + 2] + 2.5;
        if (dx * dx + dz * dz > r * r)
          continue;
        const s = Math.abs(X[q * 4 + 3] - X[m * 4 + 3]);
        free = no[q] === no[m] && Math.min(s, len[no[m]] - s) < r * 1.7; /* its own neighbours, also over the join of a closed road */
      }
      if (free)
        for (let k = m * 24; k < m * 24 + 24; k++)
          out.push(I[k]);
    }
    const vao = gl.createVertexArray(), ib = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.vb);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(out), gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    R.V = R.I = null;
    this.one = { of: R.vao, vao, ib, n: out.length, left: M - out.length / 24 };
    return this.one;
  }
  roadNow(U) {
    const W = this.R.roads, R = W.road, pr = this.R.core.programs.road;
    if (!R || !R.n || !pr || !this.R.texcomp.matT2 || !pr.u)
      return;
    const S1 = this.single(R);
    if (!S1.n)
      return;
    geUse(pr, U);
    if (!pr.u.uRdDepth)
      return;
    const S = this.R.glstate, cm = S && S.colorMaskNow() || gl.getParameter(gl.COLOR_WRITEMASK);
    gl.colorMask(false, false, false, true); /* the distance alone: the road's colour is blended over it later and keeps it */
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.POLYGON_OFFSET_FILL); /* a small push toward the eye, the same as the road's own colour gets now (roads/roads.js), so the two lie at the same depth */
    gl.polygonOffset(0, -6);
    gl.uniform1f(pr.u.uRdDepth, 2);
    gl.bindVertexArray(S1.vao);
    gl.drawElements(gl.TRIANGLES, S1.n, gl.UNSIGNED_INT, 0);
    gl.uniform1f(pr.u.uRdDepth, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(cm[0], cm[1], cm[2], cm[3]);
    gl.bindVertexArray(quadVAO);
    this.road = true;
  }
  line() {
    return 'drawn before the ground: ' + ([this.road && 'the road', this.car && 'the car'].filter(Boolean).join(' and ') || 'nothing') + (this.one ? ` (${this.one.left} stretches of road overlap another and are left out)` : '');
  }
}
Predator.auto(FrontFirstSystem, 'FrontFirst');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { roadFirst: { v: true, label: 'Road drawn before the ground, so the ground under it is not worked out (off = the ground first, painted over)' },
  carFirst: { v: true, label: 'Car drawn before what is behind it (off = after it)' } });
