/* =====================================================================
   Predator Engine · vegetation · constants, shader text and helpers of render.js that other systems use (vegetation/render_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before render.js.
   ===================================================================== */
/* Per-cascade culling of the plants' shadow set (trees and bushes). Each sun cascade used to draw every shadow-casting plant in shadow range, so a tree near the camera
   was drawn three times. Now each cascade gets only the plants inside its own box (sideways: the four side planes; along the light every caster is kept, so a tree
   between the sun and the box still casts into it). The full list stays on the CPU; the GPU buffer holds the current cascade's share. pl = null puts the full list
   back (the spot light's shadow uses it). Setting shadowCull. */
function geVegShadowCull(G, pl) {
  const V = G.veg;
  if (!V || !V.sets)
    return 0;
  let kept = 0;
  for (const s of V.sets) {
    if (!s.shadow)
      continue;
    for (const va of s.vars) {
      const b = va.bk[2];
      if (!b || !b.arr)
        continue;
      if (b.nAll === undefined || b.fresh !== V.cullN) {
        b.nAll = b.n;
        b.fresh = V.cullN;
      }
      const n = b.nAll;
      if (!n)
        continue;
      let out = b.arr, m = n;
      if (pl) {
        const C = va.shC && va.shC.length >= b.arr.length ? va.shC : (va.shC = new Float32Array(b.arr.length)), A = b.arr;
        m = 0;
        for (let i = 0; i < n; i++) {
          const o = i * 8, x = A[o], y = A[o + 1], z = A[o + 2], H = Math.max(2, A[o + 4] * (va.h || 8)), r = Math.max(2, H * .6);
          let inside = true; /* the tree's box: its height up, 0.6 of it sideways */
          for (let k = 0; k < 4; k++) {
            const p = pl[k], px = p[0] > 0 ? x + r : x - r, py = p[1] > 0 ? y + H : y - 1, pz = p[2] > 0 ? z + r : z - r;
            if (p[0] * px + p[1] * py + p[2] * pz + p[3] < 0) {
              inside = false;
              break;
            }
          }
          if (inside && GE_SHCUT && !geShSeen(GE_SHCUT, x - r, y - 1, z - r, x + r, y + H, z + r))
            inside = false; /* its shadow falls outside the view (renderer/chunks_shared.js) */
          if (inside) {
            C.set(A.subarray(o, o + 8), m * 8);
            m++;
          }
        }
        out = C;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[2]);
      if (m)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, m * 8);
      b.n = m;
      kept += m;
    }
  }
  return kept;
}
