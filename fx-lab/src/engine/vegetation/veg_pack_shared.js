/* =====================================================================
   Predator Engine · vegetation · packed plant vertices (vegetation/veg_pack_shared.js). v193.  @after engine/vegetation/settings.js
   A plant vertex was 60 bytes in five buffers (64 in six for a merged tree), all 32-bit floats. Packed it is 36 to 44 bytes in one buffer, so the GPU reads less
   per vertex, and a vertex's parts sit together. What the shader receives is the same to well under one step of an 8-bit colour:
   position 32-bit float · normal 10 bits a part · colour, texture place and sway 16 bits a part (32-bit floats for any of them that goes outside 0 to 1).
   geVegVerts(P,N,C,U,W,L) makes the buffer, sets the attributes 0 to 4 (and 7 when L is given) on the bound vertex array, and returns {bufs, bytes}.
   Setting vegPack (group Performance), used when a plant is grown; off = the float buffers as before.
   ===================================================================== */
function geVegPackOn() {
  const P = typeof state !== 'undefined' && state.game_engine && state.game_engine.fx;
  return !P || P.vegPack !== false;
}
function geVegVerts(P, N, C, U, W, L) {
  const n = P.length / 3, bufs = [];
  const buf = data => {
    const b = gl.createBuffer();
    bufs.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  const atts = [];
  const att = (loc, size, type, norm, stride, off) => {
    atts.push([bufs[bufs.length - 1], loc, size, type, norm, stride, off]);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, type, norm, stride, off);
  };
  if (!geVegPackOn()) {
    for (const [loc, a, size] of [[0, P, 3], [1, N, 3], [2, C, 3], [3, U, 2], [4, W, 4], [7, L, 1]])
      if (a) {
        buf(a);
        att(loc, size, gl.FLOAT, false, 0, 0);
      }
    return { bufs, atts, bytes: n * (L ? 64 : 60) };
  }
  const inside = (a, lo) => {
    for (let i = 0; i < a.length; i++)
      if (!(a[i] >= lo && a[i] <= 1))
        return false;
    return true;
  };
  const parts = [], add = (loc, a, size, kind) => {
    const o = parts.length ? parts[parts.length - 1].end : 0;
    parts.push({ loc, a, size, kind, off: o, end: o + (kind === 'f' ? size * 4 : kind === 'n' || kind === 'b' ? 4 : size + (size & 1) << 1) });
  };
  add(0, P, 3, 'f');
  add(1, N, 3, inside(N, -1) ? 'n' : 'f');
  add(2, C, 3, inside(C, 0) ? 's' : 'f');
  add(3, U, 2, inside(U, 0) ? 's' : 'f');
  add(4, W, 4, inside(W, 0) ? 's' : 'f');
  if (L)
    add(7, L, 1, 'b');
  const st = parts[parts.length - 1].end, B = new ArrayBuffer(n * st), F = new Float32Array(B), S = new Uint16Array(B), I = new Uint32Array(B), Q = new Uint8Array(B);
  for (const p of parts) {
    const a = p.a, s = p.size;
    for (let i = 0, o = p.off; i < n; i++, o += st) {
      if (p.kind === 'f')
        for (let c = 0; c < s; c++)
          F[(o >> 2) + c] = a[i * s + c];
      else if (p.kind === 's')
        for (let c = 0; c < s; c++)
          S[(o >> 1) + c] = Math.round(a[i * s + c] * 65535);
      else if (p.kind === 'n')
        I[o >> 2] = (Math.round(a[i * 3] * 511) & 1023) | (Math.round(a[i * 3 + 1] * 511) & 1023) << 10 | (Math.round(a[i * 3 + 2] * 511) & 1023) << 20;
      else
        Q[o] = a[i];
    }
  }
  buf(B);
  for (const p of parts)
    if (p.kind === 'n')
      att(p.loc, 4, gl.INT_2_10_10_10_REV, true, st, p.off);
    else
      att(p.loc, p.size, p.kind === 'f' ? gl.FLOAT : p.kind === 's' ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE, p.kind === 's', st, p.off);
  return { bufs, atts, bytes: n * st };
}
/* the same vertices on another vertex array (the bound one): GPU grass and the streamed land draw a plant with instances of their own. The index buffer is the mesh's last. */
function geVegBind(pt) {
  for (const [b, ...a] of pt.atts) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.enableVertexAttribArray(a[0]);
    gl.vertexAttribPointer(...a);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pt.bufs[pt.bufs.length - 1]);
}
