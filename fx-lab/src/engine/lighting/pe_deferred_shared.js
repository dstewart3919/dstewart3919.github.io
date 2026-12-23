/* =====================================================================
   Predator Engine · lighting · constants, shader text and helpers of pe_deferred.js that other systems use (lighting/pe_deferred_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_deferred.js.
   ===================================================================== */
const GED_CMP = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uL; void main(){ o0=vec4(texture(uL,vUv).rgb,0.); }`;
