/* =====================================================================
   Predator Engine · water · constants, shader text and helpers of water_reflfix.js that other systems use (water/water_reflfix_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before water_reflfix.js.
   ===================================================================== */
const GE_WRF_DECL = `
        uniform vec4 uSunFx; uniform vec3 uSunFx2; vec3 wrfSun=vec3(0.);   /* exact sun on, share of the old glint kept, smooth normals on, the sky has a true disc | the disc's radius (rad), its brightness, how much of the ripples and waves move it */`;
const GE_WRF_NG = `
          if(uSunFx.z>.5){ float so=t.a*smoothstep(.2,3.5,dW); ng=normalize(mix(ng,vec3(0.,1.,0.),so));   /* the sea: flat under the wave formula */
            if(so<.99&&length(vP-uEye)<300.){ float tx=1./float(textureSize(uT,0).x); vec2 a=vec2(tx,0.), b=vec2(0.,tx); float wl=texture(uW,uv-a).r, wr=texture(uW,uv+a).r, wd=texture(uW,uv-b).r, wu=texture(uW,uv+b).r, mn=min(min(wl,wr),min(wd,wu));
              if(mn>.01){ vec3 ns=normalize(vec3(wl+texture(uT,uv-a).r-wr-texture(uT,uv+a).r,2.*uS*tx,wd+texture(uT,uv-b).r-wu-texture(uT,uv+b).r)); ng=normalize(mix(ng,ns,smoothstep(.01,.1,mn)*(1.-so))); } } }`;
const GE_WRF_REFL = `
          if(uSunFx.z>.5) refl=mix(refl,body,smoothstep(.02,-.1,reflect(V,n).y)*.85);   /* a wave face that looks below the horizon mirrors the water in front of it, not the sky folded back up (the fold drew a bright line of horizon along every such face) */
          if(uSunFx.x>.5){ vec3 R0=reflect(V,normalize(mix(vec3(0.,1.,0.),n,uSunFx2.z))); float sd=dot(R0,uSunL);   /* the disc sits where still water would mirror it; ripples and waves only nudge it (the glitter they make is the soft glint) */ if(sd>.994&&R0.y>0.){
              if(uSunFx.w>.5){ float ang=length(cross(R0,uSunL)); refl=mix(refl,min(refl,textureLod(uSkyCube,normalize(R+normalize(vec3(uSunL.z,0.,-uSunL.x))*.3),2.).rgb*2.2),smoothstep(.9994,.9998,sd));   /* the blurred sun out: no brighter here than the sky 17 degrees to the side of it */
                wrfSun=uSunC*uExp*uSunFx2.y*smoothstep(uSunFx2.x,uSunFx2.x*.83,ang)*(.4+.6*sqrt(max(1.-ang*ang/(uSunFx2.x*uSunFx2.x),0.)))*clamp((shd-.45)/.55,0.,1.); refl+=wrfSun; }   /* the disc in */
              else if(R0.y>.02) refl=mix(refl,textureLod(uSkyCube,R0,0.).rgb,smoothstep(.994,.997,sd)); } }   /* the cube holds the sun: read where it truly is */`;
const GE_WRF_COL = `
          if(uSunFx.x>.5){ vec3 blob=uSunC*uExp*pow(max(dot(R,uSunL),0.),350.)*4.*shd; float keep=mix(uSunFx.y,max(uSunFx.y,.6),oc*clamp(uWaveH*2.5,0.,1.)); col-=blob*(1.-keep); ocGl=blob*keep+wrfSun*F; }   /* a sea with waves keeps most of the soft glitter (its ripples are finer than a pixel); calm water shows the disc */`;
/* the sky cube's sun (sky/shaders.js): the lobe the library's sky draws is swapped for one of the asked width (uSunLobe: exponent, brightness; 0 = leave it) */
const GE_WRF_CUBE = `
          if(uSunLobe.x>0.&&uEnv==0&&rd.y>-.03){ float sd=max(dot(rd,uSunL),0.); c+=uSunC*(pow(sd,uSunLobe.x)*uSunLobe.y-pow(sd,1400.)*28.); }`;
