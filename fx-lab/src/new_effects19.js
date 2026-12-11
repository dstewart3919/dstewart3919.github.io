/* =====================================================================
   111–116 — Spider Web: Orb Weaver (spins a web live), Web Shooter, Net Drop,
   Cobweb Corner, Tear the Web, Webbed (full-body cocoon).
   Shared WEB helpers:
   · WEB.orb()    procedural orb web (anchors → frame → radials → hub → capture spiral)
   · WEB.Verlet   points + distance sticks with pins, sphere / box / ground colliders,
                  stickiness, cut-able sticks
   · WEB.silk()   per-strand shading: anisotropic glint where the strand's tangent is ⟂ to
                  the half vector (that is why real silk sparkles in lines), plus optional
                  iridescence; strands are drawn as ≥1.3 px camera-facing ribbons whose
                  alpha carries the true sub-pixel coverage (QKR.seg)
   Runs on quarksFX, so the backdrop, photo sky, zoom and particle systems are shared.
   ===================================================================== */
const WEB=(()=>{
  const L=V3.nrm([.4,.8,.45]);
  const rng=seed=>{ let s=seed>>>0||1; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; };
  /* silk colour for a strand a→b (rgba, additive) */
  function silk(a,b,eye,o){ const T=V3.nrm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]), m=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2], V=V3.nrm([eye[0]-m[0],eye[1]-m[1],eye[2]-m[2]]),
      H=V3.nrm([L[0]+V[0],L[1]+V[1],L[2]+V[2]]), c=V3.dot(T,H), st=Math.sqrt(Math.max(0,1-c*c)), sp=Math.pow(st,o.sharp||70)*o.sparkle;
    const hue=V3.dot(T,V)*1.7+m[1]*.15, ir=[.5+.5*Math.cos(6.283*hue),.5+.5*Math.cos(6.283*(hue+.33)),.5+.5*Math.cos(6.283*(hue+.67))], k=o.irid;
    return [o.col[0]*o.base+sp*(1-k+k*ir[0])*2.2,o.col[1]*o.base+sp*(1-k+k*ir[1])*2.2,o.col[2]*o.base+sp*(1-k+k*ir[2])*2.2,o.alpha]; }
  function strand(v,a,b,w,o,ctx){ const c=silk(a,b,ctx.eye,o); QKR.seg(v,a,b,w,w,c,c,ctx); }
  /* orb web in a vertical plane (2D, z=0): returns pieces in build order */
  function orb(o){ const R=rng(o.seed), cx=o.cx, cy=o.cy, Rad=o.R, N=o.radials, nF=6, segs=[];
    const F=[]; for(let k=0;k<nF;k++){ const a=Math.PI/2+k*6.2832/nF+(R()-.5)*.35, r=Rad*(1.02+R()*.18); F.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]); }
    const anchorOf=p=>{ const d=[p[0]-cx,p[1]-cy]; let best=null,bt=1e9;
      for(const [ax,val] of [[0,o.xL],[0,o.xR],[1,o.yG],[1,o.yT]]){ if(val==null) continue; const t=(val-(ax?cy:cx))/d[ax]; if(t>1&&t<bt){ const q=[cx+d[0]*t,cy+d[1]*t]; if(q[1]>=o.yG-1e-6&&q[1]<=(o.yT??o.postH)&&q[0]>=o.xL-1e-6&&q[0]<=o.xR+1e-6){ bt=t; best=q; } } }
      return best||[p[0]+d[0]*.5,p[1]+d[1]*.5]; };
    F.forEach(p=>segs.push({a:anchorOf(p),b:p,k:'anchor'}));
    for(let k=0;k<nF;k++) segs.push({a:F[k],b:F[(k+1)%nF],k:'frame'});
    const hit=(a)=>{ const d=[Math.cos(a),Math.sin(a)]; let bt=1e9; for(let k=0;k<nF;k++){ const p=F[k], q=F[(k+1)%nF], e=[q[0]-p[0],q[1]-p[1]], den=d[0]*e[1]-d[1]*e[0]; if(Math.abs(den)<1e-9) continue;
        const w=[p[0]-cx,p[1]-cy], t=(w[0]*e[1]-w[1]*e[0])/den, u=(w[0]*d[1]-w[1]*d[0])/den; if(t>0&&u>=-1e-6&&u<=1+1e-6&&t<bt) bt=t; } return bt<1e9?bt:Rad; };
    const ang=[], len=[]; for(let i=0;i<N;i++){ const a=i/N*6.2832+(R()-.5)*.6/N*6.2832; ang.push(a); len.push(hit(a)); }
    const order=[]; for(let i=0;i<N;i++) order.push((i*Math.round(N*.38+1))%N); const seen=new Set(); order.forEach(i=>{ if(!seen.has(i)){ seen.add(i); segs.push({a:[cx,cy],b:[cx+Math.cos(ang[i])*len[i],cy+Math.sin(ang[i])*len[i]],k:'radial'}); } });
    for(let i=0;i<N;i++) if(!seen.has(i)) segs.push({a:[cx,cy],b:[cx+Math.cos(ang[i])*len[i],cy+Math.sin(ang[i])*len[i]],k:'radial'});
    const pt=(i,f)=>[cx+Math.cos(ang[i])*len[i]*f,cy+Math.sin(ang[i])*len[i]*f];
    let prev=null; const HS=3*N; for(let s=0;s<=HS;s++){ const i=s%N, f=.03+.11*s/HS, p=pt(i,f); if(prev) segs.push({a:prev,b:p,k:'hub',ri:i,f}); prev=p; }
    prev=null; const S=Math.round(o.turns*N); for(let s=0;s<=S;s++){ const i=s%N, f=.94-.7*s/S+(R()-.5)*.012, p=pt(i,f); if(prev) segs.push({a:prev,b:p,k:'spiral',ri:i,f,s}); prev=p; }
    return {segs,F,ang,len,cx,cy,N}; }
  /* Verlet strands */
  class Verlet{ constructor(){ this.p=[]; this.q=[]; this.pin=[]; this.st=[]; }
    add(x,pin=false){ this.p.push(x.slice()); this.q.push(x.slice()); this.pin.push(pin); return this.p.length-1; }
    link(i,j,k=1){ const a=this.p[i], b=this.p[j]; this.st.push({i,j,r:Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*k,on:true}); }
    step(dt,o){ const g=o.g??-9.8, damp=o.damp??.99, P=this.p, Q=this.q, wind=o.wind;
      for(let n=0;n<P.length;n++){ if(this.pin[n]) continue; const p=P[n], q=Q[n], w=wind?wind(p):[0,0,0];
        const vx=(p[0]-q[0])*damp, vy=(p[1]-q[1])*damp, vz=(p[2]-q[2])*damp; Q[n]=p.slice(); p[0]+=vx+w[0]*dt*dt; p[1]+=vy+(g+w[1])*dt*dt; p[2]+=vz+w[2]*dt*dt; }
      for(let it=0;it<(o.iters||6);it++){ for(const s of this.st){ if(!s.on) continue; const a=P[s.i], b=P[s.j], dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], d=Math.hypot(dx,dy,dz)||1e-9;
          const pa=this.pin[s.i], pb=this.pin[s.j]; if(pa&&pb) continue; const k=(d-s.r)/d*(o.stiff??1)*(pa||pb?1:.5);
          if(!pa){ a[0]+=dx*k; a[1]+=dy*k; a[2]+=dz*k; } if(!pb){ b[0]-=dx*k; b[1]-=dy*k; b[2]-=dz*k; } }
        if(o.collide) for(let n=0;n<P.length;n++) if(!this.pin[n]&&o.collide(P[n])){ const q=Q[n], f=o.sticky??0; q[0]+= (P[n][0]-q[0])*f; q[1]+=(P[n][1]-q[1])*f; q[2]+=(P[n][2]-q[2])*f; } } } }
  /* push a point out of spheres / boxes / ground; returns true on contact */
  const collider=(objs,gy=0,e=.012)=>p=>{ let hit=false;
    for(const o of objs){ if(o.s){ const d=[p[0]-o.c[0],p[1]-o.c[1],p[2]-o.c[2]], s=o.s.map(v=>v+e); if(Math.abs(d[0])<s[0]&&Math.abs(d[1])<s[1]&&Math.abs(d[2])<s[2]){ hit=true;
          const pen=[s[0]-Math.abs(d[0]),s[1]-Math.abs(d[1]),s[2]-Math.abs(d[2])], k=pen[0]<pen[1]?(pen[0]<pen[2]?0:2):(pen[1]<pen[2]?1:2); p[k]=o.c[k]+Math.sign(d[k]||1)*s[k]; } }
      else { const d=[p[0]-o.c[0],p[1]-o.c[1],p[2]-o.c[2]], l=Math.hypot(...d), r=o.r+e; if(l<r){ hit=true; const k=r/(l||1); p[0]=o.c[0]+d[0]*k; p[1]=o.c[1]+d[1]*k; p[2]=o.c[2]+d[2]*k; } } }
    if(p[1]<gy+e){ p[1]=gy+e; hit=true; } return hit; };
  const proj=(VP,p)=>{ const x=VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12], y=VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13], w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15]; return w>1e-4?[(x/w)*.5+.5,(y/w)*.5+.5]:null; };
  const segX=(a,b,c,d)=>{ const r=[b[0]-a[0],b[1]-a[1]], s=[d[0]-c[0],d[1]-c[1]], den=r[0]*s[1]-r[1]*s[0]; if(Math.abs(den)<1e-12) return false;
    const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den, u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den; return t>=0&&t<=1&&u>=0&&u<=1; };
  return {silk,strand,orb,Verlet,collider,proj,segX,rng,L};
})();
FXR.web=WEB;
/* common schema for silk look */
const WEB_SILK={ silkCol:'#e8eef5', width:{v:.0035,min:.001,max:.02,step:.0005,label:'Strand width'}, silkI:[.55,0,2,.01,'Silk brightness'], sparkle:[1.2,0,4,.05,'Glint'], irid:[.35,0,1,.01,'Iridescence'], opacity:[.8,.05,1,.01,'Opacity'] };
const silkOf=P=>({col:hex2lin(P.silkCol),base:P.silkI,sparkle:P.sparkle,irid:P.irid,alpha:P.opacity});
const spiderAt=(v,ctx,p,dir,sz,t)=>{ const sx=V3.dot(dir,ctx.cam.r), sy=V3.dot(dir,ctx.cam.u); QKR.quad(v,p,sz,[1,1,1,1],ctx,Math.atan2(sy,sx)-Math.PI/2+.08*Math.sin(t*14)); };

/* 111 — Orb Weaver: builds an orb web live */
function webOrbMake(P,self){ self.T0=null; self.seed=(self.seed||7)+1; const W=self.web=WEB.orb({seed:self.seed,cx:0,cy:2.3,R:1.75,radials:P.radials,turns:P.turns,xL:-3.07,xR:3.07,yG:0,yT:null,postH:4.35});
  let acc=0; for(const s of W.segs){ const l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]); s.l=l; s.w=l*(s.k==='spiral'?.55:s.k==='hub'?.4:1); acc+=s.w; } W.total=acc; return QK.build([]); }
const WebOrb=quarksFX({ id:'web_orb', name:'Orb Weaver', tag:'Spider web · procedural orb web, built live',
  blurb:'A spider spins a complete orb web in real time: anchor and frame lines, radials laid in alternating order, the tight hub, then the long capture spiral from the outside in. Strands glint where they face the light (anisotropic silk highlight) and catch dew once finished; the web sways in the breeze, holds, then a new one is built.',
  fieldName:'Web', field:{ radials:{v:28,min:8,max:60,step:1,label:'Radials',rebuild:1}, turns:{v:26,min:6,max:60,step:1,label:'Spiral turns',rebuild:1}, buildTime:[22,2,90,.5,'Build time (s)'],
    hold:[8,0,40,.5,'Hold finished (s)'], dew:[1,0,4,.05,'Dew'], dewSize:[1,.3,3,.05,'Dew size'], wind:[1,0,4,.05,'Breeze'], spider:{v:'On',options:['On','Off'],label:'Spider'}, ...WEB_SILK },
  make:(P,self)=>webOrbMake(P,self),
  frame:(self,P)=>{ const W=self.web; if(!W) return; if(self.T0==null||self.T0>self.T) self.T0=self.T; const age=self.T-self.T0; if(age>P.buildTime+P.hold+1.5) self.world=webOrbMake(P,self); },
  draw:(self,ctx,P,t)=>{ const W=self.web; if(!W||self.T0==null) return; const age=self.T-self.T0, prog=Math.min(1,age/P.buildTime)*W.total, fade=Math.max(0,Math.min(1,(P.buildTime+P.hold+1.5-age)/1.5)), T=self.T;
    const o=silkOf(P); o.alpha*=fade; const sway=(x,y)=>{ const r=Math.hypot(x-W.cx,y-W.cy)/2.2, k=Math.max(0,1-r*r); return P.wind*(.09*Math.sin(T*1.1+x*.5)+.03*Math.sin(T*3.3+y*1.7+x))*k; };
    const P3=p=>[p[0],p[1],sway(p[0],p[1])]; const v=[], dew=[]; let acc=0, tip=null, dir=[1,0,0];
    for(const s of W.segs){ if(acc>=prog) break; const f=Math.min(1,(prog-acc)/s.w); acc+=s.w; const a=P3(s.a), b0=[s.a[0]+(s.b[0]-s.a[0])*f,s.a[1]+(s.b[1]-s.a[1])*f], b=P3(b0);
      WEB.strand(v,a,b,P.width*(s.k==='anchor'||s.k==='frame'?1.6:s.k==='radial'?1.2:1),o,ctx); if(f<1){ tip=b; dir=V3.nrm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]); }
      if(f>=1&&s.k==='spiral'&&P.dew>0){ const h=Math.abs(Math.sin(s.s*12.9898)*43758.5)%1, n=Math.floor(h*P.dew*2.5+.3), grow=Math.min(1,(age-acc/W.total*P.buildTime)/3+.2);
        for(let k=0;k<n;k++){ const u=(k+.5+(h*7%1-.5)*.6)/n, q=[s.a[0]+(s.b[0]-s.a[0])*u,s.a[1]+(s.b[1]-s.a[1])*u]; dew.push([P3(q),(.012+.022*((h*31+k*.37)%1))*P.dewSize*grow]); } } }
    QKR.tris(v,ctx,{tex:'line',blend:2});
    if(dew.length){ const d=[]; dew.forEach(([p,sz])=>QKR.quad(d,p,sz,[1,1,1,fade],ctx)); QKR.tris(d,ctx,{tex:'dew',blend:1}); }
    if(P.spider==='On'){ const sp=[]; const p=tip||P3([W.cx,W.cy]); spiderAt(sp,ctx,[p[0],p[1],p[2]+.02],tip?dir:[0,-1,0],.34,tip?t:0); QKR.tris(sp,ctx,{tex:'spider',blend:1}); } },
  objects:()=>[{c:[-3.15,2.2,0],s:[.08,2.2,.08],col:'#4a3826'},{c:[3.15,2.2,0],s:[.08,2.2,.08],col:'#4a3826'}],
  presets:{ 'Orb weaver':{}, 'Dewy morning':{dew:3,dewSize:1.3,sparkle:.8,bgTop:'#8aa2c0',bgBottom:'#f0c898',ground:'#3a4a2a',silkI:.25},
    'Golden silk':{silkCol:'#ffd060',irid:.1,silkI:.6,bgTop:'#0e1a10',bgBottom:'#2a3a1a',ground:'#1a2410'}, 'Moonlit':{bgTop:'#04060e',bgBottom:'#141c34',ground:'#0c0f16',silkI:.15,sparkle:2.5,irid:.6},
    'Quick build':{buildTime:6,hold:4}, 'Photo backdrop':{sky:'Bridge photo',silkI:.3,sparkle:1.6} },
  camDist:7, camHeight:2.6, orbit:.22, autoOrbit:.03, target:[0,2.2,0], soft:.02, bgTop:'#0e1424', bgBottom:'#3a3040', ground:'#1c2218', post:{bloom:.8,bloomThresh:.85,vignette:.3} });
/* 112 — Web Shooter: shoots silk that splats into impact webs on the wall */
const WALLZ=-3.9;
function webSplat(R,c,sz){ const segs=[], n=7+Math.floor(R()*4), ang=[], len=[];
  for(let i=0;i<n;i++){ ang.push(i/n*6.2832+(R()-.5)*.5); len.push(sz*(.6+R()*.6)); segs.push([[0,0],[Math.cos(ang[i])*len[i],Math.sin(ang[i])*len[i]]]); }
  for(const f of [.25,.45,.68,.88]) for(let i=0;i<n;i++){ const j=(i+1)%n; if(R()<.12) continue; const fa=f*(1+(R()-.5)*.2), fb=f*(1+(R()-.5)*.2);
    const a=[Math.cos(ang[i])*len[i]*fa,Math.sin(ang[i])*len[i]*fa], b=[Math.cos(ang[j])*len[j]*fb,Math.sin(ang[j])*len[j]*fb], m=[(a[0]+b[0])/2*.92,(a[1]+b[1])/2*.92]; segs.push([a,m],[m,b]); }
  for(let i=0;i<5;i++){ const a=R()*6.28, b=a+(R()-.5)*2, r1=sz*R(), r2=sz*R(); segs.push([[Math.cos(a)*r1,Math.sin(a)*r1],[Math.cos(b)*r2,Math.sin(b)*r2]]); }
  return segs.map(([a,b])=>[[c[0]+a[0],c[1]+a[1],WALLZ+.02],[c[0]+b[0],c[1]+b[1],WALLZ+.02]]); }
const WebShooter=quarksFX({ id:'web_shooter', name:'Web Shooter', tag:'Spider web · silk projectile + impact web',
  blurb:'Shoot silk at the wall: the line zips out, splats into an irregular impact web that springs open with overshoot, and the tether snaps loose and hangs as a swinging rope (Verlet). Tap the wall to aim; it also fires on its own.',
  fieldName:'Shooter', field:{ auto:[1.6,0,6,.05,'Auto fire (s, 0=off)'], speed:[45,5,150,1,'Line speed'], splat:[.9,.3,2.5,.01,'Impact web size'], keep:{v:8,min:1,max:20,step:1,label:'Webs kept'}, ...WEB_SILK },
  defaults:{},
  make:(P,self)=>{ self.shots=[]; self.R=WEB.rng(99); self.nextAuto=0; return QK.build([]); },
  pointer:(self,e,P)=>{ if(!e.first) return; const r=self.ray(e); if(r.rd[2]>=-1e-3) return []; const t=(WALLZ-r.ro[2])/r.rd[2], h=[r.ro[0]+r.rd[0]*t,r.ro[1]+r.rd[1]*t];
    if(Math.abs(h[0])<7&&h[1]>.1&&h[1]<5.5){ WebShooter._fire(self,P,h); } return []; },
  frame:(self,P,dt,T)=>{ if(P.auto>0&&T>self.nextAuto){ self.nextAuto=T+P.auto; const R=self.R; WebShooter._fire(self,P,[(R()-.5)*7,.8+R()*3.8]); }
    for(const s of self.shots){ const age=T-s.t0; if(age>s.tHit+.35&&!s.rope){ const V=new WEB.Verlet(), n=14; for(let k=0;k<=n;k++){ const u=k/n; V.add([s.to[0]+(s.from[0]-s.to[0])*u*.35,s.to[1]+(s.from[1]-s.to[1])*u*.35,s.to[2]+(s.from[2]-s.to[2])*u*.35],k===0); if(k) V.link(k-1,k,1.25); } s.rope=V; }
      if(s.rope) s.rope.step(Math.min(dt,.033),{g:-9.8,damp:.985,iters:8,wind:p=>[Math.sin(T*.7+p[1])*.8,0,Math.cos(T*.5)*.4]}); } },
  draw:(self,ctx,P,t)=>{ const T=self.T, o=silkOf(P), v=[], g=[];
    for(const s of self.shots){ const age=T-s.t0, fade=Math.max(0,Math.min(1,(s.life-age)/1.5)); if(fade<=0) continue; const oo={...o,alpha:o.alpha*fade};
      if(age<s.tHit){ const f=age/s.tHit, h=[s.from[0]+(s.to[0]-s.from[0])*f,s.from[1]+(s.to[1]-s.from[1])*f,s.from[2]+(s.to[2]-s.from[2])*f]; WEB.strand(v,s.from,h,P.width*3,{...oo,base:oo.base*2},ctx); QKR.quad(g,h,.12,[.8,.9,1,1],ctx); continue; }
      if(!s.rope) WEB.strand(v,s.from,s.to,P.width*2.5,oo,ctx); else { const p=s.rope.p; for(let k=1;k<p.length;k++) WEB.strand(v,p[k-1],p[k],P.width*2,oo,ctx); }
      const e=age-s.tHit, sc=e<.25?1+.25*Math.sin(e/.25*Math.PI)*(1-e/.25)-(1-Math.min(1,e/.08))*.6:1;
      for(const [a,b] of s.web){ const A=[s.to[0]+(a[0]-s.to[0])*sc,s.to[1]+(a[1]-s.to[1])*sc,a[2]], B=[s.to[0]+(b[0]-s.to[0])*sc,s.to[1]+(b[1]-s.to[1])*sc,b[2]]; WEB.strand(v,A,B,P.width*1.8,oo,ctx); }
      if(e<.2) QKR.quad(g,s.to,.6*(1-e/.2)+.1,[.7,.85,1,1-e/.2],ctx); }
    QKR.tris(v,ctx,{tex:'line',blend:2}); QKR.tris(g,ctx,{tex:'glow',blend:2}); },
  objects:()=>[{c:[0,2.8,WALLZ-.2],s:[8,2.8,.2],col:'#5a5650'}],
  presets:{ 'Web shooter':{}, 'Rapid fire':{auto:.35,keep:16}, 'Big splats':{splat:1.6,width:.006}, 'Black silk':{silkCol:'#303038',silkI:1.2,sparkle:.6,irid:0,bgTop:'#c0c8d0',bgBottom:'#e8ecef',ground:'#808890'} },
  camDist:9, camHeight:2.6, orbit:.15, autoOrbit:0, target:[0,2.2,-1], soft:.02, bgTop:'#0e1220', bgBottom:'#2a3040', ground:'#24262c', post:{bloom:.8,bloomThresh:.8,vignette:.3} });
WebShooter._fire=(self,P,h)=>{ const from=[2.2,1.1,4.2], to=[h[0],h[1],WALLZ+.02], d=Math.hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2]);
  self.shots.push({t0:self.T,from,to,tHit:d/P.speed,life:6+P.keep*1.2,web:webSplat(self.R,to,P.splat)}); while(self.shots.length>P.keep) self.shots.shift(); };

/* 113 — Net Drop: a sticky web net drops and drapes over objects */
function webNetMake(P,self){ const R=WEB.rng(Math.floor(Math.random()*1e6)), V=new WEB.Verlet(), n=P.res, h=P.size/(n-1), id=(i,j)=>i*n+j;
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) V.add([-P.size/2+j*h+(R()-.5)*h*.35,P.height+(R()-.5)*.2,-P.size/2+i*h+(R()-.5)*h*.35]);
    for(let i=0;i<n;i++) for(let j=0;j<n;j++){ if(j<n-1&&R()>P.holes) V.link(id(i,j),id(i,j+1),1.02); if(i<n-1&&R()>P.holes) V.link(id(i,j),id(i+1,j),1.02);
      if(i<n-1&&j<n-1&&R()<.18) V.link(id(i,j),id(i+1,j+1),1.05); if(i<n-1&&j>0&&R()<.1) V.link(id(i,j),id(i+1,j-1),1.05); }
    self.net=V; self.t0=null; self.col=WEB.collider(NET_OBJ,0,.02); return QK.build([]); }

const NET_OBJ=[{c:[-1,.85,.2],r:.85},{c:[1.25,.6,-.3],s:[.6,.6,.6]}];
const WebNet=quarksFX({ id:'web_net', name:'Net Drop', tag:'Spider web · Verlet cloth net with sticky contacts',
  blurb:'A web net falls from above and drapes over a sphere and a crate: a Verlet net (irregular knots, random holes and cross-strands) with sphere / box / ground collisions and sticky contacts, so it clings where it lands. Tap to drop again.',
  fieldName:'Net', field:{ res:{v:24,min:8,max:40,step:1,label:'Net resolution',rebuild:1}, size:{v:5,min:2,max:9,step:.1,label:'Net size',rebuild:1}, height:{v:4.5,min:2,max:9,step:.1,label:'Drop height',rebuild:1},
    holes:{v:.08,min:0,max:.5,step:.01,label:'Holes',rebuild:1}, sticky:[.7,0,1,.01,'Stickiness'], cycle:[8,2,30,.5,'Re-drop (s)'], ...WEB_SILK },
  make:(P,self)=>webNetMake(P,self),
  pointer:(self,e,P)=>{ if(e.first){ self.world=webNetMake(P,self); return []; } },
  frame:(self,P,dt,T)=>{ if(self.t0==null||self.t0>T) self.t0=T; if(T-self.t0>P.cycle){ self.world=webNetMake(P,self); return; } const h=Math.min(dt,.033)/2; for(let k=0;k<2;k++) self.net.step(h,{g:-9.8,damp:.992,iters:5,collide:self.col,sticky:P.sticky}); },
  draw:(self,ctx,P)=>{ const V=self.net, v=[], o=silkOf(P); for(const s of V.st) if(s.on) WEB.strand(v,V.p[s.i],V.p[s.j],P.width*1.6,o,ctx); QKR.tris(v,ctx,{tex:'line',blend:2}); },
  objects:()=>NET_OBJ.map((o,i)=>({...o,col:i?'#6a5038':'#3a4a60'})),
  presets:{ 'Net drop':{}, 'Fine silk':{res:36,width:.002,holes:.03}, 'Torn net':{holes:.3,res:20}, 'Huge net':{size:8,res:34,height:6}, 'Slippery':{sticky:.05} },
  camDist:8.5, camHeight:4, orbit:.6, autoOrbit:.03, target:[0,1,0], soft:.02, bgTop:'#141824', bgBottom:'#3a4050', ground:'#2a2c30', post:{bloom:.7,bloomThresh:.85,vignette:.3} });

/* 114 — Cobweb Corner: dusty tangled sheet webs in a room corner */
const CW={ w:-3, c:-3, ceil:4 };
const WebCobweb=quarksFX({ id:'web_cobweb', name:'Cobweb Corner', tag:'Spider web · tangled sheet webs, dust, draft',
  blurb:'Old cobwebs in a room corner: a hazy sheet of hundreds of sagging strands between the walls and ceiling, a second tangle hanging off a crate, dust clumps caught in the silk, broken strands swaying in a draft (Verlet) and dust motes drifting in the light.',
  fieldName:'Cobweb', field:{ density:{v:220,min:40,max:600,step:10,label:'Strands',rebuild:1}, reach:{v:2,min:.6,max:3.5,step:.05,label:'Corner reach',rebuild:1}, sag:[.25,0,1,.01,'Sag'],
    draft:[1,0,4,.05,'Draft'], dust:[.6,0,2,.01,'Dust clumps'], motes:{v:60,min:0,max:300,step:5,label:'Dust motes',rebuild:1}, ...WEB_SILK },
  defaults:{},
  make:(P,self)=>{ const R=WEB.rng(1234), pts=[];
    const onSurf=k=>{ const r=P.reach*Math.pow(R(),1.4)+.05, a=R()*Math.PI/2, u=Math.cos(a)*r, v=Math.sin(a)*r;
      return k===0?[CW.w+u,CW.ceil-v,CW.c+.002]:k===1?[CW.w+.002,CW.ceil-v,CW.c+u]:[CW.w+u,CW.ceil-.002,CW.c+v]; };
    const strands=[]; for(let i=0;i<P.density;i++){ const k1=Math.floor(R()*3), k2=(k1+1+Math.floor(R()*2))%3; const a=onSurf(k1), b=onSurf(k2); strands.push({a,b,s:.6+R()*.8,dust:R()}); }
    const crate={c:[1.3,.6,-1.9],s:[.6,.6,.6]}; for(let i=0;i<Math.round(P.density*.25);i++){ const top=[crate.c[0]+(R()-.5)*1.1,1.21,crate.c[2]+(R()-.5)*1.1];
      const b=R()<.5?[crate.c[0]+(R()-.5)*2.4,0,crate.c[2]+.6+R()*.9]:[crate.c[0]+(R()-.5)*1.6,.3+R()*1.6,CW.c+.002]; strands.push({a:top,b,s:.5+R(),dust:R()}); }
    const ropes=[]; for(let i=0;i<9;i++){ const V=new WEB.Verlet(), a=onSurf(2), n=10, L=.6+R()*1.2; for(let k=0;k<=n;k++){ V.add([a[0],a[1]-L*k/n,a[2]],k===0); if(k) V.link(k-1,k); } ropes.push(V); }
    self.cw={strands,ropes,crate};
    return QK.build(P.motes>0?[{pos:[-1.5,2.2,-1.5],ps:QJ.ps({startLife:QJ.I(6,10),startSpeed:QJ.I(.02,.08),startSize:QJ.I(.01,.025),emissionOverTime:QJ.K(P.motes/8),shape:{type:'sphere',radius:1.6},startColor:QJ.CC(1,.92,.8,.6),
      mat:{tex:'glow',blend:2},prewarm:true,behaviors:[{type:'Noise',frequency:QJ.K(.3),power:QJ.K(.3)},{type:'ColorOverLife',color:QJ.G([[[1,1,1],0],[[1,1,1],1]],[[0,0],[1,.2],[1,.8],[0,1]])}]})}]:[]); },
  frame:(self,P,dt,T)=>{ for(const V of self.cw.ropes) V.step(Math.min(dt,.033),{g:-2,damp:.97,iters:6,wind:p=>[P.draft*(.8+Math.sin(T*.9+p[1]*2))*1.5,0,P.draft*Math.sin(T*.6+p[0])]}); },
  draw:(self,ctx,P)=>{ const v=[], d=[], o=silkOf(P), T=self.T;
    for(const s of self.cw.strands){ const a=s.a, b=s.b, L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]), n=5, sw=P.draft*.03*Math.sin(T*1.3+a[0]*3+b[2]*2); let prev=a;
      for(let k=1;k<=n;k++){ const u=k/n, sg=Math.sin(Math.PI*u)*P.sag*L*.18*s.s, q=[a[0]+(b[0]-a[0])*u+sw*Math.sin(Math.PI*u),a[1]+(b[1]-a[1])*u-sg,a[2]+(b[2]-a[2])*u+sw*.6*Math.sin(Math.PI*u)];
        WEB.strand(v,prev,q,P.width,o,ctx); if(k===3&&s.dust<P.dust*.25) d.push([q,.05+.1*s.dust/(P.dust*.25+1e-3)]); prev=q; } }
    for(const V of self.cw.ropes) for(let k=1;k<V.p.length;k++) WEB.strand(v,V.p[k-1],V.p[k],P.width*1.3,o,ctx);
    QKR.tris(v,ctx,{tex:'line',blend:2}); if(d.length){ const q=[]; d.forEach(([p,sz])=>QKR.quad(q,p,sz,[.55,.52,.48,.55],ctx,p[0]*7)); QKR.tris(q,ctx,{tex:'bmist',blend:1}); } },
  objects:()=>[{c:[0,2,CW.c-.1],s:[6,2.2,.1],col:'#4a4038'},{c:[CW.w-.1,2,0],s:[.1,2.2,6],col:'#423830'},{c:[0,CW.ceil+.1,0],s:[6,.1,6],col:'#3a3029'},{c:[1.3,.6,-1.9],s:[.6,.6,.6],col:'#5a4430'}],
  presets:{ 'Cobweb corner':{}, 'Haunted':{density:480,dust:1.4,silkI:.5,sparkle:.6,bgTop:'#0a0c10',bgBottom:'#181a20',ground:'#1a1814',motes:150}, 'Light draft':{draft:.4},
    'Windy':{draft:3.2}, 'Fresh silk':{dust:0,irid:.7,sparkle:2.4,silkI:.2} },
  camDist:6.5, camHeight:2.2, orbit:.75, autoOrbit:0, target:[-1.4,2.2,-1.4], soft:.02, bgTop:'#141210', bgBottom:'#2a2620', ground:'#2a241e', post:{bloom:.6,bloomThresh:.9,vignette:.45} });

/* 115 — Tear the Web: drag to cut strands of a tensioned web */
function webTearMake(P,self){ const W=WEB.orb({seed:Math.floor(Math.random()*1e6),cx:0,cy:2.3,R:1.75,radials:P.radials,turns:P.turns,xL:-3.07,xR:3.07,yG:0,yT:null,postH:4.35});
    const V=new WEB.Verlet(), key=new Map(), node=(p,pin)=>{ const k=p[0].toFixed(4)+','+p[1].toFixed(4); if(!key.has(k)) key.set(k,V.add([p[0],p[1],0],pin)); return key.get(k); };
    const hub=node([W.cx,W.cy]), onR=W.ang.map(()=>[]), ends=[];
    for(const s of W.segs){ if(s.k==='anchor'){ V.link(node(s.a,true),node(s.b),P.tension); } else if(s.k==='frame'){ /* split later */ }
      else if(s.k==='hub'||s.k==='spiral'){ const a=node(s.a), b=node(s.b); V.link(a,b,P.tension); onR[s.ri].push([s.f,b]); } }
    W.ang.forEach((a,i)=>{ const e=node([W.cx+Math.cos(a)*W.len[i],W.cy+Math.sin(a)*W.len[i]]); ends.push(e); const L=onR[i].sort((x,y)=>x[0]-y[0]); let prev=hub; for(const [,n] of L){ if(n!==prev) V.link(prev,n,P.tension); prev=n; } V.link(prev,e,P.tension); });
    for(let k=0;k<6;k++){ const a=W.F[k], b=W.F[(k+1)%6], e=[b[0]-a[0],b[1]-a[1]], ee=e[0]*e[0]+e[1]*e[1], on=[];
      ends.forEach(n=>{ const p=V.p[n], u=((p[0]-a[0])*e[0]+(p[1]-a[1])*e[1])/ee, d=Math.abs((p[0]-a[0])*e[1]-(p[1]-a[1])*e[0])/Math.sqrt(ee); if(u>-.01&&u<1.01&&d<.02) on.push([u,n]); });
      on.sort((x,y)=>x[0]-y[0]); let prev=node(a); for(const [,n] of on){ V.link(prev,n,P.tension); prev=n; } V.link(prev,node(b),P.tension); }
    self.tw=V; self.cuts=0; return QK.build([]); }

const WebTear=quarksFX({ id:'web_tear', name:'Tear the Web', tag:'Spider web · tensioned Verlet web, drag to cut',
  blurb:'A finished orb web simulated as a pre-tensioned Verlet mesh (radials, spiral, frame, anchors). Drag across it to slice strands — cut threads recoil, the web sags and tears open, loose pieces dangle. Tap without dragging to grow a fresh web.',
  fieldName:'Web', field:{ radials:{v:24,min:8,max:48,step:1,label:'Radials',rebuild:1}, turns:{v:18,min:5,max:40,step:1,label:'Spiral turns',rebuild:1}, tension:[.96,.85,1,.005,'Pre-tension'],
    gravity:[2.5,0,10,.1,'Gravity'], wind:[.6,0,4,.05,'Breeze'], ...WEB_SILK },
  make:(P,self)=>webTearMake(P,self),
  pointer:(self,e,P)=>{ if(e.first){ self.drag=0; self.last=[e.x,e.y]; return []; } const a=self.last, b=[e.x,e.y]; self.drag+=Math.hypot(b[0]-a[0],b[1]-a[1]); self.last=b;
    const V=self.tw; for(const s of V.st){ if(!s.on) continue; const p=WEB.proj(self.VP,V.p[s.i]), q=WEB.proj(self.VP,V.p[s.j]); if(p&&q&&WEB.segX(a,b,p,q)){ s.on=false; self.cuts++; } } return []; },
  pointerUp:(self,e,P)=>{ if((self.drag||0)<.01) self.world=webTearMake(P,self); },
  frame:(self,P,dt,T)=>{ const h=Math.min(dt,.033)/2; for(let k=0;k<2;k++) self.tw.step(h,{g:-P.gravity,damp:.985,iters:10,stiff:.9,wind:p=>[0,0,P.wind*(Math.sin(T*1.2+p[0]*.6)+.4*Math.sin(T*3.1+p[1]*2))*2.5]}); },
  draw:(self,ctx,P)=>{ const V=self.tw, v=[], o=silkOf(P); for(const s of V.st) if(s.on) WEB.strand(v,V.p[s.i],V.p[s.j],P.width*1.3,o,ctx); QKR.tris(v,ctx,{tex:'line',blend:2}); },
  objects:()=>[{c:[-3.15,2.2,0],s:[.08,2.2,.08],col:'#4a3826'},{c:[3.15,2.2,0],s:[.08,2.2,.08],col:'#4a3826'}],
  presets:{ 'Tear the web':{}, 'Heavy':{gravity:7,tension:.99}, 'Slack web':{tension:1,gravity:1.2}, 'Stormy':{wind:3}, 'Dense':{radials:40,turns:32,width:.0025} },
  camDist:6.2, camHeight:2.4, orbit:.08, autoOrbit:0, target:[0,2.2,0], soft:.02, bgTop:'#101626', bgBottom:'#3a3244', ground:'#22242a', post:{bloom:.8,bloomThresh:.85,vignette:.3} });

/* 116 — Webbed: full-body cocoon (objectFX) */
const Webbed = objectFX({ id:'webbed', name:'Webbed', tag:'Full-body silk cocoon · game VFX',
  blurb:'The subject gets wrapped in spider silk: anchor lines shoot out to the floor and ceiling, crossing helical threads spiral up the body from the feet, thickening into a full cocoon with a silky sheen, then it resets. Works on Figure / Orb / Ring / Crate.',
  fieldName:'Silk',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.5,.05,3,.01,'Speed'], progress:[.6,0,1,.005,'Progress (manual)'],
    dens:[9,2,30,.1,'Thread density'], thw:[.09,.01,.3,.005,'Thread width'], loose:[1,0,3,.05,'Loose strands'], anch:[8,0,10,1,'Anchor lines'], sheen:[1,0,4,.05,'Sheen'], silkCol:'#eef0f2' },
  glsl:OBJX+`uniform float uProg,uDens,uThW,uSheen,uAnch,uLoose; uniform vec3 uSilk,uBase;
    float wrapH(vec3 q){ return wy(q)+(fbm(q*3.,3)-.5)*.2; }
    float thr(vec3 q,float d,float w){ float a=atan(q.z,q.x)/6.2832, y=q.y*d;
      float t1=abs(fract(y+a*3.+noise(q*4.)*.6)-.5), t2=abs(fract(y*1.3-a*4.+noise(q*5.+3.)*.6)-.5), t3=abs(fract(y*.7+a*7.+noise(q*3.+7.)*.8)-.5);
      return max(max(1.-smoothstep(0.,w,t1),1.-smoothstep(0.,w*.8,t2)),.6*(1.-smoothstep(0.,w*1.2,t3))); }
    bool keep(vec3 q){ return true; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float cov=uProg*1.2-wrapH(q), dif=max(dot(n,uLight),0.)*.8+.15, fr=pow(1.-abs(dot(n,rd)),2.);
      vec3 h=normalize(uLight-rd); float sp=pow(max(dot(n,h),0.),40.)*uSheen*.6; vec3 c=uBase*dif; float th=thr(q,uDens,uThW);
      if(cov>0.){ float dn=smoothstep(0.,.3,cov); vec3 sk=uSilk*(dif*.8+.28)+fr*uSilk*.45+sp;
        c=mix(c,sk*(.78+.3*th),mix(th*.95,1.,dn*.9)); c+=uSilk*th*.18*(1.-dn)*uSheen; }
      else { float nr=smoothstep(-.35*uLoose-.01,0.,cov), l=thr(q*vec3(1.,.4,1.),uDens*.45,uThW*.6); c=mix(c,uSilk*(dif*.9+.3)+sp,l*nr*.92); }
      return vec4(c,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ vec3 acc=vec3(0.); for(int i=0;i<10;i++){ float fi=float(i); if(fi>=uAnch) break; if(mod(fi,2.)>.5) continue;
        float gg=clamp((uProg-fi/max(uAnch,1.)*.7)*4.,0.,1.); if(gg<1.) continue; vec3 r=h3(fi,9.,2.); float a=r.x*6.2832, rr=(1.2+r.y*1.2)*uScale; float d=length(g.xz-vec2(cos(a),sin(a))*rr); acc+=uSilk*exp(-d*d*900.)*.5; }
      return c*(1.-.35*smoothstep(1.2,.2,length(g.xz)))+acc; }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ vec3 acc=vec3(0.);
      for(int i=0;i<10;i++){ float fi=float(i); if(fi>=uAnch) break; float gg=clamp((uProg-fi/max(uAnch,1.)*.7)*4.,0.,1.); if(gg<=0.) continue;
        vec3 A=toWorld(bodyPt(h3(fi,3.,5.))), r=h3(fi,9.,2.), B; float a=r.x*6.2832;
        if(mod(fi,2.)<.5){ float rr=(1.2+r.y*1.2)*uScale; B=vec3(cos(a)*rr,0.,sin(a)*rr); } else B=vec3(cos(a)*1.1,5.,sin(a)*1.1);
        B=mix(A,B,gg); float tr,sp; float d=segRay(ro,rd,A,B,tr,sp), w=.0016*tr; if(tr>tH) continue;
        vec3 T=normalize(B-A), H=normalize(uLight-rd); float tc=dot(T,H), gl=pow(sqrt(max(0.,1.-tc*tc)),60.);
        acc+=uSilk*exp(-d*d/(w*w))*(.45+gl*2.5*uSheen); }
      return c+acc; }`,
  uniforms:(P,t)=>({uProg:P.anim==='Loop'?Math.min(1,loopS(t,P)*1.35):P.progress,uDens:P.dens,uThW:P.thw,uSheen:P.sheen,uAnch:P.anch,uLoose:P.loose,uSilk:hex2lin(P.silkCol)}),
  defaults:{spin:.15,base:'#8a7a6a'},
  presets:{ 'Cocoon':{}, 'Spider-hero webbed':{silkCol:'#f4f6ff',dens:5,thw:.14,anch:10,loose:2}, 'Black widow':{silkCol:'#26222a',sheen:2.5,base:'#a03030'},
    'Mummy silk':{silkCol:'#d8c8a0',dens:14,thw:.06,sheen:.4}, 'Cocooned orb':{shape:'Orb',dens:7}, 'Wrapped crate':{shape:'Crate',dens:12,spin:.05} } });
