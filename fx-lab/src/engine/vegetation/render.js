/* Predator Engine · vegetation · from ge_render.js (split by system in v99) */
Object.assign(GameEngine, {
  /* pass 'culling, sea sim' (vegetation) */
  passCull(X) {
    const { P, N, D, L, eye, fov, aspect, PN, cam, geoOn, VP, F, wk } = X; /* cascaded shadow maps: terrain + plants */
    const NC = Math.round(P.cascades), csm = FXR.cascades({ eye, cam, fov, aspect, near: 1, far: P.shadowFar, count: NC, sunL: L, res: (+P.shadowRes || 2048) >> 1 }), stride = Math.max(P.meshRes === 'Half (128)' ? 2 : 1, F.stride), M = Math.floor((N - 1) / stride), nV = M * M * 6, view = GE_VIEWS.indexOf(P.view), fin = view === 0 || view === 7;
    const G0 = () => ({ uT: this.T, uW: this.W.read, uN: { i: N }, uS: this.S, uFar: PN ? (this.uw && (this.uw.under || this.uw.mode === 2) ? 3 : 1) : 500, uTime: this.time, uWaveH: P.waveH * wk, uWaveL: P.waveL, uWind: P.wind * D, uWindK: wk, uShoreF: P.shoreFoam, ...(typeof geHoleU === 'function' ? geHoleU() : null) });
    const plants = (depth, U2, refl) => {
      if (!P.plants)
        return;
      const TD = Predator.R.treedraw ? Predator.R.treedraw.draw(depth, U2, refl, wk, P, F) : null; /* v181: trees in one draw each and octahedral impostors (vegetation/tree_draw.js); it returns the variants it drew */
      const prog = depth ? this.p.pDepth : this.p.plant;
      geUse(prog, U2);
      const u = prog.u;
      const GG = Predator.R.grassgpu ? Predator.R.grassgpu : null; /* v181: grass and flowers drawn by vegetation/ge_grass_gpu.js when GPU placement or trampling is on */
      for (const s of this.veg.sets) {
        if ((depth && !s.shadow) || (refl && !s.refl) || (GG && GG.owns(s, depth, refl)) || (Predator.R.plantTouch && Predator.R.plantTouch.skips(s)))
          continue; /* kelp only while the eye is under water (pe_plant_touch.js) */
        for (const va of s.vars)
          for (const li of depth ? [2] : [0, 1]) {
            const n = va.bk[li].n;
            if (!n || (TD && TD.m.has(va)))
              continue;
            gl.uniform1f(u.uWindK, li === 0 ? Math.max(wk, 1e-4) : 0); /* only the near mesh sways */
            for (const pt of refl && li === 0 && va.drawM && P.mirrorLod !== false ? va.drawM : va.draw[li]) {
              gl.uniform1i(u.uMode, pt.mode);
              if (pt.tex) {
                gl.activeTexture(gl.TEXTURE15);
                gl.bindTexture(gl.TEXTURE_2D, pt.tex);
                gl.uniform1i(u.uTex, 15);
              }
              if (!depth && u.uBarkP) {
                if (pt.tex2) {
                  gl.activeTexture(gl.TEXTURE12);
                  gl.bindTexture(gl.TEXTURE_2D, pt.tex2);
                  gl.uniform1i(u.uTex2, 12);
                  gl.uniform1f(u.uBarkP, P.barkRelief ?? 1);
                }
                else
                  gl.uniform1f(u.uBarkP, 0);
              }
              if (pt.mode === 1 && !depth && F.cull) {
                gl.enable(gl.CULL_FACE);
                gl.cullFace(refl ? gl.FRONT : gl.BACK);
              }
              else
                gl.disable(gl.CULL_FACE);
              gl.bindVertexArray(pt.vao);
              gl.drawElementsInstanced(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0, n);
              F.draws++;
            }
          }
      }
      if (GG && !depth && !refl && GG.owns(this.veg.sets[4] || {}, depth, refl))
        GG.draw(U2, wk, F);
      if (!depth) {
        const sp = this.p.pSprite;
        let on = false;
        for (const s of this.veg.sets)
          for (const va of s.vars) {
            const n = va.bk[3] ? va.bk[3].n : 0;
            if (!n || !va.spr || (TD && TD.s.has(va)) || (Predator.R.plantTouch && Predator.R.plantTouch.skips(s)))
              continue;
            if (!on) {
              geUse(sp, U2);
              on = true;
              gl.disable(gl.CULL_FACE);
            }
            gl.uniform2f(sp.u.uSpr, va.spr.r, va.spr.h);
            gl.activeTexture(gl.TEXTURE15);
            gl.bindTexture(gl.TEXTURE_2D, va.spr.tex);
            gl.uniform1i(sp.u.uTex, 15);
            gl.bindVertexArray(va.draw[3][0].vao);
            gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0, n);
            F.draws++;
          }
      }
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(quadVAO);
      gl.activeTexture(gl.TEXTURE0);
    };
    const visM = this.bucketsVis(FXR.planes(VP), 0); /* which of the 256 ground buckets the camera can see: terrain, water and plants all use it */
    if (geoOn)
      this.vegCull(P, eye, VP, F);
    this.curP = P;
    this.wStride = P.meshRes === 'Half (128)' ? 2 : 1; /* the water keeps its full mesh: the director's coarser mesh is for the land only */
    this.oceanStep(P, Math.min(this.lastDt || .016, .1));
    {
      const Y = this.ply, c = Y && Y.on ? Y.pos : eye;
      this.seaProbe(P, c[0], c[2]);
    } /* the FFT sea's heights round the player, for the physics */
    const SU = this.spotU(P); /* the FFT ocean's cascades for this frame (nothing when the analytic sea is on) */
    this.pm('culling, sea sim');
    Object.assign(X, { NC, csm, stride, view, fin, G0, plants, visM, SU });
  }
});
/* v144: how strongly backlit leaves glow (setting leafGlow) */
Predator.uniforms('vegetation', 2, function (X) {
  return { uLeafT: X.P.plants ? (X.P.leafGlow ?? .8) : 0, uPSpec: X.P.plantSpec ?? .6 };
});
