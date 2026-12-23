/* Predator Engine · the effect object · Plasma globe (effects/fx/plasma_globe.js). v188: moved out of effects/orbfx_list.js into its own file and re-ported.
   From FX Lab's "Plasma Globe" (new_effects59.js, id plasma_globe; acher249/codevember-2026 #21 "Bolt", plasma version, MIT (c) 2026 Adam Chernick): its discharge
   model (plasma/filaments.ts) as the example runs it. Each filament is a lasting channel from the electrode (radius .085) to the glass (inner .972): its foot
   slides over the inner surface (its own lazy push, a rise with the hot gas, kept apart from its neighbours), lives 2.5 to 10.5 s, dies near the top and strikes
   again lower down; its root on the electrode trails the foot, so the line leaves at a slant, slerps over to the foot and undulates (two broad sines and a faint
   third, a writhe, a shimmer); a forked twig fizzes at each tip. The example's touch (a finger locking a filament and fanning its neighbours) is not here: nothing
   touches the object in the world.
   How it is drawn here: the filaments are worked out once a frame on the CPU, as in the example, and drawn with the effect object's glowing strips (one wide strip
   for the gas halo, one narrow one for the white-hot core; added light, on the emissive layer, through the fog). The glass, the gas glowing toward the middle, the
   electrode and the splash where each filament meets the glass are the shader below.
   Controls, named as the example's: Gas (Classic, Neon, Argon, Xenon), Storm, Halo, Core width, Brightness, Glass reflection. Not applicable: Room light (the
   world is the room; the globe lights it through the light manager instead), Auto orbit and Camera distance (the world's camera).
   Engine systems: glowing strips + emissive layer (bloom), the light manager (one lamp in the gas colour, as strong as the discharge; less by day), the sky cube
   map for the glass reflection, fog. Sound: the sound system's hum loop for electric effects (sound/pe_sound_world.js) already follows this effect by name. */
const GE_PG_GASES = { Classic: ['#7488ff', '#ff38b4', '#eceeff'], Neon: ['#ff6a3a', '#ff2a1a', '#ffe0c0'], Argon: ['#9466ff', '#d26cff', '#f2e6ff'], Xenon: ['#4f86ff', '#58d6ff', '#e4f6ff'] };
const GE_PG = { MAX: 40, MAIN: 24, INNER: .972, CORE: .085 };
function gePgWave(s, o, x, t) {
  return Math.sin(x * (2 + s[o] * 1.6) + t * (.45 + s[o + 1] * .5) + s[o + 2] * 6.28) * .65 + Math.sin(x * (4.4 + s[o + 1] * 2.2) - t * (.8 + s[o + 2] * .6) + s[o] * 6.28) * .28 + Math.sin(x * (8 + s[o + 2] * 3) + t * (1.6 + s[o]) + s[o + 1] * 6.28) * .05;
}
geOrbFxD({ name: 'Plasma globe', from: 'Plasma Globe (acher249/codevember-2026 #21 Bolt, plasma)', blend: 'premul', core: 0, halo: 1, ownLight: true, glsl: `
      uniform vec3 uPgIn,uPgOut,uPgCo; uniform vec4 uPgTips[40]; uniform float uPgPow;
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), te=1e9; vec3 col=vec3(0.), tint=mix(uPgIn,uPgOut,.5)*uPgPow;
        { float he=b*b-dot(ro,ro)+${GE_PG.CORE}*${GE_PG.CORE}; if(he>0.) te=-b-sqrt(he); }
        vec3 ng=normalize(ro+rd*t0); float fr=.04+.96*pow(1.-max(dot(ng,-rd),0.),5.);
        /* the splash where each filament meets the glass (the example's uTips) */
        for(int i=0;i<40;i++){ vec4 tp=uPgTips[i]; if(tp.w<=0.) continue; float c=dot(ng,tp.xyz); col+=mix(uPgOut,uPgCo,.3)*tp.w*(exp((c-1.)*600.)*1.4+exp((c-1.)*60.)*.12); }
        /* the gas glowing along the ray through the globe (closed-form 1/r2 line integral toward the middle) */
        float dc=length(ro+rd*(-b)); col+=mix(uPgIn,uPgOut,.4)*uPgPow*.035/(dc*dc+.02)*smoothstep(1.,.2,dc)+tint*.05*fr;
        /* the electrode */
        if(te<1e8&&te>0.){ vec3 en=normalize(ro+rd*te); float m=.6+.4*sin(en.x*23.+T*3.)*sin(en.y*19.-T*2.)*sin(en.z*21.); col+=uPgCo*(1.5+m)*uPgPow*1.4+uPgIn*.8; }
        col*=u_plBright;
        /* the glass: a thin shell, a Fresnel reflection of the world (the sky cube map) and a little of the discharge's own colour */
        col+=(skyC(reflect(V,n),1.)*.6/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)))+tint*.08)*fr*u_plGlass;
        gEm=col; return vec4(0.,0.,0.,clamp(fr*.6*u_plGlass+.06,0.,1.)); }` }, { plGas: { v: 'Classic', options: Object.keys(GE_PG_GASES), label: 'Plasma: Gas' }, plStorm: [.2, 0, 1, .01, 'Plasma: Storm'], plHalo: [1, .2, 3, .01, 'Plasma: Halo'], plCore: [1, .3, 3, .01, 'Plasma: Core width'],
  plBright: [1, .2, 3, .01, 'Plasma: Brightness'], plGlass: [1, 0, 2, .01, 'Plasma: Glass reflection'] }, { frame(S, dt, V, P, push) {
    const X = GE_PG, R = geRnd, w = gePgWave;
    dt = Math.min(dt, .05);
    if (!S.F) {
      S.F = [];
      for (let i = 0; i < X.MAX; i++) {
        const y = 1 - (i + .5) / X.MAX * 1.8, a = i * 2.39996, r = Math.sqrt(1 - y * y), e = [Math.cos(a) * r, y, Math.sin(a) * r]; /* spread over the globe, as if it had been running a while */
        S.F.push({ end: e, vel: [0, 0, 0], root: e.slice(), side: V3.nrm([R() - .5, R() - .5, R() - .5]), s: Array.from({ length: 16 }, () => R()), life: R() * 8, span: 2.5 + R() * 8, shown: 1, strike: 0, dying: false, bright: 0, width: 1, heat: 0, line: Array.from({ length: X.MAIN }, () => [0, 0, 0]) });
      }
      S.t = 0;
      S.fr = 0;
      S.tips = new Float32Array(X.MAX * 4);
    }
    S.t += dt;
    S.fr++;
    const T = S.t, F = S.F, storm = V.plStorm;
    const count = Math.min(X.MAX, Math.round(X.MAX * .62 * (.5 + storm * .5) * (.88 + .12 * Math.sin(T * .11 + 1.3) * Math.sin(T * .07)))), speed = .35 + storm * .7, sway = .055 + storm * .05;
    for (let i = 0; i < X.MAX; i++) {
      const f = F[i], s = f.s;
      /* life: drifts up and dies near the top, strikes again lower down */
      if (i >= count)
        f.shown = Math.max(0, f.shown - dt * 2);
      else {
        f.life += dt;
        if (!f.dying && (f.life > f.span || f.end[1] > .85))
          f.dying = true;
        if (f.dying) {
          f.shown -= dt * 1.6;
          if (f.shown <= 0) {
            f.dying = false;
            f.life = 0;
            f.span = 2.5 + R() * 8;
            const y = -.85 + R() * 1.2, a = R() * Math.PI * 2, r = Math.sqrt(1 - y * y);
            f.end = [Math.cos(a) * r, y, Math.sin(a) * r];
            f.root = f.end.slice();
            f.vel = [0, 0, 0];
            f.strike = 1;
          }
        }
        else
          f.shown = Math.min(1, f.shown + dt * 14);
      }
      f.strike *= Math.exp(-dt * 9);
      if (f.shown <= 0) {
        f.bright = 0;
        continue;
      }
      /* the foot slides over the glass: its own lazy push, a rise with the hot gas, kept apart from its neighbours */
      const e = f.end, v = f.vel, a = [w(s, 0, .3, T * .3 * speed), w(s, 3, .7, T * .3 * speed), w(s, 6, 1.1, T * .3 * speed)].map(x => x * .6 * speed);
      a[1] += .16 * speed;
      for (let j = 0; j < count; j++) {
        if (j === i || F[j].shown <= 0)
          continue;
        const b = V3.sub(e, F[j].end), d2 = V3.dot(b, b);
        if (d2 > .5)
          continue;
        const k = .012 * F[j].shown / (d2 * d2 + .002);
        for (let q = 0; q < 3; q++)
          a[q] += b[q] * k;
      }
      for (let q = 0; q < 3; q++) {
        v[q] += a[q] * dt;
        v[q] *= Math.exp(-dt * 2.2);
      }
      const most = .35 + storm * .25, vl = Math.hypot(v[0], v[1], v[2]);
      if (vl > most)
        for (let q = 0; q < 3; q++)
          v[q] *= most / vl;
      for (let q = 0; q < 3; q++)
        e[q] += v[q] * dt;
      const en = V3.nrm(e);
      e[0] = en[0];
      e[1] = en[1];
      e[2] = en[2];
      const vd = V3.dot(v, e);
      for (let q = 0; q < 3; q++)
        v[q] -= e[q] * vd;
      /* the root on the electrode trails the foot, so the line leaves at a slant and curves */
      const rb = V3.nrm([w(s, 9, .2, T * .35), w(s, 12, .5, T * .35), w(s, 1, .9, T * .35)].map((x, q) => x * .45 + e[q])), lk = 1 - Math.exp(-dt * 1.2);
      f.root = V3.nrm(f.root.map((x, q) => x + (rb[q] - x) * lk));
      const flicker = .93 + .07 * (Math.sin(S.fr * 12.9898 + i * 78.233) * 43758.5453 % 1) + .05 * Math.sin(T * (1.7 + s[14]) + s[13] * 40);
      f.bright = f.shown * Math.abs(flicker) * (1 + f.strike * 1.4);
      f.width = .85 + s[15] * .3;
      f.heat = Math.min(1, f.strike * .5);
      /* its line: out of the ball, slerping over onto the glass, undulating */
      const u0 = V3.nrm(V3.crs(e, f.side)), w0 = V3.crs(e, u0), ang = Math.acos(Math.max(-1, Math.min(1, V3.dot(f.root, e)))), sn = Math.sin(ang);
      for (let n = 0; n < X.MAIN; n++) {
        const u = n / (X.MAIN - 1), x = Math.pow(u, 1.35) * .65 + u * u * (3 - 2 * u) * .35, fr = x * .35 + x * x * (3 - 2 * x) * .65;
        let d;
        if (ang < 1e-4)
          d = e;
        else {
          const A = Math.sin((1 - fr) * ang) / sn, B = Math.sin(fr * ang) / sn;
          d = [f.root[0] * A + e[0] * B, f.root[1] * A + e[1] * B, f.root[2] * A + e[2] * B];
        }
        const r = X.CORE * .8 + (X.INNER - X.CORE * .8) * x, env = Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.02)), .8), amt = sway * env * (.5 + r), writhe = amt * .45 * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(T * (.25 + s[9] * .3) + s[10] * 20), 2));
        const ku = w(s, 2, x * 1.6, T * speed * .45) * amt * 1.25 + Math.sin(x * (7 + s[11] * 4) - T * (1.4 + s[12]) + s[13] * 9) * writhe, kw = w(s, 5, x * 1.6, T * speed * .42) * amt * 1.25 + Math.sin(x * (6 + s[12] * 4) + T * (1.2 + s[11]) + s[14] * 9) * writhe + .0012 * env * Math.sin(x * 23 + T * 11 + s[7] * 30);
        const L = f.line[n];
        for (let q = 0; q < 3; q++)
          L[q] = d[q] * r + u0[q] * ku + w0[q] * kw;
      }
    }
    /* the strips: the example's two ribbon passes (halo 28 px wide in the gas colours, core 1.6 px white-hot), widths in the object's own space */
    const g = (GE_PG_GASES[V.plGas] || GE_PG_GASES.Classic).map(hex2lin), inner = g[0], outer = g[1], core = g[2], o = Predator.R.entities.orb, eye = Predator.R.frame.eye || [0, 0, 0];
    const px = o && o.c ? 1.2 / (typeof rh === 'number' && rh > 0 ? rh : 540) * Math.hypot(eye[0] - o.c[0], eye[1] - o.c[1], eye[2] - o.c[2]) / (o.s || 1) : .004, hw = .1 * V.plHalo, cw = Math.max(px * 2.2, .011) * V.plCore;
    const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], sm = (a, b, x) => {
      x = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return x * x * (3 - 2 * x);
    };
    const hcol = u => mix3(inner, outer, sm(.3, 1, u)), ccol = (u, ht) => mix3(mix3(core, mix3(inner, outer, sm(.6, 1, u)), .25), [1, .97, 1], ht * .6);
    let power = 0;
    const tips = S.tips, B = V.plBright;
    for (let i = 0; i < X.MAX; i++) {
      const f = F[i], bb = f.shown > 0 ? f.bright * .5 : 0;
      power += bb;
      tips[i * 4] = f.end[0];
      tips[i * 4 + 1] = f.end[1];
      tips[i * 4 + 2] = f.end[2];
      tips[i * 4 + 3] = bb;
      if (f.shown <= 0 || !f.bright)
        continue;
      const L = f.line, N = X.MAIN;
      for (let n = 0; n < N - 1; n++) {
        const u = (n + .5) / (N - 1), tp = Math.min(1, u * 8) * (1 - .5 * u * u), br = f.bright * B * (u > .97 ? .6 : 1);
        push(L[n], L[n + 1], hw * f.width * tp, hcol(n / (N - 1)), hcol((n + 1) / (N - 1)), br * .16, false);
        push(L[n], L[n + 1], cw * f.width * tp, ccol(n / (N - 1), f.heat), ccol((n + 1) / (N - 1), f.heat), br * .9, false);
      }
      /* a forked twig at the tip, fizzing and re-forming */
      for (let b = 0; b < 2; b++) {
        const seed = Math.floor(T * 6 + i * 3 + b) * 1.7, st = L[Math.floor(N * (.72 + .1 * b))], e = f.end, dir = V3.nrm(V3.sub(e, st)), to = V3.nrm([e[0] + Math.sin(seed * 12.9) * .12, e[1] + Math.sin(seed * 78.2) * .12, e[2] + Math.sin(seed * 37.7) * .12]);
        let pv = st;
        for (let n = 1; n < 6; n++) {
          const x = n / 5, k = Math.sin(Math.PI * x) * .02, q = [st[0] + (to[0] * X.INNER - st[0]) * x + dir[0] * k, st[1] + (to[1] * X.INNER - st[1]) * x + dir[1] * k, st[2] + (to[2] * X.INNER - st[2]) * x + dir[2] * k];
          push(pv, q, cw * f.width * .6, ccol(.8, f.heat), ccol(1, f.heat), f.bright * B * .3, false);
          pv = q;
        }
      }
    }
    S.pow = .6 + Math.min(power / 12, 1.4);
    S.gas = g;
    /* the globe lights the world round it in its gas colour (the example lights its dark room the same way) */
    const tint = mix3(inner, outer, .5), lp = 26 * S.pow * B * (.25 + .75 * geFxdDark());
    S.lights = [{ p: [0, 0, 0], c: [tint[0] * lp, tint[1] * lp, tint[2] * lp], r: 9 }];
  },
  uni(S, V) {
    const g = S.gas || GE_PG_GASES.Classic.map(hex2lin);
    return { uPgIn: g[0], uPgOut: g[1], uPgCo: g[2], uPgTips: { v4: S.tips || new Float32Array(160) }, uPgPow: S.pow || 1 };
  } });
