// The "clips": walk, run, idle, fall and get-up, written as functions of phase and speed on a flat floor.
// Layers never edit these; they correct the result afterwards, the way an engine's animation graph does.
const BALL=V(0,-.057,.135),HEEL=V(0,-.08,-.055),ANK=.085;
function gaitParams(v){const r=smooth(1.7,3,v),T=lerp(1.16-.14*Math.min(v,1.7),.74-.022*v,r),duty=lerp(.62,.36,r);return{r,T,duty,reach:v*T*duty,go:smooth(.05,.55,v)}}
// One foot over a cycle. phi 0 = heel strike. Returns distance along travel, height, pitch (toe down positive), stance flag.
function footCycle(phi,g,out){const u=phi/g.duty;
  if(phi<g.duty){out.stance=true;out.s=0;out.z=g.reach*(.5-u);out.h=0;const st=lerp(-.32,-.05,g.r);out.pitch=(u<.2?st*(1-smooth(0,.2,u)):0)+lerp(.92,1.0,g.r)*smooth(lerp(.55,.42,g.r),1.04,u)**1.25}
  else{const s=(phi-g.duty)/(1-g.duty);out.stance=false;out.s=s;const e=s*s*(3-2*s)*.75+s*.25;out.z=g.reach*(e-.5);
    out.h=lerp(.065*Math.sin(Math.PI*s**.75),.30*Math.sin(Math.PI*s**.62)**1.3,g.r);
    out.pitch=lerp(lerp(.92,1.0,g.r),lerp(-.32,-.05,g.r),smooth(0,lerp(.8,1,g.r),s))+g.r*.35*Math.sin(Math.PI*s)}
  out.h*=g.go;out.pitch*=g.go;return out}
// where the ankle sits relative to the flat-foot contact when the foot rolls over its heel or ball
function roll(p,out){const P=p>0?BALL:HEEL,c=Math.cos(p),s=Math.sin(p);return out.set(0,P.y-(P.y*c-P.z*s),P.z-(P.y*s+P.z*c))}

const QH=(m,hang)=>rz(-m*hang);
function armPose(p,m,fwd,out,elbow,wrist=0,tw=0){const s=m>0?'L':'R',e=V(AD.x*m,AD.y,0).cross(Z).normalize();
  p.lq[BI['uarm'+s]].copy(rx(-fwd)).multiply(QH(m,.698-out)).multiply(axq(V(AD.x*m,AD.y,0),tw*m));p.lq[BI['farm'+s]].setFromAxisAngle(e,elbow);p.lq[BI['hand'+s]].setFromAxisAngle(e,wrist)}
// upper body and pelvis of the locomotion cycle; feet are returned as targets for the leg solver
function locomotion(p,phase,g,t){const C=(k,o=0)=>Math.cos(2*Math.PI*(k*phase-o)),go=g.go,r=g.r,mid=g.duty/2;for(const q of p.lq)q.identity();
  const bob=lerp(.016*C(2,2*mid),-.032*C(2,2*mid),r)*go;
  p.pp.set(.022*C(1,mid)*go*(1-.6*r)+.012*Math.sin(t*.8)*(1-go),.98-lerp(.012,lerp(.03,.075,r),go)+bob,0);
  const yaw=-lerp(.1,.17,r)*C(1)*go,rol=lerp(.045,.05,r)*C(1,mid)*go;
  p.lq[0].copy(ry(yaw)).multiply(rx(lerp(0,lerp(.03,.13,r),go))).multiply(rz(rol));
  p.lq[1].copy(ry(-yaw*.9)).multiply(rx(.02+.07*r*go)).multiply(rz(-rol*.8));p.lq[2].copy(ry(-yaw*1.2)).multiply(rx(.02+.05*r*go)).multiply(rz(-rol*.5));
  p.lq[3].copy(ry(yaw*1.1)).multiply(rx(-.02-.13*r*go));p.lq[4].copy(rx(-.02-.1*r*go));
  for(const m of[1,-1]){const sw=-m*C(1,.03)*lerp(.38,.72,r)*go;armPose(p,m,sw+.04-.1*r*go,.09+.05*r*go,lerp(.22+.22*Math.max(0,sw),1.5+.35*sw,r*go),.15)}
  return p}
function airPose(p,vy,t){for(const q of p.lq)q.identity();const up=smooth(-3,3,vy);p.pp.set(0,.98,0);p.lq[0].copy(rx(.1));p.lq[1].copy(rx(.12));p.lq[2].copy(rx(.08));p.lq[3].copy(rx(-.1));
  for(const m of[1,-1])armPose(p,m,lerp(.5,.1,up)+m*.15,lerp(1.0,.45,up)+.06*Math.sin(t*7+m),.75,.1)}
// Protective pose for falling: arms forward, knees and hips folded, chin tucked.
function bracePose(p){for(const q of p.lq)q.identity();p.lq[0].copy(rx(.1));p.lq[1].copy(rx(.4));p.lq[2].copy(rx(.3));p.lq[3].copy(rx(.45));for(const m of[1,-1]){armPose(p,m,1.35,.2,1.0,-.4);const s=m>0?'L':'R';p.lq[BI['thigh'+s]].copy(rx(-1.05)).multiply(rz(m*.12));p.lq[BI['shin'+s]].copy(rx(1.25))}}

// Get-up keys: pelvis height/forward/pitch, spine curl, feet and hands as IK targets in root space.
const GET={
  front:{end:-.02,dur:2.5,k:[
    {t:0,py:.115,pz:0,pp:1.5,sp:-.05,hd:-.3,fL:[.12,.10,-.85,1.35],fR:[-.12,.10,-.85,1.35],hL:[.3,.05,.42],hR:[-.3,.05,.42]},
    {t:.24,py:.36,pz:-.12,pp:1.2,sp:-.12,hd:-.45,fL:[.12,.10,-.74,1.3],fR:[-.12,.10,-.74,1.3],hL:[.24,.06,.46],hR:[-.24,.06,.46]},
    {t:.48,py:.55,pz:-.2,pp:.95,sp:.1,hd:-.35,fL:[.13,.12,-.1,.25],fR:[-.12,.13,-.62,1.05],hL:[.24,.08,.42],hR:[-.22,.06,.44]},
    {t:.7,py:.66,pz:-.1,pp:.62,sp:.22,hd:-.15,fL:[.12,.085,.08,0],fR:[-.12,.17,-.42,.7],hL:[.2,.5,.2],hR:[-.26,.4,.25]},
    {t:.88,py:.86,pz:-.03,pp:.25,sp:.12,hd:-.05,fL:[.11,.085,.05,0],fR:[-.11,.09,-.1,.05],hL:[.27,.78,.1],hR:[-.29,.76,.12]},
    {t:1,py:.965,pz:-.02,pp:.02,sp:.02,hd:0,fL:[.1,.085,-.02,0],fR:[-.1,.085,-.02,0],hL:null,hR:null}]},
  back:{end:.44,dur:2.4,k:[
    {t:0,py:.115,pz:0,pp:-1.5,sp:.04,hd:.15,fL:[.13,.07,.86,-.9],fR:[-.13,.07,.86,-.9],hL:[.36,.05,.02],hR:[-.36,.05,.02]},
    {t:.24,py:.12,pz:0,pp:-.75,sp:.32,hd:.3,fL:[.14,.085,.6,0],fR:[-.14,.085,.66,0],hL:[.3,.05,-.22],hR:[-.3,.05,-.22]},
    {t:.46,py:.17,pz:.08,pp:.0,sp:.38,hd:.1,fL:[.15,.085,.46,0],fR:[-.15,.085,.47,0],hL:[.31,.05,-.1],hR:[-.31,.05,-.1]},
    {t:.66,py:.38,pz:.3,pp:.55,sp:.4,hd:-.25,fL:[.14,.085,.44,0],fR:[-.14,.085,.45,0],hL:[.24,.4,.72],hR:[-.24,.4,.72]},
    {t:.86,py:.76,pz:.4,pp:.38,sp:.2,hd:-.12,fL:[.12,.085,.43,0],fR:[-.12,.085,.43,0],hL:[.27,.66,.6],hR:[-.27,.66,.6]},
    {t:1,py:.965,pz:.44,pp:.02,sp:.02,hd:0,fL:[.1,.085,.42,0],fR:[-.1,.085,.42,0],hL:null,hR:null}]}};
function getupPose(p,kind,u,ground){const K=GET[kind].k;let i=0;while(i<K.length-2&&u>K[i+1].t)i++;const a=K[i],b=K[i+1],f=smooth(0,1,(u-a.t)/(b.t-a.t)),L=(k)=>lerp(a[k],b[k],f);
  for(const q of p.lq)q.identity();p.pp.set(0,L('py'),L('pz'));p.lq[0].copy(rx(L('pp')));p.lq[1].copy(rx(L('sp')));p.lq[2].copy(rx(L('sp')));p.lq[3].copy(rx(L('hd')));p.lq[4].copy(rx(L('hd')*.5));armPose(p,1,.05,.1,.2,.15);armPose(p,-1,.05,.1,.2,.15);p.fk();
  const W=(x,y,z)=>V(x,y,z).applyQuaternion(p.rq).add(p.rp),fwd=V(0,0,1).applyQuaternion(p.rq),up=V(0,1,0);
  for(const s of['L','R']){const m=s==='L'?1:-1,fa=a['f'+s],fb=b['f'+s],q=[0,1,2,3].map(j=>lerp(fa[j],fb[j],f)),T=W(q[0],q[1],q[2]);T.y+=ground(T.x,T.z);
    const down=V(0,-1,0).applyQuaternion(p.wq[0]);p.ik(BI['thigh'+s],BI['shin'+s],BI['foot'+s],T,V(m*.12,0,1).applyQuaternion(p.wq[0]).addScaledVector(up,.25),Z);p.setW(BI['foot'+s],p.rq.clone().multiply(rx(q[3])));p.lq[BI['toe'+s]].copy(rx(-Math.max(0,q[3])*.45));p.below(BI['foot'+s]);
    const ha=a['h'+s],hb=b['h'+s],w=hb?1:1-f;if(ha&&w>.01){const h=hb?[0,1,2].map(j=>lerp(ha[j],hb[j],f)):ha,H=W(h[0],h[1],h[2]);H.y+=ground(H.x,H.z);const low=smooth(.3,.08,h[1]);H.y+=.05*low;
      const uq=p.wq[BI['uarm'+s]].clone(),fq=p.wq[BI['farm'+s]].clone(),hq=p.wq[BI['hand'+s]].clone();p.ik(BI['uarm'+s],BI['farm'+s],BI['hand'+s],H,V(m*.7,.25,-.6).applyQuaternion(p.rq),V(0,0,-1));
      if(low>0){const flat=palmQ(m,fwd.clone().addScaledVector(V(m,0,0).applyQuaternion(p.rq),.25),V(0,-1,0));p.setW(BI['hand'+s],p.wq[BI['hand'+s]].clone().slerp(flat,low))}
      if(w<1){for(const[n,q0]of[['uarm',uq],['farm',fq],['hand',hq]])p.setW(BI[n+s],q0.slerp(p.wq[BI[n+s]].clone(),w))}}}
  return p}
// hand rotation with fingers along dir and the palm facing nrm
function palmQ(m,dir,nrm){const rd=V(AD.x*m,AD.y,0),rn=V(HP.x*m,HP.y,0);return basisQ(dir,nrm).multiply(basisQ(rd,rn).invert())}
