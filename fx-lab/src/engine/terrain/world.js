/* Predator Engine · terrain · the baked ground: the whole world's blended ground drawn once from above, for the distance (split from ge_world.js in v99; erosion and climate moved to worldgen, roads to roads, in v112) */
Predator.part('terrain', { fields: ["_all", "_mk", "mac", "macBox", "macBoxN", "macDirty", "macN", "macSig", "macT"], methods: {
    /* The ground's colour is decided by maps (material ids, climate, slope, height, the erosion maps) and blended per pixel from up to several textures. That is worth doing near the
       camera and wasted far away. So the whole world's blended ground is drawn once from above into one texture with mipmaps; beyond "Baked ground takes over" the terrain reads that.
       It is redrawn only when something that decides the ground changes: the land, a painted id, a texture, a rule, the shoreline. */
    macTick(P, U, fin) {
      const res = +P.macroRes || 0;
      if (!res) {
        if (this.mac) {
          gl.deleteTexture(this.mac.tex);
          gl.deleteFramebuffer(this.mac.fb);
          this.mac = null;
        }
        return;
      }
      const ks = this._mk || (this._mk = Object.keys(this.G.schema['Mapping rules']).concat(['relief', 'scree', 'baseWater', 'oceanDepth', 'texRes'])), sig = (this.R.core.frameN | 0) % 8 && this.macSig ? this.macSig : res + '|' + ks.map(k => P[k]).join('|');
      if (sig !== this.macSig) {
        this.macSig = sig;
        this.macDirty = true;
      } /* the settings are compared every 8th frame, not every frame */
      const busy = !!this.R.input.ptrDown && this.R.core.time - (this.R.input.ptrT || 0) < 1.5 && GE_TOOLS.indexOf(P.tool) > 1, gap = this.R.core.time - (this.macT ?? -99);
      if ((this.macDirty || !this.mac || this.mac.res !== res) && !busy && gap > (this.R.water.live ? 4 : .5) && this.R.core.time - (this.R.texcomp.texBusyT ?? -99) > .5 && this.R.texcomp.matT) {
        this.G.macBake(P, U, res);
        this.macDirty = false;
        this.macBox = null;
        this.macT = this.R.core.time;
        this.macN = (this.macN || 0) + 1;
      }
      else if (this.macBox && this.mac && this.mac.ok && !busy && this.R.core.time - (this.R.texcomp.texBusyT ?? -99) > .5 && this.R.texcomp.matT) {
        this.G.macBake(P, U, res, this.macBox);
        this.macBox = null;
        this.macBoxN = (this.macBoxN || 0) + 1;
      } /* a run-time change to the land (terrainChanged): only its box is drawn again */
      if (this.mac && this.mac.ok) {
        U.uMac = { tex: this.mac.tex };
        U.uMacD = [P.macroNear, P.macroNear * 1.7, fin && !busy ? 1 : 0];
        U.uGB = [Math.max(P.groundBlend, .01), P.groundBlend > 0 ? .85 : 0];
      }
    },
    macBake(P, U, res, box) {
      gl.activeTexture(gl.TEXTURE0);
      if (!this.mac || this.mac.res !== res) {
        if (this.mac) {
          gl.deleteTexture(this.mac.tex);
          gl.deleteFramebuffer(this.mac.fb);
        }
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, Math.log2(res) + 1, gl.RGBA8, res, res);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        this.mac = { tex, fb, res, ok: false };
      }
      const S = this.G.S, t = this.R.core.programs.terrain, all = this._all || (this._all = new Uint8Array(256).fill(1));
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mac.fb);
      gl.viewport(0, 0, res, res);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.SCISSOR_TEST);
      gl.colorMask(true, true, true, true);
      if (box) {
        const S = this.G.S, px = v => (v / S + .5) * res, x0 = Math.max(0, Math.floor(px(box[0])) - 2), y0 = Math.max(0, Math.floor(px(box[1])) - 2), x1 = Math.min(res, Math.ceil(px(box[2])) + 2), y1 = Math.min(res, Math.ceil(px(box[3])) + 2);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      } /* a box: only its pixels are drawn again, the rest kept */
      else {
        gl.clearColor(.3, .3, .3, .9);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      /* straight down, the world square filling the texture; the far tile size, no close-up detail */
      geUse(t, { ...U, uVP: new Float32Array([2 / S, 0, 0, 0, 0, 0, -1e-5, 0, 0, 2 / S, 0, 0, 0, 0, 0, 1]), uEye: [0, 3e4, 0], uTS: [.15, .15, 0], uMacD: [0, 1, 0], uBake: { i: 1 }, uClip: { i: 0 }, uView: { i: 0 }, uBrush: [0, 0, 1, 0], uStride: { i: 1 }, uLodD: 0, uBendR: 0, uFar: 1, uBL: { u4: ZBL } });
      gl.activeTexture(gl.TEXTURE14);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT);
      gl.uniform1i(t.u.uMat, 14);
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT2);
      gl.uniform1i(t.u.uMat2, 13);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(emptyVAO);
      if (!this.bk)
        this.G.bucketsBuild();
      this.R.player.gridDraw(1, all);
      gl.bindVertexArray(quadVAO);
      if (box)
        gl.disable(gl.SCISSOR_TEST);
      gl.bindTexture(gl.TEXTURE_2D, this.mac.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.mac.ok = true;
    },
  } });
