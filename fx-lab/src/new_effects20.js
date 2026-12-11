/* =====================================================================
   117–124 — Blood: Impact Splatter, Blood Pool, Sword Slash, Arterial Spurt,
   Wall Splatter & Drips, Damage Screen, Blood Trail, Slash Wounds (full body).
   Shared BLOOD kit on the QK particle runtime:
   · droplets: stretched glossy billboards under gravity
   · Splat behavior: a droplet that reaches the floor / wall dies and leaves a decal there —
     round splats for steep hits, directional streaks (tail pointing along travel) for glancing
     hits, small drops for small droplets; decals spread on impact, then dry darker
   · Drip behavior: wall runs that slow down and stop, drawn as untapered trail ribbons
   · decals: horizontal billboards on the floor, planes on walls, no soft fade, capped count
   ===================================================================== */
QK.plugins.Splat=(sys,j)=>({i(){},u(p){ const W=j.world; if(!W) return; let kind=0;
  if(p.pos[1]<=j.y) kind=1; else if(j.wallZ!=null&&p.pos[2]<=j.wallZ&&p.pos[1]<j.wallTop) kind=2; if(!kind) return;
  const v=p.vel, R=Math.random, sp=Math.hypot(v[0],v[1],v[2]), sz=p.size[0]*j.mul*2.4*(.75+.5*R())*(1+Math.min(1.5,sp*.07));
  if(kind===1){ const t=W.sys[j.ground]; if(t){ const hs=Math.hypot(v[0],v[2]), streak=hs>2.2&&hs>Math.abs(v[1])*.7;
      const tile=streak?6+Math.floor(R()*4):sz>.16?Math.floor(R()*6):10+Math.floor(R()*3);
      t.inject({pos:[p.pos[0],j.y+.002+R()*.004,p.pos[2]],size:sz*(streak?2.4:1.7),rot:streak?Math.atan2(v[2],v[0]):R()*6.283,tile}); } }
  else { const t=W.sys[j.wall]; if(t){ const hs=Math.hypot(v[0],v[1]), streak=hs>2&&hs>Math.abs(v[2])*.6, a=streak?Math.atan2(v[1],v[0]):R()*6.283;
      t.inject({pos:[p.pos[0],p.pos[1],j.wallZ+.004+R()*.004],size:sz*(streak?2.4:1.7),q:[0,0,Math.sin(a/2),Math.cos(a/2)],tile:streak?6+Math.floor(R()*4):sz>.16?Math.floor(R()*6):10+Math.floor(R()*3)}); } }
  if(j.onHit) j.onHit(p,kind); p.age=p.life+1; }});
/* decal life: quick spread, drying (darker), fade out at the end */
QK.plugins.Decal=(sys,j)=>({i(p){ p.c0=p.col.slice(); },u(p){ const a=p.age, s=.45+.55*Math.min(1,a/j.spread), dry=Math.min(1,a/j.dry), f=Math.min(1,(p.life-a)/j.fade);
  p.size[0]=p.ss[0]*s; p.size[1]=p.ss[1]*s; p.size[2]=p.ss[2]*s; const k=1-.45*dry; p.col[0]=p.c0[0]*k; p.col[1]=p.c0[1]*k*(1-.3*dry); p.col[2]=p.c0[2]*k; p.col[3]=p.c0[3]*f; }});
/* wall drip: runs down, slows as it loses volume, wiggles a little, then stops */
QK.plugins.Drip=(sys,j)=>({i(p){ p.v0=j.speed*(.5+Math.random()); p.stop=j.len*(.3+Math.random()); p.trav=0; p.ph=Math.random()*9; },
  u(p,dt){ if(p.trav<p.stop){ const s=p.v0*Math.max(.12,1-p.trav/p.stop); p.vel=[Math.sin(p.age*2.3+p.ph)*.02*s,-s,0]; p.trav+=s*dt; p.size[0]=p.ss[0]*(1-.55*p.trav/p.stop); } else p.vel=[0,0,0]; }});
const BLOOD={
  /* the shared systems; names are referenced by Splat */
  nodes(P,o={}){ const tint=hex2lin(P.blood), col={r:tint[0],g:tint[1],b:tint[2],a:1}, gy=o.gy??0;
    const splat={type:'Splat',y:gy,wallZ:o.wallZ??null,wallTop:o.wallTop??99,ground:'gdec',wall:'wdec',mul:P.splatSize,onHit:o.onHit};
    const dec={type:'Decal',spread:.12,dry:P.dry,fade:2};
    return [
      {name:'drops',ps:{...QJ.ps({startLife:QJ.K(4),startSize:QJ.I(.02,.05),emissionOverTime:QJ.K(0),renderMode:1,speedFactor:.1,lengthFactor:1.2,startColor:{type:'ConstantColor',color:col},maxParticle:3000,mat:{tex:'bdrop',blend:1}}),
        behaviors:[{type:'ApplyForce',direction:[0,-1,0],magnitude:QJ.K(9.8)},splat]}},
      {name:'mist',ps:QJ.ps({startLife:QJ.I(.35,.7),startSize:QJ.I(.15,.35),emissionOverTime:QJ.K(0),startColor:{type:'ConstantColor',color:{...col,a:.5}},maxParticle:300,mat:{tex:'bmist',blend:1},
        behaviors:[{type:'SizeOverLife',size:QJ.B(.5,1,1.3,1.5)},{type:'ColorOverLife',color:QJ.G([[[1,1,1],0],[[1,1,1],1]],[[1,0],[.8,.3],[0,1]])},{type:'SpeedOverLife',speed:QJ.B(1,.3,.1,0)}]})},
      {name:'gdec',ps:{...QJ.ps({startLife:QJ.K(P.decalLife),startSize:QJ.K(.1),emissionOverTime:QJ.K(0),renderMode:4,uTileCount:4,vTileCount:4,startColor:{type:'ConstantColor',color:col},maxParticle:P.maxDecals,mat:{tex:'bsplat',blend:1,decal:true},renderOrder:-1}),behaviors:[dec]}},
      {name:'wdec',ps:{...QJ.ps({startLife:QJ.K(P.decalLife),startSize:QJ.K(.1),emissionOverTime:QJ.K(0),renderMode:2,uTileCount:4,vTileCount:4,startColor:{type:'ConstantColor',color:col},maxParticle:P.maxDecals,mat:{tex:'bsplat',blend:1,decal:true},renderOrder:-1}),behaviors:[dec]}},
      ...(o.drips?[{name:'drip',ps:{...QJ.ps({startLife:QJ.K(P.decalLife),startSize:QJ.I(.018,.035),emissionOverTime:QJ.K(0),renderMode:3,rendererEmitterSettings:{startLength:QJ.K(900)},trailMinStep:.006,
        startColor:{type:'ConstantColor',color:col},maxParticle:400,mat:{tex:'line',blend:1,decal:true,trailFade:false}}),behaviors:[{type:'Drip',speed:P.dripSpeed,len:P.dripLen}]}}]:[]) ]; },
  build(P,o){ const w=QK.build(BLOOD.nodes(P,o)); w.sys={}; w.systems.forEach(s=>{ w.sys[s.uuid]=s; s.behaviors.forEach(b=>{ if(b.json.type==='Splat') b.json.world=w; }); }); return w; },
  /* spray n droplets from p along dir (cone spread a), speed range */
  spray(w,p,dir,n,a,s0,s1,size=1){ const R=Math.random, d=V3.nrm(dir), up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0], x=V3.nrm(V3.crs(up,d)), y=V3.crs(d,x);
    for(let i=0;i<n;i++){ const th=R()*6.283, r=Math.tan(a)*Math.sqrt(R()), v=V3.nrm([d[0]+(x[0]*Math.cos(th)+y[0]*Math.sin(th))*r,d[1]+(x[1]*Math.cos(th)+y[1]*Math.sin(th))*r,d[2]+(x[2]*Math.cos(th)+y[2]*Math.sin(th))*r]), s=s0+(s1-s0)*R()*R();
      w.sys.drops.inject({pos:p,vel:[v[0]*s,v[1]*s,v[2]*s],size:(.018+.06*Math.pow(R(),2))*size}); } },
  mist(w,p,dir,n,size=1){ const R=Math.random; for(let i=0;i<n;i++) w.sys.mist.inject({pos:p,vel:[dir[0]*1.5+(R()-.5)*1.2,dir[1]*1.5+(R()-.5)*1.2+.3,dir[2]*1.5+(R()-.5)*1.2],size:(.12+.25*R())*size,rot:R()*6.28}); },
  schema:{ blood:'#5c0207', splatSize:[1,.3,3,.01,'Splat size'], dry:[25,1,120,1,'Dry time (s)'], decalLife:{v:60,min:5,max:300,step:1,label:'Decal life (s)',rebuild:1}, maxDecals:{v:900,min:50,max:4000,step:50,label:'Max decals',rebuild:1} },
  stylized:{ 'Alien (green)':{blood:'#1e6a06'}, 'Robot (oil)':{blood:'#0a0a0c'}, 'Mutant (blue)':{blood:'#08206a'} }
};
const BL_WALLZ=-2.5, BL_DUMMY={c:[0,.95,0],s:[.26,.95,.18]};
const rayBox=(ro,rd,c,s)=>{ let t0=-1e9,t1=1e9,ax=-1; for(let k=0;k<3;k++){ const a=(c[k]-s[k]-ro[k])/rd[k], b=(c[k]+s[k]-ro[k])/rd[k], lo=Math.min(a,b), hi=Math.max(a,b); if(lo>t0){t0=lo;ax=k;} t1=Math.min(t1,hi); } return t0<=t1&&t0>0?{t:t0,ax}:null; };

/* 117 — Impact Splatter */
function bloodHit(self,P,ro,rd){ const w=self.world, D=BL_DUMMY; let p, d;
  const h=ro&&rayBox(ro,rd,D.c,D.s); if(h){ p=[ro[0]+rd[0]*h.t,ro[1]+rd[1]*h.t,ro[2]+rd[2]*h.t]; d=rd; }
  else { const R=Math.random; p=[D.c[0]+(R()-.5)*.4,.9+R()*.8,D.s[2]]; d=V3.nrm([(R()-.5)*.6,(R()-.2)*.3,-1]); }
  const exit=[p[0]+d[0]*.4,p[1]+d[1]*.4,p[2]-D.s[2]*2.1];
  BLOOD.spray(w,exit,d,Math.round(60*P.amount),P.spread,3,10*P.force); BLOOD.mist(w,exit,d,Math.round(6*P.amount),1.2);
  BLOOD.spray(w,p,[-d[0],-d[1]+.2,-d[2]],Math.round(18*P.amount),.7,.8,3*P.force,.8); BLOOD.mist(w,p,[-d[0]*.5,0,-d[2]*.5],3,.7); }
const BloodImpact=quarksFX({ id:'blood_impact', name:'Impact Splatter', tag:'Blood · directional spray, floor + wall decals',
  blurb:'Hits on a training dummy: a forward spray and mist burst out of the exit side, a smaller back-spatter flies toward the shooter, and every droplet that lands leaves a decal — round splats from steep hits, streaks pointing along the flight for glancing ones — on the floor and the back wall. Tap the dummy to hit it there.',
  fieldName:'Impact', field:{ auto:[1.4,0,6,.05,'Auto hit (s, 0=off)'], amount:[1,.2,3,.05,'Amount'], force:[1,.3,2.5,.01,'Force'], spread:[.35,.05,1,.01,'Spread'], ...BLOOD.schema },
  make:(P,self)=>{ self.next=0; return BLOOD.build(P,{wallZ:BL_WALLZ}); },
  pointer:(self,e,P)=>{ if(e.first){ const r=self.ray(e); bloodHit(self,P,r.ro,r.rd); return []; } },
  frame:(self,P,dt,T)=>{ if(P.auto>0&&T>self.next){ self.next=T+P.auto; bloodHit(self,P); } },
  objects:()=>[{...BL_DUMMY,col:'#8a7a62'},{c:[0,2.5,BL_WALLZ-.1],s:[6,2.5,.1],col:'#9a948a'}],
  presets:{ 'Impact splatter':{}, 'Heavy hits':{amount:2.4,force:1.6,auto:.8}, 'Slow drips of hits':{auto:3,amount:.6}, ...BLOOD.stylized },
  camDist:7, camHeight:2.6, orbit:.85, autoOrbit:0, target:[0,1,-1], soft:.03, bgTop:'#3a4250', bgBottom:'#9aa0a8', ground:'#7a766e', post:{bloom:.25,bloomThresh:1.3,vignette:.3} });

/* 118 — Blood Pool: ray-traced glossy puddle with ripples */
function bloodPoolMake(P,self){ self.rips=[]; self.p0=self.T||0; self.nextD=0;
    const w=BLOOD.build(P,{onHit:(p,k)=>{ if(k===1){ self.rips.push([p.pos[0],p.pos[2],self.T,Math.min(1,p.size[0]*25)]); if(self.rips.length>8) self.rips.shift();
      if(p.size[0]>.02) BLOOD.spray(self.world,[p.pos[0],.02,p.pos[2]],[0,1,0],5,.9,.4,1.4,.4); } }}); w.sys.gdec.maxParts=P.maxDecals; return w; }

const BloodPool=quarksFX({ id:'blood_pool', name:'Blood Pool', tag:'Blood · glossy spreading puddle, drips + ripples',
  blurb:'Blood drips off a table edge into a spreading pool. The pool is shaded in the ground pass: a lobed, noise-edged shape that grows over time, a meniscus that tilts the normal at the rim, Fresnel reflection of the sky (try the photo sky), a sharp specular, and ring ripples from every drip. Drops that miss the pool leave splats.',
  fieldName:'Pool', field:{ rate:[2.5,0,15,.1,'Drips / s'], maxR:[.9,.2,2.5,.01,'Max size'], spreadT:[18,2,90,.5,'Spread time (s)'], gloss:[1,0,2,.01,'Gloss'], visc:[1,0,3,.05,'Edge roughness'], cycle:[60,10,240,1,'Reset after (s)'], ...BLOOD.schema },
  sceneGLSL:`uniform vec2 uSrc; uniform float uPoolR,uGloss,uVisc; uniform vec3 uBlood; uniform vec4 uRip[8];
    float pH(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
    float pN(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(pH(vec3(i,0)),pH(vec3(i+vec2(1,0),0)),f.x),mix(pH(vec3(i+vec2(0,1),0)),pH(vec3(i+1.,0)),f.x),f.y); }
    float poolD(vec2 x){ vec2 d=x-uSrc; float a=atan(d.y,d.x), r=uPoolR*(1.+.2*sin(a*3.+1.3)+.1*sin(a*5.+.4)+.06*sin(a*9.+2.)), d0=length(d)-r;
      float d1=length(x-uSrc-vec2(cos(1.1),sin(1.1))*uPoolR*.8)-uPoolR*.45, d2=length(x-uSrc-vec2(cos(3.6),sin(3.6))*uPoolR*.7)-uPoolR*.35, k=.25*uPoolR+.01;
      float h=clamp(.5+.5*(d1-d0)/k,0.,1.); d0=mix(d1,d0,h)-k*h*(1.-h); h=clamp(.5+.5*(d2-d0)/k,0.,1.); d0=mix(d2,d0,h)-k*h*(1.-h);
      return d0+(pN(x*9.)-.5)*.035*uVisc*min(1.,uPoolR*3.); }
    #define QKGROUND
    vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ float d=poolD(p.xz); vec3 L=normalize(vec3(.4,.8,.45));
      if(d>0.) return lit*(1.-.35*exp(-d*28.)*step(.01,uPoolR));
      vec2 e=vec2(.008,0.); vec2 gr=vec2(poolD(p.xz+e.xy)-poolD(p.xz-e.xy),poolD(p.xz+e.yx)-poolD(p.xz-e.yx))/(2.*e.x);
      vec3 n=vec3(0.,1.,0.); n.xz+=gr*exp(d*30.)*.9;
      for(int i=0;i<8;i++){ vec4 R=uRip[i]; float age=uT-R.z; if(age<0.||age>3.||R.w<=0.) continue; vec2 dd=p.xz-R.xy; float r=length(dd), ph=r-age*.32;
        n.xz+=dd/max(r,1e-4)*R.w*exp(-age*1.4)*sin(ph*70.)*exp(-ph*ph*160.)*.9; }
      n=normalize(n); vec3 r=reflect(rd,n), sky=mix(uBot,uTop,smoothstep(-.1,.6,r.y));
      if(uPhoto==1) sky=pow(textureLod(uSky,vec2(atan(r.z,r.x)/6.2831853+.5,acos(clamp(r.y,-1.,1.))/3.1415927),0.).rgb,vec3(2.2));
      float fr=.03+.97*pow(1.-max(dot(-rd,n),0.),5.), dep=smoothstep(0.,-.12,d);
      vec3 base=uBlood*(.22+.4*max(dot(n,L),0.))*mix(1.4,.55,dep);
      return mix(base,sky,fr*uGloss)+vec3(1.,.92,.88)*pow(max(dot(r,L),0.),350.)*5.*uGloss; }`,
  uniforms:(self,P)=>{ const R=new Float32Array(32); (self.rips||[]).slice(-8).forEach((r,i)=>R.set(r,i*4)); const age=self.T-(self.p0??0);
    return {uSrc:[.55,.25],uPoolR:P.maxR*(1-Math.exp(-Math.max(0,age)/P.spreadT*2.2)),uGloss:P.gloss,uVisc:P.visc,uBlood:hex2lin(P.blood),uRip:{v4:R}}; },
  make:(P,self)=>bloodPoolMake(P,self),
  frame:(self,P,dt,T)=>{ if(self.p0>T) self.p0=T; if(T-self.p0>P.cycle){ self.world=bloodPoolMake(P,self); self.p0=T; return; }
    if(P.rate>0&&T>self.nextD){ self.nextD=T+1/P.rate*(.6+Math.random()*.8); self.world.sys.drops.inject({pos:[.55+(Math.random()-.5)*.03,1.6,.25],vel:[0,-.2,0],size:.035+Math.random()*.02}); } },
  objects:()=>[{c:[.2,1.68,-.3],s:[1,.05,.6],col:'#5a4634'},{c:[-.65,.84,-.75],s:[.05,.84,.05],col:'#4a3a2a'},{c:[1.05,.84,-.75],s:[.05,.84,.05],col:'#4a3a2a'}],
  presets:{ 'Blood pool':{}, 'Fast bleed':{rate:9,spreadT:6,maxR:1.6}, 'Photo reflections':{sky:'Bridge photo'}, 'Thick & matte':{gloss:.35,visc:2.2}, ...BLOOD.stylized },
  camDist:4.2, camHeight:2.1, orbit:.55, autoOrbit:.02, target:[.4,.4,0], soft:.02, bgTop:'#2a3240', bgBottom:'#8a909a', ground:'#6e6a64', post:{bloom:.35,bloomThresh:1.1,vignette:.35} });

/* 119 — Sword Slash Spray */
const BloodSlash=quarksFX({ id:'blood_slash', name:'Sword Slash Spray', tag:'Blood · blade arc + tangential spray',
  blurb:'Sword slashes across a dummy: a bright blade arc sweeps through, and where the blade passes the body it flings blood tangentially along the swing. The droplets land as a curved line of streaks on the floor, each streak pointing along its flight. Alternates horizontal and diagonal cuts; tap to slash.',
  fieldName:'Slash', field:{ interval:[1.3,0,6,.05,'Slash every (s, 0=off)'], amount:[1,.2,3,.05,'Amount'], swing:[.22,.08,.6,.01,'Swing time (s)'], arcCol:'#cfe4ff', arcI:[1.6,0,5,.05,'Arc glow'], ...BLOOD.schema },
  make:(P,self)=>{ self.sl=null; self.k=0; self.next=.3; return BLOOD.build(P,{}); },
  pointer:(self,e,P)=>{ if(e.first){ BloodSlash._go(self); return []; } },
  frame:(self,P,dt,T)=>{ if(P.interval>0&&T>self.next){ self.next=T+P.interval; BloodSlash._go(self); } const s=self.sl; if(!s) return;
    const u=(T-s.t0)/P.swing; if(u>1.6){ self.sl=null; return; } const th=s.dir*(-1.35+2.7*Math.min(1,u)), p=BloodSlash._pt(s,th), D=BL_DUMMY;
    if(u<=1&&Math.abs(p[0]-D.c[0])<D.s[0]+.08&&p[1]>.15&&p[1]<1.95&&Math.abs(p[2])<.3){ const tg=V3.nrm(V3.sub(BloodSlash._pt(s,th+.02*s.dir),p)); const n=Math.round(10*P.amount);
      BLOOD.spray(self.world,p,[tg[0]+(Math.random()-.5)*.3,tg[1]+.25,tg[2]-.15],n,.25,4,9); if(Math.random()<.4) BLOOD.mist(self.world,p,tg,1,.8); } },
  draw:(self,ctx,P)=>{ const s=self.sl; if(!s) return; const u=(self.T-s.t0)/P.swing, th=s.dir*(-1.35+2.7*Math.min(1,u)), fade=u<1?1:Math.max(0,1-(u-1)/.6), v=[], ac=hex2lin(P.arcCol), n=24, span=1.1;
    for(let k=0;k<n;k++){ const f0=k/n, f1=(k+1)/n, a0=th-s.dir*span*f0, a1=th-s.dir*span*f1, o0=BloodSlash._pt(s,a0), o1=BloodSlash._pt(s,a1), i0=BloodSlash._pt(s,a0,.55), i1=BloodSlash._pt(s,a1,.55);
      if(s.dir*a1<-1.35) break; const c0=[ac[0],ac[1],ac[2],P.arcI*(1-f0)*fade*.9], c1=[ac[0],ac[1],ac[2],P.arcI*(1-f1)*fade*.9], z0=[...ac,0];
      v.push(...o0,f0,.5,...c0, ...i0,f0,0,...z0, ...o1,f1,.5,...c1, ...o1,f1,.5,...c1, ...i0,f0,0,...z0, ...i1,f1,0,...z0); }
    QKR.tris(v,ctx,{tex:'line',blend:2}); },
  objects:()=>[{...BL_DUMMY,col:'#8a7a62'}],
  presets:{ 'Sword slash':{}, 'Frenzy':{interval:.45,swing:.14,amount:1.4}, 'Slow-mo':{timeScale:.25,interval:1.6}, 'Katana (red arc)':{arcCol:'#ff6060',arcI:2.4}, ...BLOOD.stylized },
  camDist:6.5, camHeight:3.2, orbit:.7, autoOrbit:.04, target:[0,.9,0], soft:.03, bgTop:'#2a2e38', bgBottom:'#7a7e86', ground:'#77736c', post:{bloom:.7,bloomThresh:1,vignette:.3} });
BloodSlash._go=self=>{ const tilts=[0,.55,-.55,.25,-.3]; self.sl={t0:self.T,dir:self.k%2?-1:1,tilt:tilts[self.k%tilts.length]}; self.k++; };
BloodSlash._pt=(s,th,f=1)=>{ const C=[0,1.15,1.2], R=1.2*f, U=[Math.cos(s.tilt),Math.sin(s.tilt),0]; return [C[0]+R*Math.sin(th)*U[0],C[1]+R*Math.sin(th)*U[1],C[2]-R*Math.cos(th)]; };

/* 120 — Arterial Spurt */
const BloodSpurt=quarksFX({ id:'blood_spurt', name:'Arterial Spurt', tag:'Blood · heartbeat-pulsed stream, pooling',
  blurb:'A pulsing arterial stream: emission rate and exit speed follow a heartbeat curve, so the jet surges and falls back in rhythm. The stream breaks into droplets that streak across the floor, and repeated hits build up pooled blood where it lands.',
  fieldName:'Spurt', field:{ bpm:[90,30,180,1,'Heart rate (BPM)'], pressure:[1,.2,2.5,.01,'Pressure'], rate:[260,20,800,5,'Droplets / s (peak)'], spread:[.08,0,.5,.005,'Spread'], aim:[.35,-.3,1,.01,'Aim up'], ...BLOOD.schema },
  make:(P,self)=>{ self.acc=0; self.hits=0; return BLOOD.build(P,{onHit:(p,k)=>{ if(k===1&&++self.hits%22===0) self.world.sys.gdec.inject({pos:[p.pos[0],.001,p.pos[2]],size:.25+Math.random()*.35,rot:Math.random()*6.28,tile:13+Math.floor(Math.random()*3)}); }}); },
  frame:(self,P,dt,T)=>{ const ph=(T*P.bpm/60)%1, pulse=Math.pow(Math.max(0,Math.sin(ph*Math.PI*2)),3)+.6*Math.pow(Math.max(0,Math.sin((ph-.18)*Math.PI*2)),6)+.06;
    self.acc+=dt*P.rate*pulse; const n=Math.floor(self.acc); self.acc-=n; const src=[.27,1.32,.05], dir=[1,P.aim,.15];
    if(n>0) BLOOD.spray(self.world,src,dir,n,P.spread,2.2*P.pressure*(.55+.45*pulse),4.2*P.pressure*(.55+.45*pulse),.8);
    if(pulse>.9&&Math.random()<.2) BLOOD.mist(self.world,src,V3.nrm(dir),1,.5); },
  objects:()=>[{...BL_DUMMY,col:'#8a7a62'}],
  presets:{ 'Arterial spurt':{}, 'Racing heart':{bpm:150,pressure:1.3}, 'Weak pulse':{bpm:50,pressure:.55,rate:120}, 'Fountain':{aim:.9,pressure:1.4}, ...BLOOD.stylized },
  camDist:6.2, camHeight:2.4, orbit:-.35, autoOrbit:.03, target:[1.4,.7,0], soft:.03, bgTop:'#2a2e38', bgBottom:'#7a7e86', ground:'#77736c', post:{bloom:.25,bloomThresh:1.3,vignette:.3} });

/* 121 — Wall Splatter & Drips */
const BW_Z=-1.5;
const BloodWall=quarksFX({ id:'blood_wall', name:'Wall Splatter & Drips', tag:'Blood · wall decals + running drips',
  blurb:'Sprays hit a wall and stick as splats and streaks; from the heavier splats, drips run down the wall, slowing as they lose volume, wiggling slightly and stopping at different lengths, leaving untapered trails. Tap the wall to splash it there.',
  fieldName:'Wall', field:{ auto:[1.6,0,6,.05,'Auto splash (s, 0=off)'], amount:[1,.2,3,.05,'Amount'], drips:[3,0,10,1,'Drips per splash'], dripSpeed:{v:.35,min:.05,max:1.5,step:.01,label:'Drip speed',rebuild:1},
    dripLen:{v:1.4,min:.2,max:3,step:.05,label:'Drip length',rebuild:1}, ...BLOOD.schema },
  make:(P,self)=>{ self.next=0; return BLOOD.build(P,{wallZ:BW_Z,wallTop:4.6,drips:true}); },
  pointer:(self,e,P)=>{ if(!e.first) return; const r=self.ray(e); if(r.rd[2]>=-1e-3) return []; const t=(BW_Z-r.ro[2])/r.rd[2]; BloodWall._hit(self,P,[r.ro[0]+r.rd[0]*t,r.ro[1]+r.rd[1]*t]); return []; },
  frame:(self,P,dt,T)=>{ if(P.auto>0&&T>self.next){ self.next=T+P.auto; BloodWall._hit(self,P,[(Math.random()-.5)*5,1.4+Math.random()*2.2]); }
    for(const d of self.pend||[]) if(T>=d.t) self.world.sys.drip.inject({pos:d.p,size:d.s}); self.pend=(self.pend||[]).filter(d=>T<d.t); },
  objects:()=>[{c:[0,2.4,BW_Z-.1],s:[6,2.4,.1],col:'#c8c2b6'}],
  presets:{ 'Wall splatter':{}, 'Long runs':{dripLen:2.6,dripSpeed:.25,drips:5}, 'Heavy':{amount:2.2,drips:7}, 'Dark wall':{bgTop:'#101216',bgBottom:'#2a2c30',ground:'#24262a'}, ...BLOOD.stylized },
  camDist:6, camHeight:2.4, orbit:.12, autoOrbit:0, target:[0,2.1,BW_Z], soft:.03, bgTop:'#3a4250', bgBottom:'#9aa0a8', ground:'#5a5650', post:{bloom:.2,bloomThresh:1.4,vignette:.35} });
BloodWall._hit=(self,P,h)=>{ const w=self.world, from=[h[0]+(Math.random()-.5)*.3,h[1]+.1,BW_Z+1.2]; BLOOD.spray(w,from,[h[0]-from[0],h[1]-from[1],BW_Z-from[2]],Math.round(55*P.amount),.32,5,11);
  BLOOD.mist(w,[h[0],h[1],BW_Z+.15],[0,0,1],3,1); self.pend=self.pend||[];
  for(let i=0;i<P.drips;i++) self.pend.push({t:self.T+.15+Math.random()*.5,p:[h[0]+(Math.random()-.5)*.45,h[1]-.05-Math.random()*.15,BW_Z+.006],s:.02+Math.random()*.022}); };

/* 122 — Damage Screen (screen space) */
const BloodScreen={ id:'blood_screen', name:'Damage Screen', tag:'Blood · screen-space hit splatter + damage vignette',
  blurb:'First-person damage feedback: each hit throws a splat onto the "lens" — an irregular blob with satellite droplets and drips that run down — which refracts and tints the view, glints, then dries darker and fades. Damage drives a pulsing red vignette, desaturation and a hit shake. Tap to take a hit.',
  schema:{ Hits:{ auto:[1.5,0,6,.05,'Auto hit (s, 0=off)'], size:[1,.3,2.5,.01,'Splat size'], drips:[1,0,3,.05,'Drips'], life:[7,2,20,.1,'Fade time (s)'], refr:[1,0,3,.05,'Refraction'] },
    Damage:{ vign:[1,0,3,.05,'Damage vignette'], pulse:[1,0,3,.05,'Heartbeat pulse'], desat:[.6,0,1,.01,'Desaturate when hurt'], shake:[1,0,3,.05,'Hit shake'], heal:[.08,0,.5,.005,'Recovery / s'] },
    Look:{ blood:'#7a0308', backdrop:{v:'Bridge photo',options:['Bridge photo','Dark corridor']}, pan:[.03,0,.3,.005,'Camera pan'] } },
  postDefaults:{bloom:.3,bloomThresh:1.2,vignette:.2},
  presets:{ 'Damage screen':{}, 'Near death':{auto:.6,heal:.02,vign:1.6,pulse:1.8}, 'Light scratches':{size:.6,drips:.3,vign:.4}, 'Corridor':{backdrop:'Dark corridor'}, 'Alien (green)':{blood:'#1e6a06'} },
  init(){ QKR.init(); this.p=frag(`uniform float uAspect,uT,uLife,uRefr,uDrips,uDmg,uVign,uPulse,uDesat,uShake,uPan,uPhoto; uniform vec3 uBlood; uniform sampler2D uSky; uniform vec4 uH[12],uH2[12];
    vec3 back(vec2 p){ vec2 sh=uShake*.012*vec2(sin(uT*61.),cos(uT*53.)); p+=sh; float yaw=uT*uPan;
      if(uPhoto>.5){ vec3 d=normalize(vec3(p.x,p.y,1.25)); float c=cos(yaw),s=sin(yaw); d=vec3(c*d.x+s*d.z,d.y,-s*d.x+c*d.z);
        return pow(textureLod(uSky,vec2(atan(d.z,d.x)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/3.1415927),0.).rgb,vec3(2.2)); }
      vec2 q=p/(abs(p.y)+.25); float g=fbm(vec3(q.x*2.+yaw*3.,q.y*2.,1.),3); vec3 c=mix(vec3(.03,.035,.04),vec3(.14,.13,.12),g)*(1.-.6*abs(p.y));
      return c+vec3(1.,.8,.55)*.6*exp(-pow(abs(p.x*3.+sin(yaw*3.)),2.)*4.)*step(.3,p.y)*.4; }
    float splat(vec2 p,int i){ vec4 H=uH[i]; float age=uT-uH2[i].x; if(age<0.||age>uLife) return 0.; vec2 d=p-H.xy; float s=H.z, sd=H.w, a=atan(d.y,d.x), l=length(d);
      float r=s*(1.+.22*sin(a*3.+sd)+.13*sin(a*5.+sd*2.1)+.08*sin(a*11.+sd*3.7))*min(1.,age*14.+.25), th=smoothstep(0.,.012,r-l);
      for(int k=0;k<10;k++){ float fk=float(k); vec3 h=vec3(hash(vec3(sd,fk,1.)),hash(vec3(sd,fk,2.)),hash(vec3(sd,fk,3.))); float aa=h.x*6.2832, dd=s*(1.15+1.3*h.y), rr=s*(.04+.12*h.z*h.z);
        th=max(th,smoothstep(0.,.005,rr-length(d-vec2(cos(aa),sin(aa))*dd))); }
      for(int k=0;k<3;k++){ float fk=float(k); if(fk>=uDrips*2.) break; vec3 h=vec3(hash(vec3(sd,fk,5.)),hash(vec3(sd,fk,6.)),hash(vec3(sd,fk,7.)));
        float x0=(h.x-.5)*s*1.3, L=min(s*(1.5+3.*h.y),age*s*(.6+h.z))*uDrips, y=-d.y-s*.4, w=s*(.05+.05*h.z)*(1.-.5*clamp(y/max(L,1e-3),0.,1.)), xx=d.x-x0-sin(y*20.+sd)*.004;
        if(y>-s*.3&&y<L) th=max(th,smoothstep(0.,.004,w-abs(xx))); th=max(th,smoothstep(0.,.004,w*1.7-length(vec2(xx,y-L)))); }
      return th*(1.-smoothstep(uLife*.7,uLife,age)); }
    void main(){ vec2 p=(vUv-.5)*vec2(uAspect,1.); float T=0., dry=0.;
      for(int i=0;i<12;i++){ float s=splat(p,i); if(s>T){ T=s; dry=clamp((uT-uH2[i].x)/uLife,0.,1.); } }
      vec2 g=vec2(dFdx(T),dFdy(T)); vec3 c=back(p-g*uRefr*6.); float lu=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(lu),uDmg*uDesat);
      vec3 tint=pow(uBlood,vec3(1.+dry*.6))*(1.-dry*.35); c=mix(c,c*tint*1.8+tint*.12,clamp(T*1.3,0.,1.));
      vec3 n=normalize(vec3(-g*120.,1.)); float sp=pow(max(dot(n,normalize(vec3(-.4,.5,1.))),0.),40.)*T*(1.-dry);
      c+=vec3(1.,.85,.85)*sp*1.5; c*=1.-.35*smoothstep(.6,1.,T)*(1.-dry);
      float hb=fract(uT*1.25), beat=exp(-hb*9.)+.5*exp(-max(hb-.2,0.)*12.)*step(.2,hb), v=smoothstep(.35,1.15,length(p*vec2(.75,1.)));
      c=mix(c,uBlood*.6,v*uDmg*uVign*(.55+.45*beat*uPulse)); c*=1.-v*uDmg*.5;
      o=vec4(c,1.); }`); this.hits=[]; this.next=0; this.dmg=0; this.sh=0; this.T=0; },
  build(){ this.hits=[]; this.dmg=0; }, dispose(){},
  hit(x,y,P){ this.hits.push([x,y,(.06+.07*Math.random())*P.size,Math.random()*90,this.T]); if(this.hits.length>12) this.hits.shift(); this.dmg=Math.min(1,this.dmg+.28); this.sh=1; },
  update(dt,t,P){ this.T+=dt; if(P.auto>0&&this.T>this.next){ this.next=this.T+P.auto*(.6+Math.random()*.8); const a=rw/rh; this.hit((Math.random()-.5)*a*.9,(Math.random()-.5)*.8,P); }
    this.dmg=Math.max(0,this.dmg-dt*P.heal); this.sh=Math.max(0,this.sh-dt*5); },
  render(out,P,t){ const H=new Float32Array(48), H2=new Float32Array(48); this.hits.forEach((h,i)=>{ H.set(h.slice(0,4),i*4); H2.set([h[4],0,0,0],i*4); });
    pass(this.p,{uAspect:rw/rh,uT:this.T,uLife:P.life,uRefr:P.refr,uDrips:P.drips,uDmg:this.dmg,uVign:P.vign,uPulse:P.pulse,uDesat:P.desat,uShake:this.sh*P.shake,uPan:P.pan,uPhoto:P.backdrop==='Bridge photo'?1:0,
      uBlood:hex2lin(P.blood),uSky:QKR.texOf('sky'),uH:{v4:H},uH2:{v4:H2}},out); },
  hud(){ return `damage ${(this.dmg*100|0)}%`; },
  light(){ return [.5,.5]; },
  pointer(e,P){ if(e.first){ this.hit((e.x-.5)*rw/rh,e.y-.5,P); } }
};

/* 123 — Blood Trail */
const BloodTrail=quarksFX({ id:'blood_trail', name:'Blood Trail', tag:'Blood · moving drip trail',
  blurb:'A wounded orb wanders across the floor leaving a trail: drops fall from it, the faster it moves the more they land as streaks smeared along its path, and pauses leave little clusters — the trail dries darker behind it.',
  fieldName:'Trail', field:{ rate:[14,0,60,.5,'Drops / s'], speed:[1,0,3,.01,'Walk speed'], severity:[1,.2,3,.05,'Wound size'], ...BLOOD.schema },
  defaults:{},
  make:(P,self)=>{ self.acc=0; self.ph=self.ph||0; return BLOOD.build(P,{}); },
  frame:(self,P,dt,T)=>{ const s=P.speed*(.6+.4*Math.sin(T*.37)*Math.sin(T*.37)); self.ph+=dt*s*.35; const a=self.ph;
    const pos=[3.2*Math.sin(a),.5,2.2*Math.sin(2*a)], vel=[3.2*Math.cos(a)*s*.35,0,4.4*Math.cos(2*a)*s*.35]; self.orb=pos;
    self.acc+=dt*P.rate*(.4+.6*Math.min(1,Math.hypot(vel[0],vel[2]))); const n=Math.floor(self.acc); self.acc-=n;
    for(let i=0;i<n;i++) self.world.sys.drops.inject({pos:[pos[0]+(Math.random()-.5)*.2,.22,pos[2]+(Math.random()-.5)*.2],vel:[vel[0]*1.2+(Math.random()-.5)*.4,-.5,vel[2]*1.2+(Math.random()-.5)*.4],size:(.025+.045*Math.random())*P.severity}); },
  objects:self=>[{c:self.orb||[0,.5,0],r:.38,col:'#7a5a50'}],
  presets:{ 'Blood trail':{}, 'Badly hurt':{rate:40,severity:1.8,speed:.6}, 'Sprinting':{speed:2.4,rate:20}, ...BLOOD.stylized },
  camDist:10, camHeight:8, orbit:.4, autoOrbit:.02, target:[0,0,0], soft:.03, bgTop:'#2a2e38', bgBottom:'#7a7e86', ground:'#8a867e', post:{bloom:.2,bloomThresh:1.4,vignette:.3} });

/* 124 — Slash Wounds: full-body cuts that bleed (objectFX) */
const Wounds = objectFX({ id:'wounds', name:'Slash Wounds', tag:'Full-body cuts + bleeding · game VFX',
  blurb:'Slashes land on the subject one by one: a bright slash flash, then the cut opens into a wet wound (a plane-vs-surface band, tapered at the ends), blood sheets out below it and runs down in drips of different lengths with beads at the tips, glossy and darkening, and a pool collects on the floor. Tap to slash. Works on Figure / Orb / Ring / Crate.',
  fieldName:'Wounds',
  field:{ cuts:[4,1,6,1,'Cuts per cycle'], interval:[1.2,.2,5,.05,'Time between cuts (s)'], hold:[6,0,20,.5,'Hold before reset (s)'], wid:[.03,.005,.08,.001,'Wound width'],
    dripL:[.55,0,1.5,.01,'Drip length'], wet:[1,0,3,.05,'Wetness'], blood:'#6a0208' },
  glsl:OBJX+`uniform vec4 uCC[6],uCN[6],uCD[6],uCS[6]; uniform float uNC,uWid,uDripL,uWet,uPool; uniform vec3 uBlood,uBase;
    vec3 wound(vec3 q){ float op=0., bl=0., fr=0.;
      for(int i=0;i<6;i++){ if(float(i)>=uNC) break; vec4 C=uCC[i], N=uCN[i]; float age=N.w; if(age<0.) continue; vec3 c=C.xyz; float len=C.w, e=dot(q-c,N.xyz), dl=length(q-N.xyz*e-c);
        float tp=max(0.,1.-pow(dl/len,2.)), wd=uWid*tp*min(1.,age*6.)+1e-5; op=max(op,1.-smoothstep(wd*.35,wd,abs(e))); fr=max(fr,(1.-smoothstep(0.,.006,abs(e)))*exp(-age*9.)*step(dl,len));
        if(N.y>.2){ float h=-e/N.y; vec3 tq=q+vec3(0.,h,0.); float dt=length(tq-c);
          if(h>0.&&dt<len*.95){ float fi=float(i), ang=atan(q.z,q.x)*14.+hash(vec3(fi,3.,1.))*20., col=floor(ang), rl=hash(vec3(col,fi,7.)), tt=max(0.,1.-pow(dt/len,2.));
            float L=uDripL*(1.-exp(-age*.45))*(.2+.8*rl)*tt, sheet=(1.-smoothstep(.006+age*.004,.02+age*.01,h))*min(1.,age*3.)*tt;
            float st=abs(fract(ang)-.5), w=.16+.18*rl, strip=(1.-smoothstep(w*.75,w,st))*(1.-smoothstep(L*.85,L,h));
            float bead=(1.-smoothstep(w*1.15,w*1.15+.08,st))*(1.-smoothstep(.0,.014,abs(h-L+.012)))*step(.03,L);
            bl=max(bl,max(sheet,max(strip,bead))); } } }
      return vec3(op,bl,fr); }
    bool keep(vec3 q){ return true; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ vec3 w=wound(q); float dif=max(dot(n,uLight),0.)*.8+.15; vec3 c=uBase*dif, h=normalize(uLight-rd); float sp=pow(max(dot(n,h),0.),80.)*uWet;
      if(w.y>0.) c=mix(c,uBlood*(dif*.75+.12)+sp*vec3(1.,.82,.8)*1.6,w.y*.96);
      if(w.x>0.) c=mix(c,uBlood*(.18+.9*(1.-w.x))+sp*.5,w.x);
      return vec4(c+vec3(1.,.95,.9)*w.z*2.2,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz-vec2(.05,.02)), a=atan(g.z,g.x), R=uPool*(.55+.12*sin(a*3.+1.)+.07*sin(a*7.)), d=r-R;
      if(d<0.){ vec3 n=normalize(vec3(-g.x*exp(d*30.)*.8,1.,-g.z*exp(d*30.)*.8)), rd=normalize(g-uRo), rr=reflect(rd,n); float fr=.04+.96*pow(1.-max(dot(-rd,n),0.),5.);
        return mix(uBlood*.25,mix(uBgBot,uBgTop,clamp(rr.y*1.5+.5,0.,1.)),fr*uWet*.8)+pow(max(dot(rr,uLight),0.),300.)*3.*uWet; }
      return c*(1.-.3*exp(-d*25.)*step(.01,uPool)); }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ vec3 acc=vec3(0.);
      for(int i=0;i<6;i++){ if(float(i)>=uNC) break; float age=uCN[i].w; if(age<0.||age>.3) continue; vec3 cc=uCC[i].xyz, D=uCD[i].xyz, S=uCS[i].xyz; float len=uCC[i].w;
        vec3 A=toWorld(cc-D*len*1.4+S*.05), B=toWorld(cc+D*len*1.4+S*.05); float tr,sp; float d=segRay(ro,rd,A,B,tr,sp), w=.004*tr*(1.-age/.3)+.0005*tr;
        acc+=vec3(1.,.95,.9)*exp(-d*d/(w*w))*2.5*(1.-age/.3)*sin(3.1416*sp); }
      return c+acc; }`,
  uniforms:(P,t,self)=>{ const now=t; self.wc=self.wc||{cuts:[],last:-1e9,t0:now}; const W=self.wc;
    if(W.cuts.length<P.cuts&&now-W.last>P.interval) Wounds._add(self,P,now);
    if(W.cuts.length>=P.cuts&&now-W.last>P.interval+P.hold){ W.cuts=[]; W.last=now; }
    const CC=new Float32Array(24), CN=new Float32Array(24), CD=new Float32Array(24), CS=new Float32Array(24); let pool=0;
    W.cuts.slice(-6).forEach((k,i)=>{ const age=now-k.t; CC.set([...k.c,k.len],i*4); CN.set([...k.N,age],i*4); CD.set([...k.D,0],i*4); CS.set([...k.S,0],i*4); pool+=(1-Math.exp(-age*.12)); });
    self.lastNow=now; return {uCC:{v4:CC},uCN:{v4:CN},uCD:{v4:CD},uCS:{v4:CS},uNC:Math.min(6,W.cuts.length),uWid:P.wid,uDripL:P.dripL,uWet:P.wet,uPool:Math.min(1.1,pool*.28),uBlood:hex2lin(P.blood)}; },
  defaults:{spin:0,base:'#b0a090',camDist:3.4,camHeight:1.5,orbit:0},
  presets:{ 'Slash wounds':{}, 'Many cuts':{cuts:6,interval:.6}, 'Deep & wet':{wid:.04,dripL:1,wet:2}, 'Orb':{shape:'Orb'}, 'Crate':{shape:'Crate'}, 'Turntable':{spin:.25}, 'Alien (green)':{blood:'#1e6a06'} } });
Wounds._add=(self,P,now)=>{ const W=self.wc, R=Math.random, sh=P.shape; let c,S,len;
  /* camera-facing direction in object space (undo the subject's spin), so new cuts land where you can see them */
  const o=P.orbit+now*(P.autoOrbit||0), F=[Math.sin(o),0,-Math.cos(o)], ra=-now*P.spin, cr=Math.cos(ra), sr=Math.sin(ra), OF=[cr*F[0]+sr*F[2],0,-sr*F[0]+cr*F[2]], base=Math.atan2(OF[0],-OF[2]);
  const fr=()=>{ const a=base+(R()-.5)*1.3; return [Math.sin(a),0,-Math.cos(a)]; };
  if(sh==='Orb'){ const a=base+(R()-.5)*1.3, b=(R()-.5)*1.1; S=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)]; c=S.map(v=>v*.8); len=.3+R()*.2; }
  else if(sh==='Crate'){ const k=Math.abs(OF[0])>Math.abs(OF[2])?0:2, sg=Math.sign(OF[k])||-1; S=[0,0,0]; S[k]=sg; c=[(R()-.5)*.9,(R()-.5)*.9,(R()-.5)*.9]; c[k]=sg*.63; len=.3+R()*.15; }
  else if(sh==='Ring'){ const a=R()*6.28, ct=[Math.cos(a)*.7,Math.sin(a)*.7,0], b=.4+R()*.8; S=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),-Math.sin(b)]; c=[ct[0]+S[0]*.25,ct[1]+S[1]*.25,S[2]*.25]; len=.18+R()*.1; }
  else { const d=fr(); if(R()<.72){ S=d; c=[d[0]*.2,-.5+R()*.45,d[2]*.2]; len=.16+R()*.1; } else { const sx=R()<.5?-.28:.28; S=d; c=[sx+d[0]*.07,-.42+R()*.36,d[2]*.07]; len=.09+R()*.05; } }
  const up=[0,1,0], D0=V3.nrm(V3.crs(S,up).map(v=>v||1e-3)), al=(R()-.5)*1.3, ca=Math.cos(al), sa=Math.sin(al), SxD=V3.crs(S,D0);
  const D=V3.nrm([D0[0]*ca+SxD[0]*sa,D0[1]*ca+SxD[1]*sa,D0[2]*ca+SxD[2]*sa]); let N=V3.nrm(V3.crs(D,S)); if(N[1]<0) N=N.map(v=>-v);
  W.cuts.push({c,N,D,S,len,t:now}); W.last=now; };
{ const pu=Wounds.pointer; let moved=0; Wounds.pointer=function(e,P){ if(e.first) moved=0; else moved+=Math.abs(e.dx)+Math.abs(e.dy); return pu.call(this,e,P); };
  Wounds.pointerUp=function(e,P){ if(moved<.01&&this.wc){ Wounds._add(this,P,this.lastNow||0); } }; }
Wounds.hud=function(){ const W=this.wc; return W?`cuts ${W.cuts.length} · t ${(this.lastNow||0).toFixed(1)}`:''; };
