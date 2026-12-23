/* Predator Engine · the effect object · Bolt, lightning in glass (effects/fx/bolt.js). v188: moved out of effects/orbfx_list.js into its own file and re-ported.
   From FX Lab's "Bolt - Lightning Strike in Glass" (new_effects45.js, id bolt_glass; port of Jaume Sanchez Elias' "Bolt", MIT): a clear glass object is struck.
   For 1.1 s the charge gathers and filaments arc over the glass as in a plasma ball; a leader darts down in .08 s and the return stroke flashes white with a
   restrike or two inside a quarter second; the discharge is left frozen in the glass as a Lichtenberg figure that runs out from the strike point white-hot (1.1 s)
   and cools to white fractures lit by the warm lamp below. Each object gets "Change every" seconds, is struck 5 s before the end (or at 60% of a short time), and
   is then replaced by a fresh, clear one.
   How it is made here:
     figure   grown by space colonisation, as in the example, on the engine's worker pool (job kind 'fxd.bolt': attraction points scattered through the model's
              volume, branches growing from the strike point toward the points near them and using them up); on the page itself if there are no workers. The
              strike waits for the figure, as the example's does. Density sets how many points (120 + 560 x density, more with Detail) and how close a branch
              must come to use one up; Wander bends each step. The example's voxel grid is not needed: the branches are drawn as the effect object's glowing
              strips, thicker toward the trunk, revealed by their distance along the figure from the strike point.
     bolt     the leader and the return strokes are strips too (the shared geBolt() midpoint-displacement bolt), from above the object to the strike point.
     glass    the shader below: Fresnel reflection and a refracted view of the sky cube map (Refraction), the sun's highlight, the arcs while the charge
              gathers, the flash, the blue glow that fades after the strike, the lamp's warm glow from below.
   Controls, named as the example's: Refraction, Lamp, Density, Wander, Detail, Auto change, Change every (s), Sound. Not applicable: Shape (the effect object's
   "Object model": the figure grows inside the sphere, cube or torus), Edges and Inflate (the example's faceted shapes), Spin ("Object spin"), Idle camera and
   Camera dist. (the world's camera). Auto change Off: struck once, and the figure stays. Sound starts On here (Off in the example, where a page may not play
   sound unasked; the engine's Sound group is the master switch).
   Engine systems: worker pool, glowing strips + emissive layer (bloom), the light manager (the flash at the strike point, the arcs' blue lamp, the warm lamp
   under the figure), the sound system (a hum while the charge gathers, a crack for each stroke and thunder, from the engine's bank), the sun (highlight), the
   sky cube map, fog. */
function geFxdBoltGrow(job){   /* runs in a worker: no outside names */
  let s=(job.seed>>>0)||1; const R=()=>{ s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; };
  const shape=job.shape, inside=(x,y,z)=>shape==='cube'?Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<.72:shape==='torus'?Math.hypot(Math.hypot(x,z)-.68,y)<.26:x*x+y*y+z*z<.88*.88;
  const N=job.count|0, A=new Float32Array(N*3); let na=0; for(let g=0;na<N&&g<N*60;g++){ const x=R()*2-1, y=R()*2-1, z=R()*2-1; if(inside(x,y,z)){ A[na*3]=x; A[na*3+1]=y; A[na*3+2]=z; na++; } }
  const MAXN=job.max|0, P=new Float32Array(MAXN*3), par=new Int32Array(MAXN), dist=new Float32Array(MAXN), step=job.step, di=job.reach, dk=job.kill, wander=job.wander;
  P[0]=job.entry[0]; P[1]=job.entry[1]; P[2]=job.entry[2]; par[0]=-1; let n=1;
  const near=new Int32Array(na).fill(-1), nd=new Float32Array(na).fill(1e9), alive=new Uint8Array(na).fill(1), acc=new Float32Array(MAXN*3), cnt=new Uint16Array(MAXN), last=new Float32Array(MAXN*3); let from=0;
  /* the trunk first heads for the middle until it is among the points */
  for(let it=0;it<400&&n<MAXN-1;it++){
    for(let a=0;a<na;a++){ if(!alive[a]) continue; const ax=A[a*3], ay=A[a*3+1], az=A[a*3+2]; for(let j=from;j<n;j++){ const dx=ax-P[j*3], dy=ay-P[j*3+1], dz=az-P[j*3+2], d=dx*dx+dy*dy+dz*dz; if(d<nd[a]){ nd[a]=d; near[a]=j; } } }
    const n0=n; from=n; let any=false;
    for(let a=0;a<na;a++){ if(!alive[a]) continue; if(nd[a]<dk*dk){ alive[a]=0; continue; } if(nd[a]>di*di) continue; const j=near[a], dx=A[a*3]-P[j*3], dy=A[a*3+1]-P[j*3+1], dz=A[a*3+2]-P[j*3+2], l=Math.sqrt(nd[a])||1; acc[j*3]+=dx/l; acc[j*3+1]+=dy/l; acc[j*3+2]+=dz/l; cnt[j]++; any=true; }
    if(!any){ if(n>1&&it>40) break; const j=n-1, l=Math.hypot(P[j*3],P[j*3+1],P[j*3+2])||1; acc[j*3]=-P[j*3]/l; acc[j*3+1]=-P[j*3+1]/l; acc[j*3+2]=-P[j*3+2]/l; cnt[j]=1; }
    for(let j=0;j<n0&&n<MAXN-1;j++){ if(!cnt[j]) continue; const al=Math.hypot(acc[j*3],acc[j*3+1],acc[j*3+2])||1; let x=acc[j*3]/al+(R()-.5)*wander, y=acc[j*3+1]/al+(R()-.5)*wander, z=acc[j*3+2]/al+(R()-.5)*wander; const l=Math.hypot(x,y,z)||1;   /* the pull of the points near it, as a direction, bent by Wander */ acc[j*3]=acc[j*3+1]=acc[j*3+2]=0; cnt[j]=0;
      x/=l; y/=l; z/=l; if(x*last[j*3]+y*last[j*3+1]+z*last[j*3+2]>.97) continue; last[j*3]=x; last[j*3+1]=y; last[j*3+2]=z;   /* a branch does not grow the same way twice (points it cannot reach would make it repeat for ever) */
      x=P[j*3]+x*step; y=P[j*3+1]+y*step; z=P[j*3+2]+z*step; if(!inside(x,y,z)&&j>3) continue; P[n*3]=x; P[n*3+1]=y; P[n*3+2]=z; par[n]=j; dist[n]=dist[j]+step; n++; }
    if(n===n0) break; }
  /* how much of the figure hangs on each branch (its thickness), and the segments: a, b, distance from the strike point, weight */
  const w=new Float32Array(n).fill(1); for(let i=n-1;i>0;i--) w[par[i]]+=w[i]; const out=new Float32Array((n-1)*8); let far=0;
  for(let i=1;i<n;i++){ const j=par[i], o=(i-1)*8; out[o]=P[j*3]; out[o+1]=P[j*3+1]; out[o+2]=P[j*3+2]; out[o+3]=P[i*3]; out[o+4]=P[i*3+1]; out[o+5]=P[i*3+2]; out[o+6]=dist[i]; out[o+7]=w[i]; if(dist[i]>far) far=dist[i]; }
  return {segs:out,n:n-1,far,big:w[0]}; }
geOrbFxD({ name:'Bolt (lightning in glass)', from:'Bolt (Codevember 2026 #21, Jaume Sanchez)', blend:'premul', core:1.3, halo:.8, ownLight:true, ownSound:true, glsl:`
      uniform vec4 uBtS,uBtF;   /* uBtS: the strike point (the object's own space), charge 0..1   uBtF: flash, blue afterglow, lamp glow under the figure, arcs' flicker */
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ gLit=0.; float nv=max(dot(n,-V),0.), F0=pow((u_btIor-1.)/(u_btIor+1.),2.), F=F0+(1.-F0)*pow(1.-nv,5.), day=1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)); vec3 pl=normalize(p), S=normalize(uBtS.xyz+1e-5);
        float ds=1.-dot(pl,S); vec3 glow=vec3(0.);
        if(uSide<.5){   /* the far wall, seen through the glass: a faint inner reflection, lit by the flash and the lamp */
          glow=vec3(.75,.85,1.)*uBtF.x*.25+mix(vec3(.12,.25,1.),vec3(.3,.55,1.),uBtF.y*uBtF.y)*uBtF.y*.25+vec3(1.,.62,.3)*uBtF.z*.3*smoothstep(.5,-1.,pl.y);
          gEm=skyC(reflect(V,n),2.)*.05/day+glow; return vec4(0.,0.,0.,.04+min(dot(glow,vec3(.2)),.3)); }
        vec3 refl=skyC(reflect(V,n),0.), rfr=skyC(refract(V,n,1./u_btIor),1.); float body=mix(.22,.8,pow(1.-nv,2.))*clamp(.55+.9*(u_btIor-1.),.5,1.5);   /* clear in the middle, the bent view gathering toward the edge; a higher index bends and mirrors more (Fresnel F0 from the index) */
        float rl=max(dot(reflect(V,n),uSunL),0.); vec3 col=(refl*F+rfr*(1.-F)*body)/day+uSunC*(pow(rl,700.)*6.+pow(rl,40.)*.05)/day*.5;
        if(uBtS.w>0.){ float f1=abs(noise(pl*3.+vec3(0.,T*3.,0.))-.5), f2=abs(noise(pl*5.-vec3(T*2.,0.,0.))-.5);   /* arcs over the glass while the charge gathers, thickest round where it will strike */
          glow+=vec3(.45,.6,1.6)*(exp(-f1*f1*3000.)+exp(-f2*f2*5000.)*.6)*uBtS.w*uBtF.w*2.5*(.25+.75*exp(-ds*1.5))+vec3(.45,.6,1.)*uBtS.w*exp(-ds*14.)*1.5; }
        glow+=vec3(.75,.85,1.)*uBtF.x*(.3+2.5*exp(-ds*9.))+mix(vec3(.12,.25,1.),vec3(.3,.55,1.),uBtF.y*uBtF.y)*uBtF.y*(.12+.5*pow(1.-nv,2.))+vec3(1.,.62,.3)*uBtF.z*.22*smoothstep(.4,-1.,pl.y);
        gEm=col+glow; return vec4(0.,0.,0.,clamp(F+(1.-F)*body+min(dot(glow,vec3(.15)),.4),0.,1.)); }` },
  { btIor:[1.5,1.1,2,.01,'Bolt: Refraction'], btLamp:[.6,0,1,.01,'Bolt: Lamp'], btDens:[.5,0,1,.01,'Bolt: Density'], btWander:[.5,0,1,.01,'Bolt: Wander'],
    btDetail:{v:'Low',options:['Low','Medium','High'],label:'Bolt: Detail'}, btAuto:{v:'On',options:['On','Off'],label:'Bolt: Auto change'}, btTime:[12,5,60,1,'Bolt: Change every (s)'],
    btSound:{v:'On',options:['Off','On'],label:'Bolt: Sound'} },
  { frame(S,dt,V,P,push){ dt=Math.max(0,Math.min(dt,.1)); const CHARGE=1.1, DASH=.08, REVEAL=1.1, R=geRnd, snd=V.btSound==='On';
      const shape=['','sphere','cube','torus'][Math.max(0,GE_ORB_SHAPES.indexOf(P.orbShape))]||'sphere';
      if(!S.bt||S.bt.shape!==shape) S.bt={phase:'clear',left:V.btTime,job:0,shape,segs:null,t:0,fig:0};   /* a fresh, clear object (also when the model changes) */
      const B=S.bt; B.t+=dt;
      const surf=d=>{ if(shape==='cube'){ const m=Math.max(Math.abs(d[0]),Math.abs(d[1]),Math.abs(d[2])); return d.map(x=>x/m*.76); } if(shape==='torus'){ const l=Math.hypot(d[0],d[2])||1, c=[d[0]/l*.68,0,d[2]/l*.68]; return [c[0]+d[0]*.02,.29,c[2]+d[2]*.02]; } return d.map(x=>x*.97); };
      const strike=()=>{ const d=V3.nrm([R()-.5,.55+.45*R(),R()-.5]), e=surf(d), det={Low:1,Medium:1.6,High:2.2}[V.btDetail]||1, dens=V.btDens;   /* struck from above */
        B.phase='leader'; B.start=B.t; B.dash=-1; B.entry=e; B.top=[e[0]*1.2+(R()-.5)*.8,e[1]+1.9+R()*.5,e[2]*1.2+(R()-.5)*.8]; B.result=null; const id=++B.job;
        const job={seed:1+Math.floor(R()*2147483646),count:Math.round((120+560*dens)*det),wander:V.btWander*1.4,shape,entry:e,max:Math.round(1100+2300*dens*Math.min(det,1.25)),step:.042/Math.sqrt(det),reach:.42-.14*dens,kill:(.1-.045*dens)/Math.sqrt(det)};
        const done=r=>{ if(S.bt===B&&B.job===id&&B.phase==='leader') B.result=r; }, here=()=>setTimeout(()=>done(geFxdBoltGrow(job)),0);
        try{ if(Predator.R.workers&&Predator.R.workers.ok()){ if(!GE_FXD.boltJob){ Predator.R.workers.define('fxd.bolt',geFxdBoltGrow.toString()); GE_FXD.boltJob=1; } Predator.R.workers.run('fxd.bolt',job,{pri:1,tag:'fxd.bolt'}).then(done,here); } else here(); }catch(err){ here(); }
        if(snd) geFxdSound('hum',{loop:false,rate:1.8,gain:.55}); };
      const clear=()=>{ B.phase='clear'; B.job++; B.segs=null; B.fig=0; B.result=null; B.bolt=null; };
      /* auto change: struck by itself near the end of its time, then a new, clear object */
      if(V.btAuto==='On'){ B.left-=dt; if(B.phase==='clear'&&B.left<Math.min(5,V.btTime*.6)) strike();
        if(B.left<=0&&B.phase!=='leader'){ clear(); B.left=V.btTime; const Q=typeof state!=='undefined'&&state.game_engine&&state.game_engine.fx||P; Q.btDens=Math.round(R()*100)/100; Q.btWander=Math.round(R()*100)/100;   /* written to the settings themselves (P can be the per-frame view of them) */ if(typeof refresh==='function'){ refresh(['btDens','btWander']); if(typeof save==='function') save(); } } }
      else if(B.phase==='clear') strike();
      if(B.phase==='leader'&&B.result&&B.dash<0&&B.t-B.start>CHARGE) B.dash=B.t;
      if(B.phase==='leader'&&!B.result&&B.t-B.start>10){ clear(); B.left=Math.max(B.left,2); }   /* the figure took too long to grow */
      const mkBolt=()=>geBolt(B.top,B.entry,{chaos:.16,gens:5,branch:.4,blen:.45,lim:9});
      if(B.phase==='leader'&&B.dash>=0&&B.t-B.dash>DASH){ B.phase='struck'; B.at=B.t; B.left=Math.max(B.left,6); const r=B.result, n=r.n, g=r.segs, big=Math.max(r.big,2); B.far=r.far||1; B.restrike=0;
        B.segs=[]; for(let i=0;i<n;i++){ const o=i*8; B.segs.push({a:[g[o],g[o+1],g[o+2]],b:[g[o+3],g[o+4],g[o+5]],d:g[o+6],w:.35+.65*Math.pow(g[o+7]/big,.38)}); } B.fig=1; B.bolt=mkBolt();
        if(snd){ geFxdSound('shot',{rate:.75,gain:1}); geFxdSound('thunder',{gain:.8,rate:1.25,delay:.05}); geFxdSound('shot',{rate:.9,gain:.6,delay:.09}); geFxdSound('shot',{rate:1,gain:.45,delay:.17}); } }
      let flash=0, glow=0, charge=0, arcs=0, grown=0; const o=Predator.R.entities.orb, eye=Predator.R.frame.eye||[0,0,0];
      const px=o&&o.c?1.2/(typeof rh==='number'&&rh>0?rh:540)*Math.hypot(eye[0]-o.c[0],eye[1]-o.c[1],eye[2]-o.c[2])/(o.s||1):.004, W=[.75,.85,1];
      if(B.phase==='leader'){ charge=Math.min(1,(B.t-B.start)/CHARGE); arcs=charge*(.6+.4*R());
        if(B.dash>=0){ if(!B.bolt) B.bolt=mkBolt(); const k=(B.t-B.dash)/DASH; for(const [a,b,w,it,t0] of B.bolt) if(t0<=k) push(a,b,Math.max(.012*w,px*1.5),W,W,1.2*it,false); } }   /* the leader darts down */
      else if(B.phase==='struck'){ const e=B.t-B.at, x=e/REVEAL; grown=x<1?1-Math.pow(1-x,1.8):x; glow=Math.exp(-e/2.2);
        if(e<.25){ flash=Math.exp(-e*40)+.6*Math.exp(-Math.pow((e-.09)*90,2))+.4*Math.exp(-Math.pow((e-.17)*90,2)); const rs=e>.17?2:e>.09?1:0; if(rs!==B.restrike){ B.restrike=rs; B.bolt=mkBolt(); }   /* the return stroke and its restrikes */
          for(const [a,b,w,it] of B.bolt) push(a,b,Math.max(.03*w,px*2.5),W,[1,1,1],(1.5+6*flash)*it,false);
          push([B.entry[0]*.9,B.entry[1]*.9,B.entry[2]*.9],[B.entry[0]*1.12,B.entry[1]*1.12,B.entry[2]*1.12],.22,W,W,3*flash,true); } }
      /* the Lichtenberg figure: white-hot as it runs out, then cool white fractures, lit warm from below by the lamp */
      if(B.segs&&B.fig){ const cool=Math.min(1,(B.t-B.at)/2.5), front=grown*B.far, lamp=V.btLamp, hot=[5.6*(1-cool)+.85,8.1*(1-cool)+.88,14*(1-cool)+.95], wmin=px*1.25;
        for(const s of B.segs){ if(s.d>front) continue; const tip=Math.max(0,1-(front-s.d)/.12)*(grown<1.02?1:0), ly=Math.max(0,Math.min(1,(.3-s.a[1])/1.3))*lamp*1.6*cool, c=[hot[0]+ly+tip*4,hot[1]+ly*.6+tip*6,hot[2]+ly*.3+tip*10];
          push(s.a,s.b,Math.max(.011*s.w,wmin),c,c,(.3+.5*s.w)*(.55+.45*(1-cool))*(.6+.4*lamp),false); } }
      S.u=[flash,glow,B.fig*Math.min(grown,1)*V.btLamp,arcs]; S.cs=[...(B.entry||[0,1,0]),charge];
      /* the lights it gives: the flash at the strike point, the arcs' blue lamp, the warm lamp under the figure with the fading blue glow */
      const L=[], e=B.entry||[0,1,0], dk=.3+.7*geFxdDark(), g=B.fig*Math.min(grown,1);
      if(flash>.01) L.push({p:[e[0]*1.15,e[1]*1.15,e[2]*1.15],c:[.75*260*flash,.85*260*flash,260*flash],r:14});
      if(arcs>.01) L.push({p:[e[0]*1.15,e[1]*1.15,e[2]*1.15],c:[.45*30*arcs*dk,.6*30*arcs*dk,30*arcs*dk],r:7});
      if(g>.01){ const k=V.btLamp*g*14*dk, q=glow*20*dk; L.push({p:[0,-.6,0],c:[k+.12*q,.62*k+.25*q,.3*k+q],r:7}); }
      S.lights=L; },
    uni(S){ return {uBtS:S.cs||[0,1,0,0],uBtF:S.u||[0,0,0,0]}; } });
