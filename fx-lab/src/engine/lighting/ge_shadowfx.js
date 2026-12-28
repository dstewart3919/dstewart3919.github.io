/* =====================================================================
   Predator Engine · lighting · shadow filtering modes (lighting/ge_shadowfx.js): class ShadowFilterSystem (ShadowFilter).
   What it does: lets the sun's shadows be filtered five ways (setting shadowFilter), all reading the same cascaded depth map that lighting/render.js draws:
   Spiral (the default, v218)  a few taps on a Vogel spiral, turned by gradient noise in every pixel and by the TAA's frame. The fixed taps drew a far trunk's
                 shadow as two lines; this draws one soft one, for the same time. Softness in metres (vogelSize), so near and far maps match,
                 and the noise mixes one map into the next. Without TAA the fixed taps are used. Works on the maps that are kept (baked) too.
   PCF (fixed taps)            the default until v217: a fixed soft edge (setting pcf)
   Hard                        one texel, no filtering: crisp edges, the cheapest
   PCSS (contact-hardening)    NVIDIA's percentage-closer soft shadows: a blocker search finds how high above a point its caster is, and the filter grows
                 with that distance, so a shadow is sharp where a trunk meets the ground and soft under a high branch. Needs a raw copy of the
                 depth map (the map itself is read with hardware comparison): one GPU copy of each cascade that was redrawn this frame.
   Variance (VSM)              the depth and depth squared of each cascade, at a lower size (vsmRes: each output texel is the mean of a block of depth
                 texels), blurred once (two passes, kept inside each cascade's tile), read with one filtered tap and Chebyshev's bound,
                 with a light-bleed cut. Again only the cascades redrawn this frame are rebuilt.
   The depth map stays as it is in every mode, so the light shafts, the spot light's shadow, the horizon-map blend and the shadow-cascade view keep working.
   The shader code is in lighting/ge_shadowfx_glsl.js (a feature flag per mode, so PCF compiles exactly as it always did).
   Also: the effect object's SDF cone soft shadow (setting shCone), from the Shadow Techniques example: the object's own shape (sphere, box or ring) is marched
   toward the sun from every lit point near its shadow, which gives a soft shadow whose edge widens with distance; it is combined (min) with the map's shadow.
   The pass 'shadow filter maps' (right after the cascades) shows its cost in the profile; command shadowfx; GE.shadowFilter(); a line in the Report.
   ===================================================================== */
const GE_SHFILT = ['PCF (fixed taps)', 'Hard', 'PCSS (contact-hardening)', 'Variance (VSM)', 'Spiral (Vogel + gradient noise)'];
const GE_SHFILT_FLAG = ['', 'SHHARD', 'SHPCSS', 'SHVSM', 'SHVOG'];
const GESF_MOM = GE_HEAD + `layout(location=0) out vec4 o; uniform highp sampler2D uD; uniform int uK;
  /* moments of a block of uK x uK depth texels (the atlas is read without comparison while this runs) */
  void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uK; vec2 m=vec2(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ if(x>=uK||y>=uK) continue; float d=texelFetch(uD,b+ivec2(x,y),0).r; m+=vec2(d,d*d); }
    o=vec4(m/float(uK*uK),0.,1.); }`;
const GESF_BLUR = GE_HEAD + `layout(location=0) out vec4 o; uniform sampler2D uSrc; uniform vec2 uDir,uLo,uHi; uniform float uV;
  /* a 7-tap Gaussian along uDir (in texels), clamped to this cascade's tile so its neighbour's depths never mix in */
  void main(){ vec2 uv=gl_FragCoord.xy/uV, s=vec2(0.); float w=0.; for(int i=-3;i<=3;i++){ float k=exp(-float(i*i)*.22); s+=texture(uSrc,clamp(uv+uDir*float(i)/uV,uLo,uHi)).rg*k; w+=k; } o=vec4(s/w,0.,1.); }`;
class ShadowFilterSystem extends PESystem {
  static key = 'shadowFilter';
  static needs = ['core', 'entities', 'frame', 'lighting'];
  static uses = ['log', 'horizon', 'commands']; /* asked for when they are there */
  constructor() {
    super('lighting.shadowFilter', { label: 'Shadow filtering: PCF, hard, PCSS, variance; the effect object\'s cone shadow', file: 'lighting/ge_shadowfx.js', groups: ['Shadow filtering'] });
    this.raw = null;
    this.vsm = null;
    this.p = null;
    this.failed = '';
    this.flagNow = '';
    this.seen = [];
    this.vsig = '';
    this.stat = { copies: 0, tiles: 0, frames: 0 };
    this.coneOn = false;
  }
  isOn(P) {
    return this.mode(P) > 0 || !!P.shCone;
  }
  mode(P) {
    const i = Math.max(0, GE_SHFILT.indexOf(P && P.shadowFilter));
    return i === 4 && P.taa === false ? 0 : i; /* the spiral's noise is averaged by the TAA: without it the fixed taps are used */
  }
  init(R) {
    this.R = R;
    const S = this, G = this.G = R.engine;
    Predator.define({ passShadowFilter(X) {
        S.draw(this, X);
      } });
    Predator.pass({ fn: 'passShadowFilter', sys: 'lighting.shadowFilter', label: 'shadow filter maps', reads: 'P F geoOn NC', makes: '', at: 55 });
    Predator.flag('lighting.shadowFilter', () => !this.flagNow && this.mode(state.game_engine && state.game_engine.fx) === 4 ? 'SHVOG' : this.flagNow); /* the spiral is asked for from the first frame, and also where no map is drawn (space, night): no second copy of every shader is ever built for it */
    Predator.uniforms('lighting.shadowFilter', 2, X => this.uniforms(X));
    Predator.freshIf('lighting.shadowFilter', function () {
      S.seen = [];
    });
    R.commands.on('shadowfx', m => {
      if (m !== undefined && m !== '') {
        const i = isNaN(+m) ? GE_SHFILT.findIndex(o => o.toLowerCase().startsWith(String(m).toLowerCase())) : +m;
        if (GE_SHFILT[i])
          GE.set({ shadowFilter: GE_SHFILT[i] });
      }
      return this.report();
    }, 'shadowfx [pcf|hard|pcss|variance]: the shadow filter mode, its maps and their cost');
    GE.shadowFilter = () => this.report();
  }
  /* the raw depth copy (PCSS) and the moments maps (VSM), made on first use */
  ensureRaw() {
    const SZ = this.R.lighting.atlas.size;
    if (this.raw && this.raw.size === SZ)
      return this.raw;
    if (this.raw) {
      gl.deleteTexture(this.raw.tex);
      gl.deleteFramebuffer(this.raw.fb);
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SZ, SZ, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [['TEXTURE_MIN_FILTER', gl.NEAREST], ['TEXTURE_MAG_FILTER', gl.NEAREST], ['TEXTURE_WRAP_S', gl.CLAMP_TO_EDGE], ['TEXTURE_WRAP_T', gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, gl[k], v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.seen = [];
    return this.raw = { tex, fb, size: SZ };
  }
  ensureVsm(V) {
    if (this.vsm && this.vsm.V === V)
      return this.vsm;
    if (this.vsm) {
      this.vsm.A.dispose();
      this.vsm.B.dispose();
    }
    const o = { fmt: typeof FULL !== 'undefined' ? FULL : HALF, filter: gl.LINEAR };
    this.seen = [];
    return this.vsm = { V, A: fbo(V, V, o), B: fbo(V, V, o), f32: !!(typeof EXT_CBF !== 'undefined' && EXT_CBF && typeof EXT_TFL !== 'undefined' && EXT_TFL) };
  }
  progs() {
    if (!this.p && !this.failed) {
      try {
        this.p = { mom: geProgram(GESF_MOM), blur: geProgram(GESF_BLUR) };
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 400);
        if (this.R.log)
          this.R.log.add('shadow filter shader', this.failed);
      }
    }
    return this.p;
  }
  /* which cascade tiles were redrawn since this system last looked (the shadow pass keeps a cached cascade's matrix object) */
  dirty(G, NC, force) {
    const out = [], C = this.R.lighting.shC || [];
    for (let i = 0; i < NC; i++) {
      if (force || C[i] !== this.seen[i]) {
        out.push(i);
        this.seen[i] = C[i];
      }
    }
    return out;
  }
  draw(G, X) {
    const { P, F, geoOn } = X, NC = this.R.horizon ? this.R.horizon.drawn(P, X.NC) : X.NC, m = this.mode(P);
    let fl = GE_SHFILT_FLAG[m] || '';
    if (!geoOn || P.onShadows === false || !NC || !this.R.lighting.atlas) {
      this.flagNow = '';
      return;
    }
    if (this.seenMode !== m) {
      this.seen = [];
      this.seenMode = m;
    } /* each mode keeps its own map: a new mode rebuilds every cascade once */
    if (m === 2) {
      const R = this.ensureRaw(), tl = this.dirty(G, NC, false);
      if (tl.length) {
        gl.disable(gl.SCISSOR_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.R.lighting.atlas.fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.fb);
        for (const i of tl) {
          const T = this.R.lighting.atlas.size >> 1, x = (i % 2) * T, y = (i >> 1) * T;
          gl.blitFramebuffer(x, y, x + T, y + T, x, y, x + T, y + T, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.stat.copies++;
        this.stat.tiles += tl.length;
      }
    }
    else if (m === 3) {
      const pr = this.progs();
      if (!pr) {
        fl = '';
      }
      else {
        const AS = this.R.lighting.atlas.size, V = Math.min(AS, Math.max(AS >> 2, +(P.vsmRes || 1024) || 1024)), S = this.ensureVsm(V), sig = V + '|' + AS + '|' + (P.vsmBlur ?? 1.5), tl = this.dirty(G, NC, sig !== this.vsig);
        this.vsig = sig;
        if (tl.length) {
          const K = Math.max(1, Math.min(4, AS / V | 0)), T = V >> 1, br = P.vsmBlur ?? 1.5, A = this.R.lighting.atlas.tex;
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.BLEND);
          gl.depthMask(false);
          gl.disable(gl.SCISSOR_TEST);
          gl.bindVertexArray(quadVAO);
          gl.bindTexture(gl.TEXTURE_2D, A);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.NONE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          for (const i of tl) {
            const x = (i % 2) * T, y = (i >> 1) * T, lo = [x / V + .5 / V, y / V + .5 / V], hi = [(x + T) / V - .5 / V, (y + T) / V - .5 / V];
            geUse(pr.mom, { uD: { tex: A }, uK: { i: K } });
            target(S.A);
            gl.viewport(x, y, T, T);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (br > 0) {
              geUse(pr.blur, { uSrc: { tex: S.A.tex }, uDir: [br / 1.5, 0], uLo: lo, uHi: hi, uV: V });
              target(S.B);
              gl.viewport(x, y, T, T);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
              geUse(pr.blur, { uSrc: { tex: S.B.tex }, uDir: [0, br / 1.5], uLo: lo, uHi: hi, uV: V });
              target(S.A);
              gl.viewport(x, y, T, T);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
            }
          }
          gl.bindTexture(gl.TEXTURE_2D, A);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.depthMask(true);
          gl.enable(gl.DEPTH_TEST);
          this.stat.copies++;
          this.stat.tiles += tl.length;
        }
      }
    }
    else
      this.seen = [];
    this.coneOn = !!(P.shCone && this.orb(P));
    if (this.coneOn)
      fl = fl ? fl + ',SHCONE' : 'SHCONE';
    this.flagNow = fl;
    this.stat.frames++;
    if (this.R.lighting.pm)
      this.R.lighting.pm('shadow filter maps');
  }
  orb(P) {
    const G = this.G, o = G && this.R.entities.orb;
    if (!o || P.onEffect === false || !P.orbFx || P.orbFx === 'Off')
      return null;
    if (typeof P_orbOn === 'function' && !P_orbOn(G))
      return null;
    return o;
  }
  uniforms(X) {
    const P = X.P, f = this.flagNow;
    if (!f)
      return null;
    const u = {};
    if (f.includes('SHPCSS') && this.raw)
      Object.assign(u, { uShAux: { tex: this.raw.tex }, uShFK: [Math.tan((P.pcssSize ?? 1.2) * Math.PI / 360), P.pcssMax ?? 16, P.pcssMax ?? 16, (P.pcssSearch ?? 40) / 500] });
    if (f.includes('SHVSM') && this.vsm) {
      const mv = this.vsm.f32 ? 2e-7 : 4e-6;
      Object.assign(u, { uShAux: { tex: this.vsm.A.tex }, uShFK: [P.vsmBleed ?? .3, mv, 0, 0] });
    }
    if (f.includes('SHVOG'))
      u.uShFK = [P.vogelNear ?? 5, P.vogelFar ?? 4, P.vogelSize ?? .3, this.R.frame && this.R.frame.taaOn && P.vogelTurn !== false ? this.R.core.frameN % 8 * .61803399 % 1 : 0];
    if (f.includes('SHHARD'))
      u.uShFK = [0, 0, 0, 0];
    if (f.includes('SHCONE')) {
      const o = this.orb(P);
      if (o) {
        const R = o.R || [1, 0, 0, 0, 1, 0, 0, 0, 1], k = o.k | 0, h = o.h || [o.s, o.s, o.s], b = k === 0 ? o.s : k === 1 ? Math.hypot(h[0], h[1], h[2]) : o.s + (o.r || 0);
        Object.assign(u, { uShOC: [o.c[0], o.c[1], o.c[2], k], uShOS: k === 1 ? [0, h[0], h[1], h[2]] : [o.s, o.r || 0, 0, 0], uShOR: [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1], uShOK: [P.shConeK ?? 10, b, 0, 0] });
      }
      else
        u.uShOK = [0, 1, 0, 0];
    }
    return u;
  }
  report() {
    const P = state.game_engine.fx, s = this.stat;
    return { mode: GE_SHFILT[this.mode(P)], flags: this.flagNow || 'none', rawCopy: !!this.raw, vsm: this.vsm ? { size: this.vsm.V, float32: this.vsm.f32 } : null, cone: this.coneOn, tilesRebuilt: s.tiles, frames: s.frames, failed: this.failed || undefined };
  }
  line() {
    const P = state.game_engine.fx, s = this.stat;
    return `shadow filter: ${GE_SHFILT[this.mode(P)]}${this.coneOn ? ' + effect object cone shadow' : ''} · flags ${this.flagNow || 'none'} · ${this.vsm ? 'moments ' + this.vsm.V + '\u00b2 ' + (this.vsm.f32 ? '32-bit' : '16-bit') + ' · ' : ''}${s.tiles} cascade tiles rebuilt over ${s.frames} frames${this.failed ? ' · FAILED ' + this.failed.slice(0, 80) : ''}`;
  }
}
GameEngine.schema['Shadow filtering'] = { shadowFilter: { v: GE_SHFILT[4], options: GE_SHFILT, label: 'Shadow filtering (PCSS: sharp at contact, soft far from the caster; Variance: smooth, one tap; Spiral: soft and even with few taps, no line between the near and far maps)' },
  shadowRes: { v: '2048', options: ['1024', '2048', '4096'], label: 'Shadow map size (all the sun\'s maps together; 4096 = 2048 for each, 64 MB)' },
  vogelNear: { v: 5, min: 1, max: 32, step: 1, label: 'Spiral: taps near', when: P => P.shadowFilter === GE_SHFILT[4] }, vogelFar: { v: 4, min: 1, max: 32, step: 1, label: 'Spiral: taps far', when: P => P.shadowFilter === GE_SHFILT[4] },
  vogelSize: { v: .3, min: .02, max: 3, step: .02, label: 'Spiral: softness (m)', when: P => P.shadowFilter === GE_SHFILT[4] }, vogelTurn: { v: true, label: 'Spiral: turns with every frame (needs TAA, which averages it)', when: P => P.shadowFilter === GE_SHFILT[4] },
  pcssSize: { v: 1.2, min: .1, max: 6, step: .05, label: 'PCSS: light size (degrees; the real sun is 0.53)', when: P => P.shadowFilter === GE_SHFILT[2] }, pcssSearch: { v: 40, min: 5, max: 150, step: 1, label: 'PCSS: farthest caster looked for (m)', when: P => P.shadowFilter === GE_SHFILT[2] },
  pcssMax: { v: 16, min: 2, max: 40, step: 1, label: 'PCSS: widest blur (texels)', when: P => P.shadowFilter === GE_SHFILT[2] },
  vsmRes: { v: '1024', options: ['512', '1024', '2048'], label: 'Variance: moments map size', when: P => P.shadowFilter === GE_SHFILT[3] }, vsmBlur: { v: 1.5, min: 0, max: 4, step: .1, label: 'Variance: blur (texels)', when: P => P.shadowFilter === GE_SHFILT[3] },
  vsmBleed: { v: .3, min: 0, max: .9, step: .01, label: 'Variance: light-bleed cut', when: P => P.shadowFilter === GE_SHFILT[3] },
  shCone: { v: false, label: 'Effect object: SDF cone soft shadow (Shadow Techniques example)' }, shConeK: { v: 10, min: 2, max: 64, step: .5, label: 'Cone shadow: sharpness', when: P => !!P.shCone },
  _note: 'Shadow filtering after NVIDIA PCSS and variance shadow maps (the Shadow Techniques example compares them). Every mode reads the same cascades, so light shafts, the spot light and the horizon-map shadows work in all of them.' };
