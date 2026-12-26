/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
/* can this GPU smooth 32-bit float textures? (the page asks for it at start-up too) */
/* the frame, its setup pass and the final pass (v133): a part of the renderer system; its own state (nzOn, pomOn, swH, lvOn, tTris) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer', { fields: ["nzOn", "pomOn", "swH", "lvOn", "tTris"], methods: {
    /* one frame: the core runs the pass list (GE_PASSES, plus any pass another file signed in), all sharing the frame context X */
    render(out, P, t) {
      Predator.render(this.G, { out, P, t, P0: P });
    },
    /* pass 'setup, ground bake' (renderer) */
    passSetup(X) {
      const { P, D, RF, L, sunC, ambS, ambG, fogC, eye, fov, aspect, zoom, PN, cam, Rp, atmK, geoOn, VP, F, skyMode, csR, HW2, ck, cwind, wk, NC, csm, stride, view, fin, G0, plants, visM, SU, SM } = X;
      const bt = this.R.core.time - this.R.input.brush[2], ID4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      const lb = P.meshRes === 'Half (128)' ? 1 : 0, LV = F.tlod !== false && P.meshLod !== false && geoOn ? this.R.player.meshLod(P, eye, fov, lb) : null, BL = LV ? this.R.terrain.bk.lvU : ZBL;
      this.lvOn = !!LV; /* terrain detail levels per bucket (null: one spacing for all) */
      const UW = Predator.shared(this.G, X, 1.5); /* v142: the under-water state (water, water/ge_under.js) and the ocean surface's under-water light (water.ocean) are providers now */
      const U = { ...G0(), ...SU, ...Predator.shared(this.G, X, 1), ...UW, uLampN: { i: 0 }, ...Predator.shared(this.G, X, 2), uLodD: F.shaderLod, uTS: this.R.tiers.texScale(P), uSh: this.R.core.Sh.read, uStride: { i: stride }, uEye: eye, uCamF: cam.f, uCR: cam.r, uCU: cam.u, uAspect: aspect, uZoom: zoom, uSunL: L, uSunC: sunC, uAmbS: ambS, uAmbG: ambG, uFogC: fogC, uFog: P.fog * .0012 * (1 - atmK), uFogH: PN ? P.hazeH : 0, uBendR: Rp,
        uSea: 0, uSeaOn: this.R.water.seaBase ? 1 : 0, uBias: P.bias, uExp: P.exposure, uSkyF: X.buf.sky, uSkyMode: { i: skyMode }, uBeachH: P.beachH, uMacro: [P.macroVar ?? .5, P.glints ?? .6], uRockS: P.rockSlope, uRel: { tex: this.R.terrain.relT }, uRelM: { tex: this.R.terrain.relMT }, uRelK: P.relief, uRelO: P.occlusion, uRelS: P.scree, uSnowH: P.snowH, uBlend: P.blend, uBlendN: P.blendN, uSteep: { i: P.steepRock ? 1 : 0 }, uHB: P.texBlend, uBump: P.texBump, uNrm: P.texNormal, uPar: P.parallax, uWetI: P.wet, uCaust: P.caustics,
        uView: { i: view }, uBrush: [this.R.input.brush[0], this.R.input.brush[1], P.brushR, clamp(1.6 - bt, 0, 1)], uPlants: { tex: this.R.vegetation.plT }, uPlants2: { tex: this.R.vegetation.plT2 }, uClip: { i: 0 }, uClipY: 0, uVP: VP, uBake: { i: 0 }, uMac: { tex: RF.dummy2D().tex }, uMacD: [0, 1, 0], uGB: [.35, 0], ...Predator.shared(this.G, X, 3), uBL: { u4: BL }, uNz: { tex: this.R.texcomp.noiseTex(), d3: 1 }, uUnder: this.R.water.uw && this.R.water.uw.under ? 1 : 0, uBedK: P.bedSkip === false || eye[1] < 2 || (this.R.water.uw && this.R.water.uw.under) || (this.R.ocean && this.R.ocean.active(P)) ? 0 : P.bedDepth ?? 40, uPom: P.groundPom === GE_POM[2] ? 0 : P.groundPom === GE_POM[1] ? 1 : (F.pomOn ? 1 : 0) };
      this.pomOn = !!U.uPom;
      this.swH = U.uSw[0];
      this.nzOn = P.groundNoise === GE_NZ[1] || (P.groundNoise !== GE_NZ[2] && !this.R.texcomp.softGL());
      GE_VF = [U.uSpP && U.uSpP[3] > 0 ? '' : 'NOSPOT', csR ? '' : 'NOCLOUDSH', this.nzOn ? 'NZTEX' : '', view > 5 ? 'VIEWMAP' : '', ...Predator.flags(this.G, U, X)].filter(Boolean).join(','); /* features off for this.G whole frame: their code is compiled out (see geUse) */
      this.R.terrain.macTick(P, U, fin);
      this.R.weather.wxApply(P, U); /* weather: haze and a dimmer sun */
      const world = (U2, refl) => {
        geUse(this.R.core.programs.terrain, U2);
        gl.activeTexture(gl.TEXTURE14);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT);
        gl.uniform1i(this.R.core.programs.terrain.u.uMat, 14);
        gl.activeTexture(gl.TEXTURE13);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT2);
        gl.uniform1i(this.R.core.programs.terrain.u.uMat2, 13);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindVertexArray(emptyVAO);
        if (P.onTerrain !== false) {
          const GC = this.R.groundCache, st = refl && P.mirrorCoarse !== false ? Math.min(4, stride * 2) : stride, vs = refl ? this.R.terrain.bucketsVis(FXR.planes(U2.uVP), 2) : visM, own = LV && !(refl && P.mirrorCoarse !== false);
          const t = GC && GC.draw(U2, vs, st, own, LV) || this.R.player.gridDraw(st, vs, false, own ? this.R.core.programs.terrain : null, LV); /* v206: from the ground cache where it can (terrain/pe_ground_cache.js) */
          if (!refl)
            this.tTris = t;
        }
        gl.depthMask(true);
        if (fin)
          plants(false, U2, refl);
      };
      this.R.lighting.pm('setup, ground bake');
      Object.assign(X, { LV, BL, UW, U, world });
    },
    /* pass 'final pass' (renderer) */
    passFinal(X) {
      const { P, D, w, out, h, RF, sunC, eye, aspect, zoom, PN, cam, alt, volK, geoK, agl0, csR, ck, wk, fin, UW, g, scT } = X;
      const ocF = this.R.ocean && X.geoOn && this.R.ocean.active(P) ? this.R.ocean.light(X.L, sunC, X.ambS) : null; /* under the FFT ocean the water's light is the sea demo's (water/ocean_surface.js) */
      if (fin) {
        const FL = this.R.sky.flareU(P, PN ? PN.camB : cam, zoom, aspect, PN ? [2.85, 2.78, 2.62] : sunC);
        if (geoK !== 1)
          this.R.lighting.lxOn = 0;
        geUse(this.R.core.programs.final, { ...FXR.camU(eye, cam, zoom, aspect), ...this.R.lighting.lxU(), uSkyTD: (() => {
            if (P.sky === GE_SKY[1])
              return [0, 0, 0];
            const k = this.R.core.skyTints(P);
            return [0, 1, 2].map(i => (k[0][i] + k[1][i]) * .5 - 1);
          })(), uScene: scT, uFl: FL.u, uFlC: FL.c, uCl: { tex: csR ? CloudSurf.tHist[CloudSurf.hi] : RF.dummy2D().tex }, uM: { tex: csR ? csR.meter : RF.dummy2D().tex }, uSky: csR ? this.R.frame.skyF : { tex: RF.dummy2D().tex }, uLens: [P.dof, P.dofFocus, this.G.pcamPrev ? P.motionBlur : 0, P.chroma], uPRo: (this.G.pcamPrev || cam).ro, uPF: (this.G.pcamPrev || cam).f, uPR: (this.G.pcamPrev || cam).r, uPU: (this.G.pcamPrev || cam).u, uFade: csR ? Math.max(P.fog, .12) * .0012 * (1 - geSS(1500, 4000, alt)) : 0, uClK: [volK, PN ? Math.max(6000, 4 * alt) : 1e9], uPx: [1 / w, 1 / h], uSlab: [1340 / ck, 9340 / ck, csR && P.cloudRise ? 1 : 0, P.aa ? 1 : 0], uSlabR: [X.cloudR || 0, X.cloudOver ? 1 : 0], ...UW, ...(ocF ? { uUWc: ocF.uUWc, uUWs: ocF.uUWs, uUWr: ocF.uUWr } : {}), ...this.R.sea.oceanU(P), uWaveH: P.waveH * wk, uWaveL: P.waveL, uWind: P.wind * D, uTime: this.R.core.time, uFish: this.R.lens ? this.R.lens.fish(P, aspect) : [0, 0, 1], uAur: [(P.aurora ?? 0) * clamp((-.04 - (this.R.frame.sunEl ?? 1)) / .14, 0, 1), this.R.core.time], uSunC2: ocF ? ocF.sun : sunC, uAnime: ocF ? this.R.ocean.animeK : 0, uInkFar: [this.R.water.uw && this.R.water.uw.under ? 14 : 140, this.R.water.uw && this.R.water.uw.under ? 45 : 420, .8 * clamp(h / 900, .45, 1)], uUWb: Math.max(7, h * .028), uWT: this.R.vegetation.T, uWW: this.R.vegetation.W.read, uSeaE: P.seaEdge === false ? 0 : 1, uWNr: this.R.waterNear ? this.R.waterNear.patch() : [0, 0, 0, 0], uUWg: [this.R.terrain.size / GE_N, this.R.terrain.size * .5, GE_N, this.R.vegetation.wStride], uOcOn: (this.R.ocean && this.R.ocean.active(P)) ? 1 : 0, ...(() => {
            const k = this.R.wake ? this.R.wake.uniforms() : null;
            return { uWkT: { tex: k ? k.tex : RF.dummy2D().tex }, uWkR: k ? k.rect : [0, 0, 1, 0] };
          })(), uAE: this.G.ae ?? 1, uNight: csR ? csR.night : 0, uDeep: csR ? csR.deep : 0, uWB: csR ? csR.wb : 0, uDF: P.distFog > 0 ? [(P.distFog + Math.max(agl0, 0) * 12) * .3, P.distFog + Math.max(agl0, 0) * 12] : [0, 0], uFogSky: csR ? 1 : 0, uHideC: P.hideCloud === false ? 0 : 1, uClUp: P.cloudSharp === false ? 0 : 1 });
        RF.bindCube(this.R.core.programs.final, 'uSkyCube', this.R.core.skyState.tex, 24);
        gl.activeTexture(gl.TEXTURE0);
        const TA = this.R.frame.taaOn ? this.G.taaInit(w, h) : null;
        target(TA ? TA.cur : out);
        gl.bindVertexArray(quadVAO);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (TA)
          this.G.taaResolve(P, eye, cam, zoom, aspect, scT, out);
        if (fin)
          this.G.aeStep(P, out, this.R.core.lastDt || .016);
      }
      else
        pass(PP.blit, { uSrc: g.T[0] }, out);
      this.G.pcamPrev = { ro: eye.slice(), f: cam.f, r: cam.r, u: cam.u };
      this.R.lighting.pm('final pass');
    },
    /* the run-up on the beach (the engine's own addition to the sea demo's ocean): how far up the sand it reaches and its period. Under the FFT ocean both come from the
       sea state (a third of the significant wave height, the peak period); under the old sea, from its wave height and wavelength. */
    swashU(P, wk, D) {
      const S = this.R.sea && this.R.sea.sim && this.R.sea.sim.SP && P.seaModel === GE_SEAS[1] ? this.R.sea.sim.SP : null;
      const a = S ? S.Hs * .4 : P.waveH * wk * 1.7, per = S ? clamp(2 * Math.PI / Math.max(S.wp, .05), 4, 14) : 5 + P.waveL / 12;
      return [clamp((a + .1 + .12 * wk) * P.swash, 0, 3.5), per, Math.cos(P.wind * D), Math.sin(P.wind * D)];
    }
  } });
