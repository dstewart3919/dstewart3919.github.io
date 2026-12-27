/* =====================================================================
   Predator Engine · renderer · the engine's own post chain (renderer/pe_post.js): class EnginePost (EPost). v139.
   The page used to finish every engine frame with its own post chain (bloom, light rays, tone mapping, the colour controls, the camera's screen effects, the
   colour grade). Now the engine owns that step: it starts as the page's code, copied (GEP_SRC), with its own bloom and ray buffers, and the page calls the engine's
   post (GameEngine.ownPost) instead of its own whenever the engine is on screen. Changes to how the engine's picture is finished are made here, in the engine,
   without touching the page or the 344 effects that share the page's chain. The settings are the page's Post panel (P = the effect's post settings).
   v181 (renderer/pe_post_audit.js, POST_AUDIT.md): water on the lens is read inside the bright pass and the combine (fallLensMerge), the chain is skipped when
   bloom, rays and haze are all 0 (bloomSkip), and lens dirt lit by a bloom level is added in the combine (lensDirtK). Steps call gePA() for the audit.
   ===================================================================== */
class EnginePost extends PESystem {
  static key = 'post';
  static needs = ['camera', 'renderer'];
  static uses = ['fallLens', 'emissive']; /* asked for when they are there */
  constructor() {
    super('renderer.post', { label: 'Post chain: bloom, rays, tone mapping, colour, grade', file: 'renderer/pe_post.js', groups: ['Lens (engine)'] });
    this.pp = null;
    this.bL = [];
    this.rF = null;
    this.w = 0;
    this.h = 0;
  }
  init(R) {
    this.R = R;
    const S = this;
    this.R.core.hook('ownPost', function (src, P, t, light) {
      S.run(src, P, t, light);
    }); /* the page calls this instead of its own chain while the engine is on screen */
  }
  progs() {
    if (this.pp)
      return;
    this.pp = {
      pre: frag(`uniform sampler2D uSrc,uEm;uniform vec2 uTexel;uniform float uThresh,uKnee,uEmK,uEmMode; ${GE_FALL_FN}
      vec4 gF; vec3 SRC(vec2 u){ return uFL.x>0.?geFallC(uSrc,u,gF):texture(uSrc,u).rgb; }   /* v181: water on the lens read here (fallLensMerge) */
      void main(){vec2 d=uTexel; if(uFL.x>0.) gF=geFallP(vUv);vec3 c=(SRC(vUv-d)+SRC(vUv+d)+SRC(vUv+vec2(d.x,-d.y))+SRC(vUv+vec2(-d.x,d.y)))*.25;
      float br=max(c.r,max(c.g,c.b));float s=clamp(br-uThresh+uKnee,0.,2.*uKnee);s=s*s/(4.*uKnee+1e-4);
      vec3 b=c*max(s,br-uThresh)/max(br,1e-4);
      if(uEmMode>.5){ vec3 e=(texture(uEm,vUv-d*.5).rgb+texture(uEm,vUv+d*.5).rgb)*.5*uEmK; if(any(isnan(e))||any(isinf(e))) e=vec3(0.); b=uEmMode>1.5?max(b,e):e; }   /* v180: the emissive layer (renderer/pe_emissive.js): alone, or the brighter of it and the bright pixels */
      o=vec4(b,1);}`),
      down: frag(`uniform sampler2D uSrc;uniform vec2 uTexel;
      void main(){vec2 d=uTexel;o=vec4((texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb)*.25,1);}`),
      up: frag(`uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uR,uFour;
      void main(){vec2 d=uTexel*uR;
      if(uFour>.5){ d*=.7071; o=vec4((texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb)*.25,1.); return; }   /* v214: four reads as wide as the nine below */
      vec3 c=texture(uSrc,vUv).rgb*4.;
      c+=(texture(uSrc,vUv+vec2(-d.x,0)).rgb+texture(uSrc,vUv+vec2(d.x,0)).rgb+texture(uSrc,vUv+vec2(0,-d.y)).rgb+texture(uSrc,vUv+vec2(0,d.y)).rgb)*2.;
      c+=texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb;
      o=vec4(c/16.,1);}`),
      // GPU Gems 3, ch.13 — Volumetric Light Scattering as a Post-Process (Mitchell)
      rays: frag(`uniform sampler2D uSrc;uniform vec2 uLight;uniform float uDensity,uDecay,uN,uFade;
      /* uFade (an effect asks with rayFade): the march is never longer than 0.42 of the screen, so its steps stay close together; each pixel starts at its own
         offset; and the rays fade out as the light leaves the frame. Without these a small bright highlight with the light far off screen was copied a few times in a row
         towards the light (stepped ghost copies) instead of being smeared into a ray. */
      void main(){vec2 uv=vUv;vec2 d=(uv-uLight)*uDensity;float k=1.;
      if(uFade>.5){ d*=min(1.,.42/max(length(d),1e-4)); vec2 q=abs(uLight-.5); k=1.-smoothstep(.55,1.3,max(q.x,q.y)); if(k<=0.){ o=vec4(0.,0.,0.,1.); return; } }
      vec2 dl=d/uN;float il=1.,sum=0.;vec3 acc=vec3(0);
      if(uFade>.5) uv-=dl*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<128;i++){if(float(i)>=uN)break;uv-=dl;acc+=texture(uSrc,uv).rgb*il;sum+=il;il*=uDecay;}
      o=vec4(acc/max(sum,1.)*2.*k,1);}`),
      blit: frag(`uniform sampler2D uSrc;void main(){o=texture(uSrc,vUv);}`),
      comp: frag(`vec3 agxTM(vec3 c){ const mat3 toR=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.088),vec3(.0433,.0113,.8956)); const mat3 fromR=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
 const mat3 ins=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));
 const mat3 outs=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
 c=ins*(toR*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c, x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 c=pow(max(outs*c,0.),vec3(2.2)); return clamp(fromR*c,0.,1.); }
uniform sampler2D uScene,uBloom,uRays; ${GE_FALL_FN} ${GE_LENS_DIRT} vec4 gF; vec4 scT(vec2 u){ return uFL.x>0.?vec4(geFallC(uScene,u,gF),1.):texture(uScene,u); }uniform int uTM;uniform float uExposure,uBloomI,uRaysI,uHaze,uHazeScale,uHazeSpeed,uTime,uVig,uGrain,uAspect,uHue,uSat,uCon,uVib,uSharp;uniform vec2 uTx;uniform vec3 uRayCol,uTint;uniform vec4 uCamFx,uCamFx2;uniform vec3 uFlashC; uniform sampler2D uLut; uniform float uLutK;
      void main(){vec2 uv=vUv; if(uFL.x>0.) gF=geFallP(vUv);
       if(uHaze>0.){float m=clamp(dot(texture(uBloom,uv-vec2(0.,.05)).rgb,vec3(.3,.5,.2))*1.5,0.,1.);
        vec3 q=vec3(uv.x*uAspect*uHazeScale,uv.y*uHazeScale-uTime*uHazeSpeed*2.,uTime*uHazeSpeed);
        uv+=(vec2(noise(q),noise(q+vec3(13.1,7.7,3.3)))-.5)*uHaze*m;}
       /* a camera's screen effects (an effect asks with cur.camFx; all zero otherwise): uCamFx = speed blur, colour fringe, vignette, grain; uCamFx2 = letterbox, hit flash */
       vec2 cd=vUv-.5; float cr=length(cd*vec2(uAspect,1.)); vec3 c;
       if(uCamFx.x+uCamFx.y>0.){ float k=uCamFx.x*.035*smoothstep(.05,.6,cr), ca=uCamFx.y*.006*cr; c=vec3(0.);
        for(int i=0;i<10;i++){ vec2 o2=-cd*k*float(i)/9.; c+=vec3(scT(uv+o2+cd*ca).r,scT(uv+o2).g,scT(uv+o2-cd*ca).b); } c/=10.; }
       else c=scT(uv).rgb;
       c=(any(isnan(c))||any(isinf(c)))?vec3(0):min(c,vec3(1e3));
       if(uCamFx.z+uCamFx.w+uCamFx2.y>0.){ c*=1.-uCamFx.z*smoothstep(.25,.95,cr); c=mix(c,uFlashC*1.4,uCamFx2.y*smoothstep(.15,.85,cr)*.8);
        c+=(hash(vec3(gl_FragCoord.xy*1.37,fract(uTime*7.1)*100.+17.))-.5)*uCamFx.w*.06*(c+.05); c=max(c,0.); }
       if(uSharp>0.){ // contrast-adaptive sharpening (CAS-style): cross taps, amount backs off near high local contrast
        vec3 a=min(scT(uv-vec2(uTx.x,0)).rgb,vec3(1e3)), b=min(scT(uv+vec2(uTx.x,0)).rgb,vec3(1e3)), d=min(scT(uv-vec2(0,uTx.y)).rgb,vec3(1e3)), e=min(scT(uv+vec2(0,uTx.y)).rgb,vec3(1e3));
        vec3 L=vec3(.299,.587,.114); float lc=dot(c,L), la=dot(a,L), lb=dot(b,L), ld=dot(d,L), le=dot(e,L);
        float mn=min(lc,min(min(la,lb),min(ld,le))), mx=max(lc,max(max(la,lb),max(ld,le))); mn/=1.+mn; mx/=1.+mx;
        float amp=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.)), w=-amp/mix(8.,4.,uSharp);
        c=max((c+(a+b+d+e)*w)/(1.+4.*w),0.); } c+=texture(uBloom,uv).rgb*uBloomI; if(uRaysI>0.) c+=texture(uRays,vUv).rgb*uRaysI*uRayCol; if(uDirtK>0.) c+=geDirt(vUv,uAspect)*texture(uDirtB,vUv).rgb*uDirtK;
       c=uTM==1?clamp(pbrNeutral(max(c*uExposure,0.)),0.,1.):uTM==2?clamp(c*uExposure,0.,1.):uTM==3?agxTM(max(c*uExposure,0.)):aces(c*uExposure);c=pow(c,vec3(1./2.2));
       c=(c-.5)*uCon+.5; c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,uSat);
       if(uVib!=0.){ float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.+uVib*(1.-s)*(uVib>0.?1.5:1.)); } if(uHue!=0.) c=hueShift(c,uHue); c*=uTint;
       if(uLutK>0.){ vec3 g=clamp(c,0.,1.)*31.; float b=floor(g.b); vec2 o=vec2((g.r+.5)/1024.,(g.g+.5)/32.); c=mix(c,mix(texture(uLut,o+vec2(b/32.,0.)).rgb,texture(uLut,o+vec2(min(b+1.,31.)/32.,0.)).rgb,g.b-b),uLutK); }   /* a colour grade (GameEngine.grade, renderer/pe_grade.js) */
       vec2 d=vUv-.5;c*=1.-uVig*dot(d,d)*2.;
       c+=(hash(vec3(gl_FragCoord.xy,fract(uTime*7.)*100.))-.5)*uGrain;
       if(abs(cd.y)>.5-uCamFx2.x) c=vec3(0.);
       o=vec4(c,1);}`)
    };
  }
  size(w, h) {
    const sm = geSmallOn(state.game_engine && state.game_engine.fx); /* v205: 4 bytes a pixel for what is blurred (pe_small_targets_shared.js) */
    if (w === this.w && h === this.h && this.rF && sm === this.sm)
      return;
    this.sm = sm;
    this.w = w;
    this.h = h;
    this.rF && this.rF.dispose();
    this.rF = geColorRT(Math.max(8, w >> 1), Math.max(8, h >> 1), sm);
    this.bL.forEach(f => f.dispose());
    this.bL = [];
    let a = w >> 1, b = h >> 1;
    for (let i = 0; i < 6 && a >= 8 && b >= 8; i++) {
      this.bL.push(geColorRT(a, b, sm));
      a >>= 1;
      b >>= 1;
    }
  }
  comp(src, P, t) {
    const FL = this.fl || [0, 1, 1, 0], dk = P.lensDirtK || 0, dl = this.bL[Math.min(2, this.bL.length - 1)];
    pass(this.pp.comp, { uFL: FL, uFLd: 1, uDirtK: dk > 0 && dl ? dk : 0, uDirtB: dl || this.bL[0], uScene: src, uBloom: this.bL[0], uRays: this.rF, uTM: { i: Math.max(0, ['ACES', 'PBR Neutral', 'None', 'AgX'].indexOf(P.tonemap || 'ACES')) }, uExposure: P.exposure, uBloomI: P.bloom / this.bL.length, uRaysI: P.rays, uRayCol: hex2lin(P.rayColor),
      uHaze: P.haze, uHazeScale: P.hazeScale, uHazeSpeed: P.hazeSpeed, uTime: t, uVig: P.vignette, uGrain: P.grain, uAspect: this.w / this.h,
      uHue: P.hue * Math.PI / 180, uSat: P.saturation, uCon: P.contrast, uTint: hex2rgb(P.tint), uVib: P.vibrance || 0, uSharp: P.sharpen || 0, uTx: [1 / this.w, 1 / this.h],
      ...(cf => ({ uCamFx: cf ? [cf.blur || 0, cf.ca || 0, cf.vig || 0, cf.grain || 0] : [0, 0, 0, 0], uCamFx2: cf ? [cf.bars || 0, cf.flash || 0, 0, 0] : [0, 0, 0, 0], uFlashC: cf && cf.flashC || [1, 1, 1] }))(this.R.camera.camFx), ...(g => g && g.tex ? { uLut: { tex: g.tex }, uLutK: g.k } : { uLutK: 0 })(this.R.renderer.gradeLut) }, null);
  }
  /* the page's runPost, with this engine's buffers (copied in v139) */
  run(src, P, t, light) {
    this.progs();
    this.fl = null;
    this.size(src.w || rw, src.h || rh);
    if (state.game_engine && state.game_engine.fx.onPost === false) {
      for (const f of [this.bL[0], this.rF]) {
        target(f);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      P = { ...P, bloom: 0, rays: 0 };
      light = null; /* v140: the Post effects box off: no bloom or rays passes, just the tone mapping and colour */
      return this.comp(src, P, t);
    }
    gePA('(post start)');
    this.fl = null;
    const flM = (P.fallLensMerge || GE_PA_FALL[1]) !== GE_PA_FALL[0];
    for (const fx of this.R.renderer.screenFx || [])
      if (fx.on()) {
        if (flM && fx.name === 'water on the lens' && this.R.fallLens) {
          this.fl = [Math.min(this.R.fallLens.k, 1.2), this.R.fallLens.sheet, src.w / src.h, t];
          continue;
        }
        src = fx.apply(src, t);
      } /* v181: water on the lens merged into the bright pass and the combine */ /* v143: full-screen effects before the bloom (water on the lens at a waterfall) */
    gePA('post: water on the lens (own pass)');
    if (P.bloomSkip !== false && !(P.bloom > 0) && !(P.rays > 0) && !(P.haze > 0) && !(P.lensDirtK > 0)) {
      for (const f of [this.bL[0], this.rF]) {
        target(f);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gePA('post: bloom skipped (all 0)');
      return this.comp(src, P, t);
    } /* v181: nothing would be added */
    {
      const em = this.R.emissive ? this.R.emissive.tex() : null, md = em ? this.R.emissive.mode(P) : 0;
      pass(this.pp.pre, { uFL: this.fl || [0, 1, 1, 0], uFLd: .5, uSrc: src, uTexel: src.texel, uThresh: P.bloomThresh, uKnee: .5, uEm: em || src, uEmK: P.emissiveK ?? 1, uEmMode: md }, this.bL[0]);
      gePA('post: bloom bright pass (+emissive layer)');
    } /* one bright pass, one blur, for every source */
    if (P.rays > 0)
      pass(this.pp.rays, { uSrc: this.bL[0], uLight: light || [.5, .5], uDensity: P.rayDensity, uDecay: P.rayDecay, uN: P.raySamples, uFade: this.R.renderer.rayFade ? 1 : 0 }, this.rF);
    else {
      target(this.rF);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gePA('post: light rays (from the bright pass)');
    for (let i = 1; i < this.bL.length; i++)
      pass(this.pp.down, { uSrc: this.bL[i - 1], uTexel: this.bL[i - 1].texel }, this.bL[i]);
    gePA('post: bloom down chain');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bL.length - 2; i >= 0; i--)
      pass(this.pp.up, { uSrc: this.bL[i + 1], uTexel: this.bL[i + 1].texel, uR: P.bloomRadius, uFour: P.bloomFour === false ? 0 : 1 }, this.bL[i]);
    gl.disable(gl.BLEND);
    gePA('post: bloom up chain');
    this.comp(src, P, t);
  }
}
