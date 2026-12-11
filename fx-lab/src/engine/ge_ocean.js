/* =====================================================================
   Game Engine · FFT ocean: the sea model 'FFT ocean (sea state)', ported from sea-state-ocean (dstewart3919/sea-state-ocean, after NVIDIA WaveWorks).
   Three FFT cascades (500 m, 68 m, 9.4 m) of a dual JONSWAP spectrum (wind sea + swell) with Donelan-Banner spreading; the wind speed sets the Beaufort force
   (U10 = 0.836·B^1.5). A Stockham radix-2 inverse FFT runs in fragment shaders with 8 real fields packed into 4 complex ones; the two large cascades are rescaled so the
   realised wave height matches the spectrum. Jacobian foam grows where crests fold and decays; a caustics map comes from the surface curvature.
   Results (bound by oceanU): uFD = displacement xyz + foam (3 layers, mipmapped), uFG = slopes hx, hz and the derivatives Dxx, Dzz, uFC = caustics, uFL = tile sizes, N.
   Shaders that include GE_WAVES read them when the variant GE_FFTSEA is on (ge_core.js). With the analytic sea nothing here is allocated or run.
   ===================================================================== */
const GO_G=9.81, GO_LC=[500,68,9.4], GO_KMIN=[2*Math.PI/500,2*Math.PI*6/68,2*Math.PI*6/9.4,0], GO_KMAX=[2*Math.PI*6/68,2*Math.PI*6/9.4,1e9,0], GO_REPEAT=400;
function goJonswap(w,wp,alpha){ if(w<=0) return 0; const s=w<=wp?.07:.09, r=Math.exp(-((w-wp)**2)/(2*s*s*wp*wp)); return alpha*GO_G*GO_G/w**5*Math.exp(-1.25*(wp/w)**4)*Math.pow(3.3,r); }
function goInteg(f,a,b,n){ const h=(b-a)/n; let s=0; for(let i=0;i<n;i++) s+=f(a+(i+.5)*h); return s*h; }
const GO_SWS=14, GO_SWN=1/goInteg(t=>Math.pow(Math.max(Math.cos(t*.5),0),2*GO_SWS),-Math.PI,Math.PI,2000), GO_SWWP=2*Math.PI/11.5, GO_SWU=goInteg(w=>goJonswap(w,GO_SWWP,1),.05,6,1500);
const goWrap=a=>{ a=(a+Math.PI)%(2*Math.PI); if(a<0) a+=2*Math.PI; return a-Math.PI; };
function goSpread(th,w,wp){ const r=w/wp; let b; if(r<.95) b=2.61*r**1.3; else if(r<1.6) b=2.28*r**-.65; else b=10**(-.4+.8393*Math.exp(-.567*Math.log(r*r))); const ch=Math.cosh(b*th); return b/(2*Math.tanh(b*Math.PI))/(ch*ch); }
function goPsi(kx,kz,wp,alpha,swA,wa){ const kl=Math.hypot(kx,kz), w=Math.sqrt(GO_G*kl), ang=Math.atan2(kz,kx);
  let S=goJonswap(w,wp,alpha)*goSpread(goWrap(ang-wa),w,wp); S+=goJonswap(w,GO_SWWP,swA)*GO_SWN*Math.pow(Math.max(Math.cos(goWrap(ang-wa-.6)*.5),0),2*GO_SWS); return S*(GO_G/(2*w))/kl*Math.exp(-kl*kl*1e-4); }
const GO_KF=[9,6,4,2.6,2.1,1.8,1.6,1.45,1.3,1.15,1,.85,.7];   /* whitecap amount per Beaufort force */
const GO_HEAD=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; const float PI=3.14159265359;
  vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }`;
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
  /* Stockham radix-2 inverse FFT pass (rows, then columns); the cascades are stacked vertically */
  fft:`uniform sampler2D uA,uB; uniform int uN,uSub,uHoriz; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, hs=uSub/2, idx=p.x, base=0; if(uHoriz==0){ base=(p.y/N)*N; idx=p.y-base; }
      int ev=(idx/uSub)*hs+(idx%hs); ivec2 pe=uHoriz==1?ivec2(ev,p.y):ivec2(p.x,base+ev), po=uHoriz==1?ivec2(ev+N/2,p.y):ivec2(p.x,base+ev+N/2);
      float ang=2.*PI*float(idx%uSub)/float(uSub); vec2 tw=vec2(cos(ang),sin(ang)); vec4 ea=texelFetch(uA,pe,0), oa=texelFetch(uA,po,0), eb=texelFetch(uB,pe,0), ob=texelFetch(uB,po,0);
      oA=vec4(ea.xy+cm(tw,oa.xy),ea.zw+cm(tw,oa.zw)); oB=vec4(eb.xy+cm(tw,ob.xy),eb.zw+cm(tw,ob.zw)); }`,
  /* displacement, slopes and Jacobian foam, which builds where crests fold (J below the threshold) and decays */
  asm:`uniform sampler2D uA,uB; uniform highp sampler2DArray uPrev; uniform int uN,uC; uniform float uLambda,uDt; uniform vec4 uFoam; layout(location=0) out vec4 oD; layout(location=1) out vec4 oG;
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy), p=ivec2(q.x,q.y+uC*uN); vec4 A=texelFetch(uA,p,0), B=texelFetch(uB,p,0); float lam=uLambda, jxx=1.+lam*B.y, jzz=1.+lam*B.z, jxz=lam*B.w, J=jxx*jzz-jxz*jxz;
      float f=texelFetch(uPrev,ivec3(q,uC),0).w*exp(-uFoam.z*uDt)+max(uFoam.x-J,0.)*uFoam.y*uDt; oD=vec4(lam*A.y,A.x,lam*A.z,clamp(f,0.,1.8)); oG=vec4(A.w,B.x,lam*B.y,lam*B.z); }`,
  /* caustics: how the surface curvature focuses light (from the two small cascades) */
  caus:`uniform highp sampler2DArray uDeriv; uniform int uN; uniform vec4 uL; uniform vec2 uK; out vec4 o;
    float lap(int c,ivec2 q,float tx){ int N=uN; float r=texelFetch(uDeriv,ivec3((q.x+1)%N,q.y,c),0).x, l=texelFetch(uDeriv,ivec3((q.x+N-1)%N,q.y,c),0).x, u=texelFetch(uDeriv,ivec3(q.x,(q.y+1)%N,c),0).y, d=texelFetch(uDeriv,ivec3(q.x,(q.y+N-1)%N,c),0).y; return (r-l+u-d)/(2.*tx); }
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float n=float(uN), J2=1.+uK.x*lap(2,q,uL.z/n), J1=1.+uK.y*lap(1,q,uL.y/n); o=vec4(min(1./max(abs(J2),.1),6.),min(1./max(abs(J1),.1),6.),0.,1.); }`
};
Object.assign(GameEngine,{
  /* Beaufort force from the wind speed (m/s): U10 = 0.836·B^1.5 */
  oceanB(P){ return clamp(Math.pow(Math.max(P.windSpeed??8,0)/.836,2/3),0,12); },
  /* the realised wave height of the two large cascades, rescaled to the spectrum (the noise is fixed, so this is cached per force and wind) */
  oceanAmp(O,B,wp,alpha,swA,wa){ const key=B+':'+O.N+':'+wa.toFixed(3); if(O.ampC.has(key)) return O.ampC.get(key); const N=O.N, nz=O.nz, out=[1,1,1,1];
    for(let c=0;c<2;c++){ const dk=2*Math.PI/GO_LC[c], nmax=Math.min(N/2-1,Math.ceil(GO_KMAX[c]/dk)); let real=0;
      for(let iz=-nmax;iz<=nmax;iz++) for(let ix=-nmax;ix<=nmax;ix++){ const kx=ix*dk, kz=iz*dk, kl=Math.hypot(kx,kz); if(kl<GO_KMIN[c]||kl>=GO_KMAX[c]) continue;
        const i=((c*N+(iz+N)%N)*N+(ix+N)%N)*4; real+=(nz[i]*nz[i]+nz[i+1]*nz[i+1])*goPsi(kx,kz,wp,alpha,swA,wa)*dk*dk*.25; }
      real*=2; const target=goInteg(w=>goJonswap(w,wp,alpha)+goJonswap(w,GO_SWWP,swA),Math.sqrt(GO_G*GO_KMIN[c]),Math.sqrt(GO_G*GO_KMAX[c]),800); out[c]=real>0?clamp(Math.sqrt(target/real),.6,2.2):1; }
    O.ampC.set(key,out); return out; },
  /* the sea state for force B: spectrum peak and level, swell, significant wave height, slope variance per cascade (for the glitter's roughness), foam thresholds */
  oceanSea(O,B,wa){ const F=300e3, pr=b=>{ const U=Math.max(.5,.836*Math.pow(b,1.5)); return {U,wp:Math.max(22*Math.pow(GO_G*GO_G/(U*F),1/3),.855*GO_G/U),alpha:.076*Math.pow(U*U/(F*GO_G),.22),swA:((.55+.04*b)/4)**2/GO_SWU}; };
    const q=pr(B), S=w=>goJonswap(w,q.wp,q.alpha)+goJonswap(w,GO_SWWP,q.swA), m0=goInteg(w=>goJonswap(w,q.wp,q.alpha),.05,40,2500), Hs=4*Math.sqrt(m0+((.55+.04*B)/4)**2);
    const nyq=Math.PI*O.N/GO_LC[2], band=[[GO_KMIN[0],GO_KMAX[0]],[GO_KMIN[1],GO_KMAX[1]],[GO_KMIN[2],nyq]];
    const sv=band.map(([a,b])=>goInteg(w=>(w**4/(GO_G*GO_G))*S(w),Math.sqrt(GO_G*a),Math.sqrt(GO_G*b),600)), lap=band.map(([a,b])=>Math.sqrt(goInteg(w=>(w**8/GO_G**4)*S(w),Math.sqrt(GO_G*a),Math.sqrt(GO_G*b),600)));
    const b0=Math.floor(B), b1=Math.min(12,b0+1), f=B-b0, pa=b=>{ const r=pr(b); return this.oceanAmp(O,b,r.wp,r.alpha,r.swA,wa); }, A0=pa(b0), A1=pa(b1), amp=A0.map((v,i)=>v+(A1[i]-v)*f);
    const lambda=1.15-.03*Math.max(B-5,0), bi=Math.min(11,b0), kf=GO_KF[bi]+(GO_KF[bi+1]-GO_KF[bi])*(B-bi), sj=sv.map((v,c)=>lambda*Math.sqrt(v)*(c<2?amp[c]:1));
    return {B,...q,Hs,sv,lap,amp,lambda,foamC:sj.map(sg=>[1-kf*sg,4.5/Math.max(sg,.02),Math.LN2/(1.1+2.2*B/12),0]),causK:[Math.min(.45/Math.max(lap[2],1e-3),1.5),Math.min(.45/Math.max(lap[1],1e-3),6)]}; },
  oceanInit(N){ const O=this.oc; if(O&&O.N===N) return O; if(O) this.oceanFree();
    const C=3, lv=Math.log2(N)+1, SIMF=EXT_CBF?gl.RGBA32F:gl.RGBA16F, SIMT=EXT_CBF?gl.FLOAT:gl.HALF_FLOAT;
    const tex2=(w,h,fmt,type,data,o={})=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); const lvl=o.levels||1; gl.texStorage2D(gl.TEXTURE_2D,lvl,fmt,w,h); if(data) gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,type,data);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lvl>1?gl.LINEAR_MIPMAP_LINEAR:o.lin?gl.LINEAR:gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,o.lin||lvl>1?gl.LINEAR:gl.NEAREST);
      const wr=o.rep?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr); return t; };
    const arr=()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,gl.RGBA16F,N,N,C);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
      const an=gl.getExtension('EXT_texture_filter_anisotropic'); if(an) gl.texParameterf(gl.TEXTURE_2D_ARRAY,an.TEXTURE_MAX_ANISOTROPY_EXT,4); return t; };
    const fb=(atts)=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); atts.forEach((a,i)=>{ if(a.layer!=null) gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,a.tex,0,a.layer); else gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,a.tex||a,0); });
      gl.drawBuffers(atts.map((a,i)=>gl.COLOR_ATTACHMENT0+i)); return f; };
    /* the fixed Gaussian noise the spectrum is drawn with (a seeded generator, so the sea is the same every time) */
    let a=90210; const rnd=()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
    const nz=new Float32Array(N*N*C*4); for(let i=0;i<nz.length;i+=2){ let u=0; while(u===0) u=rnd(); const v=rnd(), m=Math.sqrt(-2*Math.log(u)); nz[i]=m*Math.cos(2*Math.PI*v); nz[i+1]=m*Math.sin(2*Math.PI*v); }
    const noise=tex2(N,N*C,gl.RGBA32F,gl.FLOAT,nz), h0=tex2(N,N*C,SIMF,SIMT,null), fa=[tex2(N,N*C,SIMF,SIMT,null),tex2(N,N*C,SIMF,SIMT,null)], fbb=[tex2(N,N*C,SIMF,SIMT,null),tex2(N,N*C,SIMF,SIMT,null)];
    const disp=[arr(),arr()], deriv=arr(), caus=tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null,{levels:lv,rep:1,lin:1});
    const P=s=>program(GO_HEAD+s);
    const n={N,lv,nz,noise,h0,fa,fb:fbb,disp,deriv,caus,cur:0,ampC:new Map(),h0F:fb([h0]),fftF:[fb([fa[0],fbb[0]]),fb([fa[1],fbb[1]])],asmF:[0,1].map(p=>[0,1,2].map(c=>fb([{tex:disp[p],layer:c},{tex:deriv,layer:c}]))),causF:fb([caus]),
      p:{spec:P(GO_FS.spec),evolve:P(GO_FS.evolve),fft:P(GO_FS.fft),asm:P(GO_FS.asm),caus:P(GO_FS.caus)},spD:true,t:0};
    for(const p of [0,1]) for(const f of n.asmF[p]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,N,N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); return this.oc=n; },
  oceanFree(){ const O=this.oc; if(!O) return; [O.noise,O.h0,...O.fa,...O.fb,...O.disp,O.deriv,O.caus].forEach(t=>gl.deleteTexture(t)); [O.h0F,...O.fftF,O.causF,...O.asmF.flat()].forEach(f=>gl.deleteFramebuffer(f)); this.oc=null; },
  /* one step of the sea: spectrum when the sea state changes, then evolve, 2·log2(N) FFT passes, assemble the three cascades, mipmaps, caustics */
  oceanStep(P,dt){ const on=P.seaModel===GE_SEAS[1]; if(!on){ if(this.oc&&!this.oc.keep) this.oceanFree(); return; }
    const N=P.fftRes==='256 (desktop)'?256:128, O=this.oceanInit(N), B=this.oceanB(P), wa=(P.wind||0)*Math.PI/180, sig=B.toFixed(2)+':'+wa.toFixed(3)+':'+N;
    if(O.sig!==sig){ O.sig=sig; O.SP=this.oceanSea(O,B,wa); O.spD=true; } const SP=O.SP; O.t=(O.t+dt*(P.seaSpeed??1))%GO_REPEAT;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); const draw=(f,w,h)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,w,h); gl.drawArrays(gl.TRIANGLES,0,3); };
    if(O.spD){ use(O.p.spec,{uNoise:{tex:O.noise},uN:{i:N},uL:[...GO_LC,N],uKmin:GO_KMIN,uKmax:GO_KMAX,uWind:[SP.wp,SP.alpha,wa,0],uSwell:[GO_SWWP,SP.swA,wa+.6,GO_SWS],uSwellNorm:GO_SWN,uAmp:SP.amp}); draw(O.h0F,N,N*3); O.spD=false; }
    use(O.p.evolve,{uH0:{tex:O.h0},uN:{i:N},uL:[...GO_LC,N],uT:O.t,uW0:2*Math.PI/GO_REPEAT}); draw(O.fftF[0],N,N*3);
    let src=0; const lg=Math.log2(N); for(let d=0;d<2;d++) for(let s=0;s<lg;s++){ const dst=1-src; use(O.p.fft,{uA:{tex:O.fa[src]},uB:{tex:O.fb[src]},uN:{i:N},uSub:{i:2<<s},uHoriz:{i:d===0?1:0}}); draw(O.fftF[dst],N,N*3); src=dst; }
    const prev=O.cur, nxt=1-prev; gl.useProgram(O.p.asm.p);
    for(let c=0;c<3;c++){ use(O.p.asm,{uA:{tex:O.fa[src]},uB:{tex:O.fb[src]},uN:{i:N},uC:{i:c},uLambda:SP.lambda,uDt:Math.min(dt,.1),uFoam:SP.foamC[c]}); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[prev]); gl.uniform1i(O.p.asm.u.uPrev,2); draw(O.asmF[nxt][c],N,N); }
    O.cur=nxt; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[nxt]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.deriv); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    use(O.p.caus,{uN:{i:N},uL:[...GO_LC,N],uK:SP.causK}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.deriv); gl.uniform1i(O.p.caus.u.uDeriv,0); draw(O.causF,N,N);
    gl.bindTexture(gl.TEXTURE_2D,O.caus); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); gl.bindFramebuffer(gl.FRAMEBUFFER,null); },
  /* what the sea shaders read: the FFT fields (FFT ocean) and, for the glitter's roughness, the slope variance per cascade */
  oceanU(P){ const O=this.oc; if(!O||P.seaModel!==GE_SEAS[1]) return {};
    const SP=O.SP; return {uFD:{tex:O.disp[O.cur],arr:1},uFG:{tex:O.deriv,arr:1},uFC:{tex:O.caus},uFL:[...GO_LC,O.N],uFSV:[SP.sv[0]*SP.amp[0]**2,SP.sv[1]*SP.amp[1]**2,SP.sv[2],SP.Hs]}; }
});
