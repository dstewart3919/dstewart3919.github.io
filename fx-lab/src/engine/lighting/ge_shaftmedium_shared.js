/* =====================================================================
   Predator Engine · lighting · constants, shader text and helpers of ge_shaftmedium.js that other systems use (lighting/ge_shaftmedium_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_shaftmedium.js.
   ===================================================================== */
/* put into the shafts' shader (LX.vol in ge_lights.js) before its main(): sh1() and hgN() are that shader's */
const GE_SHM_GLSL = `
#ifdef GE_SHMED
  uniform vec4 uShM;   /* fog-tied strength (0 = fixed haze), under water on, wave pattern, under-water strength */
  vec3 shmFog(vec3 rd,float D,float j){ float fk=clamp(uFog/.0006,0.,12.), tE=min(D,min(uSh.w,3./max(uFog,1e-5))), n=uSh.z, dt=tE/n, t=dt*j, s=0., tr=1., c0=geCloudSh(uEye+rd*min(tE,30.)), c1=geCloudSh(uEye+rd*tE);
    for(int i=0;i<32;i++){ if(float(i)>=n) break; vec3 p=uEye+rd*t; float ja=j*6.2832+float(i)*2.4, den=exp(-max(p.y,0.)/max(uFogH,60.));
      s+=sh1(p,vec2(cos(ja),sin(ja))*(1.6/2048.))*mix(c0,c1,t/tE)*den*tr*smoothstep(0.,12.,t)*dt; tr*=exp(-den*(uFog*1.5+uSh.y*.0015)*dt); t+=dt; }   /* the ray dims as the haze itself dims the scene */
    vec3 ins=uSunC*s*fk*hgN(dot(rd,uSunL),uG)*uSh.y*.0006*uShM.x*max(uSunL.y*4.,0.)/(1.+max(uSunL.y*4.,0.)); return ins/(1.+dot(ins,vec3(.3,.6,.1))*.8); }
  bool shmUnder(){ return uShM.y>.5&&uUW.x>.5&&uEye.y<uUW.y; }
  vec3 shmWater(vec3 rd,float D,float j){ float wl=uUW.y, tE=min(D,60.); if(rd.y>1e-4) tE=min(tE,(wl-uEye.y)/rd.y); float n=uSh.z, dt=tE/n, t=dt*j, sy=max(uUWr.y,.15); vec3 s=vec3(0.);
    for(int i=0;i<32;i++){ if(float(i)>=n) break; vec3 p=uEye+rd*t; float up=max(wl-p.y,0.)/sy, ja=j*6.2832+float(i)*2.4; vec2 q=(p.xz+uUWr.xz*up)*.35;
      float ca=noise(vec3(q+uTime*.3,uTime*.45)), cb=noise(vec3(q*1.7-uTime*.25+4.,uTime*.35)), wv=mix(1.,.3+pow(max(1.-abs(ca-cb)*2.,0.),4.)*2.4,uShM.z);   /* where the waves above focus the sun */
      s+=sh1(p,vec2(cos(ja),sin(ja))*(1.6/2048.))*wv*exp(-uUWs*(up+t))*dt; t+=dt; }   /* the sun down through the water to this step, then back to the eye */
    return uSunC*s*uwHG(dot(rd,uUWr),.8)*uShM.w*.3*clamp(uSunL.y*3.,0.,1.); }
#endif
`;
