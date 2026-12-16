/* Predator Engine · terrain · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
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
  /* pass 'terrain, plants, objects' (terrain) */
  passWorld(X){ const {P,PN,Rp,geoOn,VP,F,stride,fin,G0,visM,LV,BL,U,world,g}=X; target(g); gl.enable(gl.DEPTH_TEST); if(!PN) gl.clear(gl.DEPTH_BUFFER_BIT);
    if(F.prepass&&geoOn&&P.onTerrain!==false){ gl.colorMask(false,false,false,false); geUse(this.p.tDepth,{...G0(),uVP:VP,uStride:{i:stride},uBendR:Rp,uBL:{u4:BL}}); gl.bindVertexArray(emptyVAO); this.gridDraw(stride,visM,false,LV?this.p.tDepth:null,LV); gl.colorMask(true,true,true,true); gl.depthMask(false); }   /* depth first: the heavy terrain shader then runs once per visible pixel */
    if(geoOn){ world(U,false); if(fin){ if(P.onRoads!==false) this.drawRoads(U); this.rootsDraw(P,U); if(P.onObjects!==false) this.objDraw(false,U,FXR.planes(VP)); this.propsDraw(P,U,false); } }
    this.pm('terrain, plants, objects'); }
});
