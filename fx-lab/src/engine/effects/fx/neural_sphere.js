/* Predator Engine · the effect object · Neural sphere (firing nodes) (effects/fx/neural_sphere.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Neural Sphere (new_effects36, example id neural_sphere): dark glossy balls on an icosphere lattice joined by thin links; nodes fire, pulses
   run along the links and fire neighbours after a pause, and every few seconds a burst cascades across the sphere; firing nodes light the balls round them.
   Controls: the example's own, by its names, ranges and defaults (Lattice detail, Sphere radius, Node size, Jitter, Spin, Sparks / s, Propagation, Chain length,
   Pulse speed, Fade, Refractory, Burst every, Burst reach, the four colours, Glow, Gloss, Links, Pulses, Light pools). Command: neural.burst (the example's button).
   Engine systems: the firing graph runs here on the CPU exactly as the example's does (an event queue), and the nodes go to the shader in a texture made by the
   texture manager (the example keeps its node list in a float texture too); the balls are lit by the engine (sun through the shadow map, lamps, spot light, light
   probes, sky cube; effects/fx/_glsl_fxc.js); the links are the effect object's glowing strips (one draw); fog and the emissive layer through the system's wrapper
   (the firing light goes to the bloom, the lit balls do not); the light the firing nodes pool on the ground is a light manager light (Light pools). */
function geNsIco(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => V3.nrm(v));
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const mid = {}, M = (a, b) => {
      const k = a < b ? a + '_' + b : b + '_' + a;
      if (mid[k] == null) {
        mid[k] = V.length;
        V.push(V3.nrm([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]));
      }
      return mid[k];
    };
    const NF = [];
    for (const [a, b, c] of F) {
      const ab = M(a, b), bc = M(b, c), ca = M(c, a);
      NF.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    F = NF;
  }
  const E = new Set(), edges = [];
  for (const f of F)
    for (let j = 0; j < 3; j++) {
      const a = f[j], b = f[(j + 1) % 3], k = a < b ? a * 1e5 + b : b * 1e5 + a;
      if (!E.has(k)) {
        E.add(k);
        edges.push([Math.min(a, b), Math.max(a, b)]);
      }
    }
  return { V, edges };
}
const GE_NS_K = .65; /* one unit of the example (its sphere radius 1.2) is this much of the object's radius: the default sphere comes to .78 */
geOrbFxC({ name: 'Neural sphere (firing nodes)', from: 'Neural Sphere (new_effects36)', blend: 'premul', pad: 1.45, core: 1.1, halo: .22, glsl: `${GE_FXC_GLSL}
      /* ported from Neural Sphere (its NS_BALL_FS and NS_LIGHTS): each ball is a glossy dark sphere; every firing node lights the balls round it (its level squared,
         falling with the square of the distance); a firing ball turns from the glow colour to the hot one. uNsD: rows 0 to 2 = the nodes (place, firing level),
         row 3 = the pulses in flight (place, strength). */
      uniform highp sampler2D uNsD; uniform vec4 uNsN;   /* nodes, pulses, ball radius, pulse radius (the object's units) */
      vec3 nqLight(vec3 p,vec3 n){ vec3 acc=vec3(0.); int nn=int(uNsN.x+.5); float k2=${(1 / (GE_NS_K * GE_NS_K)).toFixed(4)};
        for(int i=0;i<768;i++){ if(i>=nn) break; vec4 q=texelFetch(uNsD,ivec2(i&255,i>>8),0); if(q.w<.03) continue; vec3 d=q.xyz-p; float r2=dot(d,d); if(r2<1e-5) continue; acc+=q.w*q.w*max(dot(n,d)*inversesqrt(r2),0.)/(r2*k2*9.+.04); }
        return mix(nsGlowC,nsHotC,.3)*acc*nsGlow*.08; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float tb=1e9, act=0., rad=1.; vec3 cen=vec3(0.); int nn=int(uNsN.x+.5), np=int(uNsN.y+.5);
        for(int i=0;i<768;i++){ if(i>=nn) break; vec4 q=texelFetch(uNsD,ivec2(i&255,i>>8),0); vec3 oc=ro-q.xyz; float br=uNsN.z*(1.+q.w*.08), b=dot(oc,rd), h=b*b-dot(oc,oc)+br*br; if(h<0.) continue; float tt=-b-sqrt(h); if(tt>0.&&tt<tb){ tb=tt; cen=q.xyz; act=q.w; rad=br; } }
        for(int i=0;i<256;i++){ if(i>=np) break; vec4 q=texelFetch(uNsD,ivec2(i,3),0); vec3 oc=ro-q.xyz; float b=dot(oc,rd), h=b*b-dot(oc,oc)+uNsN.w*uNsN.w; if(h<0.) continue; float tt=-b-sqrt(h); if(tt>0.&&tt<tb){ tb=tt; cen=q.xyz; act=q.w; rad=uNsN.w; } }
        if(tb>1e8) return vec4(0.);
        vec3 x=ro+rd*tb, nl=(x-cen)/rad, nw=fcW(nl), vd=fcW(rd); float nv=max(dot(nw,-vd),0.), fr=.04+.96*pow(1.-nv,5.), a=min(act,1.), sm=smoothstep(.02,.5,a);
        vec3 L=nqLight(x,nl), kH=normalize(normalize(vec3(-.5,1.,.6))-vd), lit=(fcPbr(fcPos(x),nw,vd,nsBaseC,.2,0.,nsGloss)+(uAmbS+uSunC*.15+.05)*pow(max(dot(nw,kH),0.),90.)*.9*nsGloss)*(1.-sm);   /* Gloss: the example's own highlight from above, as bright as the sky is, besides the engine's sun */
        vec3 glow=(nsBaseC*8.*L*(1.-a)+mix(nsGlowC,nsHotC,.4)*L*fr*2.)*(1.-sm)+mix(nsGlowC,nsHotC,smoothstep(.2,.9,a))*nsGlow*max(act,a)*(.6+.4*pow(nv,.5))*sm;
        fcDone(glow,lit); return vec4(0.,0.,0.,1.); }` }, [['nsDetail', [2, 1, 3, 1, 'Neural: Lattice detail']], ['nsRadius', [1.2, .6, 2, .01, 'Neural: Sphere radius']], ['nsBall', [.085, .03, .16, .001, 'Neural: Node size']], ['nsJitter', [.04, 0, .2, .005, 'Neural: Jitter']], ['nsSpin', [.12, -1, 1, .005, 'Neural: Spin']],
  ['nsSparks', [2.2, 0, 12, .05, 'Neural: Sparks / s']], ['nsSpread', [.45, 0, 1, .01, 'Neural: Propagation']], ['nsHops', [2, 0, 6, 1, 'Neural: Chain length']], ['nsSpeed', [2.2, .3, 8, .05, 'Neural: Pulse speed']], ['nsDecay', [3.2, .5, 10, .05, 'Neural: Fade']],
  ['nsRefract', [.45, 0, 2, .01, 'Neural: Refractory (s)']], ['nsBurst', [4, 0, 15, .1, 'Neural: Burst every (s)']], ['nsBurstHops', [5, 1, 10, 1, 'Neural: Burst reach']],
  ['nsGlowC', { type: 'color', v: '#4f8dff', label: 'Neural: Glow colour' }], ['nsHotC', { type: 'color', v: '#f2f7ff', label: 'Neural: Hot colour' }], ['nsGlow', [4, 0, 12, .1, 'Neural: Glow']], ['nsBaseC', { type: 'color', v: '#0c0d11', label: 'Neural: Node colour' }],
  ['nsGloss', [1, 0, 3, .05, 'Neural: Gloss']], ['nsLineC', { type: 'color', v: '#7f9cc8', label: 'Neural: Link colour' }], ['nsLine', [1, 0, 4, .05, 'Neural: Links']], ['nsPulse', [1, 0, 3, .05, 'Neural: Pulses']], ['nsPool', [1, 0, 4, .05, 'Neural: Light pools']]], { st: { L: null, built: 0, jit: -1, tt: 0, rot: 0, nextBurst: 2, queue: [], pulses: [], tex: null, sum: 0, cmd: false, want: false },
  build(det, jit) {
    const st = this.st, g = geNsIco(det), n = g.V.length;
    let s = 11;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    st.L = g.V.map(v => {
      const j = 1 + (r() - .5) * 2 * jit;
      return [v[0] * j, v[1] * j, v[2] * j];
    });
    st.edges = g.edges;
    st.nb = g.V.map(() => []);
    g.edges.forEach(([a, b]) => {
      st.nb[a].push(b);
      st.nb[b].push(a);
    });
    st.n = n;
    st.act = new Float32Array(n);
    st.last = new Float32Array(n).fill(-99);
    st.queue = [];
    st.pulses = [];
    st.W = new Float32Array(n * 3);
    st.built = det;
    st.jit = jit;
  },
  /* the example's fire(): a node fires unless it fired within the refractory time, and sends a pulse down each link with probability spread */
  fire(i, hops, spread, t, refract, speed, radius) {
    const st = this.st;
    if (t - st.last[i] < refract)
      return;
    st.last[i] = t;
    st.act[i] = 1;
    if (hops <= 0)
      return;
    for (const j of st.nb[i]) {
      if (Math.random() > spread)
        continue;
      const a = st.L[i], b = st.L[j], dur = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius / speed;
      st.queue.push({ j, at: t + dur, hops: hops - 1, spread });
      if (st.pulses.length < 256)
        st.pulses.push({ a: i, b: j, t0: t, dur });
    }
  },
  frame(X) {
    const st = this.st, det = Math.round(X.v('nsDetail')), jit = X.v('nsJitter');
    if (!st.L || st.built !== det || st.jit !== jit)
      this.build(det, jit);
    if (!st.cmd && Predator.R.commands && Predator.R.commands.on) {
      st.cmd = true;
      Predator.R.commands.on('neural.burst', () => {
        st.want = true;
        return 'burst';
      }, 'Neural sphere (effect object): fire a burst now');
    }
    const dt = Math.max(0, Math.min(X.dt, .1)), radius = X.v('nsRadius'), speed = X.v('nsSpeed'), refr = X.v('nsRefract'), hops = Math.round(X.v('nsHops')), spread = X.v('nsSpread'), be = X.v('nsBurst');
    st.tt += dt;
    st.rot += dt * X.v('nsSpin');
    const T = st.tt, n = st.n;
    let k = X.v('nsSparks') * dt;
    while (k > 0) {
      if (Math.random() < Math.min(k, 1))
        this.fire((Math.random() * n) | 0, hops, spread, T, refr, speed, radius);
      k -= 1;
    }
    if (st.want || (be > 0 && T > st.nextBurst)) {
      st.want = false;
      this.fire((Math.random() * n) | 0, Math.round(X.v('nsBurstHops')), 1, T, 0, speed, radius);
      st.nextBurst = T + Math.max(be, .1) * (.6 + Math.random() * .8);
    }
    const q = st.queue;
    st.queue = [];
    for (const e of q) {
      if (e.at <= T)
        this.fire(e.j, e.hops, e.spread, T, refr, speed, radius);
      else
        st.queue.push(e);
    }
    const f = Math.exp(-dt * X.v('nsDecay'));
    let sum = 0;
    for (let i = 0; i < n; i++) {
      st.act[i] *= f;
      sum += st.act[i] * st.act[i];
    }
    st.sum = sum;
    st.pulses = st.pulses.filter(p => T - p.t0 < p.dur);
    /* places in the object's own space (the lattice turns by Spin), into the texture; the links as glowing strips, each end lit by its node */
    const Tx = st.tex || (st.tex = geOrbTexC('effect object: neural sphere nodes', 256, 4)), D = Tx.data, c = Math.cos(st.rot), s = Math.sin(st.rot), R = radius * GE_NS_K, W = st.W;
    for (let i = 0; i < n; i++) {
      const v = st.L[i], x = (c * v[0] + s * v[2]) * R, z = (-s * v[0] + c * v[2]) * R, y = v[1] * R;
      W[i * 3] = x;
      W[i * 3 + 1] = y;
      W[i * 3 + 2] = z;
      D[i * 4] = x;
      D[i * 4 + 1] = y;
      D[i * 4 + 2] = z;
      D[i * 4 + 3] = Math.min(1, st.act[i]);
    }
    const pk = 1.5 * X.v('nsPulse');
    let np = 0;
    for (const p of st.pulses) {
      if (np >= 256)
        break;
      const u = Math.min(1, (T - p.t0) / p.dur), a = p.a * 3, b = p.b * 3, o = (768 + np) * 4;
      D[o] = W[a] + (W[b] - W[a]) * u;
      D[o + 1] = W[a + 1] + (W[b + 1] - W[a + 1]) * u;
      D[o + 2] = W[a + 2] + (W[b + 2] - W[a + 2]) * u;
      D[o + 3] = pk;
      np++;
    }
    const lc = X.v('nsLineC'), gc = X.v('nsGlowC'), li = X.v('nsLine') * .12, gi = X.v('nsGlow') * .5, hw = .011 * Math.min(1.6, Math.max(.6, R / .78));
    if (li > 0 || gi > 0)
      for (const [a, b] of st.edges) {
        const aa = st.act[a], ab = st.act[b], ga = gi * aa * aa, gb = gi * ab * ab, ia = li + ga, ib = li + gb; /* a strip's two ends carry a colour each; its strength is one number */
        X.seg([W[a * 3], W[a * 3 + 1], W[a * 3 + 2]], [W[b * 3], W[b * 3 + 1], W[b * 3 + 2]], hw, [0, 1, 2].map(i => (lc[i] * li + gc[i] * ga) / Math.max(ia, 1e-4) * ia / Math.max(ia, ib, 1e-4)), [0, 1, 2].map(i => (lc[i] * li + gc[i] * gb) / Math.max(ib, 1e-4) * ib / Math.max(ia, ib, 1e-4)), Math.max(ia, ib), 0);
      }
    return { uNsD: Tx.put(), uNsN: [n, np, X.v('nsBall') * GE_NS_K, X.v('nsBall') * .38 * GE_NS_K] };
  },
  /* Light pools: the firing nodes' light on the ground, one light at the sphere, as strong as the nodes firing now */
  light(X) {
    const st = this.st, O = X.orb, s = O.s || 1, g = X.v('nsGlowC'), h = X.v('nsHotC'), k = 6 * s * st.sum * X.v('nsGlow') / 4 * X.v('nsPool');
    if (!(k > .01))
      return null;
    return [{ p: O.c, c: [0, 1, 2].map(i => (g[i] * .7 + h[i] * .3) * k), r: s * 9 + 6 }];
  } });
