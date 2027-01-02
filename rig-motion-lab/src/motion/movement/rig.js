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

/* ---- Body: a signed distance field, meshed once at load with surface nets ---- */
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const ell=(x,y,z,cx,cy,cz,a,b,c)=>{x-=cx;y-=cy;z-=cz;const k0=Math.hypot(x/a,y/b,z/c),k1=Math.hypot(x/(a*a),y/(b*b),z/(c*c));return k1<1e-6?-Math.min(a,b,c):k0*(k0-1)/k1};
const cone=(x,y,z,A,B,r1,r2)=>{const bx=B[0]-A[0],by=B[1]-A[1],bz=B[2]-A[2],px=x-A[0],py=y-A[1],pz=z-A[2];const t=sat((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz));
  return Math.hypot(px-bx*t,py-by*t,pz-bz*t)-(r1+(r2-r1)*t)};
const al=t=>[SH.x+AD.x*t,SH.y+AD.y*t,SH.z];
const A0=al(0),A1=al(.13),A2=al(.285),A3=al(.35),A4=al(.545),A25=al(.24);
function sdTorso(x,y,z){let d=ell(x,y,z,0,.975,-.005,.152,.115,.106);d=smin(d,ell(x,y,z,.07,.925,-.05,.085,.09,.08),.05);d=smin(d,ell(x,y,z,0,1.11,0,.14,.14,.1),.08);
  d=smin(d,ell(x,y,z,0,1.31,-.012,.158,.17,.112),.08);d=smin(d,ell(x,y,z,.068,1.375,.044,.098,.058,.036),.08);d=smin(d,ell(x,y,z,.1,1.31,-.055,.07,.12,.06),.05);
  d=smin(d,cone(x,y,z,[.02,1.49,-.03],[.14,1.452,-.02],.052,.052),.05);return d}
const sdNeck=(x,y,z)=>cone(x,y,z,[0,1.45,-.018],[0,1.62,.004],.052,.047)+.0022*Math.cos(y*330);
function sdArm(x,y,z){let d=cone(x,y,z,A0,A1,.064,.05);d=smin(d,cone(x,y,z,A1,A2,.049,.04),.03);d=smin(d,cone(x,y,z,A3,A4,.044,.026),.03);return d}
function sdLeg(x,y,z){let d=cone(x,y,z,[.097,.9,0],[.1,.52,.006],.084,.052);d=smin(d,ell(x,y,z,.105,.73,.03,.058,.15,.05),.04);d=smin(d,ell(x,y,z,.1,.505,.014,.05,.056,.05),.03);
  d=smin(d,cone(x,y,z,[.1,.46,-.004],[.1,.1,-.02],.048,.034),.03);d=smin(d,ell(x,y,z,.103,.365,-.034,.045,.1,.045),.04);
  let f=cone(x,y,z,[.1,.046,-.05],[.105,.036,.13],.043,.034);f=smin(f,ell(x,y,z,.108,.034,.1,.05,.038,.075),.03);f=smin(f,ell(x,y,z,.1,.085,-.02,.042,.05,.05),.03);
  f=-smin(-f,y-.003,.012);return smin(d,f,.02)}
function sdBody(x,y,z){const a=Math.abs(x);let d=sdTorso(a,y,z);if(y<1.1)d=smin(d,sdLeg(a,y,z),.045);if(a>.1&&y>.88)d=smin(d,sdArm(a,y,z),.035);if(y>1.4)d=smin(d,sdNeck(a,y,z),.02);return d}
function sdHead(x,y,z){const a=Math.abs(x);let d=ell(a,y,z,0,1.707,-.012,.077,.094,.096);d=smin(d,ell(a,y,z,0,1.655,.028,.056,.062,.066),.05);
  d=smin(d,ell(a,y,z,0,1.612,.066,.026,.02,.022),.025);d=smin(d,cone(a,y,z,[0,1.7,.09],[0,1.668,.108],.008,.012),.014);d=smin(d,ell(a,y,z,.03,1.712,.078,.036,.011,.014),.018);
  d=-smin(-d,ell(a,y,z,.032,1.688,.098,.018,.013,.014),.014);d=smin(d,ell(a,y,z,.079,1.68,-.012,.009,.03,.02),.008);d=smin(d,cone(a,y,z,[-.018,1.634,.09],[.018,1.634,.09],.006,.006),.01);return d}
// hand frame: u along the arm, v towards the palm, w forward (thumb side)
const HP=V(-Math.sin(ARM_A),-Math.cos(ARM_A),0);
const FING=[[.03,.074,.0082,.04,.03],[.011,.081,.0086,.045,.033],[-.009,.077,.0082,.042,.03],[-.028,.066,.0074,.033,.025]].map(([w,u,r,l1,l2],i)=>{const c=.42+i*.07;
  const a=[u,0,w],b=[u+l1*Math.cos(c),l1*Math.sin(c),w*1.08],e=[b[0]+l2*Math.cos(c*2.5),b[1]+l2*Math.sin(c*2.5),w*1.08];return[a,b,e,r]});
function sdHand(x,y,z){const a=Math.abs(x)-WR.x,b=y-WR.y,u=a*AD.x+b*AD.y,v=a*HP.x+b*HP.y,w=z-WR.z;
  let d=cone(u,v,w,[-.03,0,0],[.012,0,0],.0265,.024);const qx=Math.abs(u-.047)-.026,qy=Math.abs(v)-.004,qz=Math.abs(w)-.026;
  d=smin(d,Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-.011,.02);
  for(const[A,B,C,r]of FING){let f=cone(u,v,w,[A[0]-.012,A[1],A[2]],B,r*1.1,r);f=smin(f,cone(u,v,w,B,C,r,r*.86),.004);d=smin(d,f,.007)}
  let t=cone(u,v,w,[.018,.006,.026],[.05,.018,.05],.0125,.0105);t=smin(t,cone(u,v,w,[.05,.018,.05],[.078,.026,.054],.0102,.0085),.004);return smin(d,t,.012)}

function surfaceNets(f,lo,hi,s,out){ // naive surface nets with coarse-block skipping
  const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/s)+1),[nx,ny,nz]=n,D=new Float32Array(nx*ny*nz).fill(9),B=5,id=(i,j,k)=>i+nx*(j+ny*k);
  for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const c=f(lo[0]+(i+B/2)*s,lo[1]+(j+B/2)*s,lo[2]+(k+B/2)*s),far=Math.abs(c)>B*s*1.5;
    for(let c2=k;c2<Math.min(k+B,nz);c2++)for(let b=j;b<Math.min(j+B,ny);b++)for(let a=i;a<Math.min(i+B,nx);a++)D[id(a,b,c2)]=far?c:f(lo[0]+a*s,lo[1]+b*s,lo[2]+c2*s)}
  const vi=new Int32Array(nx*ny*nz).fill(-1),E=[];for(let a=0;a<8;a++)for(let b=a+1;b<8;b++)if([1,2,4].includes(a^b))E.push([a,b]);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let m=0;const c=[];for(let q=0;q<8;q++){const v=D[id(i+(q&1),j+(q>>1&1),k+(q>>2))];c.push(v);if(v<0)m|=1<<q}
    if(!m||m===255)continue;let x=0,y=0,z=0,t=0;for(const[a,b]of E)if((c[a]<0)!==(c[b]<0)){const u=c[a]/(c[a]-c[b]);x+=lerp(a&1,b&1,u);y+=lerp(a>>1&1,b>>1&1,u);z+=lerp(a>>2,b>>2,u);t++}
    vi[id(i,j,k)]=out.pos.length/3;out.pos.push(lo[0]+(i+x/t)*s,lo[1]+(j+y/t)*s,lo[2]+(k+z/t)*s)}
  const quad=(a,b,c,d,flip)=>{if(a<0||b<0||c<0||d<0)return;flip?out.idx.push(a,c,b,a,d,c):out.idx.push(a,b,c,a,c,d)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const d=D[id(i,j,k)]<0;
    if(d!==(D[id(i+1,j,k)]<0))quad(vi[id(i,j-1,k-1)],vi[id(i,j,k-1)],vi[id(i,j,k)],vi[id(i,j-1,k)],!d);
    if(d!==(D[id(i,j+1,k)]<0))quad(vi[id(i-1,j,k-1)],vi[id(i-1,j,k)],vi[id(i,j,k)],vi[id(i,j,k-1)],!d);
    if(d!==(D[id(i,j,k+1)]<0))quad(vi[id(i-1,j-1,k)],vi[id(i,j-1,k)],vi[id(i,j,k)],vi[id(i-1,j,k)],!d)}}

function skinWeights(x,y,z,part){ // hand-made falloffs around each joint, then the best four
  const w=new Float32Array(NB),m=x>=0?'L':'R',ax=Math.abs(x);
  if(part===1){const h=smooth(1.585,1.625,y);w[BI.head]=h;w[BI.neck]=1-h;return w}
  const t=(ax-SH.x)*AD.x+(y-SH.y)*AD.y;
  if(part===2){const h=smooth(.525,.555,t);w[BI['hand'+m]]=h;w[BI['farm'+m]]=1-h;return w}
  let arm=0;if(ax>.1&&y>.88)arm=smooth(-.03,.045,sdTorso(ax,y,z)-sdArm(ax,y,z))*smooth(-.055,.05,t);
  const fa=smooth(.25,.32,t),ha=smooth(.525,.555,t);w[BI['uarm'+m]]=arm*(1-fa);w[BI['farm'+m]]=arm*fa*(1-ha);w[BI['hand'+m]]=arm*fa*ha;
  let r=1-arm;const leg=smooth(1.0,.85,y);if(leg>0){const L=sat(.5+x/.05),kn=smooth(.555,.465,y),an=smooth(.125,.075,y),to=an*smooth(.095,.135,z);
    for(const[s,k]of[['L',L],['R',1-L]]){const q=r*leg*k;w[BI['thigh'+s]]+=q*(1-kn);w[BI['shin'+s]]+=q*kn*(1-an);w[BI['foot'+s]]+=q*kn*(an-to);w[BI['toe'+s]]+=q*kn*to}r*=1-leg}
  const s1=smooth(1.03,1.15,y),s2=smooth(1.18,1.33,y),s3=smooth(1.47,1.53,y)*smooth(.085,.06,ax),s4=smooth(1.585,1.625,y);
  w[0]+=r*(1-s1);w[1]+=r*s1*(1-s2);const c=r*s1*s2*(1-s3),cl=.55*smooth(.05,.15,ax)*smooth(1.34,1.45,y);w[2]+=c*(1-cl);w[BI['clav'+m]]+=c*cl;w[3]+=r*s3*(1-s4);w[4]+=r*s3*s4;return w}

function buildBody(res){
  const all={pos:[],nrm:[],idx:[],si:[],sw:[],ex:[]};
  const parts=[[sdBody,[-.62,-.015,-.19],[.62,1.6,.24],.0112*res,0],[sdHead,[-.1,1.57,-.13],[.1,1.82,.14],.0062*res,1],
    [sdHand,[.49,.84,-.075],[.68,1.08,.085],.0046*res,2],[sdHand,[-.68,.84,-.075],[-.49,1.08,.085],.0046*res,2]];
  for(const[f,lo,hi,s,part]of parts){const o={pos:[],idx:[]};surfaceNets(f,lo,hi,s,o);const base=all.pos.length/3;for(const i of o.idx)all.idx.push(i+base);
    for(let v=0;v<o.pos.length;v+=3){let x=o.pos[v],y=o.pos[v+1],z=o.pos[v+2];const e=.0025;let gx,gy,gz,l;
      for(let it=0;it<2;it++){gx=f(x+e,y,z)-f(x-e,y,z);gy=f(x,y+e,z)-f(x,y-e,z);gz=f(x,y,z+e)-f(x,y,z-e);l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;if(!it){const d=clamp(f(x,y,z),-s*.4,s*.4);x-=gx*d;y-=gy*d;z-=gz*d}}
      let ao=0;for(let k=1;k<5;k++){const h=.022*k;ao+=Math.max(0,h-sdBody(x+gx*h,y+gy*h,z+gz*h)*(part?1.0:1))/h*[0,.42,.28,.18,.12][k]}if(part)ao*=.35;
      const w=skinWeights(x,y,z,part),o4=[...w.keys()].sort((a,b)=>w[b]-w[a]).slice(0,4),sum=o4.reduce((t,i)=>t+w[i],0)||1;
      const ax=Math.abs(x);all.pos.push(x,y,z);all.nrm.push(gx,gy,gz);all.si.push(...o4);all.sw.push(...o4.map(i=>w[i]/sum));
      all.ex.push(part===2?.1:part===1?-.1:ax>.1&&y>.88?clamp(Math.min(sdTorso(ax,y,z),y>1.4?sdNeck(ax,y,z)-.004:9)-sdArm(ax,y,z),-.1,.1):-.1,1-.75*sat(ao),part)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(all.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(all.nrm,3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(all.si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(all.sw,4));g.setAttribute('aEx',new THREE.Float32BufferAttribute(all.ex,3));
  g.setIndex(all.idx);g.boundingSphere=new THREE.Sphere(V(0,1,0),50);return g}
