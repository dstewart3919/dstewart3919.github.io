/* =====================================================================
   Predator Engine · terrain · the ground cache's shader text (terrain/pe_ground_cache_shared.js). v206. No system in here: used by the ground shader (terrain/shaders.js) and pe_ground_cache.js.
   GE_GCBAKE  the ground shader that blends the layers into the cache: a second output for the normal, the height and how far parallax slides this ground.
   GE_GCREAD  the ground shader that reads them back. uGcR[k] = ring k: middle x and z, half its width, 1 = ready. One layer a ring in two array textures: uGc colour (square root) and
              roughness; uGn, half as wide, normal x and z, height, parallax. A place in the world always lands on the same texel (the texture repeats), so moving never slides or re-samples the ground.
   ===================================================================== */
const GE_GCACHE_RINGS = 5;
const GE_GCACHE_GLSL = `
#ifdef GE_GCBAKE
  layout(location=1) out vec4 oGc; float gcPar=0., gcParW=0.;
#define GC_PMAX .5
#define GC_PAR(i,q) { gcPar+=uMB[i==0?2:i].x*q; gcParW+=q; }
#else
#define GC_PAR(i,q)
#endif
#ifdef GE_GCREAD
#define GC_PMAX .5
  uniform sampler2DArray uGc,uGn,uGcS; uniform vec4 uGcR[${GE_GCACHE_RINGS}]; uniform vec2 uGcP;   /* uGcP: parallax strength, distance where the fine normals end */
  void gcRing(int k,vec2 xz,vec3 E,float dist,vec2 dx,vec2 dy,out vec4 a,out vec4 b){ float w=.5/uGcR[k].z, L=float(k); dx*=w; dy*=w; vec2 u=xz*w;
    b=textureGrad(uGn,vec3(u,L),dx,dy);
    if(uGcP.x>0.&&dist<48.&&b.a>.002){ u+=E.xz/max(E.y,.3)*b.a*GC_PMAX*uGcP.x*(1.-smoothstep(24.,48.,dist))*(b.z-.5)*w; b=textureGrad(uGn,vec3(u,L),dx,dy); }   /* parallax: the ground slides toward the eye by its own height */
    a=textureGrad(uGc,vec3(u,L),dx,dy); }
  void gcRead(vec2 xz,vec3 V,float dist,vec2 dx,vec2 dy,inout vec3 col,inout float ro,inout float hf,inout vec2 nf){
    for(int k=0;k<${GE_GCACHE_RINGS};k++){ if(uGcR[k].w<.5) continue; vec2 d=abs(xz-uGcR[k].xy); float e=max(d.x,d.y)/uGcR[k].z; if(e>.96) continue;
      vec4 a,b; gcRing(k,xz,-V,dist,dx,dy,a,b); float f=smoothstep(.8,.95,e);
      if(f>0.&&k<${GE_GCACHE_RINGS - 1}&&uGcR[k+1].w>.5){ vec4 a2,b2; gcRing(k+1,xz,-V,dist,dx,dy,a2,b2); a=mix(a,a2,f); b=mix(b,b2,f); }
      col=a.rgb*a.rgb; ro=a.a; hf=b.z; nf=(b.xy*2.-1.)*(1.-smoothstep(uGcP.y*.55,uGcP.y,dist)); return; }
    vec4 m=texture(uMac,clamp(xz/uS+.5,0.,1.)); col=m.rgb*m.rgb; ro=m.a; }
#endif
`;
