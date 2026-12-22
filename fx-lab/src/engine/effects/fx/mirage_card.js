/* Predator Engine · the effect object · Mirage card (holographic foil) (effects/fx/mirage_card.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Mirage (Codevember #15, example id cv_mirage), its card: a plate whose hologram replays a small 3D scene in one band of colour that slides
   with the angle (Bragg replay), in a bowl of dashed rings, behind worn glass, inside a border of diffraction foil.
   Controls: the example's own, by its names, ranges and defaults (Card, Scene, Seed, Border, Foil, Colour (nm), Bandwidth (nm), Swelling, Viewing zone, Dispersion,
   Look, Depth, Brightness, Ghost, Grazing distortion, Rings, Bowl depth, Ring count, Dashes, Ring track, Haze, Wear, Fingerprints, Reflection lift, Sway).
   Engine systems: the lights that replay the hologram are the engine's own sun or moon and its sky light, with two of the example's fixed lamps as fill; the
   plate and its edge are lit by the engine (shadow map, lamps, spot light, light probes, sky cube; effects/fx/_glsl_fxc.js) and go to the deferred layers; fog and
   the emissive layer through the system's wrapper (the hologram's and the foil's light go to the bloom); the card's sway is the system's own. */
const GE_MG_LOOK = { spectrum: { rampMix: 0, rampCycles: 1, sat: 1.2, purity: .8, stops: ['#3b28ff', '#ff2bd0', '#ffb300', '#00d6b4', '#7c2bff'] }, oil: { rampMix: 1, rampCycles: 2, sat: 1.22, purity: .82, stops: ['#1b2bd6', '#c4128f', '#ffb000', '#00c9a7', '#5a1fd1'] },
  infrared: { rampMix: 1, rampCycles: 1, sat: 1.22, purity: .82, stops: ['#2b0a7a', '#c2188f', '#ff3b1f', '#ff9d0a', '#ffe98a'] } };
const GE_MG_SCENES = ['gears', 'shatter', 'head', 'crystals', 'gear', 'chess', 'knot', 'atom', 'cube', 'saturn', 'pyramid'];
geOrbFxC({ name: 'Mirage card (holographic foil)', from: 'Mirage (Codevember #15), the card; colour by its Bragg replay', blend: 'opaque', shape: 'card', sway: true, glsl: `${GE_FXC_GLSL}
      /* ported from Mirage (new_effects50: evalHoloChamber, ringBowl, cardFoil, spectral). The example renders its scene to textures in bands of wavelength and
         shears them by depth; here the scene is a small shape marched behind the plate, once per band (three bands across the Bandwidth, sheared by Dispersion). */
      uniform vec4 uMgK,uMgT; uniform vec4 uMgS[5];   /* look: ramp mix, ramp cycles, saturation, purity | scene, seed, time, glass card | the look's five ramp colours */
      vec3 mqLd[4]; float mqLp[4];
      vec3 mqB3(vec3 x,vec3 yo){ return clamp(1.-x*x-yo,0.,1.); }
      vec3 mqRamp(float t){ t=clamp(t,0.,1.)*4.; int i=int(min(floor(t),3.)); return mix(uMgS[i].rgb,uMgS[i+1].rgb,t-float(i)); }
      vec3 mqSpec(float w){ float x=clamp((w-400.)/300.,0.,1.);   /* a wavelength (nm) as a colour: the example's spectral() */
        vec3 rb=mqB3(vec3(3.54585104,2.93225262,2.41593945)*(vec3(x)-vec3(.69549072,.49228336,.27699880)),vec3(.02312639,.15225084,.52607955))+mqB3(vec3(3.90307140,3.21182957,3.96587128)*(vec3(x)-vec3(.11748627,.86755042,.66077860)),vec3(.84897130,.88445281,.73949448));
        if(uMgK.x>.001){ float cyc=fract(x*uMgK.y*.5); rb=mix(rb,mqRamp(1.-abs(cyc*2.-1.)),uMgK.x); }
        return rb*smoothstep(385.,435.,w)*(1.-smoothstep(660.,725.,w)); }
      vec3 mqDiff(float u){ float a=abs(u)*1100.; return mqSpec(a)+mqSpec(a*.5)*.3+mqSpec(a/3.)*.1; }   /* a grating: first, second and third order */
      /* light through a grating of direction g on a surface of normal nA (the card's own frame, z out of the plate): each light gives its colour by its angle */
      vec3 mqGrate(vec3 Vt,vec2 g,float extra,vec3 nA){ vec3 sum=vec3(0.), top=vec3(0.);
        for(int i=0;i<4;i++){ vec3 L=mqLd[i]; if(L.z<=0.) continue; float df=max(dot(nA,L),0.)*.6, sp=pow(max(dot(nA,normalize(L+Vt)),0.),26.)*1.4; vec3 c=mqDiff(dot(L.xy+Vt.xy,g)+extra)*((.14+df+sp)*mqLp[i]); sum+=c; top=max(top,c); }
        return mix(sum,top,uMgK.w); }
      mat2 mqR(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
      float mqBox(vec3 q,vec3 b,float r){ vec3 d=abs(q)-b+r; return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-r; }
      float mqGear(vec2 q,float r,float k,float a){ float an=atan(q.y,q.x), l=length(q); return max(l-r*(1.+.12*smoothstep(-.2,.2,sin(an*k+a))),r*.38-l); }
      float mqTor(vec3 q,float R,float r){ return length(vec2(length(q.xy)-R,q.z))-r; }
      /* the scene behind the plate (x across, y up, z toward the eye; about .4 across) */
      float mqScene(vec3 q){ int sc=int(uMgT.x+.5); float sd=uMgT.y, t=uMgT.z, d=9.;
        if(sc==0){ for(int k=0;k<3;k++){ float fk=float(k), h1=h31(vec3(fk,sd,1.)), h2=h31(vec3(fk,sd,2.)); vec2 c=vec2((h1-.5)*.4,(fk-1.)*.33+(h2-.5)*.08); float r=.2-.035*fk+.04*h2, sp=(k==1?-1.:1.)*t*.5*(.2/r);
            d=min(d,max(mqGear(q.xy-c,r,floor(8.+r*30.),sp)*.8,abs(q.z-(fk-1.)*.13)-.03)); } return d; }   /* gears at three depths */
        if(sc==1){ for(int k=0;k<7;k++){ float fk=float(k); vec3 u=q-(vec3(h31(vec3(fk,sd,3.)),h31(vec3(fk,sd,4.)),h31(vec3(fk,sd,5.)))-.5)*vec3(.6,.95,.3); u.xy=mqR(fk*1.7+t*.15)*u.xy; u.yz=mqR(fk*2.3+sd)*u.yz; d=min(d,mqBox(u,vec3(.13,.07,.006),.003)); } return d; }   /* shards */
        if(sc==2){ vec3 u=q; u.xz=mqR(.5*sin(t*.3))*u.xz; float head=(length((u-vec3(0.,.1,0.))/vec3(.19,.24,.21))-1.)*.19, jaw=mqBox(u-vec3(0.,-.1,.04),vec3(.12,.1,.13),.08), neck=max(length(u.xz-vec2(0.,-.03))-.085,abs(u.y+.3)-.13);
          return min(min(min(head,jaw),min(neck,length(u-vec3(0.,.04,.2))-.045)),mqBox(u-vec3(0.,-.47,0.),vec3(.3,.08,.14),.07)); }   /* a bust */
        if(sc==3){ for(int k=0;k<5;k++){ float fk=float(k), a=(fk-2.)*.42+(h31(vec3(fk,sd,6.))-.5)*.3, L=.26+.2*h31(vec3(fk,sd,7.)); vec3 u=q-vec3(0.,-.4,0.); u.xy=mqR(a)*u.xy; u.yz=mqR((h31(vec3(fk,sd,8.))-.5)*.8)*u.yz; u.y-=L;
            vec3 w=abs(vec3(u.x,u.y*(.09/L),u.z)); d=min(d,(w.x+w.y+w.z-.09)*.57735); } return d; }   /* crystals */
        if(sc==4){ vec3 u=q; u.yz=mqR(.35)*u.yz; u.xz=mqR(.4*sin(t*.25))*u.xz; return max(mqGear(u.xy,.3,14.,t*.4)*.8,abs(u.z)-.035); }   /* one gear */
        if(sc==5){ vec3 u=q; float r=length(u.xz); return min(min(length(u-vec3(0.,.27,0.))-.085,max(r-(.05+.09*smoothstep(.2,-.3,u.y)),abs(u.y+.03)-.27)*.8),min(mqTor(vec3(u.x,u.z,u.y-.17),.07,.02),max(r-.17,abs(u.y+.33)-.04))); }   /* a chess pawn */
        if(sc==6){ vec3 u=q; u.xz=mqR(t*.3)*u.xz; vec3 w=u; w.xy=mqR(1.05)*w.xy; return min(mqTor(u-vec3(.1,0.,0.),.2,.045),min(mqTor(vec3(u.x+.1,u.z,u.y),.2,.045),mqTor(vec3(w.y,w.z,w.x),.2,.045))); }   /* linked rings for the knot */
        if(sc==7){ vec3 u=q; d=length(u)-.075; for(int k=0;k<3;k++){ vec3 w=u; w.xy=mqR(float(k)*1.0472)*w.xy; w.yz=mqR(1.2)*w.yz; float a=t*1.6+float(k)*2.1; d=min(d,min(mqTor(w,.3,.008),length(w-vec3(cos(a),sin(a),0.)*.3)-.03)); } return d; }   /* an atom */
        if(sc==8){ vec3 u=q; u.xz=mqR(t*.4)*u.xz; u.xy=mqR(.6)*u.xy; return mqBox(u,vec3(.19),.015); }   /* a cube */
        if(sc==9){ vec3 u=q; u.yz=mqR(.45)*u.yz; u.xy=mqR(.25)*u.xy; return min(length(u)-.19,max(abs(length(u.xz)-.34)-.07,abs(u.y)-.006)); }   /* a ringed planet */
        vec3 u=q; u.xz=mqR(t*.3)*u.xz; u.y+=.2; return max((max(abs(u.x),abs(u.z))*.42+u.y*.26-.1092)/.494,-u.y); }   /* a pyramid */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), lv=toL(V); vec2 hs=vec2(.62,1.), st=p.xy; bool glassCard=uMgT.w>.5; float bd=glassCard?.012:mhBorder, fwp=length(fwidth(p.xy))+1e-4;
        mqLd[0]=toL(uSunL); mqLp[0]=clamp(dot(uSunC,vec3(.3)),.12,1.2); mqLd[1]=toL(normalize(vec3(.1,1.,.15))); mqLp[1]=clamp(dot(uAmbS,vec3(.6)),.1,.5); mqLd[2]=toL(normalize(vec3(.42,.46,.782))); mqLp[2]=.38; mqLd[3]=toL(normalize(vec3(-.52,.31,-.795))); mqLp[3]=.3;
        if(uHalf.z<.1&&abs(ln.z)<.5){ fcDone(vec3(0.),fcPbr(vW,n,V,glassCard?vec3(.02,.03,.03):vec3(.75,.72,.68),glassCard?.1:.4,glassCard?0.:1.,1.)); return vec4(0.,0.,0.,1.); }   /* the card's edge */
        bool front=ln.z>0.; if(!front){ for(int i=0;i<4;i++) mqLd[i].xz=-mqLd[i].xz; lv.xz=-lv.xz; st.x=-st.x; }   /* the back: seen in its own mirrored frame */
        vec3 Vt=vec3(-lv.xy,max(-lv.z,.18)), Nz=vec3(0.,0.,1.); vec2 e2=hs-abs(st); float sd=min(e2.x,e2.y)-bd*2.*hs.x, inner=smoothstep(-fwp,fwp,sd); vec3 glow=vec3(0.);
        vec3 plate=vec3(.012,.012,.014); float prough=.12;
        if(!front||inner<1.){   /* the foil border (and the whole back): a smooth grating whose direction turns slowly across the card, glitter flakes, a raised line round the window */
          vec2 q=st/hs.y; float f=dot(q,vec2(.7071)), ga=f*5.+noise(vec3(q*3.,1.7))*2.4-1.2; vec3 col=mqGrate(Vt,vec2(cos(ga),sin(ga)),f*.6,Nz)*.45;
          vec2 cell=floor(q*170.); float hx=h31(vec3(cell,3.)), hy=h31(vec3(cell,5.));
          if(hx<.04){ vec3 fn=normalize(vec3((vec2(h31(vec3(cell,7.)),h31(vec3(cell,9.)))-.5)*1.3,1.)); float gl=0.; for(int i=0;i<4;i++) gl+=pow(max(dot(fn,normalize(mqLd[i]+Vt)),0.),140.)*mqLp[i]; col+=mqSpec(420.+280.*hy)*gl*smoothstep(.4,.1,length(fract(q*170.)-.5))*2.; }
          float line=1.-smoothstep(.002,.004+fwp,abs(-sd-.009)), la=atan(st.y,st.x); col+=mqGrate(Vt,vec2(cos(la),sin(la)),0.,Nz)*line*1.6;
          glow+=col*mhFoil*(glassCard?0.:1.)*(1.-inner); plate=mix(glassCard?vec3(.02,.03,.03):vec3(.55,.53,.5),plate,inner); prough=mix(glassCard?.1:.3,prough,inner); }
        float wearL=0., grease=0.;
        if(front&&inner>0.){
          /* the replay: fringes half way between the plate's normal and a reference beam from the front and above, in gelatin (n 1.52): each light is mirrored
             toward the eye brightest near the mirror direction, at lambda0 cos(theta) inside; the gelatin swelled unevenly (toward gold and red, more at the edges) */
          vec3 Bp=vec3(0.,1.,0.), Rp=normalize(Nz+Bp), nf=normalize(Nz+Rp); float n2=2.3104, cR=dot(Rp,nf), cosRec=sqrt(1.-(1.-cR*cR)/n2), lob=0., lb=0.; vec2 ldir=vec2(0.);
          for(int i=0;i<4;i++){ vec3 L=mqLd[i]; float lo=mqLp[i]*(.15+.85*exp((dot(normalize(L+Vt),nf)-1.)/.3))*step(0.,L.z), c=clamp(dot(L,nf),0.,1.); lb+=mhNm*sqrt(1.-(1.-c*c)/n2)/cosRec*lo; lob+=lo; ldir+=L.xy*lo; }
          float lamB=lob>1e-4?lb/lob:mhNm, swell=noise(vec3(p.xy*1.4+uMgT.y*.37,1.3))*.65+noise(vec3(p.xy*2.94+7.3,2.))*.35, rimS=smoothstep(.35,1.15,length(st));
          lamB*=1.+mhSwell*(.03+.12*swell+.1*rimS); float knee=600., top=690.-1.2*mhBand; if(lamB>knee) lamB=knee+(max(top,knee+10.)-knee)*tanh((lamB-knee)/max(top-knee,10.));
          float graze=mhGraze*(1.-smoothstep(.3,.95,Vt.z)), hue=.3*graze; lamB-=graze*60.;   /* grazing views slide the colour, spread the layers and soften the rings */
          vec3 rdir=normalize(vec3(lv.xy*mhDepth*(1.+1.5*graze*graze),-max(-lv.z,.18)*1.54)); vec2 sh=normalize(ldir+1e-5);
          float D0=.3*mhDepth, lumSum=0., nrm=0., dmin=9., presence=0.; vec3 art=vec3(0.);
          for(int bnd=0;bnd<3;bnd++){ float tb=(float(bnd)-1.)*.6; vec3 ro=vec3(st,D0), rd=normalize(rdir+vec3(sh*tb*mhDisp*.2,0.)); float tt=0.; bool hit=false;
            for(int i=0;i<26;i++){ float d=mqScene(ro+rd*tt); if(bnd==1) dmin=min(dmin,d); if(d<.003){ hit=true; break; } tt+=d; if(tt>1.1) break; }
            float lw=lamB+tb*2.*mhBand; vec3 c=(mqSpec(clamp(lw-.4*mhBand,380.,760.))+mqSpec(clamp(lw,380.,760.))*2.+mqSpec(clamp(lw+.4*mhBand,380.,760.)))*.25; float g=exp(-4.*tb*tb), lum=0.;   /* each band is itself a spread of wavelengths: a wide Bandwidth replays paler */
            if(hit){ vec3 x=ro+rd*tt; const vec2 k=vec2(1.,-1.); float e=.004; vec3 nA=normalize(k.xyy*mqScene(x+k.xyy*e)+k.yyx*mqScene(x+k.yyx*e)+k.yxy*mqScene(x+k.yxy*e)+k.xxx*mqScene(x+k.xxx*e));
              for(int i=0;i<4;i++){ vec3 L=mqLd[i]; if(L.z<=0.) continue; lum+=mqLp[i]*(.14+max(dot(nA,L),0.)*.8+pow(max(dot(nA,normalize(L+Vt)),0.),26.)*1.4); } if(bnd==1) presence=1.; }
            art+=c*(g*lum); nrm+=g*dot(c,vec3(.2126,.7152,.0722)); }
          vec3 replay=art/max(nrm,1e-3);
          if(mhGhost>.001){ vec3 hc=mqSpec(lamB); hc/=max(dot(hc,vec3(.2126,.7152,.0722)),1e-3); replay+=hc*exp(-max(dmin,0.)*22.)*(1.-presence)*lob*(.9*mhGhost);   /* ghostly: a halo of scattered light round the bright parts, shadows lifted, a fine speckle */
            replay=mix(replay,sqrt(replay*max(dot(replay,vec3(.333)),0.)),.25*mhGhost); replay*=1.+(h31(vec3(floor(gl_FragCoord.xy),3.))-.5)*.08*mhGhost; }
          art=replay*(lob*.5*uMgK.z);
          /* the bowl of dashed rings round the scene: deepest at the centre, rising to the glass at the rim; each ring turns its own way and has its own track */
          vec3 bg=vec3(0.); float glw=smoothstep(.03,.5,dot(art,vec3(.2126,.7152,.0722))), behind=1.-presence*mix(1.,mix(.45,1.,glw),mhGhost);
          if(mhRings>.001&&behind>.002){ vec2 c=st/(2.*hs.y), off=-(-lv.xy/max(-lv.z,.18))*(1.+1.5*graze*graze)*.5; float Db=.36*mhDepth*mhBowl, a=(Db-.015)/.56, A=a*dot(off,off), B=1.+2.*a*dot(c,off), C=a*dot(c,c)-Db, disc=B*B-4.*A*C;
            if(disc>=0.){ float d=max(A>1e-5?(-B+sqrt(disc))/(2.*A):-C/B,0.); vec2 pp=c+off*d, pr=pp*2.; float rr=length(pr), rc=rr*mhRingN, px=max(fwidth(rc),1e-4)+.3*graze, ri=floor(rc), rf=fract(rc), od=mod(ri,2.), ang=atan(pr.y,pr.x), th=ang+t*.05*(od*2.-1.)+ri*.37;
              float dn=floor((ri+1.)*11.), df=fract(th/6.2831853*dn), dpx=max(fwidth(th/6.2831853*dn),1e-4)+.3*graze; if(dpx>.5) dpx=.5;
              float band=1.-smoothstep(.225-px,.225+px,abs(rf-.5)), dash=1.-smoothstep(mhDash*.5-dpx,mhDash*.5+dpx,abs(df-.5)), th2=h31(vec3(ri*1.37+3.1,uMgT.y,1.)), trk=mhTrack*(th2<.35?0.:th2<.75?.6:2.);
              float on=mix(band*mix(trk,1.,dash),.45*mix(trk,1.,mhDash),smoothstep(.25,.6,px))*smoothstep(.12,.3,rr);
              if(on>.002){ vec3 nB=normalize(vec3(-2.*a*pp*2.,1.)); float gan=ang+od*1.5707963; bg=mqGrate(Vt,vec2(cos(gan),sin(gan)),ri*.03+hue,nB)*(on*.6)*(mhRings*behind); } } }
          vec2 s01=st/(2.*hs.y); vec3 haze=mix(vec3(.12,.06,.5),vec3(.04,.22,.42),clamp(Vt.y*2.+.5,0.,1.))*(behind*mhHaze*(.5+length(s01)));   /* the emulsion's own violet-blue glow */
          float inZone=1.-smoothstep(mhZone*.75,mhZone,degrees(acos(clamp(-lv.z,0.,1.)))); vec3 colr=(art+bg+haze)*inZone; float peak=max(max(colr.r,colr.g),colr.b);
          colr*=(1.+.5*.6)/(1.+peak*.6)*(1.-.28*smoothstep(.28,.85,length(s01)*1.42));   /* soft clip, vignette */
          /* the glass over it: fine scratches and dust that catch the light at grazing angles (Wear), greasy fingerprints that blur the reflection */
          float gz=pow(1.-Vt.z,2.); vec2 sq=st*mqR(.6)*vec2(260.,9.); float scr=smoothstep(.93,1.,noise(vec3(sq,2.)))+smoothstep(.95,1.,noise(vec3(st*mqR(-1.1)*vec2(9.,300.),5.)));
          float dust=step(.985,h31(vec3(floor(st*220.),11.))); for(int i=0;i<4;i++) wearL+=mqLp[i]*pow(max(dot(normalize(mqLd[i]+Vt),Nz),0.),40.); wearL=(wearL+dot(uAmbS,vec3(.5))+.1)*(scr*.5+dust*.7)*(.4+gz)*mhWear*.6;   /* scratches and dust also catch the sky */
          grease=clamp(clamp((fbm(vec3(st*3.1,4.),3)-.45)*3.2,0.,1.)*smoothstep(.2,.9,noise(vec3(st*1.3,9.)))*mhPrints*.8,0.,1.);
          glow+=(colr*(1.-.35*grease)+vec3(wearL))*mhBright*2.5*inner; prough=mix(prough,.45,grease*inner); }
        /* the plate itself: dark glass lit by the engine; Reflection lift brightens what it mirrors */
        vec3 lit=fcPbr(vW,n,V,plate,prough,front&&inner>.5||glassCard?0.:.9,1.); float nv=max(dot(n,-V),0.);
        lit+=fcEnv(reflect(V,n),prough*8.)*(.04+.96*pow(1.-nv,5.))*mhLift*.12*(front?inner:0.)+fcEnv(n,6.)*grease*.22*(front?inner:0.);   /* a fingerprint's grease scatters the sky back as a dull bloom on the glass */
        fcDone(glow,lit); return vec4(0.,0.,0.,1.); }` }, [['mhShape', { v: 'card', options: ['card', 'glass'], label: 'Mirage: Card' }], ['mhScene', { v: 'gears', options: GE_MG_SCENES, label: 'Mirage: Scene' }], ['mhSeed', [1, 1, 999, 1, 'Mirage: Seed']], ['mhBorder', [.06, .01, .2, .005, 'Mirage: Border']], ['mhFoil', [1.75, 0, 2, .01, 'Mirage: Foil']],
  ['mhNm', [575, 500, 640, 1, 'Mirage: Colour (nm)']], ['mhBand', [35, 0, 200, 1, 'Mirage: Bandwidth (nm)']], ['mhSwell', [1, 0, 2, .01, 'Mirage: Swelling']], ['mhZone', [80, 10, 80, 1, 'Mirage: Viewing zone (\u00b0)']], ['mhDisp', [2, 0, 3, .01, 'Mirage: Dispersion']],
  ['mhLook', { v: 'spectrum', options: Object.keys(GE_MG_LOOK), label: 'Mirage: Look' }], ['mhDepth', [1, .4, 1.6, .01, 'Mirage: Depth']], ['mhBright', [.4, .1, 1.5, .01, 'Mirage: Brightness']], ['mhGhost', [.25, 0, .3, .01, 'Mirage: Ghost']], ['mhGraze', [.8, 0, 2, .01, 'Mirage: Grazing distortion']],
  ['mhRings', [.45, 0, 2, .01, 'Mirage: Rings']], ['mhBowl', [1, .3, 2, .01, 'Mirage: Bowl depth']], ['mhRingN', [9, 4, 20, 1, 'Mirage: Ring count']], ['mhDash', [.6, .2, 1, .01, 'Mirage: Dashes']], ['mhTrack', [0, 0, 1, .01, 'Mirage: Ring track']], ['mhHaze', [.03, 0, 1, .01, 'Mirage: Haze']],
  ['mhWear', [.85, 0, 1.5, .01, 'Mirage: Wear']], ['mhPrints', [1, 0, 2, .01, 'Mirage: Fingerprints']], ['mhLift', [4, 0, 10, .1, 'Mirage: Reflection lift']], ['mhSway', [1, 0, 2, .01, 'Mirage: Sway']]], { st: { t: 0, off: 0 },
  frame(X) {
    const st = this.st, L = GE_MG_LOOK[X.opt('mhLook')] || GE_MG_LOOK.spectrum, E = GE_ORBFX.find(e => e.name === 'Mirage card (holographic foil)');
    st.t += X.dt;
    const sw = X.v('mhSway'), G = X.G, off = sw > 0 ? (sw - 1) * .7 / .3 * Math.sin(X.t * .4) : 0;
    E.sway = sw > 0; /* Sway: 0 = the card turns with the Object spin setting; above 0 it sways as the system sways a card */
    G.orbA = (G.orbA || 0) - (st.off || 0) + off;
    st.off = off; /* the system's side to side swing is one size (Sway 1); the rest is added to the turn, which the system takes at .3 while it sways. The tilt stays the system's */
    return { uMgK: [L.rampMix, L.rampCycles, L.sat, L.purity], uMgT: [X.v('mhScene'), X.v('mhSeed'), st.t, X.v('mhShape')], uMgS: { v4: L.stops.flatMap(h => {
          const c = hex2lin(h);
          return [c[0], c[1], c[2], 1];
        }) } };
  } });
