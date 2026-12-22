/* Predator Engine · the effect object · Pigment clouds (effects/fx/pigment_clouds.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Pigment Clouds (Codevember 2022 #7, example id c22_pigment): a ball of opaque dots carried by curl noise, coloured from a palette that
   changes every 20 seconds, each dot shadowed by the ones between it and the light.
   Controls: the example has no controls. The effect object's are density, flow speed, shadow and brightness.
   Engine systems: the sun's direction and colour and the sky light set how bright the paint is, the sun's shadow map (geShadow) lets the world's shadows fall on
   it, fog and the emissive layer through the system's wrapper (geFog, geEm). */
geOrbFxB({ name: 'Pigment clouds', from: 'Pigment Clouds (Codevember 2022 #7)', blend: 'premul', glsl: `
      /* ported from Pigment Clouds (new_effects53, codevember-2022/7/smoke.js): the sketch is a ball of opaque dots carried by curl noise. Each 20 s a palette is built:
         one of its 8 lists, 3-6 colours picked along it, lightness capped at .5, sorted dark to light, the background its darkest at half saturation and lightness; the
         palettes cross-fade over the 20 s. A dot takes the palette entry at .5+noise3d(time+origin*.5) (nearest), and a dot in shadow gets +.2 saturation, -.2 value and
         goes halfway to the background. Here the dots are a ray-marched density carried by warped noise, shadowed by a short march toward the sun.
         uPg: density, flow speed, shadow, brightness */
      uniform vec4 uPg;
      const vec3 pgPal[64]=vec3[64](vec3(1.000,0.427,0.000),vec3(0.984,0.973,0.922),vec3(0.000,0.545,0.600),vec3(0.973,0.882,0.651),vec3(0.992,0.659,0.122),vec3(0.722,0.039,0.004),vec3(0.282,0.051,0.027),vec3(0.282,0.051,0.027),vec3(0.937,0.125,0.024),vec3(0.208,0.000,0.000),vec3(0.631,0.067,0.016),vec3(0.929,0.349,0.063),vec3(0.945,0.710,0.180),vec3(0.482,0.337,0.078),vec3(0.969,0.945,0.675),vec3(0.969,0.945,0.675),vec3(1.000,0.125,0.000),vec3(1.000,0.349,0.000),vec3(0.996,0.569,0.000),vec3(0.996,0.992,0.988),vec3(0.996,0.757,0.580),vec3(0.996,0.624,0.357),vec3(0.996,0.624,0.357),vec3(0.996,0.624,0.357),vec3(1.000,0.996,0.996),vec3(0.051,0.008,0.067),vec3(0.984,0.808,0.627),vec3(1.000,0.678,0.365),vec3(0.325,0.055,0.114),vec3(0.996,0.573,0.196),vec3(0.725,0.220,0.063),vec3(0.565,0.475,0.588),vec3(0.929,0.922,0.906),vec3(0.075,0.349,0.353),vec3(0.871,0.078,0.031),vec3(0.086,0.094,0.078),vec3(0.882,0.380,0.039),vec3(0.718,0.741,0.702),vec3(0.624,0.592,0.447),vec3(0.624,0.592,0.447),vec3(0.996,0.690,0.098),vec3(0.957,0.376,0.008),vec3(0.882,0.906,0.945),vec3(0.039,0.114,0.412),vec3(0.075,0.561,0.886),vec3(0.024,0.322,0.769),vec3(0.824,0.204,0.004),vec3(0.690,0.631,0.184),vec3(0.965,0.176,0.384),vec3(1.000,1.000,1.000),vec3(0.992,0.714,0.000),vec3(0.957,0.176,0.176),vec3(0.329,0.298,0.596),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737),vec3(0.965,0.176,0.384),vec3(1.000,1.000,1.000),vec3(0.992,0.714,0.000),vec3(0.957,0.176,0.176),vec3(0.329,0.298,0.596),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737));
      const float pgLen[8]=float[8](7.,7.,6.,8.,7.,8.,6.,6.);
      vec3 pgGrad(int pi,float x){ int n=int(pgLen[pi]); float f=clamp(x,0.,1.)*float(n)*.9999; int a=int(f), b=min(a+1,n-1); return mix(pgPal[pi*8+a],pgPal[pi*8+b],fract(f)); }   /* GradientLinear.getAt */
      vec3 pgHsl(vec3 c){ float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), l=(mx+mn)*.5, d=mx-mn; if(d<1e-5) return vec3(0.,0.,l);
        float s=l>.5?d/(2.-mx-mn):d/(mx+mn), h=mx==c.r?(c.g-c.b)/d+(c.g<c.b?6.:0.):mx==c.g?(c.b-c.r)/d+2.:(c.r-c.g)/d+4.; return vec3(h/6.,s,l); }
      vec3 pgRgb(vec3 h){ vec3 k=clamp(abs(mod(h.x*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); return h.z+h.y*(k-.5)*(1.-abs(2.*h.z-1.)); }
      vec3 pgHsv2(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.), p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)), q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y);
        return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x); }
      vec3 pgRgb2(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
      void pgBuild(float cy,out vec3 C[6],out int n,out vec3 bk){ int pi=int(h31(vec3(cy,1.,7.))*7.999); n=3+int(h31(vec3(cy,2.,7.))*3.999);   /* randomizePalette() */
        for(int i=0;i<6;i++){ vec3 h=pgHsl(pgGrad(pi,h31(vec3(cy,float(i)+3.,7.)))); h.z=min(h.z,.5); C[i]=pgRgb(h); }
        for(int i=0;i<6;i++) for(int j=0;j<5;j++){ if(j+1>=n) break; if(pgHsl(C[j]).z>pgHsl(C[j+1]).z){ vec3 x=C[j]; C[j]=C[j+1]; C[j+1]=x; } }   /* dark to light */
        vec3 b=pgHsl(C[0]); b.yz*=.5; bk=pgRgb(b); }
      vec3 pgPick(vec3 C[6],int n,float x){ int k=int(clamp(x,0.,.9999)*float(n)); vec3 c=C[0]; for(int i=1;i<6;i++) if(i==k) c=C[i]; return c; }
      float pgD(vec3 x,float T){ vec3 w=vec3(fbm(x*1.2+vec3(0.,T*.05,0.),2),fbm(x*1.2+vec3(5.2,-T*.04,1.3),2),fbm(x*1.2+vec3(9.1,2.8,T*.03),2))-.5;   /* carried along, as the curl noise carries the dots */
        float f=fbm(x*1.7+w*1.8+vec3(0.,T*.06,0.),4); return f+(.92-length(x))*.95-.88+uPg.x*.25; }
      vec3 pgW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h, Tf=T*uPg.y, d=-1.; bool hit=false;
        for(int i=0;i<64;i++){ d=pgD(ro+rd*t,Tf); if(d>0.){ hit=true; break; } t+=max(.018,-d*.3); if(t>t1) break; }
        if(!hit) return vec4(0.);
        float ta=t-max(.018,-d*.3), tb=t; for(int i=0;i<4;i++){ float tm=.5*(ta+tb); if(pgD(ro+rd*tm,Tf)>0.) tb=tm; else ta=tm; } t=tb;   /* refine the edge */
        vec3 x=ro+rd*t, Ls=toL(uSunL); float occ=0.;
        for(int i=1;i<=6;i++) occ+=max(pgD(x+Ls*(.07*float(i)),Tf),0.);   /* dots between this one and the sun */
        float lit=clamp(1.-occ*3.5,0.,1.); lit=mix(1.,lit,uPg.z); if(dot(pgW(Ls),uSunL)<-2.) lit=0.;
        float cyc=T/20., ci=floor(cyc), it=fract(cyc); vec3 A[6], B[6], bA, bB; int nA, nB; pgBuild(ci,A,nA,bA); pgBuild(ci+1.,B,nB,bB);
        float cu=.5+(noise(vec3(T*.25)+x*3.)*2.-1.)*1.3;   /* .5+noise3d(time+origin*.5) */
        vec3 col=mix(pgPick(A,nA,cu),pgPick(B,nB,cu),it), bk=mix(bA,bB,it);
        vec3 hv=pgHsv2(col); hv.y+=.2*(1.-lit); hv.z-=.2*(1.-lit); col=mix(pgRgb2(clamp(hv,0.,1.)),bk,.5*(1.-lit));   /* the sketch's shadowed dot */
        col=pow(col,vec3(2.2))*(.88+.24*h31(floor(x*70.)));   /* the dots: each a touch lighter or darker */
        int pci; float day=dot(uSunC*max(uSunL.y,0.)*.35*mix(1.,geShadow(vW,n,pci),uPg.z)+uAmbS,vec3(.2126,.7152,.0722));   /* the world's shadow falls on it too (the engine's sun shadow), by the shadow control */
          /* painted, but only as bright as the scene's light */
        gEm=col*uPg.w*clamp(day,.04,1.6)/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` }, { pgDens: [.5, 0, 1.5, .01, 'Pigment: density'], pgFlow: [1, 0, 4, .05, 'Pigment: flow speed'], pgShadow: [1, 0, 1, .01, 'Pigment: shadow'], pgBright: [1, 0, 3, .05, 'Pigment: brightness'] }, null, { uni: P => ({ uPg: [P.pgDens ?? .5, P.pgFlow ?? 1, P.pgShadow ?? 1, P.pgBright ?? 1] }) });
