/* =====================================================================
   Predator Engine · lighting · constants, shader text and helpers of pe_ssao.js that other systems use (lighting/pe_ssao_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_ssao.js.
   ===================================================================== */
const GESAO_BLUR = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; uniform vec2 uDir;
  void main(){ vec2 c=texture(uA,vUv).rg; float s=c.r, w=1.; for(int i=1;i<=3;i++){ for(int k=-1;k<=1;k+=2){ vec2 q=texture(uA,vUv+uDir*float(i*k)).rg; float ww=exp(-abs(q.g-c.g)/max(c.g*.03,.05))*(1.-float(i)*.2); s+=q.r*ww; w+=ww; } } o0=vec4(s/w,c.g,0.,1.); }`;
const GESAO_APPLY = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; void main(){ float a=texture(uA,vUv).r; o0=vec4(vec3(a),1.); }`;
