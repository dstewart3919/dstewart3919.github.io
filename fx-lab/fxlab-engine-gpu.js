/* =====================================================================
   Predator Engine · WebGPU engine (engine-gpu/gpu_engine.js): class PEGpuEngine (GpuEngine). v178, the first piece of the second engine.
   Two engines under the hood (the WebGL engine in engine/, this one in engine-gpu/), one world: everything that is not drawing is shared (world generation,
   the heightfield, physics, player, camera, settings, wind, sound, the Report), and each engine draws it its own way. The tab chooses: Game Engine (WebGL) or
   Game Engine (WebGPU) (page address #game_engine_gpu). This file is built on its own (split/fxlab-engine-gpu.js) and loaded only when that tab opens.
   How a frame goes in WebGPU mode (engine/core/pe_core.js render): the shared engine runs frameSetup (simulation, camera, sun and sky colours into X), this engine
   draws from X into its own canvas, then the shared frameEnd runs. The WebGL engine's drawing passes are skipped.
   Draws so far:
   terrain  the shared heightfield, ids and ocean mask (G.Tbuf: height, material id, spring, ocean; re-sent when it changes). Normals are worked out per pixel
        from the heightfield. The ground is the WebGL engine's mapping rules (grass, dune grass, beach, rock and shore rock on slopes, snow by height and
        slope, the sea bed) blended by height with the painted and climate ids, sampled from the same ground textures the WebGL engine makes (the
        Parallax Texture Generator layers it keeps on the CPU, GameEngine.tx.cpu: copied once into a texture array with mipmaps); a layer that is not
        made yet is the layer's map colour with noise detail. A wet, darker shore; bump from the texture height; occlusion from the heightfield.
   sea      a plane at level 0, only over the open sea (the ocean mask) and only where the ground is below it, so it never fights the ground lying at sea
        level; its edge fades by depth. Depth is reversed (1 near, 0 far, 32-bit float), so far ground and sea do not fight either.
   rocks    the static rocks from engine/rocks (Rocks.meshFor: the merged mesh, cut below the ground), uploaded once per build and drawn in one call.
   sky      sun and fog. Light from the shared frameSetup (sunC, ambS, ambG, fogC, the sky colours); fog as the WebGL engine's (Fog setting); ACES tone.
   16-bit maths (shader-f16) in the colour blending and lighting where the device has it; the WebGPU engine group's setting turns it off (32-bit), and if the
   16-bit shaders ever fail to build it falls back to 32-bit by itself (the Report line says so).
   Not yet: plants, roads, clouds, water simulation, shadows, objects, effects, post.
   ===================================================================== */
const GPU_F16 = ['Auto (16-bit where the device has it)', 'Off (32-bit everywhere)'];
class PEGpuEngine {
  constructor() {
    this.ready = false;
    this.opening = false;
    this.why = 'not started';
    this.cv = null;
    this.ctx = null;
    this.device = null;
    this.f16 = false;
    this.hasF16 = false;
    this.f16Fail = '';
    this.tSig = '';
    this.tN = 0;
    this.frames = 0;
    this.ms = 0;
    this.mt = null;
    this.mtRes = 0;
    this.mtSrc = [];
    this.mtOn = [];
    this.layers = 0;
    this.rk = null;
    this.rkVer = -1;
    this.f16Want = null;
    this.rebuilding = false;
  }
  async start() {
    if (this.ready || this.opening)
      return;
    this.opening = true;
    this.why = 'opening';
    try {
      if (!navigator.gpu)
        throw new Error('this browser has no WebGPU');
      const A = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!A)
        throw new Error('no WebGPU adapter');
      this.hasF16 = A.features.has('shader-f16');
      this.device = await A.requestDevice({ requiredFeatures: this.hasF16 ? ['shader-f16'] : [] });
      this.device.lost.then(i => {
        this.ready = false;
        this.why = 'device lost: ' + (i && i.message || '');
      });
      this.format = navigator.gpu.getPreferredCanvasFormat();
      this.makeCanvas();
      this.setup();
      await this.pipelines(this.wantF16(this.lastP));
      this.ready = true;
      this.why = 'on';
    }
    catch (e) {
      this.why = 'cannot start: ' + (e && e.message || e);
    }
    this.opening = false;
  }
  wantF16(P) {
    return this.hasF16 && !(P && P.gpuF16 === GPU_F16[1]);
  }
  makeCanvas() {
    const gc = document.getElementById('c');
    const cv = document.createElement('canvas');
    cv.id = 'cgpu';
    cv.style.cssText = 'position:absolute;display:none;pointer-events:none;';
    gc.parentNode.insertBefore(cv, gc.nextSibling);
    this.cv = cv;
    this.ctx = cv.getContext('webgpu');
    this.ctx.configure({ device: this.device, format: this.format, alphaMode: 'opaque' });
  }
  show(on) {
    if (!this.cv)
      return;
    const gc = document.getElementById('c');
    if (on) {
      const r = gc.getBoundingClientRect(), pr = gc.offsetParent ? gc.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
      Object.assign(this.cv.style, { display: 'block', left: (r.left - pr.left) + 'px', top: (r.top - pr.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
      gc.style.visibility = 'hidden';
    }
    else {
      this.cv.style.display = 'none';
      gc.style.visibility = '';
    }
  }
  /* buffers and textures that do not depend on the shaders */
  setup() {
    const D = this.device, N = GE_N;
    this.ubuf = D.createBuffer({ size: 336, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.mbuf = D.createBuffer({ size: GE_NL * 3 * 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.htex = D.createTexture({ size: [N, N], format: 'rgba32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); /* G.Tbuf: height, material id, spring, ocean */
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    let k = 0;
    for (let j = 0; j < N - 1; j++)
      for (let i = 0; i < N - 1; i++) {
        const a = j * N + i;
        idx.set([a, a + N, a + 1, a + 1, a + N, a + N + 1], k);
        k += 6;
      }
    this.ibuf = D.createBuffer({ size: idx.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    D.queue.writeBuffer(this.ibuf, 0, idx);
    this.icount = idx.length;
    this.samp = D.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 });
    this.matTex(256);
  }
  /* the ground layers' texture array (albedo, height in alpha), one layer per material id, with mipmaps; until a layer arrives from the WebGL engine's generator
     its flag stays off and the shader paints the layer's map colour with noise */
  matTex(res) {
    const D = this.device;
    if (this.mt)
      this.mt.destroy();
    this.mtRes = res;
    this.mtLv = Math.log2(res) + 1;
    this.mtSrc = [];
    this.mtOn = new Array(GE_NL).fill(0);
    this.layers = 0;
    this.mt = D.createTexture({ size: [res, res, GE_NL], mipLevelCount: this.mtLv, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.bT = null;
  }
  layerUp(L, src) {
    const D = this.device;
    let w = this.mtRes, a = src;
    for (let m = 0; m < this.mtLv; m++) {
      D.queue.writeTexture({ texture: this.mt, mipLevel: m, origin: [0, 0, L] }, a, { bytesPerRow: w * 4, rowsPerImage: w }, [w, w, 1]);
      if (w === 1)
        break;
      const h = w >> 1, b = new Uint8Array(h * h * 4);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < h; i++)
          for (let c = 0; c < 4; c++) {
            const s = ((2 * j) * w + 2 * i) * 4 + c;
            b[(j * h + i) * 4 + c] = (a[s] + a[s + 4] + a[s + w * 4] + a[s + w * 4 + 4] + 2) >> 2;
          } /* the next mip: 2x2 average */
      a = b;
      w = h;
    }
  }
  materials(W, P) {
    const X = W.tx;
    if (!X)
      return;
    const res = X.res || 256;
    if (res !== this.mtRes)
      this.matTex(res);
    if (X.cpu)
      for (let L = 0; L < GE_NL; L++) {
        const s = X.cpu[L];
        if (s && s !== this.mtSrc[L] && s.length === res * res * 4) {
          this.mtSrc[L] = s;
          this.layerUp(L, s);
          if (!this.mtOn[L]) {
            this.mtOn[L] = 1;
            this.layers++;
          }
        }
      }
    let M;
    try {
      M = W.mats(P);
    }
    catch (e) {
      M = null;
    }
    const f = new Float32Array(GE_NL * 12);
    for (let i = 0; i < GE_NL; i++) {
      const a = M ? M.uMA.v4.slice(i * 4, i * 4 + 4) : [1, 1, 1, .9], b = M ? M.uMB.v4.slice(i * 4, i * 4 + 4) : [0, 0, 0, 1 / 1.5], c = GE_PAL[i].map(v => Math.pow(v / 255, 2.2));
      f.set(a, i * 4);
      f.set([b[0], b[1], this.mtOn[i], b[3] || 1 / 1.5], (GE_NL + i) * 4);
      f.set([...c, 1], (2 * GE_NL + i) * 4);
    } /* a: tint, roughness · b: relief, -, texture made, 1/tile · c: map colour */
    this.device.queue.writeBuffer(this.mbuf, 0, f);
  }
  /* the shaders; f16 = 16-bit colour maths (needs the device's shader-f16) */
  async pipelines(f16) {
    const D = this.device;
    D.pushErrorScope('validation');
    this.build(f16);
    const e = await D.popErrorScope();
    if (e && f16) {
      this.f16Fail = String(e.message || e).slice(0, 120);
      D.pushErrorScope('validation');
      this.build(false);
      const e2 = await D.popErrorScope();
      if (e2)
        throw new Error(e2.message);
    }
    else if (e)
      throw new Error(e.message);
  }
  build(f16) {
    const D = this.device, N = GE_N, NL = GE_NL;
    this.f16 = f16;
    this.f16Want = f16;
    const h = f16 ? 'enable f16;\nalias hf=f16; alias hv3=vec3<f16>;\n' : 'alias hf=f32; alias hv3=vec3<f32>;\n';
    const U = `struct U { vp:mat4x4f, ivp:mat4x4f, eye:vec4f, sunL:vec4f, sunC:vec4f, skyT:vec4f, skyH:vec4f, fogC:vec4f, ambS:vec4f, ambG:vec4f, p:vec4f, p2:vec4f, p3:vec4f, p4:vec4f, p5:vec4f };
      /* p: world size, time, exposure, sun up · p2: sea on, beach to (m), rock slope, snow above (m) · p3: wet shore, height blend, fog density, colour drift
         p4: haze height (0 = even fog), -, -, sea level · p5: blend zone (cells), blend edge noise, bump, glints */
      @group(0) @binding(0) var<uniform> u:U;`;
    const common = h + U + `
      fn aces(x:vec3f)->vec3f { return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),vec3f(0.),vec3f(1.)); }
      fn tone(c:vec3f)->vec3f { return pow(aces(max(c,vec3f(0.))*u.p.z),vec3f(1./2.2)); }   /* ACES, as the WebGL engine's post, then to the screen */
      fn fog(c:vec3f,w:vec3f)->vec3f { var od=u.p3.z*distance(w,u.eye.xyz); let H=u.p4.x;                  /* the WebGL engine's fog (geFog): thinning with height when it has a haze height */
        if(H>0.){ let y0=max(u.eye.y,0.); let y1=max(w.y,0.); let dy=y1-y0; if(abs(dy)>1.){ od*=H*(exp(-y0/H)-exp(-y1/H))/dy; } else { od*=exp(-y0/H); } }
        return mix(c,u.fogC.rgb,1.-exp(-od)); }
      fn h13(q:vec3f)->f32 { var p=fract(q*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      fn vn3(p:vec3f)->f32 { let i=floor(p); let f=fract(p); let w=f*f*(3.-2.*f);
        return mix(mix(mix(h13(i),h13(i+vec3f(1.,0.,0.)),w.x),mix(h13(i+vec3f(0.,1.,0.)),h13(i+vec3f(1.,1.,0.)),w.x),w.y),
                   mix(mix(h13(i+vec3f(0.,0.,1.)),h13(i+vec3f(1.,0.,1.)),w.x),mix(h13(i+vec3f(0.,1.,1.)),h13(i+vec3f(1.,1.,1.)),w.x),w.y),w.z); }
      fn fbm3(q:vec3f)->f32 { var p=q; var s=0.; var a=.5; for(var i=0;i<3;i++){ s+=a*vn3(p); p=p*2.03+17.1; a*=.5; } return s/.875; }`;
    const tex = `
      @group(0) @binding(1) var tm:texture_2d<f32>;
      fn T(i:i32,j:i32)->vec4f { return textureLoad(tm,vec2i(clamp(i,0,${N - 1}),clamp(j,0,${N - 1})),0); }
      fn Tb(uv:vec2f)->vec4f { let g=uv*${N}.-.5; let f=fract(g); let i=vec2i(floor(g)); return mix(mix(T(i.x,i.y),T(i.x+1,i.y),f.x),mix(T(i.x,i.y+1),T(i.x+1,i.y+1),f.x),f.y); }
      fn Hb(uv:vec2f)->f32 { return Tb(uv).r; }`;
    const terr = common + tex + `
      @group(0) @binding(2) var mt:texture_2d_array<f32>;
      @group(0) @binding(3) var ms:sampler;
      struct M { a:array<vec4f,${NL}>, b:array<vec4f,${NL}>, c:array<vec4f,${NL}> };
      @group(0) @binding(4) var<uniform> m:M;
      struct VO { @builtin(position) pos:vec4f, @location(0) w:vec3f };
      @vertex fn vs(@builtin(vertex_index) vi:u32)->VO { let i=i32(vi%${N}u); let j=i32(vi/${N}u); let S=u.p.x;
        let x=((f32(i)+.5)/${N}.-.5)*S; let z=((f32(j)+.5)/${N}.-.5)*S; var o:VO; o.w=vec3f(x,T(i,j).r,z); o.pos=u.vp*vec4f(o.w,1.); return o; }
      var<private> gP:vec3f; var<private> gN:vec3f; var<private> gDx:vec3f; var<private> gDy:vec3f; var<private> gH:f32; var<private> gRo:f32;
      fn tx2(L:i32,uv:vec2f,dx:vec2f,dy:vec2f)->vec4f { return textureSampleGrad(mt,ms,uv,L,dx,dy); }
      /* one tile, and a larger turned copy of itself cross-faded by slow noise, so the repeat does not show */
      fn matTex(L:i32,uv:vec2f,dx:vec2f,dy:vec2f)->vec4f { let R=mat2x2f(.8,.6,-.6,.8); let a=tx2(L,uv,dx,dy); let b=tx2(L,R*uv*.43+vec2f(.37,.71),R*dx*.43,R*dy*.43);
        return mix(a,b,smoothstep(.3,.7,vn3(vec3f(uv*.11,f32(L)*1.7)))*.6); }
      /* a layer's colour (linear) at this pixel; gH = its height, gRo = its roughness */
      fn matCol(id:i32)->vec3f { let s=m.b[id].w; gRo=m.a[id].w; var t:vec4f;
        if(m.b[id].z>.5){ if(id==4||id==25){ var w=pow(abs(gN),vec3f(4.)); w/=w.x+w.y+w.z;   /* rock is triplanar, so cliffs do not stretch */
            t=matTex(id,gP.xz*s,gDx.xz*s,gDy.xz*s)*w.y+matTex(id,gP.zy*s,gDx.zy*s,gDy.zy*s)*w.x+matTex(id,gP.xy*s,gDx.xy*s,gDy.xy*s)*w.z; }
          else { t=matTex(id,gP.xz*s,gDx.xz*s,gDy.xz*s); }
          gH=t.a; return pow(t.rgb,vec3f(2.2))*m.a[id].rgb; }
        let d=fbm3(gP*vec3f(1.3,2.6,1.3)+f32(id)*3.1); let e=vn3(gP*7.+f32(id)); gH=d*.7+e*.3;   /* not made yet: its map colour with noise detail */
        return m.c[id].rgb*(.62+.55*d)*(.9+.2*e); }
      fn hmx(w:f32,h0:f32,h1:f32)->f32 { return clamp(w+(h1-h0)*u.p3.y*(1.-abs(2.*w-1.)),0.,1.); }   /* height blend: the higher texture shows through first */
      @fragment fn fs(v:VO)->@location(0) vec4f { let p=v.w; let S=u.p.x; let uc=p.xz/S+.5; let tx=1./${N}.; let cell=S/${N}.;
        gP=p; gDx=dpdx(p); gDy=dpdy(p);
        let hc0=Hb(uc); let hL=Hb(uc-vec2f(tx,0.)); let hR=Hb(uc+vec2f(tx,0.)); let hB=Hb(uc-vec2f(0.,tx)); let hT=Hb(uc+vec2f(0.,tx));
        var n=normalize(vec3f(hL-hR,2.*cell,hB-hT)); gN=n;                                                              /* the normal, per pixel, from the heightfield */
        let dist=distance(p,u.eye.xyz); let V=(p-u.eye.xyz)/dist; let slope=1.-n.y; let hs=p.y-u.p4.w; let seaOn=u.p2.x;
        let nz=fbm3(vec3f(p.xz*.06,7.)); let nz2=vn3(vec3f(p.xz*.21,11.));
        /* the WebGL engine's mapping rules (material id 0 = Auto) */
        let tanS=min(length(n.xz)/max(n.y,.2),3.); let bw=1.8+5.*tanS; let bH=u.p2.y;
        let wB=seaOn*(1.-smoothstep(bH-bw*.75,bH+bw*.25,hs+(nz-.5)*(1.6+2.*tanS)+(nz2-.5)*bw*.5));
        let wR=smoothstep(u.p2.z-.09,u.p2.z+.09,slope+(nz-.5)*.1+(nz2-.5)*.05); let bT=bH+bw*.25;
        let wD=seaOn*(1.-smoothstep(bT-.3,bT+1.4+bw*.9,hs+(nz2-.5)*(1.+bw*.45)+(nz-.5)*1.2));
        let wU=seaOn*(1.-smoothstep(-.3,.1,hs+(nz2-.5)*.2));
        let wS=smoothstep(-5.,5.,hs-u.p2.w+(nz-.5)*16.)*(1.-smoothstep(.3,.6,slope));
        /* painted and climate ids, over a jittered lattice one blend zone wide */
        var ids=array<i32,4>(0,0,0,0); var wts=array<f32,4>(0.,0.,0.,0.); let bz=max(u.p5.x,1.);
        let g=uc*${N}./bz+(vec2f(vn3(vec3f(p.xz*.3,3.)),vn3(vec3f(p.xz*.3,9.)))-.5)*u.p5.y-.5; let gi=floor(g); let gf=g-gi;
        for(var q=0;q<4;q++){ let o=vec2f(f32(q&1),f32(q>>1u)); let c=vec2i((gi+o+.5)*bz); let id=clamp(i32(T(c.x,c.y).g+.5),0,${NL - 1}); let ww=mix(1.-gf,gf,o); let wq=ww.x*ww.y;
          var put=false; for(var s=0;s<4;s++){ if(!put&&(wts[s]==0.||ids[s]==id)){ ids[s]=id; wts[s]+=wq; put=true; } } }
        var au=false; for(var s=0;s<4;s++){ if(ids[s]==0&&wts[s]>.002){ au=true; } }
        /* rock (shore rock by the water) is shared by the rules and steep painted ground */
        var cR=vec3f(.3); var hRk=.5; var rR=.8; var kR=0.;
        if(wR>.001){ let nw=seaOn*(1.-smoothstep(2.5,7.,hs+(nz2-.5)*2.)); if(nw<.999){ cR=matCol(4); hRk=gH; rR=gRo; }
          if(nw>.01){ let cs=matCol(25); cR=mix(cR,cs,nw); hRk=mix(hRk,gH,nw); rR=mix(rR,gRo,nw); } }
        var ac=vec3f(0.); var hc=.5; var aro=.9;
        if(au){ ac=matCol(2); hc=gH; aro=gRo; var k=0.;
          if(wD>.001&&wB<.999){ let c1=matCol(24); k=hmx(wD,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,gRo,k); hc=mix(hc,gH,k); }   /* dune grass, sand to grass */
          if(wB>.001){ let c1=matCol(1); k=hmx(wB,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,gRo,k); hc=mix(hc,gH,k); }                /* the beach */
          if(wR>.001){ k=hmx(wR,hc,hRk); ac=mix(ac,cR,k); aro=mix(aro,rR,k); hc=mix(hc,hRk,k); kR=k; }                              /* rock on the slopes */
          if(wS>.001){ let c1=matCol(5); k=hmx(wS,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,gRo,k); hc=mix(hc,gH,k); }                /* snow: high, and not too steep */
          k=wU*(1.-kR); if(k>.001){ let c1=matCol(7); ac=mix(ac,mix(c1,cR,kR),k); aro=mix(aro,gRo,k); hc=mix(hc,gH,k); } }        /* the sea bed */
        var col=hv3(0.); var ro=0.; var hgt=0.; var ws=0.;
        for(var s=0;s<4;s++){ let wi=wts[s]; if(wi>.002){ var c:vec3f; var r:f32; var hh:f32; if(ids[s]==0){ c=ac; r=aro; hh=hc; } else { c=matCol(ids[s]); r=gRo; hh=gH; }
            let wq=wi*wi*(3.-2.*wi)*exp((hh-.5)*u.p3.y*6.*(1.-abs(2.*wi-1.))); col+=hv3(c)*hf(wq); ro+=r*wq; hgt+=hh*wq; ws+=wq; } }
        col/=hf(max(ws,1e-4)); ro/=max(ws,1e-4); hgt/=max(ws,1e-4);
        if(!au&&kR==0.&&wR>.001){ let k2=smoothstep(.2,.8,wR); col=mix(col,hv3(cR),hf(k2)); ro=mix(ro,rR,k2); }   /* painted areas: steep slopes still turn to rock */
        /* the wet shore: darker and glossy just above the sea, wet under it */
        let wet=clamp(seaOn*(1.-smoothstep(.1,1.1+tanS*.3,hs+(nz-.5)*.5))*u.p3.x,0.,1.);
        col*=hf(1.-.42*wet); ro=mix(ro,.06,wet);
        if(u.p3.w>0.&&hs>0.){ let mv=vn3(vec3f(p.xz*.0032,7.1))*.65+vn3(vec3f(p.xz*.013,3.3))*.35; let mh=vn3(vec3f(p.xz*.0021,11.7));   /* the satellite look */
          col*=hv3(max(vec3f(.3),1.+u.p3.w*((mv-.5)*vec3f(.55,.42,.3)+(mh-.5)*vec3f(.12,-.2,.08)))); }
        let m1=fbm3(vec3f(p.xz*.03,3.7)); let m3=vn3(vec3f(p.xz*.19+7.,1.)); col*=hf((.75+.4*m1)*(.92+.16*m3));   /* slow colour drift */
        /* relief from the blended texture height (derivative bump), fading with distance */
        let dhx=dpdx(hgt); let dhy=dpdy(hgt); let r1v=cross(gDy,n); let r2v=cross(n,gDx); let det=dot(gDx,r1v);
        if(abs(det)>1e-9){ n=normalize(n-(r1v*dhx+r2v*dhy)/det*u.p5.z*(1.-smoothstep(40.,90.,dist))/(1.+dist*.03)); }
        /* light: the shared sun, sky and ground light, occlusion from the heightfield */
        let t3=tx*3.; let ao=clamp(1.-((Hb(uc-vec2f(t3,0.))+Hb(uc+vec2f(t3,0.))+Hb(uc-vec2f(0.,t3))+Hb(uc+vec2f(0.,t3)))*.25-hc0)/(cell*3.)*1.5,.4,1.);
        let L=u.sunL.xyz; let nl=max(dot(n,L),0.); var sun=u.sunC.rgb*nl; if(hs<0.&&seaOn>.5){ sun*=exp(-.12*(-hs)); }
        let amb=mix(u.ambG.rgb,u.ambS.rgb,n.y*.5+.5);
        let H=normalize(L-V); let rq=clamp(ro,.04,1.); let spec=pow(max(dot(n,H),0.),mix(12.,160.,1.-rq))*(1.-rq)*(1.-rq)*.6*nl;
        let lit=vec3f(col*(hv3(sun*mix(1.,ao,.35))+hv3(amb*ao)))+u.sunC.rgb*spec;
        return vec4f(tone(fog(lit,p)),1.); }`;
    const sea = common + tex + `
      struct VO { @builtin(position) pos:vec4f, @location(0) w:vec3f };
      @vertex fn vs(@builtin(vertex_index) vi:u32)->VO { let c=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1)); let p=c[vi]*u.p.x*6.;
        var o:VO; o.w=vec3f(p.x,u.p4.w,p.y); o.pos=u.vp*vec4f(o.w,1.); return o; }
      @fragment fn fs(v:VO)->@location(0) vec4f { let uc=v.w.xz/u.p.x+.5; var d=1e3;
        if(all(uc>vec2f(0.))&&all(uc<vec2f(1.))){ let g=uc*${GE_N}.-.5; let i=vec2i(floor(g));
          let oc=max(max(T(i.x,i.y).a,T(i.x+1,i.y).a),max(T(i.x,i.y+1).a,T(i.x+1,i.y+1).a)); d=u.p4.w-Tb(uc).r;
          if(oc<.5||d<.02){ discard; } }                                  /* only the open sea, and only where the ground is under it: no fight with ground at sea level */
        let dist=distance(v.w,u.eye.xyz); let V=(v.w-u.eye.xyz)/dist; let t=u.p.y;
        let w1=vn3(vec3f(v.w.xz*.35+t*.4,t*.3)); let w2=vn3(vec3f(v.w.xz*.9-t*.3,t*.5+3.));
        let n=normalize(mix(vec3f((w1-.5)*.12+(w2-.5)*.06,1.,(w2-.5)*.12-(w1-.5)*.05),vec3f(0.,1.,0.),smoothstep(80.,400.,dist)));   /* small ripples, calm far away */
        let R=reflect(V,n); let fr=hf(.02)+hf(.98)*pow(hf(1.)-hf(max(dot(-V,n),0.)),hf(5.));
        let sky=mix(u.skyH.rgb,u.skyT.rgb,sqrt(clamp(R.y,0.,1.))); let deep=vec3f(.01,.05,.07)*(u.ambS.rgb+u.sunC.rgb*.3);
        let shal=vec3f(.06,.22,.2)*(u.ambS.rgb+u.sunC.rgb*.4); let body=mix(shal,deep,smoothstep(.5,8.,d));
        var c=mix(body,sky,f32(fr))+u.sunC.rgb*pow(max(dot(R,u.sunL.xyz),0.),400.)*4.;   /* the sun's glint */
        let foam=(1.-smoothstep(.02,.45,d))*smoothstep(.45,.75,vn3(vec3f(v.w.xz*1.4,t*.8))); c=mix(c,(u.ambS.rgb+u.sunC.rgb*max(u.sunL.y,0.))*.8,foam*.7);
        let a=clamp(max(1.-exp(-d*1.1),f32(fr)),0.,1.);                  /* the edge fades by depth, so the shore shows through */
        return vec4f(tone(fog(c,v.w)),max(a,foam)); }`;
    const sky = common + `
      struct VO { @builtin(position) pos:vec4f, @location(0) q:vec2f };
      @vertex fn vs(@builtin(vertex_index) vi:u32)->VO { let p=vec2f(f32((vi<<1u)&2u),f32(vi&2u))*2.-1.; var o:VO; o.q=p; o.pos=vec4f(p,0.,1.); return o; }
      @fragment fn fs(v:VO)->@location(0) vec4f { let a=u.ivp*vec4f(v.q,1.,1.); let b=u.ivp*vec4f(v.q,.5,1.); let d=normalize(b.xyz/b.w-a.xyz/a.w);   /* reversed depth: 1 is the near plane */
        let t=hf(sqrt(clamp(d.y,0.,1.))); var c=mix(u.skyH.rgb,u.skyT.rgb,f32(t)); if(d.y<0.) { c=mix(u.skyH.rgb,u.fogC.rgb,clamp(-d.y*4.,0.,1.)); }
        let s=max(dot(d,u.sunL.xyz),0.); c+=u.sunC.rgb*(smoothstep(.9996,.9999,s)*20.+pow(s,300.)*.6);   /* the sun and its glow */
        return vec4f(tone(c),1.); }`;
    /* the rocks: the WebGL rock shader's look (stone colour per kind, strata, noise bump, a little moss), the shared light and fog */
    const rock = common + `
      struct VO { @builtin(position) pos:vec4f, @location(0) w:vec3f, @location(1) n:vec3f, @location(2) c:vec4f };
      @vertex fn vs(@location(0) p:vec3f, @location(1) n:vec3f, @location(2) c:vec4f)->VO { var o:VO; o.w=p; o.n=n; o.c=c; o.pos=u.vp*vec4f(p,1.); return o; }
      fn fb4(q:vec3f)->f32 { var p=q; var s=0.; var a=.5; for(var i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+17.1; a*=.5; } return s; }
      @fragment fn fs(v:VO)->@location(0) vec4f { let P=v.w; var n=normalize(v.n); let f=fb4(P*1.7); let strata=vn3(vec3f(P.x*.6,P.y*5.,P.z*.6));
        var alb=hv3(v.c.rgb*(.7+.6*f)*(.85+.3*strata));
        let dist=distance(P,u.eye.xyz); let bk=1.-smoothstep(30.,80.,dist);
        if(bk>0.){ let e=.06; let b0=fb4(P*4.); let gr=vec3f(fb4((P+vec3f(e,0.,0.))*4.)-b0,fb4((P+vec3f(0.,e,0.))*4.)-b0,fb4((P+vec3f(0.,0.,e))*4.)-b0)/e; n=normalize(n-(gr-n*dot(gr,n))*.12*bk); }   /* the stone's bumps */
        alb=mix(alb,hv3(.09,.13,.05),hf(smoothstep(.7,.95,n.y)*.35*smoothstep(.4,.7,vn3(P*.7))));   /* a little moss on top */
        let V=(P-u.eye.xyz)/dist; let H=normalize(u.sunL.xyz-V); let nl=max(dot(n,u.sunL.xyz),0.); let sp=pow(max(dot(n,H),0.),40.)*.06;
        let c=vec3f(alb*hv3(u.sunC.rgb*nl+mix(u.ambG.rgb,u.ambS.rgb,n.y*.5+.5)))+u.sunC.rgb*sp*nl;
        return vec4f(tone(fog(c,P)),1.); }`;
    const mod = (code, name) => {
      const m = D.createShaderModule({ code, label: name });
      if (m.getCompilationInfo)
        m.getCompilationInfo().then(i => {
          for (const x of i.messages)
            if (x.type === 'error')
              console.error('WebGPU ' + name + ' shader: ' + x.message + ' (line ' + x.lineNum + ')');
        });
      return m;
    };
    const mk = (name, code, o = {}) => {
      const m = mod(code, name);
      return D.createRenderPipeline({ label: name, layout: 'auto', vertex: { module: m, entryPoint: 'vs', buffers: o.buffers || [] },
        fragment: { module: m, entryPoint: 'fs', targets: [o.blend ? { format: this.format, blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } } : { format: this.format }] },
        primitive: { topology: 'triangle-list', cullMode: o.cull || 'none' }, depthStencil: { format: 'depth32float', depthWriteEnabled: o.dw !== false, depthCompare: o.cmp || 'greater' } });
    };
    this.pT = mk('terrain', terr);
    this.pS = mk('sea', sea, { blend: true });
    this.pK = mk('sky', sky, { dw: false, cmp: 'greater-equal' });
    this.pR = mk('rocks', rock, { buffers: [{ arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }, { arrayStride: 12, attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x3' }] }, { arrayStride: 16, attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x4' }] }] });
    const bg = (p, more = []) => D.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.ubuf } }].concat(more) });
    this.bS = bg(this.pS, [{ binding: 1, resource: this.htex.createView() }]);
    this.bK = bg(this.pK);
    this.bR = bg(this.pR);
    this.bT = null;
    this.bg = bg;
  }
  terrainGroup() {
    if (!this.bT)
      this.bT = this.bg(this.pT, [{ binding: 1, resource: this.htex.createView() }, { binding: 2, resource: this.mt.createView({ dimension: '2d-array' }) }, { binding: 3, resource: this.samp }, { binding: 4, resource: { buffer: this.mbuf } }]);
    return this.bT;
  }
  /* the shared terrain data (G.Tbuf), re-sent when it changes: a fingerprint every frame (heights and ids), and the whole array once a second anyway (paint strokes) */
  heights(W) {
    const T = W.Tbuf;
    if (!T)
      return;
    let s = 0;
    for (let i = 0; i < 256; i++) {
      const k = ((i * 4099) % (T.length >> 2)) * 4;
      s += (T[k] + T[k + 1] * 7) * (i + 1);
    }
    const sig = T.length + ':' + s.toFixed(3);
    if (sig === this.tSig && T === this.tArr && ++this.tN < 60)
      return;
    this.tN = 0;
    this.tSig = sig;
    this.tArr = T;
    this.device.queue.writeTexture({ texture: this.htex }, T, { bytesPerRow: GE_N * 16 }, [GE_N, GE_N]);
  }
  /* the static rocks: uploaded once per build (Rocks.meshFor gives the merged arrays), drawn in one call */
  rocks(P) {
    if (typeof Rocks === 'undefined' || !Rocks.meshFor)
      return null;
    let M = null;
    try {
      M = Rocks.meshFor(P);
    }
    catch (e) {
      M = null;
    }
    if (!M) {
      return null;
    }
    if (M.ver !== this.rkVer || !this.rk) {
      const D = this.device;
      if (this.rk)
        for (const b of this.rk.b)
          b.destroy();
      const mk = (a, u) => {
        const b = D.createBuffer({ size: Math.max(16, a.byteLength), usage: u | GPUBufferUsage.COPY_DST });
        D.queue.writeBuffer(b, 0, a);
        return b;
      };
      const p = mk(M.pos, GPUBufferUsage.VERTEX), n = mk(M.nor, GPUBufferUsage.VERTEX), c = mk(M.col, GPUBufferUsage.VERTEX), i = mk(M.idx, GPUBufferUsage.INDEX);
      this.rk = { b: [p, n, c, i], n: M.idx.length };
      this.rkVer = M.ver;
    }
    return this.rk;
  }
  resize() {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (this.cv.width !== w || this.cv.height !== h || !this.depth) {
      this.cv.width = w;
      this.cv.height = h;
      if (this.depth)
        this.depth.destroy();
      this.depth = this.device.createTexture({ size: [w, h], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    }
  }
  draw(G, X, snap) {
    this.lastP = X && X.P;
    if (!this.ready)
      return false;
    const t0 = performance.now(), W = typeof GameEngine !== 'undefined' ? GameEngine : G, P = X.P;
    const want = this.wantF16(P);
    if (want !== this.f16Want && !this.rebuilding) {
      this.rebuilding = true;
      this.f16Want = want;
      this.pipelines(want).catch(e => {
        this.why = 'cannot rebuild: ' + e.message;
      }).finally(() => {
        this.rebuilding = false;
      });
    } /* the 16-bit setting changed */
    if (!snap) {
      this.show(true);
      this.resize();
    }
    this.heights(W);
    this.materials(W, P);
    const RK = P.rocks === false ? null : this.rocks(P);
    this.lastG = G;
    this.lastX = X;
    /* reversed depth, infinite far plane: the shared camera's projection with its depth row replaced (depth = near / distance), so a 32-bit float depth keeps
       its precision all the way out; the temporal anti-aliasing jitter is left out (this engine has no TAA yet) */
    const Pm = Float32Array.from(X.Pm), zn = Pm[14] / (Pm[10] - 1);
    Pm[8] = 0;
    Pm[9] = 0;
    Pm[2] = 0;
    Pm[6] = 0;
    Pm[10] = 0;
    Pm[14] = zn > 0 && isFinite(zn) ? zn : .3;
    const VP = mat4mul(Pm, X.V), IV = mat4inv(VP) || new Float32Array(16);
    const v4 = a => [a[0], a[1], a[2], a[3] || 0], u = new Float32Array(84);
    u.set(VP, 0);
    u.set(IV, 16);
    u.set(v4(X.eye), 32);
    u.set(v4(X.L), 36);
    u.set(v4(X.sunC), 40);
    u.set(v4(X.skyT), 44);
    u.set(v4(X.skyH), 48);
    u.set(v4(X.fogC), 52);
    u.set(v4(X.ambS), 56);
    u.set(v4(X.ambG), 60);
    u.set([W.S, W.time || 0, P.exposure || 1, X.sunUp ? 1 : 0], 64);
    const seaOn = W.baseWater ? 1 : 0;
    u.set([seaOn, P.beachH ?? 4.5, P.rockSlope ?? .36, P.snowH ?? 95], 68);
    u.set([P.wet ?? 1, P.texBlend ?? .4, (P.fog ?? .5) * .0012, P.macroVar ?? .5], 72);
    u.set([X.PN ? (P.hazeH || 0) : 0, 0, 0, 0], 76);
    u.set([P.blend ?? 3, P.blendN ?? 1.6, (P.texBump ?? .06) * 3, P.glints ?? .6], 80);
    this.device.queue.writeBuffer(this.ubuf, 0, u); /* 84 floats, as struct U */
    const E = this.device.createCommandEncoder(), R = E.beginRenderPass({ colorAttachments: [{ view: snap ? snap.c.createView() : this.ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
      depthStencilAttachment: { view: snap ? snap.d.createView() : this.depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 0 } });
    R.setPipeline(this.pT);
    R.setBindGroup(0, this.terrainGroup());
    R.setIndexBuffer(this.ibuf, 'uint32');
    R.drawIndexed(this.icount);
    if (RK) {
      R.setPipeline(this.pR);
      R.setBindGroup(0, this.bR);
      R.setVertexBuffer(0, RK.b[0]);
      R.setVertexBuffer(1, RK.b[1]);
      R.setVertexBuffer(2, RK.b[2]);
      R.setIndexBuffer(RK.b[3], 'uint32');
      R.drawIndexed(RK.n);
    } /* every static rock: one draw */
    R.setPipeline(this.pK);
    R.setBindGroup(0, this.bK);
    R.draw(3);
    if (seaOn) {
      R.setPipeline(this.pS);
      R.setBindGroup(0, this.bS);
      R.draw(6);
    } /* last, as it fades over the shallow ground */
    R.end();
    if (snap)
      E.copyTextureToBuffer({ texture: snap.c }, { buffer: snap.b, bytesPerRow: snap.row }, [snap.w, snap.h]);
    this.device.queue.submit([E.finish()]);
    this.rkN = RK ? RK.n / 3 : 0;
    this.frames++;
    this.ms = this.ms * .9 + (performance.now() - t0) * .1;
    return true;
  }
  /* a frame drawn off-screen and read back, as a picture (for tests and the Report; the on-screen canvas cannot always be captured) */
  async snapshot() {
    if (!this.ready || !this.lastX)
      return null;
    const w = this.cv.width || 320, h = this.cv.height || 240, D = this.device, row = Math.ceil(w * 4 / 256) * 256;
    const snap = { w, h, row, c: D.createTexture({ size: [w, h], format: this.format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }), d: D.createTexture({ size: [w, h], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT }), b: D.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }) };
    this.draw(this.lastG, this.lastX, snap);
    await snap.b.mapAsync(GPUMapMode.READ);
    const a = new Uint8Array(snap.b.getMappedRange()), cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const x = cv.getContext('2d'), im = x.createImageData(w, h), bgra = this.format === 'bgra8unorm';
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const s = j * row + i * 4, d = (j * w + i) * 4;
        im.data[d] = a[s + (bgra ? 2 : 0)];
        im.data[d + 1] = a[s + 1];
        im.data[d + 2] = a[s + (bgra ? 0 : 2)];
        im.data[d + 3] = 255;
      }
    snap.b.unmap();
    snap.c.destroy();
    snap.d.destroy();
    snap.b.destroy();
    x.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  }
  line() {
    return `WebGPU engine: ${this.why}${this.ready ? ` · f16 ${this.f16 ? 'on' : this.hasF16 ? 'off (setting)' : 'no (device)'}${this.f16Fail ? ' (16-bit shaders failed, 32-bit: ' + this.f16Fail + ')' : ''} · ${this.frames} frames, ${this.ms.toFixed(2)} ms a frame on the CPU · ground textures ${this.layers}/${GE_NL} layers · rocks ${this.rkN || 0} triangles in one draw · reversed 32-bit depth · draws: terrain (rules, painted ids, textures), sea, rocks, sky, sun, fog · not yet: plants, roads, clouds, water simulation, shadows, objects, effects, post` : ''}`;
  }
}
function mat4mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++)
        s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
function mat4inv(m) {
  const a = m, o = new Float32Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!d)
    return null;
  d = 1 / d;
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d;
  o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d;
  o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d;
  o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d;
  o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d;
  o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d;
  o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d;
  o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d;
  o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d;
  o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d;
  o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d;
  o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d;
  o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
  return o;
}
const GpuEngine = new PEGpuEngine();
/* the WebGPU engine's own settings group (read from the shared settings each frame; a change rebuilds the shaders) */
if (typeof GameEngine !== 'undefined' && GameEngine.schema && !GameEngine.schema['WebGPU engine'])
  GameEngine.schema['WebGPU engine'] = { gpuF16: { v: GPU_F16[0], options: GPU_F16, label: '16-bit shader maths (shader-f16)' },
    _note: 'The WebGPU engine (tab WebGPU Engine). 16-bit maths in the ground, sea, rock and sky colour work where the device has shader-f16; Off keeps 32-bit everywhere.' };

