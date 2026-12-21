/* =====================================================================
   three-particles — native player for @newkrok/three-particles v3.0.0
   (MIT, © 2021 Istvan Krisztian Somoracz, github.com/NewKrok/three-particles)
   Plays the library's own particle-system configs: the 53 upstream examples
   (examples/examples-data.js) and their 31 textures are embedded verbatim
   (tp_data.js). No three.js / library code at runtime — the simulation below
   re-implements, step for step, three-particles.ts (normalisation by deepMerge,
   emission by rate + bursts, free-list slots, sub-emitters on death),
   three-particles-utils.ts (sphere / cone / box / circle / rectangle shape
   emitters, value + Bézier evaluation), -modifiers.ts (orbital velocity,
   size / opacity / colour curves, rotation, FBM noise from three-noise),
   -forces.ts and -collision.ts, and the trail-ribbon builder (history ring,
   Catmull-Rom smoothing, min-vertex distance, max-time fade, ribbon mode).
   The 25K–350K examples run on a GPU path mirroring the WebGPU compute
   backend (webgpu/compute-modifiers.ts + tsl-noise.ts simplex noise).
   Rendering mirrors the library shaders: the point-sprite size rule
   (size·100/dist px at the demo's 440-px card), circular clip after rotation,
   sprite-sheet frames, background-colour discard, lit mesh particles and the
   camera-facing trail ribbon. The demo writes linear values to an sRGB canvas
   and blends in display space; we reproduce that in a display-space layer and
   hand FX Lab's linear pipeline pow(layer, 2.2) (tone map 'None' by default).
   ===================================================================== */
const TPX=(()=>{
  /* ---------------- config normalisation (ObjectUtils.deepMerge semantics) ---------------- */
  const CRV=(a,b)=>({type:'BEZIER',scale:1,bezierPoints:[{x:0,y:a,percentage:0},{x:1,y:b,percentage:1}]});
  const DEF={ transform:{position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1}}, duration:5, looping:true, startDelay:0,
    startLifetime:5, startSpeed:1, startSize:1, startOpacity:1, startRotation:0, startColor:{min:{r:1,g:1,b:1},max:{r:1,g:1,b:1}},
    gravity:0, simulationSpace:'LOCAL', simulationBackend:'AUTO', maxParticles:100, emission:{rateOverTime:10,rateOverDistance:0,bursts:[]},
    shape:{shape:'SPHERE',sphere:{radius:1,radiusThickness:1,arc:360},cone:{angle:25,radius:1,radiusThickness:1,arc:360},circle:{radius:1,radiusThickness:1,arc:360},
      rectangle:{rotation:{x:0,y:0},scale:{x:1,y:1}},box:{scale:{x:1,y:1,z:1},emitFrom:'VOLUME'}},
    renderer:{blending:'THREE.NormalBlending',discardBackgroundColor:false,backgroundColorTolerance:1,backgroundColor:{r:1,g:1,b:1},transparent:true,depthTest:true,depthWrite:false,softParticles:{enabled:false,intensity:1}},
    velocityOverLifetime:{isActive:false,linear:{x:0,y:0,z:0},orbital:{x:0,y:0,z:0}},
    sizeOverLifetime:{isActive:false,lifetimeCurve:CRV(0,1)}, colorOverLifetime:{isActive:false,r:CRV(1,1),g:CRV(1,1),b:CRV(1,1)},
    opacityOverLifetime:{isActive:false,lifetimeCurve:CRV(0,1)}, rotationOverLifetime:{isActive:false,min:0,max:0},
    noise:{isActive:false,useRandomOffset:false,strength:1,frequency:.5,octaves:1,positionAmount:1,rotationAmount:0,sizeAmount:0},
    textureSheetAnimation:{tiles:{x:1,y:1},timeMode:'LIFETIME',fps:30,startFrame:0}, forceFields:[], collisionPlanes:[] };
  const merge=(A,B)=>{ const r={}; for(const k of new Set([...Object.keys(A||{}),...Object.keys(B||{})])){ const a=A?.[k], b=B?.[k];
    if(typeof a==='object'&&a&&b&&!Array.isArray(a)) r[k]=merge(a,b); else r[k]=b===0?0:b===false?false:(b||a); } return r; };
  const clone=o=>JSON.parse(JSON.stringify(o));

  /* ---------------- values + Bézier curves (three-particles-bezier.ts) ---------------- */
  const nCr=(n,k)=>{ let z=1; for(let i=1;i<=k;i++) z*=(n+1-i)/i; return z; };
  const BZ=new WeakMap();
  const bezier=pts=>{ let f=BZ.get(pts); if(f) return f; const L=pts.length;
    f=p=>{ if(p<0) return pts[0].y; if(p>1) return pts[L-1].y; let s=0, e=L-1;
      for(let i=0;i<L;i++){ const q=pts[i]; if(p<(q.percentage??0)){ e=i; break; } else if(q.percentage!==undefined) s=i; }
      const n=e-s, c=(p-(pts[s].percentage??0))/((pts[e].percentage??1)-(pts[s].percentage??0)); let v=0;
      for(let i=0;i<=n;i++) v+=nCr(n,i)*Math.pow(1-c,n-i)*Math.pow(c,i)*pts[s+i].y; return v; };
    BZ.set(pts,f); return f; };
  const curveFn=c=>{ const f=bezier(c.bezierPoints), s=c.scale??1; return s===1?f:(t=>f(t)*s); };
  const isRange=v=>v&&typeof v==='object'&&'min' in v&&'max' in v;
  const val=(v,t=0)=>{ if(typeof v==='number') return v; if(isRange(v)){ if(v.min===v.max) return v.min??0; const a=v.min??0, b=v.max??1; return a+Math.random()*(b-a); }
    return bezier(v.bezierPoints)(t)*(v.scale??1); };
  const s2l=c=>c<=.04045?c*.0773993808:Math.pow(c*.9478672986+.0521327014,2.4);

  /* ---------------- three-noise Perlin + FBM (CPU noise path) ---------------- */
  const PERM=[151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180];
  const GRD=[1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
  const fade=t=>t*t*t*(t*(t*6-15)+10), lerp=(a,b,t)=>(1-t)*a+t*b;
  function perlin(seed){ const perm=new Uint16Array(512), gx=new Float32Array(512), gy=new Float32Array(512), gz=new Float32Array(512);
    if(!seed) seed=1; seed=Math.floor(seed*65536); if(seed<256) seed|=seed<<8;
    for(let i=0;i<256;i++){ const v=(i&1)?PERM[i]^(seed&255):PERM[i]^((seed>>8)&255); perm[i]=perm[i+256]=v; const g=(v%12)*3; gx[i]=gx[i+256]=GRD[g]; gy[i]=gy[i+256]=GRD[g+1]; gz[i]=gz[i+256]=GRD[g+2]; }
    const D=(X,Y,Z,x,y,z)=>{ const i=X+perm[Y+perm[Z]]; return gx[i]*x+gy[i]*y+gz[i]*z; };
    return (x,y,z)=>{ let X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z); x-=X; y-=Y; z-=Z; X&=255; Y&=255; Z&=255;
      const u=fade(x), v=fade(y), w=fade(z);
      return lerp(lerp(lerp(D(X,Y,Z,x,y,z),D(X+1,Y,Z,x-1,y,z),u),lerp(D(X,Y,Z+1,x,y,z-1),D(X+1,Y,Z+1,x-1,y,z-1),u),w),
                  lerp(lerp(D(X,Y+1,Z,x,y-1,z),D(X+1,Y+1,Z,x-1,y-1,z),u),lerp(D(X,Y+1,Z+1,x,y-1,z-1),D(X+1,Y+1,Z+1,x-1,y-1,z-1),u),w),v); }; }
  function fbm(seed,scale,oct){ const P=perlin(seed); scale=scale||1; oct=oct||6;
    return (x,y,z)=>{ let r=0,a=1,f=1,m=1; for(let o=0;o<oct;o++){ r+=P(x*scale*f,y*scale*f,z*scale*f)*a; f*=2; a*=.5; m+=a; } return r/m; }; }

  /* ---------------- small quaternion / matrix helpers ---------------- */
  const qEuler=(x,y,z)=>{ const c1=Math.cos(x/2),c2=Math.cos(y/2),c3=Math.cos(z/2),s1=Math.sin(x/2),s2=Math.sin(y/2),s3=Math.sin(z/2);
    return [s1*c2*c3+c1*s2*s3, c1*s2*c3-s1*c2*s3, c1*c2*s3+s1*s2*c3, c1*c2*c3-s1*s2*s3]; };
  const qApply=(q,a,i)=>{ const x=a[i],y=a[i+1],z=a[i+2], tx=2*(q[1]*z-q[2]*y), ty=2*(q[2]*x-q[0]*z), tz=2*(q[0]*y-q[1]*x);
    a[i]=x+q[3]*tx+q[1]*tz-q[2]*ty; a[i+1]=y+q[3]*ty+q[2]*tx-q[0]*tz; a[i+2]=z+q[3]*tz+q[0]*ty-q[1]*tx; };
  const qInv=q=>[-q[0],-q[1],-q[2],q[3]];
  const compose=(p,q,s)=>{ const [x,y,z,w]=q, x2=x+x,y2=y+y,z2=z+z, xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
    return new Float32Array([(1-(yy+zz))*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0, (xy-wz)*s[1],(1-(xx+zz))*s[1],(yz+wx)*s[1],0, (xz+wy)*s[2],(yz-wx)*s[2],(1-(xx+yy))*s[2],0, p[0],p[1],p[2],1]); };
  const R=Math.random, D2R=Math.PI/180;

  /* ---------------- shape emitters (three-particles-utils.ts) ---------------- */
  const T3=[0,0,0];
  function shapePosVel(sh,q,speed,P,i,V){ let x=0,y=0,z=0;
    switch(sh.shape){
      case 'SPHERE':{ const s=sh.sphere, u=R()*(s.arc/360), v=R(), rr=R(), th=2*Math.PI*u, ph=Math.acos(2*v-1), sp=Math.sin(ph), dx=sp*Math.cos(th), dy=sp*Math.sin(th), dz=Math.cos(ph), nt=1-s.radiusThickness;
        P[i]=s.radius*nt*dx+s.radius*s.radiusThickness*rr*dx; P[i+1]=s.radius*nt*dy+s.radius*s.radiusThickness*rr*dy; P[i+2]=s.radius*nt*dz+s.radius*s.radiusThickness*rr*dz; qApply(q,P,i);
        const k=1/Math.hypot(P[i],P[i+1],P[i+2]); V[i]=P[i]*k*speed; V[i+1]=P[i+1]*k*speed; V[i+2]=P[i+2]*k*speed; qApply(q,V,i); return; }
      case 'CONE':{ const s=sh.cone, th=2*Math.PI*R()*(s.arc/360), rr=R(), dx=Math.cos(th), dy=Math.sin(th), nt=1-s.radiusThickness;
        P[i]=s.radius*nt*dx+s.radius*s.radiusThickness*rr*dx; P[i+1]=s.radius*nt*dy+s.radius*s.radiusThickness*rr*dy; P[i+2]=0; qApply(q,P,i);
        const L=Math.hypot(P[i],P[i+1],P[i+2]), na=Math.abs(L/s.radius*(s.angle??90)*D2R), sn=Math.sin(na), k=1/L;
        V[i]=P[i]*sn*k*speed; V[i+1]=P[i+1]*sn*k*speed; V[i+2]=Math.cos(na)*speed; qApply(q,V,i); return; }
      case 'BOX':{ const b=sh.box, S=b.scale, r=[0,0,0];
        if(b.emitFrom==='SHELL'){ const side=Math.floor(R()*6), ax=side%3; r[ax]=side>2?1:0; r[(ax+1)%3]=R(); r[(ax+2)%3]=R(); }
        else if(b.emitFrom==='EDGE'){ const side=Math.floor(R()*6), ax=side%3, e=Math.floor(R()*4); r[ax]=side>2?1:0; r[(ax+1)%3]=e<2?R():e-2; r[(ax+2)%3]=e<2?e:R(); }
        else { r[0]=R(); r[1]=R(); r[2]=R(); }
        P[i]=r[0]*S.x-S.x/2; P[i+1]=r[1]*S.y-S.y/2; P[i+2]=r[2]*S.z-S.z/2; qApply(q,P,i); V[i]=0; V[i+1]=0; V[i+2]=speed; qApply(q,V,i); return; }
      case 'CIRCLE':{ const s=sh.circle, th=2*Math.PI*R()*(s.arc/360), rr=R(), dx=Math.cos(th), dy=Math.sin(th), nt=1-s.radiusThickness;
        P[i]=s.radius*nt*dx+s.radius*s.radiusThickness*rr*dx; P[i+1]=s.radius*nt*dy+s.radius*s.radiusThickness*rr*dy; P[i+2]=0; qApply(q,P,i);
        const k=1/Math.hypot(P[i],P[i+1],P[i+2]); V[i]=P[i]*k*speed; V[i+1]=P[i+1]*k*speed; V[i+2]=0; qApply(q,V,i); return; }
      case 'RECTANGLE':{ const s=sh.rectangle, xo=R()*s.scale.x-s.scale.x/2, yo=R()*s.scale.y-s.scale.y/2, rx=s.rotation.x*D2R, ry=s.rotation.y*D2R;
        P[i]=xo*Math.cos(ry); P[i+1]=yo*Math.cos(rx); P[i+2]=xo*Math.sin(ry)-yo*Math.sin(rx); qApply(q,P,i); V[i]=0; V[i+1]=0; V[i+2]=speed; qApply(q,V,i); return; }
    } }

  const catmull=(o,k,a,b,c,d,t)=>{ const t2=t*t,t3=t2*t; for(let j=0;j<3;j++) o[k+j]=.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(-a[j]+3*b[j]-3*c[j]+d[j])*t3); };

  /* =====================================================================
     TPSys — one particle system (CPU path). Positions live in the system's
     simulation space (LOCAL: under the object transform M; WORLD: world).
     ===================================================================== */
  class TPSys{
    constructor(raw,now,o={}){ const C=this.C=merge(DEF,raw); this.o=o; this.tex=o.tex||null; this.meshType=o.meshType||null;
      const N=this.N=Math.max(1,Math.floor(C.maxParticles)); this.type=C.renderer.rendererType||'POINTS';
      const tr=C.transform, q=qEuler(tr.rotation.x*D2R,tr.rotation.y*D2R,tr.rotation.z*D2R), sc=[tr.scale.x,tr.scale.y,tr.scale.z], ps=[tr.position.x,tr.position.y,tr.position.z];
      this.world=C.simulationSpace==='WORLD'; this.objM=compose(ps,q,sc); this.q=q; this.scale=sc; this.wpos=ps;
      this.M=this.world?compose([0,0,0],[0,0,0,1],[1,1,1]):this.objM; this.wq=this.world?q:[0,0,0,1];
      /* gravity in simulation space (LOCAL: inverse world rotation, divided by world scale) */
      const g=[0,C.gravity,0]; if(!this.world){ qApply(qInv(q),g,0); g[0]/=sc[0]||1; g[1]/=sc[1]||1; g[2]/=sc[2]||1; } this.g=g;
      const toLocal=(p)=>{ if(this.world) return p.slice(); const v=[p[0]-ps[0],p[1]-ps[1],p[2]-ps[2]]; qApply(qInv(q),v,0); return [v[0]/sc[0],v[1]/sc[1],v[2]/sc[2]]; };
      const dirLocal=(d)=>{ const v=d.slice(); if(!this.world) qApply(qInv(q),v,0); return v; };
      const v3=(p,d)=>p?[p.x??d[0],p.y??d[1],p.z??d[2]]:d.slice(), nrm=a=>{ const l=Math.hypot(...a)||1; return a.map(x=>x/l); };
      this.ff=(C.forceFields||[]).map(f=>({on:f.isActive??true,type:f.type??'POINT',pos:toLocal(v3(f.position,[0,0,0])),dir:dirLocal(nrm(v3(f.direction,[0,1,0]))),str:f.strength??1,range:Math.max(0,f.range??Infinity),fall:f.falloff??'LINEAR'}));
      this.cp=(C.collisionPlanes||[]).map(c=>({on:c.isActive??true,pos:toLocal(v3(c.position,[0,0,0])),n:dirLocal(nrm(v3(c.normal,[0,1,0]))),mode:c.mode??'KILL',damp:Math.max(0,Math.min(1,c.dampen??.5)),loss:Math.max(0,Math.min(1,c.lifetimeLoss??0))}));
      /* per-particle state */
      this.pos=new Float32Array(N*3); this.vel=new Float32Array(N*3); this.sp=new Float32Array(N*3); this.act=new Uint8Array(N); this.ct=new Float64Array(N);
      this.sl=new Float32Array(N); this.lt=new Float32Array(N); this.size=new Float32Array(N); this.ssize=new Float32Array(N); this.a=new Float32Array(N); this.sop=new Float32Array(N);
      this.col=new Float32Array(N*3); this.scol=new Float32Array(N*3); this.rot=new Float32Array(N); this.frame=new Float32Array(N);
      const rl=C.rotationOverLifetime; this.rotSpd=rl.isActive?Float32Array.from({length:N},()=>rl.min+R()*(rl.max-rl.min)):null;
      const vo=C.velocityOverLifetime; this.orb=vo.isActive&&(vo.orbital.x||vo.orbital.y||vo.orbital.z)?{spd:new Float32Array(N*3),off:new Float32Array(N*3),cfg:vo.orbital}:null;
      this.lin=vo.isActive&&(vo.linear.x||vo.linear.y||vo.linear.z)?{spd:new Float32Array(N*3),cfg:vo.linear}:null;
      const nz=C.noise; this.nz=nz.isActive?{f:fbm(R(),nz.frequency,nz.octaves),str:nz.strength,pow:.15*nz.strength,pa:nz.positionAmount,ra:nz.rotationAmount,sa:nz.sizeAmount,off:nz.useRandomOffset?new Float32Array(N):null}:null;
      this.szC=C.sizeOverLifetime.isActive?curveFn(C.sizeOverLifetime.lifetimeCurve):null; this.opC=C.opacityOverLifetime.isActive?curveFn(C.opacityOverLifetime.lifetimeCurve):null;
      const co=C.colorOverLifetime; this.cC=co.isActive?[curveFn(co.r),curveFn(co.g),curveFn(co.b)]:null;
      this.free=Array.from({length:N},(_,i)=>N-1-i);
      this.creation=now+val(C.startDelay)*1000; this.lastEmit=this.creation; this.dur=C.duration*1000; this.nlp=0; this.alive=0;
      this.bursts=(C.emission.bursts||[]).map(()=>({n:0,last:0,pass:false}));
      /* trails */
      if(this.type==='TRAIL'){ const t=C.renderer.trail||{}, dc=CRV(1,0), tc=c=>c?(c.type?c:{type:'BEZIER',...c}):dc;
        const L=this.TL=t.length??20; this.trail={L,width:t.width??1,wC:bezier(tc(t.widthOverTrail).bezierPoints),oC:bezier(tc(t.opacityOverTrail).bezierPoints),
          cC:t.colorOverTrail?.isActive?[tc(t.colorOverTrail.r),tc(t.colorOverTrail.g),tc(t.colorOverTrail.b)].map(c=>bezier(c.bezierPoints)):null,
          minD:t.minVertexDistance??0,maxT:t.maxTime??0,smooth:t.smoothing??false,sub:t.smoothingSubdivisions??3,ribbon:t.ribbonId!==undefined};
        this.hist=new Float32Array(N*L*3); this.hIdx=new Uint16Array(N); this.hCnt=new Uint16Array(N); this.hT=this.trail.maxT>0?new Float64Array(N*L):null; this.lastS=this.trail.minD>0?new Float32Array(N*3):null; }
      this.subs=(o.subEmitters!==undefined?o.subEmitters:raw.subEmitters)||[]; this.onDeath=null; }
    /* system world position of a particle (for sub-emitters) */
    worldOf(i,out){ const p=this.pos, m=this.M, x=p[i*3],y=p[i*3+1],z=p[i*3+2]; out[0]=m[0]*x+m[4]*y+m[8]*z+m[12]; out[1]=m[1]*x+m[5]*y+m[9]*z+m[13]; out[2]=m[2]*x+m[6]*y+m[10]*z+m[14]; return out; }
    activate(i,now){ const C=this.C, nlp=this.nlp; this.act[i]=1; this.ct[i]=now; this.alive++;
      if(this.hCnt){ this.hCnt[i]=0; this.hIdx[i]=0; if(this.lastS) this.lastS.fill(0,i*3,i*3+3); }
      if(this.nz&&this.nz.off) this.nz.off[i]=R()*100;
      const k=R(), a=C.startColor.min, b=C.startColor.max; this.col[i*3]=this.scol[i*3]=s2l(a.r+k*(b.r-a.r)); this.col[i*3+1]=this.scol[i*3+1]=s2l(a.g+k*(b.g-a.g)); this.col[i*3+2]=this.scol[i*3+2]=s2l(a.b+k*(b.b-a.b));
      const sf=C.textureSheetAnimation.startFrame; this.frame[i]=sf?val(sf,0):0;
      this.sl[i]=val(C.startLifetime,nlp)*1000*(this.lifeMul??1); this.size[i]=this.ssize[i]=val(C.startSize,nlp); this.a[i]=this.sop[i]=val(C.startOpacity,nlp); this.rot[i]=val(C.startRotation,nlp);
      if(this.rotSpd) this.rotSpd[i]=C.rotationOverLifetime.min+R()*(C.rotationOverLifetime.max-C.rotationOverLifetime.min);
      shapePosVel(C.shape,this.wq,val(C.startSpeed,nlp)*(this.speedMul??1),this.sp,i*3,this.vel);
      const j=i*3, P=this.pos, S=this.sp;
      if(this.world){ const s=this.scale; P[j]=S[j]*s[0]+this.wpos[0]; P[j+1]=S[j+1]*s[1]+this.wpos[1]; P[j+2]=S[j+2]*s[2]+this.wpos[2]; } else { P[j]=S[j]; P[j+1]=S[j+1]; P[j+2]=S[j+2]; }
      if(this.lin){ const c=this.lin.cfg; this.lin.spd[j]=c.x?val(c.x,0):0; this.lin.spd[j+1]=c.y?val(c.y,0):0; this.lin.spd[j+2]=c.z?val(c.z,0):0; }
      if(this.orb){ const c=this.orb.cfg; this.orb.spd[j]=c.x?val(c.x,0):0; this.orb.spd[j+1]=c.y?val(c.y,0):0; this.orb.spd[j+2]=c.z?val(c.z,0):0; this.orb.off[j]=S[j]; this.orb.off[j+1]=S[j+1]; this.orb.off[j+2]=S[j+2]; }
      this.lt[i]=0; }
    deactivate(i){ this.act[i]=0; this.a[i]=0; this.free.push(i); this.alive--; }
    modifiers(i,pct,dt){ const j=i*3, P=this.pos;
      if(this.lin){ const s=this.lin.spd; P[j]+=s[j]*dt; P[j+1]+=s[j+1]*dt; P[j+2]+=s[j+2]*dt; }
      if(this.orb){ const s=this.orb.spd, O=this.orb.off; P[j]-=O[j]; P[j+1]-=O[j+1]; P[j+2]-=O[j+2]; qApply(qEuler(s[j]*dt,s[j+2]*dt,s[j+1]*dt),O,j); P[j]+=O[j]; P[j+1]+=O[j+1]; P[j+2]+=O[j+2]; }
      if(this.szC) this.size[i]=this.ssize[i]*this.szC(pct);
      if(this.opC) this.a[i]=this.sop[i]*this.opC(pct);
      if(this.cC){ this.col[j]=this.scol[j]*this.cC[0](pct); this.col[j+1]=this.scol[j+1]*this.cC[1](pct); this.col[j+2]=this.scol[j+2]*this.cC[2](pct); }
      if(this.rotSpd) this.rot[i]+=this.rotSpd[i]*dt*.02;
      const z=this.nz; if(z){ const np=(pct+(z.off?z.off[i]:0))*10*z.str*(this.nzMul??1); let n=z.f(np,0,0); P[j]+=n*z.pow*z.pa;
        if(z.ra!==0) this.rot[i]+=n*z.pow*z.ra; if(z.sa!==0) this.size[i]+=n*z.pow*z.sa;
        n=z.f(np,np,0); P[j+1]+=n*z.pow*z.pa; n=z.f(np,np,np); P[j+2]+=n*z.pow*z.pa; } }
    update(now,dt){ const C=this.C, lifetime=now-this.creation, nl=((lifetime%this.dur)+this.dur)%this.dur; this.nlp=Math.max(0,Math.min(1,nl/this.dur));
      const g=this.g, P=this.pos, V=this.vel, gm=this.gMul??1, hasG=C.gravity!==0;
      for(let i=0;i<this.N;i++){ if(!this.act[i]) continue; const pl=now-this.ct[i];
        if(pl>this.sl[i]){ if(this.onDeath) this.onDeath(this,i,now); this.deactivate(i); continue; }
        const j=i*3; V[j]-=g[0]*gm*dt; V[j+1]-=g[1]*gm*dt; V[j+2]-=g[2]*gm*dt;
        for(const f of this.ff){ if(!f.on) continue; const s=val(f.str,this.nlp); if(s===0) continue;
          if(f.type==='POINT'){ let dx=f.pos[0]-P[j],dy=f.pos[1]-P[j+1],dz=f.pos[2]-P[j+2]; const d=Math.hypot(dx,dy,dz); if(d<1e-4||(f.range!==Infinity&&d>f.range)) continue;
            let m=1; if(f.range!==Infinity){ const nd=d/f.range; m=f.fall==='LINEAR'?1-nd:f.fall==='QUADRATIC'?1-nd*nd:1; } const k=s*m*dt/d; V[j]+=dx*k; V[j+1]+=dy*k; V[j+2]+=dz*k; }
          else { const k=s*dt; V[j]+=f.dir[0]*k; V[j+1]+=f.dir[1]*k; V[j+2]+=f.dir[2]*k; } }
        if(hasG||V[j]!==0||V[j+1]!==0||V[j+2]!==0){ P[j]+=V[j]*dt; P[j+1]+=V[j+1]*dt; P[j+2]+=V[j+2]*dt; }
        let killed=false;
        for(const c of this.cp){ if(!c.on) continue; const sd=(P[j]-c.pos[0])*c.n[0]+(P[j+1]-c.pos[1])*c.n[1]+(P[j+2]-c.pos[2])*c.n[2]; if(sd>=0) continue;
          if(c.mode==='KILL'){ if(this.onDeath) this.onDeath(this,i,now); this.deactivate(i); killed=true; break; }
          P[j]-=sd*c.n[0]; P[j+1]-=sd*c.n[1]; P[j+2]-=sd*c.n[2]; const vn=V[j]*c.n[0]+V[j+1]*c.n[1]+V[j+2]*c.n[2];
          if(c.mode==='CLAMP'){ if(vn<0){ V[j]-=vn*c.n[0]; V[j+1]-=vn*c.n[1]; V[j+2]-=vn*c.n[2]; } }
          else { V[j]=(V[j]-2*vn*c.n[0])*c.damp; V[j+1]=(V[j+1]-2*vn*c.n[1])*c.damp; V[j+2]=(V[j+2]-2*vn*c.n[2])*c.damp; /* upstream adds lifetimeLoss to S_LIFETIME, which is recomputed from the creation time right after — no lasting effect */ } }
        if(killed) continue;
        this.lt[i]=pl; this.modifiers(i,pl/this.sl[i],dt); }
      /* emission: rate over time (+ bursts), free-list slots */
      if(this.enabled!==false&&(C.looping||lifetime<this.dur)){ const em=C.emission, rm=this.rateMul??1;
        let need=em.rateOverTime?Math.floor(val(em.rateOverTime,this.nlp)*rm*((now-this.lastEmit)/1000)):0;
        (em.bursts||[]).forEach((b,k)=>{ const st=this.bursts[k], bt=b.time*1000, cyc=b.cycles??1, iv=(b.interval??0)*1000, pr=b.probability??1;
          if(C.looping&&nl<bt&&st.n>0){ st.n=0; st.last=0; st.pass=false; } if(st.n>=cyc) return;
          if(nl>=bt+st.n*iv){ if(st.n===0) st.pass=R()<pr; if(st.pass) need+=Math.floor(val(b.count,this.nlp)*rm); st.n++; st.last=nl; } });
        for(let k=0;k<need;k++){ if(!this.free.length) break; const i=this.free.pop(); this.activate(i,now); this.lastEmit=now; } }
      if(this.trail) this.updateTrail(now); }
    done(now){ return !this.C.looping&&now-this.creation>this.dur&&this.alive<=0; }
    /* ---- trail history + ribbon vertices (updateTrailGeometry) → this.tv (Float32Array, 14 floats/vertex, triangle list) ---- */
    updateTrail(now){ const T=this.trail, L=T.L, H=this.hist, P=this.pos, maxMs=T.maxT*1000, out=this.tvBuf||(this.tvBuf=[]); out.length=0;
      const emit=(pts,cnt,cr,cg,cb,ca,timeAt)=>{ if(cnt<2) return; const nx=new Float32Array(cnt*3);
        for(let s=0;s<cnt;s++){ const k=s*3; let a,b;
          if(s>0&&s<cnt-1){ const tx=pts[k+3]-pts[k-3], ty=pts[k+4]-pts[k-2], tz=pts[k+5]-pts[k-1], l=Math.hypot(tx,ty,tz);
            if(l>1e-4){ nx[k]=pts[k]+tx/l; nx[k+1]=pts[k+1]+ty/l; nx[k+2]=pts[k+2]+tz/l; } else { nx[k]=pts[k+3]; nx[k+1]=pts[k+4]; nx[k+2]=pts[k+5]; } }
          else if(s<cnt-1){ nx[k]=pts[k+3]; nx[k+1]=pts[k+4]; nx[k+2]=pts[k+5]; }
          else { nx[k]=2*pts[k]-pts[k-3]; nx[k+1]=2*pts[k+1]-pts[k-2]; nx[k+2]=2*pts[k+2]-pts[k-1]; } }
        const V=(s,side)=>{ const k=s*3, t=s/(cnt-1), hw=T.width*(this.twMul??1)*T.wC(t)*.5, al=ca*T.oC(t)*timeAt(s,t);
          out.push(pts[k],pts[k+1],pts[k+2],nx[k],nx[k+1],nx[k+2],side*hw,side<0?0:1,t,cr*(T.cC?T.cC[0](t):1),cg*(T.cC?T.cC[1](t):1),cb*(T.cC?T.cC[2](t):1),ca,al); };
        for(let s=0;s<cnt-1;s++){ V(s,-1); V(s,1); V(s+1,-1); V(s,1); V(s+1,1); V(s+1,-1); } };
      const smoothPts=(raw,cnt)=>{ if(!T.smooth||cnt<3) return [raw,cnt]; const sub=T.sub, segs=cnt-1, fc=segs*sub+1, o=new Float32Array(fc*3), g=k=>[raw[k*3],raw[k*3+1],raw[k*3+2]];
        for(let s=0;s<segs;s++){ const a=g(Math.max(0,s-1)),b=g(s),c=g(Math.min(cnt-1,s+1)),d=g(Math.min(cnt-1,s+2)); for(let u=0;u<sub;u++) catmull(o,(s*sub+u)*3,a,b,c,d,u/sub); }
        o[(fc-1)*3]=raw[(cnt-1)*3]; o[(fc-1)*3+1]=raw[(cnt-1)*3+1]; o[(fc-1)*3+2]=raw[(cnt-1)*3+2];
        for(let d=1;d<fc;d++){ const p=(d-1)*3,c=d*3; if((o[c]-o[p])**2+(o[c+1]-o[p+1])**2+(o[c+2]-o[p+2])**2<1e-8){ o[c]=o[p]; o[c+1]=o[p+1]; o[c+2]=o[p+2]; } }
        return [o,Math.min(fc,L)]; };
      let rib=null; if(T.ribbon){ rib=[]; for(let i=0;i<this.N;i++) if(this.act[i]) rib.push(i); rib.sort((a,b)=>this.ct[a]-this.ct[b]); }
      for(let i=0;i<this.N;i++){ if(!this.act[i]){ if(this.hCnt[i]){ this.hCnt[i]=0; this.hIdx[i]=0; } continue; }
        const j=i*3, px=P[j],py=P[j+1],pz=P[j+2];
        if(rib&&rib.length>=2&&i!==rib[0]){ const hb=(i*L+this.hIdx[i])*3; H[hb]=px; H[hb+1]=py; H[hb+2]=pz; if(this.hT) this.hT[i*L+this.hIdx[i]]=now; this.hIdx[i]=(this.hIdx[i]+1)%L; if(this.hCnt[i]<L) this.hCnt[i]++; continue; }
        let take=true; if(T.minD>0&&this.hCnt[i]>0){ const d=(px-this.lastS[j])**2+(py-this.lastS[j+1])**2+(pz-this.lastS[j+2])**2; if(d<T.minD*T.minD) take=false; }
        if(take){ const hb=(i*L+this.hIdx[i])*3; H[hb]=px; H[hb+1]=py; H[hb+2]=pz; if(this.hT) this.hT[i*L+this.hIdx[i]]=now; this.hIdx[i]=(this.hIdx[i]+1)%L; if(this.hCnt[i]<L) this.hCnt[i]++;
          if(this.lastS){ this.lastS[j]=px; this.lastS[j+1]=py; this.lastS[j+2]=pz; } }
        if(rib&&rib.length>=2) continue; /* the ribbon leader is drawn below */
        const raw=this.hCnt[i]; let cnt=raw; const slot=s=>((this.hIdx[i]-1-s+L*2)%L);
        if(maxMs>0&&raw>0){ cnt=0; for(let s=0;s<raw;s++){ if(now-this.hT[i*L+slot(s)]<=maxMs) cnt++; else break; } }
        const rp=new Float32Array(cnt*3); for(let s=0;s<cnt;s++){ const h=(i*L+slot(s))*3; rp[s*3]=H[h]; rp[s*3+1]=H[h+1]; rp[s*3+2]=H[h+2]; }
        let [fp,fc]=smoothPts(rp,cnt); fc=Math.min(fc,L);
        const timeAt=(s,t)=>{ if(!(maxMs>0)||!cnt) return 1; let age;
          if(T.smooth&&raw>=2){ const rf=s/Math.max(fc-1,1)*(raw-1), lo=Math.min(Math.floor(rf),raw-1), hi=Math.min(lo+1,raw-1), fr=rf-lo; age=(now-this.hT[i*L+slot(lo)])*(1-fr)+(now-this.hT[i*L+slot(hi)])*fr; }
          else age=now-this.hT[i*L+slot(Math.min(s,raw-1))]; return 1-Math.min(age/maxMs,1); };
        emit(fp,fc,this.col[j],this.col[j+1],this.col[j+2],this.a[i],timeAt); }
      if(rib&&rib.length>=2){ const cc=rib.length, fc=Math.min(L,Math.max(cc*4,cc)), o=new Float32Array(fc*3), g=k=>[P[rib[k]*3],P[rib[k]*3+1],P[rib[k]*3+2]];
        if(cc===2){ const a=g(0),b=g(1); for(let s=0;s<fc;s++){ const t=s/(fc-1); for(let c=0;c<3;c++) o[s*3+c]=a[c]+t*(b[c]-a[c]); } }
        else { const segs=cc-1, per=Math.max(1,Math.floor((fc-1)/segs)); let w=0;
          for(let s=0;s<segs&&w<fc;s++){ const a=g(Math.max(0,s-1)),b=g(s),c=g(Math.min(cc-1,s+1)),d=g(Math.min(cc-1,s+2)), n=s===segs-1?fc-w:per; for(let u=0;u<n&&w<fc;u++){ catmull(o,w*3,a,b,c,d,u/n); w++; } }
          if(w>0){ const l=g(cc-1); o[(w-1)*3]=l[0]; o[(w-1)*3+1]=l[1]; o[(w-1)*3+2]=l[2]; } }
        const ld=rib[0], ctrlAge=(t)=>{ if(!(maxMs>0)) return 1; const cf=t*(cc-1), lo=Math.min(Math.floor(cf),cc-1), hi=Math.min(lo+1,cc-1), fr=cf-lo; const age=(now-this.ct[rib[lo]])*(1-fr)+(now-this.ct[rib[hi]])*fr; return 1-Math.min(age/maxMs,1); };
        emit(o,fc,this.col[ld*3],this.col[ld*3+1],this.col[ld*3+2],this.a[ld],(s,t)=>ctrlAge(t)); }
      this.tv=out; }
  }

  /* =====================================================================
     TPPlayer — a root system + its sub-emitter instances, fixed 60 Hz step.
     ===================================================================== */
  class TPPlayer{
    constructor(ex,P,tw){ this.ex=ex; this.tw=tw||{}; this.now=1e6; this.t=0; this.acc=0; this.systems=[]; this.subInst=new Map();
      const cfg=this.tweak(clone(ex.config)); this.root=this.make(cfg,this.now,{tex:ex.textureId,meshType:ex.meshType}); this.systems.push(this.root); }
    tweak(c){ const w=this.tw; if(w.space&&w.space!=='Upstream') c.simulationSpace=w.space==='World'?'WORLD':'LOCAL'; return c; }
    /* live multipliers (FX Lab extras), pushed to every system each step */
    setLive(m){ this.live=m; for(const s of this.systems) Object.assign(s,m); }
    make(cfg,now,o){ const big=(cfg.maxParticles||100)>20000&&(cfg.renderer?.rendererType||'POINTS')!=='TRAIL'&&!(cfg.subEmitters||[]).length;
      const s=big?new TPGpu(cfg,now,o):new TPSys(cfg,now,o); if(this.live) Object.assign(s,this.live);
      if(s.subs&&s.subs.length) s.onDeath=(sys,i,t)=>this.spawnSubs(sys,i,t,s.subs.filter(c=>(c.trigger??'DEATH')==='DEATH')); return s; }
    spawnSubs(sys,i,now,list){ const w=sys.worldOf(i,[0,0,0]);
      for(const sc of list){ let inst=this.subInst.get(sc); if(!inst) this.subInst.set(sc,inst=[]); const mx=sc.maxInstances??32;
        for(let k=inst.length-1;k>=0;k--) if(inst[k].done(now)){ this.systems.splice(this.systems.indexOf(inst[k]),1); inst.splice(k,1); }
        if(inst.length>=mx) continue; const c=clone(sc.config), iv=sc.inheritVelocity??0;
        c.looping=false; c.transform={...(c.transform||{}),position:{x:w[0],y:w[1],z:w[2]}}; c.renderer=c.renderer||{};
        if(!c.renderer.rendererType&&sys.type!=='MESH'&&sys.type!=='TRAIL') c.renderer.rendererType=sys.type;
        if(iv>0){ const v=Math.hypot(sys.vel[i*3],sys.vel[i*3+1],sys.vel[i*3+2]); c.startSpeed=(typeof c.startSpeed==='number'?c.startSpeed:isRange(c.startSpeed)?(c.startSpeed.min??0):0)+v*iv; }
        const s=this.make(c,now,{tex:sc.textureId,subEmitters:[]}); inst.push(s); this.systems.push(s); } }
    /* emitter motion (FX Lab extra): moves the root object; LOCAL particles follow, WORLD ones are left behind */
    move(fn){ this.motion=fn; }
    step(dt){ this.acc+=dt; const h=1/60; let n=0; while(this.acc>=h&&n<8){ this.acc-=h; n++; this.now+=1000*h; this.t+=h;
        if(this.motion){ const p=this.motion(this.t), r=this.root; r.wpos=p; r.objM=compose(p,r.q,r.scale); if(!r.world) r.M=r.objM; }
        for(let k=0;k<this.systems.length;k++){ const s=this.systems[k]; s.update(this.now,h); }
        for(let k=this.systems.length-1;k>0;k--){ const s=this.systems[k]; if(s.done(this.now)){ this.systems.splice(k,1); for(const a of this.subInst.values()){ const q=a.indexOf(s); if(q>=0) a.splice(q,1); } } } }
      if(this.acc>1) this.acc=0; }
    count(){ let n=0; for(const s of this.systems) n+=s.alive; return n; }
  }
  return {DEF,merge,clone,val,bezier,curveFn,isRange,s2l,perlin,fbm,qEuler,qApply,compose,shapePosVel,TPSys,TPPlayer};
})();

/* =====================================================================
   TPGpu — GPU path for the 25K–350K examples. Slot / emission / burst
   bookkeeping stays on the CPU (identical to TPSys); per-particle state lives
   in RGBA32F textures (1024-wide) and is integrated by a fragment pass:
     D0 pos·_   D1 vel·rot   D2 orbitOffset·size      (ping-pong, MRT)
     S0 startSize·startOpacity·rotSpeed·noiseOffset
     S1 startColor(linear)·birth(s)   S2 orbitalSpeed·startLife(s)   (static)
   New particles are scattered into their slots with a GL_POINTS pass.
   Curves are baked to a 256-sample LUT; the FBM noise (three-noise Perlin,
   same seed as the CPU path would use) is baked to 1-D LUTs over its input
   range, since the library samples it only along (n,0,0), (n,n,0), (n,n,n).
   ===================================================================== */
const TPG={
  init(){ if(this.ok) return; this.ok=true; const H=`#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;`;
    this.spawnD=program(`${H}
      in vec4 v0,v1,v2; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ o0=v0; o1=v1; o2=v2; }`,`${H}
      layout(location=0) in vec4 aS; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2; uniform vec2 uWH; out vec4 v0,v1,v2;
      void main(){ vec2 c=vec2(mod(aS.x,uWH.x),floor(aS.x/uWH.x))+.5; gl_Position=vec4(c/uWH*2.-1.,0.,1.); gl_PointSize=1.; v0=a0; v1=a1; v2=a2; }`);
    this.update=program(`${H}
      uniform sampler2D uD0,uD1,uD2,uS0,uS1,uS2,uLUT,uNZ; uniform float uT,uDt,uNMax,uNPow,uNPa,uNRa,uNSa,uNStr; uniform vec3 uG; uniform int uNFF,uSizeC,uRotOn,uOrb,uNoise; uniform vec4 uFF[8];
      layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
      vec4 lut(float t){ float f=clamp(t,0.,1.)*255., i=floor(f); return mix(texelFetch(uLUT,ivec2(int(i),0),0),texelFetch(uLUT,ivec2(int(min(i+1.,255.)),0),0),f-i); }
      vec3 nz(float n){ float f=clamp(n/uNMax,0.,1.)*16383., i=floor(f); ivec2 a=ivec2(int(mod(i,128.)),int(i/128.)), b=ivec2(int(mod(i+1.,128.)),int(min(i+1.,16383.)/128.)); return mix(texelFetch(uNZ,a,0).rgb,texelFetch(uNZ,b,0).rgb,f-i); }
      vec4 qe(vec3 e){ vec3 c=cos(e*.5), s=sin(e*.5); return vec4(s.x*c.y*c.z+c.x*s.y*s.z, c.x*s.y*c.z-s.x*c.y*s.z, c.x*c.y*s.z+s.x*s.y*c.z, c.x*c.y*c.z-s.x*s.y*s.z); }
      vec3 qa(vec4 q,vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
      void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 d0=texelFetch(uD0,p,0), d1=texelFetch(uD1,p,0), d2=texelFetch(uD2,p,0), s0=texelFetch(uS0,p,0), s1=texelFetch(uS1,p,0), s2=texelFetch(uS2,p,0);
        float age=uT-s1.w; o0=d0; o1=d1; o2=d2; if(age>s2.w||age<=0.) return;
        vec3 pos=d0.xyz, vel=d1.xyz, off=d2.xyz; float rot=d1.w, size=d2.w; vel-=uG*uDt;
        for(int k=0;k<4;k++){ if(k>=uNFF) break; vec4 A=uFF[k*2], B=uFF[k*2+1];
          if(B.w<.5){ vec3 d=A.xyz-pos; float L=length(d); if(L<1e-4||(B.x>0.&&L>B.x)) continue; float m=1.; if(B.x>0.){ float nd=L/B.x; m=B.y<.5?1.-nd:B.y<1.5?1.-nd*nd:1.; } vel+=d/L*A.w*m*uDt; }
          else vel+=B.xyz*0.+normalize(A.xyz)*A.w*uDt; }
        pos+=vel*uDt; float pct=age/s2.w;
        if(uOrb==1){ pos-=off; off=qa(qe(vec3(s2.x,s2.z,s2.y)*uDt),off); pos+=off; }
        if(uSizeC==1) size=s0.x*lut(pct).x;
        if(uRotOn==1) rot+=s0.z*uDt*.02;
        if(uNoise==1){ float np=(pct+s0.w)*10.*uNStr; vec3 n=nz(np)*uNPow; pos+=n*uNPa; rot+=n.x*uNRa; size+=n.x*uNSa; }
        o0=vec4(pos,0.); o1=vec4(vel,rot); o2=vec4(off,size); }`);
  },
  tex(w,h,data){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,data||null); return {tex:t}; },
  mrt(T){ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); T.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t.tex,0)); gl.drawBuffers(T.map((t,i)=>gl.COLOR_ATTACHMENT0+i)); gl.bindFramebuffer(gl.FRAMEBUFFER,null); return fb; }
};
class TPGpu{
  constructor(raw,now,o={}){ TPG.init(); const X=TPX, C=this.C=X.merge(X.DEF,raw); this.o=o; this.tex=o.tex||null; this.meshType=o.meshType||null; this.gpu=true;
    const N=this.N=Math.max(1,Math.floor(C.maxParticles)), W=this.W=1024, H=this.H=Math.ceil(N/W); this.type=C.renderer.rendererType||'POINTS';
    const tr=C.transform, D2R=Math.PI/180, q=X.qEuler(tr.rotation.x*D2R,tr.rotation.y*D2R,tr.rotation.z*D2R), sc=[tr.scale.x,tr.scale.y,tr.scale.z], ps=[tr.position.x,tr.position.y,tr.position.z];
    this.world=C.simulationSpace==='WORLD'; this.q=q; this.scale=sc; this.wpos=ps; this.objM=X.compose(ps,q,sc); this.M=this.world?X.compose([0,0,0],[0,0,0,1],[1,1,1]):this.objM; this.wq=this.world?q:[0,0,0,1];
    const g=[0,C.gravity,0]; if(!this.world){ X.qApply([-q[0],-q[1],-q[2],q[3]],g,0); g[0]/=sc[0]||1; g[1]/=sc[1]||1; g[2]/=sc[2]||1; } this.g=g;
    this.ff=(C.forceFields||[]).filter(f=>f.isActive??true).slice(0,4).map(f=>{ const p=f.position||{}, d=f.direction||{}; let pos=[p.x??0,p.y??0,p.z??0], dir=[d.x??0,d.y??1,d.z??0];
      if(!this.world){ const v=[pos[0]-ps[0],pos[1]-ps[1],pos[2]-ps[2]]; X.qApply([-q[0],-q[1],-q[2],q[3]],v,0); pos=[v[0]/sc[0],v[1]/sc[1],v[2]/sc[2]]; X.qApply([-q[0],-q[1],-q[2],q[3]],dir,0); }
      return {type:f.type??'POINT',pos,dir,str:f.strength??1,range:Math.max(0,f.range??Infinity),fall:f.falloff??'LINEAR'}; });
    /* CPU bookkeeping */
    this.act=new Uint8Array(N); this.ct=new Float64Array(N); this.sl=new Float32Array(N); this.free=Array.from({length:N},(_,i)=>N-1-i); this.alive=0;
    this.creation=now+X.val(C.startDelay)*1000; this.lastEmit=this.creation; this.dur=C.duration*1000; this.nlp=0; this.bursts=(C.emission.bursts||[]).map(()=>({n:0,last:0,pass:false}));
    const vo=C.velocityOverLifetime; this.orbOn=vo.isActive&&!!(vo.orbital.x||vo.orbital.y||vo.orbital.z); const rl=C.rotationOverLifetime; this.rotOn=rl.isActive;
    const nzc=C.noise; this.nzOn=nzc.isActive; this.nzOffOn=nzc.useRandomOffset;
    /* textures */
    const z=new Float32Array(W*H*4); const dead=new Float32Array(W*H*4); for(let i=0;i<W*H;i++){ dead[i*4+3]=-1e9; } /* S1.w = birth far in the past → dead */
    this.A=[TPG.tex(W,H,z),TPG.tex(W,H,z),TPG.tex(W,H,z)]; this.B=[TPG.tex(W,H,z),TPG.tex(W,H,z),TPG.tex(W,H,z)]; this.S=[TPG.tex(W,H,z),TPG.tex(W,H,dead),TPG.tex(W,H,z)];
    this.fbA=TPG.mrt(this.A); this.fbB=TPG.mrt(this.B); this.fbS=TPG.mrt(this.S);
    const lut=new Float32Array(256*4); const sc2=C.sizeOverLifetime.isActive?X.curveFn(C.sizeOverLifetime.lifetimeCurve):null, oc=C.opacityOverLifetime.isActive?X.curveFn(C.opacityOverLifetime.lifetimeCurve):null, co=C.colorOverLifetime;
    const cc=co.isActive?[X.curveFn(co.r),X.curveFn(co.g),X.curveFn(co.b)]:null;
    for(let i=0;i<256;i++){ const t=i/255; lut[i*4]=sc2?sc2(t):1; lut[i*4+1]=oc?oc(t):1; } this.lutU=TPG.tex(256,1,lut);
    const lc=new Float32Array(256*4); for(let i=0;i<256;i++){ const t=i/255; lc[i*4]=cc?cc[0](t):1; lc[i*4+1]=cc?cc[1](t):1; lc[i*4+2]=cc?cc[2](t):1; lc[i*4+3]=oc?oc(t):1; } this.lutC=TPG.tex(256,1,lc);
    this.sizeC=!!sc2; this.nzTex=null; this.vbo=gl.createBuffer(); this.vao=gl.createVertexArray(); this.vaoS=gl.createVertexArray();
    for(const [vao,off] of [[this.vao,16],[this.vaoS,64]]){ gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,112,0);
      for(let k=0;k<3;k++){ gl.enableVertexAttribArray(1+k); gl.vertexAttribPointer(1+k,4,gl.FLOAT,false,112,off+k*16); } }
    gl.bindVertexArray(quadVAO); this.pend=[]; this.tSec=0; this.subs=[]; }
  bakeNoise(mul){ const X=TPX, C=this.C.noise; if(this.nzTex&&this.nzMulBaked===mul) return; this.nzMulBaked=mul; const f=X.fbm(Math.random(),C.frequency,C.octaves), str=C.strength*mul;
    const nmax=this.nMax=Math.max(1e-3,(1+(C.useRandomOffset?100:0))*10*str), d=new Float32Array(16384*4);
    for(let i=0;i<16384;i++){ const n=i/16383*nmax; d[i*4]=f(n,0,0); d[i*4+1]=f(n,n,0); d[i*4+2]=f(n,n,n); }
    if(this.nzTex) gl.deleteTexture(this.nzTex.tex); this.nzTex=TPG.tex(128,128,d); }
  activate(i,now){ const X=TPX, C=this.C, nlp=this.nlp, R=Math.random; this.act[i]=1; this.ct[i]=now; this.alive++;
    const k=R(), a=C.startColor.min, b=C.startColor.max, P=this._p||(this._p=new Float32Array(3)), V=this._v||(this._v=new Float32Array(3));
    const sl=X.val(C.startLifetime,nlp)*(this.lifeMul??1), ss=X.val(C.startSize,nlp), so=X.val(C.startOpacity,nlp), rot=X.val(C.startRotation,nlp), rl=C.rotationOverLifetime;
    const rs=this.rotOn?rl.min+R()*(rl.max-rl.min):0; this.sl[i]=sl*1000;
    TPX.shapePosVel(C.shape,this.wq,X.val(C.startSpeed,nlp)*(this.speedMul??1),P,0,V);
    let px=P[0],py=P[1],pz=P[2]; if(this.world){ px=P[0]*this.scale[0]+this.wpos[0]; py=P[1]*this.scale[1]+this.wpos[1]; pz=P[2]*this.scale[2]+this.wpos[2]; }
    const o=this.C.velocityOverLifetime.orbital, ox=this.orbOn&&o.x?X.val(o.x,0):0, oy=this.orbOn&&o.y?X.val(o.y,0):0, oz=this.orbOn&&o.z?X.val(o.z,0):0;
    this.pend.push(i,0,0,0, px,py,pz,0, V[0],V[1],V[2],rot, P[0],P[1],P[2],ss, ss,so,rs,this.nzOffOn?R()*100:0, X.s2l(a.r+k*(b.r-a.r)),X.s2l(a.g+k*(b.g-a.g)),X.s2l(a.b+k*(b.b-a.b)),this.tSec, ox,oy,oz,sl); }
  update(now,dt){ const X=TPX, C=this.C, lifetime=now-this.creation, nl=((lifetime%this.dur)+this.dur)%this.dur; this.nlp=Math.max(0,Math.min(1,nl/this.dur)); this.tSec+=dt;
    if(this.nzOn) this.bakeNoise(this.nzMul??1);
    /* GPU integrate: A → B */
    const U={uD0:this.A[0],uD1:this.A[1],uD2:this.A[2],uS0:this.S[0],uS1:this.S[1],uS2:this.S[2],uLUT:this.lutU,uNZ:this.nzTex||this.lutU,uT:this.tSec,uDt:dt,uG:this.g.map(v=>v*(this.gMul??1)),
      uNFF:{i:this.ff.length},uSizeC:{i:this.sizeC?1:0},uRotOn:{i:this.rotOn?1:0},uOrb:{i:this.orbOn?1:0},uNoise:{i:this.nzOn?1:0},uNMax:this.nMax||1,uNStr:C.noise.strength*(this.nzMul??1),uNPow:.15*C.noise.strength,uNPa:C.noise.positionAmount,uNRa:C.noise.rotationAmount,uNSa:C.noise.sizeAmount};
    const FF=new Float32Array(32); this.ff.forEach((f,k)=>{ const s=X.val(f.str,this.nlp); FF.set([f.pos[0],f.pos[1],f.pos[2],s, f.range===Infinity?0:f.range, f.fall==='LINEAR'?0:f.fall==='QUADRATIC'?1:2, 0, f.type==='POINT'?0:1],k*8); if(f.type!=='POINT') FF.set([f.dir[0],f.dir[1],f.dir[2],s],k*8); }); U.uFF={v4:FF};
    use(TPG.update,U); gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbB); gl.viewport(0,0,this.W,this.H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    [this.A,this.B]=[this.B,this.A]; [this.fbA,this.fbB]=[this.fbB,this.fbA];
    /* CPU: deaths + emission (same rules as TPSys) */
    for(let i=0;i<this.N;i++) if(this.act[i]&&now-this.ct[i]>this.sl[i]){ this.act[i]=0; this.free.push(i); this.alive--; }
    if(this.enabled!==false&&(C.looping||lifetime<this.dur)){ const em=C.emission, rm=this.rateMul??1;
      let need=em.rateOverTime?Math.floor(X.val(em.rateOverTime,this.nlp)*rm*((now-this.lastEmit)/1000)):0;
      (em.bursts||[]).forEach((b,k)=>{ const st=this.bursts[k], bt=b.time*1000, cyc=b.cycles??1, iv=(b.interval??0)*1000, pr=b.probability??1;
        if(C.looping&&nl<bt&&st.n>0){ st.n=0; st.last=0; st.pass=false; } if(st.n>=cyc) return;
        if(nl>=bt+st.n*iv){ if(st.n===0) st.pass=Math.random()<pr; if(st.pass) need+=Math.floor(X.val(b.count,this.nlp)*rm); st.n++; st.last=nl; } });
      for(let k=0;k<need;k++){ if(!this.free.length) break; this.activate(this.free.pop(),now); this.lastEmit=now; } }
    if(this.pend.length){ const d=new Float32Array(this.pend), n=d.length/28; this.pend.length=0; gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo); gl.bufferData(gl.ARRAY_BUFFER,d,gl.STREAM_DRAW);
      use(TPG.spawnD,{uWH:[this.W,this.H]}); gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbA); gl.viewport(0,0,this.W,this.H); gl.bindVertexArray(this.vao); gl.drawArrays(gl.POINTS,0,n);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbS); gl.bindVertexArray(this.vaoS); gl.drawArrays(gl.POINTS,0,n); gl.bindVertexArray(quadVAO); } }
  done(){ return false; }
  dispose(){ for(const t of [...this.A,...this.B,...this.S,this.lutU,this.lutC,this.nzTex]) if(t) gl.deleteTexture(t.tex); for(const f of [this.fbA,this.fbB,this.fbS]) gl.deleteFramebuffer(f); gl.deleteBuffer(this.vbo); gl.deleteVertexArray(this.vao); gl.deleteVertexArray(this.vaoS); }
}

/* =====================================================================
   TPR — renderer (sprites / meshes / trails) for both paths, into a
   display-space layer; see the shaders in three-particles/shaders.
   Sprite size: the library's rule  px = size·100/|mv|  turned into a world
   quad exactly as instanced-particle-vertex-shader does, at the demo card's
   reference height (440 device px, fov 45°):  w = size·0.18828·(−z/|mv|).
   Textures are uploaded unflipped and sampled at v' = 1−v, which reproduces
   three.js's flipY=true look (gl_PointCoord y runs downwards).
   ===================================================================== */
const TPR={
  init(){ if(this.ok) return; this.ok=true; const H=`#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;`;
    const COL=`uniform vec3 uTint; uniform float uHue;
      vec3 hue(vec3 c){ if(abs(uHue)<1e-3) return c; float a=uHue, s=sin(a), k=cos(a); vec3 w=vec3(.299,.587,.114);
        mat3 m=mat3(w.x+k*(1.-w.x)+s*(-w.x), w.x+k*(-w.x)+s*(.143), w.x+k*(-w.x)+s*(-(1.-w.x)),
                    w.y+k*(-w.y)+s*(-w.y), w.y+k*(1.-w.y)+s*(.140), w.y+k*(-w.y)+s*(w.y),
                    w.z+k*(-w.z)+s*(1.-w.z), w.z+k*(-w.z)+s*(-.283), w.z+k*(1.-w.z)+s*(w.z)); return max(m*c,0.); }`;
    const FS=`${H}
      in vec2 vUv; in vec4 vCol; in vec4 vX; in vec3 vW; in float vVZ; in vec3 vN;
      uniform sampler2D uTex; uniform vec2 uTiles; uniform int uFPS,uDisc,uSoft,uMesh; uniform float uFps,uTol,uSoftI,uGY; uniform vec3 uBg,uEye,uCF; out vec4 o;
      void main(){ vec4 c=vCol; float fi=0.;
        if(uTiles.x>1.||uTiles.y>1.||uMesh==0){ float nt=uTiles.x*uTiles.y; fi=floor(vX.y+.5)+(uFPS==1?(uFps==0.?0.:max(vX.z/1000.*uFps,0.)):max(min(floor(min(vX.z/vX.w,1.)*nt),nt-1.),0.)); }
        vec2 uvp;
        if(uMesh==1){ uvp=vUv; if(uTiles.x>1.||uTiles.y>1.){ uvp=vec2(vUv.x/uTiles.x+floor(mod(fi,uTiles.x))/uTiles.x, vUv.y/uTiles.y+floor(mod(fi/uTiles.x,uTiles.y))/uTiles.y); } }
        else { vec2 cp=vUv-.5; float cr=cos(vX.x), sr=sin(vX.x); cp=mat2(cr,sr,-sr,cr)*cp; if(length(cp)>.5) discard; vec2 m=cp+.5;
          uvp=vec2(m.x/uTiles.x+floor(mod(fi,uTiles.x))/uTiles.x, m.y/uTiles.y+floor(mod(fi/uTiles.x,uTiles.y))/uTiles.y); }
        vec4 t=texture(uTex,vec2(uvp.x,1.-uvp.y)); c*=t;
        if(uDisc==1&&length(t.rgb-uBg)<uTol) discard;
        if(uMesh==1) c.rgb*=.5+.5*max(dot(normalize(vN),vec3(0,0,1)),0.);
        if(uSoft==1){ vec3 rd=normalize(vW-uEye); if(rd.y<0.){ float tg=(uGY-uEye.y)/rd.y, zg=tg*dot(rd,uCF); c.a*=smoothstep(0.,uSoftI,zg-vVZ); if(c.a<.001) discard; } }
        o=c; }`;
    /* CPU billboards: per-instance (pos,size) (rgba) (rot,frame,life,startLife) */
    const VSB=`${H}
      layout(location=0) in vec2 aC; layout(location=1) in vec4 iP; layout(location=2) in vec4 iC; layout(location=3) in vec4 iX;
      uniform mat4 uM,uV,uP; uniform float uK; out vec2 vUv; out vec4 vCol; out vec4 vX; out vec3 vW; out float vVZ; out vec3 vN; ${COL}
      void main(){ vec4 w=uM*vec4(iP.xyz,1.), mv=uV*w; float ws=iP.w*uK*(-mv.z)/max(length(mv.xyz),1e-5); mv.xy+=aC*ws; vW=(inverse(uV)*mv).xyz; vVZ=-mv.z;
        gl_Position=uP*mv; vUv=vec2(aC.x+.5,.5-aC.y); vCol=vec4(hue(iC.rgb)*uTint,iC.a); vX=iX; vN=vec3(0,0,1); }`;
    /* CPU meshes: per-vertex pos,normal,uv + the same per-instance data */
    const VSM=`${H}
      layout(location=0) in vec3 aP; layout(location=4) in vec3 aNm; layout(location=5) in vec2 aUV; layout(location=1) in vec4 iP; layout(location=2) in vec4 iC; layout(location=3) in vec4 iX;
      uniform mat4 uM,uV,uP; uniform float uSz; out vec2 vUv; out vec4 vCol; out vec4 vX; out vec3 vW; out float vVZ; out vec3 vN; ${COL}
      vec3 qa(vec4 q,vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
      void main(){ vec4 q=vec4(0,0,sin(iX.x*.5),cos(iX.x*.5)); vec4 w=uM*vec4(qa(q,aP)*iP.w*uSz+iP.xyz,1.), mv=uV*w; vW=w.xyz; vVZ=-mv.z; gl_Position=uP*mv;
        vN=normalize(mat3(uV)*mat3(uM)*qa(q,aNm)); vUv=aUV; vCol=vec4(hue(iC.rgb)*uTint,iC.a); vX=iX; }`;
    /* GPU-state variants: fetch everything from the simulation textures by instance id */
    const GF=`uniform sampler2D uD0,uD1,uD2,uS0,uS1,uS2,uLC; uniform float uT; uniform int uW;
      bool fetch(out vec3 pos,out float size,out vec4 col,out vec4 x){ int id=gl_InstanceID; ivec2 p=ivec2(id%uW,id/uW); vec4 s1=texelFetch(uS1,p,0), s2=texelFetch(uS2,p,0);
        float age=uT-s1.w; if(age>s2.w||age<0.) return false; vec4 d0=texelFetch(uD0,p,0), d1=texelFetch(uD1,p,0), d2=texelFetch(uD2,p,0), s0=texelFetch(uS0,p,0);
        float f=clamp(age/s2.w,0.,1.)*255., i=floor(f); vec4 L=mix(texelFetch(uLC,ivec2(int(i),0),0),texelFetch(uLC,ivec2(int(min(i+1.,255.)),0),0),f-i);
        pos=d0.xyz; size=d2.w; col=vec4(s1.rgb*L.rgb,s0.y*L.a); x=vec4(d1.w,0.,age*1000.,s2.w*1000.); return true; }`;
    const VSBG=`${H}
      layout(location=0) in vec2 aC; uniform mat4 uM,uV,uP; uniform float uK; out vec2 vUv; out vec4 vCol; out vec4 vX; out vec3 vW; out float vVZ; out vec3 vN; ${COL} ${GF}
      void main(){ vec3 pos; float size; vec4 col,x; if(!fetch(pos,size,col,x)){ gl_Position=vec4(2,2,2,1); return; }
        vec4 w=uM*vec4(pos,1.), mv=uV*w; float ws=size*uK*(-mv.z)/max(length(mv.xyz),1e-5); mv.xy+=aC*ws; vW=w.xyz; vVZ=-mv.z;
        gl_Position=uP*mv; vUv=vec2(aC.x+.5,.5-aC.y); vCol=vec4(hue(col.rgb)*uTint,col.a); vX=x; vN=vec3(0,0,1); }`;
    const VSMG=`${H}
      layout(location=0) in vec3 aP; layout(location=4) in vec3 aNm; layout(location=5) in vec2 aUV; uniform mat4 uM,uV,uP; uniform float uSz; out vec2 vUv; out vec4 vCol; out vec4 vX; out vec3 vW; out float vVZ; out vec3 vN; ${COL} ${GF}
      vec3 qa(vec4 q,vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
      void main(){ vec3 pos; float size; vec4 col,x; if(!fetch(pos,size,col,x)){ gl_Position=vec4(2,2,2,1); return; }
        vec4 q=vec4(0,0,sin(x.x*.5),cos(x.x*.5)); vec4 w=uM*vec4(qa(q,aP)*size*uSz+pos,1.), mv=uV*w; vW=w.xyz; vVZ=-mv.z; gl_Position=uP*mv;
        vN=normalize(mat3(uV)*mat3(uM)*qa(q,aNm)); vUv=aUV; vCol=vec4(hue(col.rgb)*uTint,col.a); vX=x; }`;
    /* trails: pos, next, (offset·halfWidth, uv.x, t), rgba, alpha */
    const VST=`${H}
      layout(location=0) in vec3 aP; layout(location=1) in vec3 aNx; layout(location=2) in vec3 aO; layout(location=3) in vec4 aCl; layout(location=4) in float aA;
      uniform mat4 uM,uV,uP; uniform vec3 uEye,uCamR; out vec2 vUv; out vec4 vCol; out float vA; out float vVZ; out vec3 vW; ${COL}
      void main(){ vec3 tg=aNx-aP; float tl=length(tg); tg=tl<1e-4?vec3(0,1,0):tg/tl; vec3 wp=(uM*vec4(aP,1.)).xyz, vd=normalize(uEye-wp), pr=cross(tg,vd); float pl=length(pr);
        vec3 fb=normalize(uCamR-tg*dot(uCamR,tg)); if(pl<1e-4) pr=fb; else { pr/=pl; pr=normalize(mix(fb,pr,smoothstep(0.,.7,pl))); }
        vec4 w=uM*vec4(aP+pr*aO.x,1.), mv=uV*w; vW=w.xyz; vVZ=-mv.z; gl_Position=uP*mv; vUv=aO.yz; vCol=vec4(hue(aCl.rgb)*uTint,aCl.a); vA=aA; }`;
    const FST=`${H}
      in vec2 vUv; in vec4 vCol; in float vA; in float vVZ; in vec3 vW; uniform sampler2D uTex; uniform int uDisc,uSoft; uniform vec3 uBg,uEye,uCF; uniform float uTol,uSoftI,uGY; out vec4 o;
      void main(){ float ed=1.-abs(vUv.x*2.-1.), se=smoothstep(0.,.4,ed); vec4 c=vCol, t=texture(uTex,vec2(vUv.x,1.-vUv.y));
        c.rgb*=.5+dot(t.rgb,vec3(.299,.587,.114))*.5; c.a*=t.a; c.a*=vA*se; if(c.a<.001) discard;
        if(uSoft==1){ vec3 rd=normalize(vW-uEye); if(rd.y<0.){ float tg=(uGY-uEye.y)/rd.y; c.a*=smoothstep(0.,uSoftI,tg*dot(rd,uCF)-vVZ); if(c.a<.001) discard; } }
        if(uDisc==1&&length(c.rgb-uBg)<uTol) discard; o=c; }`;
    this.pB=program(FS,VSB); this.pM=program(FS,VSM); this.pBG=program(FS,VSBG); this.pMG=program(FS,VSMG); this.pT=program(FST,VST);
    this.pGround=program(`${H} uniform vec3 uC; out vec4 o; void main(){ o=vec4(uC,1.); }`,`${H} layout(location=0) in vec3 aP; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aP,1.); }`);
    this.comp=frag(`uniform sampler2D uL; uniform vec3 uTop,uBot; uniform int uBg; uniform float uCell,uAlphaBg; void main(){ vec4 L=texture(uL,vUv);
      vec3 bg=uBg==1?(mod(floor(gl_FragCoord.x/uCell)+floor(gl_FragCoord.y/uCell),2.)<1.?vec3(26./255.):vec3(34./255.)):uBg==2?vec3(0.):mix(uBot,uTop,vUv.y);
      vec3 c=L.rgb+bg*(1.-clamp(L.a,0.,1.)); o=vec4(sign(c)*pow(abs(c),vec3(2.2)),1.); }`);
    /* quad + instance buffers */
    this.qvao=gl.createVertexArray(); gl.bindVertexArray(this.qvao); const qb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,qb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,.5,-.5,.5,.5,-.5,-.5,.5,.5,-.5,.5]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); this.ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.ib);
    for(let k=0;k<3;k++){ gl.enableVertexAttribArray(1+k); gl.vertexAttribPointer(1+k,4,gl.FLOAT,false,48,k*16); gl.vertexAttribDivisor(1+k,1); }
    this.gvao=gl.createVertexArray(); gl.bindVertexArray(this.gvao); gl.bindBuffer(gl.ARRAY_BUFFER,qb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    this.tvao=gl.createVertexArray(); gl.bindVertexArray(this.tvao); this.tb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.tb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,56,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,56,12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,3,gl.FLOAT,false,56,24); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.FLOAT,false,56,36); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4,1,gl.FLOAT,false,56,52);
    this.groundVao=gl.createVertexArray(); gl.bindVertexArray(this.groundVao); const gb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,gb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-20,0,-20,20,0,-20,20,0,20,-20,0,-20,20,0,20,-20,0,20]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.bindVertexArray(quadVAO); this.meshes={}; this.texs={}; this.buf=new Float32Array(4096); },
  /* three.js geometries used by the demo (examples/main.js MESH_GEOMETRIES) */
  mesh(type){ if(this.meshes[type]) return this.meshes[type]; const P=[],N=[],U=[];
    const tri=(a,b,c,ua=[0,0],ub=[1,0],uc=[0,1])=>{ const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]], n=V3.nrm(V3.crs(e1,e2)); P.push(...a,...b,...c); N.push(...n,...n,...n); U.push(...ua,...ub,...uc); };
    const poly=(V,F,r)=>{ for(const f of F){ const v=f.map(i=>V3.nrm(V[i]).map(x=>x*r)); tri(v[0],v[1],v[2]); } };
    if(type==='BOX'){ for(const [ax,s] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){ const u=(ax+1)%3, v=(ax+2)%3, c=(a,b)=>{ const p=[0,0,0]; p[ax]=.5*s; p[u]=a*.5*s; p[v]=b*.5; return p; };
        const A=c(-1,-1),B=c(1,-1),Cc=c(1,1),Dd=c(-1,1); tri(A,B,Cc,[0,0],[1,0],[1,1]); tri(A,Cc,Dd,[0,0],[1,1],[0,1]); } }
    else if(type==='ICOSAHEDRON'){ const t=(1+Math.sqrt(5))/2; poly([[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]],
      [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]],.5); }
    else if(type==='OCTAHEDRON') poly([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],[[0,2,4],[0,4,3],[0,3,5],[0,5,2],[1,2,5],[1,5,3],[1,3,4],[1,4,2]],.5);
    else if(type==='TETRAHEDRON') poly([[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]],[[2,1,0],[0,3,2],[1,3,0],[2,3,1]],.6);
    else if(type==='TORUS'){ const R0=.4,r=.15,rs=8,ts=24, pt=(i,j)=>{ const u=j/ts*Math.PI*2, v=i/rs*Math.PI*2; return [(R0+r*Math.cos(v))*Math.cos(u),(R0+r*Math.cos(v))*Math.sin(u),r*Math.sin(v)]; },
        nm=(i,j)=>{ const u=j/ts*Math.PI*2, v=i/rs*Math.PI*2; return [Math.cos(v)*Math.cos(u),Math.cos(v)*Math.sin(u),Math.sin(v)]; };
      for(let i=0;i<rs;i++) for(let j=0;j<ts;j++){ const a=[i,j],b=[i+1,j],c=[i+1,j+1],d=[i,j+1]; for(const q of [[a,b,d],[b,c,d]]){ for(const [ii,jj] of q){ P.push(...pt(ii,jj)); N.push(...nm(ii,jj)); U.push(jj/ts,ii/rs); } } } }
    else { /* CYLINDER .3,.3,1,8 */ const n=8, rr=.3; for(let i=0;i<n;i++){ const a0=i/n*Math.PI*2, a1=(i+1)/n*Math.PI*2, p=(a,y)=>[rr*Math.sin(a),y,rr*Math.cos(a)], m=a=>[Math.sin(a),0,Math.cos(a)];
        for(const [a,y] of [[a0,.5],[a0,-.5],[a1,.5],[a1,.5],[a0,-.5],[a1,-.5]]){ P.push(...p(a,y)); N.push(...m(a)); U.push(a/(Math.PI*2),y+.5); }
        tri([0,.5,0],p(a0,.5),p(a1,.5)); tri([0,-.5,0],p(a1,-.5),p(a0,-.5)); } }
    const V=new Float32Array(P.length/3*8); for(let i=0;i<P.length/3;i++) V.set([P[i*3],P[i*3+1],P[i*3+2],N[i*3],N[i*3+1],N[i*3+2],U[i*2],U[i*2+1]],i*8);
    const vao=gl.createVertexArray(), vb=gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4,3,gl.FLOAT,false,32,12); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5,2,gl.FLOAT,false,32,24);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.ib); for(let k=0;k<3;k++){ gl.enableVertexAttribArray(1+k); gl.vertexAttribPointer(1+k,4,gl.FLOAT,false,48,k*16); gl.vertexAttribDivisor(1+k,1); }
    const gv=gl.createVertexArray(); gl.bindVertexArray(gv); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4,3,gl.FLOAT,false,32,12); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5,2,gl.FLOAT,false,32,24);
    gl.bindVertexArray(quadVAO); return this.meshes[type]={vao,gv,n:P.length/3}; },
  /* textures: the 31 example webps + the library's generated defaults (64-px white circle r=30, 1-px white for meshes) */
  texOf(name){ if(this.texs[name]) return this.texs[name]; const t=gl.createTexture(), rec=this.texs[name]={tex:t,ready:false};
    const up=src=>{ gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); rec.ready=true; };
    gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
    if(name==='__circle'||name==='__white'){ const cv=document.createElement('canvas'), S=cv.width=cv.height=name==='__white'?1:64, g=cv.getContext('2d'); g.fillStyle='white';
      if(name==='__white') g.fillRect(0,0,1,1); else { g.beginPath(); g.arc(32,32,30,0,2*Math.PI,false); g.fill(); } up(cv); }
    else if(typeof Assets!=='undefined'&&Assets.image) Assets.image(TP_TEX[name]).then(up,()=>{}); else { const im=new Image(); im.onload=()=>up(im); im.src=TP_TEX[name]; }
    return rec; },
  blend(r){ const b=r.blending, tr=r.transparent!==false;
    if(b==='THREE.AdditiveBlending'){ gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE); }
    else if(b==='THREE.SubtractiveBlending'){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ZERO,gl.ONE_MINUS_SRC_COLOR,gl.ZERO,gl.ONE); }
    else if(b==='THREE.MultiplyBlending'){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ZERO,gl.SRC_COLOR,gl.ZERO,gl.SRC_ALPHA); }
    else if(b==='THREE.NoBlending'||!tr) gl.disable(gl.BLEND);
    else { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA); }
    if(r.depthTest===false) gl.disable(gl.DEPTH_TEST); else { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); } gl.depthMask(r.depthWrite===true); },
  texName(s,ctx){ const ov=ctx.texOverride; if(ov&&ov!=='Upstream') return ov; const id=s.tex; if(id&&TP_TEXID[id]) return TP_TEXID[id]; return s.type==='MESH'?'__white':'__circle'; },
  /* draw every system of a player; ctx {V,P,eye,cf,cr,K,tint,hue,soft,gy,texOverride} */
  draw(pl,ctx){ this.init(); const sys=pl.systems.filter(s=>s.N); const vz=s=>{ const m=s.M, v=ctx.V; return v[2]*m[12]+v[6]*m[13]+v[10]*m[14]+v[14]; };
    const opaque=sys.filter(s=>s.C.renderer.transparent===false), trans=sys.filter(s=>s.C.renderer.transparent!==false).sort((a,b)=>vz(a)-vz(b));
    for(const s of [...opaque,...trans]) this.drawSys(s,ctx);
    gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); },
  drawSys(s,ctx){ const C=s.C, r=C.renderer, tsa=C.textureSheetAnimation, bg=r.backgroundColor||{r:1,g:1,b:1}, tex=this.texOf(this.texName(s,ctx));
    const U={uM:s.M,uV:ctx.V,uP:ctx.P,uK:ctx.K,uSz:ctx.sz??1,uTint:ctx.tint,uHue:ctx.hue,uTex:tex,uTiles:[tsa.tiles.x,tsa.tiles.y],uFPS:{i:tsa.timeMode==='FPS'?1:0},uFps:tsa.fps,
      uDisc:{i:r.discardBackgroundColor?1:0},uBg:[TPX.s2l(bg.r),TPX.s2l(bg.g),TPX.s2l(bg.b)],uTol:r.backgroundColorTolerance,uSoft:{i:ctx.soft?1:0},uSoftI:ctx.softI||1,uGY:ctx.gy??-2.5,uEye:ctx.eye,uCF:ctx.cf,uCamR:ctx.cr};
    this.blend(ctx.blend&&ctx.blend!=='Upstream'?{...r,blending:ctx.blend==='Additive'?'THREE.AdditiveBlending':'THREE.NormalBlending'}:r);
    if(s.type==='TRAIL'){ const v=s.tv; if(!v||!v.length) return; const d=(!this.tbuf||this.tbuf.length<v.length)?(this.tbuf=new Float32Array(v.length*1.5|0)):this.tbuf; d.set(v);
      use(this.pT,U); gl.bindVertexArray(this.tvao); gl.bindBuffer(gl.ARRAY_BUFFER,this.tb); gl.bufferData(gl.ARRAY_BUFFER,d.subarray(0,v.length),gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES,0,v.length/14); return; }
    const mesh=s.type==='MESH'; U.uMesh={i:mesh?1:0};
    if(s.gpu){ const G={...U,uD0:s.A[0],uD1:s.A[1],uD2:s.A[2],uS0:s.S[0],uS1:s.S[1],uS2:s.S[2],uLC:s.lutC,uT:s.tSec,uW:{i:s.W}};
      if(mesh){ const m=this.mesh(s.meshType||'BOX'); use(this.pMG,G); gl.bindVertexArray(m.gv); gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,s.N); }
      else { use(this.pBG,G); gl.bindVertexArray(this.gvao); gl.drawArraysInstanced(gl.TRIANGLES,0,6,s.N); } return; }
    let n=0; if(this.buf.length<s.N*12) this.buf=new Float32Array(s.N*12); const B=this.buf;
    for(let i=0;i<s.N;i++){ if(!s.act[i]) continue; const k=n*12, j=i*3; B[k]=s.pos[j]; B[k+1]=s.pos[j+1]; B[k+2]=s.pos[j+2]; B[k+3]=s.size[i];
      B[k+4]=s.col[j]; B[k+5]=s.col[j+1]; B[k+6]=s.col[j+2]; B[k+7]=s.a[i]; B[k+8]=s.rot[i]; B[k+9]=s.frame[i]; B[k+10]=s.lt[i]; B[k+11]=s.sl[i]; n++; }
    if(!n) return; gl.bindBuffer(gl.ARRAY_BUFFER,this.ib); gl.bufferData(gl.ARRAY_BUFFER,B.subarray(0,n*12),gl.STREAM_DRAW);
    if(mesh){ const m=this.mesh(s.meshType||'BOX'); use(this.pM,U); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,n); }
    else { use(this.pB,U); gl.bindVertexArray(this.qvao); gl.drawArraysInstanced(gl.TRIANGLES,0,6,n); } },
  ground(ctx,y,col){ this.init(); use(this.pGround,{uVP:M4.mul(ctx.P,ctx.V),uC:col}); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    const m=M4.mul(ctx.P,ctx.V); const T=new Float32Array(16); T.set([1,0,0,0,0,1,0,0,0,0,1,0,0,y,0,1]); use(this.pGround,{uVP:M4.mul(m,T),uC:col}); gl.bindVertexArray(this.groundVao); gl.drawArrays(gl.TRIANGLES,0,6); gl.bindVertexArray(quadVAO); }
};
const TP_TEXID={FLAME:'flame',CLOUD:'cloud',SNOWFLAKE:'snowflake',GRADIENT_POINT:'gradient-point',VORTEX:'vortex',STAR:'star',POINT:'point',PLUS_TOON:'plus-toon',SNOWFLAKE_DETAILED:'snowflake-detailed',SQUARE:'square',CIRCLE:'circle',LEAF_TOON:'leaf-toon',SKULL:'skull',ROCKS:'rocks',STARBURST:'starbust',SOFT_SMOKE:'soft-smoke',BUBBLES:'bubbles',FEATHER:'feather'};

/* =====================================================================
   tpFX — one FX Lab effect per upstream example. Camera defaults are the
   demo's (fov 45°, eye (0,0,15) → origin; the soft-particle example uses
   eye (0,4,12) → (0,−2,0) with the 40×40 #444 ground at y = −2.5).
   Extras on top of the faithful playback: live emission / size / speed /
   lifetime / gravity / noise / trail-width multipliers, hue + tint, any of
   the 31 textures, blend override, LOCAL↔WORLD switch and a moving emitter
   (shows how LOCAL particles ride along and WORLD ones are left behind).
   ===================================================================== */
const TP_TEX_NAMES=Object.keys(TP_TEX);
function tpFX(ex){ const C0=ex.config, soft=!!ex.softParticles, subs=C0.subEmitters||[];
  const trail=(C0.renderer?.rendererType==='TRAIL')||subs.some(s=>s.config?.renderer?.rendererType==='TRAIL');
  const id='tp_'+ex.id.replace(/-/g,'_'), big=(C0.maxParticles||100)>20000;
  const fx={ id, name:ex.title, tag:'three-particles · '+ex.tags.filter(t=>!/^(basic|intermediate|advanced)$/.test(t)).slice(0,3).join(' · '),
    blurb:ex.desc+(ex.tags.includes('vfx-rack')?' Played by FX Lab\'s native port of @newkrok/three-particles.':' Upstream example config from @newkrok/three-particles, played by FX Lab\'s native port of the library'+(big?' (GPU simulation path).':'.')),
    schema:{ Playback:{ timeScale:[1,0,3,.01,'Time scale'], restart:[0,0,20,.1,'Auto restart (s, 0=off)'], prewarm:[0,0,10,.1,'Prewarm (s)'] },
      Emitter:{ rate:[1,0,4,.01,'Emission ×'], size:[1,.1,4,.01,'Size ×'], speed:[1,0,4,.01,'Speed ×'], life:[1,.1,4,.01,'Lifetime ×'], gravity:[1,-2,4,.01,'Gravity ×'], noise:[1,0,4,.01,'Noise ×'],
        ...(trail?{trailWidth:[1,.1,4,.01,'Trail width ×']}:{}),
        texture:{v:'Upstream',options:['Upstream',...TP_TEX_NAMES],label:'Texture'}, blend:{v:'Upstream',options:['Upstream','Normal','Additive'],label:'Blending'},
        space:{v:'Upstream',options:['Upstream','Local','World'],label:'Simulation space'}, motion:{v:'Static',options:['Static','Circle','Figure 8','Bob'],label:'Emitter motion'},
        motionSpeed:[1,0,4,.01,'Motion speed'], motionSize:[2.5,0,8,.1,'Motion radius'] },
      Look:{ hue:[0,-180,180,1,'Hue shift°'], tint:'#ffffff', backdrop:{v:'Dark',options:['Dark','Card checker','Black'],label:'Backdrop'}, bgTop:'#1f2228', bgBottom:'#0b0c0f',
        supersample:{v:1.5,min:1,max:2,step:.25,label:'Supersample'}, camDist:[ex.cam?.dist??(soft?12:15),3,60,.1,'Camera dist.'], camHeight:[ex.cam?.height??(soft?4:0),-20,30,.1,'Camera height'], targetY:[ex.cam?.ty??(soft?-2:0),-10,10,.1,'Look-at height'],
        orbit:[0,-3.14,3.14,.01,'Orbit'], autoOrbit:[0,0,.5,.005,'Auto orbit'], fov:[45,20,90,1,'Field of view°'] } },
    presets:{ 'Upstream':{}, 'Slow motion':{timeScale:.3}, 'Dense':{rate:2.5}, 'On the move':{motion:'Figure 8',motionSpeed:1,autoOrbit:.04}, 'Demo card':{backdrop:'Card checker'} },
    postDefaults:{tonemap:'None',bloom:.15,bloomThresh:1.5,vignette:.2,grain:.01},
    init(){ TPR.init(); },
    live(P){ return {rateMul:P.rate,speedMul:P.speed,lifeMul:P.life,gMul:P.gravity,nzMul:P.noise,twMul:P.trailWidth??1}; },
    build(P){ this.pl=new TPX.TPPlayer(ex,P,{space:P.space}); this.space=P.space; this.T=0; this.lastR=0; this.pl.setLive(this.live(P)); this.motion(P);
      const n=Math.round((P.prewarm||0)*60); for(let k=0;k<n;k++) this.pl.step(1/60); },
    dispose(){ if(this.pl) for(const s of this.pl.systems) if(s.dispose) s.dispose(); this.pl=null; if(this.L){ this.L.dispose(); this.L=null; } },
    update(dt,t,P){ if(!this.pl||this.space!==P.space){ if(this.pl) for(const s of this.pl.systems) if(s.dispose) s.dispose(); this.build(P); }
      const h=Math.min(dt,.1)*P.timeScale; this.T+=h;
      if(P.restart>0&&this.T-this.lastR>P.restart){ this.lastR=this.T; for(const s of this.pl.systems) if(s.dispose) s.dispose(); this.build(P); this.lastR=this.T=0; }
      this.motion(P); this.pl.setLive(this.live(P)); this.pl.step(h); },
    /* emitter motion: offsets the root's authored transform position */
    motion(P){ const R=P.motionSize, w=P.motionSpeed, m=P.motion, r=this.pl.root, b=this.pl.base||(this.pl.base=r.wpos.slice());
      const f=m==='Static'?null:m==='Circle'?(t=>[Math.cos(t*w*1.3)*R,0,Math.sin(t*w*1.3)*R]):m==='Figure 8'?(t=>[Math.sin(t*w*1.2)*R,Math.sin(t*w*2.4)*R*.35,Math.sin(t*w*2.4)*R*.2]):(t=>[0,Math.sin(t*w*2)*R*.5,0]);
      if(f) this.pl.motion=t=>{ const p=f(t); return [p[0]+b[0],p[1]+b[1],p[2]+b[2]]; };
      else if(this.pl.motion){ this.pl.motion=null; r.wpos=b.slice(); r.objM=TPX.compose(b,r.q,r.scale); if(!r.world) r.M=r.objM; } },
    render(out,P,t){ if(!this.pl) this.build(P); TPR.init(); const ss=P.supersample||1, w=Math.max(2,Math.round(out.w*ss)), hh=Math.max(2,Math.round(out.h*ss));
      if(!this.L||this.L.w!==w||this.L.h!==hh){ if(this.L) this.L.dispose(); this.L=FXR.gbuffer(w,hh,[{}]); }
      const a=P.orbit+t*P.autoOrbit, ta=[0,P.targetY,0], eye=[Math.sin(a)*P.camDist,P.camHeight,Math.cos(a)*P.camDist], V=M4.look(eye,ta,[0,1,0]), Pm=M4.persp(P.fov*Math.PI/180,out.w/out.h,.1,300);
      const cf=V3.nrm(V3.sub(ta,eye)), cr=V3.nrm(V3.crs(cf,[0,1,0])); this.cam={eye,cf,cr,V,P:Pm};
      target(this.L); gl.clearColor(0,0,0,0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const ctx={V,P:Pm,eye,cf,cr,K:.18828*P.size,sz:P.size,tint:hex2rgb(P.tint),hue:P.hue*Math.PI/180,soft,softI:ex.softParticlesIntensity||1.5,gy:-2.5,texOverride:P.texture,blend:P.blend};
      if(soft) TPR.ground(ctx,-2.5,[.267,.267,.267]);
      TPR.draw(this.pl,ctx); this.count=this.pl.count();
      pass(TPR.comp,{uL:this.L.T[0],uTop:hex2rgb(P.bgTop),uBot:hex2rgb(P.bgBottom),uBg:{i:P.backdrop==='Card checker'?1:P.backdrop==='Black'?2:0},uCell:out.h*8/220},out); },
    hud(){ const p=this.pl; return p?`particles ${this.count||0} · systems ${p.systems.length} · ${p.root.gpu?'GPU':'CPU'} simulation · ${p.root.type.toLowerCase()} renderer`:''; },
    pointer(e,P){ if(e.first){ if(this.pl) for(const s of this.pl.systems) if(s.dispose) s.dispose(); this.build(P); return; }
      P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*20,-20,30); return ['orbit','camHeight']; } };
  /* per-example default overrides (ex.def) */
  for(const [k,v] of Object.entries(ex.def||{})) for(const g of Object.values(fx.schema)) if(k in g){ if(Array.isArray(g[k])) g[k][0]=v; else if(typeof g[k]==='object') g[k].v=v; else g[k]=v; }
  return fx; }
/* one more three-particles config from vfx-rack (dstewart3919/vfx-rack public/fx/nk/effects/sand-storm.json) — the only nk entry there that is not an upstream example */
TP_EX.push({id:'sand-storm',title:'Sand Storm',cam:{dist:8,height:1.2,ty:.5},def:{size:4,rate:2},desc:'A sideways cone of sand-coloured cloud puffs pushed through noise — a three-particles config authored for vfx-rack.',tags:['vfx-rack','noise','smoke'],textureId:'CLOUD',config:{"transform":{"rotation":{"x":0,"y":90,"z":0},"position":{"x":-1.2,"y":0.35,"z":0}},"startLifetime":{"min":1.2,"max":1.9},"startSpeed":{"min":1.8,"max":3.2},"startSize":{"min":0.7,"max":1.8},"startOpacity":{"min":0.28,"max":0.5},"startRotation":{"min":-360,"max":360},"shape":{"shape":"CONE","cone":{"angle":48,"radius":0.7,"radiusThickness":1}},"renderer":{"blending":"THREE.NormalBlending","discardBackgroundColor":true,"backgroundColorTolerance":0.4,"backgroundColor":{"r":0,"g":0,"b":0}},"sizeOverLifetime":{"isActive":true,"lifetimeCurve":{"bezierPoints":[{"x":0,"y":0.625,"percentage":0},{"x":0.2666,"y":0.845},{"x":0.3596,"y":0.4551},{"x":0.5066,"y":0.49,"percentage":0.5066},{"x":0.6966,"y":0.5349},{"x":0.6366,"y":0.99},{"x":1,"y":1,"percentage":1}]}},"opacityOverLifetime":{"isActive":true,"lifetimeCurve":{"bezierPoints":[{"x":0,"y":0.0799,"percentage":0},{"x":0.0666,"y":0.85},{"x":0.1674,"y":1.0337},{"x":0.5,"y":1,"percentage":0.5},{"x":0.9933,"y":0.95},{"x":0.9966,"y":0.96},{"x":1,"y":0,"percentage":1}]}},"rotationOverLifetime":{"isActive":true,"min":-22.4,"max":24.3},"noise":{"isActive":true,"useRandomOffset":true,"strength":0.35,"positionAmount":0.85,"rotationAmount":1.677},"startColor":{"min":{"r":0.72,"g":0.58,"b":0.32},"max":{"r":0.95,"g":0.78,"b":0.45}},"gravity":0.2,"emission":{"rateOverTime":90},"maxParticles":320}});
const TP_FX=TP_EX.map(tpFX);
/* v156: three names were shared with effects elsewhere in the library (Explosion, Fireworks, Falling Leaves); these say which pack they come from */
TP_FX.forEach(f=>{ if(['tp_explosion','tp_fireworks','tp_falling_leaves'].includes(f.id)) f.name+=' (three-particles)'; });
