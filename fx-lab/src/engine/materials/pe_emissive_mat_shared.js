/* =====================================================================
   Predator Engine · materials · constants, shader text and helpers of pe_emissive_mat.js that other systems use (materials/pe_emissive_mat_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_emissive_mat.js.
   ===================================================================== */
const GE_EM_MAPS = ['flat', 'veins', 'crystal', 'lava', 'image'];
/* the object shaders' part: uEmC = colour, strength; uEmM = map, scale, pulse, time */
const GE_EM_GLSL = `uniform vec4 uEmC,uEmM; uniform sampler2D uEmMap;
  float emH3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float emN3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(mix(emH3(i),emH3(i+vec3(1,0,0)),u.x),mix(emH3(i+vec3(0,1,0)),emH3(i+vec3(1,1,0)),u.x),u.y),mix(mix(emH3(i+vec3(0,0,1)),emH3(i+vec3(1,0,1)),u.x),mix(emH3(i+vec3(0,1,1)),emH3(i+vec3(1,1,1)),u.x),u.y),u.z); }
  vec3 geEmMatP(vec3 p,vec3 n,vec4 uEmC,vec4 uEmM){ if(uEmC.a<=0.) return vec3(0.); int k=int(uEmM.x+.5); vec3 q=p*uEmM.y, mc=vec3(1.); float m=1.;
    if(k==1){ float v=1.-abs(2.*emN3(q)-1.), v2=1.-abs(2.*emN3(q*2.3+7.)-1.); m=pow(v,10.)+.5*pow(v2,14.); }
    else if(k==2){ vec3 c=floor(q*1.5); vec3 fn=normalize(vec3(emH3(c+1.),emH3(c+2.),emH3(c+3.))-.5); m=smoothstep(.55,.9,emH3(c))*(.45+.55*pow(abs(dot(n,fn)),2.))+.08; }
    else if(k==3){ float v=1.-abs(2.*emN3(q*.6)-1.); m=pow(v,7.)*1.4+.12*smoothstep(.3,.8,emN3(q*.25)); }
    else if(k==4){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-4; mc=texture(uEmMap,q.zy).rgb*w.x+texture(uEmMap,q.xz).rgb*w.y+texture(uEmMap,q.xy).rgb*w.z; }
    m*=1.+uEmM.z*.5*sin(uEmM.w*2.4+emN3(q*.35)*6.283);
    return uEmC.rgb*uEmC.a*mc*max(m,0.); }
  vec3 geEmMat(vec3 p,vec3 n){ return geEmMatP(p,n,uEmC,uEmM); }
  /* a rock's glow by the fraction it carries (rocks/ge_rocks.js): .25 rock-smasher's glowing crystal, .75 its magma and lava flow (their own looks), .5 the Glow: rocks setting */
  vec3 geEmRock(vec3 p,vec3 n,float g){ if(g<.1) return vec3(0.); if(g<.4) return geEmMatP(p,n,vec4(.35,.8,1.,2.5),vec4(2.,1.2,.25,uEmM.w)); if(g>.6) return geEmMatP(p,n,vec4(1.,.32,.06,3.),vec4(3.,.9,.3,uEmM.w)); return geEmMat(p,n); }`;
/* the ground's part: uEmL[layer] = colour x strength, map (-1 = none); uGem = on, ridge threshold, time, scale */
/* glints into the emissive layer (setting glintEm): the sea's sun glint (water/shaders.js, water/ocean_surface.js) and the sand's sparkle and wet sheen
   (terrain/shaders.js), handed over by the pass that draws them, so the bloom picks them up without a lower threshold and without a pass of their own */
const GE_GLINT_GLSL = `${GE_EMIT_GLSL} uniform float uGlintEm; vec3 ocGl=vec3(0.);
  void geGlintOut(vec3 g,vec3 Vf,float dist){ geEm((geFog(g*uExp,Vf,dist)-geFog(vec3(0.),Vf,dist))*uGlintEm,1.); }`;
const GE_TEM_GLSL = `${GE_EMIT_GLSL} uniform vec4 uEmL[${GE_NL}], uGem; uniform float uGlintEm; vec3 gEm=vec3(0.), gGl=vec3(0.); float gRdg=-1.;
  float gemH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float gemN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gemH(i),gemH(i+vec2(1,0)),f.x),mix(gemH(i+vec2(0,1)),gemH(i+vec2(1,1)),f.x),f.y); }
  float gemRidge(vec2 uc){ if(gRdg>=0.) return gRdg; ivec2 S=textureSize(uT,0), c=ivec2(uc*vec2(S)); float h=texelFetch(uT,c,0).r, a=0.;
    for(int i=0;i<4;i++){ ivec2 o=ivec2(i==0?2:i==1?-2:0,i==2?2:i==3?-2:0); a+=texelFetch(uT,clamp(c+o,ivec2(0),S-1),0).r; } gRdg=smoothstep(uGem.y*.25,uGem.y,h-a*.25); return gRdg; }
  vec3 geTEm(int i,float hh,vec2 uc,vec3 p){ vec4 L=uEmL[i]; if(L.a<-.5) return vec3(0.); int k=int(L.a+.5); float m=1.;
    if(k==1) m=1.-smoothstep(.15,.45,hh); else if(k==2) m=smoothstep(.55,.85,hh); else if(k==3) m=gemRidge(uc);
    else if(k==4){ vec2 q=p.xz*.08*uGem.w; float v=1.-abs(2.*gemN(q)-1.); m=pow(v,7.)*1.4+.12*smoothstep(.3,.8,gemN(q*.4)); m*=1.+.15*sin(uGem.z*2.+gemN(q*.5)*6.283); }
    return L.rgb*m; }
  void geGemInit(){ geEm(vec3(0.),0.); }
  void geTEmAcc(int i,float hh,vec2 uc,vec3 p,float wq){
#ifdef GE_GEM
    gEm+=geTEm(i,hh,uc,p)*wq;
#endif
  }
  void geTEmNorm(float ws){ gEm/=max(ws,1e-4); }
  vec3 geGemAdd(float mk,vec2 uc,vec3 p,vec3 V,float dist,bool fin){
#ifdef GE_GEM
    if(mk>0.){ int id=clamp(int(texelFetch(uT,ivec2(uc*vec2(textureSize(uT,0))),0).g+.5),0,${GE_NL - 1}); gEm=mix(gEm,geTEm(id,.5,uc,p),mk); }
    vec3 e=(gEm+gGl*uGlintEm)*uExp; geEm(fin?geFog(e,V,dist)-geFog(vec3(0.),V,dist):e,1.); return gEm;
#else
    return vec3(0.);
#endif
  }`;
