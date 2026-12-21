/* =====================================================================
   v26b — Effekseer native player for FX Lab.
   EFKL: .efkefc/BIN_ loader · EFKR: runtime (instances, groups, transforms,
   force fields, colours, UVs) · EFKG: WebGL2 renderers. Ported from the
   Effekseer C++ runtime (github.com/effekseer/Effekseer, MIT © Effekseer
   Project). Built-in shaders are Effekseer's GL ES3 shaders; material
   shaders were generated with Effekseer's own GLSL material compiler.
   ===================================================================== */
/* =====================================================================
   EFK — native player for Effekseer effects (effekseer.github.io, MIT,
   © Effekseer Project). Ported from the C++ runtime (Dev/Cpp/Effekseer):
   Effekseer.Effect.cpp LoadBody, EffectNode*.cpp, Parameter/*.h, Instance,
   InstanceGroup, ForceFields, FCurves, Easing; renderers from
   EffekseerRendererCommon. Reads the runtime binary ('SKFE', the BIN_ chunk
   of an .efkefc) for versions 1500–1810. Coordinate system RH.
   Matrices: Effekseer's row-vector Mat43 — [r00 r01 r02 r10 r11 r12 r20 r21
   r22 tx ty tz], v' = v·M, (A·B) = apply A then B.
   ===================================================================== */
const EFKL=(()=>{
  const V={V15:1500,V16A1:1600,V16A2:1601,V16A3:1602,V16A4:1603,V16A5:1604,V16A6:1605,V16A7:1606,V16A8:1607,V16A9:1608,V16:1610,V17A1:1700,V17A2:1701,V17A3:1702,V17A4:1703,V17A5:1704,V17:1710,V18A1:1800,V18A2:1801,V18A3:1802,V18:1810};
  class Rd{ constructor(u8,off=0){ this.u=u8; this.d=new DataView(u8.buffer,u8.byteOffset,u8.byteLength); this.o=off; }
    i32(){ const v=this.d.getInt32(this.o,true); this.o+=4; return v; } u32(){ const v=this.d.getUint32(this.o,true); this.o+=4; return v; }
    f32(){ const v=this.d.getFloat32(this.o,true); this.o+=4; return v; } u8(){ return this.u[this.o++]; } u16(){ const v=this.d.getUint16(this.o,true); this.o+=2; return v; }
    skip(n){ this.o+=n; } peek32(){ return this.d.getInt32(this.o,true); } left(){ return this.u.byteLength-this.o; }
    sub(size){ return new Rd(this.u.subarray(this.o,this.o+size)); }
    str16(){ const n=this.i32(); let s=''; for(let i=0;i<n;i++){ const c=this.u16(); if(c) s+=String.fromCharCode(c); } return s; }
    v2(){ return [this.f32(),this.f32()]; } v3(){ return [this.f32(),this.f32(),this.f32()]; }
    rf(){ const max=this.f32(), min=this.f32(); return {max,min}; }            /* random_float {max,min} */
    ri(){ const max=this.i32(), min=this.i32(); return {max,min}; }            /* random_int */
    rv2(){ const max=this.v2(), min=this.v2(); return {max,min}; }
    rv3(){ const max=this.v3(), min=this.v3(); return {max,min}; }
    rmm(){ return [this.i32(),this.i32()]; }                                   /* RefMinMax {Max,Min} */
    col(){ return [this.u8(),this.u8(),this.u8(),this.u8()]; }                 /* Color RGBA u8 */
    rcol(ver){ let mode=0; if(ver>=4){ mode=this.u8(); this.skip(1); } const max=this.col(), min=this.col(); return {mode,max,min}; }
    ecol(ver){ const s=this.rcol(ver), e=this.rcol(ver); return {start:s,end:e,a:this.f32(),b:this.f32(),c:this.f32()}; }
    fcurve(){ const start=this.i32(), end=this.i32(), oMax=this.f32(), oMin=this.f32(), offset=this.i32(), len=this.i32(), freq=this.i32(), n=this.i32(); const keys=new Float32Array(n); for(let i=0;i<n;i++) keys[i]=this.f32(); return {start,end,oMax,oMin,offset,len,freq,keys,def:0}; }
    fcN(ver,n,tlVer=15){ const tl=ver>=tlVer?this.i32():0; const c=[]; for(let i=0;i<n;i++) c.push(this.fcurve()); return {tl,c}; }
  }
  /* ---- easing (ParameterEasing<T>::Load) ---- */
  function easing(r,size,ver,vec,minDyn=14,minApp=V.V16A1){ const R=r.sub(size); r.skip(size); const E={vec,type:0,params:[0,0,0],mid:false,indiv:false,types:null,chan:vec?[0,1,2]:[0],chanCount:vec?3:1};
    if(ver>=minDyn){ R.rmm(); R.rmm(); }
    E.start=vec?R.rv3():R.rf(); E.end=vec?R.rv3():R.rf();
    if(ver>=minApp){ const m=R.i32(); E.mid=m>0; if(E.mid){ R.rmm(); E.middle=vec?R.rv3():R.rf(); } }
    if(ver>=minApp){ E.type=R.i32(); if(E.type===0) E.params=[R.f32(),R.f32(),R.f32()]; } else E.params=[R.f32(),R.f32(),R.f32()];
    if(ver>=minApp){ let ch=R.i32(); const n=vec?3:1; E.chan=[]; for(let i=0;i<n;i++){ E.chan.push(ch&255); ch>>=8; } E.chanCount=Math.max(...E.chan)+1; }
    if(ver>=minApp){ E.indiv=R.i32()>0; if(E.indiv){ E.types=[]; for(let i=0;i<(vec?3:1);i++) E.types.push(R.i32()); } }
    return E; }
  function floatEasing(r,ver){ if(ver>=V.V16A9){ const sz=r.i32(); return easing(r,sz,ver,false,V.V16A9,V.V16A9); } /* old easing_float: start rf, end rf, a,b,c */ const st=r.rf(), en=r.rf(); return {vec:false,type:0,start:st,end:en,params:[r.f32(),r.f32(),r.f32()],mid:false,indiv:false,chan:[0],chanCount:1}; }

  /* ---- procedural models (ProceduralModelParameter::Load) ---- */
  function procModel(r,ver){ const P={}; P.type=r.i32();
    if(P.type===0){ P.mesh={angleBegin:r.f32(),angleEnd:r.f32(),divisions:[r.i32(),r.i32()],rotate:ver>=V.V16A9?r.f32():0}; }
    else { P.ribbon={crossSection:r.i32(),rotate:r.f32(),vertices:r.i32(),sizes:r.v2(),angles:r.v2(),noises:r.v2(),count:r.i32()}; }
    P.prim=r.i32();
    if(P.prim===0) P.sphere={radius:r.f32(),depthMin:r.f32(),depthMax:r.f32()};
    else if(P.prim===1) P.cone={radius:r.f32(),depth:r.f32()};
    else if(P.prim===2) P.cylinder={radius1:r.f32(),radius2:r.f32(),depth:r.f32()};
    else if(P.prim===3) P.spline4={p1:r.v2(),p2:r.v2(),p3:r.v2(),p4:r.v2()};
    P.axis=r.i32();
    P.tiltF=r.v2(); P.tiltO=r.v2(); P.tiltP=r.v2(); P.waveF=r.v3(); P.waveO=r.v3(); P.waveP=r.v3(); P.curlF=r.v3(); P.curlO=r.v3(); P.curlP=r.v3();
    P.cUL=r.col(); P.cUC=r.col(); P.cUR=r.col(); P.cML=r.col(); P.cMC=r.col(); P.cMR=r.col();
    if(ver>=V.V16A9){ P.cLL=r.col(); P.cLC=r.col(); P.cLR=r.col(); } else { P.cLL=P.cUL; P.cLC=P.cUC; P.cLR=P.cUR; }
    P.cCenterPos=ver>=V.V16A9?r.v2():[.5,.5]; P.cCenterArea=r.v2();
    if(ver>=V.V16A9){ P.vcnF=r.v3(); P.vcnO=r.v3(); P.vcnP=r.v3(); P.uvPos=r.v2(); P.uvSize=r.v2(); } else { P.vcnF=[0,0,0]; P.vcnO=[0,0,0]; P.vcnP=[0,0,0]; P.uvPos=[0,.5]; P.uvSize=[1,1]; }
    return P; }

  /* ---- per-parameter loaders ---- */
  function commonValues(r,ver){ const size=r.i32(); const R=r.sub(size); r.skip(size); const C={};
    if(ver>=V.V18A3){ R.i32(); R.rmm(); R.rmm(); R.rmm(); R.rmm(); C.maxGen=R.i32(); C.tBind=R.i32(); C.rBind=R.i32(); C.sBind=R.i32(); C.genType=R.i32(); C.removal=R.i32();
      C.life=R.ri(); C.interval=R.rf(); C.offset=R.rf(); C.burst=R.ri(); R.u16(); R.u16(); R.u16(); R.u16(); }
    else if(ver>=14){ R.i32(); R.rmm(); R.rmm(); R.rmm(); C.maxGen=R.i32(); C.tBind=R.i32(); C.rBind=R.i32(); C.sBind=R.i32();
      const a=R.i32(), b=R.i32(), c=R.i32(); C.removal=(a>0?1:0)|(b>0?2:0)|(c>0?4:0); C.life=R.ri(); C.interval=R.rf(); C.offset=R.rf(); C.genType=0; C.burst={max:1,min:1}; }
    else if(ver>=9){ C.maxGen=R.i32(); C.tBind=R.i32(); C.rBind=R.i32(); C.sBind=R.i32(); const a=R.i32(), b=R.i32(), c=R.i32(); C.removal=(a>0?1:0)|(b>0?2:0)|(c>0?4:0); C.life=R.ri(); C.interval=R.rf(); C.offset=R.rf(); C.genType=0; C.burst={max:1,min:1}; }
    else { C.maxGen=R.i32(); C.tBind=R.i32(); C.rBind=R.i32(); C.sBind=R.i32(); const a=R.i32(), b=R.i32(), c=R.i32(); C.removal=(a>0?1:0)|(b>0?2:0)|(c>0?4:0); C.life=R.ri(); const gt=R.f32(), go=R.f32(); C.interval={max:gt,min:gt}; C.offset={max:go,min:go}; C.genType=0; C.burst={max:1,min:1}; }
    return C; }
  function translation(r,ver){ const T={type:r.i32()};
    if(T.type===0){ const sz=r.i32(); if(ver>=14){ r.i32(); T.pos=r.v3(); } else { T.pos=r.v3(); if(!T.pos[0]&&!T.pos[1]&&!T.pos[2]) T.type=0x7ffffffe; } if(sz!==(ver>=14?16:12)) throw new Error('translation fixed size'); }
    else if(T.type===1){ const sz=r.i32(); if(ver>=14){ r.rmm(); r.rmm(); r.rmm(); } T.loc=r.rv3(); T.vel=r.rv3(); T.acc=r.rv3(); }
    else if(T.type===2){ const sz=r.i32(); T.easing=easing(r,sz,ver,true); }
    else if(T.type===3){ const sz=r.i32(); T.fc=r.fcN(ver,3); }
    else if(T.type===4){ T.nurbs={index:r.i32(),scale:r.f32(),speed:r.f32(),loop:r.i32()}; }
    else if(T.type===5){ T.viewOffset=r.rf(); }
    return T; }
  function forceFields(r,ver){ const F={list:[],has:false,global:false};
    if(ver>=1500){ const n=r.i32();
      for(let i=0;i<n;i++){ const E={type:r.i32(),has:true,power:1,pos:[0,0,0],rot:null};
        if(ver>=1600){ E.power=r.f32(); E.pos=r.v3(); const ro=r.v3(); if(ro[0]||ro[1]||ro[2]) E.rot=ro; }
        const t=E.type; let p=E.power;
        if(t===2){ E.gravitation=r.i32()>0; E.force={power:p/60}; }
        else if(t===3){ E.wind={power:p/60}; }
        else if(t===4){ if(ver<V.V16A2) p/=5; p/=12; E.vortex={power:p,type:ver<V.V16A2?1:r.i32()}; }
        else if(t===1){ const ft=ver<V.V16A2?1:r.i32(), seed=r.i32(), scale=r.f32(); let st; if(ver<V.V16A2){ st=r.f32()*10; } else st=p; const oct=r.i32(); E.turb={type:ft,seed,scale:1/scale,strength:st/10,octave:oct}; }
        else if(t===7){ E.drag={power:p/60}; }
        else if(t===8){ E.gravity=r.v3(); E.isGlobal=true; }
        else if(t===9){ E.attract={force:p,control:r.f32(),minRange:r.f32(),maxRange:r.f32()}; E.isGlobal=true; }
        else E.has=false;
        if(ver>=1600){ const ft=r.i32(); if(ft!==0){ E.fallCommon={power:r.f32(),maxD:r.f32(),minD:r.f32()}; }
          if(ft===1) E.fallSphere=true; else if(ft===2) E.fallTube={radiusPower:r.f32(),maxR:r.f32(),minR:r.f32()}; else if(ft===3) E.fallCone={anglePower:r.f32(),maxA:r.f32(),minA:r.f32()}; }
        F.list.push(E); if(E.has){ F.has=true; if(E.isGlobal) F.global=true; } } }
    if(ver<=V.V16A1){ const lt=r.i32(), sz=r.i32();
      if(lt===1){ const g=r.v3(); F.list[3]={type:8,has:true,gravity:g,isGlobal:true,pos:[0,0,0]}; F.has=F.global=true; }
      else if(lt===2){ const f=r.f32(),c=r.f32(),mi=r.f32(),ma=r.f32(); F.list[3]={type:9,has:true,attract:{force:f,control:c,minRange:mi,maxRange:ma},isGlobal:true,pos:[0,0,0]}; F.has=F.global=true; }
      else r.skip(sz); }
    return F; }
  function rotation(r,ver){ const R={type:r.i32()};
    if(R.type===0){ const sz=r.i32(); if(ver>=14){ const re=r.i32(); R.rot=r.v3(); if(re<0&&!R.rot[0]&&!R.rot[1]&&!R.rot[2]) R.type=0x7ffffffe; } else R.rot=r.v3(); }
    else if(R.type===1){ const sz=r.i32(); if(ver>=14){ r.rmm(); r.rmm(); r.rmm(); } R.rot=r.rv3(); R.vel=r.rv3(); R.acc=r.rv3(); }
    else if(R.type===2){ const sz=r.i32(); R.easing=easing(r,sz,ver,true); }
    else if(R.type===3){ const sz=r.i32(); R.axis=r.rv3(); R.rotA=r.rf(); R.velA=r.rf(); R.accA=r.rf(); }
    else if(R.type===4){ const sz=r.i32(); R.axis=r.rv3(); R.easing=floatEasing(r,ver); }
    else if(R.type===5){ const sz=r.i32(); R.fc=r.fcN(ver,3); }
    else if(R.type===6){ const sz=r.i32(); r.skip(sz); }
    else if(R.type===7){ const sz=r.i32(); R.velAxis=r.i32(); r.skip(sz-4); }
    return R; }
  function scaling(r,ver){ const S={type:r.i32()};
    if(S.type===0){ const sz=r.i32(); if(ver>=14){ const re=r.i32(); S.s=r.v3(); if(re<0&&S.s[0]===1&&S.s[1]===1&&S.s[2]===1) S.type=0x7ffffffe; } else S.s=r.v3(); }
    else if(S.type===1){ const sz=r.i32(); if(ver>=14){ r.rmm(); r.rmm(); r.rmm(); } S.pos=r.rv3(); S.vel=r.rv3(); S.acc=r.rv3(); }
    else if(S.type===2){ const sz=r.i32(); S.easing=easing(r,sz,ver,true); }
    else if(S.type===3){ const sz=r.i32(); S.pos1=r.rf(); S.vel1=r.rf(); S.acc1=r.rf(); }
    else if(S.type===4){ const sz=r.i32(); S.easing=easing(r,sz,ver,false,V.V16A9,V.V16A9); }
    else if(S.type===5){ const sz=r.i32(); S.fc=r.fcN(ver,3); }
    else if(S.type===6){ const sz=r.i32(); S.fc=r.fcN(ver,1,1600); }
    return S; }
  function genLocation(r,ver){ const G={effectsRot:r.i32(),type:r.i32()};
    if(G.type===0) G.point=r.rv3();
    else if(G.type===1) G.sphere={radius:r.rf(),rotX:r.rf(),rotY:r.rf()};
    else if(G.type===2){ G.model={ref:ver>=V.V16A3?r.i32():0,index:r.i32(),type:r.i32(),coord:ver>=V.V18A3?r.i32():0}; }
    else if(G.type===3){ G.circle={division:r.i32(),radius:r.rf(),angleStart:r.rf(),angleEnd:r.rf(),type:r.i32(),axis:ver>=10?r.i32():2,noise:ver>=10?r.rf():{max:0,min:0}}; }
    else if(G.type===4){ G.line={division:r.i32(),start:r.rv3(),end:r.rv3(),noise:r.rf(),type:r.i32()}; }
    return G; }
  function depth(r,ver){ const D={offset:0,zsort:0,priority:0,soft:0,suppression:0,clipping:Infinity};
    if(ver>=12){ D.offset=r.f32(); D.scaleCam=r.i32()>0; D.scalePart=r.i32()>0; if(ver>=15){ D.suppression=r.f32(); D.clipping=r.f32(); } if(ver>=13){ D.zsort=r.i32(); D.priority=r.i32(); } D.soft=r.f32(); }
    return D; }
  function kill(r,ver){ const K={type:0}; if(ver>=V.V17A5){ K.type=r.i32(); K.applySR=r.i32();
      if(K.type===1){ K.center=r.v3(); K.size=r.v3(); K.inside=r.i32(); } else if(K.type===2){ K.axis=r.v3(); K.offset=r.f32(); } else if(K.type===3){ K.center=r.v3(); K.radius=r.f32(); K.inside=r.i32(); } }
    return K; }
  function collisions(r,ver){ if(ver===V.V18A1){ /* 1.80 beta layout seen in the samples: enabled, bounce, height, friction */ const g=r.i32()>0, b=r.f32(), h=r.f32(), f=r.f32(); return {ground:g,scene:false,bounce:{max:b,min:b},height:h,friction:{max:f,min:f},lifeRed:{max:0,min:0},world:0}; }
    if(ver<V.V18A2) return null; const C={ground:r.i32()>0,scene:r.i32()>0,bounce:r.rf(),height:r.f32(),friction:r.rf(),lifeRed:r.rf(),world:r.i32()}; return C; }
  function uvParam(r,ver,idx){ const U={type:r.i32()};
    if(U.type===1) U.rect=[r.f32(),r.f32(),r.f32(),r.f32()];
    else if(U.type===2){ U.rect=[r.f32(),r.f32(),r.f32(),r.f32()]; U.frameLength=r.i32(); U.fx=r.i32(); U.fy=r.i32(); U.loop=r.i32(); U.startFrame=r.ri(); U.interp=(ver>=1600&&idx===0)?r.i32():0; }
    else if(U.type===3){ U.pos=r.rv2(); U.size=r.rv2(); U.speed=r.rv2(); }
    else if(U.type===4){ U.fcPos=r.fcN(ver,2); U.fcSize=r.fcN(ver,2); }
    return U; }
  function customData(r,ver){ const C={type:r.i32()};
    if(C.type===20) C.fixed=r.v2(); else if(C.type===21) C.random=r.rv2();
    else if(C.type===22){ C.easing={start:r.rv2(),end:r.rv2(),a:r.f32(),b:r.f32(),c:r.f32()}; }
    else if(C.type===23) C.fc=r.fcN(ver,2); else if(C.type===40) C.fixed4=[r.f32(),r.f32(),r.f32(),r.f32()]; else if(C.type===53){ C.fcColor=r.fcN(ver,4); C.fcColor.c.forEach(c=>c.def=255); }
    return C; }
  function gradient(r){ const G={colors:[],alphas:[]}; const nc=r.i32(); for(let i=0;i<nc;i++) G.colors.push({pos:r.f32(),color:[r.f32(),r.f32(),r.f32()],intensity:r.f32()}); const na=r.i32(); for(let i=0;i<na;i++) G.alphas.push({pos:r.f32(),alpha:r.f32()}); return G; }
  function rendererCommon(r,ver){ const C={matType:0,tex:[-1,-1,-1,-1,-1,-1,-1,-1],filters:[0,0,0,0,0,0,0,0],wraps:[0,0,0,0,0,0,0,0],emissive:1,alphaBlend:0,uvDistInt:1,texBlend:-1,blendUVDistInt:1,flipProb:0,zwrite:false,ztest:false,distortion:false,distInt:0,colorBind:0,fadeIn:null,fadeOut:null,fadeOutType:0,uvs:[],mat:null};
    if(ver>=15){ C.matType=r.i32(); C.distortion=C.matType===6;
      if(C.matType===0||C.matType===7){ if(ver>=1600) C.emissive=r.f32(); }
      if(C.matType===0||C.matType===6||C.matType===7){ C.tex[0]=r.i32(); C.tex[1]=r.i32(); if(ver>=1600){ for(let k=2;k<=6;k++) C.tex[k]=r.i32(); } }
      else { const M={index:r.i32(),textures:[],uniforms:[],gradients:[]}; const nt=r.i32(); for(let i=0;i<nt;i++) M.textures.push({type:r.i32(),index:r.i32()});
        const nu=r.i32(); for(let i=0;i<nu;i++) M.uniforms.push([r.f32(),r.f32(),r.f32(),r.f32()]);
        if(ver>=V.V17A4){ const ng=r.i32(); for(let i=0;i<ng;i++) M.gradients.push(gradient(r)); } C.mat=M; } }
    else C.tex[0]=r.i32();
    C.alphaBlend=r.i32(); C.filters[0]=r.i32(); C.wraps[0]=r.i32();
    if(ver>=15){ C.filters[1]=r.i32(); C.wraps[1]=r.i32(); } else { C.filters[1]=C.filters[0]; C.wraps[1]=C.wraps[0]; }
    if(ver>=1600){ for(let i=2;i<7;i++){ C.filters[i]=r.i32(); C.wraps[i]=r.i32(); } } else for(let i=2;i<7;i++){ C.filters[i]=C.filters[0]; C.wraps[i]=C.wraps[0]; }
    if(ver>=5){ const zt=r.i32(), zw=r.i32(); C.zwrite=zw!==0; C.ztest=zt!==0; } else { C.zwrite=false; C.ztest=true; }
    const fi=r.i32(); if(fi!==0) C.fadeIn={frame:r.f32(),a:r.f32(),b:r.f32(),c:r.f32()};
    C.fadeOutType=r.i32(); if(C.fadeOutType!==0) C.fadeOut={frame:r.f32(),a:r.f32(),b:r.f32(),c:r.f32()};
    C.uvs[0]=uvParam(r,ver,0);
    if(ver>=1600){ C.uvs[1]=uvParam(r,ver,1); C.uvs[2]=uvParam(r,ver,2); C.uvDistInt=r.f32(); if(C.tex[3]<0) C.uvDistInt=0; C.uvs[3]=uvParam(r,ver,3); C.texBlend=r.i32();
      C.uvs[4]=uvParam(r,ver,4); C.uvs[5]=uvParam(r,ver,5); C.blendUVDistInt=r.f32(); if(C.tex[6]<0) C.blendUVDistInt=0; }
    else for(let i=1;i<6;i++) C.uvs[i]={type:0};
    if(ver>=V.V18A2) C.flipProb=r.i32();
    if(ver>=10) C.colorBind=r.i32();
    if(ver>=9){ if(ver<15){ const d=r.i32(); C.distortion=d>0; if(C.distortion) C.matType=6; } C.distInt=r.f32(); }
    if(ver>=15){ C.cd1=customData(r,ver); C.cd2=customData(r,ver); } else { C.cd1={type:0}; C.cd2={type:0}; }
    return C; }
  function alphaCutoff(r,ver){ const A={type:r.i32()}; const bs=r.i32(); const st=r.o;
    if(A.type===0){ r.i32(); A.threshold=r.f32(); }
    else if(A.type===1){ A.fpi={begin:r.rf(),trans:r.ri(),no2:r.rf(),no3:r.rf(),trans2:r.ri(),end:r.rf()}; }
    else if(A.type===2){ r.o=st; A.easing=easing(r,bs,ver,false,V.V16A1,V.V16A1); r.o=st; }
    else if(A.type===3){ A.fc=r.fcN(ver,1,1600); }
    r.o=st+bs; A.edgeThreshold=r.f32(); A.edgeColor=r.col(); A.edgeScale=ver>=V.V16A7?r.f32():r.i32(); return A; }
  function allColor(r,ver){ const A={type:r.i32()};
    if(A.type===0) A.fixed=r.col(); else if(A.type===1) A.random=r.rcol(ver); else if(A.type===2) A.easing=r.ecol(ver); else if(A.type===3){ A.fc=r.fcN(ver,4); A.fc.c.forEach(c=>c.def=255); } else if(A.type===4) A.gradient=gradient(r);
    return A; }
  function texUVType(r,ver){ const T={type:r.i32()}; if(T.type===1){ T.edgeHead=r.i32(); T.edgeTail=r.i32(); T.loopBegin=r.f32(); T.loopEnd=r.f32(); } else if(T.type===2) T.tileLength=r.f32(); return T; }
  function ringSingle(r,ver){ const S={type:r.i32()}; if(S.type===0) S.fixed=r.f32(); else if(S.type===1) S.random=r.rf(); else if(S.type===2) S.easing=floatEasing(r,ver); return S; }
  function ringLoc(r){ const L={type:r.i32()}; if(L.type===0) L.fixed=r.v2(); else if(L.type===1){ L.loc=r.rv2(); L.vel=r.rv2(); L.acc=r.rv2(); } else if(L.type===2){ L.easing={start:r.rv2(),end:r.rv2(),a:r.f32(),b:r.f32(),c:r.f32()}; } return L; }
  function rendererParams(r,ver,N){ const t=r.i32(); if(t!==N.type) throw new Error('renderer type mismatch '+t+' vs '+N.type); const P={};
    if(N.type===2){ P.order=r.i32(); if(ver<3) N.rc.alphaBlend=r.i32(); P.billboard=r.i32(); P.allColor=allColor(r,ver); P.colorType=r.i32(); if(P.colorType===1) P.colors=[r.col(),r.col(),r.col(),r.col()];
      P.posType=r.i32(); if(P.posType===0){ if(ver>=8){ P.pos=[r.v2(),r.v2(),r.v2(),r.v2()]; } else P.pos=[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]; } else if(P.posType===1) P.pos=[r.v2(),r.v2(),r.v2(),r.v2()];
      if(ver<3) N.rc.tex[0]=r.i32(); }
    else if(N.type===3){ if(ver>=15) P.uvType=texUVType(r,ver); else P.uvType={type:0}; P.timeType=ver>=V.V17A1?r.i32():0; if(ver<3) r.i32();
      P.viewpointDependent=r.i32(); P.allColor=allColor(r,ver); P.colorType=r.i32(); if(P.colorType===1) P.colors=[r.col(),r.col()];
      P.posType=r.i32(); if(P.posType===0){ if(ver>=8) P.pos=[r.f32(),r.f32()]; else P.pos=[-.5,.5]; } else if(P.posType===1) P.pos=[r.f32(),r.f32()];
      P.splineDivision=ver>=13?r.i32():1; if(ver<3) r.i32(); }
    else if(N.type===4){ P.order=r.i32(); if(ver<3) N.rc.alphaBlend=r.i32(); P.billboard=r.i32();
      P.shape={type:0,startFade:0,endFade:0,start:{type:0,fixed:0},end:{type:0,fixed:360}};
      if(ver>=15){ P.shape.type=r.i32(); if(P.shape.type===1){ P.shape.startFade=r.f32(); P.shape.endFade=r.f32(); P.shape.start=ringSingle(r,ver); P.shape.end=ringSingle(r,ver); } }
      P.vertexCount=r.i32(); const va=ringSingle(r,1500);
      if(ver<15){ P.shape.type=1; const cv=x=>(360-x)/2+90, ce=x=>360-(360-x)/2+90; if(va.type===0){ P.shape.start={type:0,fixed:cv(va.fixed)}; P.shape.end={type:0,fixed:ce(va.fixed)}; } else if(va.type===1){ P.shape.start={type:1,random:{max:cv(va.random.min),min:cv(va.random.max)}}; P.shape.end={type:1,random:{max:ce(va.random.max),min:ce(va.random.min)}}; } }
      P.outer=ringLoc(r); P.inner=ringLoc(r); P.centerRatio=ringSingle(r,ver); P.outerColor=allColor(r,ver); P.centerColor=allColor(r,ver); P.innerColor=allColor(r,ver); if(ver<3) r.i32(); }
    else if(N.type===5){ P.mode=ver>=V.V16A3?r.i32():0;
      if(P.mode===0){ if(ver>=7) r.f32(); P.modelIndex=r.i32(); if(ver<15){ N.rc.tex[1]=r.i32(); } }
      else if(P.mode===1) P.modelIndex=r.i32(); else if(P.mode===2){ if(ver>=V.V18A3) P.modelIndex=r.i32(); }
      P.billboard=ver>=12?r.i32():2; if(ver<15){ const l=r.i32(); if(l>0&&!N.rc.distortion) N.rc.matType=7; }
      P.culling=r.i32(); P.allColor=allColor(r,ver);
      if(V.V16A3>ver&&ver>=V.V16A1){ const ff=r.i32(); if(ff===1){ N.falloff={blend:r.i32(),begin:r.col(),end:r.col(),pow:r.f32()}; } } }
    else if(N.type===6){ if(ver>=15) P.uvType=texUVType(r,ver); else P.uvType={type:0};
      const sz=()=>{ const t=r.i32(); return t===0?{type:0,size:r.f32()}:{type:t}; }; P.sizeFor=sz(); P.sizeMiddle=sz(); P.sizeBack=sz();
      P.splineDivision=ver>=13?r.i32():1; if(ver>=V.V17A1){ P.smoothing=r.i32(); P.timeType=r.i32(); } else { P.smoothing=0; P.timeType=0; }
      P.colorLeft=allColor(r,ver); P.colorLeftMiddle=allColor(r,ver); P.colorCenter=allColor(r,ver); P.colorCenterMiddle=allColor(r,ver); P.colorRight=allColor(r,ver); P.colorRightMiddle=allColor(r,ver); }
    return P; }
  function sound(r,ver){ const t=ver>=1?r.i32():0; if(t===1){ r.i32(); r.rf(); r.rf(); r.i32(); r.rf(); r.f32(); r.ri(); } return t; }

  /* ---- node (EffectNodeImplemented::LoadParameter) ---- */
  function node(r,E,depthLvl){ const ver=E.version; const N={type:r.i32(),children:[],rendered:true,priority:-1};
    if(N.type===-1){ N.common={maxGen:1,tBind:2,rBind:2,sBind:2,life:{max:1,min:1},interval:{max:1,min:1},offset:{max:0,min:0},removal:1,genType:0,burst:{max:1,min:1}}; N.tr={type:0x7ffffffe}; N.rot={type:0x7ffffffe}; N.sc={type:0x7ffffffe}; N.gen={effectsRot:0,type:0,point:{max:[0,0,0],min:[0,0,0]}}; N.ff={list:[],has:false}; }
    else {
      if(ver>=10) N.rendered=r.i32()!==0; if(ver>=13) N.priority=r.i32();
      N.common=commonValues(r,ver);
      if(ver>=1600&&(N.common.tBind===4||N.common.tBind===5)){ N.steer={maxFollow:r.rf(),steering:r.rf()}; }
      if(ver<V.V18A3&&ver>=V.V17A1){ const fl=r.u8(); for(let b=0;b<3;b++) if(fl&(1<<b)) r.skip(2); }
      if(ver>=V.V17A3) r.skip(8);
      N.tr=translation(r,ver); N.ff=forceFields(r,ver); N.rot=rotation(r,ver); N.sc=scaling(r,ver); N.gen=genLocation(r,ver); N.depth=depth(r,ver); N.kill=kill(r,ver); N.coll=collisions(r,ver);
      N.rc=ver>=3?rendererCommon(r,ver):null;
      if(ver>=V.V16A1){ let en=true; if(ver>=V.V16A6) en=r.i32()===1; if(en){ N.alphaCutoff=alphaCutoff(r,ver); } }
      if(ver>=V.V16A3){ const ff=r.i32(); if(ff===1) N.falloff={blend:r.i32(),begin:r.col(),end:r.col(),pow:r.f32()}; }
      if(ver>=V.V16A4) N.softFar=r.f32(); if(ver>=V.V16A5){ N.softNear=r.f32(); N.softNearOffset=r.f32(); }
      N.rp=rendererParams(r,ver,N);
      N.sound=sound(r,ver);
      if(ver>=V.V18A2){ const g=r.i32(); if(g) throw new Error('GPU particles not supported'); } }
    const n=r.i32(); if(n<0||n>1024) throw new Error('bad child count '+n);
    for(let i=0;i<n;i++) N.children.push(node(r,E,depthLvl+1));
    return N; }

  /* ---- effect (EffectImplemented::LoadBody) ---- */
  function load(u8){ const r=new Rd(u8); const head=String.fromCharCode(u8[0],u8[1],u8[2],u8[3]); if(head!=='SKFE') throw new Error('not SKFE'); r.skip(4);
    const E={version:r.i32()}; const ver=E.version; const list=()=>{ const n=r.u32(); const a=[]; for(let i=0;i<n;i++) a.push(r.str16()); return a; };
    E.images=list(); if(ver>=9){ E.normalImages=list(); E.distortionImages=list(); } else { E.normalImages=[]; E.distortionImages=[]; }
    E.waves=ver>=1?list():[]; E.models=ver>=6?list():[]; E.materials=ver>=15?list():[];
    const curvesPM=()=>{ E.curves=[]; const nc=r.i32(); for(let i=0;i<nc;i++) E.curves.push(r.str16()); E.procModels=[]; E.procModelRanges=[]; const np=r.i32(); for(let i=0;i<np;i++){ const st=r.o; E.procModels.push(procModel(r,ver)); E.procModelRanges.push([st,r.o]); } };
    if(V.V16A8<=ver) curvesPM();
    if(ver>=14){ const ni=r.u32(); E.dynInputs=[]; for(let i=0;i<ni;i++) E.dynInputs.push(r.f32()); const ne=r.i32(); E.dynEq=ne; for(let i=0;i<ne;i++){ const sz=r.i32(); r.skip(sz); } }
    if(V.V16A8>ver&&ver>=V.V16A1) curvesPM();
    if(!E.procModels) E.procModels=[];
    if(ver>=13){ E.renderingNodesCount=r.i32(); E.renderingNodesThreshold=r.i32(); }
    E.mag=ver>=2?r.f32():1; E.seed=ver>=11?r.i32():-1;
    if(ver>=9){ E.culling=r.i32(); if(E.culling===1){ r.f32(); r.f32(); r.f32(); r.f32(); } }
    if(ver>=V.V17A3){ r.f32(); r.f32(); r.f32(); }
    E.root=node(r,E,0); E.end=r.o; E.size=u8.byteLength; E.bin=u8; return E; }
  /* pick the newest BIN_ chunk of an .efkefc (or accept a raw SKFE blob) */
  function fromEfkefc(u8){ if(u8[0]===83&&u8[1]===75) return load(u8); const d=new DataView(u8.buffer,u8.byteOffset,u8.byteLength); let o=8, best=null, bv=-1;
    while(o+8<=u8.byteLength){ const tag=String.fromCharCode(u8[o],u8[o+1],u8[o+2],u8[o+3]), sz=d.getUint32(o+4,true);
      if(tag==='BIN_'){ const v=d.getInt32(o+12,true); if(v>bv&&v<=V.V18){ bv=v; best=u8.subarray(o+8,o+8+sz); } } o+=8+sz; }
    if(!best) throw new Error('no BIN_ chunk'); return load(best); }
  return {V,Rd,easing,floatEasing,procModel,load,fromEfkefc};
})();

/* ---------------------------------------------------------------------
   EFKR — Effekseer runtime (instances, groups, parameters), ported from
   Effekseer's C++ runtime (Instance.cpp, InstanceGroup.cpp, Parameter/*,
   ForceFields, Noise). One frame = 1/60 s. Classic row-vector matrices:
   M = [r00 r01 r02  r10 r11 r12  r20 r21 r22  tx ty tz], v' = v·M.
   --------------------------------------------------------------------- */
const EFKR=(()=>{
  /* ---- math ---- */
  const ID=()=>[1,0,0, 0,1,0, 0,0,1, 0,0,0];
  const TR=(x,y,z)=>[1,0,0, 0,1,0, 0,0,1, x,y,z];
  const RX=a=>{ const c=Math.cos(a),s=Math.sin(a); return [1,0,0, 0,c,s, 0,-s,c, 0,0,0]; };
  const RY=a=>{ const c=Math.cos(a),s=Math.sin(a); return [c,0,-s, 0,1,0, s,0,c, 0,0,0]; };
  const RZ=a=>{ const c=Math.cos(a),s=Math.sin(a); return [c,s,0, -s,c,0, 0,0,1, 0,0,0]; };
  function mul(A,B){ const C=new Array(12);
    for(let i=0;i<4;i++){ const a0=A[i*3],a1=A[i*3+1],a2=A[i*3+2], w=i===3?1:0;
      for(let j=0;j<3;j++) C[i*3+j]=a0*B[j]+a1*B[3+j]+a2*B[6+j]+w*B[9+j]; }
    return C; }
  const RZXY=(z,x,y)=>mul(mul(RZ(z),RX(x)),RY(y));
  function RAXIS(a,ang){ const c=Math.cos(ang),s=Math.sin(ang),cc=1-c,[x,y,z]=a;
    return [cc*x*x+c, cc*x*y+z*s, cc*z*x-y*s, cc*x*y-z*s, cc*y*y+c, cc*y*z+x*s, cc*z*x+y*s, cc*y*z-x*s, cc*z*z+c, 0,0,0]; }
  const xf=(v,M)=>[v[0]*M[0]+v[1]*M[3]+v[2]*M[6]+M[9], v[0]*M[1]+v[1]*M[4]+v[2]*M[7]+M[10], v[0]*M[2]+v[1]*M[5]+v[2]*M[8]+M[11]];
  const xd=(v,M)=>[v[0]*M[0]+v[1]*M[3]+v[2]*M[6], v[0]*M[1]+v[1]*M[4]+v[2]*M[7], v[0]*M[2]+v[1]*M[5]+v[2]*M[8]];
  const rot3=M=>[M[0],M[1],M[2],M[3],M[4],M[5],M[6],M[7],M[8],0,0,0];
  function SRT(s,R,t){ return [R[0]*s[0],R[1]*s[0],R[2]*s[0], R[3]*s[1],R[4]*s[1],R[5]*s[1], R[6]*s[2],R[7]*s[2],R[8]*s[2], t[0],t[1],t[2]]; }
  function getSRT(M){ const s=[Math.hypot(M[0],M[1],M[2]),Math.hypot(M[3],M[4],M[5]),Math.hypot(M[6],M[7],M[8])];
    const R=ID(); for(let i=0;i<3;i++){ const k=s[i]||1; R[i*3]=M[i*3]/k; R[i*3+1]=M[i*3+1]/k; R[i*3+2]=M[i*3+2]/k; } return {s,R,t:[M[9],M[10],M[11]]}; }
  const vlen=v=>Math.hypot(v[0],v[1],v[2]);
  const vnorm=v=>{ const l=vlen(v); return l>0?[v[0]/l,v[1]/l,v[2]/l]:[0,0,0]; };
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const clamp=(v,hi,lo)=>v<lo?lo:v>hi?hi:v;
  /* ---- random (Effekseer RandLCG) ---- */
  class Rand{ constructor(seed=0){ this.s=seed|0; }
    int(){ this.s=(Math.imul(this.s,1103515245)+12345)&0x7fffffff; return this.s%0x7fff; }
    f(){ return this.int()/(0x7fff-1); }
    r(min,max){ return this.f()*(max-min)+min; } }
  const rf=(R,v)=>R.r(v.min,v.max);
  const rv3=(R,v)=>[R.r(v.min[0],v.max[0]),R.r(v.min[1],v.max[1]),R.r(v.min[2],v.max[2])];
  const rv2=(R,v)=>[R.r(v.min[0],v.max[0]),R.r(v.min[1],v.max[1])];
  function rv3ch(R,v,ch,n){ const c=[]; for(let i=0;i<n;i++) c.push(R.f()); return [c[ch[0]]*(v.max[0]-v.min[0])+v.min[0], c[ch[1]]*(v.max[1]-v.min[1])+v.min[1], c[ch[2]]*(v.max[2]-v.min[2])+v.min[2]]; }
  /* ---- easing (ParameterEasing) ---- */
  function ease(type,t,p){ let u;
    switch(type){
      case 0: return p[0]*t*t*t+p[1]*t*t+p[2]*t; case 1: return t;
      case 10: return t*t; case 11: u=1-t; return 1-u*u; case 12: if(t<=.5){ t*=2; return t*t*.5; } u=(1-t)*2; return 1-u*u*.5;
      case 20: return t*t*t; case 21: u=1-t; return 1-u*u*u; case 22: if(t<=.5){ t*=2; return t*t*t*.5; } u=(1-t)*2; return 1-u*u*u*.5;
      case 30: return t*t*t*t; case 31: u=1-t; return 1-u*u*u*u; case 32: if(t<=.5){ t*=2; return t*t*t*t*.5; } u=(1-t)*2; return 1-u*u*u*u*.5;
      case 40: return t**5; case 41: u=1-t; return 1-u**5; case 42: if(t<=.5){ t*=2; return t**5*.5; } u=(1-t)*2; return 1-u**5*.5;
      case 50: { const c=1.8; return (c+1)*t*t*t-c*t*t; } case 51: { const c=1.8; u=1-t; return 1-((c+1)*u*u*u-c*u*u); }
      case 52: { const c=1.8; if(t<=.5){ t*=2; return ((c+1)*t*t*t-c*t*t)*.5; } u=(1-t)*2; return 1-((c+1)*u*u*u-c*u*u)*.5; }
      case 61: return bounceOut(t); case 60: return 1-bounceOut(1-t); case 62: return t<=.5?(1-bounceOut(1-t*2))*.5:bounceOut((t-.5)*2)*.5+.5;
    } return t; }
  function bounceOut(t){ if(t<4/11){ t=t/4*11; return t*t; } if(t<8/11){ t=t-4/11-2/11; return 1+(t*t-(2/11)**2)*8; } if(t<10/11){ t=t-8/11-1/11; return 1+(t*t-(1/11)**2)*8; } t=t-10/11-.5/11; return 1+(t*t-(.5/11)**2)*8; }
  function spline3(a0,a1,a2,t){ /* get3Point on scalars, shared c/b/d per component */
    const c=[0,(a0-2*a1+a2)*3,0]; const w1=1/4; c[1]=(c[1]-c[0])/4; /* w[0]=0 -> tmp=4 */
    const d=[(c[1]-c[0])/3,(c[2]-c[1])/3,0], b=[a1-a0-c[0]-d[0], a2-a1-c[1]-d[1],0]; void w1;
    let j=Math.floor(t); if(j<0) j=0; if(j>2) j=2; const dt=t-j; const a=[a0,a1,a2];
    return a[j]+(b[j]+(c[j]+d[j]*dt)*dt)*dt; }
  function easeInit(E,R){ const I={};
    if(E.vec){ I.start=rv3ch(R,E.start,E.chan,E.chanCount); I.end=rv3ch(R,E.end,E.chan,E.chanCount); if(E.mid){ I.middle=rv3ch(R,E.middle,E.chan,E.chanCount); const d1=vlen([I.middle[0]-I.start[0],I.middle[1]-I.start[1],I.middle[2]-I.start[2]]), d2=vlen([I.end[0]-I.middle[0],I.end[1]-I.middle[1],I.end[2]-I.middle[2]]); I.rate=d1+d2>1e-6?d1/(d1+d2):0; } }
    else { I.start=rf(R,E.start); I.end=rf(R,E.end); if(E.mid){ I.middle=rf(R,E.middle); const d1=Math.abs(I.middle-I.start), d2=Math.abs(I.end-I.middle); I.rate=d1+d2>1e-6?d1/(d1+d2):0; } }
    return I; }
  function ease3t(I,t){ if(t>I.rate) t=1+(t-I.rate)/Math.max(1e-6,1-I.rate); else t=t/Math.max(1e-6,I.rate); return clamp(t,2,0); }
  function easeGet(E,I,time){
    const one=(ty,k)=>{ const t=ease(ty,time,E.params); if(E.mid){ const tt=ease3t(I,t);
        if(k<0) return (I.middle===I.start&&tt<1)?I.start:(I.end===I.middle&&tt>=1&&tt<2)?I.middle:spline3(I.start,I.middle,I.end,tt);
        const same0=I.middle[0]===I.start[0]&&I.middle[1]===I.start[1]&&I.middle[2]===I.start[2], same1=I.end[0]===I.middle[0]&&I.end[1]===I.middle[1]&&I.end[2]===I.middle[2];
        const j=Math.min(2,Math.max(0,Math.floor(tt))); if(j===0&&same0) return I.start[k]; if(j===1&&same1) return I.middle[k];
        return spline3(I.start[k],I.middle[k],I.end[k],tt); }
      return k<0?I.start+(I.end-I.start)*t:I.start[k]+(I.end[k]-I.start[k])*t; };
    if(!E.vec) return one(E.indiv?E.types[0]:E.type,-1);
    return [0,1,2].map(k=>one(E.indiv?E.types[k]:E.type,k)); }
  /* ---- FCurve ---- */
  function fcGet(c,living,life,tl){ const k=c.keys; if(!k.length) return c.def; let f=tl===0?living:living/life*100; f-=c.offset; const L=c.len;
    if(L===0) return k[0];
    if(f<0){ if(c.start===0) return k[0]; else if(c.start===1) f=L-((-f)%L); else f=(-f)%L; }
    if(L<f){ if(c.end===0) return k[k.length-1]; else if(c.end===1) f=(f-L)%L; else f=L-((f-L)%L); }
    const ind=Math.floor(f/c.freq); if(Math.abs(f-L)<1e-4) return k[k.length-1];
    if(ind>=k.length-1) return k[k.length-1];
    const subF=ind===k.length-2?(L-ind*c.freq):c.freq; return (k[ind+1]-k[ind])/subF*(f-ind*c.freq)+k[ind]; }
  const fcVals=(F,living,life)=>F.c.map(c=>fcGet(c,living,life,F.tl));
  const fcOffs=(F,R)=>F.c.map(c=>R.r(c.oMin,c.oMax));
  /* ---- colours (u8 RGBA arrays) ---- */
  const cmul=(a,b)=>[a[0]*b[0]/255|0,a[1]*b[1]/255|0,a[2]*b[2]/255|0,a[3]*b[3]/255|0];
  const clerp=(a,b,t)=>[0,1,2,3].map(i=>clamp(a[i]+(b[i]-a[i])*t,255,0)|0);
  function hsv2rgb(c){ let H=c[0]; const S=c[1], Vv=c[2]; if(H>=252) H=252; let Hi=H/42|0; const f=H/42-Hi; Hi%=6; const s=S/255;
    const p=Vv*(1-s)|0, q=Vv*(1-f*s)|0, t=Vv*(1-(1-f)*s)|0; let r=0,g=0,b=0;
    switch(Hi){ case 0: r=Vv; g=t; b=p; break; case 1: r=q; g=Vv; b=p; break; case 2: r=p; g=Vv; b=t; break; case 3: r=p; g=q; b=Vv; break; case 4: r=t; g=p; b=Vv; break; default: r=Vv; g=p; b=q; }
    return [r,g,b,c[3]]; }
  const rcolDirect=(R,c)=>[R.r(c.min[0],c.max[0])|0,R.r(c.min[1],c.max[1])|0,R.r(c.min[2],c.max[2])|0,R.r(c.min[3],c.max[3])|0];
  function gradColor(G,x){ /* Gradient::GetColor */
    let c=[1,1,1,1];
    if(G.colors.length){ const C=G.colors; if(x<C[0].pos) c=[...C[0].color,C[0].intensity]; else if(C[C.length-1].pos<=x){ const e=C[C.length-1]; c=[...e.color,e.intensity]; }
      else for(let i=0;i<C.length-1;i++){ if(C[i].pos<=x&&x<=C[i+1].pos){ const ar=C[i+1].pos-C[i].pos; if(ar===0){ c=[...C[i].color,C[i].intensity]; break; } const a=(x-C[i].pos)/ar; c=[0,1,2].map(k=>C[i+1].color[k]*a+C[i].color[k]*(1-a)); c.push(C[i+1].intensity*a+C[i].intensity*(1-a)); break; } } }
    let al=1; if(G.alphas.length){ const A=G.alphas; if(x<A[0].pos) al=A[0].alpha; else if(A[A.length-1].pos<=x) al=A[A.length-1].alpha; else for(let i=0;i<A.length-1;i++){ if(A[i].pos<=x&&x<=A[i+1].pos){ const ar=A[i+1].pos-A[i].pos; al=ar===0?A[i].alpha:A[i+1].alpha*((x-A[i].pos)/ar)+A[i].alpha*(1-(x-A[i].pos)/ar); break; } } }
    return [c[0]*c[3],c[1]*c[3],c[2]*c[3],al]; }
  function colInit(P,R){ const S={};
    if(P.type===0) S.c=P.fixed.slice(); else if(P.type===1){ S.c=rcolDirect(R,P.random); if(P.random.mode===1) S.c=hsv2rgb(S.c); }
    else if(P.type===2){ S.s=rcolDirect(R,P.easing.start); S.e=rcolDirect(R,P.easing.end); }
    else if(P.type===3) S.off=fcOffs(P.fc,R);
    return S; }
  function colCalc(P,S,living,lived){
    if(P.type===0||P.type===1) return S.c;
    if(P.type===2){ const t=clamp(living/lived,1,0), E=P.easing; const d=E.a*t*t*t+E.b*t*t+E.c*t; let o=clerp(S.s,S.e,d); if(E.start.mode===1) o=hsv2rgb(o); return o; }
    if(P.type===3){ const v=fcVals(P.fc,living,lived); return [0,1,2,3].map(i=>clamp(S.off[i]+v[i],255,0)|0); }
    if(P.type===4){ const v=gradColor(P.gradient,clamp(living/lived,1,0)); return v.map(x=>clamp(x*255,255,0)|0); }
    return [255,255,255,255]; }
  /* ---- curl noise ---- */
  class Perlin{ constructor(seed){ this.s=seed>>>0; const p=new Uint8Array(512); for(let i=0;i<256;i++) p[i]=i;
      for(let i=0;i<256;i++){ const tg=(this.rnd()*255)|0; const t=p[i]; p[i]=p[tg]; p[tg]=t; } for(let i=0;i<256;i++) p[256+i]=p[i]; this.p=p; }
    rnd(){ this.s=((Math.imul(this.s,1103515245)+12345)&0x7fffffff)>>>0; return (this.s%0x7fff)/(0x7fff-1); }
    grad(h,x,y,z){ h&=15; const u=h<8?x:y, v=h<4?y:(h===12||h===14)?x:z; return ((h&1)===0?u:-u)+((h&2)===0?v:-v); }
    noise(x,y,z){ const fx=Math.floor(x),fy=Math.floor(y),fz=Math.floor(z); const X=fx&255,Y=fy&255,Z=fz&255; x-=fx; y-=fy; z-=fz;
      const fd=t=>t*t*t*(t*(t*6-15)+10), u=fd(x),v=fd(y),w=fd(z), p=this.p, L=(t,a,b)=>a+t*(b-a);
      const a0=p[X]+Y, a1=p[a0]+Z, a2=p[a0+1]+Z, b0=p[X+1]+Y, b1=p[b0]+Z, b2=p[b0+1]+Z;
      const g=this.grad.bind(this);
      const v1=[g(p[a1],x,y,z),g(p[a2],x,y-1,z),g(p[a1+1],x,y,z-1),g(p[a2+1],x,y-1,z-1)];
      const v2=[g(p[b1],x-1,y,z),g(p[b2],x-1,y-1,z),g(p[b1+1],x-1,y,z-1),g(p[b2+1],x-1,y-1,z-1)];
      const vv=[0,1,2,3].map(i=>L(u,v1[i],v2[i])); return L(w,L(v,vv[0],vv[1]),L(v,vv[2],vv[3])); }
    oct(n,x,y,z){ let s=0,a=1; for(let i=0;i<n;i++){ s+=this.noise(x,y,z)*a; x*=2; y*=2; z*=2; a*=.5; } return s*.5+.5; } }
  class CurlNoise{ constructor(seed,scale,oct){ this.xn=new Perlin(seed); this.yn=new Perlin(Math.imul(seed,seed%1949+5)); this.zn=new Perlin(Math.imul(seed,seed%3541+10)); this.sc=scale; this.o=oct; }
    get(p){ const x=p[0]*this.sc,y=p[1]*this.sc,z=p[2]*this.sc, e=1/1024, o=this.o;
      const nx=(a,b,c)=>[0,this.yn.oct(o,a,b,c),this.zn.oct(o,a,b,c)], ny=(a,b,c)=>[this.xn.oct(o,a,b,c),0,this.zn.oct(o,a,b,c)], nz=(a,b,c)=>[this.xn.oct(o,a,b,c),this.yn.oct(o,a,b,c),0];
      const sub=(A,B)=>[A[0]-B[0],A[1]-B[1],A[2]-B[2]];
      const px=sub(nx(x+e,y,z),nx(x-e,y,z)), py=sub(ny(x,y+e,z),ny(x,y-e,z)), pz=sub(nz(x,y,z+e),nz(x,y,z-e)); const k=1/(e*2);
      return [(py[2]-pz[1])*k,(pz[0]-px[2])*k,(px[1]-py[0])*k]; } }
  class LightCurlNoise{ constructor(seed,scale,oct){ this.sc=scale; const xn=new Perlin(seed), yn=new Perlin(Math.imul(seed,seed%1949+5)), zn=new Perlin(Math.imul(seed,seed%3541+10)); const R=new Rand(0);
      this.f=new Float32Array(8*8*8*3);
      for(let z=0;z<8;z++) for(let y=0;y<8;y++) for(let x=0;x<8;x++){ const vx=x/8,vy=y/8,vz=z/8; let v=[(xn.oct(oct,vx,vy,vz)-.5)*2,(yn.oct(oct,vx,vy,vz)-.5)*2,(zn.oct(oct,vx,vy,vz)-.5)*2];
        if(vlen(v)<1e-5) v=[R.r(-1,1),R.r(-1,1),R.r(-1,1)]; if(vlen(v)<1e-5) v[2]=.1; v=vnorm(v).map(c=>c*.5);
        const i=((z*8+y)*8+x)*3; for(let k=0;k<3;k++){ const q=Math.max(0,Math.min(255,Math.trunc((v[k]+1)*.5*255))); this.f[i+k]=q*(2/255)-1; } } }
    get(p){ const q=[p[0]*this.sc*8,p[1]*this.sc*8,p[2]*this.sc*8]; const fl=q.map(Math.floor), fr=q.map((c,i)=>c-fl[i]); const i1=fl.map(c=>c&7), i2=fl.map(c=>(c+1)&7);
      const g=(x,y,z,k)=>this.f[((z*8+y)*8+x)*3+k]; const out=[0,0,0];
      for(let k=0;k<3;k++){ const v000=g(i1[0],i1[1],i1[2],k),v100=g(i2[0],i1[1],i1[2],k),v010=g(i1[0],i2[1],i1[2],k),v110=g(i2[0],i2[1],i1[2],k),v001=g(i1[0],i1[1],i2[2],k),v101=g(i2[0],i1[1],i2[2],k),v011=g(i1[0],i2[1],i2[2],k),v111=g(i2[0],i2[1],i2[2],k);
        const zf=fr[2],yf=fr[1],xf=fr[0]; const v00=v001*zf+v000*(1-zf), v10=v101*zf+v100*(1-zf), v01=v011*zf+v010*(1-zf), v11=v111*zf+v110*(1-zf); const v0=v01*yf+v00*(1-yf), v1=v11*yf+v10*(1-yf); out[k]=v1*xf+v0*(1-xf); }
      return out; } }
  /* prepare force-field runtime objects on a node */
  function prepFF(N){ for(const E of N.ff.list){ if(!E.has) continue;
      if(E.rot){ E.R=RZXY(E.rot[2],E.rot[0],E.rot[1]); E.Rinv=[E.R[0],E.R[3],E.R[6],E.R[1],E.R[4],E.R[7],E.R[2],E.R[5],E.R[8],0,0,0]; }
      if(E.turb&&!E.noise) E.noise=E.turb.type===0?new LightCurlNoise(E.turb.seed,E.turb.scale,E.turb.octave):new CurlNoise(E.turb.seed,E.turb.scale,E.turb.octave); } }
  function ffFalloff(E,pos){ if(!E.fallCommon) return 1; const F=E.fallCommon; const lp=[pos[0]-E.pos[0],pos[1]-E.pos[1],pos[2]-E.pos[2]], d=vlen(lp);
    if(d>F.maxD||d<F.minD) return 0;
    if(E.fallSphere){ const dg=Math.pow(d-F.minD+1,F.power); return dg===0?1:1/dg; }
    const tr=Math.hypot(lp[0],lp[2]);
    if(E.fallTube){ const T=E.fallTube; if(tr>T.maxR||tr<T.minR) return 0; const dg=Math.pow(d+1,F.power)*Math.pow(tr-T.minR+1,T.radiusPower); return dg===0?1:1/dg; }
    if(E.fallCone){ const C=E.fallCone; const ang=Math.abs(Math.PI/2-Math.atan2(lp[1],tr)); if(ang>C.maxA||ang<C.minA) return 0; const dg=Math.pow(d+1,F.power)*Math.pow((ang-C.minA)/(C.maxA-C.minA+1e-6)+1,C.anglePower); return 1/dg; }
    return 1; }
  function ffUpdate(N,st,loc,vel,dt){ if(dt===0) return [0,0,0]; const sum=[0,0,0];
    N.ff.list.forEach((E,i)=>{ if(!E.has||E.isGlobal) return; let pos=loc.slice(), psv=vel.slice(), pv=st[i].slice();
      if(E.Rinv){ psv=xd(psv,E.Rinv); pv=xd(pv,E.Rinv); pos=xd(pos,E.Rinv); }
      let acc=[0,0,0]; const lp=[pos[0]-E.pos[0],pos[1]-E.pos[1],pos[2]-E.pos[2]];
      if(E.force){ const d=vlen(lp)+1e-7, k=E.gravitation?E.force.power/d*dt:E.force.power*dt; acc=[lp[0]/d*k,lp[1]/d*k,lp[2]/d*k]; }
      else if(E.wind){ acc=[0,E.wind.power*dt,0]; }
      else if(E.vortex){ const q=[lp[0],0,lp[2]], d=vlen(q); if(d>=1e-7&&Math.abs(E.vortex.power)>=1e-7){ const n=[q[0]/d,0,q[2]/d], front=cross([0,1,0],n), dir=E.vortex.power<0?-1:1; let p=E.vortex.power; if(E.vortex.type===0) p*=d;
          const xl=p/d*(p/2); let fl=Math.sqrt(p*p-xl*xl); if(!isFinite(fl)) fl=0; acc=[0,1,2].map(k=>(front[k]*fl-n[k]*xl)*dir*dt-pv[k]); } }
      else if(E.turb){ const v=E.noise.get(lp), s=E.turb.strength*(E.turb.type===0?4:1); acc=[v[0]*s-pv[0],v[1]*s-pv[1],v[2]*s-pv[2]]; }
      else if(E.drag){ acc=[-psv[0]*E.drag.power*dt,-psv[1]*E.drag.power*dt,-psv[2]*E.drag.power*dt]; }
      const pw=ffFalloff(E,pos); acc=acc.map(c=>c*pw); if(E.R) acc=xd(acc,E.R);
      for(let k=0;k<3;k++){ st[i][k]+=acc[k]; sum[k]+=acc[k]; } });
    return sum; }
  function ffGlobal(N,st,gpos,dt){ const sum=[0,0,0]; N.ff.list.forEach((E,i)=>{ if(!E.has||!E.isGlobal) return; let acc=[0,0,0];
      if(E.gravity) acc=E.gravity.map(c=>c*dt);
      else if(E.attract){ const tp=[0,0,0], dif=[tp[0]-gpos[0],tp[1]-gpos[1],tp[2]-gpos[2]], dd=vlen(dif); if(dd>0){ let f=E.attract.force; const A=E.attract; if(A.minRange>0||A.maxRange>0){ if(dd>=A.maxRange) f=0; else if(dd>A.minRange) f*=1-(dd-A.minRange)/(A.maxRange-A.minRange); } acc=dif.map(c=>c/dd*f*dt*A.control*.1); } }
      const pw=ffFalloff(E,gpos); acc=acc.map(c=>c*pw); if(E.R) acc=xd(acc,E.R); for(let k=0;k<3;k++){ st[i][k]+=acc[k]; sum[k]+=acc[k]; } }); return sum; }
  /* ---- UV ---- */
  function uvInit(U,R){ const S={off:0};
    if(U.type===2){ S.off=Math.trunc(rf(R,U.startFrame)); if(!(U.frameLength>2147483647/1000)) S.off*=U.frameLength; }
    else if(U.type===3){ const xy=rv2(R,U.pos), zw=rv2(R,U.size); S.area=[xy[0],xy[1],zw[0],zw[1]]; S.speed=rv2(R,U.speed); }
    else if(U.type===4){ S.area=[R.r(U.fcPos.c[0].oMin,U.fcPos.c[0].oMax),R.r(U.fcPos.c[1].oMin,U.fcPos.c[1].oMax),R.r(U.fcSize.c[0].oMin,U.fcSize.c[0].oMax),R.r(U.fcSize.c[1].oMin,U.fcSize.c[1].oMax)]; }
    return S; }
  function animFrame(U,S,living){ const inf=U.frameLength>2147483647/1000; const time=inf?S.off:living+S.off, fl=inf?1:U.frameLength; let n=Math.trunc(time/fl); const cnt=U.fx*U.fy;
    if(U.loop===0){ if(n>=cnt) n=cnt-1; } else if(U.loop===1) n%=cnt; else { const rev=Math.trunc(n/cnt)%2===1; n%=cnt; if(rev) n=cnt-1-n; } return {n,time,fl,cnt}; }
  function uvGet(U,S,living,lived){ let uv;
    if(!U||U.type===0) return [0,0,1,1];
    if(U.type===1) uv=U.rect.slice();
    else if(U.type===2){ const {n}=animFrame(U,S,living); const x=n%U.fx, y=Math.trunc(n/U.fx); uv=[U.rect[0]+U.rect[2]*x,U.rect[1]+U.rect[3]*y,U.rect[2],U.rect[3]]; }
    else if(U.type===3){ const t=Math.trunc(living); uv=[S.area[0]+S.speed[0]*t,S.area[1]+S.speed[1]*t,S.area[2],S.area[3]]; }
    else { const p=fcVals(U.fcPos,living,lived), s=fcVals(U.fcSize,living,lived); uv=[S.area[0]+p[0],S.area[1]+p[1],S.area[2]+s[0],S.area[3]+s[1]]; }
    const L=4; if(uv[0]<-L&&uv[0]+uv[2]<-L) uv[0]+=(-Math.trunc(uv[0])-L); if(uv[0]>L&&uv[0]+uv[2]>L) uv[0]-=(Math.trunc(uv[0])-L);
    if(uv[1]<-L&&uv[1]+uv[3]<-L) uv[1]+=(-Math.trunc(uv[1])-L); if(uv[1]>L&&uv[1]+uv[3]>L) uv[1]-=(Math.trunc(uv[1])-L);
    return uv; }
  function flipRate(U,S,living){ /* GetFlipbookIndexAndNextRate for UV0 animation */
    if(!U||U.type!==2) return 0; const inf=U.frameLength>2147483647/1000; const time=inf?S.off:living+S.off, fl=inf?1:U.frameLength;
    let n=Math.trunc(time/fl); const cnt=U.fx*U.fy; const rate=(time-n*fl)/fl;
    if(U.loop===0){ if(n>=cnt-1){ n=cnt-1; return n+0; } } else if(U.loop===1) n%=cnt; else { const rev=Math.trunc(n/cnt)%2===1; n%=cnt; if(rev) n=cnt-1-n; }
    return n+rate; }
  /* ---- custom data ---- */
  function cdInit(C,R){ const S={}; if(C.type===22){ S.s=rv2(R,C.easing.start); S.e=rv2(R,C.easing.end); } else if(C.type===21) S.v=rv2(R,C.random); else if(C.type===23) S.off=fcOffs(C.fc,R); else if(C.type===53) S.off=fcOffs(C.fcColor,R); return S; }
  function cdGet(C,S,living,lived){
    switch(C.type){ case 20: return [C.fixed[0],C.fixed[1],0,0]; case 21: return [S.v[0],S.v[1],0,0];
      case 22: { const t=clamp(living/lived,1,0), E=C.easing, d=E.a*t*t*t+E.b*t*t+E.c*t; return [S.s[0]+(S.e[0]-S.s[0])*d, S.s[1]+(S.e[1]-S.s[1])*d,0,0]; }
      case 23: { const v=fcVals(C.fc,living,lived); return [v[0]+S.off[0],v[1]+S.off[1],0,0]; }
      case 40: return C.fixed4.slice(); case 53: { const v=fcVals(C.fcColor,living,lived); return v.map((x,i)=>(x+S.off[i])/255); } }
    return [0,0,0,0]; }
  /* ---- per-renderer colour state (EffectNodeSprite/Ribbon/Ring/Model/Track ::Initialize/UpdateRenderedInstance) ---- */
  const bound=I=>I.node.rc&&(I.node.rc.colorBind===1||I.node.rc.colorBind===2);
  function initRendered(I){ const N=I.node, p=N.rp, R=I.R; if(!p) return;
    if(N.type===2||N.type===3||N.type===5){ I.cs=colInit(p.allColor,R); I.orig=colCalc(p.allColor,I.cs,I.living,I.lived); I.col=bound(I)?cmul(I.orig,I.colorParent):I.orig; I.colorInherit=I.col; }
    else if(N.type===4){ const rs=I.ring={}; const single=(S)=>{ const v={}; if(S.type===0) v.cur=S.fixed; else if(S.type===1) v.cur=rf(R,S.random); else if(S.type===2){ v.e=easeInit(S.easing,R); v.cur=v.e.start; } return v; };
      const loc=(L)=>{ const v={}; if(L.type===0) v.cur=L.fixed.slice(); else if(L.type===1){ v.s=rv2(R,L.loc); v.v=rv2(R,L.vel); v.a=rv2(R,L.acc); v.cur=v.s.slice(); } else if(L.type===2){ v.s=rv2(R,L.easing.start); v.e=rv2(R,L.easing.end); v.cur=v.s.slice(); } return v; };
      rs.sa=single(p.shape.start); rs.ea=single(p.shape.end); rs.ol=loc(p.outer); rs.il=loc(p.inner); rs.cr=single(p.centerRatio);
      rs.oc=colInit(p.outerColor,R); rs.cc=colInit(p.centerColor,R); rs.ic=colInit(p.innerColor,R); updRing(I,true); }
    else if(N.type===6){ const g=I.group; if(!g.track){ const T=g.track={}; ['colorLeft','colorLeftMiddle','colorCenter','colorCenterMiddle','colorRight','colorRightMiddle'].forEach(k=>T[k]=colInit(p[k],R)); }
      let c=colCalc(p.colorCenterMiddle,g.track.colorCenterMiddle,Math.trunc(I.living),Math.trunc(I.lived)); if(bound(I)) c=cmul(c,I.colorParent); I.colorInherit=c; }
  }
  function updRing(I,init){ const N=I.node, p=N.rp, rs=I.ring, t=I.normLife();
    const us=(S,v)=>{ if(S.type===2) v.cur=easeGet(S.easing,v.e,t); };
    const ul=(L,v)=>{ if(L.type===1) v.cur=[0,1].map(k=>v.s[k]+v.v[k]*I.living+v.a[k]*I.living*I.living*.5); else if(L.type===2){ const E=L.easing, d=E.a*t*t*t+E.b*t*t+E.c*t; v.cur=[0,1].map(k=>v.s[k]+(v.e[k]-v.s[k])*d); } };
    if(!init){ us(p.shape.start,rs.sa); us(p.shape.end,rs.ea); ul(p.outer,rs.ol); ul(p.inner,rs.il); us(p.centerRatio,rs.cr); }
    const fa=init?1:I.fadeAlpha(); const f=(P,S)=>{ const c=colCalc(P,S,I.living,I.lived).slice(); if(fa!==1) c[3]=c[3]*fa|0; return c; };
    rs.oo=f(p.outerColor,rs.oc); rs.co=f(p.centerColor,rs.cc); rs.io=f(p.innerColor,rs.ic);
    const b=bound(I); rs.ocur=b?cmul(rs.oo,I.colorParent):rs.oo; rs.ccur=b?cmul(rs.co,I.colorParent):rs.co; rs.icur=b?cmul(rs.io,I.colorParent):rs.io; I.colorInherit=rs.ccur; }
  function updateRendered(I){ const N=I.node, p=N.rp; if(!p) return;
    if(N.type===2||N.type===3||N.type===5){ const o=colCalc(p.allColor,I.cs,I.living,I.lived).slice(); const fa=I.fadeAlpha(); if(fa!==1) o[3]=o[3]*fa|0; I.orig=o; I.col=bound(I)?cmul(o,I.colorParent):o; I.colorInherit=I.col; }
    else if(N.type===4) updRing(I,false);
    else if(N.type===6){ const g=I.group; let c=colCalc(p.colorCenterMiddle,g.track.colorCenterMiddle,Math.trunc(I.living),Math.trunc(I.lived)); if(bound(I)) c=cmul(c,I.colorParent); I.colorInherit=c; } }
  /* track colour for rendering (EffectNodeTrack::SetValues) */
  function trackColor(I,key){ const N=I.node, p=N.rp, g=I.group; let c=colCalc(p[key],g.track[key],Math.trunc(I.living),Math.trunc(I.lived)).slice(); if(bound(I)) c=cmul(c,I.colorParent); const fa=I.fadeAlpha(); if(fa!==1) c[3]=c[3]*fa|0; return c; }
  const ACTIVE=0, REMOVING=1, REMOVED=2;
  const INF=3.4028234663852886e38;
  /* ===================================================================== */
  class Group{ constructor(P,node,parentInst){ this.P=P; this.node=node; this.parent=parentInst; this.list=[]; this.gen=0; this.time=0; this.pm=ID(); this.pt=[0,0,0]; this.pr=ID(); this.ps=[1,1,1]; this.state=0; }
    init(R){ const C=this.node.common; this.gen=0; this.offset=rf(R,C.offset); this.next=this.offset; this.max=C.maxGen; this.state=1; /* Generating */ }
    active(){ return this.list.length>0||(this.state!==2&&this.gen<this.max); }
    setParent(M){ const C=this.node.common, t=C.tBind, r=C.rBind, s=C.sBind;
      if(t===2&&r===2&&s===2) this.pm=M.slice();
      else if(t===3&&r===3&&s===3) this.pm=ID();
      else if((t===1||t===5)&&r===1&&s===1){}
      else { const D=getSRT(M); if(t===2) this.pt=D.t; else if(t===3||t===0||t===4) this.pt=[0,0,0]; if(r===2) this.pr=D.R; else if(r===3||r===0) this.pr=ID(); if(s===2) this.ps=D.s; else if(s===3||s===0) this.ps=[1,1,1]; } }
    generate(localTime,R,parent){ if(this.state===2) return; const C=this.node.common;
      while(this.state===1&&this.max>this.gen&&localTime>=this.next){ this.P.spawn(this,parent,this.gen); this.gen++; this.next+=Math.max(0,rf(R,C.interval)); } } }
  class Inst{ constructor(P,node,group){ this.P=P; this.node=node; this.group=group; this.groups=node.children.map(c=>new Group(P,c,this)); this.colorInherit=[255,255,255,255]; this.colorParent=[255,255,255,255]; this.state=ACTIVE; }
    init(parent,num){ this.parent=parent; this.pm=ID(); this.living=0; this.lived=INF; this.removing=0; this.num=num; this.first=true; this.tsa=false;
      this.R=new Rand(this.P.rootRand.int()); this.prevPos=[0,0,0]; this.prevVel=[0,0,0]; this.gdir=[0,1,0]; this.gm=ID(); this.rm=ID(); this.calc=false; this.pcalc=false; }
    firstUpdate(){ this.first=false; const N=this.node, R=this.R; for(const g of this.groups) g.init(R);
      if(!this.parent){ this.genLoc=ID(); this.pm=ID(); return; }
      this.lived=rf(R,N.common.life);
      this.parent.updateTransform(0); this.updateParentMatrix(0);
      this.ffs=N.ff.list.map(()=>[0,0,0]); this.genLoc=ID(); const C=N.common;
      if(C.tBind===1||C.tBind===5||C.rBind===1||C.sBind===1||(C.tBind===2&&C.rBind===2&&C.sBind===2)) this.pm=this.parent.gm.slice();
      if(N.rc&&(N.rc.colorBind===2||N.rc.colorBind===1)) this.colorParent=this.parent.colorInherit.slice();
      this.steer=[0,0,0]; if(N.steer){ this.follow={max:rf(R,N.steer.maxFollow),sp:rf(R,N.steer.steering)/100}; }
      /* translation */
      const T=N.tr, ts=this.ts={}; let pos=[0,0,0];
      if(T.type===0){ ts.fixed=T.pos.slice(); pos=ts.fixed.slice(); }
      else if(T.type===1){ ts.loc=rv3(R,T.loc); ts.vel=rv3(R,T.vel); ts.acc=rv3(R,T.acc); pos=ts.loc.slice(); this.steer=ts.vel.slice(); }
      else if(T.type===2){ ts.e=easeInit(T.easing,R); pos=ts.e.start.slice(); }
      else if(T.type===3){ ts.off=fcOffs(T.fc,R); const v=fcVals(T.fc,this.living,this.lived); pos=[ts.off[0]+v[0],ts.off[1]+v[1],ts.off[2]+v[2]]; }
      ts.prevLoc=pos.slice(); ts.prevVel=[0,0,0]; this.prevPos=pos.slice();
      /* rotation */
      const Ro=N.rot, rs=this.rs={};
      if(Ro.type===1){ rs.r=rv3(R,Ro.rot); rs.v=rv3(R,Ro.vel); rs.a=rv3(R,Ro.acc); }
      else if(Ro.type===2) rs.e=easeInit(Ro.easing,R);
      else if(Ro.type===3){ rs.r=rf(R,Ro.rotA); rs.v=rf(R,Ro.velA); rs.a=rf(R,Ro.accA); rs.axis=rv3(R,Ro.axis); if(vlen(rs.axis)<.001) rs.axis=[0,1,0]; rs.axis=vnorm(rs.axis); }
      else if(Ro.type===4){ rs.e=easeInit(Ro.easing,R); rs.axis=rv3(R,Ro.axis); if(vlen(rs.axis)<.001) rs.axis=[0,1,0]; rs.axis=vnorm(rs.axis); }
      else if(Ro.type===5) rs.off=fcOffs(Ro.fc,R);
      /* scaling */
      const Sc=N.sc, ss=this.ss={};
      if(Sc.type===1){ ss.p=rv3(R,Sc.pos); ss.v=rv3(R,Sc.vel); ss.a=rv3(R,Sc.acc); }
      else if(Sc.type===2) ss.e=easeInit(Sc.easing,R);
      else if(Sc.type===3){ ss.p=rf(R,Sc.pos1); ss.v=rf(R,Sc.vel1); ss.a=rf(R,Sc.acc1); }
      else if(Sc.type===4) ss.e=easeInit(Sc.easing,R);
      else if(Sc.type===5) ss.off=fcOffs(Sc.fc,R);
      else if(Sc.type===6) ss.off=fcOffs(Sc.fc,R)[0];
      /* generation location */
      this.genLoc=this.genPos(R);
      /* uv, alpha cutoff, custom data */
      if(N.rc){ this.uvs=N.rc.uvs.map(U=>uvInit(U,R)); this.flipH=false; if(N.rc.flipProb>0) this.flipH=R.r(0,100)<N.rc.flipProb;
        this.cd1=cdInit(N.rc.cd1,R); this.cd2=cdInit(N.rc.cd2,R); }
      this.alphaThreshold=0; const A=N.alphaCutoff; if(A){ if(A.type===0) this.alphaThreshold=A.threshold; else if(A.type===1){ const F=A.fpi; this.fpi={b:rf(R,F.begin),t1:Math.trunc(rf(R,F.trans)),n2:rf(R,F.no2),n3:rf(R,F.no3),t2:Math.trunc(rf(R,F.trans2)),e:rf(R,F.end)}; } else if(A.type===2) this.acE=easeInit(A.easing,R); else if(A.type===3) this.acOff=fcOffs(A.fc,R)[0]; }
      if(N.gen.effectsRot){ this.prevPos=xf(this.prevPos,this.genLoc); this.gdir=xd(xd(this.gdir,rot3(this.genLoc)),this.pm); }
      else { this.prevPos=[this.prevPos[0]+this.genLoc[9],this.prevPos[1]+this.genLoc[10],this.prevPos[2]+this.genLoc[11]]; }
      this.prevGPos=xf(this.prevPos,this.pm); this.prevVel=[0,0,0];
      initRendered(this); }
    genPos(R){ const G=this.node.gen; let M=ID();
      if(G.type===0){ const p=rv3(R,G.point); M=TR(p[0],p[1],p[2]); }
      else if(G.type===1){ const mx=RX(rf(R,G.sphere.rotX)), my=RY(rf(R,G.sphere.rotY)), r=rf(R,G.sphere.radius); M=mul(mul(TR(0,r,0),mx),my); }
      else if(G.type===3){ const C=G.circle; const rad=rf(R,C.radius), st=rf(R,C.angleStart), en=rf(R,C.angleEnd), div=Math.max(C.division,1); let tg=0;
        if(C.type===1) tg=this.num%div; else if(C.type===2) tg=div-1-(this.num%div); else { tg=Math.trunc(div*R.f()); if(tg===div) tg--; }
        let ang=(en-st)*(tg/div)+st; ang+=rf(R,C.noise);
        if(C.axis===0) M=mul(TR(0,0,rad),RX(ang)); else if(C.axis===1) M=mul(TR(rad,0,0),RY(ang)); else M=mul(TR(0,rad,0),RZ(ang)); }
      else if(G.type===4){ const L=G.line; const s=rv3(R,L.start), e=rv3(R,L.end), nz=rf(R,L.noise), div=Math.max(1,L.division); let dir=[e[0]-s[0],e[1]-s[1],e[2]-s[2]];
        if(vlen(dir)===0) return ID(); const len=vlen(dir); dir=dir.map(c=>c/len); let tg=0; if(L.type===1) tg=this.num%div; else { tg=Math.trunc(div*R.f()); if(tg===div) tg--; }
        let d=div>1?len/(div-1)*tg:0; d+=nz; const p=[s[0]+dir[0]*d,s[1]+dir[1]*d,s[2]+dir[2]*d]; let xd_=dir,yd,zd;
        if(Math.abs(dir[1])>.999){ zd=vnorm(cross(xd_,[-1,0,0])); yd=vnorm(cross(zd,xd_)); } else { yd=vnorm(cross([0,0,1],xd_)); zd=vnorm(cross(xd_,yd)); }
        M=G.effectsRot?[xd_[0],xd_[1],xd_[2],yd[0],yd[1],yd[2],zd[0],zd[1],zd[2],p[0],p[1],p[2]]:TR(p[0],p[1],p[2]); }
      else if(G.type===2){ const mdl=this.P.genModel(G.model); if(mdl){ const e=mdl.emit(G.model,this.num,R); M=TR(e.p[0],e.p[1],e.p[2]); if(G.effectsRot){ M=[e.b[0],e.b[1],e.b[2],e.t[0],e.t[1],e.t[2],e.n[0],e.n[1],e.n[2],e.p[0],e.p[1],e.p[2]]; } } }
      return M; }
    updateParentMatrix(dt){ if(this.pcalc) return; this.parent.updateTransform(dt); this.parentPos=[this.parent.gm[9],this.parent.gm[10],this.parent.gm[11]];
      const C=this.node.common, t=C.tBind, r=C.rBind, s=C.sBind, g=this.group;
      if((t===1||t===5)&&r===1&&s===1){}
      else if(t===2&&r===2&&s===2) this.pm=g.pm.slice();
      else { const D=getSRT(this.pm); const tt=(t===1||t===5)?D.t:g.pt, rr=r===1?D.R:g.pr, sc=s===1?D.s:g.ps; this.pm=SRT(sc,rr,tt); }
      this.pcalc=true; }
    localAcc(pos,dt,living,ts){ const N=this.node;
      if(N.common.tBind===4||N.common.tBind===5){ const wp=xf(pos,this.pm); let to=[this.parentPos[0]-wp[0],this.parentPos[1]-wp[1],this.parentPos[2]-wp[2]]; const F=this.follow;
        if(vlen(to)>F.max) to=vnorm(to).map(c=>c*F.max); const prev=this.steer.slice(); for(let k=0;k<3;k++) this.steer[k]+=(to[k]-this.steer[k])*F.sp*dt;
        if(vlen(this.steer)>F.max) this.steer=vnorm(this.steer).map(c=>c*F.max); return [0,1,2].map(k=>(this.steer[k]-prev[k])*this.P.E.mag); }
      if(dt===0) return [0,0,0]; const T=N.tr; let lp;
      if(T.type===0) lp=ts.fixed; else if(T.type===1) lp=[0,1,2].map(k=>ts.loc[k]+ts.vel[k]*living+ts.acc[k]*living*living*.5);
      else if(T.type===2) lp=easeGet(T.easing,ts.e,clamp(living/this.lived,1,0)); else if(T.type===3){ const v=fcVals(T.fc,living,this.lived); lp=[v[0]+ts.off[0],v[1]+ts.off[1],v[2]+ts.off[2]]; }
      else lp=[0,0,0];
      const vel=[0,1,2].map(k=>(lp[k]-ts.prevLoc[k])/dt), acc=[0,1,2].map(k=>vel[k]-ts.prevVel[k]); ts.prevLoc=lp; ts.prevVel=vel;
      return N.gen.effectsRot?xd(acc,rot3(this.genLoc)):acc; }
    rotation(){ const N=this.node, Ro=N.rot, rs=this.rs, t=this.living, L=this.lived; let a=null;
      if(Ro.type===0) a=Ro.rot; else if(Ro.type===1) a=[0,1,2].map(k=>rs.r[k]+rs.v[k]*t+rs.a[k]*t*t*.5);
      else if(Ro.type===2) a=easeGet(Ro.easing,rs.e,clamp(t/L,1,0)); else if(Ro.type===5){ const v=fcVals(Ro.fc,t,L); a=[v[0]+rs.off[0],v[1]+rs.off[1],v[2]+rs.off[2]]; }
      else if(Ro.type===3) return RAXIS(rs.axis,rs.r+rs.v*t+rs.a*t*t*.5);
      else if(Ro.type===4) return RAXIS(rs.axis,easeGet(Ro.easing,rs.e,clamp(t/L,1,0)));
      else if(Ro.type===6){ /* rotate to viewpoint */ const D=getSRT(this.parent?this.parent.gm:ID()); const cam=this.P.camPos||[0,0,10]; const z=vnorm([cam[0]-D.t[0],cam[1]-D.t[1],cam[2]-D.t[2]]); const x=vnorm(cross([0,1,0],z)), y=cross(z,x);
        const look=[x[0],x[1],x[2],y[0],y[1],y[2],z[0],z[1],z[2],0,0,0]; const inv=[D.R[0],D.R[3],D.R[6],D.R[1],D.R[4],D.R[7],D.R[2],D.R[5],D.R[8],0,0,0]; return mul(look,inv); }
      if(!a) return ID(); return RZXY(a[2],a[0],a[1]); }
    scaling(){ const N=this.node, Sc=N.sc, ss=this.ss, t=this.living, L=this.lived;
      switch(Sc.type){ case 0: return Sc.s; case 1: return [0,1,2].map(k=>ss.p[k]+ss.v[k]*t+ss.a[k]*t*t*.5); case 2: return easeGet(Sc.easing,ss.e,clamp(t/L,1,0));
        case 3: { const s=ss.p+ss.v*t+ss.a*t*t*.5; return [s,s,s]; } case 4: { const s=easeGet(Sc.easing,ss.e,clamp(t/L,1,0)); return [s,s,s]; }
        case 5: { const v=fcVals(Sc.fc,t,L); return [v[0]+ss.off[0],v[1]+ss.off[1],v[2]+ss.off[2]]; } case 6: { const s=fcVals(Sc.fc,t,L)[0]+ss.off; return [s,s,s]; } }
      return [1,1,1]; }
    updateTransform(dt){ if(this.calc) return; const N=this.node;
      if(N.type!==-1){ if(this.parent) this.updateParentMatrix(dt);
        const ad=dt>1?((1+1/dt)/2)*dt:dt; let lp=this.prevPos.slice(); const lv=this.prevVel.slice();
        let acc=this.localAcc(lp,dt,this.living,this.ts);
        let accRot=[0,0,0]; const velRot=N.rot.type===7;
        if(velRot){ const sv=this.steer.slice(), tsc=JSON.parse(JSON.stringify(this.ts)); accRot=this.localAcc(lp,.01,this.living+.01,tsc); this.steer=sv; }
        let mR=velRot?ID():this.rotation(); const sc=this.scaling();
        if(N.ff.has){ const np=[0,1,2].map(k=>lp[k]+lv[k]*dt+acc[k]*ad); const f=ffUpdate(N,this.ffs,np,lv,dt); acc=[0,1,2].map(k=>acc[k]+f[k]); }
        lp=[0,1,2].map(k=>lp[k]+lv[k]*dt+acc[k]*ad); const nv=[0,1,2].map(k=>lv[k]+acc[k]); this.prevPos=lp; this.prevVel=nv;
        updateRendered(this);
        if(N.gen.effectsRot) mR=mul(mR,rot3(this.genLoc));
        let cm=SRT(sc,mR,lp); if(N.tr.type!==5) cm=mul(cm,this.pm);
        let accG=[0,0,0], recalc=false;
        if(N.ff.global){ recalc=true; accG=ffGlobal(N,this.ffs,this.prevGPos,dt); }
        if(velRot){ const D=getSRT(cm); const v=xd([nv[0]+accRot[0],nv[1]+accRot[1],nv[2]+accRot[2]],D.R); const mv=this.vmod||[0,0,0]; const gv=[v[0]+mv[0]+accG[0],v[1]+mv[1]+accG[1],v[2]+mv[2]+accG[2]];
          let la=[0,0,0]; if(vlen(gv)**2>1e-5){ const d=vnorm(gv), dy=clamp(d[1],1,-1); la=[-Math.asin(dy), Math.abs(dy)<.999?Math.atan2(d[0],d[2]):0, 0]; }
          let mr=RZXY(la[2],la[0],la[1]); const ax=N.rot.velAxis; if(ax===1) mr=mul(RY(Math.PI),mr); else if(ax===2) mr=mul(RY(Math.PI/2),mr); else if(ax===3) mr=mul(RY(-Math.PI/2),mr); else if(ax===4) mr=mul(RX(Math.PI/2),mr); else if(ax===5) mr=mul(RX(-Math.PI/2),mr);
          cm=SRT(D.s,mr,D.t); }
        if(recalc){ this.lmod=this.lmod||[0,0,0]; this.vmod=this.vmod||[0,0,0]; for(let k=0;k<3;k++){ this.lmod[k]+=this.vmod[k]*dt+accG[k]*ad; this.vmod[k]+=accG[k]; } cm=mul(cm,TR(this.lmod[0],this.lmod[1],this.lmod[2])); }
        this.gm=cm; const gp=[cm[9],cm[10],cm[11]], dp=[gp[0]-this.prevGPos[0],gp[1]-this.prevGPos[1],gp[2]-this.prevGPos[2]]; if(dp[0]||dp[1]||dp[2]) this.gdir=vnorm(dp); this.prevGPos=gp; this.rm=cm; }
      this.calc=true; }
    update(dt){ if(this.first) this.firstUpdate(); const N=this.node;
      const parentRemoving=this.parent&&this.parent.state!==ACTIVE;
      this.calc=false; this.pcalc=false;
      if(this.tsa) this.living+=dt;
      this.updateTransform(dt);
      if(this.parent&&N.rc&&N.rc.colorBind===2) this.colorParent=this.parent.colorInherit.slice();
      if(parentRemoving){ this.updateParentMatrix(dt); this.parent=null; }
      for(const g of this.groups) g.setParent(this.gm);
      if(N.alphaCutoff&&this.P.E.version>=1600) this.alphaThreshold=this.calcAlpha();
      if(this.state===ACTIVE){ let rem=false;
        if(N.type!==-1){ const f=N.common.removal;
          if(f&1&&this.living>this.lived) rem=true;
          if(!rem&&f&2&&(!this.parent||this.parent.state!==ACTIVE)){ this.parent=null; rem=true; }
          if(!rem&&f&4) rem=!this.groups.some(g=>g.active()); }
        if(rem){ if(this.groups.length&&this.parent&&N.rc&&N.rc.colorBind===2) this.colorParent=this.parent.colorInherit.slice();
          if(N.rc&&N.rc.fadeOutType===2) this.state=REMOVING; else { this.kill(); return; } } }
      else if(this.state===REMOVING){ this.removing+=dt; if(this.removing>N.rc.fadeOut.frame){ this.kill(); return; } }
      this.tsa=true; }
    calcAlpha(){ const A=this.node.alphaCutoff, t=this.living, L=this.lived;
      if(A.type===0) return A.threshold;
      if(A.type===1){ const F=this.fpi; if(t<F.t1) return F.b+(F.n2-F.b)*(t/F.t1); if(t<L-F.t2) return F.n2+(F.n3-F.n2)*((t-F.t1)/Math.max(1,L-F.t1-F.t2)); return F.n3+(F.e-F.n3)*((t-(L-F.t2))/Math.max(1,F.t2)); }
      if(A.type===2) return easeGet(A.easing,this.acE,clamp(t/L,1,0)); if(A.type===3) return fcVals(A.fc,t,L)[0]+this.acOff; return 0; }
    kill(){ this.state=REMOVED; }
    normLife(){ return clamp(this.living/this.lived,1,0); }
    fadeAlpha(){ const rc=this.node.rc; if(!rc) return 1; let a=1; const eps=1e-4;
      if(rc.fadeIn&&this.living<rc.fadeIn.frame){ const fi=Math.max(eps,rc.fadeIn.frame), t=this.living/fi; a*=(rc.fadeIn.a*t*t*t+rc.fadeIn.b*t*t+rc.fadeIn.c*t); }
      if(rc.fadeOutType===1){ if(this.living+rc.fadeOut.frame>this.lived){ const fo=Math.max(eps,rc.fadeOut.frame), t=(this.living+fo-this.lived)/fo; a*=1+(0-1)*(rc.fadeOut.a*t*t*t+rc.fadeOut.b*t*t+rc.fadeOut.c*t); } }
      else if(rc.fadeOutType===2){ if(this.state!==ACTIVE){ const fo=Math.max(eps,rc.fadeOut.frame), t=this.removing/fo; a*=1+(0-1)*(rc.fadeOut.a*t*t*t+rc.fadeOut.b*t*t+rc.fadeOut.c*t); } }
      return clamp(a,1,0); }
    uv(i){ const rc=this.node.rc; let uv=uvGet(rc.uvs[i],this.uvs[i],this.living,this.lived); if(this.flipH){ uv=[uv[0]+uv[2],uv[1],-uv[2],uv[3]]; } return uv; }
    customData(k){ const rc=this.node.rc; return k===0?cdGet(rc.cd1,this.cd1,this.living,this.lived):cdGet(rc.cd2,this.cd2,this.living,this.lived); }
  }
  /* ===================================================================== */
  class Player{ constructor(E,hooks){ this.E=E; this.R=hooks; this.all=[]; this.models=hooks.models||[]; this.rootRand=new Rand(E.seed>=0?E.seed:(Math.random()*0x7fffffff)|0); this.frame=0;
      (function prep(N){ if(N.ff) prepFF(N); N.children.forEach(prep); })(E.root);
      const root=new Inst(this,E.root,null); root.init(null,0); root.R=new Rand(this.rootRand.int()); root.firstUpdate(); this.root=root; this.all.push(root); }
    spawn(group,parent,num){ const I=new Inst(this,group.node,group); I.init(parent,num); group.list.push(I); this.all.push(I); return I; }
    genModel(M){ return this.R.genModel?this.R.genModel(M):null; }
    step(dt=1){ this.frame+=dt; const live=this.all.filter(i=>i.state!==REMOVED);
      for(const I of live) I.update(dt);
      for(const I of live) if(I.state!==REMOVED) for(const g of I.groups) g.generate(I.living,I.R,I);
      /* group cleanup + timers */
      for(const I of this.all) for(const g of I.groups){ if(g.list.some(x=>x.state===REMOVED)) g.list=g.list.filter(x=>x.state!==REMOVED); g.time+=dt; }
      this.all=this.all.filter(i=>i.state!==REMOVED||i===this.root); }
    count(){ return this.all.length-1; }
    done(){ return this.all.length<=1&&!this.root.groups.some(g=>g.active()); }
  }
  return {Player,Inst,Group,Rand,trackColor,bound,M:{ID,TR,RX,RY,RZ,RZXY,RAXIS,mul,xf,xd,SRT,getSRT,vnorm,cross,vlen,rot3},colInit,colCalc,cmul,clerp,easeGet,easeInit,uvGet,flipRate,fcVals,ACTIVE,REMOVING,REMOVED,Perlin,CurlNoise,LightCurlNoise};
})();

/* ---------------------------------------------------------------------
   EFKG — WebGL2 renderer for EFKR players: sprite / ribbon / ring / track /
   model renderers ported from EffekseerRendererCommon (SpriteRendererBase,
   RingRendererBase, RibbonRendererBase, TrackRendererBase, ModelRendererBase,
   StandardRenderer) using Effekseer's own GL ES3 shaders (EFK_SH) and the
   material shaders generated by Effekseer's GLSL material compiler.
   --------------------------------------------------------------------- */
const EFKG=(()=>{
  const {M}=EFKR, {mul,xf,getSRT,vnorm,cross,vlen}=M;
  const HDR_VS='#version 300 es\n#define IN in\n#define CENTROID centroid\n#define TEX2D textureLod\n#define OUT out\n#define EFK__INSTANCING_DISABLED__ 1\n';
  const HDR_FS='#version 300 es\nprecision highp float;\n#define IN in\n#define CENTROID centroid\n#define TEX2D texture\nlayout (location = 0) out vec4 FRAGCOLOR;\n#define EFK__INSTANCING_DISABLED__ 1\n';
  /* billboard (CommonUtils CalcBillboard) -> rotation rows R,U,F + scale + translation */
  function billboard(type,src,front,dir){ const D=getSRT(src); const r=D.R; let R,U,F;
    if(type===0||type===3){ F=front; R=vnorm(cross([0,1,0],F)); U=vnorm(cross(F,R));
      if(type===3){ /* r.Y = (R.y,U.y,F.y) of the instance rotation rows */ const ry=[r[1],r[4],r[7]]; const czx=Math.sqrt(Math.max(0,ry[0]*ry[0]+ry[1]*ry[1])); let sz=0,cz=1; if(Math.abs(czx)>.001){ sz=ry[0]/czx; cz=ry[1]/czx; }
        const Rt=R,Ut=U; R=[0,1,2].map(k=>Rt[k]*cz+Ut[k]*sz); U=[0,1,2].map(k=>Ut[k]*cz-Rt[k]*sz); } }
    else if(type===1){ U=[r[3],r[4],r[5]]; F=front; R=vnorm(cross(U,F)); F=vnorm(cross(R,U)); }
    else { U=dir&&vlen(dir)>0?vnorm(dir):[0,1,0]; F=front; R=cross(U,F); if(vlen(R)===0) R=cross(U,Math.abs(U[1])<.999?[0,1,0]:[1,0,0]); R=vnorm(R); F=vnorm(cross(R,U)); }
    return {R,U,F,s:D.s,t:D.t}; }
  const bbMat=(b)=>[b.R[0],b.R[1],b.R[2], b.U[0],b.U[1],b.U[2], b.F[0],b.F[1],b.F[2], b.t[0],b.t[1],b.t[2]];
  const isAdv=(N)=>{ const rc=N.rc; if(!rc||rc.matType===128) return false; return rc.tex.slice(2,7).some(t=>t>=0)||!!N.falloff||(N.alphaCutoff&&!(N.alphaCutoff.type===0&&!N.alphaCutoff.threshold))||(rc.uvs[0].type===2&&rc.uvs[0].interp>0); };
  class Renderer{
    constructor(gl,E,res){ this.gl=gl; this.E=E; this.res=res; this.progs={}; this.texs={}; this.samplers={}; this.meshes={}; this.time=0;
      this.vbo=gl.createBuffer(); this.ibo=gl.createBuffer(); this.vao=gl.createVertexArray(); this.iboCap=0;
      const white=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,white); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])); this.white=white;
      const flat=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,flat); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,255,255])); this.flat=flat; }
    /* ---- resources ---- */
    image(i){ const gl=this.gl, name=this.E.images[i]; if(name===undefined) return this.white; if(this.texs[name]) return this.texs[name]; const img=this.res.images[name]; if(!img||(!img.data&&(img.complete===false||!(img.naturalWidth||img.width)))) return this.white;
      const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      if(img.data) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,img.width,img.height,0,gl.RGBA,gl.UNSIGNED_BYTE,img.data); else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D,null); this.texs[name]=t; return t; }
    preload(){ this.E.images.forEach((n,i)=>this.image(i)); }
    sampler(filter,wrap){ const k=filter+'_'+wrap; if(this.samplers[k]) return this.samplers[k]; const gl=this.gl, s=gl.createSampler();
      gl.samplerParameteri(s,gl.TEXTURE_MIN_FILTER,filter===1?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST_MIPMAP_NEAREST); gl.samplerParameteri(s,gl.TEXTURE_MAG_FILTER,filter===1?gl.LINEAR:gl.NEAREST);
      const w=wrap===1?gl.CLAMP_TO_EDGE:gl.REPEAT; gl.samplerParameteri(s,gl.TEXTURE_WRAP_S,w); gl.samplerParameteri(s,gl.TEXTURE_WRAP_T,w); return this.samplers[k]=s; }
    program(key,vs,fs,attribs){ if(this.progs[key]) return this.progs[key]; const gl=this.gl;
      const sh=(t,src)=>{ const s=gl.createShader(t); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error('EFK shader '+key+': '+gl.getShaderInfoLog(s)); return s; };
      const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));
      if(attribs) attribs.forEach((a,i)=>gl.bindAttribLocation(p,i,a)); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error('EFK link '+key+': '+gl.getProgramInfoLog(p));
      const P={p,u:{},a:{}}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const info=gl.getActiveUniform(p,i); P.u[info.name.replace(/\[0\]$/,'')]=gl.getUniformLocation(p,info.name); }
      const na=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES); for(let i=0;i<na;i++){ const info=gl.getActiveAttrib(p,i); P.a[info.name]=gl.getAttribLocation(p,info.name); }
      return this.progs[key]=P; }
    mesh(N){ /* model renderer mesh: file model or procedural */ const p=N.rp, key=(p.mode===1?'pm':'m')+p.modelIndex; if(this.meshes[key]!==undefined) return this.meshes[key];
      const src=p.mode===1?this.res.procMeshes&&this.res.procMeshes[p.modelIndex]:this.res.models&&this.res.models[this.E.models[p.modelIndex]]; if(!src){ this.meshes[key]=null; return null; }
      const gl=this.gl, vb=gl.createBuffer(), ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,src.v,gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,src.f,gl.STATIC_DRAW);
      return this.meshes[key]={vb,ib,n:src.f.length,type:src.f instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT}; }
    /* ---- state ---- */
    blend(t){ const gl=this.gl; gl.enable(gl.BLEND);
      if(t===0){ gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.ONE,gl.ZERO,gl.ONE,gl.ONE); }
      else if(t===1){ gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE); }
      else if(t===2){ gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE); }
      else if(t===3){ gl.blendEquationSeparate(gl.FUNC_REVERSE_SUBTRACT,gl.FUNC_ADD); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE); }
      else if(t===4){ gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.ZERO,gl.SRC_COLOR,gl.ZERO,gl.ONE); } }
    depth(rc){ const gl=this.gl; if(rc.ztest){ gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); } else gl.disable(gl.DEPTH_TEST); gl.depthMask(!!rc.zwrite); }
    bindTex(P,unit,name,tex,filter,wrap){ const gl=this.gl, loc=P.u[name]; if(loc==null) return; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,tex); gl.bindSampler(unit,this.sampler(filter,wrap)); gl.uniform1i(loc,unit); }
    /* ---- frame ---- */
    draw(P,cam){ this.cam=cam; const gl=this.gl; this.time=P.frame/60; P.camPos=cam.eye;
      const byNode=new Map(); for(const I of P.all){ for(const g of I.groups){ if(!byNode.has(g.node)) byNode.set(g.node,[]); byNode.get(g.node).push(g); } }
      const order=[]; (function walk(N){ order.push(N); N.children.forEach(walk); })(this.E.root);
      const pri=order.filter(N=>N.type>=2&&N.rendered); pri.sort((a,b)=>(a.priority>=0&&b.priority>=0)?a.priority-b.priority:0);
      gl.bindVertexArray(this.vao); gl.disable(gl.CULL_FACE);
      for(const N of pri){ const groups=byNode.get(N); if(!groups) continue; if(this.only!=null&&N.type!==this.only) continue; if(this.onlyIdx!=null&&order.indexOf(N)+1!==this.onlyIdx) continue; try{ this.drawNode(N,groups); }catch(e){ if(!this.warned){ console.warn(e); this.warned=1; } } }
      gl.bindVertexArray(null); for(let u=0;u<8;u++) gl.bindSampler(u,null); gl.disable(gl.CULL_FACE); gl.depthMask(true); }
    live(g){ return g.list.filter(I=>!I.first&&I.state!==EFKR.REMOVED); }
    drawNode(N,groups){ const t=N.type;
      if(t===5) return this.drawModels(N,groups);
      const verts=[]; let quads=0;
      if(t===2){ for(const g of groups){ let L=this.live(g); if(N.rp.order===1) L=L.slice().reverse(); if(N.depth.zsort) L=this.zsort(L,N.depth.zsort); for(const I of L){ this.spriteVerts(N,I,verts); quads++; } } }
      else if(t===4){ for(const g of groups){ let L=this.live(g); if(N.rp.order===1) L=L.slice().reverse(); for(const I of L){ quads+=this.ringVerts(N,I,verts); } } }
      else if(t===3||t===6){ for(const g of groups){ const L=this.live(g); if(L.length<2) continue; quads+=t===3?this.ribbonVerts(N,g,L,verts):this.trackVerts(N,g,L,verts); } }
      if(!quads) return; this.flush(N,verts,quads); }
    zsort(L,mode){ const f=this.cam.front, e=this.cam.eye; const d=I=>(I.rm[9]-e[0])*f[0]+(I.rm[10]-e[1])*f[1]+(I.rm[11]-e[2])*f[2]; const s=L.slice().sort((a,b)=>d(a)-d(b)); return mode===2?s.reverse():s; }
    /* ---- vertex builders: each vertex {p,c,uv,a,d,b,ba,bd,uv2,fi,at,n,tg,pt,c1,c2} ---- */
    advUV(I,v,k,x,y){ if(!I.node.rc) return; const u=I._uvs; v.a=[u[1][0]+u[1][2]*x,u[1][1]+u[1][3]*y]; v.d=[u[2][0]+u[2][2]*x,u[2][1]+u[2][3]*y]; v.b=[u[3][0]+u[3][2]*x,u[3][1]+u[3][3]*y]; v.ba=[u[4][0]+u[4][2]*x,u[4][1]+u[4][3]*y]; v.bd=[u[5][0]+u[5][2]*x,u[5][1]+u[5][3]*y]; }
    common(I){ const N=I.node; I._uvs=[0,1,2,3,4,5].map(k=>I.uv(k)); I._fi=EFKR.flipRate(N.rc.uvs[0],I.uvs[0],I.living); I._pt=[I.normLife(),I.living/60]; I._c1=I.customData(0); I._c2=I.customData(1); }
    spriteVerts(N,I,out){ const p=N.rp; this.common(I); const c=I.col, uv=I._uvs[0]; const cols=p.colorType===1?p.colors.map(fc=>EFKR.cmul(c,fc)):[c,c,c,c];
      const pos=p.pos||[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]; const corner=[[0,1],[1,1],[0,0],[1,0]];
      let mat, nrm=null, tan=null;
      if(p.billboard!==2){ const b=billboard(p.billboard,I.rm,this.cam.front,I.gdir); mat=bbMat(b); nrm=b.F; tan=b.R; for(let i=0;i<4;i++){ const v=this.vtx(I,xf([pos[i][0]*b.s[0],pos[i][1]*b.s[1],0],mat),cols[i],uv,corner[i]); v.n=nrm; v.tg=tan; out.push(v); } }
      else { mat=I.rm; const tx=vnorm([mat[0],mat[1],mat[2]]), tz=vnorm([mat[6],mat[7],mat[8]]); for(let i=0;i<4;i++){ const v=this.vtx(I,xf([pos[i][0],pos[i][1],0],mat),cols[i],uv,corner[i]); v.n=tz; v.tg=tx; out.push(v); } } }
    vtx(I,p,c,uv,cr){ const v={p,c,uv:[uv[0]+uv[2]*cr[0],uv[1]+uv[3]*cr[1]],uv2:cr.slice(),fi:I._fi,at:I.alphaThreshold,pt:I._pt,c1:I._c1,c2:I._c2,n:[0,0,1],tg:[1,0,0]}; this.advUV(I,v,0,cr[0],cr[1]); return v; }
    ringVerts(N,I,out){ const p=N.rp, rs=I.ring; this.common(I); let mat;
      if(p.billboard!==2){ const b=billboard(p.billboard,I.rm,this.cam.front,I.gdir); mat=mul([b.s[0],0,0,0,b.s[1],0,0,0,b.s[2],0,0,0],bbMat(b)); } else mat=I.rm;
      const nV=p.vertexCount, inv=1/(nV||1e-6), circ=rs.ea.cur-rs.sa.cur, stepDeg=circ*inv, step=stepDeg/180*3.141592, begin=(rs.sa.cur+90)/180*3.141592;
      const oR=rs.ol.cur[0], iR=rs.il.cur[0], cR=iR+(oR-iR)*rs.cr.cur, oH=rs.ol.cur[1], iH=rs.il.cur[1], cH=iH+(oH-iH)*rs.cr.cur;
      const uv=I._uvs[0]; const fs=p.shape.startFade||1e-6, fe=p.shape.endFade||1e-6; const fsReal=p.shape.startFade, feReal=p.shape.endFade;
      let oc=rs.ocur.slice(), cc=rs.ccur.slice(), ic=rs.icur.slice(); if(fsReal>0){ oc[3]=0; cc[3]=0; ic[3]=0; }
      let cos=Math.cos(begin), sin=Math.sin(begin); const sc=Math.cos(step), ss=Math.sin(step);
      const P=(r,h)=>xf([cos*r,sin*r,h],mat); let oCur=P(oR,oH), iCur=P(iR,iH), cCur=P(cR,cH); let u0=uv[0], cur=0; const uStep=uv[2]*inv;
      const mk=(pos,col,u,v,cu,cv)=>{ const vv=this.vtx(I,pos,col,[0,0,1,1],[0,0]); vv.uv=[u,v]; vv.uv2=[cu,cv]; this.advRing(I,vv,cu,cv); return vv; };
      for(let i=0;i<nV;i++){ const t=cos*sc-sin*ss; sin=sin*sc+cos*ss; cos=t; const oN=P(oR,oH), iN=P(iR,iH), cN=P(cR,cH); cur=Math.min(cur+stepDeg,circ);
        let a=1; if(cur<fs&&fsReal>0) a=cur/fs; else if(cur>circ-fe&&feReal>0) a=1-(cur-(circ-fe))/fe; if(!isFinite(a)) a=0; a=Math.min(1,Math.max(0,a));
        const on=rs.ocur.slice(), cn=rs.ccur.slice(), inn=rs.icur.slice(); if(a!==1){ on[3]=on[3]*a|0; cn[3]=cn[3]*a|0; inn[3]=inn[3]*a|0; }
        const u1=u0+uStep, cu0=i*inv, cu1=(i+1)*inv;
        out.push(mk(oCur,oc,u0,uv[1],cu0,0), mk(cCur,cc,u0,uv[1]+uv[3]*.5,cu0,.5), mk(oN,on,u1,uv[1],cu1,0), mk(cN,cn,u1,uv[1]+uv[3]*.5,cu1,.5));
        out.push(mk(cCur,cc,u0,uv[1]+uv[3]*.5,cu0,.5), mk(iCur,ic,u0,uv[1]+uv[3],cu0,1), mk(cN,cn,u1,uv[1]+uv[3]*.5,cu1,.5), mk(iN,inn,u1,uv[1]+uv[3],cu1,1));
        oCur=oN; iCur=iN; cCur=cN; oc=on; cc=cn; ic=inn; u0=u1; }
      return nV*2; }
    advRing(I,v,x,y){ const u=I._uvs; v.a=[u[1][0]+u[1][2]*x,u[1][1]+u[1][3]*y]; v.d=[u[2][0]+u[2][2]*x,u[2][1]+u[2][3]*y]; v.b=[u[3][0]+u[3][2]*x,u[3][1]+u[3][3]*y]; v.ba=[u[4][0]+u[4][2]*x,u[4][1]+u[4][3]*y]; v.bd=[u[5][0]+u[5][2]*x,u[5][1]+u[5][3]*y]; }
    trailUV(N,g,first){ /* GetTrailUV: group-level uv from first instance (FirstParticle) */ const tt=N.rp.timeType; const I=first; if(tt===1){ const save=[I.living,I.lived]; I.living=g.time; I.lived=100; const r=[0,1,2,3,4,5].map(k=>I.uv(k)); [I.living,I.lived]=save; return r; } return [0,1,2,3,4,5].map(k=>I.uv(k)); }
    ribbonVerts(N,g,L,out){ const p=N.rp, cnt=L.length; const uvs=this.trailUV(N,g,L[0]); L.forEach(I=>this.common(I));
      const sec=L.map((I,idx)=>{ const pl=p.pos?p.pos[0]:-.5, pr=p.pos?p.pos[1]:.5; let l,r;
        if(p.viewpointDependent){ const D=getSRT(I.rm); const U=[D.R[3],D.R[4],D.R[5]]; let F=this.cam.front.map(x=>-x); const R=vnorm(cross(U,F)); F=vnorm(cross(R,U)); const m=[-R[0],-R[1],-R[2],U[0],U[1],U[2],F[0],F[1],F[2],D.t[0],D.t[1],D.t[2]]; l=xf([pl*D.s[0],0,0],m); r=xf([pr*D.s[0],0,0],m); }
        else { l=xf([pl,0,0],I.rm); r=xf([pr,0,0],I.rm); }
        let cl=I.col, cr=I.col; if(p.colorType===1){ cl=EFKR.cmul(cl,p.colors[0]); cr=EFKR.cmul(cr,p.colors[1]); } return {l,r,cl,cr,I}; });
      let q=0; for(let i=0;i<cnt-1;i++){ const A=sec[i], B=sec[i+1]; const y1=i/(cnt-1), y2=(i+1)/(cnt-1);
        const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2], cm=(a,b)=>EFKR.clerp(a,b,.5);
        const V=(I,pos,col,x,y)=>{ const v={p:pos,c:col,uv:[uvs[0][0]+uvs[0][2]*x,uvs[0][1]+uvs[0][3]*y],uv2:[x,y],fi:I._fi,at:I.alphaThreshold,pt:I._pt,c1:I._c1,c2:I._c2,n:[0,0,1],tg:[1,0,0]};
          v.a=[uvs[1][0]+uvs[1][2]*x,uvs[1][1]+uvs[1][3]*y]; v.d=[uvs[2][0]+uvs[2][2]*x,uvs[2][1]+uvs[2][3]*y]; v.b=[uvs[3][0]+uvs[3][2]*x,uvs[3][1]+uvs[3][3]*y]; v.ba=[uvs[4][0]+uvs[4][2]*x,uvs[4][1]+uvs[4][3]*y]; v.bd=[uvs[5][0]+uvs[5][2]*x,uvs[5][1]+uvs[5][3]*y]; return v; };
        out.push(V(A.I,A.l,A.cl,0,y1),V(A.I,mid(A.l,A.r),cm(A.cl,A.cr),.5,y1),V(B.I,B.l,B.cl,0,y2),V(B.I,mid(B.l,B.r),cm(B.cl,B.cr),.5,y2));
        out.push(V(A.I,mid(A.l,A.r),cm(A.cl,A.cr),.5,y1),V(A.I,A.r,A.cr,1,y1),V(B.I,mid(B.l,B.r),cm(B.cl,B.cr),.5,y2),V(B.I,B.r,B.cr,1,y2)); q+=2; }
      return q; }
    trackVerts(N,g,L,out){ const p=N.rp, cnt=L.length; const uvs=this.trailUV(N,g,L[0]); L.forEach(I=>this.common(I)); const front=this.cam.front;
      const sz=(S)=>S.type===0?S.size:1;
      const pts=L.map((I,idx)=>{ const D=getSRT(I.rm); const per=idx/(cnt-1); let size,kL,kC,kR; const cols={};
        ['colorLeft','colorLeftMiddle','colorCenter','colorCenterMiddle','colorRight','colorRightMiddle'].forEach(k=>cols[k]=EFKR.trackColor(I,k));
        let l, cl,cc,cr; if(idx<cnt/2){ l=per*2; size=sz(p.sizeFor)+(sz(p.sizeMiddle)-sz(p.sizeFor))*l; } else { l=(1-per)*2; size=sz(p.sizeBack)+(sz(p.sizeMiddle)-sz(p.sizeBack))*l; }
        cl=EFKR.clerp(cols.colorLeft,cols.colorLeftMiddle,l); cc=EFKR.clerp(cols.colorCenter,cols.colorCenterMiddle,l); cr=EFKR.clerp(cols.colorRight,cols.colorRightMiddle,l);
        return {t:D.t,half:size/2*D.s[0],cl,cc,cr,I}; });
      let axisB=[0,1,0]; const axes=pts.map((P,i)=>{ let a; if(i===0){ a=vnorm(pts[1].t.map((v,k)=>v-P.t[k])); axisB=a; } else if(i===cnt-1) a=axisB; else { const old=axisB; axisB=vnorm(pts[i+1].t.map((v,k)=>v-P.t[k])); a=[0,1,2].map(k=>(axisB[k]+old[k])/2); } return a; });
      const sec=pts.map((P,i)=>{ const R=vnorm(cross(axes[i],front)); return {l:[0,1,2].map(k=>-R[k]*-P.half+P.t[k]),c:P.t,r:[0,1,2].map(k=>-R[k]*P.half+P.t[k]),cl:P.cl,cc:P.cc,cr:P.cr,I:P.I}; });
      let q=0; for(let i=0;i<cnt-1;i++){ const A=sec[i], B=sec[i+1]; const y1=i/(cnt-1), y2=(i+1)/(cnt-1);
        const V=(I,pos,col,x,y)=>{ const v={p:pos,c:col,uv:[uvs[0][0]+uvs[0][2]*x,uvs[0][1]+uvs[0][3]*y],uv2:[x,y],fi:I._fi,at:I.alphaThreshold,pt:I._pt,c1:I._c1,c2:I._c2,n:[0,0,1],tg:[1,0,0]};
          v.a=[uvs[1][0]+uvs[1][2]*x,uvs[1][1]+uvs[1][3]*y]; v.d=[uvs[2][0]+uvs[2][2]*x,uvs[2][1]+uvs[2][3]*y]; v.b=[uvs[3][0]+uvs[3][2]*x,uvs[3][1]+uvs[3][3]*y]; v.ba=[uvs[4][0]+uvs[4][2]*x,uvs[4][1]+uvs[4][3]*y]; v.bd=[uvs[5][0]+uvs[5][2]*x,uvs[5][1]+uvs[5][3]*y]; return v; };
        out.push(V(A.I,A.l,A.cl,0,y1),V(A.I,A.c,A.cc,.5,y1),V(B.I,B.l,B.cl,0,y2),V(B.I,B.c,B.cc,.5,y2));
        out.push(V(A.I,A.c,A.cc,.5,y1),V(A.I,A.r,A.cr,1,y1),V(B.I,B.c,B.cc,.5,y2),V(B.I,B.r,B.cr,1,y2)); q+=2; }
      return q; }
    /* ---- shader setup ---- */
    vpMats(){ const c=this.cam; const vp=new Float32Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++){ let s=0; for(let k=0;k<4;k++) s+=c.proj[k*4+j]*c.view[i*4+k]; vp[i*4+j]=s; } return vp; }
    psCommon(P,N,adv){ const gl=this.gl, rc=N.rc, u=P.u, f4=(n,a)=>{ if(u[n]!=null) gl.uniform4fv(u[n],a); };
      f4('CBPS0.fEmissiveScaling',[rc.emissive,0,0,0]); f4('CBPS0.miscFlags',[0,0,0,0]); f4('CBPS0.softParticleParam',[0,0,0,0]); f4('CBPS0.mUVInversedBack',[0,1,0,0]);
      f4('CBPS0.fLightDirection',[1,1,1,0]); f4('CBPS0.fLightColor',[1,1,1,1]); f4('CBPS0.fLightAmbient',[.1,.1,.1,1]);
      if(adv){ const U0=rc.uvs[0]; f4('CBPS0.fFlipbookParameter',[U0.type===2&&U0.interp?1:0,U0.type===2?U0.interp:0,0,0]); f4('CBPS0.fUVDistortionParameter',[rc.uvDistInt,rc.blendUVDistInt,0,1]);
        f4('CBPS0.fBlendTextureParameter',[rc.tex[4]>=0?rc.texBlend:-1,0,0,0]); const fr=this.cam.front; f4('CBPS0.fCameraFrontDirection',[-fr[0],-fr[1],-fr[2],0]);
        const fo=N.falloff; f4('CBPS0.fFalloffParameter',[fo&&N.type===5?1:0,fo?fo.blend:0,fo?fo.pow:1,0]); f4('CBPS0.fFalloffBeginColor',fo?fo.begin.map(x=>x/255):[1,1,1,1]); f4('CBPS0.fFalloffEndColor',fo?fo.end.map(x=>x/255):[1,1,1,1]);
        const A=N.alphaCutoff; f4('CBPS0.fEdgeColor',A?A.edgeColor.map(x=>x/255):[1,1,1,1]); f4('CBPS0.fEdgeParameter',[A?A.edgeThreshold:0,A?A.edgeScale:1,0,0]); } }
    flipParams(N){ const U=N.rc.uvs[0]; if(U.type!==2) return [[0,0,0,0],[0,0,0,0]]; return [[U.interp?1:0,U.loop,U.fx,U.fy],[U.rect[2],U.rect[3],U.rect[0],U.rect[1]]]; }
    bindAdvTex(P,N,base){ const rc=N.rc; const names=['Sampler_sampler_colorTex','Sampler_sampler_alphaTex','Sampler_sampler_uvDistortionTex','Sampler_sampler_blendTex','Sampler_sampler_blendAlphaTex','Sampler_sampler_blendUVDistortionTex']; const slots=[0,2,3,4,5,6];
      names.forEach((n,i)=>{ const s=slots[i]; const tex=rc.tex[s]>=0?this.image(rc.tex[s]):(s===3||s===6?this.flat:this.white); this.bindTex(P,base+i,n,tex,rc.filters[s],rc.wraps[s]); }); }
    flush(N,verts,quads){ const gl=this.gl, rc=N.rc; const mat=rc.matType===128&&rc.mat?this.res.materials&&this.res.materials[this.E.materials[rc.mat.index]]:null;
      if(rc.matType===128&&!mat) return;
      let P, fmt;
      if(mat){ P=this.matProgram(N,mat,false); fmt=this.matFormat(mat); }
      else if(isAdv(N)){ P=this.program('ad_sprite',EFK_SH.ad_sprite_unlit_vs,EFK_SH.ad_model_unlit_ps); fmt='adv'; }
      else { P=this.program('sprite',EFK_SH.sprite_unlit_vs,EFK_SH.model_unlit_ps); fmt='simple'; }
      const layout=this.layout(fmt,mat), stride=layout.stride; const data=new Float32Array(verts.length*stride);
      verts.forEach((v,i)=>layout.write(data,i*stride,v));
      gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
      for(let i=0;i<16;i++) gl.disableVertexAttribArray(i);
      layout.attrs.forEach(a=>{ const loc=P.a[a.name]; if(loc===undefined||loc<0) return; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,a.size,gl.FLOAT,false,stride*4,a.off*4); });
      this.ensureIndex(quads);
      if(mat) this.matUniforms(P,N,mat,false); else { const vp=this.vpMats(); const u=P.u;
        if(u['CBVS0.mCameraProj']!=null) gl.uniformMatrix4fv(u['CBVS0.mCameraProj'],true,vp); if(u['CBVS0.mCamera']!=null) gl.uniformMatrix4fv(u['CBVS0.mCamera'],true,this.cam.view);
        if(u['CBVS0.mUVInversed']!=null) gl.uniform4fv(u['CBVS0.mUVInversed'],[0,1,0,0]); const fp=this.flipParams(N); if(u['CBVS0.flipbookParameter1']!=null){ gl.uniform4fv(u['CBVS0.flipbookParameter1'],fp[0]); gl.uniform4fv(u['CBVS0.flipbookParameter2'],fp[1]); }
        this.psCommon(P,N,fmt==='adv');
        if(fmt==='adv') this.bindAdvTex(P,N,0); else this.bindTex(P,0,'Sampler_sampler_colorTex',rc.tex[0]>=0?this.image(rc.tex[0]):this.white,rc.filters[0],rc.wraps[0]); }
      this.blend(rc.alphaBlend); this.depth(rc); gl.disable(gl.CULL_FACE);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ibo); gl.drawElements(gl.TRIANGLES,quads*6,gl.UNSIGNED_INT,0); }
    ensureIndex(q){ if(q<=this.iboCap) return; const gl=this.gl; const n=Math.max(q,this.iboCap*2,1024); const a=new Uint32Array(n*6); for(let i=0;i<n;i++){ const b=i*4; a.set([b,b+1,b+2,b+2,b+1,b+3],i*6); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a,gl.STATIC_DRAW); this.iboCap=n; }
    layout(fmt,mat){ const key=fmt+(mat?':'+mat.cd1+':'+mat.cd2:''); this._lay=this._lay||{}; if(this._lay[key]) return this._lay[key];
      const A=[]; let off=0; const add=(name,size,get)=>{ A.push({name,size,off,get}); off+=size; };
      const col=v=>{ const t=this.tint||[1,1,1]; return [v.c[0]/255*t[0],v.c[1]/255*t[1],v.c[2]/255*t[2],v.c[3]/255]; };
      if(fmt==='simple'){ add('Input_Pos',3,v=>v.p); add('Input_Color',4,col); add('Input_UV',2,v=>v.uv); }
      else if(fmt==='adv'){ add('Input_Pos',3,v=>v.p); add('Input_Color',4,col); add('Input_UV',2,v=>v.uv); add('Input_Alpha_Dist_UV',4,v=>[v.a[0],v.a[1],v.d[0],v.d[1]]); add('Input_BlendUV',2,v=>v.b); add('Input_Blend_Alpha_Dist_UV',4,v=>[v.ba[0],v.ba[1],v.bd[0],v.bd[1]]); add('Input_FlipbookIndex',1,v=>[v.fi]); add('Input_AlphaThreshold',1,v=>[v.at]); }
      else { add('atPosition',3,v=>v.p); add('atColor',4,col); add('atNormal',3,v=>v.n.map(x=>(x+1)*.5)); add('atTangent',4,v=>[(v.tg[0]+1)*.5,(v.tg[1]+1)*.5,(v.tg[2]+1)*.5,1]); add('atTexCoord',2,v=>v.uv); add('atTexCoord2',2,v=>v.uv2); add('atParticleTime',2,v=>v.pt);
        if(mat.cd1) add('atCustomData1',mat.cd1,v=>v.c1.slice(0,mat.cd1)); if(mat.cd2) add('atCustomData2',mat.cd2,v=>v.c2.slice(0,mat.cd2)); }
      const L={attrs:A,stride:off,write:(d,o,v)=>{ for(const a of A){ const x=a.get(v); for(let k=0;k<a.size;k++) d[o+a.off+k]=x[k]||0; } }}; return this._lay[key]=L; }
    matFormat(){ return 'mat'; }
    matProgram(N,mat,model){ const key='mat:'+this.E.materials[N.rc.mat.index]+(model?':m':':s'); const S=mat.shaders[model?'Model':'Standard'];
      return this.program(key,HDR_VS+S.vs,HDR_FS+S.fs); }
    matUniforms(P,N,mat,model){ const gl=this.gl, u=P.u, c=this.cam, f4=(n,a)=>{ if(u[n]!=null) gl.uniform4fv(u[n],a); };
      if(u.uMatCamera!=null) gl.uniformMatrix4fv(u.uMatCamera,false,c.view); if(u.uMatProjection!=null) gl.uniformMatrix4fv(u.uMatProjection,false,c.proj); if(u.ProjectionMatrix!=null) gl.uniformMatrix4fv(u.ProjectionMatrix,false,this.vpColMajor());
      f4('mUVInversed',[0,1,0,1]); f4('mUVInversedBack',[0,1,0,1]); f4('predefined_uniform',[this.time,1,0,0]); f4('cameraPosition',[c.eye[0],c.eye[1],c.eye[2],0]);
      f4('lightDirection',[.577,.577,.577,0]); f4('lightColor',[1,1,1,1]); f4('lightAmbientColor',[.15,.15,.15,1]); f4('reconstructionParam1',[1,0,0,0]); f4('reconstructionParam2',[0,0,1,1]);
      const M=N.rc.mat; mat.uniforms.forEach((un,i)=>{ const v=M.uniforms[i]||[0,0,0,0]; f4(un.name,v); });
      mat.textures.forEach((t,i)=>{ const mt=M.textures[i]; const tex=mt&&mt.index>=0?this.image(mt.index):this.white; this.bindTex(P,i,t.name,tex,1,t.wrap===1?1:0); }); }
    vpColMajor(){ const c=this.cam, vp=new Float32Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++){ let s=0; for(let k=0;k<4;k++) s+=c.proj[k*4+j]*c.view[i*4+k]; vp[i*4+j]=s; } return vp; }
    /* ---- models ---- */
    drawModels(N,groups){ const gl=this.gl, rc=N.rc, p=N.rp; const mesh=this.mesh(N); if(!mesh) return;
      const mat=rc.matType===128&&rc.mat?this.res.materials&&this.res.materials[this.E.materials[rc.mat.index]]:null; if(rc.matType===128&&!mat) return;
      const adv=!mat&&isAdv(N); const P=mat?this.matProgram(N,mat,true):adv?this.program('ad_model',EFK_SH.ad_model_unlit_vs,EFK_SH.ad_model_unlit_ps):this.program('model',EFK_SH.model_unlit_vs,EFK_SH.model_unlit_ps);
      gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb); for(let i=0;i<16;i++) gl.disableVertexAttribArray(i);
      const names=mat?['a_Position','a_Normal','a_Binormal','a_Tangent','a_TexCoord1','a_TexCoord2','a_Color']:['Input_Pos','Input_Normal','Input_Binormal','Input_Tangent','Input_UV1','Input_UV2','Input_Color'];
      const offs=[[3,0],[3,12],[3,24],[3,36],[2,48],[2,56],[4,64]]; names.forEach((n,i)=>{ const loc=P.a[n]; if(loc===undefined||loc<0) return; gl.enableVertexAttribArray(loc); if(i===6) gl.vertexAttribPointer(loc,4,gl.UNSIGNED_BYTE,true,68,64); else gl.vertexAttribPointer(loc,offs[i][0],gl.FLOAT,false,68,offs[i][1]); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib); const u=P.u, f4=(n,a)=>{ if(u[n]!=null) gl.uniform4fv(u[n],a); };
      if(mat) this.matUniforms(P,N,mat,true); else { gl.uniformMatrix4fv(u['CBVS0.mCameraProj'],true,this.vpMats()); f4('CBVS0.mUVInversed',[0,1,0,0]); if(u.SPIRV_Cross_BaseInstance!=null) gl.uniform1i(u.SPIRV_Cross_BaseInstance,0);
        const fp=this.flipParams(N); f4('CBVS0.flipbookParameter1',fp[0]); f4('CBVS0.flipbookParameter2',fp[1]); f4('CBVS0.fLightDirection',[1,1,1,0]); f4('CBVS0.fLightColor',[1,1,1,1]); f4('CBVS0.fLightAmbient',[.1,.1,.1,1]);
        this.psCommon(P,N,adv); if(adv) this.bindAdvTex(P,N,0); else this.bindTex(P,0,'Sampler_sampler_colorTex',rc.tex[0]>=0?this.image(rc.tex[0]):this.white,rc.filters[0],rc.wraps[0]); }
      this.blend(rc.alphaBlend); this.depth(rc);
      if(p.culling===2) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW); gl.cullFace(p.culling===0?gl.FRONT:gl.BACK); }
      for(const g of groups){ let L=this.live(g); if(N.depth.zsort) L=this.zsort(L,N.depth.zsort);
        for(const I of L){ this.common(I); let m=I.rm; if(p.billboard!==2){ const b=billboard(p.billboard,I.rm,this.cam.front,I.gdir); m=mul([b.s[0],0,0,0,b.s[1],0,0,0,b.s[2],0,0,0],bbMat(b)); }
          const m4=new Float32Array([m[0],m[1],m[2],0, m[3],m[4],m[5],0, m[6],m[7],m[8],0, m[9],m[10],m[11],1]); const tn=this.tint||[1,1,1]; const col=I.col.map((x,k)=>x/255*(k<3?tn[k]:1)), uv=I._uvs[0];
          if(mat){ if(u.ModelMatrix!=null) gl.uniformMatrix4fv(u.ModelMatrix,false,m4); f4('UVOffset',uv); f4('ModelColor',col); f4('ModelParticleTime',[I._pt[0],I._pt[1],0,0]); f4('customData1',I._c1); f4('customData2',I._c2); }
          else { gl.uniformMatrix4fv(u['CBVS0.mModel_Inst'],true,m4); f4('CBVS0.fUV',uv); f4('CBVS0.fModelColor',col);
            if(adv){ const U=I._uvs; f4('CBVS0.fAlphaUV',U[1]); f4('CBVS0.fUVDistortionUV',U[2]); f4('CBVS0.fBlendUV',U[3]); f4('CBVS0.fBlendAlphaUV',U[4]); f4('CBVS0.fBlendUVDistortionUV',U[5]); f4('CBVS0.fFlipbookIndexAndNextRate',[I._fi,0,0,0]); f4('CBVS0.fModelAlphaThreshold',[I.alphaThreshold,0,0,0]); } }
          gl.drawElements(gl.TRIANGLES,mesh.n,mesh.type,0); } }
      gl.disable(gl.CULL_FACE); }
  }
  /* ---- resource helpers ---- */
  function parseModel(u8){ const d=new DataView(u8.buffer,u8.byteOffset,u8.byteLength); let o=0; const i32=()=>{ const v=d.getInt32(o,true); o+=4; return v; };
    const ver=i32(); if(ver===2||ver>=5) o+=4; i32(); const frames=ver>=5?i32():1; void frames; const vc=i32(); const out=new ArrayBuffer(vc*68), f=new Float32Array(out), b=new Uint8Array(out);
    for(let i=0;i<vc;i++){ const base=i*17; for(let k=0;k<12;k++){ f[base+k]=d.getFloat32(o,true); o+=4; } f[base+12]=d.getFloat32(o,true); f[base+13]=d.getFloat32(o+4,true); o+=8;
      if(ver>=6){ f[base+14]=d.getFloat32(o,true); f[base+15]=d.getFloat32(o+4,true); o+=8; } else { f[base+14]=f[base+12]; f[base+15]=f[base+13]; }
      if(ver>=1){ for(let k=0;k<4;k++) b[base*4+64+k]=u8[o+k]; o+=4; } else for(let k=0;k<4;k++) b[base*4+64+k]=255; }
    const fc=i32(); const idx=vc>65535?new Uint32Array(fc*3):new Uint16Array(fc*3); for(let i=0;i<fc*3;i++){ idx[i]=d.getInt32(o,true); o+=4; } return {v:new Uint8Array(out),f:idx}; }
  function packMesh(v20,f){ /* from pmgen JSON (20 numbers per vertex) to the 68-byte layout */ const vc=v20.length/20, out=new ArrayBuffer(vc*68), F=new Float32Array(out), B=new Uint8Array(out);
    for(let i=0;i<vc;i++){ for(let k=0;k<16;k++) F[i*17+k]=v20[i*20+k]; for(let k=0;k<4;k++) B[i*68+64+k]=v20[i*20+16+k]; } return {v:new Uint8Array(out),f:vc>65535?new Uint32Array(f):new Uint16Array(f)}; }
  return {Renderer,parseModel,packMesh,billboard};
})();

/* ---------------------------------------------------------------------
   FX Lab glue for the Effekseer player: pack decoding (EFK_PACK/EFK_TEX)
   and one FX Lab effect per sample effect.
   --------------------------------------------------------------------- */
let EFK_SH=null;
const EFKP=(()=>{ let prom=null, H=null, B=null, ok=false; const img={}, meshes={};
  const b64=s=>{ const bin=atob(s), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; };
  async function gunzip(u8){ const ds=new DecompressionStream('gzip'); return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer()); }
  /* 'A|' textures are white sprites whose content is all alpha: shipped as grayscale, rebuilt to RGBA(255,255,255,g) */
  function loadImg(url){ return new Promise(res=>{ const A=url.startsWith('A|');
    const ld=im=>{ if(!A) return res(im); const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const x=c.getContext('2d'); x.drawImage(im,0,0);
      const s=x.getImageData(0,0,c.width,c.height).data, d=new Uint8Array(s.length); for(let i=0;i<s.length;i+=4){ d[i]=d[i+1]=d[i+2]=255; d[i+3]=s[i]; } res({width:c.width,height:c.height,data:d}); };
    if(typeof Assets!=='undefined'&&Assets.image) Assets.image(A?url.slice(2):url).then(ld,()=>res(null)); else { const im=new Image(); im.onload=()=>ld(im); im.onerror=()=>res(null); im.src=A?url.slice(2):url; } }); }   /* each picture decoded once by the engine's asset manager */
  function load(){ if(prom) return prom; prom=(async()=>{ const raw=typeof Assets!=='undefined'&&Assets.inflate?await Assets.inflate('effekseer:pack',EFK_PACK,'gzip'):await gunzip(b64(EFK_PACK)); const dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength); const hl=dv.getUint32(4,true);
      H=JSON.parse(new TextDecoder().decode(raw.subarray(8,8+hl))); let o=8+hl; o+=(4-o%4)%4; B=new Uint8Array(raw.buffer.slice(raw.byteOffset+o)); EFK_SH=H.sh;
      await Promise.all(Object.entries(EFK_TEX).map(async([k,u])=>{ img[k]=await loadImg(u); })); ok=true; })().catch(e=>{ console.warn('Effekseer pack',e); }); return prom; }
  function mesh(id){ if(meshes[id]) return meshes[id]; const M=H.meshes[id], vc=M.vc; const view=(r,T)=>new T(B.buffer,r[0],r[1]/T.BYTES_PER_ELEMENT);
    const P=view(M.P,Uint16Array), N=view(M.N,Int8Array), U=view(M.U,Uint16Array), U2=M.U2?view(M.U2,Uint16Array):null, C=M.C?view(M.C,Uint8Array):null, I=view(M.I,M.i32?Uint32Array:Uint16Array);
    const out=new ArrayBuffer(vc*68), F=new Float32Array(out), Bt=new Uint8Array(out), dq=(q,a,b)=>a+q/65535*(b-a);
    for(let i=0;i<vc;i++){ const f=i*17; for(let k=0;k<3;k++) F[f+k]=dq(P[i*3+k],M.mn[k],M.mx[k]);
      let n=[N[i*3]/127,N[i*3+1]/127,N[i*3+2]/127]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l); const a=Math.abs(n[1])<.99?[0,1,0]:[1,0,0];
      let t=[a[1]*n[2]-a[2]*n[1],a[2]*n[0]-a[0]*n[2],a[0]*n[1]-a[1]*n[0]]; const tl=Math.hypot(...t)||1; t=t.map(x=>x/tl); const b=[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]];
      F.set(n,f+3); F.set(b,f+6); F.set(t,f+9); F[f+12]=dq(U[i*2],M.umn[0],M.umx[0]); F[f+13]=dq(U[i*2+1],M.umn[1],M.umx[1]);
      if(U2){ F[f+14]=dq(U2[i*2],M.umn[0],M.umx[0]); F[f+15]=dq(U2[i*2+1],M.umn[1],M.umx[1]); } else { F[f+14]=F[f+12]; F[f+15]=F[f+13]; }
      for(let k=0;k<4;k++) Bt[i*68+64+k]=C?C[i*4+k]:255; }
    return meshes[id]={v:new Uint8Array(out),f:I.slice()}; }
  const cache={};
  function effect(id){ if(cache[id]) return cache[id]; const e=H.effects[id]; const E=EFKL.load(B.slice(e.bin[0],e.bin[0]+e.bin[1])); const res={images:{},models:{},materials:{},procMeshes:[]};
    E.images.forEach((n,i)=>res.images[n]=img[H.tex[e.images[i]]]); E.models.forEach((n,i)=>res.models[n]=mesh(e.models[i]));
    E.materials.forEach((n,i)=>res.materials[n]=H.mats[e.mats[i]]); e.pm.forEach(m=>res.procMeshes.push(mesh(m))); return cache[id]={E,res}; }
  return {load,effect,ready:()=>ok};
})();
/* ---- FX Lab effects ---- */
const EFK_BG=frag(`uniform vec3 uTop,uBot; uniform int uBg; uniform float uCell; void main(){ vec3 bg=uBg==1?(mod(floor(gl_FragCoord.x/uCell)+floor(gl_FragCoord.y/uCell),2.)<1.?vec3(26./255.):vec3(34./255.)):uBg==2?vec3(0.):mix(uBot,uTop,vUv.y); o=vec4(bg,1.); }`);
const EFK_COMP=frag(`uniform sampler2D uL; void main(){ vec3 c=max(texture(uL,vUv).rgb,0.); o=vec4(pow(c,vec3(2.2)),1.); }`);
function efkFX(d){ const fx={ id:'efk_'+d.id, name:d.name, tag:'Effekseer · '+d.tag,
    blurb:d.blurb+' Authored in Effekseer ('+d.src+'); the .efkefc binary is played by FX Lab\'s native port of the Effekseer runtime and renderers, with Effekseer\'s own GL shaders'+(d.mat?' and its material-compiler output':'')+'.',
    schema:{ Playback:{ timeScale:[1,0,3,.01,'Time scale'], replay:[d.replay??.5,0,6,.1,'Replay delay (s)'], loop:{v:true,label:'Loop'}, prewarm:[d.prewarm??0,0,6,.05,'Start at (s)'],
        ...(d.hdr?{variant:{v:'Standard',options:['Standard','HDR'],label:'Variant'}}:{}) },
      Emitter:{ scale:[1,.2,4,.01,'Effect scale'], tint:'#ffffff', motion:{v:'Static',options:['Static','Circle','Figure 8','Bob'],label:'Emitter motion'}, motionSpeed:[1,0,4,.01,'Motion speed'], motionSize:[d.motion??3,0,12,.1,'Motion radius'] },
      Look:{ backdrop:{v:'Dark',options:['Dark','Card checker','Black'],label:'Backdrop'}, bgTop:'#1f2228', bgBottom:'#0b0c0f', supersample:{v:1.5,min:1,max:2,step:.25,label:'Supersample'},
        camDist:[d.cam[0],2,90,.1,'Camera dist.'], camHeight:[d.cam[1],-30,60,.1,'Camera height'], targetY:[d.cam[2],-20,40,.1,'Look-at height'], targetX:[d.cam[4]||0,-60,60,.1,'Look-at X'], targetZ:[d.cam[5]||0,-60,120,.1,'Look-at Z'], orbit:[d.cam[3]||0,-3.14,3.14,.01,'Orbit'], autoOrbit:[0,0,.5,.005,'Auto orbit'], fov:[45,20,90,1,'Field of view°'] } },
    presets:{ 'Authored':{}, 'Slow motion':{timeScale:.3}, ...(d.hdr?{'HDR variant':{variant:'HDR'}}:{}), 'On the move':{motion:'Figure 8',motionSpeed:.8,autoOrbit:.04}, 'Demo card':{backdrop:'Card checker'}, ...(d.presets||{}) },
    postDefaults:Object.assign({tonemap:'None',bloom:.18,bloomThresh:1.2,vignette:.2,grain:.01},d.post||{}),
    init(){ EFKP.load(); },
    build(P){ if(!EFKP.ready()){ EFKP.load(); this.pl=null; return; } const key=d.hdr&&P.variant==='HDR'?d.hdr:d.id; this.key=key; if(this.R&&this.R.key!==key) this.R=null;
      const {E,res}=EFKP.effect(key); this.E=E; this.pl=new EFKR.Player(E,{}); this.T=0; this.wait=0; if(!this.R){ this.R=new EFKG.Renderer(gl,E,res); this.R.key=key; this.R.preload(); }
      this.base(P,0); const n=Math.round((P.prewarm||0)*60); for(let k=0;k<n;k++){ this.base(P,k/60); this.pl.step(1); } this.T=n/60; },
    base(P,t){ const s=P.scale, w=P.motionSpeed, R=P.motionSize, m=P.motion; let p=[0,0,0];
      if(m==='Circle') p=[Math.cos(t*w*1.3)*R,0,Math.sin(t*w*1.3)*R]; else if(m==='Figure 8') p=[Math.sin(t*w*1.2)*R,Math.sin(t*w*2.4)*R*.35,Math.sin(t*w*2.4)*R*.2]; else if(m==='Bob') p=[0,Math.sin(t*w*2)*R*.5,0];
      this.pl.root.gm=[s,0,0, 0,s,0, 0,0,s, p[0],p[1],p[2]]; },
    dispose(){ this.pl=null; if(this.L){ this.L.dispose(); this.L=null; } this.R=null; },
    update(dt,t,P){ if(!EFKP.ready()) return; const key=d.hdr&&P.variant==='HDR'?d.hdr:d.id; if(!this.pl||this.key!==key) this.build(P); if(!this.pl) return;
      let f=Math.min(dt,.1)*60*P.timeScale;
      if(this.pl.done()){ if(!P.loop) return; this.wait+=Math.min(dt,.1)*P.timeScale; if(this.wait>=P.replay) this.build(P); return; }
      while(f>0){ const h=Math.min(f,2); this.T+=h/60; this.base(P,this.T); this.pl.step(h); f-=h; } },
    render(out,P,t){ const ss=P.supersample||1, w=Math.max(2,Math.round(out.w*ss)), hh=Math.max(2,Math.round(out.h*ss));
      if(!this.L||this.L.w!==w||this.L.h!==hh){ if(this.L) this.L.dispose(); this.L=FXR.gbuffer(w,hh,[{}]); }
      pass(EFK_BG,{uTop:hex2rgb(P.bgTop),uBot:hex2rgb(P.bgBottom),uBg:{i:P.backdrop==='Card checker'?1:P.backdrop==='Black'?2:0},uCell:hh*8/220},this.L);
      if(EFKP.ready()&&!this.pl) this.build(P);
      if(this.pl){
        const a=P.orbit+t*P.autoOrbit, ta=[P.targetX,P.targetY,P.targetZ], eye=[P.targetX+Math.sin(a)*P.camDist,P.camHeight,P.targetZ+Math.cos(a)*P.camDist];
        const V=M4.look(eye,ta,[0,1,0]), Pm=M4.persp(P.fov*Math.PI/180,out.w/out.h,.1,500), fr=V3.nrm(V3.sub(eye,ta));
        target(this.L); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
        this.R.tint=hex2rgb(P.tint); this.R.draw(this.pl,{view:new Float32Array(V),proj:new Float32Array(Pm),eye,front:fr}); this.count=this.pl.count();
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.blendEquation(gl.FUNC_ADD); gl.activeTexture(gl.TEXTURE0); }
      pass(EFK_COMP,{uL:this.L.T[0]},out); },
    hud(){ if(!EFKP.ready()) return 'decoding Effekseer data…'; const N=[]; if(this.E) (function w(n){ N.push(n); n.children.forEach(w); })(this.E.root);
      const k={2:'sprite',3:'ribbon',4:'ring',5:'model',6:'track'}, used=[...new Set(N.filter(n=>n.type>=2).map(n=>k[n.type]))];
      return `instances ${this.count||0} · ${N.length-1} nodes · ${used.join('/')} · format v${this.E?this.E.version:''}`; },
    pointer(e,P){ if(e.first){ if(EFKP.ready()) this.build(P); return; } P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*30,-30,60); return ['orbit','camHeight']; } };
  return fx; }
const EFK_DEFS=[
  {id:'laser01',name:'Laser Burst',tag:'sprites · burst',src:'00_Basic/Laser01',cam:[30,9,2],blurb:'A green energy beam that blasts upward with a ring of glowing orbs — the classic Effekseer starter laser.'},
  {id:'laser02',name:'Thunder Orb',tag:'lightning · ribbon',src:'00_Basic/Laser02',cam:[55,10,4,1.571,0,28],blurb:'A blinding blue plasma orb throwing branching lightning ribbons in every direction.'},
  {id:'laser03',name:'Helix Laser',tag:'track · spiral',src:'00_Basic/Laser03',cam:[46,10,0,0,25,0],blurb:'Twin spiralling track trails corkscrew along a laser path, shedding sparks.'},
  {id:'turbulence',name:'Turbulence Stream',tag:'force field · curl noise',src:'00_Basic/Simple_Turbulence_Particles',cam:[32,8,3],mat:1,blurb:'Thousands of tiny emissive motes pushed through a curl-noise turbulence force field (Effekseer\'s LightCurlNoise, ported).'},
  {id:'fireworks',name:'Turbulence Fireworks',tag:'track · HSV · noise',src:'00_Basic/Simple_Turbulence_Fireworks',cam:[50,12,19],blurb:'Rockets climb on turbulent paths, then burst into HSV-random coloured sparks that leave track trails.'},
  {id:'aura',name:'Aura Tornado',tag:'procedural model · vortex',src:'00_Version16/Aura01',cam:[14,5,2],hdr:'aura_hdr',blurb:'A green spirit aura: procedural spline tubes and ribbon swirls spun by vortex, wind and turbulence force fields.'},
  {id:'barrier1',name:'Hex Barrier',tag:'procedural dome · falloff',src:'00_Version16/Barrior01',cam:[19,7,2],hdr:'barrier1_hdr',blurb:'A cyan force-field dome: scrolling hex pattern via blend texture, a falloff rim and swirling ground rings — all on procedural meshes.'},
  {id:'barrier2',name:'Flesh Barrier',tag:'procedural dome · UV distortion',src:'00_Version16/Barrior02',cam:[19,7,2],hdr:'barrier2_hdr',blurb:'An organic red shield dome whose texture writhes through UV distortion and blend layers.'},
  {id:'barrier3',name:'Lava Barrier',tag:'alpha cutoff · edge glow',src:'00_Version16/Barrior03',cam:[19,7,2],blurb:'A molten dome eaten by an alpha-cutoff mask with glowing orange edges.'},
  {id:'tornado',name:'Force-Field Tornado',tag:'vortex · wind · turbulence',src:'00_Version16/ForceFieldTornado',cam:[24,6,5],blurb:'Particles whipped into a funnel purely by Effekseer local force fields: vortex + wind + turbulence.'},
  {id:'pudding',name:'Procedural Pudding',tag:'procedural model · fun',src:'00_Version16/ProceduralPudding',cam:[6,2.4,.6],blurb:'Effekseer\'s tongue-in-cheek procedural-model showcase: a wobbling custard pudding built from lathed spline meshes, cream and a cherry.'},
  {id:'light',name:'Light Pillar',tag:'material · model · rings',src:'02_Tktk03/Light (by tktk)',cam:[24,6,4],prewarm:1.2,mat:1,blurb:'A golden pillar of light: material-driven aura tube, radial noise ground glow, rising sparks and fire rings.'},
  {id:'toonhit',name:'Toon Hit',tag:'material · toon impact',src:'02_Tktk03/ToonHit (by tktk)',cam:[20,3,0],mat:1,replay:.3,blurb:'A cel-shaded impact: toon-material burst rings, speed lines and a flash core.'},
  {id:'toonwater',name:'Toon Water Pillar',tag:'material · splash',src:'02_Tktk03/ToonWater (by tktk)',cam:[32,6,2],mat:1,blurb:'A cartoon water geyser: toon-shaded water tube, impact crown, ripples and spray.'},
  {id:'hanmado',name:'Spark Hits',tag:'material · HDR hits',src:'03_Hanmado01/hit_hanmado_0409 (by hanmado)',cam:[30,10,10],mat:1,replay:.2,post:{bloom:.3,bloomThresh:1},blurb:'Rapid HDR hit sparks: crescent rings, flashes and streak tracks at random positions.'}];
const EFK_FX=EFK_DEFS.map(efkFX);
