/* Predator Engine · the effect object · Melt (glossy drips) (effects/fx/melt.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Melt (Codevember #3, example id cv_melt): a body under a coat of its own finish; blobs seep out, swell, sag and run downhill, leaving wet
   trails that thin toward the tail.
   Controls: the example's own, by its names, ranges and defaults (Finish, Amount, Viscosity, Size, Drip length, Motion).
   Engine systems: the blobs are simulated here on the CPU as the example does (a few dozen points; downhill is the world's down, so they change course as the
   body rocks) and handed to the shader in a texture made by the texture manager; the surface is lit by the engine (sun through the shadow map, lamps, spot light,
   light probes, the sky cube as the example's studio reflections; effects/fx/_glsl_fxc.js) and hands normal, colour and roughness to the deferred layers; fog and
   the emissive layer through the system's wrapper; the finishes are material manager materials ('fx.melt.<finish>'). */
const GE_ML_FIN = { Lacquer: ['#0b0b0c', .06, .03, 0, 1.3], Blueberry: ['#2f5f9e', .38, .06, 0, 1.1], Candy: ['#7a0a12', .08, .03, 0, 1.3], Mercury: ['#d4d4d6', .05, .035, 1, 1], Wax: ['#d6c29c', .5, .12, 0, .9] }; /* colour, dry and wet roughness, metal, specular */
geOrbFxC({ name: 'Melt (glossy drips)', from: 'Melt (Codevember #3)', blend: 'opaque', glsl: `${GE_FXC_GLSL}
      /* ported from Melt (new_effects50): each blob is a dome of liquid on the body, each trail a run of ridges behind it, narrower and thinner toward the tail;
         the film's thickness bends the surface and wets it (rougher dry, glossier wet), with a meniscus where the film meets the dry body. uMlD: one column a blob:
         row 0 = where it is and its radius, rows 1 to 4 = the points of its trail and the trail's half width there. */
      uniform highp sampler2D uMlD; uniform vec4 uMlN,uMlC,uMlF,uMlW;   /* blob count | finish colour | dry roughness, wet roughness, metal, specular | wax bump, wax sheen, scatter */
      /* the film's height at q (on the unit sphere) and its slope */
      float mqH(vec3 q,out vec3 gr){ float h=0.; gr=vec3(0.); int nb=int(uMlN.x+.5);
        for(int k=0;k<60;k++){ if(k>=nb) break; vec4 b=texelFetch(uMlD,ivec2(k,0),0); if(b.w<=0.) continue; vec3 dv=q-b.xyz; float d2=dot(dv,dv), R=b.w;
          if(d2<R*R){ float s=sqrt(1.-d2/(R*R)), f=s*R*.55; if(f>h){ h=f; gr=-dv*(.55/(R*max(s,.2))); } }
          vec4 a=b; a.w=R*.8;
          for(int j=1;j<=4;j++){ vec4 c=texelFetch(uMlD,ivec2(k,j),0); if(c.w<=0.) break; vec3 ab=c.xyz-a.xyz; float u=clamp(dot(q-a.xyz,ab)/max(dot(ab,ab),1e-6),0.,1.), hw=mix(a.w,c.w,u); vec3 e=q-normalize(a.xyz+ab*u); float e2=dot(e,e);
            if(e2<hw*hw){ float s=sqrt(1.-e2/(hw*hw)), th=hw*.42, f=s*th; if(f>h){ h=f; gr=-e*(th/(hw*hw*max(s,.2))); } } a=c; } }
        return h; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=normalize(p), gr; float h=mqH(q,gr); vec3 ln=normalize(toL(n)); gr-=ln*dot(gr,ln);
        float wet=smoothstep(0.,.006,h), dryB=uMlW.x*(1.-wet); vec3 wb=vec3(noise(p*26.),noise(p*26.+7.3),noise(p*26.+13.1))-.5;   /* wax: a soft bump on the dry surface */
        vec3 nw=normalize(fcW(normalize(ln-gr*1.6+wb*dryB*.25))); vec3 bc=uMlC.rgb; float rg=clamp(mix(uMlF.x,uMlF.y,wet)+.05*(noise(p*30.)-.5)*(1.-.6*wet),.02,1.);
        float men=smoothstep(0.,.003,h)*(1.-smoothstep(.003,.018,h)), nv=max(dot(nw,-V),0.);   /* the meniscus where the film meets the dry body */
        vec3 lit=fcPbr(vW,nw,V,bc*(1.-men*.45),rg,uMlF.z,uMlF.w)+fcEnv(reflect(V,nw),rg*8.)*men*.35*(.2+.8*pow(1.-nv,3.));
        lit+=bc*uMlW.z*(uSunC*max(dot(nw,uSunL)*.5+.5,0.)*.18+uAmbS*.1)*(1.-uMlF.z)+uMlW.y*bc*pow(1.-nv,3.)*mix(uAmbG,uAmbS,.7)*(1.-wet);   /* wax: light scattered under the surface (it wraps past the shadow line), a dry sheen */
        fcDone(vec3(0.),lit); return vec4(0.,0.,0.,1.); }` }, [['mlFin', { v: 'Lacquer', options: Object.keys(GE_ML_FIN), label: 'Melt: Finish' }], ['mlAmount', [.4, 0, 1, .01, 'Melt: Amount']], ['mlVisc', [.5, 0, 1, .01, 'Melt: Viscosity']], ['mlSize', [.5, 0, 1, .01, 'Melt: Size']], ['mlDrip', [.5, 0, 1, .01, 'Melt: Drip length']],
  ['mlMotion', { v: 'Rock', options: ['Rock', 'Tumble', 'Still'], label: 'Melt: Motion' }]], { st: { B: [], tex: null, seed: 7, hold: null },
  frame(X) {
    const st = this.st, G = X.G, dt = Math.min(X.dt, .1), E = GE_ORBFX.find(e => e.name === 'Melt (glossy drips)'), motion = X.opt('mlMotion');
    /* Motion: Rock = the object rocks to and fro (the system's sway), Tumble = it turns with the Object spin setting, Still = its turn is held */
    E.sway = motion === 'Rock';
    if (motion === 'Still') {
      if (st.hold == null)
        st.hold = G.orbA || 0;
      G.orbA = st.hold;
    }
    else
      st.hold = null;
    const tl = E.sway ? .3 * Math.sin((G.time || 0) * .7) : 0, down = [0, -Math.cos(tl), Math.sin(tl)]; /* the world's down in the object's own space (the sway tilts it about its own x) */
    const rnd = () => {
      st.seed = (st.seed * 16807) % 2147483647;
      return st.seed / 2147483647;
    }, amount = X.v('mlAmount'), visc = X.v('mlVisc'), size = X.v('mlSize'), drip = X.v('mlDrip'), N = Math.round(10 + 50 * amount), B = st.B;
    while (B.length > N)
      B.splice((rnd() * B.length) | 0, 1); /* Amount turned down: the extra blobs go at once */
    const many = N - B.length > 3; /* Amount turned up (or the first frame): the new blobs are already out; one that replaces a blob that dripped away seeps out after a pause */
    while (B.length < N) {
      let p;
      do {
        p = V3.nrm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
      } while (V3.dot(p, down) > .55 && rnd() < .9); /* they seep out anywhere but mostly not at the very bottom */
      B.push({ p, r: 0, rk: .7 + .6 * rnd(), age: many ? rnd() * 9 : -rnd() * 4 * (1.3 - .6 * amount), tr: [], go: 0, out: 0, hang: 0 });
    }
    const T = st.tex || (st.tex = geOrbTexC('effect object: melt blobs', 64, 5)), D = T.data;
    D.fill(0);
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i];
      b.age += dt;
      if (b.age < 0) {
        continue;
      }
      if (b.out > 0) {
        b.out += dt / (1.2 + 1.5 * visc);
        if (b.out >= 1) {
          B.splice(i, 1);
          continue;
        }
      } /* drained: the blob has dripped away, its trail dries */
      const grow = Math.min(1, b.age / (2.5 + 3 * visc));
      b.r = (.07 + .13 * size) * b.rk * Math.sqrt(grow) * (1 - b.out); /* Size acts on every blob at once */
      /* once heavy enough it runs downhill: faster when thin (low viscosity) and big, slower as the slope flattens toward the bottom */
      const gd = V3.dot(down, b.p), gt = [down[0] - b.p[0] * gd, down[1] - b.p[1] * gd, down[2] - b.p[2] * gd], sl = Math.hypot(...gt);
      if (grow > .45 && sl > .05) {
        const v = (.025 + .16 * (1 - visc) * (1 - visc)) * (b.r / .14) * sl * (grow - .45) / .55;
        b.p = V3.nrm([b.p[0] + gt[0] / sl * v * dt, b.p[1] + gt[1] / sl * v * dt, b.p[2] + gt[2] / sl * v * dt]);
        b.go += v * dt;
        const gap = .1 + .25 * drip, last = b.tr[0];
        if (!last || Math.hypot(...V3.sub(last.p, b.p)) > gap) {
          b.tr.unshift({ p: b.p.slice(), w: b.r * .8 });
          if (b.tr.length > 4)
            b.tr.pop();
        }
      }
      if (sl < .5 && grow > .9) {
        b.hang += dt;
        if (b.hang > 1.5 + 2 * visc + 2 * drip && !b.out)
          b.out = .001;
      } /* at the bottom it hangs, then pinches off */
      if (b.age > 40 + 20 * visc && !b.out)
        b.out = .001;
      for (const q of b.tr)
        q.w = Math.max(0, q.w - dt * (.004 + .012 * (1 - drip))); /* the trail thins and dries, sooner with short drips */
      if (i < 60) {
        D.set([b.p[0], b.p[1], b.p[2], b.r], i * 4);
        let wprev = b.r * .8;
        const nt = Math.min(b.tr.length, 1 + Math.round(3 * drip));
        for (let j = 0; j < nt; j++) {
          const q = b.tr[j], w = Math.min(q.w, wprev) * (1 - (.34 - .2 * drip) * j) * (.55 + .9 * drip) * (1 - b.out); /* Drip length: how much of the trail stays wet, and how fast it narrows */
          if (w <= .004)
            break;
          D.set([q.p[0], q.p[1], q.p[2], w], ((j + 1) * 64 + i) * 4);
          wprev = w;
        }
      }
    }
    const fn = X.opt('mlFin'), F0 = GE_ML_FIN[fn] || GE_ML_FIN.Lacquer, M = geOrbMatC('fx.melt.' + fn.toLowerCase(), { color: hex2lin(F0[0]), rough: F0[1], metal: F0[3], params: { wetRough: F0[2], specular: F0[4], wax: fn === 'Wax' ? 1 : 0 } }), mp = M.params || {};
    return { uMlD: T.put(), uMlN: [Math.min(B.length, 60), 0, 0, 0], uMlC: [M.color[0], M.color[1], M.color[2], 1], uMlF: [M.rough, mp.wetRough ?? F0[2], M.metal, mp.specular ?? F0[4]], uMlW: [mp.wax ? 1 : 0, mp.wax ? .4 : 0, mp.wax ? .75 : 0, 0] };
  } });
