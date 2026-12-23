/* =====================================================================
   Predator Engine · renderer · constants, shader text and helpers of pe_emissive.js that other systems use (renderer/pe_emissive_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_emissive.js.
   ===================================================================== */
const GE_EMIT_GLSL = `
#ifdef GE_EMIT
  layout(location=3) out vec4 oE;
  void geEm(vec3 c,float a){ oE=vec4(max(c,vec3(0.)),a); }
#else
  void geEm(vec3 c,float a){}
#endif
`;
