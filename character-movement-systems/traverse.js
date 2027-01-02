// Climbing: find an edge ahead, choose a move for its height and depth, and warp the move so hands and feet meet the real edge.
// Keys are written in the edge's frame: s = distance past the edge, y = height above it. g = floor height below the edge.
const K=(t,ps,py,pp,sp,hd,L,R,fL,fR)=>({t,ps,py,pp,sp,hd,h:[L,R],f:[fL,fR]});
const TRAV={
  vault:{dur:.92,out:3,k:g=>[K(0,-.85,g+.92,.15,.08,-.1,null,null,[.1,-.62,g+.085,0],[.1,-1.2,g+.2,.9]),K(.2,-.5,.02,.55,.2,-.35,[.2,.05,.03],[.2,.05,.03],[.1,-.72,g+.22,1],[.1,-1.0,g+.42,1.1]),K(.42,-.05,.40,.85,.25,-.4,[.2,.1,.03],[.2,.1,.03],[.13,-.42,.02,1],[.13,-.5,.08,1.1]),
    K(.62,.42,.42,.35,.3,-.15,[.24,.12,.03],[.24,.12,.03],[.14,.3,.16,.4],[.14,.18,.2,.5]),K(.82,.9,.14,-.05,.15,0,null,null,[.1,1.18,g+.35,-.05],[.1,.75,g+.55,.6]),K(1,1.3,g+.86,.18,.08,-.05,null,null,[.1,1.42,g+.085,0],[.1,1.0,g+.2,.8])]},
  mantle:{dur:1.35,out:.9,k:g=>[K(0,-.6,g+.93,.1,.06,-.15,null,null,[.1,-.45,g+.085,0],[.1,-.8,g+.12,.4]),K(.16,-.42,Math.min(g+.86,-.28),.12,.05,-.35,[.21,.07,.03],[.21,.07,.03],[.1,-.42,g+.085,0],[.1,-.62,g+.14,.6]),K(.4,-.2,.2,.42,.12,-.35,[.21,.08,.03],[.21,.08,.03],[.11,-.3,-.5,1],[.11,-.36,-.68,1]),
    K(.6,.04,.4,.85,.25,-.45,[.21,.1,.03],[.21,.1,.03],[.15,.16,.1,.25],[.11,-.36,-.42,1.1]),K(.8,.3,.6,.55,.22,-.25,null,null,[.13,.36,.085,0],[.12,-.02,.18,.9]),K(1,.46,.94,.1,.05,-.05,null,null,[.1,.44,.085,0],[.1,.36,.085,0])]},
  climb:{dur:2.3,out:.6,k:g=>[K(0,-.6,g+.92,.05,.05,-.35,null,null,[.1,-.55,g+.085,0],[.1,-.75,g+.085,0]),K(.09,-.55,g+.68,.35,.12,-.55,null,null,[.1,-.55,g+.085,0],[.1,-.72,g+.085,.1]),K(.2,-.42,Math.max(-1.12,g+1.1),-.05,-.05,-.5,[.23,.0,-.04],[.23,.0,-.04],[.1,-.5,Math.max(-1.95,g+.3),.9],[.1,-.5,Math.max(-2.0,g+.25),.9]),
    K(.32,-.4,-.95,-.08,0,-.35,[.24,.05,.03],[.24,.05,.03],[.12,-.17,-1.62,-.75],[.12,-.17,-1.78,-.75]),K(.46,-.36,-.86,0,.02,-.35,[.24,.05,.03],[.24,.05,.03],[.12,-.17,-1.3,-.7],[.12,-.17,-1.62,-.75]),K(.64,-.31,-.32,.12,.05,-.3,[.23,.06,.03],[.23,.06,.03],[.12,-.17,-1.05,-.6],[.12,-.17,-.85,-.6]),K(.77,-.16,.22,.5,.15,-.35,[.22,.09,.03],[.22,.09,.03],[.12,-.28,-.5,1],[.12,-.3,-.62,1]),
    K(.86,.05,.42,.85,.25,-.4,[.21,.11,.03],[.21,.11,.03],[.15,.18,.1,.25],[.12,-.32,-.36,1.1]),K(.94,.3,.62,.5,.2,-.25,null,null,[.13,.36,.085,0],[.12,0,.18,.9]),K(1,.46,.94,.1,.05,-.05,null,null,[.1,.44,.085,0],[.1,.36,.085,0])]}};
const AUTH={vault:.85,mantle:1.05,climb:2.0}; // the edge height each move was made for

function probeEdge(c,dir,max){ // is there something to climb or duck under in front?
  const y0=c.pos.y,n=V(),o=V(c.pos.x,y0+.36,c.pos.z);let best=Infinity,bn=V();for(const h of[.3,.62,1.0]){const t=World.ray(o.setY(y0+h),dir,max,n);if(t<best&&Math.abs(n.y)<.3){best=t;bn.copy(n)}}
  if(best===Infinity){let t=World.ray(o.setY(y0+1.24),dir,max,n);if(t===Infinity)t=World.ray(o.setY(y0+1.5),dir,max,n);if(t<Infinity&&Math.abs(n.y)<.3){const u=V(c.pos.x+dir.x*(t+.1),y0+.6,c.pos.z+dir.z*(t+.1)),cl=World.ray(u,UP,1.2);return{under:true,d:t,n:n.clone(),clear:.6+cl}}return null}
  bn.y=0;bn.normalize();const f=bn.clone().negate();const x=c.pos.x+dir.x*best,z=c.pos.z+dir.z*best,top=World.ground(x+f.x*.08,z+f.z*.08,y0+2.75),h=top-y0;if(h<.43||h>2.65)return null;let dep=0;while(dep<1.4&&World.ground(x+f.x*(dep+.1),z+f.z*(dep+.1),top+.3)>top-.25)dep+=.1;
  if(World.ground(x+f.x*.3,z+f.z*.3,top+1.6)>top+.3)return null;return{d:best,h,dep,n:bn,E:V(x,top,z)}}

function keyPose(p,ks,u,E,f,warpY,hold){ // solve one instant of a move: pelvis, spine, then hands and feet by IK
  let i=0;while(i<ks.length-2&&u>ks[i+1].t)i++;const a=ks[i],b=ks[i+1],w=sat((u-a.t)/(b.t-a.t)),e=w*w*(3-2*w)*.7+w*.3,L=k=>lerp(a[k],b[k],e),yaw=Math.atan2(f.x,f.z);const side=V(1,0,0).applyQuaternion(ry(yaw));
  const W=(x,s,y)=>V(E.x+f.x*s+side.x*x,E.y+y+warpY,E.z+f.z*s+side.z*x);for(const q of p.lq)q.identity();p.rq.copy(ry(yaw));p.rp.copy(W(0,0,0));p.pp.set(0,L('py'),L('ps'));p.lq[0].copy(rx(L('pp')));p.lq[1].copy(rx(L('sp')));p.lq[2].copy(rx(L('sp')));p.lq[3].copy(rx(L('hd')*.6));p.lq[4].copy(rx(L('hd')*.6));
  armPose(p,1,.35,.18,.8,.1);armPose(p,-1,.35,.18,.8,.1);p.fk();const fw=V(0,0,1).applyQuaternion(p.wq[0]);
  for(const[k,m]of[[0,1],[1,-1]]){const s=m>0?'L':'R',fa=a.f[k],fb=b.f[k],q=fa.map((v,j)=>lerp(v,fb[j],e)),arc=.05*Math.sin(Math.PI*w)*(Math.hypot(fa[1]-fb[1],fa[2]-fb[2])>.12?1:0),T=W(m*q[0],q[1],q[2]+arc);if(hold)T.add(hold.f[k]);const g=World.ground(T.x,T.z,T.y+.12);T.y=Math.max(T.y,g+.08);
    p.ik(BI['thigh'+s],BI['shin'+s],BI['foot'+s],T,fw.clone().add(V(0,.35,0)).addScaledVector(side,m*.25),Z);p.setW(BI['foot'+s],p.rq.clone().multiply(rx(q[3])));p.lq[BI['toe'+s]].copy(rx(-clamp(q[3],0,.8)*.5));p.below(BI['foot'+s]);
    const ha=a.h[k],hb=b.h[k],hw=ha&&hb?1:hb?e:ha?1-e:0,h=ha&&hb?ha.map((v,j)=>lerp(v,hb[j],e)):ha||hb;if(h&&hw>.01){const H=W(m*h[0],h[1]-.05,h[2]+.015);if(hold)H.add(hold.h[k]);const uq=['uarm','farm','hand'].map(n=>p.wq[BI[n+s]].clone());p.ik(BI['uarm'+s],BI['farm'+s],BI['hand'+s],H,side.clone().multiplyScalar(m*.8).add(V(0,-.5,0)).addScaledVector(f,-.5),V(0,0,-1));
      p.setW(BI['hand'+s],p.wq[BI['hand'+s]].clone().slerp(palmQ(m,f.clone().addScaledVector(side,-m*.12).add(V(0,p.wp[BI['farm'+s]].y<H.y-.1?.5:-.05,0)),V(0,-1,0)),.9));if(hw<1)['uarm','farm','hand'].forEach((n,j)=>p.setW(BI[n+s],uq[j].slerp(p.wq[BI[n+s]].clone(),hw)))}}
  return p}

Object.assign(Dummy.prototype,{
  // called while moving: start a move when an obstacle is close enough
  tryTraverse(v,sp){if(!this.S.trav||this.air||this.st<.25)return false;const d=sp>.5?V(v.x/sp,0,v.z/sp):V(Math.sin(this.yaw),0,Math.cos(this.yaw));const e=probeEdge(this,d,2.3);if(!e)return false;const f=e.n.clone().negate();if(f.dot(d)<.75)return false;
    if(e.under){if(e.clear<1.75&&e.clear>.95&&MO.ready&&e.d<1.35&&sp>1.2){this.startAct('duck',f,{k:clamp((e.d+.18)/1.5,.7,1.2),speed:1.05});return true}return false}
    if(e.h<.78&&e.dep<.75){if(MO.ready&&sp>1.4){if(e.d<1.55){this.startAct('hop',f,{k:clamp((e.d+e.dep/2)/1.75,.6,1.15),h:e.h,speed:1.1});return true}return false}}
    const kind=e.h<1.2&&e.dep<.8?'vault':e.h<1.62?'mantle':'climb',at={vault:.72+sp*.06,mantle:.62,climb:.62}[kind];if(e.d>at+.05)return false;if(kind==='vault'&&sp<.8)return false;this.startTrav(kind,e,f);return true},
  startTrav(kind,e,f){this.tr={kind,E:e.E,f,h:e.h,T:TRAV[kind],k:TRAV[kind].k(this.S.warp?-e.h:-AUTH[kind]),warp:this.S.warp?0:AUTH[kind]-e.h,spd:this.S.travK||1};this.state='trav';this.st=0;this.ut=0;this.sw=.09;this.side=0;this.hv=0;this.hx=0},
  traversing(dt,inp){const t=this.tr,p=this.pose;const f=t.f;let u=this.st/(t.T.dur/t.spd);
    if(t.kind==='climb'&&this.S.hang&&!t.go){const hu=.32;if(u>=hu){u=hu;this.st=hu*t.T.dur/t.spd;if(this.hang(dt,inp))t.go=true}}
    if(u>=1){const y=World.ground(t.E.x+f.x*.45,t.E.z+f.z*.45,this.pos.y+3);this.endTrav(t);return}
    keyPose(p,t.k,u,t.E,f,t.warp,this.hold);if(this.hangW>.001&&t.kind==='climb'){this.hangW=damp(this.hangW,t.go||u<.3?0:1,6,dt)}
    this.pos.set(p.wp[0].x,World.ground(p.wp[0].x,p.wp[0].z,p.wp[0].y),p.wp[0].z);this.bodyY=this.pos.y;this.yaw=Math.atan2(f.x,f.z);this.blendIn(dt)},
  // hanging: hands walk along the edge, the body swings a little under them
  hang(dt,inp){const t=this.tr,side=V(1,0,0).applyQuaternion(ry(Math.atan2(t.f.x,t.f.z))),want=(inp.wx||0)*side.x+(inp.wz||0)*side.z,fwd=(inp.wx||0)*t.f.x+(inp.wz||0)*t.f.z;this.hold=this.hold||{h:[V(),V()],f:[V(),V()],n:0,t:1};const H=this.hold;let vx=Math.abs(want)>.25?Math.sign(want)*.5:0;
    if(vx){const x=t.E.x+side.x*vx*.9,z=t.E.z+side.z*vx*.9;if(World.ground(x+t.f.x*.1,z+t.f.z*.1,t.E.y+.3)<t.E.y-.1)vx=0}
    this.hv=damp(this.hv,vx,6,dt);t.E.addScaledVector(side,this.hv*dt);const d=side.clone().multiplyScalar(-this.hv*dt);for(const v of[...H.h,...H.f])v.add(d);H.t+=dt/.26;
    const order=[H.h[0],H.f[1],H.h[1],H.f[0]];if(H.t>=1&&(Math.abs(this.hv)>.1||order.some(v=>v.length()>.05))){H.n=(H.n+1)%4;H.t=0;H.a=order[H.n].clone();H.b=side.clone().multiplyScalar(this.hv*.32)}if(H.t<1&&H.a){order[H.n].copy(H.a).lerp(H.b,smooth(0,1,H.t));order[H.n].y=.07*Math.sin(Math.PI*H.t);order[H.n].addScaledVector(t.f,-.05*Math.sin(Math.PI*H.t));if(H.t>.98)order[H.n].y=0}
    if(inp.jump||fwd>.6&&Math.abs(want)<.4)return true;if(fwd<-.7){this.state='move';this.air=true;this.airT=0;this.vy=0;this.vel.set(-t.f.x*.8,0,-t.f.z*.8);this.pos.y=this.pose.wp[0].y-.95;this.bodyY=this.pos.y;this.hold=null;this.sw=.12;this.st=0}return false},
  endTrav(t){const p=this.pose,f=t.f;this.hold=null;this.pos.copy(p.wp[0]);this.pos.y=World.ground(this.pos.x,this.pos.z,p.wp[0].y+.2);if(p.wp[0].y-this.pos.y>1.35){this.air=true;this.airT=0;this.vy=0;this.pos.y=p.wp[0].y-.95}this.bodyY=this.pos.y;this.state='move';this.st=0;this.vel.set(f.x*t.T.out,0,f.z*t.T.out);this.yaw=Math.atan2(f.x,f.z);this.sw=.1;this.reseat()},
  // play a captured action from the current spot; k stretches its path, h lifts it over an obstacle
  startAct(tag,f,o={}){const c=MO.byTag[tag][0];this.ac={c,t:o.from||0,f:f.clone(),k:o.k||1,h:o.h||0,speed:o.speed||1,x:this.pos.x,z:this.pos.z,y:this.pos.y,tag};MO.pose(c.s+this.ac.t,0,this.tmp,true);const q=this.tmp.pp.clone().multiply(V(1,0,this.ac.k)).applyQuaternion(ry(Math.atan2(f.x,f.z)));this.ac.x-=q.x;this.ac.z-=q.z;this.state='act';this.st=0;this.sw=o.blend||.09},
  acting(dt){const a=this.ac,p=this.pose;a.t+=dt*30*a.speed;const n=a.c.len;if(a.t>=n-1.05){this.endAct();return}MO.pose(a.c.s+a.t,0,p,true);const yaw=Math.atan2(a.f.x,a.f.z);p.pp.z*=a.k;const u=a.t/n;if(a.tag==='hop')p.pp.y+=Math.max(0,a.h-.5)*Math.exp(-(((a.t-19)/7)**2));p.rq.copy(ry(yaw));p.rp.set(a.x,a.y,a.z);p.fk();
    const g=World.ground(p.wp[0].x,p.wp[0].z,a.y+.4);if(!/hop/.test(a.tag))a.y=damp(a.y,g,10,dt);this.pos.set(p.wp[0].x,a.y,p.wp[0].z);this.bodyY=a.y;this.blendIn(dt);this.floorFix(a.tag==='hop')},
  endAct(){const a=this.ac,p=this.pose,f=V(0,0,1).applyQuaternion(p.wq[0]);this.yaw=Math.atan2(f.x,f.z);const v=a.tag==='hop'||a.tag==='duck'?3.1:a.tag==='roll'?1.2:0;if(v)this.yaw=Math.atan2(a.f.x,a.f.z);this.pos.y=World.ground(this.pos.x,this.pos.z,a.y+.45);this.bodyY=this.pos.y;this.state='move';this.st=0;this.vel.copy(a.f).multiplyScalar(v);this.sw=.12;this.reseat()},
  reseat(){this.idle=Math.hypot(this.vel.x,this.vel.z)<.4;this.pv=0;this.climb=0;this.ox=this.oz=this.oy=0;this.acc.set(0,0,0);this.airW=0;this.bodyV=0;for(const f of this.f){const w=this.pose.wp[BI[f.m>0?'footL':'footR']];f.x=f.lx=w.x;f.z=f.lz=w.z;f.yaw=f.lyaw=this.yaw;f.y=f.py=World.ground(w.x,w.z,this.pos.y+.4);f.st=-1;f.lock=false;f.ex=f.ez=f.ey=0;f.nw=1}},
  // keep hands, knees and feet of a captured clip out of the real ground
  floorFix(feetOnly){const p=this.pose;for(const s of['L','R']){const m=s==='L'?1:-1;for(const[a,b,c,r,pole,rp]of[['thigh','shin','foot',.082,V(0,.2,1),Z],['uarm','farm','hand',.05,V(m*.5,.2,-.6),V(0,0,-1)]]){if(feetOnly&&c==='hand')continue;const w=p.wp[BI[c+s]],g=World.ground(w.x,w.z,w.y+.45)+(c==='foot'?r*Math.abs(V(0,1,0).applyQuaternion(p.wq[BI[c+s]]).y)+.02:r);if(w.y<g){const T=w.clone().setY(g),q=p.wq[BI[c+s]].clone(),k=p.wp[BI[b+s]].clone().sub(p.wp[BI[a+s]].clone().lerp(w,.5));if(k.length()<.03)k.copy(pole).applyQuaternion(p.wq[0]);p.ik(BI[a+s],BI[b+s],BI[c+s],T,k,rp);p.setW(BI[c+s],q)}}}},
});
