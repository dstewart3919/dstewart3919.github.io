/* =====================================================================
   Predator Engine · WebGPU engine (engine-gpu/gpu_engine.js): class PEGpuEngine (GpuEngine). v178, the first piece of the second engine.
   Two engines under the hood (the WebGL engine in engine/, this one in engine-gpu/), one world: everything that is not drawing is shared (world generation,
   the heightfield, physics, player, camera, settings, wind, sound, the Report), and each engine draws it its own way. The tab chooses: Game Engine (WebGL) or
   Game Engine (WebGPU) (page address #game_engine_gpu). This file is built on its own (split/fxlab-engine-gpu.js) and loaded only when that tab opens.
   How a frame goes in WebGPU mode (engine/core/pe_core.js render): the shared engine runs frameSetup (simulation, camera, sun and sky colours into X), this engine
   draws from X into its own canvas, then the shared frameEnd runs. The WebGL engine's drawing passes are skipped.
   Draws so far: the shared terrain (the heightfield G.HW, GE_N x GE_N over G.S metres, re-sent when it changes), the sea at level 0, the sky, sun and fog, with
   16-bit maths in the fragment shaders when the device has shader-f16. Not yet: the ground's textures and bake, plants, roads, clouds, water simulation, shadows,
   objects, effects, post (listed in its Report line, so the two engines can be compared as this one fills in).
   ===================================================================== */
class PEGpuEngine {
  constructor(){ this.ready=false; this.opening=false; this.why='not started'; this.cv=null; this.ctx=null; this.device=null; this.f16=false; this.hSig=''; this.frames=0; this.ms=0; }
  async start(){ if(this.ready||this.opening) return; this.opening=true; this.why='opening';
    try{ if(!navigator.gpu) throw new Error('this browser has no WebGPU');
      const A=await navigator.gpu.requestAdapter({powerPreference:'high-performance'}); if(!A) throw new Error('no WebGPU adapter');
      this.f16=A.features.has('shader-f16'); this.device=await A.requestDevice({requiredFeatures:this.f16?['shader-f16']:[]});
      this.device.lost.then(i=>{ this.ready=false; this.why='device lost: '+(i&&i.message||''); });
      this.format=navigator.gpu.getPreferredCanvasFormat(); this.makeCanvas(); this.build(); this.ready=true; this.why='on'; }
    catch(e){ this.why='cannot start: '+(e&&e.message||e); }
    this.opening=false; }
  makeCanvas(){ const gc=document.getElementById('c'); const cv=document.createElement('canvas'); cv.id='cgpu'; cv.style.cssText='position:absolute;display:none;pointer-events:none;';
    gc.parentNode.insertBefore(cv,gc.nextSibling); this.cv=cv; this.ctx=cv.getContext('webgpu'); this.ctx.configure({device:this.device,format:this.format,alphaMode:'opaque'}); }
  show(on){ if(!this.cv) return; const gc=document.getElementById('c'); if(on){ const r=gc.getBoundingClientRect(), pr=gc.offsetParent?gc.offsetParent.getBoundingClientRect():{left:0,top:0};
      Object.assign(this.cv.style,{display:'block',left:(r.left-pr.left)+'px',top:(r.top-pr.top)+'px',width:r.width+'px',height:r.height+'px'}); gc.style.visibility='hidden'; }
    else { this.cv.style.display='none'; gc.style.visibility=''; } }
  build(){ const D=this.device, N=GE_N, h=this.f16?'enable f16;\nalias hf=f16; alias hv3=vec3<f16>;\n':'alias hf=f32; alias hv3=vec3<f32>;\n';
    this.ubuf=D.createBuffer({size:288,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.htex=D.createTexture({size:[N,N],format:'r32float',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
    const idx=new Uint32Array((N-1)*(N-1)*6); let k=0; for(let j=0;j<N-1;j++) for(let i=0;i<N-1;i++){ const a=j*N+i; idx.set([a,a+N,a+1,a+1,a+N,a+N+1],k); k+=6; }
    this.ibuf=D.createBuffer({size:idx.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}); D.queue.writeBuffer(this.ibuf,0,idx); this.icount=idx.length;
    const U=`struct U { vp:mat4x4f, ivp:mat4x4f, eye:vec4f, sunL:vec4f, sunC:vec4f, skyT:vec4f, skyH:vec4f, fogC:vec4f, ambS:vec4f, ambG:vec4f, p:vec4f };   /* p: world size, time, exposure, sun up */
      @group(0) @binding(0) var<uniform> u:U;`;
    const common=h+U+`
      fn tone(c:vec3f)->vec3f { let x=c*u.p.z*.5; let m=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(m,vec3f(0.),vec3f(1.)),vec3f(1./2.2)); }   /* filmic, then to the screen */
      fn fog(c:vec3f,d:f32)->vec3f { return mix(c,u.fogC.rgb,(1.-exp(-d/(u.p.x*5.)))*.85); }`;
    const terr=common+`
      @group(0) @binding(1) var hm:texture_2d<f32>;
      struct VO { @builtin(position) pos:vec4f, @location(0) w:vec3f, @location(1) n:vec3f };
      fn H(i:i32,j:i32)->f32 { let N=${N}; return textureLoad(hm,vec2i(clamp(i,0,N-1),clamp(j,0,N-1)),0).r; }
      @vertex fn vs(@builtin(vertex_index) vi:u32)->VO { let N=${N}u; let i=i32(vi%N); let j=i32(vi/N); let S=u.p.x;
        let x=((f32(i)+.5)/f32(N)-.5)*S; let z=((f32(j)+.5)/f32(N)-.5)*S; let y=H(i,j); let cs=S/f32(N);
        let n=normalize(vec3f(H(i-1,j)-H(i+1,j),2.*cs,H(i,j-1)-H(i,j+1)));
        var o:VO; o.w=vec3f(x,y,z); o.n=n; o.pos=u.vp*vec4f(x,y,z,1.); return o; }
      @fragment fn fs(v:VO)->@location(0) vec4f { let n=normalize(v.n); let y=hf(v.w.y); let sl=hf(1.)-hf(n.y);
        var a=hv3(hf(.34),hf(.42),hf(.18));                                                   /* grass */
        a=mix(a,hv3(hf(.76),hf(.68),hf(.48)),hf(smoothstep(4.,.5,f32(y))));                     /* sand near the sea */
        a=mix(a,hv3(hf(.42),hf(.38),hf(.34)),hf(smoothstep(.18,.38,f32(sl))));                 /* rock on the slopes */
        a=mix(a,hv3(hf(.92),hf(.94),hf(.97)),hf(smoothstep(.75,.95,f32(y)/max(u.p.x*.2,1.))*(1.-smoothstep(.3,.5,f32(sl)))));   /* snow high up */
        a=mix(a,hv3(hf(.30),hf(.26),hf(.20)),hf(smoothstep(.2,-1.5,f32(y))));                  /* the sea bed */
        let L=u.sunL.xyz; let lit=vec3f(a)*(u.sunC.rgb*max(dot(n,L),0.)+mix(u.ambG.rgb,u.ambS.rgb,n.y*.5+.5));
        return vec4f(tone(fog(lit,distance(v.w,u.eye.xyz))),1.); }`;
    const sea=common+`
      struct VO { @builtin(position) pos:vec4f, @location(0) w:vec3f };
      @vertex fn vs(@builtin(vertex_index) vi:u32)->VO { let c=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1)); let p=c[vi]*u.p.x*6.;
        var o:VO; o.w=vec3f(p.x,0.,p.y); o.pos=u.vp*vec4f(o.w,1.); return o; }
      @fragment fn fs(v:VO)->@location(0) vec4f { let V=normalize(v.w-u.eye.xyz); let n=vec3f(0.,1.,0.); let R=reflect(V,n); let fr=hf(.02)+hf(.98)*pow(hf(1.)-hf(max(dot(-V,n),0.)),hf(5.));
        let sky=mix(u.skyH.rgb,u.skyT.rgb,sqrt(clamp(R.y,0.,1.))); let deep=vec3f(.01,.05,.07)*(u.ambS.rgb+u.sunC.rgb*.3);
        var c=mix(deep,sky,f32(fr))+u.sunC.rgb*pow(max(dot(R,u.sunL.xyz),0.),400.)*4.;   /* the sun's glint */
        return vec4f(tone(fog(c,distance(v.w,u.eye.xyz))),1.); }`;
    const sky=common+`
      struct VO { @builtin(position) pos:vec4f, @location(0) q:vec2f };
      @vertex fn vs(@builtin(vertex_index) vi:u32)->VO { let p=vec2f(f32((vi<<1u)&2u),f32(vi&2u))*2.-1.; var o:VO; o.q=p; o.pos=vec4f(p,1.,1.); return o; }
      @fragment fn fs(v:VO)->@location(0) vec4f { let a=u.ivp*vec4f(v.q,0.,1.); let b=u.ivp*vec4f(v.q,1.,1.); let d=normalize(b.xyz/b.w-a.xyz/a.w);
        let t=hf(sqrt(clamp(d.y,0.,1.))); var c=mix(u.skyH.rgb,u.skyT.rgb,f32(t)); if(d.y<0.) { c=mix(u.skyH.rgb,u.fogC.rgb,clamp(-d.y*4.,0.,1.)); }
        let s=max(dot(d,u.sunL.xyz),0.); c+=u.sunC.rgb*(smoothstep(.9996,.9999,s)*20.+pow(s,300.)*.6);   /* the sun and its glow */
        return vec4f(tone(c),1.); }`;
    const mk=(code,depthWrite,cmp,withH)=>{ const m=D.createShaderModule({code}); return D.createRenderPipeline({layout:'auto',vertex:{module:m,entryPoint:'vs'},fragment:{module:m,entryPoint:'fs',targets:[{format:this.format}]},
      primitive:{topology:'triangle-list',cullMode:'none'},depthStencil:{format:'depth24plus',depthWriteEnabled:depthWrite,depthCompare:cmp}}); };
    this.pT=mk(terr,true,'less'); this.pS=mk(sea,true,'less'); this.pK=mk(sky,false,'less-equal');
    const bg=(p,withH)=>D.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.ubuf}}].concat(withH?[{binding:1,resource:this.htex.createView()}]:[])});
    this.bT=bg(this.pT,true); this.bS=bg(this.pS,false); this.bK=bg(this.pK,false); }
  /* the shared heightfield, re-sent when it changes (a cheap fingerprint of 64 samples, and the array itself) */
  heights(G){ const H=G.HW; if(!H) return; let s=0; for(let i=0;i<64;i++) s+=H[(i*1021)%H.length]*(i+1); const sig=H.length+':'+s.toFixed(3);
    if(sig===this.hSig&&H===this.hArr) return; this.hSig=sig; this.hArr=H; this.device.queue.writeTexture({texture:this.htex},H,{bytesPerRow:GE_N*4},[GE_N,GE_N]); }
  resize(){ const gc=document.getElementById('c'); const w=gl.drawingBufferWidth, h=gl.drawingBufferHeight; if(this.cv.width!==w||this.cv.height!==h||!this.depth){ this.cv.width=w; this.cv.height=h;
      if(this.depth) this.depth.destroy(); this.depth=this.device.createTexture({size:[w,h],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT}); } }
  draw(G,X,snap){ if(!this.ready) return false; const t0=performance.now(); if(!snap){ this.show(true); this.resize(); } this.heights(G); this.lastG=G; this.lastX=X;
    const Z=[1,0,0,0, 0,1,0,0, 0,0,.5,0, 0,0,.5,1], VP=mat4mul(Z,X.VP), IV=mat4inv(VP)||new Float32Array(16);   /* WebGL's depth -1..1 to WebGPU's 0..1 */
    const v4=a=>[a[0],a[1],a[2],a[3]||0], u=new Float32Array(72); u.set(VP,0); u.set(IV,16); u.set(v4(X.eye),32); u.set(v4(X.L),36); u.set(v4(X.sunC),40); u.set(v4(X.skyT),44); u.set(v4(X.skyH),48); u.set(v4(X.fogC),52); u.set(v4(X.ambS),56);
    u.set(v4(X.ambG),60); u.set([G.S,G.time||0,X.P.exposure||1,X.sunUp?1:0],64); this.device.queue.writeBuffer(this.ubuf,0,u);   /* 68 floats, as struct U */
    const E=this.device.createCommandEncoder(), P=E.beginRenderPass({colorAttachments:[{view:snap?snap.c.createView():this.ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}],
      depthStencilAttachment:{view:snap?snap.d.createView():this.depth.createView(),depthLoadOp:'clear',depthStoreOp:'discard',depthClearValue:1}});
    P.setPipeline(this.pT); P.setBindGroup(0,this.bT); P.setIndexBuffer(this.ibuf,'uint32'); P.drawIndexed(this.icount);
    P.setPipeline(this.pS); P.setBindGroup(0,this.bS); P.draw(6); P.setPipeline(this.pK); P.setBindGroup(0,this.bK); P.draw(3); P.end(); if(snap) E.copyTextureToBuffer({texture:snap.c},{buffer:snap.b,bytesPerRow:snap.row},[snap.w,snap.h]); this.device.queue.submit([E.finish()]);
    this.frames++; this.ms=this.ms*.9+(performance.now()-t0)*.1; return true; }
  /* a frame drawn off-screen and read back, as a picture (for tests and the Report; the on-screen canvas cannot always be captured) */
  async snapshot(){ if(!this.ready||!this.lastX) return null; const w=this.cv.width||320, h=this.cv.height||240, D=this.device, row=Math.ceil(w*4/256)*256;
    const snap={w,h,row,c:D.createTexture({size:[w,h],format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}),d:D.createTexture({size:[w,h],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT}),b:D.createBuffer({size:row*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})};
    this.draw(this.lastG,this.lastX,snap); await snap.b.mapAsync(GPUMapMode.READ); const a=new Uint8Array(snap.b.getMappedRange()), cv=document.createElement('canvas'); cv.width=w; cv.height=h; const x=cv.getContext('2d'), im=x.createImageData(w,h), bgra=this.format==='bgra8unorm';
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){ const s=j*row+i*4, d=(j*w+i)*4; im.data[d]=a[s+(bgra?2:0)]; im.data[d+1]=a[s+1]; im.data[d+2]=a[s+(bgra?0:2)]; im.data[d+3]=255; }
    snap.b.unmap(); snap.c.destroy(); snap.d.destroy(); snap.b.destroy(); x.putImageData(im,0,0); return cv.toDataURL('image/png'); }
  line(){ return `WebGPU engine: ${this.why}${this.ready?` · f16 ${this.f16?'yes':'no'} · ${this.frames} frames, ${this.ms.toFixed(2)} ms a frame on the CPU · draws: terrain, sea, sky, sun, fog · not yet: ground textures, plants, roads, clouds, water simulation, shadows, objects, effects, post`:''}`; }
}
function mat4mul(a,b){ const o=new Float32Array(16); for(let c=0;c<4;c++) for(let r=0;r<4;r++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+r]*b[c*4+k]; o[c*4+r]=s; } return o; }
function mat4inv(m){ const a=m, o=new Float32Array(16);
  const b00=a[0]*a[5]-a[1]*a[4], b01=a[0]*a[6]-a[2]*a[4], b02=a[0]*a[7]-a[3]*a[4], b03=a[1]*a[6]-a[2]*a[5], b04=a[1]*a[7]-a[3]*a[5], b05=a[2]*a[7]-a[3]*a[6],
    b06=a[8]*a[13]-a[9]*a[12], b07=a[8]*a[14]-a[10]*a[12], b08=a[8]*a[15]-a[11]*a[12], b09=a[9]*a[14]-a[10]*a[13], b10=a[9]*a[15]-a[11]*a[13], b11=a[10]*a[15]-a[11]*a[14];
  let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; if(!d) return null; d=1/d;
  o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d; o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d; o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d; o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
  o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d; o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d; o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d; o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
  o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d; o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d; o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d; o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
  o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d; o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d; o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d; o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d; return o; }
const GpuEngine=new PEGpuEngine();

