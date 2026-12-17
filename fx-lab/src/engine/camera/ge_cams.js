/* =====================================================================
   Predator Engine · camera rigs (the camera system's first rigs as data, ported from the Camera Systems Lab). Every rig is a small object with its settings
   (id, name, group, hint, params with units and ranges) and one update(dt,C) that writes a position, a forward and an up direction and a field of view.
   All rigs update every frame, so a cut to any of them is seamless; the live one drives the engine camera through the "Car cameras" mode (playView/playCam).
     Attached  13 mounts rigid on the car's sprung body: bumper, splitter, hood, cockpit (see-through glass, dark cabin), roof, side forward, side back,
               mirror (low on the door looking up at the wing mirror), wheel, rear, wing, front pole, tail pole. Vibration grows with speed, horizon lock.
     Follow    chase and far chase (spring arms in the car's frame), loose chase (under-damped, overshoots, swings wide, Dutch tilt, FOV punch),
               left behind (chases until a jump or a spin, then stays put and zooms after the car), FPV drone, helicopter, orbit (drag to circle).
     Track     fly on rail (a flying camera on a rail round the circuit that leads, trails and swoops), trackside TV towers (auto-cut, operator pan and zoom),
               a dolly cart on rails beside the longest straight, top down, the waterfall backdrop (a tower that frames the car against the nearest fall).
     Auto      the director cuts between them (dolly on the straight, left-behind for the jump and spins, the falls backdrop near the falls);
               the waterfall flyby flies its own shots past every fall the water simulation made (ge_falls.js), as the Waterfalls demo does.
   Cuts publish camera.cut and restart temporal anti-aliasing. Budget: no draws; about 30 small updates a frame while the car cameras are on, none when off.
   ===================================================================== */
const GR_D2R=Math.PI/180, GR_UP=[0,1,0];
const gr={ add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k], ad:(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],
  len:a=>Math.hypot(a[0],a[1],a[2]), nrm:a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, crs:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],
  rot:(v,ax,an)=>{ const c=Math.cos(an), s=Math.sin(an), d=ax[0]*v[0]+ax[1]*v[1]+ax[2]*v[2], x=[ax[1]*v[2]-ax[2]*v[1],ax[2]*v[0]-ax[0]*v[2],ax[0]*v[1]-ax[1]*v[0]]; return [v[0]*c+x[0]*s+ax[0]*d*(1-c),v[1]*c+x[1]*s+ax[1]*d*(1-c),v[2]*c+x[2]*s+ax[2]*d*(1-c)]; } };
const grLook=(o,pos,ta,up=GR_UP)=>{ const f=gr.nrm(gr.sub(ta,pos)); let r=gr.crs(f,up); if(gr.len(r)<1e-4) r=gr.crs(f,[0,0,1]); r=gr.nrm(r); o.f=f; o.u=gr.crs(r,f); };
const grNoise=(t,s)=>Math.sin(t*1.13+s)*.5+Math.sin(t*2.71+s*1.7)*.3+Math.sin(t*5.93+s*2.3)*.2;
/* small rotation (degrees) about the rig's own axes: yaw round up, pitch round right, roll round forward */
function grShake(o,amp,t,fr,sd){ if(amp<=0) return; const r=gr.nrm(gr.crs(o.f,o.u)), y=grNoise(t*fr,sd+9)*amp*GR_D2R, p=grNoise(t*fr,sd)*amp*GR_D2R, rl=grNoise(t*fr,sd+21)*amp*.5*GR_D2R;
  o.f=gr.rot(gr.rot(o.f,o.u,y),r,p); o.u=gr.rot(gr.rot(o.u,r,p),o.f,rl); }
const grFrame=(dist,size,frac)=>clamp(2*Math.atan(size/(2*Math.max(dist,.1)*frac))/GR_D2R,5,100);
const grYaw=y=>[Math.sin(y),0,Math.cos(y)];
const grWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function grSpring1(o,k,t,w,z,dt,tv=0){ const n=Math.max(1,Math.ceil(dt*w*2)), h=dt/n; for(let i=0;i<n;i++){ const a=-w*w*(o[k]-t)-2*z*w*(o[k+'V']-tv); o[k+'V']+=a*h; o[k]+=o[k+'V']*h; } }
function grSpringV(x,v,t,w,z,dt){ const n=Math.max(1,Math.ceil(dt*w*2)), h=dt/n; for(let i=0;i<n;i++) for(let c=0;c<3;c++){ const a=-w*w*(x[c]-t[c])-2*z*w*v[c]; v[c]+=a*h; x[c]+=v[c]*h; } }
/* horizontal offsets from the car are sprung (so speed alone adds no lag); height is sprung in the world but told how fast the road climbs, so only jumps and bumps make it trail */
class GRFollow{ constructor(){ this.off=[0,0,0]; this.offV=[0,0,0]; this.y=0; this.yV=0; }
  snap(c,d){ this.off=[d[0]-c[0],0,d[2]-c[2]]; this.offV=[0,0,0]; this.y=d[1]; this.yV=0; return this; }
  go(C,d,w,z,wy,zy,dt){ const c=C.sim.pos; grSpringV(this.off,this.offV,[d[0]-c[0],0,d[2]-c[2]],w,z,dt); grSpring1(this,'y',d[1],wy,zy,dt,C.sim.air?0:C.sim.vy); return [c[0]+this.off[0],this.y,c[2]+this.off[2]]; } }
const GRP=(k,label,min,max,step,d,unit='')=>({k,label,min,max,step,d,unit});
class GRRig{ constructor(id,name,group,hint,params,extra={}){ this.id=id; this.name=name; this.group=group; this.hint=hint; this.params=params; this.v={}; this.def={}; for(const p of params) this.v[p.k]=this.def[p.k]=p.d;
    this.pos=[0,0,0]; this.f=[0,0,1]; this.u=[0,1,0]; this.fov=60; this.interior=false; this.kind='world'; Object.assign(this,extra); } reset(){} event(){} }

/* ---------- attached ---------- */
function grMountDefs(K){ const L=K.mirrorL, aim=(a,b)=>{ const d=gr.sub(b,a); return [Math.atan2(d[0],d[2])/GR_D2R,Math.atan2(d[1],Math.hypot(d[0],d[2]))/GR_D2R]; };
  const mc=[L[0]+.13,L[1]-.05,L[2]-.42], [mY,mP]=aim(mc,L), wc=[K.track+.56,.3,K.frontZ-.78], [wY,wP]=aim(wc,[K.track,K.wheelR,K.frontZ]);
  return [['bumper','Bumper','Low on the nose, looking down the road',[0,.3,K.noseZ+.04],[0,-1.5,0],76,.2],['splitter','Splitter','A hand’s width off the tarmac under the nose',[0,.13,K.noseZ+.08],[0,1,0],84,.25],
    ['hood','Hood','On the bonnet, the classic racing view',[0,K.hoodY+.07,K.hoodZ],[0,-4,0],70,.15],['cockpit','Cockpit','Driver’s eye, through the glass',K.eye.slice(),[0,-5,0],74,.15,{interior:true}],
    ['roof','Roof','Above the cabin, looking ahead',[0,K.roofTop+.09,K.roofZ],[0,-7,0],74,.2],['sideF','Side · forward','On the rocker panel: the flank and the road ahead',[K.halfW+.1,.48,K.rearZ+.45],[-4,0,0],78,.25],
    ['sideB','Side · back','On the door, looking back past the rear wheel',[K.halfW+.1,.52,K.frontZ-.2],[184,-2,0],78,.25],['mirror','Mirror','Low on the door, looking up at the wing mirror',mc,[mY,mP,0],34,.2],
    ['wheel','Wheel','Outside the front wheel: steering, spin, kerbs',wc,[wY,wP,0],62,.3],['rear','Rear','Reversing camera on the tail',[0,.5,K.tailZ-.04],[180,-10,0],86,.2],
    ['wing','Wing','On the rear wing, over the engine and roof',[0,K.wingY+.1,K.wingZ+.1],[0,-8,0],76,.2],['nosePole','Front pole','On a pole ahead of the nose, looking back at the cabin',[0,1.05,K.noseZ+1.8],[180,-10,0],58,.3],
    ['tailPole','Tail pole','Rigid pole behind: no lag, the car never moves in frame',[0,1.8,K.tailZ-3.6],[0,-10,0],62,.25]]; }
class GRMount extends GRRig{ constructor(m){ const [id,name,hint,p,r,fov,sh,ex]=m;
    super(id,name,'Attached',hint,[GRP('x','Across (+ left)',-3,3,.01,+p[0].toFixed(2),'m'),GRP('y','Height',-.2,3,.01,+p[1].toFixed(2),'m'),GRP('z','Along (+ forward)',-8,6,.01,+p[2].toFixed(2),'m'),
      GRP('yaw','Yaw',-180,180,1,Math.round(r[0]>180?r[0]-360:r[0]),'°'),GRP('pitch','Pitch',-60,60,.5,+r[1].toFixed(1),'°'),GRP('roll','Roll',-45,45,.5,r[2],'°'),
      GRP('fov','Field of view',10,110,1,fov,'°'),GRP('shake','Vibration',0,2,.05,sh),GRP('gimbal','Horizon lock',0,1,.05,0)],ex||{}); this.kind='mount'; }
  update(dt,C){ const v=this.v, B=C.body, cy=Math.cos((180+v.yaw)*GR_D2R), sy=Math.sin((180+v.yaw)*GR_D2R), cp=Math.cos(v.pitch*GR_D2R), sp=Math.sin(v.pitch*GR_D2R), cr=Math.cos(v.roll*GR_D2R), sr=Math.sin(v.roll*GR_D2R);
    /* R = Ry(180+yaw) Rx(pitch) Rz(roll); a camera looks down its -Z */
    const fL=[-cp*sy,sp,-cp*cy], uL=[-sr*cy+cr*sp*sy,cr*cp,sr*sy+cr*sp*cy];
    this.pos=GM.pt(B,[v.x,v.y,v.z]); this.f=gr.nrm(GM.dir(B,fL)); this.u=gr.nrm(GM.dir(B,uL));
    if(v.gimbal>0){ const o={}; grLook(o,this.pos,gr.add(this.pos,this.f)); this.u=gr.nrm(gr.lerp(this.u,o.u,v.gimbal)); }
    const s=C.sim.v/56; grShake(this,(v.shake*(.05+.28*s*s)+C.jolt*1.2)*C.shakeK,C.t,23,this.id.length*3.1); this.fov=v.fov; } }

/* ---------- follow ---------- */
class GRChase extends GRRig{ constructor(id,name,hint,d){ super(id,name,'Follow',hint,[GRP('dist','Distance',2,30,.1,d.dist,'m'),GRP('height','Height',.3,12,.05,d.h,'m'),GRP('lag','Stiffness',.5,12,.1,d.lag),
      GRP('yawLag','Swing follow',.3,10,.1,d.yawLag),GRP('ahead','Look ahead',0,20,.5,d.ahead,'m'),GRP('fov','Field of view',20,100,1,d.fov,'°'),GRP('speedFov','Speed widening',0,25,1,d.sf,'°'),GRP('shake','Shake',0,2,.05,d.shake)]);
    this.yaw=0; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.kind='chase'; }
  want(C){ const s=C.sim; return gr.ad(gr.ad(s.pos,grYaw(this.yaw),-this.v.dist),GR_UP,this.v.height); }
  aimAt(C){ const s=C.sim; return gr.ad(gr.ad(s.pos,GR_UP,.85),grYaw(s.heading),this.v.ahead); }
  reset(C){ this.yaw=C.sim.heading; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=this.aimAt(C); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim; this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-v.yawLag*dt);
    this.pos=C.floor(this.fl.go(C,this.want(C),v.lag*1.6,1,v.lag,.8,dt),.45); this.aim=this.a.go(C,this.aimAt(C),12,1,7,.9,dt);
    grLook(this,this.pos,this.aim); grShake(this,v.shake*.25*(s.v/56)*C.shakeK+C.jolt*.6,C.t,9,4.2); this.fov=v.fov+v.speedFov*(s.v/56); } }
/* the loose, wild chase: an under-damped yaw that swings wide in corners, overshooting springs, handheld shake, a Dutch tilt */
class GRLoose extends GRRig{ constructor(){ super('loose','Loose chase','Follow','A wild, under-damped chase: swings wide, overshoots, shakes, tilts',[GRP('dist','Distance',2,25,.1,7.2,'m'),GRP('height','Height',.3,10,.05,2.1,'m'),GRP('loose','Looseness',.2,3,.05,1),
      GRP('over','Overshoot',0,1,.02,.62),GRP('swing','Corner swing',0,3,.05,1),GRP('shake','Handheld shake',0,3,.05,1),GRP('tilt','Dutch tilt',0,3,.05,1),GRP('fov','Field of view',20,110,1,66,'°'),GRP('punch','FOV punch',0,30,1,12,'°')]);
    this.yaw=0; this.yawV=0; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.rollA=0; this.rollAV=0; this.fovS=66; this.fovSV=0; this.kind='chase'; }
  want(C){ const v=this.v, s=C.sim, d=grYaw(this.yaw); let o=gr.ad(gr.ad(s.pos,d,-v.dist-s.v*.05*v.loose),GR_UP,v.height+.25*grNoise(C.t*.7,3)); return gr.ad(o,[d[2],0,-d[0]],-s.accLat*.16*v.swing); }
  reset(C){ this.yaw=C.sim.heading; this.yawV=0; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=gr.ad(C.sim.pos,GR_UP,.75); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim, z=1-v.over*.82, w=1.9/v.loose; const o={y:grWrap(this.yaw-s.heading),yV:this.yawV}; grSpring1(o,'y',0,w,z,dt); this.yaw=s.heading+o.y; this.yawV=o.yV;
    this.pos=C.floor(this.fl.go(C,this.want(C),2.8/v.loose,z*1.05,2.4/v.loose,z,dt),.4); this.aim=this.a.go(C,gr.ad(s.pos,GR_UP,.75),4.4/Math.sqrt(v.loose),.55,3.4,.6,dt); grLook(this,this.pos,this.aim);
    const ro={r:this.rollA,rV:this.rollAV}; grSpring1(ro,'r',clamp(-s.accLat*.012*v.tilt,-.3,.3),3,.45,dt); this.rollA=ro.r; this.rollAV=ro.rV; this.u=gr.rot(this.u,this.f,-this.rollA);
    const sp=s.v/56; grShake(this,(v.shake*(.35+1.5*sp*sp)+C.jolt*2.5)*C.shakeK,C.t,2.3,7.7); grShake(this,v.shake*.25*sp*C.shakeK,C.t,17,2.2);
    const fo={f:this.fovS,fV:this.fovSV}; grSpring1(fo,'f',v.fov+v.punch*(.55*sp+.45*clamp(s.accLong/6,-1,1)),4,.4,dt); this.fovS=fo.f; this.fovSV=fo.fV; this.fov=this.fovS; } }
/* the camera that gets left behind: follows like a chase, detaches on a jump or a spin, holds its ground and zooms after the car, then catches up */
class GRLeft extends GRRig{ constructor(){ super('left','Left behind','Follow','Chases until a jump or a spin, then stays put and zooms after the car',[GRP('dist','Distance',2,25,.1,6.6,'m'),GRP('height','Height',.3,10,.05,2,'m'),GRP('drift','Momentum',0,1.5,.05,.3),
      GRP('hold','Hold after landing',0,4,.1,1.1,'s'),GRP('zoom','Zoom in',0,1,.05,.85),GRP('recover','Catch-up speed',.3,5,.1,1.5),GRP('fov','Field of view',20,100,1,60,'°')]);
    this.yaw=0; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.wv=[0,0,0]; this.state='follow'; this.timer=0; this.k=1; this.kind='chase'; this.fovS=60; this.lastVel=[0,0,0]; }
  want(C){ return gr.ad(gr.ad(C.sim.pos,grYaw(this.yaw),-this.v.dist),GR_UP,this.v.height); }
  reset(C){ this.yaw=C.sim.heading; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=gr.ad(C.sim.pos,GR_UP,.7); this.a.snap(C.sim.pos,this.aim); this.state='follow'; this.fovS=this.v.fov; }
  drop(){ if(this.state==='dropped') return; this.state='dropped'; this.timer=0; this.ended=false; this.wv=gr.mul(this.lastVel,.6); }
  event(t){ if(t==='jump'||t==='spin') this.drop(); if((t==='land'||t==='spinEnd')&&this.state==='dropped'){ this.ended=true; this.timer=0; } }
  update(dt,C){ const v=this.v, s=C.sim; this.timer+=dt; this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-3*dt); const before=this.pos.slice();
    if(this.state==='dropped'){ this.wv=gr.mul(this.wv,Math.exp(-dt/Math.max(.05,v.drift*.8))); this.pos=gr.ad(this.pos,this.wv,dt); if((this.ended&&this.timer>v.hold)||(!this.ended&&this.timer>9)){ this.state='recover'; this.timer=0; this.k=.2; this.fl.snap(s.pos,this.pos); } }
    else if(this.state==='recover'){ this.k=Math.min(4.2,this.k+dt*v.recover*2.2); const w=this.want(C); this.pos=this.fl.go(C,w,this.k*1.4,1,this.k,.9,dt); if(gr.len(gr.sub(this.pos,w))<.5) this.state='follow'; }
    else this.pos=this.fl.go(C,this.want(C),6,1,4,.8,dt);
    this.pos=C.floor(this.pos,.45); if(dt>0) this.lastVel=gr.mul(gr.sub(this.pos,before),1/dt);
    this.aim=this.a.go(C,gr.ad(s.pos,GR_UP,.7),this.state==='dropped'?7:14,.9,7,.9,dt); grLook(this,this.pos,this.aim); grShake(this,(.12+C.jolt*.8)*C.shakeK,C.t,3,5.5);
    const d=gr.len(gr.sub(this.pos,s.pos)), zf=this.state==='follow'?v.fov:v.fov+(grFrame(d,6.5,.5)-v.fov)*v.zoom; this.fovS+=(Math.min(v.fov,zf)-this.fovS)*Math.min(1,dt*3.5); this.fov=this.fovS; } }
class GROrbit extends GRRig{ constructor(){ super('orbit','Orbit','Follow','Drag to circle the car, pinch to zoom',[GRP('dist','Distance',2,40,.1,8,'m'),GRP('el','Elevation',-5,85,1,14,'°'),GRP('spin','Auto-rotate',-30,30,1,8,'°/s'),GRP('fov','Field of view',15,100,1,50,'°'),GRP('carRel','Turn with car',0,1,1,1)]);
    this.az=2.4; this.idle=9; this.kind='orbit'; }
  input(dx,dy,dz){ this.az-=dx*.008; this.v.el=clamp(this.v.el+dy*.3,-5,85); this.v.dist=clamp(this.v.dist*Math.exp(dz),2,40); this.idle=0; }
  update(dt,C){ const v=this.v, s=C.sim; this.idle+=dt; if(this.idle>2.5) this.az+=v.spin*GR_D2R*dt; const a=(v.carRel?s.heading+Math.PI:0)+this.az, e=v.el*GR_D2R, aim=gr.ad(s.pos,s.u,.65);
    this.pos=C.floor(gr.ad(aim,[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)],v.dist),.25); grLook(this,this.pos,aim); this.fov=v.fov; } }
class GRHeli extends GRRig{ constructor(){ super('heli','Helicopter','Follow','High, wide and slow: a long lens from a circling helicopter',[GRP('radius','Radius',20,200,1,72,'m'),GRP('height','Altitude',10,150,1,30,'m'),GRP('orbit','Orbit speed',-12,12,.5,3.5,'°/s'),GRP('frame','Car size in frame',.05,.8,.01,.2),GRP('lag','Lag',.2,3,.05,.7)]);
    this.az=1; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=20; }
  want(C){ return gr.add(C.sim.pos,[Math.cos(this.az)*this.v.radius,this.v.height+2*grNoise(C.t*.3,1),Math.sin(this.az)*this.v.radius]); }
  reset(C){ this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim; this.az+=v.orbit*GR_D2R*dt; this.pos=C.floor(this.fl.go(C,this.want(C),v.lag,1,v.lag,1,dt),12); this.aim=this.a.go(C,s.pos,5,.9,4,.9,dt);
    grLook(this,this.pos,this.aim); grShake(this,.22*C.shakeK,C.t,1.1,8.8); this.fovS+=(grFrame(gr.len(gr.sub(this.pos,s.pos)),5,v.frame)-this.fovS)*Math.min(1,dt*2); this.fov=this.fovS; } }
class GRDrone extends GRRig{ constructor(){ super('drone','FPV drone','Follow','A racing drone chasing low, banking hard through the turns',[GRP('dist','Distance',2,25,.1,8.5,'m'),GRP('height','Height',.5,15,.1,2.6,'m'),GRP('bank','Bank',0,3,.05,1),GRP('tilt','Nose-down tilt',0,40,1,12,'°'),GRP('fov','Field of view',60,130,1,104,'°'),GRP('lag','Stiffness',.5,8,.1,2.4)]);
    this.yaw=0; this.rollA=0; this.fl=new GRFollow(); }
  want(C){ return gr.ad(gr.ad(C.sim.pos,grYaw(this.yaw),-this.v.dist),GR_UP,this.v.height+.8*Math.sin(C.t*.5)); }
  reset(C){ this.yaw=C.sim.heading; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); }
  update(dt,C){ const v=this.v, s=C.sim; this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-2.6*dt); this.pos=C.floor(this.fl.go(C,this.want(C),v.lag,.75,v.lag,.7,dt),.8);
    grLook(this,this.pos,gr.ad(gr.ad(s.pos,grYaw(s.heading),9),GR_UP,.4)); this.rollA+=(clamp(-s.yawRate*.55*v.bank,-.6,.6)-this.rollA)*Math.min(1,dt*4);
    const r=gr.nrm(gr.crs(this.f,this.u)), tl=-v.tilt*GR_D2R*.3; this.f=gr.rot(this.f,r,tl); this.u=gr.rot(this.u,r,tl); this.u=gr.rot(this.u,this.f,-this.rollA);
    grShake(this,(.35+s.v/56)*C.shakeK,C.t,6,3.3); this.fov=v.fov; } }

/* ---------- track ---------- */
class GRRail extends GRRig{ constructor(){ super('rail','Fly on rail','Track','A flying camera on a rail round the circuit: leads, trails and swoops',[GRP('lead','Lead / trail swing',0,120,1,42,'m'),GRP('period','Swing period',4,40,.5,15,'s'),GRP('bias','Offset along rail',-80,80,1,6,'m'),GRP('frame','Car size in frame',.08,.9,.01,.3),GRP('lag','Smoothing',.5,8,.1,2.6)]);
    this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=40; this.du=0; this.duV=0; }
  reset(C){ this.du=this.v.bias; this.duV=0; this.pos=C.rail(C.sim.s+this.du); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim; grSpring1(this,'du',v.bias+v.lead*Math.sin(2*Math.PI*C.t/v.period),v.lag,1,dt); this.pos=C.rail(s.s+this.du);
    this.aim=this.a.go(C,s.pos,9,.9,7,.9,dt); grLook(this,this.pos,this.aim); grShake(this,.15*C.shakeK,C.t,1.6,6.1); this.fovS+=(grFrame(gr.len(gr.sub(this.pos,s.pos)),5,v.frame)-this.fovS)*Math.min(1,dt*3); this.fov=clamp(this.fovS,8,95); } }
class GRTV extends GRRig{ constructor(){ super('tv','Trackside TV','Track','Broadcast towers round the circuit: auto-cut to the next one, operator pan and zoom',[GRP('frame','Car size in frame',.08,.9,.01,.33),GRP('pan','Operator speed',1,12,.1,4.5),GRP('reach','Cut ahead',60,300,5,170,'m'),GRP('shake','Handheld',0,2,.05,.35)]);
    this.cur=-1; this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=30; this.held=0; }
  ds(C,i){ const T=C.T; let d=T.tv[i].s-C.sim.s; d=((d%T.L)+T.L)%T.L; if(d>T.L-70) d-=T.L; return d; }
  pick(C){ const T=C.T; let best=-1, bd=1e9; for(let i=0;i<T.tv.length;i++){ const d=this.ds(C,i); if(d>-40&&d<this.v.reach&&d<bd){ bd=d; best=i; } }
    if(best<0){ let dm=1e9; T.tv.forEach((c,i)=>{ const d=gr.len(gr.sub(c.eye,C.sim.pos)); if(d<dm){ dm=d; best=i; } }); } return best; }
  reset(C){ this.cur=this.pick(C); this.held=0; this.pos=C.T.tv[this.cur].eye.slice(); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const T=C.T, s=C.sim; if(!T.tv.length) return; this.held+=dt; const d=this.cur>=0?this.ds(C,this.cur):-999;
    if(this.cur<0||(d<-45&&this.held>1.2)||d>this.v.reach+80){ const n=this.pick(C); if(n!==this.cur){ this.cur=n; this.held=0; this.a.snap(s.pos,s.pos); this.cutNow=true; } }
    this.pos=T.tv[this.cur].eye.slice(); const t=gr.ad(s.pos,s.vel,-.05); t[1]+=.5; this.aim=this.a.go(C,t,this.v.pan,.8,this.v.pan,.8,dt); grLook(this,this.pos,this.aim); grShake(this,this.v.shake*.3*C.shakeK,C.t,2.2,this.cur*1.7);
    const f=grFrame(gr.len(gr.sub(this.pos,this.aim)),5,this.v.frame); this.fovS+=(f-this.fovS)*Math.min(1,dt*(this.cutNow?99:2.5)); this.cutNow=false; this.fov=clamp(this.fovS,3,80); this.label='Tower '+(this.cur+1); } }
class GRDolly extends GRRig{ constructor(){ super('dolly','Dolly rail','Track','A camera cart on rails beside the longest straight, racing the car',[GRP('lead','Lead',-1,1.5,.05,.25,'s'),GRP('lag','Cart smoothing',.5,8,.1,2.2),GRP('frame','Car size in frame',.1,1,.01,.42),GRP('h','Camera height',.5,4,.05,1.8,'m')]);
    this.t=0; this.dd=0; this.ddV=0; this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=40; }
  carT(C){ const D=C.T.dolly, e=gr.sub(D.b,D.a); return gr.dot(gr.sub(C.sim.pos,D.a),e)/gr.dot(e,e); }
  reset(C){ this.dd=0; this.ddV=0; this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const D=C.T.dolly; if(!D) return; const len=gr.len(gr.sub(D.b,D.a)); grSpring1(this,'dd',C.sim.v*this.v.lead/len,this.v.lag,.95,dt); this.t=clamp(this.carT(C)+this.dd,0,1);
    this.pos=gr.lerp(D.a,D.b,this.t); this.pos[1]=Math.max(this.pos[1],C.ground(this.pos))+this.v.h; this.aim=this.a.go(C,C.sim.pos,10,.9,8,.9,dt); grLook(this,this.pos,this.aim); grShake(this,(.12+C.sim.v/56*.12)*C.shakeK,C.t,9,1.4);
    this.fovS+=(grFrame(gr.len(gr.sub(this.pos,C.sim.pos)),5,this.v.frame)-this.fovS)*Math.min(1,dt*3); this.fov=clamp(this.fovS,6,80); } }
class GRTop extends GRRig{ constructor(){ super('top','Top down','Track','Straight down from above, turning with the car',[GRP('h','Height',8,300,1,55,'m'),GRP('turn','Turn with car',0,1,1,1),GRP('fov','Field of view',10,90,1,40,'°')]); this.fl=new GRFollow(); }
  reset(C){ this.pos=gr.add(C.sim.pos,[0,this.v.h,0]); this.fl.snap(C.sim.pos,this.pos); }
  update(dt,C){ const w=gr.ad(C.sim.pos,C.sim.vel,.2); w[1]+=this.v.h; this.pos=this.fl.go(C,w,3.5,1,3,1,dt); this.f=[0,-1,0]; this.u=this.v.turn?grYaw(C.sim.heading):[0,0,-1]; this.fov=this.v.fov; } }
/* a tower that frames the car against the nearest waterfall: it stands beyond the road from the fall, at the point where the road passes closest to it */
class GRFallsTV extends GRRig{ constructor(){ super('fallsTV','Falls backdrop','Track','A tower beyond the road frames the car against the nearest waterfall as it passes',[GRP('back','Distance beyond the road',8,80,1,30,'m'),GRP('h','Tower height',1,30,.5,4,'m'),GRP('frame','Car size in frame',.05,.6,.01,.16),GRP('pan','Operator speed',1,12,.1,3.5)]);
    this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=30; this.cur=-1; }
  pick(C){ const T=C.T; let best=-1, bd=1e9; (C.falls||[]).forEach((F,i)=>{ if(!F.road) return; let d=F.road.s-C.sim.s; d=((d%T.L)+T.L)%T.L; if(d>T.L-120) d-=T.L; if(d>-90&&d<bd){ bd=d; best=i; } }); return best; }
  reset(C){ this.cur=this.pick(C); this.place(C); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  place(C){ const F=this.cur>=0?C.falls[this.cur]:null; if(!F){ this.pos=gr.ad(C.sim.pos,GR_UP,30); return; } const R=F.road, n=R.away, p=gr.ad(R.p,[n[0],0,n[1]],this.v.back); p[1]=C.ground(p)+this.v.h; this.pos=p; }
  update(dt,C){ const n=this.pick(C); if(n!==this.cur){ this.cur=n; this.a.snap(C.sim.pos,C.sim.pos); this.cutNow=true; } this.place(C); const t=gr.ad(C.sim.pos,GR_UP,.6); this.aim=this.a.go(C,t,this.v.pan,.85,this.v.pan,.85,dt);
    grLook(this,this.pos,this.aim); grShake(this,.2*C.shakeK,C.t,2,3.3); const f=grFrame(gr.len(gr.sub(this.pos,C.sim.pos)),5,this.v.frame); this.fovS+=(f-this.fovS)*Math.min(1,dt*(this.cutNow?99:2)); this.cutNow=false; this.fov=clamp(this.fovS,6,75);
    this.label=this.cur>=0?'Fall '+(this.cur+1):''; } }
/* the waterfall flyby: three shots per fall (push in, rise past the lip, cross the face), as the Waterfalls demo flies; without falls it circles the car high up */
class GRFlyby extends GRRig{ constructor(){ super('flyby','Waterfall flyby','Auto','Flies its own shots past every waterfall: push in, rise past the lip, cross the face',[GRP('shot','Shot length',3,16,.5,7,'s'),GRP('dist','Distance (× fall height)',.6,3,.05,1.4),GRP('fov','Field of view',25,90,1,52,'°')]);
    this.t=0; this.k=0; this.aim=[0,0,0]; }
  reset(){ this.t=0; }
  update(dt,C){ const L=C.falls||[], v=this.v; this.t+=dt; if(!L.length){ const a=C.t*.08; this.pos=C.floor(gr.add(C.sim.pos,[Math.cos(a)*90,45,Math.sin(a)*90]),20); grLook(this,this.pos,C.sim.pos); this.fov=v.fov; this.label=''; return; }
    if(this.t>v.shot){ this.t=0; this.k++; this.cutNow=true; } const n=L.length*3, i=this.k%n, F=L[Math.floor(i/3)], sh=i%3, u=this.t/v.shot, e=u*u*(3-2*u), H=Math.max(F.h,12), D=H*v.dist;
    const o=[F.dir[0],0,F.dir[1]], sd=[-F.dir[1],0,F.dir[0]], mid=gr.ad(F.lip,GR_UP,-H*.45), base=F.base; let a, b, ta;
    if(sh===0){ a=gr.ad(gr.ad(base,o,D*1.9),GR_UP,H*.28); b=gr.ad(gr.ad(base,o,D*.95),GR_UP,H*.42); ta=mid; }
    else if(sh===1){ a=gr.ad(gr.ad(base,o,D*.8),GR_UP,3); b=gr.ad(gr.ad(F.lip,o,D*.55),GR_UP,H*.35); ta=gr.lerp(mid,F.lip,e); }
    else { const c=gr.ad(gr.ad(base,o,D*1.05),GR_UP,H*.5); a=gr.ad(c,sd,-H*.9); b=gr.ad(c,sd,H*.9); ta=mid; }
    this.pos=C.floor(gr.lerp(a,b,e),2.5); grLook(this,this.pos,ta); grShake(this,.12*C.shakeK,C.t,1.3,2.7); this.fov=v.fov; this.label=['Push in','Rise past the lip','Across the face'][sh]+' · fall '+(Math.floor(i/3)+1); } }

/* ---------- the director ---------- */
class GRDirector extends GRRig{ constructor(by){ super('director','Director','Auto','Cuts between all the cameras on its own: dolly on the straight, left behind for the jump, the falls backdrop near the falls',[GRP('shot','Shot length',2,12,.5,4.6,'s'),GRP('variety','Variety',0,1,.05,.7)]);
    this.by=by; this.sub=null; this.t=0; this.len=4; this.kind='director'; this.last=[]; }
  near(C,s0,a,b){ const T=C.T; let d=s0-C.sim.s; d=((d%T.L)+T.L)%T.L; if(d>T.L/2) d-=T.L; return d>a&&d<b; }
  choose(C,force){ const pool=[['chase',1],['loose',1.6],['sideF',.7],['sideB',.6],['mirror',.6],['wheel',.7],['hood',.5],['cockpit',.8],['bumper',.6],['nosePole',.5],['rail',1.3],['tv',1.2],['heli',.7],['drone',1],['splitter',.4],['wing',.4],['chaseFar',.5],...(this.extra||[])];   /* extra: the cinematic moves (ge_gamecams.js) */
    let id=force; const D=C.T.dolly, onD=D&&this.near(C,D.s1,10,9999)&&this.near(C,D.s0,-9999,-10);
    if(!id&&onD&&C.rnd()<.6) id=C.rnd()<.6?'dolly':'tv';
    if(!id&&(C.falls||[]).some(F=>F.road&&this.near(C,F.road.s,-20,160))&&!this.last.includes('fallsTV')) id='fallsTV';
    if(!id){ const cand=pool.filter(([k])=>!this.last.includes(k)), tot=cand.reduce((a,b)=>a+b[1],0); let r=C.rnd()*tot; for(const [k,w] of cand){ r-=w; if(r<=0){ id=k; break; } } id=id||'chase'; }
    this.last.push(id); if(this.last.length>4) this.last.shift(); const R=this.by[id]; if(R.kind!=='mount'&&R.kind!=='director'&&!(id==='left'&&R.state!=='follow')) R.reset(C); this.sub=R; this.t=0; this.len=this.v.shot*(1+(C.rnd()-.5)*this.v.variety)*(id==='fallsTV'?1.6:1); this.cutNow=true; }
  event(t){ if(t==='spin') this.pending='left'; }
  update(dt,C){ this.t+=dt; const T=C.T, nearJump=T.lip>=0&&this.near(C,T.lip,25,130);
    if(this.pending){ this.choose(C,this.pending); this.pending=null; this.len=5; }
    else if(!this.sub) this.choose(C);
    else if(nearJump&&this.sub.id!=='left'){ if(this.by.left.state!=='dropped') this.by.left.reset(C); this.choose(C,'left'); this.len=6.5; }
    else if(this.t>this.len&&!(this.sub.id==='left'&&this.by.left.state!=='follow')) this.choose(C);
    const r=this.sub; this.pos=r.pos; this.f=r.f; this.u=r.u; this.fov=r.fov; this.interior=r.interior; this.label=r.name+(r.label?' · '+r.label:''); } }


/* the car camera rigs (v131): a part of the camera system; its own state (rigCur, rigs, rigEl, rigLabel, rigCtx, rigsReady, _rigSub, _joltSub) lives in the system, everything else is reached through the engine (this.G) */
Predator.part("camera",{fields:["rigCur", "rigs", "rigEl", "rigLabel", "rigCtx", "rigsReady", "_rigSub", "_joltSub"],methods:{
  rigsBuild(){ const K=this.G.car.K, list=[]; for(const m of grMountDefs(K)) list.push(new GRMount(m));
    list.push(new GRChase('chase','Chase','The standard third-person spring arm',{dist:6.2,h:1.9,lag:4.2,yawLag:3.5,ahead:3,fov:62,sf:9,shake:.4}),new GRChase('chaseFar','Far chase','Further back and higher, steadier',{dist:12.5,h:3.8,lag:2.6,yawLag:2.2,ahead:6,fov:52,sf:5,shake:.25}));
    list.push(new GRLoose(),new GRLeft(),new GRDrone(),new GRHeli(),new GROrbit(),new GRRail(),new GRTV(),new GRDolly(),new GRTop(),new GRFallsTV(),new GRFlyby());
    const by={}; list.forEach(r=>by[r.id]=r); const d=new GRDirector(by); list.unshift(d); by.director=d; this.rigs={list,by};
    const E=this.G.events; if(!this._rigSub){ this._rigSub=true; for(const [n,t] of [['vehicle.jump','jump'],['vehicle.land','land'],['vehicle.spin','spin'],['vehicle.spinEnd','spinEnd']]) E.on(n,()=>{ if(!this.rigs) return; for(const r of this.rigs.list) r.event(t); }); }
    this.G.rigsTrack(); this.rigCur=null; },
  rigsRemount(){ if(!this.rigs) return; for(const m of grMountDefs(this.G.car.K)){ const r=this.rigs.by[m[0]], fresh=new GRMount(m); r.def=fresh.def; r.params=fresh.params; Object.assign(r.v,fresh.def); } },
  /* the track furniture: the flying camera's rail, TV towers on the outside of the bends, the dolly beside the longest straight, and for each fall the road's closest point */
  rigsTrack(){ const T=this.G.trk; if(!T||!this.rigs) return; const n=T.n, w=k=>(k%n+n)%n; let cx=0, cz=0; for(let k=0;k<n;k++){ cx+=T.X[k]; cz+=T.Z[k]; } cx/=n; cz/=n;
    const side=k=>{ const a=T.yaw[k], lx=Math.cos(a), lz=-Math.sin(a); return (T.X[k]-cx)*lx+(T.Z[k]-cz)*lz>0?1:-1; };   /* +1: the car's left is the outside of the loop */
    T.railAt=s=>{ const k=w(Math.round(s/T.DS)), a=this.G.tYaw(s), sg=side(k), lx=Math.cos(a)*sg, lz=-Math.sin(a)*sg, x=this.G.tf(T.X,s)+lx*15, z=this.G.tf(T.Z,s)+lz*15, y=this.G.tf(T.Y,s)+7+4*Math.sin(s/95); return [x,Math.max(y,this.G.camGround([x,0,z])+4),z]; };
    T.tv=[]; const cnt=Math.max(5,Math.round(T.L/230)); for(let i=0;i<cnt;i++){ let k=Math.round(i*n/cnt); let bk=k, bv=0; for(let d=-25;d<=25;d++){ const q=w(k+d), c=Math.abs(T.kD[q]); if(c>bv){ bv=c; bk=q; } }   /* the tightest bend nearby */
      const a=T.yaw[bk], sg=-(Math.sign(T.kD[bk])||1), lx=Math.cos(a)*sg, lz=-Math.sin(a)*sg; let x=T.X[bk]+lx*24, z=T.Z[bk]+lz*24; if(this.G.waterAt(x,z)>this.G.hAt(x,z)){ x=T.X[bk]-lx*20; z=T.Z[bk]-lz*20; }
      T.tv.push({s:bk*T.DS,eye:[x,this.G.camGround([x,0,z])+9,z]}); } T.tv.sort((a,b)=>a.s-b.s);
    let bs=-1, bl=0; for(let k=0;k<n;k++){ let L=0; while(L<n&&Math.abs(T.kD[w(k+L)])<.004) L++; if(L>bl){ bl=L; bs=k; } }
    if(bl>30){ const k0=w(bs+4), k1=w(bs+bl-4), sg=-side(k0), a=T.yaw[k0], lx=Math.cos(a)*sg*5.6, lz=-Math.sin(a)*sg*5.6;   /* on the shoulder, clear of the plants */ T.dolly={s0:k0*T.DS,s1:(bs+bl-4)*T.DS,a:[T.X[k0]+lx,T.Y[k0],T.Z[k0]+lz],b:[T.X[k1]+lx,T.Y[k1],T.Z[k1]+lz]}; } else T.dolly=null;
    this.G.rigsFalls(); },
  rigsFalls(){ const T=this.G.trk; if(!T||!this.G.falls) return; for(const F of this.G.falls){ let bd=1e18, bk=0; for(let k=0;k<T.n;k++){ const d=(T.X[k]-F.base[0])**2+(T.Z[k]-F.base[2])**2; if(d<bd){ bd=d; bk=k; } }
      const away=[T.X[bk]-F.base[0],T.Z[bk]-F.base[2]], l=Math.hypot(away[0],away[1])||1; F.road=Math.sqrt(bd)<420?{s:bk*T.DS,p:[T.X[bk],T.Y[bk],T.Z[bk]],away:[away[0]/l,away[1]/l]}:null; } },
  camGround(p){ return Math.max(this.G.hAt(p[0],p[2]),this.G.waterAt(p[0],p[2]),this.G.baseWater?0:-1e9); },
  rigsUpdate(dt,P){ if(!this.G.carOn){ this.rigCur=null; return; } if(!this.rigs) this.G.rigsBuild(); const C=this.rigCtx||(this.rigCtx={}), S=this.G.carSim;
    Object.assign(C,{rnd:()=>geRnd(),sim:S,T:this.G.trk,t:this.G.time,falls:this.G.falls,shakeK:P.rigShake??1,jolt:Math.max(0,(C.jolt||0)-dt*2.5),rail:s=>this.G.trk.railAt(s),ground:p=>this.G.camGround(p),floor:(p,h)=>{ const g=this.G.camGround(p)+h; if(p[1]<g) p[1]=g; return p; }});
    if(!this._joltSub){ this._joltSub=true; this.G.events.on('vehicle.land',d=>{ if(this.rigCtx) this.rigCtx.jolt=Math.min(1.5,(d.impact||0)*.12); }); }
    this.G.carMats(); C.body=this.G.car.body; this.rigs.by.director.v.shot=P.shotLen??4.6;
    if(!this.rigsReady){ this.rigsReady=true; for(const r of this.rigs.list) if(r.kind!=='director') r.reset(C); }
    for(const r of this.rigs.list) if(r.kind!=='director') r.update(dt,C); const d=this.rigs.by.director; d.update(dt,C);
    const R=this.rigs.list[Math.max(0,GE_RIG_NAMES.indexOf(P.carRig))]||d; if(R!==this.rigCur){ if(R.kind!=='mount'&&R.kind!=='director') R.reset(C); this.rigCur=R; this.G.rigCutNow(R); }
    if(R.cutNow||(R===d&&d.cutNow)){ R.cutNow=false; d.cutNow=false; this.G.rigCutNow(R); } this.rigLabel=R.label||R.name;
    if(this.rigEl) this.G.rigUI(P); },
  rigCutNow(R){ this.G.taaCut=true; this.G.events.emit('camera.cut',{rig:R.id,label:R.label||R.name}); },
  rigNext(P,d){ const i=GE_RIG_NAMES.indexOf(P.carRig); P.carRig=GE_RIG_NAMES[((i<0?0:i)+d+GE_RIG_NAMES.length)%GE_RIG_NAMES.length]; if(typeof refresh==='function'){ refresh(['carRig']); save(); } },
  /* the on-screen switcher in the car cameras mode: tally, camera number and name, hint; previous, next, director, spin out, back to orbit */
  rigOverlay(on){ const old=document.getElementById('geRigUI'); if(old) old.remove(); this.rigEl=null; if(!on) return; const P=state.game_engine.fx;
    const root=document.createElement('div'); root.id='geRigUI'; root.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const pill='position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;background:rgba(14,15,18,.62);border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
    const head=document.createElement('div'); head.style.cssText=pill+'left:50%;top:58px;transform:translateX(-50%);padding:6px 14px 6px 10px;max-width:calc(100vw - 24px);pointer-events:none;white-space:nowrap';
    head.innerHTML='<span style="width:10px;height:10px;border-radius:50%;background:#ff3b30;box-shadow:0 0 8px #ff3b30;flex:none"></span><span data-n style="background:#ff3b30;border-radius:3px;padding:0 5px;font-variant-numeric:tabular-nums"></span><span data-t style="overflow:hidden;text-overflow:ellipsis"></span>';
    root.appendChild(head); const hint=document.createElement('div'); hint.style.cssText='position:absolute;left:50%;top:94px;transform:translateX(-50%);font:500 12px system-ui,sans-serif;color:rgba(255,255,255,.85);text-shadow:0 1px 3px rgba(0,0,0,.7);white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis'; root.appendChild(hint);
    const btn=(css,label,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.style.cssText=pill+'color:#fff;font:600 13px system-ui,sans-serif;'+css; b.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); fn(); }); root.appendChild(b); return b; };
    btn('left:14px;bottom:118px;width:52px;height:52px;','◀',()=>this.G.rigNext(P,-1)); btn('left:74px;bottom:118px;width:52px;height:52px;','▶',()=>this.G.rigNext(P,1));
    const dir=btn('right:14px;bottom:118px;height:46px;padding:0 16px;','Director',()=>{ P.carRig=GE_RIG_NAMES[0]; if(typeof refresh==='function'){ refresh(['carRig']); save(); } });
    btn('right:14px;bottom:172px;height:46px;padding:0 16px;','Spin out',()=>this.G.carSpin());
    btn('left:50%;top:14px;transform:translateX(-50%);padding:7px 14px;display:none;','Orbit camera',()=>{ P.camMode=GE_CAM[0]; this.G.playSync(P); if(typeof refresh==='function'){ refresh(['camMode']); save(); } });
    this.rigEl={root,n:head.querySelector('[data-n]'),t:head.querySelector('[data-t]'),hint,dir,key:''}; document.body.appendChild(root); },
  rigUI(P){ const E=this.rigEl, i=Math.max(0,GE_RIG_NAMES.indexOf(P.carRig)), R=this.rigCur, D=R&&R.kind==='director'?R.sub:R, k=i+'|'+(R?this.rigLabel:'')+'|'+(D?D.id:''); if(!R||k===E.key) return; E.key=k;
    E.n.textContent='CAM '+String(i+1).padStart(2,'0'); E.t.textContent=R.kind==='director'?'Director · '+this.rigLabel:this.rigLabel; E.hint.textContent=(D&&D.hint)||''; E.dir.style.background=R.kind==='director'?'rgba(255,59,48,.75)':'rgba(14,15,18,.62)'; },
  rigHud(){ const R=this.rigCur; return R?'car camera: '+(R.kind==='director'?'director → ':'')+this.rigLabel+' · '+Math.round(R.fov)+'°':''; },
}});
/* the engine's camera follows the live rig: playView reports a short camera distance round the car (detail levels, depth range); playCam places the eye, the aim and the roll */
{ const G=GameEngine, pv=G.playView, pc=G.playCam, ps=G.playSync, zm=G.zoom, ptr=G.pointer;
  G.playView=function(P){ if(P.camMode===GE_CAM[4]&&this.rigCur&&this.carOn){ const Q=Object.create(P), R=this.rigCur, C=this.carSim; Q.camDist=clamp(gr.len(gr.sub(R.pos,C.pos)),3,4000); Q.tx=C.pos[0]; Q.tz=C.pos[2]; Q.pitch=clamp(-Math.asin(clamp(R.f[1],-1,1))/GR_D2R,4,80); Q.fov=clamp(R.fov,3,120);
      this.zNear=R.kind==='mount'||R.interior?(R.interior?.06:.1):R.kind==='chase'||R.kind==='orbit'||R.kind==='game'?.25:null; return Q; } this.zNear=null; return pv.call(this,P); };
  G.playCam=function(P,eye,ta){ if(P.camMode===GE_CAM[4]&&this.rigCur&&this.carOn){ const R=this.rigCur; eye[0]=R.pos[0]; eye[1]=R.pos[1]; eye[2]=R.pos[2]; ta[0]=R.pos[0]+R.f[0]; ta[1]=R.pos[1]+R.f[1]; ta[2]=R.pos[2]+R.f[2]; this.camUp=R.u.slice(); this.rigFree=true; return; } this.rigFree=false; return pc.call(this,P,eye,ta); };
  G.playSync=function(P){ const car=P.camMode===GE_CAM[4]; if(car){ const Y=this.playInit(); if(Y.on){ Y.on=false; } if(Y.fly){ Y.fly=false; this.camUp=null; } if(Y.ui){ Y.ui=''; this.playUI(''); } if(!this.rigEl) this.rigOverlay(true); return; }
    if(this.rigEl) this.rigOverlay(false); this.camUp=null; return ps.call(this,P); };
  G.zoom=function(f,P){ if(P&&P.camMode===GE_CAM[4]&&this.rigCur&&this.rigCur.id==='orbit'){ this.rigCur.input(0,0,Math.log(1/f)); return null; } return zm.call(this,f,P); };
  G.pointer=function(e,P){ if(P&&P.camMode===GE_CAM[4]){ if(this.rigCur&&this.rigCur.id==='orbit'&&!e.first) this.rigCur.input(e.dx*900,-e.dy*400,0); return; } return ptr.call(this,e,P); }; }
/* signed in with the core: the car drives after the effects and before the player step; the rigs run after the player step; the car is its own pass after the
   world (into the scene buffer, with depth), its shadow goes into the near cascades from the shadow pass */
Predator.system('camera',{file:'ge_cams.js'});
Predator.step('vehicles','drive the car',function(dt,t,P){ this.carUpdate(dt,P); },95);
Predator.step('camera','car camera rigs',function(dt,t,P){ const on=P.camMode===GE_CAM[4]; if(on&&!this.rigEl) this.playSync(P); if(!on&&this.rigEl) this.rigOverlay(false); if(on) this.rigsUpdate(dt,P); else this.rigCur=null; },105);
Predator.busyIf('vehicles',function(P){ return this.carLoading?'loading the car':''; });
Predator.freshIf('vehicles',function(){ this.carSim=null; this.rigsReady=false; this.rigCur=null; });
Object.assign(GameEngine,{ passVehicles(X){ const {P,geoOn,fin,U,g}=X; if(!geoOn||!fin||!this.carOn) return; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); this.vehDraw(P,U,false); this.pm('car'); },
  passRigStat(X){ if(this.stat&&this.stat!==this._statX){ const ex=[this.carHud(),this.rigHud(),this.fallsHud(),this.seaHud?this.seaHud():'',this.boatHud?this.boatHud():''].filter(Boolean); if(ex.length) this.stat+=' || '+ex.join(' \u00b7 '); this._statX=this.stat; } } });
Predator.pass({fn:'passVehicles',sys:'vehicles',label:'car',reads:'P geoOn fin U g',makes:'',at:101});
Predator.pass({fn:'passRigStat',sys:'gui',label:null,reads:'',makes:'',at:165});
