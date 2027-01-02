'use strict';
/* LabMove: steer a character yourself. Made by src/motion/movement/bundle.py from Character Movement Systems (motion matching on real motion capture, climbing and vaulting, falls and getting up, stair offset) and drive.js. Do not edit here.
   Motion capture: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217; BVH conversion by Bruce Hahne.
   The clips Sprint Start, Hard Stop, Cut and Return, Turn Around, Take a Knee, Duck Walk, Jump Up, Stumble and Stagger Back are made from Ajian Motion 6.5:
MIT License

Copyright (c) 2026 Ajian Motion contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(function () {
if (!window.LabHost) return;

// The little of a 3D maths library that the movement system needs: vectors, turns, and stand-ins for everything it would draw (the Lab draws).
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } setY(y) { this.y = y; return this; } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; } sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; } addScalar(s) { this.x += s; this.y += s; this.z += s; return this; } addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  multiply(v) { this.x *= v.x; this.y *= v.y; this.z *= v.z; return this; } multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; } divideScalar(s) { return this.multiplyScalar(1 / s); } negate() { return this.multiplyScalar(-1); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; } cross(v) { const { x, y, z } = this; this.x = y * v.z - z * v.y; this.y = z * v.x - x * v.z; this.z = x * v.y - y * v.x; return this; }
  lengthSq() { return this.dot(this); } length() { return Math.sqrt(this.dot(this)); } normalize() { return this.divideScalar(this.length() || 1); } setLength(l) { return this.normalize().multiplyScalar(l); } clampLength(a, b) { const l = this.length(); return this.divideScalar(l || 1).multiplyScalar(Math.max(a, Math.min(b, l))); }
  distanceToSquared(v) { const x = this.x - v.x, y = this.y - v.y, z = this.z - v.z; return x * x + y * y + z * z; } distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); } lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; } lerpVectors(a, b, t) { return this.copy(a).lerp(b, t); }
  min(v) { return this.set(Math.min(this.x, v.x), Math.min(this.y, v.y), Math.min(this.z, v.z)); } max(v) { return this.set(Math.max(this.x, v.x), Math.max(this.y, v.y), Math.max(this.z, v.z)); } getComponent(i) { return i ? i === 1 ? this.y : this.z : this.x; } setComponent(i, v) { if (!i) this.x = v; else if (i === 1) this.y = v; else this.z = v; return this; } toArray() { return [this.x, this.y, this.z]; }
  applyQuaternion(q) { const { x, y, z } = this, a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); this.x = x + q.w * a + q.y * c - q.z * b; this.y = y + q.w * b + q.z * a - q.x * c; this.z = z + q.w * c + q.x * b - q.y * a; return this; }
}
class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } identity() { return this.set(0, 0, 0, 1); } copy(q) { return this.set(q.x, q.y, q.z, q.w); } clone() { return new Quaternion(this.x, this.y, this.z, this.w); } invert() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  normalize() { const l = Math.hypot(this.x, this.y, this.z, this.w) || 1; return this.set(this.x / l, this.y / l, this.z / l, this.w / l); } dot(q) { return this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w; }
  multiplyQuaternions(a, b) { return this.set(a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z); } multiply(q) { return this.multiplyQuaternions(this, q); } premultiply(q) { return this.multiplyQuaternions(q, this); }
  setFromAxisAngle(a, t) { const s = Math.sin(t / 2); return this.set(a.x * s, a.y * s, a.z * s, Math.cos(t / 2)); }
  setFromUnitVectors(a, b) { const r = a.dot(b) + 1; if (r < 1e-7) return (Math.abs(a.x) > Math.abs(a.z) ? this.set(-a.y, a.x, 0, 0) : this.set(0, -a.z, a.y, 0)).normalize(); return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x, r).normalize(); }
  setFromEuler(e) { const q = (x, y, z, t) => new Quaternion(x * Math.sin(t / 2), y * Math.sin(t / 2), z * Math.sin(t / 2), Math.cos(t / 2)); return this.copy(q(0, 1, 0, e.y).multiply(q(1, 0, 0, e.x)).multiply(q(0, 0, 1, e.z))); }      // order YXZ, the only one in use
  setFromRotationMatrix(m) { const [x, y, z] = m.c, t = x.x + y.y + z.z; if (t > 0) { const s = .5 / Math.sqrt(t + 1); return this.set((y.z - z.y) * s, (z.x - x.z) * s, (x.y - y.x) * s, .25 / s); } if (x.x > y.y && x.x > z.z) { const s = 2 * Math.sqrt(1 + x.x - y.y - z.z); return this.set(.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s); } if (y.y > z.z) { const s = 2 * Math.sqrt(1 + y.y - x.x - z.z); return this.set((y.x + x.y) / s, .25 * s, (z.y + y.z) / s, (z.x - x.z) / s); } const s = 2 * Math.sqrt(1 + z.z - x.x - y.y); return this.set((z.x + x.z) / s, (z.y + y.z) / s, .25 * s, (x.y - y.x) / s); }
  slerp(q, t) { let d = this.dot(q), s = 1; if (d < 0) { d = -d; s = -1; } let a = 1 - t, b = t; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); a = Math.sin(a * o) / n; b = Math.sin(t * o) / n; } b *= s; return this.set(this.x * a + q.x * b, this.y * a + q.y * b, this.z * a + q.z * b, this.w * a + q.w * b).normalize(); } slerpQuaternions(a, b, t) { return this.copy(a).slerp(b, t); }
}
class Matrix4 { makeBasis(x, y, z) { this.c = [x.clone(), y.clone(), z.clone()]; return this; } makeTranslation() { return this; } compose() { return this; } copy() { return this; } }
class Euler { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
const NIL = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : NIL, set: () => true, apply: () => NIL, construct: () => NIL });      // anything that would be drawn
const THREE = new Proxy({ Vector3, Quaternion, Matrix4, Euler }, { get: (t, k) => t[k] || NIL });
const LAB = { dt: 0, balls: [], hits: [] }, TAU = Math.PI * 2, skinUniforms = () => NIL, makeSkin = () => NIL, makeFlat = () => NIL, muscles = () => 0, REG = [], REGOF = [];

class FastDoll { start() { } step() { } out() { } hit() { } }
class Flesh { step() { } }

// Skeleton, pose maths and the procedural skinned body.
// Every bone has an identity rotation in the bind pose, so a bone's world rotation is "how far it turned from bind".
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Qn=()=>new THREE.Quaternion();
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sat=x=>x<0?0:x>1?1:x;
const smooth=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)};
const wrapPi=a=>{a=(a+Math.PI)%(2*Math.PI);return (a<0?a+2*Math.PI:a)-Math.PI};
const damp=(a,b,rate,dt)=>b+(a-b)*Math.exp(-rate*dt);
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const axq=(ax,a)=>Qn().setFromAxisAngle(ax,a);
const rx=a=>axq(X,a), ry=a=>axq(Y,a), rz=a=>axq(Z,a);

const ARM_A=0.873, AD=V(Math.cos(ARM_A),-Math.sin(ARM_A),0); // rest arm direction, 50 degrees below horizontal
const SH=V(.188,1.44,-.015), EL=SH.clone().addScaledVector(AD,.285), WR=EL.clone().addScaledVector(AD,.255);
const BONES=(()=>{const b=[['pelvis',-1,[0,.98,0]],['spine',0,[0,1.08,-.01]],['chest',1,[0,1.26,-.012]],['neck',2,[0,1.5,-.015]],['head',3,[0,1.6,.002]]];
  for(const [s,m] of [['L',1],['R',-1]]){const o=b.length;
    b.push(['clav'+s,2,[.03*m,1.45,-.01]],['uarm'+s,o,[SH.x*m,SH.y,SH.z]],['farm'+s,o+1,[EL.x*m,EL.y,EL.z]],['hand'+s,o+2,[WR.x*m,WR.y,WR.z]],
      ['thigh'+s,0,[.095*m,.93,0]],['shin'+s,o+4,[.1*m,.51,.004]],['foot'+s,o+5,[.1*m,.085,-.02]],['toe'+s,o+6,[.103*m,.028,.115]]);}
  return b.map(([name,parent,p])=>({name,parent,p:V(...p)}));})();
const NB=BONES.length, BI=Object.fromEntries(BONES.map((b,i)=>[b.name,i]));
const OFF=BONES.map(b=>b.parent<0?b.p.clone():b.p.clone().sub(BONES[b.parent].p));
const DESC=BONES.map((_,i)=>{const s=new Set([i]);for(let j=i+1;j<NB;j++)if(s.has(BONES[j].parent))s.add(j);s.delete(i);return[...s]});
const LEG=OFF[BI.shinL].length()+OFF[BI.footL].length();

function basisQ(dir,nrm,out=Qn()){ // Y along dir, X along nrm (made square)
  const y=dir.clone().normalize(), z=nrm.clone().cross(y).normalize(), x=y.clone().cross(z);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));}
function rotvec(q,out){let {x,y,z,w}=q;if(w<0){x=-x;y=-y;z=-z;w=-w}const s=Math.hypot(x,y,z),k=s<1e-7?2:2*Math.atan2(s,w)/s;return out.set(x*k,y*k,z*k)}
function fromRotvec(r,out){const a=r.length();if(a<1e-7)return out.set(r.x/2,r.y/2,r.z/2,1).normalize();const s=Math.sin(a/2)/a;return out.set(r.x*s,r.y*s,r.z*s,Math.cos(a/2))}

class Pose{
  constructor(){this.lq=BONES.map(Qn);this.wq=BONES.map(Qn);this.wp=BONES.map(()=>V());this.pp=V(0,.98,0);this.rp=V();this.rq=Qn()}
  copy(o){for(let i=0;i<NB;i++){this.lq[i].copy(o.lq[i]);this.wq[i].copy(o.wq[i]);this.wp[i].copy(o.wp[i])}this.pp.copy(o.pp);this.rp.copy(o.rp);this.rq.copy(o.rq);return this}
  bone(j){const p=BONES[j].parent;if(p<0){this.wq[0].multiplyQuaternions(this.rq,this.lq[0]);this.wp[0].copy(this.pp).applyQuaternion(this.rq).add(this.rp)}
    else{this.wq[j].multiplyQuaternions(this.wq[p],this.lq[j]);this.wp[j].copy(OFF[j]).applyQuaternion(this.wq[p]).add(this.wp[p])}}
  fk(){for(let i=0;i<NB;i++)this.bone(i);return this}
  below(i){for(const j of DESC[i])this.bone(j)}
  setW(i,q){const p=BONES[i].parent;this.lq[i].copy(p<0?this.rq:this.wq[p]).invert().multiply(q);this.wq[i].copy(q);this.below(i)}
  turn(i,dq){this.setW(i,dq.clone().multiply(this.wq[i]))}
  shift(d){for(const p of this.wp)p.add(d);this.pp.add(d.clone().applyQuaternion(this.rq.clone().invert()))}
  at(i,bind,out=V()){return out.copy(bind).sub(BONES[i].p).applyQuaternion(this.wq[i]).add(this.wp[i])} // bind-space point carried by bone i
  // Analytic two-bone IK: law of cosines gives the bend, the pole vector picks the plane.
  ik(a,b,c,target,pole,restPole){
    const A=this.wp[a],l1=OFF[b].length(),l2=OFF[c].length(),d=target.clone().sub(A);
    const len=clamp(d.length(),Math.abs(l1-l2)+.02,(l1+l2)*.9992);d.normalize();
    const pv=pole.clone().addScaledVector(d,-pole.dot(d));if(pv.lengthSq()<1e-6)pv.set(.01,.02,1);pv.normalize();
    const ca=clamp((l1*l1+len*len-l2*l2)/(2*l1*len),-1,1),sa=Math.sqrt(1-ca*ca);
    const K=A.clone().addScaledVector(d,l1*ca).addScaledVector(pv,l1*sa),C=A.clone().addScaledVector(d,len),n=d.clone().cross(pv);
    const r1=OFF[b].clone().normalize(),rn=r1.clone().cross(restPole).normalize(),r2=OFF[c].clone().normalize();
    this.setW(a,basisQ(K.clone().sub(A),n).multiply(basisQ(r1,rn).invert()));
    this.setW(b,basisQ(C.clone().sub(K),n).multiply(basisQ(r2,rn).invert()));}
}
const REST=new Pose().fk();

const HP=V(-Math.sin(ARM_A),-Math.cos(ARM_A),0);

// The test hall: oriented boxes on a floor at y=0, plus the queries every effect uses (ground probe, ray, sphere contact).
const World={boxes:[],mats:null,
  add(x,y,z,sx,sy,sz,mat='concrete',ryA=0,rxA=0,rzA=0){const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rxA,ryA,rzA,'YXZ'));
    const b={c:V(x,y,z),h:V(sx/2,sy/2,sz/2),q,iq:q.clone().invert(),mat,flat:Math.abs(rxA)+Math.abs(rzA)<1e-4};
    const e=V();for(const[ax,s]of[[X,b.h.x],[Y,b.h.y],[Z,b.h.z]]){const a=ax.clone().applyQuaternion(q);e.x+=Math.abs(a.x)*s;e.y+=Math.abs(a.y)*s;e.z+=Math.abs(a.z)*s}
    b.min=b.c.clone().sub(e);b.max=b.c.clone().add(e);this.boxes.push(b);return b},
  // slab test in the box's own frame; returns the entry distance and leaves the normal in RN
  hit(b,o,d,max){const p=RO.copy(o).sub(b.c).applyQuaternion(b.iq),v=RD.copy(d).applyQuaternion(b.iq);let t0=-1e9,t1=max,ax=-1,sg=1;
    for(let i=0;i<3;i++){const pi=p.getComponent(i),vi=v.getComponent(i),h=b.h.getComponent(i);if(Math.abs(vi)<1e-8){if(Math.abs(pi)>h)return Infinity;continue}
      let a=(-h-pi)/vi,c=(h-pi)/vi,s=-1;if(a>c){const k=a;a=c;c=k;s=1}if(a>t0){t0=a;ax=i;sg=s}if(c<t1)t1=c;if(t0>t1)return Infinity}
    if(t0<0||ax<0)return Infinity;RN.set(0,0,0).setComponent(ax,sg).applyQuaternion(b.q);return t0},
  ground(x,z,from,out=GN){let y=0;out.set(0,1,0);this.last=null;for(const b of this.boxes){if(x<b.min.x||x>b.max.x||z<b.min.z||z>b.max.z||b.min.y>from||b.max.y<y)continue;
      const t=this.hit(b,GO.set(x,Math.max(from,-1),z),DOWN,50);if(t<Infinity&&from-t>y){y=from-t;out.copy(RN);this.last=b}
      else if(b.max.y>from&&t===Infinity){/* started inside: something taller than a step */}}return y},
  ray(o,d,max,n){let best=max,hit=false;for(const b of this.boxes){const t=this.hit(b,o,d,best);if(t<best){best=t;hit=true;n&&n.copy(RN)}}
    if(d.y<-1e-6){const t=-o.y/d.y;if(t<best){best=t;hit=true;n&&n.set(0,1,0)}}return hit?best:Infinity},
  // deepest contact of a sphere: depth>0 means touching, normal in out
  sphere(p,r,list,cb){if(p.y<r)cb(r-p.y,UP);for(const b of list){if(p.x<b.min.x-r||p.x>b.max.x+r||p.y<b.min.y-r||p.y>b.max.y+r||p.z<b.min.z-r||p.z>b.max.z+r)continue;
      const l=SL.copy(p).sub(b.c).applyQuaternion(b.iq),h=b.h,cx=clamp(l.x,-h.x,h.x),cy=clamp(l.y,-h.y,h.y),cz=clamp(l.z,-h.z,h.z);let dx=l.x-cx,dy=l.y-cy,dz=l.z-cz,d2=dx*dx+dy*dy+dz*dz;
      if(d2>r*r)continue;if(d2>1e-10){const d=Math.sqrt(d2);cb(r-d,SN.set(dx/d,dy/d,dz/d).applyQuaternion(b.q))}
      else{const a=h.x-Math.abs(l.x),e=h.y-Math.abs(l.y),c=h.z-Math.abs(l.z);if(e<=a&&e<=c)SN.set(0,Math.sign(l.y)||1,0);else if(a<c)SN.set(Math.sign(l.x)||1,0,0);else SN.set(0,0,Math.sign(l.z)||1);cb(r+Math.min(a,e,c),SN.applyQuaternion(b.q))}}},
  near(p,R){return this.boxes.filter(b=>p.x>b.min.x-R&&p.x<b.max.x+R&&p.z>b.min.z-R&&p.z<b.max.z+R&&p.y>b.min.y-R&&p.y<b.max.y+R)},
};
const RO=V(),RD=V(),RN=V(),GN=V(),GO=V(),SL=V(),SN=V(),UP=V(0,1,0),DOWN=V(0,-1,0);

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

// Motion capture playback, motion matching, and the blend that hides every switch between sources.
const MO={ready:false,clips:{},byTag:{}};
const MIR=BONES.map(b=>/[LR]$/.test(b.name)&&b.parent>=0?BI[b.name.slice(0,-1)+(b.name.endsWith('L')?'R':'L')]:BI[b.name]);
MO.load=async function(){const M=window.MOTION,raw=Uint8Array.from(atob(M.b64),c=>c.charCodeAt(0)),st=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate')),by=new Uint8Array(await new Response(st).arrayBuffer());M.b64='';
  const N=M.frames,ch=M.ch,D=this.D=new Int16Array(N*ch);let o=0;for(let k=0;k<ch;k++){let t=0;for(const c of M.clips){let p1=0,p2=0;for(let i=0;i<c.len;i++,t++){const d=(by[o+t]|by[o+N+t]<<8)<<16>>16,v=(d+(i>1?2*p1-p2:p1))<<16>>16;D[t*ch+k]=v;p2=p1;p1=v}}o+=2*N}
  this.con=by.slice(o,o+N);this.ch=ch;let s=0;for(const c of M.clips){c.s=s;c.e=s+c.len;s+=c.len;(this.byTag[c.tag]=this.byTag[c.tag]||[]).push(c)}this.clipOf=new Uint16Array(N);M.clips.forEach((c,i)=>this.clipOf.fill(i,c.s,c.e));this.list=M.clips;
  this.db={mm:this.build('mm'),hurt:this.build('hurt')};this.ready=true};
MO.root=function(f,m,out){const o=f*this.ch,D=this.D,k=m?-1:1;out.x=k*D[o]/1000;out.z=D[o+1]/1000;out.yaw=k*D[o+2]/8000;return out};
MO.pose=function(f,m,p,act){const i=Math.floor(f),c=this.list[this.clipOf[i]],j=Math.min(i+1,c.e-1),u=f-i,ch=this.ch,D=this.D,a=i*ch,b=j*ch,s=act?4000:8000;p.pp.set(lerp(D[a+3],D[b+3],u)/s*(m?-1:1),lerp(D[a+4],D[b+4],u)/s,lerp(D[a+5],D[b+5],u)/s);
  for(let k=0;k<NB;k++){const q=p.lq[m?MIR[k]:k],x=a+6+k*4,y=b+6+k*4,g=m?-1:1;q.set(lerp(D[x],D[y],u),g*lerp(D[x+1],D[y+1],u),g*lerp(D[x+2],D[y+2],u),lerp(D[x+3],D[y+3],u)).normalize()}return p};
MO.contact=function(f,m){const c=this.con[Math.min(this.con.length-1,Math.round(f))];return m?((c&1)<<1|(c&2)>>1):c};
// 27 numbers per frame: feet (place, speed), hips (speed), and the next second of path and facing
MO.build=function(tag){const cl=this.byTag[tag]||[],F=[],idx=[];const p=new Pose(),R={},R2={};const fl=BI.footL,fr=BI.footR;
  for(const m of[0,1])for(const c of cl){const P=[];for(let i=c.s;i<c.e;i++){this.pose(i,m,p);p.rp.set(0,0,0);p.rq.identity();p.fk();this.root(i,m,R);const q=ry(R.yaw),w=v=>v.clone().applyQuaternion(q).add(V(R.x,0,R.z));P.push({x:R.x,z:R.z,yaw:R.yaw,l:p.wp[fl].clone(),r:p.wp[fr].clone(),wl:w(p.wp[fl]),wr:w(p.wp[fr]),wh:w(p.wp[0])})}
    const n=P.length;for(let i=0;i<n-6;i++){const a=P[i],b=P[Math.min(n-1,i+1)],iq=ry(-a.yaw),v=(k)=>b[k].clone().sub(a[k]).multiplyScalar(30).applyQuaternion(iq);const f=[...a.l.toArray(),...a.r.toArray(),...v('wl').toArray(),...v('wr').toArray(),...v('wh').toArray()];
      const vx=(P[n-1].x-P[n-4].x)*10,vz=(P[n-1].z-P[n-4].z)*10;for(const t of[10,20,30]){const e=P[Math.min(n-1,i+t)],ov=Math.max(0,i+t-(n-1))/30,d=V(e.x+vx*ov-a.x,0,e.z+vz*ov-a.z).applyQuaternion(iq);f.push(d.x,d.z)}for(const t of[10,20,30]){const e=P[Math.min(n-1,i+t)],y=e.yaw-a.yaw;f.push(Math.sin(y),Math.cos(y))}F.push(f);idx.push([c.s+i,m])}}
  const K=27,n=F.length,X=new Float32Array(n*K),mu=new Float32Array(K),sd=new Float32Array(K);const W=[.8,.8,.8,.8,.8,.8,1,1,1,1,1,1,1.2,.4,1.2,1.7,1.7,1.7,1.7,1.7,1.7,1.5,1.5,1.5,1.5,1.5,1.5];const G=[[0,6],[6,12],[12,15],[15,21],[21,27]];
  for(let k=0;k<K;k++){let s=0;for(const f of F)s+=f[k];mu[k]=s/n}for(const[a,b]of G){let s=0;for(const f of F)for(let k=a;k<b;k++)s+=(f[k]-mu[k])**2;s=Math.sqrt(s/n/(b-a))||1;for(let k=a;k<b;k++)sd[k]=W[k]/s/Math.sqrt((b-a)/3)}
  F.forEach((f,i)=>{for(let k=0;k<K;k++)X[i*K+k]=(f[k]-mu[k])*sd[k]});const at=new Map();idx.forEach(([f,m],i)=>at.set(f*2+m,i));return{n,K,X,mu,sd,frame:Int32Array.from(idx,x=>x[0]),mir:Uint8Array.from(idx,x=>x[1]),at}};

class Matcher{
  constructor(){this.f=0;this.m=0;this.since=9;this.tag='mm';this.cost=0;this.jumps=0;this.q=new Float32Array(27)}
  // want: local desired velocity now, spring rate, facing error. Returns true on a jump to another place in the data.
  step(dt,v,goal,rate,dyaw,tag){const db=MO.db[tag];let jump=false;if(tag!==this.tag||!this.live){this.tag=tag;this.live=true;this.since=9;this.f=db.frame[0];this.m=0}
    const c0=MO.list[MO.clipOf[Math.floor(this.f)]];const a={},b={};this.f+=dt*30;this.since+=dt;let end=this.f>=c0.e-7;if(this.f>c0.e-1.01)this.f=c0.e-1.01;
    if(this.since>.1||end){this.since=0;const q=this.q,K=27,X=db.X,here=db.at.get(Math.floor(this.f)*2+this.m);if(here!=null)for(let k=0;k<12;k++)q[k]=X[here*K+k];
      const put=(k,x)=>q[k]=(x-db.mu[k])*db.sd[k];put(12,v.x);q[13]=0;put(14,v.z);[1/3,2/3,1].forEach((t,i)=>{const e=(1-Math.exp(-rate*t))/rate;put(15+i*2,goal.x*t+(v.x-goal.x)*e);put(16+i*2,goal.z*t+(v.z-goal.z)*e);const y=dyaw*(1-Math.exp(-4.5*t));put(21+i*2,Math.sin(y));put(22+i*2,Math.cos(y))});
      let best=1e9,bi=-1,cur=1e9;const dist=(i,lim)=>{let s=0,o=i*K;for(let k=15;k<27;k++){const d=X[o+k]-q[k];s+=d*d}if(s>lim)return s;for(let k=0;k<15;k++){const d=X[o+k]-q[k];s+=d*d}return s};
      if(here!=null&&!end)cur=dist(here,1e9);best=cur*.86-.05;for(let i=0;i<db.n;i++){const s=dist(i,best);if(s<best){best=s;bi=i}}
      this.cost=bi<0?cur:best;if(bi>=0){const nf=db.frame[bi],nm=db.mir[bi];if(nm!==this.m||Math.abs(nf-this.f)>7){this.f=nf;this.m=nm;jump=true;this.jumps++}}}
    return jump}
  // root movement of the clip over the last dt, in its own frame
  delta(dt){const i=Math.floor(this.f),c=MO.list[MO.clipOf[i]],j=Math.min(i+1,c.e-1),a=MO.root(i,this.m,{}),b=MO.root(j,this.m,{});const d=V(b.x-a.x,0,b.z-a.z).applyQuaternion(ry(-a.yaw)).multiplyScalar(dt*30);return{x:d.x,z:d.z,yaw:wrapPi(b.yaw-a.yaw)*dt*30}}
  clip(){return MO.list[MO.clipOf[Math.floor(this.f)]]}
  // when and where this foot lands next, relative to the root now
  landing(side){const i=Math.floor(this.f),c=this.clip(),bit=side>0?1:2;let j=i,b=i;while(j<c.e-1&&j<i+22&&!(MO.contact(j,this.m)&bit))j++;while(b>c.s&&b>i-22&&!(MO.contact(b,this.m)&bit))b--;const p=Matcher.P;MO.pose(j,this.m,p);p.rp.set(0,0,0);p.rq.identity();p.fk();const a=MO.root(i,this.m,{}),e=MO.root(j,this.m,{});const w=p.wp[side>0?BI.footL:BI.footR].clone().applyQuaternion(ry(e.yaw)).add(V(e.x-a.x,0,e.z-a.z)).applyQuaternion(ry(-a.yaw));return{s:sat((this.f-b)/Math.max(1,j-b)),x:w.x,z:w.z,yaw:e.yaw-a.yaw}}
}
Matcher.P=new Pose();

// Inertial blending: remember how far (and how fast) the old pose was from the new one, and let that difference die out
// on a critically damped spring, so neither position nor speed jumps when the source changes.
class Inert{
  constructor(){const m=()=>BONES.map(()=>V());this.r=m();this.v=m();this.x=V();this.xv=V();this.a=0;this.h=.11}
  // prev/prev2: the last two poses shown; next: where the new source will be one frame later (optional)
  begin(prev,prev2,p,next,dt,h=.11){this.h=h;this.a=1;const q=Qn(),w=Qn(),t=V();for(let i=0;i<NB;i++){const A=i?prev.lq[i]:prev.wq[0],A2=i?prev2.lq[i]:prev2.wq[0],B=i?p.lq[i]:p.wq[0];rotvec(q.copy(B).invert().premultiply(A),this.r[i]);
      if(next){rotvec(w.copy(A2).invert().premultiply(A),this.v[i]);rotvec(w.copy(B).invert().premultiply(i?next.lq[i]:next.wq[0]),t);this.r[i].add(t);this.v[i].sub(t).divideScalar(dt).clampLength(0,14)}else this.v[i].set(0,0,0)}
    this.x.copy(prev.wp[0]).sub(p.wp[0]).clampLength(0,1.2);if(next){this.x.add(next.wp[0]).sub(p.wp[0]);this.xv.copy(prev.wp[0]).sub(prev2.wp[0]).sub(next.wp[0]).add(p.wp[0]).divideScalar(dt).clampLength(0,3)}else this.xv.set(0,0,0)}
  apply(p,dt){if(this.a<.003){this.a=0;return}const y=1.68/this.h,e=Math.exp(-y*dt);this.a*=Math.exp(-.693/this.h*dt);const step=(x,v)=>{for(const k of['x','y','z']){const j=v[k]+y*x[k];x[k]=e*(x[k]+j*dt);v[k]=e*(v[k]-j*y*dt)}};const q=Qn();
    for(let i=1;i<NB;i++){step(this.r[i],this.v[i]);p.lq[i].premultiply(fromRotvec(this.r[i],q))}step(this.r[0],this.v[0]);step(this.x,this.xv);q.copy(fromRotvec(this.r[0],Qn())).multiply(p.wq[0]);p.lq[0].copy(p.rq).invert().multiply(q);p.pp.add(this.x.clone().applyQuaternion(p.rq.clone().invert()));p.fk()}
}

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
    }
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
const makeLauncher = () => NIL;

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

// ---------------------------------------------------------------- drive.js: a Lab character on the movement system
/* uprights   the movement system's own body (21 joints, 1.8 m) runs in its own small world; the character takes its turns bone by bone, at its own size, and its legs (and hands on an edge) are solved to the same contacts
   beasts     their own Walk, Trot and Run (Pace), steered: the spine bends into the turn, head first, tail last
   The character stays in the middle: the ground and the course move. */
const H = window.LabHost, { S, HOOKS, toast } = H, LA = window.LabAnim;
const D = { on: false, m: null, c: null, kind: '', joy: null, keys: {}, K: 1, b: null, yaw: 0, v: 0, course: true, mesh: null, jump: false, turn: 0, was: null };
const el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : e.setAttribute(k, a[k]); e.append(...c); return e; };
const g3 = (a, i) => V(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), g4 = (a, i) => new Quaternion(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]);
// ---- the course, in the system's metres: [x, z, width, height, depth, bottom]
const COURSE = [[0, 5.5, 4.6, .5, .28, 0], [0, 11, 4.6, .95, .30, 0], ...Array.from({ length: 6 }, (_, i) => [0, 16 + .3 * (i + .5), 4.6, .17 * (i + 1), .3, 0]), [0, 19.3, 4.6, 1.02, 3, 0], [0, 26, 5, 2.1, 3, 0], [-6.5, 6, 4, 1.3, 2.4, 0], [6.5, 5, 3.0, .22, .24, 1.14], [6.5, 11, 3.6, .62, .3, 0]];
for (const [x, z, w, h, d, y] of COURSE) World.add(x, y + h / 2, z, w, h, d); for (const s of [-1.55, 1.55]) World.add(6.5 + s, .68, 5, .14, 1.36, .24);
const BOXES = World.boxes.slice();
function courseGLB() {
  const MAT = [[[.085, .09, .098], .0, .86], [[.035, .036, .04], .5, .5], [[.02, .02, .02], 0, .4, [1, .46, .10]]], G = MAT.map(() => ({ p: [], n: [], i: [] }));
  const box = (q, x0, x1, y0, y1, z0, z1, e) => { const g = G[q], F = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]], lo = [x0, y0, z0], hi = [x1, y1, z1]; for (const [a, s] of F) { const u = (a + 1) % 3, v = (a + 2) % 3, b = g.p.length / 3, n = [0, 0, 0]; n[a] = s; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const P = [0, 0, 0]; P[a] = s > 0 ? hi[a] : lo[a]; P[u] = i ? hi[u] - e : lo[u] + e; P[v] = j ? hi[v] - e : lo[v] + e; g.p.push(...P); g.n.push(...n); } g.i.push(...(s > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2])); }
    if (e > 0) for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const su of [1, -1]) for (const sv of [1, -1]) { const b = g.p.length / 3, n = [0, 0, 0]; n[u] = su * .7071; n[v] = sv * .7071; for (const [t, k] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const P = [0, 0, 0]; P[a] = t ? hi[a] - e : lo[a] + e; P[u] = (su > 0 ? hi[u] : lo[u]) - (k ? su * e : 0); P[v] = (sv > 0 ? hi[v] : lo[v]) - (k ? 0 : sv * e); g.p.push(...P); g.n.push(...n); } g.i.push(...(su * sv > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2])); } } };
  for (const b of BOXES) { const a = b.min, c = b.max, t = Math.min(.07, (c.y - a.y) * .3); box(0, a.x, c.x, a.y, c.y - t, a.z, c.z, .008); box(1, a.x - .012, c.x + .012, c.y - t, c.y, a.z - .012, c.z + .012, .012); if (c.x - a.x > 1) for (const s of [a.z - .0165, c.z + .0125]) box(2, a.x + .06, c.x - .06, c.y - t * .62, c.y - t * .38, s, s + .004, 0); }
  const bin = [], views = [], acc = []; let off = 0; const add = (arr, ct, type, tgt) => { const u = new Uint8Array(arr.buffer); views.push({ buffer: 0, byteOffset: off, byteLength: u.length, target: tgt }); bin.push(u); off += u.length; const a = { bufferView: views.length - 1, componentType: ct, count: arr.length / (type === 'SCALAR' ? 1 : 3), type }; if (type === 'VEC3') { a.min = [1e9, 1e9, 1e9]; a.max = [-1e9, -1e9, -1e9]; arr.forEach((v, i) => { a.min[i % 3] = Math.min(a.min[i % 3], v); a.max[i % 3] = Math.max(a.max[i % 3], v); }); } acc.push(a); return acc.length - 1; };
  const prims = G.map((g, q) => ({ attributes: { POSITION: add(new Float32Array(g.p), 5126, 'VEC3', 34962), NORMAL: add(new Float32Array(g.n), 5126, 'VEC3', 34962) }, indices: add(new Uint32Array(g.i), 5125, 'SCALAR', 34963), material: q }));
  const J = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'course', mesh: 0 }], meshes: [{ primitives: prims }], materials: MAT.map(([c, m, r, e], i) => ({ name: ['block', 'edge', 'light'][i], pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: m, roughnessFactor: r }, ...(e ? { emissiveFactor: e, extensions: { KHR_materials_emissive_strength: { emissiveStrength: 2 } } } : {}) })), extensionsUsed: ['KHR_materials_emissive_strength'], accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] };
  const js = new TextEncoder().encode(JSON.stringify(J)), jl = (js.length + 3) & ~3, out = new Uint8Array(28 + jl + off), d = new DataView(out.buffer); [0x46546C67, 2, out.length, jl, 0x4E4F534A].forEach((v, i) => d.setUint32(i * 4, v, true)); out.fill(32, 20, 20 + jl); out.set(js, 20); d.setUint32(20 + jl, off, true); d.setUint32(24 + jl, 0x004E4942, true); let p = 28 + jl; for (const u of bin) { out.set(u, p); p += u.length; } return out.buffer;
}
// ---- which bones are which
function bones(m) {
  const N = m.nodes, J = m.skins[0].joints, f = (...n) => { for (const x of n) { const i = J.find(q => N[q].name === x); if (i !== undefined) return i; } return -1; }, x = f('mixamorig:Hips') >= 0, B = {}, M = 'mixamorig:';
  if (x) { Object.assign(B, { hips: f(M + 'Hips'), s0: f(M + 'Spine'), spine: f(M + 'Spine1'), chest: f(M + 'Spine2'), neck: f(M + 'Neck'), head: f(M + 'Head') }); for (const [s, w] of [['L', 'Left'], ['R', 'Right']]) Object.assign(B, { ['clav' + s]: f(M + w + 'Shoulder'), ['uarm' + s]: f(M + w + 'Arm'), ['farm' + s]: f(M + w + 'ForeArm'), ['hand' + s]: f(M + w + 'Hand'), ['thigh' + s]: f(M + w + 'UpLeg'), ['shin' + s]: f(M + w + 'Leg'), ['foot' + s]: f(M + w + 'Foot'), ['toe' + s]: f(M + w + 'ToeBase') }); }
  else { const three = f('spine3') >= 0; Object.assign(B, { hips: f('hips'), s0: three ? f('spine1') : f('spine0'), spine: three ? f('spine2') : f('spine'), ribs: f('ribs'), chest: three ? f('spine3') : f('chest', 'spine1'), neck: f('neck'), head: f('head') }); for (const s of 'LR') Object.assign(B, { ['clav' + s]: f('clav.' + s), ['uarm' + s]: f('arm.' + s, 'upperarm.' + s), ['farm' + s]: f('forearm.' + s, 'fore.' + s), ['hand' + s]: f('hand.' + s), ['thigh' + s]: f('thigh.' + s, 'leg.' + s), ['shin' + s]: f('shin.' + s), ['foot' + s]: f('foot.' + s), ['toe' + s]: f('toe.' + s) }); }
  if (f('ankle.L') >= 0 || ['hips', 'chest', 'head', 'uarmL', 'uarmR', 'farmL', 'farmR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'].some(k => B[k] < 0)) return null; return B;
}
function kindOf(m) { if (!m || !m.skins[0] || !m.anims.length) return ''; const L = LA.rig(m); if (bones(m) && L.biped) return 'upright'; return L.paces.length && L.legs.length >= 2 && !L.guess ? 'beast' : ''; }
// ---- uprights
function fit(m) {
  const L = LA.rig(m), B = bones(m), R = L.R, p = i => g3(R.p, i), mid = p(B.thighL).add(p(B.thighR)).multiplyScalar(.5), floor = Math.min(m.min[1], R.p[B.footL * 3 + 1] - .01 * L.height), K = (mid.y - floor) / BONES[BI.thighL].p.y, C = {}, al = m.skins[0].alive || {};
  for (const s of 'LR') { for (const [a, b] of [['uarm', 'farm'], ['farm', 'hand'], ['thigh', 'shin'], ['shin', 'foot']]) { const i = B[a + s], j = B[b + s]; C[a + s] = j < 0 ? (C['uarm' + s] || Qn()).clone() : Qn().setFromUnitVectors(p(j).sub(p(i)).normalize(), OFF[BI[b + s]].clone().normalize()); } C['hand' + s] = C['farm' + s].clone(); }
  const at = new Map(); for (const k in B) if (B[k] >= 0) at.set(B[k], k); const leg = s => ({ a: B['thigh' + s], b: B['shin' + s], c: B['foot' + s] }), arm = s => ({ a: B['uarm' + s], b: B['farm' + s], c: B['hand' + s] });
  return { B, K, C, at, mid, floor, dead: !!al.dead, leg, arm, slow: K > 1.6 ? Math.pow(K, -.38) : 1, footY: { L: R.p[B.footL * 3 + 1] - floor, R: R.p[B.footR * 3 + 1] - floor }, W: { p: new Float32Array(L.W.p.length), r: new Float32Array(L.W.r.length), s: new Float32Array(L.W.s.length) } };
}
function follow(m, c, out) {
  const b = D.b, { B, K, C, at, W } = b, L = m.live, R = L.R, p = c.pose, w = n => p.wq[BI[n]], T = {}, half = (a, e, k) => a.clone().slerp(e, k);
  T.hips = w('pelvis').clone(); T.spine = w('spine').clone(); T.chest = w('chest').clone(); T.s0 = half(T.hips, T.spine, .5); T.ribs = half(T.spine, T.chest, .5); T.neck = w('neck').clone(); T.head = w('head').clone();
  if (b.dead && c.state === 'move') { const lat = X.clone().applyQuaternion(p.rq), k0 = c.S.hurt ? .25 : 1, q = axq(lat, .13 * k0); for (const k of ['ribs', 'chest', 'neck', 'head']) T[k].premultiply(k === 'ribs' ? axq(lat, .07 * k0) : q); }
  for (const s of 'LR') { const reach = b.dead && c.state === 'move' ? axq(X.clone().applyQuaternion(p.rq), s === 'L' ? -.55 : -.25) : null; for (const k of ['uarm', 'farm', 'hand', 'thigh', 'shin']) { T[k + s] = w(k + s).clone().multiply(C[k + s]); if (reach && /arm|hand/.test(k)) T[k + s].premultiply(reach); } T['foot' + s] = w('foot' + s).clone(); T['toe' + s] = w('toe' + s).clone(); const r = T.chest.clone().invert().multiply(T['uarm' + s]), v = V(); rotvec(r, v).multiplyScalar(.17).clampLength(0, .42); T['clav' + s] = T.chest.clone().multiply(fromRotvec(v, Qn())); }
  out.t.set(m.rest.t); out.r.set(m.rest.r); out.s.set(m.rest.s); const o = V(-c.pos.x, 0, -c.pos.z), mm = p.wp[BI.thighL].clone().add(p.wp[BI.thighR]).multiplyScalar(.5).add(o).multiplyScalar(K).add(V(b.mid.x, b.floor, b.mid.z)), Wr = b.Wr || (b.Wr = m.nodes.map(Qn)), q = Qn();
  for (const i of m.order) { const pa = m.nodes[i].parent, k = at.get(i); if (k) { Wr[i].copy(T[k]).multiply(g4(R.r, i)); q.copy(Wr[i]); if (pa >= 0) q.premultiply(Wr[pa].clone().invert()); q.normalize(); out.r.set([q.x, q.y, q.z, q.w], i * 4); } else { q.copy(g4(m.rest.r, i)); Wr[i].copy(q); if (pa >= 0) Wr[i].premultiply(Wr[pa]); } }
  LA.fk(m, out, W); LA.setPos(m, out, W, B.hips, mm.clone().add(g3(R.p, B.hips).sub(b.mid).applyQuaternion(T.hips)).toArray());
  const to = n => p.wp[BI[n]].clone().add(o), up = Y;
  if (c.state !== 'down') for (const s of 'LR') { const f = to('foot' + s), wide = V(R.p[B['thigh' + s] * 3] - b.mid.x - (s === 'L' ? 1 : -1) * .095 * K, 0, 0).applyQuaternion(T.hips); f.y -= ANK; f.multiplyScalar(K).add(V(b.mid.x, b.floor, b.mid.z)).add(wide).addScaledVector(up.clone().applyQuaternion(w('foot' + s)), b.footY[s]); LA.limb(m, out, W, b.leg(s), f.toArray());
    const k = c.state === 'trav' ? 1 : c.state === 'getup' ? .6 : 0; if (k && B['hand' + s] >= 0) { const h = to('hand' + s).multiplyScalar(K).add(V(b.mid.x, b.floor, b.mid.z)), n = g3(W.p, B['hand' + s]).lerp(h, k); LA.limb(m, out, W, b.arm(s), n.toArray()); } }
  for (let i = 0; i < m.nodes.length; i++) if (/^grip\.[LR]$/.test(m.nodes[i].name)) { const v = c.state === 'trav' ? .55 : c.state === 'down' ? .25 : .3 + .12 * Math.min(4, Math.hypot(c.vel.x, c.vel.z)) * (b.dead ? -.5 : 1); out.t.set([v, v * 1.1, v * .8], i * 3); }
}
function stick() { const k = D.keys; let x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), y = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0), l = Math.hypot(x, y); if (l) { const f = k.shift ? 1 : .62; x *= f / l; y *= f / l; } if (D.joy) { x = D.joy.x; y = D.joy.y; } l = Math.min(1, Math.hypot(x, y)); return { l, a: Math.atan2(x, y) + S.cam.yaw + Math.PI }; }
function upright(m, dt, out) {
  const c = D.c, b = D.b, s = stick(), top = b.dead ? 2.6 : 4.6, sp = s.l < .06 ? 0 : lerp(.55, top, s.l ** 1.6); let n = 0; D.acc = Math.min(.1, (D.acc || 0) + dt * b.slow);
  while (D.acc >= 1 / 60 && n++ < 4) { D.acc -= 1 / 60; const h = 1 / 60; LAB.dt = h; c.S.mm = MO.ready ? 1 : 0; c.S.hurt = b.dead && sp < 1.3 ? 1 : 0; c.pre(h, { wx: Math.sin(s.a) * sp, wz: Math.cos(s.a) * sp, jump: D.jump }); D.jump = false; if (c.rag.live) Ragdoll.stepAll([c.rag], h); c.post(h); }
  follow(m, c, out); S.scroll = c.pos.z * b.K; S.scrollX = c.pos.x * b.K; D.lift = damp(D.lift || 0, c.bodyY * b.K, 6, dt); D.yaw = c.yaw; return Math.hypot(c.vel.x, c.vel.z) * b.K * b.slow;
}
// ---- beasts
function beast(m, A, dt, out) {
  const L = m.live, s = stick(), top = m.anims[L.paces[L.paces.length - 1]].speed; L.pace = s.l < .06 ? 0 : top * s.l ** 1.3; const v = LA.paceStep(m, A, L, dt, out), want = s.l > .06 ? wrapPi(s.a - D.yaw) : 0, rate = (.35 + 1.5 * Math.min(1, L.v / Math.max(.1, m.anims[L.paces[0]].speed))) * (L.height > 3 ? .55 : 1); D.turn = damp(D.turn, clamp(want * 1.6, -rate, rate), 3.2, dt); const go = Math.min(1, L.v / (.5 * m.anims[L.paces[0]].speed)); D.yaw = wrapPi(D.yaw + D.turn * go * dt);
  const b = D.b || (D.b = { W: { p: new Float32Array(L.W.p.length), r: new Float32Array(L.W.r.length), s: new Float32Array(L.W.s.length) }, root: m.order[0], chain: m.nodes.map((n, i) => [n.name, i]).filter(([n]) => /^(spine\d?|ribs|back|chest|neck\d?|head)$/.test(n)).map(([n, i]) => [i, /neck|head/.test(n) ? 1.25 : .7]), tail: m.nodes.map((n, i) => [n.name, i]).filter(([n]) => /^tail\d/.test(n)).map(x => x[1]) }), W = b.W; LA.fk(m, out, W);
  const k = D.turn / Math.max(rate, .01) * .42 / Math.max(3, b.chain.length); for (const [i, q] of b.chain) LA.spin(m, out, W, i, [0, Math.sin(k * q / 2), 0, Math.cos(k * q / 2)]); D.tail = damp(D.tail || 0, D.turn / Math.max(rate, .01), 2.2, dt); for (const i of b.tail) { const a = -D.tail * .55 / b.tail.length; LA.spin(m, out, W, i, [0, Math.sin(a / 2), 0, Math.cos(a / 2)]); }
  for (const i of m.order) if (m.nodes[i].parent < 0) { const q = ry(D.yaw), r = g4(out.r, i).premultiply(q), t = g3(out.t, i).applyQuaternion(q); out.r.set([r.x, r.y, r.z, r.w], i * 4); out.t.set(t.toArray(), i * 3); }
  S.scroll += Math.cos(D.yaw) * v * dt; S.scrollX = (S.scrollX || 0) + Math.sin(D.yaw) * v * dt; return v;
}
function driver(m, A, dt, out) { return D.kind === 'upright' ? upright(m, dt, out) : beast(m, A, dt, out); }
// ---- on and off
const script = s => new Promise((r, j) => { const e = document.createElement('script'); e.src = s; e.onload = r; e.onerror = () => j(new Error('Could not load ' + s)); document.body.append(e); });
async function begin() {
  const m = S.model, k = kindOf(m); if (!k) return; const f = document.querySelector('#fightrow .chip[aria-pressed="true"]'); if (f) f.click(); S.anim.playing = true; S.spin = false; D.on = true; D.m = m; D.kind = k; D.b = null; D.yaw = 0; D.turn = 0; D.lift = 0; D.acc = 0; chip.setAttribute('aria-pressed', 'true'); pad.hidden = stickEl.hidden = false; pad.classList.toggle('beast', k === 'beast'); S.scroll = S.scrollX = 0; D.rocks = S.rocks; S.rocks = false; const c = S.cam; D.was = { t: c.target.slice(), dist: c.dist, yaw: c.yaw, pitch: c.pitch };
  if (k === 'upright') {
    D.b = fit(m); if (!MO.ready && !MO.busy) { MO.busy = true; (window.MOTION ? Promise.resolve() : script('lab-move-data.js')).then(() => MO.load()).catch(e => { console.error(e); toast('The motion capture did not load; walking goes on without it.'); }); }
    World.boxes = D.course ? BOXES.slice() : []; D.c = new Dummy(NIL, NIL, {}); D.c.show = D.c.write = D.c.secondary = D.c.ghost = () => 0; Object.assign(D.c.S, { mm: 0, cable: 0, antenna: 0, dents: 0, flash: 0, trail: 0, fallAt: 190, sway: D.b.dead ? 1 : 0, slump: 0 }); D.c.reset(0, 0, 0); if (D.course) course(m);
  }
  const h = m.max[1] - Math.max(0, m.min[1]); c.yaw = 2.55; c.pitch = .2; c.dist = H.fitDist((k === 'beast' ? .8 * m.radius : .92 * h)); c.target = [m.center[0], .52 * h, k === 'beast' ? 0 : m.center[2]]; D.cy = c.target[1]; const tr = LA.coast(m, m.live); if (k === 'beast') LA.setPace(m, S.anim, .001); else m.live.pace = null; m.live.driver = driver; m.live.trans = tr; D.want = D.set = c.dist; if (m.live.trans) m.live.trans.T = .45; H.syncUI();
}
async function course(m) { if (!D.mesh) { D.mesh = await H.loadGLTF(courseGLB(), 'Course'); D.mesh.entry = { id: 'course', name: 'Course' }; if (H.materials && H.materials.autoGlow) H.materials.autoGlow(D.mesh); } if (D.on && D.m === m && D.course) m.mates = [{ a: D.mesh, on: true }]; }
function leave(gone) { const m = D.m; if (!D.on) return; D.on = false; chip.setAttribute('aria-pressed', 'false'); pad.hidden = stickEl.hidden = true; D.joy = null; D.keys = {}; S.rocks = D.rocks; if (m) { m.mates = null; if (m.live) { m.live.driver = null; m.live.pace = null; m.live.side = 0; } } D.m = D.c = D.b = null; if (!gone && m) { const i = m.anims.findIndex(a => a.name === 'Idle'); H.playClip(i < 0 ? 0 : i, { restart: true }); if (D.was) Object.assign(S.cam, { target: D.was.t, dist: D.was.dist, yaw: D.was.yaw, pitch: D.was.pitch }); } }
HOOKS.pose.push((m, dt) => {
  if (!D.on || m !== D.m) return; dt = Math.min(.05, dt || 0); const s = stick(), c = S.cam;
  if (s.l > .06 && !D.held) c.yaw += wrapPi(D.yaw + Math.PI - c.yaw) * (1 - Math.exp(-dt * .9 * (D.kind === 'beast' ? .8 : 1) * Math.max(0, Math.cos(wrapPi(D.yaw + Math.PI - c.yaw) / 2)))); c.target[1] = D.cy + (D.lift || 0) * .85;
  if (D.kind === 'upright') { if (Math.abs(c.dist - D.set) > 1e-4 * c.dist) D.want = c.dist; const K = D.b.K, o = V(D.c.pos.x, (c.target[1] - D.b.floor) / K, D.c.pos.z), cp = Math.cos(c.pitch), t = World.ray(o, V(Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp), D.want / K); const d = Math.min(D.want, Math.max(1.1 * K, t * K * .9)); D.set = c.dist = d < c.dist ? damp(c.dist, d, 14, dt) : damp(c.dist, d, 3, dt); }      // nothing between the camera and the one you steer
  if (D.kind === 'upright' && m.mates && D.mesh) { const q = D.mesh, K = D.b.K, r = q.order[0], p = D.c.pos; q.rest.t.set([D.b.mid.x - p.x * K, D.b.floor, D.b.mid.z - p.z * K], r * 3); q.rest.s.set([K, K, K], r * 3); q.cur = q.rest; H.updateWorld(q); }
});
HOOKS.tap.push(ray => { if (!D.on || D.kind !== 'upright' || S.mode !== 'view') return; const K = D.b.K, c = D.c, o = V(...ray.o).sub(V(D.b.mid.x, D.b.floor, D.b.mid.z)).multiplyScalar(1 / K).add(V(c.pos.x, 0, c.pos.z)), d = V(...ray.d).normalize(), h = c.pick(o, d); if (!h) return; c.strike(h.i, h.p, d.setY(d.y * .3).normalize().multiplyScalar(135)); return true; });
// ---- stick and buttons
const css = el('style'); css.textContent = '#movestick{position:absolute;left:14px;bottom:62px;width:116px;height:116px;border-radius:50%;background:rgba(16,18,20,.5);border:1px solid var(--line,#444);touch-action:none;display:grid;place-items:center;z-index:4}#movestick i{width:48px;height:48px;border-radius:50%;background:var(--bone,#eee);opacity:.85;pointer-events:none}#movepad{position:absolute;right:12px;bottom:62px;display:grid;grid-template-columns:repeat(2,68px);gap:8px;z-index:4;touch-action:manipulation}#movepad[hidden],#movestick[hidden]{display:none}#movepad button{height:52px;border-radius:12px;border:1px solid var(--line,#333);background:rgba(16,18,20,.78);color:var(--bone,#eee);font:600 13px var(--font-ui,sans-serif);cursor:pointer;-webkit-tap-highlight-color:transparent}#movepad button:active,#movepad button[aria-pressed=true]{background:var(--bone,#eee);color:#111}#movepad.beast [data-k=jump],#movepad.beast [data-k=shove],#movepad.beast [data-k=course]{display:none}';
document.head.append(css); const knob = el('i'), stickEl = el('div', { id: 'movestick', hidden: '', role: 'group', 'aria-label': 'Movement stick. Keys: W A S D or arrows, Shift to run, Space to jump.' }, knob), press = k => { const c = D.c, m = D.m; if (!D.on) return; if (k === 'jump') D.jump = true; else if (k === 'shove' && c) { if (c.state === 'down') c.getUp(); else { const a = S.cam.yaw + Math.PI + (Math.random() - .5); c.hurl(Math.sin(a) * 2.2, .8, Math.cos(a) * 2.2, 46); } } else if (k === 'course') { D.course = !D.course; World.boxes = D.course ? BOXES.slice() : []; if (D.course) { c.reset(0, 0, 0); course(m); } else { m.mates = null; if (c.pos.y > .05) c.reset(c.pos.x, c.pos.z, c.yaw); } pad.querySelector('[data-k=course]').setAttribute('aria-pressed', String(D.course)); } else if (k === 'exit') leave(); };
const pad = el('div', { id: 'movepad', hidden: '', role: 'group', 'aria-label': 'Movement buttons' }, ...[['jump', 'Jump'], ['shove', 'Shove'], ['course', 'Course'], ['exit', 'Done']].map(([k, t]) => el('button', { type: 'button', 'data-k': k, ...(k === 'course' ? { 'aria-pressed': 'true' } : {}), onclick: () => press(k) }, t)));
(document.getElementById('stage') || document.body).append(stickEl, pad);
{ const mv = e => { const r = stickEl.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * .38), y = -(e.clientY - r.top - r.height / 2) / (r.height * .38); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } D.joy = { x, y }; knob.style.transform = `translate(${x * r.width * .3}px,${-y * r.height * .3}px)`; }, end = () => { D.joy = null; knob.style.transform = ''; }; stickEl.addEventListener('pointerdown', e => { e.preventDefault(); stickEl.setPointerCapture(e.pointerId); mv(e); }); stickEl.addEventListener('pointermove', e => D.joy && mv(e)); stickEl.addEventListener('pointerup', end); stickEl.addEventListener('pointercancel', end); }
const typing = e => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName || ''), KEY = /^(w|a|s|d|arrow(up|down|left|right)|shift)$/; window.addEventListener('keydown', e => { if (!D.on || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; const k = e.key.toLowerCase(); if (KEY.test(k)) { D.keys[k] = true; e.preventDefault(); e.stopPropagation(); } else if (k === ' ') { e.preventDefault(); e.stopPropagation(); press('jump'); } else if (k === 'escape') leave(); }, true); window.addEventListener('keyup', e => { D.keys[e.key.toLowerCase()] = false; }, true);
H.canvas.addEventListener('pointerdown', () => { D.held = true; }); window.addEventListener('pointerup', () => { D.held = false; });
const chip = el('button', { type: 'button', class: 'chip mini', id: 'movechip', 'aria-pressed': 'false', onclick: () => D.on ? leave() : begin() }, 'Steer'), note = el('small', {}, ''), row = el('div', { id: 'moverow', class: 'inline', hidden: '' }, chip, note); const arms = document.getElementById('arms'); if (arms) arms.before(row);
const look = m => { const k = kindOf(m); row.hidden = !k; note.textContent = k === 'beast' ? 'Walk, trot and run with a stick' : 'Walk, run, climb and fall with a stick'; }; HOOKS.model.push(m => { if (D.on) leave(true); look(m); }); HOOKS.draw.push(() => { const h = !D.on || S.mode !== 'view'; if (pad.hidden !== h) pad.hidden = stickEl.hidden = h; if (D.on && D.m && D.m.live && S.model === D.m && S.anim.playing === false) S.anim.playing = true; }); if (S.model) look(S.model);
window.LabMove = { D, MO, World, begin, leave, press, kindOf };

})();
