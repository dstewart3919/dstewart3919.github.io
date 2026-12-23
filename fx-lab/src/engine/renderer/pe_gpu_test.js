/* =====================================================================
   Predator Engine · renderer · GPU speed test: WebGL2 against WebGPU on this device (renderer/pe_gpu_test.js): class GpuSpeedTest (GpuTest). v149.
   Before porting the engine to WebGPU (with WebGL2 kept for browsers without it), this measures what the port could gain HERE, on the device itself:
   the same heavy full-screen shader (noise and blending, the kind of per-pixel work the ground shader does) drawn the same number of times at the screen's
   size, once with WebGL2, once with WebGPU in full precision (f32) and, where the GPU offers it, once with WebGPU in half precision (f16). Each runs in
   its own off-screen canvas, so the engine's own drawing is untouched; the engine is paused (FXHost.hold) while it measures. The numbers go into the
   Report ("GPU speed test") and the Tweak button shows them.
   It changes nothing in how the engine draws: this is only a measurement. Command: gpuTest. Takes 5 to 15 seconds.
   ===================================================================== */
const GPT_GLSL = `#version 300 es
precision highp float; out vec4 o; uniform float uT;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*437.585); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=gl_FragCoord.xy*.01+uT; vec3 c=vec3(0.); for(int k=0;k<6;k++){ float a=0., s=.5; vec2 q=p+float(k)*1.7; for(int j=0;j<5;j++){ a+=n(q)*s; q*=2.03; s*=.5; } c+=vec3(a,a*a,sqrt(a))*.17; } o=vec4(c,1.); }`;
const GPT_WGSL = f16 => {
  const T = f16 ? 'f16' : 'f32', V2 = f16 ? 'vec2h' : 'vec2f', V3 = f16 ? 'vec3h' : 'vec3f', L = x => f16 ? `${x}h` : `${x}`;
  return `${f16 ? 'enable f16;' : ''}
struct U { t:f32 }; @group(0) @binding(0) var<uniform> u:U;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ let p=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.)); return vec4f(p[i],0.,1.); }
fn h(p:${V2})->${T}{ return fract(sin(dot(p,${V2}(${L('127.1')},${L('311.7')})))*${L('437.585')}); }
fn n(p:${V2})->${T}{ let i=floor(p); var f=fract(p); f=f*f*(${L('3.')}-${L('2.')}*f);
  return mix(mix(h(i),h(i+${V2}(${L('1.')},${L('0.')})),f.x),mix(h(i+${V2}(${L('0.')},${L('1.')})),h(i+${V2}(${L('1.')},${L('1.')})),f.x),f.y); }
@fragment fn fs(@builtin(position) fc:vec4f)->@location(0) vec4f{ let p=${V2}(fc.xy*.01+u.t); var c=${V3}(${L('0.')});
  for(var k=0;k<6;k++){ var a=${L('0.')}; var s=${L('.5')}; var q=p+${T}(k)*${L('1.7')}; for(var j=0;j<5;j++){ a+=n(q)*s; q*=${L('2.03')}; s*=${L('.5')}; } c+=${V3}(a,a*a,sqrt(a))*${L('.17')}; }
  return vec4f(vec3f(c),1.); }`;
};
class GpuSpeedTest extends PESystem {
  static key = 'gpuTest';
  static needs = ['camera'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('renderer.gpuTest', { label: 'GPU speed test: WebGL2 against WebGPU on this device', file: 'renderer/pe_gpu_test.js', groups: ['Lens (engine)'] });
    this.last = null;
    this.running = false;
  }
  init(R) {
    this.R = R;
    R.commands.on('gpuTest', () => {
      this.run();
      return { started: true };
    }, 'measure the same heavy shader with WebGL2 and with WebGPU (f32 and f16) on this device');
    GE.gpuTest = () => this.run();
  }
  size() {
    const w = typeof rw !== 'undefined' ? rw : 640, h = typeof rh !== 'undefined' ? rh : 960;
    return [Math.max(64, w), Math.max(64, h)];
  }
  med(v) {
    v = v.slice().sort((a, b) => a - b);
    return v[v.length >> 1];
  }
  async gl2([w, h], R, N, half) {
    this.stage = 'webgl2' + (half ? ' mediump' : '') + ': context';
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('webgl2', { antialias: false });
    if (!g)
      return null;
    const sh = (t, s) => {
      const o = g.createShader(t);
      g.shaderSource(o, s);
      g.compileShader(o);
      if (!g.getShaderParameter(o, g.COMPILE_STATUS))
        throw new Error(g.getShaderInfoLog(o));
      return o;
    };
    const pr = g.createProgram();
    g.attachShader(pr, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }'));
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, half ? GPT_GLSL.replace('precision highp float;', 'precision mediump float; uniform highp float uDummy;') : GPT_GLSL)); /* v176: mediump, to see whether Safari runs it in 16 bits as WebGPU's f16 does */
    g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS))
      throw new Error('link: ' + g.getProgramInfoLog(pr));
    g.useProgram(pr);
    this.stage = 'webgl2: drawing';
    const ut = g.getUniformLocation(pr, 'uT'), tex = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, tex);
    g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h);
    const fb = g.createFramebuffer();
    g.bindFramebuffer(g.FRAMEBUFFER, fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
    g.viewport(0, 0, w, h);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE);
    const px = new Uint8Array(4);
    /* v152: the draws are blended, so a tile-based GPU (every iPhone) cannot drop the ones hidden under the last; v149 drew them opaque and the iPhone shaded only
       the top one, which made WebGL look five times faster than it is. The time per draw comes from two counts (n and 2), so the fixed cost of a round trip cancels */
    const round = async (n, it) => {
      const t0 = performance.now();
      g.clearColor(0, 0, 0, 1);
      g.clear(g.COLOR_BUFFER_BIT);
      for (let i = 0; i < n; i++) {
        g.uniform1f(ut, it * .37 + i);
        g.drawArrays(g.TRIANGLES, 0, 3);
      }
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
      const ms = performance.now() - t0;
      await new Promise(r => setTimeout(r, 0));
      return ms;
    };
    const a = [], b = [];
    for (let it = 0; it < R + 3; it++) {
      const x = await round(N, it), y = await round(2, it);
      if (it >= 3) {
        a.push(x);
        b.push(y);
      }
    }
    const lose = g.getExtension('WEBGL_lose_context');
    if (lose)
      lose.loseContext();
    return Math.max(.001, (this.med(a) - this.med(b)) / (N - 2));
  }
  async gpu([w, h], R, N, f16) {
    const tag = 'webgpu ' + (f16 ? 'f16' : 'f32') + ': ';
    this.stage = tag + 'adapter';
    const A = await navigator.gpu.requestAdapter();
    if (!A)
      throw new Error('no adapter');
    if (f16 && !(A.features && A.features.has('shader-f16')))
      return null;
    this.stage = tag + 'device';
    const D = await A.requestDevice(f16 ? { requiredFeatures: ['shader-f16'] } : {});
    if (!D)
      throw new Error('no device');
    let devErr = null;
    D.addEventListener && D.addEventListener('uncapturederror', e => {
      devErr = e.error && e.error.message || 'GPU error';
    });
    this.stage = tag + 'shader';
    const mod = D.createShaderModule({ code: GPT_WGSL(f16) });
    if (mod.getCompilationInfo) {
      const info = await mod.getCompilationInfo();
      const err = (info.messages || []).find(m => m.type === 'error');
      if (err)
        throw new Error('shader: ' + err.message + ' (line ' + err.lineNum + ')');
    }
    this.stage = tag + 'pipeline';
    const U = typeof GPUTextureUsage !== 'undefined' ? GPUTextureUsage.RENDER_ATTACHMENT : 16, UB = typeof GPUBufferUsage !== 'undefined' ? GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST : 72;
    const pipe = D.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'rgba8unorm', blend: { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } } }] }, primitive: { topology: 'triangle-list' } });
    const tex = D.createTexture({ size: [w, h], format: 'rgba8unorm', usage: U }), view = tex.createView(), out = [];
    const ubs = [];
    for (let i = 0; i < N; i++) {
      const b = D.createBuffer({ size: 16, usage: UB });
      ubs.push({ b, g: D.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: b } }] }) });
    }
    this.stage = tag + 'drawing';
    const round = async (n, it) => {
      for (let i = 0; i < n; i++)
        D.queue.writeBuffer(ubs[i].b, 0, new Float32Array([it * .37 + i, 0, 0, 0]));
      const t0 = performance.now(), E = D.createCommandEncoder(), P = E.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      P.setPipeline(pipe);
      for (let i = 0; i < n; i++) {
        P.setBindGroup(0, ubs[i].g);
        P.draw(3);
      }
      P.end();
      D.queue.submit([E.finish()]);
      await D.queue.onSubmittedWorkDone();
      return performance.now() - t0;
    }; /* v152: one pass, blended draws, as WebGL now does */
    const a = [], b = [];
    for (let it = 0; it < R + 3; it++) {
      const x = await round(N, it), y = await round(2, it);
      if (it >= 3) {
        a.push(x);
        b.push(y);
      }
    }
    out.push(Math.max(.001, (this.med(a) - this.med(b)) / (N - 2)));
    if (devErr)
      throw new Error(devErr);
    D.destroy && D.destroy();
    return out[0];
  }
  /* v151: every error says where it happened (this.stage) and its first stack line, so a failure on a device can be read from the Report */
  err(e) {
    const m = String(e && e.message || e), st = String(e && e.stack || '').split('\n').find(l => /pe_gpu_test|fxlab-engine|@/.test(l)) || '';
    return (this.stage + ': ' + m + (st ? ' @ ' + st.trim().slice(-60) : '')).slice(0, 220);
  }
  async run() {
    if (this.running)
      return this.last;
    this.running = true;
    this.stage = 'start';
    try {
      return await this.run2();
    }
    catch (e) {
      this.last = { size: this.size(), fatal: this.err(e) };
      return this.last;
    }
    finally {
      this.running = false;
      if (typeof FXHost !== 'undefined')
        FXHost.hold(false);
    }
  }
  /* v153, test 2: MANY DRAWS. Where WebGPU is said to win is not the pixels but the cost of each draw call: the CPU work of setting state and issuing it, and
     with render bundles (record the draws once, replay them every frame; the "snapshot rendering" that Babylon.js reports as up to 10x faster) almost none.
     So: DN small quads, each its own draw call with its own place and colour (a uniform each), drawn one frame at a time to completion:
     WebGL2: uniform4f + drawArrays per quad.  WebGPU: one uniform buffer, a dynamic offset per quad.  WebGPU bundle: the same draws recorded once and replayed.
     Each gives the whole frame's time and the CPU's part of it (until the work is handed to the GPU), median of several frames. */
  async drawsGL(DN, R) {
    this.stage = 'draws webgl2';
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 512;
    const g = cv.getContext('webgl2', { antialias: false });
    if (!g)
      return null;
    const sh = (t, s) => {
      const o = g.createShader(t);
      g.shaderSource(o, s);
      g.compileShader(o);
      if (!g.getShaderParameter(o, g.COMPILE_STATUS))
        throw new Error(g.getShaderInfoLog(o));
      return o;
    };
    const pr = g.createProgram();
    g.attachShader(pr, sh(g.VERTEX_SHADER, '#version 300 es\nuniform vec4 uO; out vec3 vC; void main(){ int v=gl_VertexID; vec2 q=vec2(v==1||v==4||v==5?1.:0.,v==2||v==3||v==5?1.:0.); vC=vec3(uO.w,fract(uO.w*7.),fract(uO.w*13.)); gl_Position=vec4(uO.xy+q*uO.z,0.,1.); }'));
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1.); }'));
    g.linkProgram(pr);
    g.useProgram(pr);
    const uo = g.getUniformLocation(pr, 'uO');
    const O = new Float32Array(DN * 4);
    for (let i = 0; i < DN; i++)
      O.set([(i % 64) / 32 - 1, Math.floor(i / 64) % 64 / 32 - 1, .03, (i * .618) % 1], i * 4);
    const px = new Uint8Array(4), tot = [], cpu = [];
    /* v173: Safari rounds performance.now() to whole milliseconds, so one frame of ~1-2 ms read as 0, 1 or 2. Each sample now times K frames back to back and divides. */
    const K = 10;
    for (let it = 0; it < R + 2; it++) {
      const t0 = performance.now();
      for (let f = 0; f < K; f++) {
        g.clearColor(0, 0, 0, 1);
        g.clear(g.COLOR_BUFFER_BIT);
        for (let i = 0; i < DN; i++) {
          g.uniform4f(uo, O[i * 4], O[i * 4 + 1], O[i * 4 + 2], O[i * 4 + 3]);
          g.drawArrays(g.TRIANGLES, 0, 6);
        }
      }
      const t1 = performance.now();
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
      const t2 = performance.now();
      if (it >= 2) {
        tot.push((t2 - t0) / K);
        cpu.push((t1 - t0) / K);
      }
      await new Promise(r => setTimeout(r, 0));
    }
    const lose = g.getExtension('WEBGL_lose_context');
    if (lose)
      lose.loseContext();
    return { ms: this.med(tot), cpu: this.med(cpu) };
  }
  async drawsGPU(DN, R, bundle) {
    const tag = 'draws webgpu' + (bundle ? ' bundle' : '');
    this.stage = tag + ': adapter';
    const A = await navigator.gpu.requestAdapter();
    if (!A)
      throw new Error('no adapter');
    const D = await A.requestDevice();
    const code = `struct O { o:vec4f }; @group(0) @binding(0) var<uniform> u:O; struct V { @builtin(position) p:vec4f, @location(0) c:vec3f };
      @vertex fn vs(@builtin(vertex_index) v:u32)->V{ let x=select(0.,1.,v==1u||v==4u||v==5u); let y=select(0.,1.,v==2u||v==3u||v==5u); var r:V; r.p=vec4f(u.o.xy+vec2f(x,y)*u.o.z,0.,1.); r.c=vec3f(u.o.w,fract(u.o.w*7.),fract(u.o.w*13.)); return r; }
      @fragment fn fs(i:V)->@location(0) vec4f{ return vec4f(i.c,1.); }`;
    this.stage = tag + ': pipeline';
    const mod = D.createShaderModule({ code }), bgl = D.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { type: 'uniform', hasDynamicOffset: true } }] });
    const pipe = D.createRenderPipeline({ layout: D.createPipelineLayout({ bindGroupLayouts: [bgl] }), vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] }, primitive: { topology: 'triangle-list' } });
    const ST = 256, buf = D.createBuffer({ size: DN * ST, usage: 64 | 8 }), Fd = new Float32Array(DN * ST / 4);
    for (let i = 0; i < DN; i++)
      Fd.set([(i % 64) / 32 - 1, Math.floor(i / 64) % 64 / 32 - 1, .03, (i * .618) % 1], i * ST / 4);
    D.queue.writeBuffer(buf, 0, Fd);
    const bg = D.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: buf, size: 16 } }] }), tex = D.createTexture({ size: [512, 512], format: 'rgba8unorm', usage: 16 }), view = tex.createView();
    const rec = P => {
      P.setPipeline(pipe);
      for (let i = 0; i < DN; i++) {
        P.setBindGroup(0, bg, [i * ST]);
        P.draw(6);
      }
    };
    let B = null;
    if (bundle) {
      const be = D.createRenderBundleEncoder({ colorFormats: ['rgba8unorm'] });
      rec(be);
      B = be.finish();
    }
    this.stage = tag + ': drawing';
    const tot = [], cpu = [];
    const K = 10;
    for (let it = 0; it < R + 2; it++) {
      const t0 = performance.now();
      for (let f = 0; f < K; f++) {
        const E = D.createCommandEncoder(), P = E.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
        if (B)
          P.executeBundles([B]);
        else
          rec(P);
        P.end();
        D.queue.submit([E.finish()]);
      }
      const t1 = performance.now();
      await D.queue.onSubmittedWorkDone();
      const t2 = performance.now();
      if (it >= 2) {
        tot.push((t2 - t0) / K);
        cpu.push((t1 - t0) / K);
      }
    } /* K frames a sample, as WebGL */
    D.destroy && D.destroy();
    return { ms: this.med(tot), cpu: this.med(cpu) };
  }
  async compute(NS) {
    const S = new Float32Array(NS * 4);
    for (let i = 0; i < NS; i++)
      S.set([Math.sin(i * 1.7) * 400, Math.sin(i * .37) * 40, Math.cos(i * 1.13) * 400, 1 + (i % 7)], i * 4);
    const PL = new Float32Array(24);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047;
      PL.set([Math.cos(a) * .7, k === 4 ? 1 : k === 5 ? -1 : .1, Math.sin(a) * .7, 150], k * 4);
    }
    const cpu = () => {
      const out = new Uint32Array(NS);
      let n = 0;
      for (let i = 0; i < NS; i++) {
        const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = S[i * 4 + 3];
        let ok = 1;
        for (let k = 0; k < 6; k++) {
          if (PL[k * 4] * x + PL[k * 4 + 1] * y + PL[k * 4 + 2] * z + PL[k * 4 + 3] < -r) {
            ok = 0;
            break;
          }
        }
        if (ok)
          out[n++] = i;
      }
      return n;
    };
    const K = NS > 200000 ? 3 : 12, tc = [];
    let nc = 0;
    for (let it = 0; it < 7; it++) {
      const t0 = performance.now();
      for (let f = 0; f < K; f++)
        nc = cpu();
      tc.push((performance.now() - t0) / K);
      await new Promise(r => setTimeout(r, 0));
    } /* K runs a sample: Safari's timer is whole ms */
    const res = { n: NS, cpu: this.med(tc.slice(2)), cpuVisible: nc };
    if (typeof navigator === 'undefined' || !navigator.gpu)
      return res;
    this.stage = 'compute: device';
    const A = await navigator.gpu.requestAdapter();
    if (!A)
      return res;
    const D = await A.requestDevice();
    const code = `struct P { p:array<vec4f,6> }; @group(0) @binding(0) var<storage,read> s:array<vec4f>; @group(0) @binding(1) var<uniform> pl:P; @group(0) @binding(2) var<storage,read_write> vis:array<u32>; @group(0) @binding(3) var<storage,read_write> cnt:atomic<u32>;
      @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){ let i=id.x; if(i>=arrayLength(&s)){ return; } let c=s[i]; for(var k=0;k<6;k++){ if(dot(pl.p[k].xyz,c.xyz)+pl.p[k].w< -c.w){ return; } } let j=atomicAdd(&cnt,1u); vis[j]=i; }`;
    this.stage = 'compute: pipeline';
    const mod = D.createShaderModule({ code }), pipe = D.createComputePipeline({ layout: 'auto', compute: { module: mod, entryPoint: 'main' } });
    const B = (size, usage) => D.createBuffer({ size, usage }), sb = B(S.byteLength, 128 | 8), ub = B(96, 64 | 8), vb = B(NS * 4, 128 | 4), cb = B(4, 128 | 8 | 4), rb = B(4, 1 | 8);
    D.queue.writeBuffer(sb, 0, S);
    D.queue.writeBuffer(ub, 0, PL);
    const bg = D.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: sb } }, { binding: 1, resource: { buffer: ub } }, { binding: 2, resource: { buffer: vb } }, { binding: 3, resource: { buffer: cb } }] });
    const zero = new Uint32Array([0]), tg = [], tr = [];
    let ng = 0;
    this.stage = 'compute: dispatch';
    for (let it = 0; it < 7; it++) {
      let t0 = performance.now();
      for (let f = 0; f < K; f++) {
        D.queue.writeBuffer(cb, 0, zero);
        const E = D.createCommandEncoder(), P = E.beginComputePass();
        P.setPipeline(pipe);
        P.setBindGroup(0, bg);
        P.dispatchWorkgroups(Math.ceil(NS / 64));
        P.end();
        D.queue.submit([E.finish()]);
      }
      await D.queue.onSubmittedWorkDone();
      const tg1 = (performance.now() - t0) / K;
      t0 = performance.now();
      for (let f = 0; f < K; f++) {
        D.queue.writeBuffer(cb, 0, zero);
        const E = D.createCommandEncoder(), P = E.beginComputePass();
        P.setPipeline(pipe);
        P.setBindGroup(0, bg);
        P.dispatchWorkgroups(Math.ceil(NS / 64));
        P.end();
        E.copyBufferToBuffer(cb, 0, rb, 0, 4);
        D.queue.submit([E.finish()]);
        await rb.mapAsync(1);
        ng = new Uint32Array(rb.getMappedRange())[0];
        rb.unmap();
      }
      tg.push(tg1);
      tr.push((performance.now() - t0) / K);
    }
    D.destroy && D.destroy();
    res.gpu = this.med(tg.slice(2));
    res.gpuRead = this.med(tr.slice(2));
    res.gpuVisible = ng;
    return res;
  }
  line3() {
    const L = this.last;
    if (!L || !L.cmp)
      return L && L.cmpErr ? 'compute: ' + L.cmpErr : '';
    return [L.cmp, L.cmpBig].filter(Boolean).map(C => this.cline(C)).join(' | ');
  }
  cline(C) {
    const f = v => v == null ? 'n/a' : v.toFixed(2) + ' ms';
    return `compute, culling ${C.n} spheres: CPU (JavaScript) ${f(C.cpu)} · WebGPU compute ${f(C.gpu)}, ${f(C.gpuRead)} with the answer read back${C.gpuVisible != null && C.gpuVisible !== C.cpuVisible ? ' [counts differ: ' + C.cpuVisible + ' vs ' + C.gpuVisible + ']' : ''}`;
  }
  async run2() {
    const sz = this.size(), R = 9, N = 12, res = { size: sz, when: new Date().toISOString().slice(11, 19) };
    const held = typeof FXHost !== 'undefined' && FXHost.held();
    if (typeof FXHost !== 'undefined')
      FXHost.hold(true);
    /* v171: order-balanced. Back-to-back runs heat the phone and iOS slows the GPU, so whatever runs second looks worse. Each test now runs twice, in the order
       WebGL2, WebGPU f32, WebGPU f16 and then backwards, with a short rest between, and each result is the mean of its two runs (the spread is kept as 'heat'). */
    const rest = () => new Promise(r => setTimeout(r, 400)), hasG = typeof navigator !== 'undefined' && navigator.gpu, runs = { gl: [], glh: [], g32: [], g16: [] };
    const one = async (k) => {
      try {
        const v = k === 'gl' ? await this.gl2(sz, R, N) : k === 'glh' ? await this.gl2(sz, R, N, true) : k === 'g32' ? await this.gpu(sz, R, N, false) : await this.gpu(sz, R, N, true);
        if (v != null)
          runs[k].push(v);
      }
      catch (e) {
        if (k === 'glh')
          res.webglhErr = this.err(e);
        else if (k === 'gl')
          res.webgl2err = this.err(e);
        else if (k === 'g32')
          res.webgpuErr = this.err(e);
        else
          res.webgpu16err = this.err(e);
      }
      await rest();
    };
    const order = hasG ? ['gl', 'glh', 'g32', 'g16'] : ['gl', 'glh'];
    for (const k of order)
      await one(k);
    for (const k of order.slice().reverse())
      await one(k);
    const mean = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, spread = v => v.length > 1 ? Math.abs(v[0] - v[1]) / Math.max(v[0], v[1]) : 0;
    res.webgl2 = mean(runs.gl);
    res.webglh = mean(runs.glh);
    if (hasG) {
      res.webgpu32 = mean(runs.g32);
      res.webgpu16 = mean(runs.g16);
    }
    else
      res.webgpu = 'not in this browser';
    res.heat = Math.round(100 * Math.max(spread(runs.gl), spread(runs.glh), spread(runs.g32), spread(runs.g16)));
    /* v171, test 3: COMPUTE. Where WebGPU should win is work WebGL cannot do on the GPU at all: here, culling 65,536 spheres against a camera's 6 planes, on the
       CPU in JavaScript (as the engine culls now) against a WebGPU compute shader (workgroups of 64, inside iOS Safari's limits), with and without reading
       the result back. */
    try {
      res.cmp = await this.compute(65536);
      res.cmpBig = await this.compute(1048576);
    }
    catch (e) {
      res.cmpErr = this.err(e);
    } /* the GPU's fixed cost of a dispatch only pays off on big batches */
    const DN = 2000;
    res.dn = DN;
    try {
      res.dGL = await this.drawsGL(DN, 8);
    }
    catch (e) {
      res.dGLerr = this.err(e);
    }
    if (typeof navigator !== 'undefined' && navigator.gpu) {
      try {
        res.dGPU = await this.drawsGPU(DN, 8, false);
      }
      catch (e) {
        res.dGPUerr = this.err(e);
      }
      try {
        res.dB = await this.drawsGPU(DN, 8, true);
      }
      catch (e) {
        res.dBerr = this.err(e);
      }
    }
    if (typeof FXHost !== 'undefined' && !held)
      FXHost.hold(false);
    this.last = res;
    if (this.R.camera.say)
      this.R.camera.say('GPU speed test: ' + this.line() + ' | ' + this.line2() + ' | ' + this.line3());
    return res;
  }
  line2() {
    const L = this.last;
    if (!L || !L.dn)
      return '';
    const f = d => d ? `${d.ms.toFixed(1)} ms (CPU ${d.cpu.toFixed(1)})` : 'n/a', g = L.dGL && L.dGL.ms, gain = d => d && g ? ` ${Math.abs(Math.round((1 - d.ms / g) * 100))}% ${d.ms < g ? 'faster' : 'slower'}` : '';
    return `${L.dn} draw calls a frame: WebGL2 ${f(L.dGL)}${L.dGLerr ? ' [' + L.dGLerr + ']' : ''} · WebGPU ${f(L.dGPU)}${gain(L.dGPU)}${L.dGPUerr ? ' [' + L.dGPUerr + ']' : ''} · WebGPU render bundle ${f(L.dB)}${gain(L.dB)}${L.dBerr ? ' [' + L.dBerr + ']' : ''}`;
  }
  line() {
    const L = this.last;
    if (!L)
      return 'not run yet (Tweak → GPU speed test, about 20 s)';
    if (L.fatal)
      return 'failed: ' + L.fatal;
    return this.line1() + (L.heat != null ? ` · order-balanced, the two runs differed by up to ${L.heat}% (heat)` : '');
  }
  line1() {
    const L = this.last;
    const f = v => v == null ? 'n/a' : v.toFixed(2) + ' ms', g = L.webgl2;
    const gain = v => v && g ? ` (${Math.abs(Math.round((1 - v / g) * 100))}% ${v < g ? 'faster' : 'slower'})` : '';
    return `ms per heavy full-screen pass at ${L.size.join('x')}: WebGL2 ${f(g)}${L.webgl2err ? ' [' + L.webgl2err + ']' : ''} · WebGL2 mediump ${f(L.webglh)}${gain(L.webglh)}${L.webglhErr ? ' [' + L.webglhErr + ']' : ''} · WebGPU f32 ${L.webgpu || f(L.webgpu32) + gain(L.webgpu32)}${L.webgpuErr ? ' [' + L.webgpuErr + ']' : ''} · WebGPU f16 ${L.webgpu ? 'n/a' : f(L.webgpu16) + gain(L.webgpu16)}${L.webgpu16err ? ' [' + L.webgpu16err + ']' : ''}`;
  }
}
Predator.button([() => Predator.R.gpuTest && Predator.R.gpuTest.running ? 'GPU speed test: measuring…' : 'GPU speed test: WebGL2 vs WebGPU', () => {
    if (Predator.R.gpuTest)
      Predator.R.gpuTest.run();
  }]);
