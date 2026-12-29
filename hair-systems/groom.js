// Grooming: grows guide hairs over a model for each style, then scatters render strands and cards that follow them.
const NP=16, COLS=64, NC=COLS+1, SMAX=48000, CMAX=1400, TIE=5; // points per guide, samples per guide on the GPU, strands, cards, points up to a hair tie
const side=x=>x<0?-1:1;
// Style fields. trim: height where ends are cut. len: longest hair. lift: how far roots stand up. comb/hold: strength and reach of the parting direction.
// grav: how soon hair turns down. vol: layering above the scalp. Shader fields: clump, sub, curlR/curlF/flat, frizz, fly, lenVar, width.
const swept=(part,back=.55)=>p=>{const r=smooth(-.65,.1,p[2]),s=mix(clamp((p[0]-part)*2.2,-1,1)*.6,side(p[0]-part),r),f=smooth(.15,.8,p[2]),u=smooth(-.05,.6,p[1]);return[s*(.95-.25*(1-f))*mix(.12,1,u),mix(-1,-.15+.2*f,u),-back*f*u-.12]};
const STYLES=[
 {id:'long',name:'Long, middle part',trim:-2.2,len:3.7,lift:.42,comb:1.15,hold:.32,grav:1,rate:5,vol:.15,flow:swept(0),part:0,clump:.35,sub:.4,curlR:.018,curlF:.5,frizz:.004,fly:.04,lenVar:.16,width:1,stiff:.25},
 {id:'waves',name:'Long waves, side part',trim:-2.05,len:3.7,lift:.6,comb:1.35,hold:.55,grav:1,rate:4.2,vol:.2,flow:swept(.24),part:.24,clump:.4,sub:.75,curlR:.06,curlF:.85,flat:.6,co:.86,spec:.85,frizz:.004,fly:.04,lenVar:.24,width:1,stiff:.35},
 {id:'curls',name:'Loose curls',trim:-1.5,len:3,lift:.8,comb:1.1,hold:.5,grav:1,rate:4,vol:.26,flow:swept(-.2,.35),part:-.2,clump:.86,cpow:.55,sub:.5,curlR:.085,curlF:1.55,flat:1,ring:1,co:.9,spec:.6,frizz:.006,fly:.05,lenVar:.3,width:1,stiff:.5},
 {id:'afro',name:'Afro coils',len:1,lift:1,comb:0,hold:1,grav:.0,rate:1,vol:0,flow:()=>[0,.3,-.1],clump:.1,sub:.75,curlR:.033,curlF:5.2,flat:1,spec:.15,frizz:.02,fly:.1,lenVar:.14,width:.9,stiff:.95,ball:[1.32,1.4,1.42]},
 {id:'bob',name:'Bob with fringe',trim:-.98,len:2.2,lift:.55,comb:1,hold:.4,grav:1,rate:5,vol:.2,flow:p=>p[2]>.3&&p[1]>.4?[p[0]*.7,-.25,1]:[p[0]*1.6,-.6,(p[2]-.1)*.5],fringe:.06,clump:.3,sub:.5,curlR:.008,curlF:.4,frizz:.004,fly:.03,lenVar:.05,width:1,stiff:.55},
 {id:'crop',name:'Short crop',len:.62,lift:.75,comb:.95,hold:1,grav:.3,rate:2.2,vol:.1,flow:p=>p[1]>.45?[.35+p[0]*.4,.1,.8]:[p[0]*.3,-1,-.25],lenAt:p=>mix(.28,1,smooth(-.2,.72,p[1])),clump:.5,sub:.7,curlR:.012,curlF:1,spec:.6,frizz:.006,fly:.06,lenVar:.35,width:1,stiff:.9},
 {id:'buzz',name:'Buzz cut',len:.13,lift:.9,comb:.5,hold:1,grav:0,rate:1,vol:0,flow:p=>p[1]>.4?[0,0,1]:[0,-1,0],clump:0,sub:0,curlR:0,curlF:0,frizz:.002,fly:0,lenVar:.3,width:.8,stiff:1},
 {id:'slick',name:'Slicked back',trim:-1.02,len:2.2,lift:.1,comb:1.5,hold:.75,grav:1,hug:1.6,rate:6,vol:.07,flow:p=>[p[0]*.35,p[1]>.3?.15:-.25,-1],clump:.62,sub:.8,curlR:.004,curlF:.5,frizz:.001,fly:.01,lenVar:.08,width:1.05,stiff:.7},
 {id:'pony',name:'High ponytail',ties:[{at:[0,.62,-.84],dir:[0,.62,-1],len:2.5,r:.17}],clump:.35,sub:.6,curlR:.022,curlF:.6,frizz:.004,fly:.04,lenVar:.2,width:1,stiff:.4},
 {id:'braid',name:'Single braid',ties:[{at:[0,-.42,-.93],dir:[.1,-.8,-.7],len:2.3,r:.075,braid:[.125,.075,.62]}],clump:.55,sub:.6,curlR:.003,curlF:.5,frizz:.004,fly:.03,lenVar:.05,width:1,stiff:.5},
 {id:'twins',name:'Twin braids',split:1,ties:[{at:[.72,-.34,-.38],dir:[.75,-.7,.1],len:2,r:.058,braid:[.098,.06,.5]},{at:[-.72,-.34,-.38],dir:[-.75,-.7,.1],len:2,r:.058,braid:[.098,.06,.5]}],clump:.55,sub:.6,curlR:.003,curlF:.5,frizz:.004,fly:.03,lenVar:.05,width:1,stiff:.5},
 {id:'box',name:'Box braids',guides:120,trim:-1.9,len:3.1,lift:.3,comb:1.1,hold:.35,grav:1,rate:6,vol:.11,flow:swept(0,.8),part:0,loc:.034,braid:7.5,clump:1,sub:0,curlR:0,curlF:0,frizz:.003,fly:.02,lenVar:.02,width:.95,stiff:.4},
 {id:'locs',name:'Locs',guides:110,trim:-1.35,len:2.5,lift:.4,comb:1,hold:.4,grav:1,rate:5.5,vol:.16,flow:swept(.15,.6),part:.15,loc:.043,twist:1.5,clump:1,sub:0,curlR:.012,curlF:3,flat:1,spec:.4,frizz:.007,fly:.03,lenVar:.05,width:1.05,stiff:.65},
 {id:'bun',name:'Top bun',ties:[{at:[0,.88,-.42],dir:[0,1,-.5],len:2.3,r:.1,bun:[.2,.13]}],clump:.5,sub:.6,curlR:.004,curlF:.4,frizz:.004,fly:.04,lenVar:.04,width:1,stiff:1},
 {id:'hawk',name:'Mohawk',len:1.05,lift:1,comb:.25,hold:1,grav:.05,rate:1.2,vol:0,flow:p=>[0,.5,-.6],lenAt:p=>Math.abs(p[0])<.17?mix(.75,1,smooth(-.4,.6,p[1])):.1,groupAt:p=>Math.abs(p[0])<.17?1:0,clump:.65,sub:.75,curlR:.006,curlF:.5,frizz:.004,fly:.02,lenVar:.14,width:1,stiff:1},
 {id:'spikes',name:'Anime spikes',guides:150,len:1.15,lift:.85,comb:.75,hold:1,grav:.22,rate:1.3,vol:.04,flow:p=>p[2]>.45&&p[1]>.35?[p[0]*2.2,-.2,.9]:[p[0]*1.6,.25,-.9],lenAt:p=>p[2]>.45?.55:mix(.7,1,smooth(-.6,.6,p[1])),clump:.96,cpow:.8,sub:0,curlR:0,curlF:0,frizz:0,fly:0,lenVar:.03,width:1.1,stiff:1}
];
const FURS=[
 {id:'coat',name:'Short coat',fur:.16,lift:.55,grav:.15,clump:.25,sub:.7,curlR:.003,curlF:3,frizz:.004,fly:.05,lenVar:.35,width:.95,stiff:.95},
 {id:'plush',name:'Plush coat',fur:.26,lift:.75,grav:.25,clump:.35,sub:.85,curlR:.006,curlF:3,frizz:.008,fly:.08,lenVar:.4,width:1,stiff:.85},
 {id:'shaggy',name:'Long and shaggy',fur:.48,lift:.6,grav:.75,clump:.6,sub:.85,curlR:.016,curlF:1.6,frizz:.01,fly:.08,lenVar:.35,width:1.05,stiff:.6}
];

class Groom{
  constructor(sub,st){this.sub=sub;this.st=st;const rng=Rng(7);this.rng=rng;
    this.pool=this.scatter(5200,rng);const want=st.guides||(sub.kind==='fox'?420:300);this.G=want;const G=want;
    // farthest-point picks give evenly spaced guides
    const pk=[],D=new Float32Array(this.pool.n).fill(1e9),W=this.pool;let cur=0;
    for(let g=0;g<G;g++){pk.push(cur);let best=-1,bi=0;for(let i=0;i<W.n;i++){const x=W.p[i*3]-W.p[cur*3],y=W.p[i*3+1]-W.p[cur*3+1],z=W.p[i*3+2]-W.p[cur*3+2],nd=1-(W.q[i*3]*W.q[cur*3]+W.q[i*3+1]*W.q[cur*3+1]+W.q[i*3+2]*W.q[cur*3+2]),d=x*x+y*y+z*z+(sub.kind==='fox'?nd*.03:0);if(d<D[i])D[i]=d;if(D[i]>best){best=D[i];bi=i}}cur=bi}
    this.rest=new Float32Array(G*NP*3);this.fine=new Float32Array(G*NC*3);this.seg=new Float32Array(G*NP);this.len=new Float32Array(G);this.pin=new Uint8Array(G).fill(1);this.group=new Uint8Array(G);this.nor=new Float32Array(G*3);this.tie=new Int8Array(G).fill(-1);this.disc=new Float32Array(G*3);
    if(st.ties)this.centers=st.ties.map(t=>this.centerLine(t));
    for(let g=0;g<G;g++){const i=pk[g],p=[W.p[i*3],W.p[i*3+1],W.p[i*3+2]],n=[W.q[i*3],W.q[i*3+1],W.q[i*3+2]];this.nor.set(n,g*3);this.growInto(g,p,n)}
    this.finish();this.makeStrands();this.makeCards();this.wires()}
  scatter(n,rng){const{pos,nor,idx,mask}=this.sub,nt=idx.length/3,cum=new Float32Array(nt);let s=0;const fox=this.sub.kind==='fox';
    for(let t=0;t<nt;t++){const a=idx[t*3]*3,b=idx[t*3+1]*3,c=idx[t*3+2]*3,u=[pos[b]-pos[a],pos[b+1]-pos[a+1],pos[b+2]-pos[a+2]],v=[pos[c]-pos[a],pos[c+1]-pos[a+1],pos[c+2]-pos[a+2]],m=(mask[a/3]+mask[b/3]+mask[c/3])/3;
      s+=V3.len(V3.cross(u,v))*(fox?(m<.08?0:m<.5?1.5:.75+.25*Math.min(m,1)):m);cum[t]=s}
    const p=new Float32Array(n*3),q=new Float32Array(n*3);
    for(let i=0;i<n;i++){const r=rng()*s;let lo=0,hi=nt-1;while(lo<hi){const m=lo+hi>>1;cum[m]<r?lo=m+1:hi=m}let u=rng(),v=rng();if(u+v>1){u=1-u;v=1-v}const w=1-u-v,a=idx[lo*3]*3,b=idx[lo*3+1]*3,c=idx[lo*3+2]*3;
      let nx=0,ny=0,nz=0;for(let k=0;k<3;k++)p[i*3+k]=pos[a+k]*w+pos[b+k]*u+pos[c+k]*v;nx=nor[a]*w+nor[b]*u+nor[c]*v;ny=nor[a+1]*w+nor[b+1]*u+nor[c+1]*v;nz=nor[a+2]*w+nor[b+2]*u+nor[c+2]*v;const l=1/(Math.hypot(nx,ny,nz)||1);q[i*3]=nx*l;q[i*3+1]=ny*l;q[i*3+2]=nz*l}
    return{n,p,q}}
  groupOf(p){const st=this.st;if(st.groupAt)return st.groupAt(p);if(st.ties)return st.split?(p[0]>0?0:1):0;if(st.fringe!==undefined&&p[2]>.3&&p[1]>.4&&Math.abs(p[0])<.5)return 2;return st.part!==undefined?(p[2]<-.28?3:p[0]>st.part?1:0):0}
  // the middle of a gathered tail: tie, then falling under gravity, with a frame carried along it
  centerLine(t){const S=this.sub.sdf,n=60,ds=t.len/n,pts=[],N=[],T=[];let p=t.at.slice(),d=V3.norm(t.dir);
    if(t.bun){const o=V3.norm(t.dir),u=V3.norm(V3.cross(o,[1,0,0])),v=V3.cross(o,u);for(let i=0;i<=n;i++){const s=i/n,a=s*Math.PI*2*1.75,r=t.bun[0]*(1-.38*s),h=.05+.2*s;pts.push(V3.add(t.at,V3.add(V3.mul(o,h),V3.add(V3.mul(u,Math.cos(a)*r),V3.mul(v,Math.sin(a)*r)))))}}
    else for(let i=0;i<=n;i++){pts.push(p);d=V3.norm(V3.mad(d,V3.sub([0,-1,0],d),Math.min(1,3.2*ds)));let q=V3.mad(p,d,ds);const m=(t.braid?.16:.13)*smooth(0,8,i);for(let k=0;k<2;k++){const s=S.at(...q);if(s<m){const g=V3.norm(S.g);q=V3.mad(q,g,m-s)}}d=V3.norm(V3.sub(q,p));p=V3.mad(p,d,ds)}
    for(let i=0;i<=n;i++)T.push(V3.norm(V3.sub(pts[Math.min(n,i+1)],pts[Math.max(0,i-1)])));
    let f=V3.norm(V3.reject(V3.sub(t.at,[0,-.2,0]),T[0]));for(let i=0;i<=n;i++){f=V3.norm(V3.reject(f,T[i]));N.push(f)}
    return{pts,N,T,n,t}}
  growInto(g,p,n){const st=this.st,rng=this.rng,line=[p];this.group[g]=this.groupOf(p);
    if(this.sub.kind==='fox'){const L=st.fur*this.sub.furLen(...p),f=V3.norm(V3.reject(this.sub.flow(...p),n));let d=V3.norm(V3.add(V3.mul(n,st.lift),V3.mul(f,.8)));for(let i=0;i<12;i++){d=V3.norm(V3.mad(d,V3.add([0,-1,0],V3.mul(f,.5)),st.grav*.22));let q=V3.mad(line[i],d,L/12);const s=this.sub.sdf.at(...q),m=.006+L*.3*(i+1)/12;if(s<m)q=V3.mad(q,V3.norm(this.sub.sdf.g),m-s);line.push(q)}this.resample(g,line,0);return}
    if(st.ties){const k=this.group[g],t=st.ties[k],S=this.sub.sdf;this.tie[g]=k;const lay=.03+.02*rng();let q=p,s=0;
      for(let i=0;i<90;i++){const v=V3.sub(t.at,q),L=V3.len(v);if(L<.07)break;const sd=S.at(...q),nn=V3.norm(S.g);let d=V3.norm(V3.reject(v,nn));if(V3.dot(d,v)/L<.35)d=V3.norm(v);q=V3.mad(q,d,.05);const e=S.at(...q),m=lay*smooth(0,.25,s+=.05);if(e<m)q=V3.mad(q,V3.norm(S.g),m-e);line.push(q)}
      const a=rng()*6.2832,r=Math.sqrt(rng());this.disc.set([Math.cos(a)*r,Math.sin(a)*r,g%3],g*3);this.pin[g]=t.bun?NP:TIE;this.resample(g,line,1);return}
    // free-falling hair: turn from the combed direction toward gravity, slide over the bust, stay off the face
    const S=this.sub.sdf,fr=this.group[g]===2,flow=V3.norm(V3.reject(st.flow(p),n)),L=st.len*(st.lenAt?st.lenAt(p):1)*(.96+.08*rng()),ds=Math.min(.05,L/14),jit=(rng()-.5)*.12;
    const layer=(smooth(-.7,.9,p[1])*.85+.15)*(.75+.5*rng());let d=V3.norm(V3.add(V3.mul(n,st.lift),V3.mul(flow,st.comb))),q=p,s=0,ballL=L;
    if(st.ball){const e=st.ball,o=V3.norm(V3.add(V3.mul(n,.6),V3.norm([p[0]/e[0],(p[1]+.1)/e[1],p[2]/e[2]])));let t=0;while(t<1.4){const w=V3.mad(p,o,t);if((w[0]/e[0])**2+((w[1]-.12)/e[1])**2+((w[2]+.12)/e[2])**2>1)break;t+=.02}ballL=Math.max(.12,t);d=o}
    const end=st.ball?ballL:L,sf=side(p[0]-(st.part||0));
    while(s<end){const k=Math.exp(-s/st.hold);let t=[flow[0]*st.comb*k,flow[1]*st.comb*k-st.grav*(1-k*.75),flow[2]*st.comb*k];
      if(!fr&&!st.ball&&st.trim!==undefined&&q[2]>.12&&q[1]<.5&&Math.abs(q[0])<.7){const f=smooth(.12,.5,q[2])*smooth(.72,.45,Math.abs(q[0]));t=V3.add(t,[sf*2.4*f,0,-1.1*f])}
      if(st.hug){const e=S.at(...q),h=smooth(.05,.3,e)*st.hug*smooth(-1,-.4,q[1]);t=V3.mad(t,V3.norm(S.g),-h)}
      // on reaching the shoulders, fall in front or behind rather than off the side
      if(!st.ball&&st.trim<-1.2&&q[1]<-.6){const f=smooth(-.6,-1.15,q[1]),a=smooth(.3,.75,Math.abs(q[0])),z=q[2]>-.12?1:-1;t=V3.add(t,[-side(q[0])*.95*a*f,0,z*.75*f*smooth(.5,0,Math.abs(q[2])-.35)])}
      if(!st.ball)d=V3.norm(V3.mad(d,V3.sub(V3.norm(t),d),Math.min(1,st.rate*ds)));let w=V3.mad(q,d,ds);const m=.012+st.vol*layer*smooth(0,.45,s);for(let i=0;i<2;i++){const e=S.at(...w);if(e<m)w=V3.mad(w,V3.norm(S.g),m-e)}
      const v=V3.norm(V3.sub(w,q));if(!st.ball)d=v;q=V3.mad(q,v,ds);s+=ds;line.push(q);
      const cut=fr?st.fringe:st.trim;if(cut!==undefined&&q[1]<cut+jit*(fr?.3:st.lenVar*3+.15)&&s>.2)break}
    this.resample(g,line,0)}
  // store a polyline at NP even points (or TIE points, then the tail)
  resample(g,line,tied){const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+V3.len(V3.sub(line[i],line[i-1])));const L=cum[cum.length-1]||1e-3;
    const at=s=>{let i=1;while(i<cum.length-1&&cum[i]<s)i++;return V3.mix(line[i-1],line[i],clamp((s-cum[i-1])/(cum[i]-cum[i-1]||1)))};
    if(!tied){for(let i=0;i<NP;i++)this.rest.set(at(L*i/(NP-1)),(g*NP+i)*3);for(let c=0;c<NC;c++)this.fine.set(at(L*c/COLS),(g*NC+c)*3);this.len[g]=L;return}
    const C=this.centers[this.tie[g]];for(let i=0;i<TIE;i++)this.rest.set(at(L*i/(TIE-1)),(g*NP+i)*3);
    for(let i=TIE;i<NP;i++)this.rest.set(C.pts[Math.round((i-TIE+1)/(NP-TIE)*C.n)],(g*NP+i)*3);
    const cT=Math.round(COLS*(TIE-1)/(NP-1));for(let c=0;c<=cT;c++)this.fine.set(at(L*c/cT),(g*NC+c)*3);
    for(let c=cT;c<NC;c++){const u=(c-cT)/(COLS-cT)*C.n,i=Math.min(C.n-1,u|0),f=u-i,q=V3.mix(C.pts[i],C.pts[i+1],f),N=C.N[i],B=V3.cross(C.T[i],N),o=this.tailOff(g,(c-cT)/(COLS-cT));this.fine.set(V3.add(q,V3.add(V3.mul(N,o[0]),V3.mul(B,o[1]))),(g*NC+c)*3)}
    this.len[g]=L+C.t.len}
  // where a guide sits across a tail: a loose bundle, or one of three plaited bundles
  tailOff(g,u){const t=this.st.ties[this.tie[g]],x=this.disc[g*3],y=this.disc[g*3+1];
    if(t.bun)return[x*t.bun[1]*mix(.35,1,smooth(0,.15,u)),y*t.bun[1]*mix(.35,1,smooth(0,.15,u))];
    if(!t.braid){const r=t.r*(.3+.7*smooth(0,.25,u))*(1-.55*smooth(.55,1,u));return[x*r,y*r]}
    const[a,b,pitch]=t.braid,e=smooth(0,.07,u),end=smooth(.86,.9,u),taper=1-.35*u,ph=u*t.len/pitch*6.2832+this.disc[g*3+2]*2.0944,r=t.r*mix(.6,1,e)*taper*(1+end*.25*Math.sin((u-.88)*22)),k=e*(1-end)*taper;
    return[Math.sin(ph*2)*b*k+x*r,Math.sin(ph)*a*k+y*r]}
  finish(){const R=this.rest;for(let g=0;g<this.G;g++){this.seg[g*NP]=0;for(let i=1;i<NP;i++){const a=(g*NP+i)*3;this.seg[g*NP+i]=Math.max(1e-4,Math.hypot(R[a]-R[a-3],R[a+1]-R[a-2],R[a+2]-R[a-1]))}}}
  nearest(p,n,grp,out){const G=this.G,R=this.rest,fox=this.sub.kind==='fox';let a=-1,b=-1,c=-1,da=1e9,db=1e9,dc=1e9;for(let g=0;g<G;g++){if(this.group[g]!==grp)continue;const o=g*NP*3,x=R[o]-p[0],y=R[o+1]-p[1],z=R[o+2]-p[2];let d=x*x+y*y+z*z;if(fox)d+=(1-(n[0]*this.nor[g*3]+n[1]*this.nor[g*3+1]+n[2]*this.nor[g*3+2]))*.12;
      if(d<da){c=b;dc=db;b=a;db=da;a=g;da=d}else if(d<db){c=b;dc=db;b=g;db=d}else if(d<dc){c=g;dc=d}}
    if(a<0)return false;if(b<0){b=a;db=da}if(c<0){c=b;dc=db}out[0]=a;out[1]=b;out[2]=c;const e=.0006,wa=1/(da+e),wb=1/(db+e),wc=1/(dc+e),s=wa+wb+wc;out[3]=wa/s;out[4]=wb/s;return true}
  attr(A,o,p,n,grp,extra){const q=this._q||(this._q=[0,0,0,0,0]),st=this.st,rng=this.rng;if(!this.nearest(p,n,grp,q)){this.nearest(p,n,this.group[0],q)}
    // tails: braids must not mix bundles
    if(st.ties&&st.ties[0].braid){q[1]=q[2]=q[0];q[3]=1;q[4]=0}if(st.loc){q[3]=1;q[4]=0;q[1]=q[2]=q[0]}
    const R=this.rest,w2=1-q[3]-q[4],r1=rng(),r2=rng();for(let k=0;k<3;k++)A[o+k]=p[k]-(R[q[0]*NP*3+k]*q[3]+R[q[1]*NP*3+k]*q[4]+R[q[2]*NP*3+k]*w2);
    A[o+3]=1-st.lenVar*r1*r1;A[o+4]=q[0];A[o+5]=q[1];A[o+6]=q[2];A[o+7]=rng();A[o+8]=q[3];A[o+9]=q[4];A[o+10]=rng();A[o+11]=r2}
  // coat colour under this root: 0 main, 1 white, 2 dark
  region(p,n){if(!this.sub.tint)return 0;const c=this.sub.tint(p[0]+(this.rng()-.5)*.05,p[1]+(this.rng()-.5)*.05,p[2],n);return c[2]>.3+.12*this.rng()?1:c[0]<.3?2:0}
  makeStrands(){const W=this.scatter(SMAX,this.rng),A=this.strands=new Float32Array(SMAX*16),rng=this.rng;
    // wisp centres: every strand leans on the closest of 2600 of them, found through a hash grid
    const st=this.st,nS=this.sub.kind==='fox'?4200:2600,cell=this.sub.kind==='fox'?.16:.14,H=new Map(),key=(x,y,z)=>(Math.floor(x/cell)+64)*16384+(Math.floor(y/cell)+64)*128+Math.floor(z/cell)+64,ph=new Float32Array(nS),tn=new Float32Array(nS);
    for(let i=0;i<nS;i++){const k=key(W.p[i*3],W.p[i*3+1],W.p[i*3+2]);(H.get(k)||H.set(k,[]).get(k)).push(i);ph[i]=rng();tn[i]=rng()}
    this.roots=W;const p=[0,0,0],n=[0,0,0];
    for(let i=0;i<SMAX;i++){for(let k=0;k<3;k++){p[k]=W.p[i*3+k];n[k]=W.q[i*3+k]}const o=i*16,grp=this.groupOf(p);this.attr(A,o,p,n,grp);
      let b=-1,bd=1e9;for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){const l=H.get(key(p[0]+x*cell,p[1]+y*cell,p[2]+z*cell));if(l)for(const j of l){const d=(W.p[j*3]-p[0])**2+(W.p[j*3+1]-p[1])**2+(W.p[j*3+2]-p[2])**2;if(d<bd&&this.groupOf([W.p[j*3],W.p[j*3+1],W.p[j*3+2]])===grp){bd=d;b=j}}}
      if(b>=0&&bd<.03){A[o+12]=W.p[b*3]-p[0];A[o+13]=W.p[b*3+1]-p[1];A[o+14]=W.p[b*3+2]-p[2];A[o+7]=ph[b];A[o+15]=tn[b]*.55+rng()*.45}else A[o+15]=rng();if(st.co){const c=st.ring?(A[o+4]*.618)%1:Noise(p[0]*1.1+3,p[1]*1.1,p[2]*1.1)*.5+.5;A[o+7]=clamp(c*st.co+A[o+7]*(1-st.co),0,.999)}A[o+15]=Math.min(A[o+15],.98)+this.region(p,n)*2}
    this.len0=Float32Array.from({length:SMAX},(_,i)=>A[i*16+3])}
  makeCards(){const A=this.cards=new Float32Array(CMAX*20),rng=this.rng,W=this.roots,st=this.st,fox=this.sub.kind==='fox';
    for(let i=0;i<CMAX;i++){const j=i*7+3,p=[W.p[j*3],W.p[j*3+1],W.p[j*3+2]],n=[W.q[j*3],W.q[j*3+1],W.q[j*3+2]],o=i*20;this.attr(A,o,p,n,this.groupOf(p));A[o+12]=A[o+13]=A[o+14]=0;A[o+15]=.2+.6*rng()+this.region(p,n)*2;
      const fly=i%5===4,w=(fox?.12:st.loc?.09:st.ties?.12:st.len<.7?.12:.17)*(fly?.8:1)*(.8+.45*rng());A[o+16]=w;A[o+17]=fly?6+(rng()*2|0):rng()*6|0;A[o+18]=(rng()-.5)*(fly?1.1:.55);A[o+19]=fly?1:0}
    this.clen0=Float32Array.from({length:CMAX},(_,i)=>A[i*20+3])}
  // cage for the hair-mesh build: of the first, evenly spread guides, join those whose roots have no third root between them (a Gabriel graph)
  wires(){const G=this.cage=Math.min(this.G,this.sub.kind==='fox'?120:44),R=this.rest,E=[],lim=this.sub.kind==='fox'?.12:.1;for(let a=0;a<G;a++)for(let b=a+1;b<G;b++){if(this.group[a]!==this.group[b])continue;const o=a*NP*3,q=b*NP*3,x=(R[o]+R[q])/2,y=(R[o+1]+R[q+1])/2,z=(R[o+2]+R[q+2])/2,r=((R[o]-R[q])**2+(R[o+1]-R[q+1])**2+(R[o+2]-R[q+2])**2)/4;if(r>lim)continue;let ok=true;for(let c=0;c<G;c++)if(c!==a&&c!==b){const e=c*NP*3;if((R[e]-x)**2+(R[e+1]-y)**2+(R[e+2]-z)**2<r*.98){ok=false;break}}if(ok)E.push(a,b)}this.edges=E}
}
// Turns simulated guide points into two GPU textures: positions and outward normals at 65 samples per guide.
class GuideTex{
  constructor(){this.w=[];for(let c=0;c<NC;c++){const u=c/COLS*(NP-1),i=Math.min(NP-2,u|0),f=u-i,f2=f*f,f3=f2*f;this.w.push([Math.max(0,i-1),i,i+1,Math.min(NP-1,i+2),-.5*f+f2-.5*f3,1-2.5*f2+1.5*f3,.5*f+2*f2-1.5*f3,.5*f3-.5*f2])}}
  build(gr,X,hm){const G=gr.G,n=G*NC*4;if(!this.P||this.P.length!==n){this.P=new Float32Array(n);this.N=new Float32Array(n)}const P=this.P,F=this.N,W=this.w,st=gr.st;
    let C=null,cT=0;if(st.ties){cT=Math.round(COLS*(TIE-1)/(NP-1));C=st.ties.map((t,k)=>{const m=new Float32Array(NP*3);let c=0;for(let g=0;g<G;g++)if(gr.tie[g]===k){c++;for(let i=TIE-1;i<NP;i++)for(let a=0;a<3;a++)m[i*3+a]+=X[(g*NP+i)*3+a]}for(let i=0;i<NP*3;i++)m[i]/=c||1;const at=M4.pt(hm,t.at);m.set(at,(TIE-1)*3);
        const pts=[],N=[],T=[];for(let c=cT;c<NC;c++){const w=W[c],p=[0,0,0];for(let j=0;j<4;j++){const i=Math.max(TIE-1,w[j]);for(let a=0;a<3;a++)p[a]+=m[i*3+a]*w[4+j]}pts.push(p)}
        for(let i=0;i<pts.length;i++)T.push(V3.norm(V3.sub(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)])));let f=V3.norm(V3.reject(M4.dir(hm,V3.sub(t.at,[0,-.2,0])),T[0]));for(let i=0;i<pts.length;i++){f=V3.norm(V3.reject(f,T[i]));N.push(f)}return{pts,N,T}})}
    const c0=M4.pt(hm,[0,-.15,-.05]);
    for(let g=0;g<G;g++){const o=g*NP*3,q=g*NC*4,k=gr.tie[g],rigid=gr.pin[g]===NP;
      for(let c=0;c<NC;c++){let x=0,y=0,z=0;
        if(rigid||(k>=0&&c<=cT)){const f=(g*NC+c)*3,a=gr.fine[f],b=gr.fine[f+1],d=gr.fine[f+2];x=hm[0]*a+hm[4]*b+hm[8]*d+hm[12];y=hm[1]*a+hm[5]*b+hm[9]*d+hm[13];z=hm[2]*a+hm[6]*b+hm[10]*d+hm[14]}
        else if(k>=0){const L=C[k],i=c-cT,p=L.pts[i],N=L.N[i],T=L.T[i],e=gr.tailOff(g,i/(COLS-cT)),bx=T[1]*N[2]-T[2]*N[1],by=T[2]*N[0]-T[0]*N[2],bz=T[0]*N[1]-T[1]*N[0];x=p[0]+N[0]*e[0]+bx*e[1];y=p[1]+N[1]*e[0]+by*e[1];z=p[2]+N[2]*e[0]+bz*e[1]}
        else{const w=W[c],a=o+w[0]*3,b=o+w[1]*3,d=o+w[2]*3,e=o+w[3]*3;x=X[a]*w[4]+X[b]*w[5]+X[d]*w[6]+X[e]*w[7];y=X[a+1]*w[4]+X[b+1]*w[5]+X[d+1]*w[6]+X[e+1]*w[7];z=X[a+2]*w[4]+X[b+2]*w[5]+X[d+2]*w[6]+X[e+2]*w[7]}
        const j=q+c*4;P[j]=x;P[j+1]=y;P[j+2]=z;P[j+3]=gr.len[g]}
      // outward normals, carried along the hair and nudged away from the head
      const nl=gr.nor;let nx=hm[0]*nl[g*3]+hm[4]*nl[g*3+1]+hm[8]*nl[g*3+2],ny=hm[1]*nl[g*3]+hm[5]*nl[g*3+1]+hm[9]*nl[g*3+2],nz=hm[2]*nl[g*3]+hm[6]*nl[g*3+1]+hm[10]*nl[g*3+2];
      for(let c=0;c<NC;c++){const a=q+Math.max(0,c-1)*4,b=q+Math.min(COLS,c+1)*4,j=q+c*4;let tx=P[b]-P[a],ty=P[b+1]-P[a+1],tz=P[b+2]-P[a+2],l=1/(Math.hypot(tx,ty,tz)||1);tx*=l;ty*=l;tz*=l;
        const ox=P[j]-c0[0],oy=(P[j+1]-c0[1])*.35,oz=P[j+2]-c0[2],ol=.05/(Math.hypot(ox,oy,oz)||1);nx+=ox*ol;ny+=oy*ol;nz+=oz*ol;const d=nx*tx+ny*ty+nz*tz;nx-=tx*d;ny-=ty*d;nz-=tz*d;l=1/(Math.hypot(nx,ny,nz)||1);nx*=l;ny*=l;nz*=l;F[j]=nx;F[j+1]=ny;F[j+2]=nz;F[j+3]=0}}}
  // CPU copy of the shader's strand path, without curl: used to cut, sort, and fill the density grid
  point(A,o,s,hm,c,out){const P=this.P,u=clamp(c*A[o+3])*COLS,i=Math.min(COLS-1,u|0),f=u-i,w2=1-A[o+8]-A[o+9];let x=0,y=0,z=0;for(let k=0;k<3;k++){const j=(A[o+4+k]*NC+i)*4,w=k===0?A[o+8]:k===1?A[o+9]:w2;x+=w*(P[j]+(P[j+4]-P[j])*f);y+=w*(P[j+1]+(P[j+5]-P[j+1])*f);z+=w*(P[j+2]+(P[j+6]-P[j+2])*f)}
    const h=1-s*c,a=A[o]*h,b=A[o+1]*h,d=A[o+2]*h;out[0]=x+hm[0]*a+hm[4]*b+hm[8]*d;out[1]=y+hm[1]*a+hm[5]*b+hm[9]*d;out[2]=z+hm[2]*a+hm[6]*b+hm[10]*d}
}
