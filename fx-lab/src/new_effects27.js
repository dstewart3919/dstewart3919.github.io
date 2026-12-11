/* =====================================================================
   Photons 2 port (MIT © 2023 Mark Kellogg — github.com/mkkellogg/Photons2)
   PH: native re-implementation of the Photons 2 runtime with its semantics —
   ConstantParticleEmitter (rate·timeActive − emitted) / InstantaneousParticleEmitter (bursts),
   initializers (Lifetime, Size, BoxPosition, RandomVelocity, Rotation, RotationalSpeed, Sequence) built on
   RandomGenerator (uniformRange + rand·range + offset + uniformOffset per element) and SphereRandomGenerator,
   operators run in Photons order — the base operator first (v += a·dt, p += v·dt, age, rotation), then the
   user operators, with the death test after each (sequence end when not looping, or age ≥ lifetime ≠ 0):
   SequenceOperator (atlas frames at 1/speed fps), Opacity / Size / Color interpolators (relative to initial;
   t = age/lifetime, or frame/length for atlas-sequence particles), AccelerationOperator (generator re-sampled
   every frame — the ember jitter). World-space or local-space simulation, initial direction transformed by the
   emitter matrix. FlickerLight: 8 Hz random intensity targets with linear blending, clamped to 0.25–1.5.
   Rendered through the lab's batched particle renderer (QKR) with the original flame atlases.
   The repo's models (pumpkin graveyard, cartoon torch, knight FBX) and stone-floor textures carry no licence
   or attribution, so the scenes are rebuilt procedurally. Photons v1 (github.com/mkkellogg/Photons) has no
   licence at all and was not used.
   ===================================================================== */
const PH=(()=>{
  const R=Math.random;
  /* RandomGenerator: number or vector */
  const RG=(range,offset,uR=0,uO=0,norm=false)=>({gen(){ const u=R()*uR; if(typeof range==='number') return R()*range+offset;
    let v=range.map((r,i)=>u+R()*r+offset[i]+uO); if(norm){ const l=Math.hypot(...v)||1; v=v.map(x=>x/l); } return v; }});
  /* SphereRandomGenerator */
  const SG=(rT,oT,rP,oP,rR,oR,sx,sy,sz,ox=0,oy=0,oz=0)=>({gen(){ const th=R()*rT+oT, ph=R()*rP+oP; let v=[Math.cos(th)*Math.cos(ph),Math.sin(ph),-Math.sin(th)*Math.cos(ph)];
    const l=Math.hypot(...v)||1, rad=R()*rR+oR; return [v[0]/l*rad*sx+ox,v[1]/l*rad*sy+oy,v[2]/l*rad*sz+oz]; }});
  /* ContinuousArray interpolation: keys [[value, t], …] (value number or array) */
  const interp=(K,t)=>{ if(t<=K[0][1]) return K[0][0]; for(let i=1;i<K.length;i++) if(t<=K[i][1]){ const [a,ta]=K[i-1], [b,tb]=K[i], f=(t-ta)/Math.max(tb-ta,1e-9);
      return typeof a==='number'?a+(b-a)*f:a.map((x,j)=>x+(b[j]-x)*f); } return K[K.length-1][0]; };
  const mulM=(M,p)=>[M[0]*p[0]+M[3]*p[1]+M[6]*p[2]+M[9],M[1]*p[0]+M[4]*p[1]+M[7]*p[2]+M[10],M[2]*p[0]+M[5]*p[1]+M[8]*p[2]+M[11]];
  const mulD=(M,v)=>[M[0]*v[0]+M[3]*v[1]+M[6]*v[2],M[1]*v[0]+M[4]*v[1]+M[7]*v[2],M[2]*v[0]+M[5]*v[1]+M[8]*v[2]];
  const ID=[1,0,0,0,1,0,0,0,1,0,0,0];
  class Sys{
    /* o: {max, rate | burst:{size,max,wait}, life:[range,offset], size:RG, box:[range,offset], vel:{dir:[range,offset], speed:[range,offset], norm},
          rot:RG, rotSpeed:[range,offset], seq:{n, speed, loop}, opacity, sizeK, color (keys), accel:generator, tex, uT, vT, blend, world, transformDir} */
    constructor(o){ Object.assign(this,{max:100,world:true,transformDir:true,blend:1,uT:1,vT:1},o); this.st=[]; this.parts=[]; this.tA=0; this.emitted=0; this.sinceBurst=0; this.bursts=0;
      this.renderMode=0; this.speedFactor=0; this.lengthFactor=0; this.geo=null; this.renderOrder=o.order||0; this.worldSpace=true; this.M=QK.m4(); this.mat={tex:o.tex,blend:this.blend,colorAlpha:false}; this.EM=ID; this.mul=1; }
    emitCount(dt){ if(this.burst){ const b=this.burst; this.sinceBurst+=dt; if((this.bursts<b.max||b.max===0)&&this.sinceBurst>=b.wait){ this.sinceBurst-=b.wait; this.bursts++; return Math.floor(b.size); } return 0; }
      this.tA+=dt; const n=this.rate*this.mul*this.tA-this.emitted; if(n>=1){ const k=Math.floor(n); this.emitted+=k; return k; } return 0; }
    spawn(){ const s={age:0,life:0,seq:-1,pos:[0,0,0],vel:[0,0,0],acc:[0,0,0],rot:0,rs:0,size:[1,1],size0:[1,1],col:[1,1,1],a:1};
      if(this.life) s.life=R()*this.life[0]+this.life[1];
      if(this.rot) s.rot=this.rot.gen(); if(this.rotSpeed) s.rs=R()*this.rotSpeed[0]+this.rotSpeed[1];
      if(this.size){ s.size=this.size.gen(); s.size0=s.size.slice(); }
      if(this.box) s.pos=this.box[0].map((r,i)=>R()*r+this.box[1][i]);
      if(this.vel){ const d=this.vel.dir, v=d[0].map((r,i)=>R()*r+d[1][i]), l=Math.hypot(...v)||1, sp=R()*this.vel.speed[0]+this.vel.speed[1]; s.vel=this.vel.norm===false?v.map(x=>x*sp):v.map(x=>x/l*sp); }
      if(this.seq) s.seq=0;
      if(this.world){ s.pos=mulM(this.EM,s.pos); if(this.transformDir){ const l=Math.hypot(...s.vel); const w=mulD(this.EM,s.vel), lw=Math.hypot(...w)||1; s.vel=w.map(x=>x/lw*l); } }
      this.st.push(s); }
    prog(s){ return s.seq>=0?s.seq/this.seq.n:(s.life!==0?s.age/s.life:s.age); }
    step(dt){ let n=this.emitCount(dt); n=Math.min(n,this.max-this.st.length); while(n-->0) this.spawn();
      const L=this.st; for(let i=0;i<L.length;i++){ const s=L[i]; let alive=true;
        /* base operator */ for(let k=0;k<3;k++){ s.vel[k]+=s.acc[k]*dt; s.pos[k]+=s.vel[k]*dt; } s.age+=dt; s.rot+=dt*s.rs; if(s.life!==0&&s.age>=s.life) alive=false;
        if(alive&&this.seq){ s.seq+=dt/this.seq.speed; if(s.seq>=this.seq.n){ s.seq=0; if(!this.seq.loop) alive=false; } }
        if(alive){ const t=this.prog(s); if(this.opacity) s.a=interp(this.opacity,t); if(this.sizeK){ const k=interp(this.sizeK,t); s.size=[s.size0[0]*k[0],s.size0[1]*k[1]]; } if(this.color) s.col=interp(this.color,t); if(this.accel) s.acc=this.accel.gen(); }
        if(!alive){ L[i]=L[L.length-1]; L.pop(); i--; } }
      /* render list for QKR (positions to world for local-space systems) */
      const out=this.parts; out.length=L.length; const B=this.bright||1;
      for(let i=0;i<L.length;i++){ const s=L[i], p=this.world?s.pos:mulM(this.EM,s.pos), o=out[i]||(out[i]={size:[0,0,0],col:[0,0,0,0],age:0,life:1});
        o.pos=p; o.vel=[0,0,0]; o.size[0]=s.size[0]*2; o.size[1]=s.size[1]*2; o.size[2]=o.size[0]; o.rot=s.rot; o.col[0]=s.col[0]*B; o.col[1]=s.col[1]*B; o.col[2]=s.col[2]*B; o.col[3]=s.a; o.tile=s.seq>=0?Math.min(Math.floor(s.seq),this.seq.n-1):0; } }
    update(){}
  }
  /* FlickerLight intensity (8 flicker intervals per second) */
  class Flicker{ constructor(I,flux){ this.I=I; this.flux=flux; this.t=0; this.last=0; this.la=1; this.na=1; this.v=1; }
    step(dt){ this.t+=dt; const iv=1/8, e=this.t-this.last; if(e>iv){ this.last=this.t; const ad=1+(R()-.5)*2*this.flux*iv; this.la=this.na; this.na=Math.min(1.5,Math.max(.25,this.la+(ad-this.la))); }
      else { const f=e/iv; this.v=(1-f)*this.la+f*this.na; } return this.v*this.I; } }
  /* the three systems every Photons demo builds: embers, base flame (18-frame atlas), bright flame (16-frame atlas) */
  const embers=(sc,o={})=>new Sys({max:150*(o.em||1),rate:6*(o.em||1),tex:'ph_ember',blend:2,order:2,life:o.life||[3,1],size:RG([0,0],[sc*.15,sc*.15]),box:o.box||[[.05*sc,0,.05*sc],[-.025*sc,0,-.025*sc]],
    vel:o.vel||{dir:[[.4*sc,.5*sc,.4*sc],[-.2*sc,.8*sc,-.2*sc]],speed:[.6*sc,.8*sc]},opacity:[[0,0],[.7*(o.op||1),.25],[.9*(o.op||1),.75],[0,1]],color:[[[1,.7,0],0],[[1,.6,0],.5],[[1,.4,0],1]],
    accel:SG(Math.PI*2,0,Math.PI,o.phi??-Math.PI/2,o.aR??20,o.aO??-8,sc,sc,sc),world:o.world!==false,transformDir:o.transformDir!==false});
  const baseFlame=(sc,o={})=>new Sys({max:50*(o.em||1),rate:10*(o.em||1),tex:'ph_base',uT:8,vT:4,blend:1,order:0,seq:{n:18,speed:o.speed||.07},rot:RG(Math.PI/2,-Math.PI/2),rotSpeed:[1,-1],
    size:RG([.25*sc,.25*sc],[.5*sc,.5*sc]),box:o.box||[[.05*sc,0,.05*sc],[-.025*sc,0,-.025*sc]],vel:o.vel||{dir:[[.05*sc,.4*sc,.05*sc],[-.025*sc,.8*sc,-.025*sc]],speed:[.35*sc,.5*sc]},
    opacity:o.opacity||[[0,0],[.3,.25],[.3,.5],[0,1]],sizeK:[[[.6,.6],0],[[1,1],.4],[[1,1],1]],color:[[[1,1,1],0],[[1.5,1.5,1.5],.5],[[1,1,1],1]],accel:o.accel||RG([0,0,0],[0,1.5*sc,0]),world:o.world!==false});
  const brightFlame=(sc,o={})=>new Sys({max:20*(o.em||1),rate:5*(o.em||1),tex:'ph_bright',uT:4,vT:4,blend:1,order:1,seq:{n:16,speed:o.speed||.1},rot:RG(Math.PI,-Math.PI/2),rotSpeed:[Math.PI/2,-Math.PI/4],
    size:o.size||RG([0,0],[0,0],.2*sc,.65*sc),box:o.box||[[.1*sc,0,.1*sc],[-.05*sc,0,-.05*sc]],vel:o.vel||{dir:[[.02*sc,.4*sc,.02*sc],[-.01*sc,.4*sc,-.01*sc]],speed:[.1*sc,.2*sc]},
    opacity:o.opacity||[[0,0],[.6,.2],[.5,.75],[0,1]],sizeK:[[[.3,.3],0],[[1,1],.4],[[1,1],.55],[[.65,.65],.75],[[.1,.1],1]],
    color:[[[1,1,1],0],[[2,2,2],.3],[[2,2,2],.4],[[.9,.6,.3],.65],[[.75,0,0],1]],accel:o.accel||RG([0,0,0],[0,1.5*sc,0]),world:o.world!==false});
  return {Sys,RG,SG,interp,Flicker,embers,baseFlame,brightFlame,mulM};
})();
FXR.photons=PH;
SPRITES.extra=(SPRITES.extra||[]).concat(['ph_ember']); { const L=SPRITES.list; SPRITES.list=function(){ return [...L.call(this),...(this.extra||[])]; }; }

/* transform helpers: 3×3 rotation (column-major, 9) + translation (3) */
const phM=(yaw,pitch,roll,t)=>{ const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
  /* R = Ry(yaw)·Rx(pitch)·Rz(roll) */ const X=[cy*cr+sy*sp*sr, cp*sr, -sy*cr+cy*sp*sr], Y=[-cy*sr+sy*sp*cr, cp*cr, sy*sr+cy*sp*cr], Z=[sy*cp, -sp, cy*cp]; return [...X,...Y,...Z,...t]; };
const phWorld=list=>({root:{local:QK.m4(),children:[]},systems:list});
/* shared ground glow for the flicker light + Photons' FogMaterial ring (graveyard) */
const PH_GROUND=`#define QKGROUND
  uniform vec3 uLP,uLC; uniform float uLI,uFogA; uniform vec3 uFogC;
  vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ vec3 d=uLP-p; float r2=dot(d,d); vec3 c=lit*.35+(alb+.04)*uLC*uLI*3.*max(normalize(d).y,0.)/(1.+r2*2.5);
    float r=length(p.xz)/32., m=r<.11?clamp((r-.06)/.02,0.,1.):1.-clamp((r-.16)/.12,0.,1.); return mix(c,uFogC*(.5+.5*uLI/2.),m*uFogA*.7); }`;

const PhTorch=quarksFX({ id:'ph_torch', name:'Graveyard Torch', tag:'Photons 2 · demo/graveyardtorch',
  blurb:'The Photons 2 graveyard torch: three systems on a post — an 18-frame animated base-flame atlas and a 16-frame bright-flame atlas (normal blending, HDR colour ramps to 2.0, random spin) with additive embers jittered by a per-frame random acceleration — plus a FlickerLight that throws warm, wavering light on the ground and the ring of low fog from the demo\'s FogMaterial. Tombstones and a pumpkin stand in for the demo\'s model.',
  fieldName:'Torch', field:{ flameScale:{v:.15,min:.05,max:.5,step:.005,label:'Flame scale',rebuild:1}, emission:{v:1,min:.2,max:5,step:.05,label:'Emission ×',rebuild:1}, light:[10,0,30,.1,'Flicker light'], flux:[2,0,6,.05,'Flicker amount'], fog:[.8,0,1,.01,'Ground fog'], lightCol:'#ffcc66', fogCol:'#2e3038' },
  make:(P,self)=>{ const sc=P.flameScale, em=P.emission, at=[0,1.05,0]; const S=[PH.embers(sc,{em}),PH.baseFlame(sc,{em}),PH.brightFlame(sc,{em})]; S.forEach(s=>s.EM=phM(0,0,0,at)); self.fl=new PH.Flicker(P.light,P.flux); self.S=S; return phWorld(S); },
  frame:(self,P,dt)=>{ self.fl.I=P.light; self.fl.flux=P.flux; self.LI=self.fl.step(dt); for(const s of self.S) s.step(dt); },
  objects:()=>[{c:[0,.5,0],s:[.03,.5,.03],col:'#3a2a1c'},{c:[-.9,.32,-.7],s:[.28,.34,.07],col:'#5a5c62'},{c:[1.1,.26,-1],s:[.24,.28,.07],col:'#4c4e54'},{c:[.55,.2,.35],r:.2,col:'#c85a10'}],
  sceneGLSL:PH_GROUND, uniforms:(self,P)=>({uLP:[0,1.25,0],uLC:hex2lin(P.lightCol),uLI:(self.LI||P.light)*.2,uFogA:P.fog,uFogC:hex2lin(P.fogCol)}),
  camDist:2.4, camHeight:1.45, orbit:.15, autoOrbit:.02, target:[0,.95,0], groundY:0, soft:.05, bgTop:'#05060c', bgBottom:'#141826', ground:'#262a24', post:{bloom:.9,bloomThresh:.8,vignette:.35},
  presets:{ 'Graveyard torch':{}, 'Bonfire':{flameScale:.4,emission:2.5,light:20}, 'Candle':{flameScale:.06,emission:.6,light:4,fog:0}, 'No fog':{fog:0} } });
PhTorch.hud=function(){ return this.S?this.S.map(s=>s.st.length).join(' / ')+' particles (embers / base / bright)':''; };

const PhThrowers=quarksFX({ id:'ph_throwers', name:'Flamethrowers', tag:'Photons 2 · demo/flamethrowers',
  blurb:'The Photons 2 flamethrower demo: two nozzles circle each other every 15 s, each firing the same three systems at 70× the release rate with a 2.5× animation-speed multiplier. Everything simulates in world space, so the jets lag and curl into spirals behind the moving nozzles; velocities are aimed by each emitter\'s transform.',
  fieldName:'Flamethrowers', field:{ revolution:[15,3,40,.1,'Revolution (s)'], release:{v:70,min:10,max:120,step:1,label:'Release ×',rebuild:1}, animSpeed:{v:2.5,min:1,max:5,step:.05,label:'Animation speed ×',rebuild:1}, count:{v:2,min:1,max:4,step:1,label:'Flamethrowers',rebuild:1} },
  make:(P,self)=>{ const sc=.15, rm=P.release, am=P.animSpeed, vf=am*sc; self.T=0; self.roots=[];
    for(let i=0;i<P.count;i++){ const life=[3*am,1*am], dirE={dir:[[0,.5,0],[0,-.25,-1]],speed:[2*vf,2*vf]}, dirF={dir:[[0,0,0],[0,0,-1]],speed:[2*vf,2*vf]};
      const e=PH.embers(sc,{em:rm,life,vel:dirE,aR:5,aO:-2}), b=PH.baseFlame(sc,{em:rm,speed:.08*am,vel:dirF,accel:{gen:()=>[0,0,0]},opacity:[[0,0],[.5,.4],[.2,.75],[0,1]]}), br=PH.brightFlame(sc,{em:rm,speed:.1*am,vel:dirF,accel:{gen:()=>[0,0,0]},opacity:[[0,0],[.4,.2],[.35,.75],[0,1]]});
      b.size=PH.RG([.15,.15],[0,0],1.15*sc,.6*sc); b.rot=PH.RG(2*Math.PI,-Math.PI); br.size=PH.RG([.05,.05],[0,0],.95*sc,.5*sc); br.rot=PH.RG(2*Math.PI,-Math.PI); b.life=null; br.life=null; e.life=life;
      self.roots.push([e,b,br]); } return phWorld(self.roots.flat()); },
  frame:(self,P,dt)=>{ self.T+=dt; const p=((self.T/P.revolution)%1)*Math.PI*2, n=self.roots.length;
    self.roots.forEach((S,i)=>{ const a=p+Math.PI*2/n*i, M=phM(a-Math.PI/2,0,0,[Math.cos(a),1,-Math.sin(a)]); self.nz=self.nz||[]; self.nz[i]=[Math.cos(a),1,-Math.sin(a),a]; S.forEach(s=>{ s.EM=M; s.step(dt); }); }); },
  draw:(self,ctx)=>{ if(!self.nz) return; const v=[], c=[.55,.57,.6,1]; for(const [x,y,z,a] of self.nz){ const f=[Math.cos(a-Math.PI/2+Math.PI),0,-Math.sin(a-Math.PI/2+Math.PI)];
      /* the nozzle points down the emitter's −Z: draw the 0.5 m barrel behind the flame origin */ const M=phM(a-Math.PI/2,0,0,[x,y,z]), b0=PH.mulM(M,[0,0,.45]), b1=PH.mulM(M,[0,0,-.02]); QKR.seg(v,b0,b1,.09,.07,c,c,ctx); }
    QKR.tris(v,ctx,{tex:'white',blend:1}); },
  camDist:3.6, camHeight:3.4, orbit:0, autoOrbit:0, target:[0,.6,0], groundY:0, bgTop:'#0b0c12', bgBottom:'#1c1f2a', ground:'#2a2c32', post:{bloom:.45,bloomThresh:1.1} });
PhThrowers.hud=function(){ return this.roots?this.roots.flat().reduce((n,s)=>n+s.st.length,0)+' particles':''; };

const PhSword=quarksFX({ id:'ph_sword', name:'Flaming Sword', tag:'Photons 2 · demo/knight',
  blurb:'The Photons 2 knight\'s flaming sword: base-flame, bright-flame and ember systems spawn in a box along the blade (in the sword\'s local space, released into world space) so the fire trails as the knight shifts — plus a second, local-space flame that stays glued to the blade tip, and a FlickerLight on the sword. Choose idle sway or a full swing.',
  fieldName:'Sword', field:{ motion:{v:'Idle sway',options:['Idle sway','Swing','Still'],label:'Motion'}, emission:{v:120,min:20,max:240,step:1,label:'Emission factor',rebuild:1}, light:[20,0,40,.1,'Flicker light'], lightCol:'#ffcc66' },
  make:(P,self)=>{ const k=.01; /* sword units (cm) → metres */
    /* setupBaseFlame / setupBrightFLame as the knight scene calls them: (scale, opacityFactor, emissionFactor, worldSpace, positionOffset) */
    const flames=(sc,of,ef,world,ox)=>{ const op=[[0,0],[.3*of,.2],[.1*of,.4],[.05*of,.6],[0,1]];
      const b=PH.baseFlame(sc,{em:ef,world,box:[[17*k,10*k,75*k],[(ox-12)*k,-11*k,10*k]],vel:{dir:[[.05*sc,.2*sc,.05*sc],[-.025*sc,.5*sc,-.025*sc]],speed:[.2*sc,.3*sc]},opacity:op});
      b.size=PH.RG([.25*sc,.25*sc],[.5*sc,.5*sc]); b.rot=PH.RG(2*Math.PI,-Math.PI); b.rotSpeed=[2,-1];
      const br=PH.brightFlame(sc,{em:ef,world,speed:.08,box:[[17*k,10*k,60*k],[(ox-12)*k,-11*k,20*k]],vel:{dir:[[.02*sc,.3*sc,.02*sc],[-.01*sc,.6*sc,-.01*sc]],speed:[.3*sc,.5*sc]},opacity:op}); return [b,br]; };
    const ef=P.emission, e=PH.embers(.2,{em:ef*.15,life:[3,1],box:[[0,0,85*k],[0,5*k,0]],vel:{dir:[[.08,.1,.08],[-.004,.16,-.04]],speed:[.12,.16]},phi:-Math.PI/1.75,transformDir:false});
    const [b]=flames(.2,.5,ef,true,0), [,br]=flames(.2,.25,ef,true,0), [tipB,tipBr]=flames(.3,1,10,false,4);
    self.S=[e,b,br,tipB,tipBr]; self.fl=new PH.Flicker(P.light,3); self.T=0; return phWorld(self.S); },
  frame:(self,P,dt)=>{ self.T+=dt; const t=self.T; let yaw=.25, pitch=-1.05, roll=0;
    if(P.motion==='Idle sway'){ pitch+=Math.sin(t*.9)*.12; yaw+=Math.sin(t*.6)*.18; roll=Math.sin(t*1.3)*.1; }
    else if(P.motion==='Swing'){ const ph=(t%2.6)/2.6, s=ph<.35?Math.sin(ph/.35*Math.PI/2):ph<.6?1:1-(ph-.6)/.4, e=s*s*(3-2*s); yaw=.25-2.2*e+1.1; pitch=-1.05+.9*e; }
    const M=phM(yaw,pitch,roll,[.15,1.05,0]); self.M=M; for(const s of self.S){ s.EM=M; s.step(dt); } self.fl.I=P.light; self.LI=self.fl.step(dt); },
  draw:(self,ctx)=>{ if(!self.M) return; const v=[], M=self.M, at=p=>PH.mulM(M,p), steel=[.62,.64,.68,1], dark=[.18,.15,.12,1], gold=[.55,.42,.18,1];
    QKR.seg(v,at([0,0,.02]),at([0,0,.95]),.05,.012,steel,steel,ctx); QKR.seg(v,at([-.1,0,0]),at([.1,0,0]),.025,.025,gold,gold,ctx); QKR.seg(v,at([0,0,0]),at([0,0,-.2]),.03,.03,dark,dark,ctx);
    QKR.tris(v,ctx,{tex:'white',blend:1}); },
  sceneGLSL:PH_GROUND, uniforms:(self,P)=>{ const tip=self.M?PH.mulM(self.M,[0,0,.5]):[0,1.5,0]; return {uLP:tip,uLC:hex2lin(P.lightCol),uLI:(self.LI||P.light)*.12,uFogA:0,uFogC:[0,0,0]}; },
  camDist:3, camHeight:1.6, orbit:.5, autoOrbit:0, target:[0,1.1,.2], groundY:0, soft:.05, bgTop:'#06070c', bgBottom:'#161924', ground:'#34363c', post:{bloom:.9,bloomThresh:.8,vignette:.3},
  presets:{ 'Flaming sword':{}, 'Swing':{motion:'Swing'}, 'Inferno blade':{emission:220,light:32}, 'Still blade':{motion:'Still'} } });
PhSword.hud=function(){ return this.S?this.S.reduce((n,s)=>n+s.st.length,0)+' particles · local-space tip flame + world-space blade fire':''; };
