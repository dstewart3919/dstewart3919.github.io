/* =====================================================================
   Predator Engine · renderer · sharp TAA for thin details (renderer/pe_taa_sharp.js): class TaaSharpSystem (TaaSharp). v185.
   A second way to resolve temporal anti-aliasing, so grass tips, hair, twigs and fences stay crisp and stop crawling. The classic resolve of v133
   (renderer/ge_taa.js) is kept as the other choice of the setting "TAA kind"; the jitter, the history buffers and the rest of the frame are shared.
   What is different from the classic resolve:
   motion vectors      the place a pixel had last frame comes from the velocity buffer (renderer/pe_velocity.js) while something moves, so a moving car or
             a falling leaf keeps its history instead of smearing; with nothing moving the same camera reprojection is worked out in place
             (no extra pass). Either way the motion is taken from the nearest of the pixel and its four neighbours, so a thin blade in
             front of far ground carries the blade's motion over its soft edge.
   variance clipping   the last frame's colour is clipped (pulled along the line toward the middle, not clamped per channel) to a box of mean +- k
             standard deviations of the 3x3 neighbourhood, in YCoCg (brightness apart from colour), itself kept inside the plain min/max box.
             Clamping to min/max, as the classic does, lets a thin bright blade flash in and out; the tighter box in YCoCg holds it.
   sharper history     the last frame is read with a Catmull-Rom filter (five smoothed reads) instead of plain smoothing, so the picture does not go
             soft from being re-read every frame
   still pixels        where nothing moved the history counts for more and the box is a little wider: a thin detail that is in only some of the
             jittered frames settles to its true coverage instead of blinking
   Coverage for alpha-tested foliage (setting "TAA: leaf coverage"): the leaf, sprite and impostor shaders cut their alpha at a fixed level, so an edge
   is either in or out and flickers with the jitter. With this on the cut level is spread by a per-pixel pattern that changes with the TAA frame
   (geAc(level) in the shader, one call per alpha test); over the 8 jittered frames a pixel is kept as often as its alpha says, which the TAA averages
   into real coverage: what MSAA's alpha-to-coverage does, done in time. Off, or with the classic TAA, the cut is exactly the old one.
   It starts off: measured on the forest view (360x270, 12 frame pairs) the frame-to-frame change was the same with and without it, within the noise
   (still 0.167 against 0.173, slow orbit 0.26 against 0.25), so it changes how an edge is made (soft, right coverage) more than how steady it is.
   The GLSL for geAc is added to any fragment shader that calls it (a wrap round geProgram here), so the owners' shaders gain one call and nothing else.
   TaaSharp.report() / GE.taa()    the kind in use, where the motion came from, shaders with coverage        TaaSharp.flicker(n)   measured flicker
   Settings (Lens (engine)): taaMode, taaCov, taaClip. Report line "TAA".
   ===================================================================== */
const GE_TAA_MODES = ['Sharp (motion vectors, variance clip, v185)', 'Classic (v133)'];
geLensAdd({ taaMode: { v: GE_TAA_MODES[1], options: GE_TAA_MODES, label: 'TAA kind: sharp (motion vectors, variance clipping, sharper history: thin details stay crisp) or the classic resolve', when: P => P.taa !== false },
  taaCov: { v: false, label: 'TAA: leaf coverage (alpha-tested leaves and sprites cut at a level that moves with the TAA frame, so an edge averages to its real coverage instead of a hard in-or-out cut)', when: P => P.taa !== false && P.taaMode !== GE_TAA_MODES[1] },
  taaCovW: { v: .35, min: .05, max: .8, step: .05, label: 'TAA: leaf coverage, width of the soft edge (in alpha)', when: P => P.taa !== false && P.taaMode !== GE_TAA_MODES[1] && P.taaCov !== false },
  taaClip: { v: 1.1, min: .5, max: 2.5, step: .05, label: 'TAA: how far the last frame may differ from this one (variance clip, standard deviations; lower = less ghosting, more flicker)', when: P => P.taa !== false && P.taaMode !== GE_TAA_MODES[1] } });
/* the alpha cut spread over the TAA's frames: uAcov.x width of the spread (0 = the plain cut), uAcov.y the frame's phase */
const GE_ACOV_GLSL = `uniform vec4 uAcov;
  float geAc(float thr){ if(uAcov.x<=0.) return thr; float n=fract(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+uAcov.y*.61803399); return clamp(thr+(n-.5)*uAcov.x,.03,.97); }   /* a fixed pattern per pixel, stepped by the golden ratio each frame: over the TAA's frames every pixel sweeps the whole spread evenly */
`;
let GE_ACOV_N = 0;
{
  const g0 = geProgram;
  geProgram = function (fs, vs) {
    if (typeof fs === 'string' && fs.includes('geAc(') && !fs.includes('float geAc(')) {
      fs = fs.replace('void main()', GE_ACOV_GLSL + 'void main()');
      GE_ACOV_N++;
    }
    return vs === undefined ? g0(fs) : g0(fs, vs);
  };
}
class TaaSharpSystem extends PESystem {
  static key = 'taaSharp';
  static needs = ['renderer'];
  static uses = ['log', 'velocity', 'commands']; /* asked for when they are there */
  constructor() {
    super('renderer.taaSharp', { label: 'Sharp TAA: motion vectors, variance clipping in YCoCg, Catmull-Rom history, leaf coverage', file: 'renderer/pe_taa_sharp.js', groups: ['Lens (engine)'] });
    this.prox = new WeakMap();
    this.used = 0;
    this.vel = 0;
    this.classic = 0;
    this.cov = 0;
    this.P = {};
  }
  isOn(P) {
    return P.taa !== false && P.taaMode !== GE_TAA_MODES[1];
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const S = this;
    Predator.step(this.name, 'sharp TAA: settings read', (dt, t, P) => {
      this.P = P;
    }, 5);
    /* the leaf coverage spread, in the shared uniform block every world draw reads */
    Predator.uniforms(this.name, 3, function (X) {
      const P = X.P || {}, on = this.taaOn && S.isOn(P) && P.taaCov === true;
      S.cov = on ? 1 : 0;
      return { uAcov: [on ? (P.taaCovW ?? .35) : 0, (S.R.core.frameN | 0) % 64, 0, 0] };
    });
    Predator.define({ passTaaFlicker(X) {
        if (S.cap)
          S.grab(X);
      } });
    Predator.pass({ fn: 'passTaaFlicker', sys: this.name, label: null, reads: 'out', makes: '', at: 996 });
    R.commands.on('taa', () => this.report(), 'taa: the anti-aliasing resolve in use (sharp or classic), where its motion comes from, the leaf coverage');
    R.commands.on('flicker', n => this.flicker(+n || 8), 'flicker [frames]: measure how much the picture changes from frame to frame (mean and 95th percentile of the brightness change)');
    if (typeof GE !== 'undefined') {
      GE.taa = () => this.report();
      GE.flicker = (n, rect) => this.flicker(n, rect);
    }
  }
  prog() {
    if (this.src)
      return this.src;
    return this.src = GE_HEAD + `in vec2 vUv; out vec4 o; ${FXR.glsl.cam} ${GE_VEL_PREV} uniform sampler2D uCur,uHist,uScene,uVel; uniform vec2 uPx; uniform float uBlend; uniform vec4 uK;   /* velocity buffer on, clip width, 0, 0 */
      vec3 tm(vec3 c){ return c/(1.+dot(c,vec3(.3,.59,.11))); } vec3 itm(vec3 c){ return c/max(1.-dot(c,vec3(.3,.59,.11)),.02); }   /* blend in a compressed range, so one bright pixel cannot flicker */
      vec3 toY(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 fromY(vec3 y){ return vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z); }
      float dAt(vec2 uv){ return texelFetch(uScene,ivec2(clamp(uv,0.,.9999)*vec2(textureSize(uScene,0))),0).a; }
      /* the last frame, read with a Catmull-Rom filter in five smoothed reads (the four corners, which weigh little, are left out) */
      vec3 hist(vec2 uv){ vec2 sp=uv/uPx, tc=floor(sp-.5)+.5, f=sp-tc, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2;
        vec2 t0=(tc-1.)*uPx, t3=(tc+2.)*uPx, t12=(tc+w2/w12)*uPx; float a=w12.x*w0.y, b=w0.x*w12.y, c=w12.x*w12.y, d=w3.x*w12.y, e=w12.x*w3.y;
        vec3 r=texture(uHist,vec2(t12.x,t0.y)).rgb*a+texture(uHist,vec2(t0.x,t12.y)).rgb*b+texture(uHist,t12).rgb*c+texture(uHist,vec2(t3.x,t12.y)).rgb*d+texture(uHist,vec2(t12.x,t3.y)).rgb*e;
        return max(r/(a+b+c+d+e),0.); }
      void main(){ vec3 c=toY(tm(texture(uCur,vUv).rgb)), m1=c, m2=c*c, mn=c, mx=c;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec3 s=toY(tm(texture(uCur,vUv+vec2(x,y)*uPx).rgb)); m1+=s; m2+=s*s; mn=min(mn,s); mx=max(mx,s); }
        m1/=9.; m2/=9.; vec3 sg=sqrt(max(m2-m1*m1,0.));
        /* the motion of whatever is nearest among this pixel and its four neighbours */
        float dn=dAt(vUv); vec2 bu=vUv; { float d; vec2 u;
          u=vUv+vec2(uPx.x,0.); d=dAt(u); if(d<dn){ dn=d; bu=u; } u=vUv-vec2(uPx.x,0.); d=dAt(u); if(d<dn){ dn=d; bu=u; }
          u=vUv+vec2(0.,uPx.y); d=dAt(u); if(d<dn){ dn=d; bu=u; } u=vUv-vec2(0.,uPx.y); d=dAt(u); if(d<dn){ dn=d; bu=u; } }
        vec2 v; if(uK.x>.5){ v=texture(uVel,bu).xy; } else { vec2 pp=gePrevUv(uRo+rayDir(bu)*min(dn,5e4)); v=pp.x<-5.?vec2(10.):bu-pp; }
        vec2 pu=vUv-v; float ok=step(abs(v.x),5.)*step(0.,pu.x)*step(pu.x,1.)*step(0.,pu.y)*step(pu.y,1.);
        float still=1.-smoothstep(.15,1.5,length(v/uPx));   /* 1 where the pixel did not move on the screen */
        float k=uK.y*mix(1.,1.6,still); vec3 lo=max(m1-k*sg,mn), hi=min(m1+k*sg,mx), cen=.5*(lo+hi), ext=.5*(hi-lo)+1e-5;
        vec3 h=toY(tm(hist(pu))), dl=h-cen, q=abs(dl)/ext; float ma=max(q.x,max(q.y,q.z)); if(ma>1.) h=cen+dl/ma;   /* clipped toward the middle of the box: the hue is kept */
        float w=uBlend>0.?min(.97,uBlend+(1.-uBlend)*.45*still)*ok:0.; o=vec4(itm(fromY(mix(c,h,w))),1.); }`;
  }
  /* called from the renderer's taaResolve (one line there). True: the frame was resolved here (the caller swaps the history buffers). */
  resolve(RS, P, T, TU, out) {
    if (!this.isOn(P)) {
      this.classic++;
      return false;
    }
    let X = this.prox.get(T);
    if (!X) {
      try {
        X = Object.create(T);
        X.src = this.prog();
        X.prog = geProgram(X.src);
        X.prog2 = null;
        X.mrt = new Map();
        X.direct = undefined;
      }
      catch (e) {
        console.warn('sharp TAA', e);
        if (this.R.log)
          this.R.log.add('sharp TAA', String(e && e.message || e).slice(0, 400));
        X = { bad: true };
      }
      this.prox.set(T, X);
    }
    if (X.bad) {
      this.classic++;
      return false;
    }
    const V = this.R.velocity ? this.R.velocity : null, vel = V && V.on && V.rt && V.rt.w === T.w && V.rt.h === T.h ? V.rt : null, pc = V && V.pcam;
    const U = { ...TU, uVel: { tex: vel ? vel.tex : T.cur.tex }, uK: [vel ? 1 : 0, P.taaClip ?? 1.1, 0, 0], uPZ: pc ? [pc.zoom, pc.aspect] : [TU.uZoom, TU.uAspect] };
    if (RS.taaDirect(P, X, out, U))
      gePA('anti-aliasing (TAA) resolve');
    else {
      pass(X.prog, U, T.b);
      gePA('anti-aliasing (TAA) resolve');
      pass(PP.blit, { uSrc: { tex: T.b.tex } }, out);
    }
    this.used++;
    if (vel)
      this.vel++;
    this.last = { T, U, out };
    return true;
  }
  /* ---------- numbers ---------- */
  /* frame-to-frame flicker of the finished frame (the engine's output, before the page's lens chain): n pairs of consecutive frames are read back; the
     change in brightness per pixel (display units 0..255: tone-compressed, gamma 2.2), its mean and 95th and 99th percentiles; the back-and-forth
     change over three frames (|a-2b+c|/2: a steady slide cancels out, a blink does not); and how crisp the last frame is (mean size of the Laplacian). rect [x0,y0,x1,y1] in 0..1 of the picture (default all of it). A promise, kept n+1 frames later. */
  flicker(n = 8, rect) {
    return new Promise(res => {
      this.cap = { n, rect: rect || [0, 0, 1, 1], fr: [], res };
    });
  }
  grab(X) {
    const C = this.cap, out = X.out;
    if (!C)
      return;
    if (!out || !out.fb) {
      this.cap = null;
      C.res({ note: 'no finished frame to read' });
      return;
    }
    const r = C.rect, W = out.w, H = out.h, x = Math.floor(r[0] * W), y = Math.floor(r[1] * H), w = Math.max(3, Math.floor((r[2] - r[0]) * W)), h = Math.max(3, Math.floor((r[3] - r[1]) * H)), px = new Float32Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, px);
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const l = Math.max(0, px[i * 4] * .299 + px[i * 4 + 1] * .587 + px[i * 4 + 2] * .114);
      L[i] = 255 * Math.pow(l / (1 + l), 1 / 2.2);
    }
    C.fr.push(L);
    if (C.fr.length <= C.n)
      return;
    this.cap = null;
    const fr = C.fr, all = [];
    let sum = 0, cnt = 0, sharp = 0, sn = 0;
    for (let k = 1; k < fr.length; k++) {
      const a = fr[k - 1], b = fr[k];
      for (let i = 0; i < a.length; i++) {
        const d = Math.abs(a[i] - b[i]);
        sum += d;
        cnt++;
        if ((i & 3) === 0)
          all.push(d);
      }
    }
    let s2 = 0, c2 = 0;
    for (let k = 2; k < fr.length; k++) {
      const p0 = fr[k - 2], p1 = fr[k - 1], p2 = fr[k];
      for (let i = 0; i < p0.length; i++) {
        s2 += Math.abs(p0[i] - 2 * p1[i] + p2[i]) * .5;
        c2++;
      }
    } /* back-and-forth change: steady motion cancels, flicker does not */
    const a = fr[fr.length - 1];
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const q = j * w + i;
        sharp += Math.abs(4 * a[q] - a[q - 1] - a[q + 1] - a[q - w] - a[q + w]);
        sn++;
      }
    all.sort((p, q) => p - q);
    C.res(this.fl = { frames: C.n, rect: [x, y, w, h], meanChange: +(sum / cnt).toFixed(3), backAndForth: +(s2 / Math.max(1, c2)).toFixed(3), p95: +all[Math.floor(all.length * .95)].toFixed(2), p99: +all[Math.floor(all.length * .99)].toFixed(2), sharpness: +(sharp / Math.max(1, sn)).toFixed(3) });
  }
  /* the resolve drawn n times and timed, sharp against classic, on the last frame's buffers */
  bench(n = 8) {
    const L = this.last;
    if (!L || !this.R.renderer.taa || !this.R.renderer.taa.prog)
      return { note: 'the sharp TAA has not drawn yet' };
    const T = L.T, X = this.prox.get(T), px = new Uint8Array(4), tmp = geRT(T.w, T.h), cb = geRT(4, 4, { fmt: { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE } });
    const time = f => {
      f();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++)
        f();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return +((performance.now() - t0) / n).toFixed(3);
    };
    const r = { size: T.w + 'x' + T.h, runs: n };
    r.sharp = time(() => {
      pass(X.prog, L.U, tmp);
      pass(PP.blit, { uSrc: { tex: tmp.tex } }, cb);
    });
    r.sharpWithVelocityBuffer = time(() => {
      pass(X.prog, { ...L.U, uK: [this.R.velocity && this.R.velocity.rt ? 1 : 0, L.U.uK[1], 0, 0], uVel: { tex: this.R.velocity && this.R.velocity.rt ? this.R.velocity.rt.tex : T.cur.tex } }, tmp);
      pass(PP.blit, { uSrc: { tex: tmp.tex } }, cb);
    });
    r.classic = time(() => {
      pass(T.prog, L.U, tmp);
      pass(PP.blit, { uSrc: { tex: tmp.tex } }, cb);
    });
    tmp.dispose();
    cb.dispose();
    return this.ms = r;
  }
  report() {
    const P = this.P || {};
    return { taa: P.taa !== false, kind: this.isOn(P) ? 'sharp' : 'classic', framesSharp: this.used, framesWithVelocityBuffer: this.vel, framesClassic: this.classic, leafCoverage: !!this.cov, shadersWithCoverage: GE_ACOV_N, clip: P.taaClip ?? 1.1, ms: this.ms || null, flicker: this.fl || null };
  }
  line() {
    const r = this.report();
    return `TAA: ${!r.taa ? 'off' : r.kind} · sharp ${r.framesSharp} frames (${r.framesWithVelocityBuffer} with the velocity buffer, the rest camera motion worked out in place) · classic ${r.framesClassic} · leaf coverage ${r.leafCoverage ? 'on' : 'off'} (${r.shadersWithCoverage} shaders)`;
  }
}
