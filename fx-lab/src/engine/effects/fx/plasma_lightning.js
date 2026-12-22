/* Predator Engine · the effect object · Plasma lightning (effects/fx/plasma_lightning.js). v188. Ported from the library's Chroma Lightning.
   What it shows: the example's own bolts (recursive midpoint displacement with forks, flicker and re-strikes, a colour gradient along each bolt, a white-hot core
   in a coloured halo, a flare and sparks where it lands) round a dark glass globe. The example's modes map onto the globe: Sky strikes come down from above
   (Cloud height, in the example's units: 4 = one object radius above the centre) onto the upper half, Ground arcs run between two points of the surface, Tesla
   point strikes from the core out to the surface, Storm mix is the example's mix of the three. The example's ground light becomes the glass: light samples
   along each live bolt light the inside of the globe with the example's falloff.
   Engine systems: the bolts, flares and sparks are the system's glowing strips (emissive layer, fog), the globe's glow goes through the object wrapper (geEm /
   geFog), each live bolt gives a light in its own colours where it lands through the light manager (Ground light scales it), bolts and sparks are drawn from the
   engine's seeded clock (repeatable shots), sparks fall under gravity in the object's frame.
   Not here, with the reason: Strike area (the strikes land on the object, whose size is its own); the mode 'Tap only' and tap-to-strike (no pointer on the object
   in the world); the scene colours and Horizon glow (the world has its own sky and ground); the camera. */
const FXA_CL_PAL={ 'Rainbow mix':GE_CL_PAL, 'Classic blue':[['#9fd0ff','#e8f6ff'],['#6aa8ff','#d8ecff']], 'Pink & orange':[['#ff3fd0','#ff9a2a'],['#ff5a9a','#ffcf4a']], 'Toxic':[['#7aff3a','#e8ff8a'],['#3affb0','#c8ff6a']],
  'Violet':[['#9a4dff','#ff6ae8'],['#c070ff','#e0d0ff']], 'Custom':null };
fxaOrbFx({ name:'Plasma lightning', from:'Chroma Lightning', blend:'premul', core:1.4, halo:1, glsl:`
      uniform vec4 uFxLP[12], uFxLC[12]; uniform int uFxNL; uniform float uFxPool;
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 L=vec3(0.), pn=normalize(p); for(int i=0;i<12;i++){ if(i>=uFxNL) break; vec3 d=uFxLP[i].xyz-p; float r2=dot(d,d);
          L+=uFxLC[i].rgb*uFxLP[i].w*max(dot(-pn,d),.05)*inversesqrt(r2+1e-5)/(r2*40.+.35); }
        float f=fres(n,V,3.); gLit=0.; gEm=L*.07*uFxPool+vec3(.01,.012,.02)*f; return vec4(0.,0.,0.,.15+.3*f); }`,
    u(S,P,V){ return {uFxLP:{v4:S.LP||new Float32Array(48)},uFxLC:{v4:S.LC||new Float32Array(48)},uFxNL:{i:S.nl||0},uFxPool:V.clPool}; },
    tick(S,dt,P,V,seg){ const R=geRnd, rate=V.clRate, I=V.clInt, W=V.clWidth*.18, life0=V.clLife, rs=V.clRestrike|0;   /* the example's width .12 is in its scene's metres: .022 of a radius here */
      this.core=V.clCore; this.halo=V.clHalo;   /* the strips' core and glow */
      const BO={chaos:V.clChaos,gens:V.clGens|0,branch:V.clBranch,blen:V.clBranchLen,lim:1.02}, BS={...BO,lim:1e3};
      if(!S.bolts){ S.bolts=[]; S.sparks=[]; S.LP=new Float32Array(48); S.LC=new Float32Array(48); S.pals={}; }
      const col=()=>{ const pal=FXA_CL_PAL[V.clPalette]; if(!pal) return [FXA.lin(V.clColA),FXA.lin(V.clColB)]; const pr=pal[(R()*pal.length)|0]; return [FXA.lin(pr[0]),FXA.lin(pr[1])]; };
      const onS=()=>{ const z=R()*2-1, t=R()*6.283, r=Math.sqrt(1-z*z); return [r*Math.cos(t),z,r*Math.sin(t)]; };
      const strike=(a,b,o,land)=>{ const c=col(); S.bolts.push({a,b,c,o,land,segs:geBolt(a,b,o),age:0,life:life0*(.7+R()*.6),next:0,strikes:rs});
        if(land) for(let i=0;i<(V.clSparks|0);i++){ const sp=.5+R()*1.25, v=V3.nrm([b[0]+(R()-.5)*1.6,b[1]+(R()-.5)*1.6,b[2]+(R()-.5)*1.6]); S.sparks.push({p:b.slice(),v:[v[0]*sp,v[1]*sp,v[2]*sp],age:0,life:.3+R()*.6,c:R()<.5?c[1]:[1,1,1]}); } };
      const spawn=()=>{ let m=V.clMode; if(m==='Storm mix') m=R()<.65?'Sky strikes':R()<.6?'Ground arcs':'Tesla point';
        if(m==='Sky strikes'){ const g=onS(); g[1]=Math.abs(g[1])*.8+.2; const n=V3.nrm(g); strike([n[0]+(R()-.5)*1.2,V.clHeight*.25,n[2]+(R()-.5)*1.2],n,BS,true); }
        else if(m==='Ground arcs'){ const a=onS(); let b=onS(); for(let j=0;j<8&&V3.dot(a,b)<-.2;j++) b=onS(); strike(a,b,BO,true); }
        else strike([(R()-.5)*.2,(R()-.5)*.2,(R()-.5)*.2],onS(),BO,true); };
      S.acc=(S.acc||0)+dt*rate; let guard=0; while(S.acc>=1&&guard++<8){ S.acc-=1; spawn(); } if(S.acc>1) S.acc=0; if(R()<dt*rate) spawn();
      for(const b of S.bolts){ b.age+=dt; b.next-=dt; if(b.strikes>0&&b.next<=0&&b.age<b.life){ b.segs=geBolt(b.a,b.b,b.o); b.strikes--; b.next=b.life/(rs+1); b.flash=1; } b.flash=(b.flash||1)*Math.exp(-dt*12); }
      S.bolts=S.bolts.filter(b=>b.age<b.life); if(S.bolts.length>24) S.bolts.splice(0,S.bolts.length-24);
      for(const s of S.sparks){ s.age+=dt; s.v[1]-=2.4*dt; s.p=[s.p[0]+s.v[0]*dt,s.p[1]+s.v[1]*dt,s.p[2]+s.v[2]*dt]; } S.sparks=S.sparks.filter(s=>s.age<s.life); if(S.sparks.length>600) S.sparks.splice(0,S.sparks.length-600);
      let nl=0; const mixc=(c,u)=>c[0].map((v,k)=>v+(c[1][k]-v)*u), Ls=[];
      for(const b of S.bolts){ const fl=(.55+.45*R())*Math.pow(1-b.age/b.life,.6)*(1+(b.flash||0)*.8)*I;
        for(const [a,q,w,it,t0,t1] of b.segs) seg(a,q,W*w*(.6+.4*it)*(1+.15*(1-t0)),mixc(b.c,t0),mixc(b.c,t1),fl*it,false);
        const g=b.b, fs=(.35+.4*R())*.2; if(b.land) seg([g[0]*(1-fs*.5),g[1]*(1-fs*.5),g[2]*(1-fs*.5)],[g[0]*(1+fs*1.1),g[1]*(1+fs*1.1),g[2]*(1+fs*1.1)],fs*1.2,b.c[1],b.c[1],fl*.9,true);   /* the flare where it lands */
        const fade=Math.pow(1-b.age/b.life,1.5)*(.55+.45*R())*(1+(b.flash||0));
        for(const u of [1,.6,.25]){ if(nl>=12) break; S.LP.set([b.a[0]+(b.b[0]-b.a[0])*u,b.a[1]+(b.b[1]-b.a[1])*u,b.a[2]+(b.b[2]-b.a[2])*u,fade*I*(u===1?2.2:1)],nl*4); S.LC.set([...mixc(b.c,u),1],nl*4); nl++; }
        if(Ls.length<3){ const k=10*fade*I*V.clPool; Ls.push({l:[g[0]*1.08,g[1]*1.08,g[2]*1.08],c:[b.c[1][0]*k,b.c[1][1]*k,b.c[1][2]*k],r:6}); } }
      S.nl=nl; FXA.light(this,P,Ls);   /* the example's light on the ground, given to the world */
      for(const s of S.sparks){ const k=1-s.age/s.life; seg([s.p[0]-s.v[0]*.025,s.p[1]-s.v[1]*.025,s.p[2]-s.v[2]*.025],s.p,.0045,s.c,[1,1,1],k*2*I,false); } } },
  { clPreset:{v:'Chroma storm',options:['Chroma storm','Classic white-blue','Pink inferno','Ground arcs','Tesla coil','Wild branches','Slow hero strikes'],label:'Lightning: Preset',
      presets:{'Chroma storm':{},'Classic white-blue':{clPalette:'Classic blue',clHalo:.8},'Pink inferno':{clPalette:'Pink & orange',clRate:4},'Ground arcs':{clMode:'Ground arcs',clPalette:'Violet'},
        'Tesla coil':{clMode:'Tesla point',clRate:5,clLife:.25,clPalette:'Classic blue'},'Wild branches':{clBranch:.8,clChaos:.3,clGens:7},'Slow hero strikes':{clRate:.6,clLife:1.2,clRestrike:6,clWidth:.12}}},
    clMode:{v:'Storm mix',options:['Storm mix','Sky strikes','Ground arcs','Tesla point'],label:'Lightning: Mode'}, clRate:[2.2,0,10,.05,'Lightning: Bolts / s'], clLife:[.45,.08,2,.01,'Lightning: Bolt life (s)'],
    clRestrike:[3,0,10,1,'Lightning: Re-strikes'], clHeight:[8,2,16,.1,'Lightning: Cloud height'],
    clGens:[6,3,8,1,'Lightning: Detail'], clChaos:[.22,.02,.5,.005,'Lightning: Chaos'], clBranch:[.45,0,1,.01,'Lightning: Branching'], clBranchLen:[.55,.1,1,.01,'Lightning: Branch length'], clWidth:[.12,.01,.4,.005,'Lightning: Width'],
    clCore:[1.4,0,4,.05,'Lightning: Core'], clHalo:[1,0,4,.05,'Lightning: Glow'], clInt:[1.6,0,5,.05,'Lightning: Intensity'], clSparks:[30,0,120,1,'Lightning: Impact sparks'],
    clPalette:{v:'Rainbow mix',options:Object.keys(FXA_CL_PAL),label:'Lightning: Palette'}, clColA:{v:'#3fffe0',type:'color',label:'Lightning: Colour A (Custom palette)'}, clColB:{v:'#ffe94a',type:'color',label:'Lightning: Colour B (Custom palette)'},
    clPool:[1,0,4,.05,'Lightning: Ground light'] });
