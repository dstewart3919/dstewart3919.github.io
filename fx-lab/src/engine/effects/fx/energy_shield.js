/* Predator Engine · the effect object · Energy shield (hex cells) (effects/fx/energy_shield.js). v188. Ported from the library's Hex Shield Bubble (force field, type 0).
   What it shows: a bubble of hexagonal cells that twinkle, a Fresnel rim, a base glow that pulses, a scan band rising over it, and bolts that fly in from outside,
   strike the shield, light the cells round the hit and send a ripple over the bubble. Every control of the example that makes sense on an object in a world is
   here under the example's own name, range and default (Hex Shield Bubble's defaults: pattern 5, rim 1.2, pattern intensity .8).
   Engine systems: the glow goes to the emissive layer and through the fog (the object wrapper's geEm / geFog), the bolts are the system's glowing strips, each
   impact gives a short light through the light manager, the hits are timed by the engine's seeded clock (repeatable shots).
   Changes from the example: the lattice is laid on from three sides (the example wraps it in latitude and longitude, which pinches at the top); lengths are in
   object radii (the example's bubble has radius 2). Not here: Radius and Height (the object's own size and model), the figure, ground and backdrop colours, the
   camera and resolution controls, and tap-to-shoot (the world has no pointer on the object). */
fxaOrbFx({ name:'Energy shield (hex cells)', from:'Hex Shield Bubble (force field)', blend:'add', core:1.4, halo:.5, glsl:`
      uniform vec4 uFxA,uFxB,uFxC,uFxD,uFxHit[8]; uniform vec3 uFxCol,uFxHitCol; uniform int uFxNH;   /* A: pattern scale, pattern intensity, rim, rim falloff · B: base, pulse, scan, flicker · C: ripple speed, width, fade, impact intensity · D.x: animation speed */
      float ffHexD(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
      vec3 ffHex(vec2 uv){ const vec2 r=vec2(1.,1.7320508), h=r*.5; vec2 a=mod(uv,r)-h, b=mod(uv-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; return vec3(.5-ffHexD(g),uv-g); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T0){ float T=T0*uFxD.x, PL=1.+uFxB.y*.5*sin(T*3.), N=max(floor(uFxA.x*4.),3.), fr=pow(1.-abs(dot(n,V)),uFxA.w), rip=0., flash=0.;
        for(int i=0;i<8;i++){ if(i>=uFxNH) break; float a=uFxHit[i].w, d=length(p-uFxHit[i].xyz)*2.;   /* the example's bubble has radius 2 */
          rip+=exp(-pow((d-a*uFxC.x)/uFxC.y,2.))*exp(-a*uFxC.z); flash+=exp(-d*d/.06)*exp(-a*6.)*2.+exp(-d*1.6)*exp(-a*2.5)*.5; }
        vec3 w=tri(p); vec2 Q[3]; Q[0]=p.zy; Q[1]=p.xz; Q[2]=p.xy; float pat=0.;
        for(int k=0;k<3;k++){ if(w[k]<.01) continue; vec3 h=ffHex(Q[k]*N/6.2832); float cell=h31(vec3(h.yz,1.+float(k))), tw=.5+.5*sin(T*2.+cell*40.);
          pat+=w[k]*(smoothstep(.07,0.,h.x)*(.45+.55*tw)+smoothstep(.06,.25,h.x)*(flash+rip)*.7+smoothstep(.06,.2,h.x)*step(.93,h31(vec3(h.yz,floor(T*3.)+float(k)*7.)))*.35); }
        float sy=(fract(T*.22)*1.3-.15)*1.8-.8, scan=exp(-pow((p.y-sy)/.144,2.))*uFxB.z, fl=1.-uFxB.w*step(.6,h31(vec3(floor(T*14.),3.,1.)))*.8;
        gEm=(uFxCol*(uFxB.x+fr*uFxA.z+pat*uFxA.y*(.35+fr)+scan)*PL*fl+uFxHitCol*(rip+flash*1.4)*uFxC.w)*(uSide>.5?1.:.45); gLit=0.;   /* the far wall shows through at .45, as in the example */
        return vec4(0.,0.,0.,clamp(fr*uFxA.z*.5+pat*.6+rip,0.,1.)); }`,
    tick(S,dt,P,V,seg){ const R=geRnd; if(!S.hits){ S.hits=[]; S.bolts=[]; S.acc=0; S.H=new Float32Array(32); S.nh=0; }
      const fire=()=>{ const e=FXA.eyeL(), ed=e?V3.nrm(e):[0,0,0], to=V3.nrm([R()*2-1+ed[0]*1.3,R()*2-1+ed[1]*1.3,R()*2-1+ed[2]*1.3]);   /* toward the side we look at, as the example aims */
        const from=[to[0]*10+(R()-.5)*3,to[1]*10+1+R()*1.5,to[2]*10+(R()-.5)*3], L=Math.hypot(from[0]-to[0],from[1]-to[1],from[2]-to[2]);
        S.bolts.push({a:from,b:to,k:0,L,dur:L/Math.max(V.esBoltSpeed*.5,.1)}); if(S.bolts.length>6) S.bolts.shift(); };
      S.acc+=dt*V.esRate; let guard=0; while(S.acc>=1&&guard++<12){ S.acc-=1; fire(); } if(S.acc>1) S.acc=0;
      S.bolts=S.bolts.filter(b=>{ b.k+=dt/b.dur; if(b.k>=1){ S.hits.push({p:b.b,a:0}); return false; } return true; });
      for(const h of S.hits) h.a+=dt; S.hits=S.hits.filter(h=>h.a<4).slice(-8);
      S.nh=0; for(const h of S.hits){ S.H.set([h.p[0],h.p[1],h.p[2],h.a],S.nh*4); S.nh++; }
      const bc=FXA.lin(V.esBoltCol), hc=FXA.lin(V.esHitCol);
      for(const b of S.bolts){ const u=[(b.b[0]-b.a[0])/b.L,(b.b[1]-b.a[1])/b.L,(b.b[2]-b.a[2])/b.L], d=b.L*b.k, tl=Math.min(.7,d), head=[b.a[0]+u[0]*d,b.a[1]+u[1]*d,b.a[2]+u[2]*d];
        seg([head[0]-u[0]*tl,head[1]-u[1]*tl,head[2]-u[2]*tl],head,.06,bc,bc,2.6,false); }
      /* the light of an impact (the example's ground flash), through the light manager */
      FXA.light(this,P,S.hits.filter(h=>h.a<.6).slice(-2).map(h=>{ const k=14*V.esHitI*Math.exp(-h.a*6); return {l:[h.p[0]*1.05,h.p[1]*1.05,h.p[2]*1.05],c:[hc[0]*k,hc[1]*k,hc[2]*k],r:4}; })); },
    u(S,P,V){ return {uFxA:[V.esScale,V.esPatI,V.esRim,V.esFresPow],uFxB:[V.esBase,V.esPulse,V.esScan,V.esFlick],uFxC:[V.esRipSpeed,V.esRipW,V.esRipDecay,V.esHitI],uFxD:[V.esSpeed,0,0,0],
      uFxHit:{v4:S.H||new Float32Array(32)},uFxNH:{i:S.nh||0},uFxCol:FXA.lin(V.esCol),uFxHitCol:FXA.lin(V.esHitCol)}; } },
  { esPreset:{v:'Sci-fi blue',options:['Sci-fi blue','Hazard orange','Toxic green','Overloaded','Crystal'],label:'Shield: Preset',
      presets:{'Sci-fi blue':{},'Hazard orange':{esCol:'#ffa020',esBoltCol:'#40d0ff',esHitCol:'#fff0d0'},'Toxic green':{esCol:'#5aff6a',esBoltCol:'#ff40c0',esScale:7},
        'Overloaded':{esCol:'#ff3040',esFlick:.6,esRate:8,esPulse:.8,esHitI:3},'Crystal':{esCol:'#c8e8ff',esScale:3,esRim:2.6,esBase:.1,esScan:.2,esBoltCol:'#ffd060'}}},
    esScale:[5,1,24,.1,'Shield: Pattern scale'], esPatI:[.8,0,4,.05,'Shield: Pattern intensity'], esRim:[1.2,0,6,.05,'Shield: Rim (fresnel)'], esFresPow:[2.5,.5,8,.1,'Shield: Rim falloff'],
    esBase:[.05,0,.5,.005,'Shield: Base glow'], esPulse:[.3,0,1,.01,'Shield: Pulse'], esScan:[.5,0,3,.05,'Shield: Scan band'], esFlick:[0,0,1,.01,'Shield: Flicker'], esSpeed:[1,0,4,.05,'Shield: Animation speed'],
    esCol:{v:'#3ab0ff',type:'color',label:'Shield: Colour'}, esHitCol:{v:'#ffffff',type:'color',label:'Shield: Impact colour'},
    esRate:[1.5,0,12,.1,'Shield: Auto fire rate'], esBoltSpeed:[14,3,40,.5,'Shield: Bolt speed'], esRipSpeed:[3,.5,10,.1,'Shield: Ripple speed'], esRipW:[.2,.03,1,.01,'Shield: Ripple width'],
    esRipDecay:[1.6,.3,6,.05,'Shield: Ripple fade'], esHitI:[2,0,8,.1,'Shield: Impact intensity'], esBoltCol:{v:'#ff7a2a',type:'color',label:'Shield: Bolt colour'} });
