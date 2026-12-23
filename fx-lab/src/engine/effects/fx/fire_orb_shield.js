/* Predator Engine · the effect object · Fire orb shield (effects/fx/fire_orb_shield.js). v188: moved out of effects/orbfx_list.js into its own file, with the
   example's controls. From FX Lab's "Fire Orb Shield" (new_effects37.js, id fire_orb_shield): flame tongues scrolling up a shell that hugs the inside of the glass
   (three layers: the back wall, an inner shell, and the front at grazing angles), so the middle stays dark; a soot pool in the lower half whose top edge is a
   bright arc; a crisp, flame-jagged glass rim, a highlight, crackles racing over the glass, a halo; embers spiralling up and out; and the example's animation:
   cast (the orb pops in with a flash and a shockwave halo), hold, burn-out (the shell breaks into cells from the bottom up, each glowing at its edges).
   The shader is the example's, in the object's own space (radius 1), with every constant the example exposes as a control.
   Controls, named as the example's: Animation (Loop / Hold), Loop speed, Flame speed, Flame scale, Flame density, Soot pool, Glass rim, Crackles, Shard size
   (burn-out), Soot steps; Hot, Mid, Cool and Rim colours, Fire intensity, Halo, Embers, Cast flash; Light pool (here: the lamp the orb gives the world).
   Animation starts on Hold here (the example starts on Loop): an object in a world that vanished every ten seconds would read as a fault; Loop is one click.
   Not applicable: Radius (the object's own size), Floor smoke and its colour, Cast debris, Scorch mark, Grid size, Back light column, the floor colours (the
   example's floor and stage; the object floats) and the camera controls.
   Engine systems: the sun for the glass highlight (direction and colour, uSunL / uSunC), emissive layer (bloom), glowing strips for the embers, the global wind
   (the embers drift downwind as they age), the light manager (a flickering lamp in the Mid colour, scaled by Light pool, off while the shell is gone; less by
   day), fog; the sound system's fire crackle loop already follows this effect by name (sound/pe_sound_world.js). */
geOrbFxD({ name: 'Fire orb shield (flames in glass)', from: 'Fire Orb Shield', blend: 'premul', pad: 1.45, core: 1.2, halo: 1, ownLight: true, glsl: `
      uniform float uFsSc,uFsDis,uFsFl;   /* the animation: scale, burn-out, cast flash */
      vec3 fsRamp(float t){ t=clamp(t,0.,1.6); return t<.3?mix(vec3(0.),u_fsCool,t/.3):t<.68?mix(u_fsCool,u_fsMid,(t-.3)/.38):mix(u_fsMid,u_fsHot,min((t-.68)/.6,1.)); }
      /* burn-out shards: Voronoi cells on the shell direction; low cells break first */
      float fsDis(vec3 dir,out float edge){ vec3 c=vor(dir*u_fsShard); edge=c.y; return c.z*.5+(dir.y*.5+.5)*.8; }
      /* flame tongues as an emissive layer on a direction: 3D noise scrolled up and stretched vertically, domain-warped; thin bright filaments trace their edges */
      vec3 fsFlame(vec3 dir,float seed,float T){ float sc=u_fsScale; vec3 fq=dir*vec3(sc,sc*.5,sc)+vec3(seed,-T*u_fsSpeed*.6,seed*.7);
        vec3 w=vec3(noise(fq*.7+vec3(T*.15,0.,0.)),noise(fq*.7+vec3(5.2,T*.11,1.3)),noise(fq*.7+vec3(2.,7.,T*.13)))-.5;
        float n=fbm(fq+w*1.5,4), d=n+.3*(.5-dir.y*.5)-.53, fil=exp(-d*d/.00018), dens=smoothstep(0.,.05,d)+fil*.35; return fsRamp(clamp(d*3.,0.,1.5)+fil*.8)*dens*u_fsDens; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float R=uFsSc, Int=u_fsHeat, b=dot(ro,rd), bb=dot(ro,ro), h=b*b-bb+R*R, dmin=sqrt(max(bb-b*b,0.)), a=0.; vec3 col=vec3(0.);
        if(h>0.&&R>.01){ h=sqrt(h); float t0=-b-h, t1=-b+h; if(t0<0.) t0=0.;
          vec3 nn=normalize(ro+rd*t0); float eS=1., dvS=9.; if(uFsDis>.001) dvS=fsDis(nn,eS); float aliveS=step(uFsDis,dvS);
          /* soot pool in the lower interior: transmittance along the chord; its top surface glows (the bright arc) */
          float trS=1.; vec3 arc=vec3(0.); int ns=int(clamp(u_fsSteps,4.,48.)); float dt=(t1-t0)/float(ns);
          for(int i=0;i<48;i++){ if(i>=ns) break; vec3 q=ro+rd*(t0+dt*(float(i)+.5)); float y=q.y/R, r=length(q)/R;
            float soot=smoothstep(-.02,-.3,y)*(.55+.6*noise(q*2.4/R+vec3(0.,T*.25,0.)))*u_fsSoot;
            arc+=trS*mix(u_fsMid,u_fsHot,.25)*exp(-pow((y+.04+.03*noise(q*3./R+T*.3))/.016,2.))*smoothstep(.84,.95,r)*(1.-smoothstep(.97,1.,r))*smoothstep(.35,-.25,dot(q,-rd)/max(length(q),1e-4))*dt*2.6/R;
            trS*=exp(-soot*35.*dt/R); if(trS<.02) break; }
          /* flame layers: far wall, an inner far layer for depth, and the near wall only at grazing angles */
          vec3 acc=arc*Int*u_fsSoot*(1.-smoothstep(.15,.55,uFsDis));
          for(int L=0;L<3;L++){ float k=L==1?.8:.97, hk=b*b-bb+k*k*R*R; if(hk<=0.) continue; float tk=L==2?-b-sqrt(hk):-b+sqrt(hk); if(tk<=0.) continue;
            vec3 dir=normalize(ro+rd*tk); if(uFsDis>.001){ float ed; if(fsDis(dir,ed)<uFsDis) continue; } vec3 e=fsFlame(dir,float(L)*3.1,T)*Int;
            if(L==0) acc+=e*trS*1.25; else if(L==1) acc+=e*trS*.5; else acc+=e*.8*pow(1.-max(dot(dir,-rd),0.),2.2); }
          /* the glass: crisp flame-jagged rim, the sun's highlight, crackles; burning shard edges in the burn-out */
          float nv=max(dot(nn,-rd),0.), fn=fbm(nn*u_fsScale*1.4+vec3(0.,-T*u_fsSpeed*1.2,0.),3), rim=(pow(1.-nv,9.)*1.4+pow(1.-nv,3.)*.07)*(.45+.9*smoothstep(.42,.7,fn));
          float rl=max(dot(reflect(rd,nn),toL(uSunL)),0.), sp=(pow(rl,260.)*.32+pow(rl,14.)*.035)*min(dot(uSunC,vec3(.3333)),1.5), ck=0.;
          for(int j=0;j<2;j++){ float ph=T*1.7+float(j)*.5, tw=floor(ph), life=fract(ph); vec3 o=vec3(h31(vec3(tw,float(j),1.)),h31(vec3(tw,float(j),2.)),h31(vec3(tw,float(j),3.)))*20.;
            vec3 cq=nn*2.2+o+.22*(vec3(noise(nn*9.+o),noise(nn*9.+o+5.1),noise(nn*9.+o+9.7))-.5); float l=abs(noise(cq)-.5), lw=fwidth(l)*1.3+1e-4;
            ck+=step(.6,h31(vec3(tw,float(j),4.)))*smoothstep(0.,.04,life)*(1.-smoothstep(.12,.24,life))*(1.-smoothstep(lw*.25,lw*.9,l))*smoothstep(.5,.62,noise(nn*1.3+o.yzx)); }
          float heat=(1.-smoothstep(0.,.14,dvS-uFsDis))*step(.001,uFsDis), edge=(1.-smoothstep(0.,.06,eS))*heat;
          vec3 shell=u_fsRimCol*rim*u_fsRim*Int*.85+vec3(1.,.92,.8)*sp*u_fsRim+vec3(1.,.86,.6)*ck*u_fsCrack*Int*.75+u_fsMid*heat*.25*Int+mix(u_fsMid,u_fsHot,.6)*edge*Int*2.2;
          col=acc+shell*aliveS+mix(u_fsMid,u_fsHot,.45)*u_fsFlash*uFsFl*.45*aliveS; a=aliveS*(.85-.25*trS); }   /* the glass dims what is behind it to 15-40% */
        /* halo and cast shockwave round the silhouette */
        float out_=max(dmin-R,0.); col+=u_fsMid*u_fsHalo*Int*.06*exp(-out_/.07)*step(R,dmin)*uFsSc*(uFsDis>.001?max(0.,1.-uFsDis):1.);
        col+=mix(u_fsMid,u_fsHot,.5)*u_fsFlash*uFsFl*uFsFl*exp(-pow((dmin-(1.04+.3*(1.-uFsFl)))/.03,2.))*1.1+u_fsMid*u_fsFlash*uFsFl*exp(-out_/.25)*.35*step(R,dmin);
        gEm=col; return vec4(0.,0.,0.,a); }` }, { fsAnim: { v: 'Hold', options: ['Loop', 'Hold'], label: 'Fire shield: Animation' }, fsAnimSpeed: [1, .1, 3, .05, 'Fire shield: Loop speed'], fsSpeed: [1.5, 0, 5, .05, 'Fire shield: Flame speed'], fsScale: [2.6, .5, 6, .05, 'Fire shield: Flame scale'],
  fsDens: [1.3, 0, 4, .05, 'Fire shield: Flame density'], fsSoot: [1, 0, 2, .01, 'Fire shield: Soot pool'], fsRim: [1, 0, 3, .05, 'Fire shield: Glass rim'], fsCrack: [1, 0, 3, .05, 'Fire shield: Crackles'],
  fsShard: [3.2, 1, 8, .05, 'Fire shield: Shard size (burn-out)'], fsSteps: [16, 4, 48, 1, 'Fire shield: Soot steps'],
  fsHot: { color: '#ffe6a0', label: 'Fire shield: Hot' }, fsMid: { color: '#ff5a10', label: 'Fire shield: Mid' }, fsCool: { color: '#7a0a02', label: 'Fire shield: Cool' }, fsRimCol: { color: '#ff7a30', label: 'Fire shield: Rim' },
  fsHeat: [1.45, 0, 6, .05, 'Fire shield: Fire intensity'], fsHalo: [1, 0, 3, .05, 'Fire shield: Halo'], fsEmbers: [18, 0, 30, 1, 'Fire shield: Embers'], fsFlash: [1, 0, 3, .05, 'Fire shield: Cast flash'],
  fsPool: [.6, 0, 3, .05, 'Fire shield: Light pool'] }, { frame(S, dt, V, P, push) {
    S.tt = (S.tt || 0) + Math.max(0, Math.min(dt, .1));
    const T = S.tt;
    let scale = 1, dis = 0, alive = 1, flashT = 0;
    /* the example's loop: cast (2.5-7% of the cycle), hold, burn-out (80-93%), gone */
    if (V.fsAnim === 'Loop') {
      S.at = (S.at || 0) + Math.max(0, Math.min(dt, .1)) * V.fsAnimSpeed * .1;
      const k = S.at % 1, ease = u => 1 - Math.pow(1 - u, 3);
      if (k < .025) {
        scale = 0;
        alive = 0;
      }
      else if (k < .07) {
        const u = (k - .025) / .045;
        scale = .45 + .55 * ease(u);
        flashT = 1 - u;
        alive = u;
      }
      else if (k < .8) {
        scale = 1;
      }
      else if (k < .93) {
        dis = (k - .8) / .13 * 1.4;
      }
      else {
        scale = 0;
        dis = 1.4;
        alive = Math.max(0, 1 - (k - .93) / .07);
      }
    }
    else
      S.at = .1;
    S.an = [scale, dis, alive, flashT];
    /* embers spiralling up and out (more of them while the shell is burning away), drifting downwind as they age */
    const hot = hex2lin(V.fsHot), mid = hex2lin(V.fsMid), W = Predator.R.wind && Predator.R.wind.now ? Predator.R.wind.now : { x: 0, z: 0, speed: 0 }, cy = Math.cos(-S.yaw), sy = Math.sin(-S.yaw), wk = Math.min(W.speed || 0, 40) * .012, wx = (W.x * cy + W.z * sy) * wk, wz = (-W.x * sy + W.z * cy) * wk, fr = x => x - Math.floor(x), mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], live = Math.max(alive, dis > .001 ? 1 : 0) * (dis > .001 ? 2 : 1), nE = Math.round(V.fsEmbers);
    /* an ember is never drawn thinner than about a pixel and a half, so the embers still show from far off (the example's are about a pixel at its own framing) */
    const ob = Predator.R.entities.orb, ey = Predator.R.frame.eye || [0, 0, 0], ew = Math.max(.012, ob && ob.c ? 1.2 / (typeof rh === 'number' && rh > 0 ? rh : 540) * Math.hypot(ey[0] - ob.c[0], ey[1] - ob.c[1], ey[2] - ob.c[2]) / (ob.s || 1) * 1.5 : .012);
    for (let i = 0; i < nE; i++) {
      const sd = fr(Math.sin(i * 91.17) * 43758.5), ph = fr(T * (.25 + .2 * sd) + sd), a = sd * 6.28 + T * (.6 + sd) * (sd > .5 ? 1 : -1), rr = .85 + ph * 1.2, hh = .08 + ph * 1.7 * sd - 1, d = ph * Math.sqrt(ph);
      const p = [Math.cos(a) * rr + wx * d, hh, Math.sin(a) * rr + wz * d], dv = V3.nrm([Math.cos(a) * .6 + wx, .8, Math.sin(a) * .6 + wz]), q = [p[0] - dv[0] * .09, p[1] - dv[1] * .09, p[2] - dv[2] * .09], it = Math.sin(ph * Math.PI) * 2.2 * live * V.fsHeat / 1.45;
      if (it > .01)
        push(q, p, ew, mid, mixc(hot, mid, ph), it, false);
    }
    for (let i = 0; i < Math.min(16, nE * .8); i++) {
      const sd = fr(Math.sin((i + 40) * 57.31) * 43758.5), ph = fr(T * (.45 + .3 * sd) + sd), a = sd * 6.28 + ph * (sd > .5 ? 1.6 : -1.6), rr = .95 + ph * .7, hh = .04 + .35 * Math.sin(ph * Math.PI) * sd - 1, d = ph * ph;
      if (fr(sd * 13 + T * 7) < .3)
        continue;
      const p = [Math.cos(a) * rr + wx * d, hh, Math.sin(a) * rr + wz * d], it = Math.sin(ph * Math.PI) * 1.8 * alive * V.fsHeat / 1.45;
      if (it > .01)
        push([p[0], p[1] - ew, p[2]], [p[0], p[1] + ew, p[2]], ew, mixc(mid, hot, sd * .6), mixc(mid, hot, sd * .6), it, true);
    }
    /* the lamp: the example's light pool on its floor */
    const t = Predator.R.core.time || T, fl = .78 + .22 * Math.sin(t * 17.3) * Math.sin(t * 7.1 + 1.3) + .08 * Math.sin(t * 31.7), pw = 40 * V.fsHeat / 1.45 * V.fsPool / .6 * fl * (.3 + .7 * geFxdDark()) * scale * Math.min(1, alive) * (dis > .001 ? Math.max(0, 1 - dis) : 1) + 60 * flashT * V.fsFlash;
    S.lights = pw > .05 ? [{ p: [0, 0, 0], c: [mid[0] * pw, mid[1] * pw, mid[2] * pw], r: 9 }] : [];
  },
  uni(S) {
    const a = S.an || [1, 0, 1, 0];
    return { uFsSc: a[0], uFsDis: a[1], uFsFl: a[3] };
  } });
