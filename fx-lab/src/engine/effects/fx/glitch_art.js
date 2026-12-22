/* Predator Engine · the effect object · Glitch art (torus knot) (effects/fx/glitch_art.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Glitch Art (Genuary 2023 #3, example id g23_glitch): a shape cut into 32 horizontal lines, each colour channel's lines pushed sideways on
   their own, so it tears into red, green and blue.
   Controls: the example has no controls (a click changes its shape). The effect object's are: the shape (a list: the click), RGB split (a tick box), slice
   spread, brightness, and which light it is seen by (the sketch's studio light, or the world's).
   Engine systems: with "World" light the sun's shadow, the lamps and the sky light (geShadow, geSpot, uAmbS / uAmbG); fog and the emissive layer through the
   system's wrapper (geFog, geEm). */
const GE_GL_SHAPES = ['Torus knot 4,2', 'Torus knot 2,4', 'Sphere', 'Torus'], GE_GL_LIGHT = ['Studio (the example)', 'World (sun, lamps and sky)'];
geOrbFxB({ name: 'Glitch art (torus knot)', from: 'Glitch Art (Genuary 2023 #3)', blend: 'premul', glsl: `
      /* ported from Glitch Art (new_effects56, genuary-2023/3/object.js): the shape cut into 32 horizontal lines; for each colour channel on its own, runs of lines take
         the same slice number (new runs about 6 times a second) and each slice is pushed by its own random, mostly sideways vector (new every frame, spread .01-.1); the
         three channels are drawn apart and added, so they tear into red, green and blue. Studio shading as in the sketch: half-lit from the camera's upper right, a rim
         term and a thin rim highlight. Ray-marched, one march per channel. uGl: shape (0 knot 4,2  1 knot 2,4  2 sphere  3 torus), RGB split, spread, brightness   uGlLit: 1 = lit by the world's sun, lamps and sky instead of the sketch's studio light */
      uniform vec4 uGl; uniform float uGlLit;
      float glR, glA, glT, glP, glQ; int glS; float glFo, glFr, glSp;
      float glBase(vec3 q){ if(glS==2) return length(q)-.75; float r=length(q.xy), a=atan(q.y,q.x), bd=9.; vec2 w=vec2(r-glR,q.z);
        for(int k=0;k<4;k++){ if(float(k)>=glP) break; float b=glQ/glP*(a+6.2832*float(k)); bd=min(bd,length(w-glA*vec2(cos(b),sin(b)))); } return bd-glT; }
      vec3 glVec(float L,float ch){ float h1=h31(vec3(glFo,ch,1.)), h2=h31(vec3(glFo,ch,2.)), g=floor((L+h1*9.)/(1.+floor(h2*h2*12.)));   /* runs of lines share a slice */
        float sl=floor(h31(vec3(g,glFo,ch+3.))*32.); return normalize(vec3(h31(vec3(sl,glFr,4.))*2.-1.,(h31(vec3(sl,glFr,5.))*2.-1.)*.1,h31(vec3(sl,glFr,6.))*2.-1.)+1e-4)*glSp; }
      float glMap(vec3 p,float ch){ float L=clamp(floor((p.y*.85+1.)*16.),0.,31.); return glBase((p-glVec(L,ch))/.85)*.85*.8; }
      float glMarch(vec3 ro,vec3 rd,float t0,float t1,float ch,out vec3 nrm){ float t=t0; nrm=vec3(0.);
        for(int i=0;i<90;i++){ vec3 p=ro+rd*t; float d=glMap(p,ch); if(d<.001){ vec2 k=vec2(.0015,0.); nrm=normalize(vec3(glMap(p+k.xyy,ch),glMap(p+k.yxy,ch),glMap(p+k.yyx,ch))-d); return t; }
          float by=(p.y*.85+1.)*16., nb=rd.y>0.?floor(by)+1.:ceil(by)-1., tb=abs(rd.y)>1e-4?abs((nb-by)/(16.*.85*rd.y))+2e-4:9.; t+=min(d,tb); if(t>t1) break; }   /* never step across a line edge */
        return -1.; }
      vec3 glW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h;
        glS=int(clamp(uGl.x,0.,3.)+.5); glR=.5; glA=glS==3?0.:.25; glT=glS==3?.2:.15; glP=glS==1?2.:glS==3?1.:4.; glQ=glS==1?4.:glS==3?0.:2.;
        glFo=floor(T*6.); glFr=floor(T*60.); glSp=mix(.01,.1,h31(vec3(glFr,9.,9.)))*uGl.z;
        vec3 fw=V, rt=normalize(cross(fw,vec3(0.,1.,0.))+1e-5), up=cross(rt,fw), Lw=normalize(rt+up-fw);   /* the sketch's light, fixed to the camera */
        vec3 col=vec3(0.); bool any=false; int nc=uGl.y>.5?3:1;
        for(int c=0;c<3;c++){ if(c>=nc) break; vec3 nl; float th=glMarch(ro,rd,t0,t1,float(c),nl); if(th<0.) continue; any=true;
          vec3 nW=glW(nl); float rim=.2+.8*max(dot(nW,-V),0.); float sh=(.5+.5*max(dot(nW,Lw),0.))*rim; sh=.9*sh+.1*pow(rim,20.);
          vec3 cm=nc==1?vec3(1.):c==0?vec3(1.,0.,0.):c==1?vec3(0.,1.,0.):vec3(0.,0.,1.);
          if(uGlLit>.5){ int ci; col+=cm*.8*(uSunC*max(dot(nW,uSunL),0.)*geShadow(vW,nW,ci)+geSpot(vW,nW)+mix(uAmbG,uAmbS,nW.y*.5+.5)); }   /* the world's light on each torn channel */
          else col+=sh*cm; }
        if(!any) return vec4(0.);
        gEm=col*uGl.w/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` }, { glSpread: [1, 0, 4, .05, 'Glitch: slice spread'], glBright: [1, 0, 2, .05, 'Glitch: brightness'] }, { glKnot: { v: GE_GL_SHAPES[0], options: GE_GL_SHAPES, label: 'Glitch: shape' }, glRGB: { v: true, label: 'Glitch: RGB split (off = one pass)' }, glLight: { v: GE_GL_LIGHT[0], options: GE_GL_LIGHT, label: 'Glitch: lit by' } }, { uni: P => ({ uGl: [geOrbOptB(P, 'glKnot', GE_GL_SHAPES), P.glRGB === false ? 0 : 1, P.glSpread ?? 1, P.glBright ?? 1], uGlLit: geOrbOptB(P, 'glLight', GE_GL_LIGHT) }) });
