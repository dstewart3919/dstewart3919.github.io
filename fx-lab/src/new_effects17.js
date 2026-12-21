/* =====================================================================
   85–95 — three.quarks port (MIT © 2019 Forrest Sun, github.com/Alchemist0823/three.quarks)
   QK: a native WebGL2 re-implementation of the three.quarks particle runtime
   (Unity Shuriken-style), reading the SAME JSON format its editor/QuarksLoader
   exports — so the three example exports run as-is from QK_DATA.
   Also exposed as FXR.particles so any example can use it like a library.
   · Systems: duration / looping / prewarm / worldSpace / onlyUsedByOther,
     emissionOverTime + bursts (count, probability), start life/speed/size/
     rotation/colour/tile generators, texture-sheet tiles (u×v)
   · Generators: ConstantValue, IntervalValue, PiecewiseBezier, CLinearFunction,
     ConstantColor, ColorRange, RandomColor, Gradient, RandomColorBetweenGradient, Euler
   · Shapes: point, sphere, hemisphere, cone, circle, donut, rectangle, grid
   · Behaviors: ColorOverLife, SizeOverLife, RotationOverLife, Rotation3DOverLife,
     FrameOverLife, SpeedOverLife, LimitSpeedOverLife, ForceOverLife, ApplyForce,
     GravityForce, OrbitOverLife, Noise, TurbulenceField, ApplyCollision (ground),
     EmitSubParticleSystem (death / birth / frame)
   · Render modes: BillBoard, StretchedBillBoard, Mesh (plane/sphere/box/capsule/
     leaf/exported mesh), Trail (ribbons), HorizontalBillBoard, VerticalBillBoard —
     one instanced draw per system, additive / normal / opaque, colour-as-alpha,
     alpha test, soft fade against the scene's linear depth
   Textures from the original demos are replaced by procedural look-alikes.
   ===================================================================== */
const QK=(()=>{
  const R=Math.random;
  const bez=(f,u)=>{ const a=1-u; return a*a*a*f.p0+3*a*a*u*f.p1+3*a*u*u*f.p2+u*u*u*f.p3; };
  const pwb=(fs,t)=>{ let i=fs.length-1; while(i>0&&t<fs[i].start) i--; const s0=fs[i].start, s1=i+1<fs.length?fs[i+1].start:1; return bez(fs[i].function,Math.min(1,Math.max(0,(t-s0)/Math.max(1e-6,s1-s0)))); };
  const kv=k=>typeof k.value==='number'?k.value:[k.value.r,k.value.g,k.value.b];
  const clin=(keys,t)=>{ if(!keys||!keys.length) return 1; if(t<=keys[0].pos) return kv(keys[0]); for(let i=1;i<keys.length;i++) if(t<=keys[i].pos){ const a=kv(keys[i-1]), b=kv(keys[i]), u=(t-keys[i-1].pos)/Math.max(1e-6,keys[i].pos-keys[i-1].pos);
      return typeof a==='number'?a+(b-a)*u:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]; } return kv(keys[keys.length-1]); };
  const col=c=>Array.isArray(c)?[c[0],c[1],c[2],c[3]??1]:[c.r,c.g,c.b,c.a??1];
  const grad=(g,t,o)=>{ const c=clin(g.color.keys,t), a=g.alpha?clin(g.alpha.keys,t):1; o[0]=c[0]; o[1]=c[1]; o[2]=c[2]; o[3]=a; return o; };
  /* numeric generator: {i(p) init per particle, v(p,t)} */
  function V(sys,j){
    if(j==null) return {i(){},v:()=>0}; if(typeof j==='number') return {i(){},v:()=>j};
    switch(j.type){
      case 'ConstantValue': return {i(){},v:()=>j.value};
      case 'IntervalValue': { const s=sys.slot(); return {i(p){ p.r[s]=R(); },v:(p)=>j.a+(j.b-j.a)*(p?p.r[s]:R()),interval:true,a:j.a,b:j.b}; }
      case 'PiecewiseBezier': return {i(){},v:(p,t)=>pwb(j.functions,t),bezier:true};
      case 'CLinearFunction': return {i(){},v:(p,t)=>clin(j.keys,t)};
    } return {i(){},v:()=>0};
  }
  /* colour generator: v(p,t,out4) */
  function C(sys,j){
    switch(j.type){
      case 'ConstantColor': { const c=col(j.color); return {i(){},v:(p,t,o)=>{ o[0]=c[0];o[1]=c[1];o[2]=c[2];o[3]=c[3]; }}; }
      case 'ColorRange': { const a=col(j.a), b=col(j.b); return {i(){},v:(p,t,o)=>{ for(let k=0;k<4;k++) o[k]=a[k]+(b[k]-a[k])*t; }}; }
      case 'RandomColor': { const a=col(j.a), b=col(j.b), s=sys.slot(); return {i(p){ p.r[s]=R(); },v:(p,t,o)=>{ const u=p.r[s]; for(let k=0;k<4;k++) o[k]=a[k]+(b[k]-a[k])*u; }}; }
      case 'Gradient': return {i(){},v:(p,t,o)=>grad(j,t,o)};
      case 'RandomColorBetweenGradient': { const s=sys.slot(), A=[0,0,0,0], B=[0,0,0,0]; return {i(p){ p.r[s]=R(); },v:(p,t,o)=>{ grad(j.gradient1,t,A); grad(j.gradient2,t,B); const u=p.r[s]; for(let k=0;k<4;k++) o[k]=A[k]+(B[k]-A[k])*u; }}; }
    } return {i(){},v:(p,t,o)=>{ o[0]=o[1]=o[2]=o[3]=1; }};
  }
  /* quaternion helpers */
  const qMul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const qAx=(ax,an)=>{ const s=Math.sin(an/2); return [ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(an/2)]; };
  const qEuler=(x,y,z,ord)=>{ const Q={X:qAx([1,0,0],x),Y:qAx([0,1,0],y),Z:qAx([0,0,1],z)}; const o=(ord||'XYZ'); return qMul(qMul(Q[o[0]],Q[o[1]]),Q[o[2]]); };
  const qLook=d=>{ const l=Math.hypot(d[0],d[1],d[2]); if(l<1e-6) return [0,0,0,1]; const z=[d[0]/l,d[1]/l,d[2]/l], up=Math.abs(z[1])>.99?[1,0,0]:[0,1,0];
    let x=V3.nrm(V3.crs(up,z)); const y=V3.crs(z,x); const m=[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]], tr=m[0]+m[4]+m[8];
    if(tr>0){ const s=.5/Math.sqrt(tr+1); return [(m[7]-m[5])*s,(m[2]-m[6])*s,(m[3]-m[1])*s,.25/s]; }
    if(m[0]>m[4]&&m[0]>m[8]){ const s=2*Math.sqrt(1+m[0]-m[4]-m[8]); return [.25*s,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s]; }
    if(m[4]>m[8]){ const s=2*Math.sqrt(1+m[4]-m[0]-m[8]); return [(m[1]+m[3])/s,.25*s,(m[5]+m[7])/s,(m[2]-m[6])/s]; }
    const s=2*Math.sqrt(1+m[8]-m[0]-m[4]); return [(m[2]+m[6])/s,(m[5]+m[7])/s,.25*s,(m[3]-m[1])/s]; };
  /* emitter shapes (local frame; cone/circle face +z / xy plane as in three.quarks) */
  function S(j){ const rad=j.radius??1, arc=j.arc??Math.PI*2, th=Math.min(1,Math.max(0,j.thickness??1));
    const lerp=(a,b,u)=>a+(b-a)*u, sph=(p,phi,theta,r,mesh)=>{ const sp=Math.sin(phi); p.pos=[sp*Math.cos(theta),sp*Math.sin(theta),Math.cos(phi)];
      p.vel=p.pos.map(v=>v*p.startSpeed); p.pos=p.pos.map(v=>v*r); if(p.q&&mesh&&p.qid) p.q=qLook(p.pos); };
    switch(j.type){
      case 'sphere': return p=>sph(p,Math.acos(2*R()-1),R()*arc,rad*lerp(1-th,1,R()),1);
      case 'hemisphere': return p=>sph(p,Math.acos(R()),R()*arc,rad*lerp(1-th,1,R()),1);
      case 'cone': { const ang=j.angle??.5; return p=>{ const r=Math.sqrt(lerp(1-th,1,R())), t=R()*arc, x=r*Math.cos(t), y=r*Math.sin(t), a=ang*r;
        p.vel=[x*Math.sin(a)*p.startSpeed,y*Math.sin(a)*p.startSpeed,Math.cos(a)*p.startSpeed]; p.pos=[x*rad,y*rad,0]; }; }
      case 'circle': return p=>{ const r=lerp(1-th,1,R()), t=R()*arc, d=[Math.cos(t),Math.sin(t),0]; p.vel=d.map(v=>v*p.startSpeed); p.pos=d.map(v=>v*rad*r); };
      case 'donut': { const dr=j.donutRadius??.2; return p=>{ const t=R()*arc, ph=R()*Math.PI*2, r=lerp(1-th,1,R()), ct=Math.cos(t), st=Math.sin(t);
        const off=[dr*r*Math.cos(ph)*ct,dr*r*Math.cos(ph)*st,dr*r*Math.sin(ph)]; p.pos=[rad*ct+off[0],rad*st+off[1],off[2]]; const l=Math.hypot(...off)||1; p.vel=off.map(v=>v/l*p.startSpeed); }; }
      case 'rectangle': { const w=j.width??1, h=j.height??1; return p=>{ const per=2*(w+h), d=R()*per; let x,y;
        if(d<w){x=d-w/2;y=-h/2;} else if(d<w+h){x=w/2;y=d-w-h/2;} else if(d<2*w+h){x=w/2-(d-w-h);y=h/2;} else {x=-w/2;y=h/2-(d-2*w-h);}
        const k=lerp(1,1-th,R()); p.pos=[x*k,y*k,0]; p.vel=[0,0,p.startSpeed]; }; }
      case 'grid': { const w=j.width??1, h=j.height??1, ro=j.row??10, co=j.column??10; return p=>{ const r=Math.floor(R()*ro), c=Math.floor(R()*co); p.pos=[c*w/co-w/2,r*h/ro-h/2,0]; p.vel=[0,0,p.startSpeed]; }; }
      default: return p=>{ const t=R()*Math.PI*2, ph=Math.acos(2*R()-1), r=Math.cbrt(R()), sp=Math.sin(ph); p.pos=[0,0,0]; p.vel=[r*sp*Math.cos(t)*p.startSpeed,r*sp*Math.sin(t)*p.startSpeed,r*Math.cos(ph)*p.startSpeed]; if(p.q&&p.qid) p.q=qLook(p.vel); };
    } }
  /* matrices (column-major, like three.js) */
  const m4=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const mMul=(a,b)=>{ const o=new Float32Array(16); for(let c=0;c<4;c++) for(let r=0;r<4;r++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+r]*b[c*4+k]; o[c*4+r]=s; } return o; };
  const xP=(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];
  const xD=(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]];
  const TRS=(t=[0,0,0],r=[0,0,0],s=1)=>{ const q=qEuler(r[0],r[1],r[2],'XYZ'), [x,y,z,w]=q, m=m4();
    m[0]=(1-2*(y*y+z*z))*s; m[1]=2*(x*y+z*w)*s; m[2]=2*(x*z-y*w)*s; m[4]=2*(x*y-z*w)*s; m[5]=(1-2*(x*x+z*z))*s; m[6]=2*(y*z+x*w)*s; m[8]=2*(x*z+y*w)*s; m[9]=2*(y*z-x*w)*s; m[10]=(1-2*(x*x+y*y))*s;
    m[12]=t[0]; m[13]=t[1]; m[14]=t[2]; return m; };
  const qFromMat=(m)=>{ const sx=Math.hypot(m[0],m[1],m[2])||1, sy=Math.hypot(m[4],m[5],m[6])||1, sz=Math.hypot(m[8],m[9],m[10])||1;
    const a=[m[0]/sx,m[4]/sy,m[8]/sz,m[1]/sx,m[5]/sy,m[9]/sz,m[2]/sx,m[6]/sy,m[10]/sz], tr=a[0]+a[4]+a[8];
    if(tr>0){ const s=.5/Math.sqrt(tr+1); return [(a[7]-a[5])*s,(a[2]-a[6])*s,(a[3]-a[1])*s,.25/s]; }
    if(a[0]>a[4]&&a[0]>a[8]){ const s=2*Math.sqrt(1+a[0]-a[4]-a[8]); return [.25*s,(a[1]+a[3])/s,(a[2]+a[6])/s,(a[7]-a[5])/s]; }
    if(a[4]>a[8]){ const s=2*Math.sqrt(1+a[4]-a[0]-a[8]); return [(a[1]+a[3])/s,.25*s,(a[5]+a[7])/s,(a[2]-a[6])/s]; }
    const s=2*Math.sqrt(1+a[8]-a[0]-a[4]); return [(a[2]+a[6])/s,(a[5]+a[7])/s,.25*s,(a[3]-a[1])/s]; };
  /* value noise for Noise / TurbulenceField */
  const nz=(x,y,z)=>{ const h=(a,b,c)=>{ const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453; return s-Math.floor(s); };
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z); let fx=x-ix,fy=y-iy,fz=z-iz; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy); fz=fz*fz*(3-2*fz);
    const L=(a,b,t)=>a+(b-a)*t; return 2*L(L(L(h(ix,iy,iz),h(ix+1,iy,iz),fx),L(h(ix,iy+1,iz),h(ix+1,iy+1,iz),fx),fy),L(L(h(ix,iy,iz+1),h(ix+1,iy,iz+1),fx),L(h(ix,iy+1,iz+1),h(ix+1,iy+1,iz+1),fx),fy),fz)-1; };
  /* behaviors */
  function Bh(sys,j){ const lt=p=>p.age/p.life;
    switch(j.type){
      case 'ColorOverLife': { const g=C(sys,j.color), o=[0,0,0,0]; return {i(p){g.i(p);},u(p){ g.v(p,lt(p),o); for(let k=0;k<4;k++) p.col[k]=o[k]*p.sc[k]; }}; }
      case 'SizeOverLife': { const g=V(sys,j.size); return {i(p){g.i(p);},u(p){ const s=g.v(p,lt(p)); p.size[0]=p.ss[0]*s; p.size[1]=p.ss[1]*s; p.size[2]=p.ss[2]*s; }}; }
      case 'RotationOverLife': { const g=V(sys,j.angularVelocity); return {i(p){g.i(p);},u(p,dt){ if(!p.q) p.rot+=dt*g.v(p,lt(p)); }}; }
      case 'Rotation3DOverLife': { const s=sys.slot(), g=V(sys,j.speed||j.angularVelocity||{type:'IntervalValue',a:1,b:3});
        return {i(p){ g.i(p); p.r[s]=R(); p.ax=V3.nrm([R()-.5,R()-.5,R()-.5]); },u(p,dt){ if(p.q) p.q=qMul(p.q,qAx(p.ax,dt*g.v(p,lt(p)))); }}; }
      case 'FrameOverLife': { const g=V(sys,j.frame); return {i(p){ g.i(p); if(!g.bezier) p.tile=Math.floor(g.v(p,0)); },u(p){ if(g.bezier) p.tile=g.v(p,lt(p)); }}; }
      case 'SpeedOverLife': { const g=V(sys,j.speed); return {i(p){g.i(p);},u(p){ p.spd=g.v(p,lt(p)); }}; }
      case 'LimitSpeedOverLife': { const g=V(sys,j.speed); return {i(p){g.i(p);},u(p,dt){ const s=Math.hypot(...p.vel), l=g.v(p,lt(p)); if(s>l){ const f=1-(s-l)/s*j.dampen*dt*20; p.vel=p.vel.map(v=>v*Math.max(f,0)); } }}; }
      case 'ForceOverLife': { const x=V(sys,j.x), y=V(sys,j.y), z=V(sys,j.z); return {i(p){x.i(p);y.i(p);z.i(p);},u(p,dt){ const t=lt(p); p.vel[0]+=x.v(p,t)*dt; p.vel[1]+=y.v(p,t)*dt; p.vel[2]+=z.v(p,t)*dt; }}; }
      case 'ApplyForce': { const d=j.direction, m=V(sys,j.magnitude); const mv=m.v(null,0); return {i(){},u(p,dt){ p.vel[0]+=d[0]*mv*dt; p.vel[1]+=d[1]*mv*dt; p.vel[2]+=d[2]*mv*dt; }}; }
      case 'GravityForce': { const c=j.center; return {i(){},u(p,dt){ const d=[c[0]-p.pos[0],c[1]-p.pos[1],c[2]-p.pos[2]], l2=Math.max(.05,d[0]*d[0]+d[1]*d[1]+d[2]*d[2]), l=Math.sqrt(l2); for(let k=0;k<3;k++) p.vel[k]+=d[k]/l*j.magnitude/l2*dt; }}; }
      case 'OrbitOverLife': { const g=V(sys,j.orbitSpeed), ax=V3.nrm(j.axis||[0,1,0]); return {i(p){g.i(p);},u(p,dt){ const a=g.v(p,lt(p))*dt, d=V3.dot(p.pos,ax), pr=[ax[0]*d,ax[1]*d,ax[2]*d], r=[p.pos[0]-pr[0],p.pos[1]-pr[1],p.pos[2]-pr[2]];
        const c=Math.cos(a), s=Math.sin(a), cr=V3.crs(ax,r); for(let k=0;k<3;k++) p.pos[k]=pr[k]+r[k]*c+cr[k]*s; }}; }
      case 'Noise': { const f=V(sys,j.frequency), pw=V(sys,j.power), pa=V(sys,j.positionAmount??{type:'ConstantValue',value:1}), ra=V(sys,j.rotationAmount??{type:'ConstantValue',value:0});
        return {i(p){ f.i(p); pw.i(p); p.nseed=R()*100; p.lastN=[0,0,0]; },u(p){ const t=lt(p), fr=f.v(p,t), P=pw.v(p,t)*pa.v(p,t);
          const n=[nz(p.nseed,p.age*fr,0)*P,nz(p.nseed+31,p.age*fr,0)*P,nz(p.nseed+67,p.age*fr,0)*P]; for(let k=0;k<3;k++){ p.pos[k]+=n[k]-p.lastN[k]; } p.lastN=n;
          const r=ra.v(p,t); if(r>0&&!p.q) p.rot+=nz(p.nseed+91,p.age*fr,0)*Math.PI*r*.05; }}; }
      case 'TurbulenceField': { const sc=j.scale||[1,1,1], vm=j.velocityMultiplier||[1,1,1], ts=j.timeScale||[1,1,1], oc=j.octaves||1; return {i(){},u(p,dt){ const T=sys.time;
        for(let k=0;k<3;k++){ let v=0,lv=1; for(let o=0;o<oc;o++){ v+=nz(p.pos[0]/sc[0]*lv+k*17,p.pos[1]/sc[1]*lv,p.pos[2]/sc[2]*lv+T*ts[k])/lv; lv*=2; } p.vel[k]+=v*vm[k]*dt; } }}; }
      case 'ApplyCollision': { const y=j.planeY??0, b=j.bounce??.5; return {i(){},u(p){ if(p.pos[1]<=y&&p.vel[1]<0){ p.pos[1]=y; p.vel[1]=-p.vel[1]*b; p.vel[0]*=b; p.vel[2]*=b; } }}; }
      case 'EmitSubParticleSystem': { const subs=[]; const mode=j.mode??0, prob=j.emitProbability??1;
        const mat=(p,m)=>{ const w=sys.worldSpace?p.pos:xP(sys.M,p.pos); const q=j.useVelocityAsBasis?qLook(sys.worldSpace?p.vel:xD(sys.M,p.vel)):[0,0,0,1]; const M=m4(), [x,y,z,ww]=q;
          M[0]=1-2*(y*y+z*z); M[1]=2*(x*y+z*ww); M[2]=2*(x*z-y*ww); M[4]=2*(x*y-z*ww); M[5]=1-2*(x*x+z*z); M[6]=2*(y*z+x*ww); M[8]=2*(x*z+y*ww); M[9]=2*(y*z-x*ww); M[10]=1-2*(x*x+y*y); M[12]=w[0]; M[13]=w[1]; M[14]=w[2]; return M; };
        const fire=p=>{ if(R()>prob||!j.sub) return; subs.push({time:0,wait:0,burst:0,M:mat(p),p}); };
        return {i(){},u(p,dt){ if(mode===2) fire(p); else if(mode===1&&p.age===0) fire(p); else if(mode===0&&p.age+dt>=p.life) fire(p); },
          f(dt){ const s=j.sub; if(!s) return; for(let i=0;i<subs.length;i++){ const e=subs[i]; if(e.time>=s.duration){ subs[i]=subs[subs.length-1]; subs.length--; i--; continue; }
            if(e.p&&e.p.age<e.p.life) e.M=mat(e.p); else e.p=null; s.emit(dt,e,e.M); } },reset(){ subs.length=0; }}; }
    } return PLUG[j.type]?PLUG[j.type](sys,j,V):null;
  }
  const PLUG={};
  /* ---- particle system ---- */
  class Sys{
    constructor(ps,ctx,uuid){
      this.uuid=uuid; this.nslot=0; this.ps=ps; this.duration=ps.duration??1; this.looping=ps.looping??true; this.prewarm=ps.prewarm; this.worldSpace=ps.worldSpace??true;
      this.only=!!ps.onlyUsedByOther; this.renderMode=ps.renderMode??0; this.renderOrder=ps.renderOrder??0;
      const rs=ps.rendererEmitterSettings||{}; this.speedFactor=(rs.speedFactor??ps.speedFactor??0)||.001; this.lengthFactor=rs.lengthFactor??0;
      this.startLength=V(this,rs.startLength??{type:'ConstantValue',value:20});
      this.startLife=V(this,ps.startLife); this.startSpeed=V(this,ps.startSpeed); this.startSize=V(this,ps.startSize); this.startColor=C(this,ps.startColor||{type:'ConstantColor',color:{r:1,g:1,b:1,a:1}});
      this.startTile=V(this,ps.startTileIndex??0); this.rate=V(this,ps.emissionOverTime??0); this.dist=V(this,ps.emissionOverDistance??0);
      const sr=ps.startRotation; this.euler=sr&&sr.type==='Euler'?{x:V(this,sr.angleX),y:V(this,sr.angleY),z:V(this,sr.angleZ),o:sr.eulerOrder}:null; this.startRot=this.euler?null:V(this,sr??0);
      this.bursts=(ps.emissionBursts||[]).map(b=>({time:b.time,count:typeof b.count==='number'?{v:()=>b.count,i(){}}:V(this,b.count),prob:b.probability??1}));
      this.shape=S(ps.shape||{type:'point'}); this.uT=ps.uTileCount||1; this.vT=ps.vTileCount||1;
      this.mat=(ctx.materials&&ctx.materials[ps.material])||ps.mat||{tex:'glow',blend:1};
      this.geo=ctx.geometries&&ctx.geometries[ps.instancingGeometry]||ps.geo||null;
      this.behaviors=(ps.behaviors||[]).map(b=>{ const o=Bh(this,b); if(o) o.json=b; return o; }).filter(Boolean);
      this.parts=[]; this.es={time:0,wait:0,burst:0}; this.M=m4(); this.time=0; this.ended=false; this.prewarmed=false; this.alpha=ps.alphaTest||0; this.maxParts=ps.maxParticle||0; this.trailStep=ps.trailMinStep||0;
    }
    slot(){ return this.nslot++; }
    restart(){ this.parts.length=0; this.es={time:0,wait:0,burst:0}; this.ended=false; this.prewarmed=false; this.behaviors.forEach(b=>{ b.reset&&b.reset(); b.onLoop&&b.onLoop(); }); }
    spawn(n,es,M){
      const isMesh=this.renderMode===2, scl=Math.hypot(M[0],M[1],M[2]), mq=qFromMat(M);
      for(let k=0;k<n;k++){ const t=es.time/this.duration, p={r:new Float32Array(Math.max(1,this.nslot)),age:0,spd:1,col:[1,1,1,1],sc:[1,1,1,1],tile:0,rot:0};
        this.startColor.i(p); this.startColor.v(p,t,p.sc); p.col=p.sc.slice();
        this.startSpeed.i(p); p.startSpeed=this.startSpeed.v(p,t); this.startLife.i(p); p.life=Math.max(1e-3,this.startLife.v(p,t));
        this.startSize.i(p); const sz=this.startSize.v(p,t); p.ss=[sz,sz,sz]; p.size=p.ss.slice();
        this.startTile.i(p); p.tile=this.startTile.v(p,t);
        if(isMesh){ if(this.euler){ ['x','y','z'].forEach(a=>this.euler[a].i(p)); p.q=qEuler(this.euler.x.v(p,t),this.euler.y.v(p,t),this.euler.z.v(p,t),this.euler.o); }
          else { this.startRot.i(p); const a=this.startRot.v(p,t); p.q=qAx([0,0,1],a); p.qid=Math.abs(a)<1e-9; } }
        else { if(this.startRot){ this.startRot.i(p); p.rot=this.startRot.v(p,t); } }
        if(this.renderMode===3){ this.startLength.i(p); p.tlen=Math.max(2,Math.round(this.startLength.v(p,t))); p.hist=[]; }
        this.shape(p);
        if(this.worldSpace){ p.pos=xP(M,p.pos); p.vel=xD(M,p.vel); p.ss=p.ss.map(v=>v*scl); p.size=p.ss.slice(); if(p.q) p.q=qMul(mq,p.q); }
        this.behaviors.forEach(b=>b.i(p));
        this.parts.push(p); }
    }
    emit(dt,es,M){
      if(es.time>this.duration){ if(this.looping){ es.time-=this.duration; es.burst=0; if(es===this.es) this.behaviors.forEach(b=>b.onLoop&&b.onLoop()); } else if(!this.ended&&!this.only) this.ended=true; }
      const n=Math.ceil(es.wait+1e-6); if(n>0){ this.spawn(n,es,M); es.wait-=n; }
      while(es.burst<this.bursts.length&&this.bursts[es.burst].time<=es.time){ const b=this.bursts[es.burst]; if(R()<b.prob) this.spawn(Math.round(b.count.v(null,es.time/this.duration)),es,M); es.burst++; }
      if(!this.ended||es!==this.es) es.wait+=dt*this.rate.v(null,es.time/this.duration);
      es.time+=dt;
    }
    update(dt){
      if(this.looping&&this.prewarm&&!this.prewarmed){ this.prewarmed=true; for(let i=0;i<this.duration*30;i++) this.update(1/30); }
      dt=Math.min(dt,.1); this.time+=dt;
      if(!this.only&&!(this.ended&&!this.looping)) this.emit(dt,this.es,this.M);
      const P=this.parts;
      for(const b of this.behaviors){ if(b.f) b.f(dt); for(const p of P) if(p.age<p.life) b.u(p,dt); }
      for(const p of P){ if(p.age<p.life){ const s=dt*p.spd; p.pos[0]+=p.vel[0]*s; p.pos[1]+=p.vel[1]*s; p.pos[2]+=p.vel[2]*s; }
        p.age+=dt;
        if(p.hist){ if(p.age<p.life){ const h0=p.hist[0]; if(!h0||!this.trailStep||Math.hypot(p.pos[0]-h0[0],p.pos[1]-h0[1],p.pos[2]-h0[2])>=this.trailStep) p.hist.unshift([p.pos[0],p.pos[1],p.pos[2],p.size[0],p.col[0],p.col[1],p.col[2],p.col[3]]); if(p.hist.length>p.tlen) p.hist.length=p.tlen; } else p.hist.pop(); } }
      for(let i=0;i<P.length;i++){ const p=P[i]; if(p.age>=p.life&&(!p.hist||p.hist.length===0)){ P[i]=P[P.length-1]; P.length--; i--; } }
    }
    get done(){ return this.ended&&!this.looping&&this.parts.length===0; }
    /* inject one particle at a given state (decals, scripted hits): {pos,vel,size,rot,tile,col,life,q} */
    inject(o){ const p={r:new Float32Array(Math.max(1,this.nslot)),age:0,spd:1,col:[1,1,1,1],sc:[1,1,1,1],tile:0,rot:o.rot??0,pos:o.pos.slice(),vel:o.vel?o.vel.slice():[0,0,0]};
      this.startColor.i(p); this.startColor.v(p,0,p.sc); if(o.col) p.sc=o.col.slice(); p.col=p.sc.slice();
      this.startLife.i(p); p.life=o.life??Math.max(1e-3,this.startLife.v(p,0)); this.startSize.i(p); const sz=o.size??this.startSize.v(p,0); p.ss=[sz,sz,sz]; p.size=p.ss.slice();
      this.startTile.i(p); p.tile=this.startTile.v(p,0); if(this.renderMode===2) p.q=o.q||[0,0,0,1];
      if(this.renderMode===3){ this.startLength.i(p); p.tlen=Math.max(2,Math.round(this.startLength.v(p,0))); p.hist=[]; }
      this.behaviors.forEach(b=>b.i(p)); if(o.tile!=null) p.tile=o.tile; this.parts.push(p);
      if(this.maxParts&&this.parts.length>this.maxParts) this.parts.splice(0,this.parts.length-this.maxParts); return p; }
  }
  /* ---- scene graph: three.quarks JSON (Group / ParticleEmitter + matrix + children) ---- */
  function load(data){ const ctx={materials:data.materials||{},geometries:data.geometries||{}}, systems=[], byUuid={};
    const walk=o=>{ const n={local:new Float32Array(o.matrix||m4()),children:[],name:o.name};
      if(o.ps){ const s=new Sys(o.ps,ctx,o.uuid); n.sys=s; systems.push(s); byUuid[o.uuid]=s; }
      (o.children||[]).forEach(c=>n.children.push(walk(c))); return n; };
    const root=walk(data.object);
    systems.forEach(s=>s.behaviors.forEach(b=>{ if(b.json.type==='EmitSubParticleSystem') b.json.sub=byUuid[b.json.subParticleSystem]; }));
    return {root,systems}; }
  /* build a world from JS-authored nodes {ps, pos, rot, children} using the same JSON schema */
  function build(nodes){ const systems=[], walk=o=>{ const n={local:TRS(o.pos,o.rot,o.scale),children:[],name:o.name,move:o.move}; if(o.ps){ const s=new Sys(o.ps,{},o.name); n.sys=s; systems.push(s); }
      (o.children||[]).forEach(c=>n.children.push(walk(c))); return n; };
    return {root:walk({children:nodes}),systems}; }
  function step(world,dt,rootM){ const upd=(n,PM)=>{ n.world=mMul(PM,n.local); if(n.sys) n.sys.M=n.world; n.children.forEach(c=>upd(c,n.world)); }; upd(world.root,rootM||m4());
    world.systems.forEach(s=>s.update(dt)); }
  /* ---- helpers to author systems in the three.quarks JSON schema ---- */
  const J={ K:v=>({type:'ConstantValue',value:v}), I:(a,b)=>({type:'IntervalValue',a,b}), B:(p0,p1,p2,p3)=>({type:'PiecewiseBezier',functions:[{function:{p0,p1,p2,p3},start:0}]}),
    CC:(r,g,b,a=1)=>({type:'ConstantColor',color:{r,g,b,a}}), CR:(a,b)=>({type:'ColorRange',a,b}), RC:(a,b)=>({type:'RandomColor',a,b}),
    G:(cols,alphas)=>({type:'Gradient',color:{type:'CLinearFunction',subType:'Color',keys:cols.map(([c,pos])=>({value:{r:c[0],g:c[1],b:c[2]},pos}))},alpha:{type:'CLinearFunction',subType:'Number',keys:alphas.map(([value,pos])=>({value,pos}))}}),
    ps:o=>Object.assign({duration:1,looping:true,worldSpace:true,startLife:{type:'ConstantValue',value:1},startSpeed:{type:'ConstantValue',value:1},startSize:{type:'ConstantValue',value:.2},
      startColor:{type:'ConstantColor',color:{r:1,g:1,b:1,a:1}},emissionOverTime:{type:'ConstantValue',value:10},emissionBursts:[],shape:{type:'point'},renderMode:0,behaviors:[],mat:{tex:'glow',blend:2}},o) };
  return {Sys,load,build,step,J,TRS,m4,mMul,xP,V,C,plugins:PLUG};
})();
/* ---------------- QK renderer (shared) ---------------- */
const QKR={
  init(){ if(this.ok) return; this.ok=true;
    const HEAD=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D;`;
    const FS=`${HEAD}
      in vec2 vUv; in vec4 vCol; in vec3 vW,vN; uniform sampler2D uTex,uScn; uniform int uCA,uLit,uDecal; uniform float uSoft,uAT; uniform vec3 uEye,uLd; out vec4 o;
      void main(){ vec4 t=texture(uTex,vUv), c=vCol; if(uCA==1) c.a*=t.r*t.a; else c*=t; if(c.a<uAT) discard;
        float sd=texelFetch(uScn,ivec2(gl_FragCoord.xy),0).a; if(uDecal==0) c.a*=clamp((sd-length(vW-uEye))/uSoft,0.,1.);
        if(uLit==1){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; c.rgb*=.35+.75*max(dot(n,uLd),0.)+.25*pow(max(dot(reflect(normalize(vW-uEye),n),uLd),0.),24.); }
        o=c; }`;
    this.sprite=program(FS,`${HEAD}
      layout(location=0) in vec3 aP; layout(location=1) in vec3 aNm; layout(location=2) in vec2 aUV;
      layout(location=3) in vec4 i0; layout(location=4) in vec4 i1; layout(location=5) in vec4 i2; layout(location=6) in vec4 i3;
      uniform mat4 uVP,uModel; uniform vec3 uCamR,uCamU,uCamF,uEye; uniform int uMode; uniform vec2 uTiles;
      out vec2 vUv; out vec4 vCol; out vec3 vW,vN;
      vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){ vec3 P=(uModel*vec4(i0.xyz,1.)).xyz, sz=i1.xyz; vec2 c=aP.xy; vec3 w; vN=-uCamF;
        if(uMode==2){ w=(uModel*vec4(i0.xyz+qrot(i3,aP*sz),1.)).xyz; vN=normalize(mat3(uModel)*qrot(i3,aNm)); }
        else if(uMode==1){ vec3 vel=mat3(uModel)*i3.xyz; float L=length(vel), av=(sz.x+sz.y)*.5;
          if(L<1e-6) w=P+(uCamR*c.x+uCamU*c.y)*av; else { vec3 vd=vel/L, side=normalize(cross(normalize(uEye-P),vd)); w=P+side*c.y*av-vd*(c.x+.5)*(L+i3.w)*av; } }
        else { float cs=cos(i1.w), sn=sin(i1.w); vec2 r=vec2(c.x*cs-c.y*sn,c.x*sn+c.y*cs)*sz.xy;
          if(uMode==4) w=P+vec3(r.x,0.,r.y); else if(uMode==5){ vec3 rr=normalize(vec3(uCamR.x,0.,uCamR.z)+1e-5); w=P+rr*r.x+vec3(0.,r.y,0.); } else w=P+uCamR*r.x+uCamU*r.y; }
        float t=floor(i0.w+.001); vUv=(vec2(mod(t,uTiles.x),floor(t/uTiles.x))+vec2(aUV.x,1.-aUV.y))/uTiles;
        vCol=i2; vW=w; gl_Position=uVP*vec4(w,1.); }`);
    this.trail=program(FS,`${HEAD}
      layout(location=0) in vec3 aP; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aC;
      uniform mat4 uVP; uniform vec2 uTiles; out vec2 vUv; out vec4 vCol; out vec3 vW,vN;
      void main(){ vUv=vec2(aUV.x,1.-aUV.y)/uTiles; vCol=aC; vW=aP; vN=vec3(0,1,0); gl_Position=uVP*vec4(aP,1.); }`);
    this.geos={}; this.tex={};
    this.tvao=gl.createVertexArray(); gl.bindVertexArray(this.tvao); this.tbuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.tbuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,2,gl.FLOAT,false,36,12); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.FLOAT,false,36,20);
    gl.bindVertexArray(quadVAO);
  },
  /* geometry: {P(pos),N,U,I} → VAO with per-instance attributes 3..6 */
  geo(key,g){ if(this.geos[key]) return this.geos[key];
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const n=g.P.length/3, V=new Float32Array(n*8);
    for(let i=0;i<n;i++){ V.set([g.P[i*3],g.P[i*3+1],g.P[i*3+2],g.N?g.N[i*3]:0,g.N?g.N[i*3+1]:0,g.N?g.N[i*3+2]:1,g.U?g.U[i*2]:0,g.U?g.U[i*2+1]:0],i*8); }
    const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
    const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.I),gl.STATIC_DRAW);
    const inst=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,inst); for(let k=0;k<4;k++){ gl.enableVertexAttribArray(3+k); gl.vertexAttribPointer(3+k,4,gl.FLOAT,false,64,k*16); gl.vertexAttribDivisor(3+k,1); }
    gl.bindVertexArray(quadVAO); return this.geos[key]={vao,inst,n:g.I.length,cap:0}; },
  geoOf(spec){ if(!spec||spec.type==='PlaneGeometry'&&(spec.width??1)===1&&(spec.height??1)===1) return this.geo('plane',{P:[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],N:[0,0,1,0,0,1,0,0,1,0,0,1],U:[0,0,1,0,1,1,0,1],I:[0,1,2,0,2,3]});
    if(spec.type==='PlaneGeometry'){ const w=spec.width/2,h=spec.height/2; return this.geo('plane'+w+'x'+h,{P:[-w,-h,0,w,-h,0,w,h,0,-w,h,0],N:[0,0,1,0,0,1,0,0,1,0,0,1],U:[0,0,1,0,1,1,0,1],I:[0,1,2,0,2,3]}); }
    if(spec.type==='Mesh') return this.geo(spec.key||('m'+spec.pos.length+'_'+spec.index.length),{P:spec.pos,N:spec.nor,U:spec.uv,I:spec.index});
    if(spec.type==='SphereGeometry'||spec.type==='sphere'){ const r=spec.radius??.5; const g=FXR.geo.sph(spec.widthSegments||16,spec.heightSegments||12);
      return this.geo('sph'+r,{P:g.P.map((v,i)=>i%3===1?(v-.5)*2*r:v*2*r),N:g.N,U:g.P.map(()=>0).slice(0,g.P.length/3*2),I:g.I}); }
    if(spec.type==='cylinder'){ const P=[],N=[],U=[],I=[], n=spec.radialSegments||16, h=spec.height||1, rx=spec.rotX||0, c=Math.cos(rx), sn=Math.sin(rx), R=(v)=>[v[0],v[1]*c-v[2]*sn,v[1]*sn+v[2]*c];
      for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, ca=Math.sin(a), sa=Math.cos(a); for(const [y,r,v] of [[h/2,spec.radiusTop,1],[-h/2,spec.radiusBottom,0]]){ P.push(...R([r*ca,y,r*sa])); N.push(...R([ca,0,sa])); U.push(i/n,v); } }
      for(let i=0;i<n;i++){ const k=i*2; I.push(k,k+1,k+2,k+1,k+3,k+2); } return this.geo('cyl'+[spec.radiusTop,spec.radiusBottom,h,n,rx].join('_'),{P,N,U,I}); }
    if(spec.type==='box'){ const g=FXR.geo.box(); return this.geo('box',{P:g.P.map((v,i)=>i%3===1?v-.5:v),N:g.N,U:null,I:g.I}); }
    if(spec.type==='capsule'){ const g=FXR.geo.sph(14,12); return this.geo('cap',{P:g.P.map((v,i)=>i%3===1?((v-.5)*2+Math.sign(v-.5)*1.5)*.5:v),N:g.N,U:null,I:g.I}); }
    if(spec.type==='leaf'){ const P=[],N=[],U=[],I=[]; for(let j=0;j<=6;j++) for(const s of [-1,1]){ const y=j/6, w=.5*Math.sin(Math.PI*y)**.8*(1-.2*y); P.push(s*w,y-.5,Math.sin(Math.PI*y)*.08*Math.abs(s)); N.push(0,0,1); U.push(s*.5+.5,y); }
      for(let j=0;j<6;j++){ const a=j*2; I.push(a,a+1,a+3,a,a+3,a+2); } return this.geo('leaf',{P,N,U,I}); }
    return this.geoOf(null); },
  /* procedural replacements for the demo textures (white shapes on transparent) */
  texOf(name){ if(this.tex[name]) return this.tex[name];
    if(typeof QK_TEX!=='undefined'&&QK_TEX[name]){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
      const ld=im=>{ gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }; if(typeof Assets!=='undefined'&&Assets.image) Assets.image(QK_TEX[name]).then(ld,()=>{}); else { const im=new Image(); im.onload=()=>ld(im); im.src=QK_TEX[name]; }   /* the engine's asset manager decodes each picture once (engine/assets/pe_assets.js) */
      return this.tex[name]={tex:t}; }
    const S=name==='atlas10'?1000:name==='bsplat'?1024:name==='line'?64:name==='nova'?1536:512, cv=document.createElement('canvas'); cv.width=S; cv.height=name==='nova'?768:name==='streak'?128:S; const g=cv.getContext('2d'); let rs=3; const rnd=()=>{ rs=(rs*16807)%2147483647; return rs/2147483647; };
    const glow=(x,y,r,a=1,h=.0)=>{ const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,`rgba(255,255,255,${a})`); gr.addColorStop(h,`rgba(255,255,255,${a*.85})`); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(x-r,y-r,2*r,2*r); };
    const puff=(x,y,r,k)=>{ const blobs=[]; for(let i=0;i<7;i++){ const a=rnd()*6.28, d=rnd()*r*.45; blobs.push([x+Math.cos(a)*d,y+Math.sin(a)*d*.8,r*(.28+.22*rnd())]); }
      g.fillStyle=`rgba(190,190,190,${k})`; blobs.forEach(([bx,by,br])=>{ g.beginPath(); g.arc(bx+br*.18,by+br*.22,br,0,7); g.fill(); });
      g.fillStyle=`rgba(255,255,255,${k})`; blobs.forEach(([bx,by,br])=>{ g.beginPath(); g.arc(bx-br*.06,by-br*.08,br*.9,0,7); g.fill(); }); };
    const star=(x,y,r,n,inner,k=1)=>{ g.fillStyle=`rgba(255,255,255,${k})`; g.beginPath(); for(let i=0;i<n*2;i++){ const a=i/(n*2)*6.283+rnd()*.12, rr=i%2?r*inner*(.8+.4*rnd()):r*(.55+.45*rnd()); g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr); } g.closePath(); g.fill(); };
    if(name==='white'){ g.fillStyle='#fff'; g.fillRect(0,0,S,S); }
    else if(name==='line'){ const im=g.createImageData(S,S); for(let y=0;y<S;y++){ const v=(y+.5)/S*2-1, al=Math.exp(-v*v*5)*(1-Math.pow(Math.abs(v),8)); for(let x=0;x<S;x++){ const k=(y*S+x)*4; im.data[k]=im.data[k+1]=im.data[k+2]=255; im.data[k+3]=al*255; } } g.putImageData(im,0,0); }
    else if(name==='spider'){ g.translate(S/2,S/2); g.strokeStyle='rgba(18,14,12,1)'; g.lineCap='round';
      for(const sd of [-1,1]) for(let i=0;i<4;i++){ const a0=(-.9+i*.55)*sd, k1=[Math.sin(a0)*70,-Math.cos(a0)*55], k2=[Math.sin(a0)*150,-Math.cos(a0)*120+ (i<2?-30:60)];
        g.lineWidth=13-i; g.beginPath(); g.moveTo(sd*14,-20+i*14); g.quadraticCurveTo(k1[0]+sd*40,k1[1]-40,k1[0]*1.3,k1[1]*1.2-20); g.lineTo(k2[0],k2[1]); g.stroke(); }
      const gr=g.createRadialGradient(-12,40,6,0,60,70); gr.addColorStop(0,'#5a3a20'); gr.addColorStop(.5,'#2a1a10'); gr.addColorStop(1,'#120c08'); g.fillStyle=gr; g.beginPath(); g.ellipse(0,62,48,64,0,0,7); g.fill();
      g.fillStyle='#e8c060'; for(const [x,y] of [[-14,40],[14,40],[-18,70],[18,70],[0,95]]){ g.beginPath(); g.arc(x,y,6,0,7); g.fill(); }
      g.fillStyle='#1c1410'; g.beginPath(); g.ellipse(0,-14,34,40,0,0,7); g.fill(); g.fillStyle='rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-12,-24,10,7,-.5,0,7); g.fill(); g.setTransform(1,0,0,1,0,0); }
    else if(name==='dew'){ const c=S/2, gr=g.createRadialGradient(c,c,0,c,c,c*.9); gr.addColorStop(0,'rgba(255,255,255,.18)'); gr.addColorStop(.75,'rgba(255,255,255,.28)'); gr.addColorStop(.92,'rgba(40,50,60,.7)'); gr.addColorStop(1,'rgba(40,50,60,0)');
      g.fillStyle=gr; g.beginPath(); g.arc(c,c,c*.9,0,7); g.fill(); glow(c*.72,c*.68,c*.22,1,.5); glow(c*1.25,c*1.35,c*.12,.6,.3); }
    else if(name==='bdrop'){ const c=S/2, gr=g.createRadialGradient(c*.8,c*.75,0,c,c,c*.85); gr.addColorStop(0,'rgb(255,255,255)'); gr.addColorStop(.18,'rgb(150,150,150)'); gr.addColorStop(.6,'rgb(110,110,110)'); gr.addColorStop(.95,'rgb(70,70,70)'); gr.addColorStop(1,'rgba(70,70,70,0)');
      g.fillStyle=gr; g.beginPath(); g.arc(c,c,c*.85,0,7); g.fill(); }
    else if(name==='bmist'){ for(let i=0;i<26;i++){ const a=rnd()*6.28, d=rnd()*S*.22, r=S*(.1+.14*rnd()); const gr=g.createRadialGradient(S/2+Math.cos(a)*d,S/2+Math.sin(a)*d,0,S/2+Math.cos(a)*d,S/2+Math.sin(a)*d,r); gr.addColorStop(0,'rgba(255,255,255,.22)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,S,S); } }
    else if(name==='bsplat'){ /* 4×4 blood decal atlas: 0–5 splats, 6–9 directional streaks (+x), 10–12 drops, 13–15 pools. rgb = wet shading (×tint), alpha = coverage */
      const T=S/4; const blob=(x,y,r,k,sh)=>{ const n=28, ph=[rnd()*6,rnd()*6,rnd()*6]; g.beginPath(); for(let i=0;i<=n;i++){ const a=i/n*6.2832, rr=r*(1+k*(.5*Math.sin(a*3+ph[0])+.3*Math.sin(a*5+ph[1])+.2*Math.sin(a*9+ph[2]))); g.lineTo(x+Math.cos(a)*rr*(sh||1),y+Math.sin(a)*rr); } g.fill(); };
      const wet=(x,y,r)=>{ const gr=g.createRadialGradient(x-r*.3,y-r*.35,r*.05,x,y,r*1.2); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.12,'rgba(150,150,150,1)'); gr.addColorStop(.7,'rgba(120,120,120,1)'); gr.addColorStop(1,'rgba(75,75,75,1)'); return gr; };
      for(let t=0;t<16;t++){ const X=(t%4)*T, Y=Math.floor(t/4)*T, cx=X+T/2, cy=Y+T/2; g.save(); g.beginPath(); g.rect(X,Y,T,T); g.clip();
        if(t<=5){ const R=T*(.17+.03*(t%3)); g.fillStyle=wet(cx,cy,R); blob(cx,cy,R,.35);
          for(let i=0;i<10+t*2;i++){ const a=rnd()*6.28, d=R*(1.15+rnd()*1.1), r=T*(.008+.03*rnd()*rnd()); g.fillStyle=wet(cx+Math.cos(a)*d,cy+Math.sin(a)*d,r); blob(cx+Math.cos(a)*d,cy+Math.sin(a)*d,r,.2);
            if(rnd()<.5){ g.strokeStyle='rgba(115,115,115,1)'; g.lineWidth=r*.9; g.beginPath(); g.moveTo(cx+Math.cos(a)*R*.8,cy+Math.sin(a)*R*.8); g.lineTo(cx+Math.cos(a)*d,cy+Math.sin(a)*d); g.stroke(); } } }
        else if(t<=9){ const L=T*.42; g.fillStyle=wet(cx-L*.3,cy,T*.12); g.beginPath(); g.moveTo(cx-L*.55,cy); g.quadraticCurveTo(cx-L*.4,cy-T*.11,cx,cy-T*.04); g.lineTo(cx+L*.5,cy-T*.008); g.lineTo(cx+L*.5,cy+T*.008); g.lineTo(cx,cy+T*.04); g.quadraticCurveTo(cx-L*.4,cy+T*.11,cx-L*.55,cy); g.fill();
          for(let i=0;i<8;i++){ const u=rnd(), x=cx+L*(.1+u*.75), r=T*(.006+.022*(1-u)*rnd()); g.fillStyle=wet(x,cy+(rnd()-.5)*T*.12,r); blob(x,cy+(rnd()-.5)*T*.12,r,.15,1.6); } }
        else if(t<=12){ const r=T*(.07+.04*(t-10)); g.fillStyle=wet(cx,cy,r); blob(cx,cy,r,.12); for(let i=0;i<4;i++){ const a=rnd()*6.28, d=r*(1.3+rnd()*.6), rr=r*(.08+.15*rnd()); g.fillStyle=wet(cx+Math.cos(a)*d,cy+Math.sin(a)*d,rr); blob(cx+Math.cos(a)*d,cy+Math.sin(a)*d,rr,.1); } }
        else { const r=T*.33; g.fillStyle=wet(cx,cy,r); blob(cx,cy,r,.22); for(let i=0;i<3;i++){ const a=rnd()*6.28, d=r*.7, rr=r*(.35+.2*rnd()); blob(cx+Math.cos(a)*d,cy+Math.sin(a)*d,rr,.2); } }
        g.restore(); } }
    else if(name==='dotrgb'){ g.fillStyle='#000'; g.fillRect(0,0,S,S); const gr=g.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2); gr.addColorStop(0,'#fff'); gr.addColorStop(.35,'#888'); gr.addColorStop(1,'#000'); g.fillStyle=gr; g.fillRect(0,0,S,S); }
    else if(name==='glow'||name==='dot') glow(S/2,S/2,S/2,1,name==='dot'?.15:0);
    else if(name==='circle'){ g.fillStyle='#fff'; g.beginPath(); g.arc(S/2,S/2,S*.45,0,7); g.fill(); }
    else if(name==='smoke4'){ for(let i=0;i<4;i++) puff((i%2+.5)*S/2,(Math.floor(i/2)+.5)*S/2,S*.22,1); }
    else if(name==='spikes') star(S/2,S/2,S*.48,18,.42);
    else if(name==='streak'){ g.fillStyle='#fff'; g.beginPath(); g.moveTo(20,8); g.lineTo(490,52); g.lineTo(490,76); g.lineTo(20,120); g.quadraticCurveTo(0,64,20,8); g.fill(); }
    else if(name==='bubble'){ g.strokeStyle='rgba(255,255,255,.95)'; g.lineWidth=18; g.beginPath(); g.arc(S/2,S*.62,S*.42,Math.PI,0); g.stroke(); g.fillStyle='rgba(255,255,255,.25)'; g.beginPath(); g.arc(S/2,S*.62,S*.42,Math.PI,0); g.fill();
      glow(S*.36,S*.36,S*.08,1,.4); glow(S*.52,S*.3,S*.05,.9,.4); }
    else if(name==='nova'){ const tw=S/6, thh=cv.height/3; for(let i=0;i<18;i++){ const x=(i%6+.5)*tw, y=(Math.floor(i/6)+.5)*thh, f=i/17; g.strokeStyle=`rgba(255,255,255,${1-f*.6})`; g.lineWidth=Math.max(1,10*(1-f));
        g.setLineDash(f>.3?[30*(1-f)+4,12+40*f]:[]); g.beginPath(); g.ellipse(x,y,tw*.3,thh*.42,0,0,7); g.stroke(); } g.setLineDash([]); }
    else if(name==='atlas10'){ const T=S/10, at=(i)=>[(i%10)*T,Math.floor(i/10)*T];
      for(let i=0;i<100;i++){ const [x,y]=at(i), cx=x+T/2, cy=y+T/2; g.save(); g.beginPath(); g.rect(x,y,T,T); g.clip();
        if(i===0) glow(cx,cy,T/2,1,.12);
        else if(i===1){ const gr=g.createLinearGradient(x,0,x+T,0); gr.addColorStop(0,'rgba(255,255,255,0)'); gr.addColorStop(.5,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(x,cy-T*.12,T,T*.24); glow(cx,cy,T*.2,1,.3); }
        else if(i>=28&&i<=37){ const f=(i-28)/9; puff(cx,cy,T*(.3+.15*f),1-f*.75); }
        else if(i>=81&&i<=90){ const f=(i-81)/9; star(cx,cy,T*(.48-.18*f),9,.35,1-f*.7); glow(cx,cy,T*.25*(1-f),1,.3); }
        else if(i>=91&&i<=100){ const f=(i-91)/9; g.fillStyle=`rgba(255,255,255,${1-f*.6})`; g.beginPath(); g.moveTo(x+T*.05,cy-T*.08); g.quadraticCurveTo(cx,y+T*(.05+.2*f),x+T*(.95-.3*f),cy); g.quadraticCurveTo(cx,y+T*(.95-.2*f),x+T*.05,cy+T*.08); g.fill(); }
        else glow(cx,cy,T*.45,1,.1);
        g.restore(); } }
    else glow(S/2,S/2,S/2);
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return this.tex[name]={tex:t}; },
  /* draw a world into the current target (colour + depth bound); ctx {VP,cam,eye,scn,soft} */
  draw(world,ctx){ this.init(); const sys=world.systems.slice().sort((a,b)=>a.renderOrder-b.renderOrder); let total=0;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    for(const s of sys){ const P=s.parts; if(!P.length) continue; total+=P.length; const m=s.mat, blend=m.blend??1, opaque=blend===0;
      if(opaque){ gl.disable(gl.BLEND); gl.depthMask(true); } else { gl.enable(gl.BLEND); gl.depthMask(false); gl.blendEquation(m.blendEq==='max'?gl.MAX:gl.FUNC_ADD);
        if(m.blendEq==='sub') gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_COLOR); else if(m.blendEq) gl.blendFunc(gl.ONE,gl.ONE); else if(blend===2) gl.blendFunc(gl.SRC_ALPHA,gl.ONE); else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); }
      const U={uVP:ctx.VP,uCamR:ctx.cam.r,uCamU:ctx.cam.u,uCamF:ctx.cam.f,uEye:ctx.eye,uTiles:[s.uT,s.vT],uTex:this.texOf(m.tex),uScn:ctx.scn,uCA:{i:m.colorAlpha?1:0},uLit:{i:m.lit?1:0},uDecal:{i:m.decal?1:0},uSoft:ctx.soft,uAT:m.alphaTest||(opaque?.5:.002),uLd:[.4,.8,.45]};
      if(s.renderMode===3){ // trails: CPU-built camera-facing ribbons
        const v=[]; const eye=ctx.eye;
        for(const p of P){ const H=p.hist; if(!H||H.length<2) continue; const n=H.length;
          for(let k=0;k<n-1;k++){ const a=H[k], b=H[k+1], d=[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mid=[(a[0]+b[0])/2-eye[0],(a[1]+b[1])/2-eye[1],(a[2]+b[2])/2-eye[2]];
            let sd=V3.crs(d,mid); const l=Math.hypot(...sd)||1; sd=sd.map(x=>x/l);
            const wa=a[3], wb=b[3], fa=m.trailFade===false?1:1-k/(n-1), fb=m.trailFade===false?1:1-(k+1)/(n-1);
            const A=[a[0]+sd[0]*wa,a[1]+sd[1]*wa,a[2]+sd[2]*wa], A2=[a[0]-sd[0]*wa,a[1]-sd[1]*wa,a[2]-sd[2]*wa], Bv=[b[0]+sd[0]*wb,b[1]+sd[1]*wb,b[2]+sd[2]*wb], B2=[b[0]-sd[0]*wb,b[1]-sd[1]*wb,b[2]-sd[2]*wb];
            const ca=[a[4],a[5],a[6],a[7]*fa], cb=[b[4],b[5],b[6],b[7]*fb], ua=k/(n-1), ub=(k+1)/(n-1);
            v.push(...A,ua,1,...ca, ...A2,ua,0,...ca, ...Bv,ub,1,...cb, ...Bv,ub,1,...cb, ...A2,ua,0,...ca, ...B2,ub,0,...cb); } }
        if(v.length){ use(this.trail,{...U,uTiles:[1,1]}); gl.bindVertexArray(this.tvao); gl.bindBuffer(gl.ARRAY_BUFFER,this.tbuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES,0,v.length/9); }
        continue; }
      const G=this.geoOf(s.renderMode===2?s.geo:null), D=s.buf&&s.buf.length>=P.length*16?s.buf:(s.buf=new Float32Array(Math.max(64,P.length*2)*16)); let i=0;
      for(const p of P){ if(p.age>=p.life) continue; const q=p.q||[0,0,0,1], vel=s.renderMode===1?p.vel:q;
        D[i]=p.pos[0];D[i+1]=p.pos[1];D[i+2]=p.pos[2];D[i+3]=p.tile; D[i+4]=p.size[0];D[i+5]=p.size[1];D[i+6]=p.size[2];D[i+7]=p.rot;
        D[i+8]=p.col[0];D[i+9]=p.col[1];D[i+10]=p.col[2];D[i+11]=p.col[3];
        if(s.renderMode===1){ D[i+12]=p.vel[0]*s.speedFactor;D[i+13]=p.vel[1]*s.speedFactor;D[i+14]=p.vel[2]*s.speedFactor;D[i+15]=s.lengthFactor; } else { D[i+12]=q[0];D[i+13]=q[1];D[i+14]=q[2];D[i+15]=q[3]; }
        i+=16; }
      const n=i/16; if(!n) continue;
      use(this.sprite,{...U,uModel:s.worldSpace?QK.m4():s.M,uMode:{i:s.renderMode}});
      gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER,G.inst); if(D.length>G.cap){ gl.bufferData(gl.ARRAY_BUFFER,D,gl.DYNAMIC_DRAW); G.cap=D.length; } else gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,i);
      gl.drawElementsInstanced(gl.TRIANGLES,G.n,gl.UNSIGNED_SHORT,0,n); }
    gl.bindVertexArray(quadVAO); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return total; }
};
/* immediate-mode helpers for line work (webs, slashes): fill an array with 9-float verts, then QKR.tris() it.
   seg(): camera-facing ribbon between a and b; widths never drop below ~1.3 px — instead alpha is scaled by the
   real coverage, so far / thin strands fade rather than alias. quad(): camera-facing sprite (optional rotation). */
QKR.seg=function(v,a,b,wa,wb,ca,cb,ctx){ const e=ctx.eye, d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], m=[(a[0]+b[0])/2-e[0],(a[1]+b[1])/2-e[1],(a[2]+b[2])/2-e[2]];
  let s=V3.crs(d,m); const l=Math.hypot(s[0],s[1],s[2]); if(l<1e-9) return; s=[s[0]/l,s[1]/l,s[2]/l];
  const da=Math.hypot(a[0]-e[0],a[1]-e[1],a[2]-e[2]), db=Math.hypot(b[0]-e[0],b[1]-e[1],b[2]-e[2]), mn=1.3*ctx.pk;
  const A=Math.max(wa,mn*da), B=Math.max(wb,mn*db), fa=Math.min(1,wa/(mn*da)), fb=Math.min(1,wb/(mn*db));
  const p=(P,w,u,vv,c,f)=>v.push(P[0]+s[0]*w,P[1]+s[1]*w,P[2]+s[2]*w,u,vv,c[0],c[1],c[2],c[3]*f);
  p(a,A*.5,0,1,ca,fa); p(a,-A*.5,0,0,ca,fa); p(b,B*.5,1,1,cb,fb); p(b,B*.5,1,1,cb,fb); p(a,-A*.5,0,0,ca,fa); p(b,-B*.5,1,0,cb,fb); };
QKR.quad=function(v,P,sz,c,ctx,rot=0,uv=[0,0,1,1]){ const r=ctx.cam.r, u=ctx.cam.u, cs=Math.cos(rot)*sz*.5, sn=Math.sin(rot)*sz*.5;
  const k=(x,y,uu,vv)=>{ const X=x*cs-y*sn, Y=x*sn+y*cs; v.push(P[0]+r[0]*X+u[0]*Y,P[1]+r[1]*X+u[1]*Y,P[2]+r[2]*X+u[2]*Y,uv[0]+uu*(uv[2]-uv[0]),1-(uv[1]+vv*(uv[3]-uv[1])),c[0],c[1],c[2],c[3]); };
  k(-1,-1,0,1); k(1,-1,1,1); k(1,1,1,0); k(-1,-1,0,1); k(1,1,1,0); k(-1,1,0,0); };
QKR.tris=function(v,ctx,mat){ if(!v.length) return; this.init(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
  if(mat.blend===2) gl.blendFunc(gl.SRC_ALPHA,gl.ONE); else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  use(this.trail,{uVP:ctx.VP,uCamR:ctx.cam.r,uCamU:ctx.cam.u,uCamF:ctx.cam.f,uEye:ctx.eye,uTiles:[1,1],uTex:this.texOf(mat.tex||'line'),uScn:ctx.scn,uCA:{i:0},uLit:{i:0},uDecal:{i:mat.decal?1:0},uSoft:mat.soft??ctx.soft,uAT:.002,uLd:[.4,.8,.45]});
  gl.bindVertexArray(this.tvao); gl.bindBuffer(gl.ARRAY_BUFFER,this.tbuf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES,0,v.length/9);
  gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); };
FXR.particles=QK; FXR.particleRenderer=QKR;

/* ---------------- effect factory: a three.quarks demo inside FX Lab ---------------- */
function quarksFX(d){
  const fx={ id:d.id, name:d.name, tag:'three.quarks · '+d.tag, blurb:d.blurb,
    schema:{ ...(d.field?{[d.fieldName||'Effect']:d.field}:{}),
      Playback:{ timeScale:[1,0,3,.01,'Time scale'], restart:[d.restart??0,0,12,.1,'Auto restart (s, 0=off)'], soft:[d.soft??.08,.01,3,.01,'Soft fade (m)'] },
      Look:{ bgTop:d.bgTop||'#0b0e16', bgBottom:d.bgBottom||'#1b1f2a', ground:d.ground||'#22252c', sky:{v:d.sky||'Gradient',options:['Gradient','Bridge photo'],label:'Sky'}, groundY:[d.groundY??0,-10,5,.1,'Ground height'], quality:{v:.8,min:.3,max:1,step:.05,label:'Resolution'},
        camDist:[d.camDist??14,2,Math.max(200,(d.camDist??14)*6),.1,'Camera dist.'], camHeight:[d.camHeight??5,-5,40,.1,'Camera height'], orbit:[d.orbit??.5,-3.14,3.14,.01,'Orbit'], autoOrbit:[d.autoOrbit??.05,0,.5,.005,'Auto orbit'] } },
    presets:d.presets||{'Default':{}}, postDefaults:d.post||{bloom:.8,bloomThresh:.9,vignette:.25},
    init(){ QKR.init();
      this.scene=frag(`uniform vec3 uRo,uF,uR,uU,uTop,uBot,uGround; uniform float uAspect,uZoom,uGY,uFog; uniform vec4 uObj[4],uObjC[4],uObjS[4]; uniform int uNO,uPhoto; uniform sampler2D uSky; uniform float uT;
        uniform int uClipOn; uniform vec4 uClipP; float QK_T0=0.;
        float qkClipT(vec3 ro,vec3 rd){ if(uClipOn==0) return 0.; float s0=dot(uClipP.xyz,ro)+uClipP.w, sd=dot(uClipP.xyz,rd); if(s0>=0.) return 0.; if(sd<=0.) return 1e9; return -s0/sd+1e-3; }
        ${d.sceneGLSL||''}
        float sdB(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
        float map(vec3 p,out int m){ float d=p.y-uGY; m=-1; for(int i=0;i<4;i++){ if(i>=uNO) break; vec4 O=uObj[i]; float e=O.w>0.?length(p-O.xyz)-O.w:sdB(p-O.xyz,uObjS[i].w>0.?uObjS[i].xyz:vec3(-O.w)); if(e<d){d=e;m=i;} } return d; }
        void main(){ vec2 q=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+q.x*uR+q.y*uU), ro=uRo; vec3 c=mix(uBot,uTop,smoothstep(-.1,.6,rd.y));
          if(uPhoto==1) c=pow(textureLod(uSky,vec2(atan(rd.z,rd.x)/6.2831853+.5,acos(clamp(rd.y,-1.,1.))/3.1415927),0.).rgb,vec3(2.2)); QK_T0=qkClipT(ro,rd); float t=QK_T0, dist=6e4; int m=-1; bool hit=false; if(QK_T0>=1e9) t=300.;
          for(int i=0;i<90;i++){ float h=map(ro+rd*t,m); if(h<.001*t+.001){hit=true;break;} t+=h; if(t>200.) break; }
          if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.002,0); int k; vec3 n=normalize(vec3(map(p+e.xyy,k)-map(p-e.xyy,k),map(p+e.yxy,k)-map(p-e.yxy,k),map(p+e.yyx,k)-map(p-e.yyx,k)));
            vec3 alb=m<0?uGround*(1.+.6*max(smoothstep(.96,1.,abs(fract(p.x*.5)-.5)*2.),smoothstep(.96,1.,abs(fract(p.z*.5)-.5)*2.))):uObjC[m].rgb;
            vec3 col=alb*(.35+.75*max(dot(n,normalize(vec3(.4,.8,.45))),0.));
            #ifdef QKGROUND
            if(m<0) col=qkGround(p,rd,alb,col);
            #endif
            c=mix(col,c,1.-exp(-t*uFog)); dist=t; }
          #ifdef QKEXTRA
          qkExtra(ro,rd,c,dist);
          #endif
          o=vec4(c,dist); }`); },
    build(P){ this.world=d.make(P,this); this.T=0; this.lastR=0; this.ow=0; },
    dispose(){ if(this.bufs){ for(const k in this.bufs){ this.bufs[k].pt.dispose(); this.bufs[k].scn.dispose(); } this.bufs=null; } this.pt=null; this.scn=null; this.world=null; },
    update(dt,t,P){ if(!this.world) this.build(P); const h=Math.min(dt,.05)*P.timeScale; this.T+=h;
      if(P.restart>0&&this.T-this.lastR>P.restart){ this.lastR=this.T; if(d.onRestart) d.onRestart(this,P); else this.world=d.make(P,this); }
      if(d.frame) d.frame(this,P,h,this.T); QK.step(this.world,h,this.rootM); },
    /* render(): optional d.views(self,out,P,t) first renders extra camera views to textures through self.view(dst,P,t,{off,u,key}) — e.g. portal cameras */
    render(out,P,t){ if(!this.world) this.build(P); if(d.views) d.views(this,out,P,t); this.view(out,P,t,{}); },
    view(out,P,t,o){ const key=o.key||'main', B=(this.bufs=this.bufs||{}), b=B[key];
      if(!b||b.w!==out.w||b.h!==out.h){ if(b){ b.pt.dispose(); b.scn.dispose(); } B[key]={w:out.w,h:out.h,pt:FXR.gbuffer(out.w,out.h,[{}]),scn:fbo(out.w,out.h,{filter:gl.NEAREST})}; }
      const {pt,scn}=B[key], off=o.off||[0,0,0];
      /* camera: o.eye/o.target (explicit view), d.cam(self,P,t) (effect-driven), or the orbit camera; plus optional up vector and fov */
      const cc=o.eye?{eye:o.eye,target:o.target,up:o.up,fov:o.fov}:(d.cam?d.cam(this,P,t):null);
      const a=P.orbit+t*P.autoOrbit, ta0=cc?cc.target:(d.targetFn?d.targetFn(this):d.target||[0,1,0]), e0=cc?cc.eye:[ta0[0]+Math.sin(a)*P.camDist,P.camHeight,ta0[2]+Math.cos(a)*P.camDist];
      const ta=[ta0[0]+off[0],ta0[1]+off[1],ta0[2]+off[2]], eye=[e0[0]+off[0],e0[1]+off[1],e0[2]+off[2]], up=(cc&&cc.up)||[0,1,0], fov=(cc&&cc.fov)||.8;
      const VP=M4.mul(M4.persp(fov,out.w/out.h,d.near||.05,d.far||600),M4.look(eye,ta,up)), cf=V3.nrm(V3.sub(ta,eye)), cr=V3.nrm(V3.crs(cf,up)), cam={ro:eye,f:cf,r:cr,u:V3.crs(cr,cf)};
      if(key==='main') this.target=ta;
      if(key==='main'){ this.cam=cam; this.eye=eye; this.VP=VP; this.aspect=out.w/out.h; this.zoom=1/Math.tan(fov/2); this.scn=scn; this.pt=pt; }
      const objs=d.objects?d.objects(this,P,t):[], OV=new Float32Array(16), OC=new Float32Array(16), OS=new Float32Array(16); objs.slice(0,4).forEach((o,i)=>{ OV.set([...o.c,o.s?-1:o.r],i*4); OC.set([...hex2lin(o.col||'#556070'),1],i*4); if(o.s) OS.set([...o.s,1],i*4); });
      pass(this.scene,{uRo:eye,uF:cam.f,uR:cam.r,uU:cam.u,uAspect:out.w/out.h,uZoom:1/Math.tan(fov/2),uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom),uGround:hex2lin(P.ground),uGY:P.sky==='Bridge photo'?-1e6:P.groundY,uPhoto:{i:P.sky==='Bridge photo'?1:0},uSky:QKR.texOf(P.sky==='Bridge photo'?'sky':'white'),uFog:.012*Math.min(1,14/P.camDist),uObj:{v4:OV},uObjC:{v4:OC},uObjS:{v4:OS},uT:t,uClipOn:{i:0},...(d.uniforms?d.uniforms(this,P,t):{}),...(o.u||{}),uNO:{i:objs.length}},scn);
      pass(PP.blit,{uSrc:scn},{fb:pt.fb,w:out.w,h:out.h}); target(pt); gl.clear(gl.DEPTH_BUFFER_BIT);
      const ctx={VP,cam,eye,scn,soft:P.soft,pk:2*Math.tan(fov/2)/out.h,view:key}; const n=QKR.draw(this.world,ctx); if(key==='main') this.count=n;
      if(d.draw){ d.draw(this,ctx,P,t); gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); }
      /* optional screen-space post for the main view: d.post gets the lit colour (particles included) and the scene depth (scn.a) */
      if(key==='main'&&d.postFX) d.postFX(this,{color:pt.T[0],scn,out,cam,eye,zoom:1/Math.tan(fov/2),aspect:out.w/out.h},P,t); else pass(PP.blit,{uSrc:pt.T[0]},out); },
    hud(){ return `particles ${this.count||0} · systems ${this.world?this.world.systems.length:0}`; },
    light(){ return [.5,.6]; },
    ray(uv){ const c=this.cam, x=(uv.x*2-1)*this.aspect, y=uv.y*2-1; return {ro:this.eye.slice(),rd:V3.nrm([c.f[0]*this.zoom+c.r[0]*x+c.u[0]*y,c.f[1]*this.zoom+c.r[1]*x+c.u[1]*y,c.f[2]*this.zoom+c.r[2]*x+c.u[2]*y])}; },
    pointerUp(e,P){ if(d.pointerUp) d.pointerUp(this,e,P); },
    pointer(e,P){ if(d.pointer){ const r=d.pointer(this,e,P); if(r!==undefined) return r; } if(e.first){ this.lastR=-1e9; return; } P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*20,-5,40); return ['orbit','camHeight']; }
  };
  return fx;
}
const QJ=QK.J;

/* 85 — CFXR Explosion (ps.json, verbatim) */
const QkExplosion=quarksFX({ id:'qk_explosion', name:'Quarks Explosion', tag:'ps.json export (CFXR Explosion 1)',
  blurb:'three.quarks\' exported "CFXR Explosion 1", loaded verbatim from its JSON: stretched spark lines, a spiky impact mesh, an expanding ring mesh, flash and cartoon smoke puffs — six systems with gradients, bezier size curves, speed limits and gravity. Tap to re-fire.',
  make:()=>QK.load(QK_DATA.explosion), restart:2.2, camDist:11, camHeight:3, target:[0,0,0], groundY:-2.5, bgTop:'#141824', bgBottom:'#2a2f3c', ground:'#2c2f36' });
/* 86 — Acid Boiling (AcidBoiling.json, sub-emitters) */
const QkAcid=quarksFX({ id:'qk_acid', name:'Acid Boiling', tag:'AcidBoiling.json export · sub-emitters',
  blurb:'three.quarks\' "AcidBoiling" export: vertical-billboard bubbles grow on a circle and pop into a sub-emitter burst of stretched droplets, while jumping particles splash out. Loaded verbatim from its JSON. Drag to orbit.',
  make:()=>QK.load(QK_DATA.acid), camDist:2.4, camHeight:1, target:[0,.25,0], groundY:-.12, soft:.02, bgTop:'#08100a', bgBottom:'#16241a', ground:'#1c2a1e', post:{bloom:.5,bloomThresh:1} });
/* 87 — Fireball & nuke (subEmitter2.json) */
const QkNuke=quarksFX({ id:'qk_nuke', name:'Fireball & Nova', tag:'subEmitter2.json export · 9 systems',
  blurb:'three.quarks\' big sub-emitter export: a fireball rises with smoke-trail sub-emitters, sparks, cloud rings, a sphere flash, a 6×3-frame nova ring sheet and a blue cone blast — nine systems loaded from JSON. Tap to re-fire.',
  make:()=>QK.load(QK_DATA.nuke), restart:2.6, camDist:26, camHeight:7, target:[0,5,0], bgTop:'#0a0d16', bgBottom:'#262a36', post:{bloom:.7,bloomThresh:.9} });

/* 88 — Muzzle flash battery (muzzleFlashDemo port) */
const muzzleGun=(i,n)=>{ const tex='qt1', add={tex,blend:2}, burst=c=>[{time:0,count:QJ.K(c),probability:1}], one={duration:1,looping:false,worldSpace:false,emissionOverTime:QJ.K(0),uTileCount:10,vTileCount:10};
  const shrink={type:'SizeOverLife',size:QJ.B(1,.95,.75,0)}, fire=QJ.CR({r:1,g:.388,b:.125,a:1},{r:1,g:.827,b:.301,a:1});
  const muz={...one,startLife:QJ.I(.1,.2),startSpeed:QJ.K(0),startSize:QJ.I(1,5),emissionBursts:burst(1),startTileIndex:QJ.K(91),renderMode:2,renderOrder:2,mat:add,
    behaviors:[{type:'ColorOverLife',color:fire},shrink,{type:'FrameOverLife',frame:QJ.B(91,94,97,100)}]};
  const side=Math.ceil(Math.sqrt(n));
  return { pos:[(i%side-(side-1)/2)*2.4,1.2,(Math.floor(i/side)-(side-1)/2)*2.4], children:[
    {ps:QJ.ps({...one,startLife:QJ.I(.1,.2),startSpeed:QJ.K(0),startSize:QJ.K(4),startColor:QJ.CC(1,.586,.169),emissionBursts:burst(1),startTileIndex:QJ.K(1),mat:add,behaviors:[shrink]})},
    {ps:QJ.ps(muz),pos:[1,0,0]}, {ps:QJ.ps(muz),pos:[1,0,0],rot:[Math.PI/2,0,0]},
    {ps:QJ.ps({...one,startLife:QJ.I(.1,.2),startSpeed:QJ.K(0),startSize:QJ.I(1,2.5),startRotation:QJ.I(-Math.PI,Math.PI),emissionBursts:burst(2),startTileIndex:QJ.K(81),renderOrder:2,mat:add,
      behaviors:[{type:'ColorOverLife',color:QJ.CR({r:1,g:.95,b:.82,a:1},{r:1,g:.38,b:.12,a:1})},{type:'FrameOverLife',frame:QJ.B(81,84.333,87.666,91)}]})},
    {ps:QJ.ps({...one,duration:2.5,worldSpace:true,startLife:QJ.I(.6,.8),startSpeed:QJ.I(.1,3),startSize:QJ.I(.75,1.5),startRotation:QJ.I(-Math.PI,Math.PI),startColor:QJ.RC({r:.63,g:.63,b:.63,a:.31},{r:1,g:1,b:1,a:.54}),
      emissionBursts:burst(5),shape:{type:'cone',angle:20*Math.PI/180,radius:.3,thickness:1,arc:Math.PI*2},startTileIndex:QJ.K(28),renderOrder:-2,mat:{tex,blend:1},
      behaviors:[{type:'ColorOverLife',color:QJ.CR({r:1,g:1,b:1,a:1},{r:1,g:1,b:1,a:0})},{type:'RotationOverLife',angularVelocity:QJ.I(-Math.PI/4,Math.PI/4)},{type:'FrameOverLife',frame:QJ.B(28,31,34,37)}]}),rot:[0,Math.PI/2,0]},
    {ps:QJ.ps({...one,worldSpace:true,startLife:QJ.I(.2,.6),startSpeed:QJ.I(1,15),startSize:QJ.I(.1,.3),startColor:QJ.RC({r:1,g:.91,b:.51,a:1},{r:1,g:.44,b:.16,a:1}),emissionBursts:burst(8),
      shape:{type:'cone',angle:20*Math.PI/180,radius:.3,thickness:1,arc:Math.PI*2},startTileIndex:QJ.K(0),renderMode:1,speedFactor:.4,renderOrder:1,mat:add,behaviors:[shrink]}),rot:[0,Math.PI/2,0]}
  ]}; };
const QkMuzzle=quarksFX({ id:'qk_muzzle', name:'Muzzle Flash Battery', tag:'muzzleFlashDemo port · local-space meshes',
  blurb:'Port of three.quarks\' Muzzle Flash performance demo: every gun fires a beam, two crossed local-space flame meshes, a flash star, world-space smoke and stretched sparks, re-firing on a stagger — six systems per gun, all batched. Raise Guns to stress it.',
  fieldName:'Guns', field:{ guns:{v:25,min:1,max:100,step:1,label:'Guns',rebuild:1}, fireRate:[2.5,.2,10,.1,'Shots / s per gun'] },
  make:P=>QK.build(Array.from({length:P.guns},(_,i)=>muzzleGun(i,P.guns))),
  frame:(self,P,dt,T)=>{ const n=self.world.root.children.length; self.fireAcc=(self.fireAcc||0)+dt*P.fireRate*n;
    while(self.fireAcc>=1){ self.fireAcc--; const g=self.world.root.children[self.next=((self.next||0)+1)%n]; const rs=n=>{ if(n.sys) n.sys.restart(); n.children.forEach(rs); }; rs(g); } },
  camDist:22, camHeight:9, target:[0,1,0], post:{bloom:1,bloomThresh:.8} });
/* 89 — Trail burst (trailDemo port) */
const QkTrails=quarksFX({ id:'qk_trails', name:'Trail Burst', tag:'trailDemo port · ribbon trails',
  blurb:'Port of three.quarks\' Trail demo: 100 particles fired up a wide cone as ribbon trails, each coloured randomly between two gradients, pulled down by a constant force and bouncing off the ground (ApplyCollision). Tap to re-fire.',
  make:()=>QK.build([{rot:[-Math.PI/2,0,0],ps:QJ.ps({duration:5,looping:false,startLife:QJ.I(3.8,4.4),startSpeed:QJ.I(10,15),startSize:QJ.K(.3),emissionOverTime:QJ.K(0),
    emissionBursts:[{time:0,count:QJ.K(100),probability:1}],shape:{type:'cone',radius:.1,angle:1},renderMode:3,rendererEmitterSettings:{startLength:QJ.K(20)},mat:{tex:'trail',blend:2},
    behaviors:[{type:'SizeOverLife',size:QJ.B(1,.95,.75,0)},{type:'ColorOverLife',color:{type:'RandomColorBetweenGradient',gradient1:QJ.G([[[1,.15,.1],0],[[1,.5,.1],1]],[[1,0],[1,1]]),gradient2:QJ.G([[[.1,1,.3],0],[[.2,.6,1],1]],[[1,0],[1,1]])}},
      {type:'ApplyForce',direction:[0,-1,0],magnitude:QJ.K(20)},{type:'ApplyCollision',planeY:0,bounce:.6}]})}]),
  restart:5, camDist:17, camHeight:6, target:[0,4,0], post:{bloom:1,bloomThresh:.7} });
/* 90 — Turbulence (turbulenceDemo port, Noise behavior) */
const QkTurb=quarksFX({ id:'qk_turbulence', name:'Noise Stream', tag:'turbulenceDemo port · Noise behavior',
  blurb:'Port of three.quarks\' Turbulence demo: 500 particles/s shoot up a cone and the Noise behavior offsets each one along its own smooth noise path, twisting the column into strands. Frequency and power are live.',
  fieldName:'Noise', field:{ freq:[1,.1,5,.05,'Frequency'], power:[2,0,6,.05,'Power'], rate:[500,50,3000,10,'Rate (/s)'], size:[.25,.05,1,.01,'Particle size'] },
  make:P=>QkTurbMake(P),
  frame:(self,P)=>{ const k=P.rate+'|'+P.freq+'|'+P.power+'|'+P.size; if(self.pk===undefined) self.pk=k; if(self.pk!==k){ self.pk=k; self.world=QkTurbMake(P); } },
  camDist:24, camHeight:8, target:[0,9,0], post:{bloom:.9,bloomThresh:.7} });
function QkTurbMake(P){ return QK.build([{rot:[-Math.PI/2,0,0],ps:QJ.ps({startLife:QJ.K(4),startSpeed:QJ.I(5,6),startSize:QJ.K(P.size),emissionOverTime:QJ.K(P.rate),shape:{type:'cone',radius:.5,angle:.5},
  mat:{tex:'glow',blend:2},startColor:QJ.CC(.6,.8,1,1),behaviors:[{type:'Noise',frequency:QJ.K(P.freq),power:QJ.K(P.power)},{type:'ColorOverLife',color:QJ.G([[[1,1,1],0],[[.4,.6,1],.5],[[1,.3,.8],1]],[[1,0],[0,1]])}]})}]); }
/* 91 — Emitter shapes gallery (emitterShapeDemo port) */
const QkShapes=quarksFX({ id:'qk_shapes', name:'Emitter Shapes', tag:'emitterShapeDemo port · 8 shapes',
  blurb:'Every three.quarks emitter shape side by side, each spraying 300 particles/s: point, sphere, hemisphere, cone, circle, donut, rectangle and grid (left to right, back row then front row). Drag to orbit.',
  make:()=>{ const shapes=[{type:'point'},{type:'sphere',radius:1},{type:'hemisphere',radius:1},{type:'cone',radius:.6,angle:.4},{type:'circle',radius:1},{type:'donut',radius:1,donutRadius:.25},{type:'rectangle',width:2,height:1.4,thickness:.1},{type:'grid',width:2,height:2,row:6,column:6}];
    const cols=[[1,.5,.2],[.3,.7,1],[.4,1,.5],[1,.3,.7],[1,.9,.3],[.6,.4,1],[.3,1,.9],[1,.6,.6]];
    return QK.build(shapes.map((sh,i)=>({pos:[(i%4-1.5)*4,2,(Math.floor(i/4)-.5)*4],rot:sh.type==='hemisphere'||sh.type==='cone'?[-Math.PI/2,0,0]:[0,0,0],
      ps:QJ.ps({startLife:QJ.K(1),startSpeed:QJ.K(1),startSize:QJ.K(.09),emissionOverTime:QJ.K(300),shape:sh,mat:{tex:'glow',blend:2},startColor:QJ.CC(...cols[i],1),
        behaviors:[{type:'ColorOverLife',color:QJ.G([[[1,1,1],0],[[1,1,1],1]],[[1,0],[0,1]])}]})}))); },
  camDist:16, camHeight:8, target:[0,1.5,0], post:{bloom:.9,bloomThresh:.7} });
/* 92 — Render modes gallery (billboardDemo port + others) */
const QkModes=quarksFX({ id:'qk_modes', name:'Render Modes', tag:'billboardDemo port · 6 render modes',
  blurb:'The same emitter drawn with each three.quarks render mode: camera billboard, stretched billboard, horizontal billboard, vertical billboard, mesh (tumbling cubes) and trail ribbons — left to right.',
  make:()=>{ const modes=[0,1,4,5,2,3], base={startLife:QJ.I(2,2.6),startSpeed:QJ.K(3),startSize:QJ.I(.3,.5),emissionOverTime:QJ.K(14),shape:{type:'cone',radius:.2,angle:.45}};
    return QK.build(modes.map((m,i)=>({pos:[(i-2.5)*3.2,0,0],rot:[-Math.PI/2,0,0],ps:QJ.ps({...base,renderMode:m,speedFactor:.15,lengthFactor:1,startColor:QJ.CC(.5+.5*Math.cos(i),.5+.5*Math.cos(i+2),.5+.5*Math.cos(i+4),1),
      startRotation:m===2?{type:'Euler',angleX:QJ.I(0,6.28),angleY:QJ.I(0,6.28),angleZ:QJ.I(0,6.28)}:QJ.I(0,6.28),rendererEmitterSettings:m===3?{startLength:QJ.K(14)}:{},
      geo:m===2?{type:'box'}:null,mat:m===2?{tex:'white',blend:0,lit:true}:{tex:m===1?'streak':m===3?'glow':'spikes',blend:m===3?2:1},
      behaviors:[{type:'SpeedOverLife',speed:QJ.B(1,.75,.5,0)},{type:'ForceOverLife',x:QJ.K(0),y:QJ.K(-2),z:QJ.K(0)},...(m===2?[{type:'Rotation3DOverLife',speed:QJ.I(1,4)}]:[{type:'RotationOverLife',angularVelocity:QJ.I(-2,2)}])]})}))); },
  camDist:20, camHeight:6, target:[0,3,0] });
/* 93 — Mesh particles (meshMaterialDemo port) */
const QkMeshes=quarksFX({ id:'qk_meshes', name:'Mesh Particles', tag:'meshMaterialDemo port · lit capsules',
  blurb:'Port of three.quarks\' mesh-material demo: a fountain of lit capsule meshes tumbling with Rotation3DOverLife, plus a ring of spinning spheres orbiting the column (OrbitOverLife). One instanced draw per system.',
  make:()=>QK.build([{rot:[-Math.PI/2,0,0],ps:QJ.ps({startLife:QJ.I(2,3),startSpeed:QJ.K(5),startSize:QJ.K(.18),emissionOverTime:QJ.K(60),shape:{type:'cone',radius:.1,angle:.6},renderMode:2,geo:{type:'capsule'},
      startRotation:{type:'Euler',angleX:QJ.I(0,3.14),angleY:QJ.K(0),angleZ:QJ.K(0)},startColor:QJ.RC({r:.9,g:.5,b:.2,a:1},{r:.3,g:.6,b:1,a:1}),mat:{tex:'white',blend:0,lit:true},
      behaviors:[{type:'Rotation3DOverLife',speed:QJ.I(1,5)},{type:'ForceOverLife',x:QJ.K(0),y:QJ.K(-6),z:QJ.K(0)}]})},
    {pos:[0,1.5,0],ps:QJ.ps({startLife:QJ.K(6),startSpeed:QJ.K(0),startSize:QJ.I(.25,.45),emissionOverTime:QJ.K(10),shape:{type:'circle',radius:3,thickness:.1},renderMode:2,geo:{type:'sphere'},
      startColor:QJ.RC({r:1,g:1,b:1,a:1},{r:.6,g:1,b:.8,a:1}),mat:{tex:'white',blend:0,lit:true},rot:0,
      behaviors:[{type:'OrbitOverLife',orbitSpeed:QJ.K(1.2),axis:[0,0,1]},{type:'SizeOverLife',size:QJ.B(0,1,1,0)}]}),rot:[-Math.PI/2,0,0]}]),
  camDist:13, camHeight:4, target:[0,2,0], bgTop:'#1a2030', bgBottom:'#3a4258', ground:'#2a2e38' });
/* 94 — Follow object: world vs local space (followObjectDemo port) */
const QkFollow=quarksFX({ id:'qk_follow', name:'Follow Object', tag:'followObjectDemo port · world vs local space',
  blurb:'Port of three.quarks\' follow-object demo: two emitters ride on orbiting cubes. The world-space one leaves its particles behind as a trail of glowing puffs; the local-space one carries every particle along with it. The difference is one flag.',
  make:()=>{ const cfg=ws=>QJ.ps({startLife:QJ.I(1.5,2.2),startSpeed:QJ.K(3),startSize:QJ.I(.4,.8),emissionOverTime:QJ.K(40),shape:{type:'cone',radius:.3,angle:.3},worldSpace:ws,mat:{tex:'glow',blend:2},
      startColor:ws?QJ.CC(.3,.8,1,1):QJ.CC(1,.5,.2,1),behaviors:[{type:'SpeedOverLife',speed:QJ.B(1,.75,.5,0)},{type:'ColorOverLife',color:QJ.G([[[1,1,1],0],[[1,1,1],1]],[[1,0],[0,1]])}]});
    return QK.build([{name:'world',ps:cfg(true)},{name:'local',ps:cfg(false)}]); },
  frame:(self,P,dt,T)=>{ const R=self.world.root.children; [[0,1],[1,-1]].forEach(([i,s])=>{ const a=T*.9*s+i*Math.PI, r=6; R[i].local=QK.TRS([Math.cos(a)*r,1.2,Math.sin(a)*r],[0,-a*s+(s>0?0:Math.PI),0]); }); },
  objects:(self)=>{ if(!self.world) return []; return self.world.root.children.map((n,i)=>({c:[n.local[12],n.local[13],n.local[14]],r:-.3,col:i?'#c8642a':'#2a9ac8'})); },
  camDist:16, camHeight:9, target:[0,1,0] });
/* 95 — Falling leaves (alphaTestDemo port) */
const QkLeaves=quarksFX({ id:'qk_leaves', name:'Falling Leaves', tag:'alphaTestDemo port · mesh + 3D rotation',
  blurb:'Port of three.quarks\' alpha-test leaves demo, using its leave.glb leaf mesh and texture: leaves drift down from a canopy, tumbling with 3D rotation, swaying with noise and settling on the ground, from green to autumn-tinted. Opaque alpha-tested mesh particles with depth.',
  fieldName:'Leaves', field:{ rate:[30,1,200,1,'Leaves / s'] },
  make:P=>QK.build([{pos:[0,8,0],ps:QJ.ps({startLife:QJ.I(6,8),startSpeed:QJ.K(.6),startSize:QJ.I(.7,1),emissionOverTime:QJ.K(P.rate),shape:{type:'rectangle',width:10,height:10,thickness:1},renderMode:2,geo:typeof QK_LEAF!=='undefined'?QK_LEAF:{type:'leaf'},
    startRotation:{type:'Euler',angleX:QJ.I(0,6.28),angleY:QJ.I(0,6.28),angleZ:QJ.I(0,6.28)},startColor:QJ.RC({r:1,g:1,b:1,a:1},{r:1,g:.55,b:.25,a:1}),mat:{tex:'leaf',blend:0,lit:true,alphaTest:.5},
    behaviors:[{type:'ForceOverLife',x:QJ.K(.3),y:QJ.K(-1.2),z:QJ.K(0)},{type:'LimitSpeedOverLife',speed:QJ.K(1.4),dampen:.3},{type:'Noise',frequency:QJ.K(.6),power:QJ.K(1.2)},{type:'Rotation3DOverLife',speed:QJ.I(.5,2.5)},{type:'ApplyCollision',planeY:.05,bounce:0}]}),rot:[Math.PI/2,0,0]}]),
  frame:(self,P)=>{ if(self.pr!==P.rate){ self.pr=P.rate; if(self.world.systems[0]) self.world.systems[0].rate={v:()=>P.rate,i(){}}; } },
  camDist:13, camHeight:4, target:[0,2.5,0], bgTop:'#3a4a60', bgBottom:'#c8b090', ground:'#4a3a28', post:{bloom:.25,bloomThresh:1.3} });
