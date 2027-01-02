// Ragdoll: 16 rigid bodies solved with substepped position-based dynamics (XPBD).
// Each joint = ball joint + per-axis angular limits + an optional motor that chases the animated pose.
const BODY=(()=>{const L=[['pelvis','pelvis',null,12,[[.08,.97,0,.1],[-.08,.97,0,.1],[0,1.02,0,.1]]],
    ['belly','spine','pelvis',9,[[0,1.13,.01,.11],[0,1.19,.0,.11]]],
    ['chest','chest','belly',18,[[.075,1.33,0,.105],[-.075,1.33,0,.105],[.1,1.43,-.02,.07],[-.1,1.43,-.02,.07],[0,1.27,0,.11]]],
    ['head','neck','chest',5,[[0,1.71,-.01,.092],[0,1.645,.03,.062]]]];
  for(const[s,m]of[['L',1],['R',-1]]){const a=(t,r)=>[(SH.x+AD.x*t)*m,SH.y+AD.y*t,SH.z,r];
    L.push(['uarm'+s,'uarm'+s,'chest',2.6,[a(.02,.055),a(.14,.048),a(.26,.042)]],['farm'+s,'farm'+s,'uarm'+s,1.8,[a(.33,.042),a(.43,.036),a(.52,.03)]],['hand'+s,'hand'+s,'farm'+s,.9,[a(.585,.034),a(.65,.03)]],
      ['thigh'+s,'thigh'+s,'pelvis',8.5,[[.098*m,.86,0,.08],[.1*m,.72,.01,.07],[.1*m,.57,.005,.058]]],['shin'+s,'shin'+s,'thigh'+s,4,[[.1*m,.47,0,.053],[.1*m,.35,-.02,.05],[.1*m,.18,-.02,.038]]],
      ['foot'+s,'foot'+s,'shin'+s,1.6,[[.1*m,.04,-.05,.04],[.105*m,.034,.05,.036],[.108*m,.03,.14,.032]]]);}
  return L.map(([name,bone,par,mass,sph])=>({name,bone:BI[bone],par,mass,sph}))})();
const BO=Object.fromEntries(BODY.map((b,i)=>[b.name,i])),NBO=BODY.length;
const BONE2BODY=BONES.map((_,i)=>{let j=i;for(;;){const k=BODY.findIndex(b=>b.bone===j);if(k>=0)return k;j=BONES[j].parent}});
const LIM=(()=>{const I=Qn(),m={};const f=(x,y,z,k,q=I)=>({lo:[x[0],y[0],z[0]],hi:[x[1],y[1],z[1]],k,q,iq:q.clone().invert()});
  m.belly=f([-.3,.6],[-.4,.4],[-.32,.32],420);m.chest=f([-.25,.5],[-.45,.45],[-.3,.3],380);m.head=f([-.6,.7],[-1,1],[-.5,.5],42);
  for(const[s,g]of[['L',1],['R',-1]]){const r=(a,b)=>g>0?[a,b]:[-b,-a]; // elbow bends about dir x forward
    const e=V(AD.x*g,AD.y,0).cross(Z).normalize();const hq=Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e,V(AD.x*g,AD.y,0).negate(),e.clone().cross(V(AD.x*g,AD.y,0).negate())));
    m['uarm'+s]=f([-2.3,.9],r(-1.1,1.1),r(-.95,1.45),95);m['farm'+s]=f([-.02,2.45],[-1.2,1.2],[-.06,.06],45,hq);m['hand'+s]=f([-.9,.9],[-.35,.35],[-.5,.5],9,hq);
    m['thigh'+s]=f([-2,.4],r(-.6,.6),r(-.35,.75),420);m['shin'+s]=f([.01,2.4],[-.1,.1],[-.05,.05],260);m['foot'+s]=f([-.5,.85],[-.2,.2],[-.3,.3],60)}
  return m})();
BODY.forEach(b=>{b.pi=b.par?BO[b.par]:-1;const c=V();let w=0;for(const s of b.sph){const k=s[3]**3;c.x+=s[0]*k;c.y+=s[1]*k;c.z+=s[2]*k;w+=k}b.com=c.multiplyScalar(1/w);
  b.loc=b.com.clone().sub(BONES[b.bone].p);b.pts=b.sph.map(s=>({p:V(s[0],s[1],s[2]).sub(b.com),r:s[3]}));
  const lo=V(9,9,9),hi=V(-9,-9,-9);for(const s of b.pts){lo.min(s.p.clone().addScalar(-s.r));hi.max(s.p.clone().addScalar(s.r))}const e=hi.sub(lo),k=b.mass/12*1.5;
  b.im=1/b.mass;b.ii=V(1/(k*(e.y*e.y+e.z*e.z)),1/(k*(e.x*e.x+e.z*e.z)),1/(k*(e.x*e.x+e.y*e.y)));
  if(b.par){const J=BONES[b.bone].p,P=BODY[b.pi];b.ja=J.clone().sub(P.com);b.jb=J.clone().sub(b.com);b.lim=LIM[b.name]}});
const SELF=(()=>{const o=[];for(let a=0;a<NBO;a++)for(let b=a+1;b<NBO;b++){if(BODY[b].pi===a||BODY[a].pi===b||(BODY[a].pi===BODY[b].pi&&/thigh/.test(BODY[a].name)))continue;
  BODY[a].sph.forEach((s,i)=>BODY[b].sph.forEach((t,j)=>{const d=Math.hypot(s[0]-t[0],s[1]-t[1],s[2]-t[2]);if(d>(s[3]+t[3])*.92+.005)o.push([a,i,b,j,(s[3]+t[3])*.92])}))}return o})();

const t1=V(),t2=V(),t3=V(),t4=V(),t5=V(),ra=V(),rb=V(),tq=Qn(),tq2=Qn(),tq3=Qn();
class Ragdoll{
  constructor(){this.b=BODY.map(d=>({d,x:V(),q:Qn(),v:V(),w:V(),px:V(),pq:Qn(),tx:V(),tq:Qn(),sx:V(),sq:Qn(),kin:false,str:0,im:d.im,ii:d.ii,pts:d.pts.map(()=>V())}));this.broken={};this.live=false;this.grab=null;this.root=0;this.rk=[1,1,1];this.ext=false;this.boxes=[];this.hitV=0}
  poseTargets(pose){for(const b of this.b){const i=b.d.bone;b.sx.copy(b.tx);b.sq.copy(b.tq);b.tq.copy(pose.wq[i]);b.tx.copy(b.d.loc).applyQuaternion(b.tq).add(pose.wp[i]);if(this.fresh){b.sx.copy(b.tx);b.sq.copy(b.tq)}}this.fresh=false}
  start(dt){for(const b of this.b){b.x.copy(b.tx);b.q.copy(b.tq);b.v.copy(b.tx).sub(b.sx).divideScalar(dt).clampLength(0,14);rotvec(tq.copy(b.sq).invert().premultiply(b.tq),b.w).divideScalar(dt).clampLength(0,18)}this.live=true}
  impulse(i,p,j){const b=this.b[i];if(b.kin)return;b.v.addScaledVector(j,b.im);t1.copy(p).sub(b.x).cross(j);this.iw(b,t1);b.w.add(t1).clampLength(0,25)}
  iw(b,v){tq3.copy(b.q).invert();v.applyQuaternion(tq3).multiply(b.ii).applyQuaternion(b.q);if(b.kin)v.set(0,0,0);return v}
  wm(b,r,n){if(b.kin)return 0;t5.copy(r).cross(n);tq3.copy(b.q).invert();t5.applyQuaternion(tq3);return b.im+t5.x*t5.x*b.ii.x+t5.y*t5.y*b.ii.y+t5.z*t5.z*b.ii.z}
  rot(b,v){tq3.set(v.x*.5,v.y*.5,v.z*.5,0).multiply(b.q);b.q.set(b.q.x+tq3.x,b.q.y+tq3.y,b.q.z+tq3.z,b.q.w+tq3.w).normalize()}
  push(b,r,j,s){if(b.kin)return;b.x.addScaledVector(j,s*b.im);t4.copy(r).cross(j).multiplyScalar(s);this.iw(b,t4);this.rot(b,t4)}
  // positional constraint along vector c (from a's point to b's point)
  pos(a,ra,b,rb,c,comp){const l=c.length();if(l<1e-7)return;t3.copy(c).multiplyScalar(1/l);const w=(a?this.wm(a,ra,t3):0)+this.wm(b,rb,t3)+comp;if(w<=0)return;const s=l/w;t2.copy(t3);if(a)this.push(a,ra,t2,s);this.push(b,rb,t2,-s)}
  // angular constraint: remove world rotation error phi from b relative to a
  ang(a,b,phi,comp){const l=phi.length();if(l<1e-6)return;t3.copy(phi).multiplyScalar(1/l);const wa=a&&!a.kin?t1.copy(t3).dot(this.iw(a,t2.copy(t3))):0,wb=b.kin?0:t1.copy(t3).dot(this.iw(b,t2.copy(t3)));const w=wa+wb+comp;if(w<=0||wa+wb===0)return;const s=l/w;
    if(wa){t4.copy(t3).multiplyScalar(s);this.iw(a,t4);this.rot(a,t4)}if(wb){t4.copy(t3).multiplyScalar(-s);this.iw(b,t4);this.rot(b,t4)}}
  sub(h,s,n){const B=this.b,g=9.81;
    for(const b of B){if(b.kin){const u=(s+1)/n;b.px.copy(b.x);b.pq.copy(b.q);b.x.lerpVectors(b.sx,b.tx,u);b.q.slerpQuaternions(b.sq,b.tq,u)}
      else{b.v.y-=g*h;b.px.copy(b.x);b.pq.copy(b.q);b.x.addScaledVector(b.v,h);t4.copy(b.w).multiplyScalar(h);this.rot(b,t4)}}
    if(this.root>0&&!B[0].kin){const b=B[0],k=this.root;t1.copy(b.x).sub(b.tx);const c=1/(9000*k*Math.max(.02,this.rk[0])*h*h);this.pos(null,null,b,ra.set(0,0,0),t1.clone(),c);
      rotvec(tq.copy(b.tq).invert().premultiply(b.q),t1);this.ang(null,b,t1.clone(),1/(900*k*Math.max(.02,this.rk[0])*h*h));
      for(const[i,fk]of[[BO.footL,this.rk[1]],[BO.footR,this.rk[2]]]){if(fk<.01)continue;const f=B[i];t1.copy(f.x).sub(f.tx);this.pos(null,null,f,ra.set(0,0,0),t1.clone(),1/(2600*k*fk*h*h))}}
    for(const b of B){const d=b.d;if(d.pi<0||this.broken[d.name])continue;const a=B[d.pi];
      if(b.str>0&&!(a.kin&&b.kin)){tq.copy(a.tq).invert().multiply(b.tq);tq2.copy(a.q).multiply(tq).invert().premultiply(b.q);rotvec(tq2,t1);this.ang(a,b,t1.clone(),1/(d.lim.k*b.str*h*h))}
      // limits: rotation vector of the joint, clamped per axis in the joint frame
      if(!(a.kin&&b.kin)){const L=d.lim;tq.copy(a.q).invert().multiply(b.q);rotvec(tq,t1).applyQuaternion(L.iq);const ox=t1.x,oy=t1.y,oz=t1.z;t1.set(clamp(ox,L.lo[0],L.hi[0]),clamp(oy,L.lo[1],L.hi[1]),clamp(oz,L.lo[2],L.hi[2]));
        if(t1.x!==ox||t1.y!==oy||t1.z!==oz){fromRotvec(t1.applyQuaternion(L.q),tq);tq2.copy(a.q).multiply(tq).invert().premultiply(b.q);rotvec(tq2,t1);this.ang(a,b,t1.clone(),.0004/(h*h)*1e-2)}}
      ra.copy(d.ja).applyQuaternion(a.q);rb.copy(d.jb).applyQuaternion(b.q);t1.copy(b.x).add(rb).sub(a.x).sub(ra);this.pos(a,ra,b,rb,t1.clone(),0)}
    if(this.grab){const G=this.grab,b=B[G.i];if(b.kin)this.grab=null;else{rb.copy(G.l).applyQuaternion(b.q);t1.copy(b.x).add(rb).sub(G.p);this.pos(null,null,b,rb,t1.clone(),1/(2500*h*h))}}
    for(const b of B)for(let i=0;i<b.pts.length;i++)b.pts[i].copy(b.d.pts[i].p).applyQuaternion(b.q); // offsets from the centre of mass
    for(const b of B){if(b.kin)continue;for(let i=0;i<b.pts.length;i++){const r=b.d.pts[i].r;t1.copy(b.x).add(b.pts[i]);
        World.sphere(t1,r,this.boxes,(dep,nn)=>{rb.copy(b.pts[i]).addScaledVector(nn,-r);const vn=-(b.v.dot(nn));const dn=Math.min(dep,h*2.2+Math.max(0,vn)*h*1.05+.0002);const w=this.wm(b,rb,nn);t2.copy(nn);this.push(b,rb,t2,dn/w);this.hitV=Math.max(this.hitV,vn);
          tq.copy(b.q).invert().premultiply(b.pq);t1.copy(b.x).add(rb).sub(b.px).sub(t2.copy(rb).applyQuaternion(tq));t1.addScaledVector(nn,-t1.dot(nn));const l=t1.length();if(l>1e-7){t1.multiplyScalar(1/l);const m=Math.min(l,.7*dn+.00002),w2=this.wm(b,rb,t1);t2.copy(t1);this.push(b,rb,t2,-m/w2)}})}}
    for(const[a,i,b,j,r]of SELF){const A=B[a],C=B[b];if(A.kin&&C.kin)continue;t1.copy(C.x).add(C.pts[j]).sub(A.x).sub(A.pts[i]);const d2=t1.lengthSq();if(d2<r*r&&d2>1e-8){const d=Math.sqrt(d2);t1.multiplyScalar(-(Math.min(r-d,h*1.5))/d);this.pos(A,A.pts[i],C,C.pts[j],t1.clone(),0)}}
  }
  finish(h){for(const b of this.b){b.v.copy(b.x).sub(b.px).divideScalar(h);rotvec(tq.copy(b.pq).invert().premultiply(b.q),b.w).divideScalar(h);if(b.kin)continue;b.v.multiplyScalar(1-.08*h).clampLength(0,22);b.w.multiplyScalar(1-.9*h).clampLength(0,30)}
    for(const b of this.b){if(b.d.pi<0||this.broken[b.d.name])continue;const a=this.b[b.d.pi];if(a.kin&&b.kin)continue;const c=1-Math.exp(-(5.5+(b.str>0?16*Math.min(1,b.str):0))*h);t1.copy(b.w).sub(a.w);const ia=a.kin?0:1/a.d.mass,ib=b.kin?0:1/b.d.mass;if(!b.kin)b.w.addScaledVector(t1,-c*ib/(ia+ib));if(!a.kin)a.w.addScaledVector(t1,c*ia/(ia+ib))}}
  // cross contacts between two dolls
  static cross(R,S,h){if(R.b[0].x.distanceToSquared(S.b[0].x)>6)return;for(const A of R.b)for(const C of S.b){if((A.kin&&C.kin)||A.x.distanceToSquared(C.x)>.36)continue;
    for(let i=0;i<A.pts.length;i++)for(let j=0;j<C.pts.length;j++){const r=A.d.pts[i].r+C.d.pts[j].r;t1.copy(C.x).add(C.pts[j]).sub(A.x).sub(A.pts[i]);const d2=t1.lengthSq();if(d2<r*r&&d2>1e-8){const d=Math.sqrt(d2);t1.multiplyScalar(-Math.min(r-d,h*1.5)/d);R.pos(A,A.pts[i],C,C.pts[j],t1.clone(),0)}}}}
  static stepAll(list,dt){list=list.filter(r=>r.live&&!r.ext);if(!list.length||dt<=0)return;const n=list.length>3?6:9,h=dt/n;for(const r of list){r.hitV=0;r.boxes=World.near(r.b[0].x,1.6)}
    for(let s=0;s<n;s++){for(const r of list)r.sub(h,s,n);for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)Ragdoll.cross(list[i],list[j],h);for(const r of list)r.finish(h)}}
  speed(){let s=0;for(const b of this.b)s=Math.max(s,b.v.length()+b.w.length()*.15);return s}
}
