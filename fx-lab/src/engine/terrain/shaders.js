/* Predator Engine · terrain · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
/* the terrain mesh's vertex shader (shared by the terrain, its depth pass and the roads) */
const GE_TVS = `#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; invariant gl_Position; uniform sampler2D uT; uniform mat4 uVP; ${GE_GRID} ${GE_BEND} out vec3 vP;
      void main(){ bool e; ivec2 c=geCell(e); vec2 xz=geXZ(c,e); float h=texelFetch(uT,c,0).r; if(geT>0.){ xz=mix(xz,geXZ(geC1,e),geT); h=mix(h,texelFetch(uT,geC1,0).r,geT); } vP=vec3(xz.x,h,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;
GE_PROG.tDepth = () => geProgram(`#version 300 es
        precision highp float; in vec3 vP; out vec4 o; ${typeof GE_HOLE_DECL !== 'undefined' ? GE_HOLE_DECL : ''} void main(){ ${typeof GE_HOLE_DEPTH !== 'undefined' ? GE_HOLE_DEPTH : ''} o=vec4(0.); }`, GE_TVS);
/* the map views (GE_VIEWMAP) need three textures more; they give up the wave field and the noise texture for them */
const GE_VIEWMAP_HEAD = GE_HEAD.replace(/^(#version[^\n]*\n)/, '$1#ifdef GE_VIEWMAP\n#undef GE_NZTEX\n#undef GE_FIELD\n#undef GE_FFTSEA\n#endif\n');
/* v206: also built twice more by the ground cache (terrain/pe_ground_cache.js): with GE_GCBAKE it blends the ground's layers into the cache and stops; with GE_GCREAD it reads them from there */
const geTerrainFs = (defs = '') => GE_VIEWMAP_HEAD.replace(/^(#version[^\n]*\n)/, '$1' + defs) + GE_LM_ON + `in vec3 vP; layout(location=0) out vec4 o0; ${GE_COMMON}
        uniform sampler2D uT,uW,uSh;
#ifdef GE_VIEWMAP
        uniform sampler2D uPlants,uPlants2;   /* only the map views read these: phones allow 16 textures in a shader */
#endif
        uniform vec4 uMA[${GE_NL}],uMB[${GE_NL}],uPal[${GE_NL}],uBrush; uniform vec4 uSw; ${typeof GE_SHORE_W !== 'undefined' ? GE_SHORE_W : 'float geShW(vec2 p,float d){ return 0.; }'} uniform vec2 uMacro; uniform float uBeachH,uRockS,uSnowH,uBlend,uBlendN,uCaust,uWetI,uClipY; uniform float uOcOn,uCNd,uGcCut; uniform vec4 uLw; uniform vec4 uWinP; ${typeof GE_HOLE_DECL !== 'undefined' ? GE_HOLE_DECL : ''}
#ifdef GE_FFTSEA
        uniform highp sampler2DArray uFG; uniform vec4 uFL;
#endif
        ${GE_CAUS} ${GE_FIELD_GLSL} ${GE_CEL}
 uniform int uView,uSteep,uN,uClip;

#ifdef GE_VIEWMAP
 uniform sampler2D uCliff;
#endif
 uniform int uCliffV; uniform vec4 uSeas;   /* the cliff map and its view's index (worldgen/terrain_rules.js) */
        uniform sampler2DArray uMat,uMat2; uniform sampler2D uRel,uRelM,uMac; uniform vec3 uMacD; uniform int uBake; uniform float uBedK,uGI,uHB,uBump,uLodD,uNrm,uPar,uPom,uUnder,uRelK,uRelO,uRelS; uniform vec3 uTS; float gH,gDist,gRo,gAo; vec3 gN,gE; vec2 gNx,gPo;${GE_PRINT_FS}${GE_GS_FS}${GE_NOISE_T}
        /* one tileable material per id (albedo + height in alpha). Rock is triplanar so cliffs do not stretch; a second, larger-scale sample and slow noise hide the repeat */
        ${GE_TEM_GLSL}   /* v181: a ground layer may give off light (materials/pe_emissive_mat.js) */
        vec2 gDx,gDy; vec3 gPx,gPy;
        /* a tile sampled without a visible repeat (after Inigo Quilez): slow noise picks two of eight shifted copies and cross-fades them, keeping the stronger features */
        /* parallax occlusion: from the top of the relief, step the view ray down into the texture until it is under the surface, then interpolate the crossing.
           d = how far a point at height h shows from its own place, per unit of (h - .5). gPN = steps for this pixel (1 = the single offset step) */
        float gPN=1.;
        vec2 pomUV(float L,vec2 u,vec2 d,vec2 dx,vec2 dy){ float st=1./gPN, s=1., sp=1., hp=1.; vec2 q=u+d*.5; float h=textureGrad(uMat,vec3(q,L),dx,dy).a;
          for(int i=0;i<8;i++){ if(float(i)>=gPN||h>=s) break; sp=s; hp=h; s-=st; q=u+d*(s-.5); h=textureGrad(uMat,vec3(q,L),dx,dy).a; }
          float a0=sp-hp, a1=s-h; return u+d*(mix(sp,s,clamp(a0/max(a0-a1,1e-4),0.,1.))-.5); }
        vec4 matTex(float L,vec2 uv,float sc){ vec2 q=mat2(.8,.6,-.6,.8)*uv; float k=(noise(vec3(q*.17,L*5.3))*.65+noise(vec3(q.yx*.47+9.,L*2.1))*.35)*8., i=floor(k), f=fract(k);
          /* each copy is shifted and also mirrored, so neighbouring patches never line up */
          vec2 oa=sin(vec2(3.,7.)*i), ob=sin(vec2(3.,7.)*(i+1.)), fa=vec2(mod(i,2.)<1.?1.:-1.,mod(i,4.)<2.?1.:-1.), fc=vec2(mod(i+1.,2.)<1.?1.:-1.,mod(i+1.,4.)<2.?1.:-1.);
          vec2 ua=uv*fa+oa, ub=uv*fc+ob, dxa=gDx*sc*fa, dya=gDy*sc*fa, dxb=gDx*sc*fc, dyb=gDy*sc*fc; vec4 a=textureGrad(uMat,vec3(ua,L),dxa,dya), b=textureGrad(uMat,vec3(ub,L),dxb,dyb);
          if(dot(gPo,gPo)>0.){ if(gPN>1.5){ ua=pomUV(L,ua,gPo*sc*fa,dxa,dya); ub=pomUV(L,ub,gPo*sc*fc,dxb,dyb); } else { ua+=gPo*sc*fa*(a.a-.5); ub+=gPo*sc*fc*(b.a-.5); } a=textureGrad(uMat,vec3(ua,L),dxa,dya); b=textureGrad(uMat,vec3(ub,L),dxb,dyb); }   /* parallax: near the camera an occlusion march, further out each copy slides toward the eye by its own height */
          float w=smoothstep(.2,.8,f-.1*((a.r+a.g+a.b)-(b.r+b.g+b.b)));
          if(gDist<uLodD){ vec4 nm=vec4(0.); if(w<.997){ vec4 na=textureGrad(uMat2,vec3(ua,L),dxa,dya); na.xy=(na.xy*2.-1.)*fa; nm=na*(w>.003?1.-w:1.); } if(w>.003){ vec4 nb=textureGrad(uMat2,vec3(ub,L),dxb,dyb); nb.xy=(nb.xy*2.-1.)*fc; nm+=nb*(w<.997?w:1.); }   /* v193: a copy that shows less than 1/255 is not read */ float fl=1.-smoothstep(uLodD*.55,uLodD,gDist); gNx=nm.xy*fl; gRo=mix(gRo,nm.b,fl); gAo=mix(1.,nm.a,fl); }   /* the generator's normal map, roughness and occlusion */
          return mix(a,b,w); }
        /* one tileable material per id (albedo + height in alpha). As the camera pulls back the tile is swapped for a 5x larger copy of itself, so there is always a pattern to see instead of a flat repeat; rock is triplanar */
        /* Tile size does not follow each pixel's distance (that shows as the texture sliding while you zoom). The whole frame uses one size, chosen from how far the camera is;
           when that changes, the new size is faded in over about a second (uTS = size now, size coming in, how far the fade has got) */
        vec4 matS(int id,float L,vec3 p,float ss,float sc){ if(id==4||id==25){ vec3 w=pow(abs(gN),vec3(4.)); w/=w.x+w.y+w.z; if(uLw.x>.5){ w=max(w-.02,0.); w/=w.x+w.y+w.z; } vec4 tt=vec4(0.); if(uLw.x<.5) tt=matTex(L,p.xz*ss,ss)*w.y;
            else if(w.y>0.){ tt=matTex(L,p.xz*ss,ss)*w.y; float fy=smoothstep(0.,.04,w.y); gNx*=fy; gRo=mix(uMA[id].a,gRo,fy); gAo=mix(1.,gAo,fy); }   /* v211: on a face over 68 degrees the view from above adds nothing */
            if(uLw.x<.5) return tt+texture(uMat,vec3(p.zy*ss,L))*w.x+texture(uMat,vec3(p.xy*ss,L))*w.z;
            if(w.x>0.) tt+=textureGrad(uMat,vec3(p.zy*ss,L),gPx.zy*ss,gPy.zy*ss)*w.x; if(w.z>0.) tt+=textureGrad(uMat,vec3(p.xy*ss,L),gPx.xy*ss,gPy.xy*ss)*w.z; return tt; }   /* v212: each of the three sides only where it shows */
          return matTex(L,p.xz*ss+(sc>.99?0.:.37),ss); }
        vec3 matCol(int id,vec3 p,out float ro){ float s=uMB[id].a, L=float(id), sa=mix(1.,uTS.x,uMB[id].y), sb=mix(1.,uTS.y,uMB[id].y), fz=sa==sb?0.:uTS.z; vec4 t=vec4(0.); gNx=vec2(0.); gRo=uMA[id].a; gAo=1.;
          gPo=(gDist<48.&&id!=4&&id!=25&&sa>.99&&fz<.01)?gE.xz/max(gE.y,.3)*uMB[id].x*uPar*(1.-smoothstep(24.,48.,gDist)):vec2(0.);
          if(fz<1.) t=matS(id,L,p,s*sa,sa);
          if(fz>0.){ vec2 n0=gNx; float q0=gRo, a0=gAo; gPo=vec2(0.); vec4 tf=matS(id,L,p,s*sb,sb); if(fz<1.){ t=mix(t,tf,fz); gNx=mix(n0,gNx,fz); gRo=mix(q0,gRo,fz); gAo=mix(a0,gAo,fz); } else t=tf; }
          vec2 pr=mat2(.6,.8,-.8,.6)*p.xz, ps=mat2(.96,-.28,.28,.96)*p.xz; float m1=fbm(vec3(pr*.03,L*3.7),3)/.875, m2=fbm(vec3(ps*.006+3.,L*1.9),3)/.875, m3=noise(vec3(pr.yx*.19+7.,L));   /* large, medium and small colour drift, always on */
          gH=t.a; ro=gRo; vec3 c=pow(t.rgb,vec3(2.2))*mix(1.,gAo,.6)*(.7+.34*m1+.26*m2)*(.92+.16*m3); return mix(c,c*vec3(1.08,1.,.86),m2)*uMA[id].rgb; }
        ${typeof GE_GCACHE_GLSL !== 'undefined' ? GE_GCACHE_GLSL : '#define GC_PAR(i,q)'}
        /* height blend: inside a blend zone the texture that stands higher shows through first (sand fills between pebbles, grass tips over soil) */
        float hmx(float w,float h0,float h1){ return clamp(w+(h1-h0)*uHB*(1.-abs(2.*w-1.)),0.,1.); }
#ifdef GE_GCREAD
#define GE_GCNZ .5
#define GE_GCMV g1.y
#define GE_GCMH g1.z
#define GE_GCAO g1.x
#define GE_GCNZ2 fbm(vec3(vP.xz*.06,7.),3)
#define GE_GCRM vec4(0.)
#else
#define GE_GCNZ fbm(vec3(vP.xz*.06,7.),3)
#define GE_GCNZ2 nz
#define GE_GCMV noise(vec3(vP.xz*.0032,7.1))*.65+noise(vec3(vP.xz*.013,3.3))*.35
#define GE_GCMH noise(vec3(vP.xz*.0021,11.7))
#define GE_GCAO 1.-((texture(uT,uc-vec2(t3,0.)).r+texture(uT,uc+vec2(t3,0.)).r+texture(uT,uc-vec2(0.,t3)).r+texture(uT,uc+vec2(0.,t3)).r)*.25-t.r)/(cell*3.)*1.5
#define GE_GCRM texture(uRelM,uc)
#endif   /* v211: from the cache the slow noise is only used in the swash, and the erosion masks not at all */
        void main(){ geGemInit(); geLmIn=1.; /* baked light map (lighting/pe_lightmap.js) */ ${typeof GE_HOLE_MAIN !== 'undefined' ? GE_HOLE_MAIN : ''} if(uClip==1&&vP.y<uClipY) discard; vec2 uc=clamp(vP.xz/uS+.5,0.,1.); float tx=1./float(uN), cell=uS*tx;
#ifdef GE_GCREAD
          vec4 g0=texture(uGcS,vec3(uc,0.)), g1=texture(uGcS,vec3(uc,1.)), t=vec4(g0.x,0.,0.,g0.y), w=texture(uW,uc), sh=texture(uSh,uc);   /* v212: slope, wide shade and the slow colour drift only change with the land: baked at the height map's own size (pe_ground_cache.js), which gives the same numbers */
          float hL=g0.z, hR=0., hB=g0.w, hT=0.;
#else
          vec4 t=texture(uT,uc), w=texture(uW,uc), sh=texture(uSh,uc);
          float hL=texture(uT,uc-vec2(tx,0.)).r, hR=texture(uT,uc+vec2(tx,0.)).r, hB=texture(uT,uc-vec2(0.,tx)).r, hT=texture(uT,uc+vec2(0.,tx)).r; /* fine relief from the erosion grid: slope the 256 height map cannot hold, so gullies and ridges shade (and turn to rock) at four times the mesh's detail */
#endif
          vec4 rl=texture(uRel,uc), rm=GE_GCRM; float rk=uRelK*(1.-smoothstep(.3,1.2,w.r)); vec3 n=normalize(vec3(hL-hR-rl.x*rk*2.*cell,2.*cell,hB-hT-rl.y*rk*2.*cell));
          if(uGcCut>.5){ vec2 q=vec2(hL-hR,hB-hT)/(2.*cell); float s2=dot(q,q); if(uGcCut<1.5?s2<1.1:s2>1.3) discard; }   /* v211: 1 = only what is steep (the full shader), 2 = only what is not (from the cache) */
          float dist=length(vP-uEye); if(uUnder>.5&&dist>120.&&vP.y<uUW.y-1.){ o0=vec4(0.,0.,0.,min(dist,4.9e4)); return; }   /* a diver cannot see sea bed this far: the underwater composite fogs it to the water's colour, so it is not shaded */
          vec3 V=(vP-uEye)/dist; float slope=1.-n.y, hs=vP.y-uSea, nz=GE_GCNZ, du=max(w.r,uSeaOn*step(.5,t.a)*max(uSea-t.r,0.));   /* open sea: the simulation keeps its outer rim dry, but the sea is there (and on past the map, under the skirt) */
          /* v205: sea bed seen from above the water through more than uBedK metres of it: almost all of its colour is lost on the way up, so it takes its colour from the baked ground
             texture and plain light: no layers, shadows, caustics or fine relief. The nearer and shallower bed, and all of it once the camera is under water, is shaded in full */
          if(uBedK>0.&&t.a>.5&&du>2.&&dist>uBedK&&uBake==0&&uClip==0&&uView==0){ float up=max(-V.y,.02);
            if(du/up>uBedK){ vec3 mc=texture(uMac,uc).rgb; mc*=mc*(1.-.42*min(uWetI,1.)); vec3 sn=uSunC*max(dot(n,uSunL),0.)*.8; if(uUW.x>.5) sn*=exp(-uUWs*du/max(uUWr.y,.2));
              geGB2(n,mc,.6); o0=vec4(geFog(mc*(sn+mix(uAmbG,uAmbS,n.y*.5+.5))*uExp,V,dist),min(dist,4.9e4)); return; } }
          /* mapping rules (material id 0 = Auto) */
          gN=n; gDist=dist;
#ifdef GE_GCBAKE
          gDist=0.;   /* every texel at full detail: how far it is seen from is dealt with where it is read */
#endif
          gE=-V; gPx=dFdx(vP); gPy=dFdy(vP); gDx=gPx.xz; gDy=gPy.xz; gPN=uPom>.5?clamp(ceil(5.*(1.-dist/14.)*(1.25-gE.y)),1.,5.):1.;   /* more steps close up and at low angles; the single offset step past 14 m */
          /* Far ground comes from the baked ground texture: every layer, border and rule below was blended once, from above, into one map with mipmaps.
             A distant pixel does one lookup instead of the whole blend; near the camera the blend runs live, and the two cross-fade between uMacD.x and uMacD.y metres. */
          float mk=uMacD.z*smoothstep(uMacD.x,uMacD.y,dist); vec3 col=vec3(0.), ac=vec3(0.); float ro=.9, hf=.5; vec2 nf=vec2(0.); int top=0;
#ifdef GE_GCREAD
          if(mk<1.) gcRead(vP.xz,V,dist,gDx,gDy,col,ro,hf,nf);
#else
          if(mk<1.){ float r0=.9,r1=.8,ra,hGr=.5,hRk=.5,hc,k,kR; vec3 cGrass=vec3(0.),cRock=vec3(0.),c1; vec2 nGr=vec2(0.),nRk=vec2(0.);
          float seaSh=smoothstep(0.,.1,sh.g)*uSeaOn, frSh=smoothstep(.04,.4,max(sh.r-sh.g,0.));
          float tanS=min(length(n.xz)/max(n.y,.2),3.), bw=1.8+5.*tanS, nz2=noise(vec3(vP.xz*.21,11.));   /* borders set by height keep about the same width on the ground however steep the bank is */
          float wB=uSeaOn*(1.-smoothstep(uBeachH-bw*.75,uBeachH+bw*.25,hs+(nz-.5)*(1.6+2.*tanS)+(nz2-.5)*bw*.5)), wR=smoothstep(uRockS-.09,uRockS+.09,slope+(nz-.5)*.1+(nz2-.5)*.05), bT=uBeachH+bw*.25,
            wD=uSeaOn*(1.-smoothstep(bT-.3,bT+1.4+bw*.9,hs+(nz2-.5)*(1.+bw*.45)+(nz-.5)*1.2)), wU=uSeaOn*(1.-smoothstep(-.3,.1,hs+(nz2-.5)*.2)), wS=smoothstep(-5.,5.,hs-uSnowH+(nz-.5)*16.)*(1.-smoothstep(.3,.6,slope));
          wR=max(wR,uRelS*smoothstep(.55,.95,rm.r+(nz2-.5)*.2)*smoothstep(.07,.16,slope));   /* where the rain cut deepest the rock is bare, even on a gentler slope */
          /* painted and climate ids over two jittered lattices (one blend zone wide, one about twice that), so every border is a broad, gradual cross-fade with a wandering edge */
          float wI[${GE_NL}]; for(int i=0;i<${GE_NL};i++) wI[i]=0.;
          for(int oc=0;oc<2;oc++){ float bz=uBlend*(oc==0?1.:2.3), fq=oc==0?.3:.11; vec2 g=uc*float(uN)/bz+(vec2(noise(vec3(vP.xz*fq,3.+float(oc)*5.)),noise(vec3(vP.xz*fq,9.+float(oc)*5.)))-.5)*uBlendN-.5+float(oc)*.37, gi=floor(g), gf=fract(g);
            for(int q4=0;q4<4;q4++){ vec2 o2=vec2(float(q4&1),float(q4>>1)); ivec2 q=clamp(ivec2((gi+o2+.5-float(oc)*.37)*bz),ivec2(0),ivec2(uN-1)); int id=clamp(int(texelFetch(uT,q,0).g+.5),0,${GE_NL - 1}); vec2 ww=mix(1.-gf,gf,o2); wI[id]+=ww.x*ww.y*.5; } }
          /* sample only what this pixel can show: grass and rock are shared by the rules and the painted ids, everything else is fetched where it has weight */
          bool au=wI[0]>.002, deep=du>.7, nR=wI[4]>.002||(wR>.001&&(au||uSteep==1)), nG=wI[2]>.002||(au&&wD<.999&&!deep);
          if(nG){ cGrass=matCol(2,vP,r0); hGr=gH; nGr=gNx; }
          if(nR){ float nw=max(smoothstep(.12,.55,sh.r),uSeaOn*(1.-smoothstep(2.5,7.,hs+(nz2-.5)*2.)));   /* how much this face belongs to the water's edge: beside any water, or within a few metres of sea level */
            if(nw<.999){ cRock=matCol(4,vP,r1); hRk=gH; nRk=gNx; } if(nw>.01){ float rs; vec3 cs=matCol(25,vP,rs); cRock=mix(cRock,cs,nw); r1=mix(r1,rs,nw); hRk=mix(hRk,gH,nw); nRk=mix(nRk,gNx,nw); } }
          ac=cGrass; float aro=r0; hc=hGr; vec2 nc=nGr; kR=wR;
          if(au){   /* mapping rules (material id 0 = Auto) */
            if(wD>.001&&wB<.999&&!deep){ c1=matCol(24,vP,ra); k=hmx(wD,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }
            if(wB>.001&&!deep){ c1=matCol(1,vP,ra); k=hmx(wB,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }   /* one soft sand; where the water has run up it is only darker and glossier (below) */
            if(frSh>.001&&!deep){ c1=matCol(6,vP,ra); k=hmx(frSh*.8*(1.-wB),hc,gH); ac=mix(ac,c1,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }
            k=hmx(wR,hc,hRk); ac=mix(ac,cRock,k); aro=mix(aro,r1,k); hc=mix(hc,hRk,k); nc=mix(nc,nRk,k); kR=k;
            if(wS>.001){ c1=matCol(5,vP,ra); k=hmx(wS,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }
            k=max(smoothstep(.02,.7,du),wU*(1.-kR)); if(k>.001){ c1=matCol(7,vP,ra); ac=mix(ac,mix(c1,cRock,kR),k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); } }
          col=vec3(0.); ro=0.; hf=0.; top=0; nf=vec2(0.); float ws=0., tw=wI[0]; vec2 nn;
          for(int i=0;i<${GE_NL};i++){ if(wI[i]>.002){ float rr,hh; vec3 c; if(i==0){ c=ac; rr=aro; hh=hc; nn=nc; } else if(i==2){ c=cGrass; rr=r0; hh=hGr; nn=nGr; } else if(i==4){ c=cRock; rr=r1; hh=hRk; nn=nRk; } else { c=matCol(i,vP,rr); hh=gH; nn=gNx; }
              float wq=wI[i]*wI[i]*(3.-2.*wI[i])*exp((hh-.5)*uHB*6.*(1.-abs(2.*wI[i]-1.)));   /* a plain fade, pushed by texture height only inside the overlap */ col+=c*wq; geTEmAcc(i,hh,uc,vP,wq); ro+=rr*wq; hf+=hh*wq; nf+=nn*wq; GC_PAR(i,wq) ws+=wq; if(wI[i]>tw){ tw=wI[i]; top=i; } } }
          col/=max(ws,1e-4); geTEmNorm(ws); ro/=max(ws,1e-4); hf/=max(ws,1e-4); nf/=max(ws,1e-4);
          if(uSteep==1){ float k2=kR*(1.-wI[0]); col=mix(col,cRock,k2); ro=mix(ro,r1,k2); hf=mix(hf,hRk,k2); nf=mix(nf,nRk,k2); }
          /* from the erosion maps: scree where material came to rest on a slope, damp dark earth along the lines the land drains by */
          float lnd=1.-smoothstep(.02,.3,du), kD=uRelS*smoothstep(.3,.8,rm.g+(nz2-.5)*.25)*(1.-kR)*smoothstep(.05,.13,slope)*lnd;
          if(kD>.01){ float rs; vec3 cs=matCol(17,vP,rs); float kq=hmx(kD,hf,gH); col=mix(col,cs,kq); ro=mix(ro,rs,kq); hf=mix(hf,gH,kq); nf=mix(nf,gNx,kq); }
          col*=1.-.28*min(uRelS,1.)*smoothstep(.5,.85,rm.b)*lnd; }
#endif
#ifdef GE_GCBAKE
          o0=vec4(sqrt(clamp(col,0.,1.)),ro); oGc=vec4(clamp(nf*.5+.5,0.,1.),clamp(hf,0.,1.),clamp(gcPar/max(gcParW,1e-4)/GC_PMAX,0.,1.));
#else
          if(uBake==1){ o0=vec4(sqrt(clamp(col,0.,1.)),ro); return; }   /* the bake stops here: colour (square-rooted, so dark ground keeps its steps) and roughness */
          if(mk>0.){ vec4 mc=texture(uMac,uc); col=mix(col,mc.rgb*mc.rgb,mk); ro=mix(ro,mc.a,mk); hf=mix(hf,.5,mk); nf*=1.-mk; }
${GE_GS_SNOW}
          /* relief from the blended height (derivative bump mapping), fading with distance */
          n=normalize(n+vec3(nf.x,0.,nf.y)*uNrm*(1.-smoothstep(uLodD*.6,uLodD+.01,dist)));   /* the material's normal map, laid on the ground plane */
          if(dist<uLodD){ vec3 dpx=dFdx(vP), dpy=dFdy(vP), r1v=cross(dpy,n), r2v=cross(n,dpx); float det=dot(dpx,r1v); if(abs(det)>1e-9) n=normalize(n-(r1v*dFdx(hf)+r2v*dFdy(hf))/det*uBump/(1.+dist*.03)); }
          /* under the sea demo's ocean the bed is its sand: an even colour where the water is too deep for detail to show, ripples, grain and weed where it can
             (its FS_OPAQUE); the beach's own ground keeps its look over the first 2 m of water, and steep ground keeps its rock */
          float gBed=uOcOn;
#ifdef GE_HASF
          if(uCN.x>.5&&uUW.x>.5&&uUW.z>.5) gBed=1.;   /* v197: a diver sees the old sea's bed as the FFT ocean's: the same sand, light and caustics */
#endif
          if(gBed>.5&&du>.3){ float ks=smoothstep(.3,2.,du)*(1.-smoothstep(.35,.6,slope)), dw=smoothstep(-30.,-18.,-du); vec3 sa=vec3(.64,.57,.44)*.79;
            if(dw>.01&&ks>0.){ float ph=dot(vP.xz,vec2(1.3,.45))*1.9+noise(vec3(vP.xz*.35,1.7))*5., rip=sin(ph)*.6+sin(ph*2.+1.3)*.25;
              vec3 a2=vec3(.64,.57,.44)*(.65+.35*fbm(vec3(vP.xz*.08,3.1),3))*(.85+.3*noise(vec3(vP.xz*3.,5.2))); a2=mix(a2,vec3(.12,.16,.08),smoothstep(.6,.75,fbm(vec3(vP.xz*.05,7.3),3))*.7);
              sa=mix(sa,a2,dw); n=normalize(n+vec3(1.3,0.,.45)*rip*.14*dw*ks); }
            col=mix(col,sa,ks); }
          if(uSeas.a>0.&&uBake==0){ float lm=dot(col,vec3(.3,.59,.11)); col=mix(col,lm*uSeas.rgb,uSeas.a*.75*smoothstep(0.,.2,(col.g-max(col.r,col.b)*.85)/max(col.g,1e-3))); }   /* season: green ground turns with the leaves (worldgen/terrain_rules.js) */
          float wet=clamp(max(smoothstep(.04,.45,sh.r),step(.01,du))*uWetI,0.,1.);
${GE_GS_WET}
          /* Swash zone: after each wave a sheet of water runs up the beach face (quick), then slides back as backwash (slower). How high it climbs is the wave run-up, set by wave
             height and wind (uSw.x). Waves come in at the wind's angle, so the sheet travels along the shore as it rises; each wave reaches a different height, which makes the cusps. */
          float swF=0., swS=0.; if(uSeaOn>.5&&uSw.x>.01&&sh.g>.02&&hs>-.4&&hs<uSw.x*1.7+.5&&du<.4){ /* a wave runs out of push about 16 m in: on a very flat shore the height it may climb is scaled down, so the sheet rolls up the beach face but no longer floods inland */
            float tS0=length(vec2(hL-hR,hB-hT))/(2.*cell), hsw=hs*max(1.,uSw.x/(tS0*16.+.3));
            vec2 wd=uSw.zw; float pq=uTime/uSw.y+dot(vP.xz,wd)*.011+noise(vec3(vP.xz*.03,1.7))*1.4, ph=fract(pq), wv=floor(pq);
            float up=ph<.3?sin(ph/.3*1.5708):pow(max(cos((ph-.3)/.7*1.5708),0.),1.35), zf=uSw.x*up*(.55+.75*noise(vec3(vP.xz*.09+wd*wv*3.7,wv)))-.05;
            swS=(1.-smoothstep(zf-.05,zf+.015,hsw))*(1.-smoothstep(.2,.4,slope))*smoothstep(-.4,-.15,hs);   /* under the sheet */
            vec2 fu=vP.xz*1.3+wd*uTime*(ph<.3?.5:.1)+n.xz*uTime*(ph<.3?-.6:1.1); float lace=noise(vec3(fu,uTime*.4))*.6+noise(vec3(fu*2.7,uTime*.7))*.4, strk=noise(vec3(dot(vP.xz,vec2(-n.z,n.x))*2.2,dot(vP.xz,n.xz)*.3+uTime*.8,4.));
            float front=swS*smoothstep(zf-.1-.25*uSw.x*up,zf,hsw);   /* the foamy leading edge */
            swF=clamp(front*(.45+.9*lace)+swS*(ph<.3?.22*lace:.5*smoothstep(.45,.8,strk)*(1.-up)*up*2.),0.,1.)*smoothstep(.02,.1,sh.g);
            wet=max(wet,max(swS,(1.-smoothstep(uSw.x*.75,uSw.x*1.35+.2,hsw+(GE_GCNZ2-.5)*.3))*.9)); }
          if(uSeaOn>.5&&hs>-2.2){ float sw_=geShW(vP.xz,-hs)*smoothstep(0.,.05,sh.g); swF*=1.-sw_; swS*=1.-sw_; wet*=1.-sw_*(1.-step(.3,du)); }   /* v222: near the camera the wash and the wet sand are a surface of their own (water/pe_shore.js) */
          col*=1.-.42*wet*(1.-gBed*smoothstep(0.,.3,du)); ro=mix(ro,.06,wet); if(swS>0.) col=mix(col,col*vec3(.72,.9,.94),swS*.6);
          if(uMacro.x>0.&&du<=.01){ float mv=GE_GCMV, mh=GE_GCMH;   /* the satellite look: wide patches of drier, greener, redder ground over the land */
            col*=max(vec3(.3),1.+uMacro.x*((mv-.5)*vec3(.55,.42,.3)+(mh-.5)*vec3(.12,-.2,.08))); }
          ${GE_PRINT_MAIN}int ci; float shd=geShadow(vP,n,ci)*prS, nl=max(dot(n,uSunL),0.); vec3 sun=uSunC*nl*shd+geSpot(vP,n); geGB2(n,col,ro);
          vec3 gb=vec3(0.); if(uGI>0.&&uMacD.z>.5){ vec3 mc=textureLod(uMac,uc,4.).rgb; gb=mc*mc*uSunC*max(uSunL.y,0.)*uGI*.45; }   /* v146: one bounce: sunlight off the ground around this point (its baked colour, blurred) lights faces that look down or sideways */
          vec3 ambK=vec3(1.), ambW=mix(uAmbG+gb,uAmbS,n.y*.5+.5);
#ifdef GE_HASF
          if(gBed>.5&&du>0.){ float sy=max(uUWr.y,.2), kw=smoothstep(0.,.3,du); vec3 cc=uCN.x>.5?geCausN(vP.xz+uUWr.xz*(du/sy),du,sy,length(vP-uEye)):geCaus(vP.xz+uUWr.xz*(du/sy),du,sy); if(uAnime>0.) cc=mix(cc,uUnder>.5?vec3(.75)+2.*smoothstep(1.3,1.6,cc.g):mix(vec3(1.),cc,.3),uAnime); { vec3 s0=sun; sun*=exp(-uUWs*du/sy)*mix(vec3(1.),cc,smoothstep(0.,.8,du)); if(uCN.x>.5) sun+=s0*exp(-uUWs*min(du,4.5)/sy)*max(cc-1.,0.)*uCNd*smoothstep(.3,2.,du); }   /* v198: the bright lines reach the floor however deep it is, instead of fading with the water above */
            ambW=mix(ambW,uUWc*1.4*(.5+.5*n.y)*exp(-uUWs*du*.5),kw); ambK=vec3(1.-kw); }   /* as the sea demo lights its bed: the light scattered in the water instead of the sky's, no glint */   /* under the ocean surface the bed is lit as the sea demo lights its bed: the sun dimmed by the water it came through and focused by the waves, the sky light fading with depth */
          else
#endif
          if(uUW.x>.5&&du>0.) sun*=exp(-uUWs*du/max(uUWr.y,.2));   /* the water column dims the sun on the seabed (the view from above gets its absorption from the water shader) */
#ifdef GE_HASF
          if(uCN.x>.5&&gBed<.5&&du>.02){ vec3 Lr=normalize(vec3(uSunL.xz*.75,sqrt(max(1.-.5625*dot(uSunL.xz,uSunL.xz),.05))).xzy); float sy=max(Lr.y,.2); sun*=mix(vec3(1.),geCausN(vP.xz+Lr.xz*(du/sy),du,sy,length(vP-uEye)),smoothstep(0.,.5,du)*smoothstep(.02,.2,uSunL.y)); }   /* v197: the same light on every bed: lakes, rivers, the analytic sea */
          else
#endif
          if(du>.03&&gBed<.5){ vec2 cp=vP.xz*.55, cq=vP.xz*1.25+7.; float ca=noise(vec3(cp+uTime*.35,uTime*.5)), cb=noise(vec3(cp*1.7-uTime*.3+4.,uTime*.4)), cc=noise(vec3(cq-uTime*.4,uTime*.6)), cd=noise(vec3(cq*1.6+uTime*.3+2.,uTime*.5));
            float c1=pow(max(1.-abs(ca-cb)*2.,0.),5.), c2=pow(max(1.-abs(cc-cd)*2.,0.),6.), fk=min(uCaust,2.)*exp(-du*(uCNd>0.?.03:.15))*(1.+uCNd*.8)*smoothstep(.03,.4,du); sun*=1.+fk*(c1*2.6+c2*1.1-.35); }   /* the bed's caustics (lakes, rivers, the analytic sea): two scales of bright lines, a little darker between them. v139 made them wider and brighter: thin lines were lost under the lake's surface */
          { vec3 dn=fwidth(n); ro=min(1.,sqrt(ro*ro+min(2.*dot(dn,dn),.18))); }   /* specular anti-aliasing: a surface that turns within the pixel cannot glint sharper than that */
          float spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,160.,1.-ro))*(1.-ro)*(1.-ro)*.6*nl*shd;   /* dry ground barely glints; wet ground shines */
          float spec0=spec; if(uMacro.y>0.&&du<=.01&&nl*shd*(1.-wet)>0.&&slope<.6){ float gd=dist, lum=dot(col,vec3(.3,.6,.1)); if(gd<70.&&lum>.12){   /* v217: nothing is worked out where it would be multiplied by zero (in shade, on wet, dark or steep ground) */ vec3 gc=floor(vP*24.); float gr=fract(sin(dot(gc,vec3(12.9898,78.233,37.719)))*43758.5453);   /* glints: a few grains in each patch face the sun just so */
            vec3 gn=normalize(vec3(fract(gr*7.13),fract(gr*3.71)+.6,fract(gr*5.37))-vec3(.5,.5,.5));
            if(gr>=.55) spec+=pow(max(dot(gn,normalize(uSunL-V)),0.),900.)*uMacro.y*(1.+1.5*gsC*uWinP.z)*40.*nl*shd*(1.-wet)*smoothstep(.12,.35,lum)*(1.-smoothstep(25.,70.,gd))*(1.-smoothstep(.35,.6,slope)); } }
          gGl=uSunC*((spec-spec0)+spec0*wet)*ambK;   /* v181: the sparkle and the wet sheen, for the emissive layer (glintEm) */
          float t3=tx*3., ao=clamp(GE_GCAO,.4,1.); ao*=mix(1.,rl.z,uRelO);
          vec3 lit=col*(sun*mix(1.,ao,.35)+ambW*ao)+uSunC*spec*ambK; if(prW>0.) lit+=uAmbS*1.4*prW*(.03+.97*pow(1.-max(dot(n,-V),0.),5.));   /* water seeped into a print mirrors the sky */
          if(uAnime>0.&&du<=.01){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); lit=mix(lit,geCelBands(lit,max(W.r,max(W.g,W.b)),5.),uAnime); }   /* the anime look: flat bands above the water */ bool fin=uView==0||uView==7;
          if(swF>0.) lit=mix(lit,uSunC*(.25+.75*shd)*max(uSunL.y*.8+.2,0.)*.32+uAmbS*.9,swF);
          if(uView==7&&ci>=0) lit*=ci==0?vec3(1.,.5,.5):ci==1?vec3(.5,1.,.5):ci==2?vec3(.5,.6,1.):vec3(1.,1.,.4);
          if(!fin){ float lam=.45+.55*max(dot(n,normalize(vec3(.4,.8,.3))),0.); vec3 m=vec3(.3);
            if(uView==1){ m=(hs<0.&&uSeaOn>.5)?mix(vec3(.02,.06,.3),vec3(.3,.7,.9),clamp(1.+hs/30.,0.,1.)):mix(mix(vec3(.2,.5,.2),vec3(.6,.5,.3),clamp(hs/40.,0.,1.)),vec3(1.),clamp((hs-40.)/60.,0.,1.)); m*=1.-.5*smoothstep(.9,1.,abs(fract(vP.y/5.)*2.-1.)); }
            else if(uView==2) m=top==0?ac*1.6:uPal[top].rgb;
            else if(uView==3){ m=mix(vec3(.3),mix(vec3(.1,.75,.95),vec3(.02,.1,.6),smoothstep(0.,6.,du)),step(.01,du)); m=mix(m,vec3(1.,.1,.8),smoothstep(.1,.5,t.b)); }
            else if(uView==4){ float sp=length(w.gb); m=mix(vec3(.3),mix(vec3(.05,.2,.9),vec3(1.,.9,.15),clamp(sp/4.,0.,1.)),step(.01,du))+vec3(w.a); }
            else if(uView==5){ float land=1.-step(.01,du); m=mix(vec3(.28),vec3(1.,.8,.15),smoothstep(.04,.45,sh.r)*land); m=mix(m,vec3(.15,1.,.85),smoothstep(0.,.1,sh.g)*land*.6);
              m=mix(m,mix(vec3(.1,.25,.8),vec3(0.,.35,.45),t.a)+(1.-smoothstep(.5,.93,sh.r))*.5,1.-land); }
#ifdef GE_VIEWMAP
            else if(uView==8){ float tc=texture(uPlants2,uc).b; m=tc<.27?mix(vec3(.1,.2,.9),vec3(.92,.96,1.),tc/.27):tc<.45?mix(vec3(.92,.96,1.),vec3(.25,.7,.3),(tc-.27)/.18):tc<.7?mix(vec3(.25,.7,.3),vec3(.95,.85,.2),(tc-.45)/.25):mix(vec3(.95,.85,.2),vec3(.9,.2,.1),(tc-.7)/.3); }   /* blue below freezing, white at 0 C, green mild, yellow warm, red hot */
#endif
#ifdef GE_VIEWMAP
            else if(uView==9){ m=mix(vec3(.85,.75,.4),vec3(.05,.35,.75),texture(uPlants2,uc).a); }
#endif
            else if(uView==10) m=vec3(.07)+rm.r*vec3(1.,.4,.15)+rm.g*vec3(.85,.8,.4)+smoothstep(.3,.9,rm.b)*vec3(.15,.55,1.);
            else if(uView==11) m=vec3(rl.z*ao)/lam;
#ifdef GE_VIEWMAP
            else if(uCliffV>0&&uView==uCliffV){ vec4 cf=texture(uCliff,uc); m=mix(vec3(.26),vec3(.16,.2,.32),step(.01,du))+cf.r*vec3(.75,.22,.12)+cf.g*vec3(.35,.75,-.1)+cf.b*vec3(.1,.45,.9)+cf.a*vec3(.3,.3,.3); }   /* cliff map: cliffs red, overhang lips yellow, cliff feet blue, ridges grey */
#endif
#ifdef GE_VIEWMAP
            else if(uView==6){ vec4 pm=texture(uPlants,uc), p2=texture(uPlants2,uc); m=vec3(.12)+p2.r*vec3(.05,.22,.05)+p2.g*vec3(.7,.2,.6)+pm.r*vec3(.1,.7,.3)+pm.g*vec3(.6,.8,.1)+pm.b*vec3(.9,.45,.1)+pm.a*vec3(.2,.6,1.); }
#endif
            lit=m*lam; }
          lit+=geGemAdd(mk,uc,vP,V,dist,fin);   /* v181: emissive ground (Glow: ground) */
          float bd=length(vP.xz-uBrush.xy); lit+=vec3(1.,.8,.2)*uBrush.w*(smoothstep(.07,0.,abs(bd/uBrush.z-1.))+.2*step(bd,uBrush.z*.05));
          o0=vec4(fin?geFog(lit*uExp,V,dist):lit,min(dist,4.9e4));
#endif
        }`;
GE_PROG.terrain = () => geProgram(geTerrainFs(), GE_TVS);
