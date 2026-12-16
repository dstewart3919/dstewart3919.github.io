/* =====================================================================
   GAME ENGINE · PLAY LAYER — buckets, player pill, physics, floating objects
   ---------------------------------------------------------------------
   BUCKETS   The world is cut into 16 x 16 ground buckets. Each has one box (its terrain, its water and its plants) in a bounding-volume
             tree (FXR.bvh). Every pass asks the tree which buckets it can see and draws only those runs of the grid: the main view, the
             mirror for the sea, each shadow cascade. Water is drawn only for buckets that hold water. Plants read the same flags.
   PHYSICS   physics-core from Roll Pit (the RP namespace: character motor, contact impulses, drag, buoyancy, rolling, materials), with a
             small solver of our own under it where Roll Pit uses Rapier: the ground is the height map, objects are exact signed-distance
             shapes (sphere, box, torus) found through a second tree, shots are rigid spheres.
   PLAYER    The Roll Pit pill. Double-tap the view (or Camera mode) to drop in and out. Stick / WASD to move, drag to look, Jump, Run,
             Shoot (20 shots at most; the oldest goes first). Pinch or wheel all the way in for first person.
   ===================================================================== */
/* IMPLEMENTATION RULE (dstewart3919, Dec 2026): everything that can be is instanced and batch drawn.
   - A thing that appears more than once has ONE mesh in memory and an instance buffer; all its copies go out in one draw call per pass.
   - Variety comes from a small set of generated variants (a few trees per type, not a new tree per tree), each variant instanced.
   - Static geometry of one kind is merged into one buffer (roads); grids are drawn as runs (terrain and water buckets).
   - A new feature that draws one call per object does not ship: give it an instance buffer first. */
const GP_R=.34, GP_HALF=.48, GP_MAX=20, GP_H=1/60;
const GP_COL=[[.95,.35,.12],[.15,.55,.95],[.95,.8,.15],[.3,.8,.35],[.75,.3,.85],[.92,.92,.95]];
const P_orbOn=G=>{ const P=typeof state!=='undefined'&&state.game_engine?state.game_engine.fx:null; return !!(P&&P.orbFx&&P.orbFx!==GE_ORBFX_OFF); };
const GP_MATS=[4,18,25,14,17,15];   /* materials for the objects, by terrain layer id: rock, volcanic, shore rock, desert, scree, ice */
const GP_GRIP={5:.5,15:.03,16:.7,11:.6};   /* ground grip by texture layer: glacier ice slides, snow and swamp drag a little */

Object.assign(GameEngine,{
  /* ---------- buckets ---------- */
  bucketsBuild(){ const N=GE_N, S=this.S, HW=this.HW, OC=this.OC, WD=this.WD, V=this.veg, sea=this.baseWater, B=new Float32Array(256*6), wet=new Uint8Array(256);
    for(let cz=0;cz<16;cz++) for(let cx=0;cx<16;cx++){ const c=cz*16+cx, i1=Math.min(N-1,cx*16+16), j1=Math.min(N-1,cz*16+16); let lo=1e9, hi=-1e9, w=0;
      for(let j=cz*16;j<=j1;j++) for(let i=cx*16;i<=i1;i++){ const k=j*N+i, h=HW[k]; if(h<lo) lo=h; if(h>hi) hi=h; if(!w&&((sea&&OC[k])||(WD?WD[k*4]>.01:true))) w=1; }
      let x0=((cx*16+.5)/N-.5)*S, x1=((i1+.5)/N-.5)*S, z0=((cz*16+.5)/N-.5)*S, z1=((j1+.5)/N-.5)*S, y0=lo-1, y1=hi+3; if(sea) y1=Math.max(y1,3);
      const BR=this.bendR||0; if(cx===0||cx===15||cz===0||cz===15){ w=1; y0=Math.min(y0,-2); y1=Math.max(y1,3); const far=BR?S*1.5:1e7; if(cx===0) x0=-far; if(cx===15) x1=far; if(cz===0) z0=-far; if(cz===15) z1=far; }   /* the rim carries the skirt: to the horizon on a flat world; on the planet, three map widths out while the camera is under the sea */
      const vb=V&&V.box&&V.ch&&V.ch[c]&&V.ch[c].length?V.box[c]:null; if(vb){ x0=Math.min(x0,vb[0]); y0=Math.min(y0,vb[1]); z0=Math.min(z0,vb[2]); x1=Math.max(x1,vb[3]); y1=Math.max(y1,vb[4]); z1=Math.max(z1,vb[5]); }
      if(BR){ const rm=Math.hypot(Math.max(Math.abs(x0),Math.abs(x1)),Math.max(Math.abs(z0),Math.abs(z1))); y0-=rm*rm/(2*BR)*1.1+.5; }   /* on the planet the far corner of a bucket sits lower: its box reaches down to it */
      B.set([x0,y0,z0,x1,y1,z1],c*6); wet[c]=w; }
    /* detail levels: for each bucket and each coarser spacing (2, 4, 8, 16 cells), the largest gap between the full grid's points and that coarser mesh (same diagonal) */
    const err=new Float32Array(256*5), lo=new Float32Array(256), hi=new Float32Array(256), Hc=(i,j)=>HW[Math.min(j,N-1)*N+Math.min(i,N-1)]; const RMk=this.RM;
    for(let b=0;b<256;b++){ const bx=(b&15)*16, bz=(b>>4)*16; let l=1e9, h=-1e9; for(let j=0;j<=16;j++) for(let i=0;i<=16;i++){ const v=Hc(bx+i,bz+j); if(v<l) l=v; if(v>h) h=v; } lo[b]=l; hi[b]=h;
      for(let L=1;L<5;L++){ const s=1<<L; let e=0;
        for(let j=0;j<=16;j++) for(let i=0;i<=16;i++){ const ci=Math.floor(i/s)*s, cj=Math.floor(j/s)*s; if(ci===i&&cj===j) continue; const u=(i-ci)/s, v=(j-cj)/s, h00=Hc(bx+ci,bz+cj), h11=Hc(bx+ci+s,bz+cj+s);
          const m=u>=v?h00+(Hc(bx+ci+s,bz+cj)-h00)*u+(h11-Hc(bx+ci+s,bz+cj))*v:h00+(h11-Hc(bx+ci,bz+cj+s))*u+(Hc(bx+ci,bz+cj+s)-h00)*v, hh=Hc(bx+i,bz+j), d=Math.abs(hh-m); if(d>e) e=d; if(RMk&&m-hh>.06&&RMk[Math.min(bz+j,N-1)*N+Math.min(bx+i,N-1)]) e=1e6; }   /* a coarser mesh that would stand 6 cm or more over a road's bed (the road is drawn 6 cm above its bed, and more with distance) is never used there: it would bury the road */
        err[b*5+L]=Math.max(e,err[b*5+L-1]); } }   /* never smaller than the finer level's: a coarser mesh cannot be closer */
    const o=this.bk||{}; Spatial.set('bucket',B,256); this.bk={B,wet,ids:new Int32Array(256),vis:o.vis||new Uint8Array(256),visS:o.visS||new Uint8Array(256),visR:o.visR||new Uint8Array(256),nVis:256,nWet:0,tests:0,draws:0,err,lo,hi,lv:o.lv,lvU:o.lvU}; this.bkDirty=false; },
  /* flags for the buckets a view can see. slot 0 = the camera (kept for plants and the read-out), 1 = scratch for shadow cascades, 2 = the sea mirror */
  bucketsVis(pl,slot){ if(!this.bk||this.bkDirty) this.bucketsBuild(); const K=this.bk, out=slot===0?K.vis:slot===1?K.visS:K.visR;
    if(this.pf&&this.pf.frustum===false){ out.fill(1); if(slot===0){ K.nVis=256; K.tests=0; } return out; }
    out.fill(0); const n=Spatial.frustum('bucket',pl,K.ids); for(let q=0;q<n;q++) out[K.ids[q]]=1; if(slot===0){ K.nVis=n; K.tests=Spatial.layer('bucket').tree.tests; K.draws=0; } return out; },
  /* index buffers for the grid, one per spacing (1, 2, 4, 8, 16 cells): each bucket's (16/s + 1)^2 points are numbered in turn, the same way GE_GRID reads gl_VertexID */
  gridIdx(){ if(this.gIdx) return this.gIdx; const out=[];
    for(let L=0;L<5;L++){ const CS=16>>L, V=CS+1, per=CS*CS*6, I=new Uint32Array(256*per); let k=0;
      for(let b=0;b<256;b++){ const o=b*V*V; for(let j=0;j<CS;j++) for(let i=0;i<CS;i++){ const a=o+j*V+i; I[k++]=a; I[k++]=a+1; I[k++]=a+V+1; I[k++]=a; I[k++]=a+V+1; I[k++]=a+V; } }
      const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const buf=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW); out.push({vao,per}); }
    gl.bindVertexArray(emptyVAO); return this.gIdx=out; },
  /* draw the grid for the flagged buckets: runs of visible buckets go out as one call each, and a run carries on over a gap of a few hidden buckets (their triangles are
     clipped away, which costs less than another call). With detail levels (lv, and the program P whose uStride is set per level) each level is its own set of runs,
     and a run never spans a visible bucket of another level. Returns the triangles sent. */
  gridDraw(stride,vis,wetOnly,P,lv){ const K=this.bk, wet=K.wet, all=!wetOnly||this.live, gap=wetOnly?1:3, F=K.rf||(K.rf=new Int32Array(256)), C=K.rc||(K.rc=new Int32Array(256)), G=this.gridIdx();
    const md=this._md===undefined?(this._md=gl.getExtension('WEBGL_multi_draw')||null):this._md, L0=Math.round(Math.log2(stride)), on=c=>vis[c]&&(all||wet[c]); let n=0, tris=0;
    for(let L=0;L<5;L++){ if(lv?false:L!==L0) continue; const per=G[L].per; let a=-1, last=-1, nr=0;
      for(let c=0;c<256;c++){ if(!on(c)||(lv&&lv[c]!==L)) continue; n++;
        if(a>=0){ let br=c-last-1>gap; if(!br&&lv) for(let q=last+1;q<c;q++) if(on(q)){ br=true; break; } if(br){ F[nr]=a*per*4; C[nr++]=(last+1-a)*per; a=-1; } }
        if(a<0) a=c; last=c; }
      if(a>=0){ F[nr]=a*per*4; C[nr++]=(last+1-a)*per; }
      if(!nr) continue;
      if(lv&&P){ const s=1<<L, u=P.u; gl.uniform1i(u.uStride,s); if(u.__c) u.__c.uStride=s; }
      gl.bindVertexArray(G[L].vao); for(let r=0;r<nr;r++) tris+=C[r]/3;
      if(md&&nr>1){ md.multiDrawElementsWEBGL(gl.TRIANGLES,C,0,gl.UNSIGNED_INT,F,0,nr); K.draws++; if(gl.__ge){ gl.__ge.c++; for(let r=0;r<nr;r++) gl.__ge.t+=C[r]/3; } } else for(let r=0;r<nr;r++){ gl.drawElements(gl.TRIANGLES,C[r],gl.UNSIGNED_INT,F[r]); K.draws++; } }
    gl.bindVertexArray(emptyVAO); if(wetOnly) K.nWet=n; return tris; },
  /* terrain detail level per bucket: the coarsest spacing whose largest height error (worked out in bucketsBuild) stays under meshErr pixels at the bucket's nearest
     distance from the eye. Flat ground and far ground get few triangles; slopes near the camera keep every one. The outer ring (the skirt) stays at the base level. */
  meshLod(P,eye,fov,base){ const K=this.bk; if(!K||!K.err) return null; const lv=K.lv||(K.lv=new Uint8Array(256)), U4=K.lvU||(K.lvU=new Uint32Array(64)), N=GE_N, S=this.S, cs=S/N,
      pxA=2*Math.tan(fov*.5)/Math.max(1,gl.drawingBufferHeight), tau=P.meshErr??1; U4.fill(0);
    for(let b=0;b<256;b++){ const bx=b&15, bz=b>>4; let L=base;
      if(bx>0&&bx<15&&bz>0&&bz<15){ const x0=((bx*16+.5)/N-.5)*S, z0=((bz*16+.5)/N-.5)*S, x1=x0+16*cs, z1=z0+16*cs, y0=K.lo[b], y1=K.hi[b];
        const dx=Math.max(x0-eye[0],0,eye[0]-x1), dy=Math.max(y0-eye[1],0,eye[1]-y1), dz=Math.max(z0-eye[2],0,eye[2]-z1), lim=tau*Math.max(Math.hypot(dx,dy,dz),1)*pxA;
        while(L<4&&K.err[b*5+L+1]<=lim) L++; }
      lv[b]=L; U4[b>>2]|=L<<(8*(b&3)); }
    K.lvBase=base; return lv; },

  /* ---------- world queries for physics ---------- */
  nAt(x,z,o){ const d=this.S/GE_N, nx=this.hAt(x-d,z)-this.hAt(x+d,z), nz=this.hAt(x,z-d)-this.hAt(x,z+d), l=Math.hypot(nx,2*d,nz); o[0]=nx/l; o[1]=2*d/l; o[2]=nz/l; return o; },
  cellAt(x,z){ const N=GE_N; return clamp(Math.floor((z/this.S+.5)*N),0,N-1)*N+clamp(Math.floor((x/this.S+.5)*N),0,N-1); },
  /* height of the water surface over a spot, or -1e9 where it is dry */
  stillWaterAt(x,z){ const c=this.cellAt(x,z); if(this.baseWater&&this.OC[c]) return 0; const WD=this.WD; return WD&&WD[c*4]>.05?this.HW[c]+WD[c*4]:-1e9; },   /* the water level without the sea's waves */
  waterAt(x,z){ const c=this.cellAt(x,z); if(this.baseWater&&this.OC[c]) return this.seaWave?this.seaWave(x,z):0;   /* the open sea moves with its waves (ge_props.js) */ const WD=this.WD; return WD&&WD[c*4]>.05?this.HW[c]+WD[c*4]:-1e9; },
  gripAt(x,z){ const g=GP_GRIP[this.ID[this.cellAt(x,z)]]; return g===undefined?.9:g; },
  /* signed distance from a point to a floating object; the outward normal is written to n */
  objSdf(o,x,y,z,n){ const dx=x-o.c[0], dy=y-o.c[1], dz=z-o.c[2], R=o.R, lx=R[0]*dx+R[3]*dy+R[6]*dz, ly=R[1]*dx+R[4]*dy+R[7]*dz, lz=R[2]*dx+R[5]*dy+R[8]*dz; let d, nx=0, ny=0, nz=0;
    if(o.k===0){ const l=Math.hypot(lx,ly,lz)||1e-9; d=l-o.s; nx=lx/l; ny=ly/l; nz=lz/l; }
    else if(o.k===1){ const qx=Math.abs(lx)-o.h[0], qy=Math.abs(ly)-o.h[1], qz=Math.abs(lz)-o.h[2], ox=Math.max(qx,0), oy=Math.max(qy,0), oz=Math.max(qz,0), ol=Math.hypot(ox,oy,oz);
      if(ol>0){ d=ol; nx=ox/ol*(lx<0?-1:1); ny=oy/ol*(ly<0?-1:1); nz=oz/ol*(lz<0?-1:1); } else { d=Math.max(qx,qy,qz); if(qx>=qy&&qx>=qz) nx=lx<0?-1:1; else if(qy>=qz) ny=ly<0?-1:1; else nz=lz<0?-1:1; } }
    else { const rr=Math.hypot(lx,lz)||1e-9, qx=rr-o.s, ql=Math.hypot(qx,ly)||1e-9; d=ql-o.r; nx=lx/rr*qx/ql; ny=ly/ql; nz=lz/rr*qx/ql; }
    n[0]=R[0]*nx+R[1]*ny+R[2]*nz; n[1]=R[3]*nx+R[4]*ny+R[5]*nz; n[2]=R[6]*nx+R[7]*ny+R[8]*nz; return d; },

  /* ---------- floating objects ---------- */
  objBuild(P){ const S=this.S, k=S/900, L=[], sp=this.playSpawnAt(), fx=-Math.sin(sp[3]), fz=-Math.cos(sp[3]), rx=Math.cos(sp[3]), rz=-Math.sin(sp[3]), gy=(x,z)=>Math.max(this.hAt(x,z),this.baseWater?0:-1e9);
    const add=(kind,x,y,z,s,o={})=>{ const h=kind===1?(o.h||[s,s,s]):null, r=kind===2?s*.22:0, br=kind===0?s:kind===1?Math.hypot(h[0],h[1],h[2]):s+r;
      const mat=o.mat??GP_MATS[L.length%GP_MATS.length], c3=o.col||GP_COL[L.length%GP_COL.length];
      L.push({k:kind,x,y0:y,z,s,r,h,br,tilt:o.tilt||0,w:o.w||0,ph:o.ph||0,bob:o.bob||0,bw:o.bw||.5,col:[c3[0],c3[1],c3[2],mat+(o.glow||0)],grid:o.tile||clamp(s*.9,1.4,34),mu:o.mu??.8,e:o.e??.2,c:[x,y,z],R:new Float32Array(9),vb:0,mir:o.mir||0,fx:!!o.fx}); };
    if(P.floaters){
      /* three giants, each about a third of the island across */
      add(2,600*k,186*k,40*k,150*k,{tilt:Math.PI/2,w:.05,col:[.95,.6,.3],mat:18,tile:30*k});
      add(0,-170*k,330*k,-540*k,120*k,{w:.03,bob:8*k,bw:.15,col:[.55,.75,1],mat:15,tile:34*k,mir:.6});
      add(1,-590*k,250*k,380*k,105*k,{tilt:.62,w:.035,ph:.6,col:[.8,.6,.55],mat:25,tile:30*k});
      /* a flight of slabs up from the start to a ring you can walk round as it turns */
      for(let i=0;i<6;i++){ const x=sp[0]+fx*(5+i*2.7)+rx*2.2, z=sp[2]+fz*(5+i*2.7)+rz*2.2; add(1,x,gy(x,z)+.7+i*1.05,z,1.3,{h:[1.3,.18,1.3],col:GP_COL[5],mat:22,tile:1.6}); }
      { const x=sp[0]+fx*31+rx*2.2, z=sp[2]+fz*31+rz*2.2; add(2,x,gy(sp[0]+fx*18,sp[2]+fz*18)+6.6,z,8,{w:.22,col:[.95,.85,.5],mat:14,tile:4,mir:.45}); }
      /* a bounce pad and a sheet of ice beside the start */
      { const x=sp[0]+rx*-7+fx*6, z=sp[2]+rz*-7+fz*6; add(1,x,gy(x,z)+.25,z,2,{h:[2,.2,2],col:[.95,.3,.6],mat:20,tile:2,e:.96}); }
      { const x=sp[0]+rx*-9+fx*16, z=sp[2]+rz*-9+fz*16; add(1,x,gy(x,z)+.2,z,5,{h:[5,.15,5],col:[.7,.9,1],mat:15,tile:4,mu:.02,mir:.7}); }
      /* small things hanging in the air round the start and further off: targets to shoot, things to jump on */
      for(let q=0;q<14;q++){ const a=q*2.399+sp[3], d=14+q*11, x=sp[0]+Math.cos(a)*d, z=sp[2]+Math.sin(a)*d, s=1.1+geH(q,3,11)*2.6, kind=q%3, y=gy(x,z)+s+1.5+geH(q,5,12)*6;
        add(kind,x,y,z,s,{tilt:kind?geH(q,7,13)*1.4:0,w:(geH(q,9,14)-.5)*1.2,ph:q,bob:.4+geH(q,2,15)*.8,bw:.5+geH(q,4,16),tile:clamp(s*.9,1.4,4)}); }
      /* the effect sphere: a large ball that shows one surface effect at a time (see GE_ORBFX) */
      add(0,150*k,150*k,235*k,52*k,{w:.07,col:[.8,.85,.9],mat:15,tile:20*k,mir:.5,fx:true});
      /* two of middle size, high over the island */
      add(0,sp[0]*.35,gy(sp[0]*.35,sp[2]*.35)+46,sp[2]*.35,13,{w:.1,bob:2,bw:.3,col:GP_COL[3],mat:4,tile:9}); add(1,-sp[0]*.3,gy(-sp[0]*.3,60*k)+60,60*k,10,{tilt:.7,w:.15,ph:1,col:GP_COL[4],mat:18,tile:8}); }
    for(const u of (this.userObjs||[])) add(u.kind,u.x,gy(u.x,u.z)+u.height,u.z,u.s,u.o||{});   /* objects added through GE.addObject */
    this.orb=L.find(o=>o.fx)||null;
    const n=L.length, B=new Float32Array(Math.max(1,n)*6); const BR=this.bendR||0; L.forEach((o,i)=>{ const b=o.br+.5, rm=Math.hypot(o.x,o.z)+b, dp=BR?rm*rm/(2*BR)*1.1:0; B.set([o.x-b,o.y0-b-o.bob-dp,o.z-b,o.x+b,o.y0+b+o.bob,o.z+b],i*6); });
    Spatial.set('object',B,n,L); this.ob={list:L,B,ids:new Int32Array(n+2)}; this.objUpdate(this.time||0);
    if(!this.gm){
      /* One vertex buffer per shape, shared by every copy of it. Each copy is 16 floats in an instance buffer (centre + grid size, rotation as a quaternion, scale + lift, colour + glow),
         so all the spheres go out in one draw call, all the boxes in one, all the rings in one, all the shots in one. */
      const mk=(g,cap)=>{ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const nv=g.P.length/3, V=new Float32Array(nv*6); for(let i=0;i<nv;i++){ V[i*6]=g.P[i*3]; V[i*6+1]=g.P[i*3+1]; V[i*6+2]=g.P[i*3+2]; V[i*6+3]=g.N[i*3]; V[i*6+4]=g.N[i*3+1]; V[i*6+5]=g.N[i*3+2]; }
        const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
        const ia=new Float32Array(cap*20), ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,ib); gl.bufferData(gl.ARRAY_BUFFER,ia.byteLength,gl.DYNAMIC_DRAW); for(let q=0;q<5;q++){ gl.enableVertexAttribArray(2+q); gl.vertexAttribPointer(2+q,4,gl.FLOAT,false,80,q*16); gl.vertexAttribDivisor(2+q,1); }
        const big=nv>65535, eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,big?new Uint32Array(g.I):new Uint16Array(g.I),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return {vao,ib,ia,cap,n:0,count:g.I.length,type:big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT}; };
      const cap=(()=>{ const P_=[],N_=[],I=[], nu=24, nv=8; for(let half=0;half<2;half++) for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const t=(half+j/nv)*Math.PI/2, a=i/nu*Math.PI*2, n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)]; N_.push(...n); P_.push(n[0]*GP_R,n[1]*GP_R+(half?-GP_HALF:GP_HALF),n[2]*GP_R); }
        const rows=2*(nv+1); for(let j=0;j<rows-1;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,b,a+1,a+1,b,b+1); } return {P:P_,N:N_,I}; })();
      this.gm={sph:mk(FXR.geo.sph(96,64),48),ball:mk(FXR.geo.sph(24,16),GP_MAX),box:mk(FXR.geo.box(),64),tor:mk(FXR.geo.torus(1,.22,96,28),48),cap:mk(cap,2)};
      const VS=`#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iC; layout(location=3) in vec4 iQ; layout(location=4) in vec4 iS; layout(location=5) in vec4 iK; layout(location=6) in vec4 iE;
        uniform mat4 uVP; ${GE_BEND} out vec3 vW,vN,vL,vM; out vec4 vK; flat out vec4 vQ,vE; out float vG; vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        void main(){ vec3 l=(aP+vec3(0.,iS.w,0.))*iS.xyz; vL=l; vM=normalize(aN/iS.xyz); vW=iC.xyz+rot(iQ,l); vN=rot(iQ,vM); vK=iK; vQ=iQ; vE=iE; vG=iC.w; gl_Position=uVP*vec4(geBend(vW),1.); }`;
      /* RULE FOR ROUND AND FREE-STANDING SHAPES: never wrap a texture round a sphere with latitude / longitude coordinates (it pinches at the poles and leaves a seam).
         A tileable material is laid on from three sides in the object's own space and the three are blended by which way the surface faces, so there is no seam, no pinch,
         and the texture turns with the object. Each side gets parallax (the lookup slides toward the eye by the material's height) and the material's normal map.
         vK.a = material layer + glow; a layer below zero keeps the plain measured grid (the pill). */
      this.p.obj=geProgram(GE_HEAD+`in vec3 vW,vN,vL,vM; in vec4 vK; flat in vec4 vQ,vE; in float vG; layout(location=0) out vec4 o0; uniform sampler2DArray uMat,uMat2; uniform samplerCube uSkyCube; uniform float uPar,uNrm,uTexOn; ${GE_COMMON}
        vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        vec3 gA; vec2 gNm; float gRo;
        void side(vec2 st,vec2 ve,float L,float w,float par){ vec2 dx=dFdx(st), dy=dFdy(st); if(par>0.) st+=ve*(textureGrad(uMat,vec3(st,L),dx,dy).a-.5)*par; vec4 a=textureGrad(uMat,vec3(st,L),dx,dy), m=textureGrad(uMat2,vec3(st,L),dx,dy); gA+=w*pow(a.rgb,vec3(2.2))*mix(1.,m.a,.6); gNm=(m.xy*2.-1.); gRo+=w*m.b; }
        void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; float lay=floor(vK.a+.001), glow=vK.a-lay; vec3 alb; float ro=.6;
          if(lay>=0.&&uTexOn>.5){ vec3 nl_=normalize(vM), w=pow(abs(nl_),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=vL/vG, ve=rot(vec4(-vQ.xyz,vQ.w),-V), nn=nl_;   /* ve = direction to the eye in the object's space */
            float par=uPar*.035*(1.-smoothstep(30.,90.,dist/max(vG*.4,1.))); gA=vec3(0.); gRo=0.;
            if(w.x>.02){ side(q.zy,ve.zy/max(abs(ve.x),.35),lay,w.x,par); nn+=w.x*uNrm*vec3(0.,gNm.y,gNm.x); }
            if(w.y>.02){ side(q.xz,ve.xz/max(abs(ve.y),.35),lay,w.y,par); nn+=w.y*uNrm*vec3(gNm.x,0.,gNm.y); }
            if(w.z>.02){ side(q.xy,ve.xy/max(abs(ve.z),.35),lay,w.z,par); nn+=w.z*uNrm*vec3(gNm.x,gNm.y,0.); }
            alb=gA*mix(vec3(1.),vK.rgb*1.5,.5); ro=gRo; n=normalize(rot(vQ,normalize(nn))); }
          else { vec3 q=vL/vG, fw=fwidth(q), g=abs(fract(q)-.5); float far=clamp(max(fw.x,max(fw.y,fw.z))*2.,0.,1.), line=(1.-smoothstep(.0,1.5*max(fw.x,max(fw.y,fw.z))+.02,.5-max(g.x,max(g.y,g.z))))*(1.-far);
            float chk=mix(mod(floor(q.x)+floor(q.y)+floor(q.z),2.),.5,far); alb=vK.rgb*(.8+.2*chk)*(1.-.4*line); }
          int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.), spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,120.,1.-ro))*(1.-ro)*.5*nl*sh, rim=pow(1.-max(dot(n,-V),0.),3.)*.12;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(mix(uAmbG,uAmbS,n.y*.5+.5),textureLod(uSkyCube,n,6.).rgb*.9,.6))+uSunC*spec+uAmbS*rim*alb*2.+alb*glow;   /* light from the whole sky (its blurriest cube level), so objects are not black against a dusk sky */
          /* mirror layer: the static sky cube map laid over the material. A rougher material reads a blurrier level of the cube; the layer is strongest at grazing angles */
          if(vE.x>0.){ vec3 R=reflect(V,n); float fr=.25+.75*pow(1.-max(dot(n,-V),0.),4.); c=mix(c,textureLod(uSkyCube,R,ro*5.).rgb*mix(vec3(1.),alb*3.,.35)+uSunC*pow(max(dot(R,uSunL),0.),300.)*4.*sh,clamp(vE.x*fr,0.,1.)); }
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`,VS);
      this.p.objD=geProgram(`#version 300 es
        precision highp float; out vec4 o; void main(){ o=vec4(0.); }`,VS); } },
  objUpdate(t){ const O=this.ob; if(!O) return; for(const o of O.list){ const a=o.ph+o.w*t, c=Math.cos(a), s=Math.sin(a), ct=Math.cos(o.tilt), st=Math.sin(o.tilt), R=o.R;
      R[0]=c; R[1]=s*st; R[2]=s*ct; R[3]=0; R[4]=ct; R[5]=-st; R[6]=-s; R[7]=c*st; R[8]=c*ct; o.c[1]=o.y0+o.bob*Math.sin(o.bw*t+o.ph); o.vb=o.bob*o.bw*Math.cos(o.bw*t+o.ph);
      const ch=Math.cos(a*.5), sh=Math.sin(a*.5), cx=Math.cos(o.tilt*.5), sx=Math.sin(o.tilt*.5), Q=o.q||(o.q=[0,0,0,1]); Q[0]=ch*sx; Q[1]=sh*cx; Q[2]=-sh*sx; Q[3]=ch*cx; } },
  objDraw(depth,U,pl){ const O=this.ob, Y=this.ply, G=this.gm; if(!O||!G) return; const balls=this.balls||[], pill=Y&&Y.on&&(depth||!Y.fp), n=Spatial.frustum('object',pl,O.ids); if(!n&&!balls.length&&!pill) return;
    for(const k in G) G[k].n=0;
    const add=(m,c,q,sx,sy,sz,off,col,grid,mir)=>{ if(m.n>=m.cap) return; const A=m.ia, o=m.n++*20; A[o+16]=mir||0; A[o+17]=A[o+18]=A[o+19]=0; A[o]=c[0]; A[o+1]=c[1]; A[o+2]=c[2]; A[o+3]=grid; A[o+4]=q[0]; A[o+5]=q[1]; A[o+6]=q[2]; A[o+7]=q[3]; A[o+8]=sx; A[o+9]=sy; A[o+10]=sz; A[o+11]=off; A[o+12]=col[0]; A[o+13]=col[1]; A[o+14]=col[2]; A[o+15]=col[3]??-1; };
    for(let q=0;q<n;q++){ const o=O.list[O.ids[q]]; if(o.fx&&!depth&&P_orbOn(this)) continue;   /* the effect sphere is drawn by its own pass */
      if(o.k===0) add(G.sph,o.c,o.q,2*o.s,2*o.s,2*o.s,-.5,o.col,o.grid,o.mir); else if(o.k===1) add(G.box,o.c,o.q,2*o.h[0],2*o.h[1],2*o.h[2],-.5,o.col,o.grid,o.mir); else add(G.tor,o.c,o.q,o.s,o.s,o.s,0,o.col,o.grid,o.mir); }
    for(const b of balls) add(G.ball,b.p,b.q,2*b.r,2*b.r,2*b.r,-.5,b.col,Math.max(b.r*1.6,.5));
    if(pill){ const s=Math.sin(Y.yaw), c=Math.cos(Y.yaw), Q=Y.Q||(Y.Q=[0,0,0,1]); Q[1]=Math.sin(Y.yaw*.5); Q[3]=Math.cos(Y.yaw*.5); add(G.cap,Y.pos,Q,1,1,1,0,[1,.48,.1,-1],.4);
      if(!depth) add(G.box,[Y.pos[0]-s*(GP_R-.02),Y.pos[1]+.22,Y.pos[2]-c*(GP_R-.02)],Q,.4,.16,.1,-.5,[.05,.06,.08,-1],9); }   /* a dark visor shows which way the pill faces */
    const pr=depth?this.p.objD:this.p.obj; geUse(pr,U);
    if(!depth){ const on=!!(this.matT&&this.matT2); if(on){ gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT); gl.uniform1i(pr.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.matT2); gl.uniform1i(pr.u.uMat2,13); gl.activeTexture(gl.TEXTURE0); } gl.uniform1f(pr.u.uTexOn,on?1:0); FXR.refl.bindCube(pr,'uSkyCube',this.sky.tex,12); gl.activeTexture(gl.TEXTURE0); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); let calls=0;
    for(const k in G){ const m=G[k]; if(!m.n) continue; gl.bindBuffer(gl.ARRAY_BUFFER,m.ib); gl.bufferSubData(gl.ARRAY_BUFFER,0,m.ia,0,m.n*20); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES,m.count,m.type,0,m.n); calls++; }
    gl.bindVertexArray(quadVAO); if(!depth){ O.drawn=n; O.calls=calls; O.inst=n+balls.length+(pill?2:0); } },

  /* ---------- root flares ---------- */
  /* Four generated root patterns (height, root mask, crease shade, cover) in one texture. Every near tree and bush gets one, turned and sized to the plant, laid on the ground
     as a quad that takes the terrain's height at its corners. The lookup slides toward the eye by the root's height (parallax) and the slope of that height lights it,
     so roots stand up off the soil. Soil colour comes from the baked ground texture. All of them go out in ONE instanced call. */
  rootsInit(){ const R=256, W=R*2, A=new Uint8Array(W*W*4);
    for(let v=0;v<4;v++){ const ox=(v&1)*R, oy=(v>>1)*R, nr=5+(v%3)+Math.floor(geH(v,3,91)*2), roots=[]; for(let k=0;k<nr;k++) roots.push({a:(k+geH(v,k,92)*.7)/nr*6.2832,len:.55+.42*geH(v,k,93),w:.085+.06*geH(v,k,94),wig:(geH(v,k,95)-.5)*1.6,f:2+3*geH(v,k,96)});
      for(let y=0;y<R;y++) for(let x=0;x<R;x++){ const px=(x+.5)/R*2-1, py=(y+.5)/R*2-1, r=Math.hypot(px,py), ph=Math.atan2(py,px); let H=Math.max(0,1-r/.2);   /* the foot of the trunk */
        for(const q of roots){ if(r>q.len) continue; let da=ph-(q.a+q.wig*r*Math.sin(r*q.f)); da=Math.atan2(Math.sin(da),Math.cos(da)); if(Math.abs(da)>1.2) continue; const d=Math.abs(Math.sin(da))*r, t=1-r/q.len, w=q.w*(.25+.75*t), hh=1-(d/w)*(d/w); if(hh>0) H=Math.max(H,hh*Math.pow(t,.6)*(.6+.4*geVN(px*9+v*7,py*9,5))); }
        const o=((oy+y)*W+ox+x)*4, soil=(1-geSS(.3,.98,r))*.8; A[o]=H*255; A[o+1]=geSS(.06,.3,H)*255; A[o+2]=(.5+.5*geSS(0,.25,H))*255*(.8+.2*geVN(px*14,py*14+v,9)); A[o+3]=Math.max(geSS(.04,.22,H),soil)*255; } }
    gl.activeTexture(gl.TEXTURE0); const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,W,0,gl.RGBA,gl.UNSIGNED_BYTE,A); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const cap=1024, vao=gl.createVertexArray(); gl.bindVertexArray(vao); const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
    const ia=new Float32Array(cap*8), ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,ib); gl.bufferData(gl.ARRAY_BUFFER,ia.byteLength,gl.DYNAMIC_DRAW); for(let q=0;q<2;q++){ gl.enableVertexAttribArray(1+q); gl.vertexAttribPointer(1+q,4,gl.FLOAT,false,32,q*16); gl.vertexAttribDivisor(1+q,1); }
    const eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,0,2,3]),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO);
    const prog=geProgram(GE_HEAD+`in vec3 vW; in vec2 vUv,vT; in vec4 vI; layout(location=0) out vec4 o0; uniform sampler2D uRoot,uMac; uniform vec2 uGB; uniform float uFade; ${GE_COMMON}
      float rh(vec2 tile,vec2 uv){ return texture(uRoot,tile+clamp(uv,.004,.996)*.5).r; }
      void main(){ float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; vec2 tile=vec2(mod(vI.x,2.),floor(vI.x*.5))*.5, vl=vec2(V.x*vT.x-V.z*vT.y,V.x*vT.y+V.z*vT.x);
        vec2 uv=vUv-vl/max(-V.y,.3)*rh(tile,vUv)*.08;   /* parallax */
        vec4 t=texture(uRoot,tile+clamp(uv,.004,.996)*.5); float e=.012; vec2 gq=vec2(rh(tile,uv+vec2(e,0.))-t.r,rh(tile,uv+vec2(0.,e))-t.r)*(.08/e), gw=vec2(gq.x*vT.x+gq.y*vT.y,-gq.x*vT.y+gq.y*vT.x); vec3 n=normalize(vec3(-gw.x,1.,-gw.y));
        vec3 g=uGB.y>0.?texture(uMac,vW.xz/uS+.5).rgb:vec3(.45,.4,.32); g*=g; float rootK=t.g*(vI.y>.5?.35:1.);   /* bushes: mostly soil and litter */
        vec3 alb=mix(g*.55,mix(vec3(.05,.034,.022),vec3(.13,.09,.06),t.r),rootK)*t.b; int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.);
        vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5)); o0=vec4(geFog(c*uExp,V,dist),t.a*(1.-smoothstep(uFade*.75,uFade,dist))); }`,`#version 300 es
      precision highp float; precision highp sampler2D; layout(location=0) in vec2 aP; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; uniform mat4 uVP; uniform sampler2D uT; uniform float uS; ${GE_BEND} out vec3 vW; out vec2 vUv,vT; out vec4 vI;
      void main(){ float c=cos(i0.w), s=sin(i0.w); vec2 xz=i0.xy+vec2(c*aP.x+s*aP.y,-s*aP.x+c*aP.y)*i0.z; vW=vec3(xz.x,texture(uT,xz/uS+.5).r+.05,xz.y); vUv=aP*.5+.5; vT=vec2(c,s); vI=i1; gl_Position=uVP*vec4(geBend(vW),1.); }`);
    this.rt={tex,vao,ib,ia,cap,prog,n:0}; },
  rootsDraw(P,U){ const V=this.veg; if(!P.roots||!P.plants||!V||!V.sets.length||V.queue.length||!this.eye) return; if(!this.rt) this.rootsInit(); const R=this.rt, A=R.ia, eye=this.eye, far=95, rs=P.rootSize||1; let n=0;
    for(let k=0;k<3&&k<V.sets.length;k++) for(const va of V.sets[k].vars){ const b=va.bk&&va.bk[0]; if(!b||!b.n) continue; const a=b.arr; for(let q=0;q<b.n&&n<R.cap;q++){ const o=q*8, x=a[o], z=a[o+2]; if(Math.hypot(x-eye[0],z-eye[2])>far) continue; const hg=a[o+6], i=n++*8;
        A[i]=x; A[i+1]=z; A[i+2]=(k<2?clamp(hg*.17,.7,2.2):clamp(hg*.5,.4,1.1))*rs; A[i+3]=a[o+3]; A[i+4]=Math.floor(a[o+7]*3.999); A[i+5]=k<2?0:1; A[i+6]=0; A[i+7]=0; } }
    R.n=n; if(!n) return; geUse(R.prog,{...U,uRoot:{tex:R.tex},uFade:far});
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2,-8);
    gl.bindBuffer(gl.ARRAY_BUFFER,R.ib); gl.bufferSubData(gl.ARRAY_BUFFER,0,A,0,n*8); gl.bindVertexArray(R.vao); gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,n);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(quadVAO); },

  /* ---------- player ---------- */
  playInit(){ if(!this.ply) this.ply={on:false,fp:false,pos:[0,0,0],vel:[0,0,0],yaw:0,pitch:.42,fpPitch:0,camD:5.2,ms:RP.createMotorState(),cfg:{...RP.DEFAULT_MOTOR},inp:{moveX:0,moveZ:0,yaw:0,sprint:false,jump:false},keys:new Set(),stick:[0,0],run:false,jump:false,fire:false,acc:0,shootT:0,shots:0,swim:false,depth:0}; if(!this.balls) this.balls=[]; return this.ply; },
  /* where the player starts: on the ring road, facing the mountain; without a road, the nearest dry land to the middle */
  playSpawnAt(){ const r=this.roads&&this.roads[0]; let x=0, z=0; if(r){ x=r.pts[0]; z=r.pts[1]; } else { const N=GE_N; let best=1e9; for(let j=8;j<N-8;j+=4) for(let i=8;i<N-8;i+=4){ const h=this.HW[j*N+i]; if(h>1.5&&h<60){ const px=((i+.5)/N-.5)*this.S, pz=((j+.5)/N-.5)*this.S, d=Math.hypot(px,pz); if(d<best){ best=d; x=px; z=pz; } } } }
    return [x,Math.max(this.hAt(x,z),this.baseWater?0:-1e9)+GP_HALF+GP_R+.3,z,Math.atan2(x,z)]; },
  playRespawn(){ const Y=this.playInit(), s=this.playSpawnAt(); Y.pos=[s[0],s[1],s[2]]; Y.yaw=s[3]; Y.ms=RP.createMotorState(); Y.vel=[0,0,0]; },
  /* camera modes: 0 orbit, 1 pill from behind, 2 through the pill's eyes, 3 free flight. A double tap steps to the next one. */
  playCycle(P){ P.camMode=GE_CAM[(Math.max(0,GE_CAM.indexOf(P.camMode))+1)%GE_CAM.length]; this.playSync(P); if(typeof refresh==='function'){ refresh(['camMode']); save(); } },
  playToggle(P){ P.camMode=P.camMode===GE_CAM[0]?GE_CAM[1]:GE_CAM[0]; this.playSync(P); if(typeof refresh==='function'){ refresh(['camMode']); save(); } },
  playSync(P){ const Y=this.playInit(), mi=GE_CAM.indexOf(P.camMode), player=mi===1||mi===2, fly=mi===3;
    if(fly&&!Y.fly){ this.flyStart(); Y.fly=true; } else if(!fly&&Y.fly){ Y.fly=false; this.camUp=null; }
    if(player&&!Y.on){ Y.on=true; if(!Y.spawned||Y.genN!==this.genN||Y.pos[1]<-50){ this.playRespawn(); Y.genN=this.genN; Y.spawned=true; } Y.fp=mi===2; }
    else if(!player&&Y.on) Y.on=false; else if(Y.on){ const fp=mi===2; if(fp!==Y.fp){ Y.fp=fp; if(!fp&&Y.camD<1.2) Y.camD=5.2; } }
    const ui=player?'play':fly?'fly':''; if(ui!==(Y.ui||'')){ Y.ui=ui; this.playUI(ui); } },
  /* Free flight, as in Cloud Lab 3D (after Cloud Surfing): always moving forward, a drag or the stick steers, pitch climbs and dives, the view banks into a turn.
     It starts from wherever the camera was looking. Speeds are in this world's metres, so the island is about half a minute across at the starting speed. */
  flyStart(){ const e=this.eye||[0,80,this.S*.6], f=this.cam?this.cam.f:[0,-.2,-1], g=Math.max(this.hAt(e[0],e[2]),this.baseWater?0:-1e9)+3, o=this.fly;
    const low=e[1]<g+8;   /* leaving the pill: take off from just above the grass, nose a little up */
    this.fly={x:e[0],y:low?g+8:e[1],z:e[2],yaw:Math.atan2(f[0],f[2]),pitch:low?Math.max(.12,Math.asin(clamp(f[1],-1,1))):clamp(Math.asin(clamp(f[1],-1,1)),-1.2,1.2),roll:0,yawV:0,pitchV:0,speed:o?Math.min(o.speed,60):30}; },
  flyStep(dt,P){ const F=this.fly, Y=this.ply, K=Y.keys; if(!F) return; dt=Math.min(dt,.05);
    const kx=(K.has('KeyD')||K.has('ArrowRight')?1:0)-(K.has('KeyA')||K.has('ArrowLeft')?1:0)+Y.stick[0], ky=(K.has('ArrowUp')?1:0)-(K.has('ArrowDown')?1:0)+Y.stick[1]; F.yawV-=kx*dt*2.4; F.pitchV+=ky*dt*1.6;
    const thr=(Y.fast||K.has('KeyW')?1:0)-(Y.slow||K.has('KeyS')?1:0); if(thr) F.speed=clamp((F.speed+4)*Math.exp(thr*dt*1.2)-4,0,400);
    F.yaw+=F.yawV*dt; F.pitch=clamp(F.pitch+F.pitchV*dt,-1.45,1.45); F.roll+=((-F.yawV*.42)-F.roll)*Math.min(1,dt*2.5); const damp=Math.exp(-dt*3.2); F.yawV*=damp; F.pitchV*=damp;
    const cp=Math.cos(F.pitch), lim=this.S*12; F.x=clamp(F.x+Math.sin(F.yaw)*cp*F.speed*dt,-lim,lim); F.y+=Math.sin(F.pitch)*F.speed*dt; F.z=clamp(F.z+Math.cos(F.yaw)*cp*F.speed*dt,-lim,lim);
    const g=P.flyDive!==false?this.hAt(F.x,F.z)+1.5:Math.max(this.hAt(F.x,F.z),this.waterAt(F.x,F.z),this.baseWater?0:-1e9)+2; if(F.y<g){ F.y=g; if(F.pitch<0) F.pitch*=Math.exp(-dt*5); }   /* skims the ground and the sea instead of passing through */
    F.y=Math.min(F.y,P.planet?P.planetR*3000:9000); },
  /* in player mode the rest of the engine sees a short camera distance, so detail levels, depth range and mesh density follow the pill, not the orbit sliders */
  playView(P){ const Y=this.ply; if(!Y||!(Y.on||Y.fly)) return P; const Q=Object.create(P);
    if(Y.fly&&this.fly){ const F=this.fly, agl=F.y-Math.max(this.hAt(F.x,F.z),this.baseWater?0:-1e9); Q.camDist=clamp(agl*1.3+4,6,1e6); Q.pitch=clamp(-F.pitch*57.3,4,80); Q.tx=F.x; Q.tz=F.z; return Q; } Q.camDist=Y.fp?3:Y.camD+1; Q.pitch=Y.fp?clamp(-Y.fpPitch*57.3,4,80):clamp(Y.pitch*57.3,4,80); Q.tx=Y.pos[0]; Q.tz=Y.pos[2]; return Q; },
  playCam(P,eye,ta){ const Y=this.ply; this.camUp=null; if(Y&&Y.fly&&this.fly){ const F=this.fly, cp=Math.cos(F.pitch), f=[Math.sin(F.yaw)*cp,Math.sin(F.pitch),Math.cos(F.yaw)*cp], rl=Math.hypot(f[0],f[2])||1e-6, r=[-f[2]/rl,0,f[0]/rl], u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]], cb=Math.cos(F.roll), sb=Math.sin(F.roll);
      eye[0]=F.x; eye[1]=F.y; eye[2]=F.z; ta[0]=F.x+f[0]; ta[1]=F.y+f[1]; ta[2]=F.z+f[2]; this.camUp=[u[0]*cb+r[0]*sb,u[1]*cb+r[1]*sb,u[2]*cb+r[2]*sb]; return; }   /* the up direction leans into the turn */
    if(!Y||!Y.on) return; const p=Y.pos, fx=-Math.sin(Y.yaw), fz=-Math.cos(Y.yaw);
    if(Y.fp){ const ce=Math.cos(Y.fpPitch); eye[0]=p[0]+fx*.05; eye[1]=p[1]+GP_HALF+GP_R*.35; eye[2]=p[2]+fz*.05; ta[0]=eye[0]+fx*ce; ta[1]=eye[1]+Math.sin(Y.fpPitch); ta[2]=eye[2]+fz*ce; return; }
    const sp=Math.sin(Y.pitch), cp=Math.cos(Y.pitch), fy=p[1]+.55, N3=this._n3||(this._n3=[0,0,0]); let d=Y.camD; ta[0]=p[0]; ta[1]=fy; ta[2]=p[2];
    for(let it=0;it<10&&d>.8;it++){ const ex=p[0]-fx*d*cp, ey=fy+d*sp, ez=p[2]-fz*d*cp; let ok=ey>Math.max(this.hAt(ex,ez),Y.swim&&Y.depth>.3?-1e9:this.waterAt(ex,ez))+.3;   /* pull in until the camera clears the ground, the water (unless the pill has dived: then it follows it under) and any object */
      if(ok&&this.ob){ const O=this.ob, m=Spatial.box('object',[ex-.3,ey-.3,ez-.3],[ex+.3,ey+.3,ez+.3],O.ids); for(let q=0;q<m;q++) if(this.objSdf(O.list[O.ids[q]],ex,ey,ez,N3)<.3){ ok=false; break; } }
      if(ok) break; d*=.8; }
    eye[0]=p[0]-fx*d*cp; eye[1]=fy+d*sp; eye[2]=p[2]-fz*d*cp;
    if(Y.swim&&Y.depth>.3){ const w=this.waterAt(eye[0],eye[2]); if(p[1]+GP_HALF+GP_R<w-.25&&eye[1]>w-.45) eye[1]=Math.max(w-.45,this.hAt(eye[0],eye[2])+.3); } },   /* the pill is under: keep the camera under the surface with it, not skimming the waves */
  /* push the pill (three spheres up its axis) out of the ground and out of any object it touches; what it touched goes to the motor as contacts */
  /* the deepest the swim level may go here: the bottom of the pill stays just above the bed */
  diveMax(x,z){ return Math.max(0,this.stillWaterAt(x,z)-1.1-this.hAt(x,z)-.05); },
  playCollide(pos,C){ const O=this.ob, N3=this._n3||(this._n3=[0,0,0]), Y=this.ply; Y.swim=false; this.trunkCollide(pos,C);
    for(let it=0;it<3;it++){ let any=false; for(let s=0;s<3;s++){ const oy=(s-1)*GP_HALF; let x=pos[0], y=pos[1]+oy, z=pos[2];
        let h=this.hAt(x,z), ws=this.waterAt(x,z); if(s===0&&ws-1.1>h){ const dp=Y.depth||0, st=dp>0?this.stillWaterAt(x,z):ws, gap=y-GP_R-(st+(ws-st)*Math.exp(-dp*.7)-1.1-dp); Y.swim=true;   /* deep water carries the pill chest-deep: it swims; diving lowers that level (and the waves fade with depth) */
          if(gap<0||(dp>0&&gap<.3&&Y.vel[1]<.5)){ pos[1]-=gap; if(gap<0) any=true; if(C) C.push({normal:{x:0,y:1,z:0},friction:.6,restitution:0}); } }   /* held to the level as it sinks while diving */
        else if(y-GP_R<h+.05){ this.nAt(x,z,N3); const pen=GP_R-(y-h)*N3[1]; if(pen>0){ pos[0]+=N3[0]*pen; pos[1]+=N3[1]*pen; pos[2]+=N3[2]*pen; any=true; if(C) C.push({normal:{x:N3[0],y:N3[1],z:N3[2]},friction:this.gripAt(x,z),restitution:0}); } }
        if(O&&O.list.length){ x=pos[0]; y=pos[1]+oy; z=pos[2]; const m=Spatial.box('object',[x-GP_R,y-GP_R,z-GP_R],[x+GP_R,y+GP_R,z+GP_R],O.ids);
          for(let q=0;q<m;q++){ const o=O.list[O.ids[q]], d=this.objSdf(o,pos[0],pos[1]+oy,pos[2],N3)-GP_R; if(d<0){ pos[0]-=N3[0]*d; pos[1]-=N3[1]*d; pos[2]-=N3[2]*d; any=true;
              if(C){ const rx=pos[0]-o.c[0], rz=pos[2]-o.c[2]; C.push({normal:{x:N3[0],y:N3[1],z:N3[2]},friction:o.mu,restitution:o.e,surfaceVelocity:{x:o.w*rz,y:o.vb,z:-o.w*rx}}); } } } } }
      if(!any) break; } },
  /* one fixed step of the Roll Pit motor: input and gravity in, move and slide here, contact rules out, then ride whatever floor is moving */
  playStep(P,dt){ const Y=this.ply, ms=Y.ms, cfg=Y.cfg, K=Y.keys, inp=Y.inp; cfg.gravity=P.gravity; cfg.walkSpeed=Y.swim?3.2:6.4; cfg.runSpeed=Y.swim?4.6:10;
    inp.moveX=clamp(Y.stick[0]+(K.has('KeyD')||K.has('ArrowRight')?1:0)-(K.has('KeyA')||K.has('ArrowLeft')?1:0),-1,1); inp.moveZ=clamp(Y.stick[1]+(K.has('KeyW')||K.has('ArrowUp')?1:0)-(K.has('KeyS')||K.has('ArrowDown')?1:0),-1,1);
    inp.yaw=Y.yaw; inp.sprint=Y.run||K.has('ShiftLeft')||K.has('ShiftRight'); inp.jump=Y.jump||K.has('Space');
    if(this.inBush(Y.pos[0],Y.pos[2])){ inp.moveX*=.45; inp.moveZ*=.45; inp.sprint=false; }   /* bushes slow you down, they do not stop you */
    /* swimming: look down and swim forward to dive along the view (less forward speed the steeper); look up to swim up; jump under water swims straight up.
       Otherwise the pill floats slowly back up to the surface and stays held there, as before. Y.depth = how far below the surface float level it is. */
    if(Y.swim){ const el=Y.fp?Y.fpPitch:clamp(.45-Y.pitch*1.05,-1,.9), sp=inp.sprint?cfg.runSpeed:cfg.walkSpeed, f=inp.moveZ, d0=Y.depth||0; let vy=.6;
      if(f>.1&&el<-.2){ vy=sp*f*Math.sin(el+.2); const c=Math.cos(el); inp.moveX*=c; inp.moveZ*=c; }   /* past about 11 degrees down, so a glance at the water does not dive */
      else if(f>.1&&el>.2&&d0>0) vy=Math.max(vy,sp*f*Math.sin(el-.2));
      if(inp.jump&&d0>.05){ vy=Math.max(vy,sp); inp.jump=false; }
      Y.depth=clamp(d0-vy*dt,0,this.diveMax(Y.pos[0],Y.pos[2])); }
    else Y.depth=0;
    const pre=RP.motorPreStep(ms,inp,cfg,dt), d=pre.desired, p=Y.pos, x0=p[0], y0=p[1], z0=p[2], C=[], n=Math.max(1,Math.ceil(Math.hypot(d.x,d.y,d.z)/(GP_R*.5)));
    for(let k=0;k<n;k++){ p[0]+=d.x/n; p[1]+=d.y/n; p[2]+=d.z/n; this.playCollide(p,C); }
    if(pre.snap&&ms.grounded&&!Y.swim){ const foot=p[1]-GP_HALF-GP_R, h=this.hAt(p[0],p[2]), gap=foot-h; if(gap>0&&gap<.28){ p[1]-=gap; const N3=this.nAt(p[0],p[2],this._n3); C.push({normal:{x:N3[0],y:N3[1],z:N3[2]},friction:this.gripAt(p[0],p[2]),restitution:0}); } }   /* stay on the ground going downhill */
    const out=RP.motorPostStep(ms,C,d,{x:p[0]-x0,y:p[1]-y0,z:p[2]-z0},cfg,dt); p[0]=x0+out.x+pre.carry.x; p[1]=y0+out.y+pre.carry.y; p[2]=z0+out.z+pre.carry.z; this.playCollide(p,null);
    const lim=this.S*.75; p[0]=clamp(p[0],-lim,lim); p[2]=clamp(p[2],-lim,lim); Y.vel[0]=(p[0]-x0)/dt; Y.vel[1]=(p[1]-y0)/dt; Y.vel[2]=(p[2]-z0)/dt; if(p[1]<-120) this.playRespawn();
    Y.shootT-=dt; if((Y.fire||K.has('KeyF')||K.has('KeyE'))&&Y.shootT<=0){ this.playShoot(P); Y.shootT=.22; } },
  /* a shot leaves the pill along the view; the twenty-first shot replaces the oldest */
  playShoot(P){ const Y=this.playInit(), el=Y.fp?Y.fpPitch:clamp(.42-Y.pitch*.75,-.5,.75), ce=Math.cos(el), dx=-Math.sin(Y.yaw)*ce, dy=Math.sin(el), dz=-Math.cos(Y.yaw)*ce, r=P.shotSize, m=RP.massOf(300,RP.sphereVolume(r)), o=GP_R+r+.25;
    const b={p:[Y.pos[0]+dx*o,Y.pos[1]+.3+dy*o,Y.pos[2]+dz*o],v:[dx*P.shotSpeed+Y.vel[0]*.5,dy*P.shotSpeed+Math.max(0,Y.vel[1])*.5,dz*P.shotSpeed+Y.vel[2]*.5],w:[0,0,0],q:[0,0,0,1],R:new Float32Array([1,0,0,0,1,0,0,0,1]),r,m,col:GP_COL[Y.shots%GP_COL.length].concat(GP_MATS[Y.shots%GP_MATS.length]+.05),air:true};
    Y.shots++; this.balls.push(b); while(this.balls.length>GP_MAX) this.balls.shift(); this.events.emit('shot',{origin:b.p.slice(),dir:[dx,dy,dz],speed:P.shotSpeed,n:Y.shots}); },
  /* rigid spheres: gravity, air drag, buoyancy and water drag from physics-core; impulses with restitution and Coulomb friction against the ground, the objects, each other and the pill */
  ballsStep(P,dt){ const A=this.balls, n=A.length; if(!n) return; const O=this.ob, Y=this.ply, g={x:0,y:-P.gravity,z:0}, F=this._f3||(this._f3={x:0,y:0,z:0}), Cc=this._c3||(this._c3={x:0,y:0,z:0}), Vv=this._v3||(this._v3={x:0,y:0,z:0}), N3=this._n3||(this._n3=[0,0,0]), fluid=this._fl||(this._fl={surfaceY:0,density:RP.RHO_WATER,linearDamping:1.4,dragCd:RP.CD.sphere}), STILL={mass:Infinity,v:{x:0,y:0,z:0}};
    const hit=(b,nx,ny,nz,e,mu,sv)=>{ const other=sv?{mass:Infinity,v:sv}:STILL, rv=(b.v[0]-(sv?sv.x:0))*nx+(b.v[1]-(sv?sv.y:0))*ny+(b.v[2]-(sv?sv.z:0))*nz, res=RP.resolveContact({mass:b.m,v:{x:b.v[0],y:b.v[1],z:b.v[2]}},other,{x:-nx,y:-ny,z:-nz},rv>-1.2?0:e,mu); b.v[0]=res.va.x; b.v[1]=res.va.y; b.v[2]=res.va.z; };
    for(let i=n-1;i>=0;i--){ const b=A[i], p=b.p, v=b.v, r=b.r; let gx=0, gy=0, gz=0;
      /* forces */
      RP.quadraticDragInto(F,{x:v[0],y:v[1],z:v[2]},RP.RHO_AIR,RP.CD.sphere,Math.PI*r*r); let ax=F.x/b.m, ay=F.y/b.m-P.gravity, az=F.z/b.m;
      const ws=this.waterAt(p[0],p[2]); if(ws>p[1]-r){ fluid.surfaceY=ws; Cc.x=p[0]; Cc.y=p[1]; Cc.z=p[2]; Vv.x=v[0]; Vv.y=v[1]; Vv.z=v[2]; RP.fluidForceOnSphereInto(F,Cc,Vv,r,b.m,fluid,g); ax+=F.x/b.m; ay+=F.y/b.m; az+=F.z/b.m; }
      v[0]+=ax*dt; v[1]+=ay*dt; v[2]+=az*dt; const sp=Math.hypot(v[0],v[1],v[2]), cap=r*.9/dt; if(sp>cap){ const k=cap/sp; v[0]*=k; v[1]*=k; v[2]*=k; }   /* never more than a radius a step, so nothing is tunnelled */
      p[0]+=v[0]*dt; p[1]+=v[1]*dt; p[2]+=v[2]*dt;
      /* ground */
      const h=this.hAt(p[0],p[2]); if(p[1]-r<h+.02){ this.nAt(p[0],p[2],N3); const pen=r-(p[1]-h)*N3[1]; if(pen>0){ p[0]+=N3[0]*pen; p[1]+=N3[1]*pen; p[2]+=N3[2]*pen; const id=this.ID[this.cellAt(p[0],p[2])]; hit(b,N3[0],N3[1],N3[2],P.shotBounce*(id===0||id===1||id===24||id===5?.35:1),id===15?.03:.6); gx=N3[0]; gy=N3[1]; gz=N3[2]; } }
      /* trees: a trunk bounces the ball; the leafy crown and bushes take its speed */
      this.colNear(p[0],p[2],(t,x,z,rr,th)=>{ const gy=this.hAt(x,z); if(p[1]<gy-r||p[1]>gy+th) return; const dx=p[0]-x, dz=p[2]-z, d=Math.hypot(dx,dz);
        if(t===0){ if(p[1]<gy+th*.45){ const R=rr+r; if(d<R&&d>1e-4){ const nx=dx/d, nz=dz/d; p[0]=x+nx*R; p[2]=z+nz*R; hit(b,nx,0,nz,P.shotBounce*.6,.5); } } else if(d<th*.32){ v[0]*=.92; v[1]*=.95; v[2]*=.92; } }
        else if(d<rr+r){ v[0]*=.9; v[1]*=.93; v[2]*=.9; } });
      /* floating objects, found through their tree */
      if(O&&O.list.length){ const m=Spatial.box('object',[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r],O.ids); for(let q=0;q<m;q++){ const o=O.list[O.ids[q]], d=this.objSdf(o,p[0],p[1],p[2],N3)-r; if(d<0){ p[0]-=N3[0]*d; p[1]-=N3[1]*d; p[2]-=N3[2]*d;
            const rx=p[0]-o.c[0], rz=p[2]-o.c[2]; hit(b,N3[0],N3[1],N3[2],Math.max(P.shotBounce,o.e),o.mu,{x:o.w*rz,y:o.vb,z:-o.w*rx}); if(N3[1]>.5){ gx=N3[0]; gy=N3[1]; gz=N3[2]; } } } }
      /* the pill kicks shots out of its way */
      if(Y&&Y.on){ const cy=clamp(p[1],Y.pos[1]-GP_HALF,Y.pos[1]+GP_HALF), dx=p[0]-Y.pos[0], dy=p[1]-cy, dz=p[2]-Y.pos[2], l=Math.hypot(dx,dy,dz), d=l-r-GP_R; if(d<0&&l>1e-6){ const nx=dx/l, ny=dy/l, nz=dz/l; p[0]-=nx*d; p[1]-=ny*d; p[2]-=nz*d; hit(b,nx,ny,nz,.3,.4,{x:Y.vel[0],y:Y.vel[1],z:Y.vel[2]}); } }
      /* rolling: on a surface the spin follows the slide-free rule, and rolling resistance slows it */
      if(gy>0){ const k=Math.exp(-.35*dt); v[0]*=k; v[2]*=k; const w=RP.rollingAngularVelocity({x:v[0],y:v[1],z:v[2]},r,{x:gx,y:gy,z:gz}); b.w[0]=w.x; b.w[1]=w.y; b.w[2]=w.z; }
      const q=b.q, wx=b.w[0]*dt*.5, wy=b.w[1]*dt*.5, wz=b.w[2]*dt*.5, qx=q[0]+wx*q[3]+wy*q[2]-wz*q[1], qy=q[1]+wy*q[3]+wz*q[0]-wx*q[2], qz=q[2]+wz*q[3]+wx*q[1]-wy*q[0], qw=q[3]-wx*q[0]-wy*q[1]-wz*q[2], ql=Math.hypot(qx,qy,qz,qw)||1; q[0]=qx/ql; q[1]=qy/ql; q[2]=qz/ql; q[3]=qw/ql;
      if(p[1]<-150||Math.abs(p[0])>this.S*2||Math.abs(p[2])>this.S*2) A.splice(i,1); }
    /* shot against shot: pairs come from a small tree rebuilt each step */
    const m=A.length; if(m||Spatial.layer('shot').n){ const B=this._bb&&this._bb.length>=m*6?this._bb:(this._bb=new Float32Array(GP_MAX*6)), ids=this._bi||(this._bi=new Int32Array(GP_MAX+2)); for(let i=0;i<m;i++){ const b=A[i]; B[i*6]=b.p[0]-b.r; B[i*6+1]=b.p[1]-b.r; B[i*6+2]=b.p[2]-b.r; B[i*6+3]=b.p[0]+b.r; B[i*6+4]=b.p[1]+b.r; B[i*6+5]=b.p[2]+b.r; }
      Spatial.set('shot',B,m,A);   /* the moving layer of the spatial index: anything may ask what shots are near */
      if(m>1) for(let i=0;i<m;i++){ const a=A[i], k=Spatial.box('shot',[B[i*6],B[i*6+1],B[i*6+2]],[B[i*6+3],B[i*6+4],B[i*6+5]],ids); for(let q=0;q<k;q++){ const j=ids[q]; if(j<=i) continue; const b=A[j], dx=b.p[0]-a.p[0], dy=b.p[1]-a.p[1], dz=b.p[2]-a.p[2], l=Math.hypot(dx,dy,dz), d=l-a.r-b.r; if(d>=0||l<1e-6) continue;
            const nx=dx/l, ny=dy/l, nz=dz/l, ka=b.m/(a.m+b.m), kb=1-ka; a.p[0]+=nx*d*ka; a.p[1]+=ny*d*ka; a.p[2]+=nz*d*ka; b.p[0]-=nx*d*kb; b.p[1]-=ny*d*kb; b.p[2]-=nz*d*kb;
            const res=RP.resolveContact({mass:a.m,v:{x:a.v[0],y:a.v[1],z:a.v[2]}},{mass:b.m,v:{x:b.v[0],y:b.v[1],z:b.v[2]}},{x:nx,y:ny,z:nz},P.shotBounce,.4); a.v[0]=res.va.x; a.v[1]=res.va.y; a.v[2]=res.va.z; b.v[0]=res.vb.x; b.v[1]=res.vb.y; b.v[2]=res.vb.z; } } }
    for(const b of A){ const q=b.q, x=q[0], y=q[1], z=q[2], w=q[3], R=b.R; R[0]=1-2*(y*y+z*z); R[1]=2*(x*y-z*w); R[2]=2*(x*z+y*w); R[3]=2*(x*y+z*w); R[4]=1-2*(x*x+z*z); R[5]=2*(y*z-x*w); R[6]=2*(x*z-y*w); R[7]=2*(y*z+x*w); R[8]=1-2*(x*x+y*y); } },
  playUpdate(dt,P){ const Y=this.playInit(); this.playSync(P); const sig=(P.floaters?1:0)+'|'+this.genN+'|'+(this.bendR||0); if(sig!==this.obSig&&this.HW){ this.obSig=sig; this.objBuild(P); }
    if(Y.fly) this.flyStep(dt,P);
    Y.acc=Math.min(Y.acc+dt,4*GP_H); while(Y.acc>=GP_H){ Y.acc-=GP_H; this.objUpdate((this.ptime=(this.ptime||0)+GP_H)); if(Y.on) this.playStep(P,GP_H); this.ballsStep(P,GP_H); } },

  /* ---------- controls on screen ---------- */
  playUI(on){ const old=document.getElementById('gePlayUI'); if(old) old.remove(); if(this._uiT){ clearInterval(this._uiT); this._uiT=0; } const Y=this.ply, fly=on==='fly'; Y.stick=[0,0]; Y.jump=Y.fire=Y.fast=Y.slow=false; if(!on) return;
    const root=document.createElement('div'); root.id='gePlayUI'; root.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const mk=(css,label)=>{ const d=document.createElement('div'); d.style.cssText='position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;border-radius:999px;background:rgba(18,20,26,.5);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);'+css; if(label) d.textContent=label; root.appendChild(d); return d; };
    const pad=mk('left:22px;bottom:118px;width:124px;height:124px;'), nub=document.createElement('div'); nub.style.cssText='width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.3);border:1px solid rgba(255,255,255,.5);pointer-events:none'; pad.appendChild(nub);
    let pid=null; const move=e=>{ const r=pad.getBoundingClientRect(), dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2), l=Math.hypot(dx,dy), k=l>44?44/l:1; nub.style.transform=`translate(${dx*k}px,${dy*k}px)`; Y.stick=[dx*k/44,-dy*k/44]; }, end=e=>{ if(e.pointerId!==pid) return; pid=null; nub.style.transform=''; Y.stick=[0,0]; };
    pad.addEventListener('pointerdown',e=>{ pid=e.pointerId; try{ pad.setPointerCapture(pid); }catch(_){ } move(e); e.preventDefault(); }); pad.addEventListener('pointermove',e=>{ if(e.pointerId===pid) move(e); }); pad.addEventListener('pointerup',end); pad.addEventListener('pointercancel',end);
    const hold=(el,set)=>{ const dn=e=>{ set(true); el.style.background='rgba(255,122,26,.75)'; try{ el.setPointerCapture(e.pointerId); }catch(_){ } e.preventDefault(); }, up=()=>{ set(false); el.style.background='rgba(18,20,26,.5)'; }; el.addEventListener('pointerdown',dn); el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up); };
    if(fly){ hold(mk('right:22px;bottom:200px;width:72px;height:72px;border-color:rgba(255,122,26,.9);','Faster'),v=>{ Y.fast=v; }); hold(mk('right:22px;bottom:118px;width:72px;height:72px;','Slower'),v=>{ Y.slow=v; }); } else {
    hold(mk('right:22px;bottom:118px;width:78px;height:78px;border-color:rgba(255,122,26,.9);','Shoot'),v=>{ Y.fire=v; });
    hold(mk('right:112px;bottom:112px;width:62px;height:62px;','Jump'),v=>{ Y.jump=v; });
    const run=mk('right:34px;bottom:208px;width:62px;height:62px;','Run'); run.addEventListener('pointerdown',e=>{ Y.run=!Y.run; run.style.background=Y.run?'rgba(255,122,26,.75)':'rgba(18,20,26,.5)'; e.preventDefault(); }); if(Y.run) run.style.background='rgba(255,122,26,.75)';
    const lb=mk('right:118px;bottom:190px;width:56px;height:56px;',GameEngine.spotLabel(state.game_engine.fx)); GameEngine.spotBtn=lb; lb.addEventListener('pointerdown',e=>{ e.preventDefault(); GameEngine.spotNext(state.game_engine.fx); }); }   /* the spot light: Off, Torch, Beam, Gobo */
    const exit=mk('left:50%;top:58px;transform:translateX(-50%);padding:7px 14px;','Orbit camera'); exit.addEventListener('pointerdown',e=>{ e.preventDefault(); this.playToggle(state.game_engine.fx); });
    const tip=mk('left:50%;bottom:74px;transform:translateX(-50%);padding:5px 12px;border:none;background:rgba(18,20,26,.35);font-weight:500;font-size:11.5px;white-space:nowrap;pointer-events:none;',fly?'Drag or stick to steer · pinch for speed · double-tap: next mode':'Drag to look · stick to move · double-tap: next mode'); setTimeout(()=>tip.remove(),6000);
    document.body.appendChild(root); this._uiT=setInterval(()=>{ if(typeof cur==='undefined'||cur!==GameEngine){ Y.on=false; Y.fly=false; Y.ui=''; this.camUp=null; this.playUI(false); } },600);
    if(!window.__geKeys){ window.__geKeys=1; const ok=e=>typeof cur!=='undefined'&&cur===GameEngine&&GameEngine.ply&&(GameEngine.ply.on||GameEngine.ply.fly)&&!/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'');
      window.addEventListener('keydown',e=>{ if(!ok(e)) return; if(e.code==='Escape'){ GameEngine.playToggle(state.game_engine.fx); return; } if(e.code==='KeyL'){ GameEngine.spotNext(state.game_engine.fx); return; } GameEngine.ply.keys.add(e.code); if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault(); });
      window.addEventListener('keyup',e=>{ if(GameEngine.ply) GameEngine.ply.keys.delete(e.code); }); window.addEventListener('blur',()=>{ if(GameEngine.ply) GameEngine.ply.keys.clear(); }); } },
  /* pinch or wheel: in player mode it moves the chase camera in and out, and all the way in is first person */
  zoom(f,P){ const Y=this.ply; if(Y&&Y.fly&&this.fly){ this.fly.speed=clamp((this.fly.speed+4)/f-4,0,400); return null; }
    if(Y&&Y.on){ if(Y.fp){ if(f>1.02){ Y.fp=false; Y.camD=1.6; P.camMode=GE_CAM[1]; return ['camMode']; } return null; } Y.camD=clamp(Y.camD*f,.9,16); if(Y.camD<=.95){ Y.fp=true; P.camMode=GE_CAM[2]; return ['camMode']; } return null; }
    P.camDist=clamp(P.camDist*f,15,P.planet?P.planetR*6000:4000); return ['camDist']; }
});

/* hooks into the engine: the play layer rides on its update, input, world generation and read-out */
/* Which controls show: a control that cannot do anything in the current mode is hidden (road settings without a road tool, brush settings with a camera tool, and so on).
   Rules are by setting name; the panel is re-checked when one of the settings they read changes or the panel is rebuilt. */
const GE_WHEN={ wxMode:P=>P.weather!=='Off', wxDensity:P=>P.weather!=='Off', wxWind:P=>P.weather!=='Off', wxDir:P=>P.weather!=='Off', wxHaze:P=>P.weather!=='Off', shaftI:P=>P.shafts!==GE_SHAFTS[0], shaftG:P=>P.shafts!==GE_SHAFTS[0], shaftSteps:P=>P.shafts===GE_SHAFTS[2], shaftDist:P=>P.shafts===GE_SHAFTS[2],
  spotPower:P=>P.spot!==GE_SPOTS[0], spotAngle:P=>P.spot!==GE_SPOTS[0], spotFog:P=>GE_SPOTS.indexOf(P.spot)>1, spotDust:P=>GE_SPOTS.indexOf(P.spot)>1, spotRange:P=>GE_SPOTS.indexOf(P.spot)>1, gobo:P=>P.spot===GE_SPOTS[3], goboSpin:P=>P.spot===GE_SPOTS[3],
  atmRayleigh:P=>P.sky===GE_SKY[2], atmMie:P=>P.sky===GE_SKY[2], atmMieG:P=>P.sky===GE_SKY[2], atmSun:P=>P.sky===GE_SKY[2], brushR:P=>GE_TOOLS.indexOf(P.tool)>1, brushS:P=>GE_TOOLS.indexOf(P.tool)>1, paintMat:P=>P.tool==='Paint material', roadType:P=>/road/i.test(P.tool), roadW:P=>/road/i.test(P.tool),
  ioMax:P=>P.ioMap===GE_IO[0], daySpeed:P=>!!P.dayRun, macroNear:P=>P.macroRes!=='Off', rootSize:P=>!!P.roots, talus:P=>P.thermal>0&&P.erosion>0, thermal:P=>P.erosion>0, reliefRes:P=>P.erosion>0,
  cloudQ:P=>P.sky===GE_SKY[0], cloudMarch:P=>P.sky===GE_SKY[0], cloudRise:P=>P.sky===GE_SKY[0], oceanDepth:P=>!!P.baseWater };
const GE_WHEN_GROUP={ 'Player & physics':P=>P.camMode!==GE_CAM[0] };
/* Each rule is written into its setting's schema entry as `when`, so the schema is the one place that says what a control is and when it shows.
   A new control can carry `when:P=>...` directly in the schema; this table only exists because the older entries are short arrays. */
for(const g in GameEngine.schema) for(const k in GameEngine.schema[g]) if(GE_WHEN[k]){ const d=GameEngine.schema[g][k]; GameEngine.schema[g][k]=Array.isArray(d)?{v:d[0],min:d[1],max:d[2],step:d[3],label:d[4],when:GE_WHEN[k]}:{...d,when:GE_WHEN[k]}; }
GameEngine.panelSync=function(P){ if(typeof panel==='undefined'||!panel) return; const first=panel.querySelector('.row'); if(!first) return;
  const sig=['tool','ioMap','dayRun','macroRes','roots','thermal','erosion','sky','baseWater','camMode'].map(k=>P[k]).join('|'); if(first.dataset.ge===sig) return; first.dataset.ge=sig;
  const L=this._lab||(this._lab=Object.fromEntries(Object.entries(this.defs).map(([k,d])=>[d.label||k,k])));
  for(const row of panel.querySelectorAll('.row')){ const lab=row.querySelector('label'), d=lab&&this.defs[L[lab.textContent]], w=d&&d.when; if(w) row.style.display=w(P)?'':'none'; }
  for(const d of panel.querySelectorAll('details')){ const sm=d.querySelector('summary'), w=sm&&GE_WHEN_GROUP[sm.textContent]; if(w) d.style.display=w(P)?'':'none'; } };
/* Budget: what a frame costs, counted at the source. Every draw call the engine makes is counted with its triangles (copies included); texture memory is summed from the textures it owns.
   Shown in the read-out and exposed as GameEngine.budget for the test script. A feature states these three numbers before it ships. */
GameEngine.countOn=function(){ if(gl.__ge) return; const K=gl.__ge={c:0,t:0}; for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){ const f=gl[n];
    gl[n]=function(m,a,b,c,d){ K.c++; K.t+=Math.floor((n[4]==='A'?b:a)/3)*(n==='drawArraysInstanced'?c:n==='drawElementsInstanced'?d:1); return f.apply(gl,arguments); }; } };
GameEngine.texMB=function(P){ const mip=1.333, r=+P.texRes||256, m=this.mac?this.mac.res:0, n=+P.reliefRes||1024; let b=(this.tx&&this.tx.comp?1.25:2)*GE_NL*r*r*4*mip+m*m*4*mip+(this.relInfo?n*n*(16+4)*mip:0)+2048*2048*4+512*512*4*mip+5*GE_N*GE_N*16;
  if(this.g) b+=(this.g.w||this.ow||0)*(this.g.h||this.oh||0)*4*3; return Math.round(b/1048576); };
{ const G=GameEngine, ptr=G.pointer, ptrUp=G.pointerUp, gen=G.generate, cmp=G.composeT, bake=G.bake, sct=G.scatter, hud=G.hud, tst=G.texStep, shm=G.shoreMap, rlb=G.reliefBake;
  G.texStep=function(P){ const r=tst.call(this,P); if(r){ this.macDirty=true; this.texBusyT=this.time; } return r; };
  G.shoreMap=function(P){ shm.call(this,P); this.macDirty=true; };
  G.reliefBake=function(P){ rlb.call(this,P); this.macDirty=true; };
  /* the frame's draw-call and triangle count: two small passes round the others */
  G.statsBegin=function(X){ this.countOn(); const K=gl.__ge; K.c=0; K.t=0; }; G.statsEnd=function(X){ const K=gl.__ge; this.budget={calls:K.c,tris:K.t,texMB:this.texMB(X.P0)}; };
  Predator.pass({fn:'statsBegin',sys:'renderer',label:null,reads:'',makes:'',at:0}); Predator.pass({fn:'statsEnd',sys:'renderer',label:null,reads:'P0',makes:'',at:1000});
  Predator.keep('camera',['ot']); Predator.keep('physics',['ptime']);
  Predator.freshIf('physics',function(){ this.ptime=this.time; if(this.ply) this.ply.acc=0; });   /* the physics clock (moving objects, the player, shots) starts on a whole step */
  Predator.freshIf('sky',function(){ this.shSig=null; this.csWarm=false; this.csR=null; if(typeof CloudSurf!=='undefined') CloudSurf.frame=0; });   /* clouds: no history, the same noise sequence; their shadow map again */
  Predator.step('player','player, physics, moving objects, fly camera',function(dt,t,P){ this.playUpdate(dt,P); },100);
  Predator.step('gui','panel sync',function(dt,t,P){ const now=performance.now(); if(now-(this._psT||0)>350){ this._psT=now; this.panelSync(P); } },110);
  G.generate=function(P){ if(this.mac) this.mac.ok=false; gen.call(this,P); this.genN=(this.genN||0)+1; this.balls=[]; this.macDirty=true; };
  G.composeT=function(P){ cmp.call(this,P); this.bkDirty=true; this.macDirty=true; };
  G.bake=function(why){ bake.call(this,why); this.bkDirty=true; this.macDirty=true; };
  G.scatter=function(P){ sct.call(this,P); this.bkDirty=true; };
  G.pointer=function(e,P){ const Y=this.playInit(); this.ptrDown=true; this.ptrT=this.time; if(e.first) Y.tap={t:performance.now(),moved:0}; else if(Y.tap) Y.tap.moved+=Math.abs(e.dx)+Math.abs(e.dy);
    if(Y.fly&&this.fly){ if(!e.first){ this.fly.yawV-=e.dx*7; this.fly.pitchV+=e.dy*7; } return; }   /* a drag steers: right turns right, up climbs */
    if(Y.on){ if(!e.first){ Y.yaw-=e.dx*3.4; if(Y.fp) Y.fpPitch=clamp(Y.fpPitch+e.dy*2.4,-1.35,1.35); else Y.pitch=clamp(Y.pitch-e.dy*2.4,.05,1.3); } return; }
    return ptr.call(this,e,P); };
  /* a double tap on the view (two short taps, no drag) swaps orbit camera and player; in orbit it only counts with a camera tool selected, so sculpting is never interrupted */
  G.pointerUp=function(e,P){ this.ptrDown=false; const Y=this.playInit(), now=performance.now(), tp=Y.tap; Y.tap=null; let dbl=false; P=P||state.game_engine.fx;
    if(tp&&tp.moved<.02&&now-tp.t<330){ if(now-(Y.lastTap||-1e9)<430){ dbl=true; Y.lastTap=-1e9; } else Y.lastTap=now; }
    if(dbl&&(Y.on||Y.fly||GE_TOOLS.indexOf(P.tool)<=1)){ this.draft=null; this.playCycle(P); return; }
    if(Y.on||Y.fly) return; return ptrUp.call(this,e,P); };
  G.hud=function(){ let s=hud.call(this); const K=this.bk, Y=this.ply, P=typeof state!=='undefined'&&state.game_engine?state.game_engine.fx:null; if(!K||!P||!P.playHud) return s;
    s+=` || buckets ${K.nVis}/256 in view (${K.tests} plane tests, ${K.draws} grid draws), water in ${K.nWet} · ${this.ob?(this.ob.drawn||0)+'/'+this.ob.list.length:0} objects in view (${this.ob?this.ob.inst||0:0} copies in ${this.ob?this.ob.calls||0:0} calls), ${this.balls?this.balls.length:0}/${GP_MAX} shots`;
    if(this.orb&&P.orbFx&&P.orbFx!==GE_ORBFX_OFF) s+=` \u00b7 effect object: ${P.orbFx}`;
    if(this.planetInfo) s+=` \u00b7 ${this.planetInfo}`;
    if(this.budget) s+=` \u00b7 budget ${this.budget.calls} calls, ${Math.round(this.budget.tris/1000)}k triangles, about ${this.budget.texMB} MB of textures`;
    if(this.mac&&this.mac.ok) s+=` · ground baked ${this.mac.res}² (${this.macN||0}x), used beyond ${P.macroNear} m`;
    if(this.relInfo) s+=` · ${this.relInfo}`;
    if(Y&&Y.fly&&this.fly) s+=` · flying ${Math.round(this.fly.speed*3.6)} km/h, ${Math.round(this.fly.y-Math.max(this.hAt(this.fly.x,this.fly.z),this.baseWater?0:-1e9))} m up`;
    if(Y&&Y.on) s+=` · player ${Y.fp?'first':'third'} person ${Math.hypot(Y.vel[0],Y.vel[2]).toFixed(1)} m/s ${Y.swim?(Y.depth>.15?'diving '+Y.depth.toFixed(1)+' m':'swimming'):Y.ms.grounded?'on ground':'in air'}${this.prS&&this.prS.n?' \u00b7 footprints '+this.prS.n:''}`; return s; }; }
CREDITS[0][1].push(['Game Engine player and physics','The pill, its character motor and the physics maths (contact impulses, drag, buoyancy, rolling, materials) are physics-core from Roll Pit · Physics Lab by dstewart3919. Roll Pit runs them on Rapier; here they run on a small height-map and signed-distance solver.','https://github.com/dstewart3919/roll-pit','Game Engine']);

/* collisions with plants: a tree's trunk is a hard cylinder (about 3% of its height, at least 22 cm); a bush is a soft disc that only slows the player.
   Kept in a 4 m grid, built with the plants, so a step checks a handful of nearby stems. */
Object.assign(GameEngine,{
  /* Plants you can bump into are filed in the spatial index from the plant chunks (also after a cached load): layer 'trunk' (hard) and layer 'bush' (soft).
     One box per plant, as wide as its trunk or bush and as tall as the world: height is the caller's own test. Items are x, z, radius, height. */
  colBuild(){ const ch=this.veg&&this.veg.ch; if(!ch) return; let nt=0, nb=0; for(const a of ch) for(let q=0;q+9<a.length;q+=10){ const k=a[q+8]; if(k<2) nt++; else if(k<3) nb++; }
    const mk=n=>({B:new Float32Array(Math.max(1,n)*6),I:new Float32Array(Math.max(1,n)*4),n:0}), T=mk(nt), U=mk(nb);
    for(const a of ch) for(let q=0;q+9<a.length;q+=10){ const k=a[q+8]; if(k>=3) continue; const x=a[q], z=a[q+2], h=a[q+6], r=k<2?Math.max(.22,h*.03):Math.max(.45,h*.42), L=k<2?T:U, i=L.n++; L.B.set([x-r,-1e5,z-r,x+r,1e5,z+r],i*6); L.I.set([x,z,r,h],i*4); }
    Spatial.set('trunk',T.B,T.n,T.I); Spatial.set('bush',U.B,U.n,U.I); this.colCh=ch; },
  /* every trunk (type 0) and bush (type 1) within reach of x, z: f(type, x, z, radius, height) */
  colNear(x,z,f,reach=4){ if(this.veg&&this.veg.ch&&this.colCh!==this.veg.ch) this.colBuild(); if(!this.colCh) return; const mn=[x-reach,-1,z-reach], mx=[x+reach,1,z+reach];
    for(let t=0;t<2;t++){ const L=Spatial.layer(t?'bush':'trunk'); if(!L.n) continue; if(L.ids.length<L.n) L.ids=new Int32Array(L.n); const I=L.items, k=Spatial.box(L.name,mn,mx,L.ids); for(let q=0;q<k;q++){ const o=L.ids[q]*4; f(t,I[o],I[o+1],I[o+2],I[o+3]); } } },
  trunkCollide(p,C){ this.colNear(p[0],p[2],(t,x,z,r)=>{ if(t!==0) return; const dx=p[0]-x, dz=p[2]-z, d=Math.hypot(dx,dz), R=r+GP_R; if(d<R&&d>1e-4){ const nx=dx/d, nz=dz/d; p[0]=x+nx*R; p[2]=z+nz*R; if(C) C.push({normal:{x:nx,y:0,z:nz},friction:.3,restitution:0}); } }); },
  inBush(x,z){ let b=false; this.colNear(x,z,(t,bx,bz,r)=>{ if(t===1&&!b&&Math.hypot(x-bx,z-bz)<r+GP_R*.5) b=true; }); return b; }
});
