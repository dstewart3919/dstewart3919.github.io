/* =====================================================================
   Predator Engine · renderer · constants, shader text and helpers of pe_velocity.js that other systems use (renderer/pe_velocity_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_velocity.js.
   ===================================================================== */
function geLensAdd(o) {
  const n = GE_SET_LENS_ENGINE._note;
  delete GE_SET_LENS_ENGINE._note;
  Object.assign(GE_SET_LENS_ENGINE, o);
  if (n !== undefined)
    GE_SET_LENS_ENGINE._note = n;
}
/* shared by the velocity passes and the sharp TAA: a world point through last frame's camera -> its place on the screen then */
const GE_VEL_PREV = `uniform vec3 uPRo,uPF,uPR,uPU; uniform vec2 uPZ;   /* last frame's camera: eye, forward, right, up; zoom and aspect */
  vec2 gePrevUv(vec3 wp){ vec3 q=wp-uPRo; float z=dot(q,uPF); if(z<=1e-3) return vec2(-10.); return vec2(dot(q,uPR)/uPZ.y,dot(q,uPU))/z*uPZ.x*.5+.5; }`;
