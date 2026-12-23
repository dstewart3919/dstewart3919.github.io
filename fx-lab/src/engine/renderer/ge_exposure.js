/* =====================================================================
   Game Engine · auto exposure (after sea-state-ocean). The frame's log-average brightness is measured in a 1-pixel pass (144 taps over the image) and read back a frame
   or two later without stalling (a pixel buffer and a fence). The exposure eases toward key / brightness, within limits that keep night dark: looking toward a low sun
   no longer burns the sky and the sea to white. Applied in the final pass (uAE). Off, or without float render targets: exposure 1, nothing runs.
   ===================================================================== */
/* auto exposure (v133): a part of the renderer system; its own state (ae, aeJump, aeS) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer', { fields: ["ae", "aeJump", "aeS"], methods: {
    aeStep(P, src, dt) {
      if (P.autoExp === false || !EXT_CBF) {
        this.ae = 1;
        return;
      }
      const A = this.aeS || (this.aeS = { fb: fbo(1, 1, { fmt: FULL, filter: gl.NEAREST }), sync: [null, null], ae: [1, 1], i: 0, data: new Float32Array(4),
        pbo: [0, 1].map(() => {
          const b = gl.createBuffer();
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
          gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.STREAM_READ);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
          return b;
        }),
        prog: geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uSrc;
        void main(){ float s=0.; for(int y=0;y<12;y++) for(int x=0;x<12;x++){ vec3 c=textureLod(uSrc,(vec2(float(x),float(y))+.5)/12.,0.).rgb; s+=log(max(dot(c,vec3(.2126,.7152,.0722)),1e-4)); } o=vec4(exp(s/144.),0.,0.,1.); }`) });
      if (this.R.core.capture)
        gl.finish(); /* repeatable frames (bookmark shots): every reading has arrived by the next frame, however fast the GPU is */
      for (let k = 0; k < 2; k++) {
        const s = A.sync[k];
        if (!s)
          continue;
        if (gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED)
          continue; /* a reading that has arrived */
        gl.deleteSync(s);
        A.sync[k] = null;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, A.pbo[k]);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, A.data);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        const raw = A.data[0] / Math.max(A.ae[k], 1e-3);
        if (Number.isFinite(raw) && raw > 0)
          A.lum = raw;
      }
      if (A.lum) {
        const tgt = clamp((P.autoExpKey ?? .28) / A.lum, P.autoExpMin ?? .25, P.autoExpMax ?? 1.3), a = this.ae ?? 1;
        this.ae = this.aeJump ? tgt : a + (tgt - a) * (1 - Math.exp(-Math.min(dt, .2) * 1.8));
        this.aeJump = false;
      }
      const i = A.i;
      if (!A.sync[i]) {
        geUse(A.prog, { uSrc: { tex: src.tex } });
        target(A.fb);
        gl.bindVertexArray(quadVAO);
        gl.drawArrays(gl.TRIANGLES, 0, 3); /* start the next reading */
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, A.fb.fb);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, A.pbo[i]);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        A.sync[i] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        A.ae[i] = this.ae ?? 1;
        A.i = 1 - i;
      }
    }
  } });
Predator.keep('renderer', ['ae']);
Predator.freshIf('renderer', function () {
  this.ae = 1;
  this.aeJump = true;
  if (this.aeS) {
    const A = this.aeS;
    A.lum = 0;
    for (let k = 0; k < 2; k++)
      if (A.sync[k]) {
        gl.deleteSync(A.sync[k]);
        A.sync[k] = null;
      }
    A.i = 0;
  }
}); /* exposure meters again */
