/* Predator Engine · the effect object · Gravity well (effects/fx/gravity_well.js). v188: moved out of effects/orbfx_list.js into its own file, with the example's
   controls. From FX Lab's "Gravity Well" (index.html, particleFX id gravwell): a void orb that bends light round it, drags a particle swarm into a spiral and
   swallows it at the horizon.
   lensing    rays bend toward the orb by lensing*radius/max(miss distance, radius/2)*.6 (the example's bend()); inside the horizon black but for a sharp rim
    ((b/r)^8), outside a rim band and a soft halo (its lensPost()). What is seen bent is the sky cube map, faded in where the bending is strong.
   swarm      the example moves 65k particles with field(): pull*(1+2/d) toward the orb plus swirl*1.5/sqrt(d) about the tilted axis (.2,1,.1); they start on a
    shell 5 to 7 units out and die at the horizon or of age. Here the same flow is drawn as streaks gathered along the view ray: each streak rides
    the swirl (angle minus swirl time) and the inflow (the time it still has to fall, from the same pull law), its age is the share of its lifetime
    used up on the way in, and the number of streaks in a volume goes up toward the orb as the flow narrows. One world unit of the example is 1/3.5 of
    the object's radius, so the shell the particles start from is the edge of the (padded) mesh.
   Controls, named as the example's: Orb radius, Lensing, Pull, Swirl, Rim colour; Count, Blend, Lifetime, Trail persistence, Size, Size over life, Brightness,
   Opacity (alpha); Color by (Age, Strand, Height) and its three colours. Not applicable: Ground glow, the ground and background colours (the example's stage)
   and the four camera controls (the world's camera).
   Engine systems: emissive layer (the rim and the swarm bloom), the light manager (a lamp in the rim colour), the sky cube map for the lensed view, fog. */
geOrbFxD({ name: 'Gravity well (lensing void)', from: 'Gravity Well (index.html particleFX gravwell)', blend: 'premul', pad: 2, ownLight: true, glsl: `
      const float GW_S=3.5;   /* example units per object radius */
      vec3 gwW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }   /* the object's own space to the world */
      float gwFall(float d,float pull){ return ((6.-d)-2.*log(8./(d+2.)))/max(pull,.05); }   /* seconds from the middle of the start shell (d = 6) in to d, under pull*(1+2/d) */
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        vec3 rim=u_gwRim; float OR=u_gwOrb/GW_S, day=1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722));
        float tc=dot(-ro,rd); vec3 cp=ro+rd*tc, v=-cp; float b=length(v), la=tc>0.?b:1e9;
        vec3 d=tc<0.?rd:normalize(rd+v/max(b,1e-4)*u_gwLens*OR/max(b,OR*.5)*.6);   /* bend() */
        vec3 col; float a;
        if(la<OR){ col=rim*pow(la/OR,8.)*2.; a=1.; }   /* the horizon */
        else { a=clamp(u_gwLens*OR/max(la,1e-3)*.6*1.6-.05,0.,1.)*smoothstep(1.6,.6,la); col=skyC(gwW(d),0.)*a/day+rim*exp(-pow((la-OR)/(OR*.12),2.))*1.5+rim*.15*exp(-(la-OR)/OR)*smoothstep(1.8,.5,la); }   /* lensPost(); the bent view where it bends */
        /* the swarm */
        vec3 A=normalize(vec3(.2,1.,.1)), ax=normalize(cross(A,vec3(1.,0.,0.))), ay=cross(A,ax); float hb=dot(ro,rd), hh=hb*hb-dot(ro,ro)+uPad*uPad; vec3 sw=vec3(0.); float cov=0.;
        if(hh>0.){ hh=sqrt(hh); float t0=max(-hb-hh,0.), t1=-hb+hh; if(la<OR) t1=min(t1,tc-sqrt(max(OR*OR-la*la,0.))); float st=(t1-t0)/22., cnt=u_gwCount<.5?.3:u_gwCount<1.5?1.:2.6;
          float fine=clamp(sqrt(.012/max(u_gwSize,.003)),.25,2.2), jit=h31(vec3(gl_FragCoord.xy,3.));
          for(int i=0;i<22;i++){ vec3 q=ro+rd*(t0+st*(float(i)+jit)); float r=length(q), dW=r*GW_S; if(r<OR*1.05||dW>7.) continue;
            float fall=gwFall(dW,u_gwPull), ph=atan(dot(q,ay),dot(q,ax)), hz=dot(q,A);
            /* age: the share of its life a particle has used by the time it is here. The way in is a little longer than the straight fall for the turns the swirl adds, and each
               particle lives .5 to 1.5 lifetimes (the example's uLife*(.5+fract(id*7.31))), so some reach the third colour and some die on the way */
            float lf=.5+h31(vec3(floor(ph*5.+hz*9.),floor(hz*14.),7.)), age=clamp(fall*(1.+u_gwSwirl*.06)/(max(u_gwLife,.3)*lf),0.,1.), fade=smoothstep(0.,.08,age)*(1.-smoothstep(.75,1.,age)); if(fade<=0.) continue;
            float om=u_gwSwirl*1.5/(sqrt(dW)*max(dW,.3));   /* turn rate: the swirl speed over the distance */
            float g=fine/sqrt(mix(1.,u_gwGrow,age)), lng=1.+u_gwTrail*5.;   /* grain by size; streaks drawn out along the flow by the trail */
            float n1=noise(vec3((ph-T*om)*7.*g,(fall-T)*u_gwPull*3.2*g/lng,hz*30.*g)), n2=noise(vec3((ph-T*om)*13.*g+3.,(fall-T)*u_gwPull*6.*g/lng,hz*52.*g+7.));
            float sp=(smoothstep(.8,.97,n1)*.5+smoothstep(.9,.99,n2))*cnt;
            float kT=u_gwColorBy<.5?age:u_gwColorBy<1.5?floor(fract(n1*37.+n2*11.)*6.)/5.:clamp(hz*.5+.5,0.,1.);   /* colour by age, strand or height */
            vec3 cc=kT<.5?mix(u_gwC0,u_gwC1,kT*2.):mix(u_gwC1,u_gwC2,kT*2.-1.);
            float dens=sp*st*fade*(1.+.9/(dW*dW*.08+.05))*smoothstep(7.,6.,dW)*exp(-hz*hz*1.2);   /* more of them toward the orb, as the flow narrows; a thick disc about the axis */
            sw+=cc*dens; cov+=dens; } }
        float I=u_gwInt/.12;
        if(u_gwBlend>.5){ float al=clamp(1.-exp(-cov*u_gwOp*14.),0.,1.); col=col*(1.-al)+sw/max(cov,1e-4)*al*I*1.5; a=max(a,al); }   /* soft alpha: the swarm covers what is behind it */
        else { col+=sw*I*2.2; a=max(a,clamp(cov*I*.5,0.,.6)); }
        gEm=col; return vec4(0.,0.,0.,a); }` }, { gwOrb: [.45, .1, 1.2, .01, 'Gravity well: Orb radius'], gwLens: [.6, 0, 2, .01, 'Gravity well: Lensing'], gwPull: [2, 0, 8, .05, 'Gravity well: Pull'], gwSwirl: [2.5, 0, 8, .05, 'Gravity well: Swirl'],
  gwRim: { color: '#c070ff', label: 'Gravity well: Rim colour' },
  gwCount: { v: '65k', options: ['16k', '65k', '262k'], label: 'Gravity well: Count' }, gwBlend: { v: 'Additive', options: ['Additive', 'Soft alpha'], label: 'Gravity well: Blend' },
  gwLife: [6, .3, 10, .1, 'Gravity well: Lifetime'], gwTrail: [.85, 0, .98, .005, 'Gravity well: Trail persistence'], gwSize: [.012, .003, .4, .001, 'Gravity well: Size'], gwGrow: [1, .1, 8, .05, 'Gravity well: Size over life'],
  gwInt: [.12, 0, 10, .05, 'Gravity well: Brightness'], gwOp: [.15, 0, 1, .01, 'Gravity well: Opacity (alpha)'],
  gwColorBy: { v: 'Age', options: ['Age', 'Strand', 'Height'], label: 'Gravity well: Color by' }, gwC0: { color: '#c070ff', label: 'Gravity well: Colour 1' }, gwC1: { color: '#ff70c0', label: 'Gravity well: Colour 2' }, gwC2: { color: '#ffffff', label: 'Gravity well: Colour 3' } }, { frame(S, dt, V) {
    const c = hex2lin(V.gwRim), k = 14 * (.25 + .75 * geFxdDark()) * Math.min(2, .5 + V.gwInt / .12 * .5);
    S.lights = [{ p: [0, 0, 0], c: [c[0] * k, c[1] * k, c[2] * k], r: 6 }];
  } });
