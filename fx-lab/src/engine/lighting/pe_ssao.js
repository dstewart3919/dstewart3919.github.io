/* =====================================================================
   Predator Engine · lighting · ambient occlusion (lighting/pe_ssao.js): class SsaoSystem (Ssao). Creases, roots, the foot of a rock and the gaps between
   trees get the soft darkening that light from the sky does not reach.
   Screen-space, from what the frame already has: the scene's distance channel gives each pixel's place (the view ray times the distance); the deferred normal
   layer gives its normal where it exists (High and up), otherwise the normal comes from the place's change across neighbouring pixels. Twelve samples on a
   spiral round each pixel, at half size, sized to a fixed radius in metres; then a depth-aware blur, and the scene is multiplied by it (before the glows and
   the water, so reflections and refraction carry it). The sky and far land (past 400 m) are left alone.
   On: setting ssao — Auto (High tier and up), On, Off; ssaoK (strength), ssaoR (radius in metres). Command: ssao. Cost: two half-size passes and one full one.
   ===================================================================== */
const GE_SSAO = ['Auto (High tier and up)', 'On', 'Off'];
const GESAO_FS = () => GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uGC,uGN; uniform float uHasN,uR,uK,uCS; uniform vec2 uPx;
  vec2 uvAt(vec3 q,out float dq){ vec3 v=q-uEye; float z=max(dot(v,uCamF),1e-3); dq=length(v); return vec2(dot(v,uCR)/z*uZoom/uAspect,dot(v,uCU)/z*uZoom)*.5+.5; }
  vec3 posAt(vec2 uv,out float d){ d=textureLod(uGC,uv,0.).a; vec2 sp=uv*2.-1.; vec3 rd=normalize(uCamF*uZoom+uCR*sp.x*uAspect+uCU*sp.y); return uEye+rd*d; }
  void main(){ float d0; vec3 p=posAt(vUv,d0); if(d0>400.){ o0=vec4(1.,d0,0.,1.); return; }
    vec3 n; if(uHasN>.5){ vec4 nn=textureLod(uGN,vUv,0.); n=nn.a>.5?geOctD(nn.xy):normalize(cross(dFdx(p),dFdy(p))); } else n=normalize(cross(dFdx(p),dFdy(p)));
    if(dot(n,uEye-p)<0.) n=-n;
    float rad=uR/max(d0,.5)*uZoom*.5, ao=0., ang=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.2832;
    for(int i=0;i<12;i++){ float t=(float(i)+.5)/12.; float a=ang+float(i)*2.3999; vec2 o=vec2(cos(a),sin(a)*uAspect)*rad*t; float dq; vec3 q=posAt(vUv+o/vec2(uAspect,1.),dq); if(dq>4e4) continue;
      vec3 v=q-p; float vl=length(v)+1e-4; ao+=max(0.,dot(n,v/vl)-.2)*(1.-smoothstep(uR*.6,uR*1.8,vl)); }   /* how far each sample rises above the surface's own plane (a small angle allowance keeps flat ground clean) */
    ao=clamp(1.-uK*ao/12.*1.6,0.,1.);
    /* v145: contact shadows: a short march toward the sun through the depth the frame already has; anything just in front within a few centimetres to half a metre
       of thickness shades the pixel (the gaps the shadow maps are too coarse for: stones on the ground, roots, the foot of a post) */
    if(uCS>0.&&uSunL.y>.02&&d0<70.){ float cs=0., L=.25+d0*.012, j=fract(sin(dot(gl_FragCoord.xy,vec2(39.3468,11.1352)))*24634.6345);
      for(int i=0;i<8;i++){ float t=(float(i)+j)/8.*L; vec3 q=p+n*.04+uSunL*t; float dq; vec2 u=uvAt(q,dq); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break;
        float ds=textureLod(uGC,u,0.).a, th=dq-ds; if(th>.05+d0*.004&&th<.5+d0*.01){ cs=1.-float(i)/10.; break; } }
      ao*=1.-uCS*cs*smoothstep(70.,40.,d0)*clamp(uSunL.y*4.,0.,1.); }
    o0=vec4(ao,d0,0.,1.); }`;
const GESAO_BLUR = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; uniform vec2 uDir;
  void main(){ vec2 c=texture(uA,vUv).rg; float s=c.r, w=1.; for(int i=1;i<=3;i++){ for(int k=-1;k<=1;k+=2){ vec2 q=texture(uA,vUv+uDir*float(i*k)).rg; float ww=exp(-abs(q.g-c.g)/max(c.g*.03,.05))*(1.-float(i)*.2); s+=q.r*ww; w+=ww; } } o0=vec4(s/w,c.g,0.,1.); }`;
const GESAO_APPLY = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; void main(){ float a=texture(uA,vUv).r; o0=vec4(vec3(a),1.); }`;
/* v181 (setting aoMerge): the deferred lights' compose and the occlusion in one pass: out = lights x occlusion, blended as src + dst x src alpha = (scene + lights) x occlusion */
const GESAO_APPLY_L = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA,uL; void main(){ float a=texture(uA,vUv).r; o0=vec4(texture(uL,vUv).rgb*a,a); }`;
class SsaoSystem extends PESystem {
  static key = 'ssao';
  static needs = ['tiers'];
  constructor() {
    super('lighting.ssao', { label: 'Ambient occlusion (screen-space)', file: 'lighting/pe_ssao.js', groups: ['Shadows'], isOn: P => P.ssao !== GE_SSAO[2] });
    this.A = null;
    this.B = null;
    this.p = null;
    this.failed = '';
    this.on = false;
  }
  want(P) {
    const m = P.ssao || GE_SSAO[0];
    if (m === GE_SSAO[2])
      return false;
    if (m === GE_SSAO[1])
      return true;
    return /High|Super/.test(this.R.tiers && this.R.tiers.now || '');
  }
  init(R) {
    this.R = R;
    const S = this;
    Object.assign(GameEngine, { passSsao(X) {
        S.draw(this, X);
      } });
    Predator.pass({ fn: 'passSsao', sys: 'lighting.ssao', label: 'ambient occlusion', reads: 'P g geoOn U', makes: '', at: 105.5 });
    R.commands.on('ssao', () => ({ on: this.on, size: this.A ? [this.A.w, this.A.h] : null, failed: this.failed || undefined }), 'ambient occlusion: on, size');
  }
  /* v181: the deferred lights hand over their light layer when this pass will run this frame (aoMerge); then it adds them while it darkens */
  takeL(X, L) {
    const { P, g, geoOn } = X;
    if ((P.aoMerge || 'One') === (typeof GE_PA_AO !== 'undefined' ? GE_PA_AO[0] : '') || !this.p || this.failed || !g || !geoOn || !this.want(P))
      return false;
    this.pendL = L;
    return true;
  }
  draw(G, X) {
    const { P, g, U, geoOn } = X;
    this.on = false;
    if (!g || !geoOn || !this.want(P))
      return;
    if (!this.p && !this.failed) {
      try {
        this.p = { ao: geProgram(GESAO_FS()), blur: geProgram(GESAO_BLUR), apply: geProgram(GESAO_APPLY) };
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 400);
        if (typeof PELog !== 'undefined')
          PELog.add('ssao shader', this.failed);
      }
    }
    if (!this.p)
      return;
    const w = Math.max(16, g.w >> 1), h = Math.max(16, g.h >> 1);
    if (!this.A || this.A.w !== w || this.A.h !== h) {
      for (const t of [this.A, this.B])
        if (t)
          t.dispose();
      this.A = geRT(w, h, { fmt: HALF, filter: gl.LINEAR });
      this.B = geRT(w, h, { fmt: HALF, filter: gl.LINEAR });
      this.A.w = this.B.w = w;
      this.A.h = this.B.h = h;
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    const hasN = g.T.length >= 3 ? 1 : 0;
    geUse(this.p.ao, { ...U, uGC: { tex: g.T[0].tex }, uGN: { tex: (hasN ? g.T[1] : g.T[0]).tex }, uHasN: hasN, uR: P.ssaoR ?? 1.6, uK: P.ssaoK ?? 1, uCS: P.contactShadows === false || P.onShadows === false ? 0 : (P.contactK ?? .45), uPx: [1 / w, 1 / h] });
    target(this.A);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gePA('ambient occlusion: occlusion (half size)');
    pass(this.p.blur, { uA: { tex: this.A.tex }, uDir: [1 / w, 0] }, this.B);
    pass(this.p.blur, { uA: { tex: this.B.tex }, uDir: [0, 1 / h] }, this.A);
    gePA('ambient occlusion: blur, two passes (half size)');
    target(g);
    if (hasN)
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
    gl.enable(gl.BLEND);
    gl.colorMask(true, true, true, false);
    const pL = this.pendL;
    this.pendL = null;
    if (pL) {
      this.p.applyL = this.p.applyL || geProgram(GESAO_APPLY_L);
      gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
      geUse(this.p.applyL, { uA: { tex: this.A.tex }, uL: { tex: pL.tex } });
    }
    else {
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
      geUse(this.p.apply, { uA: { tex: this.A.tex } });
    }
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.on = true;
    if (G.pm)
      G.pm('ambient occlusion');
  }
}
