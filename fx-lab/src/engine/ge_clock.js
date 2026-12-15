/* =====================================================================
   Game Engine · clock, seeded random numbers and repeatable frames.
   Every system reads the time from GameEngine.now() and random numbers from geRnd(), never from the browser directly, so a frame can be drawn again
   exactly: the same clock, the same seed, the same pixels. That is what bookmark shots and the render farm (ge_bookmarks.js) stand on.
     now()            milliseconds: the real clock, or the stepped one while frames are being drawn by hand
     rnd() / geRnd()  the next number in [0,1) from the engine's generator; seed(n) restarts it
     busy(P)          what is still being built ([] when the scene is finished: textures, plants, ground bake, water, scatter)
     capBegin(o)      take over the clock: hold the page's loop, start time, frame count, seed and every frame-to-frame memory from a known state
     capFrame()       draw one frame with the fixed time step        capEnd()   give the clock back and put the scene's own time back
   ===================================================================== */
const geRnd=()=>GameEngine.rnd();
Object.assign(GameEngine,{
  now(){ return this.cap?this.cap.clock:performance.now(); },
  seed(n){ this.rs0=(n==null?0x2545f491:n)>>>0; return this.rs0; },
  rnd(){ let t=this.rs0=((this.rs0??0x2545f491)+0x6D2B79F5)>>>0; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; },   /* mulberry32 */
  /* what is still being made. A shot waits for this to come back empty, so two runs draw the same finished scene. */
  busy(P){ P=P||state.game_engine.fx; const why=[], X=this.tx, V=this.veg;
    if(!this.H||!this.HW) why.push('world'); if(this.setAt&&performance.now()-this.setAt<450) why.push('settings changing');
    if(X&&X.queue&&X.queue.length) why.push('textures ('+X.queue.length+' left)'); if(V&&V.queue&&V.queue.length) why.push('plants ('+V.queue.length+' left)');
    if(this.dScatter!=null) why.push('placing plants'); if(this.dClim) why.push('climate'); if(this.dT) why.push('terrain');
    if((+P.macroRes||0)&&(!(this.mac&&this.mac.ok)||this.macDirty)) why.push('ground bake');
    if(GE_WMODE.indexOf(P.waterMode)===0&&this.live) why.push('water settling'); if(X&&X.busy) why.push('compressing textures');
    return why; },
  /* frame-to-frame memory that a repeatable shot starts fresh: kept here in one list so a new system adds its own line */
  capBegin(o={}){ if(this.cap) this.capEnd(); const P=state.game_engine.fx, keep={}; for(const k of GE_CAP_KEEP) keep[k]=this[k];
    this.cap={keep,hour:P.hour,autoOrbit:P.autoOrbit,simT:FXHost.clock(),clock:1e6,dt:o.dt||1/30,n:0}; FXHost.hold(true);
    P.autoOrbit=0; this.time=o.t??60; this.frameN=0; this.seed(o.seed??1); FXHost.clock(this.time);
    this.pf=null; this.tsc=null;                                             /* the director's and the texture-size step's running state */
    this.shDirty=true; this.plOK=false; this.spSig=null; this.shSig=null;    /* shadow bands, mirror, spot light and cloud shadow are drawn again on the first frame */
    this.csWarm=false; this.csR=null; if(typeof CloudSurf!=='undefined') CloudSurf.frame=0;   /* clouds: no history, the same noise sequence */
    this.ae=1; this.aeJump=true; if(this.aeS){ const A=this.aeS; A.lum=0; for(let k=0;k<2;k++) if(A.sync[k]){ gl.deleteSync(A.sync[k]); A.sync[k]=null; } A.i=0; }   /* exposure meters again */
    if(this.taa) this.taa.valid=false; this.pcamPrev=null;                   /* anti-aliasing history */
    this.orbET=0; this.orbA=0; this.orbCT=0; this.orbS=null; this.wxFlash=0; this.statT=-9;
    this.ptime=this.time; if(this.ply) this.ply.acc=0;                       /* the physics clock (moving objects, the player, shots) starts on a whole step */
    return this.cap; },
  capFrame(){ const C=this.cap; if(!C) return; C.clock+=C.dt*1000; C.n++; FXHost.step(C.dt); },
  capEnd(){ const C=this.cap; if(!C) return; const P=state.game_engine.fx; this.cap=null; for(const k of GE_CAP_KEEP) this[k]=C.keep[k];
    if(!P.dayRun) P.hour=C.hour; P.autoOrbit=C.autoOrbit; FXHost.clock(C.simT);
    this.pf=null; this.tsc=null; this.shDirty=true; this.csWarm=false; this.aeJump=true; if(this.taa) this.taa.valid=false; this.statT=-9; FXHost.hold(false); },
});
const GE_CAP_KEEP=['time','frameN','ot','rs0','orbET','orbA','orbCT','orbS','wxFlash','ptime'];
