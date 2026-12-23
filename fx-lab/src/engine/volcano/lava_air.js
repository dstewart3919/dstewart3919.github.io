/* =====================================================================
   Predator Engine · volcano · volumetric glow (volcano/lava_air.js): class LavaAir. From the volcano-lavaflow-ocean demo. v198. The air over the lava lights up, and the heat makes it waver.
   After VolumetricLavaGlow in FX Lab's Magma (Codevember 2026 #23, Jaume Sanchez Elias, MIT). What is kept: the glow held back over the lava itself, the march through the air near hot rock, the
   squared heat (big pours stand out from thin cracks), the deep red to orange colours, the rising mist, and the shimmer driven by the hot air along the ray.
   What differs: Magma asks a 3D volume round one rock. Here the lava is a height field, so two small maps do that job, made from the simulation each frame:
   near  160 x 160, heat and lava height spread about 4 m: the bright air close over the flow
   wide   80 x 80, spread about 14 m: the dim red dome further out
   A view ray is marched through the box the hot lava takes up, at a third of the resolution, denser toward the ground, then smoothed by distance and added.
   Magma's own wide screen blur is left out: the engine's bloom already does that for everything that glows.
   Settings (group Lava flow): lavaAir strength (0 = off, costs nothing), lavaAirH reach, lavaShimmer.
   ===================================================================== */
const LAIR_HEAT = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uD0,uBed; uniform float uCells;
void main(){ vec4 s=vec4(0.); for(int j=-1;j<=1;j+=2) for(int i=-1;i<=1;i+=2){ vec2 q=vUv+vec2(i,j)*.5/uCells; vec4 a=texture(uD0,q);
    float y=texelFetch(uBed,ivec2(q*uCells),0).x+a.x, k=max(a.y,a.z*.72*(1.-a.w)), h=smoothstep(.22,.85,k)*smoothstep(.03,.2,a.x)*step(-.3,y); s+=vec4(h,h*y,0.,0.); }
  o=s*.25; }`;
const LAIR_BLUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uDir;
void main(){ vec4 s=texture(uT,vUv)*.2; float w=.2; for(int i=1;i<=5;i++){ float f=float(i), g=.2*exp(-f*f*.11); s+=(texture(uT,vUv+uDir*f)+texture(uT,vUv-uDir*f))*g; w+=2.*g; } o=s/w; }`;
const LAIR_FS = () => GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o; ${GE_COMMON}
  uniform vec3 uRo,uF,uR,uU,uB0,uB1; uniform sampler2D uScene,uN,uW,uT1; uniform vec4 uGrid; uniform vec3 uAir; uniform float uSteps,uJit;
  vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
  void main(){ vec3 rd=rayDir(vUv); float D=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a; o=vec4(0.,0.,0.,0.);
    vec3 iv=1./(rd+vec3(1e-6)), a=(uB0-uEye)*iv, b=(uB1-uEye)*iv, mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,mn.y),max(mn.z,0.)), t1=min(min(mx.x,mx.y),min(mx.z,D));
    if(t1<=t0) return;
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uJit,vec2(.06711056,.00583715)))), L=t1-t0, pu=0.; vec3 acc=vec3(0.); float hot=0.;
    for(int i=0;i<40;i++){ if(float(i)>=uSteps) break; float u=(float(i)+j)/uSteps, k=1.-u; float t=t1-L*k*k, dt=2.*k*L/uSteps; vec3 p=uEye+rd*t;   /* denser toward the ground */
      vec2 q=(p.xz-uGrid.xy)/uGrid.z, e=min(q,1.-q); vec2 n=texture(uN,q).xy, w=texture(uW,q).xy; float in1=smoothstep(0.,.04,min(e.x,e.y));
      float hw=max(p.y-w.y/max(w.x,1e-4),0.), hn=max(p.y-n.y/max(n.x,1e-4),0.);
      float near=n.x*n.x*exp(-hn/(uAir.y*.32))*2.2, far=w.x*exp(-hw/uAir.y)*.6, d=(near+far)*in1; hot+=far*dt; if(d<.002) continue;
      float m=texture(uT1,vec2(p.x+p.z*.6,p.y*.8-uTime*1.7)*.021).b*.6+texture(uT1,vec2(p.z-p.x*.5,p.y*.7-uTime*2.6)*.047+.4).a*.4; m=.35+1.3*smoothstep(.25,.8,m);
      vec3 c=mix(vec3(.45,.03,.004),vec3(1.1,.26,.02),smoothstep(0.,.6,d)); acc+=c*(d*m*dt*exp(-t*.0012)); }
    /* over the lava's own face the glow is held back (as Magma does over its rock), so the dark crust and cracks stay readable; soft, since the map is */
    if(D<5e4){ vec2 q=((uEye+rd*D).xz-uGrid.xy)/uGrid.z; if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))) acc*=mix(1.,.08,smoothstep(.12,.6,texture(uN,q).x)); }
    acc*=uAir.x*.13; acc/=1.+dot(acc,vec3(.3,.5,.2))*.5;   /* looking along the flow it glows, it does not burn out */
    o=vec4(acc*uExp,hot); }`;
const LAIR_SMOOTH = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uL,uScene; uniform vec2 uPx;
void main(){ ivec2 z=textureSize(uScene,0); float dc=max(texelFetch(uScene,ivec2(vUv*vec2(z)),0).a,.1), w=0.; vec4 s=vec4(0.);
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 q=vUv+vec2(x,y)*uPx; float d=texelFetch(uScene,ivec2(clamp(q,0.,.999)*vec2(z)),0).a, k=1./(.06+abs(d-dc)/dc)*exp(-float(x*x+y*y)*.18); s+=texture(uL,q)*k; w+=k; } o=s/w; }`;
const LAIR_OUT = `#version 300 es
precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D uSrc,uL,uT1; uniform float uTime,uShim,uAspect;
void main(){ vec4 g=texture(uL,vUv); vec2 n=vec2(vUv.x*uAspect,vUv.y);
  vec2 a=texture(uT1,n*vec2(1.9,.8)-vec2(0.,uTime*.11)).ba-.5, b=texture(uT1,n*vec2(4.6,1.8)+vec2(.37,-uTime*.25)).ab-.5;
  vec2 q=clamp(vUv+(a+b*.6)*vec2(1.,.5)*uShim*.0065*smoothstep(.6,9.,g.a),.001,.999); float keep=texture(uSrc,vUv).a; vec4 s=texture(uSrc,q);
  if(s.a<keep*.6) s=texture(uSrc,vUv);   /* never drag something near over what is behind it */
  o=vec4(s.rgb+texture(uL,q).rgb,keep); }`;
class LavaAir {
  constructor(steps) {
    this.steps = steps;
    [this.pH, this.pB, this.pM, this.pS, this.pO] = [LAIR_HEAT, LAIR_BLUR, LAIR_FS(), LAIR_SMOOTH, LAIR_OUT].map(f => geProgram(f));
    this.N = [fbo(160, 160), fbo(160, 160)];
    this.W = [fbo(80, 80), fbo(80, 80)];
    this.n = 0;
  }
  pass(p, u, t) {
    geUse(p, u);
    target(t);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  size(w, h) {
    const a = Math.max(8, Math.round(w / 3)), b = Math.max(8, Math.round(h / 3));
    if (this.w === w && this.h === h)
      return;
    for (const f of [this.L, this.L2, this.C])
      if (f)
        f.dispose();
    this.L = fbo(a, b);
    this.L2 = fbo(a, b);
    this.C = fbo(w, h);
    Object.assign(this, { w, h, a, b });
  }
  /* S: the lava simulation, hot: where it glows (the probe's list), tex: the skin's noise texture */
  draw(X, U, S, hot, tex, P) {
    const k = P.lavaAir ?? 1, sh = P.lavaShimmer ?? 1, F = X.buf.fin, reach = P.lavaAirH ?? 14;
    if (k <= 0 || !hot || !hot.length)
      return;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], pad = 14 + reach;
    for (const h of hot)
      [h.x, h.y, h.z].forEach((v, i) => {
        lo[i] = Math.min(lo[i], v - pad);
        hi[i] = Math.max(hi[i], v + pad + (i === 1 ? reach * 1.5 : 0));
      });
    lo[1] = Math.max(lo[1], -.5);
    this.size(X.w, X.h);
    S.begin();
    const D = { tex: S.D.T[0] }, blur = (T, r) => {
      this.pass(this.pB, { uT: { tex: T[0].tex }, uDir: [r / S.size, 0] }, T[1]);
      this.pass(this.pB, { uT: { tex: T[1].tex }, uDir: [0, r / S.size] }, T[0]);
    };
    this.pass(this.pH, { uD0: D, uBed: { tex: S.bed }, uCells: S.n }, this.N[0]);
    blur(this.N, 1.6);
    this.pass(this.pB, { uT: { tex: this.N[0].tex }, uDir: [4 / S.size, 0] }, this.W[0]);
    blur(this.W, 5);
    this.n++;
    const src = { tex: F.T ? F.T[0].tex : F.tex };
    this.pass(this.pM, { ...U, ...FXR.camU(X.eye, X.cam, X.zoom, X.aspect), uScene: src, uN: { tex: this.N[0].tex }, uW: { tex: this.W[0].tex }, uT1: { tex }, uGrid: [S.x0, S.z0, S.size, 0], uB0: lo, uB1: hi, uAir: [k * (P.lavaGlow ?? 1), reach, 0], uSteps: this.steps, uJit: this.n % 8 * 5.588 }, this.L);
    this.pass(this.pS, { uL: { tex: this.L.tex }, uScene: src, uPx: [1 / this.a, 1 / this.b] }, this.L2);
    this.pass(this.pO, { uSrc: src, uL: { tex: this.L2.tex }, uT1: { tex }, uTime: U.uTime ?? S.time, uShim: sh, uAspect: X.aspect }, this.C);
    /* back into the finished frame */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.C.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.fb);
    gl.blitFramebuffer(0, 0, X.w, X.h, 0, 0, X.w, X.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
if (typeof CREDITS !== 'undefined')
  CREDITS[0][1].push(['Volumetric lava glow, after Magma (Codevember 2026 #23) by Jaume Sanchez Elias', 'MIT \u00a9 2026 Jaume Sanchez', 'https://github.com/spite/codevember-2026/tree/main/23', 'The glow in the air over the lava.']);
