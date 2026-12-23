/* =====================================================================
   Predator Engine · renderer · screen-space reflections (renderer/pe_ssr.js): class SsrSystem (Ssr). v185.
   Wet ground, wet roads, the wet sand at the waterline, lakes and the sea's edge, the car and the boat show the world round them, not only the sky.
   One pass after the water is drawn, from what the frame already has:
   where     each pixel's place comes from the finished picture's distance channel (the water's surface where there is water, else the solid world);
   which     the ground (and the roads on it) by how wet it is: the wet sand at the water's edge (the shore map), puddles in the hollows of rain-wet ground
         (the ground-state map) and a faint sheen between them. Everything else (car, boat, placed objects) by the roughness in the deferred layers
         (lighting/pe_deferred.js, High tier and up). Without the layers the ground's normal is worked out from the distances and only ground and water reflect.
         Water is found by its height (ground + water depth); its normal comes from the distances, flattened.
   the ray   the Reflection Lab's march from the effects library (FXR.refl.glsl.ssr: a stride across the screen with perspective-correct depth, then a
         binary refinement, faded toward the screen edge, with distance and where the ray turns back to the camera), against the solid scene's colour + distance.
   a miss    ground: the sky cube (the same one the water mirrors), unless the land stands in the way; water, car and boat keep the sky / planar mirror
         reflection their own shaders drew. With ray-traced reflections on (Super tier, renderer/pe_rtrace.js) a miss is traced against the height map
         and the object stand-ins first.
   rough     the result is kept in a mip-mapped buffer (half size by default); rougher surfaces read a blurrier level and reflect less.
   Then one blend puts it over the picture: reflection x Fresnel over what was there.
   On: setting ssr — Auto (High tier and up; off on the phone tiers), On, Off. Group Reflections. Command: ssr. Cost: one march at half size + one blend (see pass times).
   ===================================================================== */
const GE_SSR = ['Auto (High tier and up)', 'On', 'Off'], GE_SSR_RES = ['Half size', 'Full size'], GE_SSR_VIEW = ['Off', 'Reflections only', 'Where the screen ray hit (green) or missed (red)'];
/* the sky as a reflection sees it: the sky cube, matched to the cloud sky's brightness, and the cloud sky itself where the direction is on screen (as the water does) */
const GE_SSR_SKY = `
  uniform samplerCube uSkyCube; uniform vec3 uRefD;
  vec3 ssrSky(vec3 R,float lod){ vec3 c=textureLod(uSkyCube,R,lod).rgb; if(uSkyMode==0){
      if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
      float z=dot(R,uCamF); if(z>.05&&lod<2.5){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y); } } return c; }`;
const GE_SSR_FS = () => GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${typeof GE_GS_FS !== 'undefined' ? GE_GS_FS : 'uniform float uGsOn; vec3 gsAt(vec3 p){ return vec3(0.); }'}
  uniform sampler2D uFin,uGC,uGN,uGA,uT,uW,uShore,uMac; uniform vec3 uMacD; uniform vec2 uPx; uniform float uHasN,uWetI,uOcOn,uWaveH; uniform vec4 uSsr,uSsr2; uniform vec2 uSsr3;   /* uSsr: reach (m), steps, roughest that reflects, strength | uSsr2: water on, sky on a miss, how far (m), view | uSsr3: puddles, damp sheen */
  float ssrH(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+19.19); return fract(p.x*p.y); }
  float ssrVn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ssrH(i),ssrH(i+vec2(1,0)),f.x),mix(ssrH(i+vec2(0,1)),ssrH(i+vec2(1,1)),f.x),f.y); }
  ${GE_SSR_SKY}
  vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uCamF*uZoom+q.x*uCR+q.y*uCU); }
  ${FXR.refl.glsl.ssr.replace(/\buRo\b/g, 'uEye').replace(/\buF\b/g, 'uCamF').replace(/\buR\b/g, 'uCR').replace(/\buU\b/g, 'uCU')}
#ifdef GE_RTR
  ${FXR.refl.glsl.isect}
  ${typeof GE_RT_GLSL !== 'undefined' ? GE_RT_GLSL + GE_RT_SHADE : ''}
#endif
  vec3 finAt(vec2 uv){ return uEye+rayDir(uv)*textureLod(uFin,uv,0.).a; }
  vec3 depthN(vec3 p){ vec3 a=finAt(vUv+vec2(uPx.x,0.))-p, b=finAt(vUv+vec2(0.,uPx.y))-p, a2=p-finAt(vUv-vec2(uPx.x,0.)), b2=p-finAt(vUv-vec2(0.,uPx.y));
    if(dot(a2,a2)<dot(a,a)) a=a2; if(dot(b2,b2)<dot(b,b)) b=b2; vec3 n=normalize(cross(a,b)); return dot(n,uEye-p)<0.?-n:n; }   /* the nearer neighbour on each axis: no false slope across an edge */
  void main(){ o0=vec4(0.); float d=textureLod(uFin,vUv,0.).a, dg=textureLod(uGC,vUv,0.).a; if(d>uSsr2.z||d<=.2) return;
    vec3 V=rayDir(vUv), p=uEye+V*d; vec2 uc=p.xz/uS+.5; bool inMap=uc.x>0.&&uc.y>0.&&uc.x<1.&&uc.y<1.; vec4 t=textureLod(uT,uc,0.), w=textureLod(uW,uc,0.); float gy=inMap?t.r:-50., wy=inMap?t.r+w.r:0.;
    bool water=false, ground=false; vec3 n; float ro=1., F0=.04, k=1.;
    if(dg-d>.04+d*.003){   /* something was drawn over the solid world: water, or the effect object and the weather (left alone) */
      if(uSsr2.x<.5||!((!inMap||w.r>.02)&&abs(p.y-wy)<.5+uWaveH*3.)) return; if(uOcOn>.5&&gy<0.) return;   /* the FFT ocean traces its own reflections */
      water=true; n=normalize(mix(vec3(0.,1.,0.),depthN(p),.18)); ro=.04; F0=.02; }
    else { vec4 nn=uHasN>.5?textureLod(uGN,vUv,0.):vec4(0.); ground=inMap&&abs(p.y-gy)<.45;
      if(ground){   /* the ground and the roads on it: wet sand at the water's edge (as the ground shader has it), puddles in the hollows of rain-wet ground, a faint sheen on the rest of it */
        float sw=clamp(max(smoothstep(.04,.45,textureLod(uShore,uc,0.).r),step(.01,w.r))*uWetI,0.,1.), rw=0.; if(uGsOn>.5){ vec3 gs=gsAt(p); rw=gs.x*(1.-gs.y); }
        if(max(sw,rw)<.03) return; vec3 gn=nn.a>.5?geOctD(nn.xy):uHasN>.5?vec3(0.,1.,0.):depthN(p);
        float lvl=1.-uSsr3.x*.85, pud=rw*smoothstep(.9,.985,gn.y)*smoothstep(lvl,lvl+.03,ssrVn(p.xz*.13)*.65+ssrVn(p.xz*.41+7.)*.35+rw*.12);
        vec3 sc0=uHasN>.5?textureLod(uGA,vUv,0.).rgb:textureLod(uGC,vUv,0.).rgb; float mxc=max(sc0.r,max(sc0.g,sc0.b)), veg=smoothstep(.14,.32,(mxc-min(sc0.r,min(sc0.g,sc0.b)))/max(mxc,1e-3));   /* coloured ground (grass, soil: the colour layer, else the picture) against grey (asphalt, rock, gravel) */ pud*=1.-veg; sw*=sw*.75;   /* puddles stand on roads and bare grey ground, not in grass; wet sand is a broken film, not a mirror */
        k=max(max(sw,pud),rw*uSsr3.y*(1.-veg)); n=normalize(mix(gn,vec3(0.,1.,0.),max(pud,sw*.6))); ro=mix(.4,.04,max(pud,sw)); }
      else { if(nn.a<.5) return; n=geOctD(nn.xy); ro=nn.b; k=smoothstep(uSsr.z,uSsr.z*.35,ro); } }   /* anything else that wrote the layers: the car, the boat, placed objects, by their roughness */
    if(k<.01) return;
    float nv=max(dot(n,-V),0.), F=F0+(1.-F0)*pow(1.-nv,5.); vec3 R=reflect(V,n); if(ground||water) R.y=abs(R.y)+.004; R=normalize(R); if(dot(R,n)<=0.) return;
    float maxD=water?uSsr.x*5.:uSsr.x, thick=.3+d*.02+maxD/uSsr.y*.7, j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5); vec2 huv;
    float vis=fxrSSR(uGC,p+n*(.04+d*.004),R,maxD,1.,uSsr.y,5.,thick,j,huv); vec3 hit=vis>0.?min(textureLod(uGC,huv,0.).rgb,vec3(24.)):vec3(0.);
    vec3 fb=vec3(0.); float fbw=0.;
#ifdef GE_RTR
    if(vis<.97){ vec3 hn,ha; float hk, tt=rtScene(p+n*.12,R,uRtK.w,hn,ha,hk); if(tt>0.){ vec3 q=p+n*.12+R*tt; fb=rtShade(q,hn,ha,hk,R,tt); fbw=1.;
        float qz; vec2 qu=fxrToUV(q,qz); if(qz>.1&&qu.x>0.&&qu.y>0.&&qu.x<1.&&qu.y<1.){ vec4 sc=textureLod(uGC,qu,0.); vec2 e=smoothstep(0.,.05,qu)*smoothstep(1.,.95,qu); fb=mix(fb,min(sc.rgb,vec3(24.)),e.x*e.y*(1.-smoothstep(.02,.06,abs(sc.a-length(q-uEye))/max(sc.a,1.)))); } } }   /* the traced point is on screen and in view: the picture's own colour is better than the stand-in's */
#endif
    if(fbw<.5&&ground&&uSsr2.y>.5){ fb=ssrSky(R,1.+ro*7.); fbw=1.;
      for(int i=0;i<3;i++){ vec3 q=p+R*(i==0?5.:i==1?16.:48.); vec2 qc=q.xz/uS+.5; if(textureLod(uT,qc,0.).r>q.y){ fb=mix(uAmbG,uFogC,.3)*.25*uExp; break; } } }   /* the land stands in the sky's way: its own dim colour, not the sky */
    float wS=min(k*F*uSsr.w*exp(-uFog*d)*smoothstep(uSsr2.z,uSsr2.z*.7,d),.97), a=vis+fbw*(1.-vis);
    if(uSsr2.w>1.5){ o0=vec4(mix(vec3(1.,.1,.1)*fbw,vec3(.1,1.,.2),vis)*wS,1.); return; }
    o0=vec4((hit*vis+fb*fbw*(1.-vis))*wS,a*wS); }`;
const GE_SSR_CMP = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA,uGN; uniform float uHasN,uBlur,uView; uniform vec2 uPx;
  void main(){ float lod=0.; if(uHasN>.5){ vec4 nn=textureLod(uGN,vUv,0.); if(nn.a>.5) lod=min(nn.b*uBlur*8.,4.); } vec4 c=textureLod(uA,vUv,lod);
    if(uBlur>0.){ vec2 o=uPx*(.75+lod); c=c*.4+(textureLod(uA,vUv+vec2(o.x,o.y),lod)+textureLod(uA,vUv+vec2(-o.x,o.y),lod)+textureLod(uA,vUv+vec2(o.x,-o.y),lod)+textureLod(uA,vUv-vec2(o.x,o.y),lod))*.15; }
    o0=uView>.5?vec4(c.rgb,1.):c; }`;
class SsrSystem extends PESystem {
  static key = 'ssr';
  static needs = ['tiers', 'water', 'lighting'];
  static uses = ['log', 'rtrace', 'ocean', 'commands']; /* asked for when they are there */
  constructor() {
    super('renderer.ssr', { label: 'Screen-space reflections (wet ground, roads, water edges, car, boat)', file: 'renderer/pe_ssr.js', groups: ['Reflections'], isOn: P => P.ssr !== GE_SSR[2] });
    this.A = null;
    this.p = null;
    this.failed = '';
    this.on = false;
    this.rt = false;
    this.size = null;
  }
  want(P) {
    const m = P.ssr || GE_SSR[0];
    if (m === GE_SSR[2])
      return false;
    if (m === GE_SSR[1])
      return true;
    return /High|Super/.test(this.R.tiers && this.R.tiers.now || '');
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.define({ passSsr(X) {
        S.draw(this, X);
      } });
    Predator.pass({ fn: 'passSsr', sys: 'renderer.ssr', label: 'screen-space reflections', reads: 'P g geoOn fin U w h cam zoom', makes: '', at: 110.5 });
    R.commands.on('ssr', () => this.report(), 'screen-space reflections: on, size, ray tracing');
    GE.ssr = () => this.report();
  }
  draw(G, X) {
    const { P, g, U, geoOn, fin, cam, zoom } = X;
    this.on = false;
    if (!g || !geoOn || !fin || !X.buf || !X.buf.fin || !this.want(P) || (this.R.water.uw && this.R.water.uw.under))
      return;
    if (!this.p && !this.failed) {
      try {
        this.p = { ssr: geProgram(GE_SSR_FS()), cmp: geProgram(GE_SSR_CMP) };
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 400);
        if (this.R.log)
          this.R.log.add('reflection shader', this.failed);
      }
    }
    if (!this.p)
      return;
    const full = P.ssrRes === GE_SSR_RES[1], w = Math.max(16, full ? g.w : g.w >> 1), h = Math.max(16, full ? g.h : g.h >> 1), RF = FXR.refl, F = X.buf.fin, view = Math.max(0, GE_SSR_VIEW.indexOf(P.ssrView));
    if (!this.A || this.A.w !== w || this.A.h !== h) {
      if (this.A)
        this.A.dispose();
      this.A = RF.planar(w, h);
      this.size = [w, h];
    } /* the library's mip-mapped reflection target: the mips are the roughness blur */
    const rt = this.rt = this.R.rtrace && this.R.rtrace.wantRefl(P), hasN = g.T.length >= 3 ? 1 : 0, oc = this.R.ocean && this.R.ocean.active(P) ? 1 : 0, dummy = RF.dummy2D().tex;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    geUse(this.p.ssr, { ...U, ...(rt ? this.R.rtrace.uniforms(P) : null), uFin: { tex: F.tex }, uGC: { tex: g.T[0].tex }, uGN: { tex: (hasN ? g.T[1] : g.T[0]).tex }, uGA: { tex: (hasN ? g.T[2] : g.T[0]).tex }, uShore: U.uSh && U.uSh.tex ? { tex: U.uSh.tex } : { tex: dummy }, uHasN: hasN, uPx: [1 / w, 1 / h], uWetI: P.wet ?? 1, uOcOn: oc,
      uSsr: [P.ssrDist ?? 80, P.ssrSteps ?? 32, P.ssrRough ?? .5, P.ssrK ?? 1], uSsr2: [P.ssrWater === false ? 0 : 1, P.ssrSky === false ? 0 : 1, P.ssrFar ?? 400, view], uSsr3: [P.ssrPuddles ?? .5, P.ssrDamp ?? .15], uRefD: V3.nrm([cam.f[0] * zoom + cam.u[0] * .7, cam.f[1] * zoom + cam.u[1] * .7, cam.f[2] * zoom + cam.u[2] * .7]) });
    RF.bindCube(this.p.ssr, 'uSkyCube', this.R.core.skyState.tex, 24);
    gl.activeTexture(gl.TEXTURE0);
    target(this.A);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const blur = P.ssrBlur ?? 1;
    if (blur > 0)
      this.A.mip();
    gePA('reflections: screen march' + (rt ? ' + ray tracing' : '') + (full ? ' (full size)' : ' (half size)'));
    target(F);
    if (view) {
      gl.disable(gl.BLEND);
    }
    else {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.colorMask(true, true, true, false);
    geUse(this.p.cmp, { uA: { tex: this.A.tex }, uGN: { tex: (hasN ? g.T[1] : g.T[0]).tex }, uHasN: hasN, uBlur: blur, uView: view, uPx: [1 / w, 1 / h] });
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.on = true;
    this.layers = !!hasN;
    gePA('reflections: blend over the picture');
    if (this.R.lighting.pm)
      this.R.lighting.pm('screen-space reflections');
  }
  report() {
    return { on: this.on, size: this.size, layers: this.on ? (this.layers ? 'deferred normal + roughness' : 'normals from distance, wet ground only') : undefined, rayTraced: this.rt, failed: this.failed || undefined };
  }
  line() {
    return `reflections (screen-space): ${this.on ? `on · ${this.size[0]}x${this.size[1]} · ${this.layers ? 'deferred normal + roughness layers' : 'normals from distance (wet ground and water only)'} · misses: ${this.rt ? 'ray traced (height map + stand-ins), then the sky' : 'the sky cube (ground), the surface\'s own sky/planar reflection (water, car, boat)'}` : 'off'}${this.failed ? ' · FAILED ' + this.failed : ''}`;
  }
}
GameEngine.schema.Reflections = { ssr: { v: GE_SSR[0], options: GE_SSR, label: 'Screen-space reflections (wet ground, roads, water edges, car, boat)' }, ssrK: [1, 0, 3, .05, 'Reflections: strength (\u00d7)'], ssrDist: [80, 10, 400, 5, 'Reflections: ray reach on land (m; five times this on water)'], ssrSteps: [32, 8, 96, 1, 'Reflections: march steps'],
  ssrRough: [.5, .05, 1, .01, 'Reflections: the roughest surface that still reflects'], ssrBlur: [1, 0, 3, .05, 'Reflections: blur with roughness'], ssrRes: { v: GE_SSR_RES[0], options: GE_SSR_RES, label: 'Reflections: buffer size' }, ssrFar: [400, 50, 2000, 10, 'Reflections: how far from the camera (m)'],
  ssrPuddles: [.5, 0, 1, .01, 'Reflections: puddles on rain-wet ground (how much of it)'], ssrDamp: [.15, 0, 1, .01, 'Reflections: sheen on damp ground between the puddles'], ssrWater: { v: true, label: 'Reflections: on lakes, rivers and the sea\'s edge (the land in the water)' }, ssrSky: { v: true, label: 'Reflections: wet ground shows the sky where the ray leaves the screen' }, ssrView: { v: GE_SSR_VIEW[0], options: GE_SSR_VIEW, label: 'Reflections: debug view' },
  ...(GameEngine.schema.Reflections || {}) };
