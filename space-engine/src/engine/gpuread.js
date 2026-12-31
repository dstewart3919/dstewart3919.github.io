/* Asks the graphics chip a small question without waiting for the answer. ask() copies a few pixels aside; take(), a
   frame or so later, gives them if they have arrived, or null. Reading them straight away would hold the page up until
   the chip had finished everything before it. */
export function makeReader(w, h, float = false) {
  const n = w * h * 4,
    out = float ? new Float32Array(n) : new Uint8Array(n);
  let buf = null,
    sync = null;
  return {
    get busy() {
      return !!sync;
    },
    ask(r, target) {
      if (sync) return;
      const gl = r.getContext(),
        was = r.getRenderTarget();
      r.setRenderTarget(target);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, out.byteLength, gl.STREAM_READ);
      gl.readPixels(0, 0, w, h, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      r.setRenderTarget(was);
    },
    take(r) {
      if (!sync) return null;
      const gl = r.getContext(),
        s = gl.clientWaitSync(sync, 0, 0);
      if (s === gl.TIMEOUT_EXPIRED) return null;
      gl.deleteSync(sync);
      sync = null;
      if (s === gl.WAIT_FAILED) {
        gl.deleteBuffer(buf);
        return null;
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(buf);
      return out;
    },
  };
}
