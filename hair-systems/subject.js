// The two models hair grows on: a bust and a fox kit. Each gives a skin mesh, a hair mask, a comb direction and a distance field.
class Sdf{ // signed distance on a grid, read with its gradient
  constructor(dim,org,cell,data){Object.assign(this,{dim,org,cell,data});this.g=[0,0,0]}
  at(x,y,z){const[nx,ny,nz]=this.dim,c=this.cell,D=this.data;x=clamp((x-this.org[0])/c,0,nx-1.001);y=clamp((y-this.org[1])/c,0,ny-1.001);z=clamp((z-this.org[2])/c,0,nz-1.001);
    const i=x|0,j=y|0,k=z|0,f=x-i,g=y-j,h=z-k,o=(k*ny+j)*nx+i,sy=nx,sz=nx*ny;
    const a=D[o],b=D[o+1],d=D[o+sy],e=D[o+sy+1],p=D[o+sz],q=D[o+sz+1],r=D[o+sz+sy],s=D[o+sz+sy+1];
    const x0=a+(b-a)*f,x1=d+(e-d)*f,x2=p+(q-p)*f,x3=r+(s-r)*f,y0=x0+(x1-x0)*g,y1=x2+(x3-x2)*g;
    this.g[0]=((b-a)*(1-g)+(e-d)*g)*(1-h)+((q-p)*(1-g)+(s-r)*g)*h;this.g[1]=(x1-x0)*(1-h)+(x3-x2)*h;this.g[2]=y1-y0;return y0+(y1-y0)*h}
  grad(x,y,z){this.at(x,y,z);return V3.norm(this.g)}
}
// One Catmull-Clark step over quads (a triangle repeats its last corner)
function subdivide(P,F){const nv=P.length/3,nf=F.length/4,E=new Map(),fp=new Float32Array(nf*3),es=[];
  const deg=f=>F[f*4+3]===F[f*4+2]?3:4;
  for(let f=0;f<nf;f++){const n=deg(f);for(let k=0;k<n;k++){const v=F[f*4+k];for(let a=0;a<3;a++)fp[f*3+a]+=P[v*3+a]/n;
    const w=F[f*4+(k+1)%n],key=v<w?v*65536+w:w*65536+v;let e=E.get(key);if(e===undefined){e=es.length;es.push([v,w,f,-1]);E.set(key,e)}else es[e][3]=f}}
  const ne=es.length,O=new Float32Array((nv+nf+ne)*3),R=new Float32Array(nv*3),S=new Float32Array(nv*3),bn=new Uint8Array(nv),val=new Uint8Array(nv),B=new Float32Array(nv*3);
  O.set(fp,nv*3);
  es.forEach((e,i)=>{for(let a=0;a<3;a++){const m=(P[e[0]*3+a]+P[e[1]*3+a])/2;O[(nv+nf+i)*3+a]=e[3]<0?m:(m+(fp[e[2]*3+a]+fp[e[3]*3+a])/2)/2;
    R[e[0]*3+a]+=m;R[e[1]*3+a]+=m;if(e[3]<0){B[e[0]*3+a]+=m;B[e[1]*3+a]+=m}}val[e[0]]++;val[e[1]]++;if(e[3]<0){bn[e[0]]++;bn[e[1]]++}});
  const fn=new Uint8Array(nv);for(let f=0;f<nf;f++)for(let k=0;k<deg(f);k++){const v=F[f*4+k];fn[v]++;for(let a=0;a<3;a++)S[v*3+a]+=fp[f*3+a]}
  for(let v=0;v<nv;v++)for(let a=0;a<3;a++){const p=P[v*3+a],n=val[v];O[v*3+a]=bn[v]?(B[v*3+a]/bn[v]+p)/2:(S[v*3+a]/fn[v]+2*R[v*3+a]/n+(n-3)*p)/n}
  const I=[];for(let f=0;f<nf;f++){const n=deg(f);for(let k=0;k<n;k++){const v=F[f*4+k],w=F[f*4+(k+1)%n],u=F[f*4+(k+n-1)%n],e=(a,b)=>nv+nf+E.get(a<b?a*65536+b:b*65536+a);const a=v,b=e(v,w),c=nv+f,d=e(u,v);I.push(a,b,c,a,c,d)}}
  return{pos:O,idx:new Uint32Array(I)}}
function normals(pos,idx){const n=new Float32Array(pos.length);for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of[a,b,c]){n[k]+=x;n[k+1]+=y;n[k+2]+=z}}
  for(let i=0;i<n.length;i+=3){const l=1/(Math.hypot(n[i],n[i+1],n[i+2])||1);n[i]*=l;n[i+1]*=l;n[i+2]*=l}return n}
// Naive surface nets: a smooth mesh from a scalar field, inside where f<iso
function surfaceNets(dim,org,cell,D,iso=0){const[nx,ny,nz]=dim,vid=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[],at=(i,j,k)=>D[(k*ny+j)*nx+i]-iso;
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let n=0,x=0,y=0,z=0,m=0;const v=[];for(let c=0;c<8;c++){const q=at(i+(c&1),j+(c>>1&1),k+(c>>2));v.push(q);if(q<0)m++}
    if(m===0||m===8)continue;for(let a=0;a<8;a++)for(const b of[1,2,4])if(!(a&b)){const p=v[a],q=v[a|b];if((p<0)!==(q<0)){const t=p/(p-q);x+=(a&1)+(b===1?t:0);y+=(a>>1&1)+(b===2?t:0);z+=(a>>2)+(b===4?t:0);n++}}
    vid[(k*ny+j)*nx+i]=pos.length/3;pos.push(org[0]+(i+x/n)*cell,org[1]+(j+y/n)*cell,org[2]+(k+z/n)*cell)}
  const V=(i,j,k)=>vid[(k*ny+j)*nx+i],quad=(a,b,c,d,f)=>{if(a<0||b<0||c<0||d<0)return;f?idx.push(a,b,c,a,c,d):idx.push(a,c,b,a,d,c)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=at(i,j,k)<0;
    if(s!==at(i+1,j,k)<0)quad(V(i,j-1,k-1),V(i,j,k-1),V(i,j,k),V(i,j-1,k),s);
    if(s!==at(i,j+1,k)<0)quad(V(i-1,j,k-1),V(i-1,j,k),V(i,j,k),V(i,j,k-1),s);
    if(s!==at(i,j,k+1)<0)quad(V(i-1,j-1,k),V(i,j-1,k),V(i,j,k),V(i-1,j,k),s)}
  return{pos:new Float32Array(pos),idx:new Uint32Array(idx)}}

const lerpTable=(T,x)=>{for(let i=1;i<T.length;i++)if(x<=T[i][0])return mix(T[i-1][1],T[i][1],smooth(T[i-1][0],T[i][0],x));return T[T.length-1][1]};
const HAIRLINE=[[0,.55],[.3,.545],[.55,.53],[.72,.44],[.86,.3],[.96,.06],[1.04,-.2],[1.17,-.26],[1.25,-.04],[1.6,-.02],[1.75,-.22],[2,-.52],[2.5,-.72],[3.15,-.7]];
function makeBust(){const H=HEAD_DATA,q=new Int16Array(unb64(H.pos)),P=new Float32Array(q.length);for(let i=0;i<q.length;i++)P[i]=q[i]/32767*H.scale;
  const base=new Uint16Array(unb64(H.quad)),m=subdivide(P,base),n=normals(m.pos,m.idx),nv=m.pos.length/3;
  const mask=new Float32Array(nv),col=new Float32Array(nv*3);
  const scalp=(x,y,z)=>{const l=lerpTable(HAIRLINE,Math.atan2(Math.abs(x),z))+Noise(x*9,y*9,z*9)*.018;if(Math.abs(x)>.735&&y<.02)return 0;return smooth(-.025,.05,y-l)};
  for(let i=0;i<nv;i++){const x=m.pos[i*3],y=m.pos[i*3+1],z=m.pos[i*3+2];mask[i]=scalp(x,y,z);
    const ax=Math.abs(x),up=-.752+.082*(1-(ax/.25)**2)-.02*Math.exp(-((ax/.035)**2)),lo=-.752-.115*(1-(ax/.24)**2);
    const lip=z>.7&&ax<.26?smooth(-.012,.012,up-y)*smooth(-.012,.012,y-lo):0,ch=Math.exp(-(((ax-.4)/.2)**2)-((y+.42)/.17)**2)*(z>.2?1:0),lid=Math.exp(-(((ax-.3)/.17)**2)-((y+.07)/.07)**2)*(z>.6?1:0);
    col[i*3]=lip;col[i*3+1]=ch;col[i*3+2]=lid}
  const s8=new Int8Array(unb64(H.sdf)),D=new Float32Array(s8.length);for(let i=0;i<D.length;i++)D[i]=s8[i]/127*H.sdfMax;
  // brow and lash strands, 4 points each
  const f16=new Int16Array(unb64(H.face)),face=new Float32Array(f16.length);for(let i=0;i<face.length;i++)face[i]=f16[i]/32767*H.scale;
  // baked openness, carried through the same subdivision
  const a8=new Uint8Array(unb64(H.ao)),A3=new Float32Array(a8.length*3);for(let i=0;i<a8.length;i++)A3[i*3]=a8[i]/255;const ap=subdivide(A3,base).pos,open=new Float32Array(nv);for(let i=0;i<nv;i++)open[i]=clamp(ap[i*3]);
  const eyes=[1,-1].map(s=>({c:[H.eye[0]*s,H.eye[1],H.eye[2]],r:H.eyeR}));
  return{kind:'bust',pos:m.pos,nor:n,idx:m.idx,mask,col,open,sdf:new Sdf(H.sdfDim,H.sdfOrg,H.sdfCell,D),scalp,face,brows:H.brows,eyes,neck:[-1.5,-.8],pivot:[0,-.95,-.2],center:[0,-.55,0],
    ellipsoid:[0,0,-.02,.72,.93,.92]}}

function makeFox(){const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
  const ell=(p,c,r)=>{const x=(p[0]-c[0])/r[0],y=(p[1]-c[1])/r[1],z=(p[2]-c[2])/r[2],k=Math.hypot(x,y,z),q=Math.hypot(x/r[0],y/r[1],z/r[2])||1e-6;return k*(k-1)/q};
  const cone=(p,a,b,r,s)=>{const d=V3.sub(b,a),e=V3.sub(p,a),t=clamp(V3.dot(e,d)/V3.dot(d,d));return Math.hypot(e[0]-d[0]*t,e[1]-d[1]*t,e[2]-d[2]*t)-mix(r,s,t)};
  const tail=[[0,-1.62,-.75,.17],[.42,-1.72,-1.02,.3],[.92,-1.6,-.86,.38],[1.2,-1.2,-.55,.33],[1.24,-.8,-.36,.05]];
  const ear=p=>{const a=Math.abs(p[0]);const c=cone([a,p[1],p[2]*1.9-.05],[.3,.42,.1],[.45,1.12,.02],.24,.035);return c*.7};
  const f=(x,y,z)=>{const a=Math.abs(x),p=[x,y,z],q=[a,y,z];let d=ell(p,[0,-1.08,-.25],[.6,.86,.66]);d=smin(d,ell(p,[0,-.75,.06],[.45,.6,.42]),.2);d=smin(d,ell(q,[.4,-1.5,-.12],[.34,.46,.54]),.15);
    d=smin(d,cone(q,[.2,-.95,.26],[.2,-1.9,.38],.16,.12),.1);d=smin(d,ell(q,[.2,-1.94,.46],[.15,.11,.2]),.08);d=smin(d,ell(q,[.48,-1.93,.26],[.15,.12,.26]),.08);
    d=smin(d,cone(p,[0,-.6,-.02],[0,.02,.1],.44,.4),.18);d=smin(d,ell(p,[0,.2,.18],[.56,.47,.5]),.12);d=smin(d,ell(q,[.3,.02,.32],[.27,.25,.25]),.12);d=smin(d,cone(p,[0,.07,.5],[0,.01,.98],.23,.09),.12);d=smin(d,ear(p),.07);
    let t=9;for(let i=1;i<tail.length;i++)t=smin(t,cone(p,tail[i-1],tail[i],tail[i-1][3],tail[i][3]),.1);return smin(d,t,.06)};
  const cell=.052,dim=[62,66,54],org=[-1.02,-2.2,-1.55],D=new Float32Array(dim[0]*dim[1]*dim[2]);let o=0;
  for(let k=0;k<dim[2];k++)for(let j=0;j<dim[1];j++)for(let i=0;i<dim[0];i++)D[o++]=f(org[0]+i*cell,org[1]+j*cell,org[2]+k*cell);
  const m=surfaceNets(dim,org,cell,D),sdf=new Sdf(dim,org,cell,D),nv=m.pos.length/3,nor=new Float32Array(nv*3),mask=new Float32Array(nv),col=new Float32Array(nv*3);
  const eyes=[1,-1].map(s=>({c:[.235*s,.25,.615],r:[.088,.094,.085]})),nose=[0,.045,1.08];
  const inTail=(x,y,z)=>{let t=9;for(let i=1;i<tail.length;i++)t=Math.min(t,cone([x,y,z],tail[i-1],tail[i],tail[i-1][3]+.05,tail[i][3]+.05));return t<.02&&(x>.3||z<-.75)};
  const len=(x,y,z)=>{const a=Math.abs(x);if(Math.hypot(a-.235,y-.25,z-.63)<.125||Math.hypot(x,y-.045,z-1.08)<.1)return .05;if(inTail(x,y,z))return 1.5;
    if(y>.52&&a>.18)return .24;if(y>-.32&&z>.3)return mix(.55,.2,smooth(.35,.75,z));if(y<-1.5&&(z>.15))return .22;if(y<-.25&&y>-1.2&&z>.15)return 1.25;return .85};
  const tint=(x,y,z,n)=>{const a=Math.abs(x),or=[.62,.2,.045],wh=[.85,.78,.68],bk=[.035,.028,.026];const nn=Noise(x*7,y*7,z*7)*.05;let c=or;if(z>.4&&Math.hypot(a-.235,(y-.25)*1.15)<.135)return bk;
    if(inTail(x,y,z))return V3.mix(or,wh,smooth(-1.28,-1.05,y+nn));
    const chest=smooth(.36,.24,a+nn)*smooth(.02,.16,z)*smooth(-.02,-.14,y)*(y>-1.75?1:0),cheek=smooth(.13,.02,y+nn-smooth(.1,.4,a)*.06)*smooth(.3,.42,z)*(y>-.4?1:0);c=V3.mix(c,wh,Math.max(chest,cheek));
    if(y>.5&&a>.18)c=V3.mix(c,n[2]>.35&&y<1.02?wh:bk,smooth(.55,.9,y));if(y<-1.35&&z>.12)c=V3.mix(c,bk,smooth(-1.42,-1.7,y));return c};
  const flow=(x,y,z)=>inTail(x,y,z)?V3.norm([smooth(1.05,.4,x)*.9+.05,smooth(.5,1.1,x)*1.2-.1,.3]):y>.5&&Math.abs(x)>.18?[Math.sign(x)*.25,1,0]:y>-.35&&z>.1?V3.norm([Math.sign(x)*.35*Math.min(1,Math.abs(x)*4),y>.2?.35:-.35,-1]):V3.norm([0,-1,-.25]);
  for(let i=0;i<nv;i++){const p=[m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]],g=sdf.grad(...p);nor.set(g,i*3);mask[i]=len(...p);col.set(tint(...p,g),i*3)}
  return{kind:'fox',pos:m.pos,nor,idx:m.idx,mask,col,sdf,eyes,nose,tint,furLen:len,flow,neck:[-99,-98],pivot:[0,-1.9,0],center:[.1,-.5,0],ellipsoid:[0,-.4,0,.6,1,.6]}}
