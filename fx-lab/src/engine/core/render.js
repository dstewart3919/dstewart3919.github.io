/* Predator Engine · core · from ge_render.js (split by system in v99) */
/* the frame's setup: buffers by size, the camera and the sun for this frame (v134): a system of its own (core.frame); its state (_linkDone, ambS, aspect, cam, csR, eye, fin, finT, g, oh, ow, pl, sunCol, sunEl, sunL, taaOn, zf, skyF) lives in the system and the engine's old names read and write through to it */
Predator.part('core.frame', { fields: ["_linkDone", "ambS", "aspect", "cam", "csR", "eye", "fin", "finT", "g", "oh", "ow", "pl", "sunCol", "sunEl", "sunL", "taaOn", "zf", "skyF"], methods: {
    /* ---------- rendering ---------- */
    sized(w, h) {
      if (this.ow === w && this.oh === h)
        return;
      this.G.dispose();
      this.g = FXR.gbuffer(w, h, [{ fmt: FULL, filter: GE_F32LIN || FULL === HALF ? gl.LINEAR : gl.NEAREST }, ...(this.R.deferred ? this.R.deferred.formats() : [])]);
      if (this.g.T.length > 1) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.g.fb);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
      } /* a 32-bit float texture cannot be smoothed on GPUs without OES_texture_float_linear (many phones): read with smoothing it comes back black, so there it is read point by point */
      this.skyF = fbo(w, h);
      this.finT = fbo(w, h);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.finT.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.g.db);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.fin = { fb, w, h, tex: this.finT.tex };
      this.pl = FXR.refl.planar(Math.max(8, w >> 1), Math.max(8, h >> 1));
      this.R.water.plOK = false;
      this.ow = w;
      this.oh = h;
    },
    dispose() {
      this.csR = null;
      for (const k of ['g', 'skyF', 'finT', 'pl'])
        if (this.G[k]) {
          this.G[k].dispose();
          this.G[k] = null;
        }
      if (this.fin) {
        gl.deleteFramebuffer(this.fin.fb);
        this.fin = null;
      }
      this.ow = 0;
    },
    /* the frame: sizes, sun and sky colours, camera, projection, the director (core) */
    frameSetup(X) {
      const { out } = X;
      let { P } = X;
      this.R.lighting.pm0();
      if (!this._linkDone && this.R.vegetation.veg && this.R.vegetation.veg.ch) {
        this._linkDone = true;
        GE._fromLink();
      } /* a scene link (#game_engine&ge=...) is applied once the world is up */
      {
        const v = GE_VIEWS.indexOf(P.view);
        this.taaOn = P.taa !== false && (v === 0 || v === 7);
      } /* temporal anti-aliasing only in the finished views */
      if (!this.R.terrain.H)
        this.R.core.buildWorld(P);
      P = this.R.camera.viewSettings(P);
      P = this.R.core.sysView(P); /* switched-off systems read as off (pe_switches.js) */
      const N = GE_N, D = Math.PI / 180, rsc = (this.R.tiers.pf && this.R.tiers.pf.rs) || 1, w = Math.max(64, Math.round(out.w * rsc)), h = Math.max(64, Math.round(out.h * rsc)), RF = FXR.refl, mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
      this.G.sized(w, h);
      /* sun, moon and sky colours from the time of day */
      const C = csCelestial(P.hour), sunUp = C.sunEl > -.06, sunEl = this.sunEl = C.sunEl, L = sunUp ? C.sun : C.moon, se = Math.sin(C.sunEl), day = geSS(-.1, .3, se), dusk = clamp(1 - Math.abs(se - .06) * 5, 0, 1) * (sunUp ? 1 : .3);
      const sunC = sunUp ? mix3([1, .42, .18], [1, .96, .9], geSS(0, .35, se)).map(v => v * 2.7 * geSS(-.03, .12, se)) : [.1, .12, .2];
      this.sunCol = sunC;
      const skyK = this.R.core.skyTints(P), skyT = mix3([.002, .004, .012], [.1, .24, .62], day).map((v, i) => v * skyK[0][i]), skyH = mix3(mix3([.018, .022, .045], [.55, .68, .88], day), [.95, .5, .28], dusk * .75).map((v, i) => v * skyK[1][i]), /* the sky's colour controls tint the top and the horizon (and so the sky light and the fog) */ gnd = mix3([.01, .01, .012], [.1, .1, .09], day), cloud = mix3(mix3([.03, .035, .06], [1.1, 1.1, 1.15], day), [1, .6, .45], dusk * .7);
      const ambS = mix3(skyT, skyH, .4).map(v => v * 1.1 + .004), ambG = gnd.map(v => v * 1.6 + .002), fogC = mix3(skyH, skyT, .2);
      this.ambS = ambS;
      /* camera */
      const kP = geSS(600, 4000, P.camDist) * (1 - geSS(40000, 90000, P.camDist)), a = P.orbit + this.R.camera.ot, el = Math.max(P.pitch, P.pitch + (72 - P.pitch) * kP) * D, /* between ground and globe the camera is held looking down, so the hand-over at the horizon is not in view */ ta = [P.tx, Math.max(this.R.terrain.heightAt(P.tx, P.tz), this.R.water.sea > -1e3 ? 0 : -1e4) + 2, P.tz];
      let eye = [ta[0] + Math.sin(a) * Math.cos(el) * P.camDist, ta[1] + Math.sin(el) * P.camDist, ta[2] + Math.cos(a) * Math.cos(el) * P.camDist];
      const gh = Math.max(this.R.terrain.heightAt(eye[0], eye[2]), this.R.water.sea > -1e3 ? 0 : -1e4) + 2.5;
      if (eye[1] < gh)
        eye[1] = gh;
      this.R.camera.place(P, eye, ta);
      const fov = (this.R.lens ? this.R.lens.fov(P) : P.fov) * D, aspect = w / h, zoom = 1 / Math.tan(fov / 2), PN = this.R.planet.planetCam(P, eye, ta, a, el); /* the same camera placed on the planet; null when the world is flat */
      let V, cam;
      if (PN) {
        V = M4.look(PN.eyeB, PN.taB, PN.upB);
        eye = PN.eye;
        cam = PN.cam;
      } /* from here on eye and cam are in map coordinates (shading, culling, shadows); the view matrix is on the planet */
      else {
        V = M4.look(eye, ta, this.R.player.camUp || [0, 1, 0]);
        cam = this.R.player.camUp ? (() => {
          const f = V3.nrm(V3.sub(ta, eye)), r = V3.nrm(V3.crs(f, this.R.player.camUp));
          return { ro: eye, f, r, u: V3.crs(r, f) };
        })() : camBasis(eye, ta);
      }
      const alt = PN ? PN.alt : 0, Rp = PN ? PN.R : 0, volK = PN ? 1 - geSS(Math.min(6000, .06 * Rp), Math.min(15000, .15 * Rp), alt) : 1, AT = PN ? this.R.planet.atmoParams(P) : null, atmK = PN ? geSS(.7 * AT.HR, 3 * AT.HR, alt) : 0, geoOn = !PN || PN.dist0 < Math.max(30000, this.R.terrain.size * 25), geoK = !PN ? 1 : !geoOn ? 0 : PN.dist0 < 8000 ? 1 : .5; /* geoK: 1 = the island's geometry covers it, .5 = drawn but small (the planet pass paints a copy under it), 0 = painted only */ /* high up: the cloud engine hands over to the planet's cloud layer, the sky to space, the island's geometry to its painted copy */
      const agl0 = eye[1] - Math.max(this.R.terrain.heightAt(eye[0], eye[2]), this.R.water.seaBase ? 0 : -1e4), zn = this.R.camera.zNear || clamp(Math.min(agl0, P.camDist) * .06, .3, 30), /* rigs on the car ask for a closer near plane */ zf = Math.max((P.sky === GE_SKY[0] && CloudSurf.ok) ? Math.min(250000, 5.6 / (Math.max(P.fog, .12) * .0012) + 4000) : 250000, PN && geoOn ? PN.dist0 + this.R.terrain.size * 2 : 0), /* far enough to hold the whole island however far back the camera is (otherwise it is clipped away) */ Pm = this.R.renderer.taaJitter(M4.persp(fov, aspect, zn, zf), w, h), VP = M4.mul(Pm, V);
      this.cam = cam;
      this.eye = eye;
      this.zf = zoom;
      this.aspect = aspect;
      this.sunL = L;
      const F = this.R.tiers.director(P, eye, cam);
      F.draws = 0;
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      Object.assign(X, { P, N, D, w, h, RF, sunUp, L, sunC, skyT, skyH, gnd, cloud, ambS, ambG, fogC, eye, fov, aspect, zoom, PN, V, cam, alt, Rp, volK, atmK, geoOn, geoK, agl0, Pm, VP, F });
      X.buf = { scene: this.g, sky: this.skyF, fin: this.fin, mirror: this.pl, atlas: this.R.lighting.atlas, env: this.R.core.skyState };
    } /* v183: the frame's shared buffers, handed out through X (core/pe_iface.js, frameDoc) */
  } });
