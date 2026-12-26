/* Predator Engine · water · the sea's height for physics: seaWave(x,z) and the read-back patch round the player (seaProbe). Moved out of props/ge_props.js in v113. */
Predator.part('water', { fields: ["wvG"], methods: {
    /* the sea's height at x,z for the physics (shots float, the player swims and bobs, cameras clear the waves): the analytic waves directly, or for the FFT ocean a 64 m
       patch round the player read back from the GPU a frame later; faded out in the shallows as the water shader fades the waves */
    seaWave(x, z) {
      const P = this.R.vegetation.curP;
      if (!P || P.waveFloat === false)
        return 0;
      const d = -this.R.terrain.heightAt(x, z);
      if (d <= .3)
        return 0;
      const k = d >= 4 ? 1 : (t => t * t * (3 - 2 * t))((d - .3) / 3.7);
      if (P.seaModel === GE_SEAS[1]) {
        const W = this.wvG;
        if (!W || !W.ok)
          return 0;
        const u = (x - W.x0) / W.cs, v = (z - W.z0) / W.cs, n = W.n;
        if (!(u >= 0 && v >= 0 && u < n - 1 && v < n - 1))
          return 0;
        const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, h = W.h, a = h[(j * n + i) * 4], b = h[(j * n + i + 1) * 4], c = h[((j + 1) * n + i) * 4], e = h[((j + 1) * n + i + 1) * 4];
        return (a + (b - a) * fu + (c - a) * fv + (a - b - c + e) * fu * fv) * k;
      }
      /* the analytic sea as the mesh draws it: the waves at its vertices (ocean cells, faded with depth as the vertex shader fades them), blended across the cell */
      const N = GE_N, cs = this.R.terrain.size / N, st = this.R.vegetation.wStride || 1, u = (x + this.R.terrain.size * .5) / cs - .5, v = (z + this.R.terrain.size * .5) / cs - .5, i0 = Math.floor(u / st) * st, j0 = Math.floor(v / st) * st, fu = clamp((u - i0) / st, 0, 1), fv = clamp((v - j0) / st, 0, 1), WD = this.WD, t = this.R.core.time || 0;
      const vert = (i, j) => {
        i = clamp(i, 0, N - 1);
        j = clamp(j, 0, N - 1);
        const c = j * N + i;
        if (!this.R.terrain.OC[c])
          return 0;
        const dd = WD ? WD[c * 4] : 4, kk = dd <= .3 ? 0 : dd >= 4 ? 1 : (q => q * q * (3 - 2 * q))((dd - .3) / 3.7);
        return kk * lie((i + .5) * cs - this.R.terrain.size * .5, (j + .5) * cs - this.R.terrain.size * .5);
      }, lie = (px, pz) => {
        const m = P.seaEdge === false ? 0 : clamp((Math.max(Math.abs(px), Math.abs(pz)) / this.R.terrain.size - .465) / .032, 0, 1); /* the waves lie down at the map's rim (v204) */
        return 1 - m * m * (3 - 2 * m);
      }, wave = (i, j) => {
        const q = vert(i, j);
        return q ? this.G.waveJS((clamp(i, 0, N - 1) + .5) * cs - this.R.terrain.size * .5, (clamp(j, 0, N - 1) + .5) * cs - this.R.terrain.size * .5, P, t) * q : 0;
      }, tri = (a, b, c, e, fu, fv) => fu >= fv ? a + (b - a) * fu + (e - b) * fv : a + (c - a) * fv + (e - c) * fu;
      const y = tri(wave(i0, j0), wave(i0 + st, j0), wave(i0, j0 + st), wave(i0 + st, j0 + st), fu, fv);
      /* v210: inside the fine patch round the camera the drawn waves are the formula itself (water/pe_water_near.js), as the lens has them (renderer/shaders.js uwLevel) */
      const U = this.R.waterNear ? this.R.waterNear.patch() : null, e = U && U[2] > 0 ? Math.max(Math.abs(x - U[0]), Math.abs(z - U[1])) / U[2] : 9;
      if (e >= .98)
        return y;
      const iu = Math.floor(u), iv = Math.floor(v), m = tri(vert(iu, iv), vert(iu + 1, iv), vert(iu, iv + 1), vert(iu + 1, iv + 1), u - iu, v - iv), q = clamp((e - .78) / .2, 0, 1), kn = 1 - q * q * (3 - 2 * q);
      return m > 0 ? y + (this.G.waveJS(x, z, P, t) * m - y) * kn : y;
    }, /* v147: the same two triangles per cell as the water mesh (diagonal from the cell's corner to the opposite one), not a bilinear patch: the probe, the lens and the drawn surface now agree exactly */
    /* the FFT patch: 32 x 32 sea heights (2 m apart) round the player or the camera, computed on the GPU and read back without stalling */
    seaProbe(P, cx, cz) {
      const O = this.R.sea.oc;
      if (!O || P.seaModel !== GE_SEAS[1] || !EXT_CBF)
        return;
      const n = 32, cs = 2;
      const W = this.wvG || (this.wvG = { n, cs, fb: fbo(n, n, { fmt: FULL, filter: gl.NEAREST }), h: new Float32Array(n * n * 4), pbo: gl.createBuffer(), sync: null, ok: false,
        prog: program(`#version 300 es
        precision highp float; precision highp int; precision highp sampler2DArray;
#define GE_FFTSEA
        ${GE_WAVES} in vec2 vUv; out vec4 o; uniform vec2 uO; uniform float uCs; void main(){ vec2 x=uO+(floor(gl_FragCoord.xy))*uCs; o=vec4(geFH(x),0.,0.,1.); }`) });
      const held = !!this.R.core.capture || (typeof FXHost !== 'undefined' && FXHost.held && FXHost.held()); /* a repeatable shot (capture mode) or a held clock */
      if (held && W.sync) {
        gl.deleteSync(W.sync);
        W.sync = null;
      } /* a held clock reads at once (below): an older pending read is dropped */
      if (W.sync) {
        if (gl.clientWaitSync(W.sync, 0, 0) === gl.TIMEOUT_EXPIRED)
          return;
        gl.deleteSync(W.sync);
        W.sync = null;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, W.pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, W.h);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        W.x0 = W.nx0;
        W.z0 = W.nz0;
        W.ok = true;
      }
      W.nx0 = Math.round(cx / cs) * cs - n * cs / 2;
      W.nz0 = Math.round(cz / cs) * cs - n * cs / 2;
      use(W.prog, { uO: [W.nx0, W.nz0], uCs: cs, uFL: [...GO_LC, O.N] });
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, O.disp[O.cur]);
      gl.uniform1i(W.prog.u.uFD, 0);
      target(W.fb);
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, W.fb.fb);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, W.pbo);
      if (!W.sized) {
        gl.bufferData(gl.PIXEL_PACK_BUFFER, n * n * 16, gl.STREAM_READ);
        W.sized = true;
      }
      gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      /* with the page's clock held (repeatable shots) the patch is read at once, so a picture never depends on when the GPU happened to finish */
      if (held) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, W.pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, W.h);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        W.x0 = W.nx0;
        W.z0 = W.nz0;
        W.ok = true;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
        return;
      }
      W.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    }
  } });
