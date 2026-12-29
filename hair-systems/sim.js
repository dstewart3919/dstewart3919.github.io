// Hair motion. Every solver moves the same guide hairs: X position, V velocity, O last position, all in world space.
// 1 unit = 10 cm, so gravity is 98 units/s². Segment i runs from point i to point i+1.
const GRAV=98;
class Sim{
  constructor(gr){this.P={k:.4,damp:.35,wind:.25,gust:.6,windDir:[.8,.05,-.6],grav:1,wet:0,sagFree:true,iters:3};this.hm=M4.fromQT([0,0,0,1],[0,0,0],[0,0,0]);this.h1=this.h2=this.hm;this.hi=M4.rigidInv(this.hm);this.t=0;this.jet=null;this.grab=null;this.id='rods';this.set(gr)}
  set(gr){this.gr=gr;const G=this.G=gr.G,n=this.n=G*NP;for(const k of['X','V','O','Y','goal','goal1','dl','comp','W','C'])this[k]=new Float32Array(n*3);
    this.qr=new Float32Array(n*4);this.q=new Float32Array(n*4);this.dq=new Float32Array(n*4);this.le=new Float32Array(n*3);this.sd=new Float32Array(n);this.lam=new Float32Array(n*2);
    this.free=[];for(let g=0;g<G;g++)if(gr.pin[g]<NP)this.free.push(g);this.act=this.free;this.refresh();this.reset()}
  // rest frames: turn-free frames walked down each hair, and each edge written in the frame before it
  refresh(){const gr=this.gr,R=gr.rest;for(let g=0;g<this.G;g++){let q=null,pd=null;for(let i=0;i<NP-1;i++){const a=(g*NP+i)*3,e=[R[a+3]-R[a],R[a+4]-R[a+1],R[a+5]-R[a+2]],d=V3.norm(e);
        const nq=q?Q.norm(Q.mul(Q.arc(pd,d),q)):Q.arc([0,0,1],d);this.qr.set(nq,(g*NP+i)*4);if(q){this.dq.set(Q.mul(Q.conj(q),nq),(g*NP+i)*4);this.le.set(Q.rot(Q.conj(q),e),a)}else{this.dq.set([0,0,0,1],(g*NP+i)*4);this.le.set(e,a)}q=nq;pd=d}this.qr.set(q,(g*NP+NP-1)*4)
      // sag-free start: walk up from the tip; what a segment cannot carry as pull along itself is carried by a fixed push in the head's frame
      let lx=0,ly=0,lz=0;for(let i=NP-1;i>0;i--){const a=(g*NP+i)*3,l=gr.seg[g*NP+i],dx=(R[a]-R[a-3])/l,dy=(R[a+1]-R[a-2])/l,dz=(R[a+2]-R[a-1])/l;ly-=1;const t=Math.max(0,lx*dx+ly*dy+lz*dz);this.comp[a]=t*dx-lx;this.comp[a+1]=t*dy-ly;this.comp[a+2]=t*dz-lz;lx=t*dx;ly=t*dy;lz=t*dz}
      for(let i=0;i<NP;i++){const a=(g*NP+i)*3;this.sd[g*NP+i]=clamp(gr.sub.sdf.at(R[a],R[a+1],R[a+2])-.004,-.02,.06)}}}
  reset(){this.moveGoal();this.X.set(this.goal);this.O.set(this.goal);this.goal1.set(this.goal);this.V.fill(0);this.frames();this.red=null;this.lat=null;this.cache=null;this.D=null;this.sm=null}
  frames(){const h=this.headQ||[0,0,0,1];for(let i=0;i<this.n;i++){const a=i*4,r=this.qr,x=h[0],y=h[1],z=h[2],w=h[3],X=r[a],Y=r[a+1],Z=r[a+2],W=r[a+3],o=this.q;o[a]=w*X+x*W+y*Z-z*Y;o[a+1]=w*Y-x*Z+y*W+z*X;o[a+2]=w*Z+x*Y-y*X+z*W;o[a+3]=w*W-x*X-y*Y-z*Z}}
  setHead(m,q){this.h2=this.h1;this.h1=this.hm;this.hm=m;this.headQ=q;this.hi=M4.rigidInv(m)}
  moveGoal(){const R=this.gr.rest,g=this.goal,m=this.hm;for(let i=0;i<g.length;i+=3){const x=R[i],y=R[i+1],z=R[i+2];g[i]=m[0]*x+m[4]*y+m[8]*z+m[12];g[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];g[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14]}}
  // wind velocity at every point, once a step: a steady push, travelling gusts, small eddies, and the blow-dryer
  windField(){const p=this.P,s=p.wind*26*(1-.88*smooth(.5,.95,this.gr.st.stiff)),t=this.t,W=this.W,X=this.X,d=p.windDir,j=this.jet,e=s*p.gust*.3,y0=1-p.wet*.75;for(const g of this.act)for(let i=0;i<NP;i++){const k=(g*NP+i)*3,x=X[k],y=X[k+1],z=X[k+2];
      const n=s?Noise(x*.9-t*1.6*d[0],y*.7+t*.2,z*.9-t*1.6*d[2]):0,m=1+p.gust*(n*2.4+.6*Math.sin(t*1.7));let a=d[0]*s*m+Math.sin(y*3.1+t*5.3+z*2)*e,b=d[1]*s*m+Math.sin(x*2.7+t*4.1+z*3)*e,c=d[2]*s*m+Math.sin(x*3.3+t*4.7+y*2)*e;
      if(j){const u=x-j.o[0],v=y-j.o[1],w=z-j.o[2],q=u*j.d[0]+v*j.d[1]+w*j.d[2],r2=u*u+v*v+w*w-q*q,f=Math.exp(-r2*2.2)*60*(1+.25*Math.sin(t*23+x*4));a+=j.d[0]*f+(u-j.d[0]*q)*f*.8;b+=j.d[1]*f+(v-j.d[1]*q)*f*.8;c+=j.d[2]*f+(w-j.d[2]*q)*f*.8}
      W[k]=a*y0;W[k+1]=b*y0;W[k+2]=c*y0}
    // the sag-free push, turned with the head
    const G=GRAV*p.grav*(p.sagFree?1:0),h=this.hm,C=this.C,r=this.comp;for(let k=0;k<C.length;k+=3){const x=r[k]*G,y=r[k+1]*G,z=r[k+2]*G;C[k]=h[0]*x+h[4]*y+h[8]*z;C[k+1]=h[1]*x+h[5]*y+h[9]*z;C[k+2]=h[2]*x+h[6]*y+h[10]*z}}
  // gravity; wet hair weighs more
  get down(){return-GRAV*this.P.grav*(1+this.P.wet*.5)}
  predict(dt,shape,drag=1){const{X,V,O,P,W,C}=this,gy=this.down,u=shape?1:0,c=(1.2+P.damp*7)*drag*(1-P.wet*.5),e=1/(1+c*dt);
    for(const g of this.act){const pin=this.gr.pin[g];for(let i=pin;i<NP;i++){const k=(g*NP+i)*3;O[k]=X[k];O[k+1]=X[k+1];O[k+2]=X[k+2];
      V[k]=(V[k]+dt*(u*C[k]+c*W[k]))*e;V[k+1]=(V[k+1]+dt*(gy+u*C[k+1]+c*W[k+1]))*e;V[k+2]=(V[k+2]+dt*(u*C[k+2]+c*W[k+2]))*e;X[k]+=V[k]*dt;X[k+1]+=V[k+1]*dt;X[k+2]+=V[k+2]*dt}
      for(let i=0;i<pin;i++){const k=(g*NP+i)*3;for(let c=0;c<3;c++){O[k+c]=X[k+c];X[k+c]=this.goalS[k+c]}}}}
  // where the pinned roots are, part way through this frame
  sub(s){const g=this.goalS||(this.goalS=new Float32Array(this.n*3));if(g.length!==this.goal.length){this.goalS=null;return this.sub(s)}for(let i=0;i<g.length;i++)g[i]=this.goal1[i]+(this.goal[i]-this.goal1[i])*s}
  velocity(dt,max=70){const{X,V,O}=this,h=1/dt;for(const g of this.act)for(let i=this.gr.pin[g];i<NP;i++){const k=(g*NP+i)*3;let a=(X[k]-O[k])*h,b=(X[k+1]-O[k+1])*h,c=(X[k+2]-O[k+2])*h;const l=Math.hypot(a,b,c);if(l>max){const s=max/l;a*=s;b*=s;c*=s}else if(l<.3){/* static friction: tiny leftover motion dies instead of buzzing */const s=l/.3;a*=s;b*=s;c*=s}V[k]=a;V[k+1]=b;V[k+2]=c}}
  collide(fr=.25){const{X,O,hi,hm}=this,S=this.gr.sub.sdf,n0=this.gr.sub.neck[0],n1=this.gr.sub.neck[1];
    for(const g of this.act)for(let i=Math.max(1,this.gr.pin[g]);i<NP;i++){const k=(g*NP+i)*3,x=X[k],y=X[k+1],z=X[k+2],w=smooth(n0,n1,y),a=x+w*(hi[0]*x+hi[4]*y+hi[8]*z+hi[12]-x),b=y+w*(hi[1]*x+hi[5]*y+hi[9]*z+hi[13]-y),c=z+w*(hi[2]*x+hi[6]*y+hi[10]*z+hi[14]-z);
      const m=this.sd[g*NP+i],s=S.at(a,b,c);if(s<m){let gx=S.g[0],gy=S.g[1],gz=S.g[2];const l=1/(Math.hypot(gx,gy,gz)||1);gx*=l;gy*=l;gz*=l;const d=Math.min(m-s,.25);const u=gx+w*(hm[0]*gx+hm[4]*gy+hm[8]*gz-gx),v=gy+w*(hm[1]*gx+hm[5]*gy+hm[9]*gz-gy),q=gz+w*(hm[2]*gx+hm[6]*gy+hm[10]*gz-gz);
        X[k]+=u*d;X[k+1]+=v*d;X[k+2]+=q*d;O[k]+=(X[k]-O[k])*fr;O[k+1]+=(X[k+1]-O[k+1])*fr;O[k+2]+=(X[k+2]-O[k+2])*fr}}}
  // solvers with no shape memory still need roots that leave the scalp the way they were combed
  roots(){const{X,goal}=this,w=[.95,.7,.42,.2,.08];for(const g of this.act){const p=this.gr.pin[g],sh=clamp((.05-this.gr.seg[g*NP+NP-1])*40)*.4;/* fur too short to hang is held a little everywhere */for(let i=0;i<(sh?NP:5)&&p+i<NP;i++){const k=(g*NP+p+i)*3,f=Math.max(w[i]||0,sh);X[k]+=(goal[k]-X[k])*f;X[k+1]+=(goal[k+1]-X[k+1])*f;X[k+2]+=(goal[k+2]-X[k+2])*f}}}
  hold(){const b=this.grab;if(!b)return;const X=this.X;for(let j=0;j<b.i.length;j++){const k=b.i[j]*3,w=b.w[j];for(let c=0;c<3;c++)X[k+c]+=(b.p[c]+b.o[j*3+c]-X[k+c])*w}}
  lengths(it,both=true){const{X}=this,L=this.gr.seg;for(let n=0;n<it;n++)for(const g of this.act){const pin=this.gr.pin[g];for(let i=pin;i<NP;i++){const b=(g*NP+i)*3,a=b-3,x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],l=Math.hypot(x,y,z)||1e-6,s=(l-L[g*NP+i])/l,f=both&&i>pin?.5:0;X[a]+=x*s*f;X[a+1]+=y*s*f;X[a+2]+=z*s*f;const h=1-f;X[b]-=x*s*h;X[b+1]-=y*s*h;X[b+2]-=z*s*h}}}
  step(dt){this.t+=dt;this.goal1.set(this.goal);this.moveGoal();this.sub(1);this.windField();(SOLVE[this.id]||SOLVE.rods)(this,dt);const X=this.X;for(let i=0;i<X.length;i++)if(!(Math.abs(X[i])<40)){this.X.set(this.goal);this.V.fill(0);this.O.set(this.goal);this.frames();this.red=this.lat=this.D=null;break}
    if(this.act.length<this.G)for(let g=0;g<this.G;g++)if(this.gr.pin[g]===NP)for(let k=g*NP*3;k<(g+1)*NP*3;k++)X[k]=this.goal[k]}
}
const SOLVE={
  rigid(S){S.X.set(S.goal)},
  // no simulation at all: a travelling wave pushed along the hair, as a vertex shader would do it
  wave(S,dt){const{X,goal}=S,p=S.P;for(let g=0;g<S.G;g++)for(let i=0;i<NP;i++){const k=(g*NP+i)*3,t=i/(NP-1),s=t*t*(.12+p.wind*1.5),f=.55+.45*Math.sin(S.t*2.6-i*.42+goal[g*NP*3]*2+goal[g*NP*3+2]);if(i<S.gr.pin[g]){X[k]=goal[k];X[k+1]=goal[k+1];X[k+2]=goal[k+2];continue}
      X[k]=goal[k]+p.windDir[0]*s*f;X[k+1]=goal[k+1]+Math.abs(s*f)*.18;X[k+2]=goal[k+2]+p.windDir[2]*s*f}S.hold()},
  // one spring per bone, solved from root to tip, each bone inheriting its parent's turn
  bones(S,dt){const{X,O,P,W}=S,L=S.gr.seg,m=S.hm,G=GRAV*P.grav*(P.sagFree?1:0),gy=S.down,kd=Math.exp(-(4+P.damp*12)*dt),ks=.13+.55*P.k*P.k;for(const g of S.act){const pin=S.gr.pin[g];for(let i=0;i<pin;i++){const k=(g*NP+i)*3;X[k]=S.goal[k];X[k+1]=S.goal[k+1];X[k+2]=S.goal[k+2]}
      let q=S.headQ||[0,0,0,1];const R=S.gr.rest;for(let i=pin;i<NP;i++){const k=(g*NP+i)*3,j=k-3,rd=V3.norm(Q.rot(q,[R[k]-R[j],R[k+1]-R[j+1],R[k+2]-R[j+2]])),l=L[g*NP+i];const c=1.2+P.damp*7,n=[0,0,0],uy=(R[k+1]-R[j+1])/l;
        for(let e=0;e<3;e++){const x=X[k+e];n[e]=x+(x-O[k+e])*kd+dt*dt*((e===1?gy:0)+G*(m[4+e]-uy*(S.goal[k+e]-S.goal[j+e])/l)+c*W[k+e])-X[j+e];O[k+e]=x;n[e]+=(rd[e]*l-n[e])*ks}const d=V3.norm(n);X[k]=X[j]+d[0]*l;X[k+1]=X[j+1]+d[1]*l;X[k+2]=X[j+2]+d[2]*l;q=Q.mul(Q.arc(rd,V3.norm(V3.mix(rd,d,.1))),q)}}
    S.collide(.7);S.hold();S.lengths(1,false)},
  // each segment is its own little pendulum, driven by the force across it (Anjyo's cantilever beam)
  beam(S,dt){const{X,V,P}=S,n=S.n*3;if(!S.D){S.D=new Float32Array(n);for(let g=0;g<S.G;g++)for(let i=1;i<NP;i++){const k=(g*NP+i)*3,d=V3.norm([S.goal[k]-S.goal[k-3],S.goal[k+1]-S.goal[k-2],S.goal[k+2]-S.goal[k-1]]);S.D.set(d,k)}V.fill(0)}const D=S.D,W=S.W,G=GRAV*P.grav*(P.sagFree?1:0),gy=S.down,K=20+220*P.k,c=2+P.damp*8,h=dt/2,m=S.hm,R=S.gr.rest;
    for(let s=0;s<2;s++)for(const g of S.act)for(let i=S.gr.pin[g];i<NP;i++){const k=(g*NP+i)*3,l=S.gr.seg[g*NP+i],rx=(R[k]-R[k-3])/l,ry=(R[k+1]-R[k-2])/l,rz=(R[k+2]-R[k-1])/l,tx=m[0]*rx+m[4]*ry+m[8]*rz,ty=m[1]*rx+m[5]*ry+m[9]*rz,tz=m[2]*rx+m[6]*ry+m[10]*rz;
      const I=S.inertia(k),fall=1-.6*i/NP,uy=ry;let fx=(W[k]*c+I[0]+G*(m[4]-uy*tx))*.8+K*fall*(tx-D[k]),fy=(gy+W[k+1]*c+I[1]+G*(m[5]-uy*ty))*.8+K*fall*(ty-D[k+1]),fz=(W[k+2]*c+I[2]+G*(m[6]-uy*tz))*.8+K*fall*(tz-D[k+2]);const d=fx*D[k]+fy*D[k+1]+fz*D[k+2];fx-=d*D[k];fy-=d*D[k+1];fz-=d*D[k+2];const e=1/(1+c*h);
      V[k]=(V[k]+fx*h)*e;V[k+1]=(V[k+1]+fy*h)*e;V[k+2]=(V[k+2]+fz*h)*e;let x=D[k]+V[k]*h,y=D[k+1]+V[k+1]*h,z=D[k+2]+V[k+2]*h;const q=1/(Math.hypot(x,y,z)||1);D[k]=x*q;D[k+1]=y*q;D[k+2]=z*q}
    for(const g of S.act){for(let i=0;i<NP;i++){const k=(g*NP+i)*3;if(i<S.gr.pin[g]){X[k]=S.goal[k];X[k+1]=S.goal[k+1];X[k+2]=S.goal[k+2]}else{const l=S.gr.seg[g*NP+i];for(let e=0;e<3;e++)X[k+e]=X[k-3+e]+D[k+e]*l}}}
    S.collide(0);S.hold()},
  // plain springs, small explicit steps
  spring(S,dt){SOLVE.springs(S,dt,10,60000,14000*S.P.k+4000,0,0)},
  // edge, bend and twist springs plus a stretch limit (Selle, Lentine, Fedkiw)
  altitude(S,dt){SOLVE.springs(S,dt,8,60000,14000*S.P.k+900,11000*S.P.k+500,1)},
  springs(S,dt,n,ke,kb,kt,limit){const{X,V,P}=S,h=dt/n,R=S.gr.rest,gy=S.down,u=limit?1:0,c=1.5+P.damp*7,e=1/(1+c*h),F=S.Y,W=S.O;
    for(const g of S.act)for(let i=0;i<NP;i++){const k=(g*NP+i)*3;W[k]=u*S.C[k]+S.W[k]*c;W[k+1]=gy+u*S.C[k+1]+S.W[k+1]*c;W[k+2]=u*S.C[k+2]+S.W[k+2]*c}
    for(let s=1;s<=n;s++){S.sub(s/n);for(const g of S.act){const b=g*NP*3,pin=S.gr.pin[g];for(let k=b;k<b+NP*3;k++)F[k]=W[k];if(!limit)for(let i=0,sh=clamp((.09-S.gr.seg[g*NP+NP-1])*25);i<(sh?NP:6)&&pin+i<NP;i++){const k=b+(pin+i)*3,w=26000*Math.max(sh*.45,1/(1+i*i*1.6));for(let c=0;c<3;c++)F[k+c]+=w*(S.goalS[k+c]-X[k+c])-60*V[k+c]*Math.max(sh,1/(1+i))}
        for(let r=1;r<=(kt?3:2);r++){const K=r===1?ke:r===2?kb:kt,kd=r===1?90:14;for(let i=0;i+r<NP;i++){const p=b+i*3,q=p+r*3,rl=r===1?S.gr.seg[g*NP+i+1]:Math.hypot(R[q]-R[p],R[q+1]-R[p+1],R[q+2]-R[p+2]);let x=X[q]-X[p],y=X[q+1]-X[p+1],z=X[q+2]-X[p+2];const l=Math.hypot(x,y,z)||1e-6;x/=l;y/=l;z/=l;const f=K*(l-rl)+kd*((V[q]-V[p])*x+(V[q+1]-V[p+1])*y+(V[q+2]-V[p+2])*z);F[p]+=f*x;F[p+1]+=f*y;F[p+2]+=f*z;F[q]-=f*x;F[q+1]-=f*y;F[q+2]-=f*z}}
        for(let i=0;i<NP;i++){const k=b+i*3;if(i<pin)for(let c=0;c<3;c++){X[k+c]=S.goalS[k+c];V[k+c]=0}else for(let c=0;c<3;c++){V[k+c]=clamp((V[k+c]+F[k+c]*h)*e,-90,90);X[k+c]+=V[k+c]*h}}}}
    S.O.set(X);if(limit)S.lengths(2);S.collide(.2);S.hold();if(limit||S.grab||1){for(const g of S.act)for(let i=S.gr.pin[g];i<NP;i++){const k=(g*NP+i)*3;for(let c=0;c<3;c++)V[k+c]+=(X[k+c]-S.O[k+c])/dt*.5}}},
  // Verlet points and stick constraints: hangs true, keeps no style
  verlet(S,dt){S.predict(dt,false);S.roots();const it=4+S.P.iters*3;S.lengths(it);S.collide(.35);S.hold();S.lengths(2);S.velocity(dt)},
  // follow the leader in one pass, then hand part of the correction back as velocity
  ftl(S,dt){const{X,V,O}=S,L=S.gr.seg,D=S.dl;S.predict(dt,false);S.roots();S.collide(.3);S.hold();for(const g of S.act)for(let i=S.gr.pin[g];i<NP;i++){const b=(g*NP+i)*3,a=b-3,x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],s=L[g*NP+i]/(Math.hypot(x,y,z)||1e-6)-1;D[b]=x*s;D[b+1]=y*s;D[b+2]=z*s;X[b]+=D[b];X[b+1]+=D[b+1];X[b+2]+=D[b+2]}
    S.velocity(dt);for(const g of S.act)for(let i=S.gr.pin[g];i<NP-1;i++){const b=(g*NP+i)*3;for(let c=0;c<3;c++)V[b+c]-=.7*D[b+3+c]/dt}},
  // global shape pull near the root, local shape pull in each bone's frame, then lengths (TressFX)
  tress(S,dt){const{X}=S,k=S.P.k;S.predict(dt,true,.8);for(const g of S.act)for(let i=S.gr.pin[g];i<NP;i++){const a=(g*NP+i)*3,w=(i<NP*.35?.10:.02)*k*(1.2-i/NP);for(let c=0;c<3;c++)X[a+c]+=(S.goal[a+c]-X[a+c])*w}
    for(let n=0;n<2;n++)S.local(.08+.5*k);S.lengths(4+S.P.iters);S.collide(.25);S.hold();S.velocity(dt)},
  xpbd(S,dt){const n=3,h=dt/n;for(let s=1;s<=n;s++){S.sub(s/n);S.predict(h,true);S.local(1/(1+(.00004*Math.pow(10,(1-S.P.k)*3))/(h*h)));S.lengths(2);if(s===n){S.collide(.25);S.hold()}S.velocity(h)}},
  // positions plus a rotation per segment (Kugelstadt and Schömer; Unreal's Cosserat option)
  rods(S,dt){const n=3,h=dt/n;for(let s=1;s<=n;s++){S.sub(s/n);S.predict(h,true);for(let i=0;i<S.P.iters;i++)rodPass(S,Math.pow(S.P.k,1.5));S.lengths(2);if(s===n){S.collide(.25);S.hold()}S.velocity(h)}},
  der(S,dt){const n=6,h=dt/n,{X,V,O}=S;for(let s=1;s<=n;s++){S.sub(s/n);derForces(S,h);for(const g of S.act){const pin=S.gr.pin[g];for(let i=0;i<NP;i++){const k=(g*NP+i)*3;for(let c=0;c<3;c++){O[k+c]=X[k+c];X[k+c]=i<pin?S.goalS[k+c]:X[k+c]+V[k+c]*h}}}S.lengths(3);if(s===n){S.collide(.25);S.hold()}S.velocity(h)}},
  helix(S,dt){reduced(S,dt,3)},
  chain(S,dt){reduced(S,dt,1)},
  shape(S,dt){const{X}=S;S.predict(dt,true);chainShape(S,.12+.75*S.P.k);S.lengths(8);S.collide(.25);S.hold();S.velocity(dt)},
  // shape-kept hairs whose velocities also live on a grid: shared motion, friction, and push-back where hair packs
  grid(S,dt){SOLVE.xpbd(S,dt);gridPass(S,dt)},
  // hair as a fluid: pressure and drag between neighbouring points
  sph(S,dt){SOLVE.xpbd(S,dt);sphPass(S,dt)},
  lattice(S,dt){lattice(S,dt)},
  // vertex block descent on rods: rotations solved directly, then one small solve per point
  stable(S,dt){const h=dt;S.predict(h,true);S.Y.set(S.X);const L=S.gr.seg,{X,q,dq}=S,ks=3e5,kb=1.5e4*(.02+S.P.k*S.P.k*6);
    for(let it=0;it<3+S.P.iters;it++)for(const g of S.act){const pin=S.gr.pin[g],b=g*NP;
      {const r=S.qr,a=(b+Math.max(0,pin-1))*4;q.set(Q.mul(S.headQ||[0,0,0,1],[r[a],r[a+1],r[a+2],r[a+3]]),a)}
      for(let i=Math.max(1,pin);i<NP-1;i++){const a=(b+i)*4,p=a-4,n=a+4;let A=q[p],B=q[p+1],C=q[p+2],D=q[p+3],E=dq[a],F=dq[a+1],G=dq[a+2],H=dq[a+3],x=D*E+A*H+B*G-C*F,y=D*F-A*G+B*H+C*E,z=D*G+A*F-B*E+C*H,w=D*H-A*E-B*F-C*G;
        if(i<NP-2){A=q[n];B=q[n+1];C=q[n+2];D=q[n+3];E=-dq[n];F=-dq[n+1];G=-dq[n+2];H=dq[n+3];const u=D*E+A*H+B*G-C*F,v=D*F-A*G+B*H+C*E,t=D*G+A*F-B*E+C*H,o=D*H-A*E-B*F-C*G,s=x*u+y*v+z*t+w*o<0?-1:1;x+=u*s;y+=v*s;z+=t*s;w+=o*s}
        let m=1/Math.hypot(x,y,z,w);x*=m;y*=m;z*=m;w*=m;const k=(b+i)*3,l=L[b+i+1],W=ks*l*l/(ks*l*l+kb),px=2*(x*z+w*y),py=2*(y*z-w*x),pz=1-2*(x*x+y*y);let ex=X[k+3]-X[k],ey=X[k+4]-X[k+1],ez=X[k+5]-X[k+2];m=1/(Math.hypot(ex,ey,ez)||1);ex=px+(ex*m-px)*W;ey=py+(ey*m-py)*W;ez=pz+(ez*m-pz)*W;m=1/(Math.hypot(ex,ey,ez)||1);ex*=m;ey*=m;ez*=m;
        const cw=Math.max(1e-3,1+px*ex+py*ey+pz*ez),cx=py*ez-pz*ey,cy=pz*ex-px*ez,cz=px*ey-py*ex;m=1/Math.hypot(cx,cy,cz,cw);const a1=cx*m,b1=cy*m,c1=cz*m,d1=cw*m;q[a]=d1*x+a1*w+b1*z-c1*y;q[a+1]=d1*y-a1*z+b1*w+c1*x;q[a+2]=d1*z+a1*y-b1*x+c1*w;q[a+3]=d1*w-a1*x-b1*y-c1*z}
      for(let i=pin;i<NP;i++){const k=(b+i)*3,mh=1/(h*h);let w=mh,x=S.Y[k]*mh,y=S.Y[k+1]*mh,z=S.Y[k+2]*mh;for(const s of[-1,1]){if(s>0&&i===NP-1)continue;const j=s<0?i-1:i,l=L[b+j+1],a=(b+j)*4,Qx=q[a],Qy=q[a+1],Qz=q[a+2],Qw=q[a+3],o=k+3*s,f=-s*l;w+=ks;x+=ks*(X[o]+2*(Qx*Qz+Qw*Qy)*f);y+=ks*(X[o+1]+2*(Qy*Qz-Qw*Qx)*f);z+=ks*(X[o+2]+(1-2*(Qx*Qx+Qy*Qy))*f)}X[k]=x/w;X[k+1]=y/w;X[k+2]=z/w}}
    S.lengths(4);S.collide(.25);S.hold();S.velocity(dt)},
  // simulate one guide in eight; the rest follow the nearest three
  sparse(S,dt){const f=S.free;if(!S.sp||S.sp.gr!==S.gr){const k=f.filter((_,i)=>i%8===0),R=S.gr.rest,m=[];for(const g of f)if(!k.includes(g)){const d=k.map(a=>[a,(R[a*NP*3]-R[g*NP*3])**2+(R[a*NP*3+1]-R[g*NP*3+1])**2+(R[a*NP*3+2]-R[g*NP*3+2])**2+(S.gr.group[a]!==S.gr.group[g]?9:0)]).sort((a,b)=>a[1]-b[1]).slice(0,3),w=d.map(e=>1/(e[1]+.002)),s=w.reduce((a,b)=>a+b);m.push([g,d.map(e=>e[0]),w.map(e=>e/s)])}S.sp={gr:S.gr,k,m}}
    S.act=S.sp.k;SOLVE.rods(S,dt);S.act=f;const{X,goal}=S;for(const[g,d,w]of S.sp.m)for(let i=0;i<NP;i++)for(let c=0;c<3;c++){const a=(g*NP+i)*3+c;let x=goal[a];for(let j=0;j<d.length;j++){const b=(d[j]*NP+i)*3+c;x+=(X[b]-goal[b])*w[j]}X[a]=x}
    S.O.set(X);S.act=S.sp.m.map(e=>e[0]);S.collide(0);S.act=f},
  // few guides as above, but followers copy how each guide segment has turned, then rebuild from their own shape, so lengths and curls survive
  guided(S,dt){const sp=followers(S,'fGuided',S.free.filter((_,i)=>i%8===0)),f=S.free;S.act=sp.k;SOLVE.rods(S,dt);S.act=f;const{X,goal}=S;
    for(const[g,d,w]of sp.m){const pin=S.gr.pin[g];for(let i=0;i<NP;i++){const k=(g*NP+i)*3;if(i<pin){X[k]=goal[k];X[k+1]=goal[k+1];X[k+2]=goal[k+2];continue}const e=[goal[k]-goal[k-3],goal[k+1]-goal[k-2],goal[k+2]-goal[k-1]];let x=0,y=0,z=0;
        for(let j=0;j<d.length;j++){const b=(d[j]*NP+i)*3,G=V3.norm([goal[b]-goal[b-3],goal[b+1]-goal[b-2],goal[b+2]-goal[b-1]]),D=V3.norm([X[b]-X[b-3],X[b+1]-X[b-2],X[b+2]-X[b-1]]),r=Q.rot(Q.arc(G,D),e);x+=r[0]*w[j];y+=r[1]*w[j];z+=r[2]*w[j]}
        const s=S.gr.seg[g*NP+i]/(Math.hypot(x,y,z)||1);X[k]=X[k-3]+x*s;X[k+1]=X[k-2]+y*s;X[k+2]=X[k-1]+z*s}}
    S.O.set(X);S.act=sp.m.map(e=>e[0]);S.collide(0);S.act=f},
  // simulate only the hair-mesh cage: its posts, tied to each other layer by layer so the volume keeps its size
  meshsim(S,dt){const gr=S.gr,sp=followers(S,'fMesh',S.free.filter(g=>g<gr.cage)),f=S.free,X=S.X,R=gr.rest,E=gr.edges;S.act=sp.k;SOLVE.xpbd(S,dt);const B=Float32Array.from(X);
    for(let n=0;n<2;n++)for(let e=0;e<E.length;e+=2){const a=E[e],b=E[e+1],p=Math.max(gr.pin[a],gr.pin[b]);if(gr.pin[a]===NP||gr.pin[b]===NP)continue;for(let i=Math.max(2,p);i<NP;i++){const u=(a*NP+i)*3,v=(b*NP+i)*3,l0=Math.hypot(R[u]-R[v],R[u+1]-R[v+1],R[u+2]-R[v+2]);if(l0>.9)continue;const x=X[u]-X[v],y=X[u+1]-X[v+1],z=X[u+2]-X[v+2],l=Math.hypot(x,y,z)||1e-5,s=(l0-l)/l*.12*clamp(gr.seg[a*NP+i]*7-.1);X[u]+=x*s;X[u+1]+=y*s;X[u+2]+=z*s;X[v]-=x*s;X[v+1]-=y*s;X[v+2]-=z*s}}
    S.lengths(2);for(const g of S.act)for(let k=(g*NP+gr.pin[g])*3;k<(g+1)*NP*3;k++)S.V[k]+=(X[k]-B[k])/dt*.35;S.act=f;follow(S,sp)},
  // springs plus one-way pulls to a rigid ghost of the hairstyle, solved together as one narrow band matrix per hair
  ams(S,dt){const n=2,h=dt/n;for(let s=1;s<=n;s++){S.sub(s/n);amsSolve(S,h);S.lengths(3);if(s===n){S.collide(.4);S.hold()}S.velocity(h)}gridPass(S,dt)},
  // an authored movement of joints down the hair, mixed with physics
  joints(S,dt){const{X,goal}=S,T=S.Y,L=S.gr.seg,c=M4.pt(S.hm,[0,-.1,0]);for(const g of S.act){const pin=S.gr.pin[g],b=g*NP;let a=0;for(let i=0;i<NP;i++){const k=(b+i)*3;if(i<pin){T[k]=goal[k];T[k+1]=goal[k+1];T[k+2]=goal[k+2];continue}
        if((i-pin)%3===0)a+=(.11+.1*Math.sin(S.t*1.5-i*.38+goal[b*3]*1.2))*Math.min(1,S.gr.len[g]/1.2);const o=V3.norm([goal[k]-c[0],0,goal[k+2]-c[2]]),q=Q.axis(-o[2],0,o[0],a),d=Q.rot(q,[goal[k]-goal[k-3],goal[k+1]-goal[k-2],goal[k+2]-goal[k-1]]);T[k]=T[k-3]+d[0];T[k+1]=T[k-2]+d[1];T[k+2]=T[k-1]+d[2]}}
    S.predict(dt,true);const w=.1+.12*S.P.k;for(const g of S.act)for(let k=(g*NP+S.gr.pin[g])*3;k<(g+1)*NP*3;k++)X[k]+=(T[k]-X[k])*w;S.lengths(5);S.collide(.4);S.hold();S.velocity(dt)},
  // plays back a recorded loop and ignores everything that happens now
  cache(S,dt){const n=S.n*3;if(!S.cache){S.cache={f:[],n:150,play:0}}const c=S.cache;if(c.f.length<c.n){SOLVE.rods(S,dt);const o=new Float32Array(n),m=S.hi,X=S.X;for(let i=0;i<n;i+=3){const x=X[i],y=X[i+1],z=X[i+2];o[i]=m[0]*x+m[4]*y+m[8]*z+m[12];o[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];o[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14]}c.f.push(o);return}
    const B=30,N=c.n-B;c.play=(c.play+1)%N;const f=c.f[c.play],e=c.play>=N-B?c.f[c.play-(N-B)]:null,b=c.play+B,m=S.hm,X=S.X;const u=c.play<B?1-c.play/B:0,g=u?c.f[N+c.play]:null;for(let i=0;i<n;i+=3){let x=f[i],y=f[i+1],z=f[i+2];if(g){x+=(g[i]-x)*u;y+=(g[i+1]-y)*u;z+=(g[i+2]-z)*u}X[i]=m[0]*x+m[4]*y+m[8]*z+m[12];X[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];X[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14]}}
};
// bind every other guide to its three closest simulated ones
function followers(S,key,k){let c=S[key];if(c&&c.gr===S.gr)return c;const R=S.gr.rest,m=[],set=new Set(k);if(!k.length)return S[key]={gr:S.gr,k,m};for(const g of S.free)if(!set.has(g)){const d=k.map(a=>[a,(R[a*NP*3]-R[g*NP*3])**2+(R[a*NP*3+1]-R[g*NP*3+1])**2+(R[a*NP*3+2]-R[g*NP*3+2])**2+(S.gr.group[a]!==S.gr.group[g]?9:0)]).sort((a,b)=>a[1]-b[1]).slice(0,3),w=d.map(e=>1/(e[1]+.002)),s=w.reduce((a,b)=>a+b);m.push([g,d.map(e=>e[0]),w.map(e=>e/s)])}return S[key]={gr:S.gr,k,m}}
function follow(S,sp){const{X,goal}=S;for(const[g,d,w]of sp.m)for(let i=0;i<NP;i++)for(let c=0;c<3;c++){const a=(g*NP+i)*3+c;let x=goal[a];for(let j=0;j<d.length;j++){const b=(d[j]*NP+i)*3+c;x+=(X[b]-goal[b])*w[j]}X[a]=x}S.O.set(X);const f=S.act;S.act=sp.m.map(e=>e[0]);S.collide(0);S.act=f}
// Augmented mass-spring step: (1 + hc + h²K) v' = v + h·f, banded Cholesky with half-width 11
const AN=NP*3,AW=12,AA=new Float64Array(AN*AW),AB=new Float64Array(AN);
function amsSolve(S,h){const{X,V,O,C,W,P,goalS:G}=S,R=S.gr.rest,c=1.2+P.damp*7,gy=S.down,KL=9e4,KI=15+260*P.k*P.k,KA=300+5000*P.k*P.k,hh=h*h;
  for(const g of S.act){const b=g*NP*3,pin=S.gr.pin[g];AA.fill(0);for(let i=0;i<NP;i++){const k=b+i*3;for(let e=0;e<3;e++){const q=k+e,r=i*3+e;O[q]=X[q];if(i<pin){X[q]=G[q];AA[r*AW]=1;AB[r]=0}else{AA[r*AW]=1+h*c+hh*KI;AB[r]=V[q]+h*(C[q]+c*W[q]+(e===1?gy:0)+KI*(G[q]-X[q]))}}}
    for(let r=1;r<4;r++)for(let i=0;i+r<NP;i++){const j=i+r;if(j<pin)continue;const p=b+i*3,q=b+j*3,x=X[q]-X[p],y=X[q+1]-X[p+1],z=X[q+2]-X[p+2],l=Math.hypot(x,y,z)||1e-6,d=[x/l,y/l,z/l],l0=r===1?S.gr.seg[g*NP+j]:Math.hypot(R[q]-R[p],R[q+1]-R[p+1],R[q+2]-R[p+2]),k=r===1?KL:KL*.25,f=k*(l-l0),w=hh*k+h*8,fi=i>=pin;
      for(let u=0;u<3;u++){let fu=f*d[u],iso=0;if(r===1){iso=hh*KA;fu+=KA*((X[q+u]-X[p+u])-(G[q+u]-G[p+u]))}AB[j*3+u]-=h*fu;if(fi)AB[i*3+u]+=h*fu;
        for(let v=0;v<3;v++){const m=w*d[u]*d[v]+(u===v?iso:0);if(v<=u){AA[(j*3+u)*AW+u-v]+=m;if(fi)AA[(i*3+u)*AW+u-v]+=m}if(fi)AA[(j*3+u)*AW+(j*3+u)-(i*3+v)]-=m}}}
    for(let r=0;r<AN;r++)for(let a=Math.min(AW-1,r);a>=0;a--){const q=r-a;let s=AA[r*AW+a];for(let m=Math.max(0,r-AW+1);m<q;m++)if(q-m<AW)s-=AA[r*AW+r-m]*AA[q*AW+q-m];AA[r*AW+a]=a?s/AA[q*AW]:Math.sqrt(Math.max(s,1e-9))}
    for(let r=0;r<AN;r++){let s=AB[r];for(let a=1;a<AW&&a<=r;a++)s-=AA[r*AW+a]*AB[r-a];AB[r]=s/AA[r*AW]}
    for(let r=AN-1;r>=0;r--){let s=AB[r];for(let a=1;a<AW&&r+a<AN;a++)s-=AA[(r+a)*AW+a]*AB[r+a];AB[r]=s/AA[r*AW]}
    for(let i=pin;i<NP;i++)for(let e=0;e<3;e++)X[b+i*3+e]+=h*AB[i*3+e]}}
// apparent force on a point carried by the moving head
Sim.prototype.inertia=function(k){const X=this.X,h=this.hi,a=this.h1,b=this.h2,x=X[k],y=X[k+1],z=X[k+2],u=h[0]*x+h[4]*y+h[8]*z+h[12],v=h[1]*x+h[5]*y+h[9]*z+h[13],w=h[2]*x+h[6]*y+h[10]*z+h[14],o=this._i||(this._i=[0,0,0]);for(let c=0;c<3;c++){const p=a[c]*u+a[4+c]*v+a[8+c]*w+a[12+c],q=b[c]*u+b[4+c]*v+b[8+c]*w+b[12+c];o[c]=clamp(-(X[k+c]-2*p+q)*3600,-420,420)}return o};
// bend toward the rest shape: each edge aims where its parent's frame says it should
Sim.prototype.local=function(s){const X=this.X,le=this.le,hq=this.headQ||[0,0,0,1],qr=this.qr;for(const g of this.act){const pin=this.gr.pin[g],b=g*NP,j0=Math.max(0,pin-1);let a=(b+j0)*4,x=hq[0],y=hq[1],z=hq[2],w=hq[3],X0=qr[a],Y0=qr[a+1],Z0=qr[a+2],W0=qr[a+3];
    let qx=w*X0+x*W0+y*Z0-z*Y0,qy=w*Y0-x*Z0+y*W0+z*X0,qz=w*Z0+x*Y0-y*X0+z*W0,qw=w*W0-x*X0-y*Y0-z*Z0;
    for(let i=j0;i<NP-1;i++){const k=(b+i)*3;let ex,ey,ez;if(i===j0){const l=this.gr.seg[b+i+1];ex=2*(qx*qz+qw*qy)*l;ey=2*(qy*qz-qw*qx)*l;ez=(1-2*(qx*qx+qy*qy))*l}else{const u=le[k],v=le[k+1],t=le[k+2],tx=2*(qy*t-qz*v),ty=2*(qz*u-qx*t),tz=2*(qx*v-qy*u);ex=u+qw*tx+qy*tz-qz*ty;ey=v+qw*ty+qz*tx-qx*tz;ez=t+qw*tz+qx*ty-qy*tx}
      const f=i<pin?0:.5,dx=(X[k]+ex-X[k+3])*s,dy=(X[k+1]+ey-X[k+4])*s,dz=(X[k+2]+ez-X[k+5])*s;X[k+3]+=dx*(1-f);X[k+4]+=dy*(1-f);X[k+5]+=dz*(1-f);X[k]-=dx*f;X[k+1]-=dy*f;X[k+2]-=dz*f;
      // carry the frame: turn it from the old edge direction to the new one
      let nx=X[k+3]-X[k],ny=X[k+4]-X[k+1],nz=X[k+5]-X[k+2],l=1/(Math.hypot(nx,ny,nz)||1);nx*=l;ny*=l;nz*=l;const px=2*(qx*qz+qw*qy),py=2*(qy*qz-qw*qx),pz=1-2*(qx*qx+qy*qy),cw=1+px*nx+py*ny+pz*nz;if(cw>1e-3){const cx=py*nz-pz*ny,cy=pz*nx-px*nz,cz=px*ny-py*nx,m=1/Math.hypot(cx,cy,cz,cw),A=cx*m,B=cy*m,C=cz*m,E=cw*m,rx=E*qx+A*qw+B*qz-C*qy,ry=E*qy-A*qz+B*qw+C*qx,rz=E*qz+A*qy-B*qx+C*qw,rw=E*qw-A*qx-B*qy-C*qz;qx=rx;qy=ry;qz=rz;qw=rw}}}};
function rodPass(S,kb){const{X,q,dq}=S,L=S.gr.seg,WQ=1,hq=S.headQ||[0,0,0,1];for(const g of S.act){const pin=S.gr.pin[g],b=g*NP,j0=Math.max(0,pin-1);{const a=(b+j0)*4,r=S.qr;q.set(Q.mul(hq,[r[a],r[a+1],r[a+2],r[a+3]]),a)}
    for(let i=j0;i<NP-1;i++){const p=(b+i)*3,a=(b+i)*4,l=L[b+i+1],w0=i<pin?0:1,w1=1,wq=i===j0?0:WQ*8/(l*l)*.12;let x=q[a],y=q[a+1],z=q[a+2],w=q[a+3];
      const d=1/((w1+w0)/l+wq*4*l+1e-6);let gx=((X[p+3]-X[p])/l-2*(x*z+w*y))*d,gy=((X[p+4]-X[p+1])/l-2*(y*z-w*x))*d,gz=((X[p+5]-X[p+2])/l-(w*w-x*x-y*y+z*z))*d;
      X[p]+=w0*gx;X[p+1]+=w0*gy;X[p+2]+=w0*gz;X[p+3]-=w1*gx;X[p+4]-=w1*gy;X[p+5]-=w1*gz;
      if(wq){const bw=z,bx=-y,by=x,bz=-w,s=2*wq*l;/* gamma * (q e3)* */x+=s*(gx*bw+gy*bz-gz*by);y+=s*(gy*bw-gx*bz+gz*bx);z+=s*(gz*bw+gx*by-gy*bx);w+=s*(-gx*bx-gy*by-gz*bz);const m=1/Math.hypot(x,y,z,w);q[a]=x*m;q[a+1]=y*m;q[a+2]=z*m;q[a+3]=w*m}}
    for(let i=j0;i<NP-2;i++){const a=(b+i)*4,n=a+4,x0=q[a],y0=q[a+1],z0=q[a+2],w0=q[a+3],x1=q[n],y1=q[n+1],z1=q[n+2],w1=q[n+3];let ox=w0*x1-x0*w1-y0*z1+z0*y1,oy=w0*y1+x0*z1-y0*w1-z0*x1,oz=w0*z1-x0*y1+y0*x1-z0*w1,ow=w0*w1+x0*x1+y0*y1+z0*z1;const rx=dq[n],ry=dq[n+1],rz=dq[n+2],rw=dq[n+3],
        a1=(ox-rx)**2+(oy-ry)**2+(oz-rz)**2+(ow-rw)**2,a2=(ox+rx)**2+(oy+ry)**2+(oz+rz)**2+(ow+rw)**2,s=a1>a2?1:-1,f=i===j0?0:1,K=kb/(1+f);ox=(ox+s*rx)*K;oy=(oy+s*ry)*K;oz=(oz+s*rz)*K;
      if(f){let x=x0+(w1*ox+y1*oz-z1*oy),y=y0+(w1*oy-x1*oz+z1*ox),z=z0+(w1*oz+x1*oy-y1*ox),w=w0-(x1*ox+y1*oy+z1*oz);const m=1/Math.hypot(x,y,z,w);q[a]=x*m;q[a+1]=y*m;q[a+2]=z*m;q[a+3]=w*m}
      let x=x1-(w0*ox+y0*oz-z0*oy),y=y1-(w0*oy-x0*oz+z0*ox),z=z1-(w0*oz+x0*oy-y0*ox),w=w1+(x0*ox+y0*oy+z0*oz);const m=1/Math.hypot(x,y,z,w);q[n]=x*m;q[n+1]=y*m;q[n+2]=z*m;q[n+3]=w*m}}}

// Discrete elastic rods: curvature binormal at each vertex, measured in turn-free frames, gives bending forces on its three points
function derForces(S,h){const{X,V,P,W,C,dq}=S,al0=20+420*P.k*P.k,c=1.2+P.damp*7,dm=1/(1+c*h),hq=S.headQ||[0,0,0,1],F=S.Y,gy=S.down,r=S.qr,cl=v=>v>9e3?9e3:v<-9e3?-9e3:v;
  for(const g of S.act){const pin=S.gr.pin[g],b=g*NP,j0=Math.max(0,pin-1),sl=S.gr.seg[b+NP-1],al=Math.min(al0,.03*sl*sl/(h*h));for(let i=0;i<NP;i++){const k=(b+i)*3;F[k]=C[k]+c*W[k];F[k+1]=gy+C[k+1]+c*W[k+1];F[k+2]=C[k+2]+c*W[k+2];if(sl<.1){/* very short hair: too stiff for this step size, so its shape is held directly */const e=2600*P.k*(1-sl*10);for(let q=0;q<3;q++)F[k+q]+=e*(S.goalS[k+q]-X[k+q])-30*(1-sl*10)*V[k+q]}}
    const a=(b+j0)*4,f=Q.mul(hq,[r[a],r[a+1],r[a+2],r[a+3]]);let x=f[0],y=f[1],z=f[2],w=f[3],tx=0,ty=0,tz=0,el=0,ax=0,ay=0,az=0,bx=0,by=0,bz=0;
    for(let i=j0;i<NP-1;i++){const k=(b+i)*3;let ux=X[k+3]-X[k],uy=X[k+4]-X[k+1],uz=X[k+5]-X[k+2];const l=Math.hypot(ux,uy,uz)||1e-6;ux/=l;uy/=l;uz/=l;
      {const px=2*(x*z+w*y),py=2*(y*z-w*x),pz=1-2*(x*x+y*y),cw=Math.max(1e-3,1+px*ux+py*uy+pz*uz),cx=py*uz-pz*uy,cy=pz*ux-px*uz,cz=px*uy-py*ux,m=1/Math.hypot(cx,cy,cz,cw),A=cx*m,B=cy*m,D=cz*m,E=cw*m,nx=E*x+A*w+B*z-D*y,ny=E*y-A*z+B*w+D*x,nz=E*z+A*y-B*x+D*w,nw=E*w-A*x-B*y-D*z;x=nx;y=ny;z=nz;w=nw}
      const nx=1-2*(y*y+z*z),ny=2*(x*y+w*z),nz=2*(x*z-w*y),qx=2*(x*y-w*z),qy=1-2*(x*x+z*z),qz=2*(y*z+w*x);
      if(i>j0){const v=1/(1.001+tx*ux+ty*uy+tz*uz),kx=2*(ty*uz-tz*uy)*v,ky=2*(tz*ux-tx*uz)*v,kz=2*(tx*uy-ty*ux)*v,sx=(tx+ux)*v,sy=(ty+uy)*v,sz=(tz+uz)*v,Mx=(ax+nx)*v,My=(ay+ny)*v,Mz=(az+nz)*v,Nx=(bx+qx)*v,Ny=(by+qy)*v,Nz=(bz+qz)*v;
        const k1=.5*((bx+qx)*kx+(by+qy)*ky+(bz+qz)*kz),k2=-.5*((ax+nx)*kx+(ay+ny)*ky+(az+nz)*kz),j=(b+i)*4,W0=Math.max(.2,dq[j+3]),g1=al*(k1-2*dq[j]/W0),g2=al*(k2-2*dq[j+1]/W0),e1=1/el,e2=1/l;
        const dx=cl((g1*(-k1*sx+uy*Nz-uz*Ny)+g2*(-k2*sx-uy*Mz+uz*My))*e1),dy=cl((g1*(-k1*sy+uz*Nx-ux*Nz)+g2*(-k2*sy-uz*Mx+ux*Mz))*e1),dz=cl((g1*(-k1*sz+ux*Ny-uy*Nx)+g2*(-k2*sz-ux*My+uy*Mx))*e1);
        const fx=cl((g1*(-k1*sx-ty*Nz+tz*Ny)+g2*(-k2*sx+ty*Mz-tz*My))*e2),fy=cl((g1*(-k1*sy-tz*Nx+tx*Nz)+g2*(-k2*sy+tz*Mx-tx*Mz))*e2),fz=cl((g1*(-k1*sz-tx*Ny+ty*Nx)+g2*(-k2*sz+tx*My-ty*Mx))*e2);
        F[k-3]+=dx;F[k-2]+=dy;F[k-1]+=dz;F[k]+=fx-dx;F[k+1]+=fy-dy;F[k+2]+=fz-dz;F[k+3]-=fx;F[k+4]-=fy;F[k+5]-=fz}
      tx=ux;ty=uy;tz=uz;el=l;ax=nx;ay=ny;az=nz;bx=qx;by=qy;bz=qz}
    for(let k=(b+pin)*3;k<(b+NP)*3;k++)V[k]=(V[k]+F[k]*h)*dm}}

// Reduced coordinates: the unknowns are bends, not points, so length can never change.
// span 3 = one curvature shared by three segments (super-helices); span 1 = a joint every second segment (articulated chain)
function reduced(S,dt,span){const M=span===3?5:7,D=M*3,X=S.X,L=S.gr.seg,P=S.P;if(!S.red||S.red.span!==span||S.red.n!==S.G){S.red={span,n:S.G,q:new Float32Array(S.G*D),v:new Float32Array(S.G*D),r:new Float32Array(S.G*D),J:new Float64Array(NP*3*D),A:new Float64Array(D*D),b:new Float64Array(D),K:new Float64Array(D*D),n:S.G}}
  const R=S.red,J=R.J,A=R.A,B=R.b,hq=S.headQ||[0,0,0,1],gy=S.down,W=S.W,C=S.C,el=span===3?i=>Math.min(M-1,(i-1)/3|0):i=>Math.min(M-1,(i-1)>>1),on=span===3?()=>1:i=>i%2===1?1:0;
  for(const g of S.act){const pin=S.gr.pin[g],b=g*NP,j0=Math.max(0,pin-1),o=g*D,qs=[],r=S.qr;const n0=(b+j0)*4;let q=Q.mul(hq,[r[n0],r[n0+1],r[n0+2],r[n0+3]]);for(let i=0;i<=j0;i++){const k=(b+i)*3;X[k]=S.goal[k];X[k+1]=S.goal[k+1];X[k+2]=S.goal[k+2]}
    // forward pass: positions from the bends (rest bend first, then the change)
    for(let i=j0;i<NP-1;i++){const m=(b+i)*4;if(i>j0){q=Q.mul(q,[S.dq[m],S.dq[m+1],S.dq[m+2],S.dq[m+3]]);if(on(i-j0)){const e=o+el(i-j0)*3;q=Q.norm(Q.mul(q,Q.exp([R.q[e],R.q[e+1],R.q[e+2]])))}}qs[i]=q;const k=(b+i)*3,l=L[b+i+1],d=Q.rot(q,[0,0,1]);X[k+3]=X[k]+d[0]*l;X[k+4]=X[k+1]+d[1]*l;X[k+5]=X[k+2]+d[2]*l}
    A.fill(0);const K2=R.K,KC=5000;K2.fill(0);const c=1.2+P.damp*7,kk=6+260*P.k*P.k;B.fill(0);
    for(let i=j0+2;i<NP;i++){const k=(b+i)*3;J.fill(0,0,3*D);for(let j=j0+1;j<i;j++)if(on(j-j0)){const m=Q.mat(qs[j]),e=el(j-j0)*3,p=(b+j)*3,x=X[k]-X[p],y=X[k+1]-X[p+1],z=X[k+2]-X[p+2];for(let u=0;u<3;u++){const ax=m[u*3],ay=m[u*3+1],az=m[u*3+2];J[e+u]+=ay*z-az*y;J[D+e+u]+=az*x-ax*z;J[2*D+e+u]+=ax*y-ay*x}}
      const I=S.inertia(k),F=[C[k]+c*W[k]+I[0],gy+C[k+1]+c*W[k+1]+I[1],C[k+2]+c*W[k+2]+I[2]];const S_=S.gr.sub.sdf,hi=S.hi,w=smooth(S.gr.sub.neck[0],S.gr.sub.neck[1],X[k+1]),lx=M4.pt(hi,[X[k],X[k+1],X[k+2]]),s=S_.at(mix(X[k],lx[0],w),mix(X[k+1],lx[1],w),mix(X[k+2],lx[2],w)),mg=S.sd[b+i];
      if(s<mg){const n=V3.norm(S_.g),n2=M4.dir(S.hm,n),f=Math.min((mg-s)*KC,500),m=[0,1,2].map(u=>mix(n[u],n2[u],w));for(let u=0;u<3;u++)F[u]+=m[u]*f;const e=dt*dt*KC+dt*60;for(let u=0;u<D;u++){const a=J[u]*m[0]+J[D+u]*m[1]+J[2*D+u]*m[2];if(a)for(let v=0;v<=u;v++)K2[u*D+v]+=e*a*(J[v]*m[0]+J[D+v]*m[1]+J[2*D+v]*m[2])}}if(S.grab){const x=S.grab.i.indexOf(b+i);if(x>=0)for(let u=0;u<3;u++)F[u]+=clamp((S.grab.p[u]+S.grab.o[x*3+u]-X[k+u])*1600*S.grab.w[x],-1500,1500)}
      const lim=Math.min(D,(el(i-1-j0)+1)*3);for(let u=0;u<lim;u++){const x=J[u],y=J[D+u],z=J[2*D+u];B[u]+=x*F[0]+y*F[1]+z*F[2];for(let v=0;v<=u;v++)A[u*D+v]+=x*J[v]+y*J[D+v]+z*J[2*D+v]}}
    // (M + hC + h²K) v' = M v + h (force − K q)
    const h=dt;for(let u=0;u<D;u++){let s=0;for(let v=0;v<D;v++)s+=(v<=u?A[u*D+v]:A[v*D+u])*R.v[o+v];const kx=kk*(u%3===2?.6:1);B[u]=s+h*(B[u]-kx*R.q[o+u])}
    for(let u=0;u<D;u++){for(let v=0;v<=u;v++)A[u*D+v]=A[u*D+v]*(1+h*c)+K2[u*D+v];A[u*D+u]+=.02+h*kk*.05+h*h*kk}
    for(let u=0;u<D;u++){for(let v=0;v<=u;v++){let s=A[u*D+v];for(let w=0;w<v;w++)s-=A[u*D+w]*A[v*D+w];A[u*D+v]=u===v?Math.sqrt(Math.max(s,1e-8)):s/A[v*D+v]}}
    for(let u=0;u<D;u++){let s=B[u];for(let v=0;v<u;v++)s-=A[u*D+v]*B[v];B[u]=s/A[u*D+u]}for(let u=D-1;u>=0;u--){let s=B[u];for(let v=u+1;v<D;v++)s-=A[v*D+u]*B[v];B[u]=s/A[u*D+u]}
    for(let u=0;u<D;u++){R.v[o+u]=clamp(B[u],-25,25);R.q[o+u]=clamp(R.q[o+u]+R.v[o+u]*h,-1.6,1.6)}}
  S.O.set(X);S.V.fill(0);const V=S.V;/* leave points as solved: contact is a force here */}

// Overlapping windows of five points, each fitted with one rotation, pull their points into shape
function chainShape(S,al){const{X}=S,R=S.gr.rest,H=2;if(!S.sm||S.sm.length!==S.n*4){S.sm=new Float32Array(S.n*4);const h=S.headQ||[0,0,0,1];for(let i=0;i<S.n;i++)S.sm.set(h,i*4)}const T=S.Y,qq=S.sm;for(const g of S.act){const b=g*NP,pin=S.gr.pin[g],cnt=new Float32Array(NP);for(let i=0;i<NP*3;i++)T[b*3+i]=0;
    for(let c=0;c<NP;c++){const s=Math.max(0,c-H),e=Math.min(NP-1,c+H),n=e-s+1;let cx=0,cy=0,cz=0,rx=0,ry=0,rz=0,wt=0;for(let i=s;i<=e;i++){const k=(b+i)*3,w=i<pin?6:1;wt+=w;cx+=X[k]*w;cy+=X[k+1]*w;cz+=X[k+2]*w;rx+=R[k]*w;ry+=R[k+1]*w;rz+=R[k+2]*w}cx/=wt;cy/=wt;cz/=wt;rx/=wt;ry/=wt;rz/=wt;
      const A=[0,0,0,0,0,0,0,0,0];for(let i=s;i<=e;i++){const k=(b+i)*3,w=i<pin?6:1,x=(X[k]-cx)*w,y=(X[k+1]-cy)*w,z=(X[k+2]-cz)*w,u=R[k]-rx,v=R[k+1]-ry,t=R[k+2]-rz;A[0]+=x*u;A[1]+=y*u;A[2]+=z*u;A[3]+=x*v;A[4]+=y*v;A[5]+=z*v;A[6]+=x*t;A[7]+=y*t;A[8]+=z*t}
      let q=[qq[(b+c)*4],qq[(b+c)*4+1],qq[(b+c)*4+2],qq[(b+c)*4+3]];for(let it=0;it<4;it++){const m=Q.mat(q);let ox=0,oy=0,oz=0,dt=0;for(let u=0;u<3;u++){const a=m[u*3],bb=m[u*3+1],cc=m[u*3+2],x=A[u*3],y=A[u*3+1],z=A[u*3+2];ox+=bb*z-cc*y;oy+=cc*x-a*z;oz+=a*y-bb*x;dt+=a*x+bb*y+cc*z}const f=1/(Math.abs(dt)+1e-7);q=Q.norm(Q.mul(Q.exp([ox*f,oy*f,oz*f]),q))}qq.set(q,(b+c)*4);
      const m=Q.mat(q);for(let i=s;i<=e;i++){const k=(b+i)*3,u=R[k]-rx,v=R[k+1]-ry,t=R[k+2]-rz;T[k]+=m[0]*u+m[3]*v+m[6]*t+cx;T[k+1]+=m[1]*u+m[4]*v+m[7]*t+cy;T[k+2]+=m[2]*u+m[5]*v+m[8]*t+cz;cnt[i]++}}
    for(let i=pin;i<NP;i++){const k=(b+i)*3,f=al/cnt[i];X[k]+=T[k]*f-X[k]*al;X[k+1]+=T[k+1]*f-X[k+1]*al;X[k+2]+=T[k+2]*f-X[k+2]*al}}}

const GD=[26,32,26],GC=.2;
function gridPass(S,dt,rest){if(!rest&&S.gmFor!==S.gr){S.gm=new Float32Array(S.n);const x=S.X;S.X=S.goal;gridPass(S,dt,true);S.X=x;S.gmFor=S.gr}const n=GD[0]*GD[1]*GD[2],g=S.gd||(S.gd=new Float32Array(n*4)),{X,V}=S,o=[-2.6,-3.4,-2.7],each=f=>{for(const a of S.act)for(let i=S.gr.pin[a];i<NP;i++){const k=(a*NP+i)*3,x=(X[k]-o[0])/GC,y=(X[k+1]-o[1])/GC,z=(X[k+2]-o[2])/GC,p=x|0,q=y|0,r=z|0;if(x<0||y<0||z<0||p>=GD[0]-1||q>=GD[1]-1||r>=GD[2]-1)continue;f(k,((r*GD[1]+q)*GD[0]+p)*4,x-p,y-q,z-r)}};
  g.fill(0);const sy=GD[0]*4,sz=GD[0]*GD[1]*4;each((k,c,u,v,w)=>{for(let j=0;j<8;j++){const h=(j&1?u:1-u)*(j&2?v:1-v)*(j&4?w:1-w),d=c+(j&1?4:0)+(j&2?sy:0)+(j&4?sz:0);g[d]+=V[k]*h;g[d+1]+=V[k+1]*h;g[d+2]+=V[k+2]*h;g[d+3]+=h}});
  each((k,c,u,v,w)=>{let a=0,b=0,d=0,m=0,px=0,py=0,pz=0;for(let j=0;j<8;j++){const h=(j&1?u:1-u)*(j&2?v:1-v)*(j&4?w:1-w),e=c+(j&1?4:0)+(j&2?sy:0)+(j&4?sz:0),r=g[e+3];a+=g[e]*h;b+=g[e+1]*h;d+=g[e+2]*h;m+=r*h;px+=(j&1?1:-1)*r*(j&2?v:1-v)*(j&4?w:1-w);py+=(j&2?1:-1)*r*(j&1?u:1-u)*(j&4?w:1-w);pz+=(j&4?1:-1)*r*(j&1?u:1-u)*(j&2?v:1-v)}
    if(rest){S.gm[k/3]=m;return}if(m<1e-4)return;const m0=Math.max(3.2,S.gm[k/3]*1.25),gl=Math.hypot(px,py,pz)||1,f=.32,p=Math.min(.35,Math.max(0,m/m0-1)*.8)/gl;V[k]+=(a/m-V[k])*f-px*p;V[k+1]+=(b/m-V[k+1])*f-py*p;V[k+2]+=(d/m-V[k+2])*f-pz*p})}

function sphPass(S,dt,rest){if(!rest&&S.rmFor!==S.gr){const x=S.X;S.X=S.goal;S.rm=sphPass(S,dt,true).map(v=>Math.max(6,v*1.25));S.X=x;S.rmFor=S.gr}const{X,V}=S,H=.24,H2=H*H,M=new Map(),pts=[];for(const g of S.act)for(let i=Math.max(2,S.gr.pin[g]);i<NP;i+=2)pts.push(g*NP+i);const n=pts.length,key=(a,b,c)=>((a+99)*40009+(b+99))*211+c+99,rho=new Float32Array(n),nb=[];
  pts.forEach((p,i)=>{const k=key(Math.floor(X[p*3]/H),Math.floor(X[p*3+1]/H),Math.floor(X[p*3+2]/H));let l=M.get(k);if(!l)M.set(k,l=[]);l.push(i)});
  for(let i=0;i<n;i++){const p=pts[i]*3,a=Math.floor(X[p]/H),b=Math.floor(X[p+1]/H),c=Math.floor(X[p+2]/H);let r=0;const L=[];for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){const l=M.get(key(a+x,b+y,c+z));if(l)for(const j of l){const q=pts[j]*3,d=(X[p]-X[q])**2+(X[p+1]-X[q+1])**2+(X[p+2]-X[q+2])**2;if(d<H2&&L.length<72){const w=1-d/H2;r+=w*w*w;if(j!==i)L.push(j)}}}rho[i]=r;nb.push(L)}if(rest)return rho;const rm=S.rm;
  for(let i=0;i<n;i++){const p=pts[i]*3;let fx=0,fy=0,fz=0,vx=0,vy=0,vz=0,s=0;for(const j of nb[i]){const q=pts[j]*3,x=X[p]-X[q],y=X[p+1]-X[q+1],z=X[p+2]-X[q+2],d=Math.sqrt(x*x+y*y+z*z)+1e-4,w=1-d/H,f=(Math.max(0,rho[i]-rm[i])+Math.max(0,rho[j]-rm[j]))*w*w/d;fx+=x*f;fy+=y*f;fz+=z*f;vx+=(V[q]-V[p])*w;vy+=(V[q+1]-V[p+1])*w;vz+=(V[q+2]-V[p+2])*w;s+=w}
    const e=.22/(s||1),g=.05,c=Math.min(1,6/(Math.hypot(fx,fy,fz)*g+1e-6))*g;for(const o of[0,3]){if(p+o>=X.length)break;V[p+o]+=fx*c+vx*e;V[p+o+1]+=fy*c+vy*e;V[p+o+2]+=fz*c+vz*e}}}

// Hair embedded in a soft box of springs; the box moves, the hair is carried
const LN=[7,8,7];
function lattice(S,dt){const n=LN[0]*LN[1]*LN[2],R=S.gr.rest;if(!S.lat||S.lat.gr!==S.gr){let a=[9,9,9],b=[-9,-9,-9];for(let i=0;i<R.length;i++){a[i%3]=Math.min(a[i%3],R[i]);b[i%3]=Math.max(b[i%3],R[i])}a=a.map(v=>v-.05);b=b.map(v=>v+.05);const c=[0,1,2].map(k=>(b[k]-a[k])/(LN[k]-1)),r=new Float32Array(n*3),st=new Float32Array(n);let o=0;for(let z=0;z<LN[2];z++)for(let y=0;y<LN[1];y++)for(let x=0;x<LN[0];x++){const p=[a[0]+x*c[0],a[1]+y*c[1],a[2]+z*c[2]];r.set(p,o*3);const e=S.gr.sub.ellipsoid,d=Math.max(0,Math.hypot((p[0]-e[0])/e[3],(p[1]-e[1])/e[4],(p[2]-e[2])/e[5])-1);st[o++]=1/(1+d*d*9)}
      const x=new Float32Array(n*3);S.lat={gr:S.gr,a,c,r,st,x,v:new Float32Array(n*3),init:false}}
  const T=S.lat,{x,v,r,st}=T,m=S.hm,P=S.P,G=GRAV*P.grav*(P.sagFree?1:0),f=[m[4]*G,S.down+m[5]*G,m[6]*G],c=1+P.damp*5,sub=3,h=dt/sub,e=1/(1+c*h);const gx=i=>[0,1,2].map(k=>m[k]*r[i]+m[4+k]*r[i+1]+m[8+k]*r[i+2]+m[12+k]);if(!T.init){for(let i=0;i<n;i++)x.set(gx(i*3),i*3);T.init=true}
  const g=[];for(let i=0;i<n;i++)g.push(gx(i*3));const dx=[1,LN[0],LN[0]*LN[1]],W=[];for(let i=0;i<n;i++){const w=P.wind*26,t=S.t,g=1+P.gust*(Noise(x[i*3]*.5-t*1.1,x[i*3+1]*.5,x[i*3+2]*.5+t*.7)*1.7+.5*Math.sin(t*1.9)),j=S.jet,o=[P.windDir[0]*w*g,P.windDir[1]*w*g,P.windDir[2]*w*g];if(j){const u=[0,1,2].map(k=>x[i*3+k]-j.o[k]),q=V3.dot(u,j.d),r=V3.mad(u,j.d,-q),f=Math.exp(-V3.dot(r,r)*2.2)*60;for(let k=0;k<3;k++)o[k]+=j.d[k]*f+r[k]*f*.8}W.push([o[0]*2.4,o[1]*2.4,o[2]*2.4])}
  for(let s=0;s<sub;s++){for(let z=0,i=0;z<LN[2];z++)for(let y=0;y<LN[1];y++)for(let X_=0;X_<LN[0];X_++,i++){const k=i*3,q=[X_,y,z],K=(40+500*P.k)*st[i]*st[i]+3000*Math.max(0,st[i]-.8);let F=[f[0]+W[i][0]+K*(g[i][0]-x[k]),f[1]+W[i][1]+K*(g[i][1]-x[k+1]),f[2]+W[i][2]+K*(g[i][2]-x[k+2])];
      for(let a=0;a<3;a++)for(const d of[-1,1]){if(q[a]+d<0||q[a]+d>=LN[a])continue;const j=i+d*dx[a],J=j*3,E=700;for(let u=0;u<3;u++)F[u]+=E*((x[J+u]-g[j][u])-(x[k+u]-g[i][u]))}for(let u=0;u<3;u++)v[k+u]=clamp((v[k+u]+F[u]*h)*e,-60,60)}for(let i=0;i<n*3;i++)x[i]+=v[i]*h}
  const X=S.X;for(const a of S.act)for(let i=0;i<NP;i++){const k=(a*NP+i)*3;if(i<S.gr.pin[a]){X[k]=S.goal[k];X[k+1]=S.goal[k+1];X[k+2]=S.goal[k+2];continue}const u=[0,1,2].map(j=>clamp((R[k+j]-T.a[j])/T.c[j],0,LN[j]-1.001)),p=u.map(w=>w|0),w=u.map((t,j)=>t-p[j]),o=(p[2]*LN[1]+p[1])*LN[0]+p[0];let ax=0,ay=0,az=0;for(let j=0;j<8;j++){const h=(j&1?w[0]:1-w[0])*(j&2?w[1]:1-w[1])*(j&4?w[2]:1-w[2]),b=(o+(j&1?dx[0]:0)+(j&2?dx[1]:0)+(j&4?dx[2]:0))*3;ax+=x[b]*h;ay+=x[b+1]*h;az+=x[b+2]*h}X[k]=ax;X[k+1]=ay;X[k+2]=az}
  S.O.set(X);S.collide(0);S.hold()}
