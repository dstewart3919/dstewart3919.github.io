/* Predator Engine · the effect object · Tension (clinging water) (effects/fx/tension.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Tension (Codevember #14, example id cv_tension): water clinging to a floating body in zero gravity: a coat that pools into lobes, beads and
   free blobs joined to it by surface tension, ripple trains running out from every tap and ringing as they settle; the body shows through, refracted.
   Controls: the example's own, by its names, ranges and defaults (Finish, Water thickness, Beads, Bead size, Free blobs, Smoothness, Pooling, Drift, IOR, Steps,
   Spin, Grip, Tap strength, Random taps), and the one this effect had before (how fast the ringing settles).
   Engine systems: the body inside is lit by the engine (sun through the shadow map, lamps, spot light, light probes; effects/fx/_glsl_fxc.js), the water mirrors and
   refracts the sky cube; fog and the emissive layer through the system's wrapper; the slosh that moves the coat and the beads follows the global wind's gusts
   (core/pe_wind.js) on top of the example's own wander (Drift); every tap is a sound in the world through the sound system (sound/pe_sound.js); the finishes are
   material manager materials ('fx.tension.<finish>'). */
const GE_TN_FIN = { 'Red ceramic': ['#b8321f', '#b8321f', .25, 0, 0], 'Striped plastic': ['#f2efe8', '#1d4f8f', .35, 0, 1], Brass: ['#d9a84e', '#d9a84e', .22, 1, 0], Chrome: ['#e8e8e8', '#e8e8e8', .08, 1, 0], Spots: ['#2f7d6b', '#f3ede1', .3, 0, 2],
  Latitude: ['#f2efe8', '#2b2b2b', .35, 0, 3], 'Beach ball': ['#f2efe8', '#e0402f', .3, 0, 6], 'Candy swirl': ['#f6f1e6', '#d1283a', .25, 0, 7], Giraffe: ['#f1e2c2', '#b0612a', .5, 0, 8], Camo: ['#6f8150', '#36442a', .55, 0, 9],
  Coral: ['#f2efe8', '#e06a4c', .35, 0, 10], Wood: ['#d8a266', '#6b3a1c', .45, 0, 12], Agate: ['#f4e9db', '#b8301a', .15, 0, 13], Damascus: ['#c3c6cc', '#4f535a', .25, 1, 14], Marble: ['#f1eee8', '#7d8490', .2, 0, 15] }; /* colour a, colour b, roughness, metal, print */
geOrbFxC({ name: 'Tension (clinging water)', from: 'Tension (Codevember #14): water film, IOR, finishes, beads, taps', blend: 'premul', glsl: `${GE_FXC_GLSL}
      /* ported from Tension (new_effects50: its water(), coat(), blobSDF(), pattern()). The water is the body's own distance less the coat's thickness (the film,
         pooled into lobes, plus each tap's ripple train: a sharp front with rings trailing behind it), joined smoothly to the beads and free blobs. The ray is
         marched to the water, bent by its IOR, and marched on to the body, which carries the finish's print (defined through space, so any cut is clean).
         Lengths are in the example's unit, the body's radius (here .5 of the object's). */
      uniform vec4 uTnR[8],uTnB[20],uTnA[2]; uniform vec4 uTnN,uTnS,uTnCa,uTnCb;   /* ripples: contact, front | beads and blobs: centre, radius | ripple heights | count, body turn, print, body | slosh | finish colours (a.w rough, b.w metal) */
      const float tnS=.5;
      vec3 tnTurn(vec3 q){ float c=cos(uTnN.y), s=sin(uTnN.y); q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z); float c2=cos(uTnN.y*.37), s2=sin(uTnN.y*.37); return vec3(q.x,c2*q.y-s2*q.z,s2*q.y+c2*q.z); }
      /* the body, in its own turned space (lengths in body radii): the object's model, or a rounded cube when the model is the effect's own */
      float tnBodyQ(vec3 q){ int k=int(uTnN.w+.5);
        if(k==1) return length(q)-.9;
        if(k==3){ return length(vec2(length(q.xz)-.72,q.y))-.3; }
        vec3 b=abs(q)-vec3(k==2?.68:.56); return length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-(k==2?.04:.2); }
      float tnPool(vec3 q){ vec3 p=q*2.1; return .55*(sin(p.x+1.3*sin(p.y*.7))*sin(p.y*1.1+.6)+sin(p.z*1.3+2.)*sin(p.x*.9-1.1)+.8*sin(p.y*.8+p.z*.6+.5)); }
      float tnCoat(vec3 q){ float h=tnFilm*clamp(1.+tnPooling*tnPool(q-uTnS.xyz*4.),.15,2.2);
        for(int i=0;i<8;i++){ float am=uTnA[i>>2][i&3]; if(am==0.) continue; vec4 a=uTnR[i]; float dist=length(q-a.xyz), x=dist-1.1*a.w, sg=x<0.?.5:.08; h+=am*exp(-x*x/(2.*sg*sg))*cos(17.*x)/(1.+.6*dist); }
        float fl=.25*tnFilm, so=.25*tnFilm; return h>fl+so?h:fl+so*exp((h-fl-so)/so); }   /* troughs thin the coat but never bare the body */
      float tnSmin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
      float tnWater(vec3 p){ vec3 pb=p/tnS, q=tnTurn(pb); float d=tnBodyQ(q)-tnCoat(q); int n=int(uTnN.x+.5); for(int i=0;i<20;i++){ if(i>=n) break; d=tnSmin(d,length(pb-uTnB[i].xyz)-uTnB[i].w,tnSmooth); } return d*tnS; }
      float tnBody(vec3 p){ return tnBodyQ(tnTurn(p/tnS))*tnS; }
      float tnSq(float x,float w){ return clamp((.25-abs(fract(x-.25)-.5))/max(w,1e-4)+.5,0.,1.); }
      float tnNz(vec3 p){ return (noise(p)-.5)*2.6; }
      vec3 tnH3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      /* the finish's print at q (body radii), filtered over fw */
      float tnPrint(vec3 q,float fw,int pat){ vec3 s=q*4.; float w=fw*4.+.012, rs=length(q)*4.;
        if(pat==1) return tnSq(s.y*.5,w*.5);
        if(pat==2){ vec3 c=floor(s); float d=1e9; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 cell=c+vec3(x,y,z), o=cell+.5+.5*(tnH3(cell)-.5); d=min(d,length(s-o)); } return smoothstep(.3+w,.3-w,d); }
        if(pat==3) return tnSq(atan(length(q.xz),q.y)/3.14159265*6.,w*.5);
        if(pat==6){ float u=(atan(q.z,q.x)/6.2831853+.5)*6.; return tnSq(u*.5,fw/max(length(q.xz),1e-3)*6./6.2831853*.5+.01); }
        if(pat==7){ float a=q.y*4.*.55, v=dot(q.xz,vec2(cos(a),sin(a)))*4.*.45; return tnSq(v,w*.45); }
        if(pat==8){ vec3 c=s*.8+.22*vec3(tnNz(s*.9),tnNz(s*.9+11.),tnNz(s*.9+23.)), i=floor(c), id=i; float f1=1e9, f2=1e9;
          for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 cell=i+vec3(x,y,z); float d=length(c-cell-tnH3(cell)); if(d<f1){ f2=f1; f1=d; id=cell; } else f2=min(f2,d); }
          float line=.05+.035*(.5+.5*tnNz(s*1.7)), inside=smoothstep(line-w,line+w,f2-f1), tone=.78+.22*tnH3(id).x+.06*tnNz(s*3.5); return inside*clamp(tone+.12*smoothstep(.45,0.,f1),0.,1.); }
        if(pat==9){ vec3 p=s*.42+.35*vec3(tnNz(s*.7+3.),tnNz(s*.7+9.),0.); float a=tnNz(p)+.45*tnNz(p*2.3+5.), b=tnNz(p*1.3+17.)+.45*tnNz(p*2.9+21.); return clamp(.5*smoothstep(-.05-w,-.05+w,a)+.5*smoothstep(.1-w,.1+w,b)+.05*tnNz(s*6.),0.,1.); }
        if(pat==10){ vec3 g=s*2.4+.5*vec3(tnNz(s*.6),tnNz(s*.6+7.),tnNz(s*.6+13.)); float d=abs(dot(sin(g),cos(g.yzx))/1.5), wd=.15+.07*tnNz(s*1.3), lines=smoothstep(wd+2.*w,wd-2.*w,d); vec3 g2=g*2.3+1.7;
          return max(lines,.45*smoothstep(.12+4.*w,.12-4.*w,abs(dot(sin(g2),cos(g2.yzx))/1.5))); }
        if(pat==12){ vec2 yz=q.yz+.04*vec2(tnNz(q*1.8),tnNz(q*1.8+4.)); float rr=length(yz)*4.*3.2+.5*tnNz(q*1.2+2.)+.12*tnNz(q*5.), t=fract(rr), late=smoothstep(.45,.9,t)*(1.-smoothstep(.9,.97,t));
          float fibre=tnNz(vec3(q.x*3.,q.y*110.,q.z*110.)), pores=smoothstep(.55,.85,tnNz(vec3(q.x*8.,q.y*160.,q.z*160.))); return clamp(late*.85+.12*(.5+.5*fibre)+.35*pores*(1.-late),0.,1.); }
        if(pat==13){ float d=rs*2.6+.2*tnNz(q*1.1)+.05*tnNz(q*5.), band=smoothstep(.3,.7,.5+.5*sin(d*6.2831853)), fine=.5+.5*sin(d*6.2831853*6.+1.5*tnNz(q*3.)); return clamp(band*(.75+.25*fine)+.15*fine*(1.-band),0.,1.); }
        if(pat==14){ float y=s.y*2.5+1.4*tnNz(s*.22)+.35*tnNz(s*.9)+.06*tnNz(s*4.); return smoothstep(.35,.65,.5+.5*sin(y*6.2831853))*.75+smoothstep(.4,.6,.5+.5*sin(y*6.2831853*3.+.5))*.25; }
        if(pat==15){ float nn=tnNz(s*.3)+.5*tnNz(s*.6+5.)+.25*tnNz(s*1.2+9.), v=abs(sin((s.x*.5+s.y*.3)*2.2+nn*2.)), vein=pow(1.-smoothstep(0.,.55,v),3.), v2=abs(sin((s.y*.8-s.z*.5)*3.5+nn*3.+1.5*tnNz(s*1.7)));
          return clamp(max(vein*.85,pow(1.-smoothstep(0.,.18,v2),2.)*.5)+.13*(.5+.5*tnNz(s*.5+2.))+.07*(.5+.5*tnNz(s*2.2)),0.,1.); }
        return 0.; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); float fw=length(fwidth(p))/tnS*1.5; if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h; bool hit=false; int ns=int(clamp(tnSteps,32.,256.));
        for(int i=0;i<256;i++){ if(i>=ns) break; float d=tnWater(ro+rd*t); if(d<.0015){ hit=true; break; } t+=d*.8; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 x=ro+rd*t; const vec2 k=vec2(1.,-1.); float e=.004; vec3 nl=normalize(k.xyy*tnWater(x+k.xyy*e)+k.yyx*tnWater(x+k.yyx*e)+k.yxy*tnWater(x+k.yxy*e)+k.xxx*tnWater(x+k.xxx*e));
        vec3 nW=fcW(nl), vd=fcW(rd), rr=refract(rd,nl,1./max(tnIor,1.)); float nv=max(dot(nl,-rd),0.), f0=pow((tnIor-1.)/(tnIor+1.),2.), F=f0+(1.-f0)*pow(1.-nv,5.);
        /* through the water: on to the body, or out the far side */
        float tt=.004; bool bh=false; vec3 y=x; for(int i=0;i<40;i++){ y=x+rr*tt; float d=tnBody(y); if(d<.002){ bh=true; break; } tt+=d; if(tt>1.6) break; }
        vec3 inner;
        if(bh){ vec3 bn=normalize(k.xyy*tnBody(y+k.xyy*e)+k.yyx*tnBody(y+k.yyx*e)+k.yxy*tnBody(y+k.yxy*e)+k.xxx*tnBody(y+k.xxx*e)), q=tnTurn(y/tnS);
          vec3 alb=mix(uTnCa.rgb,uTnCb.rgb,tnPrint(q,fw,int(uTnS.w+.5)));
          inner=fcPbr(fcPos(y),fcW(bn),fcW(rr),alb,uTnCa.w,uTnCb.w,1.)*exp(-vec3(.5,.18,.1)*tt*1.2); }   /* seen through the water, a little tinted by the way through it */
        else inner=fcEnv(fcW(rr),1.)*vec3(.82,.92,.95);
        int ci; vec3 R=reflect(vd,nW); float sh=geShadow(fcPos(x),nW,ci);
        fcDone(vec3(0.),mix(inner,fcEnv(R,0.),F)+uSunC*pow(max(dot(R,uSunL),0.),300.)*3.*sh); return vec4(0.,0.,0.,1.); }` }, [['tnFinish', { v: 'Striped plastic', options: Object.keys(GE_TN_FIN), label: 'Tension: Finish' }], ['tnFilm', [.18, .02, .4, .005, 'Tension: Water thickness']], ['tnBeads', [0, 0, 16, 1, 'Tension: Beads']], ['tnBeadSize', [.55, .1, .9, .01, 'Tension: Bead size']],
  ['tnBlobs', [0, 0, 4, 1, 'Tension: Free blobs']], ['tnSmooth', [.25, .05, .5, .01, 'Tension: Smoothness']], ['tnPooling', [.6, 0, 1, .01, 'Tension: Pooling']], ['tnDrift', [1, 0, 2, .01, 'Tension: Drift']], ['tnIor', [1.2, 1, 2, .01, 'Tension: IOR']],
  ['tnSteps', [160, 32, 256, 1, 'Tension: Steps']], ['tnSpin', [.2, 0, 1, .01, 'Tension: Spin']], ['tnGrip', [7, 1, 20, .1, 'Tension: Grip']], ['tnTapK', [1, .2, 3, .05, 'Tension: Tap strength']], ['tnTapT', [2.5, 0, 8, .1, 'Tension: Random taps']],
  ['tnSettle', [1, .2, 3, .05, 'Tension: Ringing settles (\u00d7 faster)']]], { st: { rip: [], next: 2, ang: 0, sl: [0, 0, 0], vel: [0, 0, 0], seed: 11, R: new Float32Array(32), A: new Float32Array(8), B: new Float32Array(80), taps: [] },
  frame(X) {
    const st = this.st, G = X.G, P = X.P, dt = Math.min(X.dt, .1), t = G.time || 0, rnd = () => {
      st.seed = (st.seed * 16807) % 2147483647;
      return st.seed / 2147483647;
    };
    st.ang += dt * X.v('tnSpin');
    /* the slosh: the example's wander (Drift) and, with it, the global wind's gusts, in the object's own space; the coat's lobes and the beads lag behind it */
    const a = G.orbA || 0, w = Predator.R.wind && Predator.R.wind.now ? Predator.R.wind.now : { x: 1, z: 0, gust: 1 }, wx = w.x * Math.cos(a) - w.z * Math.sin(a), wz = w.x * Math.sin(a) + w.z * Math.cos(a), gk = (w.gust - 1) * .5, dr = X.v('tnDrift');
    const goal = [(Math.sin(t * .31 + 1) * .12 + wx * gk) * dr, Math.sin(t * .23 + 2) * .8 * .12 * dr, (Math.sin(t * .27 + 4) * .12 + wz * gk) * dr], grip = X.v('tnGrip');
    for (let i = 0; i < 3; i++) {
      st.vel[i] += ((goal[i] - st.sl[i]) * 1.6 * grip / 7 - st.vel[i] * 1.4) * dt;
      st.sl[i] += st.vel[i] * dt;
    }
    /* taps: one every Random taps seconds or so (0 = none), each a ripple train that lives 2.2 s (shorter when the ringing settles faster) */
    const tapT = X.v('tnTapT'), life = 2.2 / X.v('tnSettle');
    if (tapT > 0 && (st.next -= dt) <= 0) {
      st.next = tapT * (.4 + 1.2 * rnd());
      const k = X.v('tnTapK') * (.6 + .7 * rnd()), d = V3.nrm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
      st.rip.push({ p: [d[0] * .75, d[1] * .75, d[2] * .75], age: 0, k });
      if (st.rip.length > 8)
        st.rip.shift();
      st.taps.push(k);
    }
    st.R.fill(0);
    st.A.fill(0);
    st.rip = st.rip.filter(r => (r.age += dt) < life);
    let steep = 0;
    st.rip.forEach((r, i) => {
      const amp = .13 * r.k * Math.min(1, r.age / .04) * Math.pow(1 - r.age / life, 2);
      st.R.set([r.p[0], r.p[1], r.p[2], r.age], i * 4);
      st.A[i] = amp;
      steep += Math.abs(amp) * 17;
    });
    if (steep > 3)
      for (let i = 0; i < 8; i++)
        st.A[i] *= 3 / steep; /* many taps at once never fold the surface */
    /* beads sit on the body, pushed off their places by the slosh (less with more Grip); free blobs wander close by */
    const nb = Math.round(X.v('tnBeads')), nf = Math.round(X.v('tnBlobs')), bs = X.v('tnBeadSize'), film = X.v('tnFilm'), lag = 7 / grip;
    let n = 0;
    st.B.fill(0);
    for (let i = 0; i < nb && n < 20; i++, n++) {
      const yy = 1 - (i + .5) / nb * 2, rr = Math.sqrt(1 - yy * yy), an = i * 2.39996 + st.ang * .3, d = [Math.cos(an) * rr, yy, Math.sin(an) * rr], R = .95 + film * .5, wob = 1 + .06 * Math.sin(t * 2.4 * 6.2832 * .3 + i * 1.7);
      st.B.set([d[0] * R - st.sl[0] * lag * 2, d[1] * R - st.sl[1] * lag * 2, d[2] * R - st.sl[2] * lag * 2, bs * .45 * wob], n * 4);
    }
    for (let i = 0; i < nf && n < 20; i++, n++) {
      const ph = i * 1.9, R = 1.45 + .12 * Math.sin(t * .4 + ph);
      const q = [Math.cos(t * .21 + ph) * R - st.sl[0] * lag * 5, Math.sin(t * .17 + ph * 2.3) * .9 - st.sl[1] * lag * 5, Math.sin(t * .21 + ph) * R - st.sl[2] * lag * 5], l = Math.hypot(...q), f = l > 1.3 ? (1.3 + .36 * Math.tanh((l - 1.3) / .36)) / l : 1; /* a hard slosh never carries a blob out of the space the effect draws in (2 body radii) */
      st.B.set([q[0] * f, q[1] * f, q[2] * f, .26 + .05 * Math.sin(t * 1.3 + ph)], n * 4);
    }
    const fn = X.opt('tnFinish'), F0 = GE_TN_FIN[fn] || GE_TN_FIN['Striped plastic'], M = geOrbMatC('fx.tension.' + fn.toLowerCase().replace(/ /g, '_'), { color: hex2lin(F0[0]), rough: F0[2], metal: F0[3], params: { colorB: hex2lin(F0[1]), print: F0[4] } }), mp = M.params || {}, cb = mp.colorB || hex2lin(F0[1]);
    const sk = Math.max(0, GE_ORB_SHAPES.indexOf(P.orbShape)); /* 0 the effect's own body (a rounded cube), 1 sphere, 2 cube, 3 torus */
    return { uTnR: { v4: st.R }, uTnA: { v4: st.A }, uTnB: { v4: st.B }, uTnN: [n, st.ang, 0, sk], uTnS: [st.sl[0], st.sl[1], st.sl[2], mp.print ?? F0[4]], uTnCa: [M.color[0], M.color[1], M.color[2], M.rough], uTnCb: [cb[0], cb[1], cb[2], M.metal] };
  },
  /* a tap is heard: a small plop at the object, louder for a harder tap */
  sound(X) {
    const st = this.st;
    if (!X.on || !Predator.R.sound || !Predator.R.sound.ctx) {
      st.taps.length = 0;
      return;
    }
    while (st.taps.length) {
      const k = st.taps.pop(), O = X.orb;
      Predator.R.sound.play('step_water', { at: O.c, r: Math.min(220, (O.s || 1) * 6 + 40), gain: Math.min(.9, .25 + .25 * k), rate: .8 + .5 * Math.random(), noOcc: true });
    }
  } });
