/* Predator Engine · the effect object · Volumetric light (core through a cage) (effects/fx/volumetric_light.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Volumetric Light (Codevember 2022 #1, example id c22_light): a torus or one of seven torus knots covered in drifting coloured cells, with
   light streaming out of it.
   Controls: the example has no controls of its own (it picks its shape itself). The effect object's are: the shape (a list of the example's eight), the matcap
   power, the glow in the air close to the surface, the brightness, and whether the engine's light shafts stream out of it.
   Engine systems: the engine's light shafts for an effect object (lighting/ge_lights.js, entry.shafts: the example's radial blur is that pass), the light manager
   (the light it throws on the world round it), fog and the emissive layer through the system's wrapper (geFog, geEm: the one bloom chain takes the cells). */
const GE_VL_SHAPES = ['Torus', 'Torus knot 3,1', 'Torus knot 3,2', 'Torus knot 2,1', 'Torus knot 2,3', 'Torus knot 1,2', 'Torus knot 1,3', 'Torus knot 1,4'];
geOrbFxB({ name: 'Volumetric light (core through a cage)', from: 'Volumetric Light (Codevember 2022 #1)', blend: 'premul',
  get shafts() {
    const P = GE_FXB.P;
    return !P || P.vlRays !== false;
  }, /* read by the lighting system each frame: the tick box turns the engine's shafts on and off */
  glsl: `
      /* ported from Volumetric Light (new_effects53, codevember-2022/1): a torus or one of its seven torus knots (radius 1, tube .4; torus tube .5), its surface the
         sketch's animated cells (Worley over the knot's own uv, 4 cells, red green and blue each drifting at their own speed, raised to the 4th power, times 2) darkened by
         a studio matcap raised to a power; the glow round it is the sketch's radial blur of the bare cell colours, gathered here along the ray through the air around it.
         uVl: shape (0 torus, 1-7 knots), matcap power, glow, brightness */
      uniform vec4 uVl;
      vec2 vlH(vec2 p){ return vec2(h31(vec3(p,1.)),h31(vec3(p,7.))); }
      float vlCell(vec2 p){ float d=1e9; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 tp=floor(p)+vec2(x,y), r=p-tp-vlH(mod(tp,4.)); d=min(d,dot(r,r)); } return sqrt(d); }   /* Cells(), tiling */
      vec3 vlCol(vec2 uv,float t){ vec3 c=.5+.5*vec3(vlCell((uv+.9*t)*4.),vlCell((uv+1.1*t)*4.),vlCell((uv+.8*t)*4.)); return 2.*pow(c,vec3(4.)); }
      vec3 vlW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      float vlP, vlQ, vlA, vlR; mat3 vlM;
      float vlMap(vec3 x,out vec2 uv){ const float sc=.62/1.9; vec3 q=vlM*x/sc; float r=length(q.xy), a=atan(q.y,q.x), bd=9.; vec2 w=vec2(r-1.,q.z); uv=vec2(0.);
        for(int k=0;k<3;k++){ if(float(k)>=vlP) break; float u=a+6.2832*float(k), b=vlQ/vlP*u; vec2 e=w-vlA*vec2(cos(b),sin(b)); float d=length(e);
          if(d<bd){ bd=d; uv=vec2(fract(u/(6.2832*vlP)),fract(atan(e.y,e.x)/6.2832)); } }   /* a (p,q) knot passes each angle round the axis p times */
        return (bd-vlR)*sc*.6; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h;
        int sh=int(clamp(uVl.x,0.,7.)+.5); vec2 pq=sh==0?vec2(1.,0.):sh==1?vec2(3.,1.):sh==2?vec2(3.,2.):sh==3?vec2(2.,1.):sh==4?vec2(2.,3.):sh==5?vec2(1.,2.):sh==6?vec2(1.,3.):vec2(1.,4.);
        vlP=pq.x; vlQ=pq.y; vlA=sh==0?0.:.5; vlR=sh==0?.5:.4;
        float ax=T*.1, ay=T*.066; vlM=mat3(1.,0.,0.,0.,cos(ax),sin(ax),0.,-sin(ax),cos(ax))*mat3(cos(ay),0.,-sin(ay),0.,1.,0.,sin(ay),0.,cos(ay));   /* the sketch's slow turn */
        float ct=T*.1; vec2 uv; float t=t0, d=1.; bool hit=false;
        for(int i=0;i<90;i++){ d=vlMap(ro+rd*t,uv); if(d<.001){ hit=true; break; } t+=d; if(t>t1) break; }
        vec3 col=vec3(0.);
        if(hit){ vec3 x=ro+rd*t; vec2 k=vec2(.001,0.), u2; float d0=vlMap(x,u2); vec3 nl=normalize(vec3(vlMap(x+k.xyy,u2),vlMap(x+k.yxy,u2),vlMap(x+k.yyx,u2))-d0), nW=vlW(nl);
          float lum=clamp(.3+.7*max(dot(nW,normalize(-V+vec3(0.,.55,0.)+cross(V,vec3(0.,1.,0.))*.35)),0.),0.,1.);   /* the studio matcap: lit from the viewer's upper left, dark at the rim */
          col=vlCol(uv,ct)*clamp(pow(lum,uVl.y),0.,1.); }
        if(uVl.z>.01){ float te=hit?t:t1, st=(te-t0)/20., j=h31(vec3(gl_FragCoord.xy,fract(T)))*st; vec3 hl=vec3(0.);
          for(int i=0;i<20;i++){ float s=t0+j+st*float(i); if(s>te) break; vec2 u3; vec3 sp=ro+rd*s; float dd=max(vlMap(sp,u3),0.); hl+=vlCol(u3,ct)*exp(-dd*14.)*st*smoothstep(1.,.55,length(sp)); }   /* light in the air near the surface: the radial blur's halo */
          col+=hl*uVl.z*1.6; }
        gEm=col*uVl.w; return vec4(0.,0.,0.,hit?1.:0.); }` }, { vlPow: [4, 2, 10, .1, 'Light: matcap power'], vlHalo: [1, 0, 3, .05, 'Light: glow in the air'], vlBright: [1, 0, 3, .05, 'Light: brightness'] }, { vlKnot: { v: GE_VL_SHAPES[0], options: GE_VL_SHAPES, label: 'Light: shape' }, vlRays: { v: true, label: 'Light: light shafts (the engine\'s, as the example\'s radial blur)' } }, { uni: P => ({ uVl: [geOrbOptB(P, 'vlKnot', GE_VL_SHAPES), P.vlPow ?? 4, P.vlHalo ?? 1, P.vlBright ?? 1] }),
  /* the cells are red, green and blue in equal parts: a white light, by the brightness */
  light(P, t, O, G) {
    const s = O.s || 1, pw = 30 * s * (P.vlBright ?? 1) * (P.orbGlow ?? 1) * (P.lampPower ?? 1) * (.3 + .7 * geOrbDarkB(G)), c = hex2lin(P.orbColA || '#ffffff');
    return [{ p: O.c, c: [c[0] * pw, c[1] * pw, c[2] * pw], r: s * 9 + 6, sprite: 0 }];
  } });
