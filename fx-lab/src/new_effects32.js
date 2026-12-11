/* =====================================================================
   Lava Lake (fluid) — lava driven by a GPU grid fluid solver (the Fluid Fire & Smoke approach,
   GPU Gems ch.38: semi-Lagrangian advection → forces → divergence → Jacobi pressure → projection),
   with the crust TEXTURE CAST ON TOP by texture advection: two UV fields are advected by the
   simulated velocity and reset half a period apart, and the crust (Voronoi plates + cracks) is sampled
   through both and cross-faded (flow-map blending), so plates stretch, shear and swirl with the flow
   without ever smearing out. A temperature field is advected too: hot sources (vents, a molten word
   cast into the lake, or your finger) heat it, it cools over time, and cool lava grows crust.
   Rendered on the quarksFX ground plane inside a ray-marched crater, with three-nebula embers,
   smoke and splashes.
   ===================================================================== */
const LavaFluid=nebulaFX({ id:'lava_fluid', name:'Lava Lake (fluid)', tag:'fluid-sim lava · advected crust texture · text casting',
  blurb:'A crater lake of lava driven by a real grid fluid simulation. The crust texture is cast on top and advected by the simulated flow — two copies of it ride the velocity field and are cross-faded as they reset, so the plates stretch, shear and swirl with the currents without smearing. Temperature is simulated too: vents and your finger pour in heat, Text mode casts a molten word into the lake that then drifts, deforms and cools into crust. Drag on the lava to stir it.',
  fieldName:'Lava', field:{ source:{v:'Vents + text',options:['Vents','Text cast','Vents + text'],label:'Heat source'}, word:{v:'LAVA',options:['LAVA','MOLTEN','FX LAB','FIRE','MAGMA'],label:'Cast word'},
    swirl:[.25,-1,1,.01,'Swirl'], turb:[.35,0,1.5,.01,'Turbulence'], cool:[.22,0,.8,.005,'Cooling'], crust:[1,0,2,.01,'Crust'], plate:[14,3,30,.1,'Plate density'], heat:[1,.3,3,.01,'Glow'],
    simSpeed:[1,0,3,.01,'Flow speed'], hot:'#fff2b0', mid:'#ff5a10', cool2:'#3a0602' },
  build:(P,self)=>{ const s=new NEB.System();
    s.add(nE([[3,5],[.03,.05]],[NI.Mass(1),NI.Life(2,4),NI.Radius(2,5),NI.Position(NZ.Disc(0,8,0,420)),NI.Velocity(NS(40,90),[0,1,0],20)],[NB.Color('#ffd27a','#ff3000'),NB.Alpha(1,0),NB.RandomDrift(12,4,12,.15),NB.Scale(1,.3)],{body:nbody('dot')}).emit());
    s.add(nE([[1,1],[.12,.2]],[NI.Mass(1),NI.Life(4,7),NI.Radius(70,120),NI.Position(NZ.Disc(0,40,0,380)),NI.Velocity(NS(25,45),[.2,1,0],15)],[NB.Color('#2a2220','#0c0a0a'),NB.Alpha(.35,0),NB.Scale(.6,1.8),NB.Rotate(0,0,NS(-.5,.5))],{body:nbody('k:smoke_07',{blend:1}),order:-1}).emit());
    self.splash=nE([[40,60],[.01,.01]],[NI.Mass(1),NI.Life(.7,1.4),NI.Radius(5,10),NI.Velocity(NS(150,380),[0,1,0],30)],[NB.Color('#fff0a0','#ff2a00'),NB.Alpha(1,0),NB.Scale(1,.35),NB.Gravity(4)],{body:nbody('dot')}); s.add(self.splash);
    self.sim=null; self.simT=0; self.textT=-99; self.nextSplash=1; return s; },
  anim:(self,P,h,T)=>{ self.simDt=h; self.T=T; if(T>self.nextSplash&&P.source!=='Text cast'){ const v=LAVA_VENTS[Math.floor(Math.random()*LAVA_VENTS.length)]; self.splash.pos=[(v[0]-.5)*900,0,(v[1]-.5)*900]; self.splash.emit(1); self.nextSplash=T+.8+Math.random()*1.6; } },
  uniforms:(self,P)=>{ lavaSim(self,P); const S=self.sim; return {uTT:S.T.read,uUA:S.UA.read,uUB:S.UB.read,uPh:self.ph||0,uHeat:P.heat,uCrust:P.crust,uPlate:P.plate,uHot:hex2lin(P.hot),uMid:hex2lin(P.mid),uCool:hex2lin(P.cool2),uL:4.5}; },
  pointer:(self,e)=>{ const r=self.ray(e); if(r.rd[1]>=0) return null; const t=-r.ro[1]/r.rd[1], x=r.ro[0]+r.rd[0]*t, z=r.ro[2]+r.rd[2]*t; if(Math.hypot(x,z)>4.4) return; /* outside the lake: orbit */
    const uv=[x/9+.5,z/9+.5]; self.stir={uv,d:self.lastStir?[uv[0]-self.lastStir[0],uv[1]-self.lastStir[1]]:[0,0]}; self.lastStir=uv; return null; },
  pointerUp:self=>{ self.lastStir=null; },
  sceneGLSL:WB_LIB+`#define QKGROUND
#define QKEXTRA
  uniform sampler2D uTT,uUA,uUB; uniform float uPh,uHeat,uCrust,uPlate,uL; uniform vec3 uHot,uMid,uCool;
  vec3 ramp(float t){ t=clamp(t,0.,1.); return t<.5?mix(uCool,uMid,t*2.):mix(uMid,uHot,(t-.5)*2.); }
  vec3 vorP(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g+vec2(wbH(vec3(i+g,1.)),wbH(vec3(i+g,7.)))-f; float d=dot(r,r);
      if(d<d1){ d2=d1; d1=d; id=wbH(vec3(i+g,3.)); } else if(d<d2) d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
  /* the crust texture, sampled through one advected UV set */
  vec4 crustTex(vec2 c){ vec3 v=vorP(c*uPlate); float crack=1.-smoothstep(0.,.08,v.y-v.x); float rough=wbN3(vec3(c*uPlate*6.,v.z*9.)); return vec4(crack,rough,v.z,0.); }
  vec3 lavaAt(vec3 p){ vec2 uv=p.xz/(2.*uL)*.5+.5; float T=texture(uTT,uv).r;
    float fa=fract(uPh), fb=fract(uPh+.5), wa=1.-abs(1.-2.*fa); vec4 ca=crustTex(texture(uUA,uv).rg), cb=crustTex(texture(uUB,uv).rg); vec4 cr=mix(cb,ca,wa);
    float crustAmt=clamp((.75-T)*1.8*uCrust+(cr.z-.5)*.4,0.,1.); vec3 molten=ramp(.45+T*.6)*uHeat*(1.2+.4*cr.y);
    vec3 plate=vec3(.05,.035,.03)*(.6+.8*cr.y)+ramp(.3)*.12*uHeat; vec3 col=mix(molten,plate,crustAmt*(1.-cr.x)); col+=ramp(.6+T*.4)*cr.x*crustAmt*uHeat*1.4; return col; }
  vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ return lavaAt(p); }
  float rimH(vec2 q){ float r=length(q); return smoothstep(4.3,5.6,r)*1.6+smoothstep(9.,18.,r)*4.*wbF(vec3(q*.15,1.))+(wbF(vec3(q*1.2,0.))-.5)*.45*smoothstep(4.2,4.8,r)-.04; }
  void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ float t=.05; bool hit=false; for(int i=0;i<100;i++){ vec3 p=ro+rd*t; float d=(p.y-rimH(p.xz))*.5; if(d<.002*t){ hit=true; break; } t+=d; if(t>min(dist,80.)) break; }
    if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.02,0.); vec3 n=normalize(vec3(rimH(p.xz-e.xy)-rimH(p.xz+e.xy),2.*e.x,rimH(p.xz-e.yx)-rimH(p.xz+e.yx)));
      vec3 rock=mix(vec3(.05,.045,.045),vec3(.13,.11,.1),wbF(vec3(p.xz*2.,p.y)))*(.8+.4*n.y); vec3 col=rock*(max(dot(n,normalize(vec3(-.4,.6,.3))),0.)*.3+.08);
      float r=length(p.xz); col+=rock*ramp(.75)*uHeat*2.*exp(-max(p.y,0.)*1.4)*smoothstep(6.,4.4,r)*max(dot(n,normalize(vec3(-p.x,0.,-p.z)+vec3(0.,.3,0.))),0.);
      col+=ramp(.9)*uHeat*smoothstep(.1,0.,p.y)*.6; c=mix(col,vec3(.05,.02,.012),1.-exp(-t*.015)); dist=t; }
    else if(dist>70.) c=mix(vec3(.02,.015,.02),vec3(.3,.08,.03),pow(clamp(1.-abs(rd.y)*3.,0.,1.),3.)); }`,
  camDist:9.5, camHeight:5.2, orbit:.5, autoOrbit:.01, target:[0,0,0], groundY:0, bgTop:'#050304', bgBottom:'#1a0a06', ground:'#000000', noBlend:true, post:{bloom:.8,bloomThresh:1.2,haze:.008,vignette:.4,exposure:.8,contrast:1.1},
  presets:{ 'Lava lake':{}, 'Molten word':{source:'Text cast',cool:.08}, 'Whirlpool':{swirl:.9,turb:.2}, 'Crusting over':{cool:.35,crust:1.6}, 'Fresh & runny':{cool:.04,crust:.4,turb:.8,simSpeed:1.6} } });
const LAVA_VENTS=[[.32,.4],[.66,.3],[.55,.7],[.25,.68]];
/* river domain shared with Lava Flow: the sim square maps to 28 × 14 m around the meandering channel */
const LAVA_RIVER=`const vec2 RIV=vec2(28.,14.); float rivC(float x){ return sin(x*.22)*1.4+sin(x*.07+1.)*1.2; } float rivD(float x){ return .308*cos(x*.22)+.084*cos(x*.07+1.); } float rivMask(vec2 w){ return smoothstep(2.25,1.75,abs(w.y-rivC(w.x))); }`;
/* ---- the fluid solver (sim grid 128², temperature + crust UVs 256²) ---- */
function lavaSim(self,P){ if(!self.sim){ const N=128, M=256, df=(w)=>dfbo(w,w,{fmt:HALF});
    const A=s=>frag(`uniform sampler2D uSrc,uVel; uniform float uDt,uDiss; uniform vec2 uTx; ${s}`);
    self.sim={N,M,V:df(N),Pr:df(N),Dv:fbo(N,N,{fmt:HALF}),T:df(M),UA:df(M),UB:df(M),txt:null,
      adv:A(`uniform int uReset; void main(){ if(uReset==1){ o=vec4(vUv,0.,1.); return; } vec2 v=texture(uVel,vUv).xy; o=texture(uSrc,vUv-uDt*v)*uDiss; }`),
      force:frag(`uniform sampler2D uSrc; uniform float uDt,uSwirl,uTurb,uT,uFlow; uniform int uRiver; uniform vec4 uStir; uniform float uVentOn; ${LAVA_RIVER} const vec2 VENTS[4]=vec2[4](vec2(.32,.4),vec2(.66,.3),vec2(.55,.7),vec2(.25,.68));
        vec2 curl(vec2 p){ float e=.01; float n1=fbm(vec3(p+vec2(0,e),uT*.05),3), n2=fbm(vec3(p-vec2(0,e),uT*.05),3), n3=fbm(vec3(p+vec2(e,0),uT*.05),3), n4=fbm(vec3(p-vec2(e,0),uT*.05),3); return vec2(n1-n2,-(n3-n4))/(2.*e); }
        void main(){ vec2 v=texture(uSrc,vUv).xy, q=vUv-.5; float r=length(q);
          if(uRiver==1){ vec2 w=(vUv-.5)*RIV, ds=vUv-uStir.xy; float m=rivMask(w), cw=abs(w.y-rivC(w.x)); vec2 dir=normalize(vec2(1.,rivD(w.x)));
            vec2 tgt=dir*uFlow*(.35+.65*clamp(1.-cw*cw/4.,0.,1.))/RIV; v=mix(v,tgt,1.-exp(-uDt*2.5)); v+=curl(vUv*vec2(6.,3.))*uTurb*uDt*.02; v+=uStir.zw*exp(-dot(ds,ds)/.0008)*8.; o=vec4(v*m,0.,1.); return; } v+=vec2(-q.y,q.x)*uSwirl*uDt*.6*smoothstep(.5,.2,r); v+=curl(vUv*3.)*uTurb*uDt*.02;
          for(int i=0;i<4;i++){ vec2 d=vUv-VENTS[i]; v+=d/max(length(d),.01)*exp(-dot(d,d)/.0015)*uDt*.25*uVentOn; }
          vec2 ds=vUv-uStir.xy; v+=uStir.zw*exp(-dot(ds,ds)/.0012)*8.; v*=smoothstep(.5,.44,r); o=vec4(v,0.,1.); }`),
      div:frag(`uniform sampler2D uVel; uniform vec2 uTx; void main(){ float L=texture(uVel,vUv-vec2(uTx.x,0)).x, R=texture(uVel,vUv+vec2(uTx.x,0)).x, B=texture(uVel,vUv-vec2(0,uTx.y)).y, T=texture(uVel,vUv+vec2(0,uTx.y)).y; o=vec4(.5*(R-L+T-B),0,0,1); }`),
      jac:frag(`uniform sampler2D uP,uDv; uniform vec2 uTx; void main(){ float L=texture(uP,vUv-vec2(uTx.x,0)).x, R=texture(uP,vUv+vec2(uTx.x,0)).x, B=texture(uP,vUv-vec2(0,uTx.y)).x, T=texture(uP,vUv+vec2(0,uTx.y)).x; o=vec4((L+R+B+T-texture(uDv,vUv).x)*.25,0,0,1); }`),
      grad:frag(`uniform sampler2D uP,uVel; uniform vec2 uTx; void main(){ float L=texture(uP,vUv-vec2(uTx.x,0)).x, R=texture(uP,vUv+vec2(uTx.x,0)).x, B=texture(uP,vUv-vec2(0,uTx.y)).x, T=texture(uP,vUv+vec2(0,uTx.y)).x; o=vec4(texture(uVel,vUv).xy-.5*vec2(R-L,T-B),0,1); }`),
      heat:frag(`uniform sampler2D uSrc,uTxt; uniform float uDt,uCool,uVentOn,uCast,uT; uniform int uRiver; uniform vec4 uStir; ${LAVA_RIVER} const vec2 VENTS[4]=vec2[4](vec2(.32,.4),vec2(.66,.3),vec2(.55,.7),vec2(.25,.68));
        void main(){ float T=texture(uSrc,vUv).r; T*=exp(-uCool*uDt); for(int i=0;i<4;i++){ vec2 d=vUv-VENTS[i]; T+=exp(-dot(d,d)/.0009)*uDt*1.2*uVentOn*(.7+.3*sin(uT*2.+float(i)*2.)); }
          T=max(T,texture(uTxt,vec2(vUv.x,vUv.y)).r*uCast); vec2 ds=vUv-uStir.xy; T+=exp(-dot(ds,ds)/.0015)*length(uStir.zw)*40.; float r=length(vUv-.5);
          if(uRiver==1){ vec2 w=(vUv-.5)*RIV; float m=rivMask(w); T=max(T,smoothstep(-12.,-13.,w.x)*m*(.9+.1*sin(uT*3.+w.y*2.))); T+=uVentOn*smoothstep(.55,.95,fbm(vec3(w*.35,uT*.08),3))*uDt*.6*m; o=vec4(min(T,1.6)*m,0,0,1); return; }
          o=vec4(min(T,1.6)*smoothstep(.5,.45,r),0,0,1); }`),
      initT:frag(`void main(){ o=vec4(.1+.35*fbm(vec3(vUv*5.,1.),3),0,0,1); }`), initU:frag(`void main(){ o=vec4(vUv,0,1); }`) };
    const S=self.sim; pass(S.initT,{},S.T.write); S.T.swap(); pass(S.initU,{},S.UA.write); S.UA.swap(); pass(S.initU,{},S.UB.write); S.UB.swap(); self.ph=0; self.lastPh=[0,0]; }
  const S=self.sim, dt=Math.min(self.simDt||0,1/30)*P.simSpeed; if(!(dt>0)) return; const tN=[1/S.N,1/S.N];
  /* text cast: draw the word into a texture once, fade it in/out every 9 s */
  if(!S.txt||S.word!==P.word){ const cv=document.createElement('canvas'); cv.width=256; cv.height=256; const g=cv.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,256,256); g.fillStyle='#fff';
    const fs=P.word.length>5?44:64; g.font=`900 ${fs}px Impact, Arial Black, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(P.word,128,128);
    if(!S.txt) S.txt=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,S.txt); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); S.word=P.word; }
  const cyc=(self.T||0)%9, cast=P.source==='Vents'?0:(cyc<1.2?cyc/1.2:cyc<1.8?1:0)*1.1, vent=P.source==='Text cast'?0:1;
  const st=self.stir; const stir=st?[st.uv[0],st.uv[1],st.d[0],st.d[1]]:[-1,-1,0,0]; self.stir=null; const vents=new Float32Array(LAVA_VENTS.flat());
  pass(S.adv,{uSrc:S.V.read,uVel:S.V.read,uDt:dt,uDiss:.998,uTx:tN,uReset:{i:0}},S.V.write); S.V.swap();
  const riv={i:P.river?1:0}; pass(S.force,{uSrc:S.V.read,uDt:dt,uSwirl:P.swirl||0,uTurb:P.turb,uT:self.T||0,uStir:stir,uVentOn:vent,uRiver:riv,uFlow:P.flowW||0},S.V.write); S.V.swap();
  pass(S.div,{uVel:S.V.read,uTx:tN},S.Dv); for(let i=0;i<20;i++){ pass(S.jac,{uP:S.Pr.read,uDv:S.Dv,uTx:tN},S.Pr.write); S.Pr.swap(); }
  pass(S.grad,{uP:S.Pr.read,uVel:S.V.read,uTx:tN},S.V.write); S.V.swap();
  pass(S.adv,{uSrc:S.T.read,uVel:S.V.read,uDt:dt,uDiss:1,uTx:tN,uReset:{i:0}},S.T.write); S.T.swap();
  pass(S.heat,{uSrc:S.T.read,uTxt:{tex:S.txt},uDt:dt,uCool:P.cool,uVentOn:vent,uCast:cast,uT:self.T||0,uStir:stir,uRiver:riv},S.T.write); S.T.swap();
  /* crust UVs: two advected copies, reset half a period apart (flow-map cross-fade) */
  const per=4; self.ph=(self.ph+dt/per); const fa=self.ph%1, fb=(self.ph+.5)%1, ra=fa<self.lastPh[0], rb=fb<self.lastPh[1]; self.lastPh=[fa,fb];
  pass(S.adv,{uSrc:S.UA.read,uVel:S.V.read,uDt:dt,uDiss:1,uTx:tN,uReset:{i:ra?1:0}},S.UA.write); S.UA.swap();
  pass(S.adv,{uSrc:S.UB.read,uVel:S.V.read,uDt:dt,uDiss:1,uTx:tN,uReset:{i:rb?1:0}},S.UB.write); S.UB.swap();
  self.simDt=0; }
