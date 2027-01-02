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
