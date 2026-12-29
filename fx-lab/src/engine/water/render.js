/* Predator Engine · water · from ge_render.js (split by system in v99) */
Predator.part('water', { fields: ["plOK", "plR"], methods: {
    /* pass 'water reflection (planar)' (water) */
    passPlanar(X) {
      const { P, RF, eye, V, geoOn, Pm, F, fin, U, world } = X; /* planar reflection of the land on the sea: the world through a camera mirrored at sea level, clipped at the surface */
      const usePl = fin && P.planar && this.baseWater && F.planar && geoOn && !(this.R.ocean && this.R.ocean.active(P)); /* the ocean surface traces its own reflections */
      const MN = this.R.mirrorNeed, rc = usePl && MN && P.mirrorSeen !== false ? MN.rect(X) : [0, 0, 1, 1], had = this.plR; /* v205: only when, and where, the sea is on screen (pe_mirror_need.js) */
      if (!rc) {
        this.plOK = false;
        this.R.lighting.pm('water reflection (planar)');
        Object.assign(X, { usePl: false });
        return;
      }
      if (usePl && !(this.plOK && !F.moving && (this.R.core.frameN & 1) && had && had[0] <= rc[0] && had[1] <= rc[1] && had[2] >= rc[2] && had[3] >= rc[3])) {
        this.plOK = true;
        this.plR = rc;
        const n = [0, 1, 0], Rm = RF.mirror(n, 0), VR = M4.mul(V, Rm), PV = RF.oblique(Pm, RF.planeView(VR, n, [0, .02, 0]));
        const mt = X.buf.mirror, part = rc[2] - rc[0] < .98 || rc[3] - rc[1] < .98;
        target(mt);
        if (part) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(Math.floor(rc[0] * mt.w), Math.floor(rc[1] * mt.h), Math.ceil((rc[2] - rc[0]) * mt.w) + 1, Math.ceil((rc[3] - rc[1]) * mt.h) + 1);
        }
        gl.enable(gl.DEPTH_TEST); /* v215: a pass before this one can leave it off: the land was then drawn without depth here, and every shader got ready once more for that */
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        world({ ...U, uVP: M4.mul(PV, VR), uEye: RF.mirrorPoint(eye, n, 0), uClip: { i: 1 }, uClipY: .03, uBrush: [0, 0, 1, 0], uPrH: [0, 0, 0, 0], uPom: 0, ...(P.mirrorTap === false ? {} : { uPCF: 0 }) }, true);
        if (part)
          gl.disable(gl.SCISSOR_TEST);
      }
      this.R.lighting.pm('water reflection (planar)');
      Object.assign(X, { usePl });
    },
    /* pass 'water, effect object' (water) */
    passWater(X) {
      const { P, w, h, RF, zoom, cam, geoOn, VP, fin, visM, U, usePl, g } = X; /* water: one mesh for sea, lakes, rivers and falls, drawn over a copy of the scene it refracts */
      gl.disable(gl.DEPTH_TEST);
      const ocOn = this.R.ocean && geoOn && this.R.ocean.active(P); /* the FFT ocean: one camera-following sea surface (water/ocean_surface.js) */
      if (fin && ocOn && geoOn)
        this.R.ocean.bed(this.G, X); /* the sea bed past the map, into the scene the water refracts */
      if (fin) {
        pass(PP.blit, { uSrc: g.T[0] }, X.buf.fin);
        if (geoOn) {
          gl.enable(gl.DEPTH_TEST);
          const WN = this.R.waterNear, near = WN && WN.place(P, X), wp = this.R.core.programs.water, ST = this.R.waterState, sky = p => RF.bindCube(p, 'uSkyCube', this.R.core.skyState.tex, 24);
          const uni = { ...U, uSeaE: P.seaEdge === false ? 0 : 1, uAtmK: 0, uFarW: P.farWater === false || X.eye[1] < .5 ? 0 : 1, uWShaft: P.waterShafts === false || P.onShafts === false ? 0 : 1, uScene: g.T[0], uPl: { tex: X.buf.mirror.tex }, uPlanar: usePl ? 1 : 0, uOcOn: ocOn ? 1 : 0, uRes: [w, h], uRefD: V3.nrm([cam.f[0] * zoom + cam.u[0] * .7, cam.f[1] * zoom + cam.u[1] * .7, cam.f[2] * zoom + cam.u[2] * .7]), uWCol: hex2lin(P.waterCol), uAbs: P.absorb, uFoamI: P.foam, uFoamV: P.foamSpeed, uRefr: P.refract, uStride: { i: this.R.vegetation.wStride }, uBL: { u4: ZBL }, uFallM: { tex: this.fallMT && P.falls !== false ? this.fallMT : RF.dummy2D().tex } };
          if (X.PN && X.atmK > .001 && P.seaEdge !== false)
            Object.assign(uni, this.R.planet.seaLight(P, U.uSunC, U.uAmbS, X.atmK)); /* v204: from high up, the light the open sea round the map has */
          /* v210: under water past the map the sea is one straight sheet from the map's rim to three times as far, and hangs below the planet's round sea in between (0.7 m at 200 m out, so a camera
             under the sea was still above it). Its far end is raised so that it crosses the true level where the camera is */
          const ro = Math.hypot(X.eye[0], X.eye[2]), out = Math.max(Math.abs(X.eye[0]), Math.abs(X.eye[2])) / (this.R.terrain.size / 2), rim = out > 1 ? ro / out : 0;
          if (X.PN)
            uni.uFar = this.uw && this.uw.under ? 3 : 1; /* v213: with the waterline on the lens the sea BED carries on past the map, the surface does not: the planet's own sea is there */
          uni.uEdgeUp = X.PN && X.Rp && this.uw && this.uw.under && rim ? Math.max(0, (3 * rim - ro) * rim / X.Rp) : 0;
          geUse(wp, uni);
          RF.bindCube(wp, 'uSkyCube', this.R.core.skyState.tex, 24); /* uFallM: the waterfall cells (ge_falls.js) */
          target(X.buf.fin);
          gl.bindVertexArray(emptyVAO);
          if (P.onWater !== false)
            this.R.player.gridDraw(this.R.vegetation.wStride, visM, true);
          if (P.onWater !== false && WN && P.waterNear !== false)
            WN.draw(wp, uni, sky);
          if (P.onWater !== false && ST)
            ST.draw(P, uni, () => this.R.player.gridDraw(this.R.vegetation.wStride, visM, true), near, sky); /* ice, lava (pe_water_state.js) */
          if (ocOn) {
            this.R.ocean.draw(this.G, X);
            target(X.buf.fin);
            gl.enable(gl.DEPTH_TEST);
          }
          if (P.onWater !== false && this.R.shore)
            this.R.shore.draw(P, uni, X, sky); /* v222: the wash on the beach near the camera */
          gl.bindVertexArray(quadVAO);
          if (P.onEffect !== false)
            this.R.effects.orbDraw(P, U);
          if (this.R.emissive)
            this.R.emissive.off();
          this.R.weather.wxDraw(P, U, VP); /* v180: the emissive slot off before draws that do not write it */
        }
        gl.disable(gl.DEPTH_TEST);
        this.R.lighting.pm('water, effect object');
      }
    }
  } });
