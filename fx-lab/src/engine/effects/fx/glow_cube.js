/* Predator Engine · the effect object · Glow cube (popping tiles) (effects/fx/glow_cube.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Glow Cube (new_effects34, example id glow_cube): a cube of dark glossy tiles; clusters of tiles pop outward and light up blue-white as a
   noise field drifts through the cube, and single tiles flash on their own.
   Controls: the example's Cube, Activity and Glow groups by its names and ranges (Tiles per edge, Tile fill, Tile depth, Cluster scale, Drift speed, Threshold,
   Random pops, Pop-out, the glow, hot and tile colours, Glow, Side glow, Gloss) and its Light pools.
   Two ways to draw it (a setting): "Raised tiles", new in v188, where each tile is a real box found along the view ray, so lit tiles stand out of the cube and show
   their glowing sides as in the example; and "Flat", the way it was (the light of a lit tile spills into the gaps). On the sphere and torus models it is always flat.
   Engine systems: the sun's shadow and the lamps (geShadow, geSpot), sky and ground light, the static sky cube for the tiles' reflections, fog and the emissive
   layer through the system's wrapper (geFog, geEm: the one bloom chain takes the lit tiles), and the light manager: the cube's glow lights the ground round it
   (the example's light pools). */
const GE_GC_DRAW = ['Raised tiles (each tile a box)', 'Flat (light spills into the gaps)'];
function geGcRaisedB(P) {
  return !!P && P.gcDraw !== GE_GC_DRAW[1] && [0, 2].includes(GE_ORB_SHAPES.indexOf(P.orbShape));
} /* raised tiles need the cube model (its own, or "cube") */
geOrbFxB({ name: 'Glow cube (popping tiles)', from: 'Glow Cube (new_effects34)', blend: 'opaque', shape: 'cube',
  get pad() {
    const P = GE_FXB.P;
    return geGcRaisedB(P) ? 1.02 + Math.min(1.2, (P.gcPop ?? .35) * 2 / Math.max(3, P.gcGrid ?? 8)) : 1;
  }, /* the mesh is drawn larger by the tallest pop-out, so raised tiles show past the cube's edge */
  glsl: `
      /* ported from Glow Cube (GC_ACT, GC_VS, GC_FS): N tiles a face; a tile's activity is two octaves of drifting noise (.72/.28) plus its own random offset, through a
         smoothstep at the threshold, and now and then a single tile flashes (Random pops, 1.7 slots a second, a sine envelope). Lit tiles glow from the glow colour to a hot
         core with bright rims, dark glossy tiles between them with a key light, reflections and lit bevels; a lit tile is pushed out by activity x Pop-out x its own
         random share, and its sides glow (Side glow).
         uGc[0]: threshold, drift speed, glow, cluster scale   uGc[1]: random pops, pop-out, side glow, gloss   uGc[2]: tiles per edge, tile fill, tile depth, 1 = raised tiles */
      uniform vec4 uGc[3]; uniform vec3 uGcGlow,uGcHot,uGcBase;
      float gcAct(vec3 c,float T,out float rnd){ rnd=h31(c*7.31+3.7); float sp=uGc[0].y; vec3 q=c*uGc[0].w+vec3(0.,T*sp,T*sp*.6); float nz=noise(q)*.72+noise(q*2.3-vec3(T*sp*1.3))*.28;
        float a=smoothstep(uGc[0].x,uGc[0].x+.1,nz+(rnd-.5)*.22), sl=floor(T*1.7+rnd*9.), pop=step(1.-uGc[1].x,h31(c*3.13+sl)), env=sin(fract(T*1.7+rnd*9.)*3.14159); return clamp(max(a,pop*env),0.,1.); }
      vec3 gcW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      /* the way it was: the pattern on the model's own surface */
      vec4 gcFlat(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), a3=abs(ln), q=p/.78; int ax=a3.x>a3.y&&a3.x>a3.z?0:a3.y>a3.z?1:2; vec3 fn=ax==0?vec3(sign(ln.x),0.,0.):ax==1?vec3(0.,sign(ln.y),0.):vec3(0.,0.,sign(ln.z));
        vec2 uv=ax==0?q.yz:ax==1?q.xz:q.xy; float N=uGc[2].x, cell=2./N; vec2 ij=clamp(floor((uv+1.)/cell),0.,N-1.), cu=-1.+cell*(ij+.5), fc=(uv-cu)/cell;
        vec3 c=ax==0?vec3(fn.x,cu):ax==1?vec3(cu.x,fn.y,cu.y):vec3(cu,fn.z); float rnd, act=gcAct(c,t,rnd), edge=max(abs(fc.x),abs(fc.y))*2./uGc[2].y, inT=step(edge,1.);
        vec3 gc=uGcGlow, hot=uGcHot, base=uGcBase;
        float core=1.-smoothstep(.2,.95,edge); vec3 em=(mix(gc,hot,core*act)*(.55+.45*core)*act*act+gc*smoothstep(.8,.98,edge)*act*.8)*inT;
        em+=gc*act*(1.-inT)*.6*(.4+.6*act)*uGc[1].z;   /* in the gap: the lit tile's sides, pushed out */
        float nv=max(dot(n,-V),0.), fr=.04+.96*pow(1.-nv,5.); vec3 R=reflect(V,n), L=uSunL, H=normalize(L-V);
        vec3 col=(skyC(R,1.)*fr*1.3+uSunC*pow(max(dot(n,H),0.),120.)*.3*uGc[1].w+vec3(.8,.9,1.)*smoothstep(.86,.98,edge)*fr*.35*inT)*(1.-act*.6);
        gLit=inT*(1.-act*.6); gEm=em*uGc[0].z*.6+col; return vec4(base*8.*(.5+.5*inT),1.); }
      /* raised tiles: the view ray is walked across each face's grid of tiles, and each tile it passes is tested as a box from the tile's depth below the face up to
         its pop-out above it (the example's instanced boxes); behind the tiles a dark inner cube closes the gaps */
      vec4 gcRaised(vec3 V,float T){ vec3 ro,rd; gLit=0.; if(!orbRay(V,ro,rd)) discard; ro/=.78; rd/=.78; rd+=step(abs(rd),vec3(1e-6))*1e-6;
        float N=uGc[2].x, cell=2./N, g=cell*uGc[2].y*.5, dz=uGc[2].z*cell, pmax=uGc[1].y*cell, bestT=1e9, bact=0., bedge=0., bz=0., btop=0.; vec3 bn=vec3(0.,1.,0.), inv=1./rd;
        for(int f=0;f<6;f++){ int ax=f/2, iu=ax==0?1:0, iv=ax==2?1:2; float s=(f&1)==0?1.:-1., o=ro[ax]*s, d=rd[ax]*s, t1=(1.-dz-o)/d, t2=(1.+pmax-o)/d, ta=max(min(t1,t2),0.), tb=max(t1,t2);
          vec2 o2=vec2(ro[iu],ro[iv]), d2=vec2(rd[iu],rd[iv]), q1=(-1.-o2)/d2, q2=(1.-o2)/d2, qa=min(q1,q2), qb=max(q1,q2); ta=max(ta,max(qa.x,qa.y)); tb=min(tb,min(qb.x,qb.y));
          if(tb<=ta||ta>=bestT) continue; float tc=ta+1e-4;
          for(int k=0;k<12;k++){ vec2 uv=o2+d2*tc, ij=clamp(floor((uv+1.)/cell),0.,N-1.), cu=-1.+cell*(ij+.5); vec3 c=vec3(0.); c[ax]=s; c[iu]=cu.x; c[iv]=cu.y;
            float rnd, a=gcAct(c,T,rnd), h0=1.-dz, h1=1.+a*uGc[1].y*cell*(.35+.65*rnd); vec3 b0=vec3(0.), b1=vec3(0.); b0[iu]=cu.x-g; b1[iu]=cu.x+g; b0[iv]=cu.y-g; b1[iv]=cu.y+g; b0[ax]=s>0.?h0:-h1; b1[ax]=s>0.?h1:-h0;
            vec3 tA=(b0-ro)*inv, tB=(b1-ro)*inv, tn3=min(tA,tB), tf3=max(tA,tB); float tn=max(tn3.x,max(tn3.y,tn3.z)), tf=min(tf3.x,min(tf3.y,tf3.z));
            if(tn<=tf&&tn>0.){ if(tn<bestT){ bestT=tn; int ha=tn3.x>=tn3.y&&tn3.x>=tn3.z?0:tn3.y>=tn3.z?1:2; bn=vec3(0.); bn[ha]=-sign(rd[ha]); vec3 ph=ro+rd*tn; vec2 fc=(vec2(ph[iu],ph[iv])-cu)/(2.*g);
                btop=ha==ax?1.:0.; bedge=max(abs(fc.x),abs(fc.y))*2.; bz=clamp((ph[ax]*s-h0)/(h1-h0),0.,1.); bact=a; } break; }
            vec2 nb=-1.+cell*(ij+step(vec2(0.),d2)), tq=(nb-o2)/d2; tc=min(tq.x,tq.y)+1e-4; if(tc>=tb||tc>=bestT) break; } }
        float hin=1.-min(dz,.6)*.5; vec3 iA=(vec3(-hin)-ro)*inv, iB=(vec3(hin)-ro)*inv, in3=min(iA,iB), if3=max(iA,iB); float tin=max(in3.x,max(in3.y,in3.z)), tif=min(if3.x,min(if3.y,if3.z));
        vec3 gc=uGcGlow, hot=uGcHot; float dayb=1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722));
        if(tin<=tif&&tin>0.&&tin<bestT){ vec3 ph=ro+rd*tin, a3=abs(ph); int ax=a3.x>a3.y&&a3.x>a3.z?0:a3.y>a3.z?1:2, iu=ax==0?1:0, iv=ax==2?1:2; vec2 uv=vec2(ph[iu],ph[iv]), ij=clamp(floor((uv+1.)/cell),0.,N-1.), cu=-1.+cell*(ij+.5);
          vec3 c=vec3(0.); c[ax]=sign(ph[ax]); c[iu]=cu.x; c[iv]=cu.y; float rnd, a=gcAct(c,T,rnd);   /* the gap between tiles: dark, with the glow of the tile sides next to it */
          gEm=gc*a*(.4+.6*a)*.6*uGc[1].z*uGc[0].z*.6+uGcBase*uAmbS/dayb; return vec4(uGcBase,1.); }
        if(bestT>9e8) discard;
        vec3 nW=gcW(bn); float a=bact, nv=max(dot(nW,-V),0.), fr=.04+.96*pow(1.-nv,5.); vec3 R=reflect(V,nW), H=normalize(uSunL-V); int ci; float sh=geShadow(vW,nW,ci), rimE=smoothstep(.86,.98,bedge)*btop;
        vec3 lit=uGcBase*8.*(uSunC*max(dot(nW,uSunL),0.)*sh+geSpot(vW,nW)+mix(uAmbG,uAmbS,nW.y*.5+.5));
        vec3 col=lit+skyC(R,1.)*fr*1.3+uSunC*pow(max(dot(nW,H),0.),120.)*.3*uGc[1].w*sh+vec3(.8,.9,1.)*rimE*fr*.35, em;
        if(btop>.5){ float core=1.-smoothstep(.2,.95,bedge); em=mix(gc,hot,core*a)*(.55+.45*core)*a*a+gc*smoothstep(.8,.98,bedge)*a*.8; }
        else em=gc*a*uGc[1].z*(.5+.5*bz)*.6;   /* the sides of a lit tile */
        gEm=em*uGc[0].z*.6+col*(1.-a*.6)/dayb; return vec4(uGcBase,1.); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ if(uGc[2].w>.5) return gcRaised(V,t); return gcFlat(p,n,V,t); }` }, { gcGrid: [8, 3, 12, 1, 'Glow cube: tiles per edge'], gcGap: [.9, .6, 1, .005, 'Glow cube: tile fill'], gcDepth: [.9, .2, 2, .01, 'Glow cube: tile depth'],
  gcFreq: [1.1, .2, 4, .01, 'Glow cube: cluster scale'], gcSpd: [.25, 0, 2, .01, 'Glow cube: drift speed'], gcThr: [.56, .3, .8, .005, 'Glow cube: threshold'], gcFlick: [.06, 0, .4, .005, 'Glow cube: random pops'], gcPop: [.35, 0, 1.5, .01, 'Glow cube: pop-out'],
  gcGlow: [5, 0, 15, .1, 'Glow cube: glow'], gcSide: [1, 0, 3, .05, 'Glow cube: side glow'], gcSpec: [1, 0, 3, .05, 'Glow cube: gloss'], gcPool: [1, 0, 4, .05, 'Glow cube: light pools (its light on the ground)'] }, { gcDraw: { v: GE_GC_DRAW[0], options: GE_GC_DRAW, label: 'Glow cube: tiles drawn as' },
  gcGlowCol: { type: 'color', v: '#3a8cff', label: 'Glow cube: glow colour' }, gcHotCol: { type: 'color', v: '#eaf4ff', label: 'Glow cube: hot colour' }, gcBase: { type: 'color', v: '#0c0e13', label: 'Glow cube: tile colour' } }, { uni: P => ({ uGc: { v4: [P.gcThr ?? .56, P.gcSpd ?? .25, P.gcGlow ?? 5, P.gcFreq ?? 1.1, P.gcFlick ?? .06, P.gcPop ?? .35, P.gcSide ?? 1, P.gcSpec ?? 1, Math.round(P.gcGrid ?? 8), P.gcGap ?? .9, P.gcDepth ?? .9, geGcRaisedB(P) ? 1 : 0] },
    uGcGlow: hex2lin(P.gcGlowCol || '#3a8cff'), uGcHot: hex2lin(P.gcHotCol || '#eaf4ff'), uGcBase: hex2lin(P.gcBase || '#0c0e13') }),
  /* the example's light pools: the lit tiles' glow on the ground, as one light in the glow colour; stronger the more of the surface is lit (a lower threshold) */
  light(P, t, O, G) {
    const k = P.gcPool ?? 1;
    if (!(k > 0))
      return null;
    const s = O.s || 1, c = hex2lin(P.gcGlowCol || '#3a8cff'), part = Math.max(.08, Math.min(1, (.8 - (P.gcThr ?? .56)) / .5)), pw = 60 * s * ((P.gcGlow ?? 5) / 5) * part * k * (P.orbGlow ?? 1) * (P.lampPower ?? 1) * (.3 + .7 * geOrbDarkB(G));
    return [{ p: O.c, c: [c[0] * pw, c[1] * pw, c[2] * pw], r: s * 9 + 6, sprite: 0 }];
  } });
