/* =====================================================================
   v24 — Soft-Body Drop + Silk Cocoons (native WebGL2 ports of the user's three.js "web-effects" pack),
   Glow Cube (shader study of the "data cube" reference clip) and Spirit Trail (fluid wisp).
   RZ = small raster toolkit for these effects: indexed/instanced VAOs, a single-light shadow map,
   canvas textures, a seeded RNG, a GLB writer and a store-only ZIP writer (for mesh capture).
   ===================================================================== */
const RZ={
  H:'#version 300 es\nprecision highp float; precision highp sampler2D; precision highp sampler2DShadow;\n',
  /* camera-only GP.look (no backdrop colour fields) */
  look(o){ const L=GP.look({...o,ground:false}); delete L.bgTop; delete L.bgBottom; return L; },
  prog(vs,fs){ return program(RZ.H+NOISE+fs,RZ.H+NOISE+vs); },
  /* o: {P,N?,A?(loc2 per-vertex, size aN),I?,dyn?,inst?:[[loc,size],...]} */
  vao(o){ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const usage=o.dyn?gl.DYNAMIC_DRAW:gl.STATIC_DRAW;
    const buf=(data,loc,size)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,data,usage); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0); return b; };
    const r={vao,n:o.I?o.I.length:o.P.length/3,idx:!!o.I};
    r.pb=buf(o.P,0,3); if(o.N) r.nb=buf(o.N,1,3); if(o.A) r.ab=buf(o.A,2,o.aN||1);
    if(o.I){ r.ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,r.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,o.I instanceof Uint32Array?o.I:new Uint32Array(o.I),gl.STATIC_DRAW); }
    if(o.inst){ r.instB=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,r.instB); const st=o.inst.reduce((s,[,n])=>s+n,0)*4; let off=0;
      for(const [loc,n] of o.inst){ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,n,gl.FLOAT,false,st,off); gl.vertexAttribDivisor(loc,1); off+=n*4; } }
    gl.bindVertexArray(quadVAO);
    r.set=(b,data)=>{ gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferSubData(gl.ARRAY_BUFFER,0,data); };
    r.inst=data=>{ gl.bindBuffer(gl.ARRAY_BUFFER,r.instB); gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW); };
    r.draw=(mode=gl.TRIANGLES,inst=0)=>{ gl.bindVertexArray(vao); if(r.idx){ inst?gl.drawElementsInstanced(mode,r.n,gl.UNSIGNED_INT,0,inst):gl.drawElements(mode,r.n,gl.UNSIGNED_INT,0); } else { inst?gl.drawArraysInstanced(mode,0,r.n,inst):gl.drawArrays(mode,0,r.n); } };
    r.dispose=()=>{ gl.deleteVertexArray(vao); [r.pb,r.nb,r.ab,r.ib,r.instB].forEach(b=>b&&gl.deleteBuffer(b)); };
    return r; },
  shadowMap(S=2048){ const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,S,S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    [['TEXTURE_MIN_FILTER',gl.LINEAR],['TEXTURE_MAG_FILTER',gl.LINEAR],['TEXTURE_WRAP_S',gl.CLAMP_TO_EDGE],['TEXTURE_WRAP_T',gl.CLAMP_TO_EDGE],['TEXTURE_COMPARE_MODE',gl.COMPARE_REF_TO_TEXTURE],['TEXTURE_COMPARE_FUNC',gl.LEQUAL]].forEach(([k,v])=>gl.texParameteri(gl.TEXTURE_2D,gl[k],v));
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {tex,fb,w:S,h:S,dispose(){ gl.deleteTexture(tex); gl.deleteFramebuffer(fb); }}; },
  ortho(eye,ta,R,n,f){ const up=Math.abs(V3.nrm(V3.sub(eye,ta))[1])>.97?[1,0,0]:[0,1,0], V=M4.look(eye,ta,up);
    return M4.mul(new Float32Array([1/R,0,0,0, 0,1/R,0,0, 0,0,-2/(f-n),0, 0,0,-(f+n)/(f-n),1]),V); },
  canvasTex(c,{repeat=false,mip=true}={}){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
    const w=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w);
    if(mip){ gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); return {tex:t,dispose(){ gl.deleteTexture(t); }}; },
  /* mulberry32, as in the original pack's rng.js */
  rng(seed=1){ let a=(seed>>>0)||1; const nx=()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
    nx.range=(lo,hi)=>lo+(hi-lo)*nx(); nx.signed=()=>nx()*2-1; nx.unitVec=()=>{ const z=nx.signed(), t=nx()*Math.PI*2, r=Math.sqrt(1-z*z); return [r*Math.cos(t),z,r*Math.sin(t)]; }; return nx; },
  /* binary glTF 2.0: one mesh, POSITION/NORMAL/indices, metal-rough material */
  glb(pos,nrm,idx,name,mat){ const n=pos.length/3, mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9]; for(let i=0;i<n;i++) for(let k=0;k<3;k++){ mn[k]=Math.min(mn[k],pos[i*3+k]); mx[k]=Math.max(mx[k],pos[i*3+k]); }
    const I=new Uint32Array(idx), bin=new Uint8Array(pos.byteLength+nrm.byteLength+I.byteLength); bin.set(new Uint8Array(pos.buffer,pos.byteOffset,pos.byteLength),0); bin.set(new Uint8Array(nrm.buffer,nrm.byteOffset,nrm.byteLength),pos.byteLength); bin.set(new Uint8Array(I.buffer),pos.byteLength*2);
    const J={asset:{version:'2.0',generator:'FX Lab'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name}],meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material:0}]}],
      materials:[{name:name+'_mat',pbrMetallicRoughness:{baseColorFactor:[...mat.col,1],metallicFactor:mat.metal,roughnessFactor:mat.rough}}],buffers:[{byteLength:bin.length}],
      bufferViews:[{buffer:0,byteOffset:0,byteLength:pos.byteLength,target:34962},{buffer:0,byteOffset:pos.byteLength,byteLength:nrm.byteLength,target:34962},{buffer:0,byteOffset:pos.byteLength*2,byteLength:I.byteLength,target:34963}],
      accessors:[{bufferView:0,componentType:5126,count:n,type:'VEC3',min:mn,max:mx},{bufferView:1,componentType:5126,count:n,type:'VEC3'},{bufferView:2,componentType:5125,count:I.length,type:'SCALAR'}]};
    let js=new TextEncoder().encode(JSON.stringify(J)); const jp=(4-js.length%4)%4; if(jp){ const t=new Uint8Array(js.length+jp).fill(32); t.set(js); js=t; }
    const bp=(4-bin.length%4)%4, binP=new Uint8Array(bin.length+bp); binP.set(bin); const total=12+8+js.length+8+binP.length, out=new Uint8Array(total), dv=new DataView(out.buffer);
    dv.setUint32(0,0x46546C67,true); dv.setUint32(4,2,true); dv.setUint32(8,total,true); dv.setUint32(12,js.length,true); dv.setUint32(16,0x4E4F534A,true); out.set(js,20);
    dv.setUint32(20+js.length,binP.length,true); dv.setUint32(24+js.length,0x004E4942,true); out.set(binP,28+js.length); return out; },
  /* store-only zip (port of the pack's zip.js) */
  zip(files){ const T=RZ._crcT||(RZ._crcT=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })());
    const crc=u=>{ let c=0xffffffff; for(let i=0;i<u.length;i++) c=T[(c^u[i])&255]^(c>>>8); return (c^0xffffffff)>>>0; }, enc=new TextEncoder(), parts=[], cen=[]; let off=0;
    for(const f of files){ const nm=enc.encode(f.name), d=f.data, c=crc(d), lh=new DataView(new ArrayBuffer(30)); lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x800,true); lh.setUint32(14,c,true); lh.setUint32(18,d.length,true); lh.setUint32(22,d.length,true); lh.setUint16(26,nm.length,true);
      parts.push(new Uint8Array(lh.buffer),nm,d); const ch=new DataView(new ArrayBuffer(46)); ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true); ch.setUint16(8,0x800,true); ch.setUint32(16,c,true); ch.setUint32(20,d.length,true); ch.setUint32(24,d.length,true); ch.setUint16(28,nm.length,true); ch.setUint32(42,off,true);
      cen.push(new Uint8Array(ch.buffer),nm); off+=30+nm.length+d.length; }
    const cs=cen.reduce((s,a)=>s+a.length,0), end=new DataView(new ArrayBuffer(22)); end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true); end.setUint32(12,cs,true); end.setUint32(16,off,true);
    const all=[...parts,...cen,new Uint8Array(end.buffer)], out=new Uint8Array(all.reduce((s,a)=>s+a.length,0)); let p=0; for(const a of all){ out.set(a,p); p+=a.length; } return out; },
  async download(name,bytes){ const blob=new Blob([RZ.zip([{name,data:bytes}])],{type:'application/zip'}), zn=name.replace(/\.[^.]+$/,'')+'.zip';
    try{ if(window.claude&&window.claude.use){ const d=await window.claude.use('downloads'); await d.save({filename:zn,data:blob}); return 'Saved '+zn; } }catch(e){ if(e&&e.code==='declined') return 'Download declined'; }
    const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=zn; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000); return 'Exported '+zn; },
  /* ---- welded closed meshes (outward winding) ---- */
  fixWinding(P,I){ let v=0; for(let t=0;t<I.length;t+=3){ const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3; v+=P[a]*(P[b+1]*P[c+2]-P[b+2]*P[c+1])-P[a+1]*(P[b]*P[c+2]-P[b+2]*P[c])+P[a+2]*(P[b]*P[c+1]-P[b+1]*P[c]); }
    if(v<0) for(let t=0;t<I.length;t+=3){ const s=I[t+1]; I[t+1]=I[t+2]; I[t+2]=s; } return {P:new Float32Array(P),I:new Uint32Array(I)}; },
  /* surface of revolution around Y with pole points (profile[0] and profile[last] have r=0) */
  latheClosed(prof,seg){ const P=[],I=[]; P.push(0,prof[0][1],0); const rings=prof.length-2;
    for(let j=1;j<=rings;j++) for(let i=0;i<seg;i++){ const a=i/seg*Math.PI*2; P.push(Math.cos(a)*prof[j][0],prof[j][1],-Math.sin(a)*prof[j][0]); }
    const top=P.length/3; P.push(0,prof[prof.length-1][1],0); const R=(j,i)=>1+(j-1)*seg+(i%seg);
    for(let i=0;i<seg;i++) I.push(0,R(1,i+1),R(1,i)); for(let j=1;j<rings;j++) for(let i=0;i<seg;i++) I.push(R(j,i),R(j,i+1),R(j+1,i+1),R(j,i),R(j+1,i+1),R(j+1,i));
    for(let i=0;i<seg;i++) I.push(top,R(rings,i),R(rings,i+1)); return RZ.fixWinding(P,I); },
  torusClosed(R,r,seg,k){ const P=[],I=[]; for(let i=0;i<seg;i++){ const a=i/seg*Math.PI*2; for(let j=0;j<k;j++){ const b=j/k*Math.PI*2, rr=R+Math.cos(b)*r; P.push(Math.cos(a)*rr,Math.sin(b)*r,-Math.sin(a)*rr); } }
    for(let i=0;i<seg;i++) for(let j=0;j<k;j++){ const a=i*k+j,b=((i+1)%seg)*k+j,c=((i+1)%seg)*k+(j+1)%k,d=i*k+(j+1)%k; I.push(a,b,c,a,c,d); } return RZ.fixWinding(P,I); },
  smoothNormals(P,I,N){ N.fill(0); for(let t=0;t<I.length;t+=3){ const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3, ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2], wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2];
      const nx=uy*wz-uz*wy, ny=uz*wx-ux*wz, nz=ux*wy-uy*wx; N[a]+=nx;N[a+1]+=ny;N[a+2]+=nz; N[b]+=nx;N[b+1]+=ny;N[b+2]+=nz; N[c]+=nx;N[c+1]+=ny;N[c+2]+=nz; }
    for(let i=0;i<N.length;i+=3){ const l=Math.hypot(N[i],N[i+1],N[i+2])||1; N[i]/=l;N[i+1]/=l;N[i+2]/=l; } return N; },
  /* flat-shaded builders appended into a merged buffer {P,N,A(mat)} */
  addBox(M,c,h,mat){ for(const [ax,u,v,s] of [[0,1,2,1],[0,2,1,-1],[1,2,0,1],[1,0,2,-1],[2,0,1,1],[2,1,0,-1]]){ const b=M.P.length/3;
      for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ const p=[0,0,0],n=[0,0,0]; p[ax]=h[ax]*s; n[ax]=s; p[u]=h[u]*a; p[v]=h[v]*d; M.P.push(c[0]+p[0],c[1]+p[1],c[2]+p[2]); M.N.push(...n); M.A.push(mat); }
      M.I.push(b,b+1,b+2,b,b+2,b+3); } },
  /* revolve a 2D polyline profile [[r,y],..] around Y with hard edges per segment (cylinders, tubes) */
  addLathe(M,c,prof,seg,mat,closed){ const last=closed?prof.length:prof.length-1;
    for(let s=0;s<last;s++){ const A=prof[s],B=prof[(s+1)%prof.length], dr=B[0]-A[0], dy=B[1]-A[1], l=Math.hypot(dr,dy)||1, nr=dy/l, ny=-dr/l, b=M.P.length/3;
      for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2, ca=Math.cos(a), sa=-Math.sin(a); for(const Q of [A,B]){ M.P.push(c[0]+ca*Q[0],c[1]+Q[1],c[2]+sa*Q[0]); M.N.push(ca*nr,ny,sa*nr); M.A.push(mat); } }
      for(let i=0;i<seg;i++){ const k=b+i*2; M.I.push(k,k+2,k+3,k,k+3,k+1); } } },
  addTorus(M,c,R,r,mat){ const seg=48,k=12,b=M.P.length/3; for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2; for(let j=0;j<=k;j++){ const q=j/k*Math.PI*2, rr=R+Math.cos(q)*r;
      M.P.push(c[0]+Math.cos(a)*rr,c[1]+Math.sin(q)*r,c[2]-Math.sin(a)*rr); M.N.push(Math.cos(a)*Math.cos(q),Math.sin(q),-Math.sin(a)*Math.cos(q)); M.A.push(mat); } }
    for(let i=0;i<seg;i++) for(let j=0;j<k;j++){ const a=b+i*(k+1)+j, d=a+k+1; M.I.push(a,d,d+1,a,d+1,a+1); } }
};

/* =====================================================================
   Soft-Body Drop — port of the pack's position-based soft body (shape matching, Müller 2005; rotation
   extraction, Müller 2016; edge cohesion; volume preservation; plasticity near 100 %), against signed-
   distance colliders with static + kinetic friction. Implementation changes vs. the original:
   no per-call allocations in the collision loop, contact normals from the single nearest collider
   (6 SDF calls instead of 6 × all colliders), preallocated covariance, live per-lane softness (no rebuild).
   ===================================================================== */
const SB_SDF={
  plane:(o,x,y,z)=>y-o.y,
  box:(o,x,y,z)=>{ const qx=Math.abs(x-o.c[0])-o.h[0], qy=Math.abs(y-o.c[1])-o.h[1], qz=Math.abs(z-o.c[2])-o.h[2]; return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0); },
  cylY:(o,x,y,z)=>{ const dx=Math.hypot(x-o.c[0],z-o.c[2])-o.r, dy=Math.abs(y-o.c[1])-o.hh; return Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(Math.max(dx,dy),0); },
  tubeY:(o,x,y,z)=>{ const dx=Math.abs(Math.hypot(x-o.c[0],z-o.c[2])-o.R)-o.t, dy=Math.abs(y-o.c[1])-o.hh; return Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(Math.max(dx,dy),0); } };
const sbBounds=o=>o.type==='plane'?null:o.type==='box'?{c:o.c,R:Math.hypot(...o.h)}:o.type==='cylY'?{c:o.c,R:Math.hypot(o.r,o.hh)}:{c:o.c,R:Math.hypot(o.R+o.t,o.hh)};
const sbQmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const sbQmat=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)];
const sbEuler=(rx,ry,rz)=>{ const h=Math.PI/360; return sbQmul(sbQmul([Math.sin(rx*h),0,0,Math.cos(rx*h)],[0,Math.sin(ry*h),0,Math.cos(ry*h)]),[0,0,Math.sin(rz*h),Math.cos(rz*h)]); };
class SoftBodyPB {
  constructor(base,{offset=[0,0,0],rotation=[0,0,0],velocity=[0,0,0]}={}){ const pos=base.P, index=base.I, n=this.n=pos.length/3; this.index=index; this.edges=base.edges;
    const c=[0,0,0]; for(let i=0;i<n;i++) for(let k=0;k<3;k++) c[k]+=pos[i*3+k]/n;
    this.q=new Float32Array(n*3); for(let i=0;i<n;i++) for(let k=0;k<3;k++) this.q[i*3+k]=pos[i*3+k]-c[k];
    this.quat=sbEuler(...rotation); const R=sbQmat(this.quat); this.x=new Float32Array(n*3); this.p=new Float32Array(n*3); this.v=new Float32Array(n*3);
    for(let i=0;i<n;i++){ const qx=this.q[i*3],qy=this.q[i*3+1],qz=this.q[i*3+2]; const w=[R[0]*qx+R[3]*qy+R[6]*qz,R[1]*qx+R[4]*qy+R[7]*qz,R[2]*qx+R[5]*qy+R[8]*qz];
      for(let k=0;k<3;k++){ this.x[i*3+k]=w[k]+offset[k]; this.v[i*3+k]=velocity[k]; } }
    this.L=Float32Array.from(base.L0); this.radius=base.radius; this.V0=this.volume(this.x); this.nrm=new Float32Array(n*3); this.A=new Float64Array(9); this.contacts=0; this.sleep=0; }
  volume(P){ let v=0; const I=this.index; for(let t=0;t<I.length;t+=3){ const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3; v+=P[a]*(P[b+1]*P[c+2]-P[b+2]*P[c+1])-P[a+1]*(P[b]*P[c+2]-P[b+2]*P[c])+P[a+2]*(P[b]*P[c+1]-P[b+1]*P[c]); } return v/6; }
  step(dt,colliders,P){ const sub=Math.max(1,P.substeps|0), h=dt/sub, n=this.n, s=Math.max(0,Math.min(1,P.softness));
    const alpha=s<=0?1:Math.max(.012,Math.pow(1-s,2.2)), plastic=Math.pow(s,4)*P.plasticity, ke=.35+.45*(1-s), g=P.gravity, damp=Math.pow(P.damping,1/sub), fr=P.friction, r=this.radius;
    const X=this.x,Pp=this.p,V=this.v,Q=this.q,E=this.edges,L=this.L,A=this.A;
    /* broad phase once per frame */
    let cx=0,cy=0,cz=0; for(let i=0;i<n;i++){ cx+=X[i*3]/n; cy+=X[i*3+1]/n; cz+=X[i*3+2]/n; } let ext=0; for(let i=0;i<n;i++) ext=Math.max(ext,Math.hypot(X[i*3]-cx,X[i*3+1]-cy,X[i*3+2]-cz));
    const near=[]; for(const o of colliders){ const b=sbBounds(o); if(!b||Math.hypot(b.c[0]-cx,b.c[1]-cy,b.c[2]-cz)<b.R+ext+1) near.push(o); }
    const nn=near.length; this.contacts=0;
    for(let it=0;it<sub;it++){
      for(let i=0;i<n;i++){ V[i*3+1]+=g*h; for(let k=0;k<3;k++){ V[i*3+k]*=damp; Pp[i*3+k]=X[i*3+k]+V[i*3+k]*h; } }
      /* shape matching */
      let c0=0,c1=0,c2=0; for(let i=0;i<n;i++){ c0+=Pp[i*3]; c1+=Pp[i*3+1]; c2+=Pp[i*3+2]; } c0/=n; c1/=n; c2/=n; A.fill(0);
      for(let i=0;i<n;i++){ const px=Pp[i*3]-c0,py=Pp[i*3+1]-c1,pz=Pp[i*3+2]-c2,qx=Q[i*3],qy=Q[i*3+1],qz=Q[i*3+2];
        A[0]+=px*qx;A[1]+=py*qx;A[2]+=pz*qx;A[3]+=px*qy;A[4]+=py*qy;A[5]+=pz*qy;A[6]+=px*qz;A[7]+=py*qz;A[8]+=pz*qz; }
      let q=this.quat; for(let k=0;k<12;k++){ const R=sbQmat(q); let ox=0,oy=0,oz=0,den=0;
        for(let col=0;col<3;col++){ const r0=R[col*3],r1=R[col*3+1],r2=R[col*3+2],a0=A[col*3],a1=A[col*3+1],a2=A[col*3+2]; ox+=r1*a2-r2*a1; oy+=r2*a0-r0*a2; oz+=r0*a1-r1*a0; den+=r0*a0+r1*a1+r2*a2; }
        const s2=1/(Math.abs(den)+1e-9); ox*=s2; oy*=s2; oz*=s2; const w=Math.hypot(ox,oy,oz); if(w<1e-9) break; const sh=Math.sin(w/2)/w;
        q=sbQmul([ox*sh,oy*sh,oz*sh,Math.cos(w/2)],q); const l=Math.hypot(...q)||1; q=q.map(v=>v/l); }
      this.quat=q; const R=sbQmat(q);
      for(let i=0;i<n;i++){ const qx=Q[i*3],qy=Q[i*3+1],qz=Q[i*3+2];
        Pp[i*3]+=(R[0]*qx+R[3]*qy+R[6]*qz+c0-Pp[i*3])*alpha; Pp[i*3+1]+=(R[1]*qx+R[4]*qy+R[7]*qz+c1-Pp[i*3+1])*alpha; Pp[i*3+2]+=(R[2]*qx+R[5]*qy+R[8]*qz+c2-Pp[i*3+2])*alpha; }
      if(alpha<1){
        for(let pass=0;pass<2;pass++) for(let j=0;j<L.length;j++){ const a=E[j*2]*3,b=E[j*2+1]*3, dx=Pp[b]-Pp[a],dy=Pp[b+1]-Pp[a+1],dz=Pp[b+2]-Pp[a+2], d=Math.hypot(dx,dy,dz)||1e-9, f=(d-L[j])/d*.5*ke;
          Pp[a]+=dx*f;Pp[a+1]+=dy*f;Pp[a+2]+=dz*f; Pp[b]-=dx*f;Pp[b+1]-=dy*f;Pp[b+2]-=dz*f; }
        /* volume preservation along vertex normals */
        const I=this.index,N=this.nrm; N.fill(0); let area=0;
        for(let t=0;t<I.length;t+=3){ const a=I[t]*3,b=I[t+1]*3,cc=I[t+2]*3, ux=Pp[b]-Pp[a],uy=Pp[b+1]-Pp[a+1],uz=Pp[b+2]-Pp[a+2], wx=Pp[cc]-Pp[a],wy=Pp[cc+1]-Pp[a+1],wz=Pp[cc+2]-Pp[a+2];
          const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx; area+=Math.hypot(nx,ny,nz)/2; N[a]+=nx;N[a+1]+=ny;N[a+2]+=nz; N[b]+=nx;N[b+1]+=ny;N[b+2]+=nz; N[cc]+=nx;N[cc+1]+=ny;N[cc+2]+=nz; }
        const push=(this.V0-this.volume(Pp))/Math.max(1e-9,area)*P.volume;
        for(let i=0;i<n;i++){ const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1; Pp[i*3]+=N[i*3]/l*push; Pp[i*3+1]+=N[i*3+1]/l*push; Pp[i*3+2]+=N[i*3+2]/l*push; }
        if(plastic>0){ let m0=0,m1=0,m2=0;
          for(let i=0;i<n;i++){ const dx=Pp[i*3]-c0,dy=Pp[i*3+1]-c1,dz=Pp[i*3+2]-c2, lx=R[0]*dx+R[1]*dy+R[2]*dz, ly=R[3]*dx+R[4]*dy+R[5]*dz, lz=R[6]*dx+R[7]*dy+R[8]*dz;
            Q[i*3]+=(lx-Q[i*3])*plastic; Q[i*3+1]+=(ly-Q[i*3+1])*plastic; Q[i*3+2]+=(lz-Q[i*3+2])*plastic; m0+=Q[i*3]/n; m1+=Q[i*3+1]/n; m2+=Q[i*3+2]/n; }
          for(let i=0;i<n;i++){ Q[i*3]-=m0; Q[i*3+1]-=m1; Q[i*3+2]-=m2; }
          for(let j=0;j<L.length;j++){ const a=E[j*2]*3,b=E[j*2+1]*3; L[j]+=(Math.hypot(Pp[a]-Pp[b],Pp[a+1]-Pp[b+1],Pp[a+2]-Pp[b+2])-L[j])*plastic; } } }
      /* collisions + friction: nearest collider, normal from its own SDF */
      for(let i=0;i<n;i++){ const x=Pp[i*3],y=Pp[i*3+1],z=Pp[i*3+2]; let d=1e9,o=null; for(let k=0;k<nn;k++){ const dd=SB_SDF[near[k].type](near[k],x,y,z); if(dd<d){ d=dd; o=near[k]; } }
        if(d>=r||!o) continue; const F=SB_SDF[o.type], e=1e-4;
        let nx=F(o,x+e,y,z)-F(o,x-e,y,z), ny=F(o,x,y+e,z)-F(o,x,y-e,z), nz=F(o,x,y,z+e)-F(o,x,y,z-e); const l=Math.hypot(nx,ny,nz)||1; nx/=l;ny/=l;nz/=l;
        const pen=r-d; Pp[i*3]+=nx*pen; Pp[i*3+1]+=ny*pen; Pp[i*3+2]+=nz*pen;
        const mx=Pp[i*3]-X[i*3],my=Pp[i*3+1]-X[i*3+1],mz=Pp[i*3+2]-X[i*3+2],mn=mx*nx+my*ny+mz*nz, tx=mx-nx*mn,ty=my-ny*mn,tz=mz-nz*mn, tl=Math.hypot(tx,ty,tz);
        const k=tl<pen*P.staticFriction*(fr>0?1:0)?1:fr; Pp[i*3]-=tx*k; Pp[i*3+1]-=ty*k; Pp[i*3+2]-=tz*k; this.contacts++; }
      for(let i=0;i<n*3;i++){ V[i]=(Pp[i]-X[i])/h; X[i]=Pp[i]; } } } }

const SB_SCENES={
  'Pegs pedestal':{bg:'#b59ca9',spawn:{offset:[.02,1.75,0],rotation:[0,6,90]},build(a){ a.box([0,.4,0],[.4,.4,.4],0,true); a.ring([0,.802,0],.24,.02);
    [[.13,.07],[-.13,.07],[.13,-.07],[-.13,-.07]].forEach(([x,z],i)=>a.cyl([x,.98,z],.04,.18,i%2?1:0)); }},
  'Staircase':{bg:'#b59ca9',spawn:{offset:[-.6,1.55,0],rotation:[0,0,0],velocity:[.7,0,0]},build(a){ for(let i=0;i<7;i++){ const top=1.25-i*.13, x=-.62+i*.16; a.box([x,top/2,0],[.08,top/2,.28],0,true); } a.box([.62,.3,0],[.12,.3,.28],0,true); }},
  'Narrow pipe':{bg:'#1f3d66',spawn:{offset:[0,2,0],rotation:[0,0,4]},build(a){ a.box([0,.25,0],[.32,.25,.32],0,false); a.tube([0,1.15,0],.082,.012,.32); }},
  'Ledge drape':{bg:'#c5ced9',spawn:{offset:[0,1.02,0],rotation:[0,0,90]},build(a){ a.box([-.15,.45,0],[.32,.45,.3],2,true); }} };
function sbBodyMesh(kind){ let m;
  if(kind==='Ball'){ const rings=11, prof=[]; for(let i=0;i<=rings;i++){ const t=-Math.PI/2+i/rings*Math.PI; prof.push([i===0||i===rings?0:Math.cos(t)*.11,Math.sin(t)*.11]); } m=RZ.latheClosed(prof,22); }
  else if(kind==='Donut') m=RZ.torusClosed(.1,.045,26,13);
  else { const R=.09,Lh=.16,prof=[]; for(let i=0;i<=8;i++){ const a=-Math.PI/2+i/8*Math.PI/2; prof.push([i===0?0:Math.cos(a)*R,-Lh+Math.sin(a)*R]); }
    for(let i=0;i<=8;i++){ const a=i/8*Math.PI/2; prof.push([i===8?0:Math.cos(a)*R,Lh+Math.sin(a)*R]); } m=RZ.latheClosed(prof,22); }
  const n=m.P.length/3, set=new Set(), e=[]; for(let t=0;t<m.I.length;t+=3) for(let j=0;j<3;j++){ const a=m.I[t+j],b=m.I[t+(j+1)%3],k=a<b?a*n+b:b*n+a; if(!set.has(k)){ set.add(k); e.push(a,b); } }
  m.edges=Uint32Array.from(e); m.L0=new Float32Array(e.length/2); let s=0; for(let j=0;j<m.L0.length;j++){ const a=e[j*2]*3,b=e[j*2+1]*3; m.L0[j]=Math.hypot(m.P[a]-m.P[b],m.P[a+1]-m.P[b+1],m.P[a+2]-m.P[b+2]); s+=m.L0[j]; }
  m.radius=s/m.L0.length*.5; return m; }
/* shared lit-mesh shader (sun + hemisphere + studio env reflection + PCF shadow), materials by id */
const SB_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aM; uniform mat4 uVP; uniform float uMatU; uniform int uUseA;
  out vec3 vW,vN; flat out float vM; void main(){ vW=aP; vN=aN; vM=uUseA==1?aM:uMatU; gl_Position=uVP*vec4(aP,1.); }`;
const SB_FS=`in vec3 vW,vN; flat in float vM; out vec4 o;
  uniform vec3 uEye,uSun,uSunC,uSky,uGnd,uBg,uBody; uniform float uMetal,uRough,uShSoft,uEnvI; uniform mat4 uLVP; uniform sampler2DShadow uSh;
  float shadowAt(vec3 p,vec3 n){ vec4 l=uLVP*vec4(p+n*.006,1.); vec3 q=l.xyz/l.w*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.;
    float s=0.; vec2 tx=vec2(1./2048.)*uShSoft; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=texture(uSh,vec3(q.xy+vec2(x,y)*tx,q.z-.0009)); return s/25.; }
  vec3 env(vec3 r){ vec3 c=mix(uGnd*.6,uSky,smoothstep(-.25,.35,r.y)); c+=vec3(1.)*3.*smoothstep(.75,.9,r.y)*smoothstep(.5,.2,abs(r.x)); /* overhead softbox */
    c+=vec3(1.,.95,.9)*1.4*smoothstep(.9,.97,dot(r,normalize(vec3(-.8,.35,.5)))); return c; }
  float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 v=normalize(uEye-vW); int m=int(vM+.5);
    float sh=shadowAt(vW,n);
    if(m==3){ float r=length(vW.xz-uEye.xz); o=vec4(uBg*mix(.6,1.,sh)*mix(1.,.93,smoothstep(2.,12.,length(vW.xz))),1.); return; }
    vec3 alb; float met=0., ro=.9;
    if(m==0){ float g=noise(vW*95.)*.5+noise(vW*23.)*.35+noise(vW*5.)*.25; alb=vec3(.16,.16,.165)*(.7+.5*g); float cr=abs(noise(vW*6.+3.)-.5); alb*=mix(.55,1.,smoothstep(.0,.025,cr)); ro=.92; }
    else if(m==1){ alb=vec3(1.,.52,.09); met=1.; ro=.18; }
    else if(m==2){ float vv=abs(sin(vW.x*7.+vW.y*3.+fbm(vW*3.,4)*6.)); alb=vec3(.62,.61,.6)*(.85+.15*noise(vW*40.))*mix(.75,1.,smoothstep(0.,.12,vv)); ro=.35; }
    else { alb=uBody; met=uMetal; ro=uRough; }
    vec3 L=normalize(uSun), H=normalize(L+v); float nl=max(dot(n,L),0.), nv=max(dot(n,v),1e-3), nh=max(dot(n,H),0.), a=max(ro*ro,.02);
    vec3 F0=mix(vec3(.04),alb,met), F=F0+(1.-F0)*pow(1.-max(dot(H,v),0.),5.); float G=nl*nv/((nl*(1.-a)+a)*(nv*(1.-a)+a)+1e-4);
    vec3 spec=F*ggx(nh,a)*G/(4.*nl*nv+1e-4)*nl, dif=(1.-met)*alb*nl/3.14159;
    vec3 Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.), R=reflect(-v,n);
    vec3 amb=(1.-met)*alb*mix(uGnd,uSky,n.y*.5+.5)*.45 + Fr*env(normalize(mix(R,n,ro*ro)))*uEnvI*mix(1.,.25,ro);
    vec3 c=(dif+spec)*uSunC*3.14159*.5*sh+amb*mix(.55,1.,sh);
    o=vec4(c,length(vW-uEye)); }`;
const SB_LABEL_FS=`in vec2 vT; uniform sampler2D uTex; uniform float uRow,uRows; out vec4 o; void main(){ vec4 t=texture(uTex,vec2(vT.x,(uRow+1.-vT.y)/uRows)); o=vec4(t.rgb*1.6,t.a); }`;
const SB_LABEL_VS=`uniform mat4 uVP; uniform vec3 uC,uR,uU; uniform vec2 uS; out vec2 vT; void main(){ vec2 q=vec2(gl_VertexID%2,gl_VertexID/2); vT=q; vec3 p=uC+uR*(q.x-.5)*uS.x+uU*(q.y-.5)*uS.y; gl_Position=uVP*vec4(p,1.); }`;

const SoftDrop={ id:'soft_drop', name:'Soft-Body Drop', tag:'position-based soft body · rigid → goo, side by side',
  blurb:'The same body dropped into up to four lanes at different softness: 0 % bounces as a rigid body, 50 % sags, 75 % slumps and 100 % melts and drapes. Each lane is a position-based soft body — shape matching with rotation extraction, edge cohesion, volume preservation and plasticity near 100 % — colliding with signed-distance pegs, stairs, pipes and ledges with static and kinetic friction. Drag to orbit, Replay to drop again, Export to save a lane\'s squashed mesh as .glb.',
  schema:{
    Scene:{ scene:{v:'Pegs pedestal',options:Object.keys(SB_SCENES),rebuild:1,label:'Scene'}, body:{v:'Capsule',options:['Capsule','Ball','Donut'],rebuild:1,label:'Body'}, lanes:{v:4,min:1,max:4,step:1,rebuild:1,label:'Lanes'} },
    'Softness per lane':{ soft1:[0,0,100,1,'Lane 1 %'], soft2:[50,0,100,1,'Lane 2 %'], soft3:[75,0,100,1,'Lane 3 %'], soft4:[100,0,100,1,'Lane 4 %'],
      _note:'0 % is a rigid body (pure shape matching). Higher values loosen the shape goal and let edges stretch; near 100 % the rest shape creeps (plasticity), so it melts and drapes. Volume is preserved throughout. Changes apply live.' },
    Physics:{ substeps:[4,1,10,1,'Substeps'], friction:[.45,0,1,.01,'Friction'], staticFriction:[1.2,0,3,.05,'Static friction'], gravity:[9.81,0,20,.1,'Gravity'], volume:[.9,0,1.5,.01,'Volume keep'], plasticity:[.04,0,.2,.005,'Plasticity'],
      damping:[.995,.95,1,.001,'Damping'], slowmo:[1,.1,1.5,.05,'Slow-mo'], autoReplay:{v:true,label:'Auto replay'}, replayAfter:[6.5,2,20,.5,'Replay after (s)'] },
    Look:{ bodyCol:'#ffbf4a', metal:[1,0,1,.01,'Metalness'], rough:[.18,.02,1,.01,'Roughness'], envI:[1,0,3,.05,'Reflections'], labels:{v:true,label:'Lane labels'}, shadowSoft:[1.2,0,4,.1,'Shadow softness'], captureLane:[4,1,4,1,'Export lane'] },
    Camera:{ ...RZ.look({d:6.2,h:.8,o:0,a:0,dMin:1.5,dMax:40}),
      _note:'Frame refits the camera to the lanes for the current screen shape. Export freezes the chosen lane\'s current shape into a .glb (zipped).' } },
  postDefaults:{bloom:.15,bloomThresh:1.6,vignette:.2,grain:.01},
  presets:{ 'Pegs pedestal':{}, 'Staircase slinky':{scene:'Staircase'}, 'Narrow pipe':{scene:'Narrow pipe',body:'Ball'}, 'Ledge drape':{scene:'Ledge drape',soft1:20,soft2:60,soft3:85,soft4:100},
    'Jelly donuts':{body:'Donut',bodyCol:'#ff4d8d',metal:0,rough:.25}, 'Chrome balls':{body:'Ball',bodyCol:'#d8dde4',rough:.08}, 'Slow-mo melt':{slowmo:.35,lanes:2,soft1:0,soft2:100},
    'Green slime':{bodyCol:'#7dff3a',metal:0,rough:.12,scene:'Ledge drape',soft1:70,soft2:85,soft3:95,soft4:100} },
  buttons:[['▶ Replay',()=>{ if(cur&&cur.id==='soft_drop') cur.reset(state[cur.id].fx); },'pri'],['Frame',()=>{ if(cur&&cur.id==='soft_drop'){ cur.frame(state[cur.id].fx); } }],['Export .glb',()=>{ if(cur&&cur.id==='soft_drop') cur.exportLane(state[cur.id].fx); }]],
  init(){ this.p={ lit:RZ.prog(SB_VS,SB_FS), sh:RZ.prog(SB_VS,'out vec4 o; void main(){ o=vec4(1.); }'), lab:RZ.prog(SB_LABEL_VS,SB_LABEL_FS) }; this.shadow=RZ.shadowMap(2048);
    const fl={P:[],N:[],A:[],I:[]}; RZ.addBox(fl,[0,-.5,0],[60,.5,60],3); this.floor=RZ.vao({P:new Float32Array(fl.P),N:new Float32Array(fl.N),A:new Float32Array(fl.A),I:fl.I}); },
  build(P){ this.disposeScene(); const sc=SB_SCENES[P.scene], nL=P.lanes|0, LW=1.6, M={P:[],N:[],A:[],I:[]}; this.base=sbBodyMesh(P.body); this.lanes=[];
    for(let li=0;li<nL;li++){ const ox=(li-(nL-1)/2)*LW, col=[{type:'plane',y:0}];
      const add={ box:(c,h,mat,trim)=>{ RZ.addBox(M,[c[0]+ox,c[1],c[2]],h,mat); col.push({type:'box',c:[c[0]+ox,c[1],c[2]],h});
          if(trim){ const t=.006; for(const sx of [-1,1]) for(const sy of [-1,1]){ RZ.addBox(M,[c[0]+ox,c[1]+sx*h[1],c[2]+sy*h[2]],[h[0]+t,t,t],1); RZ.addBox(M,[c[0]+ox+sx*h[0],c[1],c[2]+sy*h[2]],[t,h[1]+t,t],1); RZ.addBox(M,[c[0]+ox+sx*h[0],c[1]+sy*h[1],c[2]],[t,t,h[2]+t],1); } } },
        cyl:(c,r,hh,mat)=>{ RZ.addLathe(M,[c[0]+ox,c[1],c[2]],[[0,-hh],[r,-hh],[r,hh],[0,hh]],24,mat,false); col.push({type:'cylY',c:[c[0]+ox,c[1],c[2]],r,hh}); },
        ring:(c,R,r)=>RZ.addTorus(M,[c[0]+ox,c[1],c[2]],R,r,1),
        tube:(c,R,t,hh)=>{ RZ.addLathe(M,[c[0]+ox,c[1],c[2]],[[R-t,-hh],[R+t,-hh],[R+t,hh],[R-t,hh]],32,0,true); RZ.addTorus(M,[c[0]+ox,c[1]+hh,c[2]],R,t*.9,1); RZ.addTorus(M,[c[0]+ox,c[1]-hh,c[2]],R,t*.9,1); col.push({type:'tubeY',c:[c[0]+ox,c[1],c[2]],R,t,hh}); } };
      sc.build(add);
      for(const [cx,cz,hx,hz] of [[.8,0,.02,.8],[-.8,0,.02,.8],[0,.8,.8,.02],[0,-.8,.8,.02]]) col.push({type:'box',c:[cx+ox,1.5,cz],h:[hx,1.5,hz]});
      const n=this.base.P.length/3, mesh=RZ.vao({P:new Float32Array(n*3),N:new Float32Array(n*3),I:this.base.I,dyn:true});
      this.lanes.push({li,ox,col,mesh,nrm:new Float32Array(n*3),body:null}); }
    this.stat=RZ.vao({P:new Float32Array(M.P),N:new Float32Array(M.N),A:new Float32Array(M.A),I:M.I});
    /* label atlas */
    const c=document.createElement('canvas'); c.width=512; c.height=128*4; const g=c.getContext('2d'); g.font='800 64px Inter, system-ui, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.shadowColor='rgba(0,0,0,.55)'; g.shadowBlur=10; g.shadowOffsetY=3; g.fillStyle='#fff'; for(let i=0;i<4;i++) g.fillText(Math.round(P['soft'+(i+1)])+'% SOFT',256,64+i*128);
    this.labTex=RZ.canvasTex(c); this.labKey=[1,2,3,4].map(i=>Math.round(P['soft'+i])).join(); this.reset(P);
    if(this._framedFor!==P.scene+P.lanes){ this._framedFor=P.scene+P.lanes; this.frame(P); } },
  reset(P){ if(!this.lanes) return; const sc=SB_SCENES[P.scene];
    for(const L of this.lanes){ L.body=new SoftBodyPB(this.base,{offset:[sc.spawn.offset[0]+L.ox,sc.spawn.offset[1],sc.spawn.offset[2]],rotation:sc.spawn.rotation,velocity:sc.spawn.velocity||[0,0,0]}); L.sleep=0; L.dirty=true; }
    this.time=0; this.acc=0; },
  frame(P){ const span=(P.lanes|0)*1.6+.4, asp=this.aspect||innerWidth/Math.max(1,innerHeight), fov=42*Math.PI/180;
    P.camDist=Math.min(40,Math.max(3.2,(span/2)/(Math.tan(fov/2)*asp)*1.05)); P.camHeight=.8; P.orbit=0; if(typeof refresh==='function') refresh(['camDist','camHeight','orbit']); },
  exportLane(P){ const L=this.lanes&&this.lanes[Math.min(this.lanes.length,P.captureLane|0)-1]; if(!L) return; const pos=Float32Array.from(L.body.x); let minY=1e9;
    for(let i=1;i<pos.length;i+=3) minY=Math.min(minY,pos[i]); for(let i=0;i<pos.length;i+=3){ pos[i]-=L.ox; pos[i+1]-=minY; }
    const nrm=RZ.smoothNormals(pos,this.base.I,new Float32Array(pos.length)), name=`soft_${P.body.toLowerCase()}_${Math.round(P['soft'+(L.li+1)])}`;
    RZ.download(name+'.glb',RZ.glb(pos,nrm,this.base.I,name,{col:hex2lin(P.bodyCol),metal:P.metal,rough:P.rough})).then(m=>{ this.msg=m; this.msgT=performance.now(); }); },
  update(dt,t,P){ if(!this.lanes) this.build(P); const key=[1,2,3,4].map(i=>Math.round(P['soft'+i])).join(); if(key!==this.labKey){ this.labKey=key; this.relabel(P); }
    this.acc+=Math.min(dt,.1)*P.slowmo; const h=1/60; let n=0;
    while(this.acc>=h&&n<3){ for(const L of this.lanes){ if(L.sleep>45) continue;
        L.body.step(h,L.col,{softness:P['soft'+(L.li+1)]/100,substeps:P.substeps,friction:P.friction,staticFriction:P.staticFriction,gravity:-P.gravity,volume:P.volume,plasticity:P.plasticity,damping:P.damping});
        let vm=0; const V=L.body.v; for(let i=0;i<V.length;i++) vm=Math.max(vm,Math.abs(V[i])); L.sleep=vm<.03?L.sleep+1:0; L.dirty=true; }
      this.acc-=h; this.time+=h; n++; }
    if(P.autoReplay&&this.time>P.replayAfter) this.reset(P); },
  relabel(P){ if(this.labTex) this.labTex.dispose(); const c=document.createElement('canvas'); c.width=512; c.height=512; const g=c.getContext('2d'); g.font='800 64px Inter, system-ui, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.shadowColor='rgba(0,0,0,.55)'; g.shadowBlur=10; g.shadowOffsetY=3; g.fillStyle='#fff'; for(let i=0;i<4;i++) g.fillText(Math.round(P['soft'+(i+1)])+'% SOFT',256,64+i*128); this.labTex=RZ.canvasTex(c); },
  render(out,P,t){ if(!this.lanes) this.build(P); this.aspect=out.w/out.h; const fov=42*Math.PI/180, C=GP.camera(P,t,[0,.95,0],fov,out.w/out.h,.05,100);
    for(const L of this.lanes) if(L.dirty){ L.mesh.set(L.mesh.pb,L.body.x); RZ.smoothNormals(L.body.x,this.base.I,L.nrm); L.mesh.set(L.mesh.nb,L.nrm); L.dirty=false; }
    const span=(P.lanes|0)*1.6/2+.5, sunDir=V3.nrm([.9,2.2,1.1]), LVP=RZ.ortho([sunDir[0]*span*3,.8+sunDir[1]*span*3,sunDir[2]*span*3],[0,.8,0],span*1.35,.1,span*8);
    /* shadow pass */
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadow.fb); gl.viewport(0,0,2048,2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2,4);
    use(this.p.sh,{uVP:LVP,uUseA:{i:1}}); this.stat.draw(); use(this.p.sh,{uVP:LVP,uUseA:{i:0},uMatU:4}); for(const L of this.lanes) L.mesh.draw(); gl.disable(gl.POLYGON_OFFSET_FILL);
    /* main pass */
    const rt=GP.rt(this,out), bg=hex2lin(SB_SCENES[P.scene].bg); gl.clearColor(bg[0],bg[1],bg[2],100); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    const U={uVP:C.VP,uEye:C.eye,uSun:sunDir,uSunC:[1,.94,.86].map(v=>v*1.6),uSky:[.52,.66,1].map(v=>v*.45),uGnd:[.2,.16,.12].map(v=>v*.45),uBg:bg,uBody:hex2lin(P.bodyCol),uMetal:P.metal,uRough:P.rough,uShSoft:P.shadowSoft,uEnvI:P.envI,uLVP:LVP,uSh:{tex:this.shadow.tex}};
    use(this.p.lit,{...U,uUseA:{i:1}}); this.floor.draw(); this.stat.draw(); use(this.p.lit,{...U,uUseA:{i:0},uMatU:4}); for(const L of this.lanes) L.mesh.draw();
    if(P.labels){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.depthMask(false); gl.bindVertexArray(emptyVAO);
      for(const L of this.lanes){ use(this.p.lab,{uVP:C.VP,uC:[L.ox,2.25,0],uR:C.cam.r,uU:C.cam.u,uS:[1.1,.275],uTex:{tex:this.labTex.tex},uRow:L.li,uRows:4}); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
      gl.disable(gl.BLEND); gl.depthMask(true); }
    GP.finish(this,out); },
  pointer:GP.orbitPointer,
  hud(){ if(!this.lanes) return ''; const m=this.msg&&performance.now()-this.msgT<4000?'\n'+this.msg:'';
    return `${this.lanes.length} lanes · ${this.lanes.reduce((s,L)=>s+L.body.n,0)} particles · ${this.lanes.filter(L=>L.sleep>45).length}/${this.lanes.length} settled · t=${(this.time||0).toFixed(1)}s`+m; },
  disposeScene(){ if(this.stat){ this.stat.dispose(); this.stat=null; } if(this.lanes){ this.lanes.forEach(L=>L.mesh.dispose()); this.lanes=null; } if(this.labTex){ this.labTex.dispose(); this.labTex=null; } },
  dispose(){ this.disposeScene(); if(this._rt){ this._rt.dispose(); this._rt=null; } } };

/* =====================================================================
   Silk Cocoons — port of the pack's cocoon scene. Fuzzy cocoons hang on converging silk threads,
   sway, and glow against a warm back light, with depth of field. Implementation changes vs. the
   original: every cocoon's sway/spin is evaluated on the GPU from a per-cocoon parameter texture
   (one instanced draw for all bodies + fur shells, one line draw for all fibres + threads); shells
   droop slightly under gravity; real back-scatter translucency; Kajiya-Kay glints on silk; a
   gather bokeh pass with smoothed autofocus on the cocoon nearest the orbit target.
   ===================================================================== */
const SC_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI;
  uniform sampler2D uCo; uniform mat4 uVP; uniform float uT,uSway,uSpinT,uFuzz,uShells,uDroop;
  out vec3 vW,vN,vL; flat out vec2 vK;
  mat3 rx(float a){ float c=cos(a),s=sin(a); return mat3(1,0,0,0,c,s,0,-s,c); } mat3 ry(float a){ float c=cos(a),s=sin(a); return mat3(c,0,-s,0,1,0,s,0,c); } mat3 rz(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0,-s,c,0,0,0,1); }
  void main(){ int id=int(aI.x+.5); vec4 a=texelFetch(uCo,ivec2(0,id),0), b=texelFetch(uCo,ivec2(1,id),0), c=texelFetch(uCo,ivec2(2,id),0);
    mat3 Rp=rx(sin(uT*c.w*.73+b.w*1.7)*.035*uSway)*rz(sin(uT*c.w+b.w)*.05*uSway), Rb=rx(c.x)*ry(c.y+b.z*uSpinT)*rz(c.z);
    float k=aI.y; vec3 sc=vec3(b.x,b.y,b.x)+k*uFuzz; vec3 lp=aP*sc, ln=normalize(aP/sc);
    vec3 w=a.xyz+Rp*(vec3(0.,-a.w-b.y,0.)+Rb*lp); float t=k/max(uShells,1.); w.y-=t*t*uFuzz*uDroop;
    vW=w; vN=Rp*Rb*ln; vL=aP; vK=vec2(t,k>0.?1.:0.); gl_Position=uVP*vec4(w,1.); }`;
const SC_LIGHT=`uniform vec3 uEye,uBackC,uRimC,uHue0,uHue1; uniform float uBackI,uRimI,uTrans;
  const vec3 LB=normalize(vec3(.5,2.5,-4.)), LR=normalize(vec3(-3.,1.,-1.));
  vec3 hsl(float h,float s,float l){ vec3 rgb=clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.); return l+s*(rgb-.5)*(1.-abs(2.*l-1.)); }
  vec3 lin3(vec3 c){ return pow(c,vec3(2.2)); }`;
const SC_FS=SC_LIGHT+`in vec3 vW,vN,vL; flat in vec2 vK; uniform sampler2D uFib; uniform float uHue,uSeed,uDens; out vec4 o;
  float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
  void main(){ vec3 n=normalize(vN), v=normalize(uEye-vW); float u=atan(vL.z,vL.x)/6.28318+.5, vv=acos(clamp(vL.y,-1.,1.))/3.14159; vec3 alb;
    if(vK.y>.5){ vec2 cell=floor(vec2(u*256.*10.,vv*256.*7.)*uDens); float h=h2(cell), s=h<.55?pow(h2(cell+17.3),.7):0.; if(s<.12+vK.x*.8) discard; alb=lin3(hsl(uHue/360.,.32,.6+vK.x*.2)); }
    else alb=lin3(hsl(uHue/360.,.35,.72))*lin3(texture(uFib,vec2(u,vv)).rgb);
    float nv=max(dot(n,v),0.), dB=max(dot(n,LB),0.), dR=max(dot(n,LR)*.8+.2,0.);
    vec3 c=alb*(uBackC*uBackI*dB*.12+uRimC*uRimI*dR*.16)+alb*lin3(vec3(.42,.35,.29))*(n.y*.5+.5)*.05;
    float back=max(dot(-v,LB)*.5+.5,0.), rim=pow(1.-nv,3.);
    vec3 sheen=lin3(hsl(uHue/360.,.6,.8))*rim*(uBackI*.1*back+uRimI*.08);
    vec3 trans=alb*uBackC*uBackI*uTrans*.16*back*back*(.15+.85*rim)*(vK.y>.5?1.:.6);
    c+=sheen+trans+lin3(hsl(uHue/360.,.7,.06))*.25; o=vec4(c,length(vW-uEye)); }`;
const SC_LVS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI;
  uniform sampler2D uCo; uniform mat4 uVP; uniform float uT,uSway,uSpinT; out vec3 vW,vT; flat out float vKind;
  mat3 rx(float a){ float c=cos(a),s=sin(a); return mat3(1,0,0,0,c,s,0,-s,c); } mat3 ry(float a){ float c=cos(a),s=sin(a); return mat3(c,0,-s,0,1,0,s,0,c); } mat3 rz(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0,-s,c,0,0,0,1); }
  void main(){ int id=int(aI.x+.5); vec4 a=texelFetch(uCo,ivec2(0,id),0), b=texelFetch(uCo,ivec2(1,id),0), c=texelFetch(uCo,ivec2(2,id),0);
    mat3 Rp=rx(sin(uT*c.w*.73+b.w*1.7)*.035*uSway)*rz(sin(uT*c.w+b.w)*.05*uSway), Rb=rx(c.x)*ry(c.y+b.z*uSpinT)*rz(c.z);
    vec3 w; if(aI.y<.5){ w=a.xyz+Rp*(vec3(0.,-a.w-b.y,0.)+Rb*aP); vT=Rp*Rb*aN; } else { w=a.xyz+Rp*aP; vT=Rp*aN; }
    vW=w; vKind=aI.y; gl_Position=uVP*vec4(w,1.); }`;
const SC_LFS=SC_LIGHT+`in vec3 vW,vT; flat in float vKind; uniform float uHue,uFibA,uThrA,uGlint; out vec4 o;
  void main(){ vec3 T=normalize(vT), v=normalize(uEye-vW); float g=0.; for(int i=0;i<2;i++){ vec3 L=i==0?-LB:LR; vec3 H=normalize(L+v); float th=dot(T,H); g+=pow(sqrt(max(1.-th*th,0.)),60.)*(i==0?uBackI:uRimI*.5); }
    vec3 base=vKind<.5?lin3(hsl(uHue/360.,.3,.85)):lin3(vec3(.957,.918,.847)); float a=vKind<.5?uFibA:uThrA;
    vec3 c=base*(uBackC*uBackI*.05+uRimC*uRimI*.08)+base*uBackC*g*uGlint*.12; o=vec4(c,min(1.,a*(1.+g*uGlint*.3))); }`;
const SC_BG=`uniform vec3 uTop,uBot; void main(){ o=vec4(mix(uBot,uTop,vUv.y)+uBot*.6*exp(-dot(vUv-vec2(.55,.75),vUv-vec2(.55,.75))*6.),60.); }`;
const DOF_FS=`uniform sampler2D uSrc; uniform float uFocus,uAp,uMaxR,uAspect;
  float coc(float d){ return clamp(abs(d-uFocus)*uAp/uMaxR,0.,1.); }
  void main(){ vec4 c0=texture(uSrc,vUv); float r0=coc(c0.a); vec3 acc=c0.rgb; float ws=1.;
    for(int i=0;i<56;i++){ float fi=float(i)+.5, rr=sqrt(fi/56.), an=fi*2.39996; vec2 off=vec2(cos(an)/uAspect,sin(an))*rr*uMaxR;
      vec4 s=texture(uSrc,vUv+off); float rs=coc(s.a); if(s.a>c0.a) rs=min(rs,r0); float w=smoothstep(rr-.12,rr,rs); acc+=s.rgb*w; ws+=w; }
    o=vec4(acc/ws,1.); }`;
function scFiberCanvas(seed,hue){ const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d'), r=RZ.rng(seed); g.fillStyle=`hsl(${hue},38%,62%)`; g.fillRect(0,0,512,512);
  for(let i=0;i<5000;i++){ const x=r()*512,y=r()*512,a=r()*Math.PI*2,L=8+r()*26,l=52+r()*34; g.strokeStyle=`hsla(${hue+r.signed()*8},${25+r()*25}%,${l}%,${.25+r()*.4})`; g.lineWidth=.6+r()*.8;
    g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+Math.cos(a+1)*L*.6,y+Math.sin(a+1)*L*.6,x+Math.cos(a)*L,y+Math.sin(a)*L); g.stroke(); } return c; }
const SilkCocoons={ id:'silk_cocoons', name:'Silk Cocoons', tag:'fur shells · silk fibres · back-lit translucency · depth of field',
  blurb:'Fuzzy silk cocoons hang on threads that converge to a single anchor and sway gently in front of a warm back light. The fuzz is shell texturing: stacked, slightly inflated copies of each body, alpha-tested against per-texel strand heights. Stray fibres and silk threads are line geometry with glinting highlights, the back light shines through the fuzz, and depth of field autofocuses on the cocoon nearest the centre. Drag to orbit.',
  schema:{
    Cocoons:{ count:{v:12,min:1,max:30,step:1,rebuild:1,label:'Count'}, seed:{v:7,min:1,max:999,step:1,rebuild:1,label:'Layout seed'}, hue:{v:34,min:0,max:60,step:1,rebuild:1,label:'Hue'},
      fuzz:[.014,.002,.04,.001,'Fuzz length'], shells:{v:10,min:0,max:24,step:1,label:'Fur shells'}, density:[1,.25,2,.05,'Strand density'], droop:[.6,0,3,.05,'Fur droop'],
      fibers:{v:500,min:0,max:2000,step:10,rebuild:1,label:'Stray fibres'}, threads:{v:36,min:4,max:120,step:1,rebuild:1,label:'Silk threads'} },
    'Motion & focus':{ sway:[1,0,3,.05,'Sway'], dof:{v:true,label:'Depth of field'}, aperture:[2.5,.2,8,.1,'Aperture'], maxBlur:[.012,.002,.03,.001,'Max blur'],
      _note:'Autofocus tracks the cocoon nearest the orbit target. Turn on Auto orbit (Camera) for the slow camera drift.' },
    Light:{ backCol:'#ffb36b', backI:[4.2,0,10,.1,'Back light'], rimCol:'#ffe2c0', rimI:[1.2,0,5,.05,'Rim light'], trans:[1,0,3,.05,'Translucency'], glint:[1,0,4,.05,'Silk glint'],
      fibA:[.28,0,1,.01,'Fibre opacity'], thrA:[.32,0,1,.01,'Thread opacity'], bgTop:'#000000', bgBottom:'#0a0604' },
    Camera:RZ.look({d:2.91,h:.1,o:.086,a:.037,dMin:.6,dMax:12}) },
  postDefaults:{bloom:.55,bloomThresh:1,vignette:.35,grain:.02},
  presets:{ 'Silk cocoons':{}, 'Moth nursery':{hue:48,count:20,fuzz:.02,backCol:'#ffd59a'}, 'Pale & sparse':{hue:20,count:6,fibers:1200,threads:80,backI:3},
    'Spider larder':{hue:28,count:16,fuzz:.008,shells:6,threads:60,backCol:'#ff8a4a',bgBottom:'#140804'}, 'Ghost silk (cold)':{hue:55,backCol:'#9fc8ff',rimCol:'#d8e8ff',bgBottom:'#03060c'},
    'Sharp (no DOF)':{dof:false}, 'Macro shallow focus':{aperture:6,maxBlur:.02,camDist:1.8} },
  buttons:[['🎲 New layout',()=>{ if(cur&&cur.id==='silk_cocoons'){ const P=state[cur.id].fx; P.seed=1+((Math.random()*998)|0); refresh(['seed']); save(); cur.build(P); } },'pri'],
    ['Frame',()=>{ if(cur&&cur.id==='silk_cocoons'){ const P=state[cur.id].fx; Object.assign(P,{camDist:2.91,camHeight:.1,orbit:.086}); refresh(['camDist','camHeight','orbit']); save(); } }]],
  init(){ this.p={ m:RZ.prog(SC_VS,SC_FS), l:RZ.prog(SC_LVS,SC_LFS), bg:frag(SC_BG), dof:frag(DOF_FS) };
    const S=[],I=[], nu=32, nv=22; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const t=j/nv*Math.PI, a=i/nu*Math.PI*2; S.push(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,a+1,b,a+1,b+1,b); }
    this.sph=RZ.vao({P:new Float32Array(S),N:new Float32Array(S),I,inst:[[2,4]]}); this.spin=0; this.focus=null; },
  build(P){ this.disposeScene(); const rng=RZ.rng(P.seed), items=[], placed=[];
    for(let i=0;i<P.count;i++){ let pos=null; for(let k=0;k<60&&!pos;k++){ const c=[rng.range(-1.3,1.3),rng.range(.25,1.7),rng.range(-1.8,.7)]; if(placed.every(q=>Math.hypot(q[0]-c[0],(q[1]-c[1])*.6,q[2]-c[2])>.38)) pos=c; }
      if(!pos) continue; placed.push(pos); const r=rng.range(.09,.13), ry=r*rng.range(1.35,1.6), L=rng.range(.7,1.4);
      items.push({pos,r,ry,L,rot:[rng.signed()*.25,rng()*6.28,rng.signed()*.25],phase:rng()*6.28,f:rng.range(.35,.6),spin:rng.signed()*.08,rng}); }
    this.items=items; const N=items.length, co=new Float32Array(N*16);
    items.forEach((it,i)=>{ co.set([it.pos[0],it.pos[1]+it.L,it.pos[2],it.L, it.r,it.ry,it.spin,it.phase, it.rot[0],it.rot[1],it.rot[2],it.f, 0,0,0,0],i*16); });
    this.coTex=FXR.rawTex(4,Math.max(1,N)); gl.bindTexture(gl.TEXTURE_2D,this.coTex.tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,4,N,gl.RGBA,gl.FLOAT,co);
    /* lines: fibres (body space, kind 0) + threads (pivot space, kind 1) */
    const LP=[],LT=[],LA=[], seg=(a,b,id,kind)=>{ const d=V3.nrm(V3.sub(b,a)); LP.push(...a,...b); LT.push(...d,...d); LA.push(id,kind,0,0,id,kind,0,0); };
    items.forEach((it,id)=>{ const r=it.r, ry=it.ry, rng=it.rng;
      for(let j=0;j<P.fibers;j++){ const u=rng.unitVec(); let p=[u[0]*r,u[1]*ry,u[2]*r]; const n=V3.nrm([u[0]/r,u[1]/ry,u[2]/r]); let tg=V3.nrm(V3.crs(n,[rng.signed(),rng.signed(),rng.signed()])); const len=P.fuzz*rng.range(1.2,3.2);
        for(let s=0;s<3;s++){ const j3=[rng.signed()*.5,rng.signed()*.5,rng.signed()*.5]; const d=V3.nrm([tg[0]*.8+n[0]*.55+j3[0],tg[1]*.8+n[1]*.55+j3[1],tg[2]*.8+n[2]*.55+j3[2]]).map(v=>v*len/3);
          const q=[p[0]+d[0],p[1]+d[1],p[2]+d[2]]; seg(p,q,id,0); p=q; const ang=rng.signed()*1.2, c=Math.cos(ang), sn=Math.sin(ang), kd=V3.dot(n,tg), cr=V3.crs(n,tg);
          tg=[tg[0]*c+cr[0]*sn+n[0]*kd*(1-c),tg[1]*c+cr[1]*sn+n[1]*kd*(1-c),tg[2]*c+cr[2]*sn+n[2]*kd*(1-c)]; } }
      for(let j=0;j<P.threads;j++){ const th=rng()*Math.PI*2, ph=rng()*.9, L=it.L;
        const s0=[Math.sin(ph)*Math.cos(th)*r*.95,-L-ry+Math.cos(ph)*ry*.98,Math.sin(ph)*Math.sin(th)*r*.95], e0=[rng.signed()*.004,0,rng.signed()*.004], c0=[s0[0]*1.6,s0[1]*.55,s0[2]*1.6];
        let prev=s0; for(let k=1;k<=10;k++){ const t=k/10, a=(1-t)*(1-t), b=2*(1-t)*t, cc=t*t, q=[a*s0[0]+b*c0[0]+cc*e0[0],a*s0[1]+b*c0[1]+cc*e0[1],a*s0[2]+b*c0[2]+cc*e0[2]]; seg(prev,q,id,1); prev=q; } }
      for(let j=0;j<8;j++) seg([0,0,0],[rng.signed()*.006,4,rng.signed()*.006],id,1); });
    this.lines=LP.length?RZ.vao({P:new Float32Array(LP),N:new Float32Array(LT),A:new Float32Array(LA),aN:4}):null;
    this.fibTex=RZ.canvasTex(scFiberCanvas(P.seed,P.hue),{repeat:true}); this.focus=null; },
  update(dt,t,P){ this.spin+=Math.min(dt,.1)*P.sway; this.tt=(this.tt||0)+Math.min(dt,.1); },
  render(out,P,t){ if(!this.items) this.build(P); const C=GP.camera(P,t,[0,.95,0],42*Math.PI/180,out.w/out.h,.05,60), rt=GP.rt(this,out), N=this.items.length, S=P.shells|0;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); use(this.p.bg,{uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom)}); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE);
    const inst=new Float32Array(N*(S+1)*4); let q=0; for(let k=0;k<=S;k++) for(let i=0;i<N;i++){ inst[q++]=i; inst[q++]=k; q+=2; } this.sph.inst(inst);
    const L={uEye:C.eye,uBackC:hex2lin(P.backCol),uRimC:hex2lin(P.rimCol),uBackI:P.backI,uRimI:P.rimI,uTrans:P.trans,uHue:P.hue,uCo:{tex:this.coTex.tex},uVP:C.VP,uT:this.tt,uSway:P.sway,uSpinT:this.spin};
    use(this.p.m,{...L,uFuzz:P.fuzz,uShells:S,uDroop:P.droop,uFib:{tex:this.fibTex.tex},uSeed:P.seed*.137,uDens:P.density}); this.sph.draw(gl.TRIANGLES,N*(S+1));
    if(this.lines){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.depthMask(false); use(this.p.l,{...L,uFibA:P.fibA,uThrA:P.thrA,uGlint:P.glint}); this.lines.draw(gl.LINES); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(quadVAO);
    if(P.dof){ let best=null,bd=1e9; for(const it of this.items){ const d=Math.hypot(it.pos[0],it.pos[1]-.95,it.pos[2]); if(d<bd){ bd=d; best=it; } }
      const fp=best?best.pos:[0,.95,0], f=Math.hypot(C.eye[0]-fp[0],C.eye[1]-fp[1],C.eye[2]-fp[2]); this.focus=this.focus==null?f:this.focus+(f-this.focus)*.08;
      pass(this.p.dof,{uSrc:rt.T[0],uFocus:this.focus,uAp:P.aperture*.001,uMaxR:P.maxBlur,uAspect:out.w/out.h},out); }
    else GP.finish(this,out); },
  pointer:GP.orbitPointer,
  hud(){ const P=state.silk_cocoons&&state.silk_cocoons.fx; return this.items&&P?`${this.items.length} cocoons · ${P.shells} fur shells · ${this.items.length*P.fibers} fibres · ${this.items.length*P.threads} threads`+(P.dof&&this.focus?` · focus ${this.focus.toFixed(2)} m`:''):''; },
  disposeScene(){ for(const k of ['coTex','lines','fibTex']) if(this[k]){ this[k].dispose(); this[k]=null; } this.items=null; },
  dispose(){ this.disposeScene(); if(this._rt){ this._rt.dispose(); this._rt=null; } } };

/* =====================================================================
   Glow Cube — shader study of the "data cube" clip: a slowly turning cube of dark glossy tiles whose
   surface tiles pop out in drifting clusters and light up blue-white, over a dark reflective tiled
   floor. Every tile is one instance; its pop-out, glow and flicker are evaluated in the vertex
   shader from 3D noise of the tile's position and time, so the CPU only uploads the layout once.
   The floor mirrors the cube (planar reflection pass) and gathers glow per pixel from the bottom
   tiles and the lowest ring of side tiles, so the light pools move with the active clusters.
   ===================================================================== */
const GC_ACT=`uniform float uT,uFreq,uSpd,uThr,uFlick,uPop,uNc;
  float gcAct(vec3 c,out float rnd){ rnd=hash(c*7.31+3.7); vec3 q=c*uFreq+vec3(0.,uT*uSpd,uT*uSpd*.6); float n=noise(q)*.72+noise(q*2.3-vec3(uT*uSpd*1.3))*.28;
    float a=smoothstep(uThr,uThr+.1,n+(rnd-.5)*.22); float slot=floor(uT*1.7+rnd*9.); float pop=step(1.-uFlick,hash(c*3.13+slot)); float env=sin(fract(uT*1.7+rnd*9.)*3.14159);
    return clamp(max(a,pop*env),0.,1.); }`;
const GC_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aT;
  uniform mat4 uVP; uniform float uRot,uSize,uGap,uDepth,uLift,uMirror; `+GC_ACT+`
  out vec3 vW,vN,vLp,vLn; out float vAct,vH; flat out float vRnd;
  void main(){ vec3 c=aT.xyz; int f=int(aT.w+.5); vec3 n=f==0?vec3(1,0,0):f==1?vec3(-1,0,0):f==2?vec3(0,1,0):f==3?vec3(0,-1,0):f==4?vec3(0,0,1):vec3(0,0,-1);
    vec3 t=abs(n.y)>.5?vec3(1,0,0):vec3(0,1,0), b=cross(n,t); float rnd; float a=gcAct(c,rnd); vAct=a; vRnd=rnd;
    float cell=2./uNc, push=a*uPop*cell*(.35+.65*rnd); vec3 lp=aP; vLp=lp; vLn=aN;
    vec3 p=c+t*lp.x*cell*uGap+b*lp.y*cell*uGap+n*(lp.z*uDepth*cell-uDepth*cell*.5+push);
    vec3 nn=t*aN.x+b*aN.y+n*aN.z; float cr=cos(uRot),sr=sin(uRot); mat3 R=mat3(cr,0,-sr,0,1,0,sr,0,cr);
    vec3 w=R*(p*uSize)+vec3(0.,uSize+uLift,0.); vN=R*nn; vH=w.y; if(uMirror>.5){ w.y=-w.y; vN.y=-vN.y; } vW=w; gl_Position=uVP*vec4(w,1.); }`;
const GC_FS=`in vec3 vW,vN,vLp,vLn; in float vAct,vH; flat in float vRnd; out vec4 o;
  uniform vec3 uEye,uGlow,uHot,uBase,uKey; uniform float uGlowI,uSideI,uMirror,uRefl,uSpecI;
  vec3 env(vec3 r){ return vec3(.006,.008,.012)+vec3(.55,.62,.75)*smoothstep(.7,.95,r.y)*1.3+vec3(.3,.35,.45)*smoothstep(.96,.995,dot(r,normalize(vec3(-.6,.3,.7)))); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 v=normalize(uEye-vW); bool top=abs(vLn.z)>.5;
    vec2 fc=top?vLp.xy:(abs(vLn.x)>.5?vLp.yz:vLp.xz); float edge=max(abs(fc.x),abs(fc.y))*2.;
    float nv=max(dot(n,v),0.), fr=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-v,n);
    vec3 L=normalize(uKey), H=normalize(L+v); float spec=pow(max(dot(n,H),0.),120.)*uSpecI;
    vec3 c=uBase*(.04+.3*max(dot(n,L),0.))+env(R)*fr*1.3+vec3(spec)*.8+vec3(.8,.9,1.)*smoothstep(.86,.98,edge)*fr*.35;
    float a=vAct; vec3 em; if(top){ float core=1.-smoothstep(.2,.95,edge); em=mix(uGlow,uHot,core*a)*(.55+.45*core)*a*a*uGlowI; em+=uGlow*smoothstep(.8,.98,edge)*a*uGlowI*.8; }
    else em=uGlow*a*uSideI*(.5+.5*(vLp.z+.5))*uGlowI*.6;
    c=c*(1.-a*.6)+em;
    if(uMirror>.5){ c*=exp(-max(vH-.05,0.)*2.2)*.7; }
    o=vec4(c,1.); }`;
const GC_FLOOR_VS=`layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vW; void main(){ vW=aP; gl_Position=uVP*vec4(aP,1.); }`;
const GC_FLOOR_FS=`in vec3 vW; out vec4 o; uniform vec3 uEye,uGlow,uHot,uFloor; uniform float uRot,uSize,uGap,uLift,uGlowI,uPool,uSeam,uRefl,uTile; `+GC_ACT+`
  void main(){ vec3 v=normalize(uEye-vW); float cr=cos(uRot),sr=sin(uRot); mat3 R=mat3(cr,0,-sr,0,1,0,sr,0,cr); vec3 acc=vec3(0.); float cell=2./uNc; int N=int(uNc);
    for(int i=0;i<12;i++) for(int j=0;j<12;j++){ if(i>=N||j>=N) continue; vec3 c=vec3(-1.+cell*(float(i)+.5),-1.,-1.+cell*(float(j)+.5)); float rnd; float a=gcAct(c,rnd); if(a<.02) continue;
      vec3 p=R*(c*uSize)+vec3(0.,uSize+uLift-cell*uSize*.5,0.); vec3 d=p-vW; float r2=dot(d,d); acc+=a*a*d.y/sqrt(r2)/(r2*1.6+.05); }
    for(int s=0;s<4;s++) for(int i=0;i<12;i++){ if(i>=N) continue; float u=-1.+cell*(float(i)+.5); vec3 n=s==0?vec3(1,0,0):s==1?vec3(-1,0,0):s==2?vec3(0,0,1):vec3(0,0,-1);
      vec3 c=s<2?vec3(n.x,-1.+cell*.5,u):vec3(u,-1.+cell*.5,n.z); float rnd; float a=gcAct(c,rnd); if(a<.02) continue;
      vec3 p=R*(c*uSize)+vec3(0.,uSize+uLift,0.); vec3 d=p-vW; float r2=dot(d,d); float face=max(dot(R*n,normalize(-d)),0.); acc+=a*a*(face*.8+.2)*d.y/sqrt(r2)/(r2*2.+.08)*.6; }
    vec3 glow=mix(uGlow,uHot,.25)*acc*uGlowI*uPool*.11;
    vec2 g=abs(fract(vW.xz/uTile)-.5); float seam=smoothstep(.485,.5,max(g.x,g.y)); float nv=max(v.y,0.), fr=.04+.96*pow(1.-nv,5.);
    vec3 base=uFloor*(.6+.4*noise(vW*14.))*(1.-seam*.5); vec3 c=base+glow*(1.+seam*uSeam*4.)+uGlow*seam*uSeam*.02*exp(-length(vW.xz)*.4);
    /* soft contact shade under the cube */
    vec3 lq=transpose(R)*(vW-vec3(0.,0.,0.)); vec2 qq=abs(lq.xz)-vec2(uSize); float sd=length(max(qq,0.))+min(max(qq.x,qq.y),0.); c*=mix(.35,1.,smoothstep(-.2,.6,sd/(uSize+uLift)));
    float alpha=1.-uRefl*mix(.45,.9,fr); c*=exp(-length(vW.xz)*.05);
    o=vec4(c,clamp(alpha,0.,1.)); }`;
const GlowCube={ id:'glow_cube', name:'Glow Cube', tag:'instanced tile cube · noise-driven pop-out glow · planar floor reflection',
  blurb:'A slowly turning cube of dark glossy tiles. Clusters of surface tiles pop outward and light up blue-white as a 3D noise field drifts through the cube, with occasional single-tile flickers. Popped tiles glow like glass: a hot core, bright rims and lit sides. The dark tiled floor mirrors the cube and catches pools of light under the active clusters. Every tile is one GPU instance, animated entirely in the vertex shader. Drag to orbit.',
  schema:{
    Cube:{ grid:{v:8,min:3,max:12,step:1,rebuild:1,label:'Tiles per edge'}, size:[1,.4,2,.01,'Cube size'], gap:[.9,.6,1,.005,'Tile fill'], depth:[.9,.2,2,.01,'Tile depth'], spin:[.12,-1,1,.005,'Spin'], lift:[.12,0,1,.01,'Hover'], bob:[.04,0,.3,.005,'Bob'] },
    Activity:{ freq:[1.1,.2,4,.01,'Cluster scale'], speed:[.25,0,2,.01,'Drift speed'], thresh:[.56,.3,.8,.005,'Threshold'], flicker:[.06,0,.4,.005,'Random pops'], pop:[.35,0,1.5,.01,'Pop-out'],
      _note:'Threshold sets how much of the surface is lit; Cluster scale sets the size of the glowing patches; Random pops adds single tiles flashing on their own.' },
    Glow:{ glowCol:'#3a8cff', hotCol:'#eaf4ff', glowI:[5,0,15,.1,'Glow'], sideI:[1,0,3,.05,'Side glow'], base:'#0c0e13', specI:[1,0,3,.05,'Gloss'] },
    Floor:{ floorCol:'#0b0d11', refl:[.35,0,1,.01,'Reflection'], pool:[1,0,4,.05,'Light pools'], seam:[.5,0,2,.01,'Seam glow'], tile:[1,.2,3,.05,'Floor tile size'] },
    Camera:RZ.look({d:6.4,h:2.4,o:.62,a:0,dMin:2,dMax:30}) },
  postDefaults:{bloom:1.1,bloomThresh:.9,vignette:.4,grain:.02},
  presets:{ 'Data cube':{}, 'Red alert':{glowCol:'#ff2a3a',hotCol:'#fff0e8',speed:.5,flicker:.12}, 'Emerald core':{glowCol:'#21ff8a',hotCol:'#eafff2'}, 'Calm pulse':{speed:.08,thresh:.6,flicker:.02,pop:.25},
    'Overload':{thresh:.42,speed:.6,flicker:.2,pop:.6,glowI:7}, 'Dense grid':{grid:12,freq:1.6}, 'Chunky blocks':{grid:5,pop:.25,depth:.6}, 'Gold vault':{glowCol:'#ffb020',hotCol:'#fff4d8',base:'#14100a',floorCol:'#100d08'} },
  init(){ this.p={ c:RZ.prog(GC_VS,GC_FS), f:RZ.prog(GC_FLOOR_VS,GC_FLOOR_FS) }; const B={P:[],N:[],A:[],I:[]}; RZ.addBox(B,[0,0,0],[.5,.5,.5],0);
    this.box=RZ.vao({P:new Float32Array(B.P),N:new Float32Array(B.N),I:B.I,inst:[[2,4]]}); this.floor=RZ.vao({P:new Float32Array([-60,0,-60,60,0,-60,60,0,60,-60,0,-60,60,0,60,-60,0,60])}); this.rot=0; },
  build(P){ const n=P.grid|0, cell=2/n, d=[]; for(let f=0;f<6;f++){ const ax=f>>1, s=f&1?-1:1; for(let i=0;i<n;i++) for(let j=0;j<n;j++){ const c=[0,0,0], u=-1+cell*(i+.5), w=-1+cell*(j+.5);
      c[ax]=s; if(ax===0){ c[1]=u; c[2]=w; } else if(ax===1){ c[0]=u; c[2]=w; } else { c[0]=u; c[1]=w; } d.push(...c,f); } }
    this.count=d.length/4; this.box.inst(new Float32Array(d)); this.built=n; },
  update(dt,t,P){ this.rot+=Math.min(dt,.1)*P.spin; this.tt=(this.tt||0)+Math.min(dt,.1); },
  render(out,P,t){ if(this.built!==(P.grid|0)) this.build(P); const C=GP.camera(P,t,[0,P.size*1.05+P.lift,0],38*Math.PI/180,out.w/out.h,.05,200), rt=GP.rt(this,out);
    const lift=P.lift+Math.sin(this.tt*.9)*P.bob, A={uT:this.tt,uFreq:P.freq,uSpd:P.speed,uThr:P.thresh,uFlick:P.flicker,uPop:P.pop,uNc:P.grid|0};
    const U={...A,uVP:C.VP,uRot:this.rot,uSize:P.size,uGap:P.gap,uDepth:P.depth,uLift:lift,uEye:C.eye,uGlow:hex2lin(P.glowCol),uHot:hex2lin(P.hotCol),uBase:hex2lin(P.base),uKey:[-.5,1,.6],uGlowI:P.glowI,uSideI:P.sideI,uRefl:P.refl,uSpecI:P.specI};
    gl.clearColor(.005,.006,.009,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if(P.refl>0){ use(this.p.c,{...U,uMirror:1}); this.box.draw(gl.TRIANGLES,this.count); gl.clear(gl.DEPTH_BUFFER_BIT); }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    use(this.p.f,{...A,uVP:C.VP,uEye:C.eye,uGlow:hex2lin(P.glowCol),uHot:hex2lin(P.hotCol),uFloor:hex2lin(P.floorCol),uRot:this.rot,uSize:P.size,uGap:P.gap,uLift:lift,uGlowI:P.glowI,uPool:P.pool,uSeam:P.seam,uRefl:P.refl,uTile:P.tile});
    this.floor.draw(); gl.disable(gl.BLEND);
    use(this.p.c,{...U,uMirror:0}); this.box.draw(gl.TRIANGLES,this.count); GP.finish(this,out); },
  pointer:GP.orbitPointer,
  hud(){ return this.count?`${this.count} tile instances · animated in the vertex shader`:''; },
  dispose(){ if(this._rt){ this._rt.dispose(); this._rt=null; } this.built=0; } };

/* =====================================================================
   Spirit Trail — top-down cyan spirit flame: a point emitter wanders on a smooth noise path through
   the Fluid Fire & Smoke solver (stable fluids + combustion + vorticity confinement), with buoyancy
   off and a backward jet along the motion, so the head burns cyan-white and the trail cools into grey
   smoke that curls and dissipates behind it. Reuses FluidFire's shaders and solver unchanged.
   ===================================================================== */
function spiritSchema(){ const S=JSON.parse(JSON.stringify(FluidFire.schema)), set=(k,v)=>{ for(const f in S) if(k in S[f]){ const d=S[f][k]; if(Array.isArray(d)) d[0]=v; else if(typeof d==='object') d.v=v; else S[f][k]=v; } };
  Object.entries({shape:'Point',radius:.028,fuel:18,heat:4,upSpeed:0,flicker:.35,burnRate:6,ignition:.05,heatYield:1,smokeYield:1.1,cooling:2,smokeDecay:.75,buoyancy:0,smokeWeight:0,turbulence:14,turbScale:6,vorticity:12,velDamp:1.4,
    fireIntensity:3.2,smokeDensity:3.2,smokeColor:'#8a8c90',smokeLight:.9,bgTop:'#0b0d12',bgBottom:'#0b0d12',colorMode:'Gradient',hotColor:'#eafcff',midColor:'#27d9ff',coolColor:'#0a4a7a'}).forEach(([k,v])=>set(k,v));
  delete S.Emitter.emitX; delete S.Emitter.emitY; delete S.Emitter.shape; delete S.Emitter.upSpeed; delete S.Combustion.buoyancy; delete S.Combustion.smokeWeight; delete S.Look.tempMin; delete S.Look.tempRange; delete S.Look.bgBottom; delete S.Color.colorMode;
  S.Combustion.heatDecay=[.9,0,6,.05,'Heat fade']; S.Combustion.fuelDecay=[2.5,0,15,.1,'Fuel fade']; S.Look.bgTop='#0b0d12';
  return {Path:{ pathSpeed:[.32,0,1.5,.01,'Wander speed'], pathCurve:[1,0,3,.01,'Curviness'], margin:[.14,0,.4,.01,'Edge margin'], jet:[25,0,200,1,'Trail jet'], follow:{v:true,label:'Follow drag'},
    _note:'The head wanders on a smooth noise path (or follows your finger while you drag). The trail jet pushes burnt gas backwards so the flame streams behind the head.' }, ...S }; }
const SpiritTrail={...FluidFire, id:'spirit_trail', name:'Spirit Flame Trail', tag:'wandering emitter · fluid fire → smoke trail (top-down)',
  blurb:'A cyan spirit flame darts around a dark surface, seen from above. Its head burns white-cyan, the flame streams out behind it and cools into grey smoke that curls and fades. It runs on the Fluid Fire & Smoke solver passes (stable fluids, combustion, vorticity confinement) with buoyancy off, a point emitter on a smooth noise path, a backward jet along the motion and per-channel dissipation for heat, fuel and smoke. Drag to steer the flame.',
  schema:spiritSchema(),
  postDefaults:{bloom:1,bloomThresh:.8,haze:0,rays:0,vignette:.35},
  presets:{ 'Spirit wisp':{}, 'Will-o\'-wisp (green)':{hotColor:'#f0ffe8',midColor:'#3dff7a',coolColor:'#0a4020'}, 'Hellfire comet':{hotColor:'#fff2d0',midColor:'#ff7a1a',coolColor:'#5a1004',smokeColor:'#4a4440'},
    'Violet phantom':{hotColor:'#fbeaff',midColor:'#b04dff',coolColor:'#2a0a5a',smokeColor:'#7a7088'}, 'Long smoky tail':{smokeDecay:.25,smokeYield:1.8,heatDecay:2.2}, 'Darting & fast':{pathSpeed:.9,pathCurve:2,jet:50}, 'Long flame tail':{heatDecay:.8,cooling:1.6} },
  init(){ FluidFire.init.call(this); this.p.showS=frag(`uniform sampler2D uScal; uniform vec3 uSmokeCol,uBg,uHot,uMid,uCool; uniform float uSmokeDens,uFire,uSmokeLight; uniform vec2 uTx;
      void main(){ vec4 s=texture(uScal,vUv); float g=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; g+=texture(uScal,vUv+vec2(cos(a),sin(a))*uTx*6.).g; } g/=8.;
        float a=1.-exp(-s.r*uSmokeDens); float n=noise(vec3(vUv*60.,s.r*3.)); vec3 smoke=uSmokeCol*uSmokeLight*(.7+.45*n)+uMid*g*.35;
        vec3 c=mix(uBg,smoke,a); float T=s.g, t=clamp(T/1.4,0.,1.); vec3 fc=t<.5?mix(uCool,uMid,t*2.):mix(uMid,uHot,t*2.-1.);
        c+=fc*uFire*T*T*smoothstep(.02,.25,T)+uMid*g*g*uFire*.15; o=vec4(c,1.); }`);
    this.splats=[]; },
  update(dt,t,P){ dt=Math.min(dt,1/30)*P.timeScale; this.wt=(this.wt||0)+dt*P.pathSpeed; const w=this.wt, k=P.pathCurve, m=P.margin;
    const nx=Math.sin(w*1.3)*.6+Math.sin(w*k*2.7+1.3)*.3+Math.sin(w*.71+4)*.25, ny=Math.sin(w*1.1+2.1)*.55+Math.sin(w*k*2.3+.4)*.3+Math.cos(w*.53)*.25;
    let x=.5+nx*(.5-m)/1.15, y=.5+ny*(.5-m)/1.1; if(this.drag&&P.follow){ const hx=this.hx??x, hy=this.hy??y; x=hx+(this.drag.x-hx)*Math.min(1,dt*8); y=hy+(this.drag.y-hy)*Math.min(1,dt*8); }
    const px=this.hx??x, py=this.hy??y; this.hx=x; this.hy=y; let vx=x-px, vy=y-py; const vl=Math.hypot(vx,vy); if(vl>1e-6){ vx/=vl; vy/=vl; this.dir=[vx,vy]; } else [vx,vy]=this.dir||[1,0];
    const p=this.p, v=this.vel, s=this.scal, a=rw/rh, tx=v.texel, base={uPoint:[x,y],uR:P.radius,uAspect:a,uShape:2,uTime:t,uNoise:P.flicker,uNoiseScale:P.noiseScale};
    pass(p.emit,{...base,uSrc:s.read,uMix:0,uAmount:[0,P.heat*dt,P.fuel*dt,0]},s.write); s.swap();
    pass(p.emit,{...base,uR:P.radius*1.6,uNoise:0,uPoint:[x-vx*P.radius*.8/a,y-vy*P.radius*.8],uSrc:v.read,uMix:Math.min(1,dt*12),uAmount:[-vx*P.jet,-vy*P.jet,0,0]},v.write); v.swap();
    pass(p.combust,{uSrc:s.read,uDt:dt,uBurn:P.burnRate,uIgn:P.ignition,uHeat:P.heatYield,uSmoke:P.smokeYield,uCool:P.cooling},s.write); s.swap();
    pass(p.force,{uVel:v.read,uScal:s.read,uDt:dt,uBuoy:0,uWeight:0,uTurb:P.turbulence,uTurbScale:P.turbScale,uTime:t,uAspect:a},v.write); v.swap();
    pass(p.curl,{uVel:v.read,uTexel:tx},this.curl); pass(p.vort,{uVel:v.read,uCurl:this.curl,uTexel:tx,uStr:P.vorticity,uDt:dt},v.write); v.swap();
    pass(p.div,{uVel:v.read,uTexel:tx},this.div); pass(p.scale,{uSrc:this.pres.read,uS:.8},this.pres.write); this.pres.swap();
    for(let i=0;i<P.iterations;i++){ pass(p.pres,{uP:this.pres.read,uDiv:this.div,uTexel:tx},this.pres.write); this.pres.swap(); }
    pass(p.grad,{uP:this.pres.read,uVel:v.read,uTexel:tx},v.write); v.swap();
    pass(p.advect,{uVel:v.read,uSrc:v.read,uTexel:tx,uDt:dt,uDecay:[P.velDamp,P.velDamp,0,0]},v.write); v.swap();
    pass(p.advect,{uVel:v.read,uSrc:s.read,uTexel:tx,uDt:dt,uDecay:[P.smokeDecay,P.heatDecay,P.fuelDecay,0]},s.write); s.swap(); },
  render(out,P){ pass(this.p.showS,{uScal:this.scal.read,uSmokeCol:hex2lin(P.smokeColor),uBg:hex2lin(P.bgTop),uHot:hex2lin(P.hotColor),uMid:hex2lin(P.midColor),uCool:hex2lin(P.coolColor),
      uSmokeDens:P.smokeDensity,uFire:P.fireIntensity,uSmokeLight:P.smokeLight,uTx:this.scal.texel},out); },
  light(){ return [this.hx??.5,this.hy??.5]; },
  pointer(e){ this.drag={x:e.x,y:e.y}; },
  pointerUp(){ this.drag=null; } };
