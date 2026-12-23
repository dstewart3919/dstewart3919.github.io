/* =====================================================================
   Predator Engine · renderer · big merged meshes drawn in blocks (renderer/chunks_shared.js). v193.  @after engine/core/core_noise.js
   A merged mesh (all the static rocks, the sea stacks) is one draw, so the whole island's were drawn in every view and every shadow map, wherever the camera was.
   geChunks(pos,idx,cell)   puts the triangles in order by the square of the map they stand in (idx is reordered in place; same triangles, same vertices) and
                            returns the blocks: [{at,n,b:[x0,y0,z0,x1,y1,z1]}]
   geChunksIn(C,VP,bendR,hid) the runs of blocks a view needs: outside its frustum is left out, and with hid (the Hidden system) what is behind something too.
                            Neighbouring blocks go in one run. Returns C.runs: [first,count, first,count, ...] of C.nRuns numbers.
   geChunksDraw(C,...)      draws them (the vertex array bound, 32-bit indices), returns the draw calls.
   geShCut(X,mat,lowest)    for the nearest sun shadow map, which is drawn again every frame: a caster only matters when its shadow can be seen, so its box is stretched
                            along the sunlight down to the lowest ground and left out when that never enters the camera's view. While it is set (GE_SHCUT), the
                            blocks, the plants (vegetation/render.js) and the ground (geShCutBlocks) drawn into that map ask it. Not while the water mirrors the
                            scene (the mirror sees ground the camera does not). Setting shadowSeen; off = every caster in the map's area.
   Setting blockCull (group Performance); off = the whole mesh in one draw, as before.
   ===================================================================== */
function geChunks(pos, idx, cell) {
  const nt = idx.length / 3, key = new Float64Array(nt), box = new Map();
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3, i = Math.floor(pos[a] / cell) + 2048, j = Math.floor(pos[a + 2] / cell) + 2048;
    key[t] = (j * 4096 + i) * 16777216 + t;
  }
  key.sort();
  const old = idx.slice(), L = [];
  let last = -1, C = null;
  for (let q = 0; q < nt; q++) {
    const c = Math.floor(key[q] / 16777216), t = key[q] - c * 16777216;
    if (c !== last) {
      last = c;
      L.push(C = { at: q * 3, n: 0, b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], seen: { pic: -1, a: 0, b: 0 } });
    }
    for (let v = 0; v < 3; v++) {
      const i = old[t * 3 + v], p = i * 3;
      idx[q * 3 + v] = i;
      for (let k = 0; k < 3; k++) {
        if (pos[p + k] < C.b[k])
          C.b[k] = pos[p + k];
        if (pos[p + k] > C.b[k + 3])
          C.b[k + 3] = pos[p + k];
      }
    }
    C.n += 3;
  }
  L.total = idx.length;
  L.runs = new Int32Array(L.length * 2 + 2);
  L.nRuns = 0;
  return L;
}
let GE_SHCUT = null;
function geShCut(X, mat, lowest) {
  const P = X.P, L = X.L;
  if (P.shadowSeen === false || !X.VP || !L || L[1] < .06)
    return GE_SHCUT = null;
  return GE_SHCUT = { mat, pl: FXR.planes(X.VP), L, lowest: lowest - 2, R: X.PN && Predator.R.planet && Predator.R.planet.bendR || 0 };
}
/* can the shadow of this box be in view? */
function geShSeen(C, x0, y0, z0, x1, y1, z1) {
  const L = C.L, far = Math.max(0, y1 - C.lowest) / L[1] + 4;
  if (C.R) {
    const m = Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1))) + far;
    y0 -= m * m / (2 * C.R) * 1.1 + .5;
  }
  for (const p of C.pl) {
    const along = -(p[0] * L[0] + p[1] * L[1] + p[2] * L[2]) * far;
    if (p[0] * (p[0] > 0 ? x1 : x0) + p[1] * (p[1] > 0 ? y1 : y0) + p[2] * (p[2] > 0 ? z1 : z0) + p[3] + Math.max(0, along) < 0)
      return false;
  }
  return true;
}
/* the ground blocks drawn into the shadow map (vis: 256 flags, B: their boxes) */
function geShCutBlocks(vis, B) {
  if (GE_SHCUT && B)
    for (let c = 0, o = 0; c < 256; c++, o += 6)
      if (vis[c] && !geShSeen(GE_SHCUT, B[o], B[o + 1], B[o + 2], B[o + 3], B[o + 4], B[o + 5]))
        vis[c] = 0;
  return vis;
}
function geChunksIn(C, VP, bendR, hid) {
  const pl = FXR.planes(VP), P = typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {}, R = C.runs;
  let n = 0;
  if (P.blockCull === false) {
    R[0] = 0;
    R[1] = C.total;
    return C.nRuns = 2;
  }
  for (const c of C) {
    const b = c.b;
    let y0 = b[1];
    if (bendR) {
      const m = Math.hypot(Math.max(Math.abs(b[0]), Math.abs(b[3])), Math.max(Math.abs(b[2]), Math.abs(b[5])));
      y0 -= m * m / (2 * bendR) * 1.1 + .5; /* on the planet the ground falls away: the box reaches down to it */
    }
    let inside = true;
    for (let k = 0; k < pl.length && inside; k++) {
      const p = pl[k];
      inside = p[0] * (p[0] > 0 ? b[3] : b[0]) + p[1] * (p[1] > 0 ? b[4] : y0) + p[2] * (p[2] > 0 ? b[5] : b[2]) + p[3] >= 0;
    }
    if (inside && GE_SHCUT && GE_SHCUT.mat === VP)
      inside = geShSeen(GE_SHCUT, b[0], b[1], b[2], b[3], b[4], b[5]);
    if (!inside || (hid && hid.ask(c.seen, b[0], y0, b[2], b[3], b[4], b[5])))
      continue;
    if (n && R[n - 2] + R[n - 1] === c.at)
      R[n - 1] += c.n;
    else {
      R[n++] = c.at;
      R[n++] = c.n;
    }
  }
  return C.nRuns = n;
}
function geChunksDraw(C, VP, bendR, hid) {
  geChunksIn(C, VP, bendR, hid);
  if (C.ml && Predator.R.meshlets) { /* inside the blocks: only the clusters in view that face it (renderer/pe_meshlets.js) */
    if (!C.nRuns)
      return 0;
    if (Predator.R.meshlets.draw(C.ml, VP, { bendR, runs: C.runs, nRuns: C.nRuns }) >= 0)
      return 1;
  }
  for (let i = 0; i < C.nRuns; i += 2)
    gl.drawElements(gl.TRIANGLES, C.runs[i + 1], gl.UNSIGNED_INT, C.runs[i] * 4);
  return C.nRuns >> 1;
}
