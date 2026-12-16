/* Predator Engine · terrain · from ge_world.js (split by system in v99) */
/* GAME ENGINE 2/5 — world generation: erosion, coast, relief maps, baked ground texture, climate, biomes, roads. */
Object.assign(GameEngine,{
  /* ---------- world generation ---------- */
  /* rain erosion: droplets run downhill, cut gullies where they speed up and drop silt where they slow (after Hans Beyer / Sebastian Lague) */
  erode(E,size,seed,count){ const N=GE_N, cs=size/N; let rs=(seed*9301+49297)>>>0; const rnd=()=>{ rs=(Math.imul(rs,1664525)+1013904223)>>>0; return rs/4294967296; };
    for(let d=0;d<count;d++){ let x=3+rnd()*(N-7), y=3+rnd()*(N-7), dx=0, dy=0, sp=1, wt=1, sed=0;
      for(let l=0;l<56;l++){ const xi=x|0, yi=y|0, c=yi*N+xi, fx=x-xi, fy=y-yi, a=E[c], b=E[c+1], g=E[c+N], q=E[c+N+1], h=a*(1-fx)*(1-fy)+b*fx*(1-fy)+g*(1-fx)*fy+q*fx*fy; if(h<3) break;   /* rain stops cutting on the coastal flat */
        dx=dx*.15-((b-a)*(1-fy)+(q-g)*fy)*.85; dy=dy*.15-((g-a)*(1-fx)+(q-b)*fx)*.85; const ln=Math.hypot(dx,dy); if(ln<1e-7) break; dx/=ln; dy/=ln; x+=dx; y+=dy; if(x<3||y<3||x>N-4||y>N-4) break;
        const xj=x|0, yj=y|0, c2=yj*N+xj, ux=x-xj, uy=y-yj, dh=(E[c2]*(1-ux)*(1-uy)+E[c2+1]*ux*(1-uy)+E[c2+N]*(1-ux)*uy+E[c2+N+1]*ux*uy-h)/cs, cap=Math.max(-dh*sp*wt*4,.01); let m;
        if(sed>cap||dh>0){ m=dh>0?Math.min(dh,sed):(sed-cap)*.25; sed-=m; } else { m=-Math.min((cap-sed)*.045,-dh); sed-=m; }
        m*=cs; E[c]+=m*(1-fx)*(1-fy); E[c+1]+=m*fx*(1-fy); E[c+N]+=m*(1-fx)*fy; E[c+N+1]+=m*fx*fy; sp=Math.sqrt(Math.max(sp*sp-dh*4,.01)); wt*=.985; } }
    for(let k=0;k<2;k++){ const B=new Float32Array(E); for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){ const c=j*N+i; E[c]=B[c]*.4+(B[c-1]+B[c+1]+B[c-N]+B[c+N])*.15; } }
    for(let k=0;k<8;k++){ const B=new Float32Array(E); for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){ const c=j*N+i, e=B[c]; if(e>-4&&e<11) E[c]=e+((B[c-1]+B[c+1]+B[c-N]+B[c+N])*.25-e)*.8*(1-geSS(4.5,11,e)); } } },
  /* The waterline: after erosion, banks and road works, the ground within a few metres of sea level is relaxed into an even ramp (not the rock banks, which are meant to be steep,
     and not river mouths). On a 3.5 m grid any bump there shows as a sawtooth where the flat sea cuts it; a smooth ramp gives a smooth shoreline for the waves to run up. */
  coastFinish(P){ if(!P.baseWater||!this.H) return; const N=GE_N, D=P.oceanDepth, H=this.H, RC=this.RC, RD=this.RD;
    for(let it=0;it<18;it++){ const B=Float32Array.from(H); for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i, e=B[c]-D; if(e<-3.4||e>4.2||(RC&&RC[c]>.3)||(RD&&RD[c]<3)||(this.RM&&this.RM[c])) continue;
        H[c]=B[c]+((B[c-1]+B[c+1]+B[c-N]+B[c+N])*.2+(B[c-N-1]+B[c-N+1]+B[c+N-1]+B[c+N+1])*.05-B[c])*.9*(1-geSS(2.2,3.8,Math.abs(e-.4))); } } },
  /* ---------- erosion and fine relief ---------- */
  /* The land is worn on a grid four times finer than the one the engine simulates and draws (1024 against 256). The finer grid is rained on and its loose slopes slide (TER, after the
     order of work in Terrabanana); its average goes back to the 256 grid, and what the 256 grid cannot hold is kept as a relief map: the extra slope for the shading, shade in hollows,
     and where ground was worn, laid down or drained. E = heights in metres on the 256 grid (changed in place); old = drops for the old soft erosion when the new one is off. */
  erodeHi(P,E,seed,old,floor){ const N=GE_N; if(!(P.erosion>0)){ if(old) this.erode(E,P.span,seed,old); return; }
    const t0=performance.now(), n=+P.reliefRes||1024; let h=Float32Array.from(E), m=N, wear=new Float32Array(N*N), dep=new Float32Array(N*N), drops=0, lo=1e30, top=-1e30; for(let c=0;c<h.length;c++){ const e=h[c]; if(e<lo) lo=e; if(e>top) top=e; }
    /* the same rain at each scale in turn, so the land drains the way real ground does: valleys on the 256 grid, gullies running into them on the 512, rills on the 1024 */
    for(let lv=N;lv<=n;lv*=2){ if(lv>m){ const f=lv/m; h=TER.blur(TER.resize(h,m,lv),lv,f*.6); m=lv;   /* a smooth finer copy: no creases for the rain to follow */
        const a1=lv===n?2.2:1.2, a2=lv===n?.8:0; for(let j=0;j<lv;j++) for(let i=0;i<lv;i++){ const c=j*lv+i, e=h[c]; if(e>floor){ const u=(i+.5)/lv*2-1, v=(j+.5)/lv*2-1, k=geSS(floor,floor+14,e); h[c]=e+k*((geFbm(u*lv/44+3,v*lv/44+7,seed+31+lv,3)-.4375)*a1+(a2?(geFbm(u*61+1,v*61+5,seed+32,2)-.375)*a2:0)); } } }   /* ground too fine for the coarser grid, for the rain to branch on */
      const d=Math.round(400000*P.erosion*(lv/1024)*(lv/1024)*(lv===N?8:lv===2*N?2.5:1)),   /* most of the work goes into the coarse grid, where it becomes real valleys in the mesh */
        maps=TER.rain(h,lv,{drops:d,seed:seed+lv,relief:top-lo,floor}); drops+=d;
      TER.talus(h,lv,Math.tan(P.talus*Math.PI/180)*P.span/lv,Math.round(40*P.thermal),maps.deposit,floor); if(lv===n){ wear=maps.wear; dep=maps.deposit; } }   /* the maps come from the finest pass, so they are thin lines: rills and the fans at their feet */
    const low=n===N?Float32Array.from(h):TER.shrink(h,n,N); for(let c=0;c<N*N;c++) if(E[c]>floor-6||low[c]>floor-6) E[c]=low[c];
    for(let k=0;k<8;k++){ const B=new Float32Array(E); for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){ const c=j*N+i, e=B[c]; if(e>-4&&e<11) E[c]=e+((B[c-1]+B[c+1]+B[c-N]+B[c+N])*.25-e)*.8*(1-geSS(4.5,11,e)); } }   /* the strand and the shallows stay smooth: sand, not gullies */
    this.rel={n,hi:h,low:Float32Array.from(low),wear,dep,drops,ms:performance.now()-t0}; },
  /* ---------- baked ground texture ---------- */
  /* The ground's colour is decided by maps (material ids, climate, slope, height, the erosion maps) and blended per pixel from up to several textures. That is worth doing near the
     camera and wasted far away. So the whole world's blended ground is drawn once from above into one texture with mipmaps; beyond "Baked ground takes over" the terrain reads that.
     It is redrawn only when something that decides the ground changes: the land, a painted id, a texture, a rule, the shoreline. */
  macTick(P,U,fin){ const res=+P.macroRes||0; if(!res){ if(this.mac){ gl.deleteTexture(this.mac.tex); gl.deleteFramebuffer(this.mac.fb); this.mac=null; } return; }
    const ks=this._mk||(this._mk=Object.keys(this.schema['Mapping rules']).concat(['relief','scree','baseWater','oceanDepth','texRes'])), sig=(this.frameN|0)%8&&this.macSig?this.macSig:res+'|'+ks.map(k=>P[k]).join('|'); if(sig!==this.macSig){ this.macSig=sig; this.macDirty=true; }   /* the settings are compared every 8th frame, not every frame */
    const busy=!!this.ptrDown&&this.time-(this.ptrT||0)<1.5&&GE_TOOLS.indexOf(P.tool)>1, gap=this.time-(this.macT??-99);
    if((this.macDirty||!this.mac||this.mac.res!==res)&&!busy&&gap>(this.live?4:.5)&&this.time-(this.texBusyT??-99)>.5&&this.matT){ this.macBake(P,U,res); this.macDirty=false; this.macT=this.time; this.macN=(this.macN||0)+1; }
    if(this.mac&&this.mac.ok){ U.uMac={tex:this.mac.tex}; U.uMacD=[P.macroNear,P.macroNear*1.7,fin&&!busy?1:0]; U.uGB=[Math.max(P.groundBlend,.01),P.groundBlend>0?.85:0]; } },
  macBake(P,U,res){ gl.activeTexture(gl.TEXTURE0);
    if(!this.mac||this.mac.res!==res){ if(this.mac){ gl.deleteTexture(this.mac.tex); gl.deleteFramebuffer(this.mac.fb); } const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texStorage2D(gl.TEXTURE_2D,Math.log2(res)+1,gl.RGBA8,res,res);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); this.mac={tex,fb,res,ok:false}; }
    const S=this.S, t=this.p.terrain, all=this._all||(this._all=new Uint8Array(256).fill(1));
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.mac.fb); gl.viewport(0,0,res,res); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true,true,true,true); gl.clearColor(.3,.3,.3,.9); gl.clear(gl.COLOR_BUFFER_BIT);
    /* straight down, the world square filling the texture; the far tile size, no close-up detail */
    geUse(t,{...U,uVP:new Float32Array([2/S,0,0,0, 0,0,-1e-5,0, 0,2/S,0,0, 0,0,0,1]),uEye:[0,3e4,0],uTS:[.15,.15,0],uMacD:[0,1,0],uBake:{i:1},uClip:{i:0},uView:{i:0},uBrush:[0,0,1,0],uStride:{i:1},uLodD:0,uBendR:0,uFar:1,uBL:{u4:ZBL}});
    gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT); gl.uniform1i(t.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT2); gl.uniform1i(t.u.uMat2,13); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(emptyVAO); if(!this.bk) this.bucketsBuild(); this.gridDraw(1,all); gl.bindVertexArray(quadVAO);
    gl.bindTexture(gl.TEXTURE_2D,this.mac.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER,null); this.mac.ok=true; },
  /* ---------- climate ---------- */
  /* Two maps, kept in the spare channels of the ground-plants texture: temperature (falls with height, warm and cool patches, plus what was painted) and moisture
     (wetter by the sea, beside rivers and on slopes the wind climbs; drier inland and in the lee). After the climate layer of SamG-Coder's SmartCoreScene1 (MIT). */
  climate(P){ const N=GE_N, S=this.S, cell=S/N, HW=this.HW, TMP=this.TMP, WET=this.WET, OC=this.OC, RD=this.RD, s=P.seed, PL2=this.PL2, sd=this.SD||(this.SD=new Float32Array(N*N)), bw=this.baseWater;
    for(let c=0;c<N*N;c++) sd[c]=bw?(OC[c]?0:1e4):30;
    if(bw){ for(let j=1;j<N;j++) for(let i=1;i<N-1;i++){ const c=j*N+i; sd[c]=Math.min(sd[c],sd[c-1]+1,sd[c-N]+1,sd[c-N-1]+1.41,sd[c-N+1]+1.41); }
      for(let j=N-2;j>=0;j--) for(let i=N-2;i>0;i--){ const c=j*N+i; sd[c]=Math.min(sd[c],sd[c+1]+1,sd[c+N]+1,sd[c+N+1]+1.41,sd[c+N-1]+1.41); } }
    const wa=P.wind*Math.PI/180, wi=Math.round(Math.cos(wa)*5), wj=Math.round(Math.sin(wa)*5);
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const c=j*N+i, u=(i+.5)/N*2-1, v=(j+.5)/N*2-1, e=Math.max(HW[c],0), ia=clamp(i+wi,0,N-1), ja=clamp(j+wj,0,N-1), ib=clamp(i-wi,0,N-1), jb=clamp(j-wj,0,N-1);
      const T=P.seaTemp-P.lapse*e+(geFbm(u*1.7+40,v*1.7+12,s+31,3)-.44)*2*P.tempVar+this.TO[c];
      const oro=clamp((Math.max(HW[ja*N+ia],0)-Math.max(HW[jb*N+ib],0))/45,-.35,.35)*P.rainShadow, wr=RD?1-geSS(1.5,10,RD[c]):0;
      const W=clamp(P.rain+(geFbm(u*2.1+7,v*2.1+19,s+37,4)-.47)*.6-.22*clamp(sd[c]*cell/(S*.3),0,1)+.4*wr+oro+.12*Math.min(e/120,1)+this.WO[c],0,1);
      TMP[c]=T; WET[c]=W; PL2[c*4+2]=clamp((T+15)/55,0,1)*255; PL2[c*4+3]=W*255; } },
  /* what grows where: each cell the climate still owns (not painted by hand, not a road shoulder) takes the ground texture and the plants its warmth and rain call for */
  biomes(P,plants){ const N=GE_N, S=this.S, cell=S/N, HW=this.HW, ID=this.ID, PL=this.PL, PL2=this.PL2, BIO=this.BIO, RD=this.RD, s=P.seed, sea=this.baseWater, bh=sea?P.beachH:0;
    for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i; if(!BIO[c]) continue; const e=HW[c], sl=(Math.abs(HW[c+1]-HW[c-1])+Math.abs(HW[c+N]-HW[c-N]))/(2*cell), u=(i+.5)/N*2-1, v=(j+.5)/N*2-1, rd=RD?RD[c]:99;
      let id=0, co=0, br=0, bu=0, sp=0, gr=0, fl=0;
      if(sea&&e<.2){ if(e<-1.2&&e>-10&&geFbm(u*7,v*7,s+70,3)>.5) sp=200; }
      else if(sea&&e<bh+3.2&&!(this.RC&&this.RC[c]>.5)){ if(e>bh+.5){ gr=65; bu=e>bh+1.6?22:0; } }   /* beach and the sand-and-grass band above it: the mapping rules draw these */
      else { const jt=geH(i,j,s+5)-.5, T=this.TMP[c]+jt*1.4+(geFbm(u*11,v*11,s+61,2)-.37)*3, W=this.WET[c]+jt*.05+(geFbm(u*13+5,v*13,s+63,2)-.37)*.12, n1=geFbm(u*5+2,v*5+6,s+50,4);
        if(T<-7) id=15; else if(T<-1.5) id=5; else if(T<3){ id=n1>.6?5:12; if(id===12){ gr=110; bu=20; } }
        else if(W>.78&&sl<.07&&e<bh+16&&T>8){ id=11; gr=215; bu=80; br=30; }
        else if(T<10){ if(W<.34){ id=9; gr=140; bu=30; } else { id=13; co=215; gr=90; bu=25; } }
        else if(T<19){ if(W<.26){ id=9; gr=160; bu=90; } else if(W<.5){ id=n1>.5?8:2; gr=255; fl=id===8?95:0; br=id===8?25:50; bu=35; } else if(W<.8){ id=3; br=190; co=45; bu=60; gr=120; } else { id=10; br=225; bu=120; gr=180; } }
        else if(W<.2){ id=14; bu=10; } else if(W<.42){ id=9; gr=150; bu=110; br=12; } else if(W<.68){ id=n1>.55?8:2; gr=255; fl=id===8?95:0; br=55; bu=45; } else { id=10; br=235; bu=130; gr=190; }
        if(sl>.5&&sl<.8&&n1>.46){ id=17; co*=.2; br*=.2; gr*=.3; fl=0; }
        if(sl>.8||rd<2.5) co=br=bu=0; if(sl>.95) gr=fl=0;
        if(rd>1.4&&rd<4.5) bu=Math.max(bu,150); }
      ID[c]=id; if(plants){ PL[c*4]=co; PL[c*4+1]=br; PL[c*4+2]=bu; PL[c*4+3]=sp; PL2[c*4]=gr; PL2[c*4+1]=fl; } }
    if(plants) for(const r of this.roads) this.roadVerge(P,r); },
  applyClimate(P,plants){ if(!this.H||!this.TMP) return; this.climate(P); this.biomes(P,plants); this.dT=true; this.dPl=true; if(plants) this.dScatter=this.time+.2; },
  /* ---------- roads ---------- */
  /* A road is a line drawn on the map: smoothed, given an even gradient, the ground cut and filled to carry it (never across a river: there it is left as a bridge deck),
     its shoulders turned to gravel and flowers sown along both sides. It is drawn as a ribbon lying on the terrain, with the road texture running along it. */
  roadAdd(P,pts,type,w,closed,minY){ if(pts.length<2) return; let q=pts.map(p=>[p[0],p[1]]);
    for(let it=0;it<2;it++){ const o=[]; const n=q.length; if(!closed) o.push(q[0]); for(let k=0;k<(closed?n:n-1);k++){ const a=q[k], b=q[(k+1)%n]; o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } if(!closed) o.push(q[n-1]); q=o; }
    if(closed) q.push(q[0]); const ds=2;
    const measure=q=>{ const out=[q[0]]; let acc=0; for(let k=1;k<q.length;k++){ let a=q[k-1]; const b=q[k]; let L=Math.hypot(b[0]-a[0],b[1]-a[1]); while(acc+L>=ds){ const f=(ds-acc)/L; a=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]; out.push(a); L=Math.hypot(b[0]-a[0],b[1]-a[1]); acc=0; } acc+=L; } return out; };
    let out=measure(q);
    /* A bend is never tighter than the road can turn. Where the line turns more sharply than a radius of 1.7 half-widths plus 2 m, the points there are eased toward
       their neighbours until it does not, and the line is measured out again. A corner drawn too sharp folded the ribbon's inner edge over itself and left a point on the
       outer one. Roads without such a corner are not moved at all. */
    { const rmin=w*.5*1.7+2, m=out.length; let any=false;
      for(let it=0;it<120;it++){ let moved=0; const o=out.map(p=>[p[0],p[1]]);
        for(let k=closed?0:1;k<(closed?m:m-1);k++){ const a=o[(k-1+m)%m], b=o[k], c=o[(k+1)%m], ux=b[0]-a[0], uz=b[1]-a[1], vx=c[0]-b[0], vz=c[1]-b[1], la=Math.hypot(ux,uz), lb=Math.hypot(vx,vz); if(la<1e-6||lb<1e-6) continue;
          if(Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz))*rmin>(la+lb)*.5){ out[k]=[b[0]*.5+(a[0]+c[0])*.25,b[1]*.5+(a[1]+c[1])*.25]; moved++; } }
        if(!moved) break; any=true; }
      if(any) out=measure(closed?[...out,out[0]]:out); }
    if(closed) out.push(out[0]);   /* close the loop exactly */
    const n=out.length; if(n<3) return; let y=out.map(p=>this.hAt(p[0],p[1])); const lo=minY!=null?minY:(this.baseWater?1.3:-1e9), win=Math.max(2,Math.round(28/ds));
    /* where the line crosses a river the deck runs level from bank to bank, so the water passes under it and never over it */
    const N=GE_N, S=this.S, RD=this.RD, inR=out.map(p=>{ if(!RD) return false; const i=clamp(Math.floor((p[0]/S+.5)*N),0,N-1), j=clamp(Math.floor((p[1]/S+.5)*N),0,N-1); return RD[j*N+i]<4.2; });
    const span=()=>{ for(let k=0;k<n;k++) if(inR[k]){ let a=k-1, b=k; while(b<n&&inR[b]) b++; if(a>=0&&b<n){ const top=Math.max(y[a],y[b]); for(let m=k;m<b;m++) y[m]=Math.max(y[m],top+.25); (this.bridges=this.bridges||[]).push([out[(k+b)>>1][0],out[(k+b)>>1][1]]); } k=b; } };
    span(); for(let it=0;it<4;it++){ const o=y.slice(); for(let k=0;k<n;k++){ let t=0, m=0; for(let d=-win;d<=win;d++){ const kk=closed?((k+d)%(n-1)+(n-1))%(n-1):clamp(k+d,0,n-1); t+=o[kk]; m++; } y[k]=t/m; } }
    span();
    /* no step where the road climbs onto a bridge's deck: each point is lifted to the mean of its two neighbours when it lies below it, six times over. The deck keeps its
       height; the 25 cm step at each end becomes a ramp some 12 m long that the land's 3.5 m grid can follow. A smooth road moves by millimetres. */
    for(let it=0;it<6;it++){ const o=y.slice(), e=closed?n-1:n; for(let k=closed?0:1;k<(closed?n-1:n-1);k++){ const a=o[closed?(k-1+e)%e:k-1], b=o[closed?(k+1)%e:k+1]; y[k]=Math.max(o[k],(a+b)*.5); } if(closed) y[n-1]=y[0]; }
    y=y.map(v=>Math.max(v,lo)); const r={pts:new Float32Array(n*3),n,type,w,closed:!!closed}; for(let k=0;k<n;k++){ r.pts[k*3]=out[k][0]; r.pts[k*3+1]=out[k][1]; r.pts[k*3+2]=y[k]; }
    this.roads.push(r); this.roadGrade(P,r); this.roadSeat(P); this.roadVerge(P,r); },
  /* nearest road sample to every cell near the road: calls f(cell, distance in half-widths, sample) */
  roadNear(r,reach,f){ const N=GE_N, S=this.S, cell=S/N, hw=r.w/2, R=reach*hw, pts=r.pts; let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let k=0;k<r.n;k++){ x0=Math.min(x0,pts[k*3]); x1=Math.max(x1,pts[k*3]); z0=Math.min(z0,pts[k*3+1]); z1=Math.max(z1,pts[k*3+1]); }
    const i0=Math.max(2,Math.floor(((x0-R)/S+.5)*N)), i1=Math.min(N-3,Math.ceil(((x1+R)/S+.5)*N)), j0=Math.max(2,Math.floor(((z0-R)/S+.5)*N)), j1=Math.min(N-3,Math.ceil(((z1+R)/S+.5)*N)), st=Math.max(1,Math.floor(cell/2/2));
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=((i+.5)/N-.5)*S, z=((j+.5)/N-.5)*S; let bd=1e18, bk=0; for(let k=0;k<r.n;k+=st){ const dx=x-pts[k*3], dz=z-pts[k*3+1], d=dx*dx+dz*dz; if(d<bd){ bd=d; bk=k; } }
        const dn=Math.sqrt(bd)/hw; if(dn<reach) f(j*N+i,dn,bk); } },
  /* the bed is flat across the road and well past its edges, eases back into the land over several road-widths, and that whole strip is then smoothed so no bump or gully runs up to the road */
  roadGrade(P,r){ const base=this.baseWater?-P.oceanDepth:0, H=this.H, HW=this.HW, RD=this.RD, N=GE_N, wide=Math.max(1,(this.S/N)/(r.w/2)), cells=[], wts=[];
    const RM=this.RM||(this.RM=new Uint8Array(N*N)), pt=r.pts, S=this.S;
    /* The ground is brought up (or cut down) to the road itself: each cell takes the road's height at the nearest point ON the line, measured along the segment it falls beside,
       so the land under the ribbon is the same sloping plane as the ribbon and not a flight of steps. Cells that carry the road are marked (RM) so later passes leave them alone. */
    this.roadNear(r,9*wide,(c,dn,k)=>{ if(RD&&RD[c]<2.6) return; const ci=c%N, cj=(c/N)|0, x=((ci+.5)/N-.5)*S, z=((cj+.5)/N-.5)*S; let y=pt[k*3+2], bd=1e18;
      for(let a=k-1;a<=k;a++){ const b=a+1; if(a<0||b>=r.n) continue; const ax=pt[a*3], az=pt[a*3+1], ex=pt[b*3]-ax, ez=pt[b*3+1]-az, t=clamp(((x-ax)*ex+(z-az)*ez)/Math.max(ex*ex+ez*ez,1e-9),0,1), dx=x-ax-ex*t, dz=z-az-ez*t, d2=dx*dx+dz*dz; if(d2<bd){ bd=d2; y=pt[a*3+2]+(pt[b*3+2]-pt[a*3+2])*t; } }
      if(y<.6&&this.baseWater) return; if(dn<2.4*wide) RM[c]=1; const w=1-geSS(2.4*wide,7*wide,dn); if(w>0){ H[c]=Math.max(0,H[c]+(y-HW[c])*w); HW[c]=base+H[c]; } cells.push(c); wts.push((1-geSS(2.4*wide,9*wide,dn))*geSS(2.4*wide,3.4*wide,dn)); });
    for(let it=0;it<5;it++){ const B=cells.map(c=>(H[c-1]+H[c+1]+H[c-N]+H[c+N])*.25); for(let q=0;q<cells.length;q++){ const c=cells[q]; H[c]+=(B[q]-H[c])*.7*wts[q]; HW[c]=base+H[c]; } } },
  /* The land never stands above a road. For every stretch of every road, the cells under it and a cell and a half to each side are held at or below the road's own
     height there, less GE_ROAD_SINK. Where two stretches at different heights lie close together (a hairpin on a slope, a bridge's ramp, two roads meeting) the cell takes
     the lower one, so the lower road is never buried and the upper one overhangs. Run for all roads each time one is added: it only ever lowers, so the order does not matter.
     Without this the ground took the height of whichever stretch was nearest, and stood up to 1 m above the road's edge on tight bends (the car then sank into the road). */
  roadSeat(P){ const base=this.baseWater?-P.oceanDepth:0, H=this.H, HW=this.HW, N=GE_N, S=this.S, cell=S/N, RM=this.RM||(this.RM=new Uint8Array(N*N)); let n=0, deep=0;
    for(const r of this.roads){ const pt=r.pts, reach=r.w/2+cell*1.5;
      for(let a=0;a<r.n-1;a++){ const ax=pt[a*3], az=pt[a*3+1], ay=pt[a*3+2], ex=pt[a*3+3]-ax, ez=pt[a*3+4]-az, ey=pt[a*3+5]-ay, L2=ex*ex+ez*ez; if(L2<1e-6) continue; const L=Math.sqrt(L2);
        const i0=Math.max(2,Math.floor(((Math.min(ax,ax+ex)-reach)/S+.5)*N)), i1=Math.min(N-3,Math.ceil(((Math.max(ax,ax+ex)+reach)/S+.5)*N)), j0=Math.max(2,Math.floor(((Math.min(az,az+ez)-reach)/S+.5)*N)), j1=Math.min(N-3,Math.ceil(((Math.max(az,az+ez)+reach)/S+.5)*N));
        for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=((i+.5)/N-.5)*S-ax, z=((j+.5)/N-.5)*S-az, t=(x*ex+z*ez)/L2; if(t<-.02||t>1.02) continue; const lat=Math.abs(x*ez-z*ex)/L; if(lat>reach) continue;
          const c=j*N+i, top=ay+ey*clamp(t,0,1)-GE_ROAD_SINK, over=HW[c]-top; if(over>0){ H[c]=Math.max(0,H[c]-over); HW[c]=base+H[c]; n++; if(over>deep) deep=over; } if(lat<r.w/2+cell) RM[c]=1; } } }
    this.roadSeated={cells:n,deepest:+deep.toFixed(2)}; },
  /* The roadside, dressed so the road meets the land the way a built road does. Under the road and just past its edge: the bed (gravel; packed dirt under a dirt track;
     nothing under a boardwalk), bare of plants. Then a shoulder one cell wide: dirt where the land is green or wooded, with a little thin grass and no trees, bushes or
     flowers; sand, rock, snow, ice and lava keep their own ground there, so on a beach the bed's stones thin out into the sand. Past the shoulder, flowers are sown and the
     trees thinned, as before. The ground shader blends each band into the next with the materials' own height maps (parallax textures), so stones sit proud of the dirt. */
  roadVerge(P,r){ const PL=this.PL, PL2=this.PL2, ID=this.ID, BIO=this.BIO, HW=this.HW, wide=Math.max(1,(this.S/GE_N)/(r.w/2)), fw=9/(r.w/2), wet=this.baseWater?.4:-1e9, KEEP=GE_ROAD_KEEP;
    this.roadNear(r,1.4*wide+fw,(c,dn,k)=>{ if(HW[c]<wet) return;
      if(dn<1.25*wide){ PL[c*4]=PL[c*4+1]=PL[c*4+2]=0; PL2[c*4]=PL2[c*4+1]=0; if(r.type!==2){ const sand=ID[c]===0&&this.baseWater&&HW[c]<(P.beachH??0)+.6; ID[c]=r.type===1?6:sand?25:17; BIO[c]=0; } }   /* on a beach the bed is darker shore stone, so it shows against the pale sand */
      else if(dn<2.2*wide){ PL[c*4]=PL[c*4+1]=PL[c*4+2]=0; PL2[c*4+1]=0; PL2[c*4]=Math.floor(PL2[c*4]*.3);
        /* ground left to the rules (id 0) is sand below the beach line and snow near the snow line: those keep their own ground too */
        const auto=ID[c]===0, beach=auto&&this.baseWater&&HW[c]<(P.beachH??0)+.6, snow=auto&&HW[c]>(P.snowH??1e9)-3; if(r.type!==2&&!KEEP.has(ID[c])&&ID[c]!==17&&!beach&&!snow) ID[c]=6; }
      else if(ID[c]!==14&&ID[c]!==5&&ID[c]!==15&&ID[c]!==19){ PL2[c*4+1]=Math.max(PL2[c*4+1],150+Math.floor(105*geH(c%GE_N,(c/GE_N)|0,3))); PL[c*4]*=.35; PL[c*4+1]*=.35; } }); },
  roadMesh(){ if(this.road){ gl.deleteVertexArray(this.road.vao); gl.deleteBuffer(this.road.vb); gl.deleteBuffer(this.road.ib); this.road=null; } const V=[], I=[]; let base=0;
    /* where two roads meet or cross, the lesser one (dirt under gravel under boardwalk under asphalt) dissolves into the other, and the better road is drawn on top */
    const PR=[3,0,2,1], order=this.roads.slice().sort((a,b)=>PR[a.type]-PR[b.type]);
    for(const r of order){ const p=r.pts, n=r.n, hw=r.w/2, over=this.roads.filter(o=>o!==r&&PR[o.type]>PR[r.type]); let sl=0, LL=0; for(let k=1;k<n;k++) LL+=Math.hypot(p[k*3]-p[k*3-3],p[k*3+1]-p[k*3-2]);
      for(let k=0;k<n;k++){ const a=Math.max(0,k-1), b=Math.min(n-1,k+1); let tx=p[b*3]-p[a*3], tz=p[b*3+1]-p[a*3+1]; if(r.closed&&(k===0||k===n-1)){ tx=p[3]-p[(n-2)*3]; tz=p[4]-p[(n-2)*3+1]; } const L=Math.hypot(tx,tz)||1; tx/=L; tz/=L;
        if(k) sl+=Math.hypot(p[k*3]-p[k*3-3],p[k*3+1]-p[k*3-2]);
        let fe=r.closed?1:clamp(Math.min(sl,LL-sl)/(r.w*1.6),0,1); for(const o of over){ let bd=1e18; for(let m=0;m<o.n;m+=2){ const dx=p[k*3]-o.pts[m*3], dz=p[k*3+1]-o.pts[m*3+1], d=dx*dx+dz*dz; if(d<bd) bd=d; } fe=Math.min(fe,clamp((Math.sqrt(bd)-o.w*.42)/(r.w*1.1),0,1)); } for(let q=0;q<5;q++){ const o=(q/4-.5)*r.w; V.push(p[k*3]-tz*o,p[k*3+1]+tx*o,p[k*3+2],20+r.type+.49*fe,q/4,sl/r.w,tx,tz); }
        if(k<n-1) for(let q=0;q<4;q++){ const a0=base+k*5+q; I.push(a0,a0+5,a0+1,a0+1,a0+5,a0+6); } }
      base+=n*5; }
    if(!I.length) return; const vao=gl.createVertexArray(), vb=gl.createBuffer(), ib=gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(I),gl.STATIC_DRAW); gl.bindVertexArray(null); this.road={vao,vb,ib,n:I.length}; },
  drawRoads(U){ const R=this.road, pr=this.p.road; if(!R||!R.n||!this.matT2) return; geUse(pr,U); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT); gl.uniform1i(pr.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT2); gl.uniform1i(pr.u.uMat2,13); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2,-6);
    gl.bindVertexArray(R.vao); gl.drawElements(gl.TRIANGLES,R.n,gl.UNSIGNED_INT,0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(quadVAO); }
});
