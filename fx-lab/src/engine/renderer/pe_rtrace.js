/* =====================================================================
   Predator Engine · renderer · software ray tracing (renderer/pe_rtrace.js): class RayTraceSystem (RTrace). Super tier only, off by default.
   WebGL2 has no ray-tracing hardware path, so the rays are worked out in the fragment shader against a stand-in of the world that fits in a few uniforms:
   the land     the height map texture (the same one the ground is drawn from, GameEngine.T; its CPU copy is GameEngine.HW), marched with steps that grow
          with the height above the ground and one linear refinement at the crossing; standing water counts as a flat top (ground + water depth)
   the objects  up to 12 ellipsoids (the nearest rocks from Rocks.list by their collision ellipsoid, the sea props, the floating spheres and the effect
          object) and up to 6 oriented boxes (floating boxes, the car, the boat), picked round the camera a few times a second on the CPU
   Two uses:
   (a) reflections   the reflection pass (renderer/pe_ssr.js) sends the rays its screen march lost (the hit is off screen or hidden) here; a hit is lit
             from the baked ground colour (or the object's colour), the sun with the shadow maps, the sky light and the haze. Setting rtRefl.
   (b) sun shadows   one ray from each pixel toward the sun with a penumbra that widens with distance (setting rtShadow), and ambient occlusion from the
     and AO        height map and the objects round the pixel (setting rtAo). Worked out at half size, blurred with the ambient-occlusion blur, multiplied
             into the scene before the glows and the water. A shadow the shadow maps already drew is not darkened twice.
   Not traced: trees, plants, buildings and the real triangles of anything (see "WebGPU only" in the v185 notes: a compute-built BVH over the meshes).
   Settings (group Reflections): rtRefl, rtShadow, rtAo, rtSteps, rtDist, rtSoft, rtAoR. Command: rtrace. Cost: Super tier only; see the pass times.
   ===================================================================== */
const GE_RT_NE = 12, GE_RT_NB = 6;
/* the tracer (geometry only). The shader that includes it declares uT, uW (height map, water map) and uS (world size, in GE_COMMON) and FXR.refl.glsl.isect. */
const GE_RT_GLSL = `
  uniform vec4 uRtE[${GE_RT_NE * 3}]; uniform vec4 uRtB[${GE_RT_NB * 5}]; uniform vec4 uRtK,uRtK2;   /* uRtK: ellipsoids, boxes, march steps, reach (m) | uRtK2: highest ground, cell size, 0, 0 */
  float rtH(vec2 xz){ vec2 u=xz/uS+.5; return textureLod(uT,u,0.).r+max(textureLod(uW,u,0.).r,0.); }
  bool rtIn(vec2 xz){ vec2 u=abs(xz)/uS; return max(u.x,u.y)<.498; }
  /* the land (and standing water): distance to the first crossing, or -1 */
  float rtLand(vec3 ro,vec3 rd,float tmax){ float t=.35, pt=0., ph=.3; int N=int(uRtK.z);
    for(int i=0;i<96;i++){ if(i>=N||t>tmax) break; vec3 q=ro+rd*t; if(!rtIn(q.xz)||(q.y>uRtK2.x&&rd.y>=0.)) return -1.; float h=q.y-rtH(q.xz);
      if(h<0.) return mix(pt,t,clamp(ph/max(ph-h,1e-4),0.,1.)); pt=t; ph=h; t+=max(.45+t*.025,h*.45); }
    return -1.; }
  vec3 rtLandN(vec2 xz){ float e=uRtK2.y; return normalize(vec3(rtH(xz-vec2(e,0.))-rtH(xz+vec2(e,0.)),2.*e,rtH(xz-vec2(0.,e))-rtH(xz+vec2(0.,e)))); }
  float rtEll(vec3 ro,vec3 rd,vec3 c,vec3 ir,out vec3 n){ vec3 o=(ro-c)*ir, d=rd*ir; float a=dot(d,d), b=dot(o,d), cc=dot(o,o)-1., h=b*b-a*cc; if(h<0.||cc<.12) return -1.;   /* a ray that starts on or in the stand-in belongs to that object: no hit */
    float t=(-b-sqrt(h))/a; if(t<0.) return -1.; n=normalize((o+d*t)*ir); return t; }
  mat3 rtBoxM(int i){ vec3 ax=uRtB[i*5+2].xyz, ay=uRtB[i*5+3].xyz; return mat3(ax,ay,cross(ax,ay)); }
  /* the nearest thing along the ray: distance (or -1), its normal, its colour, and what it is (0 land, 1 an object, 3 water) */
  float rtScene(vec3 ro,vec3 rd,float tmax,out vec3 n,out vec3 alb,out float kind){ float t=rtLand(ro,rd,tmax); kind=0.; n=vec3(0.,1.,0.); alb=vec3(-1.);
    if(t>0.){ vec3 q=ro+rd*t; if(textureLod(uW,q.xz/uS+.5,0.).r>.06) kind=3.; else n=rtLandN(q.xz); } else t=1e9;
    int ne=int(uRtK.x), nb=int(uRtK.y); vec3 nn;
    for(int i=0;i<${GE_RT_NE};i++){ if(i>=ne) break; float tt=rtEll(ro,rd,uRtE[i*3].xyz,uRtE[i*3+1].xyz,nn); if(tt>0.&&tt<t){ t=tt; n=nn; alb=uRtE[i*3+2].rgb; kind=1.; } }
    for(int i=0;i<${GE_RT_NB};i++){ if(i>=nb) break; mat3 M=rtBoxM(i); vec3 o=(ro-uRtB[i*5].xyz)*M, hb=uRtB[i*5+1].xyz; if(all(lessThan(abs(o),hb*1.06+.05))) continue;
      float tt=fxrBox(o,rd*M,hb,nn); if(tt>0.&&tt<t){ t=tt; n=M*nn; alb=uRtB[i*5+4].rgb; kind=1.; } }
    return t<tmax?t:-1.; }
  /* how much of the sun reaches p: 0 behind the land or an object, a penumbra that widens with the distance to what casts it (k: larger = sharper) */
  float rtSun(vec3 ro,vec3 rd,float tmax,float k){ float res=1., t=.5; int N=int(uRtK.z);
    for(int i=0;i<96;i++){ if(i>=N||t>tmax) break; vec3 q=ro+rd*t; if(!rtIn(q.xz)||q.y>uRtK2.x) break; float h=q.y-rtH(q.xz); if(h<0.) return 0.; res=min(res,k*h/t); t+=max(.5+t*.03,h*.5); }
    int ne=int(uRtK.x), nb=int(uRtK.y); vec3 nn;
    for(int i=0;i<${GE_RT_NE};i++){ if(i>=ne) break; vec3 ir=uRtE[i*3+1].xyz, o=(ro-uRtE[i*3].xyz)*ir, d=rd*ir; float dl=length(d); d/=dl; float cc=dot(o,o)-1.; if(cc<.2) continue;   /* the pixel's own rock */
      float b=dot(o,d), h=b*b-cc, tt=-b-sqrt(max(h,0.)); if(tt<0.) continue; res=min(res,smoothstep(0.,1.,2.5*k*(sqrt(max(0.,1.-h))-1.)/max(tt,1e-3))); }
    for(int i=0;i<${GE_RT_NB};i++){ if(i>=nb) break; mat3 M=rtBoxM(i); vec3 o=(ro-uRtB[i*5].xyz)*M, hb=uRtB[i*5+1].xyz; if(all(lessThan(abs(o),hb*1.1+.08))) continue; if(fxrBox(o,rd*M,hb,nn)>0.) res=0.; }
    return clamp(res,0.,1.); }
  /* ambient occlusion from the stand-in world: the land rising above the pixel's own plane on four sides, and the objects beside it */
  float rtOcc(vec3 p,vec3 n,float r,float ang){ float occ=0.; vec3 tx=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), ty=cross(n,tx);
    if(rtIn(p.xz)) for(int i=0;i<4;i++){ float a=ang+float(i)*1.5708; vec3 q=p+(tx*cos(a)+ty*sin(a))*r+n*.05; occ+=clamp((rtH(q.xz)-q.y)/r,0.,1.)*.25; }
    int ne=int(uRtK.x), nb=int(uRtK.y);
    for(int i=0;i<${GE_RT_NE};i++){ if(i>=ne) break; vec3 ir=uRtE[i*3+1].xyz, o=(uRtE[i*3].xyz-p)*ir; float dd=dot(o,o); if(dd<1.25) continue; vec3 w=normalize(o/ir); occ+=max(dot(n,w),0.)/dd*smoothstep(16.,4.,dd); }
    for(int i=0;i<${GE_RT_NB};i++){ if(i>=nb) break; mat3 M=rtBoxM(i); vec3 o=(p-uRtB[i*5].xyz)*M, hb=uRtB[i*5+1].xyz, e=max(abs(o)-hb,0.); float dd=dot(e,e); if(dd<.0004) continue; vec3 w=-normalize(M*(sign(o)*e));
      float rr=min(hb.x,min(hb.y,hb.z))+.3; occ+=max(dot(n,w),0.)*rr*rr/(rr*rr+dd*2.)*smoothstep(rr*rr*6.,rr*rr,dd)*.7; }
    return clamp(occ,0.,1.); }`;
/* lighting a hit (for reflections). The shader that includes it declares uMac / uMacD (the baked ground colour) and a sky function ssrSky(dir, blur). */
const GE_RT_SHADE = `
  vec3 rtAlb(vec3 q,vec3 n){ if(uMacD.z>.5){ vec3 m=textureLod(uMac,q.xz/uS+.5,1.).rgb; return m*m; }
    return mix(mix(vec3(.11,.17,.06),vec3(.5,.44,.3),smoothstep(3.,.4,q.y)),vec3(.25,.23,.21),smoothstep(.75,.55,n.y)); }
  vec3 rtShade(vec3 q,vec3 n,vec3 alb,float kind,vec3 rd,float t){ if(alb.r<0.) alb=rtAlb(q,n);
    if(kind>2.5){ vec3 r2=reflect(rd,n); r2.y=abs(r2.y)+.02; float F=.02+.98*pow(1.-max(dot(n,-rd),0.),5.);
      return geFog(mix(vec3(.015,.06,.075)*(uSunC*max(uSunL.y,0.)*.35+uAmbS*.6)*uExp,ssrSky(normalize(r2),1.),F),rd,t); }
    int ci; float sh=geShadow(q,n,ci), nl=max(dot(n,uSunL),0.); return geFog(alb*(uSunC*nl*sh+mix(uAmbG,uAmbS,n.y*.5+.5))*uExp,rd,t); }`;
const GE_RTSH_FS = () => GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${FXR.refl.glsl.isect} uniform sampler2D uGC,uGN,uT,uW; uniform float uHasN; uniform vec4 uRtS;   /* uRtS: sun shadow on, AO strength, penumbra sharpness, how far (m) */
  uniform vec2 uRtA;   /* AO radius (m), shadow strength */
  ${GE_RT_GLSL}
  vec3 posAt(vec2 uv,out float d){ d=textureLod(uGC,uv,0.).a; vec2 sp=uv*2.-1.; vec3 rd=normalize(uCamF*uZoom+uCR*sp.x*uAspect+uCU*sp.y); return uEye+rd*d; }
  void main(){ float d0; vec3 p=posAt(vUv,d0); if(d0>uRtS.w){ o0=vec4(1.,d0,0.,1.); return; }
    vec3 n; if(uHasN>.5){ vec4 nn=textureLod(uGN,vUv,0.); n=nn.a>.5?geOctD(nn.xy):normalize(cross(dFdx(p),dFdy(p))); } else n=normalize(cross(dFdx(p),dFdy(p)));
    if(dot(n,uEye-p)<0.) n=-n; float f=1., fade=smoothstep(uRtS.w,uRtS.w*.7,d0);
    if(uRtS.x>.5&&uSunL.y>.02){ float nl=dot(n,uSunL); if(nl>0.){ float rt=rtSun(p+n*(.1+d0*.006)+uSunL*.05,uSunL,uRtK.w,uRtS.z); if(rt<.999){ int ci; float sm=geShadow(p,n,ci);
        float a=dot(mix(uAmbG,uAmbS,n.y*.5+.5),vec3(.3,.6,.1)), dl=dot(uSunC,vec3(.3,.6,.1))*nl; f=mix(1.,(a+min(rt,sm)*dl)/max(a+sm*dl,1e-4),uRtA.y*fade); } } }   /* the scene already holds the shadow maps' shadow: only what the ray adds darkens it */
    if(uRtS.y>0.){ float ang=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.2832; f*=1.-uRtS.y*.75*fade*rtOcc(p,n,uRtA.x,ang); }
    o0=vec4(f,d0,0.,1.); }`;
const GE_RTSH_BLUR = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; uniform vec2 uDir;
  void main(){ vec2 c=texture(uA,vUv).rg; float s=c.r, w=1.; for(int i=1;i<=3;i++){ for(int k=-1;k<=1;k+=2){ vec2 q=texture(uA,vUv+uDir*float(i*k)).rg; float ww=exp(-abs(q.g-c.g)/max(c.g*.03,.05))*(1.-float(i)*.2); s+=q.r*ww; w+=ww; } } o0=vec4(s/w,c.g,0.,1.); }`;
const GE_RTSH_APPLY = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; void main(){ o0=vec4(vec3(texture(uA,vUv).r),1.); }`;
class RayTraceSystem extends PESystem {
  static key = 'rtrace';
  static needs = ['tiers'];
  constructor() {
    super('renderer.rtrace', { label: 'Software ray tracing: height map and object stand-ins (Super tier)', file: 'renderer/pe_rtrace.js', groups: ['Reflections'], isOn: P => !!(P.rtRefl || P.rtShadow || P.rtAo) });
    this.E = new Float32Array(GE_RT_NE * 3 * 4);
    this.B = new Float32Array(GE_RT_NB * 5 * 4);
    this.ne = 0;
    this.nb = 0;
    this.at = -99;
    this.hmax = 0;
    this.hGen = null;
    this.p = null;
    this.A = null;
    this.Bt = null;
    this.failed = '';
    this.on = false;
    this.why = '';
    this.st = { rocks: 0, props: 0, objects: 0, boxes: 0 };
  }
  /* Super tier only (a chosen tier counts; the phone and desktop tiers below it never trace) */
  tierOK() {
    return (this.R && this.R.tiers && this.R.tiers.now) === 'Super';
  }
  wantRefl(P) {
    return P.rtRefl === true && this.tierOK();
  }
  wantSh(P) {
    return (P.rtShadow === true || P.rtAo === true) && this.tierOK();
  }
  init(R) {
    this.R = R;
    const S = this, G = this.G = R.engine;
    Predator.flag(this.name, (U, X) => X && X.P && S.wantRefl(X.P) ? 'RTR' : ''); /* the reflection shader's tracing branch is compiled in only while it is on */
    Predator.step(this.name, 'ray tracing: pick the stand-ins round the camera', function (dt, t, P) {
      if (S.wantRefl(P) || S.wantSh(P))
        S.gather(P, t);
    }, 47);
    Object.assign(GameEngine, { passRtShadow(X) {
        S.draw(this, X);
      } });
    Predator.pass({ fn: 'passRtShadow', sys: this.name, label: 'ray-traced sun shadows and occlusion', reads: 'P g geoOn U', makes: '', at: 105.6 });
    R.commands.on('rtrace', () => this.report(), 'software ray tracing: on, stand-ins, why not');
    GE.rtrace = () => this.report();
  }
  /* the stand-ins nearest the camera (a few times a second): ellipsoids = centre | 1/radii | colour, boxes = centre | half sizes | x axis | y axis | colour */
  gather(P, t) {
    if (t - this.at < .2 && this.ne + this.nb > 0)
      return;
    this.at = t;
    const G = this.G, e = G.eye || (G.cam && G.cam.ro) || [0, 0, 0], reach = Math.max(60, (P.rtDist ?? 300) * .6), E = [], B = [], st = this.st = { rocks: 0, props: 0, objects: 0, boxes: 0 };
    const d2 = (x, y, z) => (x - e[0]) ** 2 + (y - e[1]) ** 2 + (z - e[2]) ** 2;
    if (typeof Rocks !== 'undefined' && Rocks.list && P.rocks !== false)
      for (const r of Rocks.list) {
        if (r.smashed || !(r.hr > .25))
          continue;
        const d = d2(r.x, r.cy, r.z);
        if (d < reach * reach)
          E.push({ d: d / (r.hr * r.hr), c: [r.x, r.cy, r.z], r: [r.hr, r.vr, r.hr], k: r.col || [.3, .3, .3], w: 'rocks' });
      }
    if (typeof Props !== 'undefined' && Props.recs)
      for (const q of Props.recs) {
        if (!(q.r > 0))
          continue;
        const d = d2(q.x, 0, q.z);
        if (d < (reach * 3) ** 2)
          E.push({ d: d / (q.r * q.r), c: [q.x, 0, q.z], r: [q.r * .75, q.top || q.r, q.r * .75], k: [.3, .29, .27], w: 'props' });
      }
    const O = G.ob && G.ob.list;
    if (O && P.onObjects !== false)
      for (const o of O) {
        if (!o.c)
          continue;
        const d = d2(o.c[0], o.c[1], o.c[2]), col = o.col ? [o.col[0], o.col[1], o.col[2]] : [.5, .5, .5];
        if (o.k === 0) {
          if (o.fx && P.onEffect === false)
            continue;
          if (d < (reach * 2 + o.s) ** 2)
            E.push({ d: d / (o.s * o.s), c: o.c, r: [o.s, o.s, o.s], k: col, w: 'objects' });
        }
        else if (o.k === 1 && o.R && d < (reach + o.s) ** 2) {
          const h = Array.isArray(o.h) || ArrayBuffer.isView(o.h) ? o.h : [o.s, o.s, o.s], R = o.R;
          B.push({ d, c: o.c, h, ax: [R[0], R[3], R[6]], ay: [R[1], R[4], R[7]], k: col });
        }
      }
    const C = G.car;
    if (C && C.pos && C.f && C.u && C.l && C.K && G.carOn !== false) {
      const K = C.K, hy = (K.roofY || 1.3) * .5, zc = ((K.noseZ || 2) + (K.tailZ || -2)) * .5, c = [0, 1, 2].map(i => C.pos[i] + C.u[i] * hy + C.f[i] * zc);
      B.push({ d: d2(c[0], c[1], c[2]) * .2, c, h: [K.halfW || .95, hy, ((K.noseZ || 2) - (K.tailZ || -2)) * .5], ax: C.l, ay: C.u, k: [.35, .05, .05] });
    }
    if (typeof Boat !== 'undefined' && Boat.ready && Boat.pos && Boat.rot) {
      const R = Boat.rot, p = Boat.pos;
      B.push({ d: d2(p[0], p[1], p[2]) * .2, c: [p[0], p[1] + .5, p[2]], h: [1.6, .9, 5.2], ax: [R[0], R[1], R[2]], ay: [R[3], R[4], R[5]], k: [.5, .5, .52] });
    }
    E.sort((a, b) => a.d - b.d);
    B.sort((a, b) => a.d - b.d);
    this.ne = Math.min(E.length, GE_RT_NE);
    this.nb = Math.min(B.length, GE_RT_NB);
    this.E.fill(0);
    this.B.fill(0);
    for (let i = 0; i < this.ne; i++) {
      const q = E[i], o = i * 12;
      st[q.w]++;
      this.E.set([q.c[0], q.c[1], q.c[2], 0, 1 / q.r[0], 1 / q.r[1], 1 / q.r[2], 0, q.k[0], q.k[1], q.k[2], 0], o);
    }
    for (let i = 0; i < this.nb; i++) {
      const q = B[i], o = i * 20;
      st.boxes++;
      this.B.set([q.c[0], q.c[1], q.c[2], 0, q.h[0], q.h[1], q.h[2], 0, q.ax[0], q.ax[1], q.ax[2], 0, q.ay[0], q.ay[1], q.ay[2], 0, q.k[0], q.k[1], q.k[2], 0], o);
    }
    if (this.hGen !== G.genN || t - (this.hT ?? -99) > 5) {
      this.hGen = G.genN;
      this.hT = t;
      const H = G.HW;
      let m = 0;
      if (H)
        for (let i = 0; i < H.length; i += 3)
          if (H[i] > m)
            m = H[i];
      this.hmax = m + 4;
    }
  }
  /* the uniforms the tracer reads (the reflection pass asks for them too) */
  uniforms(P) {
    return { uRtE: { v4: this.E }, uRtB: { v4: this.B }, uRtK: [this.ne, this.nb, P.rtSteps ?? 40, P.rtDist ?? 300], uRtK2: [this.hmax || 400, (this.R.terrain.size || 900) / (typeof GE_N !== 'undefined' ? GE_N : 256), 0, 0] };
  }
  draw(G, X) {
    const { P, g, U, geoOn } = X;
    this.on = false;
    this.why = P.rtShadow || P.rtAo ? (this.tierOK() ? '' : 'needs the Super tier') : 'off';
    if (!g || !geoOn || !this.wantSh(P) || (G.uw && G.uw.under))
      return;
    if (!this.p && !this.failed) {
      try {
        this.p = { sh: geProgram(GE_RTSH_FS()), blur: geProgram(typeof GESAO_BLUR !== 'undefined' ? GESAO_BLUR : GE_RTSH_BLUR), apply: geProgram(typeof GESAO_APPLY !== 'undefined' ? GESAO_APPLY : GE_RTSH_APPLY) };
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 400);
        if (typeof PELog !== 'undefined')
          PELog.add('ray-traced shadow shader', this.failed);
      }
    }
    if (!this.p)
      return;
    const w = Math.max(16, g.w >> 1), h = Math.max(16, g.h >> 1);
    if (!this.A || this.A.w !== w || this.A.h !== h) {
      for (const t of [this.A, this.Bt])
        if (t)
          t.dispose();
      this.A = geRT(w, h, { fmt: HALF, filter: gl.LINEAR });
      this.Bt = geRT(w, h, { fmt: HALF, filter: gl.LINEAR });
      this.A.w = this.Bt.w = w;
      this.A.h = this.Bt.h = h;
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    const hasN = g.T.length >= 3 ? 1 : 0;
    geUse(this.p.sh, { ...U, ...this.uniforms(P), uGC: { tex: g.T[0].tex }, uGN: { tex: (hasN ? g.T[1] : g.T[0]).tex }, uHasN: hasN, uRtS: [P.rtShadow === true && P.onShadows !== false ? 1 : 0, P.rtAo === true ? (P.rtAoK ?? 1) : 0, P.rtSoft ?? 8, P.rtDist ?? 300], uRtA: [P.rtAoR ?? 2.5, P.rtShadowK ?? 1] });
    target(this.A);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gePA('ray tracing: sun ray and occlusion (half size)');
    pass(this.p.blur, { uA: { tex: this.A.tex }, uDir: [1 / w, 0] }, this.Bt);
    pass(this.p.blur, { uA: { tex: this.Bt.tex }, uDir: [0, 1 / h] }, this.A);
    gePA('ray tracing: blur, two passes (half size)');
    target(g);
    if (hasN)
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
    gl.enable(gl.BLEND);
    gl.colorMask(true, true, true, false);
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    geUse(this.p.apply, { uA: { tex: this.A.tex } });
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.on = true;
    if (G.pm)
      G.pm('ray-traced sun shadows and occlusion');
  }
  report() {
    const P = this.G && this.G.P || {};
    return { tier: this.R.tiers && this.R.tiers.now, superTier: this.tierOK(), shadowPassOn: this.on, why: this.why || undefined, ellipsoids: this.ne, boxes: this.nb, from: this.st, highestGround: +this.hmax.toFixed(1), failed: this.failed || undefined };
  }
  line() {
    return `ray tracing (software, Super tier): ${this.tierOK() ? 'tier ok' : 'not on this tier'} · stand-ins ${this.ne} ellipsoids (${this.st.rocks} rocks, ${this.st.props} props, ${this.st.objects} objects), ${this.nb} boxes · sun shadow/occlusion pass ${this.on ? 'on' : 'off'}${this.failed ? ' · FAILED ' + this.failed : ''}`;
  }
}
GameEngine.schema.Reflections = { ...(GameEngine.schema.Reflections || {}),
  rtRefl: { v: false, label: 'Ray-traced reflections where the screen has no answer (Super tier; height map + rock, prop and object stand-ins)' }, rtShadow: { v: false, label: 'Ray-traced soft sun shadows (Super tier)' }, rtAo: { v: false, label: 'Ray-traced ambient occlusion (Super tier)' },
  rtSteps: [40, 12, 96, 1, 'Ray tracing: march steps over the land'], rtDist: [300, 40, 1200, 10, 'Ray tracing: reach (m)'], rtSoft: [8, 1, 40, .5, 'Ray-traced shadows: edge sharpness'], rtShadowK: [1, 0, 1, .05, 'Ray-traced shadows: strength'], rtAoK: [1, 0, 2, .05, 'Ray-traced occlusion: strength'], rtAoR: [2.5, .5, 10, .1, 'Ray-traced occlusion: radius (m)'] };
