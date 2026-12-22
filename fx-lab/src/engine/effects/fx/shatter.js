/* Predator Engine · the effect object · Shatter (effects/fx/shatter.js). v188: moved out of effects/orbfx_list.js into its own file, with the example's controls
   and its subjects. From FX Lab's "Shatter - High-Speed Burst" (new_effects47.js, id shatter; port of Jaume Sanchez Elias' "Shatter", MIT): an object caught a split
   second after it bursts. The surface is torn along warped 3D Voronoi cracks into pieces with real thickness; every piece sits at start + velocity*t, so the
   moment can be scrubbed (Explosion) or played slowly (Burst length). A side burst blows the pieces off one side while the rest holds (the example's energyAt());
   a radial one throws everything out from the middle. Chips of shell and, for the filled subjects, drops fly out with them (Spray).
   Subjects, with the example's numbers (colours, roughness, thickness, piece count, side or radial, core or filling, glow): shell, grapefruit, porcelain, egg,
   chocolate, obsidian, bronze, iridescent. Their surface patterns are short versions of the example's (citrus glands, speckle, ripple, verdigris, glowing
   obsidian edges, a thin-film coating).
   Drawn here as one ray-marched distance field inside the (padded) mesh. Differences left: pieces fly straight out and do not tumble; a filling is one lumpy
   ball left standing with drops, not separate chunks; obsidian's long splinters are ordinary pieces.
   Controls, named as the example's: Subject, Seed, Explosion, Spray, Burst length (s), Auto change, Change every (s). Kept from the first port: Side burst (x).
   Explosion is the moment shown when Auto change is Off or after it is moved, as in the example; with Auto change On each new burst (a new subject and seed,
   written back to the settings as the example does) plays from intact over Burst length. Not applicable: Shape (the effect object's "Object model"), Rotation
   ("Object spin"), Camera dist. (the world's camera).
   Engine systems: the shared lighting on every piece (geShadow for the sun's shadow, geSpot for lamps and the flashlight, the sky/ground ambient), the sky cube
   map for reflections, the emissive layer for the glowing subjects, the light manager (a lamp for obsidian's inner glow), fog. */
const GE_SHATTER = {
  shell: { th: .07, n: 70, side: 1, out: '#e9e8e4', inn: '#1b1b1e', ro: .55, ri: .45, pat: 0, spec: 1, core: ['#141416', .35], chips: 1 },
  grapefruit: { th: .09, n: 24, side: 0, out: '#f59410', inn: '#f6eadc', ro: .3, ri: .85, pat: 1, spec: 1, fill: ['#e03822', .08], drops: 1, drop: '#f0522a', chips: 0 },
  porcelain: { th: .05, n: 36, side: 1, out: '#1d3f8f', inn: '#eee8de', ro: .06, ri: .8, pat: 0, spec: 1.6, chips: 1 },
  egg: { th: .025, n: 44, side: 0, out: '#d29a6a', inn: '#f3efe6', ro: .65, ri: .7, pat: 2, spec: .8, fill: ['#f3a20c', .06], drops: 1, drop: '#f6b21e', chips: 1 },
  chocolate: { th: .12, n: 20, side: 0, out: '#3b1d0e', inn: '#5a2f16', ro: .12, ri: .7, pat: 3, spec: 1.3, fill: ['#c86a14', .05], drops: 1, drop: '#c86a14', chips: 1 },
  obsidian: { th: .045, n: 80, side: 1, out: '#050506', inn: '#3a0800', ro: .04, ri: 1, pat: 6, spec: .7, glow: ['#ff5a0e', 4], rim: ['#2fc8ff', .35], chips: .8 },
  bronze: { th: .07, n: 48, side: 1, out: '#7a5a34', inn: '#3f6e5c', ro: .32, ri: .8, pat: 5, spec: 1, metal: 1, chips: 1 },
  iridescent: { th: .05, n: 60, side: 1, out: '#000000', inn: '#1a1a1e', ro: .06, ri: .35, pat: 7, spec: 1, chips: 1 }
};
geOrbFxD({ name: 'Shatter (high-speed burst)', from: 'Shatter (Codevember 2026 #2, Jaume Sanchez)', blend: 'premul', pad: 1.45, ownLight: true, glsl: `
      uniform vec3 uShOut,uShIn,uShCore,uShDrop,uShGlow,uShRim; uniform vec4 uShP,uShQ,uShR; uniform float uShE,uShSeed;
      /* uShP: outer roughness, inner roughness, pattern, thickness   uShQ: cell scale, side burst (0/1), 0 hollow / 1 core / 2 filling, specular
         uShR: core roughness, drops, chips, metal */
      vec3 shB; float shE, shCy;
      /* cell noise from the 8 nearest cells (the shared vor() looks at 27; this is marched up to 90 times a pixel): distance to the nearest point, the gap to the second, the cell's own number */
      vec3 shVor(vec3 p){ vec3 b=floor(p-.5), f=p-b; float d1=8., d2=8., id=0.;
        for(int k=0;k<8;k++){ vec3 g=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1)), c=b+g, r=g+.15+.7*vec3(h31(c),h31(c+17.3),h31(c+41.9))-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h31(c+5.1); } else if(d<d2) d2=d; }
        return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
      float shEn(vec3 u){ return mix(1.,pow(clamp((dot(u,shB)+.1)/.8,0.,1.),1.6),uShQ.y*u_shSide); }   /* the example's energyAt(): how hard this direction is hit */
      float shMap(vec3 x,out int kind){ float r=length(x); vec3 u=x/max(r,1e-4); float sc=2.25*uShQ.x; vec3 q=u*sc+(vec3(noise(u*3.+11.),noise(u*3.+23.),noise(u*3.+37.))-.5)*.5+shCy*7.13; vec3 v=shVor(q);   /* warped cells */
        float edge=v.y*.5/sc, id=v.z, R=.55, th=uShP.w*.6, d=shE*(.03+.62*shEn(u)*(.6+.8*h31(vec3(id*91.,shCy,5.)))), gap=.004+.09*d;   /* how far this piece has flown; the tears open as it goes */
        float sh=max(abs(r-(R+d-th*.5))-th*.5,(gap-edge)*r*.9), core=9.;
        if(uShQ.z>.5) core=r-(R-th)*(uShQ.z>1.5?.86+.07*noise(x*7.+shCy):.92);   /* a core, or a lumpy filling */
        kind=sh<core?0:1; float ch=9.; bool drop=false;
        /* chips of shell and drops: two lattices of small bits that start in the shell and spread outward at two speeds, more of them where the burst is hard */
        if(u_shSpray>0.&&shE>.02) for(int k=0;k<2;k++){ bool dr=uShR.y>.5&&(k==1||uShR.z<.05); float amt=dr?uShR.y:uShR.z; if(amt<.05) continue;
          float s=1.+shE*(k==0?2.1:1.25), rr=r/s, bd=abs(rr-R+.02)-.1; if(bd>0.){ ch=min(ch,bd*s+.01); continue; } vec3 w=shVor(x/s*(dr?15.:11.)+shCy*3.1+float(k)*17.); if(w.z>.55*u_shSpray*amt*shEn(u)){ ch=min(ch,.02); continue; }
          float c=(w.x/(dr?15.:11.)-(dr?.008+.01*fract(w.z*57.):.011+.02*fract(w.z*57.)))*s; if(c<ch){ ch=c; drop=dr; } }
        if(ch<min(sh,core)) kind=drop?3:2; return min(min(sh,core),ch); }
      vec3 shW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+uPad*uPad; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h;
        shCy=uShSeed; shE=uShE; shB=normalize(vec3(.75,.35,.55)+(vec3(h31(vec3(shCy,1.,4.)),h31(vec3(shCy,2.,4.)),h31(vec3(shCy,3.,4.)))-.5)*.9);   /* the side it blows off: the example's SIDE_BASE, within its 40 degree cone */ int kind=0; bool hit=false;
        { float bo=min(1.42,max(.6+shE*.9,(shE>.02&&u_shSpray>0.)?.66*(1.+shE*2.1):0.)), ho=b*b-dot(ro,ro)+bo*bo; if(ho<0.) return vec4(0.); ho=sqrt(ho); t=max(t,-b-ho); t1=min(t1,-b+ho); }   /* the ray is marched only as far out as anything has flown (1.42 radii at most) */
        for(int i=0;i<90;i++){ float d=shMap(ro+rd*t,kind); if(d<.0014){ hit=true; break; } t+=clamp(d*.65,.003,.07); if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 x=ro+rd*t, nl=vec3(0.); int kk; for(int i=0;i<4;i++){ vec3 e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.); nl+=e*shMap(x+e*.0012,kk); }   /* the slope from four samples, in a loop so the field is compiled once */
        nl=normalize(nl); vec3 u=normalize(x), nw=shW(nl), vd=shW(rd);
        float fu=dot(nl,u), nv=max(dot(nw,-vd),0.), rg, spc=uShQ.w, metal=0.; vec3 alb, em=vec3(0.); int pat=int(uShP.z+.5);
        if(kind==1){ alb=uShCore; rg=uShR.x; if(uShQ.z>1.5) spc=1.2; }
        else if(kind==3){ alb=uShDrop; rg=.15; spc=1.2; }
        else if(fu>.55||kind==2){ alb=uShOut; rg=uShP.x; metal=uShR.w;   /* the outside, with the subject's pattern */
          if(pat==1) alb*=1.-.3*smoothstep(.55,.72,noise(u*70.)); else if(pat==2) alb=mix(alb,alb*.5,step(.7,noise(u*48.))*.8); else if(pat==3) alb*=.82+.18*sin(u.y*46.+noise(u*4.)*7.);
          else if(pat==5){ float pt=smoothstep(.45,.7,fbm(u*5.,3)); alb=mix(alb,uShIn,pt*.7); rg=mix(rg,.8,pt); metal*=1.-pt; }
          else if(pat==6) em=uShRim*pow(1.-nv,3.)*.5;
          else if(pat==7){ float thk=mix(260.,620.,fbm(u*2.5+shCy,3)); vec3 ph=4.*3.14159*1.38*thk*sqrt(1.-(1.-nv*nv)/1.9)/vec3(650.,550.,450.); alb=(.5+.5*cos(ph))*.9; metal=1.; rg=.08; } }
        else if(fu<-.55){ alb=uShIn; rg=uShP.y; em=uShGlow*(.25+.75*noise(x*14.)); }   /* the inside */
        else { alb=mix(uShIn,uShOut,.35); rg=mix(uShP.y,uShP.x,.5); em=uShGlow*(.6+.4*noise(x*20.))*1.6; }   /* the torn edge */
        int cc; vec3 wp=uC+shW(x)*uRad; float sh=geShadow(wp,nw,cc); vec3 Rr=reflect(vd,nw); float F=.04+.96*pow(1.-nv,5.); vec3 F0=mix(vec3(F),alb+(1.-alb)*pow(1.-nv,5.),metal);
        vec3 col=alb*(1.-metal)*(uSunC*max(dot(nw,uSunL),0.)*sh+geSpot(wp,nw)+mix(uAmbG,uAmbS,nw.y*.5+.5))+(skyC(Rr,rg*7.)+uSunC*pow(max(dot(Rr,uSunL),0.),mix(500.,20.,rg))*sh*(1.-rg*.7))*F0*spc;
        gEm=col/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)))+em; return vec4(0.,0.,0.,1.); }` }, { shSubject: { v: 'shell', options: Object.keys(GE_SHATTER), label: 'Shatter: Subject' }, shSeed: [1, 1, 9999, 1, 'Shatter: Seed'], shExplosion: [.5, 0, 1, .01, 'Shatter: Explosion'], shSpray: [.7, 0, 1, .01, 'Shatter: Spray'],
  shLen: [6, 1, 20, .5, 'Shatter: Burst length (s)'], shAuto: { v: 'On', options: ['On', 'Off'], label: 'Shatter: Auto change' }, shAutoT: [10, 5, 60, 1, 'Shatter: Change every (s)'],
  shSide: [1, 0, 1, .01, 'Shatter: Side burst (\u00d7; radial subjects have none)'] }, { frame(S, dt, V, P) {
    dt = Math.max(0, Math.min(dt, .1));
    const names = Object.keys(GE_SHATTER), key = V.shSubject + '|' + V.shSeed;
    if (S.expl === undefined) {
      S.expl = 0;
      S.playing = 1;
      S.autoT = 0;
      S.last = V.shExplosion;
      S.key = key;
    } /* shown first as the example's Restart: the burst replayed */
    if (key !== S.key) {
      S.key = key;
      S.expl = 0;
      S.playing = 1;
      S.autoT = 0;
    }
    if (Math.abs(V.shExplosion - S.last) > .004) {
      S.last = V.shExplosion;
      S.expl = V.shExplosion;
      S.playing = 0;
      S.autoT = 0;
    } /* scrubbed by hand */
    if (S.playing) {
      S.expl = Math.min(1, S.expl + dt / V.shLen);
      if (S.expl >= 1)
        S.playing = 0;
    }
    if (V.shAuto === 'On') {
      S.autoT += dt;
      if (S.autoT >= V.shAutoT) {
        S.autoT = 0;
        const o = names.filter(x => x !== V.shSubject); /* auto change: a new subject and seed, which bursts in slow motion */
        const Q = typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || P;
        Q.shSubject = o[Math.floor(geRnd() * o.length)];
        Q.shSeed = 1 + Math.floor(geRnd() * 9999); /* written to the settings themselves (P can be the per-frame view of them) */
        if (typeof refresh === 'function') {
          refresh(['shSubject', 'shSeed']);
          if (typeof save === 'function')
            save();
        }
      }
    }
    else if (!S.playing && S.expl !== V.shExplosion) {
      S.expl = V.shExplosion;
    }
    const s = GE_SHATTER[V.shSubject] || GE_SHATTER.shell;
    S.sub = s;
    if (s.glow) {
      const c = hex2lin(s.glow[0]), k = s.glow[1] * 3 * (.3 + .7 * geFxdDark()) * (.2 + .8 * S.expl);
      S.lights = [{ p: [0, 0, 0], c: [c[0] * k, c[1] * k, c[2] * k], r: 6 }];
    }
    else
      S.lights = [];
  },
  uni(S, V) {
    const s = S.sub || GE_SHATTER.shell, L = hex2lin, z = [0, 0, 0], g = s.glow ? L(s.glow[0]).map(x => x * s.glow[1]) : z, r = s.rim ? L(s.rim[0]).map(x => x * s.rim[1] * 3) : z, c = s.core || s.fill;
    return { uShOut: L(s.out), uShIn: L(s.inn), uShCore: c ? L(c[0]) : z, uShDrop: L(s.drop || s.out), uShGlow: g, uShRim: r, uShP: [s.ro, s.ri, s.pat, s.th], uShQ: [Math.sqrt(s.n / 70), s.side, s.core ? 1 : s.fill ? 2 : 0, s.spec], uShR: [c ? c[1] : .4, s.drops || 0, s.chips || 0, s.metal || 0],
      uShE: S.expl || 0, uShSeed: (V.shSeed % 997) + 1 };
  } });
