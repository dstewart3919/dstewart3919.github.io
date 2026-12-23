/* =====================================================================
   Predator Engine · renderer · WebGPU beside WebGL (renderer/pe_webgpu.js): class WebGPUBridge (PEGPU). v177, step 1 of the hybrid port.
   The engine stays a WebGL2 renderer; with the setting gpuBackend = 'WebGL + WebGPU (hybrid)' a WebGPU device is opened beside it (with 16-bit floats,
   'shader-f16', when the device has them) and work can be handed to it piece by piece. The two APIs cannot share textures, so the bridge is a canvas:
   WebGPU draws into its own off-screen canvas, WebGL takes that canvas as a texture, and the WebGL frame uses it like any other; where the hand-over
   does not work (a self-check on the first bridge) the picture is read back through memory instead.
   PEGPU.ready, PEGPU.device, PEGPU.f16, PEGPU.format       the device once open (null while off, opening, or not available)
   PEGPU.bridge(name,w,h)   a canvas WebGPU can draw into and a WebGL texture it is copied to: {cv,ctx,tex,w,h}
   PEGPU.pull(b)            copy the canvas into the WebGL texture (after WebGPU has drawn this frame)
   Falls back to WebGL alone, with the reason in the Report, when the browser has no WebGPU, the device cannot be opened, or it is lost.
   Step 1 proves the bridge: the debug setting webgpuTest draws a pattern in WebGPU with f16 maths, carries it across and shows it in a corner, and the Report
   gives what the copy costs. Steps 2 on (the checklist): the clouds in f16, then ground and plants, render bundles, compute.
   ===================================================================== */
class WebGPUBridge extends PESystem {
  static key = 'webgpu';
  static needs = [];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('renderer.webgpu', { label: 'WebGPU beside WebGL: the hybrid port (device, canvas bridge)', file: 'renderer/pe_webgpu.js', groups: ['Lens (engine)'] });
    this.want = false;
    this.ready = false;
    this.opening = false;
    this.device = null;
    this.f16 = false;
    this.format = null;
    this.why = 'off (setting: WebGL only)';
    this.bridges = {};
    this.copyMs = 0;
    this.copyN = 0;
  }
  init(R) {
    const S = this;
    this.R = R;
    Predator.step('renderer.webgpu', 'open or close the WebGPU device', function (dt, t, P) {
      const w = P.gpuBackend === 'WebGL + WebGPU (hybrid)';
      if (w !== S.want) {
        S.want = w;
        if (w)
          S.open();
        else
          S.close('off (setting: WebGL only)');
      }
      if (S.ready && P.webgpuTest)
        S.test(t);
    }, 9);
    Predator.define({ passWebGPUTest(X) {
        if (S.ready && state.game_engine.fx.webgpuTest && S.bridges.test)
          S.showTest(X);
      } });
    Predator.pass({ fn: 'passWebGPUTest', sys: 'renderer.webgpu', label: 'WebGPU bridge test (debug)', reads: 'out', makes: '', at: 998 });
    R.commands.on('webgpu', v => {
      if (v)
        GE.set({ gpuBackend: /^(on|hyb|gpu|1)/i.test(v) ? 'WebGL + WebGPU (hybrid)' : 'WebGL only' });
      return S.status();
    }, 'webgpu [on|off]: open WebGPU beside WebGL (hybrid port)');
    GE.webgpu = v => R.commands.run('webgpu' + (v ? ' ' + v : ''));
  }
  async open() {
    if (this.opening || this.ready)
      return;
    this.opening = true;
    this.why = 'opening';
    try {
      if (typeof navigator === 'undefined' || !navigator.gpu)
        throw new Error('this browser has no WebGPU');
      const A = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!A)
        throw new Error('no adapter');
      this.f16 = A.features.has('shader-f16');
      const D = await A.requestDevice({ requiredFeatures: this.f16 ? ['shader-f16'] : [] });
      if (!this.want) {
        D.destroy && D.destroy();
        this.opening = false;
        return;
      }
      this.device = D;
      this.format = navigator.gpu.getPreferredCanvasFormat();
      this.limits = { wg: D.limits.maxComputeWorkgroupSizeX, inv: D.limits.maxComputeInvocationsPerWorkgroup, sb: D.limits.maxStorageBufferBindingSize };
      D.lost.then(info => {
        if (this.device === D)
          this.close('lost: ' + (info && info.message || 'device lost') + ' (back to WebGL alone)');
      });
      this.ready = true;
      this.why = 'on';
    }
    catch (e) {
      this.close('not available: ' + (e && e.message || e) + ' (WebGL alone)');
    }
    this.opening = false;
  }
  close(why) {
    for (const k in this.bridges)
      this.drop(this.bridges[k]);
    this.bridges = {};
    this.testP = null;
    this.mode = null;
    this.copyMs = 0;
    this.copyN = 0;
    if (this.device) {
      try {
        this.device.destroy();
      }
      catch (e) { }
    }
    this.device = null;
    this.ready = false;
    this.why = why;
  }
  /* a bridge: WebGPU draws into b.view(); pull(b) brings it into the WebGL texture b.tex. Two ways across, chosen by a self-check on the first bridge:
     'canvas'   an off-screen WebGPU canvas handed to WebGL as a bitmap (no copy through memory)
     'readback' a WebGPU texture copied to a buffer, mapped, and uploaded (always works; the picture is one frame late) */
  bridge(name, w, h) {
    let b = this.bridges[name];
    if (b && b.w === w && b.h === h)
      return b;
    if (!this.ready)
      return null;
    const D = this.device;
    if (b) {
      this.drop(b);
    }
    const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = cv.getContext('webgpu');
    if (ctx)
      ctx.configure({ device: D, format: this.format, alphaMode: 'premultiplied' });
    b = this.bridges[name] = { name, cv, ctx, tex: gl.createTexture(), w, h, gt: D.createTexture({ size: [w, h], format: this.format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }), bufs: [], data: null, row: Math.ceil(w * 4 / 256) * 256 };
    const tb = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, b.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindTexture(gl.TEXTURE_2D, tb);
    if (!this.mode)
      this.probe(b);
    return b;
  }
  drop(b) {
    try {
      b.ctx && b.ctx.unconfigure();
    }
    catch (e) { }
    try {
      b.gt.destroy();
      for (const x of b.bufs)
        x.buf.destroy();
    }
    catch (e) { }
    gl.deleteTexture(b.tex);
  }
  view(b) {
    return (this.mode === 'canvas' && b.ctx ? b.ctx.getCurrentTexture() : b.gt).createView();
  }
  /* the self-check: clear the canvas to a known grey, hand it across, read one pixel back in WebGL; black means the hand-over does not work here */
  probe(b) {
    this.mode = 'canvas';
    let ok = false;
    try {
      if (b.ctx) {
        const E = this.device.createCommandEncoder();
        E.beginRenderPass({ colorAttachments: [{ view: b.ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [.5, .5, .5, 1] }] }).end();
        this.device.queue.submit([E.finish()]);
        this.pull(b, true);
        const fb = gl.createFramebuffer(), rf = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), px = new Uint8Array(4);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.tex, 0);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf);
        gl.deleteFramebuffer(fb);
        ok = px[0] > 90 && px[0] < 170;
      }
    }
    catch (e) {
      ok = false;
    }
    this.mode = ok ? 'canvas' : 'readback';
    this.copyMs = 0;
    this.copyN = 0;
  }
  /* after WebGPU has drawn this frame */
  pull(b, force) {
    const t0 = performance.now(), tb = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, b.tex);
    if (this.mode === 'canvas' || force) {
      const src = b.cv.transferToImageBitmap ? b.cv.transferToImageBitmap() : b.cv; /* an off-screen canvas hands its frame over as a bitmap */
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      if (src.close)
        src.close();
    }
    else {
      const D = this.device;
      let f = b.bufs.find(x => !x.busy);
      if (!f && b.bufs.length < 3) {
        f = { buf: D.createBuffer({ size: b.row * b.h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), busy: false };
        b.bufs.push(f);
      }
      if (f) {
        const E = D.createCommandEncoder();
        E.copyTextureToBuffer({ texture: b.gt }, { buffer: f.buf, bytesPerRow: b.row }, [b.w, b.h]);
        D.queue.submit([E.finish()]);
        f.busy = true;
        f.buf.mapAsync(GPUMapMode.READ).then(() => {
          const a = new Uint8Array(f.buf.getMappedRange());
          if (!b.data || b.data.length !== a.length)
            b.data = new Uint8Array(a.length);
          b.data.set(a);
          f.buf.unmap();
          f.busy = false;
          b.fresh = true;
        }).catch(() => {
          f.busy = false;
        });
      }
      if (b.fresh) {
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, b.row / 4);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, b.w, b.h, gl.RGBA, gl.UNSIGNED_BYTE, b.data);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        b.fresh = false;
      }
    } /* the last frame that has arrived */
    gl.bindTexture(gl.TEXTURE_2D, tb);
    const ms = performance.now() - t0;
    this.copyMs = this.copyN ? this.copyMs * .95 + ms * .05 : ms;
    this.copyN++;
  }
  /* step 1's proof: a pattern drawn with f16 maths in WebGPU, carried across, shown in a corner */
  test(t) {
    const b = this.bridge('test', 256, 256);
    if (!b)
      return;
    const D = this.device;
    if (!this.testP) {
      const h = this.f16 ? 'enable f16;\nalias hf=f16; alias hv3=vec3<f16>;' : 'alias hf=f32; alias hv3=vec3<f32>;';
      const code = h + `\nstruct U { t:f32 }; @group(0) @binding(0) var<uniform> u:U;
        @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f { let p=vec2f(f32((i<<1u)&2u),f32(i&2u)); return vec4f(p*2.-1.,0.,1.); }
        @fragment fn fs(@builtin(position) q:vec4f)->@location(0) vec4f { let p=q.xy/256.; let a=hf(p.x*6.2832+u.t); let b=hf(p.y*6.2832-u.t*.7);
          let c=hv3(sin(a)*hf(.5)+hf(.5),sin(b)*hf(.5)+hf(.5),sin(a+b)*hf(.5)+hf(.5)); return vec4f(vec3f(c),1.); }`;
      const m = D.createShaderModule({ code });
      this.testP = D.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: this.format }] }, primitive: { topology: 'triangle-list' } });
      this.testU = D.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      this.testBG = D.createBindGroup({ layout: this.testP.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.testU } }] });
    }
    D.queue.writeBuffer(this.testU, 0, new Float32Array([t, 0, 0, 0]));
    const E = D.createCommandEncoder(), Pa = E.beginRenderPass({ colorAttachments: [{ view: this.view(b), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
    Pa.setPipeline(this.testP);
    Pa.setBindGroup(0, this.testBG);
    Pa.draw(3);
    Pa.end();
    D.queue.submit([E.finish()]);
    this.pull(b);
  }
  showTest(X) {
    if (!this.blitP)
      this.blitP = program(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec4 uR; void main(){ vec2 q=(gl_FragCoord.xy-uR.xy)/uR.zw; if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))) discard; o=vec4(texture(uC,q).rgb,1.); }`);
    const s = Math.round(Math.min(gl.drawingBufferWidth, gl.drawingBufferHeight) * .28);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    pass(this.blitP, { uC: { tex: this.bridges.test.tex }, uR: [8, 8, s, s] }, X.out);
  }
  status() {
    return { on: this.ready, why: this.why, mode: this.mode, f16: this.f16, format: this.format, limits: this.limits || null, copyMs: +this.copyMs.toFixed(3), bridges: Object.keys(this.bridges) };
  }
  line() {
    return `WebGPU (hybrid port): ${this.why}${this.ready ? ` · f16 ${this.f16 ? 'yes' : 'no'} · canvas ${this.format} · compute workgroup ${this.limits.wg}, storage ${Math.round(this.limits.sb / 1048576)} MB` : ''}${this.mode ? ` · bridge: ${this.mode === 'canvas' ? 'canvas hand-over (no copy)' : 'read back through memory (canvas hand-over failed its check; a frame late)'}` : ''}${this.copyN ? `, ${this.copyMs.toFixed(2)} ms a frame (CPU side)` : ''}`;
  }
}
