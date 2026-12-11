/* =====================================================================
   Wand Duel — Beam Lock: the famous wand-connection duel. Two robed duelists cast at once, their
   spells meet and lock into a single crackling connection with a blazing golden junction that is
   pushed back and forth; beads of light slide along the beam toward the side being overpowered,
   golden threads burst from the junction and arch over the duelists into a cage of light, sparks
   rain down — until one side wins, the junction is driven into the loser's wand and the link
   detonates in a shockwave.
   Reused: quarksFX qkExtra ray-traced scene (figures as SDFs, beams as ray↔polyline glow with
   time-varying displacement and re-striking side bolts — the Lightning/Tesla approach), the three-nebula
   runtime for sparks, embers and the break burst (death-free one-shot bursts), QKR camera-facing
   ribbons for the golden cage arcs and beads, and point lights / ground rings from the Portals scene.
   ===================================================================== */
const DUEL_GLSL=`#define QKGROUND
#define QKEXTRA
  uniform vec3 uA,uB,uJ,uCA,uCB,uCJ,uDC; uniform float uLA,uLB,uFlash,uJI,uShock,uWob,uOn,uBrk,uDR; uniform vec2 uWin; uniform vec4 uPul;
  float dH(float n){ return fract(sin(n*91.345)*47453.21); }
  float dN(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(dH(i),dH(i+1.),f)*2.-1.; }
  float dCap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
  float dSmin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
  /* a robed duelist at x = cx facing direction f (±1 in x), wand arm extended */
  float duelist(vec3 p,float cx,float f){ vec3 q=p-vec3(cx,0.,0.); q.x*=f; float y=clamp(q.y,0.,1.42);
    float robe=max(length(q.xz*vec2(1.,1.15))-mix(.36,.17,y/1.42),max(-q.y,q.y-1.42))*.8;
    float d=dSmin(robe,length(q-vec3(.02,1.64,0.))-.13,.06); d=min(d,length(q-vec3(-.02,1.7,0.)*vec3(1,1,1))-.15+.04*smoothstep(1.6,1.9,q.y));
    d=dSmin(d,dCap(q,vec3(.05,1.38,.14),vec3(.5,1.4,.05),.065),.04); d=min(d,dCap(q,vec3(0.,1.36,-.16),vec3(.08,.95,-.2),.06));
    return d; }
  float wands(vec3 p,out int w){ float a=dCap(p,uA-normalize(uJ-uA)*.42,uA,.012), b=dCap(p,uB-normalize(uJ-uB)*.42,uB,.012); w=a<b?1:2; return min(a,b); }
  float DM(vec3 p){ return min(duelist(p,-3.2,1.),duelist(p,3.2,-1.)); }
  /* closest approach of the ray to segment ab: returns distance, writes ray t */
  float segD(vec3 ro,vec3 rd,vec3 a,vec3 b,out float tr){ vec3 ba=b-a, oa=ro-a; float bb=max(dot(ba,ba),1e-6), rb=dot(rd,ba), rdo=dot(rd,oa), bo=dot(ba,oa);
    float s=clamp((bo-rdo*rb)/max(bb-rb*rb,1e-6),0.,1.); tr=max(s*rb-rdo,0.); return length(oa+rd*tr-ba*s); }
  /* a wiggling energy beam from a toward b (len = drawn fraction), as a 14-segment polyline */
  vec3 beam(vec3 ro,vec3 rd,vec3 a,vec3 b,float len,float seed,float amp,float dist,vec3 col){ if(len<=0.) return vec3(0.);
    vec3 ax=b-a, side=normalize(cross(ax,vec3(0,1,0))), up=normalize(cross(side,ax)); vec3 acc=vec3(0.); vec3 prev=a; float best=1e9, bestT=1e9, thin=1e9;
    for(int i=1;i<=14;i++){ float s=float(i)/14.*len, env=sin(3.14159*min(s/max(len,1e-3),1.))*(.35+.65*s);
      vec3 p=a+ax*s+(side*dN(s*7.+uWob*3.1+seed)+up*dN(s*6.3-uWob*2.7+seed*3.))*amp*env; float tr; float d=segD(ro,rd,prev,p,tr); if(tr<dist&&d<best){ best=d; bestT=tr; }
      /* re-striking side bolts: jagged, flickering every 1/14 s */ float q=floor(uT*14.+seed); vec3 pb=a+ax*s+(side*(dH(q+float(i))-.5)+up*(dH(q*1.7+float(i)*3.1)-.5))*amp*2.2*env; float tb; float db=segD(ro,rd,prev+(pb-p)*.6,pb,tb); if(tb<dist) thin=min(thin,db);
      prev=p; }
    float w=.012+.006*sin(uT*40.+seed); acc+=col*(exp(-best*best/(w*w))*3.5+exp(-best*best/(w*w*30.))*.7+exp(-best*best*6.)*.08)+vec3(1.)*exp(-best*best/(w*w*.15))*2.;
    acc+=col*exp(-thin*thin/(.004*.004))*1.2*step(.5,dH(floor(uT*14.)+seed)); return acc; }
  float dmH(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
  vec2 sph(vec3 ro,vec3 rd,vec3 c,float r){ vec3 oc=ro-c; float b=dot(oc,rd), h=b*b-dot(oc,oc)+r*r; if(h<0.) return vec2(-1.); h=sqrt(h); return vec2(-b-h,-b+h); }
  vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit);
  vec3 groundCol(vec3 ro,vec3 rd){ if(rd.y>=0.) return mix(uBot,uTop,clamp(rd.y*1.5+.5,0.,1.)); float t=-ro.y/rd.y; vec3 g=ro+rd*t; vec2 gg=abs(fract(g.xz*.5)-.5);
    vec3 gc=uGround*(1.+smoothstep(.47,.5,max(gg.x,gg.y))*.5); vec3 lit=gc*(.35+.75*max(dot(vec3(0,1,0),normalize(vec3(.4,.8,.45))),0.)); return mix(qkGround(g,rd,gc,lit),mix(uBot,uTop,.5),1.-exp(-t*.012)); }
  void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){
    /* duelists + wands (silhouettes rim-lit by their beams) */
    float t=.02; bool hit=false; for(int i=0;i<90;i++){ vec3 p=ro+rd*t; int w; float d=min(DM(p),wands(p,w)); if(d<.0015*t){ hit=true; break; } t+=d; if(t>min(dist,40.)) break; }
    if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.002,0.); int w; float d0=min(DM(p),wands(p,w)); vec3 n=normalize(vec3(min(DM(p+e.xyy),wands(p+e.xyy,w))-d0,min(DM(p+e.yxy),wands(p+e.yxy,w))-d0,min(DM(p+e.yyx),wands(p+e.yyx,w))-d0));
      vec3 col=vec3(.035,.03,.04)*(.4+.6*n.y); vec3 lj=uJ-p; col+=uCJ*max(dot(n,normalize(lj)),0.)*uJI*.8/(1.+dot(lj,lj)*.6); vec3 la=uA-p, lb=uB-p;
      col+=uCA*max(dot(n,normalize(la)),0.)*uOn*.5/(1.+dot(la,la)*2.)+uCB*max(dot(n,normalize(lb)),0.)*uOn*.5/(1.+dot(lb,lb)*2.); col+=vec3(.05,.06,.09)*pow(1.-abs(dot(n,rd)),3.);
      c=col; dist=t; }
    /* pulse spheres: transparent shells expanding from the junction */
    for(int i=0;i<4;i++){ float a=uPul[i]; if(a<0.) continue; float rr=.15+a*uDR*.9; vec2 ph=sph(ro,rd,uJ,rr); for(int k=0;k<2;k++){ float tp=k==0?ph.x:ph.y; if(tp>0.&&tp<dist){ vec3 n=normalize(ro+rd*tp-uJ); float fr=pow(1.-abs(dot(n,rd)),2.5); c+=uCJ*fr*(1.-a)*(1.-a)*.9*(k==0?1.:.5); } } }
    /* the two beams, each from its wand tip to the junction */
    c+=beam(ro,rd,uA,uJ,uLA,1.3,.05,dist,uCA)+beam(ro,rd,uB,uJ,uLB,7.9,.05,dist,uCB);
    /* the golden junction: core, corona and starburst */
    vec3 w=uJ-ro; float tp=dot(w,rd); if(tp>0.&&uJI>0.){ vec3 cp=ro+rd*tp; float d=length(cp-uJ); vec3 lv=normalize(cross(rd,vec3(0,1,0))); vec2 sp=vec2(dot(cp-uJ,lv),dot(cp-uJ,cross(lv,rd)));
      float ang=atan(sp.y,sp.x), star=pow(abs(dN(ang*4.+uT*3.)),3.)*exp(-d*3.5);
      float k=(tp<dist?1.:.35)*uJI; c+=vec3(1.)*exp(-d*d/.0016)*3.*k+uCJ*(exp(-d*d/.012)*1.6+exp(-d*d/.18)*.35+star*1.2)*k; }
    c+=uCJ*uFlash*.9; }
  vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ vec3 c=lit*.5; vec3 lj=uJ-p; c+=(alb+.03)*uCJ*uJI*2.4*max(normalize(lj).y,0.)/(1.+dot(lj,lj)*.5);
    vec3 la=mix(uA,uJ,.5)-p, lb=mix(uB,uJ,.5)-p; c+=(alb+.02)*(uCA*1.2*max(normalize(la).y,0.)/(1.+dot(la,la)*.6)+uCB*1.2*max(normalize(lb).y,0.)/(1.+dot(lb,lb)*.6))*uOn;
    float r=length(p.xz-uJ.xz); c+=uCJ*exp(-pow((r-uShock*9.)/.25,2.))*(1.-uShock)*3.*step(.001,uShock); c=mix(c,c*.25,smoothstep(1.4,.3,length(p.xz-uWin))*uBrk);
    return c; }`;
const WandDuel=nebulaFX({ id:'wand_duel', name:'Wand Duel — Beam Lock', tag:'wand-connection duel · beam struggle',
  blurb:'Two robed duelists cast at the same instant and their spells lock: a red and a green beam meet in a blazing golden junction that is shoved back and forth as each side pushes. Beads of light slide along the connection toward the side being overpowered, a glass-like refraction sphere forms at the junction, bending everything seen through it, and every pulse sends a 3D ripple shell outward that warps the whole scene (beams, duelists, sparks) as it passes, together with an expanding sphere of light particles — until one side wins, drives the junction into the other\'s wand, and the link detonates in a shockwave. Endless mode keeps the lock going forever.',
  fieldName:'Duel', field:{ winner:{v:'Random',options:['Random','Left (red)','Right (green)','Endless lock'],label:'Outcome'}, push:[1,0,2.5,.01,'Struggle strength'], duelLen:[11,4,30,.1,'Lock duration (s)'],
    wobble:[1,0,3,.01,'Beam wobble'], shield:{v:'Both',options:['Refraction sphere','Gravity well','Both','None'],label:'Effect at junction'}, sphereCycle:[1.8,.6,5,.05,'Sphere grow cycle (s)'], wellR:[.45,.1,1.2,.01,'Gravity well radius'], lens:[.6,0,2,.01,'Lensing'], pull:[2,0,8,.05,'Pull'], swirlG:[2.5,0,8,.05,'Swirl'], rimCol:'#c070ff', sphereR:[.55,.2,1.5,.01,'Refraction sphere size'], refract:[1,0,3,.01,'Refraction strength'], ripple:[1.2,0,3,.01,'Ripple distortion'], rippleSpd:[3.2,.5,10,.05,'Ripple speed'], chroma:[1,0,3,.01,'Chromatic split'], pulseEvery:[1.1,.3,4,.01,'Pulse every (s)'], sparkBoost:[1,0,3,.01,'Spark boost near a wand'], domeR:[3.9,2.5,7,.05,'Pulse reach'], beads:{v:6,min:0,max:16,step:1,label:'Light beads'}, colA:'#ff2a14', colB:'#2cff4a', colJ:'#ffd36a' },
  build:(P,self)=>{ /* spark brightness is captured per particle at birth from self.k*: behaviours run last-to-first, so this multiplier sits before Color */
    const glowK=key=>({init(p){ p.tr.k=self[key]||1; },mut(p){ p.color.r*=p.tr.k; p.color.g*=p.tr.k; p.color.b*=p.tr.k; }});
    const s=new NEB.System(), J=nE([[4,6],[.012,.02]],[NI.Mass(1),NI.Life(.35,.7),NI.Radius(3,6),NI.Velocity(NS(30,90),[0,1,0],180)],[glowK('kJ'),NB.Color('#ffffff',P.colJ),NB.Alpha(1,0),NB.Scale(1,.1),NB.Vortex([0,0,0],[1,0,0],120,40)],{body:nbody('dot')});
    /* particle spheres: emitters that spawn on a sphere SHELL with radial velocity, so each burst is an expanding, fading sphere of light */
    const shellZ=R=>({pos:()=>{ const u=Math.random()*2-1, a=Math.random()*6.283, s2=Math.sqrt(1-u*u); return [s2*Math.cos(a)*R,u*R,s2*Math.sin(a)*R]; }}), radial=sp=>(e,p)=>{ const l=Math.hypot(...p.pos)||1; p.vel=p.pos.map(v=>v/l*sp); };
    self.pulses=[0,1,2,3].map(()=>{ const e=nE([[220,260],[.01,.01]],[NI.Mass(1),NI.Life(1.1,1.3),NI.Radius(3,5),NI.Position(shellZ(15)),radial(P.domeR*100*.8)],[NB.Color('#ffffff',P.colJ),NB.Alpha(.9,0),NB.Scale(1,.3)],{body:nbody('dot'),damping:.02}); s.add(e); return e; });
    self.dome=nE([[6,9],[.02,.03]],[NI.Mass(1),NI.Life(1.2,2.2),NI.Radius(3,6),NI.Position(shellZ(P.domeR*100))],[NB.Color(P.colJ,'#ffffff'),NB.Alpha(0,.9),NB.Scale(.4,1.2),NB.Vortex([0,0,0],[0,1,0],60,0,0)],{body:nbody('dot')}); s.add(self.dome); self.pulseAges=[-1,-1,-1,-1]; self.nextPulse=0;
    const tipA=nE([[3,5],[.01,.02]],[NI.Mass(1),NI.Life(.25,.5),NI.Radius(2,4),NI.Velocity(NS(40,110),[0,1,0],180)],[glowK('kA'),NB.Color('#ffffff',P.colA),NB.Alpha(1,0),NB.Scale(1,.1),NB.Gravity(1)],{body:nbody('dot')});
    const tipB=nE([[3,5],[.01,.02]],[NI.Mass(1),NI.Life(.25,.5),NI.Radius(2,4),NI.Velocity(NS(40,110),[0,1,0],180)],[glowK('kB'),NB.Color('#ffffff',P.colB),NB.Alpha(1,0),NB.Scale(1,.1),NB.Gravity(1)],{body:nbody('dot')});
    const boom=nE([[160,200],[.01,.01]],[NI.Mass(1),NI.Life(.8,1.8),NI.Radius(4,10),NI.Velocity(NS(200,700),[0,1,0],180)],[NB.Color('#ffffff',P.colJ),NB.Alpha(1,0),NB.Scale(1,.1),NB.Gravity(2.5)],{body:nbody('dot')});
    const ember=nE([[2,3],[.03,.05]],[NI.Mass(1),NI.Life(2,3.5),NI.Radius(3,6),NI.Position(NZ.Box(0,250,0,800,120,300)),NI.Velocity(NS(10,30),[0,-1,0],30)],[NB.Color(P.colJ,'#ff6a20'),NB.Alpha(.9,0),NB.RandomDrift(6,2,6,.2)],{body:nbody('dot')});
    s.add(J).add(tipA).add(tipB).add(boom).add(ember);
    /* gravity-well accretion swarm: the Gravity Well spell's field (radial pull ∝ 1+2/d plus a 1/√d swirl), swallowed at the event horizon */
    const well={init(){},mut(p,dt){ const J=self.J||[0,1.43,0], r=[J[0]*100-p.pos[0],J[1]*100-p.pos[1],J[2]*100-p.pos[2]], dm=Math.hypot(...r)/100+1e-3, P2=self.P||P;
      const tg=V3.nrm(V3.crs(r,[.2,1,.1])), pull=P2.pull*(1+2/dm)*100, sw=P2.swirlG*1.5/Math.sqrt(dm)*100;
      for(let k=0;k<3;k++){ p.acc[k]+=r[k]/(dm*100)*pull; p.vel[k]=p.vel[k]*.985+tg[k]*sw*dt*.9; } if(dm<P2.wellR*1.05) p.dead=true; }};
    self.swarm=nE([[6,9],[.012,.02]],[NI.Mass(1),NI.Life(4,6),NI.Radius(2,4),NI.Position({pos:()=>{ const u=Math.random()*2-1, a=Math.random()*6.283, R=(2.6+Math.random()*1.2)*100, sq=Math.sqrt(1-u*u); return [sq*Math.cos(a)*R,u*R*.5,sq*Math.sin(a)*R]; }})],
      [well,NB.Color(P.rimCol,'#ffffff'),NB.Alpha(.2,1)],{body:nbody('dot')}); s.add(self.swarm); Object.assign(self,{eJ:J,eA:tipA,eB:tipB,eBoom:boom,eEmber:ember,phT:0,pos:0,vel:0}); return s; },
  anim:(self,P,h,T)=>{ const L=P.duelLen, cast=.7, endless=P.winner==='Endless lock'; self.phT+=h; const t=self.phT, A0=[-3.2+.92,1.43,0], B0=[3.2-.92,1.43,0];
    if(!self.win){ self.win=P.winner==='Left (red)'?-1:P.winner==='Right (green)'?1:Math.random()<.5?-1:1; }
    let lA=0, lB=0, J=[0,1.43,0], JI=0, on=0, flash=0, shock=0, brk=0, k=0;
    /* struggle: noisy push, with the eventual winner gaining ground near the end */
    const lock=t-cast, n=Math.sin(lock*.9)*.7+Math.sin(lock*2.3+1.3)*.35+Math.sin(lock*5.1)*.12, push=-self.win /* the winner drives the junction toward the loser */, bias=endless?0:push*Math.max(0,(lock-(L-3.2))/3.2);
    if(t<cast){ k=t/cast; lA=lB=k; J=[0,1.43,0]; on=k; }
    else if(endless||lock<L){ const drive=endless?0:(lock>L-.6?(lock-(L-.6))/.6:0); self.pos=Math.max(-1,Math.min(1,n*.45*P.push+bias*1.4*P.push)); const x=self.pos*1.6+push*drive*1.9;
      J=[Math.max(-2.25,Math.min(2.25,x)),1.43+Math.sin(lock*1.7)*.06,Math.sin(lock*1.3)*.08]; lA=lB=1; JI=Math.min(1,lock*3); on=1; flash=Math.max(0,1-lock*4)*1.5; self.lockT=lock; }
    else { const bt=lock-L; brk=1; shock=Math.min(1,bt/1.6); JI=Math.max(0,1-bt*6); on=Math.max(0,1-bt*5); J=self.Jlast||J; flash=Math.max(0,1-bt*3)*2.2;
      if(!self.boomed){ self.boomed=true; self.eBoom.pos=J.map(v=>v*100); self.eBoom.emit(1); } if(bt>3){ self.phT=0; self.boomed=false; self.win=0; self.cageG=0; } }
    if(on>0&&!brk) self.Jlast=J; const sh=on*.012; const A=A0.map((v,i)=>v+(Math.random()-.5)*sh), B=B0.map((v,i)=>v+(Math.random()-.5)*sh);
    Object.assign(self,{A,B,J,lA,lB,JI,on,flash,shock,brk}); self.wob=(self.wob||0)+h*P.wobble*1.4; self.cageG=Math.min(1,Math.max(0,((self.lockT||0)-1.5)/4))*(brk?Math.max(0,1-shock*2):1)*(t>cast?1:0);
    /* the closer the junction is driven to a wand, the brighter and denser the sparks (and the hotter that wand's tip) */
    const cJ=Math.min(1,Math.abs(J[0])/2.25), dA=Math.min(1,Math.abs(J[0]-A[0])/4.5), dB=Math.min(1,Math.abs(J[0]-B[0])/4.5), boost=P.sparkBoost;
    self.kJ=1+boost*3*cJ*cJ; self.kA=1+boost*4*(1-dA)*(1-dA); self.kB=1+boost*4*(1-dB)*(1-dB); self.JIk=1+boost*.8*cJ;
    const rate=(e,k,b)=>{ e.rate.num=NS(Math.round(b*k),Math.round(b*k*1.5)); }; rate(self.eJ,1+boost*3*cJ,4); rate(self.eA,1+boost*3*(1-dA),3); rate(self.eB,1+boost*3*(1-dB),3);
    /* emitters ride the junction and wand tips */
    self.eJ.pos=J.map(v=>v*100); self.eA.pos=A.map(v=>v*100); self.eB.pos=B.map(v=>v*100);
    const live=on>.5&&!brk; [self.eJ,self.eA,self.eB].forEach(e=>{ if(live&&!e.emitting) e.emit(); if(!live&&e.emitting) e.stop(); }); if(!self.eEmber.emitting) self.eEmber.emit();
    /* pulse spheres from the junction + the shield's twinkling skin */
    const domeOn=(P.shield==='Refraction sphere'||P.shield==='Both')?Math.min(1,Math.max(0,((self.lockT||0)-.3)*2))*(brk?0:1):0; self.sphA=domeOn; self.domeA=domeOn; self.domeC=[J[0]*.3,.6,0];
    self.pulseAges=self.pulseAges.map(a=>a<0?a:(a+h/1.2>1?-1:a+h/1.2)); if(live&&t>self.nextPulse&&domeOn>0){ const i=self.pulseAges.findIndex(a=>a<0); if(i>=0){ self.pulseAges[i]=0; const e=self.pulses[i]; e.pos=J.map(v=>v*100); e.emit(1); } self.nextPulse=t+P.pulseEvery; }
    /* refraction-sphere cycle: a new sphere is born every half cycle, each grows and fades over one full cycle */
    if(!self.sphAges) self.sphAges=[-1,-1,-1]; self.sphAges=self.sphAges.map(a=>a<0?a:(a+h/P.sphereCycle>=1?-1:a+h/P.sphereCycle)); if(domeOn>0&&t>(self.nextSph||0)){ const k=self.sphAges.findIndex(a=>a<0); if(k>=0) self.sphAges[k]=0; self.nextSph=t+P.sphereCycle/2; }
    if(t<.1){ self.nextPulse=0; self.nextSph=0; }
    /* gravity well fades in with the lock */
    const gwOn=(P.shield==='Gravity well'||P.shield==='Both')?Math.min(1,Math.max(0,((self.lockT||0)-.6)*1.2))*(brk?Math.max(0,1-(self.shock||0)*3):1):0; self.gwA=gwOn; self.P=P;
    self.swarm.pos=J.map(v=>v*100); if(gwOn>.3&&!self.swarm.emitting) self.swarm.emit(); if(gwOn<=.3&&self.swarm.emitting) self.swarm.stop(); self.dome.pos=self.domeC.map(v=>v*100); if(self.dome.emitting) self.dome.stop(); },
  draw2:(self,ctx,P,t)=>{ if(!self.J) return; const v=[], J=self.J, cj=hex2lin(P.colJ), g=self.cageG||0, n=P.cage;
    /* beads of light sliding along the beam toward the side being pushed back */
    if(self.on>.5&&!self.brk&&P.beads>0){ const dir=Math.sign((self.pos||0)-(self.prevPos||0))||1; self.prevPos=self.pos; self.bd=(self.bd||0)+.012*dir;
      for(let i=0;i<P.beads;i++){ const u=((i/P.beads+self.bd)%1+1)%1, side=dir>0?self.B:self.A, p=[J[0]+(side[0]-J[0])*u,J[1]+(side[1]-J[1])*u,J[2]+(side[2]-J[2])*u], s=.06*(1-u*.5), c=[cj[0]*2.5,cj[1]*2.5,cj[2]*2.5,1];
        QKR.seg(v,[p[0]-s,p[1],p[2]],[p[0]+s,p[1],p[2]],s*1.6,s*1.6,c,c,ctx); } }
    if(v.length) QKR.tris(v,ctx,{tex:'glow',blend:2}); },
  uniforms:(self,P)=>({uA:self.A||[-2.28,1.43,0],uB:self.B||[2.28,1.43,0],uJ:self.J||[0,1.43,0],uLA:self.lA||0,uLB:self.lB||0,uJI:(self.JI||0)*(self.JIk||1),uOn:self.on||0,uFlash:self.flash||0,uShock:self.shock||0,uBrk:self.brk||0,
    uWin:[(self.win||0)>0?-3.2:3.2,0],uWob:self.wob||0,uDC:self.domeC||[0,.6,0],uDR:P.domeR*(1+.03*Math.sin((self.phT||0)*5)),uPul:(self.pulseAges||[-1,-1,-1,-1]),uCA:hex2lin(P.colA),uCB:hex2lin(P.colB),uCJ:hex2lin(P.colJ)}),
  /* screen-space refraction over the finished frame (scene + beams + particles), like Neon Blast's shockwave but without the fire:
     a glass-like refraction sphere at the junction, and expanding 3D ripple shells (real ray↔sphere crossings in front of the depth) */
  postFX:(self,F,P,t)=>{ if(!self.pp) self.pp=frag(`uniform sampler2D uSrc,uScn; uniform vec3 uRo,uF,uR,uU,uJ,uTint; uniform float uAspect,uZoom,uSR,uSA,uRef,uRip,uReach,uChroma,uT,uGW,uGR,uLens; uniform vec4 uPul; uniform vec3 uSph,uRim;
      vec3 rdir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
      vec2 sph(vec3 ro,vec3 rd,vec3 c,float r){ vec3 oc=ro-c; float b=dot(oc,rd), h=b*b-dot(oc,oc)+r*r; if(h<0.) return vec2(-1.); h=sqrt(h); return vec2(-b-h,-b+h); }
      void main(){ vec2 uv=vUv; vec3 ro=uRo, rd=rdir(uv); float D=texture(uScn,uv).a; if(D<=0.) D=1e4; vec2 off=vec2(0.); vec3 add=vec3(0.); float darkC=0.;
        /* refraction spheres: each is born at the junction, grows and turns transparent while the next one spawns; their skin ripples */
        for(int i=0;i<3;i++){ float a=uSph[i]; if(a<0.||uSA<=0.) continue; float R=uSR*(.35+1.9*a), vis=pow(1.-a,1.3)*smoothstep(0.,.08,a)*uSA; vec2 h=sph(ro,rd,uJ,R);
          if(h.x>0.&&h.x<D+.5){ vec3 n=normalize(ro+rd*h.x-uJ); float wv=sin(dot(n,vec3(9.,13.,7.))-uT*9.)*.5+sin(n.y*17.+uT*6.)*.5; vec3 tg=normalize(cross(n,vec3(0.,1.,.3)));
            n=normalize(n+tg*wv*.12+cross(n,tg)*cos(n.x*15.-uT*7.)*.08); float c=abs(dot(n,rd)); vec2 sn=vec2(dot(n,uR),dot(n,uU));
            off+=(-sn*(1.-c*c)*.06-sn*.012)*uRef*vis; float fr=pow(1.-c,3.); add+=uTint*fr*1.2*vis+vec3(1.)*pow(max(dot(reflect(rd,n),normalize(vec3(.3,.8,.4))),0.),60.)*vis*1.2; } }
        /* 3D ripple shells (Neon Blast's shockwave): strong at birth, fading and weakening as the sphere grows */
        for(int i=0;i<4;i++){ float a=uPul[i]; if(a<0.) continue; float rr=.2+a*uReach, fade=pow(1.-a,1.5)/(1.+rr*.55); vec2 h=sph(ro,rd,uJ,rr);
          for(int k=0;k<2;k++){ float tt=k==0?h.x:h.y; if(tt>0.&&tt<D){ vec3 n=normalize(ro+rd*tt-uJ); float g=pow(1.-abs(dot(n,rd)),2.); off+=vec2(dot(n,uR),dot(n,uU))*g*.075*uRip*fade*(k==0?1.:-.6); add+=uTint*g*g*fade*.05*uRip; } }
          /* where the shell skims the floor: a travelling ground ripple */
          float rg=sqrt(max(rr*rr-uJ.y*uJ.y,0.)); if(rd.y<0.&&rg>0.){ float tg=-ro.y/rd.y; if(tg<D+.05){ vec3 gp=ro+rd*tg; float r=length(gp.xz-uJ.xz), w=exp(-pow((r-rg)/.14,2.))*fade; off+=normalize(gp.xz-uJ.xz+1e-4).x*vec2(w*.006,0.)+vec2(0.,w*.014)*uRip; add+=uTint*w*.22*uRip; } } }
        /* gravity well (the Gravity Well spell's void orb): rays passing near the junction are bent toward it — here as a screen-space deflection of
           angle 0.6·lens·R/max(b, R/2) — with a black event horizon, a hot rim and a soft halo; foreground (duelists in front) is not lensed */
        float gwB=1e9; if(uGW>0.){ vec3 oc=uJ-ro; float tc=dot(oc,rd); if(tc>0.&&D>tc-uGR){ vec3 v=uJ-(ro+rd*tc); float b=length(v); gwB=b;
            vec2 ds=vec2(dot(v,uR),dot(v,uU))/max(b,1e-4); float defl=uLens*uGR/max(b,uGR*.5)*.6*uGW; off+=ds*defl*uZoom*.5/vec2(uAspect,1.); } }
        float ca=uChroma*length(off)*.7; vec3 col=vec3(texture(uSrc,uv+off*(1.+ca)).r,texture(uSrc,uv+off).g,texture(uSrc,uv+off*(1.-ca)).b);
        vec3 fin=col*(1.-darkC)+add;
        /* event horizon last, so nothing (sphere rims, sparks) shines through the void */
        if(gwB<1e8){ float R=uGR; if(gwB<R) fin=mix(fin,uRim*pow(gwB/R,8.)*2.,uGW); else fin+=(uRim*exp(-pow((gwB-R)/(R*.12),2.))*1.5+uRim*.15*exp(-(gwB-R)/R))*uGW; }
        o=vec4(fin,1.); }`);
    const c=F.cam, proj=p=>{ const v=[p[0]-F.eye[0],p[1]-F.eye[1],p[2]-F.eye[2]], z=Math.max(V3.dot(v,c.f),.05); return [V3.dot(v,c.r)/z*F.zoom/F.aspect*.5+.5,V3.dot(v,c.u)/z*F.zoom*.5+.5]; };
    pass(self.pp,{uGW:self.gwA||0,uGR:P.wellR,uLens:P.lens,uRim:hex2lin(P.rimCol),uSph:self.sphAges||[-1,-1,-1],uSrc:F.color,uScn:F.scn,uRo:F.eye,uF:c.f,uR:c.r,uU:c.u,uAspect:F.aspect,uZoom:F.zoom,uJ:self.J||[0,1.43,0],uTint:hex2lin(P.colJ),uSR:P.sphereR,uSA:self.sphA||0,uRef:P.refract,
      uRip:P.ripple,uReach:P.rippleSpd*1.2*(P.domeR/3.9),uChroma:P.chroma,uT:t,uPul:self.pulseAges||[-1,-1,-1,-1]},F.out); },
  sceneGLSL:DUEL_GLSL, ribbon:false,
  camDist:13, camHeight:3.2, orbit:.32, autoOrbit:.015, target:[0,1.25,0], groundY:0, bgTop:'#04050a', bgBottom:'#10121c', ground:'#1c1d22', post:{bloom:1.1,bloomThresh:.8,vignette:.4},
  presets:{ 'Beam lock':{}, 'Endless lock':{winner:'Endless lock'}, 'Red wins':{winner:'Left (red)'}, 'Green wins':{winner:'Right (green)'}, 'Blue vs orange':{colA:'#2a7aff',colB:'#ff8a1a',colJ:'#ffffff'},
    'Violent struggle':{push:2.2,wobble:2.4,beads:12}, 'Gravity well only':{shield:'Gravity well'}, 'Singularity (orange)':{shield:'Gravity well',lens:1.4,wellR:.6,rimCol:'#ff9040'}, 'Refraction sphere only':{shield:'Refraction sphere'}, 'Heavy ripples':{ripple:2.6,pulseEvery:.55,chroma:2}, 'Big lens':{sphereR:1.1,refract:1.8} } });
WandDuel.hud=function(){ if(this.brk) return 'the link breaks — '+((this.win||0)<0?'red':'green')+' wins'; if((this.on||0)<1) return 'casting…'; const p=this.pos||0; return 'beam lock · '+(Math.abs(p)<.15?'even':p<0?'green pushing':'red pushing'); };

/* =====================================================================
   Lava Flow — a molten river winding between basalt banks: a crust of cooled plates (Voronoi cells
   advected with the flow, faster mid-channel) split by glowing cracks, temperature graded from the
   white-hot centre to dark crust at the banks, bubbles that swell and pop, splash bursts and lava
   fountains, embers, sparks and dark smoke, rock lit from below by the lava, and heat haze.
   Reused: quarksFX ground hook (lava surface) + qkExtra heightfield march (banks / distant peaks),
   three-nebula emitters (embers, smoke with a Kenney smoke sprite, splash bursts), the post chain's heat haze.
   ===================================================================== */
const LAVA_GLSL=WB_LIB+`#define QKGROUND
#define QKEXTRA
  uniform float uSpd,uCrust,uHeat,uBub; uniform vec3 uHot,uMid,uCool;
  float zc(float x){ return sin(x*.22)*1.4+sin(x*.07+1.)*1.2; }
  float bankH(vec2 q){ float d=abs(q.y-zc(q.x)); float h=smoothstep(1.7,3.4,d)*1.3+smoothstep(7.,16.,d)*5.5*wbF(vec3(q*.12,2.)); return h+(wbF(vec3(q*1.3,0.))-.5)*.5*smoothstep(1.5,2.4,d)-.05; }
  float T(vec3 p){ return (p.y-bankH(p.xz))*.55; }
  vec2 vor(vec2 p,out float id){ vec2 i=floor(p), f=fract(p); float d1=9.,d2=9.; id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=vec2(wbH(vec3(i+g,1.)),wbH(vec3(i+g,7.)));
      vec2 r=g+o-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=wbH(vec3(i+g,3.)); } else if(d<d2) d2=d; } return vec2(sqrt(d1),sqrt(d2)); }
  vec3 ramp(float t){ t=clamp(t,0.,1.); return t<.5?mix(uCool,uMid,t*2.):mix(uMid,uHot,(t-.5)*2.); }
  uniform sampler2D uTT,uUA,uUB; uniform float uPh,uPlate;
  vec3 vorP(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g+vec2(wbH(vec3(i+g,1.)),wbH(vec3(i+g,7.)))-f; float d=dot(r,r);
      if(d<d1){ d2=d1; d1=d; id=wbH(vec3(i+g,3.)); } else if(d<d2) d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
  vec4 crustTex(vec2 c){ vec3 v=vorP(c*vec2(2.,1.)*uPlate); float crack=1.-smoothstep(0.,.08,v.y-v.x); return vec4(crack,wbN3(vec3(c*uPlate*12.,v.z*9.)),v.z,0.); }
  /* lava surface from the shared fluid sim: temperature + crust texture advected by the simulated flow */
  vec3 lava(vec3 p){ vec2 uv=vec2((p.x+14.)/28.,(p.z+7.)/14.); float T=texture(uTT,uv).r;
    float fa=fract(uPh), wa=1.-abs(1.-2.*fa); vec4 ca=crustTex(texture(uUA,uv).rg), cb=crustTex(texture(uUB,uv).rg); vec4 cr=mix(cb,ca,wa);
    float crustAmt=clamp((.75-T)*1.8*uCrust+(cr.z-.5)*.4,0.,1.); vec3 molten=ramp(.45+T*.6)*uHeat*(1.2+.4*cr.y);
    vec3 plate=vec3(.05,.035,.03)*(.6+.8*cr.y)+ramp(.3)*.12*uHeat; vec3 col=mix(molten,plate,crustAmt*(1.-cr.x)); col+=ramp(.6+T*.4)*cr.x*crustAmt*uHeat*1.4;
    float bid; vec2 b=vor(texture(uUA,uv).rg*vec2(40.,20.),bid); float ph=fract(uT*.45+bid*7.), br=.12+.25*ph; col+=ramp(1.)*(smoothstep(br,br-.05,b.x)*step(ph,.9)*(1.-crustAmt)*.6+exp(-pow((b.x-br-.04)/.02,2.))*step(.9,ph)*2.)*uBub*uHeat*clamp(T,0.,1.);
    return col; }
  vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ return lava(p); }
  void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ float t=.05; bool hit=false; for(int i=0;i<110;i++){ vec3 p=ro+rd*t; float d=T(p); if(d<.002*t){ hit=true; break; } t+=d; if(t>min(dist,90.)) break; }
    if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.02,0.); vec3 n=normalize(vec3(bankH(p.xz-e.xy)-bankH(p.xz+e.xy),2.*e.x,bankH(p.xz-e.yx)-bankH(p.xz+e.yx)));
      float w=abs(p.z-zc(p.x)); vec3 rock=mix(vec3(.05,.045,.045),vec3(.13,.11,.1),wbF(vec3(p.xz*2.,p.y)))*(.8+.4*n.y);
      vec3 L=normalize(vec3(-.4,.6,.3)); vec3 col=rock*(max(dot(n,L),0.)*vec3(.5,.45,.5)*.6+.12);
      vec3 glow=ramp(.75)*uHeat*exp(-max(p.y,0.)*1.6)*smoothstep(4.5,1.6,w)*(.6+.4*max(-n.y*0.+dot(n,normalize(vec3(0.,1.,-sign(p.z-zc(p.x))))),0.)); col+=rock*glow*2.5;
      col+=ramp(.9)*uHeat*smoothstep(.12,0.,p.y)*smoothstep(2.4,1.6,w)*.8; col=mix(col,vec3(.06,.025,.015),1.-exp(-t*.012)); c=col; dist=t; }
    else if(dist>80.){ c=mix(vec3(.02,.015,.02),vec3(.35,.09,.03),pow(clamp(1.-abs(rd.y)*3.,0.,1.),3.)); } }`;
const LavaFlow=nebulaFX({ id:'lava_flow', name:'Lava Flow', tag:'molten river · crust plates · eruptions',
  blurb:'A molten river winding between basalt banks, driven by the same GPU fluid simulation as the Lava Lake: lava pours in hot at the upstream end and the channel steers the simulated flow downstream, faster mid-channel, with turbulent eddies. The crust texture is advected by that flow, so cooling plates stretch, shear and break along glowing cracks as the lava loses heat downstream. Drag on the lava to stir it. Bubbles swell and pop, splashes and fountains of lava burst up, embers drift and dark smoke rises, the rock is lit from below, and heat haze shimmers over it all.',
  fieldName:'Lava', field:{ flow:[1.4,0,4,.01,'Flow speed (m/s)'], crust:[1,0,2,.01,'Crust'], heat:[.95,.3,3,.01,'Heat / glow'], cool:[.18,0,.8,.005,'Cooling'], turb:[.5,0,2,.01,'Turbulence'], plate:[12,3,30,.1,'Plate density'],
    source:{v:'Inflow + upwellings',options:['Inflow + upwellings','Inflow + text cast'],label:'Heat source'}, word:{v:'LAVA',options:['LAVA','MOLTEN','FX LAB','FIRE','MAGMA'],label:'Cast word'}, bubbles:[1,0,3,.01,'Bubbles'], erupt:[1,0,3,.01,'Eruptions'],
    hot:'#fff2b0', mid:'#ff5a10', cool2:'#3a0602' },
  build:(P,self)=>{ const s=new NEB.System(); self.sim=null;
    const ember=nE([[5,8],[.02,.03]],[NI.Mass(1),NI.Life(2,4),NI.Radius(2,5),NI.Position(NZ.Box(0,10,0,1600,20,240)),NI.Velocity(NS(40,90),[0,1,0],25)],[NB.Color('#ffd27a','#ff3000'),NB.Alpha(1,0),NB.RandomDrift(12,4,12,.15),NB.Scale(1,.3)],{body:nbody('dot')});
    const smoke=nE([[1,2],[.06,.1]],[NI.Mass(1),NI.Life(4,6),NI.Radius(60,110),NI.Position(NZ.Box(0,40,0,1400,30,200)),NI.Velocity(NS(30,50),[.3,1,0],15)],[NB.Color('#2a2220','#0c0a0a'),NB.Alpha(.45,0),NB.Scale(.6,1.8),NB.Rotate(0,0,NS(-.5,.5))],{body:nbody('k:smoke_07',{blend:1}),order:-1});
    self.bursts=[0,1,2].map(()=>nE([[50,70],[.01,.01]],[NI.Mass(1),NI.Life(.8,1.6),NI.Radius(5,11),NI.Velocity(NS(200,450),[0,1,0],28)],[NB.Color('#fff0a0','#ff2a00'),NB.Alpha(1,0),NB.Scale(1,.35),NB.Gravity(4)],{body:nbody('dot')}));
    s.add(ember.emit()).add(smoke.emit()); self.bursts.forEach(b=>s.add(b)); self.nextB=1; return s; },
  anim:(self,P,h,T)=>{ self.simDt=h; self.T=T; if(P.erupt>0&&T>self.nextB){ const b=self.bursts[Math.floor(Math.random()*3)], x=(Math.random()-.5)*12, zc=Math.sin(x*.22)*1.4+Math.sin(x*.07+1)*1.2;
      b.pos=[x*100,0,(zc+(Math.random()-.5)*.8)*100]; b.emit(1); self.nextB=T+(.6+Math.random()*1.8)/P.erupt; } },
  uniforms:(self,P)=>{ lavaSim(self,{...P,river:1,flowW:P.flow,swirl:0,simSpeed:1,source:P.source==='Inflow + text cast'?'Vents + text':'Vents',cool:P.cool}); const S=self.sim;
    return {uTT:S.T.read,uUA:S.UA.read,uUB:S.UB.read,uPh:self.ph||0,uPlate:P.plate,uSpd:P.flow,uCrust:P.crust,uHeat:P.heat,uBub:P.bubbles,uHot:hex2lin(P.hot),uMid:hex2lin(P.mid),uCool:hex2lin(P.cool2)}; },
  pointer:(self,e)=>{ const r=self.ray(e); if(r.rd[1]>=0) return; const t=-r.ro[1]/r.rd[1], x=r.ro[0]+r.rd[0]*t, z=r.ro[2]+r.rd[2]*t, zc=Math.sin(x*.22)*1.4+Math.sin(x*.07+1)*1.2; if(Math.abs(z-zc)>2||Math.abs(x)>13) return;
    const uv=[(x+14)/28,(z+7)/14]; self.stir={uv,d:self.lastStir?[uv[0]-self.lastStir[0],uv[1]-self.lastStir[1]]:[0,0]}; self.lastStir=uv; return null; }, pointerUp:self=>{ self.lastStir=null; },
  sceneGLSL:LAVA_GLSL, noBlend:true,
  camDist:10.5, camHeight:4.2, orbit:.55, autoOrbit:.012, target:[0,.2,0], groundY:0, bgTop:'#050304', bgBottom:'#1a0a06', ground:'#000000', post:{bloom:.8,bloomThresh:1.2,haze:.01,vignette:.4,exposure:.75,contrast:1.15},
  presets:{ 'Lava flow':{}, 'Fresh eruption (little crust)':{crust:.35,cool:.08,heat:1.4,erupt:2.2}, 'Cooling flow':{cool:.45,crust:1.5,flow:.6}, 'Violent':{flow:3,turb:1.4,bubbles:2.5,erupt:3}, 'Blue fire lava':{hot:'#e8fbff',mid:'#2a8cff',cool2:'#020a24'}, 'Molten word':{source:'Inflow + text cast',cool:.1} } });

