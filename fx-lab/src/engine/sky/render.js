/* Predator Engine · sky · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* where the scene reads cloud shadows from: the cloud engine's baked map (slid by how far the wind has carried the clouds since it was drawn), or one baked here for the skybox */
  cloudShadowU(P,csR,L,HW2,ck,cwind){ const none={uCsT:{tex:FXR.refl.dummy2D().tex},uCsU:[0,0,0,0]}; if(P.cloudShadow<=0) return none;
    if(csR){ if(!CloudSurf.shOK||!CloudSurf.tSh) return none; const d=(cwind-CloudSurf.shWind)/(2*HW2*ck); return {uCsT:{tex:CloudSurf.tSh},uCsU:[1/(2*HW2),d*Math.cos(.336),d*Math.sin(.336),1]}; }
    if(!this.cshT) this.cshT=fbo(256,256); const sig=L.map(v=>v.toFixed(3)).join()+'|'+HW2; if(sig!==this.cshSig){ this.cshSig=sig; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); pass(this.p.csBake,{uSunL:L,uHalf:HW2},this.cshT); }
    return {uCsT:this.cshT,uCsU:[1/(2*HW2),0,0,1]}; },
  /* pass 'clouds (volumetric sky)' (sky) */
  passClouds(X){ const {P,RF,sunUp,L,sunC,skyT,skyH,gnd,cloud,eye,fov,aspect,cam,volK,F}=X; /* sky: procedural cubemap (skybox, and reflection fallback); optional volumetric clouds drawn by the Cloud Lab engine */
    const envU={uSunL:L,uSunC:sunC,uSkyT:skyT,uSkyH:skyH,uGnd:gnd,uCloud:cloud,uNoCloud:P.onClouds===false?1:0,uEnv:{i:sunUp?0:2}}, sig=JSON.stringify(envU);
    if(P.sky===GE_SKY[2]) this.atmSky(P,L,gnd); else if(sig!==this.envSig){ this.envSig=sig; for(let i=0;i<6;i++){ const b=RF.faceBasis(i); pass(this.p.skyGen,{...envU,uRo:[0,0,0],uF:b.f,uR:b.r,uU:b.u,uAspect:1,uZoom:1},this.sky.faces[i]); } this.sky.mip(); }
    let skyMode=1, csR=null; const HW2=Math.max(1800,this.S*2.5), ck=P.cloudScale*420/this.S,   /* the cloud layer keeps its height relative to the world, so a bigger island does not put the camera inside it */  cwind=this.time*30, wk=P.windSpeed/10; if(P.sky===GE_SKY[0]&&volK>.002){ if(!CloudLab3D._ready){ CloudLab3D.init(); CloudLab3D._ready=true; } CloudSurf.init();
      if(CloudSurf.ok){ const skip=!!this.csR&&((F.cloudEvery>1&&this.frameN%F.cloudEvery!==0)||!!(this.uw&&this.uw.under&&this.uw.mode===1));   /* well under the water the sky is only a blur through the surface: the last clouds are reused */ F.csSkip=skip; const r=skip?this.csR:CloudSurf.render({x:eye[0]*ck,z:eye[2]*ck,alt:P.cloudRise?Math.max(eye[1],0)*ck+60:60+1150*(1-Math.exp(-Math.max(eye[1],0)*ck/1150)),B:{f:cam.f,r:cam.r,u:cam.u},fov:aspect>=1?fov:2*Math.atan(Math.tan(fov/2)*aspect)},{cov:P.coverage,hour:P.hour,ev:0,qv:{Low:0,Medium:1,High:2}[P.cloudQ]??0,layers:false,ground:0,time:this.time,wind:cwind,windDir:.336,dt:this.lastDt||.016,grade:false,teleport:!this.csWarm,temporalMin:.06,scale:0,steps:P.cloudMarch,shadow:(P.cloudShadow>0&&(this.frameN%6===0||P.dayRun||this.shSig!==(this.shSig=[P.hour,P.coverage,ck,HW2].join('|'))))?{res:384,half:HW2*ck,alt:60}:null,base:1400,top:9400,K:{},tint:{ground:[.18,.42,.55]}});
        this.csWarm=true; csR=this.csR=r; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); if(!skip) pass(CloudLab3D.out,{uS:{tex:r.hdr},uM:{tex:r.meter},uMode:0,uNight:r.night,uDeep:r.deep,uWB:r.wb,uEV:0,uTM:0,uPE:1},this.skyF); skyMode=0; } }
    this.pm('clouds (volumetric sky)');
    Object.assign(X,{skyMode,csR,HW2,ck,cwind,wk}); },
  /* pass 'sky' (sky) */
  passSky(X){ const {RF,eye,aspect,zoom,PN,cam,skyMode,g}=X; if(!PN){ if(skyMode===0) pass(this.p.bgTex,{uS:this.skyF},g); else { geUse(this.p.bgCube,FXR.camU(eye,cam,zoom,aspect)); RF.bindCube(this.p.bgCube,'uSkyCube',this.sky.tex,8); target(g); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); } }
    this.pm('sky'); },
  /* where the sun is on screen, for the lens flare (and the god rays): on the planet the view is the planet camera's */
  flareU(P,cb,zoom,aspect,sc){ const L=this.sunL||[0,1,0], z=V3.dot(L,cb.f), st=Math.max(0,GE_FLARES.indexOf(P.flare)), m=Math.max(sc[0],sc[1],sc[2],1e-3);
    return {u:[z>.02?st:0,P.flareI??1,z>.02?V3.dot(L,cb.r)/z*zoom/aspect*.5+.5:-9,z>.02?V3.dot(L,cb.u)/z*zoom*.5+.5:-9],c:sc.map(v=>v/m)}; },
  light(){ if(!this.cam||!this.sunL) return [.5,.7]; if(this.pcam){ const b=this.pcam.camB, z=V3.dot(this.sunL,b.f); if(z<=.01) return [.5,-4]; return [V3.dot(this.sunL,b.r)/z*(this.zf||2)/(this.aspect||1)*.5+.5,V3.dot(this.sunL,b.u)/z*(this.zf||2)*.5+.5]; } const r=this.cam.ro; return camProject(this.cam,[r[0]+this.sunL[0]*1e5,r[1]+this.sunL[1]*1e5,r[2]+this.sunL[2]*1e5],this.zf||2); }
});
