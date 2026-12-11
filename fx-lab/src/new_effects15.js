/* =====================================================================
   83 — Screen-Space Pack: HBAO · SSR + temporal filter · Fresnel rim
   (Freestyle-style Sharpen / Vibrance live in the shared post chain.)
   Pipeline — everything after the G-buffer reads only screen buffers:
   1 G-buffer (MRT): direct light + linear distance | world normal + F0 | ambient + roughness
   2 HBAO via the shared FXR.hbao (after Bavoil & Sainz / NVIDIA HBAO+): per pixel, D screen-space directions,
     S steps each, track the max horizon elevation against the normal, distance falloff,
     per-pixel rotation → 2-pass depth-aware bilateral blur → multiplies ambient only
   3 SSR: reflect the view ray, march in world space, project each step to the
     screen and test against the depth buffer, binary refine; jittered stride +
     roughness cone → temporal accumulation with reprojection and 3×3 neighbourhood clamp
   4 Fresnel: Schlick weighting of reflections + optional rim glow (N·V)
   ===================================================================== */
const SSP_SCENE=`
  float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
  float sdCap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
  float map(vec3 p,out int m){ m=0; float d=p.y;
    float w=p.z+4.; if(w<d){d=w;m=1;}
    vec3 q=p; q.x=abs(q.x)-3.2; float pl=sdBox(q-vec3(0.,1.6,-2.4),vec3(.28,1.6,.28)); if(pl<d){d=pl;m=2;}
    float st=min(sdBox(p-vec3(-2.,.2,-3.3),vec3(.9,.2,.7)),min(sdBox(p-vec3(-2.2,.6,-3.6),vec3(.7,.2,.4)),sdBox(p-vec3(-2.4,1.,-3.85),vec3(.5,.2,.15)))); if(st<d){d=st;m=3;}
    float cr=sdBox(p-vec3(2.3,.35,-2.9),vec3(.35))-.02; if(cr<d){d=cr;m=3;}
    float s1=length(p-vec3(.7,.75,-1.))-.75; if(s1<d){d=s1;m=4;}
    float s2=length(p-vec3(-1.,.45,.2))-.45; if(s2<d){d=s2;m=5;}
    vec3 tq=p-vec3(2.,.62,.3); float to=length(vec2(length(tq.xy)-.45,tq.z))-.15; if(to<d){d=to;m=6;}
    float ring=length(vec2(length(p.xy-vec2(-1.2,2.5))-.55,p.z+3.93))-.045; if(ring<d){d=ring;m=7;}
    float z1=min(sdCap(p,vec3(.6,2.1,-3.93),vec3(1.,2.9,-3.93),.045),min(sdCap(p,vec3(1.,2.9,-3.93),vec3(1.4,2.1,-3.93),.045),sdCap(p,vec3(1.4,2.1,-3.93),vec3(1.8,2.9,-3.93),.045)));
    if(z1<d){d=z1;m=8;}
    return d; }`;
const ScreenSpace = {
  id:'screenspace', name:'Screen-Space Pack', tag:'HBAO+ · SSR + temporal · Fresnel · Freestyle post',
  blurb:'Low-cost screen-space techniques on one wet neon street corner. HBAO reads only the depth/normal buffer to darken corners, steps and contact points; screen-space reflections march the depth buffer for puddle and chrome reflections, cleaned by a temporal filter; Fresnel weights the reflections and can add a rim glow. Sharpen (CAS) and Vibrance are in the Post · Color panel for every effect. Use View to see each buffer or a split before/after. Drag to orbit.',
  schema:{
    View:{ view:{v:'Final',options:['Final','Split: off | on','AO buffer','Reflections only','Normals','Depth'],label:'View'} },
    HBAO:{ ao:[1,0,1,1,'HBAO on'], aoRadius:[.9,.05,2,.01,'Radius (m)'], aoStrength:[2.6,0,6,.05,'Strength'], aoDirs:[6,2,12,1,'Directions'], aoSteps:[4,2,8,1,'Steps / dir'], aoBias:[.08,0,.4,.01,'Angle bias'], aoBlur:[1,0,1,1,'Bilateral blur'] },
    SSR:{ ssr:[1,0,1,1,'SSR on'], ssrSteps:[40,8,96,1,'March steps'], ssrDist:[10,1,25,.1,'Max distance'], ssrThick:[.35,.02,2,.01,'Thickness'], ssrI:[1,0,2,.01,'Intensity'],
      temporal:[1,0,1,1,'Temporal filter'], tBlend:[.12,.02,1,.01,'History blend'], roughMul:[1,0,3,.05,'Roughness spread'], puddles:[.55,0,1,.01,'Puddles'], rain:[.5,0,2,.01,'Rain ripples'] },
    Fresnel:{ rimI:[0,0,4,.05,'Rim glow'], rimPow:[3,.5,8,.1,'Rim falloff'], rimCol:'#59d7ff' },
    Scene:{ neonA:'#ff3aa8', neonB:'#3ae0ff', neonI:[3,0,10,.1,'Neon intensity'], moonI:[.6,0,3,.01,'Moonlight'], ambient:[.55,0,2,.01,'Ambient (sky)'], skyTop:'#0c1030', skyBot:'#3a2850',
      quality:{v:.7,min:.3,max:1,step:.05,label:'Resolution'}, camDist:[6.2,2.5,35,.05,'Camera dist.'], orbit:[.25,-1.4,1.4,.01,'Orbit'], camHeight:[1.5,.3,5,.01,'Camera height'], autoOrbit:[.06,0,.3,.005,'Auto orbit'] }
  },
  postDefaults:{bloom:.7,bloomThresh:1.1,vignette:.3,grain:.012,sharpen:.35,vibrance:.15},
  presets:{ 'Neon street (all on)':{}, 'Before / after split':{view:'Split: off | on'}, 'AO buffer':{view:'AO buffer'},
    'Reflections only':{view:'Reflections only'}, 'Mirror puddles':{puddles:1,rain:0,roughMul:.3},
    'Energy rim (Fresnel)':{rimI:1.6,rimPow:2.5}, 'No temporal (noisy SSR)':{temporal:0,roughMul:1.5},
    'Daylight AO study':{skyTop:'#6a8ac8',skyBot:'#d8dce2',ambient:1.3,neonI:.5,moonI:2,puddles:.2,view:'Split: off | on',post:{bloom:.2,vibrance:0}} },
  init(){
    const HDR=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv;
      ${NOISE}
      uniform vec3 uRo,uF,uR,uU; uniform float uAspect,uZoom,uTime,uFrame;
      vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
      vec2 toUV(vec3 p,out float z){ vec3 v=p-uRo; z=dot(v,uF); vec2 q=vec2(dot(v,uR),dot(v,uU))/max(z,1e-4)*uZoom; return vec2(q.x/uAspect,q.y)*.5+.5; }`;
    this.p={
      gbuf:program(HDR+`
        uniform vec3 uL,uMoon,uSkyT,uSkyB,uNA,uNB; uniform float uAmb,uNeon,uPud,uRain;
        layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
        ${SSP_SCENE}
        float softSh(vec3 p,vec3 l){ float r=1., t=.03; for(int i=0;i<40;i++){ int k; float h=map(p+l*t,k); r=min(r,10.*h/t); t+=clamp(h,.02,.3); if(r<.01||t>12.) break; } return clamp(r,0.,1.); }
        vec3 sky(vec3 rd){ return mix(uSkyB,uSkyT,smoothstep(-.1,.6,rd.y)); }
        void main(){ vec3 ro=uRo, rd=rayDir(vUv); float t=0.; int m=0; bool hit=false;
          for(int i=0;i<140;i++){ float h=map(ro+rd*t,m); if(h<.0006*t+.0004){hit=true;break;} t+=h; if(t>60.) break; }
          if(!hit){ o0=vec4(sky(rd),6e4); o1=vec4(0.,0.,0.,0.); o2=vec4(0.,0.,0.,1.); return; }
          vec3 p=ro+rd*t; vec2 e=vec2(.0012,-.0012); int k;
          vec3 n=normalize(e.xyy*map(p+e.xyy,k)+e.yyx*map(p+e.yyx,k)+e.yxy*map(p+e.yxy,k)+e.xxx*map(p+e.xxx,k));
          vec3 alb=vec3(.5); float F0=.04, rough=.5; vec3 emis=vec3(0.);
          if(m==0){ vec2 g=floor(p.xz*1.25); float tile=.75+.25*hash(vec3(g,3.)); float grout=smoothstep(.46,.5,max(abs(fract(p.x*1.25)-.5),abs(fract(p.z*1.25)-.5)));
            alb=vec3(.16,.15,.15)*tile*(1.-.5*grout); float pud=smoothstep(.5,.56,fbm(vec3(p.xz*.55,0.),4)+uPud*.45-.25);
            F0=mix(.06,.6,pud); rough=mix(.35,.02,pud); alb*=1.-.6*pud;
            if(pud>.1&&uRain>0.){ vec2 rp=p.xz*2.; vec2 c=floor(rp); vec2 dn=vec2(0.);
              for(int j=0;j<4;j++){ vec2 cc=c+vec2(j&1,j>>1); float ph=fract(uTime*.7+hash(vec3(cc,9.))); vec2 off=rp-cc-vec2(hash(vec3(cc,1.)),hash(vec3(cc,2.)));
                float r=length(off), w=sin((r-ph*.9)*40.)*exp(-pow((r-ph*.9)*6.,2.))*(1.-ph); dn+=off/max(r,1e-3)*w; }
              n=normalize(n+vec3(dn.x,0.,dn.y)*.12*uRain*pud); } }
          else if(m==1){ vec2 b=vec2(p.x*2.,p.y*4.); b.x+=step(1.,mod(floor(b.y),2.))*.5; vec2 f=abs(fract(b)-.5); alb=vec3(.22,.13,.11)*(.75+.25*hash(vec3(floor(b),5.)))*(1.-.6*smoothstep(.42,.48,max(f.x*.98,f.y))); F0=.03; rough=.8; }
          else if(m==2){ alb=vec3(.42,.42,.44); F0=.04; rough=.6; }
          else if(m==3){ alb=vec3(.36,.34,.32); F0=.04; rough=.7; }
          else if(m==4){ alb=vec3(.02); F0=.92; rough=.03; }
          else if(m==5){ alb=vec3(.55,.04,.05); F0=.06; rough=.12; }
          else if(m==6){ alb=vec3(.05,.035,.01); F0=.85; rough=.18; }
          else if(m==7){ emis=uNA*uNeon*2.; alb=vec3(0.); }
          else { emis=uNB*uNeon*2.; alb=vec3(0.); }
          // direct: moon (soft shadow) + two neon area lights approximated as points
          vec3 dl=uMoon*max(dot(n,uL),0.)*softSh(p+n*.01,uL);
          vec3 a1=vec3(-1.2,2.5,-3.7), a2=vec3(1.2,2.5,-3.7);
          vec3 l1=a1-p, l2=a2-p; dl+=uNA*uNeon*max(dot(n,normalize(l1)),0.)/(1.+dot(l1,l1)*1.2)*.9+uNB*uNeon*max(dot(n,normalize(l2)),0.)/(1.+dot(l2,l2)*1.2)*.9;
          vec3 direct=alb*dl*(1.-F0*.5)+emis;
          vec3 amb=alb*mix(uSkyB,uSkyT,n.y*.5+.5)*uAmb*1.6;
          o0=vec4(direct,t); o1=vec4(n,F0); o2=vec4(amb,rough); }`),
      lit:program(HDR+`uniform sampler2D uG0,uG2,uAO; uniform float uUseAO; out vec4 o;
        void main(){ vec4 g0=texture(uG0,vUv); float ao=mix(1.,texture(uAO,vUv).r,uUseAO); o=vec4(g0.rgb+texture(uG2,vUv).rgb*ao,1.); }`),
      ssr:program(HDR+`uniform sampler2D uG0,uG1,uG2,uLit; uniform float uSteps,uDist,uThick,uRoughM; uniform vec3 uSkyT,uSkyB; out vec4 o;
        vec3 sky(vec3 rd){ return mix(uSkyB,uSkyT,smoothstep(-.1,.6,rd.y)); }
        void main(){ vec4 g0=texture(uG0,vUv), g1=texture(uG1,vUv); float rough=texture(uG2,vUv).a*uRoughM;
          if(g0.a>5e4||g1.a<.05){ o=vec4(0.); return; }
          vec3 V=rayDir(vUv), P=uRo+V*g0.a, N=g1.xyz;
          vec3 h3=vec3(hash(vec3(gl_FragCoord.xy,uFrame)),hash(vec3(gl_FragCoord.yx,uFrame+3.1)),hash(vec3(gl_FragCoord.xy*.7,uFrame+7.7)))-.5;
          vec3 R=normalize(reflect(V,N)+h3*rough*.55); if(dot(R,N)<0.) R=reflect(R,N);
          float stepL=uDist/uSteps, t=stepL*(.2+.8*h3.x+.5), hitT=-1.; vec2 huv;
          for(int i=0;i<96;i++){ if(float(i)>=uSteps) break; vec3 q=P+N*.02+R*t; float z; vec2 uv=toUV(q,z); if(z<.05||any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) break;
            float sd=texture(uG0,uv).a, qd=length(q-uRo);
            if(qd>sd+.01&&qd<sd+uThick+t*.04){ // binary refine
              float a=t-stepL, b=t; for(int k=0;k<5;k++){ float mid=(a+b)*.5; vec3 qm=P+N*.02+R*mid; float zm; vec2 um=toUV(qm,zm); if(length(qm-uRo)>texture(uG0,um).a+.01) b=mid; else a=mid; }
              vec3 qh=P+N*.02+R*b; float zh; huv=toUV(qh,zh); hitT=b; break; }
            t+=stepL*(1.+t*.06); }
          vec3 col; float conf;
          if(hitT>0.){ vec2 e=smoothstep(0.,.08,huv)*smoothstep(1.,.92,huv); conf=e.x*e.y*(1.-smoothstep(uDist*.6,uDist,hitT)); col=texture(uLit,huv).rgb; col=mix(sky(R),col,conf); conf=1.; }
          else { col=sky(R); conf=1.; }
          o=vec4(col,conf); }`),
      temporal:program(HDR+`uniform sampler2D uCur,uHist,uG0; uniform vec3 uPRo,uPF,uPR,uPU; uniform float uBlend,uOn,uValid; out vec4 o;
        void main(){ vec4 c=texture(uCur,vUv); if(uOn<.5||uValid<.5){ o=c; return; }
          float t=texture(uG0,vUv).a; if(t>5e4){ o=c; return; } vec3 P=uRo+rayDir(vUv)*t, v=P-uPRo; float z=dot(v,uPF);
          vec2 pu=vec2(dot(v,uPR)/uAspect,dot(v,uPU))/max(z,1e-4)*uZoom*.5+.5;
          if(z<.05||any(lessThan(pu,vec2(0)))||any(greaterThan(pu,vec2(1)))){ o=c; return; }
          vec2 tx=1./vec2(textureSize(uCur,0)); vec4 mn=c, mx=c;
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec4 s=texture(uCur,vUv+vec2(x,y)*tx); mn=min(mn,s); mx=max(mx,s); }
          vec4 h=clamp(texture(uHist,pu),mn,mx); o=mix(h,c,uBlend); }`),
      final:program(HDR+`uniform sampler2D uLit,uRef,uG0,uG1,uG2,uAO; uniform float uView,uSSR,uSSRI,uRimI,uRimP,uAOon; uniform vec3 uRim; out vec4 o;
        vec3 shade(vec2 uv,bool on){ vec4 g0=texture(uG0,uv), g1=texture(uG1,uv); vec3 base=on?texture(uLit,uv).rgb:g0.rgb+texture(uG2,uv).rgb;
          if(g0.a>5e4) return g0.rgb; vec3 V=rayDir(uv), N=g1.xyz; float nv=max(dot(N,-V),0.);
          float F=g1.a+(1.-g1.a)*pow(1.-nv,5.)*mix(1.,.25,texture(uG2,uv).a);
          vec3 c=base; if(on&&uSSR>.5){ vec4 r=texture(uRef,uv); c=c*(1.-F*.6*step(.05,g1.a))+r.rgb*F*uSSRI*step(.05,g1.a); }
          if(on&&uRimI>0.&&g1.a>.05&&g0.a<5e4&&abs(N.y)<.98) c+=uRim*pow(1.-nv,uRimP)*uRimI;
          return c; }
        void main(){ int v=int(uView+.5); vec3 c;
          if(v==0) c=shade(vUv,true);
          else if(v==1){ bool on=vUv.x>.5; c=shade(vUv,on); c=mix(c,vec3(1.),(1.-smoothstep(.5,1.5,abs(vUv.x-.5)*float(textureSize(uG0,0).x)))*.8); }
          else if(v==2) c=vec3(texture(uAO,vUv).r)*.8;
          else if(v==3){ vec4 g1=texture(uG1,vUv); c=texture(uRef,vUv).rgb*step(.05,g1.a); }
          else if(v==4) c=texture(uG1,vUv).xyz*.5+.5;
          else { float t=texture(uG0,vUv).a; c=vec3(exp(-t*.12)); }
          o=vec4(c,1.); }`)
    };
  },
  mrt(w,h){ const T=[fbo(w,h,{fmt:FULL,filter:gl.NEAREST}),fbo(w,h,{filter:gl.NEAREST}),fbo(w,h,{filter:gl.NEAREST})], fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    T.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t.tex,0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); return {T,fb,w,h}; },
  build(){ this.dispose(); this.ow=0; this.frame=0; },
  sized(out){ if(this.ow===out.w&&this.oh===out.h) return; this.dispose();
    const w=out.w,h=out.h; this.g=this.mrt(w,h); this.aoA=fbo(w,h); this.aoB=fbo(w,h); this.litF=fbo(w,h); this.ssrF=fbo(w,h); this.hist=dfbo(w,h); this.ow=w; this.oh=h; this.valid=false; },
  dispose(){ if(this.g){ this.g.T.forEach(t=>t.dispose()); gl.deleteFramebuffer(this.g.fb); this.g=null; } ['aoA','aoB','litF','ssrF','hist'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); this.ow=0; },
  render(out,P,t){
    this.sized(out); this.frame=(this.frame+1)%1000;
    const a=P.orbit+Math.sin(t*P.autoOrbit*4)*.45*(P.autoOrbit>0?1:0), ta=[0,.9,-1.2], eye=[ta[0]+Math.sin(a)*P.camDist,P.camHeight,ta[2]+Math.cos(a)*P.camDist];
    const cam=camBasis(eye,ta); this.cam=cam; const z=1.7;
    const C={uRo:eye,uF:cam.f,uR:cam.r,uU:cam.u,uAspect:out.w/out.h,uZoom:z,uTime:t,uFrame:this.frame};
    const g=this.g, T=g.T, sk={uSkyT:hex2lin(P.skyTop),uSkyB:hex2lin(P.skyBot)};
    pass(this.p.gbuf,{...C,...sk,uL:V3.nrm([.5,.8,.35]),uMoon:[.55*P.moonI,.62*P.moonI,.85*P.moonI],uNA:hex2lin(P.neonA),uNB:hex2lin(P.neonB),uNeon:P.neonI,uAmb:P.ambient,uPud:P.puddles,uRain:P.rain},g);
    // HBAO from the shared FXR library (normals in T[1].xyz, distance in T[0].a)
    FXR.hbao.run({nTex:T[1],dTex:T[0],camU:FXR.camU(eye,cam,z,out.w/out.h),dst:this.aoA,tmp:this.aoB,radius:P.aoRadius,strength:P.aoStrength,bias:P.aoBias,dirs:P.aoDirs,steps:P.aoSteps,blur:P.aoBlur>.5});
    pass(this.p.lit,{...C,uG0:T[0],uG2:T[2],uAO:this.aoA,uUseAO:P.ao},this.litF);
    if(P.ssr>.5){
      pass(this.p.ssr,{...C,...sk,uG0:T[0],uG1:T[1],uG2:T[2],uLit:this.litF,uSteps:P.ssrSteps,uDist:P.ssrDist,uThick:P.ssrThick,uRoughM:P.roughMul},this.ssrF);
      const pc=this.prevCam||cam;
      pass(this.p.temporal,{...C,uCur:this.ssrF,uHist:this.hist.read,uG0:T[0],uPRo:pc.ro,uPF:pc.f,uPR:pc.r,uPU:pc.u,uBlend:P.tBlend,uOn:P.temporal,uValid:this.valid?1:0},this.hist.write);
      this.hist.swap(); this.valid=true;
    } else this.valid=false;
    this.prevCam=cam;
    const views=['Final','Split: off | on','AO buffer','Reflections only','Normals','Depth'];
    pass(this.p.final,{...C,uLit:this.litF,uRef:this.hist.read,uG0:T[0],uG1:T[1],uG2:T[2],uAO:this.aoA,uView:views.indexOf(P.view),uSSR:P.ssr,uSSRI:P.ssrI,uRimI:P.rimI,uRimP:P.rimPow,uRim:hex2lin(P.rimCol),uAOon:P.ao},out);
  },
  light(){ return this.cam?camProject(this.cam,[0,2.5,-3.9],1.7):[.5,.7]; },
  pointer(e,P){ P.orbit=clamp(P.orbit-e.dx*3,-1.4,1.4); P.camHeight=clamp(P.camHeight-e.dy*4,.3,5); return ['orbit','camHeight']; }
};
