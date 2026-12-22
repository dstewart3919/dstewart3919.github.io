/* =====================================================================
   Predator Engine · lighting · shared shader code for clustered lights and the baked light map (lighting/light_glsl.js). Built before core/core_shaders.js,
   which puts it into GE_LAMP_GLSL (so every lit surface has it). The data and the systems are in lighting/pe_clusters.js and lighting/pe_lightmap.js.
   One texture (uLC, 256 wide, 32-bit floats) holds both, so a lit shader pays one texture unit for the two:
   rows 0..255    the light map: a top-down square of ground round the camera; rgb = baked lamp light falling on the ground there, a = the ground height
   rows 256..383  the clusters: the view is cut into 16 x 9 tiles x 24 depth slices; per cluster a header (where its list starts, how many), then the lights
          (3 texels each, the same layout as the forward uniforms), then the index lists (4 light numbers a texel)
   geLmIn: a surface that reads the light map (ground, plants, rocks) starts with GE_HEAD+GE_LM_ON and sets geLmIn to 1 at the top of main(); geSpot() then adds the map, and lights that are
   both baked and real-time are left out of the real-time sum there (they are in the map already).
   ===================================================================== */
const GE_CL_X = 16, GE_CL_Y = 9, GE_CL_Z = 24, GE_CL_N = GE_CL_X * GE_CL_Y * GE_CL_Z, GE_CL_LMAX = 512, GE_CL_LT0 = GE_CL_N, GE_CL_IT0 = GE_CL_N + GE_CL_LMAX * 3, GE_CL_ROWS = 128, GE_CL_PER = 96;
/* only the shaders that read the light map put GE_LM_ON before GE_COMMON: so turning the map on recompiles just them (a program's flag key holds the
   flags its own source names, and the shared code names GE_LMAPON, never the flag itself) */
const GE_LM_ON = `
#ifdef GE_LMAP
#define GE_LMAPON
#endif
`;
const GE_CLUST_GLSL = `
  float geLmIn=0.;
#if defined(GE_CLUST)||defined(GE_LMAPON)
  uniform highp sampler2D uLC;
#endif
#ifdef GE_LMAPON
  uniform vec4 uLMW;   /* the light map's square: x0, z0, 1/size, strength */
#endif
  vec3 geLM(vec3 p){
#ifdef GE_LMAPON
    vec2 q=(p.xz-uLMW.xy)*uLMW.z, uv=q*256.-.5; if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(254.)))) return vec3(0.);
    ivec2 i=ivec2(floor(uv)); vec2 f=fract(uv); vec4 a=texelFetch(uLC,i,0), b=texelFetch(uLC,i+ivec2(1,0),0), c=texelFetch(uLC,i+ivec2(0,1),0), d=texelFetch(uLC,i+ivec2(1,1),0);
    vec4 m=mix(mix(a,b,f.x),mix(c,d,f.x),f.y); vec2 e=smoothstep(0.,.06,q)*smoothstep(1.,.94,q);
    return m.rgb*(1.-smoothstep(2.5,7.,p.y-m.a))*e.x*e.y*uLMW.w;   /* fades out above the ground (tree tops, roofs) and at the square's edge */
#else
    return vec3(0.);
#endif
  }
#ifdef GE_CLUST
  uniform vec4 uClE,uClF,uClR,uClU;   /* the clusters' camera: eye + zoom, forward + nearest slice, right + aspect, up + slices per log step */
  vec4 geClT(int t){ return texelFetch(uLC,ivec2(t&255,256+(t>>8)),0); }
  /* the lights of the cluster p is in; false when p is outside the clusters' view (then the forward slots light it: reflections, behind the camera) */
  bool geClLamps(vec3 p,vec3 n,inout vec3 s){ vec3 v=p-uClE.xyz; float vz=dot(v,uClF.xyz); if(vz<=.01) return false;
    vec2 sc=vec2(dot(v,uClR.xyz)*uClE.w/(vz*uClR.w),dot(v,uClU.xyz)*uClE.w/vz); if(abs(sc.x)>=1.||abs(sc.y)>=1.) return false;
    int sl=vz<=uClF.w?0:int(log(vz/uClF.w)*uClU.w); if(sl>=${GE_CL_Z}) return false; ivec2 tc=min(ivec2((sc*.5+.5)*vec2(${GE_CL_X}.,${GE_CL_Y}.)),ivec2(${GE_CL_X - 1},${GE_CL_Y - 1}));
    vec4 h=geClT((sl*${GE_CL_Y}+tc.y)*${GE_CL_X}+tc.x); int off=int(h.x), cnt=int(h.y); vec4 q=vec4(0.);
    for(int i=0;i<${GE_CL_PER};i++){ if(i>=cnt) break; int k=off+i, c4=k&3; if(i==0||c4==0) q=geClT(${GE_CL_IT0}+(k>>2));
      int li=${GE_CL_LT0}+int(c4==0?q.x:c4==1?q.y:c4==2?q.z:q.w)*3; vec4 a=geClT(li); vec3 d=a.xyz-p; float dd=dot(d,d); if(dd>a.w*a.w) continue;
      vec4 cc=geClT(li+1); float fl=cc.w; if(geLmIn>.5&&mod(fl,2.)>.5) continue; float dl=sqrt(dd); vec3 L=d/dl; float nl=max(dot(n,L),0.); if(nl<=0.) continue;
      float k2=1.; if(fl>1.5){ vec4 sd=geClT(li+2); k2=smoothstep(sd.w,sd.w+(1.-sd.w)*.35,dot(-L,sd.xyz)); } float fall=1.-smoothstep(a.w*.6,a.w,dl); s+=cc.rgb*nl*k2*fall/(dd+.3); }
    return true; }
#endif
`;
