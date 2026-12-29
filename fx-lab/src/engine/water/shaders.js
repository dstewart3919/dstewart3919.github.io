/* Predator Engine · water · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
/* the boat's wake (water/sea_wake.js) on the engine sea: x = height, yz = slope, w = foam; zero outside its window */
const GE_WAKE = `uniform sampler2D uWkT; uniform vec4 uWkR; vec4 geWk(vec2 x){ vec2 u=(x-uWkR.xy)/uWkR.z; if(uWkR.w<.5||u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.) return vec4(0.); return textureLod(uWkT,u,0.); }`;
/* how far the island's sea has turned into open ocean at a place on the map (e = from the middle, -.5 to .5; d = depth): a round border over deep water, and right at the map's edge everywhere (v204; it was a square) */
const GE_RIM = `float geRim(vec2 e,float d){ float m=max(abs(e.x),abs(e.y)); return max(smoothstep(.462,.492,m),smoothstep(.41,.5,length(e))*smoothstep(1.5,7.,d)); }`;   /* uSeaE (setting seaEdge): 0 = as before v204 */
/* the water mesh's vertex shader */
const GE_WVS = `#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uT,uW; uniform mat4 uVP; uniform float uTime,uSeaE,uEdgeUp; ${GE_GRID} ${GE_WAVES} ${GE_WAKE} ${GE_BEND} uniform vec4 uWSt; ${GE_FRZ_VS} out vec3 vP; out vec2 vQ;
      void main(){ bool e; ivec2 c=geCell(e); vec4 t=texelFetch(uT,c,0); float d=texelFetch(uW,c,0).r, y;
        if(d>.01) y=t.r+d; else if(t.a>.5&&t.r<-.5) y=0.; /* open sea the simulation keeps dry (its outer rim): the sea is still there */ else { float s=0., k=0.; /* dry vertex: continue the neighbours' water level so the surface meets the bank at the true waterline */
          for(int i=0;i<4;i++){ ivec2 q=clamp(c+(i==0?ivec2(-1,0):i==1?ivec2(1,0):i==2?ivec2(0,-1):ivec2(0,1)),ivec2(0),ivec2(uN-1)); float dn=texelFetch(uW,q,0).r; if(dn>.01){ s+=texelFetch(uT,q,0).r+dn; k+=1.; } }
          y=k>0.?min(s/k,t.r):t.r-7.; }
        vec2 xz=geXZ(c,e), g; float cr, ek=1.-uSeaE*smoothstep(.465,.497,max(abs(xz.x),abs(xz.y))/uS); vQ=xz;   /* v204 (ek): the waves lie down over the last cells of the map, where the still surface of the open sea takes over: no slivers of sea bed in the gap */
#ifdef GE_FFTSEA
        if(!e){ float cs=uS/float(uN)*float(uStride); vec3 lod=log2(max(vec3(cs)/(uFL.xyz/uFL.w),vec3(1.))); vec3 fd=geFD(xz,lod)*t.a*smoothstep(.3,4.,d)*uWSt.w*frzK(-t.r)*ek; xz+=fd.xz; y+=fd.y; if(t.a<.5) y+=geWk(vQ).x*uWSt.z; }   /* choppy: the FFT moves the surface sideways too, filtered to the mesh's spacing */
#else
        if(!e) y+=geWave(xz,uTime,g,cr)*t.a*smoothstep(.3,4.,d)*uWSt.w*frzK(-t.r)*ek+geWk(xz).x*uWSt.z;   /* and the boat's wake (on any water) */
#endif
        vP=vec3(xz.x,y,xz.y); gl_Position=uVP*vec4(geBend(vP+vec3(0.,e?uEdgeUp:0.,0.)),1.); }`;   /* uEdgeUp (v210): see water/render.js; only where it is drawn, the shading keeps the true level */
GE_PROG.flux = () => frag(`uniform sampler2D uT,uW,uFl; uniform float uDt,uL,uDamp; uniform int uN,uOpen;
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy); float h=texelFetch(uT,c,0).r, d=texelFetch(uW,c,0).r, Hs=h+d; vec4 f=texelFetch(uFl,c,0), nf=vec4(0.);
          for(int k=0;k<4;k++){ ivec2 q=c+(k==0?ivec2(-1,0):k==1?ivec2(1,0):k==2?ivec2(0,-1):ivec2(0,1)); float Hn;
            if(q.x<0||q.y<0||q.x>=uN||q.y>=uN) Hn=uOpen==1?h-.3:Hs; else Hn=texelFetch(uT,q,0).r+texelFetch(uW,q,0).r;
            nf[k]=max(0.,f[k]*uDamp+uDt*uL*9.81*(Hs-Hn)); }
          float ov=(nf.x+nf.y+nf.z+nf.w)*uDt; o=nf*(ov>1e-9?min(1.,d*uL*uL/ov):0.); }`);
GE_PROG.depth = () => frag(`uniform sampler2D uT,uW,uFl; uniform float uDt,uL,uSea,uSrc,uEvap,uFoamV,uS; uniform int uN,uOpen; uniform vec4 uPour;
        vec4 F(ivec2 q){ return (q.x<0||q.y<0||q.x>=uN||q.y>=uN)?vec4(0.):texelFetch(uFl,q,0); }
        float Ht(ivec2 q){ return texelFetch(uT,clamp(q,ivec2(0),ivec2(uN-1)),0).r; }
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(uT,c,0), w=texelFetch(uW,c,0), f=texelFetch(uFl,c,0);
          float iL=F(c+ivec2(-1,0)).y, iR=F(c+ivec2(1,0)).x, iB=F(c+ivec2(0,-1)).w, iT=F(c+ivec2(0,1)).z;
          float d=w.r+uDt*(iL+iR+iB+iT-(f.x+f.y+f.z+f.w))/(uL*uL)+t.b*uSrc*uDt;
          vec2 p=((vec2(c)+.5)/float(uN)-.5)*uS, dp=p-uPour.xy; d+=uPour.w*exp(-dot(dp,dp)/(uPour.z*uPour.z))*uDt;
          d=max(0.,d-uEvap*uDt); if(t.a>.5) d=max(uSea-t.r,0.);
          if(uOpen==1&&(c.x==0||c.y==0||c.x==uN-1||c.y==uN-1)) d=0.;
          float dm=max((w.r+d)*.5,.03); vec2 v=vec2(iL-f.x+f.y-iR,iB-f.z+f.w-iT)*.5/(uL*dm); float sp=length(v); if(sp>12.) v*=12./sp; v=mix(w.gb,v,.4)*step(.004,d);
          vec2 uvp=(vec2(c)+.5-v*uDt/uL)/float(uN); float foam=texture(uW,uvp).a*(1.-uDt*.35);
          float hd=max(max(Ht(c+ivec2(-1,0)),Ht(c+ivec2(1,0))),max(Ht(c+ivec2(0,-1)),Ht(c+ivec2(0,1))))-t.r;
          foam=min(1.,foam+(smoothstep(uFoamV,uFoamV*2.5,length(v))+smoothstep(.6,1.8,hd)*step(.03,d)*(1.-step(.5,t.a)))*uDt*1.5)*step(.004,d);
          o=vec4(d,v,foam); }`);
GE_PROG.act = () => frag(`uniform sampler2D uA,uB,uT; uniform int uMode;
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy)*16; float s=0.; for(int y=0;y<16;y++) for(int x=0;x<16;x++){ ivec2 q=c+ivec2(x,y);
            if(uMode==0) s+=abs(texelFetch(uA,q,0).r-texelFetch(uB,q,0).r)*(1.-step(.5,texelFetch(uT,q,0).a)); else s+=texelFetch(uA,q,0).r; } o=vec4(s/256.); }`);
GE_PROG.shore = () => frag(`uniform sampler2D uT,uW,uSrcT; uniform vec2 uDir; uniform int uFirst; uniform float uRad;
        void main(){ vec2 tx=uDir/vec2(textureSize(uW,0)), s=vec2(0.); float ws=0.; for(int i=-6;i<=6;i++){ vec2 uv=vUv+tx*float(i)*uRad/6., m; float k=exp(-float(i*i)*.09);
            if(uFirst==1){ float wet=smoothstep(.01,.05,texture(uW,uv).r); m=vec2(wet,wet*texture(uT,uv).a); } else m=texture(uSrcT,uv).rg; s+=m*k; ws+=k; } o=vec4(s/ws,0.,1.); }`);
GE_PROG.water = () => geProgram(GE_HEAD + `in vec3 vP; in vec2 vQ; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_WAKE} ${GE_GLINT_GLSL}
${GE_SEASUN} ${GE_CAUS} ${GE_FIELD_GLSL} ${GE_FRZ_GLSL}
        uniform sampler2D uT,uW,uSh,uScene,uPl,uFallM; uniform samplerCube uSkyCube; uniform vec2 uRes; uniform vec3 uWCol; uniform float uSeaE,uFarW,uAtmK,uCaust,uWShaft,uAbs,uFoamI,uFoamV,uRefr,uPlanar,uWindK,uShoreF,uLodD,uOcOn,uWSteep; uniform vec3 uRefD; uniform vec4 uWNr,uWSt; ${typeof GE_SHORE_W !== 'undefined' ? GE_SHORE_W : 'bool geShCut(vec2 p,float d){ return false; }'}${typeof GE_WRF_DECL !== 'undefined' ? GE_WRF_DECL : ''}
        vec3 skyRefl(vec3 R){ vec3 c=textureLod(uSkyCube,R,0.).rgb; if(uSkyMode==0){
            if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
            float z=dot(R,uCamF); if(z>.05){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y); } } return c; }
        ${GE_RIM}
        float rip(vec2 p){ return noise(vec3(p,uTime*.6))+.5*noise(vec3(p*2.3+5.,uTime*.9)); }
        vec2 ripG(vec2 p){ float e=.12, c=rip(p); return vec2(rip(p+vec2(e,0.))-c,rip(p+vec2(0.,e))-c)/e; }
        float foamPat(vec2 p){ return smoothstep(.42,.7,noise(vec3(p*1.1,uTime*.25))*.6+noise(vec3(p*2.7+3.,uTime*.4))*.4); }
        void main(){ vec3 gWn=cross(dFdx(vP),dFdy(vP)); if(dot(vP-uEye,uCamF)<.9) discard;   /* the lens plane: the under-water look takes over within 0.9 m of the eye (as the FFT ocean and the sea demo do), so the surface never cuts across the lens */
          vec2 uv=clamp(vP.xz/uS+.5,0.,1.); vec4 t=texture(uT,uv), w=texture(uW,uv), sh=texture(uSh,uv); float dW=vP.y-t.r; if(dW<0.) discard; if(uWNr.z>0.&&uWNr.w<.5){ vec2 nd=abs(vQ-uWNr.xy); if(max(nd.x,nd.y)<uWNr.z) discard; }   /* the finer mesh is drawn there (water/pe_water_near.js) */ if(texture(uFallM,uv).r>.5) discard; if(uWSteep>0.&&abs(gWn.y)<uWSteep*length(gWn)) discard;   /* a film down a cliff (terrain/terrain_fixes.js): only waterfall curtains stand that steep */
          if(uWSt.x>.5&&geWst(uWSt,vP.xz,t,sh.r)>0.) discard;   /* frozen, or lava: drawn by water/pe_water_state.js */
          if(t.r>-2.2&&sh.g>.02&&!(w.r>.02&&t.a<.2)&&geShCut(vP.xz,-t.r)) discard;   /* v222: the simulated wash is drawn there (water/pe_shore.js) */
          if(uOcOn>.5&&t.r<0.&&t.r+w.r<.15) discard;   /* the sea belongs to the ocean surface (water/ocean_surface.js); this mesh keeps lakes, rivers and falls */   /* a waterfall curtain is drawn here (ge_falls.js) */
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; vec2 suv=gl_FragCoord.xy/uRes;
          vec3 ng=normalize(cross(dFdx(vP),dFdy(vP))); if(ng.y<0.) ng=-ng;${typeof GE_WRF_NG !== 'undefined' ? GE_WRF_NG : ''}
          bool und=dot(vP-uEye,gWn.y<0.?-gWn:gWn)>0.;   /* v210: from below = the ray goes out through the surface. (It was: the eye lower than the point, which painted every crest above eye level as its own underside)
             v211: known here already, so the shadow, the shafts and the mirror, which a surface seen from below does not show, are not worked out for it */
          float oc=t.a*smoothstep(.2,3.5,dW), fade=1./(1.+dist*.006); vec2 wg, wdir=vec2(cos(uWind),sin(uWind)); float crest, wh=geWave(vQ,uTime,wg,crest);
          /* flow map: two phases of the ripple and foam patterns slide along the baked velocity and cross-fade */
          vec2 fl=w.gb+wdir*uWindK*1.3*t.a; float sp=length(w.gb), ph=uTime*.35, p0=fract(ph), p1=fract(ph+.5), bl=abs(p0-.5)*2.;
          vec2 rg;
#ifdef GE_HASF
          if(uW2.x>.5) rg=dist>220.?vec2(0.):geRippleF(vP.xz,fl,p0,p1,bl)*(1.-smoothstep(130.,220.,dist))*uW2.w*(.3+.4*min(sp,2.5)+.35*min(uWindK,1.5))*smoothstep(0.,.45,dW)*(1.-.6*t.a); else   /* the shared field's short waves */
#endif
          rg=dist<uLodD*2.5?mix(ripG(vP.xz*.9-fl*p0*1.4),ripG(vP.xz*.9-fl*p1*1.4+3.7),bl)*(.25+.5*min(sp,3.))*.45:vec2(0.);
          vec3 n=normalize(mix(vec3(0.,1.,0.),ng,min(fade*1.5,1.))+vec3(-wg.x*oc-rg.x,0.,-wg.y*oc-rg.y)*fade);   /* far off, the mesh's own facets flatten out as the open sea's waves do, so the two match */
          vec4 wkA=geWk(vQ); n=normalize(n+vec3(-wkA.y,0.,-wkA.z)); if(uW2.y>0.&&dist<60.){ vec2 rr=geRain(vP.xz,uTime)*.16*(1.-smoothstep(20.,60.,dist)); n=normalize(n+vec3(-rr.x,0.,-rr.y)); }   /* the wake's ripples and the boat's bow wave */
          float eK=smoothstep(.38,.49,max(abs(uv.x-.5),abs(uv.y-.5))); n=normalize(mix(n,normalize(vec3(-wg.x*fade,1.,-wg.y*fade)),eK));   /* toward the map's edge the water is shaded exactly as the open sea beyond it, so no square shows */
          vec2 ruv=suv+n.xz*uRefr*min(dW*2.,1.)*fade; vec4 sc=texture(uScene,ruv); if(sc.a<dist) sc=texture(uScene,suv);
          float thick=clamp(sc.a-dist,0.,60.)+400.*t.a*(uSeaE>.5?geRim(uv-.5,-t.r):smoothstep(.4,.492,max(abs(uv.x-.5),abs(uv.y-.5)))); vec3 T=exp(-thick*uAbs*vec3(1.,.22,.12));   /* toward the edge of the map the sea deepens to open ocean, the colour the planet's sea continues with */
          int ci; float shd=und?1.:mix(1.,geShadow(vP,vec3(0.,1.,0.),ci),.55);   /* water takes shadows softly: it mostly shows the sky it reflects and the light scattered inside it */
          float gk=uSeaE>.5?max(eK,smoothstep(.55,.25,fade))*t.a:0.;   /* v204: how far this water is shaded as the open sea beyond the map: at the map's edge, and everywhere from far off */
          vec3 body=sc.rgb*T+uWCol*(uSunC*(.25+.75*shd)*max(uSunL.y,0.)*.35+uAmbS*.6)*uExp*(1.-T.g)+uWCol*uSunC*uExp*shd*max(wh,0.)/max(uWaveH*2.5,.05)*.1*oc*(1.-gk);
#ifdef GE_FFTSEA
          { vec4 d0=texture(uFG,vec3(vQ/uFL.x,0.)); vec2 s0=d0.xy/max(vec2(1.)+d0.zw,vec2(.2)); vec3 Nm=normalize(vec3(-s0.x,1.,-s0.y)); float Hn=max(wh/max(uFSV.w*.5,.25)+.15,0.);
            float k1=Hn*pow(clamp(dot(uSunL,V),0.,1.),4.)*pow(clamp(.5-.5*dot(uSunL,Nm),0.,1.),3.), k2=pow(clamp(dot(-V,Nm),0.,1.),2.);
            body=sc.rgb*T+(uWCol*(uSunC*(.25+.75*shd)*max(uSunL.y,0.)*.35+uAmbS*.6)+vec3(.022,.1,.08)*(1.-gk)*uSunC*shd*(k1*2.4+k2*.06+max(dot(n,uSunL),0.)*.03))*uExp*(1.-T.g); }   /* light through the crests (the example's subsurface term) */
#endif
          if(uWShaft>0.&&uCaust>0.&&uSunL.y>.05&&dist<160.&&!und){   /* v140: light shafts in the water seen from above: the light that came in through the moving caustic pattern, scattered back along this pixel's ray (lakes, rivers, the sea) */
            float dm=min(thick,9.), acc=0., sy=max(uSunL.y,.2); vec3 rw=refract(V,n,.75);
            for(int i=0;i<4;i++){ float s=(float(i)+.5)*.25*dm; vec3 p=vP+rw*s; float dep=max(vP.y-p.y,0.); vec2 q=(p.xz+uSunL.xz/sy*dep)*.3;
              float c=pow(max(1.-abs(noise(vec3(q+uTime*.15,uTime*.3))-noise(vec3(q*1.6-uTime*.12+4.,uTime*.25)))*2.,0.),3.); acc+=c*exp(-(dep/sy+s)*uAbs*1.2); }
            body+=uWCol*uSunC*uExp*shd*acc*dm*.012*min(uCaust,2.)*(1.-eK)*smoothstep(160.,60.,dist); }
          vec3 R=reflect(V,n); R.y=abs(R.y)+.02; R=normalize(R); vec3 refl=und?vec3(0.):skyRefl(R);${typeof GE_WRF_REFL !== 'undefined' ? GE_WRF_REFL : ''}
          if(uPlanar>.5&&!und){ vec4 pr=textureLod(uPl,suv+n.xz*.04*fade,0.); refl=mix(refl,pr.rgb,smoothstep(.15,.85,pr.a)*t.a*smoothstep(1.5,.4,abs(vP.y-uSea))); }
          if(uAtmK>0.) refl=mix(refl,uAmbS*1.6+vec3(.01,.02,.04),uAtmK*gk);   /* v204: from space the sea mirrors the air, as ocean() in planet/ge_planet.js */
          float F=(.02+.98*pow(1.-max(dot(n,-V),.06+.2*fade),5.))*.9;   /* the same rough-sea Fresnel the open sea beyond the map uses, so the two meet without a seam */
          #ifdef GE_FFTSEA
          vec3 col=mix(body,refl,F)+geSeaSun(n,V,vQ,uSunL,uSunC)*uExp*shd;
#else
          vec3 col=mix(body,refl,F)+uSunC*uExp*pow(max(dot(R,uSunL),0.),350.)*4.*shd; ocGl=uSunC*pow(max(dot(R,uSunL),0.),350.)*4.*shd;${typeof GE_WRF_COL !== 'undefined' ? GE_WRF_COL : ''}
          if(gk>0.){ vec3 gl=uSunC*uExp*shd*pow(max(dot(R,uSunL),0.),mix(40.,350.,fade))*mix(1.1,4.,fade); vec3 own=mix(body,refl,F); col=mix(col,own+gl,gk); ocGl*=1.-gk; }   /* v204: the sun glitters as on the open sea beyond */
#endif
          float foam=0.;
          /* v205 (uFarW): out on the open sea, over 10 m deep and more than 60 m off, there is no surf, shoreline or current: only whitecaps, wind streaks and wakes. Each is worked out only where
             it can show, and the ripples' noise likewise; the rest of the sums below is for water near land */
          if(uFarW>.5&&t.a>.99&&-t.r>10.&&dist>60.&&uW2.z<.5&&w.a<.02&&sp<uFoamV){
            float wk=min(uWindK,2.), dk=1.-smoothstep(450.,1000.,dist), sk=1.-smoothstep(300.,700.,dist), cl0=.76-.16*min(wk,1.6);
            if((crest*1.183>cl0&&dk>0.)||sk>0.){ float gust=noise(vec3(vP.xz*.022+uTime*.03,5.))*.7+noise(vec3(vP.xz*.07-uTime*.04,8.))*.45, cap=smoothstep(cl0,.97,crest*(.55+.6*gust))*oc*wk*1.2/(1.+dist*.0012)*dk;
              if(cap>.002) foam=cap*(.35+.9*foamPat(vP.xz*1.6-fl*p0));
              if(sk>0.){ float ws=smoothstep(.6,.84,noise(vec3(dot(vP.xz,vec2(-wdir.y,wdir.x))*.5,dot(vP.xz,wdir)*.055-uTime*.25,3.)))*oc*.14*wk*gust/(1.+dist*.006)*sk; if(ws>.002) foam+=ws*mix(foamPat(vP.xz*.55-fl*p0*1.2),foamPat(vP.xz*.55-fl*p1*1.2+2.1),bl); } }
            foam=clamp(foam*uFoamI,0.,1.)*(1.-eK);
            if(wkA.w>.004){ float cw=clamp(wkA.w*2.2+.08,0.,1.6), pw=uW2.x>.5?geLace(vP.xz-fl*p0*1.2*step(.02,sp))*.75+.1:noise(vec3(vP.xz*.9,uTime*.2))*.6+noise(vec3(vP.xz*2.3+5.,uTime*.35))*.4; foam=max(foam,smoothstep(1.-cw,1.42-cw,pw+.1)*(1.-eK)); }
            col=mix(col,(uSunC*(.25+.75*shd)*max(uSunL.y*.8+.2,0.)*.32+uAmbS*.9)*uExp,foam); }
          else {
          float st=1.-ng.y, shore=pow(1.-smoothstep(.72,.985,sh.r),.8)*.7*(1.-t.a*smoothstep(4.,10.,-t.r)) /* deep open sea is no shoreline, whatever the simulation's rim says */, lap=0., lap2=0.; bool sea_=t.a>0., bank=sea_||uW2.x<.5||dW<.2;   /* v214: on a lake or river (no sea in it) surf, breakers, whitecaps and wind streaks were worked out and then multiplied by 0: each is asked for only where it can show */
          if(bank) lap=.5+.5*sin(shore*9.-uTime*1.6+noise(vec3(vP.xz*.2,1.))*6.);
          if(sea_||uW2.x<.5) lap2=pow(.5+.5*sin(shore*16.-uTime*2.3+noise(vec3(vP.xz*.35,4.))*5.),3.); float wk=min(uWindK,2.), surf=0., cap=0., wstr=0.;
          if(sea_){ float brk=smoothstep(.72,.96,.5+.5*sin(dW*3.4+uTime*1.3+noise(vec3(vP.xz*.11,2.))*7.))*(.4+.6*noise(vec3(vP.xz*.5,uTime*.3)));   /* lines of breakers rolling in over the shelf */
          surf=t.a*((1.-smoothstep(.04,.5,dW))*(.25+.75*lap2)+(1.-smoothstep(.6,3.5,dW))*brk*.6)*(.6+.5*wk); }   /* breaking water in the shallows round the coast */
          float fShore=((shore*(.6+.6*lap)+shore*lap2*.9+(1.-smoothstep(0.,.2,dW))*.7)*(.12+.88*t.a)+surf)*uShoreF*.55;
          if(uW2.x>.5) fShore=mix((1.-smoothstep(.02,.1+.1*lap,dW))*.5*uShoreF*.5,fShore,smoothstep(.2,.8,t.a));   /* v197: still water has a thin line at its bank, not surf over the whole lake */
          if(oc>0.){ float gust=noise(vec3(vP.xz*.022+uTime*.03,5.))*.7+noise(vec3(vP.xz*.07-uTime*.04,8.))*.45;   /* gusts: whitecaps come in irregular patches, not on every crest */
          cap=smoothstep(.76-.16*min(wk,1.6),.97,crest*(.55+.6*gust))*oc*wk*1.2/(1.+dist*.0012)*(1.-smoothstep(450.,1000.,dist));   /* whitecaps on breaking crests, more with wind; gone where the far sea mesh is too coarse to carry them */
          wstr=smoothstep(.6,.84,noise(vec3(dot(vP.xz,vec2(-wdir.y,wdir.x))*.5,dot(vP.xz,wdir)*.055-uTime*.25,3.)))*oc*.14*wk*gust/(1.+dist*.006); }   /* foam streaks drawn out along the wind */
          float fall=smoothstep(.25,.55,st)*smoothstep(.02,.1,dW), fFlow=smoothstep(uFoamV,uFoamV*2.6,sp)*.55+fall+w.a*.35;
          float pat=fShore+fFlow+wstr>0.?mix(foamPat(vP.xz*.55-fl*p0*1.2),foamPat(vP.xz*.55-fl*p1*1.2+2.1),bl):0.;
          float streak=fall>0.?smoothstep(.25,.6,noise(vec3(vP.xz*2.5,vP.y*.6+uTime*3.))):0.;
          foam=clamp((fShore*(.45+.85*pat)+fFlow*mix(.35+.9*pat,.5+.6*streak,fall)+((cap>0.?cap*(.35+.9*foamPat(vP.xz*1.6-fl*p0)):0.)+wstr*pat))*uFoamI,0.,1.)*(1.-eK);
          if(wkA.w>.004){ float cw=clamp(wkA.w*2.2+.08,0.,1.6), pw=uW2.x>.5&&wkA.w>.003?geLace(vP.xz-fl*p0*1.2*step(.02,sp))*.75+.1:noise(vec3(vP.xz*.9,uTime*.2))*.6+noise(vec3(vP.xz*2.3+5.,uTime*.35))*.4; foam=max(foam,smoothstep(1.-cw,1.42-cw,pw+.1)*(1.-eK)); }   /* the wake's lacy foam trail, the FFT ocean's way: the cover thresholds a foam pattern */
          col=mix(col,(uSunC*(.25+.75*shd)*max(uSunL.y*.8+.2,0.)*.32+uAmbS*.9)*uExp,foam);
          if(uW2.z>.5&&t.a<.5){   /* the stylized river: flat bands of colour by depth, hard cells of foam that ride the flow, white steps where it drops */
            float dk=smoothstep(.1,2.6,dW), bd=floor(dk*4.+.5)/4., cl=max(mix(geLace1((vP.xz-fl*p0*1.2)*.75),geLace1((vP.xz-fl*p1*1.2)*.75+2.1),bl),0.), run=smoothstep(.15,1.6,sp); vec3 Lw=uSunC*(.3+.7*shd)*max(uSunL.y,.15)*.42+uAmbS*.8;
            vec3 sty=mix(uWCol*1.9+vec3(.05,.16,.13),uWCol*.75,bd)*Lw*uExp; sty=mix(sty,refl,F*.45); float ce=smoothstep(.6,.66,cl*(.62+.22*run)+(1.-smoothstep(0.,.3,dW))*.35), stp=smoothstep(.12,.2,st+.12*(cl-.5)); sty+=uWCol*Lw*uExp*.5*smoothstep(.35,.5,cl)*(1.-ce);
            col=mix(sty,vec3(1.02,1.05,1.05)*Lw*uExp*1.25,max(max(ce*.92,stp*.9*smoothstep(.2,.5,cl)),step(.8,foam)*step(.3,cl)*.95)); }
          }
          if(und){   /* seen from below (sea-state-ocean's underside): the sky through Snell's window, total internal reflection outside it, foam as a pale underside */
            vec3 nu=-n; float NdV=dot(nu,-V); if(NdV<.03){ nu=normalize(nu-V*(.03-NdV)); NdV=dot(nu,-V); }
            vec3 Tr=refract(V,nu,1.333), Rf=reflect(V,nu), below=uwScatter(Rf,max(uUW.y-vP.y,0.)+2.);
            if(dot(Tr,Tr)<1e-4) col=below; else { float Ft=.02+.98*pow(1.-max(dot(Tr,-nu),0.),5.); vec3 Tu=Tr; Tu.y=max(Tu.y,0.);
              col=(skyRefl(normalize(Tu+vec3(0.,.001,0.)))+uSunC*uExp*pow(max(dot(Tr,uSunL),0.),900.)*6.)*(1.-Ft)+below*Ft; }
            col=mix(col,uUWc*2.5+uSunC*uExp*.03*max(uSunL.y,0.),foam*.8); }
          geGlintOut(und?vec3(0.):ocGl*(1.-foam)*smoothstep(0.,.3,dW),V,dist);   /* v181: the sun glint into the emissive layer (glintEm) */
          o0=vec4(mix(texture(uScene,suv).rgb,und?col:geFog(col,V,dist),smoothstep(0.,.3,dW)),min(dist,4.9e4)); }   /* the first 30 cm of water thins out to nothing, so the waterline is soft, not a cut */`, GE_WVS);
