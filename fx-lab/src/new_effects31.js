/* =====================================================================
   Neon Blast — a 3D distortion explosion on the Screen-Space Pack's wet neon street.
   The street renders through its full pipeline (G-buffer, HBAO, SSR + temporal, Fresnel) into a
   texture; a composite pass then (1) bends that image through an expanding spherical shockwave
   shell — real ray↔shell intersections in 3D, the shell normal projected to screen as the refraction
   offset, with chromatic split — and through heat shimmer inside the fireball, (2) relights the
   street from the explosion using the G-buffer normals and depth, and (3) ray-marches a volumetric
   blackbody fireball that is occluded by the scene depth. Sparks (stretched), embers and smoke
   come from the three.quarks runtime and soft-fade against the G-buffer depth.
   ===================================================================== */
const NeonBlast={...ScreenSpace, id:'neon_blast', name:'Neon Blast (3D distortion)', tag:'shockwave refraction · volumetric fireball · on the neon street',
  blurb:'An explosion on the wet neon street from the Screen-Space Pack. Its expanding shockwave is a real 3D shell: every pixel whose view ray crosses it is refracted (with a chromatic split), so the neon signs, pillars and puddle reflections behind it warp and ripple as it passes. A volumetric blackbody fireball blooms and rolls upward behind a heat shimmer, the flash relights the street through the G-buffer, and sparks, embers and smoke spray out. Tap anywhere on the street to set off another blast there.',
  schema:{ Blast:{ every:[4,1.5,12,.1,'Blast every (s)'], power:[1,.3,2.5,.01,'Power'], shock:[1,0,3,.01,'Shockwave distortion'], shockSpd:[6,1,14,.1,'Shockwave speed'], chroma:[1,0,3,.01,'Chromatic split'],
      fire:[1,0,2.5,.01,'Fireball'], flash:[1,0,3,.01,'Flash light'], heat:[1,0,3,.01,'Heat shimmer'], sparks:{v:260,min:0,max:800,step:10,label:'Sparks',rebuild:1}, fireCol:'#ff7a20' },
    ...ScreenSpace.schema },
  postDefaults:{...ScreenSpace.postDefaults,bloom:.9,bloomThresh:1},
  presets:{ 'Neon blast':{}, 'Big bang':{power:2,shock:1.8,sparks:600}, 'Pure shockwave (no fire)':{fire:0,flash:.3,sparks:80,shock:2.2,chroma:2}, 'Slow ripple':{shockSpd:2.5,shock:2,every:6}, 'Plasma blast':{fireCol:'#40b0ff'} },
  init(){ ScreenSpace.init.call(this); QKR.init();
    this.p.blast=frag(`uniform sampler2D uBase,uG0,uG1; uniform vec3 uRo,uF,uR,uU,uE,uFC; uniform float uAspect,uZoom,uTime,uTau,uPow,uShock,uSpd,uChroma,uFire,uFlash,uHeat;
      vec3 rdir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
      vec3 bb(float T){ T=clamp(T,0.,1.); return mix(mix(vec3(.08,.01,0.),uFC,smoothstep(0.,.45,T)),vec3(1.,.95,.8),smoothstep(.45,1.,T)); }
      void main(){ vec2 uv=vUv; vec3 ro=uRo, rd=rdir(uv); float D=texture(uG0,uv).a; if(D<=0.) D=1e4;
        vec2 off=vec2(0.); float tau=uTau, R=uSpd*tau*uPow, fade=exp(-tau*.9)*step(0.,tau);
        /* shockwave shell: both crossings in front of the scene bend the image along the projected shell normal */
        vec3 oc=ro-uE; float b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; float ring=0.;
        if(h>0.&&R>.01){ h=sqrt(h); for(int i=0;i<2;i++){ float t=i==0?-b-h:-b+h; if(t>0.&&t<D){ vec3 n=normalize(ro+rd*t-uE); float g=pow(1.-abs(dot(n,rd)),2.); off+=vec2(dot(n,uR),dot(n,uU))*g*.045*uShock*fade*(i==0?1.:-.6); ring+=g*fade; } } }
        /* ground contact ring of the shock (on the wet street the wave skims the floor) */
        float tg=-ro.y/rd.y; if(rd.y<0.&&tg<D+.05){ vec3 gp=ro+rd*tg; float r=length(gp.xz-uE.xz); float w=exp(-pow((r-R)/.12,2.))*fade; off+=normalize(gp.xz-uE.xz+1e-4).yx*vec2(1.,-1.)*0.+vec2(0.,w*.01*uShock); ring+=w*.5; }
        /* heat shimmer inside the fireball */
        vec3 w0=uE-ro; float tp=dot(w0,rd); float dc=length(ro+rd*max(tp,0.)-uE), FR=(.6+1.4*(1.-exp(-tau*3.)))*uPow;
        if(dc<FR*1.6&&tp>0.) off+=vec2(sin(uv.y*90.+uTime*20.),cos(uv.x*80.-uTime*17.))*.004*uHeat*smoothstep(FR*1.6,FR*.3,dc)*exp(-tau*.4);
        float ca=uChroma*length(off)*.6; vec3 col=vec3(texture(uBase,uv+off*(1.+ca)).r,texture(uBase,uv+off).g,texture(uBase,uv+off*(1.-ca)).b);
        /* flash relighting via the G-buffer */
        vec3 n=texture(uG1,uv).xyz; if(D<1e3){ vec3 p=ro+rd*D, L=uE+vec3(0.,.4*uPow,0.)-p; float I=uFlash*uPow*(exp(-tau*3.5)*6.+exp(-tau*.8)*.6)*step(0.,tau); col+=uFC*I*max(dot(n,normalize(L)),0.)/(1.+dot(L,L)*.8)*.6; }
        col+=uFC*ring*.15*uShock;
        /* volumetric fireball: noisy, rising, cooling */
        if(uFire>0.&&tau>0.&&tau<6.){ vec3 c0=uE+vec3(0.,tau*.35*uPow,0.); float Rb=FR*1.15; vec3 o2=ro-c0; float b2=dot(o2,rd), h2=b2*b2-dot(o2,o2)+Rb*Rb;
          if(h2>0.){ h2=sqrt(h2); float t0=max(-b2-h2,0.), t1=min(-b2+h2,D); float dt=(t1-t0)/20., t=t0+dt*fract(sin(dot(uv,vec2(12.9,78.2)))*43758.5); vec3 acc=vec3(0.); float T=1.;
            for(int i=0;i<20;i++){ if(t>t1) break; vec3 p=ro+rd*t-c0; float r=length(p)/Rb; float nz=fbm(p*2.2/uPow-vec3(0.,tau*1.4,0.)+uE*3.,4);
              float den=max(nz*1.6-.55-r*r*1.1,0.)*uFire*3.; float temp=(1.-r)*1.4*exp(-tau*.7)+nz*.4-.15;
              vec3 e=bb(temp)*(1.5+3.*exp(-tau*2.))*den; vec3 smoke=vec3(.03,.025,.025)*den*smoothstep(.6,2.5,tau);
              acc+=(e+smoke)*T*dt*4.; T*=exp(-den*dt*(1.5+3.*smoothstep(.5,2.5,tau))); t+=dt; }
            col=col*T+acc; } }
        col+=uFC*uFlash*uPow*exp(-tau*9.)*1.5*step(0.,tau);
        o=vec4(col,1.); }`);
    this.newBlast([.4,0,-.9]); },
  newBlast(E){ this.E=[E[0],Math.max(E[1],0)+.35,E[2]]; this.tau=0; this.qkw=null; },
  makeFX(P){ const n=P.sparks, E=this.E, pw=P.power, fc=hex2lin(P.fireCol);
    const sparks=QJ.ps({duration:3,looping:false,worldSpace:true,emissionOverTime:QJ.K(0),emissionBursts:[{time:0,count:QJ.K(n),probability:1}],startLife:QJ.I(.5,1.6),startSpeed:QJ.I(3*pw,11*pw),startSize:QJ.I(.02,.05),
      shape:{type:'sphere',radius:.15,arc:6.283,thickness:1},startColor:QJ.CC(1,.8,.45,1),renderMode:1,rendererEmitterSettings:{speedFactor:.035,lengthFactor:0},mat:{tex:'glow',blend:2},
      behaviors:[{type:'ApplyForce',direction:[0,-1,0],magnitude:QJ.K(9)},{type:'ColorOverLife',color:QJ.G([[[1,.95,.8],0],[[fc[0],fc[1],fc[2]],.5],[[.6,.1,.02],1]],[[1,0],[0,1]])}]});
    const embers=QJ.ps({duration:5,looping:false,worldSpace:true,emissionOverTime:QJ.K(0),emissionBursts:[{time:.05,count:QJ.K(Math.round(n*.3)),probability:1}],startLife:QJ.I(1.5,3.5),startSpeed:QJ.I(.5,3*pw),startSize:QJ.I(.03,.07),
      shape:{type:'sphere',radius:.4*pw,arc:6.283,thickness:1},startColor:QJ.CC(1,.6,.25,1),mat:{tex:'glow',blend:2},behaviors:[{type:'ApplyForce',direction:[0,1,0],magnitude:QJ.K(.8)},{type:'Noise',frequency:QJ.K(1.2),power:QJ.K(1.2)},{type:'SizeOverLife',size:QJ.B(1,1,.6,0)}]});
    const smoke=QJ.ps({duration:6,looping:false,worldSpace:true,emissionOverTime:QJ.K(0),emissionBursts:[{time:.25,count:QJ.K(26),probability:1}],startLife:QJ.I(2.5,4.5),startSpeed:QJ.I(.3,1.2),startSize:QJ.I(.7*pw,1.4*pw),
      shape:{type:'sphere',radius:.6*pw,arc:6.283,thickness:1},startColor:QJ.CC(.05,.045,.05,.55),mat:{tex:'smoke4',blend:1},startTileIndex:QJ.I(0,3.99),uTileCount:2,vTileCount:2,
      behaviors:[{type:'ApplyForce',direction:[0,1,0],magnitude:QJ.K(.35)},{type:'SizeOverLife',size:QJ.B(.6,1,1.4,1.8)},{type:'ColorOverLife',color:QJ.G([[[1,1,1],0],[[1,1,1],1]],[[0,0],[.55,.2],[0,1]])}]});
    return QK.build([{ps:smoke,pos:E},{ps:sparks,pos:E},{ps:embers,pos:E}]); },
  update(dt,t,P){ this.tau+=Math.min(dt,.05); if(this.tau>P.every) this.newBlast([(Math.random()-.5)*3,0,-.4-Math.random()*1.8]); if(!this.qkw) this.qkw=this.makeFX(P); QK.step(this.qkw,Math.min(dt,.05)); },
  render(out,P,t){ if(!this.base||this.base.w!==out.w||this.base.h!==out.h){ if(this.base) this.base.dispose(); this.base=fbo(out.w,out.h,{fmt:HALF}); }
    ScreenSpace.render.call(this,this.base,P,t); const T=this.g.T, cam=this.cam, z=1.7;
    pass(this.p.blast,{uBase:this.base,uG0:T[0],uG1:T[1],uRo:cam.ro,uF:cam.f,uR:cam.r,uU:cam.u,uAspect:out.w/out.h,uZoom:z,uTime:t,uE:this.E,uTau:this.tau,uPow:P.power,uShock:P.shock,uSpd:P.shockSpd/Math.max(P.power,.3),
      uChroma:P.chroma,uFire:P.fire,uFlash:P.flash,uHeat:P.heat,uFC:hex2lin(P.fireCol)},out);
    if(this.qkw){ const fov=2*Math.atan(1/z), VP=M4.mul(M4.persp(fov,out.w/out.h,.05,100),M4.look(cam.ro,V3.add?V3.add(cam.ro,cam.f):cam.ro.map((v,i)=>v+cam.f[i]),[0,1,0]));
      target(out); QKR.draw(this.qkw,{VP,cam,eye:cam.ro,scn:T[0],soft:.15,pk:2*Math.tan(fov/2)/out.h}); gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); } },
  pointer(e,P){ if(e.first&&this.cam){ const c=this.cam, x=(e.x*2-1)*(rw/rh), y=e.y*2-1, rd=V3.nrm([c.f[0]*1.7+c.r[0]*x+c.u[0]*y,c.f[1]*1.7+c.r[1]*x+c.u[1]*y,c.f[2]*1.7+c.r[2]*x+c.u[2]*y]);
      if(rd[1]<-.02){ const t=-c.ro[1]/rd[1]; const p=c.ro.map((v,i)=>v+rd[i]*t); if(Math.abs(p[0])<4&&p[2]>-3.9&&p[2]<3){ this.newBlast(p); return; } } } return ScreenSpace.pointer.call(this,e,P); },
  hud(){ return 'tap the street to set off a blast'; } };

/* =====================================================================
   Bullet Trails — tracer rounds across a firing range: every bullet is its own three-nebula
   emitter whose particles are joined by the ribbon renderer into a hot tracer streak, with an optional
   lingering smoke contrail (normal-blended Kenney smoke puffs that expand and drift), muzzle flashes,
   bullet-time air-ripple rings along the path, and impact sparks + dust bursts on the target wall.
   ===================================================================== */
const BulletTrails=nebulaFX({ id:'bullet_trails', name:'Bullet Trails', tag:'tracers · contrails · bullet-time ripples',
  blurb:'Three guns fire across a range into a steel wall. Each bullet carries its own emitter: a white-hot tracer ribbon fading to orange, an optional smoke contrail that lingers, expands and drifts after it, and — in bullet time — rings of rippling air left along the path. Muzzle flashes at the guns, sparks and dust where rounds hit. Drop the Sim speed for slow motion, or pick a style: Tracer, Smoke trail, Plasma bolts or Bullet time.',
  fieldName:'Guns', field:{ style:{v:'Tracer',options:['Tracer','Smoke trail','Plasma','Bullet time'],label:'Style'}, rate:[3,.3,12,.1,'Shots / s (per gun)'], bspeed:[45,5,120,.5,'Bullet speed (m/s)'], spread:[.6,0,3,.01,'Spread (°)'],
    trail:[1,.2,3,.01,'Trail length'], tracerCol:'#ffb050' },
  build:(P,self)=>{ const s=new NEB.System(); self.B=[]; self.next=[0,.13,.27];
    self.spark=[0,1,2,3].map(()=>{ const e=nE([[24,34],[.01,.01]],[NI.Mass(1),NI.Life(.25,.6),NI.Radius(2,4),NI.Velocity(NS(150,420),[-1,0,0],70)],[NB.Color('#ffffff','#ff8a20'),NB.Alpha(1,0),NB.Scale(1,.2),NB.Gravity(3)],{body:nbody('dot'),stretch:.06,stretchLen:.1}); s.add(e); return e; });
    self.dust=[0,1,2,3].map(()=>{ const e=nE([[6,9],[.01,.01]],[NI.Mass(1),NI.Life(.8,1.6),NI.Radius(14,26),NI.Velocity(NS(30,80),[-1,0,0],60)],[NB.Color('#8a8070','#4a4640'),NB.Alpha(.6,0),NB.Scale(.5,1.6)],{body:nbody('k:smoke_04',{blend:1})}); s.add(e); return e; });
    self.muz=[0,1,2].map(i=>{ const e=nE([[6,8],[.01,.01]],[NI.Mass(1),NI.Life(.04,.08),NI.Radius(20,34),NI.Velocity(NS(60,120),[1,0,0],25)],[NB.Color('#fff2c0','#ff7a20'),NB.Alpha(1,0),NB.Scale(1,.4)],{body:nbody('k:muzzle_02')}); s.add(e); return e; });
    self.si=0; return s; },
  anim:(self,P,h,T)=>{ const sty=P.style, guns=[[-6,1.3,-.8],[-6,1.6,0],[-6,1.1,.8]], wallX=6, sys=self.neb, tc=sty==='Plasma'?'#60c8ff':P.tracerCol;
    self.next=self.next.map((n,i)=>{ n-=h; if(n<=0){ n+=1/P.rate*(.8+Math.random()*.4); const g=guns[i], sp=P.spread*Math.PI/180, d=V3.nrm([1,(Math.random()-.5)*2*sp,(Math.random()-.5)*2*sp]), v=d.map(x=>x*P.bspeed);
        const tr=nE([[1,1],[.002,.002]],[NI.Mass(1),NI.Life(.08*P.trail,.1*P.trail),NI.Radius(1,1)],[NB.Color('#ffffff',tc),NB.Alpha(1,0),NB.Scale(1,.15)],{renderer:'ribbon',ribbonW:sty==='Plasma'?9:5.5,ribbonGap:300,pos:g.map(x=>x*100)}); sys.add(tr.emit());
        let sm=null; if(sty==='Smoke trail'||sty==='Bullet time'){ sm=nE([[1,1],[.0018,.0025]],[NI.Mass(1),NI.Life(1.4*P.trail,2.4*P.trail),NI.Radius(18,28),NI.Velocity(NS(2,8),[0,1,0],180)],[NB.Color('#f0ece4','#a8a49c'),NB.Alpha(.32,0),NB.Scale(.5,2.6),NB.RandomDrift(4,3,4,.1),NB.Rotate(0,0,NS(-1,1))],{body:nbody('k:smoke_07',{blend:1}),pos:g.map(x=>x*100)}); sys.add(sm.emit()); }
        const m=self.muz[i]; m.pos=g.map(x=>x*100); m.emit(1); self.B.push({p:g.slice(),v,tr,sm,rings:[],dist:0,alive:true}); } return n; });
    for(const b of self.B){ if(!b.alive) continue; const g=P.style==='Plasma'?0:9.8; b.v[1]-=g*h*.15; const step=b.v.map(x=>x*h); const np=b.p.map((x,i)=>x+step[i]);
      if(np[0]>=wallX){ const k=(wallX-b.p[0])/(np[0]-b.p[0]); const hp=b.p.map((x,i)=>x+(np[i]-x)*k); b.p=hp; b.alive=false; b.tr.pos=hp.map(x=>x*100); b.tr.stop(); if(b.sm) b.sm.stop();
        const sp=self.spark[self.si%4], du=self.dust[self.si%4]; self.si++; sp.pos=hp.map(x=>x*100); sp.emit(1); du.pos=hp.map(x=>x*100); du.emit(1); b.dieT=T; }
      else { b.dist+=Math.hypot(...step); if(P.style==='Bullet time'&&b.dist-(b.lastRing||0)>.35){ b.lastRing=b.dist; b.rings.push({p:np.slice(),t:T}); } b.p=np; b.tr.pos=np.map(x=>x*100); if(b.sm) b.sm.pos=np.map(x=>x*100); } }
    /* retire finished bullets and their emitters */
    self.B=self.B.filter(b=>{ const done=!b.alive&&T-b.dieT>4*P.trail&&!b.tr.parts.length&&(!b.sm||!b.sm.parts.length); if(done){ sys.emitters=sys.emitters.filter(e=>e!==b.tr&&e!==b.sm); self.sysCache.delete(b.tr.uid); if(b.sm) self.sysCache.delete(b.sm.uid); } return !done; });
    self.T=T; },
  draw2:(self,ctx,P)=>{ if(P.style!=='Bullet time'||!self.B) return; const v=[];
    for(const b of self.B) for(const r of b.rings){ const age=(self.T-r.t), rad=.05+age*.5, a=Math.max(0,.5-age*.35); if(a<=0) continue; const c=[.7,.85,1,a];
      for(let i=0;i<20;i++){ const a0=i/20*6.283, a1=(i+1)/20*6.283; QKR.seg(v,[r.p[0],r.p[1]+Math.cos(a0)*rad,r.p[2]+Math.sin(a0)*rad],[r.p[0],r.p[1]+Math.cos(a1)*rad,r.p[2]+Math.sin(a1)*rad],.008,.008,c,c,ctx); } }
    if(v.length) QKR.tris(v,ctx,{tex:'line',blend:2}); },
  objects:()=>[{c:[6.15,1.5,0],s:[.15,1.5,2.4],col:'#5a5e66'},{c:[-6.3,1.25,-.8],s:[.3,.07,.07],col:'#2a2a2e'},{c:[-6.3,1.55,0],s:[.3,.07,.07],col:'#2a2a2e'},{c:[-6.3,1.05,.8],s:[.3,.07,.07],col:'#2a2a2e'}],
  ribbon:true, camDist:8.5, camHeight:2.4, orbit:.12, autoOrbit:0, target:[0,1.2,0], groundY:0, bgTop:'#1a2030', bgBottom:'#4a5262', ground:'#4a4c52', post:{bloom:.9,bloomThresh:.9},
  presets:{ 'Tracers':{}, 'Smoke trails':{style:'Smoke trail',rate:2}, 'Plasma bolts':{style:'Plasma',bspeed:28,trail:2}, 'Bullet time':{style:'Bullet time',speed:.06,rate:4,trail:1.5}, 'Minigun':{rate:12,spread:1.6,trail:.7} } });
