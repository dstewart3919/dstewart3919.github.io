/* =====================================================================
   Jelly Blue Whale · Material Studies No. 058 — native WebGL2 port of the user's spec (no three.js).
   PART 1 — shape, tetrahedral soft body, surfaces, embeddings (plain JS, testable without WebGL).
   · Shape: a signed distance field. A superellipse section is swept along the spine (round body, flatter
     and squarer head), authored slender and fattened ×1.38 in girth. Broad U-shaped head, splash-guard
     ridge, short pointed flippers, tiny dorsal, broad notched flukes; appendages scale with girth.
   · Physics: CPU XPBD on a snapped hex lattice (h≈0.12, 5 tets per cell), edge + volume constraints,
     per-region compliance (fins firmest → skin → milk → clear jelly), floor contact with friction.
   · Gulp: every throat node has a full-inflation displacement (down toward the table, out to the
     sides); the rest shapes AND rest volumes of the pouch blow up together by an amount 0…1.
   · Render surfaces (jelly skin, milky belly layer, baleen plates) are built by surface nets on the SDF
     and skinned to the tets by barycentric embedding, as are eyes, bubbles and every krill path point.
   ===================================================================== */
const WJ_G=1.38, WJ_L=2.5;
const wjSS=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
function wjSect(s){ s=Math.min(1,Math.max(0,s)); let f; if(s<.62){ const u=(.62-s)/.62; f=Math.pow(Math.max(0,1-Math.pow(u,2.1)),.62); } else { const u=(s-.62)/.385; f=Math.pow(Math.max(0,1-Math.pow(u,2.8)),.38); }
  const b=Math.max(.235*f,.026)*WJ_G, a=Math.max(.205*f*(1-.26*wjSS(.72,1,s)),.03)*WJ_G, p=2.15+.9*wjSS(.7,.95,s); const yc=a*.86+.07*(1-wjSS(0,.28,s)); return {a,b,p,yc}; }
const wjQmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const wjQmat=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)];
const wjSmin=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*.25; };
function wjEll(x,y,z,c,r,ry,rz){ /* rotated ellipsoid (rz = rotation about y, rx = roll about x) */
  let px=x-c[0], py=y-c[1], pz=z-c[2]; if(ry){ const cs=Math.cos(ry), sn=Math.sin(ry), tx=cs*px-sn*pz; pz=sn*px+cs*pz; px=tx; } if(rz){ const cs=Math.cos(rz), sn=Math.sin(rz), ty=cs*py-sn*pz; pz=sn*py+cs*pz; py=ty; }
  const k0=Math.hypot(px/r[0],py/r[1],pz/r[2]), k1=Math.hypot(px/(r[0]*r[0]),py/(r[1]*r[1]),pz/(r[2]*r[2])); return k1>1e-9?k0*(k0-1)/k1:-Math.min(...r); }
function wjBody(x,y,z){ const s=(x+WJ_L/2)/WJ_L, S=wjSect(s), dy=y-S.yc, ah=dy<0?S.a*.88:S.a, P=S.p;
  const r=Math.pow(Math.pow(Math.abs(z)/S.b,P)+Math.pow(Math.abs(dy)/ah,P),1/P); let d=(r-1)*Math.min(ah,S.b)*.92;
  if(s<0||s>1){ const dx=(s<0?-s:s-1)*WJ_L; d=Math.hypot(dx,Math.max(d,0)); } return d; }
/* fins as rounded triangular slabs: 2D triangle SDF in the fin plane, extruded with a tapering thickness */
function wjTri2(px,py,ax,ay,bx,by,cx,cy){ const e0x=bx-ax,e0y=by-ay,e1x=cx-bx,e1y=cy-by,e2x=ax-cx,e2y=ay-cy, v0x=px-ax,v0y=py-ay,v1x=px-bx,v1y=py-by,v2x=px-cx,v2y=py-cy;
  const pq=(vx,vy,ex,ey)=>{ const t=Math.min(1,Math.max(0,(vx*ex+vy*ey)/(ex*ex+ey*ey))), qx=vx-ex*t, qy=vy-ey*t; return qx*qx+qy*qy; };
  const s=Math.sign(e0x*e2y-e0y*e2x)||1; const d=Math.min(pq(v0x,v0y,e0x,e0y),pq(v1x,v1y,e1x,e1y),pq(v2x,v2y,e2x,e2y));
  const g=Math.min(s*(v0x*e0y-v0y*e0x),s*(v1x*e1y-v1y*e1x),s*(v2x*e2y-v2y*e2x)); return -Math.sqrt(d)*Math.sign(g||1); }
function wjSlab(d2,w,th,r){ const a=d2+r, b=Math.abs(w)-th+r; return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r; }
const WJ_APP=(()=>{ const G=WJ_G, xs=s=>(s-.5)*WJ_L, S66=wjSect(.665), S24=wjSect(.25), S81=wjSect(.81), S0=wjSect(0);
  return { fl:[xs(.665),S66.yc-S66.a*.42,S66.b*.78], dor:[xs(.25),S24.yc+S24.a*.82], ridge:[xs(.81),S81.yc+S81.a*.93,0], fk:[xs(0)+.05,S0.yc], dr:.55 }; })();
function wjApp(x,y,z){ const G=WJ_G, A=WJ_APP, az=Math.abs(z);
  /* flukes: horizontal, swept-back triangles meeting in a notch */
  const fu=x-A.fk[0], fv=az, fsp=.37*G; const fk=wjSlab(wjTri2(fu,fv,.07,0,-.15*G,fsp,-.055*G,0),y-A.fk[1],.03*G*(1-.55*Math.min(1,fv/fsp)),.01);
  /* flippers: short, narrow, pointed, drooping down and back */
  const cd=Math.cos(A.dr), sd=Math.sin(A.dr), lu=x-A.fl[0], ly=y-A.fl[1], lz=az-A.fl[2], fvv=lz*cd-ly*sd, fw=lz*sd+ly*cd, fsl=.21*G;
  const fl=wjSlab(wjTri2(lu,fvv,.065*G,-.04,-.07*G,-.04,-.12*G,fsl),fw,.022*G*(1-.5*Math.min(1,Math.max(0,fvv)/fsl)),.008);
  /* tiny dorsal fin far back */
  const dor=wjSlab(wjTri2(x-A.dor[0],y-A.dor[1],.05*G,-.03,-.06*G,-.03,-.055*G,.06*G),z,.013*G,.005);
  const rid=wjEll(x,y,z,A.ridge,[.06*G,.022*G,.085*G],0,0); return {fl,dor,fk,rid}; }
function wjSDF(x,y,z){ const b=wjBody(x,y,z), A=wjApp(x,y,z); return wjSmin(wjSmin(wjSmin(wjSmin(b,A.fl,.05),A.dor,.035),A.fk,.05),A.rid,.03); }
/* regions from rest-space position */
function wjPouchW(x,y,z){ const s=(x+WJ_L/2)/WJ_L, S=wjSect(s); return wjSS(.55,.66,s)*(1-wjSS(.9,.975,s))*(1-wjSS(S.yc-S.a*.25,S.yc+S.a*.08,y)); }
function wjRegion(x,y,z){ const s=(x+WJ_L/2)/WJ_L, S=wjSect(s); if(wjBody(x,y,z)>.015) return 0; /* fin */ if(wjPouchW(x,y,z)>.5) return 3; /* clear pouch */
  if(y<S.yc-S.a*.36&&s<.6||y<.07) return 2; /* milk */ return wjSDF(x,y,z)>-.07?1:3; /* skin, else clear jelly */ }
const WJ_STOM=(()=>{ const S=wjSect(.52); return [(.52-.5)*WJ_L,S.yc-S.a*.05,0,.13*WJ_G]; })();

/* ---- tetrahedral lattice ---- */
function wjBuildTets(h=.12,q=.22,sdf=wjSDF,bmin=[-1.45,-.02,-.86],bmax=[1.45,1.0,.86]){ const nx=Math.ceil((bmax[0]-bmin[0])/h), ny=Math.ceil((bmax[1]-bmin[1])/h), nz=Math.ceil((bmax[2]-bmin[2])/h);
  const nodeId=new Map(), P=[], key=(i,j,k)=>i+(nx+1)*(j+(ny+1)*k), node=(i,j,k)=>{ const kk=key(i,j,k); let id=nodeId.get(kk); if(id==null){ id=P.length/3; nodeId.set(kk,id); P.push(bmin[0]+i*h,bmin[1]+j*h,bmin[2]+k*h); } return id; };
  const T=[], cellTets=new Map(), E=[[0,1,2,4],[3,1,2,7],[5,1,4,7],[6,2,4,7],[1,2,4,7]], O=[[1,0,3,5],[2,0,3,6],[4,0,5,6],[7,3,5,6],[0,3,5,6]];
  for(let k=0;k<nz;k++) for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const cx=bmin[0]+(i+.5)*h, cy=bmin[1]+(j+.5)*h, cz=bmin[2]+(k+.5)*h; let dm=sdf(cx,cy,cz);
      if(dm>h*.9) continue; if(dm>h*.2){ /* keep the cell only if the shape passes through it: a 3×3×3 probe catches thin apexes, fins and arm tips */ let any=false; for(let c=0;c<27&&!any;c++) if(sdf(cx+(c%3-1)*.5*h,cy+((c/3|0)%3-1)*.5*h,cz+((c/9|0)-1)*.5*h)<h*.08) any=true; if(!any) continue; }
      const cn=[0,1,2,3,4,5,6,7].map(c=>node(i+(c&1),j+((c>>1)&1),k+((c>>2)&1))), L=((i+j+k)&1)?O:E, list=[];
      for(const t of L){ list.push(T.length/4); T.push(cn[t[0]],cn[t[1]],cn[t[2]],cn[t[3]]); } cellTets.set(i+nx*(j+ny*k),list); }
  /* winding from the clean lattice, so every tet starts positive */
  const Ti=new Uint32Array(T), L0=new Float32Array(P);
  const svol=(A,t)=>{ const a=Ti[t*4]*3,b=Ti[t*4+1]*3,c=Ti[t*4+2]*3,d=Ti[t*4+3]*3, ux=A[b]-A[a],uy=A[b+1]-A[a+1],uz=A[b+2]-A[a+2], vx=A[c]-A[a],vy=A[c+1]-A[a+1],vz=A[c+2]-A[a+2], wx=A[d]-A[a],wy=A[d+1]-A[a+1],wz=A[d+2]-A[a+2];
    return (ux*(vy*wz-vz*wy)-uy*(vx*wz-vz*wx)+uz*(vx*wy-vy*wx))/6; };
  for(let t=0;t<Ti.length/4;t++) if(svol(L0,t)<0){ const s=Ti[t*4+2]; Ti[t*4+2]=Ti[t*4+3]; Ti[t*4+3]=s; }
  /* snap nodes outside the surface onto it */
  const SN=new Float32Array(P); for(let n=0;n<SN.length/3;n++){ let x=SN[n*3],y=SN[n*3+1],z=SN[n*3+2]; for(let it=0;it<4;it++){ const d=sdf(x,y,z); if(d<=0) break; const e=.002;
      const gx=sdf(x+e,y,z)-sdf(x-e,y,z), gy=sdf(x,y+e,z)-sdf(x,y-e,z), gz=sdf(x,y,z+e)-sdf(x,y,z-e), gl2=Math.hypot(gx,gy,gz)||1; x-=gx/gl2*d; y-=gy/gl2*d; z-=gz/gl2*d; }
    SN[n*3]=x; SN[n*3+1]=y; SN[n*3+2]=z; }
  /* quality guard: a cell straddling a thin fin would have its nodes snapped flat onto it, leaving sliver tets (huge Dm⁻¹, the source of
     twisting and jitter). Each node keeps a snap fraction; nodes of any tet below q of the nominal volume back off toward the lattice. */
  const nn=SN.length/3, fr=new Float32Array(nn).fill(1), X=new Float32Array(nn*3), nom=h*h*h/6;
  const place=()=>{ for(let n=0;n<nn;n++) for(let k=0;k<3;k++) X[n*3+k]=L0[n*3+k]+(SN[n*3+k]-L0[n*3+k])*fr[n]; };
  place(); for(let it=0;it<12;it++){ let bad=0; for(let t=0;t<Ti.length/4;t++) if(svol(X,t)<q*nom){ bad++; for(let c=0;c<4;c++){ const n=Ti[t*4+c]; fr[n]=Math.max(0,fr[n]-.2); } } if(!bad) break; place(); }
  for(let n=0;n<nn;n++) X[n*3+1]=Math.max(0,X[n*3+1]);
  const vol=t=>svol(X,t);
  return {X,T:Ti,h,bmin,nx,ny,nz,cellTets,vol}; }

/* ---- surface nets on an SDF ---- */
function wjNets(f,bmin,bmax,res){ const nx=Math.ceil((bmax[0]-bmin[0])/res), ny=Math.ceil((bmax[1]-bmin[1])/res), nz=Math.ceil((bmax[2]-bmin[2])/res), sx=nx+1, sxy=(nx+1)*(ny+1), V=new Float32Array(sxy*(nz+1));
  /* coarse pass every 4 cells; a block whose corners are all farther than its diagonal from the surface cannot contain it,
     so it is filled by trilinear interpolation (same sign) instead of evaluating the SDF at every fine point */
  const B=4, cx=Math.ceil(nx/B), cy=Math.ceil(ny/B), cz=Math.ceil(nz/B), csx=cx+1, csxy=(cx+1)*(cy+1), Cv=new Float32Array(csxy*(cz+1)), diag=B*res*1.75;
  for(let k=0;k<=cz;k++) for(let j=0;j<=cy;j++) for(let i=0;i<=cx;i++) Cv[i+csx*j+csxy*k]=f(bmin[0]+i*B*res,bmin[1]+j*B*res,bmin[2]+k*B*res);
  for(let K=0;K<cz;K++) for(let J=0;J<cy;J++) for(let I=0;I<cx;I++){ const c=[]; let far=true; for(let q=0;q<8;q++){ const v=Cv[(I+(q&1))+csx*(J+((q>>1)&1))+csxy*(K+((q>>2)&1))]; c.push(v); if(Math.abs(v)<diag) far=false; }
    if(far&&!(c.every(v=>v>0)||c.every(v=>v<0))) far=false;
    for(let k=K*B;k<=Math.min(nz,K*B+B);k++) for(let j=J*B;j<=Math.min(ny,J*B+B);j++) for(let i=I*B;i<=Math.min(nx,I*B+B);i++){ const id=i+sx*j+sxy*k;
      if(far){ const u=(i-I*B)/B, v=(j-J*B)/B, w=(k-K*B)/B; V[id]=((c[0]*(1-u)+c[1]*u)*(1-v)+(c[2]*(1-u)+c[3]*u)*v)*(1-w)+((c[4]*(1-u)+c[5]*u)*(1-v)+(c[6]*(1-u)+c[7]*u)*v)*w; }
      else V[id]=f(bmin[0]+i*res,bmin[1]+j*res,bmin[2]+k*res); } }
  const cid=new Int32Array(nx*ny*nz).fill(-1), P=[], I=[], EDG=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]], cv=new Float32Array(8);
  for(let k=0;k<nz;k++) for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ let m=0; for(let c=0;c<8;c++){ cv[c]=V[(i+(c&1))+sx*(j+((c>>1)&1))+sxy*(k+((c>>2)&1))]; if(cv[c]<0) m|=1<<c; } if(m===0||m===255) continue;
      let ax=0,ay=0,az=0,n=0; for(const [a,b] of EDG){ const va=cv[a],vb=cv[b]; if((va<0)===(vb<0)) continue; const t=va/(va-vb); ax+=(a&1)+t*((b&1)-(a&1)); ay+=((a>>1)&1)+t*(((b>>1)&1)-((a>>1)&1)); az+=((a>>2)&1)+t*(((b>>2)&1)-((a>>2)&1)); n++; }
      cid[i+nx*(j+ny*k)]=P.length/3; P.push(bmin[0]+(i+ax/n)*res,bmin[1]+(j+ay/n)*res,bmin[2]+(k+az/n)*res); }
  const C=(i,j,k)=>(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz)?-1:cid[i+nx*(j+ny*k)];
  const quad=(a,b,c,d,flip)=>{ if(a<0||b<0||c<0||d<0) return; if(flip) I.push(a,c,b,a,d,c); else I.push(a,b,c,a,c,d); };
  for(let k=0;k<=nz;k++) for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){ const v0=V[i+sx*j+sxy*k]; const in0=v0<0;
      if(i<nx&&(V[i+1+sx*j+sxy*k]<0)!==in0) quad(C(i,j-1,k-1),C(i,j,k-1),C(i,j,k),C(i,j-1,k),in0);
      if(j<ny&&(V[i+sx*(j+1)+sxy*k]<0)!==in0) quad(C(i-1,j,k-1),C(i-1,j,k),C(i,j,k),C(i,j,k-1),in0);
      if(k<nz&&(V[i+sx*j+sxy*(k+1)]<0)!==in0) quad(C(i-1,j-1,k),C(i,j-1,k),C(i,j,k),C(i-1,j,k),in0); }
  return {P:new Float32Array(P),I:new Uint32Array(I)}; }

/* Taubin smoothing of a nets surface, then projection back onto the SDF zero set */
function wjSmooth(M,f,it=8){ const P=M.P, I=M.I, n=P.length/3, nb=Array.from({length:n},()=>new Set()); for(let t=0;t<I.length;t+=3) for(let j=0;j<3;j++){ nb[I[t+j]].add(I[t+(j+1)%3]); nb[I[t+j]].add(I[t+(j+2)%3]); }
  const L=nb.map(s=>Uint32Array.from(s)), T=new Float32Array(P.length);
  for(let k=0;k<it*2;k++){ const lam=k%2?-.53:.5; for(let i=0;i<n;i++){ const l=L[i]; if(!l.length){ T.set(P.subarray(i*3,i*3+3),i*3); continue; } let ax=0,ay=0,az=0; for(const j of l){ ax+=P[j*3]; ay+=P[j*3+1]; az+=P[j*3+2]; }
      T[i*3]=P[i*3]+(ax/l.length-P[i*3])*lam; T[i*3+1]=P[i*3+1]+(ay/l.length-P[i*3+1])*lam; T[i*3+2]=P[i*3+2]+(az/l.length-P[i*3+2])*lam; } P.set(T); }
  for(let i=0;i<n;i++) for(let r=0;r<3;r++){ const x=P[i*3],y=P[i*3+1],z=P[i*3+2], d=f(x,y,z), e=.0015, gx=f(x+e,y,z)-f(x-e,y,z), gy=f(x,y+e,z)-f(x,y-e,z), gz=f(x,y,z+e)-f(x,y,z-e), g2=(gx*gx+gy*gy+gz*gz)/(4*e*e)||1;
    P[i*3]-=gx/(2*e)*d/g2; P[i*3+1]-=gy/(2*e)*d/g2; P[i*3+2]-=gz/(2*e)*d/g2; } return M; }
/* ---- barycentric embedding of rest-space points into the tets ---- */
function wjEmbedder(M){ const {X,T,h,bmin,nx,ny,nz,cellTets}=M, nt=T.length/4, inv=new Float32Array(nt*9);
  for(let t=0;t<nt;t++){ const a=T[t*4]*3; const m=[]; for(let q=1;q<4;q++){ const b=T[t*4+q]*3; m.push(X[b]-X[a],X[b+1]-X[a+1],X[b+2]-X[a+2]); }
    /* columns e1,e2,e3 -> inverse */ const [a1,a2,a3,b1,b2,b3,c1,c2,c3]=m, det=a1*(b2*c3-b3*c2)-b1*(a2*c3-a3*c2)+c1*(a2*b3-a3*b2), id=Math.abs(det)>1e-12?1/det:0;
    inv.set([(b2*c3-b3*c2)*id,(b3*c1-b1*c3)*id,(b1*c2-b2*c1)*id,(a3*c2-a2*c3)*id,(a1*c3-a3*c1)*id,(a2*c1-a1*c2)*id,(a2*b3-a3*b2)*id,(a3*b1-a1*b3)*id,(a1*b2-a2*b1)*id],t*9); }
  return (x,y,z)=>{ const ci=Math.floor((x-bmin[0])/h), cj=Math.floor((y-bmin[1])/h), ck=Math.floor((z-bmin[2])/h); let best=-1,bw=-1e9,bb=null;
    for(let r=1;r<=3&&bw<-.02;r++){ for(let k=ck-r;k<=ck+r;k++) for(let j=cj-r;j<=cj+r;j++) for(let i=ci-r;i<=ci+r;i++){ if(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz) continue; const L=cellTets.get(i+nx*(j+ny*k)); if(!L) continue;
        for(const t of L){ const a=T[t*4]*3, px=x-X[a],py=y-X[a+1],pz=z-X[a+2], o=t*9; const u=inv[o]*px+inv[o+1]*py+inv[o+2]*pz, v=inv[o+3]*px+inv[o+4]*py+inv[o+5]*pz, w=inv[o+6]*px+inv[o+7]*py+inv[o+8]*pz, s=1-u-v-w, mn=Math.min(s,u,v,w);
          if(mn>bw){ bw=mn; best=t; bb=[s,u,v,w]; } } } }
    return best<0?null:[best,...bb]; }; }
function wjEmbedAll(emb,P){ const n=P.length/3, E=new Float32Array(n*5); let miss=0; for(let i=0;i<n;i++){ const e=emb(P[i*3],P[i*3+1],P[i*3+2]); if(!e){ miss++; continue; } E.set(e,i*5); } E.miss=miss; return E; }
function wjSkin(X,T,E,out){ const n=E.length/5; for(let i=0;i<n;i++){ const t=E[i*5]|0, a=T[t*4]*3,b=T[t*4+1]*3,c=T[t*4+2]*3,d=T[t*4+3]*3, w0=E[i*5+1],w1=E[i*5+2],w2=E[i*5+3],w3=E[i*5+4];
    out[i*3]=w0*X[a]+w1*X[b]+w2*X[c]+w3*X[d]; out[i*3+1]=w0*X[a+1]+w1*X[b+1]+w2*X[c+1]+w3*X[d+1]; out[i*3+2]=w0*X[a+2]+w1*X[b+2]+w2*X[c+2]+w3*X[d+2]; } return out; }

/* whale gulp field: every throat node balloons down toward the table and out to the sides */
function wjWhaleInfl(x,y,z){ const w=wjPouchW(x,y,z); if(w<=0) return null; const s=(x+WJ_L/2)/WJ_L, S=wjSect(s), yA=S.yc-S.a*.32;
  const dy=y-yA, dz=z, l=Math.hypot(dy,dz)||1e-3; let ny=dy/l, nz=dz/l; if(ny>.25){ ny=.25; const k=Math.sqrt(1-ny*ny)/(Math.abs(nz)||1e-3); nz*=Math.min(k,4); }
  const prof=Math.sin(Math.PI*Math.min(1,Math.max(0,(s-.55)/.43))), mag=.17*WJ_G*w*prof*Math.min(1.2,l/(S.a*.75)); return [-.02*w*prof,ny*mag,nz*mag]; }
const WJ_WHALE={id:0,name:'Blue whale',sdf:wjSDF,region:wjRegion,infl:wjWhaleInfl,h:.12,bmin:[-1.45,-.02,-.86],bmax:[1.45,1.0,.86],nmin:[-1.5,-.02,-.86],nmax:[1.45,1.0,.86]};
/* ---- XPBD soft body ---- */
class WJSoft { constructor(M,md){ md=md||WJ_WHALE; this.md=md; this.M=M; const X=M.X, T=M.T, n=X.length/3, nt=T.length/4; this.n=n; this.nt=nt; this.R0=Float32Array.from(X); this.X=Float32Array.from(X); this.Pv=new Float32Array(n*3); this.V=new Float32Array(n*3);
    const es=new Set(), E=[]; for(let t=0;t<nt;t++) for(const [p,q] of [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]){ const a=T[t*4+p],b=T[t*4+q],k=a<b?a*n+b:b*n+a; if(!es.has(k)){ es.add(k); E.push(Math.min(a,b),Math.max(a,b)); } }
    this.E=Uint32Array.from(E); this.ne=E.length/2; this.L0=new Float32Array(this.ne); this.V0=new Float32Array(nt); this.Vr=new Float32Array(nt);
    /* regions, compliance class per tet and per edge (edge takes the firmest adjacent class) */
    this.treg=new Uint8Array(nt); const nreg=new Uint8Array(n).fill(9); for(let t=0;t<nt;t++){ let cx=0,cy=0,cz=0; for(let q=0;q<4;q++){ const a=T[t*4+q]*3; cx+=X[a]/4; cy+=X[a+1]/4; cz+=X[a+2]/4; } const r=md.region(cx,cy,cz); this.treg[t]=r; for(let q=0;q<4;q++) nreg[T[t*4+q]]=Math.min(nreg[T[t*4+q]],r); }
    this.ereg=new Uint8Array(this.ne); for(let e=0;e<this.ne;e++) this.ereg[e]=Math.min(nreg[this.E[e*2]],nreg[this.E[e*2+1]]);
    /* inverse masses from tet volumes (density 1) */
    const m=new Float32Array(n); for(let t=0;t<nt;t++){ const v=Math.max(M.vol(t),1e-6); for(let q=0;q<4;q++) m[T[t*4+q]]+=v*1000/4; } this.W=new Float32Array(n); for(let i=0;i<n;i++) this.W[i]=m[i]>0?1/m[i]:0;
    /* gulp / pulse displacement field (full inflation) */
    this.D=new Float32Array(n*3); const cen=[0,0,0]; for(let i=0;i<n;i++) for(let k=0;k<3;k++) cen[k]+=X[i*3+k]/n;
    for(let i=0;i<n;i++){ const d=md.infl(X[i*3],X[i*3+1],X[i*3+2],cen); if(d){ this.D[i*3]=d[0]; this.D[i*3+1]=d[1]; this.D[i*3+2]=d[2]; } }
    /* ragdoll spine: overlapping shape-matching clusters along x */
    let x0=1e9,x1=-1e9; for(let i=0;i<n;i++){ x0=Math.min(x0,X[i*3]); x1=Math.max(x1,X[i*3]); } const Lx=(x1-x0)||1;
    this.CL=[]; for(const c of [.03,.13,.25,.37,.49,.61,.73,.85,.95]){ const idx=[]; for(let i=0;i<n;i++){ const sx=(X[i*3]-x0)/Lx; if(Math.abs(sx-c)<.085) idx.push(i); } if(idx.length>6) this.CL.push({idx:Uint32Array.from(idx),q:[0,0,0,1]}); }
    this.inflate=-1; this.setInflate(0); this.restVol=this.V0.reduce((a,b)=>a+b,0); this.grab=null; }
  setInflate(a){ if(Math.abs(a-this.inflate)<1e-4) return; this.inflate=a; const R=this.R0, D=this.D, X=this.X, T=this.M.T, r=new Float32Array(R.length); for(let i=0;i<R.length;i++) r[i]=R[i]+D[i]*a;
    for(let e=0;e<this.ne;e++){ const p=this.E[e*2]*3,q=this.E[e*2+1]*3; this.L0[e]=Math.hypot(r[q]-r[p],r[q+1]-r[p+1],r[q+2]-r[p+2]); }
    if(!this.Q) this.Q=new Float32Array(this.nt*9);
    for(let t=0;t<this.nt;t++){ const a=T[t*4]*3,b=T[t*4+1]*3,c=T[t*4+2]*3,d=T[t*4+3]*3, ux=r[b]-r[a],uy=r[b+1]-r[a+1],uz=r[b+2]-r[a+2], vx=r[c]-r[a],vy=r[c+1]-r[a+1],vz=r[c+2]-r[a+2], wx=r[d]-r[a],wy=r[d+1]-r[a+1],wz=r[d+2]-r[a+2];
      const det=ux*(vy*wz-vz*wy)-uy*(vx*wz-vz*wx)+uz*(vx*wy-vy*wx); this.V0[t]=det/6;
      /* Dm = [u v w] (columns); Q = Dm^-1 stored row-major: Q[k][c] at t*9+k*3+c */
      const id=Math.abs(det)>1e-12?1/det:0, o=t*9;
      this.Q[o]=(vy*wz-vz*wy)*id; this.Q[o+1]=(vz*wx-vx*wz)*id; this.Q[o+2]=(vx*wy-vy*wx)*id;
      this.Q[o+3]=(wy*uz-wz*uy)*id; this.Q[o+4]=(wz*ux-wx*uz)*id; this.Q[o+5]=(wx*uy-wy*ux)*id;
      this.Q[o+6]=(uy*vz-uz*vy)*id; this.Q[o+7]=(uz*vx-ux*vz)*id; this.Q[o+8]=(ux*vy-uy*vx)*id; } }
  /* Stable Neo-Hookean as two XPBD constraints per tet (Macklin & Müller 2021): deviatoric C_D=sqrt(tr FᵀF), compliance 1/(μV),
     then hydrostatic C_H=det F−γ with γ=1+μ/λ (λ→∞ here: incompressible jelly). Isotropic, unlike lattice edges. */
  solveNH(h,muReg,lamInv,lamK=0){ const X=this.X, W=this.W, T=this.M.T, Q=this.Q, V0=this.V0, treg=this.treg, h2=h*h;
    for(let t=0;t<this.nt;t++){ const i0=T[t*4],i1=T[t*4+1],i2=T[t*4+2],i3=T[t*4+3], w0=W[i0],w1=W[i1],w2=W[i2],w3=W[i3], o=t*9, mu=muReg[treg[t]], vol=Math.abs(V0[t])+1e-9, li=lamK>0?1/(lamK*mu):lamInv;
      for(let pass=0;pass<2;pass++){ const a=i0*3,b=i1*3,c=i2*3,d=i3*3;
        const d1x=X[b]-X[a],d1y=X[b+1]-X[a+1],d1z=X[b+2]-X[a+2], d2x=X[c]-X[a],d2y=X[c+1]-X[a+1],d2z=X[c+2]-X[a+2], d3x=X[d]-X[a],d3y=X[d+1]-X[a+1],d3z=X[d+2]-X[a+2];
        /* F columns f_c = Σ_k d_k Q[k][c] */
        const f1x=d1x*Q[o]+d2x*Q[o+3]+d3x*Q[o+6], f1y=d1y*Q[o]+d2y*Q[o+3]+d3y*Q[o+6], f1z=d1z*Q[o]+d2z*Q[o+3]+d3z*Q[o+6];
        const f2x=d1x*Q[o+1]+d2x*Q[o+4]+d3x*Q[o+7], f2y=d1y*Q[o+1]+d2y*Q[o+4]+d3y*Q[o+7], f2z=d1z*Q[o+1]+d2z*Q[o+4]+d3z*Q[o+7];
        const f3x=d1x*Q[o+2]+d2x*Q[o+5]+d3x*Q[o+8], f3y=d1y*Q[o+2]+d2y*Q[o+5]+d3y*Q[o+8], f3z=d1z*Q[o+2]+d2z*Q[o+5]+d3z*Q[o+8];
        let C, h1x,h1y,h1z,h2x,h2y,h2z,h3x,h3y,h3z, alpha;
        if(pass===0){ const Ic=f1x*f1x+f1y*f1y+f1z*f1z+f2x*f2x+f2y*f2y+f2z*f2z+f3x*f3x+f3y*f3y+f3z*f3z; C=Math.sqrt(Ic); if(C<1e-9) continue; const k=1/C;
          h1x=f1x*k;h1y=f1y*k;h1z=f1z*k; h2x=f2x*k;h2y=f2y*k;h2z=f2z*k; h3x=f3x*k;h3y=f3y*k;h3z=f3z*k; alpha=1/(mu*vol*h2); }
        else { /* cof(F) columns: f2×f3, f3×f1, f1×f2 */
          h1x=f2y*f3z-f2z*f3y; h1y=f2z*f3x-f2x*f3z; h1z=f2x*f3y-f2y*f3x; h2x=f3y*f1z-f3z*f1y; h2y=f3z*f1x-f3x*f1z; h2z=f3x*f1y-f3y*f1x; h3x=f1y*f2z-f1z*f2y; h3y=f1z*f2x-f1x*f2z; h3z=f1x*f2y-f1y*f2x;
          C=f1x*h1x+f1y*h1y+f1z*h1z-(1+mu*li); alpha=li/(vol*h2); }
        /* vertex gradients g_k = Σ_c H[:,c] Q[k][c] */
        const g1x=h1x*Q[o]+h2x*Q[o+1]+h3x*Q[o+2], g1y=h1y*Q[o]+h2y*Q[o+1]+h3y*Q[o+2], g1z=h1z*Q[o]+h2z*Q[o+1]+h3z*Q[o+2];
        const g2x=h1x*Q[o+3]+h2x*Q[o+4]+h3x*Q[o+5], g2y=h1y*Q[o+3]+h2y*Q[o+4]+h3y*Q[o+5], g2z=h1z*Q[o+3]+h2z*Q[o+4]+h3z*Q[o+5];
        const g3x=h1x*Q[o+6]+h2x*Q[o+7]+h3x*Q[o+8], g3y=h1y*Q[o+6]+h2y*Q[o+7]+h3y*Q[o+8], g3z=h1z*Q[o+6]+h2z*Q[o+7]+h3z*Q[o+8];
        const g0x=-g1x-g2x-g3x, g0y=-g1y-g2y-g3y, g0z=-g1z-g2z-g3z;
        const ws=w0*(g0x*g0x+g0y*g0y+g0z*g0z)+w1*(g1x*g1x+g1y*g1y+g1z*g1z)+w2*(g2x*g2x+g2y*g2y+g2z*g2z)+w3*(g3x*g3x+g3y*g3y+g3z*g3z); if(ws+alpha<1e-12) continue;
        const l=-C/(ws+alpha);
        X[a]+=l*w0*g0x; X[a+1]+=l*w0*g0y; X[a+2]+=l*w0*g0z; X[b]+=l*w1*g1x; X[b+1]+=l*w1*g1y; X[b+2]+=l*w1*g1z;
        X[c]+=l*w2*g2x; X[c+1]+=l*w2*g2y; X[c+2]+=l*w2*g2z; X[d]+=l*w3*g3x; X[d+1]+=l*w3*g3y; X[d+2]+=l*w3*g3z; } } }
  shapeMatch(k){ const X=this.X, R0=this.R0, D=this.D, a=this.inflate, W=this.W;
    for(const C of this.CL){ const I=C.idx, n=I.length; let c0=0,c1=0,c2=0,r0=0,r1=0,r2=0; for(const i of I){ c0+=X[i*3]; c1+=X[i*3+1]; c2+=X[i*3+2]; r0+=R0[i*3]+D[i*3]*a; r1+=R0[i*3+1]+D[i*3+1]*a; r2+=R0[i*3+2]+D[i*3+2]*a; }
      c0/=n;c1/=n;c2/=n;r0/=n;r1/=n;r2/=n; const A=[0,0,0,0,0,0,0,0,0];
      for(const i of I){ const px=X[i*3]-c0,py=X[i*3+1]-c1,pz=X[i*3+2]-c2, qx=R0[i*3]+D[i*3]*a-r0,qy=R0[i*3+1]+D[i*3+1]*a-r1,qz=R0[i*3+2]+D[i*3+2]*a-r2;
        A[0]+=px*qx;A[1]+=py*qx;A[2]+=pz*qx;A[3]+=px*qy;A[4]+=py*qy;A[5]+=pz*qy;A[6]+=px*qz;A[7]+=py*qz;A[8]+=pz*qz; }
      let q=C.q; for(let it=0;it<6;it++){ const R=wjQmat(q); let ox=0,oy=0,oz=0,den=0; for(let col=0;col<3;col++){ const x0=R[col*3],x1=R[col*3+1],x2=R[col*3+2],a0=A[col*3],a1=A[col*3+1],a2=A[col*3+2]; ox+=x1*a2-x2*a1; oy+=x2*a0-x0*a2; oz+=x0*a1-x1*a0; den+=x0*a0+x1*a1+x2*a2; }
        const s2=1/(Math.abs(den)+1e-9); ox*=s2; oy*=s2; oz*=s2; const w=Math.hypot(ox,oy,oz); if(w<1e-9) break; const sh=Math.sin(w/2)/w; q=wjQmul([ox*sh,oy*sh,oz*sh,Math.cos(w/2)],q); const l=Math.hypot(...q)||1; q=q.map(v=>v/l); }
      C.q=q; const R=wjQmat(q);
      for(const i of I){ if(W[i]===0) continue; const qx=R0[i*3]+D[i*3]*a-r0,qy=R0[i*3+1]+D[i*3+1]*a-r1,qz=R0[i*3+2]+D[i*3+2]*a-r2;
        X[i*3]+=(R[0]*qx+R[3]*qy+R[6]*qz+c0-X[i*3])*k; X[i*3+1]+=(R[1]*qx+R[4]*qy+R[7]*qz+c1-X[i*3+1])*k; X[i*3+2]+=(R[2]*qx+R[5]*qy+R[8]*qz+c2-X[i*3+2])*k; } } }
  volume(){ const X=this.X,T=this.M.T; let s=0; for(let t=0;t<this.nt;t++){ const a=T[t*4]*3,b=T[t*4+1]*3,c=T[t*4+2]*3,d=T[t*4+3]*3, ux=X[b]-X[a],uy=X[b+1]-X[a+1],uz=X[b+2]-X[a+2], vx=X[c]-X[a],vy=X[c+1]-X[a+1],vz=X[c+2]-X[a+2], wx=X[d]-X[a],wy=X[d+1]-X[a+1],wz=X[d+2]-X[a+2];
      s+=(ux*(vy*wz-vz*wy)-uy*(vx*wz-vz*wx)+uz*(vx*wy-vy*wx))/6; } return s; }
  step(dt,o){ const sub=o.substeps|0, h=dt/sub, X=this.X, Pv=this.Pv, V=this.V, W=this.W, E=this.E, L0=this.L0, T=this.M.T, n=this.n, g=-9.81*o.gravity;
    const fm=o.firm*o.firm, ec=[o.cFin,o.cSkin,o.cMilk,o.cClear].map(c=>c/fm/(h*h)), vc=ec.map(c=>c*(o.volC??.0)); const muR=(o.mu||[8e4,4e3,2.6e3,1.5e3]).map(m=>m*fm);
    for(let s=0;s<sub;s++){
      for(let i=0;i<n;i++){ if(W[i]===0) continue; V[i*3+1]+=g*h; for(let k=0;k<3;k++){ Pv[i*3+k]=X[i*3+k]; X[i*3+k]+=V[i*3+k]*h; } }
      if(o.model==='nh'){ this.solveNH(h,muR,o.lamInv??0,(o.lamK||0)/fm);  /* λ stays tied to the base μ: Firmness changes shear only, the jelly keeps its volume */ } else {
      for(let e=0;e<this.ne;e++){ const a=E[e*2],b=E[e*2+1], wa=W[a],wb=W[b], w=wa+wb; if(w===0) continue; const p=a*3,q=b*3, dx=X[q]-X[p],dy=X[q+1]-X[p+1],dz=X[q+2]-X[p+2], l=Math.hypot(dx,dy,dz); if(l<1e-9) continue;
        const C=l-L0[e], k=-C/(w+ec[Math.min(3,this.ereg[e])])/l; X[p]-=dx*k*wa; X[p+1]-=dy*k*wa; X[p+2]-=dz*k*wa; X[q]+=dx*k*wb; X[q+1]+=dy*k*wb; X[q+2]+=dz*k*wb; }
      for(let t=0;t<this.nt;t++){ const i0=T[t*4],i1=T[t*4+1],i2=T[t*4+2],i3=T[t*4+3], a=i0*3,b=i1*3,c=i2*3,d=i3*3;
        const x1=X[b]-X[a],y1=X[b+1]-X[a+1],z1=X[b+2]-X[a+2], x2=X[c]-X[a],y2=X[c+1]-X[a+1],z2=X[c+2]-X[a+2], x3=X[d]-X[a],y3=X[d+1]-X[a+1],z3=X[d+2]-X[a+2];
        /* gradients: g1 = (x2 × x3)/6 etc. */ const g1x=(y2*z3-z2*y3)/6,g1y=(z2*x3-x2*z3)/6,g1z=(x2*y3-y2*x3)/6, g2x=(y3*z1-z3*y1)/6,g2y=(z3*x1-x3*z1)/6,g2z=(x3*y1-y3*x1)/6, g3x=(y1*z2-z1*y2)/6,g3y=(z1*x2-x1*z2)/6,g3z=(x1*y2-y1*x2)/6;
        const g0x=-g1x-g2x-g3x,g0y=-g1y-g2y-g3y,g0z=-g1z-g2z-g3z, vol=x1*g1x+y1*g1y+z1*g1z, C=vol-this.V0[t];
        const ws=W[i0]*(g0x*g0x+g0y*g0y+g0z*g0z)+W[i1]*(g1x*g1x+g1y*g1y+g1z*g1z)+W[i2]*(g2x*g2x+g2y*g2y+g2z*g2z)+W[i3]*(g3x*g3x+g3y*g3y+g3z*g3z); if(ws<1e-12) continue;
        const lam=-C/(ws+vc[Math.min(3,this.treg[t])]);
        X[a]+=lam*W[i0]*g0x; X[a+1]+=lam*W[i0]*g0y; X[a+2]+=lam*W[i0]*g0z; X[b]+=lam*W[i1]*g1x; X[b+1]+=lam*W[i1]*g1y; X[b+2]+=lam*W[i1]*g1z;
        X[c]+=lam*W[i2]*g2x; X[c+1]+=lam*W[i2]*g2y; X[c+2]+=lam*W[i2]*g2z; X[d]+=lam*W[i3]*g3x; X[d+1]+=lam*W[i3]*g3y; X[d+2]+=lam*W[i3]*g3z; } }
      if(o.spine>0) this.shapeMatch(o.spine);
      if(this.grab){ const G=this.grab; for(const [i,ox,oy,oz,k] of G.nodes){ X[i*3]+=(G.t[0]+ox-X[i*3])*k; X[i*3+1]+=(G.t[1]+oy-X[i*3+1])*k; X[i*3+2]+=(G.t[2]+oz-X[i*3+2])*k; } }
      for(let i=0;i<n;i++){ const fr=o.friction; if(X[i*3+1]<0){ X[i*3+1]=0; X[i*3]+=(Pv[i*3]-X[i*3])*fr; X[i*3+2]+=(Pv[i*3+2]-X[i*3+2])*fr; }
        for(const [k,lim] of [[0,3.4],[2,2.6]]){ const v=X[i*3+k]; if(Math.abs(v)>lim){ X[i*3+k]=Math.sign(v)*lim; X[i*3+1]+=(Pv[i*3+1]-X[i*3+1])*fr*.5; } } }
      for(let i=0;i<n*3;i++) V[i]=(X[i]-Pv[i])/h; }
    /* internal damping along edges + light global damping */
    const kd=o.damping; if(kd>0) for(let e=0;e<this.ne;e++){ const p=E[e*2]*3,q=E[e*2+1]*3, dx=X[q]-X[p],dy=X[q+1]-X[p+1],dz=X[q+2]-X[p+2], l=Math.hypot(dx,dy,dz)||1, nx=dx/l,ny=dy/l,nz=dz/l;
      const rv=(V[q]-V[p])*nx+(V[q+1]-V[p+1])*ny+(V[q+2]-V[p+2])*nz, k=rv*kd*.25; V[p]+=nx*k; V[p+1]+=ny*k; V[p+2]+=nz*k; V[q]-=nx*k; V[q+1]-=ny*k; V[q+2]-=nz*k; }
    const gd=Math.exp(-dt*.25); for(let i=0;i<n*3;i++) V[i]*=gd; } }
if(typeof module!=='undefined') module.exports={wjSmooth,wjSDF,wjSect,wjBody,wjRegion,wjPouchW,wjBuildTets,wjNets,wjEmbedder,wjEmbedAll,wjSkin,WJSoft,WJ_L,WJ_G,WJ_STOM};

/* =====================================================================
   MORE JELLY MODELS — starfish, shark, octopus, clam, seashell, sphere, cube, torus, pyramid.
   Each is a signed distance field authored in its own design space; wjModel() samples it once,
   sets it on the table (bottom at y = 0, centred in x/z) and wraps every function with that offset.
   Per model: region map (0 firm fin · 1 skin · 2 milky layer · 3 clear core), an optional milky
   inner layer (the second jelly), eye beads, a Pulse inflate field and per-vertex marking parameters
   that the jelly shader reads as vM (tubercles, gill slits, suckers, ribs, spiral cords…).
   ===================================================================== */
const wjCl=(x,a,b)=>Math.min(b,Math.max(a,x)), wjMx=(a,b,t)=>a+(b-a)*t;
function wjRBox(x,y,z,bx,by,bz,r){ const qx=Math.abs(x)-bx+r, qy=Math.abs(y)-by+r, qz=Math.abs(z)-bz+r; return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-r; }
function wjTor(x,y,z,R,r){ return Math.hypot(Math.hypot(x,z)-R,y)-r; }
/* iq's square pyramid: unit base centred on the origin at y = 0, apex at height h (lateral faces only: cap the base with max(d, −y)) */
function wjPyr(x,y,z,h){ const m2=h*h+.25; let px=Math.abs(x), pz=Math.abs(z); if(pz>px){ const t=px; px=pz; pz=t; } px-=.5; pz-=.5;
  const qx=pz, qy=h*y-.5*px, qz=h*px+.5*y, s=Math.max(-qx,0), t=wjCl((qy-.5*pz)/(m2+.25),0,1);
  const a=m2*(qx+s)*(qx+s)+qy*qy, b=m2*(qx+.5*t)*(qx+.5*t)+(qy-m2*t)*(qy-m2*t), d2=Math.min(qy,-qx*m2-qy*.5)>0?0:Math.min(a,b);
  return Math.sqrt((d2+qz*qz)/m2)*Math.sign(Math.max(qz,-y)); }
/* square pyramid as a smooth intersection of its four faces and the base: base half-width b, height H, edges and apex rounded by k */
function wjPyrP(x,y,z,b,H,k){ const L=Math.hypot(H,b); let d=-y; for(const u of [x,-x,z,-z]) d=-wjSmin(-d,-(H*(u-b)+b*y)/L,k); return d; }
/* ellipsoid tilted in the x–y plane (positive angle leans its y axis toward −x) */
function wjEllZ(x,y,z,c,r,ang){ let px=x-c[0], py=y-c[1]; const pz=z-c[2], cs=Math.cos(ang), sn=Math.sin(ang), tx=cs*px+sn*py; py=-sn*px+cs*py; px=tx;
  const k0=Math.hypot(px/r[0],py/r[1],pz/r[2]), k1=Math.hypot(px/(r[0]*r[0]),py/(r[1]*r[1]),pz/(r[2]*r[2])); return k1>1e-9?k0*(k0-1)/k1:-Math.min(...r); }
/* tapered segment a→b, each [x,y,z,radius]: distance and parameter */
function wjSeg(px,py,pz,a,b){ const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2], l2=bx*bx+by*by+bz*bz||1e-9;
  const t=wjCl(((px-a[0])*bx+(py-a[1])*by+(pz-a[2])*bz)/l2,0,1); return [Math.hypot(px-a[0]-bx*t,py-a[1]-by*t,pz-a[2]-bz*t)-(a[3]+(b[3]-a[3])*t),t]; }

/* ---- starfish: five flattened, tapering arms folded by symmetry, rows of tubercles, a domed disc ---- */
const WJ_STAR_R=1.06;
function wjStarFold(x,z){ const a=Math.atan2(z,x), sec=2*Math.PI/5, kk=Math.round(a/sec), da=a-kk*sec, r=Math.hypot(x,z); return [r*Math.cos(da),r*Math.sin(da),((kk%5)+5)%5]; }
function wjStarProf(u,k){ const t=wjCl(u/WJ_STAR_R,0,1), tt=Math.pow(t,.8), rw=wjMx(.22,.052,tt), rh=wjMx(.165,.042,tt); return {t,rw,rh,yc:rh+(.04+.03*Math.sin(k*2.39+1.1))*t*t*t}; }
function wjStarBump(u,v,y,k){ const sp=.09; let d=9; for(const [off,lat,hh] of [[0,0,.93],[.5,.52,.72],[.5,-.52,.72]]){ const i=Math.round(u/sp-off), ui=(i+off)*sp; if(ui<.16||ui>WJ_STAR_R*.93) continue;
    const A=wjStarProf(ui,k), rb=.03*(1-.55*A.t); d=Math.min(d,Math.hypot(u-ui,v-lat*A.rw,y-(A.yc+A.rh*hh))-rb); } return d; }
function wjStarArm(x,y,z){ const [u,v,k]=wjStarFold(x,z), A=wjStarProf(u,k), e=(Math.hypot(v/A.rw,(y-A.yc)/A.rh)-1)*Math.min(A.rw,A.rh);
  return [u>WJ_STAR_R?Math.hypot(u-WJ_STAR_R,Math.max(e,0))+Math.min(e,0):e,u,v,k,A]; }
function wjStarRaw(x,y,z){ const [d,u,v,k]=wjStarArm(x,y,z); return wjSmin(wjSmin(d,wjStarBump(u,v,y,k),.025),wjEll(x,y,z,[0,.15,0],[.31,.15,.31],0,0),.14); }
function wjStarMarks(x,y,z,nx,ny){ const [,u,v,k,A]=wjStarArm(x,y,z); return [1-wjSS(-.004,.03,wjStarBump(u,v,y,k)),A.t,ny*.5+.5,0]; }

/* ---- shark: fusiform superellipse sweep with a pointed snout, tall first dorsal, swept pectorals,
        heterocercal tail; milky countershaded belly, gill slits and mouth as markings ---- */
const WJ_SHL=2.7, wjShX=s=>(s-.5)*WJ_SHL;
function wjShSect(s){ s=wjCl(s,0,1); let f; if(s<.56){ const u=(.56-s)/.56; f=Math.pow(Math.max(0,1-Math.pow(u,1.85)),.85); } else { const u=(s-.56)/.44; f=Math.pow(Math.max(0,1-Math.pow(u,1.55)),.7); }
  const b=Math.max(.19*f,.036), a=Math.max(.2*f,.042); return {a,b,yc:a*.9+.012+.1*(1-wjSS(0,.32,s))}; }
function wjShAh(s,dy,a){ return dy<0?a*(.9-.2*wjSS(.8,1,s)):a; }
function wjShBody(x,y,z){ const s=(x+WJ_SHL/2)/WJ_SHL, S=wjShSect(s), dy=y-S.yc, ah=wjShAh(s,dy,S.a), P=2.05;
  const r=Math.pow(Math.pow(Math.abs(z)/S.b,P)+Math.pow(Math.abs(dy)/ah,P),1/P); let d=(r-1)*Math.min(ah,S.b)*.92;
  if(s<0||s>1){ const dx=(s<0?-s:s-1)*WJ_SHL; d=Math.hypot(dx,Math.max(d,0)); } return d; }
function wjShFins(x,y,z){ const az=Math.abs(z);
  const S1=wjShSect(.52), t1=S1.yc+S1.a*.84, d1=wjSlab(wjTri2(x,y,wjShX(.6),t1,wjShX(.43),t1,wjShX(.405),t1+.36),z,.03*(1-.6*wjCl((y-t1)/.36,0,1)),.008);
  const S2=wjShSect(.22), t2=S2.yc+S2.a*.78, d2=wjSlab(wjTri2(x,y,wjShX(.25),t2,wjShX(.18),t2,wjShX(.172),t2+.09),z,.016,.005);
  const S0=wjShSect(0), x0=wjShX(0), y0=S0.yc;
  const cu=wjSlab(wjTri2(x,y,x0+.12,y0+.03,x0-.46,y0+.5,x0-.17,y0-.01),z,.024*(1-.6*wjCl((x0-x)/.46,0,1)),.007);
  const cl=wjSlab(wjTri2(x,y,x0+.04,y0-.01,x0-.22,.035,x0-.13,y0+.03),z,.02,.006);
  const Sp=wjShSect(.67), px=wjShX(.67), py=Sp.yc-Sp.a*.5, pz=Sp.b*.7, dr=.12, cd=Math.cos(dr), sd=Math.sin(dr), lu=x-px, ly=y-py, lz=az-pz, fv=lz*cd-ly*sd, fw=lz*sd+ly*cd;
  const pec=wjSlab(wjTri2(lu,fv,.1,-.02,-.1,-.02,-.2,.5),fw,.026*(1-.6*wjCl(fv/.5,0,1)),.008);
  const Sv=wjShSect(.31), vy=Sv.yc-Sv.a*.75, pel=wjSlab(wjTri2(x-wjShX(.31),az-Sv.b*.45,.06,0,-.08,0,-.1,.14),y-vy,.014,.005);
  const Sa=wjShSect(.17), ya=Sa.yc-Sa.a*.8, an=wjSlab(wjTri2(x,y,wjShX(.19),ya,wjShX(.14),ya,wjShX(.13),ya-.05),z,.012,.004);
  return {d1,d2,cu,cl,pec,low:Math.min(pel,an)}; }
function wjShRaw(x,y,z){ const F=wjShFins(x,y,z); let d=wjShBody(x,y,z); d=wjSmin(d,F.d1,.05); d=wjSmin(d,F.d2,.03); d=wjSmin(d,F.cu,.05); d=wjSmin(d,F.cl,.04); d=wjSmin(d,F.pec,.05); return wjSmin(d,F.low,.03); }
function wjShMilk(x,y,z){ const s=(x+WJ_SHL/2)/WJ_SHL; if(s<.06||s>.93) return 1; const S=wjShSect(s); return Math.max(wjShBody(x,y,z)+.03,y-(S.yc-S.a*.22)); }
function wjShMarks(x,y,z,nx,ny){ const s=(x+WJ_SHL/2)/WJ_SHL, S=wjShSect(s), dy=y-S.yc, fin=wjShBody(x,y,z)>.012; return [s,dy/wjShAh(s,dy,S.a),ny*.5+.5,fin?9:wjCl(z/S.b,-1.5,1.5)]; }
const WJ_SH_EYES=(()=>{ const s=.845, S=wjShSect(s); return [[wjShX(s),S.yc+S.a*.2,S.b*.86],[wjShX(s),S.yc+S.a*.2,-S.b*.86]]; })();

/* ---- octopus: tilted mantle on an eye-bulb head; eight tapering arms lie on the table and curl up
        and back at the tips (firm, so the curls hold), suckers on the ventral side ---- */
const WJ_OCT=(()=>{ const arms=[], S=[], ang=[]; for(let k=0;k<8;k++){ const a=k*Math.PI/4+Math.PI/8, len=.78+.07*Math.sin(k*1.9+.4), ph=k*1.37, P=[];
    for(let i=0;i<=9;i++){ const t=i/9, rr=wjMx(.085,.042,Math.pow(t,.9)); P.push([.06+len*t,.045*Math.sin(t*3.6+ph)*t,rr,rr]); }
    const [ue,ve,,re]=P[9], rc=.13+.02*Math.sin(k*2.7); for(let i=1;i<=8;i++){ const f=i/8, al=-Math.PI/2+f*Math.PI*1.25, rho=rc*(1-.42*f); P.push([ue+rho*Math.cos(al),ve,re+rc+rho*Math.sin(al),wjMx(re,.017,f)]); }
    const cs=Math.cos(a), sn=Math.sin(a), W=P.map(([u,v,y,r])=>[u*cs-v*sn,y,u*sn+v*cs,r]); arms.push(W); ang.push(a);
    /* sucker coordinate: arc length in units of the local arm diameter, so suckers shrink toward the tip */
    const c=[0]; for(let i=1;i<W.length;i++){ const l=Math.hypot(W[i][0]-W[i-1][0],W[i][1]-W[i-1][1],W[i][2]-W[i-1][2]); c.push(c[i-1]+l/(1.1*(W[i][3]+W[i-1][3]))); } S.push(c); }
  /* segment bounds for culling: midpoint and radius (half length + tube radius) */
  const SB=arms.map(A=>A.slice(0,-1).map((a,i)=>{ const b=A[i+1]; return [(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/2+Math.max(a[3],b[3])]; }));
  return {arms,S,ang,SB}; })();
function wjOctHead(x,y,z){ const m=wjEllZ(x,y,z,[-.12,.56,0],[.36,.43,.34],.42), b=wjEll(x,y,z,[.02,.25,0],[.3,.2,.3],0,0); return wjSmin(wjSmin(m,b,.14),Math.hypot(x-.15,y-.36,Math.abs(z)-.21)-.075,.05); }
function wjOctArm(x,y,z){ const f=(Math.atan2(z,x)-Math.PI/8)/(Math.PI/4), r0=Math.round(f), k0=((r0%8)+8)%8, k1=(((r0+(f>r0?1:-1))%8)+8)%8; let best=9,bk=0,bi=0,bt=0;
  for(const k of [k0,k1]){ const A=WJ_OCT.arms[k], SB=WJ_OCT.SB[k]; for(let i=0;i<A.length-1;i++){ const b=SB[i], dx=x-b[0], dy=y-b[1], dz=z-b[2], lim=best+b[3]; if(dx*dx+dy*dy+dz*dz>lim*lim) continue;
      const [d,t]=wjSeg(x,y,z,A[i],A[i+1]); if(d<best){ best=d; bk=k; bi=i; bt=t; } } } return [best,bk,bi,bt]; }
function wjOctRaw(x,y,z){ return wjSmin(wjOctHead(x,y,z),wjOctArm(x,y,z)[0],.1); }
function wjOctMarks(x,y,z,nx,ny){ const h=wjOctHead(x,y,z), [d,k,i,t]=wjOctArm(x,y,z); if(h<d+.01) return [-1,0,ny*.5+.5,0];
  const A=WJ_OCT.arms[k], a=A[i], b=A[i+1], c=[0,1,2].map(j=>a[j]+(b[j]-a[j])*t), r=a[3]+(b[3]-a[3])*t, o=[x-c[0],y-c[1],z-c[2]], ol=Math.hypot(...o)||1;
  const g=WJ_OCT.ang[k], ux=Math.cos(g), uz=Math.sin(g), tl=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1, Tu=((b[0]-a[0])*ux+(b[2]-a[2])*uz)/tl, Ty=(b[1]-a[1])/tl;
  const ven=(o[0]*Ty*ux+o[2]*Ty*uz-o[1]*Tu)/ol, lat=(-o[0]*uz+o[2]*ux)/r, Sc=WJ_OCT.S[k]; return [Sc[i]+(Sc[i+1]-Sc[i])*t,lat,ven,(i+t)/(A.length-1)]; }
function wjOctArmT(x,y,z){ const [d,k,i,t]=wjOctArm(x,y,z); return wjOctHead(x,y,z)<d?-1:(i+t)/(WJ_OCT.arms[k].length-1); }

/* ---- clam: two domed valves meeting at a grooved seam, radial ribs from the hinge, a beak (umbo),
        and a pearl inside as the milky layer ---- */
const WJ_CLAM={ys:.2,hx:-.6};
function wjClamRaw(x,y,z){ const ys=WJ_CLAM.ys, dy=y-ys, back=wjSS(-.05,-.62,x), ax=.6, az=.6*(1-.3*back), ay=(dy>0?.27:.2)*(1-.25*back);
  const k0=Math.hypot(x/ax,dy/ay,z/az), k1=Math.hypot(x/(ax*ax),dy/(ay*ay),z/(az*az)); let d=k1>1e-9?k0*(k0-1)/k1:-.2;
  const hx=WJ_CLAM.hx, rho=Math.hypot(x-hx,z), ph=Math.atan2(z,x-hx);
  d-=.011*(.5+.5*Math.cos(ph*27))*wjSS(.14,.42,rho)*wjSS(.015,.06,Math.abs(dy));   /* radial ribs */
  d+=.016*Math.exp(-(dy/.017)*(dy/.017))*wjSS(.1,.3,rho);                           /* seam groove between the valves */
  return wjSmin(d,wjEll(x,y,z,[-.46,ys+.15,0],[.13,.1,.12],0,0),.1); }              /* umbo */
function wjClamMarks(x,y,z,nx,ny){ const hx=WJ_CLAM.hx; return [Math.atan2(z,x-hx),Math.hypot(x-hx,z)/1.1,ny*.5+.5,(y-WJ_CLAM.ys)/.05]; }

/* ---- seashell: a whelk-like logarithmic spiral (Raup's model). The tube grows by e^(kθ) as it winds
        4.3 turns down the axis; for a point, each candidate whorl θ = φ + 2πn is tested in its meridian
        plane. A flared lip at the aperture. Laid on its side. ---- */
const WJ_SHELL=(()=>{ const TM=4.3*2*Math.PI, k=.16, rhoE=.3, ex=th=>Math.exp(k*(th-TM));
  const rho=th=>rhoE*ex(th)*(1+.2*wjSS(TM-1.5,TM,th)), Rr=th=>1.02*rhoE*ex(th), Zf=th=>-1.85*rhoE*ex(th);
  const nrm=v=>{ const l=Math.hypot(...v); return v.map(c=>c/l); }, e3=nrm([.96,.26,.12]), e1=nrm([e3[2],0,-e3[0]]), e2=[e3[1]*e1[2]-e3[2]*e1[1],e3[2]*e1[0]-e3[0]*e1[2],e3[0]*e1[1]-e3[1]*e1[0]];
  const roll=.9, cr=Math.cos(roll), sr=Math.sin(roll), ce=[Rr(TM)*Math.cos(TM),Rr(TM)*Math.sin(TM),Zf(TM)];
  const q=(x,y,z,inset)=>{ const a=x*e1[0]+y*e1[1]+z*e1[2], b=x*e2[0]+y*e2[1]+z*e2[2], lx=a*cr-b*sr, ly=a*sr+b*cr, lz=x*e3[0]+y*e3[1]+z*e3[2], r=Math.hypot(lx,ly), ph=Math.atan2(ly,lx);
    let best=1e9,bth=0,bps=0; for(let n=0;n<7;n++){ const th=ph+2*Math.PI*n; if(th<0) continue; if(th>TM) break; const dr=r-Rr(th), dz=lz-Zf(th), d=Math.hypot(dr,dz)-rho(th)+inset; if(d<best){ best=d; bth=th; bps=Math.atan2(dz,dr); } }
    const dc=Math.hypot(lx-ce[0],ly-ce[1],lz-ce[2])-rho(TM)+inset; if(dc<best){ best=dc; bth=TM; bps=0; } return [best,bth,bps]; };
  return {q,TM}; })();

/* ---- registry ---- */
const WJ_NAMES=['Blue whale','Starfish','Shark','Octopus','Clam','Seashell','Sphere','Cube','Torus','Pyramid'];
const WJ_DEFS={
  'Starfish':{mu:2.5,id:1,pal:'Coral',raw:wjStarRaw,milk:(x,y,z)=>wjEll(x,y,z,[0,.15,0],[.17,.075,.17],0,0),marks:wjStarMarks,box:[-1.25,-.05,-1.25,1.25,.5,1.25],h:.095,el:.62},
  'Shark':{mu:1,id:2,pal:'Slate',raw:wjShRaw,milk:wjShMilk,marks:wjShMarks,fin:(x,y,z)=>wjShBody(x,y,z)>.015,eyes:WJ_SH_EYES,eyeR:.022,box:[-1.95,-.05,-.75,1.45,.95,.75],h:.09},
  'Octopus':{mu:4.5,id:3,pal:'Grape',raw:wjOctRaw,milk:(x,y,z)=>wjEllZ(x,y,z,[-.13,.58,0],[.2,.25,.19],.42),marks:wjOctMarks,fin:(x,y,z)=>wjOctArmT(x,y,z)>.56,
    eyes:[[.19,.37,.235],[.19,.37,-.235]],eyeR:.03,box:[-1.2,-.05,-1.2,1.2,1.1,1.2],h:.11,
    infl:(x,y,z)=>{ const w=wjCl((y-.22)/.3,0,1)*(wjOctHead(x,y,z)<wjOctArm(x,y,z)[0]+.02?1:0); return w>0?[(x+.1)*.2*w,(y-.5)*.2*w,z*.2*w]:null; }},
  'Clam':{mu:2.5,id:4,pal:'Rose',raw:wjClamRaw,milk:(x,y,z)=>Math.hypot(x-.06,y-WJ_CLAM.ys-.02,z)-.13,marks:wjClamMarks,box:[-.8,-.05,-.75,.75,.6,.75],h:.1,el:.5},
  'Seashell':{mu:5,id:5,pal:'Peach',raw:(x,y,z)=>WJ_SHELL.q(x,y,z,0)[0],milk:(x,y,z)=>WJ_SHELL.q(x,y,z,.075)[0],
    marks:(x,y,z,nx,ny)=>{ const [,th,ps]=WJ_SHELL.q(x,y,z,0); return [th/(2*Math.PI),ps/Math.PI,ny*.5+.5,0]; },box:[-1.2,-1.2,-1.2,1.2,1.2,1.2],h:.1},
  'Sphere':{mu:5,id:6,pal:'Arctic',raw:(x,y,z)=>Math.hypot(x,y-.56,z)-.56,milk:(x,y,z)=>Math.hypot(x,y-.56,z)-.27,box:[-.7,-.05,-.7,.7,1.2,.7],h:.13},
  'Cube':{mu:3.5,id:7,pal:'Lime',raw:(x,y,z)=>wjRBox(x,y-.46,z,.46,.46,.46,.14),milk:(x,y,z)=>wjRBox(x,y-.46,z,.22,.22,.22,.09),box:[-.6,-.05,-.6,.6,1,.6],h:.125},
  'Torus':{mu:2.5,id:8,pal:'Amber',raw:(x,y,z)=>wjTor(x,y-.24,z,.52,.24),milk:(x,y,z)=>wjTor(x,y-.24,z,.52,.1),box:[-.9,-.05,-.9,.9,.55,.9],h:.12,el:.5},
  'Pyramid':{mu:5,id:9,pal:'Twilight',raw:(x,y,z)=>wjPyrP(x,y,z,.68,1.08,.12),milk:(x,y,z)=>wjPyrP(x,y-.2,z,.28,.46,.06),box:[-.8,-.05,-.8,.8,1.15,.8],h:.125}
};
const WJ_MD={'Blue whale':WJ_WHALE};
/* sample once, set on the table, wrap every function with the offset */
function wjModel(name){ if(WJ_MD[name]) return WJ_MD[name]; const D=WJ_DEFS[name]; if(!D) return WJ_WHALE; const B=D.box, st=.04; let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  for(let x=B[0];x<=B[3];x+=st) for(let y=B[1];y<=B[4];y+=st) for(let z=B[2];z<=B[5];z+=st) if(D.raw(x,y,z)<0){ if(x<mn[0])mn[0]=x; if(y<mn[1])mn[1]=y; if(z<mn[2])mn[2]=z; if(x>mx[0])mx[0]=x; if(y>mx[1])mx[1]=y; if(z>mx[2])mx[2]=z; }
  mn=mn.map(v=>v-st); mx=mx.map(v=>v+st);
  /* bottom on the table: refine the lowest point on a fine line search */
  const o=[(mn[0]+mx[0])/2,mn[1],(mn[2]+mx[2])/2]; let lo=mn[1]; for(let y=mn[1]-st;y<=mn[1]+2*st;y+=.002){ let hit=false; for(let x=mn[0];x<=mx[0]&&!hit;x+=.015) for(let z=mn[2];z<=mx[2]&&!hit;z+=.015) if(D.raw(x,y,z)<0) hit=true; if(hit){ lo=y; break; } } o[1]=lo;
  const W=f=>f&&((x,y,z,...r)=>f(x+o[0],y+o[1],z+o[2],...r)), sdf=W(D.raw), milk=W(D.milk), fin=W(D.fin), h=D.h;
  const ext=[mx[0]-o[0],mx[1]-o[1],mx[2]-o[2]], neg=[mn[0]-o[0],0,mn[2]-o[2]];
  const md={id:D.id,name,pal:D.pal,mu:D.mu||1,sdf,milk,marks:W(D.marks),h,el:D.el||.36,eyes:(D.eyes||[]).map(p=>[p[0]-o[0],p[1]-o[1],p[2]-o[2]]),eyeR:D.eyeR||.022,
    region:(x,y,z)=>{ if(fin&&fin(x,y,z)) return 0; if(milk&&milk(x,y,z)<0) return 2; return sdf(x,y,z)>-.065?1:3; },
    infl:D.infl?((x,y,z)=>D.infl(x+o[0],y+o[1],z+o[2])):((x,y,z,c)=>[(x-c[0])*.1,y*.1,(z-c[2])*.1]),
    bmin:[neg[0]-h*.5,-.02,neg[2]-h*.5], bmax:[ext[0]+h*.5,ext[1]+h*.5,ext[2]+h*.5], nmin:[neg[0]-.05,-.03,neg[2]-.05], nmax:[ext[0]+.05,ext[1]+.05,ext[2]+.05], off:o, size:[ext[0]-neg[0],ext[1],ext[2]-neg[2]]};
  return WJ_MD[name]=md; }
/* per-vertex marking parameters from the rest normal (SDF gradient) */
function wjMarks(md,P){ const n=P.length/3, M=new Float32Array(n*4); if(!md.marks) return M; const f=md.sdf, e=.003;
  for(let i=0;i<n;i++){ const x=P[i*3],y=P[i*3+1],z=P[i*3+2], gx=f(x+e,y,z)-f(x-e,y,z), gy=f(x,y+e,z)-f(x,y-e,z), gz=f(x,y,z+e)-f(x,y,z-e), gl=Math.hypot(gx,gy,gz)||1;
    M.set(md.marks(x,y,z,gx/gl,gy/gl,gz/gl),i*4); } return M; }

/* =====================================================================
   PART 2 — rendering + interaction (FX Lab effect).
   Passes per frame: key-light shadow map (whale + drops) and a top-down height map for contact AO →
   scene target (studio sweep floor with jelly-tinted soft shadow, AO and the krill glow pool; milky belly,
   baleen, eyes, bubbles, krill and spout drops; distance in alpha) → back-face distance target →
   jelly front faces: refraction of the scene target, Beer–Lambert absorption by thickness, scattering,
   back-lit thin fins, Fresnel studio reflections, GGX highlights, rest-space markings, krill glow.
   ===================================================================== */
const WJ_SECT_GLSL=`const float WL=${WJ_L.toFixed(3)}, WG=${WJ_G.toFixed(3)};
  float wss(float a,float b,float x){ return smoothstep(a,b,x); }
  vec4 wSect(float s){ s=clamp(s,0.,1.); float f; if(s<.62){ float u=(.62-s)/.62; f=pow(max(0.,1.-pow(u,2.1)),.62); } else { float u=(s-.62)/.385; f=pow(max(0.,1.-pow(u,2.8)),.38); }
    float b=max(.235*f,.026)*WG, a=max(.205*f*(1.-.26*wss(.72,1.,s)),.03)*WG; float yc=a*.86+.07*(1.-wss(0.,.28,s)); return vec4(a,b,yc,0.); }`;
const WJ_PROP_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI; layout(location=3) in vec4 aJ;
  uniform mat4 uVP; uniform int uInst; uniform float uKind; out vec3 vW,vN; flat out vec2 vK;
  void main(){ vec3 w,n; vec2 k; if(uInst==1){ vec3 pp=aP; if(abs(aJ.x-4.)<.5){ vec3 d=normalize(vec3(sin(aJ.y*1.7),.35*sin(aJ.y*2.3),cos(aJ.y*1.7))); pp=aP*.62+d*dot(aP,d)*1.25; } w=aI.xyz+pp*aI.w; n=aP; k=aJ.xy; } else { w=aP; n=aN; k=vec2(uKind,0.); } vW=w; vN=n; vK=k; gl_Position=uVP*vec4(w,1.); }`;
const WJ_PROP_FS=`in vec3 vW,vN; flat in vec2 vK; out vec4 o; uniform vec3 uEye,uKey,uMilk,uJelly,uKrill,uPage; uniform float uKeyI,uLO,uT,uFlick,uGlowM;
  void main(){ vec3 n=normalize(vN), v=normalize(uEye-vW); if(dot(n,v)<0.) n=-n; float nl=max(dot(n,uKey),0.), nv=max(dot(n,v),0.), fr=pow(1.-nv,4.); vec3 H=normalize(uKey+v); float sp=pow(max(dot(n,H),0.),80.);
    int k=int(vK.x+.5); vec3 amb=mix(vec3(.55,.55,.6),vec3(1.),n.y*.5+.5)*(1.-uLO*.92); vec3 c;
    if(k==0) c=uMilk*(amb*.55+uKeyI*(nl*.5+.25))+uMilk*.08+uMilk*uGlowM*uLO*1.8;
    else if(k==1) c=vec3(.15,.125,.11)*(amb+uKeyI*nl)+vec3(.6)*sp*uKeyI*.6+vec3(.1)*fr;
    else if(k==2) c=vec3(.006)+vec3(1.)*sp*uKeyI*1.4+vec3(.15)*fr;
    else if(k==3) c=(mix(uPage*.75,vec3(1.),fr*.9)*(.6+.4*uKeyI)+vec3(1.)*sp*1.5)*(1.-uLO*.88);
    else if(k==4){ float fl=1.+uFlick*(.5*sin(uT*41.+vK.y*13.)+.5*sin(uT*67.+vK.y*7.)); c=uKrill*(amb*.5+uKeyI*nl*.8)+uKrill*(.75*uKeyI+uLO*3.*fl)+vec3(1.)*sp*.4*uKeyI; }
    else { vec3 tint=uJelly; c=tint*(.25+.55*(1.-fr))*(amb*.6+uKeyI*nl*.6)+mix(uPage,vec3(1.),.5)*fr*.5*(1.-uLO*.9)+vec3(1.)*sp*uKeyI*1.3; }
    o=vec4(c,length(vW-uEye)); }`;
const WJ_DEPTH_FS=`out vec4 o; void main(){ o=vec4(1.); }`;
const WJ_SKIN_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aR; layout(location=3) in vec4 aM; uniform mat4 uVP; out vec3 vW,vN,vR; out vec4 vM; void main(){ vW=aP; vN=aN; vR=aR; vM=aM; gl_Position=uVP*vec4(aP,1.); }`;
const WJ_DROP_VS=`layout(location=0) in vec3 aP; layout(location=2) in vec4 aI; uniform mat4 uVP; out vec3 vW,vN,vR; out vec4 vM; void main(){ vW=aI.xyz+aP*aI.w; vN=aP; vR=vec3(1e4,aI.w,0.); vM=vec4(0.); gl_Position=uVP*vec4(vW,1.); }`;
const WJ_FXAA=`uniform sampler2D uSrc; uniform vec2 uTx; float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
  void main(){ vec3 m=texture(uSrc,vUv).rgb; float lM=lu(m), a=lu(texture(uSrc,vUv+vec2(-1,1)*uTx).rgb), b=lu(texture(uSrc,vUv+vec2(1,1)*uTx).rgb), c=lu(texture(uSrc,vUv+vec2(-1,-1)*uTx).rgb), d=lu(texture(uSrc,vUv+vec2(1,-1)*uTx).rgb);
    float mn=min(lM,min(min(a,b),min(c,d))), mx=max(lM,max(max(a,b),max(c,d))); vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float red=max((a+b+c+d)*.03125,1./128.), rcp=1./(min(abs(dir.x),abs(dir.y))+red); dir=clamp(dir*rcp,-8.,8.)*uTx;
    vec3 A=.5*(texture(uSrc,vUv+dir*(-1./6.)).rgb+texture(uSrc,vUv+dir*(1./6.)).rgb), Bc=A*.5+.25*(texture(uSrc,vUv-dir*.5).rgb+texture(uSrc,vUv+dir*.5).rgb); float lB=lu(Bc); o=vec4((lB<mn||lB>mx)?A:Bc,1.); }`;
const WJ_THK_FS=`in vec3 vW,vN,vR; out vec4 o; void main(){ o=vec4(-gl_FragCoord.z,gl_FragCoord.z,0.,1.); }`;
const WJ_THK_IVS=`layout(location=0) in vec3 aP; layout(location=2) in vec4 aI; uniform mat4 uVP; out vec3 vW,vN,vR; void main(){ vW=aI.xyz+aP*aI.w; vN=aP; vR=vW; gl_Position=uVP*vec4(vW,1.); }`;
const WJ_BACK_FS=`in vec3 vW,vN,vR; out vec4 o; uniform vec3 uEye; void main(){ o=vec4(length(vW-uEye),0.,0.,1.); }`;
const WJ_JELLY_FS=WJ_SECT_GLSL+`in vec3 vW,vN,vR; in vec4 vM; out vec4 o; uniform int uModel; uniform sampler2D uScene,uBack; uniform vec2 uRes; uniform vec3 uEye,uCR,uCU,uJelly,uKey,uPage,uKrillP,uKrillC;
  uniform float uRefr,uAbs,uScat,uKeyI,uLO,uKrillI,uT,uFlick,uSpec,uInfl,uDens,uDrop;
  /* studio: page-coloured sweep + crisp rectangular softboxes (overhead, left key, right strip) */
  float box(vec3 r,vec3 d,vec3 u,vec2 h){ vec3 w=normalize(cross(u,d)); float k=dot(r,d); if(k<=0.) return 0.; vec3 q=r/k; vec2 p=vec2(dot(q,w),dot(q,u)); vec2 e=abs(p)-h; return 1.-smoothstep(-.02,.02,max(e.x,e.y)); }
  vec3 env(vec3 r){ vec3 c=uPage*(.55+.35*smoothstep(-.3,.6,r.y));
    c+=vec3(1.)*3.2*box(r,vec3(0,1,0),vec3(0,0,1),vec2(.55,.32)); c+=vec3(1.,.98,.95)*2.6*box(r,normalize(vec3(-.6,.45,.66)),vec3(0,1,0),vec2(.32,.22));
    c+=vec3(1.)*1.6*box(r,normalize(vec3(.85,.25,-.45)),vec3(0,1,0),vec2(.06,.5)); return c*(1.-uLO*.93); }
  vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  /* pale freckles: one jittered disc per cell (random size, some cells empty), soft edge so they read like pigment in the jelly */
  float spots(vec3 p,float fill){ vec3 c=floor(p), f=fract(p); float m=0.; for(int k=0;k<27;k++){ vec3 o=vec3(k%3,(k/3)%3,k/9)-1.; vec3 h=h33(c+o); if(h.z>fill) continue;
      vec3 d=o+.2+.6*h-f; float r=.16+.26*fract(h.x*7.13+h.y*3.7); m=max(m,1.-smoothstep(r*.72,r,length(d))); } return m; }
  void main(){ vec2 suv=gl_FragCoord.xy/uRes; float fd=length(vW-uEye); vec4 s0=texture(uScene,suv); if(s0.a<fd-.03) discard;
    vec3 n=normalize(vN), v=normalize(uEye-vW); if(dot(n,v)<0.) n=-n; float nv=max(dot(n,v),0.), F=.035+.965*pow(1.-nv,5.);
    float bd=texture(uBack,suv).r; float inner=s0.a<9e3?s0.a:1e4; float T=uDrop>.5?6.*vR.y*max(nv,.2):(bd>fd?clamp(min(bd,inner)-fd,.01,1.6):.06);
    /* markings: the whale reads its rest-space sections, the other models read per-vertex parameters vM */
    float fin=0., mott=0., throat=0., pleat=0., mouth=0., slit=1., pale=0., dark=0.;
    if(uModel==0&&uDrop<.5){ float s=(vR.x+WL*.5)/WL; vec4 S=wSect(s); float a=S.x, b=S.y, yc=S.z;
      float back=smoothstep(yc+a*.05,yc+a*.55,vR.y); mott=max(spots(vR*vec3(9.,12.,12.),.36)*.85,spots(vR*24.+7.,.26)*.8)*mix(.25,1.,back)*smoothstep(.3,.7,noise(vR*2.5)+.35)*(1.-wss(.88,1.,s));
      float pe=2.15+.9*wss(.7,.95,s), dyc=vR.y-yc, rr=pow(pow(abs(vR.z)/S.y,pe)+pow(abs(dyc)/(dyc<0.?a*.88:a),pe),1./pe); fin=max(wss(1.03,1.25,rr),wss(-.01,.02,-s));
      throat=wss(.55,.62,s)*(1.-wss(.95,.99,s))*(1.-wss(yc-a*.45,yc-a*.15,vR.y)); float pl=abs(sin(vR.z*58.+sin(vR.x*6.)*.6)); pleat=throat*(1.-smoothstep(.0,.1,pl));
      float ym=yc-a*.2+a*.36*(1.-wss(.84,.99,s))*wss(.8,.86,s); mouth=wss(.79,.83,s)*smoothstep(b*.35,b*.6,abs(vR.z))*(1.-smoothstep(.006,.016,abs(vR.y-ym)));
      float xb=(.79-.5)*WL; slit=1.-(1.-smoothstep(.8,1.,length(vec2((vR.x-xb)/.04,(abs(vR.z)-.04)/.009))))*step(yc+a*.6,vR.y); }
    else if(uDrop<.5){ float top=vM.z;
      mott=max(spots(vR*vec3(10.),.36)*.85,spots(vR*24.+7.,.26)*.8)*mix(.25,1.,top)*smoothstep(.3,.7,noise(vR*2.5)+.35);
      if(uModel==1){ /* starfish: pale tubercles, paler underside, translucent tips */ pale=smoothstep(.3,.8,vM.x)*.85+.22*(1.-smoothstep(.15,.45,top)); mott*=.4; fin=smoothstep(.72,1.,vM.y)*.45; }
      else if(uModel==2){ /* shark: x=s along the body, y=height in the section, w=side (or 9 on fins) */ fin=step(5.,vM.w); float lat=vM.w*(1.-fin), g=0.;
        for(int i=0;i<5;i++){ float si=.703+float(i)*.019; g=max(g,(1.-smoothstep(.0022,.0042,abs(vM.x-si)))*(1.-smoothstep(.32,.46,abs(vM.y+.04)))*smoothstep(.45,.7,abs(lat))); }
        mouth=(1.-smoothstep(.0025,.0045,abs(vM.x-(.903-.04*lat*lat))))*(1.-smoothstep(-.45,-.3,vM.y))*(1.-smoothstep(.7,.9,abs(lat)))*(1.-fin);
        dark=g*.85; pale=.2*(1.-smoothstep(.12,.42,top))*(1.-fin); mott*=.5; }
      else if(uModel==3){ /* octopus: x=sucker coordinate along the arm (−1 on the head), y=across the arm, z=ventral, w=arm t */
        if(vM.x<-.5) mott=min(1.,mott*1.5); else { float cy=fract(vM.x)-.5, rr=min(length(vec2(cy*2.,vM.y-.42)),length(vec2(cy*2.,vM.y+.42)));
          float ring=smoothstep(.2,.27,rr)*(1.-smoothstep(.31,.38,rr)), cup=1.-smoothstep(.17,.24,rr); pale=(ring*.95+cup*.35)*smoothstep(.1,.4,vM.z); fin=smoothstep(.6,1.,vM.w)*.45; mott*=.5; } }
      else if(uModel==4){ /* clam: x=rib angle, y=distance from the hinge, w=height from the seam */
        pale=.3*smoothstep(.55,1.,cos(vM.x*27.))*smoothstep(.12,.4,vM.y)+.2*smoothstep(.86,1.,sin(vM.y*70.))*smoothstep(.2,.4,vM.y);
        dark=max((1.-smoothstep(.12,.34,abs(vM.w)))*.9,(1.-smoothstep(.04,.11,vM.y))*step(.55,top)*.55); mott*=.45; }
      else if(uModel==5){ /* seashell: x=turns along the spiral, y=angle around the tube */
        pale=.42*smoothstep(.45,.95,cos(vM.y*28.27))+.3*step(.6,fract(vM.x*3.+.12*sin(vM.y*12.57))); dark=.16*smoothstep(.93,1.,sin(vM.x*88.)); mott*=.35; } }
    /* refraction of the scene behind */
    vec2 off=-vec2(dot(n,uCR),dot(n,uCU))*uRefr*.09*min(T,.6)/max(fd*.35,.4); vec3 bgc=vec3(texture(uScene,suv+off*1.04).r,texture(uScene,suv+off).g,texture(uScene,suv+off*.96).b);
    vec3 sig=-log(max(uJelly,vec3(.02)))*uAbs*(1.-mott*.4)*(1.-throat*(.45+.3*uInfl))*(1.-.45*fin)*(1.-.3*pale); vec3 tr=bgc*exp(-sig*T);
    vec3 L=uKey; float sc=1.-exp(-T*2.2); vec3 amb=mix(vec3(.6),vec3(1.),n.y*.5+.5)*(1.-uLO*.92);
    float op=max(max((1.-exp(-T*3.2))*uDens*(1.-throat*(.5+.3*uInfl)),fin*.5*uDens),pale*.42*uDens); vec3 jc=mix(uJelly,vec3(1.),min(1.,.22*fin+.42*pale)); vec3 body=jc*(amb*.5+uKeyI*(max(dot(n,L),0.)*.55+.2))*(1.+mott*.38);
    vec3 col=mix(tr,body,op)+uJelly*sc*uScat*(amb*.2+uKeyI*max(dot(n,L),0.)*.22)+mix(uJelly,vec3(1.),.45)*mott*.05*(1.-uLO);
    col+=uJelly*uKeyI*pow(max(dot(-v,L),0.),3.)*exp(-T*5.)*1.4;                            /* back-lit thin fins */
    col*=1.-.85*mouth; col+=mix(uJelly,vec3(1.),.7)*pleat*.1*(1.-uLO); col=mix(col,vec3(.02,.03,.06),max(1.-slit,dark)*.85); col+=mix(uJelly,vec3(1.),.6)*throat*(1.-smoothstep(.0,.5,abs(sin(vR.z*58.+sin(vR.x*6.)*.6+.9))))*.05*(1.-uLO);
    vec3 R=reflect(-v,n), H=normalize(L+v); float nh=max(dot(n,H),0.), al=.022, d=nh*nh*(al*al-1.)+1.; float ggx=al*al/(3.14159*d*d);
    col=col*(1.-F)+env(R)*F+vec3(1.)*ggx*uKeyI*uSpec*.02*max(dot(n,L),0.);
    /* swallowed krill glow, filtered by the jelly it crosses */
    if(uKrillI>0.){ float dk=length(vW-uKrillP); float fl=1.+uFlick*.6*sin(uT*53.); col+=mix(uKrillC,uJelly,.55)*uKrillI*fl*exp(-dk*5.)*(.5+.5*sc)*1.6+uJelly*uKrillI*fl*.18*exp(-dk*2.); }
    o=vec4(col,fd); }`;
const WJ_FLOOR_FS=`uniform vec3 uRo,uF,uR,uU,uPage,uJelly,uKey,uKrillP,uKrillC; uniform vec2 uShift; uniform float uAspect,uZoom,uKeyI,uLO,uKrillI,uShSoft,uDepthR,uShAbs,uCaus,uTexel;
  uniform mat4 uLVP,uTVP; uniform sampler2D uThk,uTop;
  const vec2 PD[16]=vec2[16](vec2(-.94,-.40),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,.15),vec2(.97,.76),vec2(.44,-.98),vec2(.54,.77),vec2(-.26,-.27),vec2(-.27,.97),vec2(.79,.19),vec2(-.81,-.88),vec2(-.39,.53),vec2(.20,-.67),vec2(.04,.62));
  float thkAt(vec2 uv,float zr){ vec4 t=texture(uThk,uv); return (t.g>-1.&&-t.r<zr-.0015)?max(t.g+t.r,0.)*uDepthR:-1.; }
  /* light reaching the table through the jelly: PCSS-lite penumbra from the blocker depth, Beer–Lambert colour by the real light-path
     thickness, a brighter focused core where the convex body acts as a lens and a darker rim where grazing light is refracted away */
  vec3 jellyShadow(vec3 p){ vec4 l=uLVP*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998)))) return vec3(1.);
    float bs=0., bn=0., sr=.018*max(uShSoft,.2); for(int i=0;i<12;i++){ vec4 t=texture(uThk,q.xy+PD[i]*sr); if(t.g>-1.&&-t.r<q.z-.0015){ bs+=-t.r; bn+=1.; } }
    if(bn<.5) return vec3(1.);
    float pen=clamp((q.z-bs/bn)*uDepthR*.02*uShSoft,uTexel*2.5,.035); vec3 sig=-log(max(uJelly,vec3(.015)))*uShAbs; vec3 acc=vec3(0.); float cov=0., thA=0.;
    for(int i=0;i<16;i++){ float th=thkAt(q.xy+PD[i]*pen,q.z); if(th<0.) acc+=vec3(1.); else { acc+=exp(-sig*th); cov+=1.; thA+=th; } }
    cov/=16.; thA/=16.; vec3 tr=acc/16.;
    /* lens: where the light path through the jelly is thicker than its blurred surroundings the convex body focuses light (caustic core);
       across the partly covered penumbra grazing rays refract away (darker rim). Both come from the already-blurred taps, so they stay smooth. */
    float c0=max(thkAt(q.xy,q.z),0.), focus=1.+uCaus*1.6*clamp((c0-thA)*3.,0.,1.)*smoothstep(.15,.5,c0), rim=1.-.4*(4.*cov*(1.-cov));
    tr*=rim*focus; tr*=mix(vec3(1.),uJelly*1.5+.15,.18*uCaus*clamp((c0-thA)*3.,0.,1.));
    return tr; }
  float contactAO(vec3 p){ float ao=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; vec3 pp=p+vec3(cos(a),0.,sin(a))*.07*(1.+float(i&1)); vec4 l=uTVP*vec4(pp,1.); vec2 q=l.xy/l.w*.5+.5; if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1)))) continue;
      float d=texture(uTop,q).r; if(d>=.999) continue; float h=3.-(.1+d*5.9); ao+=exp(-max(h,0.)*9.); } return 1.-ao/8.*.55; }
  void main(){ vec2 q=(vUv*2.-1.-uShift)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+q.x*uR+q.y*uU), ro=uRo; vec3 page=uPage*(1.-uLO*.985);
    vec3 c=page*(1.-.06*max(rd.y,0.)); float dist=60.;
    if(rd.y<0.){ float t=-ro.y/rd.y; vec3 p=ro+rd*t; dist=t; vec3 sh=jellyShadow(p); float ao=contactAO(p);
      vec3 lit=page*mix(vec3(.3),vec3(1.),sh)*ao*mix(vec3(1.),sh,.45); lit=mix(page*ao,lit,min(1.,uKeyI*1.4));
      if(uKrillI>0.){ vec3 d=uKrillP-p; float r2=dot(d,d); lit+=mix(uKrillC,uJelly,.7)*uKrillI*max(d.y,.02)*inversesqrt(r2)/(r2*6.+.06)*.35; }
      c=mix(lit,c,smoothstep(14.,40.,t)); }
    o=vec4(c,1e4); }`;
function wjDepthMap(S=1024){ const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,S,S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  [['TEXTURE_MIN_FILTER',gl.NEAREST],['TEXTURE_MAG_FILTER',gl.NEAREST],['TEXTURE_WRAP_S',gl.CLAMP_TO_EDGE],['TEXTURE_WRAP_T',gl.CLAMP_TO_EDGE]].forEach(([k,v])=>gl.texParameteri(gl.TEXTURE_2D,gl[k],v));
  const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {tex,fb,w:S,h:S,dispose(){ gl.deleteTexture(tex); gl.deleteFramebuffer(fb); }}; }
function wjWhaleGeometry(){ const M=wjBuildTets(.12), emb=wjEmbedder(M), xs=s=>(s-.5)*WJ_L, r=RZ.rng(58);
  const skin=wjSmooth(wjNets(wjSDF,[-1.5,-.02,-.86],[1.45,1.0,.86],.02),wjSDF,8); RZ.fixWinding(skin.P,skin.I); skin.E=wjEmbedAll(emb,skin.P);
  const milkF=(x,y,z)=>{ const s=(x+WJ_L/2)/WJ_L, S=wjSect(s), top=(1-wjSS(.54,.62,s))*(S.yc-S.a*.36)+wjSS(.54,.62,s)*.06; return Math.max(wjBody(x,y,z)+.035,y-top); };
  const milk=wjSmooth(wjNets(milkF,[-1.3,-.02,-.6],[1.3,.6,.6],.03),milkF,6); milk.E=wjEmbedAll(emb,milk.P);
  const B={P:[],N:[],A:[],I:[]}; for(const side of [-1,1]) for(let s=.74;s<=.965;s+=.0105){ const S=wjSect(s), z=side*S.b*.62, top=S.yc+S.a*.3, ht=S.a*.22; if(S.b<.06) continue; RZ.addBox(B,[xs(s),top-ht/2,z],[.003,ht/2,Math.min(.022,S.b*.13)],1); }
  const baleen={P:new Float32Array(B.P),N:new Float32Array(B.N),I:new Uint32Array(B.I)}; baleen.E=wjEmbedAll(emb,baleen.P);
  const inside=(p,m)=>{ for(let k=0;k<40&&wjSDF(...p)>-m;k++){ p[1]+=(wjSect((p[0]+WJ_L/2)/WJ_L).yc-p[1])*.15; p[2]*=.85; } return p; };
  const S86=wjSect(.865), eyes=[-1,1].map(sd=>inside([xs(.865),S86.yc-S86.a*.02,sd*S86.b*.92],.014));
  const S79=wjSect(.79), holes=[-1,1].map(sd=>inside([xs(.79),S79.yc+S79.a*.95,sd*.04],.02));
  const bubbles=[]; for(let tries=0;bubbles.length<28&&tries<5000;tries++){ const p=[r.range(-1.1,1.1),r.range(.05,.8),r.range(-.5,.5)], rad=r.range(.014,.038); if(wjSDF(...p)>-rad-.03) continue; const rg=wjRegion(...p); if(rg===3||rg===2&&p[1]<.09) continue;
    if(Math.hypot(p[0]-WJ_STOM[0],p[1]-WJ_STOM[1],p[2]-WJ_STOM[2])<WJ_STOM[3]+rad+.05) continue; if(wjPouchW(...p)>.05) continue; bubbles.push([...p,rad]); }
  /* krill paths: lips → swirl in the pouch → stomach behind the flippers (rest space, 16 points each) */
  const NK=96, KP=16, kpts=new Float32Array(NK*KP*3), Sm=wjSect(.95), Pc=[xs(.76),wjSect(.76).yc*.45,0];
  for(let k=0;k<NK;k++){ const h=r(), lip=[xs(.95),Sm.yc-Sm.a*.25,(r()-.5)*.08], rr=.12+.1*h, th0=r()*6.283, st=[WJ_STOM[0]+(r()-.5)*.18,WJ_STOM[1]+.05+(r()-.5)*.08,(r()-.5)*.18];  /* above the milky belly, so the settled krill stay visible */
    const sw=th=>[Pc[0]+Math.cos(th)*rr*.7,Pc[1]+Math.sin(th*2+h*5)*.035,Pc[2]+Math.sin(th)*rr];
    for(let i=0;i<KP;i++){ const u=i/(KP-1); let p; if(u<.2){ const e=u/.2, a=sw(th0); p=lip.map((v,j)=>v+(a[j]-v)*e); } else if(u<.7) p=sw(th0+(u-.2)/.5*9.4); else { const e=(u-.7)/.3, a=sw(th0+9.4); p=a.map((v,j)=>v+(st[j]-v)*e); }
      p=inside(p,.02); kpts.set(p,(k*KP+i)*3); } }
  const kE=wjEmbedAll(emb,kpts), pE=wjEmbedAll(emb,new Float32Array([...eyes.flat(),...holes.flat(),...bubbles.map(b=>b.slice(0,3)).flat()]));
  skin.Mk=new Float32Array(skin.P.length/3*4); return {name:'Blue whale',md:WJ_WHALE,M,skin,milk,baleen,eyes,holes,bubbles,NK,KP,kpts,kE,pE,nE:2,nH:2}; }
/* every other model: tets, skin + marks, milky layer, eye beads, bubbles (cached per model) */
const WJ_CACHE={};
function wjGeometry(name){ name=WJ_NAMES.includes(name)?name:'Blue whale'; if(WJ_CACHE[name]) return WJ_CACHE[name]; const md=wjModel(name);
  if(md.id===0) return WJ_CACHE[name]=wjWhaleGeometry();
  const M=wjBuildTets(md.h,.22,md.sdf,md.bmin,md.bmax), emb=wjEmbedder(M), r=RZ.rng(58+md.id);
  const skin=wjSmooth(wjNets(md.sdf,md.nmin,md.nmax,.02),md.sdf,8); RZ.fixWinding(skin.P,skin.I); skin.E=wjEmbedAll(emb,skin.P); skin.Mk=wjMarks(md,skin.P);
  let milk=null; if(md.milk){ milk=wjSmooth(wjNets(md.milk,md.nmin,md.nmax,.03),md.milk,6); if(milk.P.length) milk.E=wjEmbedAll(emb,milk.P); else milk=null; }
  const eyes=md.eyes.map(p=>p.slice()), bubbles=[], lo=md.nmin, hi=md.nmax;
  for(let tries=0;bubbles.length<28&&tries<6000;tries++){ const p=[r.range(lo[0],hi[0]),r.range(0,hi[1]),r.range(lo[2],hi[2])], rad=r.range(.014,.034); if(md.sdf(...p)>-rad-.035) continue; if(md.milk&&md.milk(...p)<rad+.02) continue; bubbles.push([...p,rad]); }
  const pE=wjEmbedAll(emb,new Float32Array([...eyes.flat(),...bubbles.map(b=>b.slice(0,3)).flat()]));
  return WJ_CACHE[name]={name,md,M,skin,milk,baleen:null,eyes,holes:[],bubbles,NK:0,KP:16,kpts:new Float32Array(0),kE:new Float32Array(0),pE,nE:eyes.length,nH:0}; }
const WJ_PAL={Ocean:'#1f62ff',Arctic:'#1aa8f5',Twilight:'#3a2cf0',Coral:'#ff4a2e',Rose:'#ff2f7d',Peach:'#ff8f3a',Amber:'#ffb000',Lime:'#59c91c',Grape:'#7a2ff0',Slate:'#2f63c8'};
/* inverse of the lab's ACES curve, so the backdrop lands exactly on the page colour after tone mapping */
const wjInvAces=(c,ex)=>c.map(y=>{ y=Math.min(.995,Math.max(0,Math.pow(y,1)));
  const A=2.51-2.43*y, B=.03-.59*y, Cc=-.14*y; return (-B+Math.sqrt(B*B-4*A*Cc))/(2*A)/Math.max(ex,1e-3); });
const wjNeutral=c=>{ const sc=.76, ds=.15, x=Math.min(...c), off=x<.08?x-6.25*x*x:.04; c=c.map(v=>v-off); const pk=Math.max(...c); if(pk<sc) return c; const d=1-sc, np=1-d*d/(pk+d-sc); c=c.map(v=>v*np/pk); const g=1-1/(ds*(pk-np)+1); return c.map(v=>v*(1-g)+np*g); };
const wjInvTone=(c,ex,tm)=>{ if(tm==='None') return c.map(v=>v/Math.max(ex,1e-3)); if(tm!=='PBR Neutral') return wjInvAces(c,ex);
  let x=c.slice(); for(let i=0;i<40;i++){ const f=wjNeutral(x); x=x.map((v,k)=>Math.max(0,v+(c[k]-f[k]))); } return x.map(v=>v/Math.max(ex,1e-3)); };
const wjIsWhale=()=>{ const P=(typeof state!=='undefined'&&state.jelly_whale)?state.jelly_whale.fx:null; return !P||!P.shape||P.shape==='Blue whale'; };
const JellyWhale={ id:'jelly_whale', name:'Jelly Studies (No. 058)', tag:'XPBD tetrahedral soft bodies · refractive two-layer jelly · 10 models',
  blurb:'Material Studies No. 058: jelly models cast in two layers (a refractive candy shell around a milky core, with trapped bubbles) resting on a pale studio sweep. Pick a Model: the blue whale (Gulp swallows krill that swirl in its clear throat pouch; Blow sends up a twin spout of drops), or a starfish, shark, octopus, clam, seashell, sphere, cube, torus or pyramid, where Pulse makes it breathe and hop and Bead rain drops jelly beads on it. Grab anywhere to pull, lift, twist (wheel or a second finger) and fling; drag empty space to orbit. Lights out makes the krill or the milky core glow. Keys: G gulp/pulse · B blow/rain · R reset · L lights · space pause.',
  schema:{
    Jelly:{ shape:{v:'Blue whale',options:WJ_NAMES,label:'Model',keep:true}, palette:{v:'Ocean',options:['Ocean','Arctic','Twilight','Coral','Rose','Peach','Amber','Lime','Grape','Slate','Custom'],label:'Colour'}, custom:'#3a8ef0', model:{v:'Neo-Hookean',options:['Neo-Hookean','Edges + volume'],label:'Material model'}, firm:[1,.3,3,.01,'Firmness'], damping:[.015,0,.5,.005,'Internal damping'], spine:[0,0,.1,.002,'Ragdoll spine'], milk:'#f3efe6', krill:'#ff7a7a',
      _note:'Model switches the cast (each gets its signature colour; change it after). Neo-Hookean (Macklin & Müller 2021): per tet a deviatoric constraint sqrt(tr FᵀF) with compliance 1/(μV) and a nearly incompressible hydrostatic det F constraint (λ = 60 μ, which avoids volumetric locking), μ per region (fins firmest, then skin, milky belly, clear jelly). It responds the same in every direction, so the whale bends and rings like gelatin. Edges + volume is the earlier lattice-spring model. Lower Firmness for wobblier jelly; Internal damping calms the jiggle; Ragdoll spine adds backbone.' },
    Simulation:{ substeps:{v:10,min:2,max:20,step:1,label:'Substeps'}, quarter:{v:false,label:'¼ speed'}, pauseSim:{v:false,label:'Pause'}, gravity:[1,0,2,.01,'Gravity'], friction:[.6,0,1,.01,'Table friction'], showMesh:{v:false,label:'Show tet mesh'} },
    Look:{ lightsOut:{v:false,label:'Lights out'}, absorb:[1.7,.1,5,.05,'Absorption'], refract:[1,0,3,.05,'Refraction'], scatter:[1.1,0,4,.05,'Scattering'], density:[.62,0,1,.01,'Candy density'], spec:[1,0,3,.05,'Highlights'], page:'#e2dfda', shSoft:[1.6,0,6,.05,'Shadow softness'], shAbs:[1.2,0,3,.01,'Shadow colour depth'], caustics:[1,0,3,.05,'Caustics'], msaa:{v:true,label:'4× MSAA'},
      _note:'Lights out fades the room to near-black; the swallowed krill glow, filtered blue by the jelly, pooling on the table. Poke the whale to make them flicker.' },
    Camera:RZ.look({d:3.7,h:1.38,o:.55,a:0,dMin:1.6,dMax:9}) },
  postDefaults:{bloom:.2,bloomThresh:1.6,vignette:0,grain:.006,tonemap:'PBR Neutral'},
  presets:{ 'Ocean':{}, 'Arctic':{palette:'Arctic'}, 'Twilight':{palette:'Twilight'}, 'Lights out':{lightsOut:true}, 'Wobbly (soft)':{firm:.55,damping:.15}, 'Firm gummy':{firm:2.2,damping:.6}, 'Slow motion':{quarter:true}, 'Inspect mesh':{showMesh:true},
    ...Object.fromEntries(WJ_NAMES.map(n=>[n==='Blue whale'?'Model: blue whale':'Model: '+n.toLowerCase(),{shape:n,palette:n==='Blue whale'?'Ocean':WJ_DEFS[n].pal}])) },
  buttons:[[()=>wjIsWhale()?'🐋 Gulp':'💓 Pulse',()=>{ if(cur&&cur.id==='jelly_whale') cur.gulp(); },'pri'],[()=>wjIsWhale()?'⛲ Blow':'🫧 Bead rain',()=>{ if(cur&&cur.id==='jelly_whale') cur.blow(); }],['Reset',()=>{ if(cur&&cur.id==='jelly_whale') cur.reset(); }],
    ['Frame',()=>{ if(cur&&cur.id==='jelly_whale') cur.frame(state[cur.id].fx); }]],
  init(){ this.p={ prop:RZ.prog(WJ_PROP_VS,WJ_PROP_FS), propD:RZ.prog(WJ_PROP_VS,WJ_DEPTH_FS), back:RZ.prog(WJ_SKIN_VS,WJ_BACK_FS), jelly:RZ.prog(WJ_SKIN_VS,WJ_JELLY_FS), skinD:RZ.prog(WJ_SKIN_VS,WJ_DEPTH_FS), floor:frag(WJ_FLOOR_FS), drop:RZ.prog(WJ_DROP_VS,WJ_JELLY_FS), fxaa:frag(WJ_FXAA),
      line:RZ.prog(`layout(location=0) in vec3 aP; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aP,1.); }`,`out vec4 o; uniform vec3 uC; void main(){ o=vec4(uC,1.); }`) };
    this.thk=FXR.gbuffer(1024,1024,[{filter:gl.NEAREST}]); this.top=wjDepthMap(512); this.p.thk=RZ.prog(WJ_SKIN_VS,WJ_THK_FS); this.p.thkI=RZ.prog(WJ_THK_IVS,WJ_THK_FS);
    if(!window.__wjDbl){ window.__wjDbl=1; canvas.addEventListener('dblclick',()=>{ if(cur&&cur.id==='jelly_whale') cur.frame(state.jelly_whale.fx); }); }
    const S=[],I=[], nu=18, nv=12; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const t=j/nv*Math.PI, a=i/nu*Math.PI*2; S.push(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,a+1,b,a+1,b+1,b); } this.sph=RZ.vao({P:new Float32Array(S),N:new Float32Array(S),I,inst:[[2,4],[3,4]]});
    if(!window.__wjKeys){ window.__wjKeys=1; window.addEventListener('keydown',e=>{ if(!cur||cur.id!=='jelly_whale'||/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'')) return; const P=state.jelly_whale.fx, k=e.key.toLowerCase();
      if(k==='g') cur.gulp(); else if(k==='b') cur.blow(); else if(k==='r') cur.reset(); else if(k==='l'){ P.lightsOut=!P.lightsOut; refresh(['lightsOut']); save(); } else if(k===' '){ P.pauseSim=!P.pauseSim; refresh(['pauseSim']); save(); e.preventDefault(); } }); } },
  build(P){ P=P||(state.jelly_whale||{}).fx||{}; const name=WJ_NAMES.includes(P.shape)?P.shape:'Blue whale'; if(this.G&&this.G.name===name) return; this.setGeo(name); },
  /* (re)build every buffer for a model; geometry is cached per model, so switching back is instant */
  setGeo(name){ for(const k of ['skinV','milkV','balV','lineV']) if(this[k]){ this[k].dispose(); this[k]=null; } const G=this.G=wjGeometry(name); this.reset();
    const sk=G.skin, n=sk.P.length/3; this.skinX=new Float32Array(n*3); this.skinN=new Float32Array(n*3); this.skinV=RZ.vao({P:this.skinX,N:this.skinN,A:sk.P,aN:3,I:sk.I,dyn:true});
    { const V=this.skinV, mb=gl.createBuffer(); gl.bindVertexArray(V.vao); gl.bindBuffer(gl.ARRAY_BUFFER,mb); gl.bufferData(gl.ARRAY_BUFFER,sk.Mk,gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.FLOAT,false,0,0); gl.bindVertexArray(quadVAO);
      const d0=V.dispose; V.dispose=()=>{ d0(); gl.deleteBuffer(mb); }; }
    const mk=G.milk; if(mk){ this.milkX=new Float32Array(mk.P.length); this.milkN=new Float32Array(mk.P.length); this.milkV=RZ.vao({P:this.milkX,N:this.milkN,I:mk.I,dyn:true}); }
    const bl=G.baleen; if(bl){ this.balX=new Float32Array(bl.P.length); this.balV=RZ.vao({P:this.balX,N:bl.N,I:bl.I,dyn:true}); }
    this.propX=new Float32Array(G.pE.length/5*3); this.kX=new Float32Array(G.kE.length/5*3); this.inst=this.inst||new Float32Array(400*8);
    this.lineX=new Float32Array(this.body.ne*6); this.lineV=RZ.vao({P:this.lineX,dyn:true});
    this.tgt=G.md.id===0?[.16,.36,0]:[0,Math.min(.4,G.md.size[1]*.45),0]; this._framed=0; },
  /* Model dropdown: switch geometry, give the model its signature colour, relabel Gulp/Blow */
  switchShape(P){ const name=WJ_NAMES.includes(P.shape)?P.shape:'Blue whale'; this.setGeo(name); this.drops=[]; this.held=null; this.mode=null;
    P.palette=name==='Blue whale'?'Ocean':WJ_DEFS[name].pal; if(typeof refresh==='function'){ refresh(['shape','palette']); save(); } if(typeof relabelFxButtons==='function') relabelFxButtons(); },
  opts(P){ return {substeps:P.substeps,gravity:P.gravity,firm:P.firm,cFin:3e-5,cSkin:5e-4,cMilk:8e-4,cClear:1.6e-3,model:P.model==='Edges + volume'?'edges':'nh',mu:[6e4,3e3,2e3,1.2e3].map(v=>v*(this.G.md.mu||1)),lamInv:0,lamK:60,friction:P.friction,damping:P.damping,spine:P.spine}; },
  /* settle under gravity with heavy damping first, so a model appears already at rest instead of landing and ringing */
  settle(P){ const B=this.body; if(!B||!P) return; const o={...this.opts(P),substeps:Math.min(8,P.substeps||10),damping:.5}; for(let f=0;f<100;f++){ B.step(1/60,o); for(let i=0;i<B.V.length;i++) B.V[i]*=.8; } B.V.fill(0); },
  reset(){ const G=this.G||wjGeometry('Blue whale'); this.body=new WJSoft(G.M,G.md); this.settle((state.jelly_whale||{}).fx); this.gulpT=-99; this.gulps=0; this.kStart=new Float32Array(G.NK).fill(-1); this.drops=[]; this.blowT=-99; this.simT=0; this.lo=this.lo||0; this.flick=0;
    if(this.lineV){ this.lineV.dispose(); this.lineX=new Float32Array(this.body.ne*6); this.lineV=RZ.vao({P:this.lineX,dyn:true}); } },
  gulp(){ if(!this.body) return; this.gulpT=this.simT; const B=this.body, G=this.G;
    if(G.md.id!==0){ for(let i=0;i<B.n;i++) B.V[i*3+1]+=.9; this.flick=1; return; }   /* Pulse: a breath and a little hop */
    const base=(this.gulps%3)*32; this.gulps++;
    for(let i=0;i<32;i++) this.kStart[base+i]=this.simT+.15+Math.random()*.35;
    for(let i=0;i<B.n;i++){ B.V[i*3]+=1.1; B.V[i*3+1]+=.9; } },
  blow(){ if(!this.body) return; this.blowT=this.simT; const B=this.body;
    if(this.G.md.id!==0){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let i=0;i<B.n;i++){ x0=Math.min(x0,B.X[i*3]); x1=Math.max(x1,B.X[i*3]); z0=Math.min(z0,B.X[i*3+2]); z1=Math.max(z1,B.X[i*3+2]); } this.rainBox=[x0-.1,x1+.1,z0-.1,z1+.1]; this.dropQ=54; return; }
    this.dropQ=72; },
  inflAt(t){ const d=t-this.gulpT; if(d<0) return 0; if(this.G&&this.G.md.id!==0) return d<.3?wjSS(0,.3,d):d<.45?1:Math.max(0,1-(d-.45)/.9); if(d<.45) return wjSS(0,.45,d); if(d<1.6) return 1; return Math.max(0,1-(d-1.6)/4.2); },
  update(dt,t,P){ if(!this.G) this.build(P); else if(this.G.name!==(WJ_NAMES.includes(P.shape)?P.shape:'Blue whale')) this.switchShape(P); dt=Math.max(0,Math.min(dt,1/30)); if(this.mode&&this.twisted==='touch'&&typeof touches!=='undefined'&&touches.size===0) this.pointerUp();  /* a pinch-twist has no pointerUp of its own */ this._camDt=dt;
    if(!this._framed&&this.C0){ this._framed=1; this.frame(P); } const tgtLO=P.lightsOut?1:0; this.lo+=(tgtLO-this.lo)*Math.min(1,dt*1.5); this.flick*=Math.exp(-dt*3);
    if(P.pauseSim) return; const sd=P.quarter?dt*.25:dt; this.simT+=sd; const B=this.body; const ti=this.inflAt(this.simT); B.setInflate(B.inflate+Math.max(-sd*1.5,Math.min(sd*2.6,ti-B.inflate)));
    /* exhale: crown dips, drops leave the blowholes */
    if(this.dropQ>0&&this.G.md.id!==0){ const k=Math.min(this.dropQ,Math.ceil(54*sd/1.2)); this.dropQ-=k; const Rb=this.rainBox||[-.6,.6,-.6,.6];
      for(let i=0;i<k;i++) this.drops.push({age:1,p:[Rb[0]+Math.random()*(Rb[1]-Rb[0]),2.1+Math.random()*.6,Rb[2]+Math.random()*(Rb[3]-Rb[2])],v:[(Math.random()-.5)*.3,-.5,(Math.random()-.5)*.3],r:.026+Math.random()*.013}); }
    if(this.drops.length>220){ const cut=this.drops.splice(0,this.drops.length-220); if(cut.includes(this.held)){ this.held=null; if(this.mode==='drop') this.mode=null; } }
    if(this.dropQ>0){ const k=Math.min(this.dropQ,Math.ceil(72*sd/1.1)); this.dropQ-=k; const hp=wjSkin(B.X,B.M.T,this.G.pE.subarray(2*5,4*5),new Float32Array(6));
      for(let i=0;i<k;i++){ const s=(this.drops.length&1)*3, a=Math.random()*6.283, sp=Math.random()*.08; this.drops.push({age:0,p:[hp[s],hp[s+1]+.07,hp[s+2]],v:[Math.cos(a)*sp+.05,3.6+Math.random()*.45,Math.sin(a)*sp+(s?1:-1)*.06],r:.028+Math.random()*.01}); }
      for(let i=0;i<B.n;i++){ const x=B.R0[i*3], y=B.R0[i*3+1], s=(x+WJ_L/2)/WJ_L, S=wjSect(s); if(s>.7&&y>S.yc) B.V[i*3+1]-=2.2*sd; } }
    if(sd>0) B.step(sd,this.opts(P));
    /* spout drops: rigid spheres vs table, each other and the (translated) whale */
    if(this.drops.length){ const SD=this.G.md.sdf; let cx=0,cy=0,cz=0; for(let i=0;i<B.n;i++){ cx+=B.X[i*3]-B.R0[i*3]; cy+=B.X[i*3+1]-B.R0[i*3+1]; cz+=B.X[i*3+2]-B.R0[i*3+2]; } cx/=B.n; cy/=B.n; cz/=B.n;
      const D=this.drops, h=sd/2; for(let it=0;it<2;it++){ for(const d of D){ if(d===this.held) continue; d.age=(d.age||0)+h; d.v[1]-=9.81*P.gravity*h; for(let k=0;k<3;k++) d.p[k]+=d.v[k]*h;
          if(d.p[1]<d.r){ d.p[1]=d.r; if(d.v[1]<0) d.v[1]*=-.35; d.v[0]*=Math.pow(.25,h); d.v[2]*=Math.pow(.25,h); } for(const [k,lim] of [[0,3.4],[2,2.6]]) if(Math.abs(d.p[k])>lim){ d.p[k]=Math.sign(d.p[k])*lim; d.v[k]*=-.4; }
          const q=[d.p[0]-cx,d.p[1]-cy,d.p[2]-cz], sdv=d.age<.3?1:SD(...q); if(sdv<d.r){ const e=.004, g=[SD(q[0]+e,q[1],q[2])-SD(q[0]-e,q[1],q[2]),SD(q[0],q[1]+e,q[2])-SD(q[0],q[1]-e,q[2]),SD(q[0],q[1],q[2]+e)-SD(q[0],q[1],q[2]-e)], gl2=Math.hypot(...g)||1;
            const nn=g.map(v=>v/gl2), pen=d.r-sdv; for(let k=0;k<3;k++) d.p[k]+=nn[k]*pen; const vn=d.v[0]*nn[0]+d.v[1]*nn[1]+d.v[2]*nn[2]; if(vn<0) for(let k=0;k<3;k++) d.v[k]-=nn[k]*vn*1.3; } }
        for(let i=0;i<D.length;i++) for(let j=i+1;j<D.length;j++){ const a=D[i],b=D[j]; if(a.age<.5||b.age<.5) continue; const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],dz=b.p[2]-a.p[2], l=Math.hypot(dx,dy,dz), m=a.r+b.r; if(l>=m||l<1e-6) continue;
          const k=(m-l)/l*.5, wa=a===this.held?0:1, wb=b===this.held?0:1; a.p[0]-=dx*k*wa; a.p[1]-=dy*k*wa; a.p[2]-=dz*k*wa; b.p[0]+=dx*k*wb; b.p[1]+=dy*k*wb; b.p[2]+=dz*k*wb; } } } },
  krillState(){ const G=this.G, B=this.body, KP=G.KP;
    if(!G.NK){ let c=[0,.3,0]; if(G.milk&&this.milkX){ const X=this.milkX, n=X.length/3; c=[0,0,0]; for(let i=0;i<n;i++) for(let k=0;k<3;k++) c[k]+=X[i*3+k]/n; } return {list:[],c,n:0}; } wjSkin(B.X,B.M.T,G.kE,this.kX); const out=[]; let cx=0,cy=0,cz=0,n=0;
    for(let k=0;k<G.NK;k++){ const t0=this.kStart[k]; if(t0<0||this.simT<t0) continue; const u=Math.min(1,(this.simT-t0)/6.8), f=u*(KP-1), i=Math.min(KP-2,Math.floor(f)), e=f-i, a=(k*KP+i)*3, b=a+3;
      const p=[this.kX[a]+(this.kX[b]-this.kX[a])*e,this.kX[a+1]+(this.kX[b+1]-this.kX[a+1])*e,this.kX[a+2]+(this.kX[b+2]-this.kX[a+2])*e]; out.push([p,k]); cx+=p[0]; cy+=p[1]; cz+=p[2]; n++; }
    return {list:out,c:n?[cx/n,cy/n,cz/n]:[0,.3,0],n}; },
  render(out,P,t){ if(!this.G) this.build(); const G=this.G, B=this.body, C=this.cam(P,t,out); this.C0=C;
    /* skin everything */
    wjSkin(B.X,B.M.T,G.skin.E,this.skinX); RZ.smoothNormals(this.skinX,G.skin.I,this.skinN); this.skinV.set(this.skinV.pb,this.skinX); this.skinV.set(this.skinV.nb,this.skinN);
    if(G.milk){ wjSkin(B.X,B.M.T,G.milk.E,this.milkX); RZ.smoothNormals(this.milkX,G.milk.I,this.milkN); this.milkV.set(this.milkV.pb,this.milkX); this.milkV.set(this.milkV.nb,this.milkN); }
    if(G.baleen){ wjSkin(B.X,B.M.T,G.baleen.E,this.balX); this.balV.set(this.balV.pb,this.balX); } wjSkin(B.X,B.M.T,G.pE,this.propX);
    const K=this.krillState(), lo=this.lo, keyI=1-lo*.9, jelly=hex2lin(P.palette==='Custom'?P.custom:WJ_PAL[P.palette]), page=(()=>{ const po=(state.jelly_whale||{}).post||{}; return wjInvTone(hex2lin(P.page),po.exposure||1,po.tonemap||'ACES'); })(), krillC=hex2lin(G.md.id?P.milk:P.krill), kI=lo*(G.md.id?(G.milk?.6:0):(K.n?Math.min(1,K.n/24):0)*.7);
    /* instances: eyes(2) holes(skip) bubbles, krill, drops */
    const I=this.inst; let ni=0; const put=(p,r,k,s)=>{ if(ni>=400) return; I.set([p[0],p[1],p[2],r,k,s,0,0],ni*8); ni++; }; const pX=this.propX;
    const eR=G.md.id?G.md.eyeR:.022*WJ_G; for(let e=0;e<G.nE;e++) put([pX[e*3],pX[e*3+1],pX[e*3+2]],eR,2,0); const b0=G.nE+G.nH; G.bubbles.forEach((b,i)=>put([pX[(b0+i)*3],pX[(b0+i)*3+1],pX[(b0+i)*3+2]],b[3],3,i));
    const nInner=ni; for(const [p,k] of K.list) put(p,.027,4,k); const nK=ni; for(const d of this.drops) put(d.p,d.r,5,0);
    const ks=V3.nrm([.3,.85,-.62]), LVP=RZ.ortho([ks[0]*6+.1,ks[1]*6,ks[2]*6],[.1,0,0],2.4,.5,14), TVP=RZ.ortho([0,3,0],[0,0,0],1.8,.1,6);
    /* shadow + top height maps: whale skin and drops */
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    { const M=this.top; gl.bindFramebuffer(gl.FRAMEBUFFER,M.fb); gl.viewport(0,0,M.w,M.h); gl.clear(gl.DEPTH_BUFFER_BIT); use(this.p.skinD,{uVP:TVP}); this.skinV.draw();
      if(ni>nK){ this.sph.inst(I.subarray(nK*8,ni*8)); use(this.p.propD,{uVP:TVP,uInst:{i:1}}); this.sph.draw(gl.TRIANGLES,ni-nK); } }
    /* light-space thickness: MAX blending keeps (−zmin, zmax) per texel, so thickness along the sun ray = zmax−zmin */
    target(this.thk); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.clearColor(-4,-4,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE,gl.ONE);
    use(this.p.thk,{uVP:LVP}); this.skinV.draw(); if(ni>nK){ use(this.p.thkI,{uVP:LVP}); this.sph.draw(gl.TRIANGLES,ni-nK); }
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    /* scene target */
    const w=out.w,h=out.h; if(!this.rtS||this.rtS.w!==w||this.rtS.h!==h){ if(this.rtS){ this.rtS.dispose(); this.rtB.dispose(); } this.rtS=FXR.gbuffer(w,h,[{}]); this.rtB=FXR.gbuffer(w,h,[{}]); }
    gl.disable(gl.DEPTH_TEST); pass(this.p.floor,{uRo:C.eye,uF:C.cam.f,uR:C.cam.r,uU:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,uPage:page,uJelly:jelly,uKey:ks,uKeyI:keyI,uLO:lo,uKrillP:K.c,uKrillC:krillC,uKrillI:kI,uLVP:LVP,uTVP:TVP,uThk:{tex:this.thk.T[0].tex},uTop:{tex:this.top.tex},uShSoft:P.shSoft,uDepthR:13.5,uShAbs:P.shAbs,uCaus:P.caustics,uTexel:1/1024,uShift:[C.sx,C.sy]},this.rtS);
    target(this.rtS); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
    const PU={uVP:C.VP,uEye:C.eye,uKey:ks,uMilk:hex2lin(P.milk),uJelly:jelly,uKrill:krillC,uPage:page,uKeyI:keyI,uLO:lo,uT:this.simT,uFlick:this.flick,uGlowM:G.md.id?1:0};
    if(this.milkV){ use(this.p.prop,{...PU,uInst:{i:0},uKind:0}); this.milkV.draw(); } if(this.balV){ use(this.p.prop,{...PU,uInst:{i:0},uKind:1}); this.balV.draw(); }
    if(nK){ this.sph.inst(I.subarray(0,nK*8)); use(this.p.prop,{...PU,uInst:{i:1}}); this.sph.draw(gl.TRIANGLES,nK); }
    /* back faces → thickness */
    target(this.rtB); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); use(this.p.back,{uVP:C.VP,uEye:C.eye}); this.skinV.draw();
    /* final: scene copy + jelly front faces */
    const rt=GP.rt(this,out), ms=P.msaa?this.msTarget(w,h):null, dst=ms||rt; gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); pass(PP.blit,{uSrc:this.rtS.T[0]},dst); target(dst); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    use(this.p.jelly,{uVP:C.VP,uScene:this.rtS.T[0],uBack:this.rtB.T[0],uRes:[w,h],uEye:C.eye,uCR:C.cam.r,uCU:C.cam.u,uJelly:jelly,uKey:ks,uPage:page,uKrillP:K.c,uKrillC:krillC,
      uModel:{i:G.md.id},uDens:P.density,uDrop:0,uRefr:P.refract,uAbs:P.absorb,uScat:P.scatter,uKeyI:keyI,uLO:lo,uKrillI:kI,uT:this.simT,uFlick:this.flick,uSpec:P.spec,uInfl:B.inflate}); this.skinV.draw();
    if(ni>nK){ this.sph.inst(I.subarray(nK*8,ni*8)); use(this.p.drop,{uVP:C.VP,uScene:this.rtS.T[0],uBack:this.rtB.T[0],uRes:[w,h],uEye:C.eye,uCR:C.cam.r,uCU:C.cam.u,uJelly:jelly,uKey:ks,uPage:page,uKrillP:K.c,uKrillC:krillC,
      uModel:{i:G.md.id},uDens:P.density*.6,uDrop:1,uRefr:P.refract,uAbs:P.absorb,uScat:P.scatter,uKeyI:keyI,uLO:lo,uKrillI:0,uT:this.simT,uFlick:0,uSpec:P.spec,uInfl:0}); this.sph.draw(gl.TRIANGLES,ni-nK); }
    gl.disable(gl.CULL_FACE);
    if(P.showMesh){ const E=B.E, X=B.X; for(let e=0;e<B.ne;e++){ const a=E[e*2]*3,b=E[e*2+1]*3; this.lineX[e*6]=X[a]; this.lineX[e*6+1]=X[a+1]; this.lineX[e*6+2]=X[a+2]; this.lineX[e*6+3]=X[b]; this.lineX[e*6+4]=X[b+1]; this.lineX[e*6+5]=X[b+2]; }
      this.lineV.set(this.lineV.pb,this.lineX); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); use(this.p.line,{uVP:C.VP,uC:[.05,.05,.06]}); this.lineV.draw(gl.LINES); gl.disable(gl.BLEND); }
    this.kn=K.n; gl.disable(gl.DEPTH_TEST);
    if(ms){ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,rt.fb); gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null); pass(PP.blit,{uSrc:rt.T[0]},out); }
    else pass(this.p.fxaa,{uSrc:rt.T[0],uTx:[1/w,1/h]},out); },
  /* 4× multisampled RGBA16F colour + depth; resolved by a blit into the effect's half-float target */
  msTarget(w,h){ if(this.ms&&this.ms.w===w&&this.ms.h===h) return this.ms; if(this.ms){ this.ms.dispose(); this.ms=null; } if(this.msBad) return null;
    try{ const smp=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES), n=Math.min(4,smp&&smp.length?smp[0]:0); if(!n){ this.msBad=1; return null; }
      const fb=gl.createFramebuffer(), cr=gl.createRenderbuffer(), dr=gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.bindRenderbuffer(gl.RENDERBUFFER,cr); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGBA16F,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,cr);
      gl.bindRenderbuffer(gl.RENDERBUFFER,dr); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dr);
      const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER,null); if(!ok){ gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(cr); gl.deleteRenderbuffer(dr); this.msBad=1; return null; }
      this.ms={fb,w,h,n,dispose(){ gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(cr); gl.deleteRenderbuffer(dr); }}; return this.ms; }catch(e){ this.msBad=1; return null; } },
  /* free screen area (canvas minus the open panel and the top bar), as fractions with y down */
  freeRect(){ const cv=canvas.getBoundingClientRect(), W=cv.width||1, H=cv.height||1; let x0=0,y0=EMBED?0:52/H,x1=1,y1=1;
    const pr=panel.getBoundingClientRect(), open=!panel.classList.contains('closed');
    if(open&&pr.width>0){ if(pr.top>cv.top+20&&pr.width>W*.8) y1=Math.min(y1,(pr.top-cv.top)/H); else if(pr.left>cv.left+20) x1=Math.min(x1,(pr.left-cv.left)/W); }
    return {x0,y0,x1,y1,W,H}; },
  /* orbit camera with an off-axis lens shift that centres the whale in the free area */
  cam(P,t,out){ const C=GP.camera(P,t,this.tgt||[.16,.36,0],30*Math.PI/180,out.w/out.h,.05,80), f=this.freeRect(), tx=(f.x0+f.x1)-1, ty=1-(f.y0+f.y1);
    const k=Math.min(1,(this._camDt||1/60)*8); this.sx=(this.sx??tx)+(tx-(this.sx??tx))*k; this.sy=(this.sy??ty)+(ty-(this.sy??ty))*k;
    const M=C.VP.slice(); for(let c=0;c<4;c++){ M[c*4]+=this.sx*M[c*4+3]; M[c*4+1]+=this.sy*M[c*4+3]; } C.VP=M; C.sx=this.sx; C.sy=this.sy; return C; },
  /* spec fit: desktop Rh 1.3 / Rv .72, phone Rh 1.74 / Rv .9, elevation .36 rad, target (.16,.36,0) */
  frame(P){ const f=this.freeRect(), fw=(f.x1-f.x0)*f.W, fh=(f.y1-f.y0)*f.H, phone=fw/Math.max(fh,1)<1, Rh=phone?1.74:1.3, Rv=phone?.9:.72, tn=Math.tan(15*Math.PI/180), asp=f.W/Math.max(f.H,1);
    let d=this.G&&this.G.md.id?1:Math.max(Rv/(tn*fh/f.H),Rh/(tn*fw/f.H));   /* the spec distance is the whale's; other models fit their own bounds */
    /* then make sure the whole body (current pose) projects inside the free area with a margin: bisect the distance along the fixed view direction */
    const B=this.body, el=this.G?this.G.md.el||.36:.36, az=.55, ta=this.tgt||[.16,.36,0], dir=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];
    if(B){ let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9]; for(let i=0;i<B.n;i++) for(let k=0;k<3;k++){ mn[k]=Math.min(mn[k],B.X[i*3+k]); mx[k]=Math.max(mx[k],B.X[i*3+k]); }
      const pts=[]; for(let c=0;c<8;c++) pts.push([c&1?mx[0]:mn[0],c&2?mx[1]:mn[1],c&4?mx[2]:mn[2]]);
      const nx0=f.x0*2-1, nx1=f.x1*2-1, ny0=1-f.y1*2, ny1=1-f.y0*2, cx=(nx0+nx1)/2, cy=(ny0+ny1)/2, fr=this.G&&this.G.md.id?.78:.9, hx=(nx1-nx0)/2*fr, hy=(ny1-ny0)/2*fr;
      const fits=R=>{ const eye=ta.map((v,k)=>v+dir[k]*R), fwd=V3.nrm(V3.sub(ta,eye)), rt=V3.nrm(V3.crs(fwd,[0,1,0])), up=V3.crs(rt,fwd);
        for(const p of pts){ const q=V3.sub(p,eye), z=V3.dot(q,fwd); if(z<.1) return false; const x=V3.dot(q,rt)/(z*tn*asp), y=V3.dot(q,up)/(z*tn); if(Math.abs(x)>hx||Math.abs(y)>hy) return false; } return true; };
      let lo=1, hi=14; for(let it=0;it<30;it++){ const m=(lo+hi)/2; if(fits(m)) hi=m; else lo=m; } d=Math.max(d,hi); }
    const cd=Math.min(9,Math.max(1.6,d*Math.cos(el))); P.camDist=cd; P.camHeight=cd*Math.tan(el); P.orbit=az; if(typeof refresh==='function'){ refresh(['camDist','camHeight','orbit']); save(); } },
  /* wheel / second finger: twist the grabbed region about the view axis; otherwise zoom */
  zoom(fz,P){ const B=this.body; if(this.mode==='grab'&&B&&B.grab&&this.C0){ const ang=-Math.log(fz)*6, ax=this.C0.cam.f, c=Math.cos(ang), sn=Math.sin(ang);
      B.grab.nodes=B.grab.nodes.map(([i,ox,oy,oz,k])=>{ const v=[ox,oy,oz], dt=V3.dot(ax,v), cr=V3.crs(ax,v); return [i,v[0]*c+cr[0]*sn+ax[0]*dt*(1-c),v[1]*c+cr[1]*sn+ax[1]*dt*(1-c),v[2]*c+cr[2]*sn+ax[2]*dt*(1-c),k]; });
      this.flick=1; this.twisted=(typeof touches!=='undefined'&&touches.size>1)?'touch':'wheel'; return null; }
    P.camDist=Math.min(9,Math.max(1.6,P.camDist*fz)); P.camHeight*=fz; return ['camDist','camHeight']; },
  ray(e){ const C=this.C0; if(!C) return null; const x=(e.x*2-1-(C.sx||0))*C.aspect, y=e.y*2-1-(C.sy||0); return {o:C.eye,d:V3.nrm([C.cam.f[0]*C.zoom+C.cam.r[0]*x+C.cam.u[0]*y,C.cam.f[1]*C.zoom+C.cam.r[1]*x+C.cam.u[1]*y,C.cam.f[2]*C.zoom+C.cam.r[2]*x+C.cam.u[2]*y])}; },
  pointer(e,P){ const B=this.body; if(!B) return;
    if(e.first){ const R=this.ray(e); this.mode='orbit'; if(!R) return; let best=null, bt=1e9;
      for(const d of this.drops){ const oc=V3.sub(d.p,R.o), tt=V3.dot(oc,R.d); if(tt<0) continue; const dd=Math.hypot(oc[0]-R.d[0]*tt,oc[1]-R.d[1]*tt,oc[2]-R.d[2]*tt); if(dd<d.r*1.6&&tt<bt){ bt=tt; best=d; } }
      if(best){ this.held=best; this.holdT=bt; this.mode='drop'; best.v=[0,0,0]; return; }
      /* ray-cast the skinned surface; pin every node within .2 of the hit (full weight at the centre) */
      const SP=this.skinX, SI=this.G.skin.I; let th=1e9; for(let t=0;t<SI.length;t+=3){ const a=SI[t]*3,b=SI[t+1]*3,c=SI[t+2]*3, e1=[SP[b]-SP[a],SP[b+1]-SP[a+1],SP[b+2]-SP[a+2]], e2=[SP[c]-SP[a],SP[c+1]-SP[a+1],SP[c+2]-SP[a+2]], pv=V3.crs(R.d,e2), det=V3.dot(e1,pv); if(Math.abs(det)<1e-9) continue;
        const tv=[R.o[0]-SP[a],R.o[1]-SP[a+1],R.o[2]-SP[a+2]], u=V3.dot(tv,pv)/det; if(u<0||u>1) continue; const qv=V3.crs(tv,e1), v=V3.dot(R.d,qv)/det; if(v<0||u+v>1) continue; const tt=V3.dot(e2,qv)/det; if(tt>0&&tt<th) th=tt; }
      if(th<1e8){ const c=[R.o[0]+R.d[0]*th,R.o[1]+R.d[1]*th,R.o[2]+R.d[2]*th], nodes=[]; for(let i=0;i<B.n;i++){ const ox=B.X[i*3]-c[0],oy=B.X[i*3+1]-c[1],oz=B.X[i*3+2]-c[2], d=Math.hypot(ox,oy,oz); if(d<.2) nodes.push([i,ox,oy,oz,Math.min(1,1.15-d/.2)]); }
        if(nodes.length){ B.grab={nodes,t:c}; this.grabT=th; this.mode='grab'; this.flick=1; } } return; }
    if(this.mode==='orbit') return GP.orbitPointer(e,P); const R=this.ray(e); if(!R) return;
    if(this.mode==='grab'&&B.grab) B.grab.t=[R.o[0]+R.d[0]*this.grabT,R.o[1]+R.d[1]*this.grabT,R.o[2]+R.d[2]*this.grabT];
    if(this.mode==='drop'&&this.held){ const np=[R.o[0]+R.d[0]*this.holdT,Math.max(this.held.r,R.o[1]+R.d[1]*this.holdT),R.o[2]+R.d[2]*this.holdT]; this.held.v=V3.sub(np,this.held.p).map(v=>v*40); this.held.p=np; } },
  pointerUp(){ this.twisted=0; if(this.body) this.body.grab=null; if(this.held){ this.held.v=this.held.v.map(v=>Math.max(-6,Math.min(6,v))); this.held=null; } this.mode=null; },
  hud(){ const B=this.body, md=this.G&&this.G.md; if(!B||!md) return ''; const vol=B.volume(); let mn=1e9,mx=-1e9,zn=1e9,zx=-1e9; for(let i=0;i<B.n;i++){ mn=Math.min(mn,B.X[i*3]); mx=Math.max(mx,B.X[i*3]); zn=Math.min(zn,B.X[i*3+2]); zx=Math.max(zx,B.X[i*3+2]); }
    const sz=md.id?`Size ${(Math.max(mx-mn,zx-zn)*10).toFixed(1)} cm`:`Length ${((mx-mn)*10).toFixed(1)} cm · Krill inside ${this.kn||0}`;
    return `${md.name} · Mass ${(B.restVol*1000*1.04).toFixed(0)} g · Volume ${(vol/B.restVol*100).toFixed(1)} % · ${sz} · ${B.nt} tets / ${B.n} nodes`; },
  dispose(){ for(const k of ['_rt','rtS','rtB','ms']) if(this[k]){ this[k].dispose(); this[k]=null; } } };
