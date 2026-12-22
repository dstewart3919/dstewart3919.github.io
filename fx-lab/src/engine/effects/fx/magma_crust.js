/* Predator Engine · the effect object · Magma (lit crust, glowing cracks) (effects/fx/magma_crust.js). v188. Ported from the library's Lava Flow (LAVA_GLSL lava()).
   What it shows: a crust of Voronoi plates carried by the flow, read twice at two phases of the flow and cross-faded (the flow-map trick), cracks between the
   plates glowing, a temperature that decides where the crust has set, the example's three-colour heat ramp, bubbles that swell and pop in the molten parts,
   eruptions that throw sparks off the surface, and a few embers drifting up and downwind.
   Engine systems: the set crust is a lit surface: sun with the shared shadows (geShadow), local lights and light probes (geSpot), sky and ground light, fog
   (geFog), all through the object wrapper; its normal and colour are handed to the deferred layers (geGB); the molten light goes to the emissive layer (geEm);
   eruption sparks and embers are the system's glowing strips; each eruption gives a short light through the light manager; embers drift with the global wind
   (core/pe_wind.js); eruptions are timed by the engine's seeded clock.
   Changes from the example: there is no fluid simulation on the object: the flow turns round the vertical axis, the temperature is slow noise (Cooling lowers
   it) and Turbulence bends the flow with noise. Plate density keeps the example's number (12 = four plates to a radius).
   Not here, with the reason: Heat source and Cast word (they feed the example's fluid simulation and write on its river); the dark smoke (a particle cloud of
   the example's scene); the camera and backdrop. */
fxaOrbFx({ name:'Magma (lit crust, glowing cracks)', from:'Lava Flow', blend:'opaque', core:1.2, halo:.8, glsl:`
      uniform vec4 uFxA,uFxB; uniform vec3 uFxHot,uFxMid,uFxCool;   /* A: crust, flow, heat, plates · B: cooling, turbulence, bubbles */
      vec3 lvRamp(float x){ x=clamp(x,0.,1.); return x<.5?mix(uFxCool,uFxMid,x*2.):mix(uFxMid,uFxHot,(x-.5)*2.); }
      vec3 lvTurn(vec3 p,float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
      vec4 lvCrust(vec3 p){ float pl=uFxA.w/3.; vec3 v=vor(p*pl); return vec4(1.-smoothstep(0.,.08,v.y),fbm(p*pl*3.+v.z*9.,2),v.z,0.); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float sp=.06*uFxA.y, fa=fract(t*sp), wa=1.-abs(1.-2.*fa);
        vec3 q=p+(vec3(noise(p*2.+vec3(t*.1,0.,0.)),noise(p*2.+vec3(7.,t*.1,0.)),noise(p*2.+vec3(13.,0.,t*.1)))-.5)*.16*uFxB.y;   /* turbulence: eddies in the flow */
        vec4 ca=lvCrust(lvTurn(q,fa*1.4)), cb=lvCrust(lvTurn(q,fract(fa+.5)*1.4+3.)), cr=mix(cb,ca,wa);
        float T=clamp(fbm(p*1.4+vec3(0.,t*.03,0.),4)*1.6-.55-(uFxB.x-.18)*1.5,0.,1.), crust=clamp((.75-T)*1.8*uFxA.x+(cr.z-.5)*.4,0.,1.), heat=uFxA.z, solid=crust*(1.-cr.x);
        vec3 molten=lvRamp(.45+T*.6)*heat*(1.2+.4*cr.y), plate=vec3(.05,.035,.03)*(.6+.8*cr.y);
        vec3 em=molten*(1.-solid)+lvRamp(.3)*.12*heat*solid+lvRamp(.6+T*.4)*cr.x*crust*heat*1.4;
        vec3 b=vor(lvTurn(q,fa*1.4)*9.); float ph=fract(t*.45+b.z*7.), br=.12+.25*ph;
        em+=lvRamp(1.)*(smoothstep(br,br-.05,b.x)*step(ph,.9)*(1.-crust)*.6+exp(-pow((b.x-br-.04)/.02,2.))*step(.9,ph)*2.)*uFxB.z*heat*T;   /* bubbles swell, then pop in a bright ring */
        geGB(n,plate); gLit=solid; gEm=em*.7; return vec4(plate,1.); }`,
    tick(S,dt,P,V,seg){ const R=geRnd; if(!S.pt){ S.pt=[]; S.em=[]; S.nextB=1; S.T=0; S.fl=[]; } S.T+=dt;
      const hot=FXA.lin('#fff0a0'), red=FXA.lin('#ff2a00'), e0=FXA.lin('#ffd27a'), e1=FXA.lin('#ff3000'), mid=FXA.lin(V.lvMid), w=FXA.wind();
      const onS=()=>{ const z=R()*2-1, t=R()*6.283, r=Math.sqrt(1-z*z); return [r*Math.cos(t),z,r*Math.sin(t)]; };
      if(V.lvErupt>0&&S.T>S.nextB){ S.nextB=S.T+(.6+R()*1.8)/V.lvErupt; const o=onS(), n=50+((R()*20)|0);   /* a splash burst: the example's 50 to 70 sparks */
        for(let i=0;i<n;i++){ const sp=.5+R()*.65, d=V3.nrm([o[0]+(R()-.5)*1.1,o[1]+(R()-.5)*1.1,o[2]+(R()-.5)*1.1]); S.pt.push({p:[o[0]*1.01,o[1]*1.01,o[2]*1.01],v:[d[0]*sp,d[1]*sp,d[2]*sp],age:0,life:.8+R()*.8}); }
        S.fl.push({l:[o[0]*1.1,o[1]*1.1,o[2]*1.1],a:0}); }
      S.eAcc=(S.eAcc||0)+dt*12*V.lvHeat; while(S.eAcc>=1){ S.eAcc-=1; const o=onS(); S.em.push({p:o,v:[o[0]*.08,.15+R()*.15,o[2]*.08],age:0,life:2+R()*2}); }   /* embers */
      for(const s of S.pt){ s.age+=dt; s.v[1]-=1.1*dt; s.p[0]+=s.v[0]*dt; s.p[1]+=s.v[1]*dt; s.p[2]+=s.v[2]*dt; } S.pt=S.pt.filter(s=>s.age<s.life&&Math.hypot(s.p[0],s.p[1],s.p[2])>.98); if(S.pt.length>400) S.pt.splice(0,S.pt.length-400);
      for(const s of S.em){ s.age+=dt; const k=dt*.012; s.p[0]+=(s.v[0]+w[0]*.012)*dt; s.p[1]+=s.v[1]*dt; s.p[2]+=(s.v[2]+w[2]*.012)*dt; } S.em=S.em.filter(s=>s.age<s.life); if(S.em.length>120) S.em.splice(0,S.em.length-120);
      const mx=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
      for(const s of S.pt){ const u=s.age/s.life, c=mx(hot,red,u); seg([s.p[0]-s.v[0]*.03,s.p[1]-s.v[1]*.03,s.p[2]-s.v[2]*.03],s.p,.012*(1-.65*u),c,c,(1-u)*2.2*V.lvHeat,false); }
      for(const s of S.em){ const u=s.age/s.life, c=mx(e0,e1,u); seg([s.p[0]-s.v[0]*.04,s.p[1]-s.v[1]*.04,s.p[2]-s.v[2]*.04],s.p,.007*(1-.7*u),c,c,(1-u)*1.6*V.lvHeat,false); }
      for(const f of S.fl) f.a+=dt; S.fl=S.fl.filter(f=>f.a<.8);
      FXA.light(this,P,S.fl.slice(-2).map(f=>{ const k=16*V.lvHeat*Math.exp(-f.a*5); return {l:f.l,c:[mid[0]*k,mid[1]*k,mid[2]*k],r:5}; })); },
    u(S,P,V){ return {uFxA:[V.lvCrust,V.lvFlow,V.lvHeat,V.lvPlate],uFxB:[V.lvCool,V.lvTurb,V.lvBub,0],uFxHot:FXA.lin(V.lvHot),uFxMid:FXA.lin(V.lvMid),uFxCool:FXA.lin(V.lvCool2)}; } },
  { lvPreset:{v:'Lava flow',options:['Lava flow','Fresh eruption (little crust)','Cooling flow','Violent','Blue fire lava'],label:'Lava: Preset',
      presets:{'Lava flow':{},'Fresh eruption (little crust)':{lvCrust:.35,lvCool:.08,lvHeat:1.4,lvErupt:2.2},'Cooling flow':{lvCool:.45,lvCrust:1.5,lvFlow:.6},'Violent':{lvFlow:3,lvTurb:1.4,lvBub:2.5,lvErupt:3},
        'Blue fire lava':{lvHot:'#e8fbff',lvMid:'#2a8cff',lvCool2:'#020a24'}}},
    lvFlow:[1.4,0,4,.01,'Lava: Flow speed (m/s)'], lvCrust:[1,0,2,.01,'Lava: Crust'], lvHeat:[.95,.3,3,.01,'Lava: Heat / glow'], lvCool:[.18,0,.8,.005,'Lava: Cooling'], lvTurb:[.5,0,2,.01,'Lava: Turbulence'],
    lvPlate:[12,3,30,.1,'Lava: Plate density'], lvBub:[1,0,3,.01,'Lava: Bubbles'], lvErupt:[1,0,3,.01,'Lava: Eruptions'],
    lvHot:{v:'#fff2b0',type:'color',label:'Lava: Hot colour'}, lvMid:{v:'#ff5a10',type:'color',label:'Lava: Mid colour'}, lvCool2:{v:'#3a0602',type:'color',label:'Lava: Cool colour'} });
