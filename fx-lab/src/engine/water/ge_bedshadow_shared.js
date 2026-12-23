/* =====================================================================
   Predator Engine · water · constants, shader text and helpers of ge_bedshadow.js that other systems use (water/ge_bedshadow_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_bedshadow.js.
   ===================================================================== */
/* put into the bed's shader (OCEAN_BED_FS) after its uniforms: uT is the height map (r = height in metres, sea level 0) */
const GE_BEDSH_GLSL = `
#ifdef GE_BEDSH
  uniform vec4 uBedK;   /* march on, steps, highest land (m), edge softness per metre */
  float geBedSh(vec3 p,vec3 n){ int ci; float s=geShadow(p,n,ci);
    if(uBedK.x>.5&&uSunL.y>.005&&s>.01){ float tm=min(max(uBedK.z-p.y,1.)/max(uSunL.y,.02),uS*1.6), r=1., j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<24;i++){ if(float(i)>=uBedK.y) break; float u=(float(i)+j)/uBedK.y, t=2.+tm*u*u; vec3 q=p+uSunL*t; vec2 uv=q.xz/uS+.5;
        if(any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999)))) continue; float h=textureLod(uT,uv,0.).r; r=min(r,clamp((q.y-h)/(.6+t*uBedK.w)+.5,0.,1.)); if(r<=0.) break; }
      s=min(s,r); }
    return s; }
#endif
`;
