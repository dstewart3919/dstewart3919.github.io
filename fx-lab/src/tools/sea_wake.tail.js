/* window size (cells), cell size (m), kernel half-width and steps per second by tier (the demo's low / medium / high / ultra) */
const SEAW_QUAL={'Extra Low':{N:160,dx:.85,P:5,hz:30},'Low':{N:160,dx:.85,P:5,hz:30},'Medium':{N:192,dx:.72,P:5,hz:30},'High':{N:256,dx:.6,P:6,hz:60},'Extra High':{N:320,dx:.55,P:6,hz:60},'Super':{N:320,dx:.55,P:6,hz:60}};
class SeaWake extends PESystem {
  static key='wake'; static needs=['boat','sea','tiers']; static uses=['waterPush','memory'];
  constructor(){ super('water.wake',{label:'Water: boat wake',file:'sea_wake.js',groups:['Ocean'],isOn:P=>!!(P.boat||P.camMode===GE_CAM[5])}); this.W=null; this.p=null; this.ran=0; }
  init(R){ this.R=R; Predator.uniforms(this.name,3,()=>this.shared()); Predator.step('water.wake','the wake behind the boat',function(dt,t,P){ BoatWake.step(dt,P); },97);
    Predator.freshIf('water.wake',()=>{ BoatWake.clear(); });   /* a repeatable shot starts from flat water */
    GE.wake=()=>BoatWake.report(); }
  /* Lattice kernel for G(k) = k^2/sqrt(k^2 + k0^2) * exp(-s k^2): deep-water dispersion (omega^2 = g|k|) for the short and middle wavelengths, rolling over to a finite
     speed for the longest ones so the kernel decays fast enough to truncate. The truncated remainder goes back in as a small blur, which keeps G(0) = 0 and G(k) >= 0. */
  kernel(P){ const k0=P>=6?.5:.6, sg=.15, n=64, G=new Float64Array(n*n), cs=[], kf=a=>(a<n/2?a:a-n)*2*Math.PI/n;
    for(let b=0;b<n;b++) for(let a=0;a<n;a++){ const kx=kf(a), ky=kf(b), k2=kx*kx+ky*ky; G[b*n+a]=k2/Math.sqrt(k2+k0*k0)*Math.exp(-sg*k2); }
    for(let i=0;i<=6;i++){ const c=new Float64Array(n); for(let a=0;a<n;a++) c[a]=Math.cos(kf(a)*i); cs.push(c); }
    const g=[]; for(let j=0;j<=6;j++) for(let i=0;i<=6;i++){ let v=0; for(let b=0;b<n;b++){ let r=0; for(let a=0;a<n;a++) r+=G[b*n+a]*cs[i][a]; v+=r*cs[j][b]; } g[j*7+i]=v/(n*n); }
    const K=new Float32Array(169); let sum=0; for(let j=-P;j<=P;j++) for(let i=-P;i<=P;i++){ const v=g[Math.abs(j)*7+Math.abs(i)]; K[(j+6)*13+i+6]=v; sum+=v; }
    let bs=0; const B=[]; for(let j=-3;j<=3;j++) for(let i=-3;i<=3;i++){ const w=Math.exp(-(i*i+j*j)/(2*1.44)); B.push([i,j,w]); bs+=w; }
    for(const [i,j,w] of B) K[(j+6)*13+i+6]-=sum*w/bs; return K; }
  alloc(N,dx,P){ this.free(); const half=this.R.sea.safe&&this.R.sea.safe.half, lv=Math.floor(Math.log2(N))+1;
    const tex=(fmt,levels,lin)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,levels,fmt,N,N); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lin?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,lin?gl.LINEAR:gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; };
    const fb=t=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); gl.viewport(0,0,N,N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); return f; };
    const st=[tex(half?gl.RGBA16F:gl.RGBA32F,1,false),tex(half?gl.RGBA16F:gl.RGBA32F,1,false)], der=tex(gl.RGBA16F,lv,true);
    if(!this.p) this.p={wake:program(SEAW_FS),der:program(SEAW_FSD)};
    this.W={N,dx,P,st,der,ker:this.kernel(P),cur:0,fbo:[fb(st[0]),fb(st[1])],derFbo:fb(der),ox:0,oz:0,acc:0,placed:false}; gl.bindFramebuffer(gl.FRAMEBUFFER,null); return this.W; }
  free(){ const W=this.W; if(!W) return; [...W.st,W.der].forEach(t=>gl.deleteTexture(t)); [...W.fbo,W.derFbo].forEach(f=>gl.deleteFramebuffer(f)); this.W=null; }
  clear(){ const W=this.W; if(!W) return; for(const f of [...W.fbo,W.derFbo]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,W.N,W.N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); } gl.bindFramebuffer(gl.FRAMEBUFFER,null); W.placed=false; W.acc=0; }
  /* iWave: dispersive surface waves in a window that follows the boat; the hull is a moving pressure patch. Up to 3 fixed steps a frame, then the slopes for the surface. */
  step(dt,P){ const Z=this.R.waterPush; if(Z&&P.waterPush!==false&&Z.ready()) return Z.step(dt,P,this);   /* v197: the same window for everything that touches the water (pe_water_push.js) */
    const B=this.R.boat; if(!(B.on&&B.ready)){ if(this.W){ if(!this.R.memory||this.R.memory.tight()) this.free(); else if(this.W.placed) this.clear(); } return; }
    const Q=SEAW_QUAL[this.R.tiers.now]||SEAW_QUAL.Medium; let W=this.W; if(!W||W.N!==Q.N||W.P!==Q.P||W.dx!==Q.dx) W=this.alloc(Q.N,Q.dx,Q.P);
    const f=seabQrot(B.q,[0,0,1]), fl=Math.hypot(f[0],f[2])||1, fx=f[0]/fl, fz=f[2]/fl, l=seabQrot(B.q,[1,0,0]), ll=Math.hypot(l[0],l[2])||1;
    const L=W.N*W.dx, ox=Math.round((B.pos[0]-fx*L*.2)/W.dx-W.N/2), oz=Math.round((B.pos[2]-fz*L*.2)/W.dx-W.N/2); if(!W.placed){ W.ox=ox; W.oz=oz; W.placed=true; }
    const stp=1/Q.hz; W.acc=Math.min(W.acc+dt,3*stp); let n=0; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); const pw=this.p.wake, u=pw.u, loc=k=>u[k]||u[k+'[0]'];
    while(W.acc>=stp-1e-6&&n<3){ const sh=n===0?[ox-W.ox,oz-W.oz]:[0,0]; if(n===0){ W.ox=ox; W.oz=oz; } const nx=1-W.cur; gl.bindFramebuffer(gl.FRAMEBUFFER,W.fbo[nx]); gl.viewport(0,0,W.N,W.N);
      use(pw,{uW:{tex:W.st[W.cur]},uN:{i:W.N},uP:{i:W.P},uOrigin:[W.ox*W.dx,W.oz*W.dx],uDx:W.dx,uDt:stp,uAlpha:.07,uBP:[B.M[12],B.M[13],B.M[14]],uBF:[fx,fz],uBR:[l[0]/ll,l[2]/ll],uDraft:B.pdraft*(1+1.5*clamp(B.speed/7,0,1)),
        /* foam only where the boat works the water: jet wash scales with thrust and speed, so an idling or drifting hull leaves the sea clean, and only a real bow slam throws white water */
        uFoamSrc:[B.sternWet*(1.1*Math.abs(B.throttle)*(1+.4*B.boost)+clamp((B.speed-1)/8,0,1.3))*1.6,clamp((B.speed-2.5)/8,0,1.4)*2.4*Math.min(1,B.wet*20),clamp(B.slam-.6,0,4)*.9,clamp(B.speed/9,0,1.2)],uFoamDecay:Math.LN2/5,uFoamQ:.9,uVisc:.6*stp});
      gl.uniform1fv(loc('uK'),W.ker); gl.uniform1fv(loc('uBeamA'),B.beam); gl.uniform2i(loc('uShift'),clamp(sh[0],-W.N,W.N),clamp(sh[1],-W.N,W.N));
      gl.drawArrays(gl.TRIANGLES,0,3); W.cur=nx; W.acc-=stp; n++; this.ran++; }
    if(n){ gl.bindFramebuffer(gl.FRAMEBUFFER,W.derFbo); gl.viewport(0,0,W.N,W.N); use(this.p.der,{uW:{tex:W.st[W.cur]},uN:{i:W.N},uDx:W.dx}); gl.drawArrays(gl.TRIANGLES,0,3);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,W.der); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D,null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  /* what the ocean surface reads: (height, slope x, slope z, foam) and the window (x0, z0, size, on) */
  /* the shared uniforms: the engine sea's water pass reads the wake from U */
  shared(){ const k=this.uniforms(); return {uWkT:{tex:k?k.tex:FXR.refl.dummy2D().tex},uWkR:k?k.rect:[0,0,1,0]}; }
  uniforms(){ const W=this.W; return W&&W.placed?{tex:W.der,rect:[W.ox*W.dx,W.oz*W.dx,W.N*W.dx,1]}:null; }
  report(){ const W=this.W; return W?{on:true,cells:W.N,cell:W.dx,window:+(W.N*W.dx).toFixed(1),steps:this.ran,at:[W.ox*W.dx,W.oz*W.dx]}:{on:false,steps:this.ran}; }
}
