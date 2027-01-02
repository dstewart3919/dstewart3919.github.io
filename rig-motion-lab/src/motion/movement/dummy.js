// The character: controller -> clip -> layers -> physics blend -> secondary motion. Every layer has its own switch in S.
const LAYERS={flesh:0,muscle:0,fast:0,sway:0,slump:0,softK:1,musK:1,travK:1,mm:0,trav:1,warp:1,hang:0,roll:1,hurt:0,offR:.16,foot:1,predict:1,pelvis:1,lock:1,stair:1,orient:1,lean:1,land:1,getup:1,brace:1,hit:1,stumble:1,powered:0,limp:0,look:0,aim:0,recoil:1,wall:1,breath:1,cable:1,antenna:1,belly:0,squash:0,dq:1,step:0,flash:1,dents:1,outline:0,trail:0,
  stairT:.11,power:1,leanK:1,breathK:1,bellyK:1,fallAt:260,flashK:.22,stepHz:8,strength:.16,footSpeed:28,lookK:1};
const CUTID={uarmL:1,farmL:2,handL:3,thighL:4,shinL:5,footL:6,uarmR:11,farmR:12,handR:13,thighR:14,shinR:15,footR:16,head:7,belly:8};
class Tube{constructor(scene,n,r,mat){this.n=n;this.r=r;this.k=7;const g=this.g=new THREE.BufferGeometry(),V3=n*this.k;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(V3*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(V3*3),3));
    const ix=[];for(let i=0;i<n-1;i++)for(let j=0;j<this.k;j++){const a=i*this.k+j,b=i*this.k+(j+1)%this.k;ix.push(a,b,a+this.k,b,b+this.k,a+this.k)}g.setIndex(ix);this.m=new THREE.Mesh(g,mat);this.m.frustumCulled=false;this.m.castShadow=true;scene.add(this.m)}
  set(P){const p=this.g.attributes.position.array,q=this.g.attributes.normal.array;const s=V(.3,.1,1),t=V(),u=V();for(let i=0;i<this.n;i++){t.copy(P[Math.min(i+1,this.n-1)]).sub(P[Math.max(i-1,0)]).normalize();s.addScaledVector(t,-s.dot(t)).normalize();u.copy(t).cross(s);
      for(let j=0;j<this.k;j++){const a=j/this.k*6.2832,c=Math.cos(a),d=Math.sin(a),o=(i*this.k+j)*3;for(let e=0;e<3;e++){const nn=s.getComponent(e)*c+u.getComponent(e)*d;q[o+e]=nn;p[o+e]=P[i].getComponent(e)+nn*this.r}}}
    this.g.attributes.position.needsUpdate=this.g.attributes.normal.needsUpdate=true}}
function footGround(x,z,yaw,from,o){const s=Math.sin(yaw),c=Math.cos(yaw),b=World.ground(x+s*.135,z+c*.135,from,V()),h=World.ground(x-s*.055,z-c*.055,from,V()),n=V(),a=World.ground(x,z,from,n);
  const d=b-h;if(Math.abs(d)>.11||n.y>.9995&&Math.abs(d)<.002){o.y=Math.max(a,b,h);o.n.set(0,1,0)}else{o.y=Math.max(a,h+d*.29);const pitch=Math.atan2(d,.19),lat=n.x*c-n.z*s;o.n.set(-s*Math.sin(pitch)+c*lat*.8,1,-c*Math.sin(pitch)-s*lat*.8).normalize()}return o}
const tilt=n=>Qn().setFromUnitVectors(Y,n);
const CORD=13,CSEG=.07;

class Dummy{
  constructor(scene,geo,o={}){this.scene=scene;this.S={...LAYERS};this.u=skinUniforms();if(o.grey){this.u.uShell.value.set(0xc3c7ca);this.u.uRub.value.set(0x4a4f55)}
    this.pose=new Pose();this.tmp=new Pose();this.snap=new Pose();this.rag=new Ragdoll();this.pw=BODY.map(()=>0);this.mm=new Matcher();this.inert=new Inert();this.base=new Pose();this.base2=new Pose();this.nx=new Pose();this.fd=new FastDoll();this.mus=new Float32Array(12);this.u.uMus.value=this.mus;
    this.bones=BONES.map(()=>{const b=new THREE.Bone();b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b});this.inv=BONES.map(b=>new THREE.Matrix4().makeTranslation(-b.p.x,-b.p.y,-b.p.z));
    this.skel=new THREE.Skeleton(this.bones,this.inv);const mk=(mat,cast)=>{const m=new THREE.SkinnedMesh(geo,mat);m.bindMode='detached';m.bind(this.skel,new THREE.Matrix4());m.frustumCulled=false;m.castShadow=cast;m.receiveShadow=cast;scene.add(m);return m};
    this.mat=makeSkin(this.u);this.mesh=mk(this.mat,true);this.line=mk(makeFlat(this.u,o.grey?0x222222:0xe5341d,true),false);this.line.visible=false;this.geo=geo;this.low=!!o.low;
    this.att=new THREE.Group();scene.add(this.att);const att=this.att,rub=new THREE.MeshStandardMaterial({color:0x1d2024,roughness:.55}),yel=new THREE.MeshStandardMaterial({color:o.grey?0xaab0b5:0xf2b400,roughness:.4});
    this.cord=new Tube(att,CORD,.0125,rub);this.plug=new THREE.Mesh(new THREE.CapsuleGeometry(.024,.05,4,10),yel);this.plug.castShadow=true;att.add(this.plug);this.cp=Array.from({length:CORD},()=>V());this.cq=Array.from({length:CORD},()=>V());
    this.ant=[1,-1].map(m=>({m,t:new Tube(att,7,.0042,rub),b:new THREE.Mesh(new THREE.SphereGeometry(.0145,14,10),yel),x:V(),v:V()}));for(const a of this.ant){a.b.castShadow=true;att.add(a.b)}
    this.gun=makeLauncher(yel,rub);att.add(this.gun);
    this.ghosts=[];this.gi=0;this.gt=0;this.reset(0,0,0)}
  show(v){this.on=v;if(this.skin)this.skin.show(v);for(const o of[this.mesh,this.cord.m,this.plug,...this.ant.flatMap(a=>[a.t.m,a.b])])o.visible=v;this.line.visible=v&&!!this.S.outline;this.gun.visible=v&&(this.S.aim||this.S.carry)?true:false;if(this.skin){this.mesh.visible=false;this.cord.m.visible=this.plug.visible=false;for(const a of this.ant)a.t.m.visible=a.b.visible=false}if(!v)for(const g of this.ghosts)g.m.visible=false}
  reset(x,z,yaw){const y=World.ground(x,z,6);this.pos=V(x,y,z);this.bodyY=y;this.bodyV=0;this.vel=V();this.ext=V();this.yaw=yaw;this.vy=0;this.air=false;this.airW=0;this.phase=0;this.t=this.t||Math.random()*9;this.state='move';this.st=0;this.ox=this.oz=this.oy=0;this.mm.live=false;this.sw=0;this.inert.a=0;this.hold=null;this.hangW=0;this.wasMM=false;this.acc=V();this.pv=0;this.L=0;this.Lv=0;this.sq=0;this.sqv=0;this.hip=0;this.react=0;
    this.lookY=0;this.lookP=0;this.lookW=0;this.aimW=0;this.rec=0;this.recV=0;this.recP=0;this.recPv=0;this.pvel=V();this.climb=0;this.rag.live=false;this.rag.fresh=true;this.rag.ext=false;this.fd.live=false;this.crouch=0;if(this.fl)this.fl.first=true;this.rag.broken={};this.rag.grab=null;this.pw.fill(0);this.u.uCut.value.set(0,0,0,0);this.u.uCut2.value.set(0,0,0,0);this.ncut=0;this.idle=true;this.lk=0;this.still=0;
    for(const d of this.u.uDent.value)d.set(0,-9,0,0);this.dn=0;this.u.uFlash.value=0;this.belx=null;this.stepT=0;
    this.f=[1,-1].map(m=>{const p=V(m*.1,0,-.02).applyQuaternion(ry(yaw)).add(this.pos);return{m,x:p.x,z:p.z,yaw,lx:p.x,lz:p.z,lyaw:yaw,ex:0,ez:0,ey:0,lock:true,y,py:y,ly:y,n:V(0,1,0),gn:V(0,1,0),st:-1,fx:0,fz:0,fy:0,c:{},ank:V(),D:V()}});this.h=[1,-1].map(m=>({m,w:0,l:V(),n:V(1,0,0),st:1,from:V(),tgt:V()}));
    locomotion(this.pose,0,gaitParams(0),this.t);this.pose.rp.copy(this.pos);this.pose.rq.copy(ry(yaw));this.pose.fk();this.base.copy(this.pose);this.base2.copy(this.pose);this.cordReset();for(const a of this.ant){a.x.copy(this.antRest(a));a.v.set(0,0,0)}}
  cordReset(){for(let i=0;i<CORD;i++){this.pose.at(0,V(0,1.0-i*CSEG*.93,-.115-Math.min(.09,i*.03)),this.cp[i]);this.cq[i].copy(this.cp[i])}}
  antRest(a){return this.pose.at(BI.head,V(a.m*.075,1.955,-.06))}

  /* ---------- per-frame, before physics ---------- */
  pre(dt,inp){const S=this.S,p=this.pose;this.t+=dt;this.st+=dt;this.inp=inp;
    if(this.state==='down'){this.down(dt);return}
    if(this.state==='getup'){this.rising(dt);this.physics(dt);return}
    if(this.state==='trav'){this.traversing(dt,inp);this.physics(dt);return}if(this.state==='act'){this.acting(dt);this.physics(dt);return}
    // controller: a capsule that snaps straight up each step
    const w=V(inp.wx||0,0,inp.wz||0),sl=1-clamp(Math.abs(this.climb)*.32,0,.38);w.multiplyScalar(sl);if(S.sway&&w.lengthSq()>.05){const k=Math.sin(this.t*1.1)*.5+Math.sin(this.t*2.3)*.25,l=w.length();w.add(V(-w.z/l,0,w.x/l).multiplyScalar(k*l*.75))}const useMM=S.mm&&MO.ready&&!this.air&&this.airW<.4,ac=S.mm&&MO.ready?3.4:7;const old=this.vel.clone();this.vel.x=damp(this.vel.x,w.x,this.air?1:ac,dt);this.vel.z=damp(this.vel.z,w.z,this.air?1:ac,dt);
    this.ext.multiplyScalar(Math.exp(-3.2*dt));if(this.ext.length()<.12)this.ext.set(0,0,0);const v=this.vel.clone().add(this.ext),sp=Math.hypot(v.x,v.z);
    const a=this.vel.clone().sub(old).divideScalar(dt);this.acc.lerp(a,1-Math.exp(-9*dt));
    if(Math.hypot(w.x,w.z)>.3&&this.tryTraverse(v,sp)){this.state==='act'?this.acting(dt):this.traversing(dt,inp);this.physics(dt);return}
    const yawWas=this.yaw,wantYaw=inp.face!=null?inp.face:(Math.hypot(w.x,w.z)>.1?Math.atan2(w.x,w.z):this.yaw);this.yaw=wrapPi(this.yaw+clamp(wrapPi(wantYaw-this.yaw)*(1-Math.exp(-7*dt)),-4.6*dt,4.6*dt));
    if(inp.jump&&!this.air){this.vy=4.3;this.air=true;this.airT=0}
    this.pos.x+=v.x*dt;this.pos.z+=v.z*dt;this.collide();
    const g=Math.max(World.ground(this.pos.x,this.pos.z,this.pos.y+.42),World.ground(this.pos.x+v.x*.07,this.pos.z+v.z*.07,this.pos.y+.42)),y0=this.pos.y;
    if(this.air){this.airT+=dt;this.vy-=9.81*dt;this.pos.y+=this.vy*dt;if(this.vy<0&&this.pos.y<=g){const imp=-this.vy;this.pos.y=g;this.air=false;this.vy=0;this.landed(imp)}}
    else if(g<this.pos.y-.4){this.air=true;this.airT=0;this.vy=0}else this.pos.y=g;
    if(this.state!=='move'){return}
    this.climb=damp(this.climb,this.air?0:(this.pos.y-y0)/dt/Math.max(.4,sp)*(sp>.1?1:0)*1.6,5,dt);
    // stair offset: the visible body trails the capsule on a critically damped spring
    if(S.stair&&!this.air){const o=1/Math.max(.02,S.stairT*.55),d=this.bodyY-this.pos.y,e=Math.exp(-o*dt),k=(this.bodyV+o*d)*dt;this.bodyV=(this.bodyV-o*k)*e;this.bodyY=this.pos.y+clamp((d+k)*e,-.5,.5)}
    else{this.bodyV=0;this.bodyY=S.stair?damp(this.bodyY,this.pos.y,30,dt):this.pos.y}
    // landing springs
    this.Lv+=(-85*this.L-11*this.Lv)*dt;this.L=clamp(this.L+this.Lv*dt,-.42,.08);this.sqv+=(-420*this.sq-11*this.sqv)*dt;this.sq=clamp(this.sq+this.sqv*dt,-.42,.3);
    // 1. clip
    const G=this.g=gaitParams(sp);if(this.clipV&&!S.lock)G.reach*=this.clipV;if(sp>.06)this.phase=(this.phase+dt/G.T)%1;p.rp.set(this.pos.x,this.bodyY,this.pos.z);p.rq.copy(ry(this.yaw));
    if(useMM){const iq=ry(-this.yaw),lv=v.clone().applyQuaternion(iq),lg=w.clone().add(this.ext).applyQuaternion(iq);if(this.mm.step(dt,lv,lg,ac,wrapPi(wantYaw-this.yaw),S.hurt?'hurt':'mm'))this.sw=.11;
      const d=this.mm.delta(dt),dw=V(d.x,0,d.z).applyQuaternion(ry(this.yaw+this.oy)),k=Math.exp(-2.6*dt);this.ox=(this.ox+dw.x-v.x*dt)*k;this.oz=(this.oz+dw.z-v.z*dt)*k;this.oy=clamp((this.oy+d.yaw-wrapPi(this.yaw-yawWas))*k,-.35,.35);const ol=Math.hypot(this.ox,this.oz);if(ol>S.offR){this.ox*=S.offR/ol;this.oz*=S.offR/ol}
      p.rp.x+=this.ox;p.rp.z+=this.oz;p.rq.copy(ry(this.yaw+this.oy));MO.pose(this.mm.f,this.mm.m,p)}else{this.ox*=.9;this.oz*=.9;this.oy*=.9;locomotion(p,this.phase,G,this.t)}
    if(useMM!==this.wasMM){this.wasMM=useMM;this.sw=this.sw||.12;if(useMM)for(const f of this.f){f.lock=false;f.ex=f.ez=0}}
    this.airW=damp(this.airW,this.air?1:0,this.air?9:16,dt);if(this.airW>.01){airPose(this.tmp,this.vy,this.t);for(let i=0;i<NB;i++)p.lq[i].slerp(this.tmp.lq[i],this.airW);p.pp.lerp(this.tmp.pp,this.airW)}
    p.fk();let nx=null;if(this.sw&&useMM){nx=this.nx;nx.rq.copy(p.rq);nx.rp.copy(p.rp).add(V(v.x*dt,0,v.z*dt));MO.pose(Math.min(this.mm.f+dt*30,this.mm.clip().e-1.01),this.mm.m,nx);nx.fk()}this.blendIn(dt,nx);
    // 2. additive layers
    const dl=sp>.08?wrapPi(Math.atan2(v.x,v.z)-this.yaw):0;let hy=dl;if(Math.abs(hy)>1.75)hy=wrapPi(hy+Math.PI);this.hip=damp(this.hip,S.orient&&!useMM?clamp(hy,-1.15,1.15)*G.go:0,9,dt);
    if(Math.abs(this.hip)>.003){p.lq[0].premultiply(ry(this.hip));p.lq[1].premultiply(ry(-this.hip*.5));p.lq[2].premultiply(ry(-this.hip*.42))}
    if(S.lean){const A=this.acc.clone().applyQuaternion(p.rq.clone().invert()),l=Math.hypot(A.x,A.z),an=clamp(l*.034*S.leanK*(useMM?.3:1),0,.34);if(l>.05){const ax=V(A.z,0,-A.x).normalize(),q=axq(ax,an);p.lq[0].premultiply(q);p.pp.applyQuaternion(q);p.lq[3].premultiply(axq(ax,-an*.7))}
      const c=clamp(this.climb*.22,-.1,.22);p.lq[1].multiply(rx(c*.6));p.lq[2].multiply(rx(c*.5));p.lq[3].multiply(rx(-c*.8))}
    if(S.breath){const b=Math.sin(this.t*1.9)*S.breathK*(1+.6*G.go);p.lq[1].multiply(rx(.012*b));p.lq[2].multiply(rx(-.022*b));p.lq[3].multiply(rx(.014*b));for(const[s,m]of[['L',1],['R',-1]])p.lq[BI['clav'+s]].multiply(rz(m*.03*b))}
    if(S.sway){const t=this.t,a=Math.sin(t*1.3)+.6*Math.sin(t*2.17+1),b=Math.sin(t*1.07+2)+.5*Math.sin(t*2.6);p.lq[0].multiply(rz(.05*a));p.lq[1].multiply(rz(.1*a)).multiply(rx(.07*b+.05));p.lq[2].multiply(rz(-.05*a)).multiply(rx(.06*b));p.lq[3].multiply(rz(-.12*b)).multiply(rx(.12+.1*a))}if(S.slump){p.lq[1].multiply(rx(.16));p.lq[2].multiply(rx(.2));p.lq[3].multiply(rx(.28))}
    const LL=(S.land?this.L:0)-(this.crouch||0);if(LL<0){p.lq[0].multiply(rx(-LL*.9));p.lq[1].multiply(rx(-LL*1.1));p.lq[3].multiply(rx(LL*1.2))}
    p.fk();this.look(dt,inp);this.aimBody(dt,inp);
    // 3. feet, pelvis, legs
    if(useMM)this.feetMM(dt);else this.feet(dt,G,dl,sp,v);this.legs(dt,G,useMM);
    // 4. hands
    this.aimHands(dt);this.wallHands(dt,v);
    this.physics(dt)}
  blendIn(dt,next){const p=this.pose;if(this.sw){this.inert.begin(this.base,this.base2,p,next,dt,this.sw);this.sw=0}if(this.inert.a)this.inert.apply(p,dt);const b=this.base2;this.base2=this.base;this.base=b.copy(p)}
  landed(imp){const vs=Math.hypot(this.vel.x,this.vel.z);if(this.S.roll&&MO.ready&&imp>4.7&&imp<10.5&&vs>.9){this.startAct('roll',this.vel.clone().setY(0).normalize(),{from:15,blend:.13,speed:1.15});return}this.Lv-=imp*.6;this.sqv-=imp*1.9;if(imp>7.2)this.fall()}
  collide(){const r=.24,P=this.pos;for(const b of World.boxes){if(!b.flat||b.max.y<P.y+.43||b.min.y>P.y+1.6||P.x<b.min.x-r||P.x>b.max.x+r||P.z<b.min.z-r||P.z>b.max.z+r)continue;const l=P.clone().sub(b.c).applyQuaternion(b.iq),cx=clamp(l.x,-b.h.x,b.h.x),cz=clamp(l.z,-b.h.z,b.h.z),dx=l.x-cx,dz=l.z-cz,d=Math.hypot(dx,dz);
      if(d>r)continue;const o=V();if(d>1e-4)o.set(dx/d*(r-d),0,dz/d*(r-d));else{const ex=b.h.x-Math.abs(l.x),ez=b.h.z-Math.abs(l.z);ex<ez?o.set((ex+r)*Math.sign(l.x),0,0):o.set(0,0,(ez+r)*Math.sign(l.z))}P.add(o.applyQuaternion(b.q))}
    P.x=clamp(P.x,-22.5,22.5);P.z=clamp(P.z,-22.5,22.5)}
  look(dt,inp){const S=this.S,p=this.pose,T=inp.lookAt;let w=0,yw=0,pt=0;if(S.look&&T){const d=T.clone().sub(p.wp[BI.head]).applyQuaternion(p.rq.clone().invert());yw=Math.atan2(d.x,d.z);pt=-Math.atan2(d.y,Math.hypot(d.x,d.z));w=smooth(2.6,1.9,Math.abs(yw));yw=clamp(yw,-1.45,1.45)*S.lookK;pt=clamp(pt,-.8,.7)*S.lookK}
    this.lookW=damp(this.lookW,w,5,dt);this.lookY=damp(this.lookY,yw,8,dt);this.lookP=damp(this.lookP,pt,8,dt);if(this.lookW<.01)return;const lat=X.clone().applyQuaternion(p.rq);
    for(const[i,k,q]of[[2,.22,.12],[3,.33,.4],[4,.4,.48]]){p.turn(i,ry(this.lookY*k*this.lookW));p.turn(i,axq(lat.clone().applyQuaternion(ry(this.lookY*.8)),this.lookP*q*this.lookW))}}
  aimBody(dt,inp){const S=this.S,p=this.pose,on=S.aim||S.carry;this.aimW=damp(this.aimW,on?1:0,10,dt);this.rec=clamp(this.rec+this.recV*dt,-.05,.16);this.recV+=(-620*this.rec-30*this.recV)*dt;this.recP+=this.recPv*dt;this.recPv+=(-380*this.recP-22*this.recPv)*dt;
    if(this.aimW<.01){this.gun.visible=false;return}this.gun.visible=this.on;const piv=p.wp[2].clone().add(V(-.1,.13,.05).applyQuaternion(p.rq)),dir=V(0,0,1).applyQuaternion(p.rq);if(S.aim&&inp.aimAt)dir.copy(inp.aimAt).sub(piv).normalize();
    const l=dir.clone().applyQuaternion(p.rq.clone().invert()),yw=clamp(Math.atan2(l.x,l.z),-1.6,1.6),pt=clamp(Math.asin(clamp(l.y,-1,1)),-1,1.1);this.ay=damp(this.ay||0,yw,14,dt);this.ap=damp(this.ap||0,pt,14,dt);
    const k=this.aimW,q0=p.rq.clone().multiply(ry(this.ay*.72-.32));const cur=V(0,0,1).applyQuaternion(p.wq[2]),want=V(0,0,1).applyQuaternion(q0),dy=wrapPi(Math.atan2(want.x,want.z)-Math.atan2(cur.x,cur.z));p.turn(1,ry(dy*.4*k));p.turn(2,ry(dy*.6*k));const lat=X.clone().applyQuaternion(p.rq).applyQuaternion(ry(this.ay));p.turn(1,axq(lat,-this.ap*.18*k));p.turn(2,axq(lat,(-this.ap*.3-this.recP*.25)*k));
    const hf=V(0,0,1).applyQuaternion(p.wq[4]);p.turn(3,ry(wrapPi(this.yaw+this.ay-Math.atan2(hf.x,hf.z))*.5*k));const h2=V(0,0,1).applyQuaternion(p.wq[4]);p.turn(4,ry(wrapPi(this.yaw+this.ay-Math.atan2(h2.x,h2.z))*k));p.turn(4,axq(lat,-this.ap*.5*k));p.turn(4,rz(0));}
  aimHands(dt){if(this.aimW<.01)return;const S=this.S,p=this.pose,G=this.gun,q=p.rq.clone().multiply(ry(this.ay)).multiply(rx(-this.ap-this.recP));const sh=p.wp[BI.uarmR],piv=sh.clone().add(V(.085,.045,.24-this.rec).applyQuaternion(q));
    G.position.copy(piv);G.quaternion.copy(q);G.updateMatrixWorld();const f=V(0,0,1).applyQuaternion(q),u=V(0,1,0).applyQuaternion(q),r=V(1,0,0).applyQuaternion(q);this.muz=piv.clone().addScaledVector(f,.5);this.adir=f;
    const put=(s,off,dir,nrm,pole)=>{const m=s==='L'?1:-1,T=off.clone().applyQuaternion(q).add(piv);const W=p.wp[BI['hand'+s]].clone().lerp(T,this.aimW);p.ik(BI['uarm'+s],BI['farm'+s],BI['hand'+s],W,pole,V(0,0,-1));p.setW(BI['hand'+s],p.wq[BI['hand'+s]].clone().slerp(palmQ(m,dir,nrm),this.aimW))};
    put('R',V(-.022,-.095,-.075),f.clone().addScaledVector(u,.35),r,V(-.5,-1,-.2).applyQuaternion(p.rq));
    if(S.aim)put('L',V(.035,-.075,.2),f.clone().multiplyScalar(.75).addScaledVector(r,-.55).addScaledVector(u,.1),u,V(.35,-1,0).applyQuaternion(p.rq))}
  fire(){if(!this.muz)return null;if(this.S.recoil){this.recV+=3.4;this.recPv+=3.6+Math.random()*.9}return{p:this.muz.clone(),d:this.adir.clone()}}
  wallHands(dt,v){const S=this.S,p=this.pose;for(const h of this.h){const s=h.m>0?'L':'R';let on=false;if(S.wall&&!this.air&&this.aimW<.2){const o=p.wp[BI['uarm'+s]].clone(),d=V(h.m,0,.12).applyQuaternion(p.rq).normalize(),n=V();o.y-=.06;const t=World.ray(o,d,.62,n);
        if(t<.62&&Math.abs(n.y)<.3){on=true;const des=o.clone().addScaledVector(d,t).add(V(v.x,0,v.z).multiplyScalar(.17));des.addScaledVector(n,-(des.clone().sub(o.clone().addScaledVector(d,t)).dot(n)));if(h.w<.02||h.st>=1&&h.l.distanceTo(des)>.36){h.from.copy(h.w<.02?p.wp[BI['hand'+s]]:h.l);h.st=0;h.l.copy(des);if(h.w<.02)h.from.copy(des)}h.n.copy(n)}}
      h.w=damp(h.w,on?1:0,on?8:7,dt);h.st=Math.min(1,h.st+dt/.32);if(h.w<.02)continue;const e=smooth(0,1,h.st),T=h.from.clone().lerp(h.l,e).addScaledVector(h.n,.042+.07*Math.sin(Math.PI*e));h.tgt.copy(T);const W=p.wp[BI['hand'+s]].clone().lerp(T,h.w);
      p.ik(BI['uarm'+s],BI['farm'+s],BI['hand'+s],W,V(h.m*.35,-1,-.45).applyQuaternion(p.rq),V(0,0,-1));const fd=V(0,.75,.65).applyQuaternion(p.rq);fd.addScaledVector(h.n,-fd.dot(h.n)+.1);p.setW(BI['hand'+s],p.wq[BI['hand'+s]].clone().slerp(palmQ(h.m,fd,h.n.clone().negate()),h.w))}}

  feet(dt,G,dl,sp,v){const S=this.S,p=this.pose,moving=G.go>(this.idle?.42:.3);if(moving&&this.idle){this.idle=false;for(const f of this.f){f.lock=false;f.nw=1}}else if(!moving&&!this.idle){this.idle=true;for(const f of this.f){f.lx=f.x;f.lz=f.z;f.lyaw=f.yaw;f.lock=true;f.st=-1;f.py=f.y}}
    this.lk=damp(this.lk,this.idle?0:1,14,dt);const from=this.pos.y+.62,pf=Math.cos(wrapPi(dl-this.hip)),fy=this.yaw+this.hip;
    for(const f of this.f){const m=f.m,ph=(this.phase+(m>0?0:.5))%1,c=footCycle(ph,G,f.c),lat=m*lerp(.1,lerp(.078,.05,G.r),G.go);
      const L=V(lat,0,-.02).applyQuaternion(ry(this.hip)),D=f.D.set(L.x+Math.sin(dl)*c.z*G.go,0,L.z+Math.cos(dl)*c.z*G.go).applyQuaternion(p.rq).add(this.pos);let hh=c.h*this.lk,pi=c.pitch*this.lk*(pf>=0?pf:.38*pf),stw=c.stance?1:0;
      if(this.idle)hh=pi=0;
      if(!S.lock){f.x=D.x;f.z=D.z;f.yaw=fy;f.lock=c.stance;f.lx=D.x;f.lz=D.z;f.st=-1}
      else if(this.idle){const o=this.f[m>0?1:0],er=Math.hypot(f.lx-D.x,f.lz-D.z),ye=Math.abs(wrapPi(f.lyaw-this.yaw));if(f.st<0&&o.st<0&&!this.air&&(er>.11||ye>.45)&&er*1+ye*.3>=Math.hypot(o.lx-o.D.x,o.lz-o.D.z)*.8){f.st=0;f.fx=f.lx;f.fz=f.lz;f.fy=f.lyaw;f.p0=f.py}
        if(f.st>=0){f.st+=dt/.3;const e=smooth(0,1,f.st);f.lx=lerp(f.fx,D.x,e);f.lz=lerp(f.fz,D.z,e);f.lyaw=f.fy+wrapPi(this.yaw-f.fy)*e;hh=.075*Math.sin(Math.PI*sat(f.st));if(f.st>=1)f.st=-1}
        if(this.air){f.lx=D.x;f.lz=D.z;f.lyaw=fy}f.x=f.lx;f.z=f.lz;f.yaw=f.lyaw}
      else{if(f.nw){f.ex=f.x-D.x;f.ez=f.z-D.z;f.ey=wrapPi(f.yaw-fy);f.nw=0;if(c.stance){f.lock=true;f.lx=f.x;f.lz=f.z;f.lyaw=f.yaw}}
        if(c.stance){if(!f.lock){f.lock=true;f.lx=D.x+f.ex*.2;f.lz=D.z+f.ez*.2;f.lyaw=fy}let dx=f.lx-D.x,dz=f.lz-D.z,d=Math.hypot(dx,dz),mx=.16+.03*sp;if(d>mx){f.lx=D.x+dx/d*mx;f.lz=D.z+dz/d*mx}const y=wrapPi(f.lyaw-fy);if(Math.abs(y)>.55)f.lyaw=fy+Math.sign(y)*.55;f.x=f.lx;f.z=f.lz;f.yaw=f.lyaw;f.ex=f.x-D.x;f.ez=f.z-D.z;f.ey=wrapPi(f.yaw-fy)}
        else{f.lock=false;const e=1-smooth(0,.8,c.s);f.x=D.x+f.ex*e;f.z=D.z+f.ez*e;f.yaw=fy+f.ey*e}}
      // ground under the foot, or where it is about to land
      if(S.foot&&!this.air){const swing=this.idle?f.st>=0:!c.stance,s=this.idle?sat(f.st):c.s;const cur=footGround(f.x,f.z,f.yaw,from,FG1);
        if(!swing){f.py=cur.y;f.gn.copy(cur.n);f.y=damp(f.y,cur.y,34,dt)}
        else if(S.predict){let lx,lz;if(this.idle){lx=f.D.x;lz=f.D.z}else{const rem=(1-s)*(1-G.duty)*G.T,q=V(L.x+Math.sin(dl)*G.reach*.5,0,L.z+Math.cos(dl)*G.reach*.5).applyQuaternion(p.rq);lx=this.pos.x+v.x*rem+q.x;lz=this.pos.z+v.z*rem+q.z}
          const ld=footGround(lx,lz,fy,from,FG2);f.tx=lx;f.tz=lz;f.ly=ld.y;const up=f.ly>f.py+.03;let y=lerp(f.py,f.ly,smooth(up?0:.25,up?.62:.95,s));y=Math.max(y,cur.y+.03*Math.sin(Math.PI*s)-hh*.9);f.y=damp(f.y,y,30,dt);f.gn.lerp(ld.n,1-Math.exp(-12*dt)).normalize()}
        else{f.y=damp(f.y,cur.y,15,dt);f.gn.copy(cur.n)}}
      else{f.y=S.foot?damp(f.y,this.bodyY,20,dt):this.bodyY;f.py=f.y;f.gn.set(0,1,0)}
      if(this.airW>.01){hh=lerp(hh,.2+.12*(m>0?1:0)*smooth(-2,2,this.vy)-(this.vy<-1?.1:0),this.airW);const a=V(m*.11,0,m>0?.13:-.2).applyQuaternion(p.rq);f.x=lerp(f.x,this.pos.x+a.x,this.airW);f.z=lerp(f.z,this.pos.z+a.z,this.airW);pi=lerp(pi,m>0?.35:.75,this.airW)}
      f.n.lerp(f.gn,1-Math.exp(-20*dt)).normalize();const tq=tilt(f.n),yq=ry(f.yaw),ro=roll(pi,V());f.q=tq.clone().multiply(yq).multiply(rx(pi));f.ank.set(f.x,f.y,f.z).addScaledVector(f.n,ANK+hh).add(ro.applyQuaternion(yq).applyQuaternion(tq));f.toe=-Math.max(0,pi)*(c.stance?1:(1-c.s)**2)*(1-this.airW)}
  }
  // captured motion already has good feet: keep its contacts, pin them, and move them onto the real ground
  feetMM(dt){const S=this.S,p=this.pose,bits=MO.contact(this.mm.f,this.mm.m),from=this.pos.y+.62;this.idle=false;this.lk=1;for(const f of this.f){const s=f.m>0?'L':'R',i=BI['foot'+s],w=p.wp[i],q=p.wq[i].clone(),con=!!(bits&(f.m>0?1:2)),fw=V(0,0,1).applyQuaternion(q),yw=Math.atan2(fw.x,fw.z);let X=w.x,Z0=w.z;const bl=BALL.clone().applyQuaternion(q),bx=w.x+bl.x,bz=w.z+bl.z;
      if(S.lock){if(con){if(!f.lock){f.lock=true;f.lx=bx+(f.ex||0);f.lz=bz+(f.ez||0)}let dx=f.lx-bx,dz=f.lz-bz,d=Math.hypot(dx,dz);if(d>.24){f.lx=bx+dx/d*.24;f.lz=bz+dz/d*.24}f.ex=f.lx-bx;f.ez=f.lz-bz}else{f.lock=false;const k=Math.exp(-10*dt);f.ex=(f.ex||0)*k;f.ez=(f.ez||0)*k}X+=f.ex;Z0+=f.ez}
      f.x=X;f.z=Z0;f.yaw=yw;f.c.stance=con;const cur=footGround(X,Z0,yw,from,FG1);let y=this.bodyY;if(S.foot){if(con){f.py=cur.y;f.gn.copy(cur.n);y=cur.y;f.y=damp(f.y,y,26,dt)}else if(S.predict){const l=this.mm.landing(f.m),L=V(l.x,0,l.z).applyQuaternion(p.rq).add(p.rp);f.tx=L.x;f.tz=L.z;const g=footGround(L.x,L.z,yw,from,FG2);f.ly=g.y;f.c.s=l.s;const up=g.y>f.py+.03;y=lerp(f.py,g.y,smooth(up?0:.25,up?.62:.95,l.s));const lift=w.y-p.rp.y-ANK;y=Math.max(y,cur.y+.02-lift*.9);f.gn.lerp(g.n,1-Math.exp(-12*dt)).normalize();f.y=damp(f.y,y,26,dt)}else{f.gn.copy(cur.n);f.y=damp(f.y,cur.y,15,dt)}}else{f.y=y;f.gn.set(0,1,0)}
      f.n.lerp(f.gn,1-Math.exp(-20*dt)).normalize();const tq=tilt(f.n);f.q=tq.clone().multiply(q);const kn=p.wp[BI['shin'+s]].clone().sub(p.wp[BI['thigh'+s]].clone().lerp(w,.5));f.pole=kn.length()>.015?kn.normalize().multiplyScalar(2):null;const low=w.y-p.rp.y,flat=Math.max(ANK-.02,low);f.ank.set(X,f.y+flat,Z0)}}
  legs(dt,G,mm){const S=this.S,p=this.pose;
    // pelvis drop: lower the hips only as far as the lowest leg needs
    let need=0;const lift=(S.land?this.L:0)-(this.crouch||0);if(S.pelvis)for(const f of this.f){const hp=p.wp[BI[f.m>0?'thighL':'thighR']],d2=(hp.x-f.ank.x)**2+(hp.z-f.ank.z)**2,r=(LEG*.994)**2-d2,mx=f.ank.y+Math.sqrt(Math.max(.02,r))-hp.y;need=Math.min(need,mx+(f.c.stance||this.idle?0:.05))}
    this.pv=damp(this.pv,clamp(need,-.5,0),need<this.pv?20:9,dt);p.shift(V(0,this.pv+lift,0));
    for(const f of this.f){const s=f.m>0?'L':'R',po=mm&&f.pole?f.pole.add(V(0,0,.25).applyQuaternion(p.wq[0])):V(0,0,1).applyQuaternion(p.wq[0]).multiplyScalar(.6).add(V(Math.sin(f.yaw),0,Math.cos(f.yaw))).add(V(f.m*.12,0,0).applyQuaternion(p.rq));p.ik(BI['thigh'+s],BI['shin'+s],BI['foot'+s],f.ank,po,Z);p.setW(BI['foot'+s],f.q);if(!mm)p.lq[BI['toe'+s]].copy(rx(f.toe));p.below(BI['foot'+s])}}

  /* ---------- physics states ---------- */
  physics(dt){const S=this.S,R=this.rag,dyn=new Array(NBO).fill(false),str=new Array(NBO).fill(0);R.root=0;if(this.react>0)this.react-=dt;
    if(S.powered&&this.state==='move'){dyn.fill(true);str.fill(1.1*S.power);R.root=S.power;R.rk[0]=R.rk[1]=R.rk[2]=1;if(this.prof){const v=this.prof;for(let i=0;i<NBO;i++)str[i]*=v[REG.indexOf(REGOF[i])];R.rk[0]=Math.min(1.2,.35+v[1]);R.rk[1]=Math.min(1.5,v[4]);R.rk[2]=Math.min(1.5,v[5]);if(v[1]+v[4]+v[5]<.12)this.fall()}}
    if(this.react>0&&this.state==='move'){const k=lerp(1.6,.22,sat(this.react/.75));for(const n of['belly','chest','head','uarmL','farmL','handL','uarmR','farmR','handR']){dyn[BO[n]]=true;str[BO[n]]=S.powered?Math.min(str[BO[n]],k):k}}
    if(S.limp&&this.state==='move')for(const n of['uarmR','farmR','handR']){dyn[BO[n]]=true;str[BO[n]]=0}
    this.pose.fkDirty=0;R.poseTargets(this.pose);let any=false;for(let i=0;i<NBO;i++){this.pw[i]=dyn[i]?Math.min(1,this.pw[i]+dt/.05):Math.max(0,this.pw[i]-dt/.28);any=any||dyn[i]||this.pw[i]>0;R.b[i].kin=!dyn[i];R.b[i].str=str[i]}
    if(any&&!R.live){for(const b of R.b)if(b.sx.distanceToSquared(b.tx)>.25){b.sx.copy(b.tx);b.sq.copy(b.tq)}R.start(dt)}else if(!any)R.live=false;
    if(S.powered&&R.live&&this.state==='move'&&this.pw[0]>=1&&R.b[0].x.distanceTo(R.b[0].tx)>.42)this.fall()}
  hurl(vx,vy,vz,j=40){this.fall();if(this.rag.ext){for(let i=0;i<this.fd.o.length;i++)this.fd.o[i].addScaledVector(t1.set(vx,vy,vz),-this.fd.h);this.fd.hit(this.pose.at(2,V(0,1.4,0)),V(vx,0,vz).setLength(j));return}for(const b of this.rag.b)b.v.add(t1.set(vx,vy,vz));this.rag.impulse(BO.chest,this.rag.b[BO.chest].x,V(vx,0,vz).setLength(j))}
  fall(imp,at,i){if(this.state==='down')return;const R=this.rag;if(!R.live){R.start(Math.max(1/120,this.dt||1/60))}for(const b of R.b){b.kin=false;b.str=.05}R.root=0;this.pw.fill(1);if(this.S.fast){R.ext=true;this.fd.start(this,1/60)}this.state='down';this.st=0;this.still=0;this.react=0;this.air=false;this.vy=0;this.L=this.Lv=0;this.hold=null;this.tr=null}
  down(dt){const R=this.rag,S=this.S,b=R.b[0];this.tmp.rq.copy(ry(this.yaw));bracePose(this.tmp);this.tmp.fk();R.poseTargets(this.tmp);const k=S.brace?S.strength*smooth(2.4,1.2,this.st):0;for(const c of R.b)c.str=c.d.name==='head'?k+.03:k+.004;R.root=0;for(const c of R.b)c.kin=false;
    this.pos.set(b.x.x,World.ground(b.x.x,b.x.z,b.x.y+.1),b.x.z);this.bodyY=this.pos.y;this.vel.set(0,0,0);this.ext.set(0,0,0);if(R.speed()<.55&&!R.grab)this.still+=dt;else this.still=0;
    if(this.still>.45&&this.st>1.3&&!this.noUp&&!this.ncut)this.getUp()}
  getUp(){if(this.state!=='down'||this.ncut)return;const p=this.pose;this.snap.copy(p);const f=V(0,0,1).applyQuaternion(p.wq[0]),u=p.wp[2].clone().sub(p.wp[0]);const front=f.y<0;this.kind=front?'front':'back';u.y=0;if(u.lengthSq()<1e-4)u.set(0,0,1);this.yaw=front?Math.atan2(u.x,u.z):Math.atan2(-u.x,-u.z);
    this.pos.set(p.wp[0].x,World.ground(p.wp[0].x,p.wp[0].z,p.wp[0].y+.15),p.wp[0].z);this.bodyY=this.pos.y;this.state='getup';this.st=0;this.rag.live=false;this.rag.ext=false;this.fd.live=false;this.pw.fill(0);this.rag.grab=null;if(!this.S.getup)this.stand(0)}
  rising(dt){if(MO.ready&&!this.handUp){this.risingCap(dt);return}const K=GET[this.kind],u=this.st/K.dur,p=this.pose;p.rp.set(this.pos.x,this.bodyY,this.pos.z);p.rq.copy(ry(this.yaw));const f0=V(0,0,1).applyQuaternion(p.rq);let hi=this.pos.y;for(const z of[-.45,-.25,.2])hi=Math.max(hi,World.ground(this.pos.x+f0.x*z,this.pos.z+f0.z*z,this.pos.y+.5));this.bodyY=lerp(hi,this.pos.y,smooth(.55,1,u));p.rp.y=this.bodyY;const y0=this.bodyY;getupPose(p,this.kind,Math.min(1,u),(x,z)=>clamp(World.ground(x,z,y0+.5)-y0,-.3,.35));
    const w=1-smooth(0,.7,this.st);if(w>0){const x=p.wp[0].clone().lerp(this.snap.wp[0],w),q=p.wq[0].clone().slerp(this.snap.wq[0],w);for(let i=1;i<NB;i++)p.lq[i].slerp(this.snap.lq[i],w);p.lq[0].copy(p.rq).invert().multiply(q);p.pp.copy(x).sub(p.rp).applyQuaternion(p.rq.clone().invert());p.fk()}
    if(u>=1)this.stand(K.end)}
  // the captured get-up, faded in from the pose the body came to rest in
  risingCap(dt){const c=MO.byTag[this.kind][0],t=this.st*30*1.3,p=this.pose;if(t>=c.len-1.05){const f=V(0,0,1).applyQuaternion(p.wq[0]);this.yaw=Math.atan2(f.x,f.z);this.pos.set(p.wp[0].x,World.ground(p.wp[0].x,p.wp[0].z,this.pos.y+.5),p.wp[0].z);this.bodyY=this.pos.y;this.state='move';this.st=0;this.vel.set(0,0,0);this.base.copy(p);this.base2.copy(p);this.sw=.2;this.reseat();this.idle=true;return}
    p.rp.set(this.pos.x,this.bodyY,this.pos.z);p.rq.copy(ry(this.yaw));MO.pose(c.s+t,0,p,true);p.fk();let hi=this.pos.y;for(const i of[0,BI.shinL,BI.shinR])hi=Math.max(hi,World.ground(p.wp[i].x,p.wp[i].z,this.pos.y+.5));this.bodyY=damp(this.bodyY,hi,5,dt);
    const w=1-smooth(0,.75,this.st);if(w>0){const x=p.wp[0].clone().lerp(this.snap.wp[0],w),q=p.wq[0].clone().slerp(this.snap.wq[0],w);for(let i=1;i<NB;i++)p.lq[i].slerp(this.snap.lq[i],w);p.lq[0].copy(p.rq).invert().multiply(q);p.pp.copy(x).sub(p.rp).applyQuaternion(p.rq.clone().invert());p.fk()}this.floorFix();this.base.copy(p)}
  stand(end){const d=V(0,0,end).applyQuaternion(ry(this.yaw));this.pos.add(d);this.pos.y=World.ground(this.pos.x,this.pos.z,this.pos.y+.5);this.bodyY=this.pos.y;this.state='move';this.st=0;this.idle=true;this.pv=0;this.vel.set(0,0,0);this.acc.set(0,0,0);this.climb=0;
    for(const f of this.f){const q=V(f.m*.1,0,-.02).applyQuaternion(ry(this.yaw)).add(this.pos);f.x=f.lx=q.x;f.z=f.lz=q.z;f.yaw=f.lyaw=this.yaw;f.y=f.py=World.ground(q.x,q.z,this.pos.y+.4);f.st=-1;f.lock=true}}
  // a blow at a world point: dent and flash always, then the strongest reaction the switches allow
  strike(i,at,J){const S=this.S,mag=J.length();(LAB.hits=LAB.hits||[]).push({p:at.clone(),J:J.clone()});if(S.flash)this.u.uFlash.value=S.flashK;if(S.dents){const b=BODY[i].bone,l=at.clone().sub(this.pose.wp[b]).applyQuaternion(this.pose.wq[b].clone().invert()).add(BONES[b].p);this.u.uDent.value[this.dn++%NDENT].set(l.x,l.y,l.z,.045+Math.min(.03,mag*.0004))}
    if(this.state==='down'){if(this.rag.ext)this.fd.hit(at,J);else this.rag.impulse(i,at,J);this.still=0;return}if(this.state!=='move'){this.physics(1/60);this.fall();this.rag.impulse(i,at,J);return}
    if(mag>S.fallAt&&(S.brace||S.hit||S.stumble)){this.fall();this.rag.impulse(i,at,J);return}
    if(S.stumble&&mag>30&&!S.powered)this.ext.addScaledVector(V(J.x,0,J.z),1/52).clampLength(0,3.4);
    if(S.hit||S.powered){if(S.hit)this.react=.9;const kin=this.rag.b.map(b=>b.kin);if(!this.rag.live){for(const b of this.rag.b){b.sx.copy(b.tx);b.sq.copy(b.tq)}this.rag.start(1/60)}const k=/thigh|shin|foot|pelvis/.test(BODY[i].name)&&!S.powered?BO.belly:i,b=this.rag.b[k];b.kin=false;this.rag.impulse(k,at,J.clone().multiplyScalar(k===i?1:.6))}}
  snapJoint(name){if(this.rag.broken[name])return;this.rag.broken[name]=true;const v=this.ncut<4?this.u.uCut.value:this.u.uCut2.value;v.setComponent(this.ncut++%4,CUTID[name])}

  /* ---------- after physics ---------- */
  post(dt){const p=this.pose,R=this.rag,S=this.S;this.dt=dt;if(R.live){const D=this.state==='down';for(let i=0;i<NB;i++){const k=BODY.findIndex(b=>b.bone===i),w=k<0?0:this.pw[k];if(D&&k<0)p.lq[i].slerp(IDQ,1-Math.exp(-6*dt));
        if(w>0){const b=R.b[k],q=D?b.q:b.tq.clone().slerp(b.q,w);const pa=BONES[i].parent;p.lq[i].copy(pa<0?p.rq:p.wq[pa]).invert().multiply(q);if(pa<0){const x=b.x.clone().sub(b.d.loc.clone().applyQuaternion(b.q));p.wp[0].lerp(x,D?1:w);p.pp.copy(p.wp[0]).sub(p.rp).applyQuaternion(p.rq.clone().invert())}
          p.bone(i);if(R.broken[b.d.name])p.wp[i].copy(b.x).sub(b.d.loc.clone().applyQuaternion(b.q))}else p.bone(i)}}
    if(dt>0)this.secondary(dt);
    if(dt>0){if(S.flesh){this.fl=this.fl||new Flesh();this.fl.step(this,dt,S.softK,LAB.balls)}muscles(this,this.mus)}
    this.stepT+=dt;if(!S.step||this.stepT>=1/S.stepHz){this.stepT=0;this.write()}
    const u=this.u;u.uT.value=this.t;u.uFlash.value*=Math.exp(-11*dt);u.uDQ.value=S.dq?1:0;u.uDentOn.value=S.dents?1:0;u.uFl.value=S.flesh&&this.fl?1:0;if(this.fl)u.uFlT.value=this.fl.tex;u.uMusOn.value=S.muscle?S.musK:0;this.line.visible=this.on&&!!S.outline;
    const s=S.squash?1+clamp(this.sq+(this.air?Math.min(.16,Math.abs(this.vy)*.03):0),-.45,.3):1;this.sqs=damp(this.sqs||1,s,40,dt||.016);u.uSq.value.set(p.wp[0].x,this.pos.y,p.wp[0].z,S.squash?this.sqs:1);{const q=u.uSq.value,k=1/Math.sqrt(q.w);this.att.scale.set(k,q.w,k);this.att.position.set(q.x*(1-k),q.y*(1-q.w),q.z*(1-k));const d=u.uDis.value;this.att.visible=d<.5;this.mesh.castShadow=d<.6}
    if(S.trail&&dt>0){this.gt+=dt;if(this.gt>.075&&Math.hypot(this.vel.x,this.vel.z)>1.2||this.gt>.075&&this.air){this.gt=0;this.ghost()}}for(const g of this.ghosts){g.a-=dt*2.1;g.m.visible=this.on&&g.a>0;g.m.material.opacity=Math.max(0,g.a)*.5*smooth(1,.8,g.a)}}
  write(){const o=V(1,1,1);for(let i=0;i<NB;i++)this.bones[i].matrixWorld.compose(this.pose.wp[i],this.pose.wq[i],o);this.skel.update();if(this.skin)this.skin.follow(this.pose,this);if(this.bells)for(const[k,s]of[[0,'L'],[1,'R']]){const m=k?-1:1,b=this.bells[k];this.pose.at(BI['hand'+s],V((WR.x+AD.x*.062+HP.x*.03)*m,WR.y+AD.y*.062+HP.y*.03,WR.z),b.position);b.quaternion.copy(this.pose.wq[BI['hand'+s]])}this.cord.set(this.cp);this.plug.position.copy(this.cp[CORD-1]);this.plug.quaternion.setFromUnitVectors(Y,t1.copy(this.cp[CORD-1]).sub(this.cp[CORD-2]).normalize());for(const a of this.ant)if(a.pts){a.t.set(a.pts);a.b.position.copy(a.x)}}
  ghost(){let g=this.ghosts[this.gi%7];if(!g){const b=BONES.map(()=>{const x=new THREE.Bone();x.matrixAutoUpdate=false;x.matrixWorldAutoUpdate=false;return x}),k=new THREE.Skeleton(b,this.inv),m=new THREE.SkinnedMesh(this.geo,makeFlat(this.u,0x2f6bff,false,{transparent:true,depthWrite:false,blending:THREE.NormalBlending}));m.bindMode='detached';m.bind(k,new THREE.Matrix4());m.frustumCulled=false;this.scene.add(m);g={m,b,k,a:0};this.ghosts.push(g)}
    this.gi++;for(let i=0;i<NB;i++)g.b[i].matrixWorld.copy(this.bones[i].matrixWorld);g.k.update();g.a=1}
  secondary(dt){const p=this.pose,S=this.S;
    // cable: Verlet chain with length constraints, colliding with the hall and the legs
    const c=this.cp,q=this.cq,rest=[];for(let i=0;i<CORD;i++)rest.push(p.at(0,V(0,1.0-i*CSEG*.93,-.115-Math.min(.09,i*.03))));
    if(!S.cable||c[0].distanceTo(rest[0])>1){for(let i=0;i<CORD;i++){c[i].copy(rest[i]);q[i].copy(rest[i])}}
    else{const n=3,h=dt/n,sph=[];for(const k of[0,BO.thighL,BO.thighR,BO.shinL,BO.shinR])for(const s of BODY[k].sph)sph.push([p.at(BODY[k].bone,V(s[0],s[1],s[2])),s[3]+.012]);const bx=World.near(c[6],1.2);
      for(let s=0;s<n;s++){const a0=c[0].clone().lerp(rest[0],(s+1)/n);for(let i=2;i<CORD;i++){const x=c[i].clone();c[i].addScaledVector(t1.copy(c[i]).sub(q[i]).clampLength(0,.12),.9985);c[i].y-=9.81*h*h;q[i].copy(x)}
        c[0].copy(a0);c[1].copy(rest[1]).sub(rest[0]).add(a0);for(let k=0;k<9;k++){for(let i=1;i<CORD-1;i++){t1.copy(c[i+1]).sub(c[i]);const l=t1.length()||1e-6,e=(l-CSEG)/l;if(i===1)c[2].addScaledVector(t1,-e);else{c[i].addScaledVector(t1,e*.5);c[i+1].addScaledVector(t1,-e*.5)}}
          for(let i=1;i<CORD-2;i++){t1.copy(c[i+2]).sub(c[i]);const l=t1.length()||1e-6;if(l<CSEG*1.75){const e=(l-CSEG*1.75)/l*.12;if(i>1)c[i].addScaledVector(t1,e);c[i+2].addScaledVector(t1,-e)}}}
        for(let i=2;i<CORD;i++){for(const[x,r]of sph){t1.copy(c[i]).sub(x);const l=t1.length();if(l<r&&l>1e-6)c[i].addScaledVector(t1,(r-l)/l)}World.sphere(c[i],.014,bx,(d,nn)=>{c[i].addScaledVector(nn,d);q[i].lerp(c[i],.12)})}}}
    // antennas: one damped spring each
    for(const a of this.ant){const r=this.antRest(a),b=p.at(BI.head,V(a.m*.052,1.775,-.03)),mid=p.at(BI.head,V(a.m*.06,1.86,-.042));if(!S.antenna||a.x.distanceTo(r)>1){a.x.copy(r);a.v.set(0,0,0)}else for(let s=0;s<4;s++){const h=dt/4;a.v.addScaledVector(t1.copy(r).sub(a.x),620*h).multiplyScalar(1-5.5*h);a.x.addScaledVector(a.v,h);t1.copy(a.x).sub(b);a.x.copy(b).add(t1.setLength(.185))}
      a.pts=Array.from({length:7},(_,i)=>{const t=i/6;return b.clone().multiplyScalar((1-t)**2).addScaledVector(mid,2*t*(1-t)).addScaledVector(a.x,t*t)})}
    // soft belly: the vertex shader is pushed by a spring that lags the spine
    const T=p.at(1,V(0,1.12,.06));if(!this.belx||this.belx.distanceTo(T)>.6){this.belx=T.clone();this.belv=V()}for(let s=0;s<4;s++){const h=dt/4;this.belv.addScaledVector(t1.copy(T).sub(this.belx),330*h).multiplyScalar(1-5*h);this.belx.addScaledVector(this.belv,h)}
    t1.copy(this.belx).sub(T).clampLength(0,.075).applyQuaternion(p.wq[1].clone().invert());this.u.uJig.value.copy(t1).multiplyScalar(S.belly?S.bellyK:0);if(this.bellySize!=null)this.u.uBelly.value=this.bellySize}
  // nearest body sphere along a ray, for tapping, grabbing and balls
  pick(o,d){let best=1e9,r=null;for(let k=0;k<NBO;k++)for(const s of BODY[k].sph){const c=this.pose.at(BODY[k].bone,V(s[0],s[1],s[2])),l=c.clone().sub(o),t=l.dot(d),m=l.lengthSq()-t*t,R=s[3]*1.15;if(t>0&&m<R*R){const h=t-Math.sqrt(R*R-m);if(h<best){best=h;r={i:k,t:h,p:o.clone().addScaledVector(d,h)}}}}return r}
}
const FG1={y:0,n:V()},FG2={y:0,n:V()},IDQ=Qn();
function makeLauncher(yel,rub){const g=new THREE.Group(),add=(geo,m,x,y,z,rX=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.x=rX;o.castShadow=true;g.add(o)};add(new THREE.BoxGeometry(.05,.075,.3),yel,0,0,.0);add(new THREE.CylinderGeometry(.03,.03,.34,18),rub,0,.008,.3,Math.PI/2);add(new THREE.CylinderGeometry(.038,.038,.05,18),yel,0,.008,.46,Math.PI/2);
  add(new THREE.BoxGeometry(.032,.11,.045),rub,0,-.08,-.05,.3);add(new THREE.BoxGeometry(.036,.04,.14),rub,0,-.045,.24);add(new THREE.BoxGeometry(.036,.09,.2),rub,0,-.015,-.23);add(new THREE.SphereGeometry(.05,18,12),yel,0,.075,.05);g.visible=false;return g}
