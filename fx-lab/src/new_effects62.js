/* =====================================================================
   v42 — WATER TANK (fluid + air), after the user's reference clip (a glass dam chamber: turquoise water with white
   foam and spray, air pressure shown as orange / blue haze, an interactive vortex tool).
   Built on Particle Liquid's GPU FLIP solver (GpFluid — same P2G / pressure / G2P passes), extended with:
   - a larger tank (3 × 1.8 × 1.5 m, 40×24×20 grid) and up to 262k particles
   - a solid divider wall with a gate that lifts: wall faces are zeroed, the pressure solve and projection treat
     them as solid, and particles cannot cross it
   - a tool sphere that acts on the particles: vortex (either way), push / pull, lift; drag it through the tank
   - foam: each particle carries "white water" by its speed into the density field; the surface and the water
     behind it whiten with it; thin sub-surface density is drawn as spray mist
   - air: a scalar field on the sim grid fed by the change of water in each cell (water arriving pushes air out:
     orange; water leaving pulls air in: blue), diffused and faded, drawn as haze in the empty part of the tank
   ===================================================================== */
const WT_SCENES=['Dam chamber','Calm pool','Twin columns','Dam break (no wall)'];
const WT_GATE=['Auto (lifts after a delay)','Open','Closed'];
const WT_TOOLS=['Vortex','Push / pull','Lift'];
const WaterTank=Object.assign(Object.create(GpFluid),{
  id:'water_tank', name:'Water Tank (fluid + air)', tag:'GPU FLIP · dam chamber · foam & spray · air haze · vortex tool',
  blurb:'A glass dam chamber: water held behind a divider floods out when the gate lifts, with white foam where it runs fast, spray mist, and the air it displaces shown as orange (pushed) and blue (pulled) haze. Drag inside the tank to move the tool sphere — a vortex, a push or pull, or a lift — and stir the water; drag outside it to orbit. Same GPU FLIP solver as Particle Liquid, with a solid wall, more particles and a new renderer.',
  schema:{ Tank:{ scene:{v:WT_SCENES[0],options:WT_SCENES,label:'Scene',rebuild:1}, count:{v:'65536',options:['32768','65536','131072','262144'],label:'Particles',rebuild:1,keep:true},
      gate:{v:WT_GATE[0],options:WT_GATE,label:'Gate'}, gateDelay:[1.2,0,6,.1,'Gate delay (s)'], gateOpen:[.6,.1,1.8,.01,'Gate opening (m)'], restart:[14,0,60,1,'Restart after (s, 0 = never)'],
      flip:[.95,0,1,.01,'FLIP (vs PIC)'], iters:{v:30,min:5,max:80,step:1,label:'Pressure iterations',keep:true}, gravity:[9.8,0,30,.1,'Gravity'], densityFix:[.5,0,3,.01,'Volume correction'], substeps:{v:2,min:1,max:4,step:1,label:'Substeps',keep:true} },
    Tool:{ tool:{v:WT_TOOLS[0],options:WT_TOOLS,label:'Tool'}, toolS:[3,0,8,.05,'Strength'], toolR:[.4,.1,.9,.01,'Radius (m)'], invert:{v:false,label:'Invert'}, toolHold:{v:false,label:'Keep the tool on'}, autoStir:{v:false,label:'Auto stir (moves the tool)'} },
    Water:{ view:{v:'Surface',options:['Surface','Particles'],label:'View'}, color:'#18b4c8', atten:[.55,.05,5,.01,'Clarity (attenuation distance)'], scatter:[.55,0,1.5,.01,'Scattering'], ior:[1.333,1,2,.001,'IOR'], env:[.8,0,2,.01,'Reflections'], iso:[.42,.1,1.5,.01,'Iso level'],
      foam:[1,0,3,.01,'Foam'], foamSpeed:[1.5,.3,6,.05,'Foam starts at speed (m/s)'], spray:[1,0,4,.01,'Spray mist'] },
    Air:{ airI:[1,0,4,.01,'Air haze'], airP:'#ff9a1a', airN:'#1a9aff', airFade:[.93,.7,.995,.005,'Persistence'] },
    Look:{ quality:{v:.75,min:.3,max:1,step:.05,label:'Resolution',keep:true}, ...GP.look({d:5.2,dMax:14,h:2.1,o:.6,a:0,top:'#050a1c',bot:'#0c1c44',gc:'#0a1838'}) } },
  postDefaults:{bloom:.3,bloomThresh:1.2,vignette:.35},
  presets:{ 'Dam chamber':{}, 'Vortex stir':{scene:WT_SCENES[1],autoStir:true,restart:0,toolS:4}, 'Reverse vortex':{scene:WT_SCENES[1],autoStir:true,invert:true,restart:0,toolS:4},
    'Push fountain':{scene:WT_SCENES[1],tool:WT_TOOLS[2],autoStir:true,toolS:5,restart:0}, 'Twin columns':{scene:WT_SCENES[2],gate:WT_GATE[1]}, 'Dam break (no wall)':{scene:WT_SCENES[3]},
    'Gate stays closed':{gate:WT_GATE[2],restart:0}, 'Slow, small gate':{gateOpen:.2,gateDelay:.5,restart:24}, 'No air haze':{airI:0}, 'Milky rapids':{foam:2.2,foamSpeed:.8,spray:2.5},
    'Deep blue':{color:'#1560c8',atten:.9,scatter:.3}, 'Particles view':{view:'Particles'}, 'Big (131k)':{count:'131072'} },
  BOX:[3,1.8,1.5], G:[40,24,20], WX:28,
  init(){ GpFluid.init.call(this); const G=this.G, L=this.BOX, h=L[0]/G[0], COM=this.COM, F=this.F, hf=L[0]/F[0];
    const FCOM=`const ivec3 FR=ivec3(${F.join(',')}); const float HF=${hf.toFixed(6)}; const vec3 L=vec3(${L.join(',')}); ivec2 ft(ivec3 n){ return ivec2(n.x+n.z*FR.x,n.y); }`;
    const WALL=`uniform int uWall,uWX; uniform float uGate; bool wallF(ivec3 n){ return uWall>0&&n.x==uWX&&(float(n.y)+.5)*H>=uGate; }`;
    this.norm=program(`${MRT_HEAD} uniform sampler2D uA,uB; uniform float uDt,uGrav; ${COM} ${WALL}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); vec4 A=texelFetch(uA,t,0), B=texelFetch(uB,t,0);
        vec3 v=vec3(B.x>1e-4?A.x/B.x:0.,B.y>1e-4?A.y/B.y:0.,B.z>1e-4?A.z/B.z:0.); float fl=(all(lessThan(n,uG))&&A.w>.05)?1.:0.;
        if(n.x==0||n.x==uG.x||wallF(n)) v.x=0.; if(n.y==0||n.y==uG.y) v.y=0.; if(n.z==0||n.z==uG.z) v.z=0.;
        o1=vec4(v,fl); if(B.y>1e-4) v.y-=uGrav*uDt; if(n.y==0||n.y==uG.y) v.y=0.; o0=vec4(v,fl); }`);
    this.jac=program(LIB+`uniform sampler2D uP,uD,uV; ${COM} ${WALL}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); if(texelFetch(uV,t,0).w<.5||any(greaterThanEqual(n,uG))){ o=vec4(0.); return; } float s=0., k=0.;
        for(int i=0;i<6;i++){ ivec3 d=i<2?ivec3(i*2-1,0,0):i<4?ivec3(0,i*2-5,0):ivec3(0,0,i*2-9); ivec3 m=n+d; if(any(lessThan(m,ivec3(0)))||any(greaterThanEqual(m,uG))) continue;
          if(i<2&&wallF(ivec3(i==0?n.x:n.x+1,n.y,n.z))) continue; k+=1.; s+=texelFetch(uP,nt(m),0).x; }
        o=vec4((s-texelFetch(uD,t,0).x)/max(k,1.),0,0,0); }`);
    this.proj=program(LIB+`uniform sampler2D uP,uV; ${COM} ${WALL}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); vec4 v=texelFetch(uV,t,0); float p=all(lessThan(n,uG))?texelFetch(uP,t,0).x:0.;
        if(n.x>0&&n.x<uG.x&&n.y<uG.y&&n.z<uG.z&&!wallF(n)){ float fa=texelFetch(uV,nt(n-ivec3(1,0,0)),0).w; if(v.w>.5||fa>.5) v.x-=p-texelFetch(uP,nt(n-ivec3(1,0,0)),0).x; }
        if(n.y>0&&n.y<uG.y&&n.x<uG.x&&n.z<uG.z){ float fa=texelFetch(uV,nt(n-ivec3(0,1,0)),0).w; if(v.w>.5||fa>.5) v.y-=p-texelFetch(uP,nt(n-ivec3(0,1,0)),0).x; }
        if(n.z>0&&n.z<uG.z&&n.x<uG.x&&n.y<uG.y){ float fa=texelFetch(uV,nt(n-ivec3(0,0,1)),0).w; if(v.w>.5||fa>.5) v.z-=p-texelFetch(uP,nt(n-ivec3(0,0,1)),0).x; }
        o=v; }`);
    this.g2p=program(`${MRT_HEAD} uniform sampler2D uPos,uVel,uGV,uGO; uniform float uDt,uFlip,uTS,uTMode; uniform vec4 uTool; ${COM} ${WALL}
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec3 x=texelFetch(uPos,c,0).xyz, vp=texelFetch(uVel,c,0).xyz, vg=sampV(uGV,x), vo=sampV(uGO,x), v=mix(vg,vp+vg-vo,uFlip); float xo=x.x, xw=float(uWX)*H;
        if(uTool.w>0.){ vec3 d=x-uTool.xyz; float R=uTool.w, f=exp(-dot(d,d)/(R*R*.5));
          if(uTMode<.5) v+=(vec3(-d.z,0.,d.x)/R*uTS*8.+vec3(0.,1.2,0.)*abs(uTS)-d/R*abs(uTS)*2.)*f*uDt;
          else if(uTMode<1.5) v+=normalize(d+vec3(1e-4))*uTS*f*uDt*10.; else v.y+=uTS*f*uDt*12.; }
        vec3 mid=x+.5*uDt*vg; x+=uDt*sampV(uGV,mid); vec3 lo=vec3(H*.51), hi=L-vec3(H*.51);
        if(uWall>0&&x.y>=uGate-H*.3&&(xo-xw)*(x.x-xw)<=0.){ float sd=xo>=xw?1.:-1.; x.x=xw+sd*H*(.15+.1*hash(x*71.)); v.x=sd*max(sd*v.x,0.); }
        for(int k=0;k<3;k++){ if(x[k]<lo[k]){ x[k]=lo[k]+hash(x*37.+float(k))*H*.1; v[k]=max(v[k],0.); } if(x[k]>hi[k]){ x[k]=hi[k]-hash(x*53.+float(k))*H*.1; v[k]=min(v[k],0.); } }
        o0=vec4(x,1.); o1=vec4(v,0.); }`);
    this.splat=program(`${GP_HEAD} flat in vec2 vW; out vec4 o; void main(){ o=vec4(vW,0.,0.); }`,`${GP_HEAD}
      uniform sampler2D uPos,uVel; uniform int PW; uniform float uF0; ${FCOM} flat out vec2 vW;
      void main(){ ivec2 pc=ivec2(gl_VertexID%PW,gl_VertexID/PW); vec3 g=texelFetch(uPos,pc,0).xyz/HF-.5; ivec3 i=ivec3(floor(g)); vec3 f=g-vec3(i); int k=gl_InstanceID; ivec3 d=ivec3(k&1,(k>>1)&1,k>>2), n=i+d;
        vec3 w=mix(1.-f,f,vec3(d)); float ww=w.x*w.y*w.z; vW=vec2(ww,ww*smoothstep(uF0,uF0*2.4,length(texelFetch(uVel,pc,0).xyz))); if(any(lessThan(n,ivec3(0)))||any(greaterThanEqual(n,FR))){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return; }
        vec2 A=vec2(FR.x*FR.z,FR.y); gl_Position=vec4((vec2(ft(n))+.5)/A*2.-1.,0.,1.); gl_PointSize=1.; }`);
    this.blur=program(LIB+`uniform sampler2D uS; uniform vec3 uDf; ${FCOM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=ivec3(t.x%FR.x,t.y,t.x/FR.x); vec2 s=vec2(0.); float w[5]=float[5](1.,4.,6.,4.,1.);
        ivec3 uD=ivec3(uDf); for(int k=-2;k<=2;k++){ ivec3 m=clamp(n+uD*k,ivec3(0),FR-1); s+=w[k+2]*texelFetch(uS,ft(m),0).xy; } o=vec4(s/16.,0.,0.); }`);
    /* air: change of water per cell → signed haze, diffused and faded. (x = haze, y = last frame's water weight) */
    this.airP=program(LIB+`uniform sampler2D uA,uAir; uniform float uDecay,uGain; ${COM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); if(any(greaterThanEqual(n,uG))){ o=vec4(0.); return; } float w=texelFetch(uA,t,0).w; vec4 c=texelFetch(uAir,t,0); float s=0., k=0.;
        for(int i=0;i<6;i++){ ivec3 d=i<2?ivec3(i*2-1,0,0):i<4?ivec3(0,i*2-5,0):ivec3(0,0,i*2-9); ivec3 m=n+d; if(any(lessThan(m,ivec3(0)))||any(greaterThanEqual(m,uG))) continue; k+=1.; s+=texelFetch(uAir,nt(m),0).x; }
        float a=mix(c.x,s/max(k,1.),.35); if(n.y>0) a=mix(a,texelFetch(uAir,nt(n-ivec3(0,1,0)),0).x,.45); /* haze rises out of the water into the air above it */
        o=vec4(clamp(a*uDecay+(w-c.y)*uGain,-4.,4.),w,0.,1.); }`);
    this.tank=frag(`uniform sampler2D uF,uBg,uAirT; uniform vec3 uRo,uFw,uRr,uUu,uCol,uTop,uBot,uAirP,uAirN,uToolC; uniform float uAspect,uZoom,uIso,uAtt,uScat,uIor,uEnv,uFoam,uSpray,uAirI; uniform vec4 uTool; uniform mat4 uVP; ${FCOM}
      const ivec3 AG=ivec3(${G.join(',')}); const float AH=${h.toFixed(6)};
      vec2 fld(vec3 x){ vec3 g=x/HF-.5; float z=clamp(g.z,0.,float(FR.z-1)); int z0=int(floor(z)); int z1=min(z0+1,FR.z-1); vec2 A=vec2(FR.x*FR.z,FR.y), xy=clamp(g.xy,vec2(0.),vec2(FR.xy-1))+.5;
        return mix(texture(uF,(xy+vec2(float(z0*FR.x),0.))/A).xy,texture(uF,(xy+vec2(float(z1*FR.x),0.))/A).xy,z-float(z0)); }
      float air(vec3 x){ vec3 g=clamp(x/AH-.5,vec3(0.),vec3(AG)-1.); float z0=floor(g.z), z1=min(z0+1.,float(AG.z-1)); vec2 A=vec2(float((AG.x+1)*(AG.z+1)),float(AG.y+1)), xy=g.xy+.5;
        return mix(texture(uAirT,(xy+vec2(z0*float(AG.x+1),0.))/A).x,texture(uAirT,(xy+vec2(z1*float(AG.x+1),0.))/A).x,g.z-z0); }
      vec3 env(vec3 r){ return mix(uBot*1.5,uTop,smoothstep(-.1,.6,r.y))+vec3(.5,.7,1.)*pow(max(r.y,0.),3.)*.5; }
      vec2 box(vec3 ro,vec3 rd){ vec3 a=(vec3(0.)-ro)/rd, b=(L-ro)/rd; vec3 lo=min(a,b), hi=max(a,b); return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z)); }
      vec3 toolGlow(vec3 ro,vec3 rd){ if(uTool.w<=0.) return vec3(0.); vec3 oc=ro-uTool.xyz; float b=dot(oc,rd), h=b*b-dot(oc,oc)+uTool.w*uTool.w; if(h<=0.) return vec3(0.);
        vec3 n=normalize(oc+rd*(-b-sqrt(h))); float fr=pow(1.-abs(dot(n,rd)),2.2), ring=exp(-pow(n.y/.03,2.))+exp(-pow(n.x/.03,2.))*.5; return uToolC*(fr*.9+.05+ring*.25); }
      void main(){ vec2 q=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uFw*uZoom+q.x*uRr+q.y*uUu), ro=uRo; vec3 bg=texture(uBg,vUv).rgb; vec2 tb=box(ro,rd);
        if(tb.x>tb.y||tb.y<0.){ o=vec4(bg+toolGlow(ro,rd),1.); return; } float t0=max(tb.x,0.)+1e-4, dt=HF*.6, t=t0, mist=0.; bool hit=false; vec3 airAcc=vec3(0.); vec2 f=vec2(0.);
        for(int i=0;i<260;i++){ if(t>tb.y) break; vec3 p=ro+rd*t; f=fld(p); if(f.x>uIso){ hit=true; break; } mist+=f.x/uIso*dt;
          if((i&1)==0){ float a=air(p)*(1.-clamp(f.x/uIso*1.5,0.,1.)); airAcc+=(a>0.?uAirP:uAirN)*min(abs(a),1.6)*dt*2.; } t+=dt; }
        vec3 col=bg+vec3(.25,.45,.8)*.012;
        if(hit){ bool wall=t<=t0+2e-4; if(!wall){ float a=t-dt, b=t; for(int i=0;i<6;i++){ float m=(a+b)*.5; if(fld(ro+rd*m).x>uIso) b=m; else a=m; } t=b; } vec3 p=ro+rd*t; float e=HF*.7;
          vec3 n=-normalize(vec3(fld(p+vec3(e,0,0)).x-fld(p-vec3(e,0,0)).x,fld(p+vec3(0,e,0)).x-fld(p-vec3(0,e,0)).x,fld(p+vec3(0,0,e)).x-fld(p-vec3(0,0,e)).x)+1e-6);
          if(wall){ vec3 d=min(abs(p),abs(L-p)); n=d.x<d.y&&d.x<d.z?vec3(p.x<L.x*.5?-1.:1.,0,0):d.y<d.z?vec3(0,p.y<L.y*.5?-1.:1.,0):vec3(0,0,p.z<L.z*.5?-1.:1.); }
          vec3 tr=refract(rd,n,1./uIor); if(dot(tr,tr)<1e-6) tr=reflect(rd,n); float th=0., s=HF*1.2, fs=0., fc=0.; vec3 x=p+tr*s; vec2 tb2=box(p,tr);
          for(int i=0;i<64;i++){ if(th>tb2.y) break; vec2 g=fld(x); if(g.x<uIso*.6) break; fs+=g.y/max(g.x,1e-4); fc+=1.; x+=tr*s; th+=s; }
          vec4 cl=uVP*vec4(x+tr*.05,1.); vec2 suv=clamp(cl.xy/cl.w*.5+.5,vec2(.002),vec2(.998)); vec3 behind=texture(uBg,suv).rgb;
          vec3 T=pow(uCol,vec3(th/uAtt)); vec3 L0=normalize(vec3(.4,.8,.45)); float nl=max(dot(n,L0),0.); vec3 body=behind*T+uCol*uScat*(1.-T.g)*(.45+.55*nl);
          float wf=clamp((f.y/max(f.x,1e-4)*.7+fs/max(fc,1.)*.6)*uFoam,0.,1.); body=mix(body,vec3(.86,.95,1.)*(.5+.5*nl),wf);
          vec3 r=reflect(rd,n); float f0=pow((uIor-1.)/(uIor+1.),2.), fr=f0+(1.-f0)*pow(1.-max(dot(-rd,n),0.),5.);
          float sp=pow(max(dot(r,L0),0.),600.)*30.+pow(max(dot(r,L0),0.),60.)*.6; col=mix(body,env(r)*uEnv,fr*(1.-wf*.6))+vec3(1.,.97,.92)*sp*fr*2.; 
          mist=max(mist-HF*2.2/max(abs(dot(n,rd)),.12),0.); }
        col=mix(col,vec3(.88,.96,1.),(1.-exp(-mist*uSpray*7.))*.8)+airAcc*uAirI+toolGlow(ro,rd);
        o=vec4(col,1.); }`);
    this.toolP=[1.5,.5,.75]; this.toolT=0; this.gateY=0; this.age=0; },
  build(P){ const N=+P.count, PW=256, PH=N/PW, L=this.BOX, G=this.G, h=L[0]/G[0], pos=new Float32Array(N*4), vel=new Float32Array(N*4), xw=this.WX*h;
    const regions={ 'Dam chamber':[[xw+.02,0,0,L[0],1.55,L[2]],[0,0,0,xw-.02,.16,L[2]]], 'Calm pool':[[0,0,0,L[0],.75,L[2]]], 'Twin columns':[[0,0,0,.6,1.6,L[2]],[xw+.02,0,0,L[0],1.6,L[2]]], 'Dam break (no wall)':[[0,0,0,.9,1.6,L[2]]] }[P.scene]||[[0,0,0,L[0],.6,L[2]]];
    let vol=0; regions.forEach(r=>vol+=(r[3]-r[0])*(r[4]-r[1])*(r[5]-r[2]));
    for(let i=0;i<N;i++){ let u=Math.random()*vol, R=regions[0]; for(const r of regions){ const v=(r[3]-r[0])*(r[4]-r[1])*(r[5]-r[2]); if(u<v){ R=r; break; } u-=v; }
      pos.set([Math.max(h*.6,Math.min(L[0]-h*.6,R[0]+Math.random()*(R[3]-R[0]))),Math.max(h*.6,R[1]+Math.random()*(R[4]-R[1])),Math.max(h*.6,Math.min(L[2]-h*.6,R[2]+Math.random()*(R[5]-R[2]))),1],i*4); }
    this.dispose(); this.PW=PW; this.PH=PH; this.N=N; this.rest=N/(vol/(h*h*h))*.9;
    this.A=GPX.mrt(PW,PH,2); this.B=GPX.mrt(PW,PH,2); GPX.upload(this.A.T[0].tex,PW,PH,pos); GPX.upload(this.A.T[1].tex,PW,PH,vel);
    const AW=(G[0]+1)*(G[2]+1), AH=G[1]+1; this.split=GPX.mrt(AW,AH,2,HALF); this.vel=GPX.mrt(AW,AH,2); this.V2=fbo(AW,AH,{fmt:FULL,filter:gl.NEAREST}); this.Dv=fbo(AW,AH,{fmt:FULL,filter:gl.NEAREST}); this.Pr=dfbo(AW,AH,{fmt:FULL,filter:gl.NEAREST});
    this.Air=dfbo(AW,AH,{fmt:HALF,filter:gl.LINEAR}); this.airInit=true;
    const F=this.F; this.Fd=dfbo(F[0]*F[2],F[1],{fmt:HALF,filter:gl.LINEAR}); this.T=0; this.age=0; this.gateY=0; this.hasWall=P.scene===WT_SCENES[0]||P.scene===WT_SCENES[2]; },
  dispose(){ GpFluid.dispose.call(this); if(this.Air){ this.Air.dispose(); this.Air=null; } },
  toolOn(P){ return P.toolHold||P.autoStir||this.toolT>0; },
  step(P,dt){ const W={uWall:{i:this.hasWall?1:0},uWX:{i:this.WX},uGate:this.gateY};
    gl.disable(gl.DEPTH_TEST); target(this.split); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    use(this.p2g,{uPos:this.A.T[0],uVel:this.A.T[1],PW:{i:this.PW}}); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.POINTS,0,this.N,27); gl.disable(gl.BLEND);
    pass(this.norm,{uA:this.split.T[0],uB:this.split.T[1],uDt:dt,uGrav:P.gravity,...W},this.vel);
    pass(this.div,{uV:this.vel.T[0],uA:this.split.T[0],uDK:P.densityFix,uRest:this.rest/1.1},this.Dv);
    target(this.Pr.read); gl.clear(gl.COLOR_BUFFER_BIT); for(let i=0;i<P.iters;i++){ pass(this.jac,{uP:{tex:this.Pr.read.tex},uD:{tex:this.Dv.tex},uV:this.vel.T[0],...W},this.Pr.write); this.Pr.swap(); }
    pass(this.proj,{uP:{tex:this.Pr.read.tex},uV:this.vel.T[0],...W},this.V2);
    const on=this.toolOn(P), tp=this.toolP;
    pass(this.g2p,{uPos:this.A.T[0],uVel:this.A.T[1],uGV:{tex:this.V2.tex},uGO:this.vel.T[1],uDt:dt,uFlip:P.flip,uTool:[tp[0],tp[1],tp[2],on?P.toolR:0],uTS:P.toolS*(P.invert?-1:1),uTMode:WT_TOOLS.indexOf(P.tool),...W},this.B); const t=this.A; this.A=this.B; this.B=t; },
  update(dt,t,P){ if(!this.A) this.build(P); this.age+=dt; this.toolT=Math.max(0,this.toolT-dt);
    if(P.restart>0&&this.age>P.restart&&!P.autoStir){ this.build(P); }
    const gi=WT_GATE.indexOf(P.gate), tgt=gi===1?P.gateOpen:gi===2?0:(this.age>P.gateDelay?P.gateOpen:0); this.gateY+=(tgt-this.gateY)*Math.min(1,dt*4);
    if(P.autoStir){ const L=this.BOX, a=this.age*.55; this.toolP=[L[0]*(.5+.3*Math.sin(a)),.45+.12*Math.sin(a*1.7),L[2]*(.5+.25*Math.cos(a*1.3))]; }
    const n=P.substeps|0, d=Math.min(dt,1/30)/n; for(let i=0;i<n;i++){ this.T+=d; this.step(P,d); }
    if(this.airInit){ target(this.Air.read); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); }
    pass(this.airP,{uA:this.split.T[0],uAir:{tex:this.Air.read.tex},uDecay:this.airInit?0:P.airFade,uGain:this.airInit?0:2.2/Math.max(this.rest,1e-3)},this.Air.write); this.Air.swap(); this.airInit=false; },
  render(out,P,t){ if(!this.A) this.build(P); const L=this.BOX, h=L[0]/this.G[0], C=GP.camera(P,t,[L[0]/2,.7,L[2]/2],.8,out.w/out.h,.02,100); this.C=C;
    if(!this._bg||this._bg.w!==out.w||this._bg.h!==out.h){ if(this._bg) this._bg.dispose(); this._bg=FXR.gbuffer(out.w,out.h,[{}]); }
    target(this._bg); GP.bg(C,P,{grid:.5,fog:.02});
    QKR.init(); const v=[], ec=[.8,.92,1,.7], c=[[0,0,0],[L[0],0,0],[L[0],0,L[2]],[0,0,L[2]],[0,L[1],0],[L[0],L[1],0],[L[0],L[1],L[2]],[0,L[1],L[2]]], ctx={VP:C.VP,cam:C.cam,eye:C.eye,scn:QKR.texOf('white'),soft:1e-4,pk:2*Math.tan(.4)/out.h};
    for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]) QKR.seg(v,c[a],c[b],.008,.008,ec,ec,ctx);
    if(this.hasWall){ const x=this.WX*h, g=this.gateY, wc=[.75,.88,1,.5], gc=[1,.75,.3,.9]; for(const [a,b] of [[[x,g,0],[x,g,L[2]]],[[x,L[1],0],[x,L[1],L[2]]],[[x,g,0],[x,L[1],0]],[[x,g,L[2]],[x,L[1],L[2]]]]) QKR.seg(v,a,b,.009,.009,wc,wc,ctx);
      for(let k=1;k<6;k++){ const z=k/6*L[2], f=[.75,.88,1,.14]; QKR.seg(v,[x,g,z],[x,L[1],z],.005,.005,f,f,ctx); } QKR.seg(v,[x,g,0],[x,g,L[2]],.014,.014,gc,gc,ctx); }
    QKR.tris(v,ctx,{tex:'line',blend:1,decal:true});
    if(P.view==='Particles'){ use(this.pts,{uPos:this.A.T[0],uVel:this.A.T[1],uVP:C.VP,PW:{i:this.PW},uPs:out.h*.009,uCol:hex2lin(P.color)}); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,this.N);
      gl.disable(gl.DEPTH_TEST); pass(PP.blit,{uSrc:this._bg.T[0]},out); return; }
    gl.disable(gl.DEPTH_TEST); target(this.Fd.read); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    use(this.splat,{uPos:this.A.T[0],uVel:this.A.T[1],PW:{i:this.PW},uF0:P.foamSpeed}); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.POINTS,0,this.N,8); gl.disable(gl.BLEND);
    for(const D of [[1,0,0],[0,1,0],[0,0,1]]){ pass(this.blur,{uS:{tex:this.Fd.read.tex},uDf:D},this.Fd.write); this.Fd.swap(); }
    const tp=this.toolP;
    pass(this.tank,{uF:{tex:this.Fd.read.tex},uBg:this._bg.T[0],uAirT:{tex:this.Air.read.tex},uRo:C.eye,uFw:C.cam.f,uRr:C.cam.r,uUu:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,
      uCol:hex2lin(P.color),uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom),uIso:P.iso*this.rest/8,uAtt:P.atten,uScat:P.scatter,uIor:P.ior,uEnv:P.env,uFoam:P.foam,uSpray:P.spray,uAirI:P.airI,
      uAirP:hex2lin(P.airP),uAirN:hex2lin(P.airN),uTool:[tp[0],tp[1],tp[2],this.toolOn(P)?P.toolR:0],uToolC:[1,.45,.9],uVP:C.VP},out); },
  hud(){ return `particles ${this.N} · grid ${this.G.join('×')}`+(this.hasWall?` · gate ${this.gateY.toFixed(2)} m`:''); },
  pointer(e,P){ if(!this.C) return GP.orbitPointer(e,P); const c=this.C.cam, x=(e.x*2-1)*this.C.aspect, y=e.y*2-1, rd=V3.nrm([c.f[0]*this.C.zoom+c.r[0]*x+c.u[0]*y,c.f[1]*this.C.zoom+c.r[1]*x+c.u[1]*y,c.f[2]*this.C.zoom+c.r[2]*x+c.u[2]*y]);
    const L=this.BOX, ro=this.C.eye; let t0=-1e9,t1=1e9; for(let k=0;k<3;k++){ const a=(0-ro[k])/rd[k], b=(L[k]-ro[k])/rd[k]; t0=Math.max(t0,Math.min(a,b)); t1=Math.min(t1,Math.max(a,b)); }
    const inside=t0<t1&&t1>0; if(e.first) this.dragTool=inside;
    if(this.dragTool&&!P.autoStir){ if(inside){ const tt=(Math.max(t0,0)+t1)/2; this.toolP=[ro[0]+rd[0]*tt,clamp(ro[1]+rd[1]*tt,.1,L[1]-.1),ro[2]+rd[2]*tt]; } this.toolT=.35; return []; }
    return GP.orbitPointer(e,P); }
});
CREDITS[0][1].push(['Water Tank','Extends Particle Liquid (GPU FLIP, after dgreenheck/threejs-particle-fluids, MIT) with a solid gate wall, tool forces, foam, spray and an air-displacement haze. Look after a Vulkan fluid + air demo the user shared; no code from it.','https://github.com/dgreenheck/threejs-particle-fluids','Water Tank (fluid + air)']);
