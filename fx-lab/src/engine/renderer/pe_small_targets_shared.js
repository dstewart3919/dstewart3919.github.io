/* =====================================================================
   Predator Engine · renderer · small colour buffers (renderer/pe_small_targets_shared.js). v205. No system in here.
   geColorRT(w,h) -> a target for light that needs no alpha and gets blurred or glows: 11, 11 and 10 bits of floating point, 4 bytes a pixel instead of 8, so a phone moves half
   as much memory for it. Used by the emissive layer and the bloom chain. Where the GPU cannot draw into that format, or with the setting smallTargets off: 16-bit
   float, as before. Its steps are about 1.5% of the brightness: fine under a blur, too coarse for the sky or the finished picture, which stay at 16 bits.
   geSmallOn(P)       whether to use it (whoever keeps a target asks each frame, and makes it again when the answer changes)
   ===================================================================== */
function geSmallOn(P) {
  return !(P && P.smallTargets === false) && !!EXT_CBF;
}
function geColorRT(w, h, on) {
  if (!on)
    return fbo(w, h);
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.HALF_FLOAT, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(tex);
    gl.deleteFramebuffer(fb);
    return fbo(w, h);
  }
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return {
    tex, fb, w, h, texel: [1 / w, 1 / h], dispose() {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fb);
    }
  };
}
