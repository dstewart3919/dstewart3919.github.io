/* GAME ENGINE 5/5 — performance director, editing tools, import / export, materials, render(), read-out; then registration and credits. */
Object.assign(GameEngine,{
  /* the performance director: looks at the camera and the scene every frame and switches each saving on only where it pays */
  director(P,eye){ const mode=P.perf, auto=mode==='Auto (director)', all=mode==='All on', now=performance.now(), F=this.pf||(this.pf={bias:1,fps:60,last:now,occOff:0,occLow:0}), why=F.why={};
    const dtF=Math.min(.25,(now-F.last)/1000); F.fps+=(1/Math.max(dtF,1e-3)-F.fps)*.08; F.last=now; F.auto=auto;
    const ground=Math.max(this.hAt(eye[0],eye[2]),this.sea>-1e3?0:-1e4), agl=eye[1]-ground, orb=P.orbit+this.ot, moved=F.pe?Math.hypot(eye[0]-F.pe[0],eye[1]-F.pe[1],eye[2]-F.pe[2])+Math.abs(orb-F.po)*50:9; F.pe=eye.slice(); F.po=orb; const moving=moved>.02;
    if(P.hour!==F.ph||P.plants!==F.pp){ F.ph=P.hour; F.pp=P.plants; this.shDirty=true; } const dirty=this.shDirty||this.veg.queue.length>0||this.live;
    if(auto){ const LV=[.35,.5,.7,1]; let bi=LV.indexOf(F.bias); if(bi<0) bi=3; if(now>(F.bAt||0)){ if(F.fps<P.perfTarget*.85&&bi>0){ bi--; F.bAt=now+2500; } else if(F.fps>P.perfTarget*1.22&&bi<3){ bi++; F.bAt=now+5000; } } F.bias=LV[bi]; } else F.bias=1;   /* four steps, changed seldom: distances that depend on it no longer hunt back and forth */
    /* dynamic resolution: once detail is already cut back and the frame rate is still short, draw the 3D scene smaller and scale it up; give it back when there is room */
    F.rs=1;   /* always drawn at full size: no dynamic or capped resolution */
    if(mode==='All off'){ Object.assign(F,{frustum:false,occl:false,prepass:false,planar:true,stride:1,shInt:[1,1,1,1],cloudEvery:1,lod:false,cull:false,shaderLod:1e6}); return F; }
    F.cull=F.lod=F.frustum=true;
    if(all) F.occl=true; else if(eye[1]>(this.peakY||100)+12){ F.occl=false; why.occl='off, camera is above all terrain'; } else if(this.frameN<F.occOff){ F.occl=false; why.occl='off, it hid nothing here'; } else { F.occl=true; why.occl='on, hills can hide things'; }
    F.prepass=all||(P.pitch<32&&agl<160); why.pre=F.prepass?'on, grazing view':'off, looking down';
    F.planar=all||P.pitch<55; { const sd=F.stride||1; F.stride=all?1:sd===1?(P.camDist>330?2:1):sd===2?(P.camDist<280?1:P.camDist>810?4:2):(P.camDist<700?2:4); }   /* with a dead band, so the mesh does not flip at the border */
    F.shInt=all?[1,2,3,4]:dirty?[1,1,1,1]:moving?[1,2,3,4]:[2,8,8,8]; F.cloudEvery=all?1:(moving||P.dayRun?1:2); /* ground detail is one mode for the whole frame: on near the ground or zoomed in, faded out over a second when far (no ring sweeping across the land) */
    F.nearK=F.nearK??1; F.nearK+=(((P.camDist<320||agl<70)?1:0)-F.nearK)*Math.min(1,dtF*2.5); F.shaderLod=all?160:150*F.nearK*(F.bias<.5?.75:1); return F; },
  /* where the scene reads cloud shadows from: the cloud engine's baked map (slid by how far the wind has carried the clouds since it was drawn), or one baked here for the skybox */
  cloudShadowU(P,csR,L,HW2,ck,cwind){ const none={uCsT:{tex:FXR.refl.dummy2D().tex},uCsU:[0,0,0,0]}; if(P.cloudShadow<=0) return none;
    if(csR){ if(!CloudSurf.shOK||!CloudSurf.tSh) return none; const d=(cwind-CloudSurf.shWind)/(2*HW2*ck); return {uCsT:{tex:CloudSurf.tSh},uCsU:[1/(2*HW2),d*Math.cos(.336),d*Math.sin(.336),1]}; }
    if(!this.cshT) this.cshT=fbo(256,256); const sig=L.map(v=>v.toFixed(3)).join()+'|'+HW2; if(sig!==this.cshSig){ this.cshSig=sig; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); pass(this.p.csBake,{uSunL:L,uHalf:HW2},this.cshT); }
    return {uCsT:this.cshT,uCsU:[1/(2*HW2),0,0,1]}; },
  /* texture size level for this frame: three sizes by camera distance with a dead band between them; a change is faded in over time, one change at a time */
  texScale(P){ const now=performance.now(), SC=[1,.38,.15], up=[105,370], dn=[85,300], d=P.camDist; let T=this.tsc; if(!T) T=this.tsc={a:d<95?0:d<335?1:2,f:1,t:now}, T.b=T.a;
    const dt=Math.min(.1,(now-T.t)/1000); T.t=now; let lv=T.b; if(lv<2&&d>up[lv]) lv++; else if(lv>0&&d<dn[lv-1]) lv--;
    if(T.f>=1){ T.a=T.b; if(lv!==T.b){ T.b=lv; T.f=0; } } else T.f=Math.min(1,T.f+dt/.9);
    return [SC[T.a],SC[T.b],T.a===T.b?0:T.f*T.f*(3-2*T.f)]; },
  /* ---------- editing ---------- */
  hAt(x,z){ const N=GE_N, u=(x/this.S+.5)*N-.5, v=(z/this.S+.5)*N-.5, i=Math.max(0,Math.min(N-2,Math.floor(u))), j=Math.max(0,Math.min(N-2,Math.floor(v))), fx=clamp(u-i,0,1), fy=clamp(v-j,0,1), H=this.HW, a=H[j*N+i], b=H[j*N+i+1], c=H[(j+1)*N+i], d=H[(j+1)*N+i+1]; return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy; },
  pick(e){ if(!this.cam) return null; const c=this.cam, x=(e.x*2-1)*this.aspect, y=e.y*2-1, z=this.zf, rd=V3.nrm([c.f[0]*z+c.r[0]*x+c.u[0]*y,c.f[1]*z+c.r[1]*x+c.u[1]*y,c.f[2]*z+c.r[2]*x+c.u[2]*y]), ro=this.eye; let t=1, pt=0;
    for(let k=0;k<500&&t<5000;k++){ if(ro[1]+rd[1]*t<this.hAt(ro[0]+rd[0]*t,ro[2]+rd[2]*t)){ let a=pt, b=t; for(let i=0;i<8;i++){ const m=(a+b)/2; if(ro[1]+rd[1]*m<this.hAt(ro[0]+rd[0]*m,ro[2]+rd[2]*m)) b=m; else a=m; }
        const px=ro[0]+rd[0]*b, pz=ro[2]+rd[2]*b; return Math.abs(px)<this.S/2&&Math.abs(pz)<this.S/2?{x:px,z:pz}:null; } pt=t; t+=Math.max(.8,t*.02); } return null; },
  dab(ti,hit,P,first){ const N=GE_N, S=this.S, cell=S/N, R=P.brushR/cell, ci=(hit.x/S+.5)*N-.5, cj=(hit.z/S+.5)*N-.5, s=P.brushS, H=this.H, mat=GE_MATS.indexOf(P.paintMat);
    if(ti===18){ const d=this.draft; if(first||!d) this.draft={pts:[[hit.x,hit.z]]}; else { const l=d.pts[d.pts.length-1]; if(Math.hypot(hit.x-l[0],hit.z-l[1])>Math.max(4,P.roadW*.7)) d.pts.push([hit.x,hit.z]); } return; }
    if(ti===19){ const n0=this.roads.length; this.roads=this.roads.filter(r=>{ for(let k=0;k<r.n;k++) if(Math.hypot(r.pts[k*3]-hit.x,r.pts[k*3+1]-hit.z)<P.brushR) return false; return true; }); if(this.roads.length!==n0) this.roadMesh(); return; }
    if(ti===7||ti===8){ this.pour={x:hit.x,z:hit.z,r:Math.max(P.brushR*.6,cell*1.5),a:ti===7?s*2:-s*6,n:6}; this.wake(); return; }
    if(ti===5&&first) this.flatH=H[clamp(Math.round(cj),0,N-1)*N+clamp(Math.round(ci),0,N-1)];
    const rr=ti===9?1.6:R;
    for(let j=Math.max(2,Math.floor(cj-rr));j<=Math.min(N-3,Math.ceil(cj+rr));j++) for(let i=Math.max(2,Math.floor(ci-rr));i<=Math.min(N-3,Math.ceil(ci+rr));i++){ const d=Math.hypot(i-ci,j-cj)/rr; if(d>1) continue; const c=j*N+i, f=(1-d*d)*(1-d*d);
      if(ti===2) H[c]=Math.min(600,H[c]+s*.6*f); else if(ti===3) H[c]=Math.max(0,H[c]-s*.6*f);
      else if(ti===4) H[c]+=((H[c-1]+H[c+1]+H[c-N]+H[c+N])/4-H[c])*Math.min(1,f*s*.6); else if(ti===5) H[c]+=(this.flatH-H[c])*Math.min(1,f*s*.4);
      else if(ti===6){ if(d<.85+.3*(geH(i,j,5)-.5)){ this.ID[c]=mat; this.BIO[c]=0; } } else if(ti===20||ti===21) this.TO[c]+=(ti===20?1:-1)*f*s*1.2; else if(ti===22||ti===23) this.WO[c]=clamp(this.WO[c]+(ti===22?1:-1)*f*s*.05,-1,1); else if(ti===9) this.SRC[c]=1; else if(ti===10) this.SRC[c]=0;
      else if(ti>=11&&ti<=14){ const k=c*4+ti-11; this.PL[k]=Math.min(255,this.PL[k]+f*s*70); } else if(ti===15){ for(let k=0;k<4;k++){ this.PL[c*4+k]=Math.max(0,this.PL[c*4+k]-f*s*120); if(k<2) this.PL2[c*4+k]=Math.max(0,this.PL2[c*4+k]-f*s*120); } } else if(ti===16||ti===17){ const k=c*4+ti-16; this.PL2[k]=Math.min(255,this.PL2[k]+f*s*70); } }
    if(ti>=20){ this.dClim=this.time+.25; return; }
    if(ti>=11){ this.dPl=true; this.dScatter=this.time+.35; } else { this.dT=true; } },
  pointer(e,P){ const ti=GE_TOOLS.indexOf(P.tool);
    if(ti===0){ let o=P.orbit-e.dx*3; if(o>3.14) o-=6.28; if(o<-3.14) o+=6.28; P.orbit=o; P.pitch=clamp(P.pitch-e.dy*60,4,85); return ['orbit','pitch']; }
    if(ti===1){ if(!this.cam) return; const k=P.camDist*1.1, r=this.cam.r, a=P.orbit+this.ot, fx=-Math.sin(a), fz=-Math.cos(a); P.tx=clamp(P.tx-(r[0]*e.dx*this.aspect+fx*e.dy)*k,-900,900); P.tz=clamp(P.tz-(r[2]*e.dx*this.aspect+fz*e.dy)*k,-900,900); return ['tx','tz']; }
    const hit=this.pick(e); if(!hit) return; this.brush=[hit.x,hit.z,this.time]; this.dab(ti,hit,P,!!e.first); return []; },
  pointerUp(){ if(this.draft){ const d=this.draft, P=state.game_engine.fx; this.draft=null; if(d.pts.length>1&&this.H){ this.roadAdd(P,d.pts,Math.max(0,GE_ROADS.indexOf(P.roadType)),P.roadW,false); this.roadMesh(); this.dT=true; this.dPl=true; this.dScatter=this.time+.2; } }
    if(this.dScatter!=null) this.dScatter=Math.min(this.dScatter,this.time+.05); },
  /* ---------- map images ---------- */
  exportMap(P){ if(!this.H) return; const N=GE_N, cv=document.createElement('canvas'); cv.width=cv.height=N; const cx=cv.getContext('2d'), im=cx.createImageData(N,N), k=GE_IO.indexOf(P.ioMap);
    for(let i=0;i<N*N;i++){ let r,g,b; if(k===0) r=g=b=Math.round(clamp(this.H[i]/P.ioMax,0,1)*255); else if(k===1) [r,g,b]=GE_PAL[this.ID[i]]; else if(k===2){ r=this.PL[i*4]; g=this.PL[i*4+1]; b=this.PL[i*4+2]; } else if(k===3) r=g=b=this.PL[i*4+3]; else if(k===5){ r=this.PL2[i*4]; g=this.PL2[i*4+1]; b=0; } else r=g=b=this.SRC[i]>0?255:0;
      im.data[i*4]=r; im.data[i*4+1]=g; im.data[i*4+2]=b; im.data[i*4+3]=255; }
    cx.putImageData(im,0,0); cv.toBlob(bl=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(bl); a.download='terrain-'+['height','materials','plants','seaplants','springs','groundplants'][k]+'.png'; a.click(); }); },
  importMap(P){ const inp=document.createElement('input'); inp.type='file'; inp.accept='image/*,.r16,.raw'; inp.onchange=()=>{ const f=inp.files[0]; if(!f||!this.H) return;
      if(/\.(r16|raw)$/i.test(f.name)){ f.arrayBuffer().then(b=>this.importR16(P,new Uint16Array(b,0,b.byteLength>>1))); return; } const img=new Image();
      img.onload=()=>{ const N=GE_N, cv=document.createElement('canvas'); cv.width=cv.height=N; const cx=cv.getContext('2d'); cx.drawImage(img,0,0,N,N); const d=cx.getImageData(0,0,N,N).data, k=GE_IO.indexOf(P.ioMap);
        for(let i=0;i<N*N;i++){ const r=d[i*4], g=d[i*4+1], b=d[i*4+2];
          if(k===0) this.H[i]=(r*.299+g*.587+b*.114)/255*P.ioMax; else if(k===1){ let best=0, bd=1e9; GE_PAL.forEach((p,q)=>{ const dd=(p[0]-r)*(p[0]-r)+(p[1]-g)*(p[1]-g)+(p[2]-b)*(p[2]-b); if(dd<bd){ bd=dd; best=q; } }); this.ID[i]=best; }
          else if(k===2){ this.PL[i*4]=r; this.PL[i*4+1]=g; this.PL[i*4+2]=b; } else if(k===3) this.PL[i*4+3]=r; else if(k===5){ this.PL2[i*4]=r; this.PL2[i*4+1]=g; } else this.SRC[i]=r>127?1:0; }
        if(k===0){ this.composeT(P); this.rel=null; this.reliefBake(P); }   /* a new height map: the old world's fine relief no longer fits */
        this.dT=true; this.dPl=true; this.dScatter=this.time+.3; }; img.src=URL.createObjectURL(f); }; inp.click(); },
  /* A 16-bit raw height map (.r16: square, little-endian, the format terrain tools such as Terrabanana export). White = the "Height image" slider in metres above the base.
     The file's own detail is kept: the 256 grid takes its average, the relief map takes the rest. */
  importR16(P,U){ const N=GE_N, m=Math.round(Math.sqrt(U.length)); if(m<16||m*m!==U.length){ this.relInfo='that .r16 file is not a square 16-bit height map'; return; }
    const n=+P.reliefRes||1024, F=new Float32Array(m*m), k=P.ioMax/65535; for(let i=0;i<F.length;i++) F[i]=U[i]*k;
    const hi=m===n?F:(m>n&&m%n===0?TER.shrink(F,m,n):TER.resize(F,m,n)), low=TER.shrink(hi,n,N), base=P.baseWater?-P.oceanDepth:0; this.H.set(low); this.composeT(P);
    for(let i=0;i<hi.length;i++) hi[i]+=base; this.rel={n,hi,low:Float32Array.from(this.HW),wear:new Float32Array(n*n),dep:new Float32Array(n*n),drops:0,ms:0}; this.reliefBake(P); this.relInfo=`relief from ${m}\u00b2 height file`;
    this.dT=true; this.dPl=true; this.dScatter=this.time+.3; },
  /* ---------- rendering ---------- */
  sized(w,h){ if(this.ow===w&&this.oh===h) return; this.dispose(); this.g=FXR.gbuffer(w,h,[{fmt:FULL}]); this.skyF=fbo(w,h); this.finT=fbo(w,h);
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.finT.tex,0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.g.db); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.fin={fb,w,h,tex:this.finT.tex}; this.pl=FXR.refl.planar(Math.max(8,w>>1),Math.max(8,h>>1)); this.ow=w; this.oh=h; },
  dispose(){ this.csR=null; for(const k of ['g','skyF','finT','pl']) if(this[k]){ this[k].dispose(); this[k]=null; } if(this.fin){ gl.deleteFramebuffer(this.fin.fb); this.fin=null; } this.ow=0; },
  mats(P){ const MA=[], MB=[], ro=GE_LAYERS.map(l=>l[5]); for(let i=0;i<GE_NL;i++){ const tile=Math.max(.2,(this.tx.tile[i]||1.5)*P.texScale*(GE_LAYERS[i][6]||1)); MA.push(...(GE_LAYERS[i][7]||[1,1,1]),ro[i]); MB.push((this.tx.depth[i]||.05)*tile,this.tx.fix[i]?0:1,0,1/tile); }   /* MB.x = relief depth in metres (for parallax), MB.a = 1 / tile size */
    return {uMA:{v4:MA},uMB:{v4:MB},uPal:{v4:GE_PAL.flatMap(p=>[...p.map(v=>Math.pow(v/255,2.2)),1])}}; },
  /* terrain textures: one layer per material id, generated by the Parallax Texture Generator library (tileable albedo + height), one per frame */
  /* Each layer is a full material set from the library: albedo with cavities darkened + height (array 1), normal map + roughness + occlusion (array 2) */
  texStep(P){ const res=+P.texRes||256, X=this.tx;
    if(X.res!==res){ const mk=(old,fill)=>{ if(old) gl.deleteTexture(old); const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.log2(res)+1,gl.RGBA8,res,res,GE_NL);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); { const ax=gl.getExtension('EXT_texture_filter_anisotropic'); if(ax) gl.texParameterf(gl.TEXTURE_2D_ARRAY,ax.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }   /* anisotropic filtering: ground and road seen at a low angle stay sharp instead of dropping to a blurred mip level */ gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
        const b=new Uint8Array(res*res*4); for(let L=0;L<GE_NL;L++){ const f=fill(L); for(let i=0;i<res*res;i++){ b[i*4]=f[0]; b[i*4+1]=f[1]; b[i*4+2]=f[2]; b[i*4+3]=f[3]; } gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,L,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,b); } gl.generateMipmap(gl.TEXTURE_2D_ARRAY); return t; };
      const flat=GE_PAL.map((c,k)=>k?c.map(v=>v*.8):[90,130,60]); this.matT=mk(this.matT,L=>[...flat[L],128]); this.matT2=mk(this.matT2,L=>[128,128,210,255]); X.res=res; X.sig=[]; X.queue=[]; }
    for(const id of [2,1,7,16,24,4,25,3,6,8,9,10,5,13,12,11,14,17,20,21,22,23,18,19,15]){ const name=P[GE_SLOTS[id]]; if(X.sig[id]!==name){ X.sig[id]=name; X.queue=X.queue.filter(j=>j.id!==id); X.queue.push({id,name}); } }   /* the layers seen first are made first */
    if(!X.queue.length) return false; const job=X.queue.shift(), m=PTG.META.find(q=>q.name===job.name)||PTG.META.find(q=>q.id==='lawn');
    try{ const n=res*res, M=PTG.gen(m.id,res,7+job.id), R=PTG.post(M.h,res,m.look.depth||.05), b=new Uint8ClampedArray(n*4), b2=new Uint8ClampedArray(n*4);
      for(let i=0;i<n;i++){ const oc=R.occ[i]*2.2, k=(1-Math.min(.4,oc*.7))*255; b[i*4]=M.alb[i*3]*k; b[i*4+1]=M.alb[i*3+1]*k; b[i*4+2]=M.alb[i*3+2]*k; b[i*4+3]=M.h[i]*255;
        b2[i*4]=R.nrm[i*4]; b2[i*4+1]=255-R.nrm[i*4+1]; b2[i*4+2]=M.r[i]*255; b2[i*4+3]=(1-Math.min(1,oc))*255; }   /* the library's normal map has +y up the image; here +v is world +z */
      const up=(t,d,L)=>{ gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); const u8=new Uint8Array(d.buffer); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,L,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,u8); if(L===2) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,u8); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); };
      up(this.matT,b,job.id); up(this.matT2,b2,job.id); X.tile[job.id]=m.look.tile||1.5; X.depth[job.id]=m.look.depth||.05; X.fix[job.id]=(m.g<=3||GE_OBJ.includes(m.id))?1:0; if(job.id===2){ X.tile[0]=X.tile[2]; X.depth[0]=X.depth[2]; X.fix[0]=X.fix[2]; } }catch(e){ console.warn('texture',job.name,e); }
    return true; },
  render(out,P,t){ this.pm0(); if(!this.H) this.build(P); P=this.playView(P); const N=GE_N, D=Math.PI/180, rsc=(this.pf&&this.pf.rs)||1, w=Math.max(64,Math.round(out.w*rsc)), h=Math.max(64,Math.round(out.h*rsc)), RF=FXR.refl, mix3=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k); this.sized(w,h);
    /* sun, moon and sky colours from the time of day */
    const C=csCelestial(P.hour), sunUp=C.sunEl>-.06, L=sunUp?C.sun:C.moon, se=Math.sin(C.sunEl), day=geSS(-.1,.3,se), dusk=clamp(1-Math.abs(se-.06)*5,0,1)*(sunUp?1:.3);
    const sunC=sunUp?mix3([1,.42,.18],[1,.96,.9],geSS(0,.35,se)).map(v=>v*2.7*geSS(-.03,.12,se)):[.1,.12,.2];
    const skyT=mix3([.002,.004,.012],[.1,.24,.62],day), skyH=mix3(mix3([.018,.022,.045],[.55,.68,.88],day),[.95,.5,.28],dusk*.75), gnd=mix3([.01,.01,.012],[.1,.1,.09],day), cloud=mix3(mix3([.03,.035,.06],[1.1,1.1,1.15],day),[1,.6,.45],dusk*.7);
    const ambS=mix3(skyT,skyH,.4).map(v=>v*1.1+.004), ambG=gnd.map(v=>v*1.6+.002), fogC=mix3(skyH,skyT,.2);
    /* camera */
    const kP=geSS(600,4000,P.camDist)*(1-geSS(40000,90000,P.camDist)), a=P.orbit+this.ot, el=Math.max(P.pitch,P.pitch+(72-P.pitch)*kP)*D,   /* between ground and globe the camera is held looking down, so the hand-over at the horizon is not in view */ ta=[P.tx,Math.max(this.hAt(P.tx,P.tz),this.sea>-1e3?0:-1e4)+2,P.tz]; let eye=[ta[0]+Math.sin(a)*Math.cos(el)*P.camDist,ta[1]+Math.sin(el)*P.camDist,ta[2]+Math.cos(a)*Math.cos(el)*P.camDist];
    const gh=Math.max(this.hAt(eye[0],eye[2]),this.sea>-1e3?0:-1e4)+2.5; if(eye[1]<gh) eye[1]=gh; this.playCam(P,eye,ta);
    const fov=P.fov*D, aspect=w/h, zoom=1/Math.tan(fov/2), PN=this.planetCam(P,eye,ta,a,el);   /* the same camera placed on the planet; null when the world is flat */
    let V, cam; if(PN){ V=M4.look(PN.eyeB,PN.taB,PN.upB); eye=PN.eye; cam=PN.cam; }   /* from here on eye and cam are in map coordinates (shading, culling, shadows); the view matrix is on the planet */
    else { V=M4.look(eye,ta,this.camUp||[0,1,0]); cam=this.camUp?(()=>{ const f=V3.nrm(V3.sub(ta,eye)), r=V3.nrm(V3.crs(f,this.camUp)); return {ro:eye,f,r,u:V3.crs(r,f)}; })():camBasis(eye,ta); }
    const alt=PN?PN.alt:0, Rp=PN?PN.R:0, volK=PN?1-geSS(Math.min(6000,.06*Rp),Math.min(15000,.15*Rp),alt):1, AT=PN?this.atmoParams(P):null, atmK=PN?geSS(.7*AT.HR,3*AT.HR,alt):0, geoOn=!PN||PN.dist0<Math.max(30000,this.S*25), geoK=!PN?1:!geoOn?0:PN.dist0<8000?1:.5;   /* geoK: 1 = the island's geometry covers it, .5 = drawn but small (the planet pass paints a copy under it), 0 = painted only */   /* high up: the cloud engine hands over to the planet's cloud layer, the sky to space, the island's geometry to its painted copy */
    const agl0=eye[1]-Math.max(this.hAt(eye[0],eye[2]),this.baseWater?0:-1e4), zn=clamp(Math.min(agl0,P.camDist)*.06,.3,30), zf=Math.max((P.sky===GE_SKY[0]&&CloudSurf.ok)?Math.min(250000,5.6/(Math.max(P.fog,.12)*.0012)+4000):250000,PN&&geoOn?PN.dist0+this.S*2:0),   /* far enough to hold the whole island however far back the camera is (otherwise it is clipped away) */ Pm=M4.persp(fov,aspect,zn,zf), VP=M4.mul(Pm,V); this.cam=cam; this.eye=eye; this.zf=zoom; this.aspect=aspect; this.sunL=L; const F=this.director(P,eye); F.draws=0;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    /* sky: procedural cubemap (skybox, and reflection fallback); optional volumetric clouds drawn by the Cloud Lab engine */
    const envU={uSunL:L,uSunC:sunC,uSkyT:skyT,uSkyH:skyH,uGnd:gnd,uCloud:cloud,uEnv:{i:sunUp?0:2}}, sig=JSON.stringify(envU);
    if(P.sky===GE_SKY[2]) this.atmSky(P,L,gnd); else if(sig!==this.envSig){ this.envSig=sig; for(let i=0;i<6;i++){ const b=RF.faceBasis(i); pass(this.p.skyGen,{...envU,uRo:[0,0,0],uF:b.f,uR:b.r,uU:b.u,uAspect:1,uZoom:1},this.sky.faces[i]); } this.sky.mip(); }
    let skyMode=1, csR=null; const HW2=Math.max(1800,this.S*2.5), ck=P.cloudScale*420/this.S,   /* the cloud layer keeps its height relative to the world, so a bigger island does not put the camera inside it */  cwind=this.time*30, wk=P.windSpeed/10; if(P.sky===GE_SKY[0]&&volK>.002){ if(!CloudLab3D._ready){ CloudLab3D.init(); CloudLab3D._ready=true; } CloudSurf.init();
      if(CloudSurf.ok){ const skip=!!this.csR&&F.cloudEvery>1&&this.frameN%F.cloudEvery!==0; F.csSkip=skip; const r=skip?this.csR:CloudSurf.render({x:eye[0]*ck,z:eye[2]*ck,alt:P.cloudRise?Math.max(eye[1],0)*ck+60:60+1150*(1-Math.exp(-Math.max(eye[1],0)*ck/1150)),B:{f:cam.f,r:cam.r,u:cam.u},fov:aspect>=1?fov:2*Math.atan(Math.tan(fov/2)*aspect)},{cov:P.coverage,hour:P.hour,ev:0,qv:{Low:0,Medium:1,High:2}[P.cloudQ]??0,layers:false,ground:0,time:this.time,wind:cwind,windDir:.336,dt:this.lastDt||.016,grade:false,teleport:!this.csWarm,temporalMin:.06,scale:0,steps:P.cloudMarch,shadow:(P.cloudShadow>0&&(this.frameN%6===0||P.dayRun||this.shSig!==(this.shSig=[P.hour,P.coverage,ck,HW2].join('|'))))?{res:384,half:HW2*ck,alt:60}:null,base:1400,top:9400,K:{},tint:{ground:[.18,.42,.55]}});
        this.csWarm=true; csR=this.csR=r; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); if(!skip) pass(CloudLab3D.out,{uS:{tex:r.hdr},uM:{tex:r.meter},uMode:0,uNight:r.night,uDeep:r.deep,uWB:r.wb,uEV:0,uTM:0,uPE:1},this.skyF); skyMode=0; } }
    this.pm('clouds (volumetric sky)');
    /* cascaded shadow maps: terrain + plants */
    const NC=Math.round(P.cascades), csm=FXR.cascades({eye,cam,fov,aspect,near:1,far:P.shadowFar,count:NC,sunL:L,res:1024}), stride=Math.max(P.meshRes==='Half (128)'?2:1,F.stride), M=Math.floor((N-1)/stride), nV=M*M*6, view=GE_VIEWS.indexOf(P.view), fin=view===0||view===7;
    const G0=()=>({uT:this.T,uW:this.W.read,uN:{i:N},uS:this.S,uFar:PN?1:500,uTime:this.time,uWaveH:P.waveH*wk,uWaveL:P.waveL,uWind:P.wind*D,uWindK:wk,uShoreF:P.shoreFoam});
    const plants=(depth,U2,refl)=>{ if(!P.plants) return; const prog=depth?this.p.pDepth:this.p.plant; use(prog,U2); const u=prog.u;
      for(const s of this.veg.sets){ if((depth&&!s.shadow)||(refl&&!s.refl)) continue; for(const va of s.vars) for(const li of depth?[2]:[0,1]){ const n=va.bk[li].n; if(!n) continue; gl.uniform1f(u.uWindK,li===0?wk:0);   /* only the near mesh sways */ for(const pt of va.draw[li]){ gl.uniform1i(u.uMode,pt.mode); if(pt.tex){ gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,pt.tex); gl.uniform1i(u.uTex,15); }
            if(pt.mode===1&&!depth&&F.cull){ gl.enable(gl.CULL_FACE); gl.cullFace(refl?gl.FRONT:gl.BACK); } else gl.disable(gl.CULL_FACE);
            gl.bindVertexArray(pt.vao); gl.drawElementsInstanced(gl.TRIANGLES,pt.count,gl.UNSIGNED_INT,0,n); F.draws++; } } }
      if(!depth){ const sp=this.p.pSprite; let on=false; for(const s of this.veg.sets) for(const va of s.vars){ const n=va.bk[3]?va.bk[3].n:0; if(!n||!va.spr) continue; if(!on){ use(sp,U2); on=true; gl.disable(gl.CULL_FACE); }
          gl.uniform2f(sp.u.uSpr,va.spr.r,va.spr.h); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,va.spr.tex); gl.uniform1i(sp.u.uTex,15); gl.bindVertexArray(va.draw[3][0].vao); gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_INT,0,n); F.draws++; } }
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVAO); gl.activeTexture(gl.TEXTURE0); };
    const visM=this.bucketsVis(FXR.planes(VP),0);   /* which of the 256 ground buckets the camera can see: terrain, water and plants all use it */
    if(geoOn) this.vegCull(P,eye,VP,F);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.atlas.fb); gl.viewport(0,0,2048,2048); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.SCISSOR_TEST); if(!this.shC) this.shC=[]; F.shDrawn=0;
    for(let i=0;i<NC&&geoOn;i++){ const iv=F.shInt[i]; if(this.shC[i]&&iv>1&&(this.frameN+i)%iv!==0) continue;   /* cached cascade: keep the matrix it was drawn with */
      this.shC[i]=csm.mats[i]; this.atlas.tile(i); gl.scissor((i%2)*1024,(i>>1)*1024,1024,1024); gl.clear(gl.DEPTH_BUFFER_BIT); const ss=F.stride>=2?4:2, M2=Math.floor((N-1)/ss);
      use(this.p.tDepth,{...G0(),uVP:csm.mats[i],uStride:{i:ss},uBendR:0}); gl.bindVertexArray(emptyVAO); { const spl=FXR.planes(csm.mats[i]); this.gridDraw(ss,this.bucketsVis(spl,1)); plants(true,{uVP:csm.mats[i],uTime:this.time,uWindK:wk,uWind:P.wind*D},false); this.objDraw(true,{uVP:csm.mats[i]},spl); } F.shDrawn++; }
    gl.disable(gl.SCISSOR_TEST); this.shDirty=false; this.pm('sun shadow cascades');
    const bt=this.time-this.brush[2], ID4=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    const U={...G0(),...this.spotU(P),uWx:{tex:csR?CloudSurf.tWeather:RF.dummy2D().tex},uCSp:[ck,P.cloudShadow,P.coverage],...this.cloudShadowU(P,csR,L,HW2,ck,cwind),uCSo:[cwind*Math.cos(.336),cwind*Math.sin(.336)],...this.mats(P),...FXR.csmU(this.atlas,{mats:this.shC,splits:csm.splits},NC,P.pcf,ID4),uLodD:F.shaderLod,uTS:this.texScale(P),uSw:[clamp((P.waveH*wk*1.7+.1+.12*wk)*P.swash,0,3.5),5+P.waveL/12,Math.cos(P.wind*D),Math.sin(P.wind*D)],uSh:this.Sh.read,uStride:{i:stride},uEye:eye,uCamF:cam.f,uCR:cam.r,uCU:cam.u,uAspect:aspect,uZoom:zoom,uSunL:L,uSunC:sunC,uAmbS:ambS,uAmbG:ambG,uFogC:fogC,uFog:P.fog*.0012*(1-atmK),uFogH:PN?P.hazeH:0,uBendR:Rp,
      uSea:0,uSeaOn:this.baseWater?1:0,uBias:P.bias,uExp:P.exposure,uSkyF:this.skyF,uSkyMode:{i:skyMode},uBeachH:P.beachH,uRockS:P.rockSlope,uRel:{tex:this.relT},uRelM:{tex:this.relMT},uRelK:P.relief,uRelO:P.occlusion,uRelS:P.scree,uSnowH:P.snowH,uBlend:P.blend,uBlendN:P.blendN,uSteep:{i:P.steepRock?1:0},uHB:P.texBlend,uBump:P.texBump,uNrm:P.texNormal,uPar:P.parallax,uWetI:P.wet,uCaust:P.caustics,
      uView:{i:view},uBrush:[this.brush[0],this.brush[1],P.brushR,clamp(1.6-bt,0,1)],uPlants:{tex:this.plT},uPlants2:{tex:this.plT2},uClip:{i:0},uClipY:0,uVP:VP,uBake:{i:0},uMac:{tex:RF.dummy2D().tex},uMacD:[0,1,0],uGB:[.35,0]};
    this.macTick(P,U,fin); this.wxApply(P,U);   /* weather: haze and a dimmer sun */
    const world=(U2,refl)=>{ use(this.p.terrain,U2); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT); gl.uniform1i(this.p.terrain.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT2); gl.uniform1i(this.p.terrain.u.uMat2,13); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(emptyVAO); this.gridDraw(stride,refl?this.bucketsVis(FXR.planes(U2.uVP),2):visM); gl.depthMask(true); if(fin) plants(false,U2,refl); };
    this.pm('setup, ground bake');
    /* planar reflection of the land on the sea: the world through a camera mirrored at sea level, clipped at the surface */
    const usePl=fin&&P.planar&&this.baseWater&&F.planar&&geoOn;
    if(usePl){ const n=[0,1,0], Rm=RF.mirror(n,0), VR=M4.mul(V,Rm), PV=RF.oblique(Pm,RF.planeView(VR,n,[0,.02,0])); target(this.pl); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      world({...U,uVP:M4.mul(PV,VR),uEye:RF.mirrorPoint(eye,n,0),uClip:{i:1},uClipY:.03,uBrush:[0,0,1,0]},true); }
    this.pm('water reflection (planar)');
    /* main pass: sky, terrain, plants → colour + view distance, with depth */
    const g=this.g; gl.disable(gl.DEPTH_TEST);
    if(PN){ target(g); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); this.planetDraw(P,U,{...PN,volK:csR?volK:0,clFar:Math.max(6000,4*alt),geo:geoK,shellH:2200/ck,bandK:geSS(300,1500,alt),atmK,usePl,wk,refD:V3.nrm([cam.f[0]*zoom+cam.u[0]*.7,cam.f[1]*zoom+cam.u[1]*.7,cam.f[2]*zoom+cam.u[2]*.7])},g); }
        this.pm('planet, misc'); if(!PN){ if(skyMode===0) pass(this.p.bgTex,{uS:this.skyF},g); else { use(this.p.bgCube,FXR.camU(eye,cam,zoom,aspect)); RF.bindCube(this.p.bgCube,'uSkyCube',this.sky.tex,8); target(g); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); } }
    this.pm('sky'); target(g); gl.enable(gl.DEPTH_TEST); if(!PN) gl.clear(gl.DEPTH_BUFFER_BIT);
    if(F.prepass&&geoOn){ gl.colorMask(false,false,false,false); use(this.p.tDepth,{...G0(),uVP:VP,uStride:{i:stride},uBendR:Rp}); gl.bindVertexArray(emptyVAO); this.gridDraw(stride,visM); gl.colorMask(true,true,true,true); gl.depthMask(false); }   /* depth first: the heavy terrain shader then runs once per visible pixel */
    if(geoOn){ world(U,false); if(fin){ this.drawRoads(U); this.rootsDraw(P,U); this.objDraw(false,U,FXR.planes(VP)); } }
    this.pm('terrain, plants, objects');
    /* water: one mesh for sea, lakes, rivers and falls, drawn over a copy of the scene it refracts */
    gl.disable(gl.DEPTH_TEST);
    if(fin){ pass(PP.blit,{uSrc:g.T[0]},this.fin); if(geoOn){ gl.enable(gl.DEPTH_TEST);
      use(this.p.water,{...U,uScene:g.T[0],uPl:{tex:this.pl.tex},uPlanar:usePl?1:0,uRes:[w,h],uRefD:V3.nrm([cam.f[0]*zoom+cam.u[0]*.7,cam.f[1]*zoom+cam.u[1]*.7,cam.f[2]*zoom+cam.u[2]*.7]),uWCol:hex2lin(P.waterCol),uAbs:P.absorb,uFoamI:P.foam,uFoamV:P.foamSpeed,uRefr:P.refract}); RF.bindCube(this.p.water,'uSkyCube',this.sky.tex,12);
      target(this.fin); gl.bindVertexArray(emptyVAO); this.gridDraw(stride,visM,true); gl.bindVertexArray(quadVAO); this.orbDraw(P,U); this.wxDraw(P,U,VP); } gl.disable(gl.DEPTH_TEST); this.pm('water, effect object'); if(geoK===1) this.lightsDraw(P,U,eye,cam,zoom,aspect,w,h);   /* light shafts and the spot light's beam */
      this.pm('light shafts, spot beam'); let scT=this.fin; if(PN&&atmK>.001) scT=this.atmoDraw(P,{...PN,atmK,zoom,aspect},this.fin,g);   /* the air, over everything */
      this.pm('atmosphere'); const FL=this.flareU(P,PN?PN.camB:cam,zoom,aspect,PN?[2.85,2.78,2.62]:sunC);
      if(geoK!==1) this.lxOn=0; use(this.p.final,{...FXR.camU(eye,cam,zoom,aspect),...this.lxU(),uScene:scT,uFl:FL.u,uFlC:FL.c,uCl:{tex:csR?CloudSurf.tHist[CloudSurf.hi]:RF.dummy2D().tex},uM:{tex:csR?csR.meter:RF.dummy2D().tex},uSky:csR?this.skyF:{tex:RF.dummy2D().tex},uLens:[P.dof,P.dofFocus,this.pcamPrev?P.motionBlur:0,P.chroma],uPRo:(this.pcamPrev||cam).ro,uPF:(this.pcamPrev||cam).f,uPR:(this.pcamPrev||cam).r,uPU:(this.pcamPrev||cam).u,uFade:csR?Math.max(P.fog,.12)*.0012*(1-geSS(1500,4000,alt)):0,uClK:[volK,PN?Math.max(6000,4*alt):1e9],uPx:[1/w,1/h],uSlab:[1340/ck,9340/ck,csR&&P.cloudRise?1:0,P.aa?1:0],uNight:csR?csR.night:0,uDeep:csR?csR.deep:0,uWB:csR?csR.wb:0,uDF:P.distFog>0?[(P.distFog+Math.max(agl0,0)*12)*.3,P.distFog+Math.max(agl0,0)*12]:[0,0],uFogSky:csR?1:0}); RF.bindCube(this.p.final,'uSkyCube',this.sky.tex,12); gl.activeTexture(gl.TEXTURE0); target(out); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); }
    else pass(PP.blit,{uSrc:g.T[0]},out);
    this.pcamPrev={ro:eye.slice(),f:cam.f,r:cam.r,u:cam.u};
    const vc=this.veg.cnt; this.planetInfo=PN?`planet ${P.planetR} km, camera ${alt<2000?Math.round(alt)+' m':(alt/1000).toFixed(1)+' km'} up${geoOn?'':', island painted (too far for its geometry)'}${volK<1&&volK>0?', clouds handing over':''}`:''; this.stat=`water: ${this.state} \u00b7 ${this.simPasses} sim passes/frame \u00b7 ${this.veg.queue.length?'growing plants '+(this.veg.total-this.veg.queue.length)+'/'+this.veg.total:(vc[0]+vc[1])+' trees, '+vc[2]+' bushes, '+vc[3]+' sea plants, '+vc[4]+' grass clumps'} · ${NC} cascades · ${skyMode===0?'volumetric clouds':'skybox'}`;
    this.pm('final pass'); this.pmEnd(); if(GE_WX[P.weather]) this.stat+=' || weather '+P.weather+' \u00b7 '+(this.wxN||0)+' particles'; if(this.prof&&this.prof.res) this.stat+=' || pass times (ms, '+this.prof.n+' frames): '+this.prof.res; if(P.perfHud&&F.st){ const t=F.st, w=F.why; this.stat+=` || perf ${P.perf.split(' ')[0]} ${Math.round(F.fps)} fps \u00b7 frustum ${F.frustum?'on':'off'} \u00b7 occlusion ${w.occl||(F.occl?'on':'off')} \u00b7 depth pre-pass ${w.pre||(F.prepass?'on':'off')} \u00b7 sea mirror ${F.planar?'on':'off'} \u00b7 terrain mesh 1/${F.stride} \u00b7 shadows ${F.shDrawn}/${NC} redrawn \u00b7 clouds ${F.csSkip?'reused':'drawn'} \u00b7 detail ${Math.round(F.bias*100)}% | chunks ${t.chVis} seen, ${t.chFr} outside view, ${t.chOcc} hidden | plants ${t.near} near, ${t.far} far, ${t.spr||0} sprites, ${t.culled} skipped, ${F.draws} draws`; } },
  /* where the sun is on screen, for the lens flare (and the god rays): on the planet the view is the planet camera's */
  flareU(P,cb,zoom,aspect,sc){ const L=this.sunL||[0,1,0], z=V3.dot(L,cb.f), st=Math.max(0,GE_FLARES.indexOf(P.flare)), m=Math.max(sc[0],sc[1],sc[2],1e-3);
    return {u:[z>.02?st:0,P.flareI??1,z>.02?V3.dot(L,cb.r)/z*zoom/aspect*.5+.5:-9,z>.02?V3.dot(L,cb.u)/z*zoom*.5+.5:-9],c:sc.map(v=>v/m)}; },
  light(){ if(!this.cam||!this.sunL) return [.5,.7]; if(this.pcam){ const b=this.pcam.camB, z=V3.dot(this.sunL,b.f); if(z<=.01) return [.5,-4]; return [V3.dot(this.sunL,b.r)/z*(this.zf||2)/(this.aspect||1)*.5+.5,V3.dot(this.sunL,b.u)/z*(this.zf||2)*.5+.5]; } const r=this.cam.ro; return camProject(this.cam,[r[0]+this.sunL[0]*1e5,r[1]+this.sunL[1]*1e5,r[2]+this.sunL[2]*1e5],this.zf||2); },
  hud(){ return this.stat||''; }
});
RenderLab.name='Render Lab (city sandbox)'; CATEGORIES['Light & Shadow'].push('renderlab');
CREDITS[0][1].push(['Game Engine erosion and relief maps','The order of work (erode, then measure wear, deposit, flow and occlusion and paint rock, scree and soil from those maps) follows Terrabanana by xikhar. No code or textures of it are used: the rain erosion is our own version of Hans Beyer\u2019s particle method, with talus slides and D8 flow.','https://github.com/xikhar/terrabanana','Game Engine']);
CREDITS[0][1].push(['Game Engine plants and textures','Trees, bushes, grass and sea plants are grown by DynamicPlants; terrain textures come from the Parallax Texture Generator material library. Both by dstewart3919, bundled unchanged.','https://github.com/dstewart3919/dstewart3919.github.io','Game Engine']);
CREDITS[0][1].push(['Game Engine','Terrain editor built from FX Lab parts: Cloud Surfing sky (Aurélien / Lumaris, MIT), FXR cascaded shadows and planar reflection. Water: shallow-water "virtual pipes" simulation after Mei, Decaudin and Hu, "Fast Hydraulic Erosion Simulation and Visualization on GPU" (2007), written for FX Lab; flow-map shading after Valve (Vlachos, 2010).','https://inria.hal.science/inria-00402079/document','Game Engine']);
