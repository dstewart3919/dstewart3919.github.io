/* =====================================================================
   Predator Engine · winter: shader text (worldgen/winter_shared.js). v198.  @after engine/lighting/ge_shadowfx_glsl.js
   uWinP  x how much winter (0..1), y snow depth on the ground (m), z sparkle, w snow on plants
   uFrz   x lakes and rivers frozen (0..1), y the sea along the coast (0..1), z how deep the water may be there and still freeze (m), w ice thickness (m)
   GE_WIN_VS      winSink: grass, flowers and small plants stand in the snow, so they sink by its depth
   GE_WIN_PLANT   winLeaf: snow lying on leaves, needles, branches and blades that look up
   GE_FRZ_GLSL    geFrz: above 0 = frozen here. The front moves out from the banks as winter comes, broken into floes. The water, the ocean and the ice shader ask the same
                  question, so one stops exactly where the other starts.
   All zero = no winter, nothing changes. Filled by worldgen/pe_winter.js and water/pe_water_state.js.
   ===================================================================== */
const GE_WIN_VS = `uniform vec4 uWinP; void winSink(inout vec3 lp,float h){ if(uWinP.y>0.&&h<2.) lp.y-=uWinP.y*1.15*smoothstep(2.,1.2,h); }`;
const GE_WIN_PLANT = `uniform vec4 uWinP; float winH(vec2 p){ return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453); }
  void winLeaf(vec3 p,vec3 n,float up,inout vec3 alb){ if(uWinP.w<=0.) return; float nz=noise(p*1.7)*.6+noise(p*6.3)*.4, t=.72-.75*uWinP.w, k=smoothstep(t,t+.32,n.y*up+(nz-.5)*.7); alb=mix(alb,vec3(.80,.84,.90),k*min(uWinP.w*1.4,1.)); }`;
/* waves lie down where the sea is frozen, and just outside it (vertex shaders) */
const GE_FRZ_VS = `uniform vec4 uFrz; float frzK(float depth){ return uFrz.y<=0.?1.:uFrz.z>500.?1.-uFrz.y:1.-smoothstep(-.25,.1,uFrz.y*1.25-depth/uFrz.z); }`;
const GE_FRZ_GLSL = `uniform vec4 uFrz;
  vec2 frzCell(vec2 p){ vec2 i=floor(p), f=p-i, b=i; float d=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i+vec2(x,y), o=fract(sin(vec2(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3))))*43758.5453); vec2 r=g+.1+.8*o-p; float l=dot(r,r); if(l<d){ d=l; b=g; } } return fract(sin(vec2(dot(b,vec2(41.7,289.3)),dot(b,vec2(93.1,157.9))))*24634.63); }
  /* p where, sea: open sea (0..1), depth of the sea there (m), bank: the blurred water map (1 in the middle of wide water) */
  float geFrz(vec2 p,float sea,float depth,float bank){
    if(sea<.5){ if(uFrz.x<=0.) return -1.; if(uFrz.x>=1.) return 1.; return uFrz.x*1.75-.25-smoothstep(.6,1.,bank)*.75-frzCell(p*.32).x*.55; }
    if(uFrz.y<=0.) return -1.; if(uFrz.z>500.) return uFrz.y>=1.?1.:uFrz.y*1.7-.15-frzCell(p*.2).x*1.4;
    float a=uFrz.y*1.25-depth/uFrz.z; if(a<-.1||a>.75) return a; return a-frzCell(p*.24).x*.65; }
  /* what the water is at a place: above 0 = ice or lava, drawn by water/pe_water_state.js. st = uWSt */
  float geWst(vec4 st,vec2 p,vec4 t,float bank){ return st.x<.5?-1.:st.x>1.5?(st.y>.5||t.a<.5?1.:-1.):geFrz(p,t.a,-t.r,bank); }`;
/* the terrain under a winter: two sizes of the snow material turned against each other so no tile shows, its own normals, drifts the wind has laid (its glints are the ground's own, turned up: uWinP.z) */
const GE_WIN_SNOW = `
          vec3 gsV=vec3(0.); float gsC=0.; if(uGsOn>.5) gsV=gsAt(vP); if(gsV.y>.001&&(du<.02||(uWinP.x>.01&&du<.5))){ float k=gsV.y*(1.-smoothstep(.5,.7,slope)); if(uWinP.x>.01){ float hold=noise(vec3(vP.xz*.35,4.))*.18+noise(vec3(vP.xz*1.6,9.))*.08; k=gsV.y*(1.-smoothstep(.30+hold,.42+hold,slope))*(1.-smoothstep(.2,.5,du)); }   /* and on into the first of the water: its map fades out over a cell, the ice starts inside that */
            if(k>.001){ vec2 su=vP.xz*uMB[5].a; vec3 cs=pow(texture(uMat,vec3(su,5.)).rgb,vec3(2.2))*uMA[5].rgb; float sr=uMA[5].a; vec2 sn=vec2(0.);
              if(uWinP.x>.01){ mat2 m=mat2(.8,.6,-.6,.8); vec2 sb=m*su*.31+.37; vec4 h2=texture(uMat,vec3(sb,5.)); float w=smoothstep(.3,.7,noise(vec3(vP.xz*.09,2.))); cs=mix(cs,pow(h2.rgb,vec3(2.2))*uMA[5].rgb,w); cs=mix(cs,vec3(.80,.84,.90),.45);
                float nr=1.-smoothstep(uLodD*.5,uLodD,dist); if(nr>0.){ vec2 a=texture(uMat2,vec3(su,5.)).xy*2.-1., b=(texture(uMat2,vec3(sb,5.)).xy*2.-1.)*m; sn=mix(a,b,w)*nr; }
                vec2 wd=dot(uSw.zw,uSw.zw)>.01?normalize(uSw.zw):vec2(.8,.6), dq=vec2(dot(vP.xz,wd)*.55,dot(vP.xz,vec2(-wd.y,wd.x))*.16); float d0=noise(vec3(dq,6.)); vec2 dg=vec2(noise(vec3(dq+vec2(.12,0.),6.))-d0,noise(vec3(dq+vec2(0.,.12),6.))-d0)/.12; sn-=(dg.x*wd*.30+dg.y*vec2(-wd.y,wd.x)*.10)*smoothstep(260.,40.,dist);
                cs*=.93+.14*d0; gsC=k; }
              col=mix(col,cs,k); ro=mix(ro,sr,k); nf=mix(nf,sn,k*.9); hf=mix(hf,.5,k*.6); } }
`;
