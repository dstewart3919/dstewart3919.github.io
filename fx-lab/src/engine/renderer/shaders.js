/* Predator Engine · renderer · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
/* v217: what is the same for the whole picture is worked out once, at the triangle's corners: vFx.x = how much of the sun's disc is on screen (for the lens flare), vFx.y = the clouds' exposure */
const GE_FINAL_VS = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; layout(location=0) in vec2 p; out vec2 vUv; flat out vec2 vFx;
  uniform sampler2D uScene,uCl,uM; uniform vec4 uFl; uniform vec2 uSlabR,uClK; uniform float uAspect,uNight,uDeep;
  void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); vec2 sp=uFl.zw, e=vec2(uAspect,1.); float v=0.;
    if(uFl.x>.5&&uFl.y>0.){
      for(int i=0;i<5;i++){ vec2 q=sp+vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*.004/e; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) v+=smoothstep(2.5,9.,dot(textureLod(uScene,q,0.).rgb,vec3(.3,.6,.1))); }
      if(uSlabR.y>0.) v*=mix(1.,textureLod(uCl,clamp(sp,0.,1.),0.).a,uClK.x*uSlabR.y);   /* clouds that are laid over later hide the sun too */
      v*=.2*smoothstep(-.05,.08,min(min(sp.x,1.-sp.x),min(sp.y,1.-sp.y)))*.55; }
    vFx=vec2(v,clamp(.33/pow(max(exp(textureLod(uM,vec2(.5),0.).r),1e-4),.8),.004,mix(mix(60.,600.,uNight),16.,uDeep))); }`;
GE_PROG.final = () => geProgram(GE_HEAD + `in vec2 vUv; flat in vec2 vFx; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uScene,uCl,uM,uSky; uniform samplerCube uSkyCube; uniform vec2 uPx,uClK,uDF; uniform vec4 uSlab,uLens,uFl; uniform vec2 uSlabR; uniform vec3 uFlC,uSkyTD; uniform float uFogSky,uHideC; ${GE_CLOUD_UP} uniform vec3 uPRo,uPF,uPR,uPU; uniform sampler2D uLx; uniform vec3 uLxK; uniform float uNight,uDeep,uWB,uFade,uAE; ${GE_WAVES} ${GE_UW} uniform float uTime,uUWb,uAnime; uniform vec2 uAur; uniform vec3 uSunC2,uInkFar;
#ifdef GE_FFTSEA
        uniform sampler2D uFC;
#endif
        /* the sea surface exactly as the water mesh draws it: the waves at the mesh's own vertices (uUWg = cell size, half the map, N, stride), faded by the ocean mask and
           the depth there as the mesh's vertex shader fades them, blended across the cell. The waterline and the swimmer then agree with what is on screen. */
        uniform sampler2D uWT,uWW,uWkT; uniform vec4 uUWg,uWkR,uWNr; uniform float uOcOn,uSeaE;
        float uwMask(ivec2 c){ vec4 t=texelFetch(uWT,c,0); vec2 x=(vec2(c)+.5)*uUWg.x-uUWg.y; return t.a*smoothstep(.3,4.,texelFetch(uWW,c,0).r)*(1.-uSeaE*smoothstep(.465,.497,max(abs(x.x),abs(x.y))/(2.*uUWg.y))); }   /* v210: with the lying down of the waves at the map's rim (v204) */
        float uwVert(ivec2 c){ vec2 x=(vec2(c)+.5)*uUWg.x-uUWg.y; vec4 t=texelFetch(uWT,c,0); float k=uwMask(c); if(k<=0.) return 0.;
#ifdef GE_FFTSEA
          vec3 lod=log2(max(vec3(uUWg.x*uUWg.w)/(uFL.xyz/uFL.w),vec3(1.))); vec2 u=x; for(int i=0;i<3;i++){ vec3 dd=textureLod(uFD,vec3(u/uFL.x,0.),lod.x).xyz+textureLod(uFD,vec3(u/uFL.y,1.),lod.y).xyz; u=x-dd.xz; } return geFD(u,lod).y*k;
#else
          vec2 g; float cr; vec2 wu=(x-uWkR.xy)/uWkR.z; float wh=uWkR.w>.5&&wu.x>0.&&wu.y>0.&&wu.x<1.&&wu.y<1.?textureLod(uWkT,wu,0.).x:0.; return geWave(x,uTime,g,cr)*k+wh;   /* and the boat's wake (v147: added unmasked, as the water mesh adds it) */
#endif
        }
        float uwLevel(vec2 x){
#ifdef GE_FFTSEA
          if(uOcOn>.5){ /* the ocean surface (water/ocean_surface.js): the sea's height over this point, as the sea demo's waterHeight finds it, dying down at the shore as the mesh's waves do; it carries on past the map */
            vec2 uv=x/(uUWg.y*2.)+.5, e=abs(uv-.5); float edge=smoothstep(.42,.5,max(e.x,e.y)), k=1.; if(edge<1.){ float d=max(textureLod(uWW,uv,0.).r,-textureLod(uWT,uv,0.).r); k=mix(smoothstep(.15,4.5,d),1.,edge); }
            vec2 wu=(x-uWkR.xy)/uWkR.z; float wh=uWkR.w>.5&&wu.x>0.&&wu.y>0.&&wu.x<1.&&wu.y<1.?textureLod(uWkT,wu,0.).x:0.;   /* the boat's wake (water/sea_wake.js) */
            return uUW.y+(geFH(x)+wh)*k*uUW.z; }
#endif
          if(max(abs(x.x),abs(x.y))>uUWg.y) return uUW.y;   /* past the map the sea is the planet's flat surface */
          float st=uUWg.w, N=uUWg.z; vec2 u=(x+uUWg.y)/uUWg.x-.5, i0=floor(u/st)*st, f=clamp((u-i0)/st,0.,1.); ivec2 c=ivec2(clamp(i0,vec2(0.),vec2(N-1.))), e=ivec2(int(st));
          ivec2 c1=min(c+ivec2(e.x,0),ivec2(int(N)-1)), c2=min(c+ivec2(0,e.y),ivec2(int(N)-1)), c3=min(c+e,ivec2(int(N)-1));
          float a=uwVert(c), b=uwVert(c1), cc=uwVert(c2), d=uwVert(c3);   /* v147: the mesh's own two triangles per cell (diagonal corner to corner), not bilinear: the lens's waterline now meets the drawn surface exactly, no band where the cut surface shows the bed behind it */
          float y=f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(cc-a)*f.y+(d-cc)*f.x;
#ifndef GE_FFTSEA
          /* v210: inside the fine patch round the camera (water/pe_water_near.js, v197) the drawn waves are the wave formula itself, not its values at the wide mesh's corners: the lens has to
             use the same, or the waterline runs 10 to 20 cm off the drawn surface, with holes between the two */
          if(uWNr.z>0.){ vec2 q=abs(x-uWNr.xy)/uWNr.z; float kn=1.-smoothstep(.78,.98,max(q.x,q.y));
            if(kn>0.){ vec2 i1=floor(u), h=u-i1; ivec2 g0=ivec2(clamp(i1,vec2(0.),vec2(N-2.))); float ma=uwMask(g0), mb=uwMask(g0+ivec2(1,0)), mc=uwMask(g0+ivec2(0,1)), md=uwMask(g0+ivec2(1));
              float m=h.x>=h.y?ma+(mb-ma)*h.x+(md-mb)*h.y:ma+(mc-ma)*h.y+(md-mc)*h.x, cr; vec2 g; vec2 wu=(x-uWkR.xy)/uWkR.z; float wh=uWkR.w>.5&&wu.x>0.&&wu.y>0.&&wu.x<1.&&wu.y<1.?textureLod(uWkT,wu,0.).x:0.;
              if(m>0.) y=mix(y,geWave(x,uTime,g,cr)*m+wh,kn); } }
#endif
          return uUW.y+y*uUW.z; }
        ${GE_CAUS} ${GE_FIELD_GLSL}
        float uwCaus(vec2 sp,float dep){
#if defined(GE_FFTSEA)||defined(GE_FIELD)
          if(uCN.x>.5) return .85+(geCausRay(sp,max(dep,.4),max(uUWr.y,.2))-1.)*.9;   /* v197: the shafts and the lines on the bed are the same light */
#endif
#ifdef GE_FFTSEA
          return textureLod(uFC,sp/uFL.y,clamp(log2(1.+dep*.35),0.,5.)).g;   /* the FFT ocean's own caustics map */
#else
          vec2 cp=sp*.55; float ca=noise(vec3(cp+uTime*.35,uTime*.5)), cb=noise(vec3(cp*1.7-uTime*.3+4.,uTime*.4)); return .85+pow(max(1.-abs(ca-cb)*2.,0.),8.)*2.;   /* the seabed's caustics */
#endif
        }
        /* sea-state-ocean's waterline: where this pixel's ray meets a lens plane 0.9 m ahead, how far above the water that point is (below zero: under water there) */
        float uwSide(vec2 uv){ if(uUW.x<1.5) return uUW.x>.5?-1.:1.; vec3 rd=rayDir(uv), pn=uRo+rd*(.9/max(dot(rd,uF),.05)); return pn.y-uwLevel(pn.xz); }
        /* under water: the scene fades with distance into the light scattered in the water, plus shafts where the caustics focus the sun */
        vec3 uwApply(vec3 col,vec2 uv,float D,float under,bool rays){ if(under<=0.) return col; vec3 rd=rayDir(uv); float d=D>5.5e4?3000.:min(D,3000.); vec3 T=exp(-uUWs*d), sh=vec3(0.);
          if(rays){ float tmax=min(d,50.), jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTime*7.13), sy=max(uUWr.y,.15), tp=0.;
            for(int i=0;i<10;i++){ float u=(float(i)+jit)/10., t=tmax*u*u, dt=t-tp; tp=t; vec3 p=uRo+rd*t; float dep=max(uUW.y-p.y,0.), upd=dep/sy; sh+=(max(uwCaus(p.xz+uUWr.xz*upd,dep)-.85,0.)*2.2+.08)*dt*exp(-uUWs*(upd+t)); }
            sh*=uSunC2*uwHG(dot(rd,uUWr),.8)*.09; }
          return mix(col,col*T+uwScatter(rd,max(uUW.y-uRo.y,0.))*(1.-T)+sh,under); }

        float Lm(vec3 c){ return dot(c/(1.+c),vec3(.299,.587,.114)); }
        /* distance haze ends in the sky that is actually behind it, so the far sea meets the cloud engine's horizon without a seam. Sky pixels (huge distance) map to the
           sky texture too, which keeps filtered taps across the horizon clean; each sky pixel is held close to the rows above and below it, which drops the flecks of the cloud engine's own ground */
        float fadeK(float d){ return uFade>0.?smoothstep(.7,.995,1.-exp(-d*uFade)):0.; }
        vec3 skyAt(vec2 uv){ vec3 c=texture(uSky,uv).rgb, a=(texture(uSky,uv+vec2(0.,2.5*uPx.y)).rgb+texture(uSky,uv-vec2(0.,2.5*uPx.y)).rgb+texture(uSky,uv+vec2(0.,5.*uPx.y)).rgb+texture(uSky,uv-vec2(0.,5.*uPx.y)).rgb)*.25; return clamp(c,a*.88,a*1.12); }
        /* distance fog near the ground (uDF = where it starts, where it is complete): far land and sea fade into the sky behind them, so the horizon, the edge of detail and
           distant pop-in are never seen sharp. Its distance grows with the camera's height, so views from above stay clear */
        float dfK(float d){ return uDF.y>0.?smoothstep(uDF.x,uDF.y,d):0.; }
        vec3 fogSky(vec2 uv){ if(uFogSky>.5) return skyAt(uv); vec3 rd=rayDir(uv); return textureLod(uSkyCube,normalize(vec3(rd.x,max(rd.y,.015),rd.z)),0.).rgb; }
        /* distances are read from the nearest texel, never filtered: a filtered tap across an edge between something near and the sky (6.5e4) makes up a distance of
           tens of km, which the fog then paints as a dark or hazy line (it showed inside see-through effects); colours are still filtered */
        float Dn(vec2 uv){ return texelFetch(uScene,ivec2(clamp(uv,0.,.99999)*vec2(textureSize(uScene,0))),0).a; }
        /* the aurora: curtains of light high over the night sky, folded and streaked into rays, green low and violet high (cheap: 14 layers of noise along the view ray) */
        vec3 geAurora(vec3 rd,float t){ if(rd.y<.03) return vec3(0.); vec3 acc=vec3(0.); for(int i=0;i<14;i++){ float fi=float(i)/14., h=1.+fi*.6; vec2 p=rd.xz/rd.y*h*.35;
            float w=p.y+.55*sin(p.x*.6+t*.03)+.25*sin(p.x*1.7-t*.05)+.3*(noise(vec3(p*1.3,t*.02))-.5), band=exp(-w*w*16.), rays=.15+1.6*pow(noise(vec3(p.x*11.,fi*4.,t*.12)),2.5);
            acc+=mix(vec3(.08,1.,.42),vec3(.6,.18,.95),fi*fi)*band*rays*(1.-fi); } return acc*smoothstep(.03,.25,rd.y)*.06; }
        float geInvZ(vec2 uv){ return 1./max(Dn(uv)*max(dot(rayDir(uv),uF),.05),.05); }   /* 1 / view depth: straight across a flat surface on screen (the anime look's ink outlines) */
        float gFn=0.;   /* v211: nearer than this the fog is exactly zero, so it is not worked out; the smoothing's eight taps share one fog colour */ vec3 S(vec2 uv){ vec4 q=texture(uScene,uv); q.a=Dn(uv); if(q.a>5.5e4||q.a<gFn) return q.rgb; float f=max(uFogSky>.5?fadeK(q.a):0.,dfK(q.a)); return f>0.?mix(q.rgb,fogSky(uv),f):q.rgb; }
        vec4 gFs=vec4(0.); vec3 Sf(vec2 uv){ vec4 q=texture(uScene,uv); if(q.a<gFn) return q.rgb; /* v217: near on all four sides, so no fog: no second read for the exact distance */ q.a=Dn(uv); if(q.a>5.5e4||q.a<gFn) return q.rgb; float f=max(uFogSky>.5?fadeK(q.a):0.,dfK(q.a)); if(gFs.a<.5) gFs=vec4(fogSky(uv),1.); return mix(q.rgb,gFs.rgb,f); }
        vec3 S1(ivec2 o){ vec4 q=texelFetch(uScene,clamp(ivec2(gl_FragCoord.xy)+o,ivec2(0),textureSize(uScene,0)-1),0); if(q.a>5.5e4||q.a<gFn) return q.rgb; float f=max(uFogSky>.5?fadeK(q.a):0.,dfK(q.a)); if(gFs.a<.5) gFs=vec4(fogSky(gl_FragCoord.xy*uPx),1.); return mix(q.rgb,gFs.rgb,f); }   /* v212: a pixel of its own (no lens in front): colour and distance in one read */
        vec3 SW(vec2 uv){ return uwApply(S(uv),uv,Dn(uv),uwSide(uv)<0.?1.:0.,false); }
        /* drops left on the lens after surfacing: each refracts the image behind it, with a small highlight */
        vec3 uwDrops(vec2 uv,vec3 col,float sc,float seed){ vec2 asp=vec2(uAspect,1.), p=uv*asp*sc+vec2(0.,uTime*.02*sc/7.), id=floor(p), f=fract(p)-.5; vec3 h=fract(sin(vec3(id.x*71.3+id.y*17.9+seed)*vec3(12.9898,78.233,37.719))*43758.5453);
          if(h.z>uUW.w) return col; vec2 c=(h.xy-.5)*.5; float r=mix(.12,.3,h.x*h.y); vec2 q=(f-c)/r; float d2=dot(q,q); if(d2>=1.) return col;
          float z=sqrt(1.-d2); vec2 off=-q*(1.-z*.6)*r/(asp*sc)*1.6; vec3 dc=SW(uv+off)*(.78+.3*z)+vec3(1.)*pow(max(0.,1.-length(q-vec2(-.35,.4))*2.2),4.)*.6; return mix(col,dc,1.-smoothstep(.8,1.,d2)); }
        uniform vec3 uFish;   /* the fisheye lens (camera/pe_lens.js): strength, half-diagonal angle of the view drawn, aspect */
        vec2 geUvIn(){ return vUv; } vec2 vUvF;
        /* an equidistant fisheye from the wider rectilinear view: the distance from the centre is the angle, so the middle is magnified and the corners squeezed (corners stay corners) */
        vec2 geFish(vec2 uv){ if(uFish.x<=0.) return uv; vec2 d=(uv-.5)*vec2(uFish.z,1.); float R=length(vec2(uFish.z,1.))*.5, r=length(d); if(r<1e-5) return uv; float rs=tan(r/R*uFish.y)/tan(uFish.y)*R; return d*mix(1.,rs/r,uFish.x)/vec2(uFish.z,1.)+.5; }
#define vUv vUvF
void main(){ vUvF=geFish(geUvIn()); vec4 m; if(uFish.x>0.){ m=texture(uScene,vUv); m.a=Dn(vUv); } else m=texelFetch(uScene,ivec2(gl_FragCoord.xy),0); gFn=min(uDF.y>0.?uDF.x:1e9,uFogSky>.5&&uFade>0.?1.2039/uFade:1e9); float fd=m.a<5.5e4?max(uFogSky>.5?fadeK(m.a):0.,dfK(m.a)):1.; vec3 col=m.rgb; if(uFish.x>0.) col=S(vUv); else if(m.a<=5.5e4&&fd>0.) col=mix(m.rgb,fogSky(vUv),fd);
          if(uSlab.w>.5){ vec3 nw,ne,sw,se; if(uFish.x>0.){ nw=Sf(vUv+vec2(-1.,-1.)*uPx); ne=Sf(vUv+vec2(1.,-1.)*uPx); sw=Sf(vUv+vec2(-1.,1.)*uPx); se=Sf(vUv+vec2(1.,1.)*uPx); } else { nw=S1(ivec2(-1,-1)); ne=S1(ivec2(1,-1)); sw=S1(ivec2(-1,1)); se=S1(ivec2(1,1)); }
            float a=Lm(nw), b=Lm(ne), c=Lm(sw), d=Lm(se), e=Lm(col), mn=min(e,min(min(a,b),min(c,d))), mx=max(e,max(max(a,b),max(c,d)));
            vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float rc=1./(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03125,1./128.)); dir=clamp(dir*rc,vec2(-8.),vec2(8.))*uPx;
            vec3 A=.5*(Sf(vUv+dir*(1./3.-.5))+Sf(vUv+dir*(2./3.-.5))), B=A*.5+.25*(Sf(vUv-dir*.5)+Sf(vUv+dir*.5)); float lb=Lm(B); col=(lb<mn||lb>mx)?A:B; }
          /* Lens (each costs nothing when its setting is 0). uLens = depth-of-field aperture, focus distance (0 = whatever is at the centre of the view), motion blur shutter, chromatic aberration.
             The scene's alpha is each pixel's distance from the camera, which is all three of these need. */
          if(uLens.w>0.){ vec2 dc=(vUv-.5)*uLens.w*.006*dot(vUv-.5,vUv-.5)*4.; col=vec3(S(vUv+dc).r,col.g,S(vUv-dc).b); }   /* chromatic aberration: red and blue pulled apart toward the corners */
          if(uLens.z>0.){ /* camera motion blur: where this point was on screen last frame (from its distance and last frame's camera), blurred along the way it moved */
            vec3 wp=uRo+rayDir(vUv)*min(m.a,3e4)-uPRo; float z=dot(wp,uPF); if(z>.05){ vec2 pv=vec2(dot(wp,uPR)/uAspect,dot(wp,uPU))/z*uZoom*.5+.5, vel=clamp((vUv-pv)*uLens.z,vec2(-.06),vec2(.06));
              if(dot(vel,vel)>1e-7){ vec3 acc=col; for(int i=1;i<6;i++) acc+=S(vUv-vel*(float(i)/5.)); col=acc/6.; } } }
          if(uLens.x>0.){ /* depth of field: the further a point is from the focus distance (in lens terms, 1/d), the wider it is spread */
            float fd0=uLens.y>0.?uLens.y:texture(uScene,vec2(.5,.48)).a, coc=min(abs(1./max(fd0,.5)-1./max(m.a,.5))*uLens.x*900.,14.);
            if(coc>.6){ vec3 acc=col; float wsum=1.; for(int i=0;i<10;i++){ float an=float(i)*2.39996, rr=sqrt((float(i)+.5)/10.)*coc; vec2 uv2=vUv+vec2(cos(an),sin(an))*rr*uPx; float d2=Dn(uv2), c2=min(abs(1./max(fd0,.5)-1./max(d2,.5))*uLens.x*900.,14.), w2=d2<m.a-.5?smoothstep(.3,2.,c2):1.;   /* a sharp thing in front does not smear over the blur behind it */
                acc+=S(uv2)*w2; wsum+=w2; } col=mix(col,acc/wsum,smoothstep(.6,2.,coc)); } }
          /* clouds are real volumes above the world: where the view ray enters the cloud layer before it reaches the scene, lay the cloud buffer over it */
          /* v200 (uSlabR = the planet's radius, or 0 for the flat layer as before; and 1 where the air was drawn before this, so the clouds go over the sky too) */
          if(uSlab.z>.5&&(m.a<5e4||uSlabR.y>0.)){
            vec3 rd=rayDir(vUv); float t0=0., k=0.;
            if(uSlabR.x>0.){
              float a=uSlabR.x+uRo.y, b=a*rd.y;
              if(uRo.y<uSlab.x){ float h=uSlab.x; t0=-b+sqrt(max(b*b-(uRo.y-h)*(a+uSlabR.x+h),0.)); }
              else if(uRo.y>uSlab.y){ float h=uSlab.y, q=b*b-(uRo.y-h)*(a+uSlabR.x+h); t0=q>0.&&b<0.?-b-sqrt(q):1e9; }
              k=(m.a<5e4?smoothstep(t0,t0*1.1+25.,m.a):min(uSlabR.y*4.,1.))*uClK.x;   /* v216: uSlabR.y fades (sky/render.js) */
            }
            else {
              if(uRo.y<uSlab.x) t0=rd.y>1e-4?(uSlab.x-uRo.y)/rd.y:1e9; else if(uRo.y>uSlab.y) t0=rd.y<-1e-4?(uSlab.y-uRo.y)/rd.y:1e9;
              k=smoothstep(t0,t0*1.1+25.,m.a)*uClK.x*(1.-smoothstep(uClK.y*.6,uClK.y,t0));
            }
            if(k>0.){   /* v217: the clouds are only read where they lie in front of what is there (they were read for every pixel of the ground below them) */
              vec4 c=geCloudUp(uCl,vUv); if(uHideC>.5) fd*=smoothstep(0.,.02,c.a);   /* v205: solid cloud covers the pixel whatever lies behind it (renderer/pe_hidden.js leaves that out) */
              if(uSlabR.x<=0.) k*=1.-fd; else if(m.a<5e4) k*=mix(1.-fd,1.,uSlabR.y);
              vec3 cc=c.rgb*vFx.y*mix(vec3(1.),vec3(.93,1.,1.09),uWB)*.81;
              if(uSlabR.x>0.) cc=mix(cc,dot(cc,vec3(.2126,.7152,.0722))*vec3(.66,.84,1.16),uNight*.45);   /* the night's tint, as the sky's own clouds have it */
              col=mix(col,col*c.a+cc,k);
            }
          }
          /* light shafts and the spot's beam (drawn at quarter size by ge_lights.js): five taps, each weighted by how close its distance is to this pixel's, so the light does not bleed across edges */
          vec3 lxW=vec3(0.);   /* uLxK.x = 2: shafts marched under water (lighting/ge_shaftmedium.js), added after the water's absorption below */
          if(uLxK.x>.5){ float dc=max(m.a,.1); vec3 ls=vec3(0.); float ws=0.;
            for(int i=0;i<5;i++){ vec2 o=i==0?vec2(0.):vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*uLxK.yz*1.6; vec4 q=texture(uLx,vUv+o); float wq=(i==0?2.:1.)/(.03+abs(q.a-dc)/dc); ls+=q.rgb*wq; ws+=wq; }
            if(uLxK.x>1.5) lxW=ls/ws; else col+=ls/ws; }
          /* the anime look: ink outlines where the depth breaks (silhouettes of rocks, the boat and the nearer crests). 1 / view depth runs straight across any flat surface on
             screen, so its second difference is zero there and only real steps and creases are left; it is scaled to a jump relative to the distance and fades out far away (the sea demo's FS_FINAL) */
          if(uAur.x>0.&&m.a>5.5e4) col+=geAurora(rayDir(vUv),uAur.y)*uAur.x;   /* sky pixels only */
          if(uAnime>0.){ float w0=geInvZ(vUv), lap=abs(geInvZ(vUv-vec2(uPx.x,0.))+geInvZ(vUv+vec2(uPx.x,0.))-2.*w0)+abs(geInvZ(vUv-vec2(0.,uPx.y))+geInvZ(vUv+vec2(0.,uPx.y))-2.*w0), z=1./w0;
            float ink=smoothstep(.05,.1,lap*z)*(1.-smoothstep(uInkFar.x,uInkFar.y,z)); col=mix(col,col*vec3(.05,.08,.16),ink*uInkFar.z*uAnime);
            float lu=dot(col,vec3(.2126,.7152,.0722)); col=max(mix(vec3(lu),col,1.+.28*uAnime),0.); }   /* and the colours a little stronger, as the demo's final pass has them */
          if(uUW.x>.5){ float s=uwSide(vUv), px=s/max(fwidth(s),1e-7), under=clamp(.5-px,0.,1.); col=uwApply(col,vUv,m.a,under,true)+lxW*under;
            /* the meniscus band where the waterline crosses the lens: it refracts and magnifies, splits the colours a little and has a bright rim */
            float bw=uUWb, ax=abs(px); if(uUW.x>1.5&&ax<bw*3.){ vec2 g=vec2(dFdx(px),dFdy(px)); float gl2=length(g); vec2 nb=gl2>1e-4?g/gl2:vec2(0.,1.), tg=vec2(nb.y,-nb.x); float x=px/bw, al=dot(vUv/uPx,tg);
              float wob=.75+.25*sin(al*.05+uTime*2.1)*sin(al*.013-uTime*.7), prof=exp(-x*x*.7); vec2 off=-nb*x*prof*wob*bw*1.25*uPx;
              vec3 b=vec3(SW(vUv+off*1.1).r,SW(vUv+off).g,SW(vUv+off*.9).b), bl=SW(vUv+off+tg*2.*uPx)+SW(vUv+off-tg*2.*uPx); b=mix(b,bl*.5,.35); b*=1.-.55*exp(-x*x*10.);
              float rim=exp(-(x-.55)*(x-.55)*14.)+.6*exp(-(x+.7)*(x+.7)*10.); b+=(b*.6+.05)*rim; col=mix(col,b,1.-smoothstep(1.6,3.,ax/bw)); } }
          /* Lens flare from the sun (uFl = style, strength, the sun's place on screen; uFlC = its colour). How much of it shows depends on how much of the sun's disc is
             actually bright on screen, so the flare fades as the sun slips behind land, the planet or a cloud. All of it is bright enough to pass through the bloom. */
          if(uFl.x>.5&&uFl.y>0.){ vec2 sp=uFl.zw, e=vec2(uAspect,1.); float v=vFx.x;   /* how much of the sun shows: one number for the whole picture, worked out at the corners (v217) */
            if(v>.001){ vec2 d=(vUv-sp)*e, ax=(vec2(.5)-sp)*e; float r=length(d), an=atan(d.y,d.x), st=uFl.x; vec3 f=vec3(0.);
              if(st<1.5){ f+=uFlC*(exp(-r*16.)*.25+exp(-r*45.)*.8);
                for(int i=0;i<7;i++){ float fi=float(i), k=fract(fi*.618+.17)*2.2-.25, sz=.012+.07*fract(fi*.371+.4); vec3 gc=.5+.5*cos(6.2832*(fi*.19+vec3(0.,.33,.67)));
                  float gr=length(d-ax*k*2.); f+=gc*smoothstep(sz,sz*.8,gr)*(.25+.75*smoothstep(sz*.45,sz*.95,gr))*.11; }   /* ghosts along the line through the centre, brighter at their rims */
                float hr=length(d-ax*2.); f+=(.5+.5*cos(6.2832*(hr*3.+vec3(0.,.33,.67))))*smoothstep(.03,0.,abs(hr-.38))*.06;   /* a faint rainbow halo */
                f+=uFlC*pow(abs(cos(an*3.)),90.)*exp(-r*9.)*.6; }
              else if(st<2.5){ f+=uFlC*exp(-r*18.)*.25+vec3(.35,.55,1.)*exp(-abs(d.y)*220.)*exp(-abs(d.x)*1.6)*1.1+vec3(.6,.75,1.)*exp(-abs(d.y)*900.)*exp(-abs(d.x)*4.)*1.5;   /* a long blue streak across the frame */
                for(int i=0;i<3;i++){ float fi=float(i); vec2 gp=d-ax*(.6+fi*.7)*2.; f+=vec3(.3,.5,1.)*exp(-pow(length(gp*vec2(.35,1.))/(.02+fi*.015),2.))*.12; } }
              else if(st<3.5){ float sp1=pow(abs(cos(an*3.)),70.)+.6*pow(abs(cos(an*3.+.5236)),110.), jit=.65+.35*noise(vec3(an*9.,0.,1.));
                f+=uFlC*(exp(-r*16.)*.22+sp1*jit*exp(-r*3.6)*.85+exp(-r*45.)*1.1);   /* diffraction spikes from a six-bladed aperture */
                for(int i=0;i<3;i++){ float fi=float(i), sz=.02+.02*fi; float gr=length(d-ax*(.7+fi*.55)*2.); f+=vec3(.5,.7,1.)*smoothstep(sz,sz*.7,gr)*.08; } }
              else if(st<4.5) f+=uFlC*(exp(-r*5.)*.2+exp(-r*16.)*.5);   /* soft glare */
              else { /* the Lens Flare effect's chain: ghost discs and hexagons mirrored through the centre, a chromatic halo, a streak, a starburst and lit dirt on the lens.
                        weights per style: ghosts, halo, streak, star (w) and dirt (wd) */
                vec4 w=st<5.5?vec4(1.,1.,.6,.7):st<6.5?vec4(1.7,.35,0.,.3):st<7.5?vec4(.45,.3,.25,.45):vec4(.6,.4,2.,.5); float wd=st<5.5?.5:st<6.5?0.:st<7.5?1.7:.3, allHex=st>5.5&&st<6.5?1.:0.;
                vec3 tn=st>7.5?vec3(.25,.6,1.):vec3(.6,.72,1.); f+=uFlC*(exp(-r*16.)*.22+exp(-r*45.)*1.);
                for(int i=0;i<7;i++){ float k=float(i), pos=.35+k*.28-(k>3.?.1:0.), rad=.03+.05*fract(sin(k*91.7)*437.5)+.02*k*(k>4.?1.:.3); vec2 g=d-ax*pos*2., ga=abs(g);
                  float gd=(allHex>.5||i==2||i==5)?max(dot(ga,vec2(.5,.866)),ga.x):length(g); vec3 tc=mix(tn,vec3(1.,.6,.3),fract(sin(k*37.1)*913.7));
                  f+=tc*(smoothstep(rad,rad*.8,gd)*.08+smoothstep(.006,0.,abs(gd-rad))*.06)*w.x; }
                f+=vec3(smoothstep(.02,0.,abs(r-.32)),smoothstep(.02,0.,abs(r-.3312)),smoothstep(.02,0.,abs(r-.3424)))*.12*w.y;
                f+=mix(tn,uFlC,.3)*exp(-abs(d.y)*120.)*exp(-abs(d.x)*1.8)*w.z*.6;
                f+=uFlC*(pow(abs(cos(an*3.)),60.)+pow(abs(cos(an*5.+.3)),90.)*.6+noise(vec3(an*40.,0.,1.))*.3)*exp(-r*5.)*w.w*.5;
                float dt=smoothstep(.55,.8,noise(vec3(vUv*8.,3.))*.6+noise(vec3(vUv*17.,5.))*.4)+step(.997,fract(sin(dot(floor(vUv*vec2(60.,40.)),vec2(12.99,78.23)))*43758.5))*.5;
                f+=uFlC*dt*exp(-r*2.5)*wd*.35; }
              col+=f*v*uFl.y; } }
          if(m.a>=5.5e4) col*=1.+uSkyTD;   /* the sky's colour controls, for the skies that are not painted from them (volumetric, atmospheric): sky pixels only; 0 = no change */
          if(uUW.w>0.){ col=uwDrops(vUv,col,7.,3.); col=uwDrops(vUv,col,13.,9.); }
          o=vec4(col*uAE,1.); }   /* auto exposure (ge_exposure.js) */`, GE_FINAL_VS);
