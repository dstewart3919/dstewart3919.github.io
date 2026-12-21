/* =====================================================================
   132–158 — three-nebula port (MIT © 2018 a-jie & rohan-deshpande, github.com/creativelifeform/three-nebula)
   NEB: a native re-implementation of the three-nebula runtime (System / Emitter / Particle) with its
   semantics: Rate(numPan per timePan), Euler integration with damping, life→energy easing, behaviour
   values ×100 (MEASURE) for forces, lerp(A,B,energy) for Alpha / Scale / Color, child emitters
   (spawn / death triggers, inherit position always|onCreate, orphan detach|kill), emitter behaviours,
   and System.fromJSON for the designer's JSON presets.
   Initializers: Mass, Life, Radius, Body/BodySprite, Position (Point, Line, Sphere, Box, Disc, Ring,
   Cone, Cylinder zones), RadialVelocity, VectorVelocity, PolarVelocity.
   Behaviours: Alpha, Scale, Color, Force, Gravity, Attraction, Repulsion, RandomDrift, Rotate, Spring,
   CrossZone (dead / bound / cross, box + screen zones), Collision, CurlNoise, Vortex.
   Renderers → the lab's batched particle renderer (QKR): sprite / GPU points → billboards, mesh →
   instanced lit meshes (sphere, box, Suzanne), ribbon → camera-facing strips, velocity-stretch.
   Sprites come from the shared library (sprite_lib.js): three-nebula's dot / snow / glow and all 80
   Kenney particle sprites. World units are scaled ×0.01 so nebula scenes sit in metre-sized space.
   ===================================================================== */
const NEB=(()=>{
  const PI=Math.PI, MEASURE=100; let RNG=Math.random; const R=()=>RNG();
  /* seeded streams (three-nebula System.setSeed): mulberry32; a System with .rng draws every random number from it */
  const mulberry=a=>()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const withRng=(rng,fn)=>{ const o=RNG; RNG=rng||Math.random; try{ return fn(); } finally{ RNG=o; } };
  const SPAN=(a,b,c)=>{ if(a&&a.isSpan) return a; if(Array.isArray(a)) return {isSpan:1,get:()=>a[Math.floor(R()*a.length)],arr:a};
    if(b==null) return {isSpan:1,get:()=>a,a,b:a}; if(c) return {isSpan:1,get:i=>{ const v=a+b*(R()*2-1); return i?Math.floor(v):v; },a:a-b,b:a+b};
    return {isSpan:1,get:i=>{ const v=a+R()*(b-a); return i?Math.floor(v):v; },a,b}; };
  const E={ easeLinear:v=>v, easeInQuad:v=>v*v, easeOutQuad:v=>-(v*(v-2)), easeInOutQuad:v=>(v/=.5)<1?.5*v*v:-.5*(--v*(v-2)-1), easeInCubic:v=>v**3, easeOutCubic:v=>(v-1)**3+1,
    easeInOutCubic:v=>(v/=.5)<1?.5*v**3:.5*((v-2)**3+2), easeInQuart:v=>v**4, easeOutQuart:v=>-((v-1)**4-1), easeInOutQuart:v=>(v/=.5)<1?.5*v**4:-.5*((v-=2)*v**3-2),
    easeInSine:v=>-Math.cos(v*PI/2)+1, easeOutSine:v=>Math.sin(v*PI/2), easeInOutSine:v=>-.5*(Math.cos(PI*v)-1), easeInExpo:v=>v===0?0:2**(10*(v-1)), easeOutExpo:v=>v===1?1:-(2**(-10*v))+1,
    easeInCirc:v=>-(Math.sqrt(1-v*v)-1), easeOutCirc:v=>Math.sqrt(1-(v-1)**2), easeInBack:v=>v*v*(2.70158*v-1.70158), easeOutBack:v=>(v-=1)*v*(2.70158*v+1.70158)+1 };
  const ease=e=>typeof e==='function'?e:E[e]||E.easeLinear;
  const rgb=c=>{ if(c==='random'||c==null) return {r:R(),g:R(),b:R()}; if(typeof c==='object'&&'r' in c) return c; if(typeof c==='number') return {r:((c>>16)&255)/255,g:((c>>8)&255)/255,b:(c&255)/255};
    let h=String(c).replace('#',''); if(h.length===3) h=h.split('').map(x=>x+x).join(''); const n=parseInt(h,16); return {r:((n>>16)&255)/255,g:((n>>8)&255)/255,b:(n&255)/255}; };
  const lerp=(a,b,e)=>b+(a-b)*e;
  const v3=(x=0,y=0,z=0)=>[x,y,z], nrm=a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; };
  const axisAngle=(v,ax,an)=>{ const k=nrm(ax), c=Math.cos(an), s=Math.sin(an), d=V3.dot(k,v), x=V3.crs(k,v); return [v[0]*c+x[0]*s+k[0]*d*(1-c),v[1]*c+x[1]*s+k[1]*d*(1-c),v[2]*c+x[2]*s+k[2]*d*(1-c)]; };
  const euler=(v,r)=>{ let [x,y,z]=v; if(r[0]){ const c=Math.cos(r[0]),s=Math.sin(r[0]); [y,z]=[y*c-z*s,y*s+z*c]; } if(r[1]){ const c=Math.cos(r[1]),s=Math.sin(r[1]); [x,z]=[x*c+z*s,-x*s+z*c]; } if(r[2]){ const c=Math.cos(r[2]),s=Math.sin(r[2]); [x,y]=[x*c-y*s,x*s+y*c]; } return [x,y,z]; };
  /* zones: getPosition (relative) + optional crossing */
  const Z={
    Point:(x=0,y=0,z=0)=>({pos:()=>[x,y,z]}),
    Line:(x1,y1,z1,x2,y2,z2)=>({pos:()=>{ const u=R(); return [x1+u*(x2-x1),y1+u*(y2-y1),z1+u*(z2-z1)]; }}),
    Sphere:(a,b,c,d)=>{ const [x,y,z,r]=b===undefined?[0,0,0,a]:[a,b,c,d]; return {x,y,z,r,pos:()=>{ const rr=R()*r, th=PI*R(), ph=2*PI*R(); return [x+rr*Math.sin(th)*Math.cos(ph),y+rr*Math.sin(ph)*Math.sin(th),z+rr*Math.cos(th)]; }}; },
    Box:(...a)=>{ let x=0,y=0,z=0,w,h,d; if(a.length===1) w=h=d=a[0]; else if(a.length===3) [w,h,d]=a; else [x,y,z,w,h,d]=a;
      return {x,y,z,w,h,d,friction:1,max:6,pos:()=>[x+(R()-.5)*w,y+(R()-.5)*h,z+(R()-.5)*d],
        cross(p,type){ const lo=[x-w/2,y-h/2,z-d/2], hi=[x+w/2,y+h/2,z+d/2];
          for(let k=0;k<3;k++){ if(type==='dead'){ if(p.pos[k]<lo[k]||p.pos[k]>hi[k]) p.dead=true; } else if(type==='bound'){ if(p.pos[k]-p.radius*.01<lo[k]){ p.pos[k]=lo[k]+p.radius*.01; p.vel[k]*=-this.friction; } else if(p.pos[k]+p.radius*.01>hi[k]){ p.pos[k]=hi[k]-p.radius*.01; p.vel[k]*=-this.friction; } }
            else if(type==='cross'){ if(p.pos[k]<lo[k]) p.pos[k]=hi[k]; else if(p.pos[k]>hi[k]) p.pos[k]=lo[k]; } } }}; },
    Disc:(x=0,y=0,z=0,r=1)=>({pos:()=>{ const rr=Math.sqrt(R())*r, t=2*PI*R(); return [x+rr*Math.cos(t),y,z+rr*Math.sin(t)]; }}),
    Ring:(x=0,y=0,z=0,ri=0,ro=1)=>({pos:()=>{ const rr=Math.sqrt(ri*ri+(ro*ro-ri*ri)*R()), t=2*PI*R(); return [x+rr*Math.cos(t),y,z+rr*Math.sin(t)]; }}),
    Cone:(x=0,y=0,z=0,r=1,h=1)=>({pos:()=>{ const hh=Math.cbrt(R()), rr=Math.sqrt(R())*hh*r, t=2*PI*R(); return [x+rr*Math.cos(t),y+hh*h,z+rr*Math.sin(t)]; }}),
    Cylinder:(x=0,y=0,z=0,r=1,h=1)=>({pos:()=>{ const rr=Math.sqrt(R())*r, t=2*PI*R(); return [x+rr*Math.cos(t),y+(R()-.5)*h,z+rr*Math.sin(t)]; }}),
    Screen:(m=0)=>({screen:true,margin:m,cross(p,type,sys){ const V=sys.VP; if(!V) return; const q=p.pos.map(v=>v*sys.S), w=V[3]*q[0]+V[7]*q[1]+V[11]*q[2]+V[15];
      if(w<=0){ p.dead=true; return; } const x=(V[0]*q[0]+V[4]*q[1]+V[8]*q[2]+V[12])/w, y=(V[1]*q[0]+V[5]*q[1]+V[9]*q[2]+V[13])/w; if(Math.abs(x)>1.15||Math.abs(y)>1.15) p.dead=true; }})
  };
  /* initializers: fn(emitter, particle) */
  const I={
    Mass:(a,b,c)=>{ const s=SPAN(a,b,c); return (e,p)=>{ p.mass=s.get(); }; },
    Life:(a,b,c)=>{ const s=SPAN(a,b,c); return (e,p)=>{ p.life=s.get(); }; },
    Radius:(a,b,c)=>{ const s=SPAN(a,b,c); return (e,p)=>{ p.radius=s.get(); p.tr.oldRadius=p.radius; }; },
    Body:(body)=>(e,p)=>{ p.body=body; },
    Position:(...zones)=>(e,p)=>{ const z=zones[Math.floor(R()*zones.length)]; p.pos=z.pos(); p.hasPos=true; },
    Velocity:(rad,dir,theta,polar)=>{ const s=SPAN(rad), d=nrm(dir), th=(theta||0)*PI/180;
      return (e,p)=>{ const r=s.get(); let v=[d[0]*r,d[1]*r,d[2]*r]; if(th){ const up=Math.abs(d[1])<.9?[0,1,0]:[1,0,0], n=nrm(V3.crs(d,up)); v=axisAngle(v,n,th*R()); v=axisAngle(v,d,R()*PI*2); } p.vel=v; }; },
    PolarVelocity:(pr,pt,pp,vr,vt)=>{ const t=pt*PI/180, f=pp*PI/180; const d=[pr*Math.sin(t)*Math.cos(f),pr*Math.cos(t),pr*Math.sin(t)*Math.sin(f)]; return I.Velocity(vr,d,vt); }
  };
  /* behaviours: {init(p), mut(p,dt,i,list)} with energize */
  function Beh(o,life,easing){ o.ease=ease(easing); o.en=p=>Math.max(1-o.ease(Math.min(1,p.age/p.life)),0); return o; }
  const B={
    Alpha:(a=1,b=null,life,easing)=>{ const A=SPAN(a), S=b==null?null:SPAN(b); return Beh({init(p){ p.useAlpha=true; p.tr.aA=A.get(); p.tr.aB=S?S.get():p.tr.aA; },mut(p){ p.alpha=lerp(p.tr.aA,p.tr.aB,this.en(p)); if(p.alpha<.002) p.alpha=0; }},life,easing); },
    Scale:(a=1,b=null,life,easing)=>{ const A=SPAN(a), S=b==null?null:SPAN(b); return Beh({init(p){ p.tr.sA=A.get(); p.tr.sB=S?S.get():p.tr.sA; },mut(p){ p.scale=lerp(p.tr.sA,p.tr.sB,this.en(p)); if(p.scale<5e-4) p.scale=0; }},life,easing); },
    Color:(a,b,life,easing)=>{ const A=SPAN(a), S=b==null?null:SPAN(b); return Beh({init(p){ p.useColor=true; p.tr.cA=rgb(A.get()); p.tr.cB=S?rgb(S.get()):p.tr.cA; },mut(p){ const e=this.en(p); p.color.r=lerp(p.tr.cA.r,p.tr.cB.r,e); p.color.g=lerp(p.tr.cA.g,p.tr.cB.g,e); p.color.b=lerp(p.tr.cA.b,p.tr.cB.b,e); }},life,easing); },
    Force:(x=0,y=0,z=0,life,easing)=>{ const f=[x*MEASURE,y*MEASURE,z*MEASURE]; return Beh({init(){},mut(p){ p.acc[0]+=f[0]; p.acc[1]+=f[1]; p.acc[2]+=f[2]; }},life,easing); },
    Gravity:(g,life,easing)=>B.Force(0,-g,0,life,easing),
    Attraction:(t,force=1,radius=1000,life,easing)=>{ const F=force*MEASURE, r2=radius*radius; return Beh({init(){},mut(p){ const d=[t[0]-p.pos[0],t[1]-p.pos[1],t[2]-p.pos[2]], l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];
      if(l2>4e-6&&l2<r2){ const l=Math.sqrt(l2), k=(1-l2/r2)*F/l; p.acc[0]+=d[0]*k; p.acc[1]+=d[1]*k; p.acc[2]+=d[2]*k; } }},life,easing); },
    Repulsion:(t,force,radius,life,easing)=>B.Attraction(t,-force,radius,life,easing),
    RandomDrift:(dx,dy,dz,delay=.03,life,easing)=>{ const f=[dx*MEASURE,dy*MEASURE,dz*MEASURE], D=SPAN(delay); let t=0; return Beh({init(){},mut(p,dt){ t+=dt; if(t>=D.get()){ p.acc[0]+=(R()*2-1)*f[0]; p.acc[1]+=(R()*2-1)*f[1]; p.acc[2]+=(R()*2-1)*f[2]; t=0; } }},life,easing); },
    Rotate:(x,y,z,life,easing)=>{ const rv=v=>v==='random'?(R()*2-1)*PI:SPAN(v).get(); const type=x==null||x==='same'?'same':y==null?'set':z==null?'to':'add';
      return Beh({init(p){ if(type==='set') p.rot=[rv(x),rv(x),rv(x)]; else if(type==='to'){ p.tr.fR=[rv(x),rv(x),rv(x)]; p.tr.tR=[rv(y),rv(y),rv(y)]; } else if(type==='add') p.tr.aR=[SPAN(x).get(),SPAN(y).get(),SPAN(z).get()]; },
        mut(p,dt){ if(type==='same') p.rot=p.vel.slice(); else if(type==='to'){ const e=this.en(p); for(let k=0;k<3;k++) p.rot[k]=lerp(p.tr.fR[k],p.tr.tR[k],e); } else if(type==='add'){ for(let k=0;k<3;k++) p.rot[k]+=p.tr.aR[k]*dt*.6; } }},life,easing); },
    Spring:(x,y,z,spring=.1,friction=.98,life,easing)=>Beh({init(){},mut(p){ p.vel[0]+=(x-p.pos[0])*spring; p.vel[1]+=(y-p.pos[1])*spring; p.vel[2]+=(z-p.pos[2])*spring; }},life,easing),
    CrossZone:(zone,type='dead',life,easing)=>Beh({init(){},mut(p,dt,i,sys){ zone.cross(p,type,sys); }},life,easing),
    Collision:(useMass=true)=>Beh({init(){},mut(p,dt,i,sys,list){ for(let j=i+1;j<list.length;j++){ const q=list[j], d=[q.pos[0]-p.pos[0],q.pos[1]-p.pos[1],q.pos[2]-p.pos[2]], l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2], D=(p.radius*p.scale+q.radius*q.scale);
      if(l2<=D*D){ const l=Math.sqrt(l2)||1e-6, ov=D-l+.5, m1=useMass?q.mass/(p.mass+q.mass):.5, m2=useMass?p.mass/(p.mass+q.mass):.5; for(let k=0;k<3;k++){ p.pos[k]-=d[k]/l*ov*m1; q.pos[k]+=d[k]/l*ov*m2; } } } }}),
    CurlNoise:(scale=.01,strength=100,seed=1,life,easing)=>{ const pot=(x,y,z,o)=>[QKN(x,y,z+o),QKN(x+31.4+o,y+47.2,z),QKN(x,y+19.7,z+73.1+o)];
      return Beh({init(){},mut(p,dt){ const s=scale, e=.1, x=p.pos[0]*s, y=p.pos[1]*s, z=p.pos[2]*s, o=seed*.917;
        const xp=pot(x+e,y,z,o), xm=pot(x-e,y,z,o), yp=pot(x,y+e,z,o), ym=pot(x,y-e,z,o), zp=pot(x,y,z+e,o), zm=pot(x,y,z-e,o), k=strength*dt/(2*e);
        p.vel[0]+=(yp[2]-ym[2]-(zp[1]-zm[1]))*k; p.vel[1]+=(zp[0]-zm[0]-(xp[2]-xm[2]))*k; p.vel[2]+=(xp[1]-xm[1]-(yp[0]-ym[0]))*k; }},life,easing); },
    Vortex:(c=[0,0,0],axis=[0,0,1],swirl=400,pull=0,falloff=1,life,easing)=>{ const ax=nrm(axis); return Beh({init(){},mut(p,dt){ const r=[p.pos[0]-c[0],p.pos[1]-c[1],p.pos[2]-c[2]], al=V3.dot(r,ax); for(let k=0;k<3;k++) r[k]-=ax[k]*al;
      const d=Math.hypot(r[0],r[1],r[2]); if(d<1e-3) return; const inv=1/Math.pow(d,falloff), t=V3.crs(ax,r); for(let k=0;k<3;k++) p.vel[k]+=t[k]*swirl*inv*dt-r[k]/d*pull*dt; }},life,easing); }
  };
  /* gradient noise for CurlNoise (smooth, deterministic) */
  const QKN=(x,y,z)=>{ const h=(a,b,c)=>{ const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453; return s-Math.floor(s); };
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z); let fx=x-ix,fy=y-iy,fz=z-iz; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy); fz=fz*fz*(3-2*fz); const L=(a,b,t)=>a+(b-a)*t;
    return 2*L(L(L(h(ix,iy,iz),h(ix+1,iy,iz),fx),L(h(ix,iy+1,iz),h(ix+1,iy+1,iz),fx),fy),L(L(h(ix,iy,iz+1),h(ix+1,iy,iz+1),fx),L(h(ix,iy+1,iz+1),h(ix+1,iy+1,iz+1),fx),fy),fz)-1; };
  let PID=0;
  class Emitter{
    constructor(o={}){ Object.assign(this,{pos:[0,0,0],rot:[0,0,0],vel:[0,0,0],inits:[],behs:[],ebehs:[],parts:[],damping:.006,emitting:false,total:-1,cur:0,life:Infinity,age:0,
      rate:{num:SPAN(1),time:SPAN(.1),start:0,next:0},children:[],trigger:'spawn',inherit:{position:'always'},orphan:'detach',inst:[],body:null,renderer:'sprite',name:''},o); }
    setRate(n,t){ this.rate={num:SPAN(...(Array.isArray(n)?n:[n])),time:SPAN(...(Array.isArray(t)?t:[t])),start:0,next:0}; this.rate.next=this.rate.time.get(); return this; }
    emit(times=Infinity,life=Infinity){ this.emitting=true; this.cur=0; this.total=times; this.life=life; this.age=0; return this; }
    stop(){ this.emitting=false; }
    spawnCount(dt){ const r=this.rate; r.start+=dt; if(r.start>=r.next){ r.start=0; r.next=r.time.get(); return r.num.b===1&&r.num.a===1?1:Math.max(0,Math.round(r.num.get())); } return 0; }
    create(sys){ const p={id:PID++,life:Infinity,age:0,energy:1,dead:false,mass:1,radius:10,alpha:1,scale:1,useColor:false,useAlpha:false,pos:[0,0,0],vel:[0,0,0],acc:[0,0,0],rot:[0,0,0],color:{r:1,g:1,b:1},tr:{},body:this.body};
      for(const f of this.inits) f(this,p); p.pos=[p.pos[0]+this.pos[0],p.pos[1]+this.pos[1],p.pos[2]+this.pos[2]]; p.vel=euler(p.vel,this.rot); p.pos0=p.pos.slice();
      if(this.scaleK) p.radius*=this.scaleK; for(const b of this.behs) b.init(p); this.parts.push(p);
      for(const c of this.children) if(c.trigger!=='death') this.child(c,p,sys); return p; }
    child(t,p,sys){ const e=new Emitter({...t,parts:[],inst:[],children:t.children,rate:{num:t.rate.num,time:t.rate.time,start:0,next:t.rate.time.get()},pos:p.pos.slice(),parentP:t.trigger==='death'?null:p,age:0});
      e.emit(t.total,t.life); (this.childInst=this.childInst||[]).push(e); }
    update(dt,sys){ if(this.anim) this.anim(this,dt,sys);
      if(this.emitting){ this.age+=dt; if(this.age>=this.life) this.emitting=false; }
      if(this.emitting){ if(this.total===1){ let n=Math.max(1,Math.round(this.rate.num.get())); while(n--) this.create(sys); this.total=0; this.emitting=false; }
        else { this.cur+=dt; if(this.cur<this.total){ let n=this.spawnCount(dt); while(n--) this.create(sys); } else this.emitting=false; } }
      const damp=1-this.damping, P=this.parts;
      for(let i=P.length-1;i>=0;i--){ const p=P[i]; p.age+=dt; for(let k=this.behs.length-1;k>=0;k--) this.behs[k].mut(p,dt,i,sys,P);
        if(p.age>=p.life) p.dead=true; p.energy=Math.max(1-p.age/p.life,0);
        const im=1/p.mass; for(let k=0;k<3;k++){ p.vel[k]+=p.acc[k]*im*dt; p.pos[k]+=p.vel[k]*dt; p.vel[k]*=damp; p.acc[k]=0; } }
      for(let i=P.length-1;i>=0;i--){ const p=P[i]; if(p.dead){ for(const c of this.children) if(c.trigger==='death') this.child(c,p,sys); if(this.childInst) for(const ci of this.childInst) if(ci.parentP===p){ ci.parentP=null; if(ci.orphan==='kill'){ ci.parts.length=0; } ci.emitting=false; } P.splice(i,1); } }
      for(const b of this.ebehs) b(this,dt);
      if(this.childInst){ for(const c of this.childInst){ if(c.parentP&&c.inherit.position==='always') c.pos=c.parentP.pos.slice(); c.update(dt,sys); } this.childInst=this.childInst.filter(c=>c.emitting||c.parts.length); } }
    all(out=[]){ out.push(this); if(this.childInst) this.childInst.forEach(c=>c.all(out)); return out; }
  }
  class System{ constructor(){ this.emitters=[]; this.S=.01; } add(e){ this.emitters.push(e); return this; } update(dt){ withRng(this.rng,()=>{ for(const e of this.emitters) e.update(dt,this); }); } setSeed(s){ this.rng=mulberry(s); return this; }
    count(){ let n=0; for(const e of this.emitters) for(const x of e.all()) n+=x.parts.length; return n; } }
  /* three-nebula JSON (System.fromJSON format, as exported by the Nebula designer) */
  function fromJSON(j,tex){ const sys=new System(); for(const ej of j.emitters){ const e=new Emitter(); const r=ej.rate||{}; e.setRate([r.particlesMin??1,r.particlesMax??1],[r.perSecondMin??.1,r.perSecondMax??.1]);
      e.pos=[ej.position?.x||0,ej.position?.y||0,ej.position?.z||0]; e.rot=[ej.rotation?.x||0,ej.rotation?.y||0,ej.rotation?.z||0]; if(ej.damping!=null) e.damping=ej.damping;
      for(const it of ej.initializers||[]){ const p=it.properties||{}; if(p.isEnabled===false) continue; const t=it.type;
        if(t==='Mass') e.inits.push(I.Mass(p.min,p.max,p.center)); else if(t==='Life') e.inits.push(I.Life(p.min,p.max,p.center)); else if(t==='Radius') e.inits.push(I.Radius(p.width,p.height,p.center));
        else if(t==='BodySprite'||t==='Body'||t==='Texture') e.body=tex(p.texture); else if(t==='RadialVelocity'||t==='VectorVelocity') e.inits.push(I.Velocity(p.radius,[p.x,p.y,p.z],p.theta));
        else if(t==='PolarVelocity') e.inits.push(I.PolarVelocity(p.polarRadius,p.polarTheta,p.polarPhi,p.velocityRadius,p.velocityTheta));
        else if(t==='Position'){ const zt=p.zoneType; e.inits.push(I.Position(zt==='SphereZone'?Z.Sphere(p.x,p.y,p.z,p.radius):zt==='BoxZone'?Z.Box(p.x,p.y,p.z,p.width,p.height,p.depth):zt==='LineZone'?Z.Line(p.x1,p.y1,p.z1,p.x2,p.y2,p.z2):Z.Point(p.x,p.y,p.z))); } }
      const map=(b)=>{ const p=b.properties||{}, L=p.life??Infinity, Ea=p.easing; switch(b.type){
          case 'Alpha': return B.Alpha(p.alphaA,p.alphaB,L,Ea); case 'Scale': return B.Scale(p.scaleA,p.scaleB,L,Ea); case 'Color': return B.Color(p.colorA,p.colorB,L,Ea);
          case 'Force': return B.Force(p.fx,p.fy,p.fz,L,Ea); case 'Gravity': return B.Gravity(p.gravity,L,Ea); case 'RandomDrift': return B.RandomDrift(p.driftX,p.driftY,p.driftZ,p.delay,L,Ea);
          case 'Rotate': return B.Rotate(p.x,p.y,p.z,L,Ea); case 'Spring': return B.Spring(p.x,p.y,p.z,p.spring,p.friction,L,Ea);
          case 'Attraction': return B.Attraction([p.x,p.y,p.z],p.force,p.radius,L,Ea); case 'Repulsion': return B.Repulsion([p.x,p.y,p.z],p.force,p.radius,L,Ea);
          case 'Vortex': return B.Vortex([p.x||0,p.y||0,p.z||0],[p.axisX??0,p.axisY??0,p.axisZ??1],p.swirl,p.pull,p.falloff,L,Ea); case 'CurlNoise': return B.CurlNoise(p.scale,p.strength,p.seed,L,Ea); } return null; };
      e.behs=(ej.behaviours||[]).filter(b=>(b.properties||{}).isEnabled!==false).map(map).filter(Boolean);
      for(const b of ej.emitterBehaviours||[]){ const p=b.properties||{}; if(b.type==='Rotate') e.ebehs.push((em,dt)=>{ em.rot[0]+=(p.x||0)*dt*.6; em.rot[1]+=(p.y||0)*dt*.6; em.rot[2]+=(p.z||0)*dt*.6; }); }
      e.emit(); sys.add(e); }
    if(j.preParticles) sys.pre=j.preParticles; return sys; }
  return {SPAN,E,ease,rgb,Z,I,B,Emitter,System,fromJSON,euler,mulberry,withRng};
})();
FXR.nebula=NEB;

/* ---------- shared sprite library (sprite_lib.js) ---------- */
const SPRITES={
  /* 'k:smoke_01' (Kenney atlas), 'dot' | 'glow' | 'snow' (three-nebula), or any QKR texture name */
  get(name){ if(!name) name='dot'; if(name.startsWith('k:')){ const i=KENNEY_NAMES.indexOf(name.slice(2)); return {tex:'kenney',tile:Math.max(0,i),uT:10,vT:8,ca:true}; }
    const m={dot:'nb_dot',glow:'nb_glow',snow:'nb_snow'}; return {tex:m[name]||name,tile:0,uT:1,vT:1,ca:false}; },
  list(){ return ['dot','glow','snow',...KENNEY_NAMES.map(n=>'k:'+n)]; }
};
{ const tf=QKR.texOf; QKR.texOf=function(name){ if(!this.tex) this.init(); if(this.tex[name]) return this.tex[name];
    if(typeof SPRITE_TEX!=='undefined'&&SPRITE_TEX[name]){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
      const ld=im=>{ gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }; if(typeof Assets!=='undefined'&&Assets.image) Assets.image(SPRITE_TEX[name]).then(ld,()=>{}); else { const im=new Image(); im.onload=()=>ld(im); im.src=SPRITE_TEX[name]; }   /* the engine's asset manager decodes each picture once (engine/assets/pe_assets.js) */
      return this.tex[name]={tex:t}; }
    return tf.call(this,name); };
  /* Suzanne mesh for mesh particles */
  const gf=QKR.geoOf; QKR.geoOf=function(spec){ if(spec&&spec.type==='suzanne'){ if(this.geos.suzanne) return this.geos.suzanne; const b=Uint8Array.from(atob(SUZANNE.b64),c=>c.charCodeAt(0)).buffer, n=SUZANNE.nv;
      const P=Array.from(new Int16Array(b,0,n*3),v=>v/65534), N=Array.from(new Int16Array(b,n*6,n*3),v=>v/32767), U=Array.from(new Uint16Array(b,n*12,n*2),v=>v/65535), I=Array.from(new Uint16Array(b,n*16,SUZANNE.nt*3));
      return this.geo('suzanne',{P,N,U,I}); } return gf.call(this,spec); }; }

/* ---------- nebulaFX: a three-nebula scene inside the lab (on quarksFX: backdrop, sky, zoom, picking) ---------- */
function nebulaFX(d){
  const S=.01;
  const body=(e,P)=>{ const b=e.body||{}; const sp=SPRITES.get(P.sprite&&P.sprite!=='Original'&&!b.mesh?P.sprite:(b.sprite||'dot')); return {...b,...sp}; };
  const adapter=self=>({ systems:[], root:{local:QK.m4(),children:[]}, sync(P){ const sysList=[]; const N=self.neb; if(!N) return;
      for(const e0 of N.emitters) for(const e of e0.all()){ if(e.renderer==='ribbon'||e.renderer==='none') continue; const b=body(e,P), key=(e.uid=e.uid||Math.random());
        let s=self.sysCache.get(key); if(!s){ s={update(){},parts:[],renderMode:b.mesh?2:e.stretch?1:0,renderOrder:e.order||0,worldSpace:true,M:QK.m4(),speedFactor:e.stretch||0,lengthFactor:e.stretchLen||0,uT:b.uT,vT:b.vT,
            mat:b.mesh?{tex:b.mesh.tex||'white',blend:0,lit:true}:{tex:b.tex,blend:b.blend??(P.blend==='Normal'?1:2),colorAlpha:b.ca},geo:b.mesh||null}; self.sysCache.set(key,s); }
        s.uT=b.uT; s.vT=b.vT; if(!b.mesh){ s.mat.tex=b.tex; s.mat.colorAlpha=b.ca; s.mat.blend=b.blend??(P.blend==='Normal'?1:2); }
        const out=s.parts; out.length=0; const tint=b.tint||[1,1,1], doSort=!b.mesh&&s.mat.blend===1&&P.sorting!=='Off'&&self.eye;
        for(const p of e.parts){ const sz=p.radius*p.scale*S*P.size*(b.mesh?(b.mesh.k||1):1), c=p.useColor?[p.color.r,p.color.g,p.color.b]:tint;
          const q=b.mesh?(()=>{ const [x,y,z]=p.rot, cx=Math.cos(x/2),sx=Math.sin(x/2),cy=Math.cos(y/2),sy=Math.sin(y/2),cz=Math.cos(z/2),sz2=Math.sin(z/2); return [sx*cy*cz+cx*sy*sz2,cx*sy*cz-sx*cy*sz2,cx*cy*sz2+sx*sy*cz,cx*cy*cz-sx*sy*sz2]; })():null;
          out.push({pos:[p.pos[0]*S,p.pos[1]*S,p.pos[2]*S],vel:[p.vel[0]*S,p.vel[1]*S,p.vel[2]*S],size:[sz,sz,sz],rot:p.rot[2],col:[c[0]*P.bright,c[1]*P.bright,c[2]*P.bright,p.useAlpha?p.alpha:1],tile:b.tile,age:0,life:1,q}); }
        if(doSort){ const E=self.eye; for(const o of out) o.dd=(o.pos[0]-E[0])**2+(o.pos[1]-E[1])**2+(o.pos[2]-E[2])**2; out.sort((a,b)=>b.dd-a.dd); }
        sysList.push(s); }
      this.systems=sysList; } });
  return quarksFX({ ...d, tag:'three-nebula · '+d.tag, fieldName:d.fieldName||'Effect',
    field:{ ...(d.field||{}), sprite:{v:'Original',options:['Original',...SPRITES.list()],label:'Sprite (library)'}, size:[1,.2,4,.01,'Particle size'], bright:[d.bright??1,.1,4,.01,'Brightness'], ...(d.noBlend?{}:{blend:{v:d.blendMode||'Additive',options:['Additive','Normal'],label:'Blending'}}), speed:[1,0,3,.01,'Sim speed'] },
    make:(P,self)=>{ self.sysCache=new Map(); self.neb=d.build(P,self); self.T0=0; const w=adapter(self); if(self.neb.pre){ for(let i=0;i<60;i++) self.neb.update(1/60); } w.sync(P); self.W=w;
      return {root:w.root,get systems(){ return w.systems; }}; },
    frame:(self,P,dt,T)=>{ if(!self.neb) return; self.neb.VP=self.VP; self.neb.S=S; const h=Math.min(dt,1/30)*P.speed; self.T0+=h; if(d.anim) d.anim(self,P,h,self.T0); self.neb.update(h); self.W.sync(P); },
    draw:(self,ctx,P,t)=>{ if(d.ribbon) nebRibbons(self,ctx,P,S); if(d.draw2) d.draw2(self,ctx,P,t); },
    }); }
/* RibbonRenderer: each emitter's particles, in spawn order, as one camera-facing strip */
function nebRibbons(self,ctx,P,S){ const v=[]; for(const e0 of self.neb.emitters) for(const e of e0.all()){ if(e.renderer!=='ribbon') continue; const L=e.parts; if(L.length<2) continue;
    for(let i=1;i<L.length;i++){ const a=L[i-1], b=L[i]; if(Math.hypot(a.pos[0]-b.pos[0],a.pos[1]-b.pos[1],a.pos[2]-b.pos[2])>(e.ribbonGap||40)) continue; const ca=[a.color.r*P.bright,a.color.g*P.bright,a.color.b*P.bright,a.alpha], cb=[b.color.r*P.bright,b.color.g*P.bright,b.color.b*P.bright,b.alpha];
      QKR.seg(v,a.pos.map(x=>x*S),b.pos.map(x=>x*S),e.ribbonW*S*a.scale*P.size,e.ribbonW*S*b.scale*P.size,ca,cb,ctx); } }
  QKR.tris(v,ctx,{tex:'line',blend:2}); }
const NB=NEB.B, NI=NEB.I, NZ=NEB.Z, NS=NEB.SPAN;
const nE=(rate,inits,behs,o={})=>{ const e=new NEB.Emitter(o); e.setRate(rate[0],rate[1]); e.inits=inits; e.behs=behs; return e; };
const nbody=(sprite,o={})=>({sprite,...o});
const NEBP={ field:{} };

/* ===== experiments ===== */
const NebFireworks=nebulaFX({ id:'neb_fireworks', name:'Nebula Fireworks', tag:'experiments/fireworks · child emitters on death',
  blurb:'three-nebula\'s fireworks: three rockets launch on a timer and, when each rocket particle dies, a one-shot burst emitter is instanced at that spot (a death-triggered child emitter) — gold→red, cyan→blue and pink→purple shells under gravity.',
  build:()=>{ const sys=new NEB.System(), PAL=[['#fff6a0','#ff5a3c'],['#a0f0ff','#2a6cff'],['#ffc0f0','#c030ff']];
    [-150,0,150].forEach((x,i)=>{ const burst=nE([[60,90],[.01,.01]],[NI.Mass(1),NI.Life(1,1.7),NI.Radius(6,12),NI.Velocity(NS(130,230),[0,1,0],180)],[NB.Alpha(1,0),NB.Color(PAL[i][0],PAL[i][1]),NB.Scale(1,.3),NB.Force(0,-1,0)],{trigger:'death',body:nbody('dot')}); burst.total=1;
      const r=nE([[1,1],[.7,1.1]],[NI.Mass(1),NI.Life(1,1.4),NI.Radius(7,11),NI.Velocity(300,[0,1,0],18)],[NB.Alpha(1,.7),NB.Color('#ffffff',PAL[i][0]),NB.Scale(1,.6),NB.Force(0,-1.6,0)],{pos:[x,-150,0],body:nbody('dot'),children:[burst]}); sys.add(r.emit()); }); return sys; },
  camDist:5.6, camHeight:.2, orbit:0, autoOrbit:0, target:[0,.2,0], groundY:-1.6, bgTop:'#04050c', bgBottom:'#10142a', ground:'#0c0e16', post:{bloom:1,bloomThresh:.6} });
const NebCauldron=nebulaFX({ id:'neb_cauldron', name:'Cauldron Smoke', tag:'experiments/cauldron-smoke · CurlNoise',
  blurb:'Witch-green smoke boils out of a cauldron mouth: puffs rise with buoyancy, roll in a curl-noise field, swell as they climb and shift from green to arcane violet. Try a Kenney smoke sprite from the Sprite list.',
  build:()=>new NEB.System().add(nE([[16,24],[.006,.012]],[NI.Mass(1),NI.Life(3.4,4.6),NI.Radius(10,20),NI.Position(NZ.Sphere(0,-210,0,45)),NI.Velocity(90,[0,1,0],18)],
    [NB.CurlNoise(.009,340,66),NB.Force(0,8,0),NB.Color('#7bff5a','#6a1bff'),NB.Alpha(.75,0),NB.Scale(.8,1.6)],{body:nbody('dot')}).emit()),
  objects:()=>[{c:[0,-2.55,0],r:.7,col:'#1a1a1e'}], camDist:6.2, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-3.2, bgTop:'#05060a', bgBottom:'#141820', ground:'#101216', post:{bloom:.8,bloomThresh:.6} });
const NebEmbers=nebulaFX({ id:'neb_embers', name:'Ember Storm', tag:'experiments/ember-storm · LineZone + CurlNoise',
  blurb:'Embers stream off a wide line source on a driving cross-wind, broken up by strong curl-noise eddies, cooling from hot yellow to ember red as they shrink.',
  build:()=>new NEB.System().add(nE([[30,42],[.004,.009]],[NI.Mass(1),NI.Life(2.6,3.8),NI.Radius(4,9),NI.Position(NZ.Line(-460,-240,0,460,-240,0)),NI.Velocity(NS(160),[140,80,0],30)],
    [NB.CurlNoise(.012,320,21),NB.Force(0,5,0),NB.Color('#ffe08a','#ff4d1a'),NB.Alpha(.95,0),NB.Scale(1,.35)],{body:nbody('dot')}).emit()),
  camDist:6.4, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-2.6, bgTop:'#05040a', bgBottom:'#1a0c08', ground:'#120a08', post:{bloom:1,bloomThresh:.6} });
const NebCosmic=nebulaFX({ id:'neb_cosmic', name:'Cosmic Nebula', tag:'experiments/cosmic-nebula · Vortex + CurlNoise',
  blurb:'Two long-lived gas clouds (blue→magenta and dark→cyan) spin in a galactic vortex with faint cohesion while curl noise pulls them into filaments; low alpha lets the overlap build up like gas.',
  build:()=>{ const s=new NEB.System(); [['#1b2aff','#ff3db0',3],['#12103a','#39e6ff',8]].forEach(([a,b,seed])=>s.add(nE([[10,16],[.01,.02]],[NI.Mass(1),NI.Life(9,14),NI.Radius(14,30),NI.Position(NZ.Sphere(360))],
    [NB.Vortex([0,0,0],[0,0,1],240,12,1),NB.CurlNoise(.004,90,seed),NB.Color(a,b),NB.Alpha(.35,0),NB.Scale(1,1.5)],{body:nbody('dot')}).emit())); s.pre=1; return s; },
  camDist:7.2, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#020208', post:{bloom:1,bloomThresh:.5} });
const NebWisps=nebulaFX({ id:'neb_wisps', name:'Spirit Wisps', tag:'experiments/spirit-wisps · volume CurlNoise',
  blurb:'Pale-green spirit motes fill a volume and drift in a gentle large-scale curl field, blooming in as they wander and fading to teal.',
  build:()=>{ const s=new NEB.System().add(nE([[16,24],[.008,.02]],[NI.Mass(1),NI.Life(6,10),NI.Radius(8,16),NI.Position(NZ.Sphere(300))],[NB.CurlNoise(.006,150,7),NB.Force(0,2,0),NB.Color('#aeffd8','#2effa0'),NB.Alpha(.9,0),NB.Scale(.6,1.2)],{body:nbody('dot')}).emit()); s.pre=1; return s; },
  camDist:6.4, camHeight:0, orbit:0, autoOrbit:.02, target:[0,0,0], groundY:-30, bgTop:'#02060a', bgBottom:'#06140e', post:{bloom:1,bloomThresh:.5} });
const NebArcane=nebulaFX({ id:'neb_arcane', name:'Arcane Vortex', tag:'experiments/arcane-vortex + examples/Vortex',
  blurb:'Motes seeded through a sphere get caught by a strong vortex with inward pull, spiralling in from violet to arcane cyan around a pulsing white core. (The Vortex example is this inflow emitter on its own.)',
  build:()=>new NEB.System().add(nE([[10,16],[.004,.008]],[NI.Mass(1),NI.Life(2.2,3.4),NI.Radius(5,12),NI.Position(NZ.Sphere(240)),NI.Velocity(10,[0,1,0],180)],[NB.Vortex([0,0,0],[0,0,1],820,70),NB.Color('#8a4dff','#33ecff'),NB.Alpha(.9,0),NB.Scale(1.2,.12)],{body:nbody('dot')}).emit())
    .add(nE([[2,4],[.01,.03]],[NI.Mass(1),NI.Life(.5,.9),NI.Radius(18,34),NI.Position(NZ.Sphere(18))],[NB.Color('#ffffff','#66e0ff'),NB.Alpha(1,0),NB.Scale(.6,1.8)],{body:nbody('dot')}).emit()),
  camDist:5.2, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-30, bgTop:'#03020a', bgBottom:'#0a0618', post:{bloom:1.1,bloomThresh:.5} });
const NebSummon=nebulaFX({ id:'neb_summon', name:'Summoning Vortex', tag:'experiments/summoning-vortex · DiscZone + Vortex',
  blurb:'Sparks rise off a ground glyph disc into a tornado: an upward kick, sustained lift and a vortex around the vertical axis with strong pull, warm gold at the glyph turning arcane cyan up top.',
  build:()=>new NEB.System().add(nE([[22,30],[.004,.008]],[NI.Mass(1),NI.Life(3,4),NI.Radius(4,9),NI.Position(NZ.Disc(0,0,0,130)),NI.Velocity(80,[0,1,0],6)],[NB.Vortex([0,0,0],[0,1,0],300,260,1),NB.Force(0,2.4,0),NB.Color('#ffe08a','#33ecff'),NB.Alpha(.9,0),NB.Scale(1,.45)],{body:nbody('dot')}).emit()),
  draw2:(self,ctx)=>{ const v=[], c=[1,.85,.45,.5]; for(let i=0;i<64;i++){ const a=i/64*6.283, b=(i+1)/64*6.283; QKR.seg(v,[Math.cos(a)*1.3,.01,Math.sin(a)*1.3],[Math.cos(b)*1.3,.01,Math.sin(b)*1.3],.012,.012,c,c,ctx); } QKR.tris(v,ctx,{tex:'line',blend:2}); },
  camDist:7.8, camHeight:2.6, orbit:.48, autoOrbit:.03, target:[0,2,0], groundY:0, bgTop:'#03040c', bgBottom:'#0c1020', ground:'#0c0e14', post:{bloom:1,bloomThresh:.55} });
/* emitter behaviours used by blade-arc, rune-circle, ribbon-spiral */
const swingArc=(period,swing,radius,cx,cy,from,to)=>{ let t=0; return e=>{ t+=e._dt||0; const ph=(t%period)/period; let s=ph<swing?ph/swing:1; s=s*s*(3-2*s); const a=from+(to-from)*s; e.pos=[cx+radius*Math.cos(a),cy+radius*Math.sin(a),0]; }; };
const orbitEB=(orbit,radius,y,out,up)=>{ let t=0; return (e,dt)=>{ t+=dt; const a=t*orbit*2*Math.PI, c=Math.cos(a), s=Math.sin(a); e.pos=[radius*c,y,radius*s]; e.ebVel=[out*c,up,out*s]; }; };
const withEV=e=>{ const c=e.create.bind(e); e.create=sys=>{ const p=c(sys); if(e.ebVel){ p.vel=[p.vel[0]+e.ebVel[0],p.vel[1]+e.ebVel[1],p.vel[2]+e.ebVel[2]]; } return p; }; return e; };
const NebBlade=nebulaFX({ id:'neb_blade', name:'Blade Arc', tag:'experiments/blade-arc · RibbonRenderer',
  blurb:'A sword slash drawn with three-nebula\'s RibbonRenderer: an emitter swings along a smoothstepped arc (a custom emitter behaviour) and its particles, joined in spawn order, form a crescent ribbon — white-hot at the edge, a cyan trail tapering to nothing.',
  ribbon:true, build:()=>{ const e=nE([[1,1],[.008,.012]],[NI.Mass(1),NI.Life(.45,.6),NI.Radius(2,4)],[NB.Color('#ffffff','#39d8ff'),NB.Scale(1.5,0),NB.Alpha(1,0)],{renderer:'ribbon',ribbonW:14});
    const sw=swingArc(1.15,.4,150,0,0,145*Math.PI/180,-35*Math.PI/180); e.ebehs.push((em,dt)=>{ em._dt=dt; sw(em); }); return new NEB.System().add(e.emit()); },
  camDist:4.2, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-30, bgTop:'#04060c', bgBottom:'#0a1020', post:{bloom:1,bloomThresh:.5} });
const NebMeteor=nebulaFX({ id:'neb_meteor', name:'Meteor Strike (trail and impact)', tag:'experiments/meteor-strike · trail + impact children',
  blurb:'Meteors fall at an angle; each one carries a trail child emitter that follows it (inherit position: always) and detaches on death, and a death-triggered impact burst sprays an upward hemisphere of sparks where it lands.',
  build:()=>{ const trail=nE([[3,5],[.003,.006]],[NI.Mass(1),NI.Life(.35,.7),NI.Radius(7,14)],[NB.Alpha(.9,0),NB.Color('#ffbf5a','#7a1400'),NB.Scale(1,.2),NB.Force(0,.6,0)],{body:nbody('dot'),total:Infinity});
    const imp=nE([[44,64],[.01,.01]],[NI.Mass(1),NI.Life(.6,1.2),NI.Radius(6,15),NI.Velocity(NS(160,340),[0,1,0],88)],[NB.Alpha(1,0),NB.Color('#fff2a0','#ff3b00'),NB.Scale(1,.2),NB.Force(0,-2.4,0)],{trigger:'death',body:nbody('dot'),total:1});
    return new NEB.System().add(nE([[1,1],[.11,.19]],[NI.Mass(1),NI.Life(.85,1.05),NI.Radius(14,22),NI.Position(NZ.Line(-360,240,0,360,240,0)),NI.Velocity(NS(305),[-70,-300,0],5)],[NB.Alpha(1,.85),NB.Color('#ffffff','#ffab30'),NB.Scale(1.2,.7),NB.Force(0,-2,0)],{body:nbody('dot'),children:[trail,imp]}).emit()); },
  camDist:5, camHeight:.2, orbit:0, autoOrbit:0, target:[0,.2,0], groundY:-1.45, bgTop:'#06030c', bgBottom:'#1a0c20', ground:'#221133', post:{bloom:1,bloomThresh:.55} });
const NebRune=nebulaFX({ id:'neb_rune', name:'Rune Circle', tag:'experiments/rune-circle · orbiting emitters',
  blurb:'Two emitters orbit a circle (custom emitter behaviour): one lays big overlapping gold motes into a continuous glowing ring, the other throws pale-blue risers up and outward as it goes.',
  build:()=>{ const ring=withEV(nE([[2,3],[.006,.01]],[NI.Mass(1),NI.Life(1.5,1.9),NI.Radius(14,22)],[NB.Color('#ffe08a','#ff6a1a'),NB.Alpha(.5,0),NB.Scale(1,.9)],{body:nbody('dot')})); ring.ebehs.push(orbitEB(.9,120,0,0,0));
    const ris=withEV(nE([[7,10],[.004,.008]],[NI.Mass(1),NI.Life(.9,1.5),NI.Radius(10,16)],[NB.Color('#cdefff','#3a6cff'),NB.Alpha(.45,0),NB.Scale(1.2,.45),NB.Force(0,-.25,0)],{body:nbody('dot')})); ris.ebehs.push(orbitEB(.9,120,0,16,90));
    return new NEB.System().add(ring.emit()).add(ris.emit()); },
  camDist:2.9, camHeight:1.4, orbit:0, autoOrbit:.03, target:[0,.12,0], groundY:-.05, bgTop:'#04040a', bgBottom:'#0e0c18', ground:'#0c0a12', post:{bloom:1.1,bloomThresh:.5} });
const NebRibbons=nebulaFX({ id:'neb_ribbons', name:'Ribbon Trails', tag:'experiments/ribbon-trails · RibbonRenderer',
  blurb:'Three emitters fly Lissajous paths and the RibbonRenderer joins each one\'s particles into a glowing ribbon that fades and narrows along its length.',
  ribbon:true, build:()=>{ const s=new NEB.System(); [['#00ffa3','#0066ff'],['#ff4d6d','#ffd166'],['#8a5cff','#00e5ff']].forEach(([a,b],i)=>{ const e=nE([[2,3],[.006,.012]],[NI.Mass(1),NI.Life(.9,1.3)],[NB.Color(a,b),NB.Scale(1,0),NB.Alpha(1,0)],{renderer:'ribbon',ribbonW:16});
      let t=0; const ph=i/3*Math.PI*2; e.ebehs.push((em,dt)=>{ t+=dt; em.pos=[120*Math.cos(t*1.1+ph),72*Math.sin(t*1.7+ph),54*Math.sin(t*.9+ph)]; }); s.add(e.emit()); }); return s; },
  camDist:4.4, camHeight:0, orbit:0, autoOrbit:.03, target:[0,0,0], groundY:-30, bgTop:'#03040a', bgBottom:'#0a0c18', post:{bloom:1,bloomThresh:.5} });
const NebSpiral=nebulaFX({ id:'neb_spiral', name:'Ribbon Spiral', tag:'experiments/ribbon-spiral · RibbonRenderer + DomeSpin',
  blurb:'A single ribbon spun from an emitter circling at the top of a dome while its particles are fired outward and down: the ribbon sweeps into a widening violet spiral that fades as it falls.',
  ribbon:true, build:()=>{ const e=withEV(nE([[1,1],[.008,.012]],[NI.Mass(1),NI.Life(4.6,5.4),NI.Radius(2,4)],[NB.Color('#c77bff','#5a18b0'),NB.Scale(1.1,.8),NB.Alpha(1,0)],{renderer:'ribbon',ribbonW:24}));
    e.ebehs.push(orbitEB(.7,32,100,46,-38)); return new NEB.System().add(e.emit()); },
  camDist:3.2, camHeight:1.2, orbit:0, autoOrbit:.04, target:[0,0,0], groundY:-1.5, bgTop:'#05030c', bgBottom:'#100a20', ground:'#0c0a14', post:{bloom:1,bloomThresh:.5} });
const NebCurl=nebulaFX({ id:'neb_curl', name:'Curl Streaks', tag:'experiments/curl-particles · velocity-stretched sprites',
  blurb:'A full-sphere burst from the centre bends into streamlines through a high-frequency curl-noise field; each sprite is stretched along its velocity (the experiment\'s custom renderer), one hue per streak with a white core where they overlap.',
  build:()=>{ const PAL=['#39e6ff','#2effa0','#5ce1ff','#8a5cff','#ff3db0','#c6ff6a']; return new NEB.System().add(nE([[10,16],[.003,.006]],[NI.Mass(1),NI.Life(3,4.4),NI.Radius(5,9),NI.Position(NZ.Point(0,0,0)),NI.Velocity(NS(150,280),[0,1,0],180)],
    [NB.CurlNoise(.016,105,7),NB.Color(PAL,PAL),NB.Alpha(1,0),NB.Scale(1,.5)],{body:nbody('dot'),stretch:.26,stretchLen:.2}).emit()); },
  camDist:7.6, camHeight:.4, orbit:0, autoOrbit:.02, target:[0,0,0], groundY:-30, bgTop:'#02030a', bgBottom:'#06081a', post:{bloom:1,bloomThresh:.5} });
const NebHier=nebulaFX({ id:'neb_hierarchy', name:'Emitter Hierarchy', tag:'experiments/emitter-hierarchy · nested emitters',
  blurb:'Every rising mote carries its own sparkle emitter: child emitters inherit their parent particle\'s position every frame and its scale, then detach and finish when the mote dies — a whole hierarchy of emitters from one definition.',
  build:()=>{ const sp=nE([[1,2],[.03,.06]],[NI.Mass(1),NI.Life(.35,.7),NI.Radius(3,6),NI.Velocity(16,[0,1,0],70)],[NB.Alpha(1,0),NB.Color('#ffffff','#ffd86b'),NB.Scale(1,.1)],{body:nbody('dot'),total:Infinity});
    return new NEB.System().add(nE([[3,5],[.02,.04]],[NI.Mass(1),NI.Life(1.6,2.6),NI.Radius(8,16),NI.Position(NZ.Sphere(45)),NI.Velocity(NS(90),[0,90,0],25)],[NB.Alpha(1,0),NB.Color('#7cffb0','#ffe68a'),NB.Scale(.7,1.5),NB.RandomDrift(18,8,18,.1),NB.Force(0,30,0)],{pos:[0,-120,0],body:nbody('dot'),children:[sp]}).emit()); },
  camDist:5.4, camHeight:.4, orbit:0, autoOrbit:.03, target:[0,.6,0], groundY:-1.3, bgTop:'#03060a', bgBottom:'#0a1410', ground:'#0a0e0c', post:{bloom:1,bloomThresh:.5} });
const NebPortal=nebulaFX({ id:'neb_portal', name:'Vortex Portal (flow map)', tag:'experiments/vortex-shader · flow-map portal + motes',
  blurb:'A ground portal shaded with a baked vortex flow map (two phase-shifted fbm samples advected along the flow, cross-faded) inside a burning ring, with green motes and orange embers rising out of it on a shared vortex field.',
  build:()=>{ const s=new NEB.System(); [['#c8ffd6','#18ff5a',16],['#ffcc6a','#ff5a1a',4]].forEach(([a,b,r])=>s.add(nE([[r,r+4],[.004,.008]],[NI.Mass(1),NI.Life(2,3.2),NI.Radius(3,7),NI.Position(NZ.Disc(0,0,0,105)),NI.Velocity(130,[0,1,0],10)],[NB.Vortex([0,0,0],[0,1,0],380,220),NB.Color(a,b),NB.Alpha(.9,0),NB.Scale(1,.35)],{body:nbody('dot')}).emit())); return s; },
  sceneGLSL:`#define QKGROUND
    float pH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float pN(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f); return mix(mix(pH(i),pH(i+vec2(1,0)),u.x),mix(pH(i+vec2(0,1)),pH(i+1.),u.x),u.y); }
    float pF(vec2 p){ float v=0.,a=.5; for(int k=0;k<4;k++){ v+=a*pN(p); p*=2.; a*=.5; } return v; }
    vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ vec2 uv=p.xz/3.5+.5; float r=length(uv-.5)*2.; if(r>1.) return lit; vec2 d=uv-.5; float dist=max(length(d),1e-4);
      vec2 fl=normalize(vec2(d.y-.35*d.x,-d.x-.35*d.y)/dist); float ph0=fract(uT*.35), ph1=fract(uT*.35+.5); vec2 b=uv*5.; float n=mix(pF(b-fl*ph0*1.4),pF(b-fl*ph1*1.4),abs(ph0-.5)*2.);
      float ring=smoothstep(.3,.46,r)*(1.-smoothstep(.82,.98,r)); vec3 ci=vec3(.58,1.,.67), co=vec3(.01,1.,.1); return lit+(mix(co,ci,n)*ring*pow(n,1.6)*2.4+ci*ring*smoothstep(.55,.85,n))*1.4; }`,
  camDist:4.2, camHeight:1.75, orbit:0, autoOrbit:.03, target:[0,.1,0], groundY:0, bgTop:'#020604', bgBottom:'#06100a', ground:'#0a120c', post:{bloom:1.1,bloomThresh:.6} });
const NebAdditive=nebulaFX({ id:'neb_additive', name:'Additive Rings', tag:'experiments/additive-blending-scene-background · circle_01',
  blurb:'The additive-blending experiment: circle_01 sprites (the Kenney ring the sandbox ships) spray from a point over a gradient backdrop, so overlapping rings brighten into each other instead of occluding.',
  build:()=>new NEB.System().add(nE([[4,8],[.02,.04]],[NI.Mass(1),NI.Life(2,3),NI.Radius(20,40),NI.Position(NZ.Point(0,0,0)),NI.Velocity(NS(80,160),[0,1,0],60)],[NB.Alpha(1,0),NB.Color('#ffd27a','#ff5ad0'),NB.Scale(.6,1.6),NB.Force(0,-.4,0)],{body:nbody('k:circle_01')}).emit()),
  camDist:4.6, camHeight:0, orbit:0, autoOrbit:0, target:[0,.2,0], groundY:-30, bgTop:'#1a2a5a', bgBottom:'#5a2a5a', post:{bloom:.6,bloomThresh:.8} });

/* ===== examples ===== */
const NebColumn=nebulaFX({ id:'neb_column', name:'Curl Noise Column', tag:'examples/CurlNoise',
  blurb:'The CurlNoise example: a column of puffs rises from a sphere zone and is twisted by a strong divergence-free curl field, orange fading to violet.',
  build:()=>new NEB.System().add(nE([[14,20],[.006,.012]],[NI.Mass(1),NI.Life(3.2,4.4),NI.Radius(7,15),NI.Position(NZ.Sphere(0,-200,0,55)),NI.Velocity(NS(110),[0,110,0],24)],[NB.CurlNoise(.008,420,1337),NB.Force(0,10,0),NB.Color('#ff9d2f','#8a1bff'),NB.Alpha(.9,0),NB.Scale(1,.35)],{body:nbody('dot')}).emit()),
  camDist:6.2, camHeight:0, orbit:0, autoOrbit:.02, target:[0,0,0], groundY:-2.6, bgTop:'#04040a', bgBottom:'#100a18', ground:'#0c0a10', post:{bloom:1,bloomThresh:.55} });
const NebTwin=nebulaFX({ id:'neb_twin', name:'Eight Diagrams', tag:'examples/EightDiagrams + experiments/multiple-emitters',
  blurb:'Two emitters chase each other round a circle firing big soft sprites away from the camera under a backward force; particles die when they cross the screen zone, and the two colour trails weave into a yin-yang pattern.',
  build:()=>{ const s=new NEB.System(); [['#4F1500','#0029FF',0],['#004CFE','#6600FF',Math.PI/2]].forEach(([a,b,off])=>{ const e=nE([[5,7],[.01,.02]],[NI.Mass(1),NI.Life(2),NI.Radius(80),NI.Velocity(200,[0,0,-1],0)],
      [NB.Alpha(1,0),NB.Color(a,b),NB.Scale(1,.5),NB.CrossZone(NZ.Screen(),'dead'),NB.Force(0,0,-20)],{body:nbody('dot')}); let th=0; e.ebehs.push((em,dt)=>{ th+=.13*dt*60; em.pos=[70*Math.cos(th+off),70*Math.sin(th+off),0]; }); s.add(e.emit()); }); return s; },
  camDist:5, camHeight:0, orbit:0, autoOrbit:.03, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#050510', post:{bloom:.8,bloomThresh:.6} });
const NebGravity=nebulaFX({ id:'neb_gravity', name:'Gravity Fountain', tag:'examples/SpriteRendererGravity',
  blurb:'The SpriteRenderer gravity example: a fast fountain from a small sphere zone under gravity with random drift; sprites shrink to nothing while the colour eases from red to yellow (easeOutSine).',
  build:()=>new NEB.System().add(nE([[10,15],[.05,.1]],[NI.Mass(1),NI.Life(1,3),NI.Position(NZ.Sphere(20)),NI.Velocity(NS(500,800),[0,1,0],30)],[NB.RandomDrift(10,10,10,.05),NB.Scale(NS(2,3.5),0),NB.Gravity(6),NB.Color('#FF0026',['#ffff00','#ffff11'],Infinity,'easeOutSine')],{pos:[0,-150,0],body:nbody('dot',{tint:[1,0,0]})}).emit()),
  bright:1.2, camDist:5, camHeight:.5, orbit:0, autoOrbit:.03, target:[0,.6,0], groundY:-1.6, bgTop:'#05050a', bgBottom:'#120a10', ground:'#0e0a0c', post:{bloom:.9,bloomThresh:.6} });
const NebPointZone=nebulaFX({ id:'neb_pointzone', name:'Point Zone Flower', tag:'examples/SpriteRendererPointZone',
  blurb:'An emitter traces a rose curve (r = 300·sin 2θ, with a tan-driven depth) while its two colours cycle through the hue wheel, leaving a slowly fading 3D flower of sprites; the camera circles it.',
  build:(P,self)=>{ const c1={r:1,g:0,b:0}, c2={r:0,g:1,b:0}; self.cols=[c1,c2]; const e=nE([[4,16],[.01,.01]],[NI.Position(NZ.Point(0,0)),NI.Mass(1),NI.Radius(6,12),NI.Life(3),NI.Velocity(45,[0,1,0],180)],[NB.Alpha(1,0),NB.Scale(.3,.6),NB.Color(c1,c2)],{body:nbody('dot')});
    let th=0, h=0; e.ebehs.push((em,dt)=>{ th+=Math.PI/150*dt*60; h+=.01*dt*60; const p=300*Math.sin(2*th); em.pos=[p*Math.cos(th),p*Math.sin(th),Math.max(-400,Math.min(400,p*Math.tan(th)/2))];
      const hsl=(x)=>{ const f=n=>{ const k=(n+x*12)%12; return .5-.5*Math.max(-1,Math.min(k-3,9-k,1)); }; return {r:f(0),g:f(8),b:f(4)}; }; Object.assign(c1,hsl(h%1)); Object.assign(c2,hsl((h+.3)%1)); }); return new NEB.System().add(e.emit()); },
  camDist:5.2, camHeight:2, orbit:0, autoOrbit:.16, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#040408', post:{bloom:.8,bloomThresh:.55} });
const NebSnow=nebulaFX({ id:'neb_snow', name:'Nebula Snow', tag:'examples/SpriteRendererSnow · snow.png',
  blurb:'The snow example with its snow.png flake: flakes spawn across a wide box high above, drift and tumble (RandomDrift, random rotation), fall under light gravity and die when they leave the screen zone, over a cold landscape.',
  build:()=>new NEB.System().add(nE([[34,48],[.2,.5]],[NI.Mass(1),NI.Radius(28,48),NI.Position(NZ.Box(2000,10,2000)),NI.Life(5,10),NI.Velocity(0,[0,-1,0],90)],[NB.RandomDrift(10,1,10,.05),NB.Rotate('random','random'),NB.Gravity(2),NB.CrossZone(NZ.Box(0,-300,0,2600,2400,2600),'dead')],{pos:[0,450,0],body:nbody('snow',{tint:[1,1,1]})}).emit()),
  blendMode:'Normal', camDist:10, camHeight:1, orbit:0, autoOrbit:.01, target:[0,1,0], groundY:-2, bgTop:'#7a8aa8', bgBottom:'#c8d0dc', ground:'#3c5887', post:{bloom:.2,bloomThresh:1.2} });
const NebMeshes=nebulaFX({ id:'neb_meshes', name:'Mesh Particles (Suzanne)', tag:'examples/MeshRenderer · Suzanne asset',
  blurb:'The MeshRenderer example: two emitters spray tumbling mesh particles out of box zones under gravity — red spheres and teal cubes as in the original, plus the sandbox\'s Suzanne model as a third emitter. Choose the mesh per emitter below.',
  noBlend:true, field:{ meshA:{v:'Sphere',options:['Sphere','Cube','Suzanne'],label:'Left mesh',rebuild:1}, meshB:{v:'Cube',options:['Sphere','Cube','Suzanne'],label:'Right mesh',rebuild:1}, meshC:{v:'Suzanne',options:['Sphere','Cube','Suzanne','Off'],label:'Centre mesh',rebuild:1} },
  build:P=>{ const M=n=>n==='Sphere'?{type:'sphere',k:1.6}:n==='Cube'?{type:'box',k:2}:{type:'suzanne',k:4,tex:'suzanne'}; const s=new NEB.System();
    [[P.meshA,-100,'#ff0000'],[P.meshB,100,'#00ffcc'],[P.meshC,0,'#ffffff']].forEach(([m,x,col])=>{ if(m==='Off') return; const c=NEB.rgb(col); s.add(nE([[5,10],[.1,.25]],[NI.Mass(1),NI.Radius(10),NI.Life(2,4),NI.Position(NZ.Box(100)),NI.Velocity(200,[0,1,1],30)],[NB.Rotate('random','random'),NB.Scale(1,.1),NB.Gravity(3)],{pos:[x,0,0],body:{mesh:M(m),tint:m==='Suzanne'?[1,1,1]:[c.r,c.g,c.b]}}).emit()); }); return s; },
  camDist:4.1, camHeight:-1, orbit:0, autoOrbit:.03, target:[0,0,0], groundY:-3, bgTop:'#1a2030', bgBottom:'#4a5262', ground:'#2c3038', post:{bloom:.2,bloomThresh:1.3} });
const NebCollide=nebulaFX({ id:'neb_collide', name:'Colliding Spheres', tag:'examples/MeshRendererCollision · Collision behaviour',
  blurb:'Big spheres are launched upward under gravity and the Collision behaviour pushes overlapping ones apart, mass-weighted, so they shoulder past each other as they rise and fall.',
  noBlend:true, build:()=>new NEB.System().add(nE([[2,5],[.5,1]],[NI.Mass(1),NI.Radius(100),NI.Life(10,20),NI.Velocity(NS(300,500),[0,1,0],30)],[NB.Scale(1),NB.Gravity(3),NB.Collision()],{body:{mesh:{type:'sphere',k:1},tint:[.13,.44,.81]}}).emit()),
  camDist:13, camHeight:0, orbit:0, autoOrbit:.03, target:[0,0,0], groundY:-30, bgTop:'#0a1020', bgBottom:'#203048', post:{bloom:.2,bloomThresh:1.3} });
const NebCustom=nebulaFX({ id:'neb_custom', name:'Bounded Cubes', tag:'examples/CustomRenderer · CrossZone bound',
  blurb:'The CustomRenderer example: cubes fired upward tumble under gravity inside a box zone that bounces them back (CrossZone "bound" with friction), each easing from red to a random colour (easeOutQuart).',
  noBlend:true, build:()=>new NEB.System().add(nE([[4,8],[.2,.5]],[NI.Mass(1),NI.Radius(100),NI.Life(2,4),NI.Velocity(400,[0,1,0],60)],[NB.Rotate('random','random'),NB.Scale(1,.1),NB.Gravity(6),NB.CrossZone(Object.assign(NZ.Box(600),{friction:.95}),'bound'),NB.Color(0xff0000,'random',Infinity,'easeOutQuart')],{body:{mesh:{type:'box',k:.3},tint:[1,1,1]}}).emit()),
  draw2:(self,ctx)=>{ const v=[], c=[.6,.8,1,.35], h=3, L=[[-h,-h,-h],[h,-h,-h],[h,-h,h],[-h,-h,h],[-h,h,-h],[h,h,-h],[h,h,h],[-h,h,h]]; for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]) QKR.seg(v,L[a],L[b],.01,.01,c,c,ctx); QKR.tris(v,ctx,{tex:'line',blend:2}); },
  camDist:9, camHeight:1.5, orbit:.4, autoOrbit:.03, target:[0,0,0], groundY:-3.05, bgTop:'#101420', bgBottom:'#283040', ground:'#20242c', post:{bloom:.2,bloomThresh:1.3} });
/* JSON presets (the designer's export format), loaded with NEB.fromJSON */
const NEB_JSON_FLOWER={preParticles:500,integrationType:'euler',emitters:[{rate:{particlesMin:1,particlesMax:5,perSecondMin:.01,perSecondMax:.02},position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},
  initializers:[{type:'Mass',properties:{min:100,max:1,isEnabled:true,center:true}},{type:'Life',properties:{min:2,max:4,isEnabled:true}},{type:'BodySprite',properties:{texture:'dot',isEnabled:true}},{type:'Radius',properties:{width:20,height:4,isEnabled:true}},{type:'RadialVelocity',properties:{radius:40,x:0,y:1,z:0,theta:30,isEnabled:true}}],
  behaviours:[{type:'Alpha',properties:{alphaA:1,alphaB:.5,life:null,easing:'easeLinear'}},{type:'Color',properties:{colorA:'#092fbb',colorB:'#140a9a',life:null,easing:'easeInQuad'}},{type:'Scale',properties:{scaleA:1,scaleB:.5,life:null,easing:'easeLinear'}},{type:'Force',properties:{fx:0,fy:1,fz:0,life:null,easing:'easeLinear'}},
    {type:'Rotate',properties:{x:1,y:0,z:0,life:null,easing:'easeLinear'}},{type:'RandomDrift',properties:{driftX:1,driftY:0,driftZ:0,delay:84,life:null,easing:'easeLinear'}},{type:'Spring',properties:{x:1,y:10,z:0,spring:.01,friction:1,life:null,easing:'easeInOutQuad'}}],
  emitterBehaviours:[{type:'Rotate',properties:{x:0,y:0,z:10,life:null,easing:'easeLinear'}}]}]};
const NEB_JSON_GPU={preParticles:500,integrationType:'euler',emitters:[[0,0,0,'#4F1500','#0029FF'],[30,0,0,'#004f32','#0029FF'],[-30,0,0,'#4f4800','#ff0004'],[0,30,0,'#004f48','#0029FF'],[0,-30,0,'#32004f','#0029FF']].map(([x,y,z,a,b])=>({
  rate:{particlesMin:1,particlesMax:5,perSecondMin:.01,perSecondMax:.02},position:{x,y,z},rotation:{x:0,y:0,z:0},
  initializers:[{type:'Mass',properties:{min:30,max:10,isEnabled:true}},{type:'Life',properties:{min:2,max:4,isEnabled:true}},{type:'BodySprite',properties:{texture:'glow',isEnabled:true}},{type:'Radius',properties:{width:12,height:4,isEnabled:true}},{type:'RadialVelocity',properties:{radius:40,x:0,y:0,z:1,theta:30,isEnabled:true}}],
  behaviours:[{type:'Alpha',properties:{alphaA:1,alphaB:0,life:null,easing:'easeLinear'}},{type:'Color',properties:{colorA:a,colorB:b,life:null,easing:'easeLinear'}},{type:'Scale',properties:{scaleA:1,scaleB:.5,life:null,easing:'easeLinear'}},{type:'Force',properties:{fx:0,fy:0,fz:-20,life:null,easing:'easeLinear'}},
    {type:'Rotate',properties:{x:1,y:0,z:0,life:null,easing:'easeLinear'}},{type:'RandomDrift',properties:{driftX:1,driftY:23,driftZ:4,delay:1,life:null,easing:'easeLinear'}},{type:'Spring',properties:{x:1,y:5,z:0,spring:.01,friction:1,life:null,easing:'easeLinear'}}],
  emitterBehaviours:[{type:'Rotate',properties:{x:1,y:0,z:0,life:null,easing:'easeLinear'}}]}))};
const nebTex=t=>({sprite:t==='glow'||String(t).length>200?'glow':'dot'});
const NebJsonFlower=nebulaFX({ id:'neb_json_flower', name:'JSON: Emitter Behaviours', tag:'examples/EmitterBehaviors · System.fromJSON preset',
  blurb:'Loaded from the designer\'s JSON format with NEB.fromJSON: a blue spring-bound plume whose emitter itself spins (an emitter Rotate behaviour), so the radial velocity sweeps round and the springs pull it into a twisting bloom.',
  build:()=>NEB.fromJSON(NEB_JSON_FLOWER,nebTex), camDist:2.2, camHeight:.3, orbit:0, autoOrbit:.04, target:[0,.1,0], groundY:-30, bgTop:'#000000', bgBottom:'#04040c', post:{bloom:1,bloomThresh:.5} });
const NebJsonGpu=nebulaFX({ id:'neb_json_gpu', name:'JSON: Five Emitters', tag:'examples/GpuRenderer · System.fromJSON preset',
  blurb:'The GpuRenderer example\'s JSON preset (five emitters, the 32×32 glow embedded in the JSON) loaded with NEB.fromJSON: each emitter tumbles on its x axis while springs, drift and a backward force braid five coloured plumes.',
  build:()=>NEB.fromJSON(NEB_JSON_GPU,nebTex), camDist:3, camHeight:.3, orbit:0, autoOrbit:.04, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#04040c', post:{bloom:1,bloomThresh:.5} });
const NebZones=nebulaFX({ id:'neb_zones', name:'Emitter Zones', tag:'examples Cone/Cylinder/Disc/RingZone + experiments/zone-*',
  blurb:'The zone examples side by side: particles spawned uniformly inside a cone, a cylinder, a disc and a ring (each zone\'s own getPosition), with the zone outlined. Switch the motion between static (reveals the volume), rising (VectorVelocity) and spraying (RadialVelocity), as in the experiments\' URL flags.',
  field:{ motion:{v:'Static',options:['Static','Rise','Spray'],label:'Motion',rebuild:1} },
  build:P=>{ const s=new NEB.System(), Z=[[NZ.Cone(-330,-60,0,60,140),'#ffb04a'],[NZ.Cylinder(-110,10,0,55,140),'#5ad0ff'],[NZ.Disc(110,0,0,70),'#9aff6a'],[NZ.Ring(330,0,0,40,75),'#ff6ad0']];
    Z.forEach(([z,c])=>{ const v=P.motion==='Rise'?[NI.Velocity(NS(60),[0,1,0],8)]:P.motion==='Spray'?[NI.Velocity(NS(40,90),[0,1,0],60)]:[]; s.add(nE([[26,36],[.02,.03]],[NI.Mass(1),NI.Life(1.6,2.2),NI.Radius(5,9),NI.Position(z),...v],[NB.Alpha(1,0),NB.Color(c,'#ffffff'),NB.Scale(1,.5)],{body:nbody('dot')}).emit()); }); return s; },
  draw2:(self,ctx)=>{ const v=[], c=[.7,.8,1,.25], ring=(cx,cy,r)=>{ for(let i=0;i<48;i++){ const a=i/48*6.283,b=(i+1)/48*6.283; QKR.seg(v,[cx+Math.cos(a)*r,cy,Math.sin(a)*r],[cx+Math.cos(b)*r,cy,Math.sin(b)*r],.006,.006,c,c,ctx); } };
    ring(-3.3,.8,.6); ring(-1.1,-.6,.55); ring(-1.1,.8,.55); ring(1.1,0,.7); ring(3.3,0,.4); ring(3.3,0,.75); QKR.tris(v,ctx,{tex:'line',blend:2}); },
  camDist:8, camHeight:2.5, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-1.4, bgTop:'#04060c', bgBottom:'#0c1020', ground:'#0c0e14', post:{bloom:.8,bloomThresh:.55} });

/* ===== Sprite Library: browse every sprite, tap one to fire it ===== */
const SpriteLib=nebulaFX({ id:'sprite_library', name:'Sprite Library', tag:'asset browser · 83 sprites',
  blurb:'Every particle sprite in the lab\'s shared library on one wall: three-nebula\'s dot / glow / snow and all 80 Kenney particle sprites (CC0). Tap a tile (or pick from the Sprite list) to load it into the fountain in front; the HUD shows its name — the same name works in any effect\'s Sprite list and in code (SPRITES.get).',
  bright:1, build:(P,self)=>{ self.pick=self.pick||'k:smoke_01'; return new NEB.System().add(nE([[3,5],[.02,.03]],[NI.Mass(1),NI.Life(1.8,2.6),NI.Radius(25,45),NI.Position(NZ.Sphere(0,-180,120,10)),NI.Velocity(NS(120,200),[0,1,0],25)],[NB.Alpha(1,0),NB.Scale(.5,1.4),NB.Rotate(0,0,NS(-1,1)),NB.Color('#ffffff','#ffb060'),NB.Gravity(.6)],{body:{sprite:self.pick}}).emit()); },
  anim:(self,P)=>{ const e=self.neb.emitters[0]; const want=P.sprite!=='Original'?P.sprite:self.pick; if(e.body.sprite!==want){ e.body={sprite:want}; } },
  draw2:(self,ctx,P)=>{ const list=SPRITES.list(), cols=12, v={}, sz=.36; self.tiles=[];
    list.forEach((n,i)=>{ const sp=SPRITES.get(n), x=(i%cols-(cols-1)/2)*.42, y=2.9-Math.floor(i/cols)*.42, k=sp.tex+(sp.ca?'#ca':''); (v[k]=v[k]||{sp,a:[]});
      const u0=(sp.tile%sp.uT)/sp.uT, v0=Math.floor(sp.tile/sp.uT)/sp.vT, sel=n===(P.sprite!=='Original'?P.sprite:self.pick), c=sel?[1,.75,.3,1]:[.85,.9,1,1];
      QKR.quad(v[k].a,[x,y,-1.5],sz,c,ctx,0,[u0,v0,u0+1/sp.uT,v0+1/sp.vT]); self.tiles.push({n,p:[x,y,-1.5]}); });
    for(const k in v){ const {sp,a}=v[k]; if(sp.ca){ /* colour-as-alpha atlas: route through the sprite program's CA path by drawing additively */ }
      QKR.tris(a,ctx,{tex:sp.tex,blend:2}); } },
  pointer:(self,e,P)=>{ if(!e.first||!self.tiles) return; let best=null,bd=.05; for(const t of self.tiles){ const s=WEB.proj(self.VP,t.p); if(!s) continue; const d=Math.hypot(s[0]-e.x,s[1]-e.y); if(d<bd){ bd=d; best=t; } }
    if(best){ self.pick=best.n; P.sprite='Original'; return ['sprite']; } },
  camDist:6.2, camHeight:0, orbit:0, autoOrbit:0, target:[0,.8,0], groundY:-30, bgTop:'#0c0e14', bgBottom:'#1a1e28', post:{bloom:.3,bloomThresh:1} });
SpriteLib.hud=function(){ return 'sprite: '+(this.pick||'')+' · '+SPRITES.list().length+' in library'; };

/* ===== the remaining sandbox entries: API / rendering demos ===== */
const NebLifecycle=nebulaFX({ id:'neb_lifecycle', name:'Lifecycle API', tag:'examples/LifeCycleApi · emit / stop / burst / timed emit',
  blurb:'The emitter lifecycle API on a loop, with the active call shown in the HUD: emitter.emit() runs continuously, stopEmit() lets live particles finish, emit(1) fires one burst, and emit(Infinity, 2) emits for two seconds then shuts itself off. Tap to fire an extra emit(1) burst.',
  build:(P,self)=>{ self.phase=-1; const e=nE([[6,10],[.02,.03]],[NI.Mass(1),NI.Life(1.2,2),NI.Radius(6,12),NI.Velocity(NS(120,220),[0,1,0],35)],[NB.Alpha(1,0),NB.Color('#7cf7ff','#ff5ad0'),NB.Scale(1,.3),NB.Gravity(1.5)],{pos:[0,-100,0],body:nbody('dot')});
    const b=nE([[80,110],[.01,.01]],[NI.Mass(1),NI.Life(.8,1.4),NI.Radius(6,12),NI.Velocity(NS(150,300),[0,1,0],180)],[NB.Alpha(1,0),NB.Color('#fff2a0','#ff5a1a'),NB.Scale(1,.2),NB.Gravity(1)],{pos:[0,40,0],body:nbody('dot')}); self.burst=b; return new NEB.System().add(e).add(b); },
  anim:(self,P,h,T)=>{ const e=self.neb.emitters[0], b=self.burst, t=T%10, ph=t<3?0:t<5?1:t<7?2:3; if(ph!==self.phase){ self.phase=ph;
      if(ph===0){ e.emit(); self.call='emitter.emit()  — continuous'; } else if(ph===1){ e.stop(); self.call='emitter.stopEmit()  — live particles finish'; } else if(ph===2){ b.emit(1); self.call='burst.emit(1)  — one-shot burst'; } else { e.emit(Infinity,2); self.call='emitter.emit(Infinity, 2)  — emits for 2 s'; } } },
  pointer:(self,e)=>{ if(e.first){ self.burst.emit(1); } },
  camDist:5.4, camHeight:.3, orbit:0, autoOrbit:0, target:[0,.4,0], groundY:-1.6, bgTop:'#04050c', bgBottom:'#10142a', ground:'#0c0e16', post:{bloom:.9,bloomThresh:.6} });
NebLifecycle.hud=function(){ return (this.call||'')+' · tap = emit(1)'; };
const NebBlend=nebulaFX({ id:'neb_blendmodes', name:'Blending Modes', tag:'experiments/additive-blending-* · additive vs normal',
  blurb:'The additive-blending experiments as a side-by-side: the same smoke-puff emitter twice, additive on the left (overlaps add light and burn to white) and normal alpha blending on the right (overlaps occlude, keeping the colour), over a bright gradient backdrop.',
  noBlend:true, build:()=>{ const s=new NEB.System(); [[-160,2],[160,1]].forEach(([x,bl])=>s.add(nE([[3,5],[.03,.05]],[NI.Mass(1),NI.Life(2,3),NI.Radius(30,55),NI.Position(NZ.Sphere(25)),NI.Velocity(NS(60,110),[0,1,0],30)],[NB.Alpha(.8,0),NB.Color('#ff8a3c','#5a6cff'),NB.Scale(.6,1.4),NB.Rotate(0,0,NS(-1,1))],{pos:[x,-110,0],body:nbody('k:smoke_04',{blend:bl})}).emit())); return s; },
  camDist:5, camHeight:0, orbit:0, autoOrbit:0, target:[0,.2,0], groundY:-30, bgTop:'#2a4a7a', bgBottom:'#7a4a6a', post:{bloom:.3,bloomThresh:1} });
const NebRotation=nebulaFX({ id:'neb_rotation', name:'Particle Rotation', tag:'experiments/particle-rotation · Rotate behaviour on sprites',
  blurb:'Sprite rotation from the Rotate behaviour: asymmetric Kenney star and flare sprites spin at random signed rates (Rotate "add") while drifting outward, so the spin reads clearly — pick any other sprite to see it turn.',
  build:()=>{ const s=new NEB.System(); ['k:star_06','k:flare_01','k:spark_05'].forEach((sp,i)=>s.add(nE([[1,2],[.05,.08]],[NI.Mass(1),NI.Life(3,4),NI.Radius(30,50),NI.Position(NZ.Sphere(30)),NI.Velocity(NS(40,80),[0,1,0],180)],[NB.Alpha(1,0),NB.Scale(.5,1.3),NB.Rotate(0,0,NS(-5,5)),NB.Color(['#ffd27a','#7cf7ff','#ff7ad0'][i],'#ffffff')],{pos:[(i-1)*170,0,0],body:nbody(sp)}).emit())); return s; },
  camDist:5, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-30, bgTop:'#04040a', bgBottom:'#0e0c18', post:{bloom:.7,bloomThresh:.6} });
const NebAtlas=nebulaFX({ id:'neb_atlas', name:'Texture Atlas Swap', tag:'experiments/texture-atlas-disposal · many textures, one atlas',
  blurb:'Five emitters drawn from one sprite atlas, each with a different texture, and every two seconds one emitter swaps to a new random sprite (the experiment\'s texture add / dispose cycle). Live particles keep their texture batch until they finish.',
  build:(P,self)=>{ const s=new NEB.System(), pool=SPRITES.list().filter(n=>n.startsWith('k:')); self.pool=pool; for(let i=0;i<5;i++){ const a=i/5*6.283; s.add(nE([[2,3],[.04,.06]],[NI.Mass(1),NI.Life(1.6,2.4),NI.Radius(22,36),NI.Velocity(NS(50,90),[Math.cos(a),Math.sin(a),0],25)],[NB.Alpha(1,0),NB.Scale(.6,1.2),NB.Rotate(0,0,NS(-1,1)),NB.Color(['#ffd27a','#7cf7ff','#ff7ad0','#9aff6a','#c08aff'][i],'#ffffff')],{pos:[Math.cos(a)*90,Math.sin(a)*90,0],body:nbody(pool[i*13])}).emit()); } self.next=2; self.k=0; return s; },
  anim:(self,P,h,T)=>{ if(T>=self.next){ self.next+=2; const e=self.neb.emitters[self.k++%5], n=self.pool[Math.floor(Math.random()*self.pool.length)]; e.body={sprite:n}; e.uid=0; self.last=n; } },
  camDist:4.6, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-30, bgTop:'#05060c', bgBottom:'#10121e', post:{bloom:.7,bloomThresh:.6} });
NebAtlas.hud=function(){ return 'last swap: '+(this.last||'—'); };
const NebDense=nebulaFX({ id:'neb_pointzone_dense', name:'Point Zone (GPU density)', tag:'experiments/gpu-rendered-point-zone · high particle count',
  blurb:'The point-zone flower pushed to GPU-renderer density: the emitter flies a 3D Lissajous knot at a high emission rate with hue-cycling colours, so tens of thousands of short-lived points draw a solid glowing ribbon of dust.',
  build:(P,self)=>{ const c1={r:1,g:0,b:0}, c2={r:0,g:0,b:1}; const e=nE([[40,60],[.005,.005]],[NI.Position(NZ.Point(0,0,0)),NI.Mass(1),NI.Radius(3,5),NI.Life(1.5,2.5),NI.Velocity(12,[0,1,0],180)],[NB.Alpha(1,0),NB.Scale(1,.2),NB.Color(c1,c2)],{body:nbody('dot')});
    let t=0; e.ebehs.push((em,dt)=>{ t+=dt; em.pos=[220*Math.sin(t*1.3),160*Math.sin(t*2.1+.5),160*Math.cos(t*1.7)]; const hsl=x=>{ const f=n=>{ const k=(n+x*12)%12; return .5-.5*Math.max(-1,Math.min(k-3,9-k,1)); }; return {r:f(0),g:f(8),b:f(4)}; }; Object.assign(c1,hsl((t*.1)%1)); Object.assign(c2,hsl((t*.1+.4)%1)); }); return new NEB.System().add(e.emit()); },
  camDist:6, camHeight:1, orbit:0, autoOrbit:.08, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#04040a', post:{bloom:.9,bloomThresh:.5} });
