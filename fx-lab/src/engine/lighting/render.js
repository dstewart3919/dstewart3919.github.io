/* Predator Engine · lighting · from ge_render.js (split by system in v99) */
Object.assign(GameEngine, {
  /* pass 'sun shadow cascades' (lighting) */
  passShadows(X) {
    const { P, N, D, geoOn, F, wk, csm, G0, plants, SU } = X, NC = Predator.R.horizon ? Predator.R.horizon.drawn(P, X.NC) : X.NC; /* Replace far cascade (lighting/ge_horizon.js): the far one is not drawn */ /* footprints: this frame's prints and their settling (ge_prints.js) */
    const SZ = +P.shadowRes || 2048, TS = SZ >> 1;
    if (this.atlas.size !== SZ) { /* v218: the size is a setting: a new map, every cascade drawn again */
      this.atlas.dispose();
      this.atlas = FXR.shadowAtlas(SZ);
      this.shC = null;
      this.shS = null;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.atlas.fb);
    gl.viewport(0, 0, SZ, SZ);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.enable(gl.SCISSOR_TEST);
    if (!this.shC)
      this.shC = [];
    F.shDrawn = 0;
    F.spSh = 0;
    /* when a cascade is redrawn (setting shadowPolicy): the nearest one every frame, so the trees close by sway in the wind; the far ones stay baked until the sun
       moves or the camera has gone a fifth of their reach from where they were drawn; while the camera moves fast (riding the car) even the nearest one stays baked,
       until it too would no longer cover the view. Off: the performance director's fixed intervals, as before. */
    const pol = P.shadowPolicy !== false, eye = X.eye || [0, 0, 0], Ls = X.L || [0, 1, 0], SS = this.shS || (this.shS = []), le = this.shEye || eye, dtF = Math.max(this.lastDt || .016, .004);
    const spd = Math.hypot(eye[0] - le[0], eye[1] - le[1], eye[2] - le[2]) / dtF;
    this.shEye = eye.slice();
    this.shSpd = spd;
    const fast = spd > (P.shadowFastV ?? 20);
    const mirror = P.planar && this.baseWater && F.planar && !(Predator.R.ocean && Predator.R.ocean.active(P)); /* the water draws the scene again from below */
    for (let i = 0; i < NC && geoOn; i++) {
      const iv = F.shInt[i];
      if (pol && this.shC[i] && SS[i]) {
        const s = SS[i], moved = Math.hypot(eye[0] - s.e[0], eye[1] - s.e[1], eye[2] - s.e[2]), reach = (csm.splits[i] || 200) * .2, sunMoved = 1 - (Ls[0] * s.L[0] + Ls[1] * s.L[1] + Ls[2] * s.L[2]) > 2e-6;
        const must = moved > reach || sunMoved || (F.shForce && F.shForce > 0) || (Predator.R.changed && Predator.R.changed.cascade(i, csm, P, this.frameN)); /* v185: a caster changed inside this cascade's box (entities/pe_changed.js) */
        if (!must && !(i === 0 && !fast) && !(i === 0 && s.cut)) { /* a map drawn for this view only (cut) cannot be kept: drawn once more with everything */
          F.shBaked = (F.shBaked || 0) + 1;
          continue;
        }
      }
      else if (this.shC[i] && iv > 1 && (this.frameN + i) % iv !== 0)
        continue; /* cached cascade: keep the matrix it was drawn with */
      const cut = i === 0 && pol && !fast && !mirror && this.bk ? geShCut(X, csm.mats[i], this.bk.lowest - (Predator.R.holes && Predator.R.holes.shapes && Predator.R.holes.shapes.length ? 80 : 0)) : (GE_SHCUT = null);
      SS[i] = { e: eye.slice(), L: [Ls[0], Ls[1], Ls[2]], cut: !!cut };
      this.shC[i] = csm.mats[i];
      this.atlas.tile(i);
      gl.scissor((i % 2) * TS, (i >> 1) * TS, TS, TS);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const ss = F.stride >= 2 ? 4 : 2, M2 = Math.floor((N - 1) / ss);
      geUse(this.p.tDepth, { ...G0(), uVP: csm.mats[i], uStride: { i: ss }, uBendR: 0, uBL: { u4: ZBL } });
      gl.bindVertexArray(emptyVAO);
      {
        const spl = FXR.planes(csm.mats[i]);
        if (this.shGroundDraw)
          this.shGroundDraw(P, ss, geShCutBlocks(this.bucketsVis(spl, 1), this.bk && this.bk.B), this.p.tDepth);
        else
          this.gridDraw(ss, geShCutBlocks(this.bucketsVis(spl, 1), this.bk && this.bk.B));
        if (P.shadowCull !== false)
          F.shPl = (F.shPl || 0) + geVegShadowCull(GameEngine, spl);
        plants(true, { uVP: csm.mats[i], uTime: this.time, uWindK: wk, uWind: P.wind * D }, false);
        this.objDraw(true, { uVP: csm.mats[i] }, spl);
        this.propsDraw(P, { uVP: csm.mats[i] }, true);
        this.rocksDraw(P, { uVP: csm.mats[i] }, true);
        if (Predator.R.leaves)
          Predator.R.leaves.draw(P, { uVP: csm.mats[i] }, true);
        if (typeof geHoleDraw === 'function')
          geHoleDraw(P, { uVP: csm.mats[i] }, null, true, ss);
        this.vehDraw(P, { uVP: csm.mats[i] }, true, i);
        if (Predator.R.boat)
          Predator.R.boat.draw(this, P, { uVP: csm.mats[i] }, true, i);
      }
      F.shDrawn++;
    }
    GE_SHCUT = null;
    /* the spot light's shadow: a perspective depth map from the light, in the atlas's fourth tile (free while the sun uses three cascades or fewer). Casters: the plants' shadow set
       and the objects (the ground only receives: it hardly ever stands between a hand-held light and what it lights, and it was half the cost). Kept for a frame when nothing has moved and the camera is still. */
    if (P.shadowCull !== false && F.shDrawn)
      geVegShadowCull(GameEngine, null); /* the full shadow set back for the spot light and the next frame */
    let SM = null;
    if (SU.uSpP[3] > 0 && P.spotShadow !== false && NC < 4 && geoOn) {
      const p = SU.uSpP, d = SU.uSpD, ang = Math.acos(d[3]), far = Math.min(90, (P.spotRange ?? 45) * 1.4), sig = [p[0], p[1], p[2], d[0], d[1], d[2]].map(v => v.toFixed(3)).join();
      SM = M4.mul(M4.persp(Math.min(2.6, ang * 2 + .12), 1, .12, far), M4.look([p[0], p[1], p[2]], [p[0] + d[0], p[1] + d[1], p[2] + d[2]], Math.abs(d[1]) > .97 ? [1, 0, 0] : [0, 1, 0]));
      if (sig !== this.spSig || !F.still || this.frameN % 2 === 0 || (this.balls && this.balls.length)) {
        this.spSig = sig;
        this.atlas.tile(3);
        gl.scissor(TS, TS, TS, TS);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        const spl = FXR.planes(SM);
        plants(true, { uVP: SM, uTime: this.time, uWindK: wk, uWind: P.wind * D }, false);
        this.objDraw(true, { uVP: SM }, spl);
        F.spSh = 1;
      }
    }
    this.spOn = !!SM;
    gl.disable(gl.SCISSOR_TEST);
    this.shDirty = false;
    this.pm('sun shadow cascades');
    Object.assign(X, { SM });
  },
  /* pass 'light shafts, spot beam' (lighting) */
  passShafts(X) {
    const { P, w, h, eye, aspect, zoom, cam, geoK, fin, U } = X;
    if (fin) {
      if (geoK === 1)
        this.lightsDraw(P, U, eye, cam, zoom, aspect, w, h); /* light shafts and the spot light's beam */
      this.pm('light shafts, spot beam');
    }
  }
});
/* the sun's shadow cascades and the spot light's shadow in the shared uniforms (stage 2) */
const GE_ID4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
Predator.uniforms('lighting', 2, function (X) {
  const { P, SM, csm } = X, NC = Predator.R.horizon ? Predator.R.horizon.drawn(P, X.NC) : X.NC, ID4 = GE_ID4;
  return { uSpM: SM || ID4, uSpSh: SM ? 1 : 0, ...FXR.csmU(this.atlas, { mats: this.shC, splits: csm.splits }, NC, P.pcf, ID4) };
});
/* v146: one bounce of sunlight off the ground (setting groundBounce; 0 = off) */
Predator.uniforms('lighting', 2, function (X) {
  return { uGI: X.P.groundBounce ?? 1 };
});
