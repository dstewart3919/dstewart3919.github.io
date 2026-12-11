/* =====================================================================
   v31 — open-source VFX batch, ported onto FX Lab's own WebGL2 helpers (frag/pass/fbo):
   • FFT Ocean            — jbouny/fft-ocean (MIT © 2014 Jérémy Bouny; after David Li & Aleksandr Albert)
   • Motion Blur Recon    — McGuire, Hennessy, Bukowski & Osman 2012 reconstruction filter (as in NVIDIA's
                            GameWorks MotionBlurAdvanced sample); our own implementation of the published algorithm
   • Camera FX (pmndrs)   — shader code from pmndrs/postprocessing (Zlib © 2015 Raoul van Rüschen), altered
   • Ink Fluid            — PavelDoGreat/WebGL-Fluid-Simulation (MIT © 2017 Pavel Dobryakov)
   ===================================================================== */
const OSS_FLOAT_LIN=!!gl.getExtension('OES_texture_float_linear');
function ossWrap(f,repeat=true){ for(const t of (f.read?[f.read,f.write]:[f])){ gl.bindTexture(gl.TEXTURE_2D,t.tex);
  const w=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w); } return f; }
function ossDataTex(w,h,data,filter=gl.NEAREST){ const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,data);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
  return {tex,w,h,dispose(){ gl.deleteTexture(tex); }}; }
function ossRand(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6d2b79f5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }

/* ---------------------------------------------------------------------------------------------
   FFT Ocean — the jbouny/fft-ocean simulation, verbatim in maths:
   initial spectrum (its JONSWAP-flavoured "unified" spectrum) → phase advance → spectrum with
   choppy displacement → 2·log2(N) Stockham FFT subtransforms (horizontal then vertical) →
   displacement map → normal map. Rendering is a projected grid with the original's ocean_main
   shading, reflecting an analytic sky instead of its mirror camera.
   (Fix vs upstream: its phase/spectrum shaders compute omega with k*k/KM*KM, i.e. k², where the
   initial spectrum uses (k/KM)²; we use (k/KM)² throughout.)
   --------------------------------------------------------------------------------------------- */
const FftOcean={
  id:'fft_ocean', name:'FFT Ocean', tag:'Tessendorf FFT · jbouny/fft-ocean (MIT)',
  blurb:'Deep-water ocean from a wind-driven wave spectrum, animated in the frequency domain and turned into height + choppy sideways displacement by a GPU Stockham FFT every frame (David Li → Aleksandr Albert → jbouny/fft-ocean). A projected grid follows the camera. Drag to look around.',
  schema:{
    Spectrum:{ res:{v:'256',options:['64','128','256','512'],rebuild:1,label:'FFT size'}, size:{v:200,min:50,max:1000,step:10,rebuild:1,label:'Patch size (m)'},
      windSpeed:{v:14,min:2,max:40,step:.5,rebuild:1,label:'Wind speed (m/s)'}, windDir:{v:45,min:-180,max:180,step:1,rebuild:1,label:'Wind direction°'},
      seed:{v:1,min:1,max:99,step:1,rebuild:1,label:'Seed'}, choppy:[2.4,0,8,.05,'Choppiness'], timeScale:[1,0,3,.05,'Time scale'], height:[1,0,4,.05,'Wave scale'] },
    Water:{ oceanColor:'#3d4e5c', deep:'#02141c', exposure:[1,0,3,.02,'Exposure'], specular:[20,0,60,.5,'Sun glint'], foam:[.35,0,2,.02,'Foam'], detailFade:[3000,200,8000,50,'Detail distance'] },
    Sky:{ sunElev:[14,-5,80,.5,'Sun elevation°'], sunAz:[25,-180,180,1,'Sun azimuth°'], sunI:[4,0,20,.1,'Sun intensity'], sunCol:'#ffe1b8', skyTop:'#24548c', skyHorizon:'#8eabc8' },
    Camera:{ camHeight:[16,2,200,.5,'Height'], pitch:[-8,-60,10,.5,'Pitch°'], yaw:[0,-180,180,1,'Yaw°'], drift:[0,0,20,.1,'Fly speed'], gridRes:{v:'Medium',options:['Low','Medium','High'],label:'Grid density'}, wire:{v:false,label:'Wireframe tint'} }
  },
  postDefaults:{rays:0, bloom:.45, bloomThresh:1.6},
  presets:{
    'fft-ocean demo':{choppy:3.6},
    'Calm sea':{windSpeed:6,choppy:1.2,height:.8,sunElev:35},
    'Gale':{windSpeed:30,choppy:5,height:1.6,foam:1.2,skyTop:'#3a4550',skyHorizon:'#7c868e',sunI:1.5,oceanColor:'#4a5a60',post:{rays:0}},
    'Sunset':{sunElev:3,sunAz:-10,sunCol:'#ffa060',skyTop:'#2c3466',skyHorizon:'#f0a070',oceanColor:'#5a5060',windSpeed:10},
    'Low & close':{camHeight:4,pitch:-4,windSpeed:18,choppy:4},
    'High orbit':{camHeight:160,pitch:-40,size:500,height:2},
    'Fast FFT (phone)':{res:'128',gridRes:'Low'}
  },
  init(){
    const SIM=`const float PI=3.14159265359; const float G=9.81; const float KM=370.0; const float CM=0.23;
      uniform float uN,uSize;
      vec2 waveVec(){ vec2 c=gl_FragCoord.xy-.5; float n=c.x<uN*.5?c.x:c.x-uN, m=c.y<uN*.5?c.y:c.y-uN; return 2.*PI*vec2(n,m)/uSize; }
      float omegaK(float k){ return sqrt(G*k*(1.+(k/KM)*(k/KM))); }
      vec2 cmul(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.y*b.x+a.x*b.y); }
      vec2 mulI(vec2 z){ return vec2(-z.y,z.x); }
      float sq(float x){ return x*x; }`;
    const p=this.p={};
    p.init=frag(SIM+`uniform vec2 uWind;
      float th(float x){ return (1.-exp(-2.*x))/(1.+exp(-2.*x)); }
      void main(){ vec2 K=waveVec(); float k=length(K), lw=length(uWind), Om=.84, kp=G*sq(Om/lw);
        float c=omegaK(k)/k, cp=omegaK(kp)/kp, Lpm=exp(-1.25*sq(kp/k)), gam=1.7, sig=.08*(1.+4.*pow(Om,-3.));
        float Gm=exp(-sq(sqrt(k/kp)-1.)/2.*sq(sig)), Jp=pow(gam,Gm), Fp=Lpm*Jp*exp(-Om/sqrt(10.)*(sqrt(k/kp)-1.));
        float ap=.006*sqrt(Om), Bl=.5*ap*cp/c*Fp, z0=.000037*sq(lw)/G*pow(lw/cp,.9), uS=.41*lw/log(10./z0);
        float am=.01*((uS<CM)?(1.+log(uS/CM)):(1.+3.*log(uS/CM))), Fm=exp(-.25*sq(k/KM-1.)), Bh=.5*am*CM/c*Fm*Lpm;
        float a0=log(2.)/4., amm=.13*uS/CM, Dl=th(a0+4.*pow(c/cp,2.5)+amm*pow(CM/c,2.5));
        float cosPhi=dot(normalize(uWind),normalize(K));
        float S=(1./(2.*PI))*pow(k,-4.)*(Bl+Bh)*(1.+Dl*(2.*cosPhi*cosPhi-1.));
        float dk=2.*PI/uSize, h=sqrt(S/2.)*dk; if(K.x==0.&&K.y==0.) h=0.;
        o=vec4(h,0,0,0); }`);
    p.phase=frag(SIM+`uniform sampler2D uPh; uniform float uDt;
      void main(){ float ph=texelFetch(uPh,ivec2(gl_FragCoord.xy),0).r; ph=mod(ph+omegaK(length(waveVec()))*uDt,2.*PI); o=vec4(ph,0,0,0); }`);
    p.spec=frag(SIM+`uniform sampler2D uPh,uH0; uniform float uChop;
      void main(){ vec2 K=waveVec(); ivec2 ic=ivec2(gl_FragCoord.xy), N=ivec2(uN);
        float ph=texelFetch(uPh,ic,0).r; vec2 pv=vec2(cos(ph),sin(ph));
        vec2 h0=texelFetch(uH0,ic,0).rg, h0s=texelFetch(uH0,(N-ic)%N,0).rg; h0s.y*=-1.;
        vec2 h=cmul(h0,pv)+cmul(h0s,vec2(pv.x,-pv.y)); float kl=max(length(K),1e-6);
        vec2 hX=-mulI(h*(K.x/kl))*uChop, hZ=-mulI(h*(K.y/kl))*uChop;
        if(K.x==0.&&K.y==0.){ h=vec2(0); hX=vec2(0); hZ=vec2(0); }
        o=vec4(hX+mulI(h),hZ); }`);
    const fft=hz=>frag(`const float PI=3.14159265359; uniform sampler2D uIn; uniform float uN,uSub;
      vec2 cmul(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.y*b.x+a.x*b.y); }
      void main(){ float idx=(${hz?'gl_FragCoord.x':'gl_FragCoord.y'})-.5;
        float ev=floor(idx/uSub)*(uSub*.5)+mod(idx,uSub*.5);
        ${hz?`vec4 e=texelFetch(uIn,ivec2(int(ev),int(gl_FragCoord.y)),0), d=texelFetch(uIn,ivec2(int(ev+uN*.5),int(gl_FragCoord.y)),0);`
            :`vec4 e=texelFetch(uIn,ivec2(int(gl_FragCoord.x),int(ev)),0), d=texelFetch(uIn,ivec2(int(gl_FragCoord.x),int(ev+uN*.5)),0);`}
        float ta=-2.*PI*(idx/uSub); vec2 tw=vec2(cos(ta),sin(ta));
        o=vec4(e.xy+cmul(tw,d.xy),e.zw+cmul(tw,d.zw)); }`);
    p.fftH=fft(true); p.fftV=fft(false);
    p.norm=frag(`uniform sampler2D uD; uniform float uN,uSize;
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy), N=ivec2(uN); float ts=uSize/uN;
        vec3 ce=texelFetch(uD,c,0).rgb;
        vec3 R=vec3(ts,0,0)+texelFetch(uD,(c+ivec2(1,0))%N,0).rgb-ce, L=vec3(-ts,0,0)+texelFetch(uD,(c+N-ivec2(1,0))%N,0).rgb-ce;
        vec3 T=vec3(0,0,-ts)+texelFetch(uD,(c+N-ivec2(0,1))%N,0).rgb-ce, B=vec3(0,0,ts)+texelFetch(uD,(c+ivec2(0,1))%N,0).rgb-ce;
        vec3 n=normalize(cross(R,T)+cross(T,L)+cross(L,B)+cross(B,R));
        // jacobian of the horizontal displacement → where crests fold (foam)
        vec3 dx=texelFetch(uD,(c+ivec2(1,0))%N,0).rgb-texelFetch(uD,(c+N-ivec2(1,0))%N,0).rgb, dz=texelFetch(uD,(c+ivec2(0,1))%N,0).rgb-texelFetch(uD,(c+N-ivec2(0,1))%N,0).rgb;
        float J=(1.+dx.x/(2.*ts))*(1.+dz.z/(2.*ts))-(dx.z/(2.*ts))*(dz.x/(2.*ts));
        o=vec4(n,J); }`);
    const SKY=`uniform vec3 uSun,uSunCol,uSkyTop,uSkyHor; uniform float uSunI;
      vec3 sky(vec3 rd){ float y=max(rd.y,0.),s=max(dot(rd,uSun),0.); vec3 c=mix(uSkyHor,uSkyTop,pow(y,.45));
        c+=uSunCol*(pow(s,6.)*.25+pow(s,64.)*.6)*uSunI*.1+uSunCol*smoothstep(.9992,.9996,s)*uSunI*3.; return c; }`;
    p.sky=frag(SKY+`uniform float uAspect,uZoom; uniform vec3 uF,uR,uU,uSea;
      void main(){ vec2 uv=(vUv-.5)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+uv.x*uR+uv.y*uU);
        o=vec4(rd.y>0.?sky(rd):sky(normalize(vec3(rd.x,0.,rd.z))),1.); }`);
    const VSO=`#version 300 es
      precision highp float; precision highp sampler2D;
      uniform sampler2D uDisp; uniform float uSize,uHeight,uAspect,uZoom,uGW,uGH,uFar; uniform vec3 uRo,uF,uR,uU;
      out vec2 vUv; out vec3 vW; out vec2 vXZ;
      void main(){ int q=gl_VertexID/6, k=gl_VertexID%6; int W=int(uGW);
        int ci=q%(W-1), cj=q/(W-1); ivec2 off=k==0?ivec2(0,0):k==1?ivec2(1,0):k==2?ivec2(0,1):k==3?ivec2(1,0):k==4?ivec2(1,1):ivec2(0,1);
        float gx=float(ci+off.x)/(uGW-1.), gy=float(cj+off.y)/(uGH-1.);
        // grid rows run from the horizon (far, drawn first) down to below the screen (near, drawn last)
        vec2 s=vec2(mix(-1.25,1.25,gx), mix(1.05,-1.25,gy));
        vec3 rd=normalize(uF*uZoom+s.x*uAspect*uR+s.y*uU); rd.y=min(rd.y,-.0025);
        float t=min(-uRo.y/rd.y,uFar); vec3 p=uRo+rd*t; p.y=0.;
        vec3 d=texture(uDisp,p.xz/uSize).rgb*uHeight; float fade=1.-smoothstep(uFar*.35,uFar,t);
        vec3 w=p+d*fade; vXZ=p.xz; vW=w; vUv=vec2(gx,gy);
        vec3 v=w-uRo; float z=dot(v,uF); gl_Position=vec4(dot(v,uR)*uZoom/uAspect, dot(v,uU)*uZoom, 0., max(z,1e-4)); }`;
    p.sea=program(LIB+SKY+`in vec3 vW; in vec2 vXZ; uniform sampler2D uNorm; uniform float uSize,uExp,uSpec,uFoam,uDetail,uWire,uHeight;
      uniform vec3 uRo,uOcean,uDeep;
      void main(){ vec4 nm=texture(uNorm,vXZ/uSize); vec3 n=normalize(nm.xyz*vec3(1.,1./max(uHeight,.05),1.)); vec3 vv=uRo-vW; float dist=length(vv); vec3 view=vv/dist;
        // ocean_main (jbouny): sun specular, distance-smoothed normal, Fresnel, sky reflection, water colour
        vec3 refl=normalize(reflect(-uSun,n)); float spec=pow(max(0.,dot(view,refl)),500.)*uSpec;
        float dr=min(1.,log(1./dist*uDetail+1.)); dr*=dr; dr=dr*.7+.3;
        vec3 ns=normalize((dr*n+vec3(0,1.-dr,0))*.5);
        float fres=pow(1.-max(dot(ns,view),0.),2.);
        vec3 rc=sky(normalize(reflect(-view,ns)*vec3(1,1,1)+vec3(0,.02,0)));
        vec3 wc=(1.-fres)*uOcean;
        vec3 col=((fres+.2)*.75+spec*uSunCol*.05)*rc+wc*.5*(.25+.75*max(uSun.y,0.)) + uDeep*(1.-fres);
        float J=nm.w, foam=clamp((1.-J)*1.6,0.,1.)*uFoam*dr; col=mix(col,vec3(.92,.95,.97)*(.4+.6*max(uSun.y,0.))*(uSunCol*.3+.7),clamp(foam,0.,1.));
        col=mix(col,sky(normalize(vec3(-view.x,0.,-view.z))),smoothstep(uDetail*.25,uDetail*2.,dist));
        if(uWire>.5){ vec2 g=abs(fract(vXZ/uSize*16.)-.5); col+=vec3(.2,.6,1.)*smoothstep(.47,.5,max(g.x,g.y))*.6; }
        o=vec4(col*uExp,1.); }`,VSO);
    this.t=0;
  },
  build(P){
    this.dispose(); const N=this.N=parseInt(P.res)||256, F=FULL;
    const mk=(filt)=>ossWrap(fbo(N,N,{fmt:F,filter:filt}));
    this.h0=mk(gl.NEAREST); this.phA=mk(gl.NEAREST); this.phB=mk(gl.NEAREST); this.spec=mk(gl.NEAREST); this.ping=mk(gl.NEAREST); this.pong=mk(gl.NEAREST);
    const lin=OSS_FLOAT_LIN?gl.LINEAR:gl.NEAREST; this.disp=mk(lin); this.norm=ossWrap(fbo(N,N,{fmt:HALF,filter:gl.LINEAR}));
    const r=ossRand(P.seed*7919), ph=new Float32Array(N*N*4); for(let i=0;i<N*N;i++) ph[i*4]=r()*2*Math.PI; this.seedTex=ossDataTex(N,N,ph);
    const w=P.windDir*Math.PI/180; gl.disable(gl.BLEND);
    pass(this.p.init,{uN:N,uSize:P.size,uWind:[Math.cos(w)*P.windSpeed,Math.sin(w)*P.windSpeed]},this.h0);
    this.phSrc=this.seedTex; this.phFlip=false; this.size=P.size; this.dtAcc=0;
  },
  dispose(){ ['h0','phA','phB','spec','ping','pong','disp','norm','seedTex'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); },
  update(dt,t,P){ this.dtAcc+=dt*P.timeScale; },
  simulate(P){ const N=this.N, p=this.p; gl.disable(gl.BLEND);
    const dst=this.phFlip?this.phA:this.phB; pass(p.phase,{uPh:this.phSrc,uDt:this.dtAcc,uN:N,uSize:this.size},dst); this.phSrc=dst; this.phFlip=!this.phFlip; this.dtAcc=0;
    pass(p.spec,{uPh:this.phSrc,uH0:this.h0,uChop:P.choppy,uN:N,uSize:this.size},this.spec);
    const it=Math.log2(N)*2; let prog=p.fftH, inp, outp;
    for(let i=0;i<it;i++){
      if(i===0){ inp=this.spec; outp=this.ping; } else if(i===it-1){ inp=(it%2===0)?this.ping:this.pong; outp=this.disp; }
      else if(i%2===1){ inp=this.ping; outp=this.pong; } else { inp=this.pong; outp=this.ping; }
      if(i===it/2) prog=p.fftV;
      pass(prog,{uIn:inp,uN:N,uSub:Math.pow(2,(i%(it/2))+1)},outp); }
    pass(p.norm,{uD:this.disp,uN:N,uSize:this.size},this.norm); },
  render(out,P,t){
    if(!this.h0) this.build(P);
    this.simulate(P);
    const D=Math.PI/180, el=P.sunElev*D, az=P.sunAz*D, y=P.yaw*D, pt=P.pitch*D;
    this.sun=[Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)];
    const ro=[0,P.camHeight,t*P.drift], f=[Math.cos(pt)*Math.sin(y),Math.sin(pt),Math.cos(pt)*Math.cos(y)];
    const c=this.cam=camBasis(ro,[ro[0]+f[0],ro[1]+f[1],ro[2]+f[2]]), zoom=1.5, asp=rw/rh;
    const sky={uSun:this.sun,uSunCol:hex2lin(P.sunCol),uSkyTop:hex2lin(P.skyTop),uSkyHor:hex2lin(P.skyHorizon),uSunI:P.sunI};
    pass(this.p.sky,{...sky,uAspect:asp,uZoom:zoom,uF:c.f,uR:c.r,uU:c.u,uSea:hex2lin(P.deep)},out);
    const gres={Low:[96,64],Medium:[192,128],High:[320,220]}[P.gridRes]||[192,128];
    use(this.p.sea,{...sky,uDisp:this.disp,uNorm:this.norm,uSize:this.size,uHeight:P.height,uAspect:asp,uZoom:zoom,uGW:gres[0],uGH:gres[1],uFar:Math.max(4000,P.camHeight*400),
      uRo:ro,uF:c.f,uR:c.r,uU:c.u,uExp:P.exposure,uSpec:P.specular,uFoam:P.foam,uDetail:P.detailFade,uWire:P.wire?1:0,uOcean:hex2lin(P.oceanColor),uDeep:hex2lin(P.deep)});
    target(out); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,(gres[0]-1)*(gres[1]-1)*6); gl.bindVertexArray(quadVAO);
  },
  light(){ if(!this.cam) return [.5,.5]; const r=this.cam.ro; return camProject(this.cam,[r[0]+this.sun[0]*1000,r[1]+this.sun[1]*1000,r[2]+this.sun[2]*1000],1.5); },
  pointer(e,P){ P.yaw=clamp(P.yaw-e.dx*120,-180,180); P.pitch=clamp(P.pitch-e.dy*50,-60,10); return ['yaw','pitch']; },
  hud(){ return this.N?`FFT ${this.N}² · ${Math.log2(this.N)*2} subtransforms/frame`:''; }
};

/* ---------------------------------------------------------------------------------------------
   Motion Blur Reconstruction — McGuire, Hennessy, Bukowski & Osman, "A Reconstruction Filter for
   Plausible Motion Blur" (I3D 2012), the technique in NVIDIA's MotionBlurAdvanced sample.
   Pipeline: scene → colour+depth and per-pixel screen velocity (analytic, from each object's motion
   over the shutter) → TileMax (k×k) → NeighborMax (3×3) → reconstruction gather of S jittered taps
   along the dominant neighbourhood velocity, weighted by the paper's cone/cylinder terms and a soft
   depth comparison. Our own code from the paper.
   --------------------------------------------------------------------------------------------- */
const MBRecon={
  id:'mb_recon', name:'Motion Blur Reconstruction', tag:'McGuire et al. 2012 · NVIDIA MotionBlurAdvanced',
  blurb:'Per-pixel motion blur done the way games do it: a velocity buffer, k×k tile maxima, a 3×3 neighbourhood max and a depth-aware reconstruction gather, so fast objects smear over a sharp background and blur past their own silhouettes. Spinning fan, orbiting balls, a racing car body and a panning camera. Drag to orbit.',
  schema:{
    Blur:{ view:{v:'Final',options:['Final','Split (off | on)','Velocity','NeighborMax','No blur'],label:'View'}, shutter:[.5,0,1.5,.01,'Shutter (frames)'],
      k:{v:20,min:4,max:40,step:1,rebuild:1,label:'Max blur radius k (px)'}, samples:[15,3,31,2,'Samples S'], softZ:[.05,.005,.5,.005,'Soft depth extent'], jitter:[1,0,1,.05,'Jitter'] },
    Scene:{ fan:[2.2,0,6,.05,'Fan speed (rev/s)'], balls:[1.2,0,4,.05,'Ball orbit speed'], car:[1,0,3,.05,'Car speed'], pan:[.15,0,1.5,.01,'Camera pan'], camDist:[7,3,14,.1,'Distance'], camYaw:[25,-180,180,1,'Yaw°'], camPitch:[12,-10,60,.5,'Pitch°'] },
    Look:{ sunI:[3,0,8,.1,'Sun'], ground:'#3a3d44', sky:'#6f8fb8', fanCol:'#e8e2d4', ballCol:'#ff5a3a', carCol:'#2f7bff' }
  },
  postDefaults:{bloom:.25,bloomThresh:1.8},
  presets:{
    'Reconstruction':{}, 'Before / after':{view:'Split (off | on)'}, 'Velocity buffer':{view:'Velocity'}, 'Tile neighbourhood':{view:'NeighborMax'},
    'Long exposure':{shutter:1.4,k:36,samples:25}, 'Fast fan':{fan:5,balls:0,car:0,pan:0}, 'Whip pan':{pan:1.2,fan:.5,balls:.4,car:.3}, 'Cheap (phone)':{k:12,samples:7}
  },
  init(){
    const SCN=`uniform float uT,uDT,uFan,uBalls,uCar,uPan,uAspect,uSunI; uniform vec3 uRo,uF,uR,uU,uRo0,uF0,uR0,uU0,uGround,uSky,uFanC,uBallC,uCarC;
      mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
      float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
      // object poses at time t: fan angle, ball positions, car x
      float fanA(float t){ return t*uFan*6.2832; }
      vec3 ballP(int i,float t){ float a=t*uBalls*(1.+.3*float(i))+float(i)*2.1; return vec3(-1.8+cos(a)*1.4,.55+.35*sin(a*1.7),-.6+sin(a)*1.4); }
      float carX(float t){ return mod(t*uCar*4.+6.,12.)-6.; }
      float fanD(vec3 p,float t){ p-=vec3(1.4,1.6,-1.2); float hub=length(p)-.18; vec3 q=p; q.xy=rot(fanA(t))*q.xy;
        float a=atan(q.y,q.x), sec=6.2832/5., aa=mod(a+sec*.5,sec)-sec*.5; vec2 r=length(q.xy)*vec2(cos(aa),sin(aa));
        float blade=sdBox(vec3(r.x-.7,r.y,q.z),vec3(.55,.12-.05*(r.x-.2),.03)); float pole=sdBox(p-vec3(0,-.85,0),vec3(.05,.8,.05));
        return min(min(hub,blade),pole); }
      float carD(vec3 p,float t){ p-=vec3(carX(t),.32,1.3); float b=sdBox(p,vec3(.9,.18,.38))-.08; float c=sdBox(p-vec3(-.1,.26,0),vec3(.45,.12,.32))-.07;
        vec3 w=p; w.x=abs(w.x)-.55; w.z=abs(w.z)-.38; w.y+=.17; float wh=max(length(w.xy)-.2,abs(w.z)-.07); return min(min(b,c),wh); }
      vec2 map(vec3 p,float t){ vec2 r=vec2(p.y,0.); float f=fanD(p,t); if(f<r.x) r=vec2(f,1.);
        for(int i=0;i<3;i++){ float b=length(p-ballP(i,t))-.32; if(b<r.x) r=vec2(b,2.); }
        float c=carD(p,t); if(c<r.x) r=vec2(c,3.);
        float w=sdBox(p-vec3(0,1.2,-3.2),vec3(6,1.2,.2)); if(w<r.x) r=vec2(w,4.); return r; }
      vec3 nrm(vec3 p,float t){ vec2 e=vec2(.002,0); return normalize(vec3(map(p+e.xyy,t).x-map(p-e.xyy,t).x,map(p+e.yxy,t).x-map(p-e.yxy,t).x,map(p+e.yyx,t).x-map(p-e.yyx,t).x)); }
      vec3 rayDir(vec2 uv,vec3 f,vec3 r,vec3 u){ return normalize(f*1.6+uv.x*r+uv.y*u); }
      float trace(vec3 ro,vec3 rd,float t,out float id){ float d=0.; id=-1.; for(int i=0;i<110;i++){ vec2 h=map(ro+rd*d,t); if(h.x<.001*d){ id=h.y; return d; } d+=h.x; if(d>60.) break; } return -1.; }
      // where this surface point was one shutter earlier, in the previous camera's screen
      vec3 prevPoint(vec3 p,float id){ float t=uT, t0=uT-uDT;
        if(id==1.){ vec3 c=vec3(1.4,1.6,-1.2), q=p-c; if(length(q.xy)<1.4&&abs(q.z)<.2&&q.y>-.2){ q.xy=rot(fanA(t0)-fanA(t))*q.xy; return c+q; } return p; }
        if(id==2.){ float best=1e9; vec3 o=p; for(int i=0;i<3;i++){ float d=length(p-ballP(i,t)); if(d<best){ best=d; o=p-ballP(i,t)+ballP(i,t0); } } return o; }
        if(id==3.){ return p-vec3(carX(t)-carX(t0),0,0); } return p; }
      vec2 project(vec3 p,vec3 ro,vec3 f,vec3 r,vec3 u){ vec3 v=p-ro; float z=dot(v,f); return vec2(dot(v,r),dot(v,u))*1.6/max(z,1e-3); }`;
    const p=this.p={};
    p.color=frag(SCN+`void main(){ vec2 uv=(vUv-.5)*vec2(uAspect,1.); vec3 rd=rayDir(uv,uF,uR,uU); float id; float d=trace(uRo,rd,uT,id);
        vec3 sun=normalize(vec3(.5,.8,.35)), col; float depth=60.;
        if(d<0.) col=mix(uSky*1.2,uSky*.6,rd.y*.5+.5);
        else { vec3 p=uRo+rd*d, n=nrm(p,uT); depth=d;
          vec3 alb=id<.5?uGround*(.8+.2*step(.5,fract(p.x*.5)+fract(p.z*.5)-floor(fract(p.x*.5)+fract(p.z*.5)))) : id<1.5?uFanC: id<2.5?uBallC: id<3.5?uCarC: vec3(.55,.5,.45)*(.7+.3*step(.5,fract(p.x*1.5)));
          float sh=1.; float id2; float hs=trace(p+n*.01,sun,uT,id2); if(hs>0.) sh=.25;
          float dif=max(dot(n,sun),0.)*sh, spec=pow(max(dot(reflect(rd,n),sun),0.),40.)*sh*(id>.5&&id<3.5?1.:.1);
          col=alb*(dif*uSunI*.6+uSky*.35*(.6+.4*n.y))+spec*uSunI*.4; }
        o=vec4(col,depth); }`);
    p.vel=frag(SCN+`uniform float uK,uRH; void main(){ vec2 uv=(vUv-.5)*vec2(uAspect,1.); vec3 rd=rayDir(uv,uF,uR,uU); float id; float d=trace(uRo,rd,uT,id);
        vec3 p=d<0.?uRo+rd*60.:uRo+rd*d; vec3 q=d<0.?uRo0+rd*60.:prevPoint(p,id);
        vec2 a=project(p,uRo,uF,uR,uU), b=project(q,uRo0,uF0,uR0,uU0); vec2 v=(a-b)*.5*uRH; // half-velocity in pixels (paper convention)
        float L=length(v); if(L>uK) v*=uK/L; if(L<.5) v=vec2(0); o=vec4(v,d<0.?60.:d,1); }`);
    p.tile=frag(`uniform sampler2D uV; uniform float uK; void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*int(uK); ivec2 S=textureSize(uV,0); vec2 m=vec2(0); float ml=0.;
        for(int y=0;y<40;y++){ if(y>=int(uK)) break; for(int x=0;x<40;x++){ if(x>=int(uK)) break; ivec2 c=min(b+ivec2(x,y),S-1); vec2 v=texelFetch(uV,c,0).xy; float l=dot(v,v); if(l>ml){ ml=l; m=v; } } }
        o=vec4(m,0,1); }`);
    p.nbr=frag(`uniform sampler2D uT; void main(){ ivec2 c=ivec2(gl_FragCoord.xy), S=textureSize(uT,0); vec2 m=vec2(0); float ml=0.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 v=texelFetch(uT,clamp(c+ivec2(x,y),ivec2(0),S-1),0).xy; float l=dot(v,v); if(l>ml){ ml=l; m=v; } } o=vec4(m,0,1); }`);
    p.recon=frag(`uniform sampler2D uC,uV,uN; uniform float uS,uSoftZ,uJit,uView,uFrame;
      float cone(float d,float l){ return clamp(1.-d/max(l,1e-3),0.,1.); }
      float cyl(float d,float l){ return 1.-smoothstep(.95*l,1.05*l,d); }
      float softDepth(float a,float b){ return clamp(1.-(a-b)/uSoftZ,0.,1.); }
      float rnd(vec2 p){ p+=uFrame*5.588238; return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); } // interleaved gradient noise
      void main(){ ivec2 X=ivec2(gl_FragCoord.xy); vec2 sz=vec2(textureSize(uC,0)); vec4 cx=texelFetch(uC,X,0);
        vec2 vn=texture(uN,vUv).xy, vx=texelFetch(uV,X,0).xy; float zx=cx.a;
        if(uView>.5&&uView<1.5&&vUv.x<.5){ o=vec4(cx.rgb,1); return; }
        if(uView>1.5&&uView<2.5){ o=vec4(.5+vx/40.,.5,1); return; }
        if(uView>2.5&&uView<3.5){ o=vec4(.5+vn/40.,.5,1); return; }
        if(uView>3.5||length(vn)<=.5){ o=vec4(cx.rgb,1); return; }
        float lx=max(length(vx),.5), w=1./lx; vec3 sum=cx.rgb*w; float j=(rnd(gl_FragCoord.xy)-.5)*uJit; int S=int(uS);
        for(int i=0;i<31;i++){ if(i>=S) break; if(i==(S-1)/2) continue;
          float t=mix(-1.,1.,(float(i)+j+1.)/(float(S)+1.)); vec2 Y=floor(gl_FragCoord.xy+vn*t)+.5; vec2 uvY=Y/sz;
          vec4 cy=texture(uC,uvY); float zy=cy.a; vec2 vy=texture(uV,uvY).xy; float ly=max(length(vy),.5), d=length(Y-gl_FragCoord.xy);
          float f=softDepth(zx,zy), b=softDepth(zy,zx);
          float a=f*cone(d,ly)+b*cone(d,lx)+cyl(d,ly)*cyl(d,lx)*2.;
          w+=a; sum+=a*cy.rgb; }
        o=vec4(sum/w,1); }`);
    this.frame=0;
  },
  build(P){ this.dispose(); this.K=P.k; },
  ensure(P){ const w=rw,h=rh; if(!this.col||this.col.w!==w||this.col.h!==h||this.K!==P.k){ this.dispose(); this.K=P.k;
      this.col=fbo(w,h,{fmt:FULL,filter:gl.NEAREST}); this.vel=fbo(w,h,{fmt:HALF,filter:gl.NEAREST});
      const tw=Math.ceil(w/P.k), th=Math.ceil(h/P.k); this.tile=fbo(tw,th,{filter:gl.NEAREST}); this.nbr=fbo(tw,th,{filter:gl.NEAREST}); } },
  dispose(){ ['col','vel','tile','nbr'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); },
  cam(P,t){ const D=Math.PI/180, y=(P.camYaw+Math.sin(t*P.pan*2)*40*Math.min(P.pan,1))*D, pt=P.camPitch*D, d=P.camDist, ta=[0,.8,0];
    const ro=[ta[0]+d*Math.cos(pt)*Math.sin(y),ta[1]+d*Math.sin(pt),ta[2]+d*Math.cos(pt)*Math.cos(y)]; return camBasis(ro,ta); },
  render(out,P,t){ this.ensure(P); gl.disable(gl.BLEND);
    const dt=P.shutter/60, c=this.cam(P,t), c0=this.cam(P,t-dt), asp=rw/rh;
    const U={uT:t,uDT:dt,uFan:P.fan,uBalls:P.balls,uCar:P.car,uPan:P.pan,uAspect:asp,uSunI:P.sunI,uRo:c.ro,uF:c.f,uR:c.r,uU:c.u,uRo0:c0.ro,uF0:c0.f,uR0:c0.r,uU0:c0.u,
      uGround:hex2lin(P.ground),uSky:hex2lin(P.sky),uFanC:hex2lin(P.fanCol),uBallC:hex2lin(P.ballCol),uCarC:hex2lin(P.carCol)};
    pass(this.p.color,U,this.col); pass(this.p.vel,{...U,uK:P.k,uRH:rh},this.vel);
    pass(this.p.tile,{uV:this.vel,uK:P.k},this.tile); pass(this.p.nbr,{uT:this.tile},this.nbr);
    const view=['Final','Split (off | on)','Velocity','NeighborMax','No blur'].indexOf(P.view);
    pass(this.p.recon,{uC:this.col,uV:this.vel,uN:this.nbr,uS:P.samples|1,uSoftZ:P.softZ*10,uJit:P.jitter,uView:view,uFrame:(this.frame++)%64},out);
  },
  pointer(e,P){ P.camYaw=clamp(P.camYaw-e.dx*160,-180,180); P.camPitch=clamp(P.camPitch-e.dy*60,-10,60); return ['camYaw','camPitch']; }
};

/* ---------------------------------------------------------------------------------------------
   Camera FX — the pmndrs/postprocessing effect shaders (glitch, chromatic aberration, lens
   distortion, pixelation, bokeh, ASCII, dot screen, scanlines, grid, noise, sepia, colour depth,
   vignette) over a depth-carrying neon scene. Altered source: GLSL ES 3 + FX Lab uniforms; the
   effects are composited in one pass in pmndrs' order (UV effects, then image effects with their
   default blend functions: scanlines/grid OVERLAY, noise SCREEN).
   --------------------------------------------------------------------------------------------- */
const CameraFX={
  id:'camera_fx', name:'Camera FX (pmndrs)', tag:'pmndrs/postprocessing (Zlib)',
  blurb:'A stack of classic lens and screen effects from pmndrs/postprocessing — glitch bursts, chromatic aberration, lens distortion, bokeh depth of field, pixelation, ASCII, dot screen, scanlines, grid, film noise, sepia, colour depth and vignette — over a neon scene with real depth. Toggle and stack them; drag to orbit.',
  schema:{
    Glitch:{ glitch:{v:'Sporadic',options:['Off','Sporadic','Constant mild','Constant wild'],label:'Glitch'}, gDelayMin:[1.5,.1,6,.1,'Delay min (s)'], gDelayMax:[3.5,.1,8,.1,'Delay max (s)'],
      gDurMin:[.6,.05,3,.05,'Duration min'], gDurMax:[1,.05,4,.05,'Duration max'], gWeak:[.3,0,1,.01,'Weak strength'], gStrong:[1,0,2,.01,'Strong strength'], gColumns:[.05,0,.5,.005,'Columns'], gRatio:[.85,0,1,.01,'Strong ratio'] },
    Lens:{ ca:[.002,0,.02,.0002,'Chromatic aberration'], caRadial:{v:true,label:'Radial modulation'}, caOffset:[.15,0,1,.01,'Radial offset'], distort:[0,-1,1,.01,'Lens distortion'],
      bokeh:{v:true,label:'Bokeh DOF'}, focus:[.32,0,1,.005,'Focus (depth)'], dof:[.03,0,.3,.002,'Focus range'], aperture:[.06,0,.3,.002,'Aperture'], maxBlur:[.012,0,.05,.0005,'Max blur'] },
    Screen:{ pixel:[0,0,60,1,'Pixelation'], ascii:{v:false,label:'ASCII'}, asciiCell:[12,6,40,1,'ASCII cell (px)'], asciiCol:{v:false,label:'ASCII mono colour'}, asciiTint:'#7dff9a',
      dots:{v:false,label:'Dot screen'}, dotScale:[1,.2,3,.05,'Dot scale'], dotAngle:[90,0,180,1,'Dot angle°'], scan:[.25,0,1,.01,'Scanlines'], scanDensity:[1.25,.2,4,.05,'Scan density'], scanScroll:[0,-.2,.2,.005,'Scan scroll'],
      grid:[0,0,1,.01,'Grid'], gridScale:[1,.2,4,.05,'Grid scale'], gridLine:[0,0,.5,.01,'Grid line width'] },
    Film:{ noise:[.04,0,1,.01,'Noise'], sepia:[0,0,1,.01,'Sepia'], bits:[0,0,24,1,'Colour depth bits (0 = off)'], vignette:[.6,0,1.5,.01,'Vignette darkness'], vigOffset:[.5,0,1,.01,'Vignette offset'] },
    Scene:{ yaw:[20,-180,180,1,'Yaw°'], pitch:[8,-10,50,.5,'Pitch°'], dist:[7,3,14,.1,'Distance'], spin:[.15,0,1,.01,'Auto orbit'] }
  },
  postDefaults:{bloom:.7,bloomThresh:.9,vignette:0,grain:0},
  presets:{
    'Glitch + CA':{}, 'VHS':{glitch:'Constant mild',scan:.6,scanDensity:.9,scanScroll:.05,noise:.35,ca:.004,bits:6,bokeh:false},
    'Matrix ASCII':{ascii:true,asciiCol:true,glitch:'Off',scan:0,noise:0,bokeh:false},
    'Newsprint':{dots:true,dotScale:1.2,sepia:.6,glitch:'Off',scan:0,ca:0},
    'Tilt focus':{glitch:'Off',scan:0,noise:.05,focus:.25,dof:.01,aperture:.12,maxBlur:.025},
    'Retro pixels':{pixel:26,bits:4,glitch:'Off',scan:.3,bokeh:false},
    'Fisheye':{distort:-.6,ca:.006,glitch:'Off',scan:0},
    'Old film':{sepia:1,noise:.5,vignette:1.1,scan:0,glitch:'Constant mild',gWeak:.05,ca:0}
  },
  init(){
    const p=this.p={};
    p.scene=frag(`uniform float uT,uAspect; uniform vec3 uRo,uF,uR,uU;
      mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
      float sdTor(vec3 p,vec2 t){ vec2 q=vec2(length(p.xz)-t.x,p.y); return length(q)-t.y; }
      float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
      vec2 map(vec3 p){ vec2 r=vec2(p.y+.0,0.);
        vec3 q=p-vec3(0,1.1,0); q.xy=rot(uT*.4)*q.xy; q.yz=rot(uT*.3)*q.yz; float t=sdTor(q,vec2(.8,.22)); if(t<r.x) r=vec2(t,1.);
        for(int i=0;i<7;i++){ float a=float(i)*.8976; vec3 c=vec3(cos(a)*3.,0.,sin(a)*3.-0.); float h=1.+.8*fract(float(i)*.37);
          float pil=sdBox(p-c-vec3(0,h,0),vec3(.18,h,.18)); if(pil<r.x) r=vec2(pil,2.+float(i)); }
        float s=length(p-vec3(-1.6,.5,2.2))-.5; if(s<r.x) r=vec2(s,10.); float s2=length(p-vec3(2.,.35,-1.2))-.35; if(s2<r.x) r=vec2(s2,11.);
        return r; }
      vec3 nrm(vec3 p){ vec2 e=vec2(.002,0); return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)); }
      vec3 neon(float i){ return .55+.45*cos(6.2832*(i*.13+vec3(0,.33,.67))); }
      void main(){ vec2 uv=(vUv-.5)*vec2(uAspect,1.); vec3 rd=normalize(uF*1.6+uv.x*uR+uv.y*uU), ro=uRo; float d=0.; vec2 h; bool hit=false;
        for(int i=0;i<120;i++){ h=map(ro+rd*d); if(h.x<.001*d){ hit=true; break; } d+=h.x; if(d>40.) break; }
        vec3 col=vec3(.01,.012,.03)+vec3(.05,.02,.1)*max(rd.y,0.); float depth=1.;
        if(hit){ vec3 p=ro+rd*d, n=nrm(p); depth=clamp(d/24.,0.,1.); float id=h.y;
          vec3 L=normalize(vec3(-.4,.8,.3)); float dif=max(dot(n,L),0.), fr=pow(1.-max(dot(n,-rd),0.),3.);
          if(id<.5){ vec2 g=abs(fract(p.xz)-.5); float line=smoothstep(.47,.5,max(g.x,g.y)); col=vec3(.02,.02,.03)+vec3(.9,.2,1.)*line*1.5*exp(-length(p.xz)*.12)+vec3(.1,.05,.2)*dif*.2; }
          else if(id<1.5) col=vec3(1.,.55,.15)*(.15+dif*.6)+vec3(1.,.7,.3)*fr*2.;
          else if(id<9.5){ vec3 c=neon(id); col=c*(.04+dif*.1)+c*2.2*smoothstep(.85,1.,fract(p.y*2.-uT*.5))+c*fr*.6; }
          else col=vec3(.9)*(.1+dif*.3)+vec3(.3,.8,1.)*fr*1.5; }
        o=vec4(col,depth); }`);
    p.bokeh=frag(`uniform sampler2D uIn; uniform float uFocus,uDof,uAp,uMax,uAspect,uOn;
      void main(){ vec4 c=texture(uIn,vUv); if(uOn<.5){ o=c; return; } vec2 ac=vec2(1.,uAspect); float ld=c.a;
        float fn=clamp(uFocus-uDof,0.,1.), ff=clamp(uFocus+uDof,0.,1.), lo=step(ld,fn), hi=step(ff,ld);
        float fac=(ld-fn)*lo+(ld-ff)*hi; vec2 db=vec2(clamp(fac*uAp,-uMax,uMax)), d9=db*.9, d7=db*.7, d4=db*.4;
        vec4 s=c;
        #define T(v,b) s+=texture(uIn,vUv+(v*ac)*b);
        T(vec2(0.,.4),db)T(vec2(.15,.37),db)T(vec2(.29,.29),db)T(vec2(-.37,.15),db)T(vec2(.4,0.),db)T(vec2(.37,-.15),db)T(vec2(.29,-.29),db)T(vec2(-.15,-.37),db)
        T(vec2(0.,-.4),db)T(vec2(-.15,.37),db)T(vec2(-.29,.29),db)T(vec2(.37,.15),db)T(vec2(-.4,0.),db)T(vec2(-.37,-.15),db)T(vec2(-.29,-.29),db)T(vec2(.15,-.37),db)
        T(vec2(.15,.37),d9)T(vec2(-.37,.15),d9)T(vec2(.37,-.15),d9)T(vec2(-.15,-.37),d9)T(vec2(-.15,.37),d9)T(vec2(.37,.15),d9)T(vec2(-.37,-.15),d9)T(vec2(.15,-.37),d9)
        T(vec2(.29,.29),d7)T(vec2(.4,0.),d7)T(vec2(.29,-.29),d7)T(vec2(0.,-.4),d7)T(vec2(-.29,.29),d7)T(vec2(-.4,0.),d7)T(vec2(-.29,-.29),d7)T(vec2(0.,.4),d7)
        T(vec2(.29,.29),d4)T(vec2(.4,0.),d4)T(vec2(.29,-.29),d4)T(vec2(0.,-.4),d4)T(vec2(-.29,.29),d4)T(vec2(-.4,0.),d4)T(vec2(-.29,-.29),d4)T(vec2(0.,.4),d4)
        o=vec4((s/41.).rgb,c.a); }`);
    p.fx=frag(`uniform sampler2D uIn,uPert,uAscii; uniform float uT,uAspect,uGActive,uGCols,uGRand,uCaRad,uCaOff,uPix,uAscii_,uAsciiCell,uAsciiMono,uDots,uDotScale,
        uScan,uScanCount,uScanScroll,uGrid,uGridLine,uNoise,uSepia,uBits,uVigDark,uVigOff,uDist;
      uniform vec2 uGSeeds,uGDist,uCa,uRes,uDotAngle,uGridScale; uniform vec3 uAsciiTint;
      float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
      float rand(vec2 uv){ return fract(sin(dot(uv,vec2(12.9898,78.233)))*43758.5453); }
      vec3 ovl(vec3 d,vec3 s,float op){ vec3 a=2.*s*d, b=1.-2.*(1.-s)*(1.-d); return mix(d,mix(a,b,step(.5,d)),op); }
      vec3 scr(vec3 d,vec3 s,float op){ return mix(d,d+s-min(d*s,1.),op); }
      void main(){ vec2 uv=vUv;
        // lens distortion (pmndrs LensDistortionEffect, symmetric focal length)
        float mask=1.; if(uDist!=0.){ vec2 xn=2.*(uv-.5); uv=(1.+uDist*dot(xn,xn))*xn*(1./(1.+max(uDist,0.)))*.5+.5; mask=float(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.); }
        // glitch mainUv
        if(uGActive>.5){
          if(uv.y<uGDist.x+uGCols&&uv.y>uGDist.x-uGCols*uGRand){ float sx=clamp(ceil(uGSeeds.x),0.,1.); uv.y=sx*(1.-(uv.y+uGDist.y))+(1.-sx)*uGDist.y; }
          if(uv.x<uGDist.y+uGCols&&uv.x>uGDist.y-uGCols*uGRand){ float sy=clamp(ceil(uGSeeds.y),0.,1.); uv.x=sy*uGDist.x+(1.-sy)*(1.-(uv.x+uGDist.x)); }
          vec2 nn=texture(uPert,uv*uGRand*uGRand).rg; uv+=nn*uGSeeds*(uGRand*.2); }
        // pixelation mainUv
        if(uPix>0.){ vec2 dd=uPix/uRes; uv=dd*(floor(uv/dd)+.5); }
        vec4 ic=texture(uIn,uv);
        // chromatic aberration (radial modulation)
        vec2 sh=uCa*vec2(1.,uAspect); if(sh!=vec2(0)){ vec2 uR=uv+sh, uB=uv-sh; float d=uCaRad>.5?max(distance(uv,vec2(.5))*2.-uCaOff,0.):1.;
          ic.r=texture(uIn,mix(uv,uR,d)).r; ic.b=texture(uIn,mix(uv,uB,d)).b; }
        vec3 c=ic.rgb;
        // ASCII
        if(uAscii_>.5){ vec2 cc=uRes/uAsciiCell; vec2 puv=(.5+floor(uv*cc))/cc; vec3 tx=texture(uIn,puv).rgb; float l=min(lum(tx),1.);
          float ci=floor(15.*l); vec2 cp=vec2(mod(ci,4.),floor(ci/4.)); vec2 cuv=fract(uv*cc); float ch=texture(uAscii,vec2(cp.x+cuv.x,3.-cp.y+cuv.y)/4.).r;
          c=uAsciiMono>.5?uAsciiTint*ch*1.5:tx*ch; }
        // dot screen
        if(uDots>.5){ vec2 pp=uv*uRes; vec2 pt=uDotScale*vec2(dot(uDotAngle.yx,vec2(pp.x,-pp.y)),dot(uDotAngle,pp)); float pat=(sin(pt.x)*sin(pt.y))*4.; c=vec3(c*10.-5.+pat); c=max(c,0.); }
        // scanlines (OVERLAY)
        if(uScan>0.){ float y=uv.y+uT*uScanScroll; vec2 sl=vec2(sin(y*uScanCount),cos(y*uScanCount)); c=ovl(clamp(c,0.,1.),sl.xyx*.5+.5,uScan)+max(c-1.,0.); }
        // grid (OVERLAY)
        if(uGrid>0.){ float g=.5-max(abs(mod(uv.x*uGridScale.x,1.)-.5),abs(mod(uv.y*uGridScale.y,1.)-.5)); c=ovl(clamp(c,0.,1.),vec3(smoothstep(0.,uGridLine,g)),uGrid)+max(c-1.,0.); }
        // noise (SCREEN)
        if(uNoise>0.) c=scr(c,vec3(rand(uv*(1.+fract(uT)))),uNoise);
        // sepia
        if(uSepia>0.){ vec3 s=vec3(dot(c,vec3(.393,.769,.189)),dot(c,vec3(.349,.686,.168)),dot(c,vec3(.272,.534,.131))); c=mix(c,s,uSepia); }
        // colour depth
        if(uBits>0.){ float f=pow(2.,uBits/3.); c=floor(c*f+.5)/f; }
        // vignette (pmndrs default technique)
        if(uVigDark>0.){ float d=distance(uv,vec2(.5)); c*=smoothstep(.8,uVigOff*.799,d*(uVigDark+uVigOff)); }
        o=vec4(max(c,0.)*mask,1.); }`);
    // perturbation map (pmndrs NoiseTexture) and an ASCII glyph atlas (4×4 cells, 16 levels)
    const N=64, d=new Float32Array(N*N*4), r=ossRand(42); for(let i=0;i<d.length;i++) d[i]=r(); this.pert=ossDataTex(N,N,d,gl.LINEAR);
    const cv=document.createElement('canvas'); cv.width=cv.height=256; const x=cv.getContext('2d'); x.fillStyle='#000'; x.fillRect(0,0,256,256);
    x.fillStyle='#fff'; x.font='bold 52px monospace'; x.textAlign='center'; x.textBaseline='middle'; const chars=" .:-=+*#%@WM&$B8".split('');
    chars.forEach((ch,i)=>x.fillText(ch,(i%4)*64+32,Math.floor(i/4)*64+34));
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); this.asciiTex={tex:t};
    this.g={time:0,bp:[2,.8]};
  },
  build(){}, dispose(){ ['a','b'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); },
  ensure(){ if(!this.a||this.a.w!==rw||this.a.h!==rh){ this.dispose(); this.a=fbo(rw,rh); this.b=fbo(rw,rh); } },
  update(dt,t,P){ // GlitchEffect.update (pmndrs), same random schedule
    const g=this.g, rf=(a,b)=>a+Math.random()*(b-a), mode=P.glitch; let active=false, r=0, a=0, trig=false;
    if(mode!=='Off'){ if(mode==='Sporadic'){ g.time+=dt; trig=g.time>g.bp[0]; if(g.time>=g.bp[0]+g.bp[1]){ g.bp=[rf(P.gDelayMin,P.gDelayMax),rf(P.gDurMin,P.gDurMax)]; g.time=0; } }
      r=Math.random(); g.rand=r;
      if((trig&&r>P.gRatio)||mode==='Constant wild'){ active=true; r*=P.gStrong*.03; a=rf(-Math.PI,Math.PI); g.seeds=[rf(-P.gStrong,P.gStrong),rf(-P.gStrong,P.gStrong)]; g.dist=[Math.random(),Math.random()]; }
      else if(trig||mode==='Constant mild'){ active=true; r*=P.gWeak*.03; a=rf(-Math.PI,Math.PI); g.seeds=[rf(-P.gWeak,P.gWeak),rf(-P.gWeak,P.gWeak)]; g.dist=[Math.random(),Math.random()]; } }
    g.active=active; g.ca=active?[Math.cos(a)*r,Math.sin(a)*r]:[0,0]; },
  render(out,P,t){ this.ensure(); gl.disable(gl.BLEND);
    const D=Math.PI/180, y=(P.yaw+t*P.spin*20)*D, pt=P.pitch*D, ta=[0,.9,0], ro=[ta[0]+P.dist*Math.cos(pt)*Math.sin(y),ta[1]+P.dist*Math.sin(pt),ta[2]+P.dist*Math.cos(pt)*Math.cos(y)], c=camBasis(ro,ta), asp=rw/rh;
    pass(this.p.scene,{uT:t,uAspect:asp,uRo:ro,uF:c.f,uR:c.r,uU:c.u},this.a);
    pass(this.p.bokeh,{uIn:this.a,uFocus:P.focus,uDof:P.dof,uAp:P.aperture,uMax:P.maxBlur,uAspect:asp,uOn:P.bokeh?1:0},this.b);
    const g=this.g, ang=P.dotAngle*D, ca=[P.ca+g.ca[0],g.ca[1]+(P.ca?0:0)];
    pass(this.p.fx,{uIn:this.b,uPert:this.pert,uAscii:this.asciiTex,uT:t,uAspect:asp,uRes:[rw,rh],uGActive:g.active?1:0,uGCols:P.gColumns,uGRand:g.rand||0,uGSeeds:g.seeds||[0,0],uGDist:g.dist||[0,0],
      uCa:ca,uCaRad:P.caRadial?1:0,uCaOff:P.caOffset,uDist:P.distort,uPix:P.pixel,uAscii_:P.ascii?1:0,uAsciiCell:P.asciiCell,uAsciiMono:P.asciiCol?1:0,uAsciiTint:hex2lin(P.asciiTint),
      uDots:P.dots?1:0,uDotScale:P.dotScale,uDotAngle:[Math.sin(ang),Math.cos(ang)],uScan:P.scan,uScanCount:Math.round(rh*P.scanDensity),uScanScroll:P.scanScroll,
      uGrid:P.grid,uGridScale:[P.gridScale*60*asp,P.gridScale*60],uGridLine:P.gridLine,uNoise:P.noise,uSepia:P.sepia,uBits:P.bits,uVigDark:P.vignette,uVigOff:P.vigOffset},out);
  },
  pointer(e,P){ P.yaw=clamp(P.yaw-e.dx*160,-180,180); P.pitch=clamp(P.pitch-e.dy*60,-10,50); return ['yaw','pitch']; }
};

/* ---------------------------------------------------------------------------------------------
   Ink Fluid — PavelDoGreat/WebGL-Fluid-Simulation: its splat / curl / vorticity / divergence /
   pressure / gradient-subtract / advection shaders and its display pass (normal-from-dye shading,
   sunrays mask + radial sunrays). Bloom is left to FX Lab's post chain. Drag to paint.
   --------------------------------------------------------------------------------------------- */
const InkFluid={
  id:'ink_fluid', name:'Ink Fluid (Pavel)', tag:'PavelDoGreat/WebGL-Fluid-Simulation (MIT)',
  blurb:'The much-loved WebGL fluid toy: drag to inject coloured dye and force, which swirls through a grid Navier–Stokes solver with vorticity confinement. Dye is shaded as a height field and lit by soft sunrays. Random bursts keep it alive when untouched.',
  schema:{
    Solver:{ simRes:{v:128,min:32,max:256,step:16,rebuild:1,label:'Sim resolution'}, dyeRes:{v:1024,min:256,max:2048,step:128,rebuild:1,label:'Dye resolution'},
      densDiss:[1,0,4,.05,'Density diffusion'], velDiss:[.2,0,4,.05,'Velocity diffusion'], pressure:[.8,0,1,.01,'Pressure'], iterations:[20,1,60,1,'Pressure iterations'], curl:[30,0,50,1,'Vorticity'] },
    Splats:{ radius:[.25,.01,1,.01,'Splat radius'], force:[6000,500,15000,100,'Splat force'], colorful:{v:true,label:'Colourful'}, colorSpeed:[10,0,40,.5,'Colour change speed'],
      auto:[1.2,0,6,.1,'Auto bursts / s'], burst:[4,1,20,1,'Splats per burst'] },
    Look:{ shading:{v:true,label:'Shading'}, sunrays:{v:true,label:'Sunrays'}, sunWeight:[1,.3,1,.01,'Sunrays weight'], bright:[1,0,4,.05,'Brightness'], back:'#000000' }
  },
  postDefaults:{bloom:.8,bloomThresh:.6},
  presets:{ 'Pavel default':{}, 'Calm ink':{curl:4,velDiss:.6,auto:.4,force:3000,colorful:false}, 'Turbulent':{curl:50,densDiss:.6,auto:3,burst:8},
    'Long trails':{densDiss:.15,velDiss:.05,auto:.5}, 'No sunrays':{sunrays:false,shading:false}, 'Paper':{back:'#f0ece2',bright:.8,sunrays:false,post:{bloom:0}}, 'Phone':{simRes:96,dyeRes:512,iterations:12} },
  init(){
    const p=this.p={};
    const NB=`uniform vec2 texelSize; vec2 vL(){ return vUv-vec2(texelSize.x,0.); } vec2 vR(){ return vUv+vec2(texelSize.x,0.); } vec2 vT(){ return vUv+vec2(0.,texelSize.y); } vec2 vB(){ return vUv-vec2(0.,texelSize.y); }`;
    p.splat=frag(`uniform sampler2D uTarget; uniform float aspectRatio,radius; uniform vec3 color; uniform vec2 point;
      void main(){ vec2 pp=vUv-point.xy; pp.x*=aspectRatio; vec3 s=exp(-dot(pp,pp)/radius)*color; o=vec4(texture(uTarget,vUv).xyz+s,1.); }`);
    p.advect=frag(`uniform sampler2D uVelocity,uSource; uniform vec2 texelSize; uniform float dt,dissipation;
      void main(){ vec2 coord=vUv-dt*texture(uVelocity,vUv).xy*texelSize; o=texture(uSource,coord)/(1.+dissipation*dt); }`);
    p.div=frag(NB+`uniform sampler2D uVelocity; void main(){ float L=texture(uVelocity,vL()).x, R=texture(uVelocity,vR()).x, T=texture(uVelocity,vT()).y, B=texture(uVelocity,vB()).y; vec2 C=texture(uVelocity,vUv).xy;
      if(vL().x<0.) L=-C.x; if(vR().x>1.) R=-C.x; if(vT().y>1.) T=-C.y; if(vB().y<0.) B=-C.y; o=vec4(.5*(R-L+T-B),0,0,1); }`);
    p.curl=frag(NB+`uniform sampler2D uVelocity; void main(){ float L=texture(uVelocity,vL()).y, R=texture(uVelocity,vR()).y, T=texture(uVelocity,vT()).x, B=texture(uVelocity,vB()).x; o=vec4(.5*(R-L-T+B),0,0,1); }`);
    p.vort=frag(NB+`uniform sampler2D uVelocity,uCurl; uniform float curl,dt; void main(){ float L=texture(uCurl,vL()).x, R=texture(uCurl,vR()).x, T=texture(uCurl,vT()).x, B=texture(uCurl,vB()).x, C=texture(uCurl,vUv).x;
      vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L)); f/=length(f)+.0001; f*=curl*C; f.y*=-1.; vec2 v=texture(uVelocity,vUv).xy+f*dt; o=vec4(min(max(v,-1000.),1000.),0,1); }`);
    p.clear=frag(`uniform sampler2D uTexture; uniform float value; void main(){ o=value*texture(uTexture,vUv); }`);
    p.pres=frag(NB+`uniform sampler2D uPressure,uDivergence; void main(){ float L=texture(uPressure,vL()).x, R=texture(uPressure,vR()).x, T=texture(uPressure,vT()).x, B=texture(uPressure,vB()).x;
      o=vec4((L+R+B+T-texture(uDivergence,vUv).x)*.25,0,0,1); }`);
    p.grad=frag(NB+`uniform sampler2D uPressure,uVelocity; void main(){ float L=texture(uPressure,vL()).x, R=texture(uPressure,vR()).x, T=texture(uPressure,vT()).x, B=texture(uPressure,vB()).x;
      o=vec4(texture(uVelocity,vUv).xy-vec2(R-L,T-B),0,1); }`);
    p.mask=frag(`uniform sampler2D uTexture; void main(){ vec4 c=texture(uTexture,vUv); float br=max(c.r,max(c.g,c.b)); c.a=1.-min(max(br*20.,0.),.8); o=c; }`);
    p.rays=frag(`uniform sampler2D uTexture; uniform float weight; void main(){ float Density=.3, Decay=.95, Exposure=.7; vec2 coord=vUv, dir=(vUv-.5)*(1./16.*Density);
      float ill=1., col=texture(uTexture,vUv).a; for(int i=0;i<16;i++){ coord-=dir; col+=texture(uTexture,coord).a*ill*weight; ill*=Decay; } o=vec4(col*Exposure,0,0,1); }`);
    p.blur=frag(`uniform sampler2D uTexture; uniform vec2 texelSize; void main(){ vec2 off=texelSize*1.33333333; o=texture(uTexture,vUv)*.29411764+texture(uTexture,vUv-off)*.35294117+texture(uTexture,vUv+off)*.35294117; }`);
    p.show=frag(NB+`uniform sampler2D uTexture,uSunrays; uniform float uShade,uRays,uBright; uniform vec3 uBack;
      void main(){ vec3 c=texture(uTexture,vUv).rgb;
        if(uShade>.5){ vec3 lc=texture(uTexture,vL()).rgb, rc=texture(uTexture,vR()).rgb, tc=texture(uTexture,vT()).rgb, bc=texture(uTexture,vB()).rgb;
          vec3 n=normalize(vec3(length(rc)-length(lc),length(tc)-length(bc),length(texelSize))); c*=clamp(dot(n,vec3(0,0,1))+.7,.7,1.); }
        if(uRays>.5) c*=texture(uSunrays,vUv).r;
        c*=uBright; float a=max(c.r,max(c.g,c.b)); o=vec4(c+uBack*(1.-clamp(a,0.,1.)),1.); }`);
    this.ptrs=[]; this.cTimer=0; this.color=this.genColor(); this.autoAcc=0; this.first=true;
  },
  genColor(){ const h=Math.random(); const i=Math.floor(h*6), f=h*6-i, q=1-f, t=f; const c=[[1,t,0],[q,1,0],[0,1,t],[0,q,1],[t,0,1],[1,0,q]][i%6]; return c.map(v=>v*.15); },
  grid(res){ const a=rw/rh; return a<1?[res,Math.round(res/a)]:[Math.round(res*a),res]; },
  build(P){ this.dispose(); const [sw,sh]=this.grid(P.simRes), [dw,dh]=this.grid(P.dyeRes);
    this.vel=dfbo(sw,sh); this.dye=dfbo(dw,dh); this.div=fbo(sw,sh); this.curlT=fbo(sw,sh); this.pres=dfbo(sw,sh);
    const [rw2,rh2]=this.grid(196); this.raysT=fbo(rw2,rh2); this.raysTmp=fbo(rw2,rh2); this.maskT=fbo(dw,dh); this.aspect=rw/rh; this.first=true; },
  dispose(){ ['vel','dye','div','curlT','pres','raysT','raysTmp','maskT'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); },
  splat(x,y,dx,dy,c,P){ const a=rw/rh, r=P.radius/100*(a>1?a:1);
    pass(this.p.splat,{uTarget:this.vel.read,aspectRatio:a,point:[x,y],color:[dx,dy,0],radius:r},this.vel.write); this.vel.swap();
    pass(this.p.splat,{uTarget:this.dye.read,aspectRatio:a,point:[x,y],color:c,radius:r},this.dye.write); this.dye.swap(); },
  burst(n,P){ for(let i=0;i<n;i++){ const c=this.genColor().map(v=>v*10); this.splat(Math.random(),Math.random(),1000*(Math.random()-.5),1000*(Math.random()-.5),c,P); } },
  update(dt,t,P){ if(!this.vel||Math.abs(this.aspect-rw/rh)>.01) this.build(P); dt=Math.min(dt,.016666); gl.disable(gl.BLEND);
    if(P.colorful){ this.cTimer+=dt*P.colorSpeed; if(this.cTimer>=1){ this.cTimer%=1; this.color=this.genColor(); } }
    if(this.first){ this.burst(Math.floor(Math.random()*20)+5,P); this.first=false; }
    if(P.auto>0){ this.autoAcc+=dt*P.auto; while(this.autoAcc>=1){ this.autoAcc-=1; this.burst(P.burst,P); } }
    for(const e of this.ptrs) this.splat(e.x,e.y,e.dx*P.force,e.dy*P.force,this.color,P); this.ptrs.length=0;
    const v=this.vel, tx=v.texel, p=this.p;
    pass(p.curl,{uVelocity:v.read,texelSize:tx},this.curlT);
    pass(p.vort,{uVelocity:v.read,uCurl:this.curlT,curl:P.curl,dt,texelSize:tx},v.write); v.swap();
    pass(p.div,{uVelocity:v.read,texelSize:tx},this.div);
    pass(p.clear,{uTexture:this.pres.read,value:P.pressure},this.pres.write); this.pres.swap();
    for(let i=0;i<P.iterations;i++){ pass(p.pres,{uPressure:this.pres.read,uDivergence:this.div,texelSize:tx},this.pres.write); this.pres.swap(); }
    pass(p.grad,{uPressure:this.pres.read,uVelocity:v.read,texelSize:tx},v.write); v.swap();
    pass(p.advect,{uVelocity:v.read,uSource:v.read,texelSize:tx,dt,dissipation:P.velDiss},v.write); v.swap();
    pass(p.advect,{uVelocity:v.read,uSource:this.dye.read,texelSize:tx,dt,dissipation:P.densDiss},this.dye.write); this.dye.swap(); },
  render(out,P){ if(!this.vel) this.build(P); gl.disable(gl.BLEND);
    if(P.sunrays){ pass(this.p.mask,{uTexture:this.dye.read},this.maskT); pass(this.p.rays,{uTexture:this.maskT,weight:P.sunWeight},this.raysT);
      pass(this.p.blur,{uTexture:this.raysT,texelSize:[this.raysT.texel[0],0]},this.raysTmp); pass(this.p.blur,{uTexture:this.raysTmp,texelSize:[0,this.raysT.texel[1]]},this.raysT); }
    pass(this.p.show,{uTexture:this.dye.read,uSunrays:this.raysT,uShade:P.shading?1:0,uRays:P.sunrays?1:0,uBright:P.bright,uBack:hex2lin(P.back),texelSize:this.dye.texel},out); },
  pointer(e){ if(!e.first) this.ptrs.push(e); else this.color=this.genColor(); }
};
