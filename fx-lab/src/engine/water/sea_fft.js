/* =====================================================================
   Predator Engine · water system · the wave simulation (sea_fft.js): class SeaSim, a system that keeps its own state (Sea). Ported from sea-state-ocean.
   Three FFT wave layers (500 m, 68 m, 9.4 m tiles) of the sea state's spectrum (sea_state.js). A Stockham inverse FFT runs in fragment shaders with 8 real fields packed
   into 4 complex ones, mixed radix: 8 passes a frame. Then the layers are put together (displacement, slopes, foam that grows where crests fold and decays) and a quick
   caustics map is made from the surface curvature.
     Sea.step(P,dt)     one step when the sea model is the FFT ocean (nothing is allocated or run otherwise)
     Sea.uniforms(P)    what the sea's shaders read: uFD displacement xyz + foam (3 layers, mipmapped), uFG slopes and derivatives, uFC caustics, uFL tile sizes and N, uFSV
     Sea.sim            the simulation's textures and the sea state in use (Sea.sim.SP); the engine's old name for it is `oc`
     Sea.safe           self-check: every other frame the rms height of the layers as the GPU really made them is read back (without stalling). The spectrum is scaled so the
                        two large layers have an rms of a quarter of the significant wave height; if they stay far below that for about a second the simulation is not
                        working on this GPU, and it is rebuilt on a safer path instead of being left a flat sea: level 1 the plain radix-2 FFT with no tile clears,
                        level 2 the other float format (half floats instead of full, or the reverse). The read-out and the Report say which path is in use.
   Phone GPUs that render in tiles get a clear before each pass that redraws its whole target (the old pixels are then never read back from memory).
   Budget at N = 128: 1 + 8 + 3 + 1 small passes a frame (N x 3N and N x N), two mipmap builds, one 1 x 1 readback every other frame.
   ===================================================================== */
const GO_FS={
  /* initial spectrum h0(k): dual JONSWAP (wind sea + swell); the cascades are stacked vertically */
  spec:`uniform sampler2D uNoise; uniform int uN; uniform vec4 uL,uKmin,uKmax,uWind,uSwell,uAmp; uniform float uSwellNorm; out vec4 o;
    float jonswap(float w,float wp,float alpha){ float s=w<=wp?.07:.09, r=exp(-(w-wp)*(w-wp)/(2.*s*s*wp*wp)); return alpha*96.2361/pow(w,5.)*exp(-1.25*pow(wp/w,4.))*pow(3.3,r); }
    float wrapA(float a){ return mod(a+PI,2.*PI)-PI; }
    float spreadDB(float th,float w,float wp){ float r=w/wp, b; if(r<.95) b=2.61*pow(r,1.3); else if(r<1.6) b=2.28*pow(r,-.65); else b=pow(10.,-.4+.8393*exp(-.567*log(r*r))); float ch=cosh(b*th); return b/(2.*tanh(b*PI))/(ch*ch); }
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, c=p.y/N, qy=p.y-c*N, nx=p.x<N/2?p.x:p.x-N, nz=qy<N/2?qy:qy-N; float L=c==0?uL.x:(c==1?uL.y:uL.z), kmin=c==0?uKmin.x:(c==1?uKmin.y:uKmin.z), kmax=c==0?uKmax.x:(c==1?uKmax.y:uKmax.z), dk=2.*PI/L;
      vec2 k=vec2(float(nx),float(nz))*dk; float kl=length(k); if(kl<max(kmin,1e-6)||kl>=kmax){ o=vec4(0.); return; }
      float w=sqrt(9.81*kl), dwdk=9.81/(2.*w), ang=atan(k.y,k.x), S=jonswap(w,uWind.x,uWind.y)*spreadDB(wrapA(ang-uWind.z),w,uWind.x);
      S+=jonswap(w,uSwell.x,uSwell.y)*uSwellNorm*pow(max(cos(wrapA(ang-uSwell.z)*.5),0.),2.*uSwell.w);
      float amp=sqrt(S*dwdk/kl*exp(-kl*kl*1e-4))*dk*.5*(c==0?uAmp.x:(c==1?uAmp.y:1.)); o=vec4(texelFetch(uNoise,p,0).xy*amp,0.,0.); }`,
  /* time evolution: 8 real fields packed into 4 complex ones (h + iDx, Dz + i hx, hz + i Dxx, Dzz + i Dxz); frequencies quantised so it repeats every 400 s */
  evolve:`uniform sampler2D uH0; uniform int uN; uniform vec4 uL; uniform float uT,uW0; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, c=p.y/N, qx=p.x, qy=p.y-c*N, nx=qx<N/2?qx:qx-N, nz=qy<N/2?qy:qy-N;
      if(nx==-N/2||nz==-N/2||(nx==0&&nz==0)){ oA=vec4(0.); oB=vec4(0.); return; }
      float L=c==0?uL.x:(c==1?uL.y:uL.z); vec2 k=vec2(float(nx),float(nz))*(2.*PI/L); float kl=length(k);
      vec2 h0=texelFetch(uH0,p,0).xy, h0m=texelFetch(uH0,ivec2((N-qx)%N,(N-qy)%N+c*N),0).xy; float w=floor(sqrt(9.81*kl)/uW0)*uW0, ph=mod(w*uT,2.*PI); vec2 e=vec2(cos(ph),sin(ph));
      vec2 h=cm(h0,e)+cm(vec2(h0m.x,-h0m.y),vec2(e.x,-e.y)), ih=vec2(-h.y,h.x), kn=k/kl, Dx=ih*kn.x, Dz=ih*kn.y, hx=ih*k.x, hz=ih*k.y, Dxx=-h*(k.x*kn.x), Dzz=-h*(k.y*kn.y), Dxz=-h*(k.x*kn.y);
      oA=vec4(h+vec2(-Dx.y,Dx.x),Dz+vec2(-hx.y,hx.x)); oB=vec4(hz+vec2(-Dxx.y,Dxx.x),Dzz+vec2(-Dxz.y,Dxz.x)); }`,
  /* Stockham inverse FFT pass, mixed radix (rows, then columns); the cascades are stacked vertically. uR = 4 takes two radix-2 stages in one pass
     (uR = 2 is the plain pass): 8 passes a frame at N = 128 or 256 instead of 14 or 16. uL = the transform length reached after this pass. */
  fft:`uniform sampler2D uA,uB; uniform int uN,uL,uR,uHoriz; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, idx=p.x, base=0; if(uHoriz==0){ base=(p.y/N)*N; idx=p.y-base; }
      int q=uL/uR, j=idx%uL, src=(idx/uL)*q+j%q, G=N/uR; ivec2 p0=uHoriz==1?ivec2(src,p.y):ivec2(p.x,base+src), st=uHoriz==1?ivec2(G,0):ivec2(0,G);
      oA=texelFetch(uA,p0,0); oB=texelFetch(uB,p0,0);
      for(int m=1;m<4;m++){ if(m>=uR) break; float ang=2.*PI*float((j*m)%uL)/float(uL); vec2 tw=vec2(cos(ang),sin(ang)); vec4 a=texelFetch(uA,p0+st*m,0), b=texelFetch(uB,p0+st*m,0);
        oA+=vec4(cm(tw,a.xy),cm(tw,a.zw)); oB+=vec4(cm(tw,b.xy),cm(tw,b.zw)); } }`,
  /* displacement, slopes and Jacobian foam, which builds where crests fold (J below the threshold) and decays */
  asm:`uniform sampler2D uA,uB; uniform highp sampler2DArray uPrev; uniform int uN,uC; uniform float uLambda,uDt; uniform vec4 uFoam; layout(location=0) out vec4 oD; layout(location=1) out vec4 oG;
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy), p=ivec2(q.x,q.y+uC*uN); vec4 A=texelFetch(uA,p,0), B=texelFetch(uB,p,0); float lam=uLambda, jxx=1.+lam*B.y, jzz=1.+lam*B.z, jxz=lam*B.w, J=jxx*jzz-jxz*jxz;
      float f=texelFetch(uPrev,ivec3(q,uC),0).w*exp(-uFoam.z*uDt)+max(uFoam.x-J,0.)*uFoam.y*uDt; oD=vec4(lam*A.y,A.x,lam*A.z,clamp(f,0.,1.8)); oG=vec4(A.w,B.x,lam*B.y,lam*B.z); }`,
  /* caustics: how the surface curvature focuses light (from the two small cascades) */
  /* caustics: the quick map (how hard each of the two short layers focuses at one fixed depth: light shafts read it) and, for the sea bed, each layer's second derivatives
     (hxx, hzz, hxz): the bed works out the focusing at its own depth from them (terrain shader, geCaus) */
  caus:`uniform highp sampler2DArray uDeriv; uniform int uN; uniform vec4 uL; uniform vec2 uK; layout(location=0) out vec4 o; layout(location=1) out vec4 oH1; layout(location=2) out vec4 oH2;
    vec3 hess(int c,ivec2 q,float texel){ int N=uN; vec2 r=texelFetch(uDeriv,ivec3((q.x+1)%N,q.y,c),0).xy, l=texelFetch(uDeriv,ivec3((q.x+N-1)%N,q.y,c),0).xy, u=texelFetch(uDeriv,ivec3(q.x,(q.y+1)%N,c),0).xy, d=texelFetch(uDeriv,ivec3(q.x,(q.y+N-1)%N,c),0).xy;
      return vec3(r.x-l.x,u.y-d.y,.5*(u.x-d.x+r.y-l.y))/(2.*texel); }
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float n=float(uN); vec3 h2=hess(2,q,uL.z/n), h1=hess(1,q,uL.y/n); float J2=1.+uK.x*(h2.x+h2.y), J1=1.+uK.y*(h1.x+h1.y);
      o=vec4(min(1./max(abs(J2),.1),6.),min(1./max(abs(J1),.1),6.),0.,1.); oH1=vec4(h1,0.); oH2=vec4(h2,0.); }`,
  /* the self-check's read-out: the rms height of each wave layer as the GPU really produced it, over a scatter of 36 texels */
  rms:`uniform highp sampler2DArray uFD; out vec4 o;
    void main(){ int n=textureSize(uFD,0).x; vec3 m=vec3(0.); for(int j=0;j<6;j++) for(int k=0;k<6;k++){ ivec2 q=ivec2(((k*n)/6+3*j+1)%n,((j*n)/6+5*k+2)%n);
        for(int c=0;c<3;c++){ float h=texelFetch(uFD,ivec3(q,c),0).y; m[c]+=h*h; } } o=vec4(sqrt(m/36.),1.); }`
};

class SeaSim extends PESystem { static key='sea'; static needs = ['tiers'];
  static uses = ['log', 'commands', 'mirrorNeed']; /* asked for when they are there */
  /* v212: lending its waves to lakes, rivers and the plain sea, the simulation rests while none of that water can be on screen (30 frames without any): nothing else reads it then */
  unseen(P){ const M=this.R.mirrorNeed; this.dry=P.simSeen===false||!M||M.inSight(P)?0:(this.dry||0)+1; return this.dry>30; }
  constructor(){ super('water.sea',{label:'Water: sea state and wave simulation',file:'sea_state.js, sea_fft.js',groups:['Ocean'],isOn:P=>P.seaModel===GE_SEAS[1]});
    this.sim=null; this.safe={level:0,half:!EXT_CBF,radix2:!EXT_CBF,dead:false}; this.health={bad:0,ratio:1,n:0}; this.rb=null; this.frame=0; this.testFail=0; }
  /* a GPU that renders in tiles (phones, Apple silicon) */
  get tiled(){ if(this._tiled==null){ const g=String((this.R.tiers&&this.R.tiers.device&&this.R.tiers.device.gpu)||''); this._tiled=/Apple|Mali|Adreno|PowerVR/i.test(g)||(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches); } return this._tiled; }
  /* texture filtering across the waves follows the tier: 2x on the low tiers, 4x Medium, 8x High, 16x above */
  aniso(){ const t=String((this.R.tiers&&this.R.tiers.now)||'Medium'); return /Low/i.test(t)?2:/Medium/i.test(t)?4:/High/i.test(t)?8:16; }
  setAniso(){ const O=this.sim, an=gl.getExtension('EXT_texture_filter_anisotropic'); if(!O||!an) return; const a=Math.min(this.aniso(),this.anMax||(this.anMax=gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) /* asked once: asking every frame stops the frame */); if(O.an===a) return; O.an=a;
    for(const t of [...O.disp,O.deriv]){ gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texParameterf(gl.TEXTURE_2D_ARRAY,an.TEXTURE_MAX_ANISOTROPY_EXT,a); } gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); }
  alloc(N){ const O=this.sim; if(O&&O.N===N) return O; if(O) this.free();
    const C=3, lv=Math.log2(N)+1, half=this.safe.half, SIMF=half?gl.RGBA16F:gl.RGBA32F, SIMT=half?gl.HALF_FLOAT:gl.FLOAT;
    const tex2=(w,h,fmt,type,data,o={})=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); const lvl=o.levels||1; gl.texStorage2D(gl.TEXTURE_2D,lvl,fmt,w,h); if(data) gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,type,data);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lvl>1?gl.LINEAR_MIPMAP_LINEAR:o.lin?gl.LINEAR:gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,o.lin||lvl>1?gl.LINEAR:gl.NEAREST);
      const wr=o.rep?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr); return t; };
    const arr=(layers=C)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,gl.RGBA16F,N,N,layers);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT); return t; };
    const fb=(atts)=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); atts.forEach((a,i)=>{ if(a.layer!=null) gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,a.tex,0,a.layer); else gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,a.tex||a,0); });
      gl.drawBuffers(atts.map((a,i)=>gl.COLOR_ATTACHMENT0+i)); return f; };
    /* the fixed Gaussian noise the spectrum is drawn with (a seeded generator, so the sea is the same every time) */
    let a=90210; const rnd=()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
    const nz=new Float32Array(N*N*C*4); for(let i=0;i<nz.length;i+=2){ let u=0; while(u===0) u=rnd(); const v=rnd(), m=Math.sqrt(-2*Math.log(u)); nz[i]=m*Math.cos(2*Math.PI*v); nz[i+1]=m*Math.sin(2*Math.PI*v); }
    const noise=tex2(N,N*C,gl.RGBA32F,gl.FLOAT,nz), h0=tex2(N,N*C,SIMF,SIMT,null), fa=[tex2(N,N*C,SIMF,SIMT,null),tex2(N,N*C,SIMF,SIMT,null)], fbb=[tex2(N,N*C,SIMF,SIMT,null),tex2(N,N*C,SIMF,SIMT,null)];
    const disp=[arr(),arr()], deriv=arr(C+2) /* layers 3, 4: the second derivatives of layers 1, 2 */, caus=tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null,{levels:lv,rep:1,lin:1}), hess=[tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null),tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null)];
    const pr=this.p||(this.p=(()=>{ const P=s=>program(GO_HEAD+s); return {spec:P(GO_FS.spec),evolve:P(GO_FS.evolve),fft:P(GO_FS.fft),asm:P(GO_FS.asm),caus:P(GO_FS.caus),rms:P(GO_FS.rms)}; })());
    const n={N,lv,nz,noise,h0,fa,fb:fbb,disp,deriv,caus,cur:0,ampC:new Map(),h0F:fb([h0]),fftF:[fb([fa[0],fbb[0]]),fb([fa[1],fbb[1]])],asmF:[0,1].map(p=>[0,1,2].map(c=>fb([{tex:disp[p],layer:c},{tex:deriv,layer:c}]))),causF:fb([caus,hess[0],hess[1]]),hess,p:pr,spD:true,t:0,half};
    for(const p of [0,1]) for(const f of n.asmF[p]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,N,N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); this.sim=n; this.setAniso(); return n; }
  free(){ const O=this.sim; if(!O) return; [O.noise,O.h0,...O.fa,...O.fb,...O.disp,O.deriv,O.caus,...O.hess].forEach(t=>gl.deleteTexture(t)); [O.h0F,...O.fftF,O.causF,...O.asmF.flat()].forEach(f=>gl.deleteFramebuffer(f)); this.sim=null; }
  /* one step of the sea: the spectrum when the sea state changes, then evolve, the FFT passes, the three layers put together, mipmaps, caustics, the self-check */
  step(P,dt){ const fft=P.seaModel===GE_SEAS[1], on=fft||P.waterField!==false; if(!on){ if(this.sim) this.free(); return; }
    if(!fft&&this.sim&&this.sim.SP&&this.unseen(P)){ this.owed=0; return; }
    if(!fft&&this.sim&&this.sim.SP&&!this.R.core.capture){ this.owed=(this.owed||0)+dt; this.nth=(this.nth||0)+1; if(this.nth%(GE_TIERS.indexOf(this.R.tiers.now)>=2?2:3)) return; dt=Math.min(this.owed,.2); this.owed=0; }   /* v197: lending its waves to the lakes and the old sea only, it runs every second or third frame */
    const tn=GE_TIERS.indexOf(this.R&&this.R.tiers?this.R.tiers.now:''), N=P.fftRes?(P.fftRes==='256 (desktop)'?256:128):(tn>=3?256:128),   /* grid size by tier, as the demo's quality levels have it */  O=this.alloc(N), B=fft?SeaState.force(P):clamp(SeaState.force(P),1.5,3.2) /* the shared field alone: a light sea, whose ripples and caustics suit any water */, wa=(P.wind||0)*Math.PI/180, sig=B.toFixed(2)+':'+wa.toFixed(3)+':'+N;
    if(O.sig!==sig){ O.sig=sig; O.SP=SeaState.params(O,B,wa); O.spD=true; } const SP=O.SP; O.t=(O.t+dt*(P.seaSpeed??1))%GO_REPEAT; this.setAniso();
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); const clr=this.tiled&&!this.safe.level, Z=SeaSim.ZERO;
    const draw=(f,w,h,na=1)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,w,h); if(clr) for(let i=0;i<na;i++) gl.clearBufferfv(gl.COLOR,i,Z); gl.drawArrays(gl.TRIANGLES,0,3); };
    if(O.spD){ use(O.p.spec,{uNoise:{tex:O.noise},uN:{i:N},uL:[...GO_LC,N],uKmin:GO_KMIN,uKmax:GO_KMAX,uWind:[SP.wp,SP.alpha,wa,0],uSwell:[GO_SWWP,SP.swA,wa+.6,GO_SWS],uSwellNorm:GO_SWN,uAmp:SP.amp}); draw(O.h0F,N,N*3); O.spD=false; }
    use(O.p.evolve,{uH0:{tex:O.h0},uN:{i:N},uL:[...GO_LC,N],uT:O.t,uW0:2*Math.PI/GO_REPEAT}); draw(O.fftF[0],N,N*3,2);
    let src=0; const lg=Math.log2(N), radix=this.safe.radix2?Array(lg).fill(2):lg%2?[2,...Array((lg-1)/2).fill(4)]:Array(lg/2).fill(4);
    for(let d=0;d<2;d++){ let L=1; for(const r of radix){ L*=r; const dst=1-src; use(O.p.fft,{uA:{tex:O.fa[src]},uB:{tex:O.fb[src]},uN:{i:N},uL:{i:L},uR:{i:r},uHoriz:{i:d===0?1:0}}); draw(O.fftF[dst],N,N*3,2); src=dst; } }
    const prev=O.cur, nxt=1-prev; gl.useProgram(O.p.asm.p);
    for(let c=0;c<3;c++){ use(O.p.asm,{uA:{tex:O.fa[src]},uB:{tex:O.fb[src]},uN:{i:N},uC:{i:c},uLambda:SP.lambda,uDt:Math.min(dt,.1),uFoam:SP.foamC[c]}); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[prev]); gl.uniform1i(O.p.asm.u.uPrev,2); draw(O.asmF[nxt][c],N,N,2); }
    O.cur=nxt; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[nxt]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    use(O.p.caus,{uN:{i:N},uL:[...GO_LC,N],uK:SP.causK}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.deriv); gl.uniform1i(O.p.caus.u.uDeriv,0); draw(O.causF,N,N,3);
    /* the second derivatives go into layers 3 and 4 of the slope texture (one texture for the shaders that light the bed), then its mip chain is built */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,O.causF); for(let k=0;k<2;k++){ gl.readBuffer(gl.COLOR_ATTACHMENT1+k); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,3+k,0,0,N,N); } gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D,O.caus); gl.generateMipmap(gl.TEXTURE_2D); this.watch(O);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  /* the self-check's readback: a 1 x 1 float pixel through a pixel buffer and a fence, so nothing waits for the GPU */
  watch(O){ if(!EXT_CBF||this.safe.dead) return; const R=this.rb||(this.rb=(()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,1,1); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); const b=gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b); gl.bufferData(gl.PIXEL_PACK_BUFFER,16,gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      return {tex:t,fbo:f,pbo:b,sync:null,data:new Float32Array(4)}; })());
    if(R.sync){ const st=gl.clientWaitSync(R.sync,0,0); if(st===gl.TIMEOUT_EXPIRED) return; gl.deleteSync(R.sync); R.sync=null; if(st!==gl.WAIT_FAILED){ gl.bindBuffer(gl.PIXEL_PACK_BUFFER,R.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,R.data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); this.check(R.data[0],R.data[1]); if(!this.sim) return; } }
    if((this.frame++&1)||!this.sim) return;
    use(O.p.rms,{}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[O.cur]); gl.uniform1i(O.p.rms.u.uFD,0); gl.bindFramebuffer(gl.FRAMEBUFFER,R.fbo); gl.viewport(0,0,1,1); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,R.pbo); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); R.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); }
  /* r0, r1: the rms height of the two large layers as the GPU made them; they should come to a quarter of the significant wave height */
  check(r0,r1){ const S=this.safe, O=this.sim, H=this.health; if(S.dead||!O||!O.SP||O.SP.Hs<.2) return; const got=this.testFail>0?(this.testFail--,0):Math.hypot(r0,r1), want=O.SP.Hs/4; H.ratio=got/want; H.n++;
    if(got>.2*want){ H.bad=0; return; }   /* a NaN fails this test too */
    if(++H.bad<30) return; H.bad=0;
    if(S.level===0){ S.level=1; S.radix2=true; } else if(S.level===1&&EXT_CBF){ S.level=2; S.half=!S.half; } else { S.dead=true; }
    const msg=S.dead?'the wave simulation does not work on this GPU (flat sea)':'the wave simulation came out flat; rebuilt on safe path '+S.level+(S.level===1?' (plain FFT, no tile clears)':' ('+(S.half?'half':'full')+' floats)');
    if(this.R.log) this.R.log.add('sea',msg); if(!S.dead) this.free(); }
  /* what the sea's shaders read, and for the glitter's roughness the slope variance per layer */
  uniforms(P){ const O=this.sim; if(!O||!O.SP) return {}; if(P.seaModel!==GE_SEAS[1]){ if(P.waterField===false) return {}; const S=O.SP; return {uFG:{tex:O.deriv,arr:1},uFC:{tex:O.caus},uFL:[...GO_LC,O.N],uFSV:[S.sv[0]*S.amp[0]**2,S.sv[1]*S.amp[1]**2,S.sv[2],S.Hs],uFCP:S.causP}; }   /* the field without the ocean surface (water/water_field_shared.js) */
    const SP=O.SP; return {uFD:{tex:O.disp[O.cur],arr:1},uFG:{tex:O.deriv,arr:1},uFC:{tex:O.caus},uFL:[...GO_LC,O.N],uFSV:[SP.sv[0]*SP.amp[0]**2,SP.sv[1]*SP.amp[1]**2,SP.sv[2],SP.Hs],uFCP:SP.causP}; }
  /* how rough the shortest waves are (slope variance of the last layer), 0 when nothing runs: lakes scale their ripples by it (water/pe_water_near.js) */
  rippleVar(){ const O=this.sim; return O&&O.SP?O.SP.sv[2]:0; }
  /* for the read-out line: the sea state in words, and the self-check's verdict when it is not the normal path */
  hud(){ const O=this.sim; if(!O||!O.SP||(state.game_engine&&state.game_engine.fx.seaModel!==GE_SEAS[1])) return ''; const S=this.safe; return 'sea: Force '+O.SP.B.toFixed(1)+' ('+SeaState.name(O.SP.B)+'), waves '+O.SP.Hs.toFixed(1)+' m'+(S.dead?' · wave sim failed on this GPU':S.level?' · safe wave sim '+S.level:''); }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ Predator.uniforms(this.name,1,X=>this.uniforms(X.P)); Predator.flag(this.name,U=>U.uFD?'FFTSEA':U.uFG?'FIELD':''); R.commands.on('sea.force',f=>GE.set({seaModel:GE_SEAS[1],seaForce:+f}),'sea.force 0..12: the FFT ocean at that Beaufort force'); R.commands.on('sea',()=>this.hud?GE.sea():null,'the wave simulation\'s state'); this.R=R;
/* the engine's old names (oc, oceanStep, oceanU, oceanFree, oceanB) go on working, read and written through to the system */
Predator.expose(GameEngine,this.R.sea,{oc:'sim'},{oceanStep:'step',oceanU:'uniforms',oceanFree:'free',seaHud:'hud'});
this.R.core.hook('oceanB', P=>SeaState.force(P));
/* a repeatable shot starts the sea from the same moment: its clock at zero and no foam left from before */
Predator.freshIf('water.sea',function(){ const O=R.sea.sim; if(!O) return; O.t=0; for(const p of [0,1]) for(const f of O.asmF[p]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,O.N,O.N); gl.clearBufferfv(gl.COLOR,0,SeaSim.ZERO); gl.clearBufferfv(gl.COLOR,1,SeaSim.ZERO); } gl.bindFramebuffer(gl.FRAMEBUFFER,null); });
Object.assign(GE,{ /* GE.sea(): the sea state in use and the wave simulation's self-check */
  sea(){ const O=R.sea.sim; return {on:!!O,force:O&&O.SP?+O.SP.B.toFixed(2):null,name:O&&O.SP?SeaState.name(O.SP.B):null,waveHeight:O&&O.SP?+O.SP.Hs.toFixed(2):null,n:O?O.N:null,safe:{...R.sea.safe},measured:+R.sea.health.ratio.toFixed(2),checks:R.sea.health.n,fftPasses:O?2*(R.sea.safe.radix2?Math.log2(O.N):Math.ceil(Math.log2(O.N)/2)):0}; } });
  }
}
SeaSim.ZERO=new Float32Array(4);
