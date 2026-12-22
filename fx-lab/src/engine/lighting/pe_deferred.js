/* =====================================================================
   Predator Engine · lighting · deferred lights (lighting/pe_deferred.js): class DeferredLights (Deferred). The deferred half of the hybrid renderer.
   When it is on, the scene buffer gets two more layers: the surface normal (octahedral, 8 bits a side) and the surface colour (albedo), written by the lit
   surfaces (terrain, roads, plants, placed objects, the player) through geGB() in the shared lighting code, only while the solid world is drawn (passes 99.5 to
   102.5; every other pass writes the colour layer alone). After the solid world, each deferred light is drawn as a small screen rectangle over just the pixels
   its sphere can reach: the pixel's position comes back from the scene's distance channel, its normal and colour from the two layers, and the light is added
   into a light buffer; one full-screen add puts the light buffer into the scene, before the glows and the water, so reflections and refraction show it.
   Cost: per light, only the pixels inside its sphere on screen. Hundreds of small lights cost about what one full-screen pass costs.
   Which lights: every light whose mode is not 'forward' (LightMgr; 'auto' is the default). 'forward' lights (the car's headlights) keep the forward slots.
   On: setting lightPath — Auto (on for the High tier and up: the phone tiers stay forward), Forward only, Hybrid; Clustered turns it off. Command: deferred.
   Light modes (lighting/pe_lightmap.js): a 'baked' light is not drawn here; a 'both' light skips the pixels whose surface has the light map (normal layer a = .75).
   ===================================================================== */
const GED_VS = `#version 300 es
  precision highp float; layout(location=0) in vec4 aR; layout(location=1) in vec4 aL0; layout(location=2) in vec4 aL1; layout(location=3) in vec4 aL2; flat out vec4 vL0; flat out vec4 vL1; flat out vec4 vL2;
  void main(){ int v=gl_VertexID; vec2 q=vec2(v==1||v==4||v==5?1.:0.,v==2||v==3||v==5?1.:0.); vL0=aL0; vL1=aL1; vL2=aL2; gl_Position=vec4(mix(aR.xy,aR.zw,q),0.,1.); }`;
const GED_FS = () => GE_HEAD + `flat in vec4 vL0; flat in vec4 vL1; flat in vec4 vL2; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uGC,uGN,uGA;
  void main(){ ivec2 px=ivec2(gl_FragCoord.xy); float dist=texelFetch(uGC,px,0).a; if(dist>4.8e4) discard; vec4 nn=texelFetch(uGN,px,0); if(nn.a<.5||vL1.w>.5&&nn.a<.9) discard;   /* a baked + real-time light skips surfaces that have the light map (they have it baked) */
    vec2 sp=gl_FragCoord.xy/vec2(textureSize(uGC,0))*2.-1.; vec3 rd=normalize(uCamF*uZoom+uCR*sp.x*uAspect+uCU*sp.y), p=uEye+rd*dist, d=vL0.xyz-p; float dd=dot(d,d); if(dd>vL0.w*vL0.w) discard;
    vec3 n=geOctD(nn.xy), alb=texelFetch(uGA,px,0).rgb; alb*=alb; float dl=sqrt(dd); vec3 L=d/dl; float nl=max(dot(n,L),0.); if(nl<=0.) discard;
    float k=vL2.w<-1.5?1.:smoothstep(vL2.w,vL2.w+(1.-vL2.w)*.35,dot(-L,vL2.xyz)), fall=1.-smoothstep(vL0.w*.6,vL0.w,dl);
    float ro=nn.b; vec3 H=normalize(L-rd); float spc=pow(max(dot(n,H),0.),mix(6.,240.,1.-ro))*(1.-ro)*(1.-ro)*(.25+.75*(1.-ro))*2.;   /* a highlight: sharp on smooth things (wet sand, the car), none on rough ground */
    o0=vec4((alb*nl+spc*nl)*vL1.rgb*k*fall/(dd+.3)*uExp*exp(-uFog*dist),1.); }`;
const GED_CMP = GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uL; void main(){ o0=vec4(texture(uL,vUv).rgb,0.); }`;
class DeferredLights extends PESystem {
  static key = 'deferred';
  static needs = ['lights', 'tiers'];
  constructor() {
    super('lighting.deferred', { label: 'Deferred lights: normal and colour layers, lights drawn over the pixels they reach', file: 'lighting/pe_deferred.js', groups: ['Light shafts and spot lights'], isOn: P => P.lightPath !== GE_LIGHTPATH[1] });
    this.active = false;
    this.L = null;
    this.vao = null;
    this.buf = null;
    this.cap = 0;
    this.data = null;
    this.n = 0;
    this.px = 0;
    this.prog = null;
    this.cmp = null;
    this.failed = '';
  }
  want(P) {
    const m = P.lightPath || GE_LIGHTPATH[0];
    if (m === GE_LIGHTPATH[1])
      return false;
    if (m === GE_LIGHTPATH[2])
      return true;
    if (m === GE_LIGHTPATH[3])
      return false; /* clustered forward (lighting/pe_clusters.js) */
    const t = this.R && this.R.tiers && this.R.tiers.now;
    return /High|Super/.test(t || '');
  }
  init(R) {
    this.R = R;
    const D = this, G = R.engine;
    Predator.flag(this.name, () => this.active ? 'GBUF' : '');
    Predator.step('lighting.deferred', 'deferred lights on or off (rebuilds the scene buffer with its layers)', function (dt, t, P) {
      const w = D.want(P);
      if (w !== D.active) {
        D.active = w;
        this.ow = 0;
      }
    }, 9);
    Object.assign(GameEngine, { passGBClear(X) {
        D.clear(X);
      }, passGBOn(X) {
        D.layers(X.g, true);
      }, passGBOff(X) {
        D.layers(X.g, false);
      }, passDeferred(X) {
        D.draw(this, X);
      } });
    Predator.pass({ fn: 'passGBClear', sys: 'lighting.deferred', label: 'deferred: clear the normal and colour layers', reads: 'g', makes: '', at: 85 });
    Predator.pass({ fn: 'passGBOn', sys: 'lighting.deferred', label: 'deferred: solid world writes its layers', reads: 'g', makes: '', at: 99.5 });
    Predator.pass({ fn: 'passGBOff', sys: 'lighting.deferred', label: 'deferred: colour layer only', reads: 'g', makes: '', at: 102.5 });
    Predator.pass({ fn: 'passDeferred', sys: 'lighting.deferred', label: 'deferred lights', reads: 'P g', makes: '', at: 104 });
    R.commands.on('deferred', () => this.report(), 'deferred lights: on, how many drawn');
    GE.deferred = () => this.report();
  }
  /* the scene buffer's layers: [colour+distance] or [colour+distance, normal, albedo] (core/render.js asks here when it builds the buffer) */
  formats() {
    return this.active ? [{ internal: gl.RGBA8, type: gl.UNSIGNED_BYTE }, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE }].map(f => ({ fmt: f, filter: gl.NEAREST })) : [];
  }
  has(g) {
    return this.active && g && g.T && g.T.length >= 3;
  }
  clear(X) {
    const g = X.g;
    if (!this.has(g))
      return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, g.fb);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    const z = new Float32Array(4);
    gl.clearBufferfv(gl.COLOR, 1, z);
    gl.clearBufferfv(gl.COLOR, 2, z);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
  }
  layers(g, on) {
    if (!this.has(g))
      return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, g.fb);
    gl.drawBuffers(on ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2] : [gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
  }
  /* each light's screen rectangle: the eight corners of the cube round its sphere, projected; a light round the camera covers the whole screen */
  rect(VP, l, out, o) {
    let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
    const r = l.r;
    for (let i = 0; i < 8; i++) {
      const x = l.p[0] + (i & 1 ? r : -r), y = l.p[1] + (i & 2 ? r : -r), z = l.p[2] + (i & 4 ? r : -r);
      const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
      if (cw <= .05) {
        x0 = y0 = -1;
        x1 = y1 = 1;
        break;
      }
      const nx = cx / cw, ny = cy / cw;
      if (nx < x0)
        x0 = nx;
      if (nx > x1)
        x1 = nx;
      if (ny < y0)
        y0 = ny;
      if (ny > y1)
        y1 = ny;
    }
    x0 = Math.max(-1, x0);
    y0 = Math.max(-1, y0);
    x1 = Math.min(1, x1);
    y1 = Math.min(1, y1);
    if (x1 <= x0 || y1 <= y0)
      return false;
    out[o] = x0;
    out[o + 1] = y0;
    out[o + 2] = x1;
    out[o + 3] = y1;
    return (x1 - x0) * (y1 - y0) * .25;
  }
  draw(G, X) {
    const { P, g, VP, U, geoOn } = X;
    this.n = 0;
    this.px = 0;
    if (!this.has(g) || !geoOn)
      return;
    const M = this.R.lights, L = [];
    M.each(l => {
      if (l.mode !== 'forward' && M.live(l))
        L.push(l);
    });
    if (!L.length)
      return;
    if (!this.prog && !this.failed) {
      try {
        this.prog = geProgram(GED_FS(), GED_VS);
        this.cmp = geProgram(GED_CMP);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (typeof PELog !== 'undefined')
          PELog.add('deferred light shader', this.failed);
      }
    }
    if (!this.prog)
      return;
    if (!this.vao) {
      this.vao = gl.createVertexArray();
      this.buf = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
    }
    if (L.length > this.cap) {
      this.cap = Math.max(64, L.length * 2);
      this.data = new Float32Array(this.cap * 16);
    }
    const A = this.data, k = P.lampPower ?? 1;
    let n = 0, area = 0;
    for (const l of L) {
      const o = n * 16, a = this.rect(VP, l, A, o);
      if (a === false)
        continue;
      area += a;
      A[o + 4] = l.p[0];
      A[o + 5] = l.p[1];
      A[o + 6] = l.p[2];
      A[o + 7] = l.r;
      A[o + 8] = l.c[0] * k;
      A[o + 9] = l.c[1] * k;
      A[o + 10] = l.c[2] * k;
      A[o + 11] = M.both(l) ? 1 : 0;
      if (l.type === 'spot' && l.d) {
        const m = Math.hypot(l.d[0], l.d[1], l.d[2]) || 1;
        A[o + 12] = l.d[0] / m;
        A[o + 13] = l.d[1] / m;
        A[o + 14] = l.d[2] / m;
        A[o + 15] = l.cone ?? .9;
      }
      else {
        A[o + 12] = A[o + 13] = A[o + 14] = 0;
        A[o + 15] = -2;
      }
      n++;
    }
    if (!n)
      return;
    this.n = n;
    this.px = area;
    const w = g.w, h = g.h;
    if (!this.L || this.L.w !== w || this.L.h !== h) {
      if (this.L)
        this.L.dispose();
      this.L = geRT(w, h, { fmt: HALF, filter: gl.NEAREST });
      this.L.w = w;
      this.L.h = h;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, A.subarray(0, n * 16), gl.DYNAMIC_DRAW);
    target(this.L);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    geUse(this.prog, { ...U, uGC: { tex: g.T[0].tex }, uGN: { tex: g.T[1].tex }, uGA: { tex: g.T[2].tex } });
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gePA('deferred lights: the lights (instanced)');
    if (typeof Ssao !== 'undefined' && Ssao.takeL && Ssao.takeL(X, this.L)) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      if (G.pm)
        G.pm('deferred lights');
      return;
    } /* v181 (aoMerge): the occlusion pass adds the lights in the same pass */
    target(g);
    this.layers(g, false);
    gl.colorMask(true, true, true, false);
    geUse(this.cmp, { uL: { tex: this.L.tex } });
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if (G.pm)
      G.pm('deferred lights');
  }
  report() {
    return { on: this.active, path: this.active ? 'hybrid: deferred + forward' : 'forward only', deferredLights: this.n, screenCover: +this.px.toFixed(2), failed: this.failed || undefined };
  }
}
