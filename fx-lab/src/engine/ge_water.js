/* GAME ENGINE 3/5 — terrain compose, water simulation, bake, shore map, and the per-frame update. */
Object.assign(GameEngine,{
  /* world heights = base + height map; sea = cells below sea level connected to the map edge */
  composeT(P){ const N=GE_N, bw=!!P.baseWater, base=bw?-P.oceanDepth:0, HW=this.HW, H=this.H, T=this.Tbuf, OC=this.OC; this.baseWater=bw; this.sea=bw?0:-1e4; this.tSig=bw+'|'+P.oceanDepth;
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const c=j*N+i; HW[c]=base+((i<2||j<2||i>N-3||j>N-3)?0:H[c]); }
    OC.fill(0); if(bw){ const st=[]; const push=c=>{ if(!OC[c]&&HW[c]<0){ OC[c]=1; st.push(c); } };
      for(let k=0;k<N;k++){ push(k); push((N-1)*N+k); push(k*N); push(k*N+N-1); }
      while(st.length){ const c=st.pop(), i=c%N; if(i>0) push(c-1); if(i<N-1) push(c+1); if(c>=N) push(c-N); if(c<N*(N-1)) push(c+N); } }
    for(let c=0;c<N*N;c++){ T[c*4]=HW[c]; T[c*4+1]=this.ID[c]; T[c*4+2]=this.SRC[c]; T[c*4+3]=OC[c]; }
    GPX.upload(this.T.tex,N,N,T); this.dT=false; this.dShore=true; this.shDirty=true; let pk=-1e9; for(let c=0;c<N*N;c++) if(HW[c]>pk) pk=HW[c]; this.peakY=pk; },
  wake(){ this.live=true; this.calm=0; this.liveT=0; this.liveN=0; },
  /* the water as the world was generated: the starting pools, nothing flowing */
  waterStart(){ const N=GE_N; GPX.upload(this.W.read.tex,N,N,this.W0); GPX.upload(this.W.write.tex,N,N,this.W0); target(this.Fl.read); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); target(this.Fl.write); gl.clear(gl.COLOR_BUFFER_BIT); },
  /* A repeatable water state: start again from the generated pools and bake after exactly n simulation steps (the usual rule, 'calm, or after so many seconds',
     ends on a different step on every device). Used by the render farm so two runs draw the same rivers. n = 0 goes back to the usual rule. */
  waterFixed(n){ this.bakeAtStep=n|0; if(!this.H||!this.W0) return; if(n){ this.waterStart(); this.wake(); this.dShore=true; } },
  /* ---------- water ---------- */
  step(P,dt){ const N=GE_N, U={uT:this.T,uN:{i:N},uL:this.S/N,uDt:dt,uSea:this.sea,uOpen:{i:this.baseWater?0:1}}, pr=this.pour&&this.pour.n>0?this.pour:null; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    pass(this.p.flux,{...U,uW:this.W.read,uFl:this.Fl.read,uDamp:Math.max(0,1-dt*P.friction)},this.Fl.write); this.Fl.swap();
    pass(this.p.depth,{...U,uW:this.W.read,uFl:this.Fl.read,uSrc:P.springRate,uEvap:P.evap*.01,uFoamV:P.foamSpeed,uS:this.S,uPour:pr?[pr.x,pr.z,pr.r,pr.a]:[0,0,1,0]},this.W.write); this.W.swap(); },
  settle(P,n){ if(!this.H) return; for(let i=0;i<n;i++) this.step(P,.08); this.dShore=true; this.wake(); },
  drain(){ for(const f of [this.W.read,this.W.write,this.Fl.read,this.Fl.write]){ target(f); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); } this.wake(); this.dShore=true; },
  activity(){ pass(this.p.act,{uA:this.W.read,uB:this.W.write,uT:this.T,uMode:{i:0}},this.A1); pass(this.p.act,{uA:this.A1,uB:this.A1,uT:this.T,uMode:{i:1}},this.A2);
    const a=new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER,this.A2.fb); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,a); return a[0]; },
  bake(why){ const N=GE_N; if(!this.WD) this.WD=new Float32Array(N*N*4); gl.bindFramebuffer(gl.FRAMEBUFFER,this.W.read.fb); gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,this.WD); this.dScatter=0; this.bakedWhy=why; },
  shoreMap(P){ pass(this.p.shore,{uT:this.T,uW:this.W.read,uSrcT:this.T,uDir:[1,0],uFirst:{i:1},uRad:P.shoreW},this.Sh.write); this.Sh.swap();
    pass(this.p.shore,{uT:this.T,uW:this.W.read,uSrcT:this.Sh.read,uDir:[0,1],uFirst:{i:0},uRad:P.shoreW},this.Sh.write); this.Sh.swap(); this.dShore=false; },
  update(dt,t,P){ this.tierCheck(P); if(!this.H) this.build(P); this.time+=dt; this.ot+=dt*P.autoOrbit; this.frameN++; this.lastDt=dt; if(P.dayRun) P.hour=(P.hour+dt*P.daySpeed)%24;
    if(this.tSig!==(!!P.baseWater)+'|'+P.oceanDepth||this.dT){ this.composeT(P); this.wake(); this.dScatter=this.time+.4; }
    const ws=[P.springRate,P.friction,P.evap,P.waterMode].join('|'); if(ws!==this.wSig){ this.wSig=ws; this.wake(); }
    const mode=GE_WMODE.indexOf(P.waterMode), live=mode===1||(mode===0&&this.live); this.simPasses=0;
    if(live){ const fix=mode===0&&this.bakeAtStep>0, n=fix?Math.min(48,this.bakeAtStep-this.liveN):Math.round(P.simSteps); for(let i=0;i<n;i++) this.step(P,.07); this.simPasses=n*2; this.liveT+=dt; this.liveN=(this.liveN||0)+n; this.dShore=true; if(this.pour&&this.pour.n>0) this.pour.n--;
      if(fix){ if(this.liveN>=this.bakeAtStep){ this.live=false; this.bake('fixed '+this.bakeAtStep+' steps'); } }   /* a fixed number of steps, run as fast as they go */
      else if(mode===0&&this.frameN%12===0){ this.act=this.activity(); this.calm=this.act<P.bakeThr*1e-5?this.calm+1:0;
        if(this.calm>=3||this.liveT>P.bakeAfter){ this.live=false; this.bake(this.calm>=3?'settled':'time limit'); } }
      this.state=mode===1?'LIVE (always simulate)':`LIVE sim · change ${(this.act*1e5).toFixed(1)}×0.01 mm/step`; }
    else this.state=mode===2?'FROZEN':`BAKED flow map (${this.bakedWhy||'settled'})`;
    if(this.dShore) this.shoreMap(P);
    { const cs=[P.seaTemp,P.lapse,P.tempVar,P.rain,P.rainShadow,P.wind,P.beachH].join('|'); if(cs!==this.cSig){ if(this.cSig&&P.autoClimate){ this.dClim=this.time+.4; this.climPl=true; } this.cSig=cs; } }
    if(this.dClim&&this.time>this.dClim&&this.TMP){ this.dClim=0; this.applyClimate(P,!!this.climPl); this.climPl=false; }
    if(this.dPl){ gl.bindTexture(gl.TEXTURE_2D,this.plT); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,GE_N,GE_N,gl.RGBA,gl.UNSIGNED_BYTE,this.PL); gl.bindTexture(gl.TEXTURE_2D,this.plT2); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,GE_N,GE_N,gl.RGBA,gl.UNSIGNED_BYTE,this.PL2); this.dPl=false; }
    const vsig=[P.conifer,P.broadleaf,P.bush,P.grassType,P.seaPlant,P.flowerType,P.grassLen,P.grassWid,P.plantSeed,P.plantVariants,P.plantDetail,P.treeDetail].join('|'); if(vsig!==this.veg.sig){ this.veg.sig=vsig; this.vegPlan(P); }
    if(this.texStep(P)){} else if(this.veg.queue.length){ this.veg.queue.shift()(); gl.bindVertexArray(quadVAO); if(!this.veg.queue.length) this.dScatter=this.time; }   /* grow one plant per frame so the page never stalls */
    const psig=[P.plantDensity,P.grassFar,P.beachH,P.snowH,P.plantScale,P.treeSpread,P.treeDensity,P.treeSize].join('|'); if(psig!==this.pSig){ this.pSig=psig; this.dScatter=Math.min(this.dScatter??1e9,this.time+.3); }
    if(this.dScatter!=null&&this.time>=this.dScatter){ this.dScatter=null; this.scatter(P); } },
});
