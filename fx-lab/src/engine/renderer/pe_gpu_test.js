/* =====================================================================
   Predator Engine · renderer · GPU speed test: WebGL2 against WebGPU on this device (renderer/pe_gpu_test.js): class GpuSpeedTest (GpuTest). v149.
   Before porting the engine to WebGPU (with WebGL2 kept for browsers without it), this measures what the port could gain HERE, on the device itself:
   the same heavy full-screen shader (noise and blending, the kind of per-pixel work the ground shader does) drawn the same number of times at the screen's
   size, once with WebGL2, once with WebGPU in full precision (f32) and, where the GPU offers it, once with WebGPU in half precision (f16). Each runs in
   its own off-screen canvas, so the engine's own drawing is untouched; the engine is paused (FXHost.hold) while it measures. The numbers go into the
   Report ("GPU speed test") and the Tweak button shows them.
   It changes nothing in how the engine draws: this is only a measurement. Command: gpuTest. Takes 5 to 15 seconds.
   ===================================================================== */
const GPT_GLSL=`#version 300 es
precision highp float; out vec4 o; uniform float uT;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*437.585); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=gl_FragCoord.xy*.01+uT; vec3 c=vec3(0.); for(int k=0;k<6;k++){ float a=0., s=.5; vec2 q=p+float(k)*1.7; for(int j=0;j<5;j++){ a+=n(q)*s; q*=2.03; s*=.5; } c+=vec3(a,a*a,sqrt(a))*.17; } o=vec4(c,1.); }`;
const GPT_WGSL=f16=>{ const T=f16?'f16':'f32', V2=f16?'vec2h':'vec2f', V3=f16?'vec3h':'vec3f', L=x=>f16?`${x}h`:`${x}`;
  return `${f16?'enable f16;':''}
struct U { t:f32 }; @group(0) @binding(0) var<uniform> u:U;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ let p=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.)); return vec4f(p[i],0.,1.); }
fn h(p:${V2})->${T}{ return fract(sin(dot(p,${V2}(${L('127.1')},${L('311.7')})))*${L('437.585')}); }
fn n(p:${V2})->${T}{ let i=floor(p); var f=fract(p); f=f*f*(${L('3.')}-${L('2.')}*f);
  return mix(mix(h(i),h(i+${V2}(${L('1.')},${L('0.')})),f.x),mix(h(i+${V2}(${L('0.')},${L('1.')})),h(i+${V2}(${L('1.')},${L('1.')})),f.x),f.y); }
@fragment fn fs(@builtin(position) fc:vec4f)->@location(0) vec4f{ let p=${V2}(fc.xy*.01+u.t); var c=${V3}(${L('0.')});
  for(var k=0;k<6;k++){ var a=${L('0.')}; var s=${L('.5')}; var q=p+${T}(k)*${L('1.7')}; for(var j=0;j<5;j++){ a+=n(q)*s; q*=${L('2.03')}; s*=${L('.5')}; } c+=${V3}(a,a*a,sqrt(a))*${L('.17')}; }
  return vec4f(vec3f(c),1.); }`; };
class GpuSpeedTest extends PESystem { static key='gpuTest'; static needs=[];
  constructor(){ super('renderer.gpuTest',{label:'GPU speed test: WebGL2 against WebGPU on this device',file:'renderer/pe_gpu_test.js',groups:['Lens (engine)']}); this.last=null; this.running=false; }
  init(R){ this.R=R;
    R.commands.on('gpuTest',()=>{ this.run(); return {started:true}; },'measure the same heavy shader with WebGL2 and with WebGPU (f32 and f16) on this device');
    GE.gpuTest=()=>this.run(); }
  size(){ const w=typeof rw!=='undefined'?rw:640, h=typeof rh!=='undefined'?rh:960; return [Math.max(64,w),Math.max(64,h)]; }
  med(v){ v=v.slice().sort((a,b)=>a-b); return v[v.length>>1]; }
  async gl2([w,h],R,N){ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const g=cv.getContext('webgl2',{antialias:false}); if(!g) return null;
    const sh=(t,s)=>{ const o=g.createShader(t); g.shaderSource(o,s); g.compileShader(o); if(!g.getShaderParameter(o,g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr=g.createProgram(); g.attachShader(pr,sh(g.VERTEX_SHADER,'#version 300 es\nvoid main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }')); g.attachShader(pr,sh(g.FRAGMENT_SHADER,GPT_GLSL)); g.linkProgram(pr); g.useProgram(pr);
    const ut=g.getUniformLocation(pr,'uT'), tex=g.createTexture(); g.bindTexture(g.TEXTURE_2D,tex); g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,w,h); const fb=g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER,fb); g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
    g.viewport(0,0,w,h); const px=new Uint8Array(4), out=[];
    for(let it=0;it<R+3;it++){ const t0=performance.now(); for(let i=0;i<N;i++){ g.uniform1f(ut,it*.37+i); g.drawArrays(g.TRIANGLES,0,3); } g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px); const ms=performance.now()-t0; if(it>=3) out.push(ms/N); await new Promise(r=>setTimeout(r,0)); }
    const lose=g.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext(); return this.med(out); }
  async gpu([w,h],R,N,f16){ const A=await navigator.gpu.requestAdapter(); if(!A) return null; if(f16&&!A.features.has('shader-f16')) return null;
    const D=await A.requestDevice({requiredFeatures:f16?['shader-f16']:[]}), mod=D.createShaderModule({code:GPT_WGSL(f16)}), info=await mod.getCompilationInfo(); const err=info.messages.find(m=>m.type==='error'); if(err) throw new Error(err.message);
    const pipe=D.createRenderPipeline({layout:'auto',vertex:{module:mod,entryPoint:'vs'},fragment:{module:mod,entryPoint:'fs',targets:[{format:'rgba8unorm'}]},primitive:{topology:'triangle-list'}});
    const tex=D.createTexture({size:[w,h],format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT}), view=tex.createView(), out=[];
    const ubs=[]; for(let i=0;i<N;i++){ const b=D.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}); ubs.push({b,g:D.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:b}}]})}); }
    for(let it=0;it<R+3;it++){ for(let i=0;i<N;i++) D.queue.writeBuffer(ubs[i].b,0,new Float32Array([it*.37+i,0,0,0]));
      const t0=performance.now(), E=D.createCommandEncoder();
      for(let i=0;i<N;i++){ const P=E.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]}); P.setPipeline(pipe); P.setBindGroup(0,ubs[i].g); P.draw(3); P.end(); }
      D.queue.submit([E.finish()]); await D.queue.onSubmittedWorkDone(); const ms=performance.now()-t0; if(it>=3) out.push(ms/N); }
    D.destroy(); return this.med(out); }
  async run(){ if(this.running) return this.last; this.running=true; const sz=this.size(), R=9, N=6, res={size:sz,when:new Date().toISOString().slice(11,19)}; const held=typeof FXHost!=='undefined'&&FXHost.held(); if(typeof FXHost!=='undefined') FXHost.hold(true);
    try{ res.webgl2=await this.gl2(sz,R,N); }catch(e){ res.webgl2err=String(e&&e.message||e).slice(0,120); }
    if(typeof navigator!=='undefined'&&navigator.gpu){ try{ res.webgpu32=await this.gpu(sz,R,N,false); }catch(e){ res.webgpuErr=String(e&&e.message||e).slice(0,120); }
      try{ res.webgpu16=await this.gpu(sz,R,N,true); }catch(e){ res.webgpu16err=String(e&&e.message||e).slice(0,120); } } else res.webgpu='not in this browser';
    if(typeof FXHost!=='undefined'&&!held) FXHost.hold(false); this.running=false; this.last=res; if(GameEngine.say) GameEngine.say('GPU speed test: '+this.line()); return res; }
  line(){ const L=this.last; if(!L) return 'not run yet (Tweak → GPU speed test, about 10 s)'; const f=v=>v==null?'n/a':v.toFixed(2)+' ms', g=L.webgl2;
    const gain=v=>v&&g?` (${Math.abs(Math.round((1-v/g)*100))}% ${v<g?'faster':'slower'})`:'';
    return `ms per heavy full-screen pass at ${L.size.join('x')}: WebGL2 ${f(g)}${L.webgl2err?' ['+L.webgl2err+']':''} · WebGPU f32 ${L.webgpu||f(L.webgpu32)+gain(L.webgpu32)}${L.webgpuErr?' ['+L.webgpuErr+']':''} · WebGPU f16 ${L.webgpu?'n/a':f(L.webgpu16)+gain(L.webgpu16)}${L.webgpu16err?' ['+L.webgpu16err+']':''}`; }
}
GameEngine.buttons.push([()=>typeof GpuTest!=='undefined'&&GpuTest.running?'GPU speed test: measuring…':'GPU speed test: WebGL2 vs WebGPU',()=>{ if(typeof GpuTest!=='undefined') GpuTest.run(); }]);
